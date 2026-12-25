// Explore: the white drums that hang from the hull of the Morning Star on slanted
// legs, with round walkways and stripes of warning, the dark walkway beside them,
// the red cage, the blue tank, and the platforms on their posts, up to the chest.
import { DECKS, DISCS, DRUMS, underAt } from "./spacewalk-plan.js";
import { KINDS, chanceAt } from "./spacewalk-welder.js";
import { DARK, FRAME, GREY, WHITE, lampLook } from "./spacewalk-hull.js";
import {
  FLOORS, HAZARD, LIGHT, NET, PAINT, PALE, RED_LAMP, WHITE_LAMP, buildCable, buildCrate, buildDeck, buildLadder, buildMast, buildTank,
} from "./spacewalk-parts.js";
import { buildRingWalk } from "./spacewalk-start.js";

const RED_STEEL = { colour: [0.62, 0.24, 0.21], kind: KINDS.steel, open: 1 };
const BLUE = { colour: [0.1, 0.28, 0.56], kind: KINDS.hull, open: 1 };
const DUSK = { colour: [0.34, 0.29, 0.28], kind: KINDS.steel, open: 1 };

// One drum on its legs. The first one goes down further, with a second walkway.
function buildDrum(welder, { at: [x, z], radius, top, bottom }, disc, isLong) {
  const { detail } = welder;
  const sides = [14, 26, 44][detail];
  const down = top - bottom;
  let rings = [[0, 0.1], [0, radius - 0.7], [0.3, radius - 0.1], [0.7, radius], [down * 0.55, radius], [down * 0.76, radius * 0.86], [down * 0.92, radius * 0.5], [down, 0.1]];
  if (isLong) {
    rings = [[0, 0.1], [0, radius - 0.7], [0.3, radius - 0.1], [0.7, radius], [5.2, radius], [5.3, radius * 0.8], [down - 0.3, radius * 0.8], [down, radius * 0.7], [down, 0.1]];
  }
  welder.turned([x, top, z], [0, -1, 0], rings, sides, WHITE);
  welder.turned([x, top - 0.9, z], [0, -1, 0], [[0, radius + 0.05], [0.34, radius + 0.05]], sides, HAZARD);
  if (isLong) {
    welder.turned([x, bottom + 1.2, z], [0, -1, 0], [[0, radius * 0.8 + 0.05], [0.7, radius * 0.8 + 0.05]], sides, HAZARD);
    buildRingWalk(welder, [x, z], radius + 1.2, bottom + 0.2, radius * 0.78, LIGHT, { hasRail: false });
  }
  buildRingWalk(welder, [x, z], disc.radius, disc.height, radius - 0.1, DUSK);
  // The upper ledge with its rail and a few red lamps.
  buildRingWalk(welder, [x, z], radius + 0.9, top + 0.02, radius - 0.6, DUSK);
  for (const angle of [0.6, 2.7, 4.8]) {
    welder.box([x + Math.cos(angle) * (radius + 0.94), top - 0.16, z + Math.sin(angle) * (radius + 0.94)], [0.3, 0.2, 0.3], RED_LAMP);
  }
  // Legs in pairs that lean to and fro, with flat feet and pins.
  const legs = [6, 8, 8][detail];
  for (let index = 0; index < legs; index += 1) {
    const angle = (index / legs) * Math.PI * 2 + 0.3;
    const turn = angle + (Math.PI / legs) * (1 - (index % 2) * 2) * 0.9;
    const foot = [x + Math.cos(angle) * (radius - 1.1), top, z + Math.sin(angle) * (radius - 1.1)];
    const headX = x + Math.cos(turn) * (radius - 0.6);
    const headZ = z + Math.sin(turn) * (radius - 0.6);
    welder.pipe([foot, [headX, underAt(headZ, headX) + 0.2, headZ]], 0.26, DUSK, 6 + detail * 3);
    welder.box([foot[0], top + 0.2, foot[2]], [0.9, 0.4, 0.9], GREY);
    welder.box([headX, underAt(headZ, headX) - 0.2, headZ], [1, 0.5, 1], GREY);
  }
  // Between the legs: a core of pipes and a tank.
  welder.turned([x, top, z], [0, 1, 0], [[0, 1.8], [2.6, 1.8], [3, 1.4], [underAt(z, x) - top, 1.4]], sides, { colour: [0.24, 0.24, 0.26], kind: KINDS.ribs, open: 1 });
  if (detail > 0) {
    for (let index = 0; index < 5; index += 1) {
      const angle = index * 1.26 + 0.7;
      welder.pipe([[x + Math.cos(angle) * 2.4, top, z + Math.sin(angle) * 2.4], [x + Math.cos(angle) * 2.4, underAt(z, x) - 0.4, z + Math.sin(angle) * 2.4]], 0.12, FRAME, 6);
    }
    // Black marks and a door on the body.
    for (const angle of [1.2, 2.2, 3.6, 5]) {
      const way = [Math.cos(angle), Math.sin(angle)];
      welder.box([x + way[0] * radius, top - 2.2, z + way[1] * radius], [0.3 + Math.abs(way[1]) * 0.9, 0.9, 0.3 + Math.abs(way[0]) * 0.9], DARK);
    }
  }
}

// The cage: a shaft of red posts and nets with a floor in it.
function buildCage(welder) {
  const { detail } = welder;
  const [left, right, front, back, floor] = DECKS.cage.box;
  buildDeck(welder, DECKS.cage);
  const top = underAt((front + back) / 2, right) + 0.4;
  const foot = floor - 9;
  for (const x of [left, right]) {
    for (const z of [front, back]) {
      welder.box([x, (top + foot) / 2, z], [0.6, top - foot, 0.6], RED_STEEL);
      // Deep edges make girders of the posts.
      welder.box([x, (floor + 3), z], [0.9, 0.5, 0.9], LIGHT);
      welder.box([x, (floor + 8), z], [0.9, 0.5, 0.9], LIGHT);
    }
  }
  const net = { ...NET, colour: [0.42, 0.22, 0.2] };
  for (const [from, to] of [[floor + 0.2, floor + 7.8], [floor + 8.4, top - 1]]) {
    const high = to - from;
    const sheet = [[0, 0], [5.2, 0], [5.2, high], [0, high]];
    welder.quad([left, from, back], [right, from, back], [right, to, back], [left, to, back], net, sheet);
    welder.quad([right, from, front], [right, from, back], [right, to, back], [right, to, front], net, sheet);
  }
  for (const y of [floor - 0.2, floor + 8, top - 0.6, foot + 0.4]) {
    for (const [fromX, fromZ, toX, toZ] of [[left, front, right, front], [right, front, right, back], [right, back, left, back], [left, back, left, front]]) {
      welder.bar([fromX, y, fromZ], [toX, y, toZ], 0.3, 0.5, RED_STEEL);
    }
  }
  for (const x of [left, right]) {
    welder.bar([x, floor + 0.2, front], [x, floor + 3, back], 0.24, 0.3, RED_STEEL);
    welder.bar([x, foot + 0.4, back], [x, floor - 0.4, front], 0.24, 0.3, RED_STEEL);
  }
  welder.box([(left + right) / 2, floor + 7.4, back + 0.3], [1.8, 0.2, 0.2], RED_LAMP);
  buildLadder(welder, [left + 1.2, foot, back + 0.3], 9, [0, 0, 1], RED_STEEL);
  // A pale tower behind it, whose ladder one sees through the nets.
  buildMast(welder, 9, -1, underAt(-1, 9), -30, { wide: 2, look: LIGHT, hasNet: false });
  welder.box([9, -14, -1], [3.4, 0.3, 3.4], RED_STEEL);
  if (detail > 0) {
    buildCable(welder, [left, floor + 7, front], [10.4, -4, 26], 1.4, 0.05);
  }
}

// The dark walkway with its bent rail, its black posts and a great piston.
function buildDrumWalk(welder) {
  const { detail } = welder;
  const [left, right, front, back, floor] = DECKS.drumWalk.box;
  buildDeck(welder, DECKS.drumWalk);
  welder.railing([[left + 0.1, floor, front], [left + 0.1, floor, back]], DUSK);
  welder.railing([[right - 0.1, floor, front], [right - 0.1, floor, front - 2]], DUSK);
  welder.railing([[right - 0.1, floor, 30.6], [right - 0.1, floor, back]], DUSK);
  for (const [x, z] of [[left + 0.4, 28], [right - 0.3, 24], [left + 0.4, 13], [right - 0.3, 10]]) {
    const top = underAt(z, x);
    welder.box([x, (top + floor) / 2, z], [0.7, top - floor, 0.9], DARK);
    welder.box([x, floor + 0.2, z], [1.2, 0.4, 1.4], FRAME);
  }
  // The piston: a pale sleeve, a bright rod and the eye at its foot.
  const sides = [8, 14, 22][detail];
  welder.turned([left - 1.6, 9, 20], [0, -1, 0], [[0, 0.8], [6, 0.8], [6.1, 0.94], [7, 0.94], [7.1, 0.5], [11, 0.5], [11.1, 0.9], [12, 0.9], [12.2, 0.1]], sides, LIGHT);
  welder.turned([left - 2.6, -4.4, 20], [1, 0, 0], [[0, 0.1], [0, 1.4], [2, 1.4], [2, 0.1]], sides, PALE);
  welder.box([left - 1.6, -3, 20], [1.4, 1.8, 1.6], PALE);
  // A rusty cone of ribbed plates between the walkway and the drums.
  welder.turned([-3.6, -9, 18], [0, 1, 0], [[0, 0.4], [0.2, 3.6], [1, 4], [5.4, 3], [5.6, 3.2], [6.2, 3.2], [6.3, 0.1]], sides, { colour: [0.44, 0.29, 0.24], kind: KINDS.ribs, open: 1 });
  welder.box([-3.6, -2.4, 18], [2.4, 0.8, 2.4], DARK);
  for (const x of [-5.4, -1.8]) {
    welder.pipe([[x, -2.8, 18], [x + 1, underAt(18, x + 1), 16]], 0.3, DUSK, 6 + detail * 2);
  }
  // Girders under the walkway, back to the drums.
  for (const z of [38, 27, 15]) {
    welder.truss([left, floor - 0.8, z], [-6, floor - 0.8, z], { wide: 0.5, high: 0.8, bay: [3, 2, 1.4][detail], thick: 0.13, strut: 0.08, look: DUSK, sides: "left" });
  }
}

export function buildDrums(welder) {
  DRUMS.forEach((drum, index) => {
    buildDrum(welder, drum, DISCS[index + 1], index === 0);
  });
  buildDrumWalk(welder);
  // White lamps right under the hull.
  for (const [x, z] of [[-6, 46], [4, 40], [16, 34], [-8, 30]]) {
    welder.box([x, underAt(z, x) - 0.3, z], [1.6, 0.4, 0.6], WHITE_LAMP);
  }
}

export function buildCageSide(welder) {
  const { detail } = welder;
  buildCage(welder);
  // The blue tank: worn paint, white spots, a pale nose.
  const sides = [12, 22, 36][detail];
  welder.turned([22, -4, 18], [0, 0, -1], [[0, 0.1], [0.2, 1.6], [1, 2.9], [2.2, 3.5], [8.4, 3.5], [9.6, 2.9], [10.4, 1.6], [10.6, 0.1]], sides, BLUE);
  welder.turned([22, -4, 14.6], [0, 0, -1], [[0, 3.54], [0.5, 3.54]], sides, PAINT);
  welder.turned([22, -4, 11], [0, 0, -1], [[0, 3.54], [0.3, 3.54]], sides, DARK);
  for (const z of [15.6, 10]) {
    welder.pipe([[22, -0.6, z], [22, underAt(z, 22), z]], 0.3, DUSK, 6 + detail * 2);
  }
  buildTank(welder, [27.4, -1, 14], [0, 0, 1], 1.4, 7);
}

// One platform on its post: a pale rim with round corners, rows of studs in it, and
// the thick post in a flared shoe.
function buildPosted(welder, box, postX, postZ, isLong) {
  const { detail } = welder;
  const [left, right, front, back, floor] = box;
  const cut = 1.5;
  const rim = [
    [left + cut * 0.3, front - cut], [left + cut, front - cut * 0.3], [left + cut * 1.8, front], [right - cut * 1.4, front], [right - cut * 0.3, front - cut * 0.4], [right, front - cut * 1.4],
    [right, back + cut * 1.4], [right - cut * 0.4, back + cut * 0.3], [right - cut * 1.4, back], [left + cut * 1.4, back], [left + cut * 0.4, back + cut * 0.3], [left, back + cut * 1.4],
  ];
  const middle = [(left + right) / 2, (front + back) / 2];
  const at = (share, y) => {
    return rim.map(([x, z]) => {
      return [middle[0] + (x - middle[0]) * share, y, middle[1] + (z - middle[1]) * share];
    });
  };
  welder.skin([at(0.93, floor), at(0.01, floor)], FLOORS.tiles, {
    isRound: true,
    sheetAt([x, , z]) {
      return [x, z];
    },
  });
  welder.skin([at(0.93, floor), at(0.93, floor + 0.12), at(0.97, floor + 0.16), at(1, floor + 0.1), at(1, floor - 0.34), at(0.94, floor - 0.42), at(0.4, floor - 0.7), at(0.02, floor - 0.72)], PALE, { isRound: true, sharp: 0.7 });
  const sides = [10, 18, 28][detail];
  const top = underAt(postZ, postX) + 1;
  welder.turned([postX, floor, postZ], [0, 1, 0], [[0, 0.95], [0.3, 0.92], [1.5, 0.74], [1.6, 0.6], [top - floor, 0.6]], sides, PALE);
  for (let index = 0; index < 8; index += 1) {
    const angle = (index / 8) * Math.PI * 2;
    welder.bar([postX + Math.cos(angle) * 0.96, floor + 0.1, postZ + Math.sin(angle) * 0.96], [postX + Math.cos(angle) * 0.74, floor + 1.5, postZ + Math.sin(angle) * 0.74], 0.1, 0.14, DUSK);
  }
  // It goes on below the platform and ends in a bent foot.
  let down = 4;
  if (isLong) {
    down = 7;
  }
  welder.turned([postX, floor - 0.6, postZ], [0, -1, 0], [[0, 0.7], [0.5, 0.5], [down, 0.5], [down + 0.1, 0.7], [down + 0.6, 0.7], [down + 0.8, 0.1]], sides, DUSK);
  welder.bar([postX, floor - 2, postZ], [middle[0] - 1.6, floor - 0.6, middle[1]], 0.2, 0.24, DUSK);
  welder.box([left + cut * 1.2, floor - 0.2, front - 0.1], [0.4, 0.2, 0.24], RED_LAMP);
}

// The white block of the hull beside the platforms, with pipes in a deep groove
// along its lower edge, and the swollen white wall at its end.
function buildWhiteBlock(welder) {
  const { detail } = welder;
  const outline = [[1.6, 16], [1.6, -3.6], [2.2, -4.4], [4.4, -4.8], [4.8, -6.4], [3.4, -6.8], [3.6, -8.6], [5.4, -9.8], [38, -9.8], [40, -8], [40, 20]];
  const rows = [[3, 0.9], [2, 1], [-30, 1], [-42, 1], [-43, 0.96]].map(([z, share]) => {
    return outline.map(([x, y]) => {
      return [20 + (x - 20) * share, 4 + (y - 4) * share, z];
    });
  });
  welder.skin(rows, WHITE, {
    sharp: 0.8,
    lookAt(row, column) {
      if (column === 3 || column === 4) {
        return DARK;
      }
      return WHITE;
    },
  });
  for (const row of [rows[0], rows[rows.length - 1]]) {
    welder.skin([row, row.map(([, , z]) => {
      return [20, 6, z];
    })], WHITE, {
      sheetAt([x, y]) {
        return [x, y];
      },
    });
  }
  const sides = 6 + detail * 5;
  for (const [x, y, radius] of [[4.1, -5.3, 0.34], [3.7, -6.1, 0.24], [2.9, -7.4, 0.2]]) {
    welder.pipe([[x, y, 1.6], [x, y, -42]], radius, GREY, sides);
  }
  for (let z = 0; z > -41; z -= [8, 5, 3.4][detail]) {
    welder.box([3.5, -5.8, z], [1.3, 2.4, 0.5], LIGHT);
  }
  // Plates with their own edges, rows of black slits, stencils and grips.
  for (const [z, y, wide, high] of [[-5, 3, 7, 7], [-14, 5.4, 8, 4], [-24, 2.6, 9, 8.4], [-35, 5, 8, 5]]) {
    welder.box([1.6, y, z], [0.24, high, wide], WHITE, "right");
  }
  for (let index = 0; index < [4, 9, 16][detail]; index += 1) {
    const z = -1 - index * 2.5;
    welder.box([1.56, -1.8, z], [0.2, 0.5, 1.3], DARK, "right");
  }
  welder.box([1.46, 7.6, -20], [0.2, 0.36, 38], { colour: [0.5, 0.2, 0.18], kind: KINDS.steel, open: 1 }, "right");
  if (detail > 0) {
    for (let index = 0; index < 18; index += 1) {
      const z = -1 - chanceAt(index, 3, 19) * 39;
      welder.box([1.5, -2.6 + chanceAt(index, 5, 19) * 12, z], [0.3, 0.3 + chanceAt(index, 6, 19) * 0.6, 0.4 + chanceAt(index, 7, 19)], [GREY, DARK, LIGHT][index % 3], "right");
    }
  }
  // The swollen wall: a wide white drum that stands across the way on.
  const round = [16, 30, 52][detail];
  welder.turned([12, 11, -47], [0, -1, 0], [[0, 7], [1.6, 7.2], [1.7, 7.9], [2.4, 8.2], [4, 9], [9, 9.7], [14, 9.4], [18.6, 7.8], [21, 5], [21.6, 0.1]], round, WHITE);
  welder.turned([12, 9.4, -47], [0, -1, 0], [[0, 7.26], [0.9, 8.1]], round, { colour: [0.08, 0.085, 0.1], kind: KINDS.ribs, open: 1 });
}

// Three platforms on posts, the last one with the chest.
export function buildPosts(welder) {
  buildWhiteBlock(welder);
  buildPosted(welder, DECKS.postOne.box, -1.9, -7.4, false);
  buildPosted(welder, DECKS.postTwo.box, -3.8, -20.6, true);
  buildPosted(welder, DECKS.postThree.box, -1.8, -34, false);
  const [, , , , floor] = DECKS.postThree.box;
  // The chest is shut: a white case with a cold light in its seam.
  welder.within([-4.6, floor, -34.8], [0.94, 0, 0.34], [0, 1, 0], [-0.34, 0, 0.94], () => {
    buildCrate(welder, 0, 0, 0, 2.3, 1.4);
    welder.box([0, 0.62, 0], [2.36, 0.07, 1.46], lampLook([0.6, 0.86, 1], 0.9));
    welder.box([0, 0.5, 0.74], [0.5, 0.4, 0.1], lampLook([0.6, 0.86, 1], 0.7));
  });
}

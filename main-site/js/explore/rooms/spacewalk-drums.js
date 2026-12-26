// Explore: the white drums that hang from the hull of the Morning Star on slanted
// legs, with round walkways and stripes of warning, the dark walkway beside them,
// the red cage, the blue tank, and the platforms on their posts, up to the chest.
import { DECKS, DISCS, DRUMS, underAt } from "./spacewalk-plan.js";
import { KINDS, acrossOf, add, unitOf } from "./spacewalk-welder.js";
import { DARK, FRAME, GREY, lampLook, rounded } from "./spacewalk-hull.js";
import {
  FLOORS, HAZARD, LIGHT, NET, PAINT, PALE, RED_LAMP, WHITE_LAMP, buildCable, buildCrate, buildDeck, buildLadder, buildMast, buildTank,
} from "./spacewalk-parts.js";
import { buildRingWalk } from "./spacewalk-start.js";

const CAGE_GREEN = { colour: [0.3, 0.33, 0.32], kind: KINDS.steel, open: 1 };
const RED_NET = { colour: [0.62, 0.26, 0.24], kind: KINDS.steel, open: 1 };
const BLUE = { colour: [0.11, 0.17, 0.27], kind: KINDS.hull, open: 1 };
// The pots are pale and stained; their rims, their tops and their legs have the colour
// of copper.
const POT = { colour: [0.82, 0.78, 0.76], kind: KINDS.smeared, open: 1 };
const LIMB = { colour: [0.8, 0.62, 0.52], kind: KINDS.steel, open: 1 };
const COPPER = { colour: [0.68, 0.49, 0.41], kind: KINDS.steel, open: 1 };
const BODY = { colour: [0.84, 0.88, 0.94], kind: KINDS.smeared, open: 1 };
const PIPE = { colour: [0.2, 0.2, 0.23], kind: KINDS.gloss, open: 1 };
const RIM = { colour: [0.56, 0.47, 0.46], kind: KINDS.steel, open: 1 };
const DUSK = { colour: [0.34, 0.29, 0.28], kind: KINDS.steel, open: 1 };

// One low drum on its legs: a broad pot with a ledge at its rim and a walkway of nets
// round it. It has a round bottom, or with `isDouble` a second, slimmer drum below it
// that goes on through the walkway.
function buildDrum(welder, { at: [x, z], radius, top, bottom }, disc, isDouble) {
  const { detail } = welder;
  const sides = [16, 28, 48][detail];
  const down = top - bottom;
  welder.turned([x, top, z], [0, -1, 0], [[0, 0.1], [0, radius - 1.2], [0.5, radius - 1.1], [0.5, radius - 0.5], [0, radius - 0.4], [0.1, radius]], sides, COPPER);
  if (isDouble) {
    const slim = radius * 0.86;
    welder.turned([x, top, z], [0, -1, 0], [[0.1, radius], [2.2, radius], [2.3, radius - 0.1]], sides, POT);
    welder.turned([x, top, z], [0, -1, 0], [[2.3, radius - 0.1], [2.3, radius + 0.55], [2.52, radius + 0.55], [2.6, slim]], sides, COPPER);
    welder.turned([x, top, z], [0, -1, 0], [[2.6, slim], [4.9, slim], [5, slim + 0.1], [5.8, slim + 0.1], [6.3, slim * 0.9], [6.6, slim * 0.6], [6.7, 0.1]], sides, POT);
    welder.turned([x, disc.height + 0.5, z], [0, -1, 0], [[0, slim + 0.05], [0.44, slim + 0.05]], sides, HAZARD);
    // Thin rails on the ledge, and struts pressed into the foot.
    for (let index = 0; index < sides; index += 1) {
      const place = (step, y) => {
        const angle = (step / sides) * Math.PI * 2;
        return [x + Math.cos(angle) * (radius + 0.48), y, z + Math.sin(angle) * (radius + 0.48)];
      };
      welder.bar(place(index, top - 1.5), place(index + 1, top - 1.5), 0.05, 0.05, COPPER);
      welder.bar(place(index, top - 1.9), place(index + 1, top - 1.9), 0.04, 0.04, COPPER);
      if (index % 2 === 0) {
        welder.bar(place(index, top - 2.3), place(index, top - 1.5), 0.05, 0.05, COPPER);
      }
    }
  } else {
    welder.turned([x, top, z], [0, -1, 0], [[0.1, radius], [down * 0.62, radius], [down * 0.74, radius * 0.95], [down * 0.86, radius * 0.8], [down * 0.95, radius * 0.52], [down, 0.1]], sides, POT);
  }
  welder.turned([x, top - 0.36, z], [0, -1, 0], [[0, radius + 0.05], [0.3, radius + 0.05]], sides, HAZARD);
  if (!isDouble) {
    welder.turned([x, top - down * 0.56, z], [0, -1, 0], [[0, radius + 0.06], [0.16, radius + 0.14], [0.32, radius + 0.06]], sides, DARK);
  }
  buildRingWalk(welder, [x, z], disc.radius, disc.height, radius * 0.9, DUSK);
  buildRingWalk(welder, [x, z], radius + 1, top - 0.05, radius - 0.05, COPPER);
  for (const angle of [0.6, 2.7, 4.8]) {
    welder.box([x + Math.cos(angle) * (radius + 1.04), top - 0.2, z + Math.sin(angle) * (radius + 1.04)], [0.3, 0.2, 0.3], RED_LAMP);
  }
  // Pale legs like a V, each pair on one foot, with pins and round eyes.
  const legs = [6, 7, 8][detail];
  for (let index = 0; index < legs; index += 1) {
    const angle = (index / legs) * Math.PI * 2 + 0.3;
    const foot = [x + Math.cos(angle) * (radius - 0.8), top + 0.1, z + Math.sin(angle) * (radius - 0.8)];
    welder.box([foot[0], top + 0.1, foot[2]], [0.8, 0.5, 0.8], GREY);
    for (const aside of [-0.24, 0.24]) {
      const headX = x + Math.cos(angle + aside) * (radius - 0.3);
      const headZ = z + Math.sin(angle + aside) * (radius - 0.3);
      const head = [headX, underAt(headZ, headX) + 0.1, headZ];
      welder.pipe([foot, head], 0.17, LIMB, 6 + detail * 3);
      welder.box([headX, head[1] - 0.2, headZ], [0.6, 0.4, 0.6], LIMB);
    }
  }
  // Little stencils and a hatch on the body.
  if (detail > 0) {
    for (const angle of [1.2, 1.32, 1.44, 3.2, 3.32, 4.9, 5.02, 5.14]) {
      const way = [Math.cos(angle), 0, Math.sin(angle)];
      welder.within([x + way[0] * (radius + 0.02), top - 1.5, z + way[2] * (radius + 0.02)], [-way[2], 0, way[0]], [0, 1, 0], way, () => {
        welder.box([0, 0, 0], [0.3, 0.42, 0.05], DARK);
        welder.box([0, 0, 0.01], [0.14, 0.12, 0.05], POT);
      });
    }
  }
}

// The cage: a slim tower with eight sides, posts of grey green, dark nets and hoops
// round it, softly red inside.
function buildCage(welder) {
  const { detail } = welder;
  const [left, right, front, back, floor] = DECKS.cage.box;
  const middle = [(left + right) / 2, (front + back) / 2];
  const radius = (right - left) / 2;
  const top = underAt(middle[1], middle[0]) + 0.4;
  const foot = floor - 9;
  const corner = (index, y, far = radius) => {
    const angle = ((index + 0.5) / 8) * Math.PI * 2;
    return [middle[0] + Math.cos(angle) * far, y, middle[1] + Math.sin(angle) * far];
  };
  const net = { ...NET, colour: [0.24, 0.25, 0.25] };
  const plate = [];
  for (let index = 0; index < 8; index += 1) {
    plate.push(corner(index, floor));
    welder.bar(corner(index, foot), corner(index, top), 0.22, 0.3, CAGE_GREEN);
    // Hoops, close together above and below the floor.
    for (const y of [foot + 0.6, floor - 4.4, floor - 0.2, floor + 1, floor + 4, floor + 7, top - 1]) {
      welder.bar(corner(index, y, radius + 0.1), corner(index + 1, y, radius + 0.1), 0.18, 0.3, CAGE_GREEN);
    }
    // One goes in at the front, on the side of the drums.
    if (index !== 1 && index !== 2 && index !== 3) {
      const wide = Math.hypot(corner(index, 0)[0] - corner(index + 1, 0)[0], corner(index, 0)[2] - corner(index + 1, 0)[2]);
      for (const [from, to] of [[floor + 1.1, floor + 3.8], [floor + 4.2, floor + 6.8]]) {
        welder.quad(corner(index, from), corner(index + 1, from), corner(index + 1, to), corner(index, to), net, [[0, 0], [wide, 0], [wide, to - from], [0, to - from]]);
      }
      if (index % 2 === 0) {
        welder.bar(corner(index, floor - 4.4), corner(index + 1, floor - 0.2), 0.12, 0.14, CAGE_GREEN);
        welder.bar(corner(index, floor + 7), corner(index + 1, top - 1), 0.12, 0.14, CAGE_GREEN);
      }
    }
  }
  welder.skin([plate, plate.map(() => {
    return [middle[0], floor, middle[1]];
  })], { ...FLOORS.mesh, colour: [0.34, 0.3, 0.3] }, {
    isRound: true,
    sheetAt([x, , z]) {
      return [x, z];
    },
  });
  welder.box([middle[0], floor + 6.6, middle[1] - 1.6], [1.4, 0.14, 0.2], RED_LAMP);
  buildLadder(welder, [middle[0] + 1.2, foot, middle[1] - radius + 0.4], top - foot - 1, [0, 0, 1], CAGE_GREEN);
  // A pale tower behind it, whose ladder one sees through the nets.
  buildMast(welder, 9, -1, underAt(-1, 9), -30, { wide: 1.8, look: LIGHT, hasNet: false });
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
  welder.turned([left - 1.6, 4, 20], [0, -1, 0], [[0, 0.8], [1, 0.8], [6, 0.8], [6.1, 0.94], [7, 0.94], [7.1, 0.5], [11, 0.5], [11.1, 0.9], [12, 0.9], [12.2, 0.1]], sides, LIGHT);
  welder.turned([left - 2.6, -4.4, 20], [1, 0, 0], [[0, 0.1], [0, 1.4], [2, 1.4], [2, 0.1]], sides, PALE);
  welder.box([left - 1.6, -3, 20], [1.4, 1.8, 1.6], PALE);
  // Girders under the walkway, back to the drums.
  for (const z of [38, 27, 15]) {
    welder.truss([left, floor - 0.8, z], [-6, floor - 0.8, z], { wide: 0.5, high: 0.8, bay: [3, 2, 1.4][detail], thick: 0.13, strut: 0.08, look: DUSK, sides: "left" });
  }
}

export function buildDrums(welder) {
  DRUMS.forEach((drum, index) => {
    buildDrum(welder, drum, DISCS[index], index === 0);
  });
  buildDrumWalk(welder);
  // Two quarters of a round platform of red net curl round the last drum, under two
  // red lines of light in the belly.
  const [x, z] = DRUMS[2].at;
  buildRingWalk(welder, [x, z], 10.4, -1.4, 6.6, RED_NET, { from: 0.32, share: 0.25 });
  buildRingWalk(welder, [x, z], 10.4, -5.6, 6.8, RED_NET, { from: 0.04, share: 0.25 });
  for (const [fromX, fromZ, toX, toZ] of [[13.6, 31, 18, 14], [22, 32, 29, 18]]) {
    const from = [fromX, underAt(fromZ, fromX) - 0.16, fromZ];
    const to = [toX, underAt(toZ, toX) - 0.16, toZ];
    welder.bar(from, to, 0.7, 0.2, DARK, { hasEnds: true });
    welder.bar([from[0], from[1] - 0.12, from[2]], [to[0], to[1] - 0.12, to[2]], 0.24, 0.1, lampLook([1, 0.12, 0.1], 0.9), { hasEnds: true });
  }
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
  welder.turned([25, -9, 18], [0, 0, -1], [[0, 0.1], [0.2, 1.4], [1, 2.6], [2.2, 3.1], [8.4, 3.1], [9.6, 2.6], [10.4, 1.4], [10.6, 0.1]], sides, BLUE);
  welder.turned([25, -9, 14.6], [0, 0, -1], [[0, 3.14], [0.5, 3.14]], sides, PAINT);
  welder.turned([25, -9, 11], [0, 0, -1], [[0, 3.14], [0.3, 3.14]], sides, DARK);
  for (const z of [15.6, 10]) {
    welder.pipe([[25, -6, z], [25, underAt(z, 25), z]], 0.3, DUSK, 6 + detail * 2);
  }
  buildTank(welder, [31, -4, 14], [0, 0, 1], 1.4, 7);
}

// One platform on its post: a pale rim with round corners, rows of studs in it, and
// the thick post in a flared shoe.
function buildPosted(welder, box, postX, postZ, isLong) {
  const { detail } = welder;
  const [left, right, front, back, floor] = box;
  const middle = [(left + right) / 2, (front + back) / 2];
  // Longer than wide, like a shield: its point looks back the way one comes.
  const rim = [
    [left + 0.2, front - 2.9], [left + 0.9, front - 1.5], [middle[0] - 0.7, front - 0.2], [middle[0] + 0.5, front - 0.1], [right - 0.8, front - 1.3], [right - 0.1, front - 2.7],
    [right, back + 1.6], [right - 0.5, back + 0.4], [right - 1.6, back], [left + 1.6, back], [left + 0.5, back + 0.4], [left, back + 1.6],
  ];
  const at = (share, y) => {
    return rim.map(([x, z]) => {
      return [middle[0] + (x - middle[0]) * share, y, middle[1] + (z - middle[1]) * share];
    });
  };
  welder.skin([at(0.965, floor), at(0.01, floor)], { colour: [0.4, 0.34, 0.34], kind: KINDS.mesh, open: 1 }, {
    isRound: true,
    sheetAt([x, , z]) {
      return [x, z];
    },
  });
  welder.skin([at(0.965, floor), at(0.965, floor + 0.08), at(0.985, floor + 0.1), at(1, floor + 0.06), at(1, floor - 0.16), at(0.96, floor - 0.24), at(0.9, floor - 0.2)], RIM, { isRound: true, sharp: 0.7 });
  const sides = [10, 18, 28][detail];
  // It stops short of the great body that leans over it, and a block holds it there.
  let top = underAt(postZ, postX) + 1;
  if (postZ < -30) {
    // The last one carries the pipes along the foot of the body.
    top = BODY_FOOT - 0.9;
    welder.box([postX + 0.1, top - 0.1, postZ], [1.5, 0.5, 1.3], DUSK);
  } else if (postZ < -18) {
    top = -6.6;
    welder.box([postX, top - 0.4, postZ], [1.02, 1.1, 1.3], RIM);
  }
  welder.turned([postX, floor, postZ], [0, 1, 0], [[0, 0.92], [0.2, 0.86], [0.7, 0.56], [1.3, 0.44], [1.4, 0.38], [top - floor, 0.38], [top - floor, 0.02]], sides, RIM);
  for (let index = 0; index < 8; index += 1) {
    const angle = (index / 8) * Math.PI * 2;
    welder.bar([postX + Math.cos(angle) * 0.94, floor + 0.06, postZ + Math.sin(angle) * 0.94], [postX + Math.cos(angle) * 0.5, floor + 1.2, postZ + Math.sin(angle) * 0.5], 0.1, 0.14, DUSK);
  }
  // It goes on below the platform and ends in a bent foot.
  let down = 4;
  if (isLong) {
    down = 7;
  }
  welder.turned([postX, floor - 0.6, postZ], [0, -1, 0], [[0, 0.7], [0.5, 0.5], [down, 0.5], [down + 0.1, 0.7], [down + 0.6, 0.7], [down + 0.8, 0.1]], sides, DUSK);
  welder.bar([postX, floor - 2, postZ], [middle[0] - 1.6, floor - 0.6, middle[1]], 0.2, 0.24, DUSK);
  welder.box([middle[0] - 0.4, floor - 0.1, front - 0.1], [0.4, 0.2, 0.24], RED_LAMP);
}

// A pipe in one piece: every corner of its way is cut into two soft bends, with a ring
// across each, so that no gap opens on the outer side. Its way may not run along x.
function buildBentPipe(welder, corners, radius, look, sides) {
  const places = [corners[0]];
  for (let index = 1; index < corners.length - 1; index += 1) {
    for (const neighbour of [corners[index - 1], corners[index + 1]]) {
      const way = unitOf(add(neighbour, corners[index], -1));
      places.push(add(corners[index], way, 0.4));
    }
  }
  places.push(corners[corners.length - 1]);
  const rings = places.map((place, index) => {
    // A ring lies halfway between the ways of the pieces before and after it.
    let along = [0, 0, 0];
    if (index > 0) {
      along = add(along, unitOf(add(place, places[index - 1], -1)));
    }
    if (index < places.length - 1) {
      along = add(along, unitOf(add(places[index + 1], place, -1)));
    }
    const [side, above] = acrossOf(unitOf(along), [1, 0, 0]);
    const ring = [];
    for (let step = 0; step < sides; step += 1) {
      const angle = (step / sides) * Math.PI * 2;
      ring.push(add(add(place, side, Math.cos(angle) * radius), above, Math.sin(angle) * radius));
    }
    return ring;
  });
  welder.skin(rings, look, { isRound: true, sharp: 0.45 });
}

// The great flat body of the hull that leans over the platforms: a tall pale wall
// whose lower edge ends a man's height over the last one, with dark pipes along its
// foot. Each row is [z, how far down it reaches]: over the first platform it is only
// a roof, then it closes in.
const SWELL = [[-5.4, 0.42], [-6.4, 0.46], [-11, 0.52], [-15, 0.6], [-19, 0.7], [-22, 0.742], [-32, 0.742], [-43, 0.742]];
const BODY_TOP = 7.5;
const BODY_FOOT = -8.9;

// How far to the right the leaning side is at a height.
function leanAt(y) {
  return -5.6 + (3 - y) * 0.235;
}

function buildGreatBody(welder) {
  const { detail } = welder;
  const pieces = 2 + detail * 2;
  const rows = SWELL.map(([z, share]) => {
    const low = BODY_TOP - 22.1 * share;
    return rounded([
      [leanAt(BODY_TOP), BODY_TOP], [leanAt(low), low], [leanAt(low) + 1.5, low - 0.2], [leanAt(low) + 1.7, low + 1], [26, low + 1.4], [26, BODY_TOP],
    ], 0.5, pieces).map(([x, y]) => {
      return [x, y, z];
    });
  });
  // Only its side and its lip are white: under it, it is dark.
  welder.skin(rows, BODY, {
    isRound: true,
    sharp: 0.6,
    lookAt(row, column) {
      const side = Math.floor(column / (pieces + 1));
      if (side === 2 || side === 3) {
        return DARK;
      }
      return BODY;
    },
  });
  for (const row of [rows[0], rows[rows.length - 1]]) {
    welder.skin([row, row.map(([, , z]) => {
      return [10, 3, z];
    })], BODY, {
      isRound: true,
      sheetAt([x, y]) {
        return [x, y];
      },
    });
  }
  const onSide = (z, y, out) => {
    return [leanAt(y) - out, y, z];
  };
  // A seam along its foot and two that run up.
  welder.quad(onSide(-22, BODY_FOOT + 1.3, 0.02), onSide(-42.8, BODY_FOOT + 1.3, 0.02), onSide(-42.8, BODY_FOOT + 1.35, 0.02), onSide(-22, BODY_FOOT + 1.35, 0.02), DARK);
  for (const z of [-25.4, -36.6]) {
    welder.quad(onSide(z, BODY_TOP - 1, 0.02), onSide(z - 0.07, BODY_TOP - 1, 0.02), onSide(z - 0.07, BODY_FOOT + 1.35, 0.02), onSide(z, BODY_FOOT + 1.35, 0.02), DARK);
  }
  // Small lids and a handle.
  if (detail > 0) {
    for (const [z, y] of [[-30, -4.6], [-34.4, -1.8], [-39.6, -6.2]]) {
      welder.box(onSide(z, y, 0.02), [0.1, 0.5, 0.36], GREY);
      welder.box(onSide(z, y, 0.07), [0.1, 0.3, 0.16], DARK);
    }
  }
  // Fat and thin pipes along its foot, that bend up into it at both ends, with
  // clamps that hold them. The posts end under them.
  const sides = 7 + detail * 5;
  for (const [x, down, radius, look] of [[-2, 0.72, 0.42, PIPE], [-1, 0.98, 0.5, PIPE], [-2.62, 0.36, 0.14, GREY], [-1.5, 1.5, 0.16, GREY]]) {
    const y = BODY_FOOT - down;
    buildBentPipe(welder, [
      [x + 1.8, y + 3, -21.2], [x + 0.5, y + 0.5, -22.6], [x, y, -24], [x, y, -39.4], [x + 0.5, y + 0.5, -40.6], [x + 1.8, y + 3, -41.5],
    ], radius, look, sides);
  }
  for (let z = -25; z > -39.4; z -= [8, 4, 2.6][detail]) {
    welder.box([-1.56, BODY_FOOT - 0.5, z], [2.4, 0.16, 0.3], DARK);
    welder.box([-2.02, BODY_FOOT - 0.72, z], [0.98, 0.98, 0.22], FRAME);
  }
}

// Three platforms on posts, the last one with the chest.
export function buildPosts(welder) {
  buildGreatBody(welder);
  buildPosted(welder, DECKS.postOne.box, -1.8, -7, false);
  buildPosted(welder, DECKS.postTwo.box, -3.8, -20, true);
  buildPosted(welder, DECKS.postThree.box, -2, -34.6, false);
  const [, , , , floor] = DECKS.postThree.box;
  // The chest is shut: a white case with a cold light in its seam.
  welder.within([-4.6, floor, -34.8], [0.94, 0, 0.34], [0, 1, 0], [-0.34, 0, 0.94], () => {
    buildCrate(welder, 0, 0, 0, 2.3, 1.4);
    welder.box([0, 0.62, 0], [2.36, 0.07, 1.46], lampLook([0.6, 0.86, 1], 0.9));
    welder.box([0, 0.5, 0.74], [0.5, 0.4, 0.1], lampLook([0.6, 0.86, 1], 0.7));
  });
}

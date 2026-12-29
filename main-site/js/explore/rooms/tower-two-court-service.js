// Explore: the service way of the Tower of Destiny 2: a narrow walk of plates and
// gratings from Shaxx's deck to the north, along the outer wall of the gallery and over
// a deep gap with machines, to the covered way with its dark red carpet and the
// horseshoe arch of the inner yard.
import { FOYER, GALLERY, LEVELS, WAY } from "./tower-two-plan.js";
import { DECK, SERVICE } from "./tower-two-court-plan.js";
import { add, chanceAt } from "./tower-two-welder.js";
import { PAINTS, airBox, archBand, archWall, barrel, crate, girder, ivy, look, lump, pane, patch, pipes, plane, sail, signOn, slab, wallLamp } from "./tower-two-parts.js";
import { shrub } from "./tower-two-tree.js";

const ROOF = LEVELS.roof;
const PALE = look("facade", [0.48, 0.45, 0.445]);
const NAVY = look("facade", [0.15, 0.17, 0.31]);
const DARK_STONE = look("facade", [0.62, 0.6, 0.6]);
const FRAME = look("steel", [0.62, 0.64, 0.68]);
const PIPE = look("steel", [0.74, 0.72, 0.68]);
const WHITE = look("steel", [0.78, 0.78, 0.76]);
const BLUE_PLATE = look("plate", [0.5, 0.55, 0.74]);
const ORANGE = look("steel", [0.82, 0.38, 0.2]);
const RED = look("cloth", [0.8, 0.12, 0.08]);

// A wall that is navy below and pale above, on a plane.
function painted(w, on, [from, to], line, top, low = 0) {
  patch(w, on, [from, to, low, line], NAVY);
  patch(w, on, [from, to, line, top], PALE);
}

// The places of a pipe with its bends made round: each corner becomes a short curve.
function rounded(places, by, steps) {
  if (steps === 0) {
    return places;
  }
  const line = [places[0]];
  for (let index = 1; index < places.length - 1; index += 1) {
    const corner = places[index];
    const ends = [places[index - 1], places[index + 1]].map((place) => {
      const way = add(place, corner, -1);
      const length = Math.hypot(way[0], way[1], way[2]);
      return add(corner, way, Math.min(by, length * 0.45) / length);
    });
    for (let step = 0; step <= steps; step += 1) {
      const share = step / steps;
      line.push([0, 1, 2].map((axis) => {
        return ends[0][axis] * (1 - share) ** 2 + corner[axis] * 2 * share * (1 - share) + ends[1][axis] * share ** 2;
      }));
    }
  }
  line.push(places[places.length - 1]);
  return line;
}

// The outer walls of the gallery's west side, down to the great wall.
function gallerySide(w) {
  const shine = [];
  const { right, low } = SERVICE;
  const back = GALLERY.north;
  const corner = 32.8;
  const on = plane([right, 0, back], [0, 1]);
  const uOf = (z) => {
    return z - back;
  };
  patch(w, on, [0, uOf(corner), low, 0], DARK_STONE);
  painted(w, on, [uOf(WAY.front), uOf(corner)], 2.7, ROOF);
  painted(w, on, [0, uOf(WAY.back)], 0.7, ROOF);
  patch(w, on, [uOf(WAY.back), uOf(WAY.front), 4, ROOF], PALE);
  // Its corner by the deck, and the short side that looks at the City.
  const south = plane([right, 0, corner], [1, 0]);
  painted(w, south, [0, 6], 2.7, ROOF);
  patch(w, south, [0, 6, low, 0], DARK_STONE);
  const inner = plane([right + 6, 0, corner], [0, -1]);
  painted(w, inner, [0, corner - DECK.back], 2.7, ROOF);
  lump(w, on, [0, uOf(corner) + 0.08, ROOF - 0.5, ROOF - 0.02], -0.2, 0.5, PAINTS.concrete());
  lump(w, on, [0, uOf(corner) + 1.2, ROOF - 0.1, ROOF + 0.6], 0, 0.36, PAINTS.cast());
  w.railing([[right - 0.2, ROOF + 0.6, back], [right - 0.2, ROOF + 0.6, 34]], PAINTS.dark(), { high: 0.7, step: 2.4, bars: 2 });
  ivy(w, on(uOf(-4), ROOF + 0.6, 0.4), on(uOf(12), ROOF + 0.6, 0.4), 2, [-1, 0, 0], PAINTS.leaf(), 241);
  ivy(w, on(uOf(22), ROOF + 0.6, 0.4), on(uOf(33.6), ROOF + 0.6, 0.4), 1.7, [-1, 0, 0], PAINTS.leaf(), 242);
  // White signs on the navy: arrows to the Courtyard, and a round disc over them.
  const mark = look("cloth", [0.84, 0.86, 0.9]);
  for (let index = 0; index < 3; index += 1) {
    const u = uOf(WAY.front + 0.5);
    const v = 2 - index * 0.5;
    for (const up of [-1, 1]) {
      w.quad(on(u, v, 0.02), on(u + 0.1, v, 0.02), on(u + 0.32, v + up * 0.2, 0.02), on(u + 0.22, v + up * 0.2, 0.02), mark);
    }
    // A line of small print beside each arrow.
    for (let letter = 0; letter < 6 - index * 2; letter += 1) {
      patch(w, on, [u + 0.5 + letter * 0.2, u + 0.63 + letter * 0.2, v - 0.1, v + 0.1], mark, 0.02);
    }
  }
  const disc = Array.from({ length: 20 }, (empty, index) => {
    const turn = (index / 20) * Math.PI * 2;
    return on(uOf(WAY.front + 1.5) + Math.cos(turn) * 0.62, 3.5 + Math.sin(turn) * 0.62, 0.02);
  });
  for (let index = 1; index < 19; index += 2) {
    w.quad(disc[0], disc[index], disc[index + 1], disc[(index + 2) % 20], look("plaster", [0.8, 0.78, 0.72]));
  }
  // The bundle of pale pipes along its foot, which climbs round the corner.
  for (let index = 0; index < 3; index += 1) {
    const out = 0.16 + index * 0.06;
    const step = index * 0.23;
    const at = (z, v) => {
      return on(uOf(z), v, out);
    };
    w.pipe(rounded([at(WAY.front + 0.4, 0.2 + step), at(28.2, 0.2 + step), at(28.7, 0.36 + step), at(29.3, 1.14 + step), at(29.8, 1.3 + step), at(corner + out, 1.3 + step), [right + 1.4, 1.3 + step, corner + out], [right + 1.8, 1.42 + step, corner + out], [right + 2.3, 1.86 + step, corner + out], [right + 2.7, 2 + step, corner + out], [right + 5.9, 2 + step, corner + out]], 0.3, [0, 2, 4][w.detail]), 0.1, PIPE, [5, 8, 10][w.detail]);
  }
  for (const z of [21.6, 24, 26.4, 30.6]) {
    let level = 0.1;
    if (z > 29) {
      level = 1.1;
    }
    lump(w, on, [uOf(z), uOf(z) + 0.05, level + 0.06, level + 0.76], 0, 0.42, PAINTS.steel());
  }
  // North of the covered way: a tall duct, pipes with flanges and orange cloths.
  w.pipe([on(uOf(12.6), low, 0.5), on(uOf(12.6), 3.8, 0.5), on(uOf(12), 4.4, 0.5), on(uOf(2), 4.4, 0.5)], 0.36, look("steel", [0.22, 0.34, 0.62]), [8, 12, 16][w.detail]);
  pipes(w, [on(uOf(-3), 1.3, 0.3), on(uOf(11.4), 1.3, 0.3), on(uOf(11.4), low, 0.3)], 3, 0.13, PIPE, [0, 1, -0.4]);
  for (const [z, long] of [[10.2, 2.4], [8.9, 3], [7.5, 2]]) {
    patch(w, on, [uOf(z), uOf(z) + 0.8, 4 - long, 4], look("rug", [0.72, 0.3, 0.12]), 0.72);
  }
  w.bar(on(uOf(7), 4.02, 0.72), on(uOf(11.4), 4.02, 0.72), 0.07, 0.07, PAINTS.dark());
  shine.push(wallLamp(w, on, [uOf(24.6), 3.4], [1, 0.9, 0.74], { long: 0.9, open: 1 }));
  return shine;
}

// The walk itself: plate, a step, a long grating over pipes, and plate again.
function walk(w) {
  const { left, right, front, net, low } = SERVICE;
  const middle = (left + right) / 2;
  const wide = right - left;
  const pale = look("plate", [0.6, 0.6, 0.6]);
  slab(w, left, right, 34.4, front, 0, pale);
  slab(w, left, right, net + 0.8, 34.4, 0, BLUE_PLATE);
  for (let step = 0; step < 2; step += 1) {
    w.box([middle, -0.06, net + 0.2 + step * 0.4], [wide - 0.5, 0.05, 0.3], PAINTS.grate());
  }
  slab(w, left, right, WAY.front + 1, net, -0.02, look("net", [0.46, 0.48, 0.54]));
  slab(w, left, right, WAY.front, WAY.front + 1, 0, pale);
  // The bars of the grating, and pipes that shine through it.
  for (let index = 0; index <= [4, 8, 12][w.detail]; index += 1) {
    const z = WAY.front + 1 + ((net - WAY.front - 1) * index) / [4, 8, 12][w.detail];
    w.box([middle, -0.07, z], [wide, 0.08, 0.07], PAINTS.steel(), "bottom");
  }
  for (const [x, radius, paint] of [[left + 0.8, 0.2, look("steel", [0.24, 0.36, 0.66])], [left + 1.6, 0.26, PIPE], [left + 2.6, 0.2, PAINTS.steel()], [left + 3.3, 0.16, look("steel", [0.24, 0.36, 0.66])]]) {
    w.pipe([[x, -0.9, WAY.back], [x, -0.9, front - 1]], radius, paint, [6, 8, 12][w.detail]);
  }
  slab(w, left, right, WAY.back, front, -1.6, PAINTS.shade(0.3));
  // Beams at its sides, orange towards the gap, and its feet.
  w.bar([left, -0.24, WAY.front], [left, -0.24, front], 0.2, 0.4, ORANGE);
  w.bar([left, -1.3, WAY.back], [left, -1.3, front], 0.4, 0.6, PAINTS.dark());
  w.box([middle, -0.75, front], [wide, 1.7, 0.24], PAINTS.dark());
  for (const z of [22, 28, 33.4]) {
    girder(w, [left + 0.3, -1.6, z], [left + 0.3, low, z], 0.5, PAINTS.dark(), [1, 0, 0]);
    w.bar([left + 0.3, -4.6, z], [right, -1.8, z], 0.24, 0.24, PAINTS.dark());
  }
  girder(w, [middle, -1.6, front - 0.8], [middle, -11, 34], 0.6, PAINTS.dark());
  w.railing([[left + 0.1, 0, WAY.front + 0.3], [left + 0.1, 0, front - 0.1], [right, 0, front - 0.1]], ORANGE, { high: 1.1, step: 2, bars: 2 });
  // From here up to the deck: a slope of gratings with an orange rail.
  w.quad([right, 0.004, 36.2], [right, 0.004, 41.4], [right + 1, DECK.high + 0.02, 41.4], [right + 1, DECK.high + 0.02, 36.2], PAINTS.grate());
  patch(w, plane([right, 0, 34], [0, 1]), [0, front - 34, 0, DECK.high], PAINTS.steel(), 0.01);
  w.railing([[right, 0, 36], [right + 1.4, DECK.high, 36]], ORANGE, { high: 1, step: 1.4, bars: 2 });
}

// The gap: what stands in it, the lift in its orange frame, and the grey wall beyond.
function gap(w) {
  const shine = [];
  const { left, gap: far, low } = SERVICE;
  // The lift: an orange frame from the bottom up over the walk, with a white and grey car.
  const [liftLeft, liftRight, liftBack, liftFront] = [-44.6, -42.4, 25.2, 27.4];
  const top = 3.4;
  for (const x of [liftLeft, liftRight]) {
    for (const z of [liftBack, liftFront]) {
      w.bar([x, low, z], [x, top, z], 0.24, 0.24, ORANGE);
    }
  }
  for (const level of [-6, -3, 0.1, top]) {
    for (const [from, to] of [[[liftLeft, liftBack], [liftRight, liftBack]], [[liftRight, liftBack], [liftRight, liftFront]], [[liftRight, liftFront], [liftLeft, liftFront]], [[liftLeft, liftFront], [liftLeft, liftBack]]]) {
      w.bar([from[0], level, from[1]], [to[0], level, to[1]], 0.2, 0.26, ORANGE, { hasEnds: true });
    }
  }
  for (const [from, to] of [[-6, -3], [-3, 0.1], [0.1, top]]) {
    w.bar([liftLeft, from, liftFront], [liftLeft, to, liftBack], 0.1, 0.1, ORANGE);
  }
  w.box([(liftLeft + liftRight) / 2, 1.2, (liftBack + liftFront) / 2], [1.7, 2.3, 1.7], look("panel", [0.36, 0.36, 0.38]));
  for (const z of [liftBack + 0.3, liftFront - 0.3]) {
    w.box([liftRight - 0.3, 1.2, z], [0.12, 2.34, 0.22], WHITE);
  }
  patch(w, plane([liftRight - 0.24, 0, liftFront - 0.3], [0, -1]), [0.2, 1.4, 0.1, 2.3], look("stripes", [0.24, 0.24, 0.26]), 0.02);
  w.railing([[liftLeft, top + 0.1, liftBack], [liftRight, top + 0.1, liftBack], [liftRight, top + 0.1, liftFront], [liftLeft, top + 0.1, liftFront], [liftLeft, top + 0.1, liftBack]], ORANGE, { high: 0.9, step: 1.2 });
  slab(w, liftRight, left, liftBack + 0.2, liftFront - 0.2, -0.03, PAINTS.grate());
  // Steps of orange steel go down beside it.
  const [stepBack, stepFront] = [27.8, 33.4];
  for (const x of [-44.2, -42.8]) {
    w.bar([x, -0.2, stepBack], [x, low + 0.2, stepFront + 1.6], 0.12, 0.3, ORANGE);
    w.railing([[x, 0, stepBack], [x, low + 0.4, stepFront + 1.6]], ORANGE, { high: 1, step: 2 });
  }
  for (let index = 0; index < [8, 16, 26][w.detail]; index += 1) {
    const share = (index + 0.5) / [8, 16, 26][w.detail];
    w.box([-43.5, -0.2 + (low + 0.4) * share, stepBack + (stepFront + 1.6 - stepBack) * share], [1.4, 0.06, 0.26], PAINTS.grate());
  }
  // Machines below: boxes with blue lids, ducts and tanks.
  for (let index = 0; index < 7; index += 1) {
    const z = -2 + index * 3.7;
    const x = -44.4 + 1.5 * chanceAt(index, 1, 251);
    const tall = 1.6 + 2.4 * chanceAt(index, 2, 251);
    w.box([x, low + tall / 2, z], [2.2, tall, 2.4], [PAINTS.steel(), DARK_STONE, PAINTS.white()][index % 3], "bottom");
    w.box([x, low + tall + 0.08, z], [2.3, 0.16, 2.5], look("steel", [0.3, 0.42, 0.7]), "bottom");
    airBox(w, plane([x + 1.1, 0, z + 1.2], [0, -1]), [1.2, low + 0.4]);
    if (index % 2 === 0) {
      barrel(w, [x + 2, low, z + 1.6], 0.42, 1.3, PAINTS.steel());
    }
  }
  w.pipe([[far + 0.6, low + 4.6, -4], [far + 0.6, low + 4.6, 34]], 0.4, PAINTS.steel(), [7, 10, 14][w.detail]);
  w.pipe([[far + 0.5, low + 6, -4], [far + 0.5, low + 6, 34]], 0.2, look("steel", [0.24, 0.36, 0.66]), [6, 8, 12][w.detail]);
  // The house on the other side, with a round sign and the name of the Bazaar.
  const [houseLeft, houseBack, houseFront, houseTop] = [-55, FOYER.front + 0.2, 33.6, 5.4];
  const face = plane([far, 0, houseFront], [0, -1]);
  const long = houseFront - houseBack;
  patch(w, face, [0, long, low, houseTop], DARK_STONE);
  patch(w, plane([houseLeft, 0, houseFront], [1, 0]), [0, far - houseLeft, low, houseTop], DARK_STONE);
  patch(w, plane([houseLeft, 0, houseBack], [0, 1]), [0, long, low, houseTop], DARK_STONE);
  slab(w, houseLeft, far, houseBack, houseFront, houseTop, PAINTS.shade());
  lump(w, face, [0, long, houseTop - 0.3, houseTop + 0.7], -0.2, 0.3, PAINTS.cast());
  signOn(w, face, [5, 7.2, 0.7, 5.1], 0.03, "bazaar", [0.4, 0.39, 0.4]);
  ivy(w, face(0.2, houseTop + 0.7, 0.34), face(long, houseTop + 0.7, 0.34), 2.2, [1, 0, 0], PAINTS.leaf(), 252);
  for (const u of [1, 4]) {
    lump(w, face, [u, u + 0.5, low, houseTop - 0.3], 0, 0.34, PAINTS.shade());
  }
  pane(w, face, [1.9, 3.7, -4.6, -2.6]);
  pane(w, face, [6, 7.8, -4.6, -2.6]);
  // A catwalk with a white rail along it, over the yard's own wall as well.
  slab(w, far, far + 1.1, WAY.front + 0.2, houseFront, 3.62, PAINTS.grate());
  const catwalk = [[far + 1.05, 3.62, WAY.front + 0.2], [far + 1.05, 3.62, houseFront]];
  w.truss(add(catwalk[0], [0, 0.5, 0]), add(catwalk[1], [0, 0.5, 0]), { wide: 0.08, high: 1, bay: [3, 1.5, 1][w.detail], thick: 0.08, strut: 0.045, look: FRAME, sides: "left" });
  for (const x of [far + 0.3]) {
    for (const z of [22, 27, 32]) {
      w.bar([x, 2.5, z], [x + 0.75, 3.6, z], 0.1, 0.1, FRAME);
    }
  }
  shine.push(wallLamp(w, face, [3.1, 3], [1, 0.9, 0.74], { long: 0.8, open: 1 }));
  return shine;
}

// Where the covered way crosses the gap: a bridge with a dark red carpet between white
// trusses, and the pale horseshoe arch into the yard.
function crossing(w) {
  const shine = [];
  const { left, right, gap: far, low } = SERVICE;
  const { back, front } = WAY;
  slab(w, far, right, back, front, 0, look("paving", [0.62, 0.6, 0.6]));
  slab(w, far, right, back + 1.7, front - 1.7, 0.014, look("rug", [0.4, 0.12, 0.13]));
  for (const z of [back + 1.62, front - 1.62]) {
    w.box([(far + right) / 2, 0.012, z], [right - far, 0.02, 0.12], WHITE, "bottom");
  }
  for (const [x, z] of [[left + 1.2, front - 0.8], [left + 2.9, front - 0.8], [left + 1.2, back + 0.8]]) {
    slab(w, x - 0.6, x + 0.6, z - 0.42, z + 0.42, 0.014, look("rug", [0.22, 0.22, 0.24]));
  }
  slab(w, far, left, back, front, -0.6, PAINTS.shade(0.3));
  for (const [from, to, z] of [[far, right, back], [far, left, front]]) {
    w.bar([from, -0.32, z], [to, -0.32, z], 0.3, 0.6, FRAME, { hasEnds: true });
    w.truss([from, 0.56, z], [to, 0.56, z], { wide: 0.1, high: 1, bay: [2.2, 1.1, 0.74][w.detail], thick: 0.08, strut: 0.045, look: WHITE, sides: "left" });
  }
  for (const x of [far + 1.6, left - 0.4]) {
    for (const z of [back + 0.4, front - 0.4]) {
      girder(w, [x, -0.6, z], [x, low, z], 0.4, PAINTS.dark(), [1, 0, 0]);
    }
  }
  // The arch.
  const on = plane([far + 0.34, 0, front + 0.9], [0, -1]);
  const wide = front - back + 1.8;
  const shape = { at: wide / 2, half: 1.7, spring: 2.05, below: 0.5 };
  const stone = look("marble", [0.66, 0.61, 0.55]);
  archWall(w, on, [0, wide, 0, 5.2], shape, look("marble", [0.42, 0.37, 0.355]), { deep: 0.5, side: stone });
  archBand(w, on, shape, 1.7, 1.94, 0.16, stone, 0.2);
  archBand(w, on, shape, 1.94, 2.42, 0.1, look("fretwork", [0.7, 0.62, 0.48]), 0.12);
  archBand(w, on, shape, 2.42, 2.6, 0.18, stone, 0.2);
  for (const u of [shape.at - 2.3, shape.at + 1.6]) {
    lump(w, on, [u, u + 0.7, 0, 0.9], 0, 0.2, stone);
  }
  lump(w, on, [0, wide, 4.9, 5.3], -0.34, 0.2, stone);
  for (const u of [0, wide]) {
    w.quad(on(u, 0, 0), on(u, 0, -0.34), on(u, 5.2, -0.34), on(u, 5.2, 0), stone);
  }
  for (const u of [0.6, wide - 0.6]) {
    shine.push(wallLamp(w, on, [u, 3.3], [1, 0.78, 0.48], { long: 0.4, open: 1, size: 1.4 }));
    shrub(w, on(u, 0, 0.7), 1.5, 260 + u, { hasTub: true });
  }
  return shine;
}

// Over all of it: white steel beams from roof to roof, ivy on them, and red sails.
function sails(w) {
  const { right, gap: far } = SERVICE;
  const high = 9.3;
  const lines = [-1, 5.4, 11.6, 21.4, 27.4, 33.2];
  for (const z of lines) {
    let foot = FOYER.top;
    if (z > FOYER.front) {
      foot = 5.4;
    }
    w.truss([far - 0.6, high, z], [right + 0.6, high, z], { wide: 0.4, high: 0.5, bay: [3, 1.5, 1][w.detail], thick: 0.1, strut: 0.05, look: FRAME });
    w.bar([far - 0.5, foot, z], [far - 0.5, high, z], 0.24, 0.24, FRAME);
    w.bar([right + 0.5, ROOF, z], [right + 0.5, high, z], 0.24, 0.24, FRAME);
  }
  for (const x of [far + 1.4, (far + right) / 2, right - 1.4]) {
    w.bar([x, high + 0.36, lines[0]], [x, high + 0.36, lines[5]], 0.14, 0.2, FRAME);
  }
  sail(w, [[far - 0.6, high + 1.4, 19.6], [right + 0.8, high + 1, 19.6], [right + 0.8, high + 0.9, 33.4], [far - 0.6, high + 1.2, 33.4]], 0.6, RED);
  sail(w, [[far - 0.6, high + 1.3, 1], [right + 0.8, high + 1, 1], [right + 0.8, high + 1, 12.4], [far - 0.6, high + 1.4, 12.4]], 0.6, RED);
}

// All of the service way.
export function buildService(w) {
  const shine = [];
  shine.push(...gallerySide(w));
  walk(w);
  shine.push(...gap(w), ...crossing(w));
  sails(w);
  crate(w, [SERVICE.right - 0.8, 0, 41.6], [1.1, 0.8, 1.4], PAINTS.blue(), 0.05);
  return shine;
}

// Explore: the big hall of the Annex of the Tower of Destiny 2: high brown walls under a
// heavy steel ceiling, the lift deck that reaches out into one huge opening to the City,
// nets over the drop beside it, and the porch of round columns and patterned arches.
import { ANNEX, ANNEX_PIT, DECK, DECK_STEPS, DOCK, DRIFTER, HIGHS, LEDGE, OPENING, PORCH, TEAL_PASSAGE, WORKS } from "./tower-two-annex-plan.js";
import { bowRail, bunting, duct, edgedStairs, keg, pennant, roundColumn, shelves, shutter, studded, toned, tub, wallsOf } from "./tower-two-annex-parts.js";
import { add, chanceAt } from "./tower-two-welder.js";
import { PAINTS, archBand, archWall, barrel, crate, girder, holed, ivy, look, lump, patch, pipes, plane, rope, sail, signOn, slab, table, wallLamp } from "./tower-two-parts.js";

const OPEN = 0.06;
const LOW = HIGHS.hall;
const TOP = ANNEX.top;
const BROWN = look("stone", [0.43, 0.34, 0.26], OPEN);
const BEAM = look("steel", [0.6, 0.48, 0.41], OPEN);
const GREEN = look("stone", [0.45, 0.49, 0.42], OPEN);
const YELLOW = look("steel", [0.86, 0.66, 0.2], OPEN);
const OLIVE = look("steel", [0.5, 0.52, 0.45], OPEN);
const ZINC = look("steel", [0.74, 0.66, 0.54], OPEN);
const MOSAIC = look("diamonds", [0.56, 0.4, 0.32], OPEN);
const TILE = look("squares", [0.46, 0.52, 0.47], OPEN);

// The deck: an olive plate with a white rim, a dark studded panel in its middle, worn
// dashes, sunk lamps, and rails that lie folded on it.
function buildDeck(w) {
  const shine = [];
  const { left, right, back, front } = DECK;
  const y = HIGHS.deck;
  const middle = [(left + right) / 2, (back + front) / 2];
  const [wide, long] = [right - left, front - back];
  slab(w, left + 0.5, right - 0.5, back + 0.3, front - 0.6, y, OLIVE);
  // The rim: white steel towards the City and at the sides, brown wood inside it.
  const white = look("steel", [0.84, 0.8, 0.72], OPEN);
  w.box([middle[0], y - 0.16, front - 0.2], [wide, 0.36, 0.4], white);
  w.box([middle[0], y - 0.1, front - 0.5], [wide - 0.8, 0.3, 0.2], look("wood", [0.6, 0.42, 0.24], OPEN), "bottom");
  for (const x of [left + 0.24, right - 0.24]) {
    w.box([x, y - 0.16, middle[1] - 0.2], [0.48, 0.34, long - 0.4], white);
  }
  w.box([middle[0], y - 0.16, back + 0.15], [wide - 0.96, 0.34, 0.3], PAINTS.dark(OPEN));
  // The panel of steel studs.
  const panel = [middle[0] - 0.4, middle[1] - 1.2];
  const half = [6.8, 4.6];
  w.box([panel[0], y + 0.03, panel[1]], [half[0] * 2 + 0.3, 0.06, half[1] * 2 + 0.3], white, "bottom");
  studded(w, [panel[0] - half[0], panel[0] + half[0], panel[1] - half[1], panel[1] + half[1]], y + 0.075, look("studs", [0.33, 0.31, 0.26], OPEN));
  // Worn yellow dashes round it, and black plates between them.
  const dash = look("concrete", [0.76, 0.6, 0.2], OPEN);
  const along = [10, 18, 26][w.detail];
  for (const [from, to, isAcross] of [[[-half[0], half[1] + 0.7], [half[0], half[1] + 0.7], false], [[-half[0], -half[1] - 0.7], [half[0], -half[1] - 0.7], false], [[half[0] + 0.7, -half[1]], [half[0] + 0.7, half[1]], true], [[-half[0] - 0.7, -half[1]], [-half[0] - 0.7, half[1]], true]]) {
    for (let index = 0; index < along; index += 1) {
      if (chanceAt(index, from[0], 411) < 0.14) {
        continue;
      }
      const share = (index + 0.5) / along;
      const x = panel[0] + from[0] + (to[0] - from[0]) * share;
      const z = panel[1] + from[1] + (to[1] - from[1]) * share;
      const reach = 0.24 + 0.12 * chanceAt(index, from[1], 412);
      const thick = 0.12 * (26 / along);
      let places = [[x - thick - reach, y + 0.012, z + reach], [x + thick - reach, y + 0.012, z + reach], [x + thick + reach, y + 0.012, z - reach], [x - thick + reach, y + 0.012, z - reach]];
      if (isAcross) {
        places = [[x - reach, y + 0.012, z - thick + reach], [x - reach, y + 0.012, z + thick + reach], [x + reach, y + 0.012, z + thick - reach], [x + reach, y + 0.012, z - thick - reach]];
      }
      w.quad(...places, dash);
    }
  }
  // Seams of the plate, small hatches and lamps let into it.
  for (const x of [left + 4, right - 4]) {
    slab(w, x - 0.03, x + 0.03, back + 0.3, front - 0.6, y + 0.008, PAINTS.black(OPEN));
  }
  for (const [x, z] of [[-3, 6.4], [3.4, 6.6], [-9.4, 6.2], [9.2, 6], [-9.4, -1], [9.4, -1.4], [-9, -7], [9, -7]]) {
    const at = [middle[0] + x, y, middle[1] + z];
    w.turned(at, [0, 1, 0], [[0.02, 0.34], [0.03, 0.18], [0.03, 0.02]], [8, 12, 20][w.detail], PAINTS.black(OPEN));
    w.turned(at, [0, 1, 0], [[0.036, 0.15], [0.07, 0.08], [0.08, 0.01]], [6, 8, 12][w.detail], look("lamp", [1, 0.96, 0.86], 0.6));
    shine.push([at[0], at[1] + 0.12, at[2], 0.7, 1, 0.94, 0.8, 0.3]);
  }
  // Yellow rails that lie flat along the edges, in pieces with round ends.
  const flat = y + 0.07;
  const folded = (from, to, out) => {
    const way = add(to, from, -1);
    const size = Math.hypot(way[0], way[2]);
    const step = [way[0] / size, 0, way[2] / size];
    const near = 0.18;
    w.pipe([add(from, out, 0.1), add(from, step, near), add(to, step, -near), add(to, out, 0.1), add(to, out, 0.7), add(add(to, out, 0.8), step, -near), add(add(from, out, 0.8), step, near), add(from, out, 0.7), add(from, out, 0.1)], 0.045, YELLOW, [4, 5, 8][w.detail]);
    const rungs = Math.max(2, Math.round(size / 1.5));
    for (let index = 1; index < rungs; index += 1) {
      const at = add(from, way, index / rungs);
      w.bar(at, add(at, out, 0.8), 0.06, 0.06, YELLOW);
    }
  };
  for (const [from, to] of [[0.8, 5.2], [5.8, 10.8], [13, 18], [18.6, 23]]) {
    folded([left + from, flat, front - 1.6], [left + to, flat, front - 1.6], [0, 0, 1]);
  }
  for (const [from, to] of [[0.8, 5.4], [6, 11], [11.6, 16]]) {
    folded([left + 1.5, flat, back + from], [left + 1.5, flat, back + to], [-1, 0, 0]);
    folded([right - 1.5, flat, back + from], [right - 1.5, flat, back + to], [1, 0, 0]);
  }
  // What carries it: long beams, a lift with crossed arms, and a housing below.
  for (const x of [left + 1, middle[0] - 5, middle[0] + 5, right - 1]) {
    girder(w, [x, y - 0.8, back], [x, y - 0.8, front - 0.3], 0.9, PAINTS.dark(OPEN));
  }
  for (const z of [back + 0.6, middle[1], front - 1.4]) {
    girder(w, [left, y - 1.1, z], [right, y - 1.1, z], 0.6, PAINTS.dark(OPEN));
  }
  for (const x of [middle[0] - 5, middle[0] + 5]) {
    for (const [one, two] of [[-5, 5], [5, -5]]) {
      w.bar([x, y - 1.4, middle[1] + one], [x, HIGHS.pit + 0.6, middle[1] + two], 0.6, 0.9, look("steel", [0.4, 0.33, 0.22], OPEN));
    }
  }
  w.box([middle[0], HIGHS.pit + 0.5, middle[1]], [16, 1, 13], PAINTS.dark(OPEN), "bottom");
  return shine;
}

// Floors, the drop, nets, rails, the block in the north-west and the steps to the deck.
function buildGround(w) {
  const { left, right, back, front } = ANNEX;
  const pit = ANNEX_PIT;
  const deep = HIGHS.pit;
  slab(w, left, right, back, pit.back, LOW, look("deck", [0.4, 0.36, 0.28], OPEN));
  slab(w, LEDGE.left, right, pit.back, front, LOW, look("deck", [0.4, 0.33, 0.24], OPEN));
  slab(w, pit.left, pit.right, pit.back, front, deep, look("concrete", [0.26, 0.23, 0.2], OPEN));
  const wall = look("concrete", [0.34, 0.28, 0.22], OPEN);
  patch(w, plane([pit.left, 0, pit.back], [1, 0]), [0, pit.right - pit.left, deep, LOW], wall);
  patch(w, plane([pit.right, 0, pit.back], [0, 1]), [0, front - pit.back, deep, LOW], wall);
  lump(w, plane([pit.left, 0, pit.back], [1, 0]), [0, pit.right - pit.left, LOW - 0.6, LOW], -0.1, 0.24, PAINTS.dark(OPEN));
  // Steel plates on the terrace, each with a pale rim.
  for (const [x, z] of [[-117, 7.6], [-110, 8.2], [-103, 6.4]]) {
    slab(w, x - 1.6, x + 1.6, z - 1, z + 1, LOW + 0.02, ZINC);
    studded(w, [x - 1.5, x + 1.5, z - 0.9, z + 0.9], LOW + 0.032, look("studs", [0.4, 0.36, 0.28], OPEN));
  }
  // The block in the corner, with rails and red cases on it.
  const y = DOCK.y;
  const block = look("concrete", [0.52, 0.42, 0.32], OPEN);
  slab(w, DOCK.left, DOCK.right, DOCK.back, DOCK.front, y, look("squares", [0.5, 0.43, 0.34], OPEN));
  patch(w, plane([DOCK.right, 0, DOCK.front], [0, -1]), [0, DOCK.front - DOCK.back, deep, y], block);
  patch(w, plane([DOCK.left, 0, DOCK.front], [1, 0]), [0, DOCK.right - DOCK.left, deep, y], block);
  bowRail(w, [[DOCK.right - 0.12, y, DOCK.back + 0.4], [DOCK.right - 0.12, y, DOCK.front - 0.12], [DOCK.left + 0.2, y, DOCK.front - 0.12]], YELLOW, { step: 1.5 });
  for (const [x, z, paint] of [[-133.8, 11.4, PAINTS.rail(OPEN)], [-133.9, 9.8, PAINTS.rail(OPEN)], [-132, 11.8, PAINTS.dark(OPEN)], [-133.8, 7.8, PAINTS.wood(OPEN)]]) {
    crate(w, [x, y, z], [1.2, 0.8, 1.1], paint, 0.1);
  }
  crate(w, [-133.8, y + 0.8, 10.6], [1, 0.6, 1.2], PAINTS.rail(OPEN), -0.1);
  // Open steps to the deck, with rails.
  const steps = DECK_STEPS;
  const at = (steps.left + steps.right) / 2;
  const grate = PAINTS.grate(OPEN);
  const count = 5;
  for (let index = 0; index < count; index += 1) {
    const share = (index + 1) / count;
    w.box([at, LOW + (HIGHS.deck - LOW) * share - 0.03, steps.back + (steps.front - steps.back) * (share - 0.5 / count)], [steps.right - steps.left, 0.05, 0.36], grate);
  }
  for (const x of [steps.left, steps.right]) {
    w.bar([x, LOW - 0.1, steps.back], [x, HIGHS.deck - 0.1, steps.front], 0.1, 0.24, PAINTS.dark(OPEN));
    bowRail(w, [[x, LOW, steps.back - 0.3], [x, LOW, steps.back], [x, HIGHS.deck, steps.front], [x, HIGHS.deck, steps.front + 0.5]], YELLOW);
  }
  // Rails along the drop.
  bowRail(w, [[DOCK.right + 0.1, LOW, pit.back - 0.1], [steps.left - 0.3, LOW, pit.back - 0.1]], YELLOW);
  bowRail(w, [[steps.right + 0.3, LOW, pit.back - 0.1], [-114.6, LOW, pit.back - 0.1]], YELLOW, { step: 1.6 });
  bowRail(w, [[-111.4, LOW, pit.back - 0.1], [LEDGE.left - 0.1, LOW, pit.back - 0.1], [LEDGE.left - 0.1, LOW, front - 0.4]], YELLOW, { step: 1.8 });
  // Black nets hang slack over the drop.
  const net = look("net", [0.13, 0.12, 0.11], OPEN);
  const cord = PAINTS.black(OPEN);
  const nets = [
    [[DECK.right + 0.1, LOW + 0.06, 11.4], [LEDGE.left - 0.08, LOW - 0.24, 11.4], [LEDGE.left - 0.08, LOW - 0.24, 19.6], [DECK.right + 0.1, LOW + 0.06, 19.6]],
    [[DECK.right + 0.1, LOW + 0.06, 20], [LEDGE.left - 0.08, LOW - 0.24, 20], [LEDGE.left - 0.08, LOW - 0.24, 28.6], [DECK.right + 0.1, LOW + 0.06, 28.6]],
    [[left + 0.1, LOW + 0.3, 13.6], [DECK.left - 0.1, LOW + 0.1, 13.6], [DECK.left - 0.1, LOW + 0.1, 20.6], [left + 0.1, LOW + 0.3, 20.6]],
    [[left + 0.1, LOW + 0.3, 21], [DECK.left - 0.1, LOW + 0.1, 21], [DECK.left - 0.1, LOW + 0.1, 28.6], [left + 0.1, LOW + 0.3, 28.6]],
  ];
  for (const corners of nets) {
    // Open cords on the best level, a fine net on the others.
    sail(w, corners, 0.8, net, { edge: cord });
  }
}

// The walls, with everything that hangs and leans on them.
function buildWalls(w) {
  const shine = [];
  const { left, right, back, front } = ANNEX;
  const { north, east, south, west, wide, deep } = wallsOf(ANNEX);
  // South: one huge opening, from below the deck to right under the ceiling.
  const hole = [right - OPENING.right, right - OPENING.left, OPENING.low, OPENING.high];
  holed(w, south, [0, wide, HIGHS.pit, TOP], [hole], BROWN, { deep: 1.18, side: toned(BROWN, 0.9) });
  lump(w, south, [hole[0] - 0.2, hole[1] + 0.2, OPENING.high, OPENING.high + 0.5], 0, 0.5, BEAM);
  for (const u of [hole[0] - 0.24, hole[1] + 0.24]) {
    lump(w, south, [u - 0.24, u + 0.24, HIGHS.pit, OPENING.high], 0, 0.3, look("steel", [0.4, 0.29, 0.2], OPEN));
  }
  // Two triple lamps on its upper edge.
  for (const u of [hole[0] + 11, hole[0] + 22]) {
    lump(w, south, [u - 0.9, u + 0.9, OPENING.high - 0.1, OPENING.high + 0.1], 0.5, 0.8, PAINTS.dark(OPEN));
    for (const shift of [-0.56, 0, 0.56]) {
      lump(w, south, [u + shift - 0.22, u + shift + 0.22, OPENING.high - 0.44, OPENING.high - 0.1], 0.5, 0.86, look("lamp", [1, 0.95, 0.85], 0.9));
    }
    shine.push([...south(u, OPENING.high - 0.3, 1), 2.2, 1, 0.94, 0.82, 0.6]);
  }
  // East and west: brown sheets with tall seams, ribs, scraped paint, small lamps.
  patch(w, west, [0, deep, HIGHS.pit, TOP], BROWN);
  const works = [WORKS.door[0] - back, WORKS.door[1] - back];
  holed(w, east, [0, deep, HIGHS.pit, TOP], [[...works, LOW, LOW + 3.6]], BROWN, { deep: WORKS.left - right, side: PAINTS.dark(OPEN) });
  for (const u of works) {
    lump(w, east, [u - 0.16, u + 0.16, LOW, LOW + 3.8], 0, 0.3, PAINTS.dark(OPEN));
  }
  lump(w, east, [works[0] - 0.3, works[1] + 0.3, LOW + 3.6, LOW + 4], 0, 0.34, YELLOW);
  const seam = look("steel", [0.36, 0.26, 0.18], OPEN);
  for (const on of [east, west]) {
    for (const u of [9.4, 20.4]) {
      let real = u;
      if (on === west) {
        real = deep - u;
      }
      lump(w, on, [real - 0.2, real + 0.2, HIGHS.pit, TOP], 0, 0.22, seam);
      w.bar(on(real + 0.4, LOW, 0.12), on(real + 0.4, TOP, 0.12), 0.09, 0.09, PAINTS.dark(OPEN));
    }
    const line = [deep - 12, deep - 0.6];
    let span = line;
    if (on === west) {
      span = [deep - line[1], deep - line[0]];
    }
    bunting(w, on, span, TOP - 0.7, 1, 0.12, OPEN);
    for (let index = 0; index < 4; index += 1) {
      pennant(w, on, span[0] + 1.4 + index * 2.3, TOP - 1.9, [0.8, 3.4], 0.1, OPEN);
    }
    // Scraped marks in slanted stripes, and small round lamps.
    for (const [u, v] of [[span[0] - 1.2, TOP - 2.6], [span[1] - 3, LOW + 4.4]]) {
      for (let index = 0; index < 5; index += 1) {
        w.bar(on(u + index * 0.2 - 0.3, v - 0.4, 0.02), on(u + index * 0.2 + 0.2, v + 0.4, 0.02), 0.03, 0.09, look("concrete", [0.6, 0.46, 0.28], OPEN));
      }
    }
  }
  signOn(w, east, [9.9, 13.9, LOW + 6.4, LOW + 9.4], 0.03, "four", [0.53, 0.38, 0.25], OPEN);
  shine.push(...buildCatwalk(w, east));
  // Bent zinc ducts high up on the east wall.
  duct(w, [[right - 0.7, TOP - 1.5, PORCH.front], [right - 0.7, TOP - 1.5, 9], [right - 0.7, TOP - 2.9, 9.8], [right - 0.7, TOP - 2.9, 15]], 0.4, ZINC);
  duct(w, [[right - 0.6, TOP - 2.6, 24.6], [right - 0.6, TOP - 2.6, 27.2], [right - 0.6, TOP - 5, 27.2], [right - 0.6, TOP - 5, 25.4]], 0.34, ZINC);
  duct(w, [[left + 0.6, TOP - 5.4, 26.8], [left + 0.6, TOP - 3.4, 26.8], [left + 0.6, TOP - 3.4, 23]], 0.3, ZINC);
  buildCorner(w, north, west);
  // Heavy boxes under the ceiling, since the Bazaar's street stands right above the back.
  for (const [from, to] of [[0, PORCH.left - left], [PORCH.right - left, wide]]) {
    lump(w, north, [from, to, TOP - 3.7, TOP], 0, PORCH.front - back, look("concrete", [0.34, 0.29, 0.23], OPEN));
  }
  // North, over and beside the porch.
  patch(w, north, [PORCH.right - left, wide, LOW, TOP], look("concrete", [0.36, 0.32, 0.26], OPEN));
  shutter(w, north, [wide - 9.4, wide - 5.8, LOW + 0.2, LOW + 3.4], look("container", [0.56, 0.5, 0.42], OPEN), { d: 0.16 });
  shelves(w, north, [wide - 5, wide - 3.4, LOW, LOW + 2.6], 0.8, 421, OPEN, [PAINTS.blue(OPEN), PAINTS.rail(OPEN), PAINTS.steel(OPEN)]);
  for (const u of [wide - 9.9, wide - 5.4]) {
    lump(w, north, [u - 0.24, u + 0.24, LOW, TOP], 0, 0.4, BEAM);
  }
  shine.push(wallLamp(w, north, [wide - 7.6, LOW + 4.2], [1, 0.8, 0.5], { long: 1.4, open: OPEN }));
  return shine;
}

// The stairs and the catwalk on the east wall, over the door to the machine hall.
function buildCatwalk(w, east) {
  const shine = [];
  const y = LOW + 4.9;
  const { right } = ANNEX;
  const grate = PAINTS.grate(OPEN);
  const dark = PAINTS.dark(OPEN);
  slab(w, right - 3.9, right, 1.02, 3.6, y, grate);
  slab(w, right - 1.5, right, 3.6, 27, y, grate);
  lump(w, east, [2.6, 26, y - 0.3, y - 0.02], 1.4, 1.5, dark);
  edgedStairs(w, [right - 3.1, y, 3.6], [right - 3.1, LOW, 9.6], 1.5, 18, grate, { edge: YELLOW });
  for (const x of [right - 3.88, right - 2.32]) {
    w.bar([x, y - 0.1, 3.6], [x, LOW - 0.1, 9.6], 0.1, 0.3, dark);
    bowRail(w, [[x, y, 3.6], [x, LOW, 9.6], [x, LOW, 10]], YELLOW, { step: 1.6 });
  }
  bowRail(w, [[right - 2.3, y, 3.64], [right - 1.5, y, 3.64], [right - 1.5, y, 27], [right - 0.1, y, 27]], YELLOW, { step: 2 });
  bowRail(w, [[right - 3.9, y, 3.5], [right - 3.9, y, 1.2]], YELLOW);
  for (const z of [4.4, 9, 13.6, 17.6, 23.6, 26.6]) {
    w.bar([right - 1.45, y - 0.2, z], [right, y - 1.5, z], 0.1, 0.14, dark);
    w.bar([right - 1.5, y - 0.2, z], [right, y - 0.2, z], 0.1, 0.14, dark);
  }
  for (const x of [right - 3.7, right - 1.7]) {
    w.box([x, (LOW + y) / 2, 1.4], [0.24, y - LOW, 0.24], dark, "top bottom");
  }
  lump(w, east, [0.5, 1.9, y, y + 2.4], 0, 0.12, look("steel", [0.5, 0.42, 0.3], OPEN));
  shine.push(wallLamp(w, east, [1.2, y + 2.7], [1, 0.8, 0.5], { long: 1, open: OPEN }));
  for (let index = 0; index < 4; index += 1) {
    barrel(w, [right - 0.8 - (index % 2) * 0.8, LOW, 5 + index * 0.9], 0.38, 1.05, [PAINTS.blue(OPEN), PAINTS.rail(OPEN)][index % 2]);
  }
  return shine;
}

// The dark corner in the north-west: two tall tanks in a deep opening behind steel posts,
// a lattice of braces, and a window of small lit squares.
function buildCorner(w, north, west) {
  const { left, back } = ANNEX;
  const edge = PORCH.left - left;
  const dark = look("concrete", [0.14, 0.15, 0.14], OPEN);
  const steel = look("steel", [0.36, 0.33, 0.26], OPEN);
  const deep = 2.4;
  holed(w, north, [0, edge, DOCK.y, TOP], [[0.5, edge - 0.4, DOCK.y, DOCK.y + 7]], GREEN, { deep, side: dark });
  patch(w, north, [0.5, edge - 0.4, DOCK.y, DOCK.y + 7], dark, -deep + 0.001);
  for (const u of [1.6, 3.4]) {
    w.turned(north(u, DOCK.y, -1.2), [0, 1, 0], [[0, 0.76], [5.2, 0.76], [5.6, 0.5], [5.7, 0.02]], [8, 14, 22][w.detail], look("steel", [0.26, 0.33, 0.33], OPEN));
  }
  for (const u of [0.3, 2.5, edge - 0.2]) {
    lump(w, north, [u - 0.16, u + 0.16, DOCK.y, TOP], 0, 0.36, steel);
  }
  const long = ANNEX.front - back;
  const on = (u, v, d = 0) => {
    return west(long - u, v, d);
  };
  for (const u of [1, 4.4, 7.8]) {
    lump(w, west, [long - u - 0.16, long - u + 0.16, DOCK.y, TOP], 0, 0.4, BEAM);
  }
  for (const [from, to] of [[1, 4.4], [4.4, 7.8]]) {
    for (const v of [3, 6, 9]) {
      w.bar(on(from, DOCK.y + v, 0.3), on(to, DOCK.y + v, 0.3), 0.16, 0.22, BEAM);
    }
    w.bar(on(from, DOCK.y + 0.1, 0.3), on(to, DOCK.y + 3, 0.3), 0.12, 0.16, BEAM);
    w.bar(on(from, DOCK.y + 6, 0.3), on(to, DOCK.y + 3, 0.3), 0.12, 0.16, BEAM);
  }
  lump(w, west, [long - 7.4, long - 4.8, DOCK.y + 6.4, DOCK.y + 8.8], 0, 0.1, PAINTS.dark(OPEN));
  const lit = look("lamp", [1, 0.66, 0.26], 0.34);
  for (let column = 0; column < 4; column += 1) {
    for (let row = 0; row < 4; row += 1) {
      const [u, v] = [long - 7.3 + column * 0.62, DOCK.y + 6.5 + row * 0.57];
      patch(w, west, [u, u + 0.52, v, v + 0.47], lit, 0.12);
    }
  }
}

// The porch in the north: round columns, patterned arches, plaster up to the ceiling with
// long pennants on it, and behind it the ways to the teal passage and to the kitchen.
function buildPorch(w) {
  const shine = [];
  const { left, right, back, front, step, top } = PORCH;
  const floor = HIGHS.teal;
  const wide = right - left;
  const face = plane([left, 0, front], [1, 0]);
  slab(w, left, right, back, front, floor, TILE);
  slab(w, left, right, back, front, top, look("concrete", [0.24, 0.24, 0.2], OPEN));
  const middle = (left + right) / 2;
  edgedStairs(w, [middle, floor, front + 0.5], [middle, LOW, step], wide, 5, look("stone", [0.46, 0.46, 0.38], OPEN), { edge: look("stone", [0.7, 0.66, 0.52], OPEN) });
  slab(w, left, right, front, front + 0.5, floor, look("stone", [0.6, 0.57, 0.46], OPEN));
  const bays = 6;
  const bay = wide / bays;
  const spring = floor + 3.7;
  const head = spring + 2.5;
  for (let index = 0; index < bays; index += 1) {
    const at = bay * (index + 0.5);
    archWall(w, face, [bay * index, bay * (index + 1), spring, head], { at, half: 1.62, spring }, GREEN, { deep: 0.6, side: MOSAIC });
    archBand(w, face, { at, spring }, 1.62, 2.02, 0.1, MOSAIC, 0.14);
  }
  const plaster = [0, wide, head, TOP];
  patch(w, face, plaster, GREEN);
  lump(w, face, [0, wide, head, head + 0.24], 0, 0.24, look("stone", [0.5, 0.48, 0.38], OPEN));
  lump(w, face, [0, wide, TOP - 1.6, TOP - 1.2], 0, 0.4, BEAM);
  for (let index = 0; index <= bays; index += 1) {
    let x = left + bay * index;
    if (index === 0) {
      x += 0.42;
    }
    if (index === bays) {
      x -= 0.42;
    }
    roundColumn(w, [x, floor, front - 0.3], 3.7, OPEN, { radius: 0.3, paint: GREEN });
    if (index % 2 === 1) {
      pennant(w, face, bay * index, head + 3.6, [1.5, 5], 0.44, OPEN);
    }
  }
  // Its two ends are closed walls.
  for (const x of [left, right]) {
    patch(w, plane([x, 0, front], [0, -1]), [0, front - back, HIGHS.hall, TOP], GREEN);
  }
  // The back wall: the wide arch of the teal passage, and three arches to the kitchen.
  const rear = plane([left, 0, back], [1, 0]);
  const teal = { at: TEAL_PASSAGE.middle - left, half: 2.7, spring: floor + 2.2 };
  const split = (TEAL_PASSAGE.right + DRIFTER.left) / 2 - left;
  const grey = look("plaster", [0.42, 0.45, 0.38], OPEN);
  archWall(w, rear, [0, split, floor, top], teal, grey, { deep: 0 });
  archBand(w, rear, teal, 2.7, 3.06, 0.1, MOSAIC, 0.1);
  const kitchen = [DRIFTER.left - left, DRIFTER.right - left];
  patch(w, rear, [split, kitchen[0], floor, top], grey);
  patch(w, rear, [kitchen[1], wide, floor, top], grey);
  const each = (kitchen[1] - kitchen[0]) / 3;
  for (let index = 0; index < 3; index += 1) {
    const at = kitchen[0] + each * (index + 0.5);
    archWall(w, rear, [kitchen[0] + each * index, kitchen[0] + each * (index + 1), floor, top], { at, half: 1.36, spring: floor + 2.5 }, PAINTS.brick(OPEN), { deep: 0.6, side: PAINTS.brick(OPEN) });
    archBand(w, rear, { at, spring: floor + 2.5 }, 1.36, 1.6, 0.08, look("stone", [0.5, 0.46, 0.36], OPEN), 0.1);
  }
  // Steel gratings over the dark, plants in tubs, ivy on the columns, rails, cases.
  shine.push(wallLamp(w, rear, [split - 1.3, floor + 4.6], [0.8, 1, 0.84], { long: 1.2, open: OPEN }));
  tub(w, [left + 1.2, floor, back + 1.6], 0.6, "ferns", 31, OPEN);
  tub(w, [-118.4, LOW, 7.4], 0.7, "tree", 32, OPEN);
  tub(w, [-129.2, LOW, 7.2], 0.66, "tree", 33, OPEN);
  tub(w, [-107, LOW, 7.2], 0.7, "tree", 34, OPEN);
  tub(w, [-113, floor, front - 0.8], 0.44, "ferns", 35, OPEN);
  tub(w, [-121.4, floor, back + 0.9], 0.44, "climber", 36, OPEN);
  for (const [index, x] of [left + bay * 4, left + bay * 5].entries()) {
    ivy(w, [x - 0.4, spring + 0.2, front + 0.12], [x + 0.4, spring + 0.2, front + 0.12], 2.6 + index * 0.6, [0, 0, 1], look("leaf", [0.36, 0.46, 0.2], OPEN), 37 + index, 1.8);
  }
  for (const x of [-126.4, -121.6, -115.6, -109.6]) {
    bowRail(w, [[x, floor, front + 0.4], [x, floor, front + 0.5], [x, LOW, step], [x, LOW, step + 0.4]], YELLOW);
  }
  for (const [x, z, high, paint] of [[-114.6, 8.8, 0.8, look("steel", [0.52, 0.5, 0.4], OPEN)], [-113, 8.9, 0.6, YELLOW], [-105.6, 8.9, 0.9, look("steel", [0.36, 0.44, 0.38], OPEN)], [-104, 8.8, 0.6, look("steel", [0.52, 0.5, 0.4], OPEN)]]) {
    crate(w, [x, LOW, z], [1.4, high, 0.9], paint, 0);
  }
  table(w, [-108.6, LOW, 8.9], [2, 0.9, 0.9], PAINTS.steel(OPEN), 0);
  keg(w, [-108.9, LOW + 0.9, 8.9], OPEN, 0.6);
  keg(w, [-108.2, LOW + 0.9, 8.8], OPEN, 0.6);
  return shine;
}

// The ceiling: a grid of heavy brown beams with ribs between, silver ducts that bend,
// round lamps and slack cables.
function buildCeiling(w) {
  const shine = [];
  const { left, right, back, front } = ANNEX;
  slab(w, left, right, back, front, TOP, look("concrete", [0.3, 0.24, 0.18], OPEN));
  const from = PORCH.front;
  const beams = [5, 7, 8][w.detail];
  for (let index = 0; index < beams; index += 1) {
    const x = left + 2.4 + ((right - left - 4.8) * index) / (beams - 1);
    girder(w, [x, TOP - 0.62, from], [x, TOP - 0.62, front], 0.84, BEAM);
  }
  for (const z of [7, 11.6, 16.2, 20.8, 25.4]) {
    girder(w, [left, TOP - 0.46, z], [right, TOP - 0.46, z], 0.5, BEAM);
  }
  // Bowed plates hang in a row between the cross beams, two in every bay.
  const plate = look("steel", [0.58, 0.45, 0.34], OPEN);
  const bows = [3, 4, 6][w.detail];
  const each = (right - left - 4.8) / (beams - 1);
  for (const z of [9.3, 13.9, 18.5, 23.1, 27.2]) {
    for (let index = 0; index < (beams - 1) * 2; index += 1) {
      const start = left + 2.4 + (index * each) / 2;
      const wide = each / 2 - 0.34;
      for (let bow = 0; bow < bows; bow += 1) {
        const [one, two] = [bow, bow + 1].map((step) => {
          return [start + 0.17 + (wide * step) / bows, TOP - 0.12 - 0.5 * Math.sin((Math.PI * step) / bows)];
        });
        w.quad([one[0], one[1], z - 1.3], [two[0], two[1], z - 1.3], [two[0], two[1], z + 1.3], [one[0], one[1], z + 1.3], plate);
      }
    }
  }
  const y = TOP - 1.35;
  for (const places of [
    [[-130, y, 7.6], [-130, y, 17], [-129, y, 18.2], [-124, y, 18.2], [-122.8, y, 19.4], [-122.8, y, 24.4], [-126, y, 26.6], [-132, y, 26.6]],
    [[-112, y, 6.4], [-112, y, 12], [-110.8, y, 13.4], [-107, y, 13.4], [-105.8, y, 14.8], [-105.8, y, 24]],
    [[-118.4, y, 21.6], [-113.4, y, 21.6], [-112.2, y, 22.8], [-112.2, y, 27.4]],
  ]) {
    squareDuct(w, places);
  }
  for (const [x, z] of [[-126.6, 12.6], [-117.6, 14.2], [-108.6, 17.4], [-119.6, 24.4], [-100.4, 12], [-101, 22.6], [-131.4, 21.6]]) {
    w.turned([x, TOP - 1.7, z], [0, 1, 0], [[0, 0.34], [0.05, 0.38], [0.62, 0.38], [0.7, 0.2], [1.5, 0.2]], [8, 12, 18][w.detail], PAINTS.dark(OPEN));
    w.turned([x, TOP - 1.69, z], [0, -1, 0], [[0, 0.3], [0.04, 0.02]], [8, 12, 18][w.detail], look("lamp", [1, 0.88, 0.66], 0.5));
    shine.push([x, TOP - 1.9, z, 1.5, 1, 0.84, 0.6, 0.3]);
  }
  for (const [one, two, sag] of [[[-128, y, 9], [-112, y, 25], 0.9], [[-124, y, 27], [-102, y, 16], 1.1], [[-134, y, 15], [-120, y, 10], 0.7]]) {
    rope(w, one, two, sag, PAINTS.black(OPEN), { thick: 0.05 });
  }
  pipes(w, [[left + 0.5, TOP - 1, from], [left + 0.5, TOP - 1, front]], 3, 0.12, PAINTS.steel(OPEN), [0, -0.9, 0]);
  return shine;
}

// A silver duct with square sides in short pieces, each set a little against the next.
function squareDuct(w, places) {
  const silver = look("steel", [0.88, 0.8, 0.68], OPEN);
  const shade = toned(silver, 0.8);
  for (let index = 0; index < places.length - 1; index += 1) {
    const [from, to] = [places[index], places[index + 1]];
    const way = add(to, from, -1);
    const count = Math.max(1, Math.round((Math.hypot(way[0], way[2]) / 1.1) * [0.4, 0.8, 1][w.detail]));
    for (let piece = 0; piece < count; piece += 1) {
      let paint = silver;
      if (piece % 2 === 1) {
        paint = shade;
      }
      const size = 0.76 + 0.05 * (piece % 2);
      w.bar(add(from, way, piece / count), add(from, way, (piece + 1.02) / count), size, size * 0.8, paint, { hasEnds: true });
    }
  }
}

// The hall in two meshes, so that each has its own lamps.
export function buildAnnexHall(w) {
  buildGround(w);
  return [...buildDeck(w), ...buildCeiling(w)];
}

export function buildAnnexSides(w) {
  return [...buildWalls(w), ...buildPorch(w)];
}

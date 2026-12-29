// Explore: the way down to the Annex of the Tower of Destiny 2: from the steel door behind
// the Bazaar over worn steps to a landing of teal tiles, past folding gates and closed
// shops, through the yellow room, down the long steel stairs and through the white passage.
import { HIGHS, LONG_STAIRS, NORTH_LEG, WEST_LEG, WHITE_PASSAGE, YELLOW } from "./tower-two-annex-plan.js";
import { bowRail, duct, edgedStairs, foldingGate, keg, shelves, shutter, sunPatch, toned, trims, wallsOf, washing } from "./tower-two-annex-parts.js";
import { add, chanceAt } from "./tower-two-welder.js";
import { PAINTS, archBand, archWall, ceilingLamp, girder, holed, lantern, look, lump, patch, pipes, plane, rope, slab, wallLamp } from "./tower-two-parts.js";

const OPEN = 0.04;
const PLASTER = look("stone", [0.5, 0.48, 0.44], OPEN);
const PANEL = look("concrete", [0.46, 0.46, 0.44], OPEN);
const DARK = look("concrete", [0.2, 0.2, 0.21], OPEN);
const RUST = look("concrete", [0.44, 0.31, 0.24], OPEN);
const WORN = look("stone", [0.5, 0.42, 0.36], OPEN);
const TILES = look("squares", [0.68, 0.72, 0.7], OPEN);
const ORANGE = look("steel", [0.78, 0.36, 0.12], OPEN);
const POST = look("stone", [0.6, 0.57, 0.52], OPEN);
const STEEL = look("steel", [0.6, 0.6, 0.6], OPEN);
const MOSAIC = look("diamonds", [0.5, 0.4, 0.3], OPEN);

// A band of old gilt carving under a painted beam, along a plane.
function gildedBeam(w, on, [left, right], y) {
  lump(w, on, [left, right, y, y + 0.5], 0, 0.3, look("brass", [0.5, 0.42, 0.28], OPEN));
  lump(w, on, [left, right, y + 0.5, y + 1.3], 0, 0.2, look("panel", [0.1, 0.24, 0.29], OPEN));
  lump(w, on, [left, right, y + 1.3, y + 1.44], 0, 0.36, look("brass", [0.56, 0.44, 0.24], OPEN));
  for (let u = left + 0.6; u < right; u += [6, 3, 2][w.detail]) {
    lump(w, on, [u - 0.14, u + 0.14, y - 0.4, y], 0, 0.42, look("stone", [0.42, 0.36, 0.26], OPEN));
  }
}

// The frame of a steel door that slides open, seen from inside, and the worn steps.
function buildEntrance(w) {
  const shine = [];
  const { left, right, front, top, steps } = NORTH_LEG;
  const walls = wallsOf(NORTH_LEG);
  const wide = right - left;
  const floor = HIGHS.door;
  const doorway = [1, 4.4];
  holed(w, walls.south, [0, wide, floor - 0.1, top], [[...doorway, floor, floor + 2.9]], PANEL);
  for (const u of doorway) {
    lump(w, walls.south, [u - 0.24, u + 0.24, floor, floor + 3.1], 0, 0.34, STEEL);
  }
  // The feet of the frame are closed towards the yard: one would look into them there, down
  // to the floor they stand on.
  for (const u of [doorway[0], doorway[1] - 0.24]) {
    patch(w, walls.south, [u, u + 0.24, floor, floor + 2.9], STEEL);
  }
  lump(w, walls.south, [doorway[0] - 0.24, doorway[1] + 0.24, floor + 2.9, floor + 3.2], 0, 0.36, STEEL);
  // The leaf has slid to the side: a grey plate with a small window and a red mark.
  lump(w, walls.south, [doorway[1] + 0.06, wide - 0.04, floor + 0.04, floor + 2.86], 0.38, 0.5, look("steel", [0.44, 0.46, 0.46], OPEN));
  lump(w, walls.south, [doorway[1] + 0.3, wide - 0.3, floor + 1.7, floor + 2.2], 0.5, 0.52, look("glass", [0.1, 0.12, 0.12], OPEN));
  slab(w, left, right, steps[0], front, floor, look("deck", [0.38, 0.26, 0.2], OPEN));
  edgedStairs(w, [(left + right) / 2, floor, steps[0]], [(left + right) / 2, HIGHS.tiles, steps[1]], wide, 9, WORN, { edge: toned(WORN, 1.2) });
  // Rust-coloured walls beside the steps, a locker, and orange rails.
  for (const [on, u] of [[walls.west, front - steps[1]], [walls.east, walls.deep - (front - steps[1])]]) {
    let span = [0, u];
    if (on === walls.east) {
      span = [u, walls.deep];
    }
    patch(w, on, [...span, HIGHS.tiles, top], RUST);
    trims(w, on, [span[0] + 0.02, span[1] - 0.02], [HIGHS.tiles, top], 21, OPEN, { step: 1.8, foot: false, tint: [0.3, 0.24, 0.2] });
  }
  lump(w, walls.west, [0.2, 1.4, floor, floor + 2.7], 0, 0.5, STEEL);
  lump(w, walls.west, [0.36, 1.24, floor + 1.9, floor + 2.4], 0.5, 0.52, PAINTS.black(OPEN));
  for (const x of [left + 0.7, right - 0.3]) {
    bowRail(w, [[x, floor, steps[0] + 0.7], [x, floor, steps[0]], [x, HIGHS.tiles, steps[1]], [x, HIGHS.tiles, steps[1] - 0.6]], ORANGE);
  }
  shine.push(ceilingLamp(w, [-111.5, top - 0.1, -43.2], [1.4, 0.2], [1, 0.56, 0.34], { open: OPEN }));
  return shine;
}

// The landing of teal tiles between shutters, and the square before the folding gates.
function buildNorthLeg(w) {
  const shine = [];
  const { left, right, back, front, top, steps, sill, lower } = NORTH_LEG;
  const walls = wallsOf(NORTH_LEG);
  const wide = right - left;
  const middle = (left + right) / 2;
  const deep = walls.deep;
  slab(w, left, right, back, front, top, DARK);
  slab(w, left, right, sill, steps[1], HIGHS.tiles, TILES);
  slab(w, middle - 0.5, middle + 0.5, -51.4, -50.2, HIGHS.tiles + 0.015, look("cloth", [0.08, 0.08, 0.08], OPEN));
  // Walls: u runs from the front in the west and from the back in the east.
  const westAt = (z) => {
    return front - z;
  };
  const eastAt = (z) => {
    return z - back;
  };
  patch(w, walls.west, [westAt(steps[1]), westAt(sill), HIGHS.gates, top], PLASTER);
  patch(w, walls.east, [eastAt(sill), eastAt(steps[1]), HIGHS.gates, top], PLASTER);
  patch(w, walls.west, [westAt(sill), westAt(WEST_LEG.front), HIGHS.gates, top], PANEL);
  patch(w, walls.west, [westAt(WEST_LEG.front), westAt(back), WEST_LEG.top, top], PANEL);
  trims(w, walls.west, [westAt(sill) + 0.6, westAt(WEST_LEG.front) - 0.05], [HIGHS.gates, top], 22, OPEN);
  patch(w, walls.east, [0, eastAt(sill), HIGHS.gates, top], PANEL);
  const white = look("container", [0.74, 0.78, 0.76], OPEN);
  const floor = HIGHS.tiles;
  shutter(w, walls.east, [eastAt(-53.6), eastAt(-49.6), floor + 0.5, floor + 3], white, { d: 0.12 });
  lump(w, walls.east, [eastAt(-53.8), eastAt(-49.4), floor, floor + 0.5], 0, 0.2, POST);
  shutter(w, walls.west, [westAt(-49.4), westAt(-53), floor + 1.9, floor + 3], white, { d: 0.12 });
  patch(w, walls.west, [westAt(-49.4), westAt(-53), floor + 1, floor + 1.9], look("glass", [0.06, 0.09, 0.1], OPEN), 0.03);
  lump(w, walls.west, [westAt(-49.2), westAt(-53.2), floor + 0.9, floor + 1], 0, 0.44, STEEL);
  for (const [on, spots] of [[walls.west, [westAt(-48.2), westAt(-54.4)]], [walls.east, [eastAt(-48.2), eastAt(-54.4)]]]) {
    for (const u of spots) {
      lump(w, on, [u - 0.36, u + 0.36, HIGHS.gates, top], 0, 0.42, look("plaster", [0.52, 0.56, 0.52], OPEN));
      lump(w, on, [u - 0.44, u + 0.44, floor, floor + 0.4], 0, 0.5, POST);
    }
  }
  // The steel frame one walks through to the square, and the step of grating in it.
  const frame = plane([left, 0, sill], [1, 0]);
  holed(w, frame, [0, wide, HIGHS.gates, top], [[0.8, wide - 0.8, HIGHS.gates, floor + 4.3]], PANEL, { deep: 0.5, side: POST });
  for (const u of [0.8, wide - 0.8]) {
    lump(w, frame, [u - 0.16, u + 0.16, floor, floor + 4.46], 0, 0.16, STEEL);
  }
  lump(w, frame, [0.64, wide - 0.64, floor + 4.3, floor + 4.6], 0, 0.18, STEEL);
  slab(w, left + 0.8, right - 0.8, lower[0], sill, floor, PAINTS.grate(OPEN));
  edgedStairs(w, [middle, floor, lower[0]], [middle, HIGHS.gates, lower[1]], wide, 4, PAINTS.grate(OPEN));
  slab(w, left, right, back, lower[1], HIGHS.gates, look("concrete", [0.4, 0.31, 0.22], OPEN));
  for (const z of [back + 0.5, WEST_LEG.front - 0.2]) {
    slab(w, left, right, z - 0.16, z + 0.16, HIGHS.gates + 0.012, POST);
  }
  // Folding gates all along the north and the east, dark behind.
  slab(w, left, right, back - 0.4, back, HIGHS.gates, DARK);
  slab(w, right, right + 0.4, back, -58, HIGHS.gates, DARK);
  const gates = HIGHS.gates;
  for (const [on, long] of [[walls.north, wide], [walls.east, eastAt(-58)]]) {
    holed(w, on, [0, long, gates, top], [[0.5, long - 0.5, gates, gates + 3.1]], PANEL, { deep: 0.4, side: POST });
    patch(w, on, [0.5, long - 0.5, gates, gates + 3.1], look("concrete", [0.1, 0.11, 0.12], 0.02), -0.36);
    foldingGate(w, on, [0.6, long / 2 - 0.12, gates, gates + 3.04], STEEL, 0.06);
    foldingGate(w, on, [long / 2 + 0.12, long - 0.6, gates, gates + 3.04], STEEL, 0.06);
    lump(w, on, [long / 2 - 0.12, long / 2 + 0.12, gates, gates + 3.1], 0, 0.2, POST);
    lump(w, on, [0.3, long - 0.3, gates + 3.1, gates + 3.5], 0, 0.3, POST);
    lump(w, on, [long / 2 - 0.4, long / 2 + 0.4, gates + 3.5, gates + 4.5], 0, 0.24, MOSAIC);
  }
  shine.push(wallLamp(w, walls.north, [wide / 2, gates + 4.7], [1, 0.9, 0.74], { long: 2, open: OPEN }));
  keg(w, [left + 0.6, gates, -59.4], OPEN);
  keg(w, [left + 0.5, gates, -58.6], OPEN);
  // Teal tubes, beams and pipes overhead.
  shine.push(ceilingLamp(w, [middle - 0.8, top - 0.35, -50.6], [0.2, 2.4], [0.4, 1, 0.86], { open: OPEN }));
  shine.push([middle, floor + 2.6, -51.6, 5, 0.3, 1, 0.84, 0.16]);
  for (const z of [-48.2, -51.4, -54.2, -58.4, -61.4]) {
    girder(w, [left, top - 0.3, z], [right, top - 0.3, z], 0.44, PAINTS.dark(OPEN));
  }
  pipes(w, [[left + 0.5, top - 0.6, steps[1]], [left + 0.5, top - 0.6, back]], 3, 0.1, PAINTS.steel(OPEN), [0.8, 0, 0]);
  rope(w, [left + 1, top - 0.3, -48], [right - 0.6, top - 0.4, -55], 0.6, PAINTS.black(OPEN), { thick: 0.04 });
  return shine;
}

// The way west, in the order one comes to it.
function buildWestLeg(w) {
  const shine = [];
  const { left, right, back, front, top, first, second, third, street } = WEST_LEG;
  const north = plane([right, 0, back], [-1, 0]);
  // Here u is how far one has gone west, on the right hand (north) and on the left.
  const onRight = (u, v, d = 0) => {
    return north(u, v, -d);
  };
  const onLeft = (u, v, d = 0) => {
    return [right - u, v, front - d];
  };
  const at = (x) => {
    return right - x;
  };
  const middle = (back + front) / 2;
  const wide = front - back;
  const end = at(left);
  slab(w, left, right, back, front, top, DARK);
  const white = look("container", [0.74, 0.78, 0.76], OPEN);
  const green = look("stone", [0.46, 0.54, 0.5], OPEN);
  const pale = look("stone", [0.62, 0.56, 0.5], OPEN);
  // Floors: worn steps with broad edges, dark mats, and warm stone in the lit crossing.
  slab(w, first[0], right, back, front, HIGHS.gates, look("concrete", [0.4, 0.31, 0.22], OPEN));
  edgedStairs(w, [first[0], HIGHS.gates, middle], [first[1], HIGHS.landing, middle], wide, 6, WORN, { edge: toned(WORN, 1.25) });
  slab(w, second[0], first[1], back, front, HIGHS.landing, look("concrete", [0.32, 0.32, 0.24], OPEN));
  for (const z of [back + 0.2, front - 0.2]) {
    slab(w, second[0], first[1], z - 0.2, z + 0.2, HIGHS.landing + 0.012, POST);
  }
  edgedStairs(w, [second[0], HIGHS.landing, middle], [second[1], HIGHS.crossing, middle], wide, 6, WORN, { edge: toned(WORN, 1.25) });
  slab(w, third[0], second[1], back, front, HIGHS.crossing, look("stone", [0.56, 0.41, 0.31], OPEN));
  for (const [on, hand] of [[onRight, 1], [onLeft, -1]]) {
    patch(w, on, [0, at(first[1]), HIGHS.landing, top], PANEL);
    patch(w, on, [at(first[1]), at(second[0]), HIGHS.landing, top], green);
    patch(w, on, [at(second[0]), at(second[1]), HIGHS.crossing, top], green);
    patch(w, on, [at(second[1]), at(street), HIGHS.crossing, top], pale);
    patch(w, on, [at(street), end, HIGHS.yellow, top], PLASTER);
    // The landing with its closed shops.
    const from = at(first[1]) + 0.5;
    const to = at(second[0]) - 0.5;
    let foot = HIGHS.landing + 0.5;
    if (hand < 0) {
      foot = HIGHS.landing + 1.7;
      patch(w, on, [from, to, HIGHS.landing + 0.9, foot], look("glass", [0.06, 0.09, 0.1], OPEN), 0.03);
    }
    shutter(w, on, [from, to, foot, HIGHS.landing + 3], white, { d: 0.12 });
    lump(w, on, [from - 0.1, to + 0.1, HIGHS.landing, HIGHS.landing + 0.5], 0, 0.24, POST);
    // Round columns before the steps down, and a gilded beam over them.
    for (const x of [second[0] - 0.3, second[1] + 0.3]) {
      const place = on(at(x), HIGHS.crossing, 0.36);
      w.turned(place, [0, 1, 0], [[0, 0.36], [3.6, 0.34], [3.64, 0.44], [3.8, 0.44], [3.9, 0.54], [4.1, 0.54]], [8, 12, 18][w.detail], green);
      lump(w, on, [at(x) - 0.44, at(x) + 0.44, HIGHS.crossing + 4.1, HIGHS.crossing + 5.5], 0, 0.8, MOSAIC);
    }
    gildedBeam(w, on, [at(second[0]) + 0.8, at(second[1]) - 0.8], HIGHS.crossing + 3.4);
    // The lit crossing: a carved band goes on along its walls, with ribs over it.
    gildedBeam(w, on, [at(second[1]) + 0.75, at(street) - 0.05], HIGHS.crossing + 3.4);
    lump(w, on, [at(second[1]) + 0.8, at(street), HIGHS.crossing, HIGHS.crossing + 0.3], 0, 0.09, look("stone", [0.4, 0.34, 0.3], OPEN));
    lump(w, on, [at(second[1]) + 0.8, at(street), HIGHS.crossing + 2.5, HIGHS.crossing + 2.62], 0, 0.06, POST);
    // Tubes and boxes high on the walls beside the steps down.
    trims(w, on, [at(third[0]) + 0.4, end - 0.05], [HIGHS.crossing, top], 25 + hand, OPEN, { foot: false, step: 2.1 });
    trims(w, on, [0.1, at(first[1]) - 0.1], [HIGHS.gates, top], 28 + hand, OPEN, { foot: false });
    // Racks in the crossing, and scraps of light on the wall behind them.
    shelves(w, on, [at(second[1]) + 0.9, at(second[1]) + 3.4, HIGHS.crossing, HIGHS.crossing + 2.2], 0.7, 300 + hand, OPEN, [PAINTS.dark(OPEN), PAINTS.steel(OPEN), look("steel", [0.4, 0.1, 0.07], OPEN)]);
    // The next street: shutters between square posts, high painted beams over them.
    const [near, far] = [at(street) + 0.5, at(third[0]) - 0.3];
    const half = (near + far) / 2;
    const slats = look("container", [0.66, 0.56, 0.5], OPEN);
    shutter(w, on, [near, half - 0.2, HIGHS.crossing + 0.3, HIGHS.crossing + 2.9], slats, { d: 0.14 });
    if (hand > 0) {
      shutter(w, on, [half + 0.2, far, HIGHS.crossing + 0.3, HIGHS.crossing + 2.9], slats, { d: 0.14 });
    } else {
      patch(w, on, [half + 0.2, far, HIGHS.crossing, HIGHS.crossing + 2.9], look("glass", [0.05, 0.08, 0.16], OPEN), 0.03);
    }
    for (const u of [near - 0.3, half, far + 0.1]) {
      lump(w, on, [u - 0.2, u + 0.2, HIGHS.crossing, HIGHS.crossing + 3.4], 0, 0.36, pale);
    }
    lump(w, on, [near, far, HIGHS.crossing, HIGHS.crossing + 0.3], 0, 0.5, look("stone", [0.42, 0.34, 0.3], OPEN));
    gildedBeam(w, on, [near - 0.4, end], HIGHS.crossing + 3.4);
  }
  // The arch between the crossing and the street: tiles in steps round a keyhole.
  const arch = plane([street, 0, front], [0, -1]);
  const spring = HIGHS.crossing + 3.6;
  const ring = { at: wide / 2, half: 1.7, spring };
  archWall(w, arch, [0, wide, HIGHS.crossing, top], ring, pale, { deep: 0.6, side: POST });
  archBand(w, arch, { at: wide / 2, spring }, 1.7, 2.14, 0.14, MOSAIC, 0.18);
  for (const side of [-1, 1]) {
    const u = wide / 2 + side * 2.08;
    lump(w, arch, [u - 0.38, u + 0.38, HIGHS.crossing, spring - 0.3], 0, 0.3, pale);
    lump(w, arch, [u - 0.44, u + 0.44, spring - 0.3, spring], 0, 0.36, look("brass", [0.54, 0.46, 0.32], OPEN));
  }
  w.bar(arch(wide / 2 - 1.7, spring - 0.5, -0.3), arch(wide / 2 + 1.7, spring - 0.5, -0.3), 0.08, 0.08, STEEL);
  // A shaft of light from above falls on the floor and on one wall.
  const ray = look("lamp", [1, 0.9, 0.78], 0.6);
  w.box([(second[1] + street) / 2, top - 0.06, back + 1.2], [2.6, 0.08, 1.4], ray, "top");
  shine.push([(second[1] + street) / 2, top - 0.5, back + 1.2, 5, 1, 0.9, 0.78, 0.4]);
  const sunny = look("stone", [1, 0.86, 0.7], OPEN);
  const lit = HIGHS.crossing + 0.012;
  sunPatch(w, [[street + 0.7, lit, front - 1.6], [second[1] - 1.2, lit, front - 0.7], [second[1] - 1, lit, back + 2.1], [street + 0.9, lit, back + 1.2]], sunny, 4);
  sunPatch(w, [onRight(at(-133.9), HIGHS.crossing + 0.7, 0.165), onRight(at(-134.6), HIGHS.crossing + 0.7, 0.165), onRight(at(-134.9), HIGHS.crossing + 1.9, 0.165), onRight(at(-134.3), HIGHS.crossing + 2.1, 0.165)], look("stone", [1, 0.9, 0.78], OPEN), 2);
  // The steps down to the yellow room, between a wall and a deck with lockers.
  const ledge = front - 1.5;
  const lane = (back + ledge) / 2;
  edgedStairs(w, [third[0], HIGHS.crossing, lane], [third[1], HIGHS.yellow, lane], ledge - back, 11, PAINTS.grate(OPEN), { edge: look("steel", [0.7, 0.5, 0.3], OPEN) });
  slab(w, left, third[0], ledge, front, HIGHS.crossing, PAINTS.grate(OPEN));
  patch(w, plane([left, 0, ledge], [1, 0]), [0, third[0] - left, HIGHS.yellow, HIGHS.crossing], PANEL);
  // Over the lower ceiling of the yellow room a wall closes the way.
  patch(w, plane([left, 0, back], [0, 1]), [0, wide, YELLOW.top, top], PANEL);
  for (let index = 0; index < 4; index += 1) {
    const u = at(third[0]) + 0.4 + index * 0.98;
    lump(w, onLeft, [u, u + 0.9, HIGHS.crossing, HIGHS.crossing + 2.2], 0, 0.5, look("steel", [0.42, 0.44, 0.46], OPEN));
    lump(w, onLeft, [u + 0.7, u + 0.76, HIGHS.crossing + 1, HIGHS.crossing + 1.2], 0.5, 0.54, PAINTS.black(OPEN));
  }
  bowRail(w, [[third[0] - 0.1, HIGHS.crossing, ledge], [left + 0.2, HIGHS.crossing, ledge]], ORANGE);
  bowRail(w, [[third[0] + 0.5, HIGHS.crossing, back + 0.3], [third[0], HIGHS.crossing, back + 0.3], [third[1], HIGHS.yellow, back + 0.3]], ORANGE);
  // Lanterns, a neon sign over the first steps, washing, and steel overhead.
  shine.push(lantern(w, onRight(at(-133.6), HIGHS.crossing + 2.9, 0.7), [1, 0.36, 0.18], { wide: 0.3, high: 0.5 }));
  shine.push(lantern(w, onRight(at(-137.4), HIGHS.crossing + 2.7, 0.7), [1, 0.5, 0.2], { wide: 0.26, high: 0.44 }));
  lump(w, onRight, [at(second[0]) - 1.8, at(second[0]) + 0.6, HIGHS.landing + 3.6, HIGHS.landing + 4.1], 0.5, 0.7, look("steel", [0.5, 0.56, 0.2], OPEN));
  lump(w, onRight, [at(second[0]) - 1.6, at(second[0]) + 0.4, HIGHS.landing + 3.72, HIGHS.landing + 3.98], 0.7, 0.72, look("lamp", [0.7, 1, 0.4], 0.5));
  washing(w, [second[0], top - 0.8, back + 0.4], [second[0] - 1, top - 0.8, front - 0.4], 0.4, 5, OPEN);
  washing(w, [second[1] - 1.4, top - 0.8, back + 0.4], [second[1] - 2, top - 0.7, front - 0.4], 0.5, 6, OPEN);
  for (const x of [-117.4, -121, -133.4, -136.4, -140]) {
    girder(w, [x, top - 0.3, back], [x, top - 0.3, front], 0.44, PAINTS.dark(OPEN));
  }
  shine.push(ceilingLamp(w, [-120.8, HIGHS.landing + 4.9, middle], [2, 0.2], [0.4, 1, 0.84], { open: OPEN }));
  duct(w, [[right, top - 0.7, front - 0.8], [-131, top - 0.7, front - 0.8]], 0.26, PAINTS.steel(OPEN));
  for (let index = 0; index < [2, 4, 6][w.detail]; index += 1) {
    rope(w, [-117 - index * 3.4, top - 0.3, back + 0.3], [-119.6 - index * 3.4, top - 0.4, front - 0.3], 0.4 + 0.5 * chanceAt(index, 1, 310), PAINTS.black(OPEN), { thick: 0.04 });
  }
  return shine;
}

// The way down as far as the yellow room.
export function buildWayDown(w) {
  return [...buildEntrance(w), ...buildNorthLeg(w), ...buildWestLeg(w)];
}

// The yellow room, the long steel stairs and the white passage to the road.
export function buildLongWay(w) {
  const shine = [];
  const ochre = look("concrete", [0.56, 0.52, 0.42], OPEN);
  const floor = HIGHS.yellow;
  const { left, right, back, front, top } = YELLOW;
  const walls = wallsOf(YELLOW);
  slab(w, left, right, back, front, floor, look("concrete", [0.5, 0.42, 0.26], OPEN));
  slab(w, left, right, back, front, top, look("concrete", [0.34, 0.3, 0.22], OPEN));
  patch(w, walls.north, [0, walls.wide, floor, top], ochre);
  patch(w, walls.west, [0, walls.deep, floor, top], ochre);
  trims(w, walls.north, [0.1, walls.wide - 2.3], [floor, top], 31, OPEN, { tint: [0.44, 0.4, 0.28] });
  // The wall towards the way one came from is open below the ledge with the lockers.
  const come = WEST_LEG.front - 1.5 - back;
  patch(w, walls.east, [come, walls.deep, floor, top], ochre);
  lump(w, walls.east, [come, come + 0.3, floor, top], 0, 0.2, look("steel", [0.66, 0.6, 0.44], OPEN));
  // The bright sign beside the steps.
  lump(w, walls.north, [walls.wide - 2.1, walls.wide - 0.7, floor + 0.3, floor + 2.9], 0, 0.36, PAINTS.black(OPEN));
  lump(w, walls.north, [walls.wide - 2, walls.wide - 0.8, floor + 0.44, floor + 2.76], 0.36, 0.4, look("lamp", [1, 0.94, 0.42], 0.9));
  shine.push([...walls.north(walls.wide - 1.4, floor + 1.6, 0.8), 3.6, 1, 0.84, 0.36, 0.7]);
  keg(w, [right - 3.4, floor, back + 0.5], OPEN);
  // Tall panels with bolts, and the doorway to the long stairs in a heavy frame.
  const stairsAt = [right - LONG_STAIRS.right, right - LONG_STAIRS.left];
  const panel = look("steel", [0.68, 0.62, 0.46], OPEN);
  const south = walls.south;
  holed(w, south, [0, walls.wide, floor, top], [[stairsAt[0] + 0.3, stairsAt[1] - 0.3, floor, floor + 2.7]], ochre, { deep: 0.4, side: panel });
  for (const u of [stairsAt[0] + 0.1, stairsAt[1] - 0.1]) {
    lump(w, south, [u - 0.2, u + 0.2, floor, floor + 3], 0, 0.24, panel);
  }
  lump(w, south, [stairsAt[0] - 0.1, stairsAt[1] + 0.1, floor + 2.7, floor + 3], 0, 0.26, panel);
  for (let index = 0; index < 4; index += 1) {
    const u = 0.4 + index * 1.36;
    lump(w, walls.west, [u, u + 1.24, floor + 0.1, floor + 3], 0, 0.08, panel);
  }
  // A sign for the stairs: a small figure on steps, in pale strokes.
  const chalk = look("concrete", [0.86, 0.8, 0.62], OPEN);
  const mark = (u, v) => {
    return south(stairsAt[0] - 1.6 + u, floor + 1.4 + v, 0.03);
  };
  for (let index = 0; index < 4; index += 1) {
    w.bar(mark(1 - index * 0.2, 0.1 + index * 0.16), mark(0.8 - index * 0.2, 0.1 + index * 0.16), 0.03, 0.05, chalk);
  }
  w.bar(mark(0.6, 0.72), mark(0.44, 1.12), 0.03, 0.1, chalk, { hasEnds: true });
  w.bar(mark(0.6, 0.72), mark(0.8, 0.46), 0.03, 0.07, chalk, { hasEnds: true });
  w.box(mark(0.38, 1.28), [0.16, 0.16, 0.03], chalk);
  // Ducts that bend under the ceiling, a coil of hose, and a hatch.
  const zinc = look("steel", [0.62, 0.6, 0.56], OPEN);
  duct(w, [[right - 0.4, top - 0.7, back + 1], [left + 3, top - 0.7, back + 1], [left + 1.6, top - 0.9, back + 2.2], [left + 1.6, top - 0.8, front - 0.2]], 0.3, zinc);
  duct(w, [[right - 0.4, top - 0.5, back + 2.2], [left + 4.2, top - 0.5, back + 2.2], [left + 3.4, top - 1, back + 3], [left + 3.4, top - 1, front]], 0.2, zinc);
  const coil = [];
  for (let index = 0; index <= [12, 20, 32][w.detail]; index += 1) {
    const turn = (index / [12, 20, 32][w.detail]) * Math.PI * 5;
    coil.push([right - 4.6 + Math.cos(turn) * (0.3 + index * 0.008), floor + 0.05, back + 0.9 + Math.sin(turn) * (0.3 + index * 0.008)]);
  }
  w.pipe(coil, 0.03, look("steel", [0.4, 0.26, 0.12], OPEN), 4);
  slab(w, left + 0.8, left + 2.2, back + 1.4, back + 2.8, floor + 0.02, PAINTS.grate(OPEN));
  shine.push(ceilingLamp(w, [left + 4.6, top - 0.1, back + 3.4], [0.3, 1.4], [1, 0.84, 0.44], { open: OPEN }));
  buildLongStairs(w, ochre);
  shine.push(...buildWhitePassage(w));
  return shine;
}

// The stairs: two flights of grating between ochre walls that go down with them.
function buildLongStairs(w, ochre) {
  const { left, right, back, front } = LONG_STAIRS;
  const [high, low] = [HIGHS.yellow, HIGHS.white];
  const middle = (left + right) / 2;
  const half = (back + front) / 2;
  const mid = high + (low - high) * 0.5;
  const heights = [[back - 0.36, high], [back + 0.6, high], [half - 0.5, mid], [half + 0.5, mid], [front, low]];
  const skins = heights.map(([z, y]) => {
    return [[left, y - 0.3, z], [left, y + 3.2, z], [right, y + 3.2, z], [right, y - 0.3, z]];
  });
  for (let index = 0; index < skins.length - 1; index += 1) {
    const [one, two] = [skins[index], skins[index + 1]];
    const [from, to] = [heights[index][0], heights[index + 1][0]];
    for (const [low1, high1] of [[0, 1], [2, 3]]) {
      w.quad(one[low1], two[low1], two[high1], one[high1], ochre, [[from, one[low1][1]], [to, two[low1][1]], [to, two[high1][1]], [from, one[high1][1]]]);
    }
    w.quad(one[1], two[1], two[2], one[2], look("concrete", [0.3, 0.26, 0.18], OPEN));
  }
  const grate = PAINTS.grate(OPEN);
  const edge = look("steel", [0.74, 0.6, 0.36], OPEN);
  const wide = right - left;
  slab(w, left, right, back, back + 0.6, high, grate);
  edgedStairs(w, [middle, high, back + 0.6], [middle, mid, half - 0.5], wide, 12, grate, { edge });
  slab(w, left, right, half - 0.5, half + 0.5, mid, grate);
  edgedStairs(w, [middle, mid, half + 0.5], [middle, low, front], wide, 12, grate, { edge });
  for (const x of [left + 0.42, right - 0.42]) {
    bowRail(w, [[x, high, back + 0.2], [x, high, back + 0.6], [x, mid, half - 0.5], [x, mid, half - 0.1]], ORANGE);
    bowRail(w, [[x, mid, half + 0.1], [x, mid, half + 0.5], [x, low, front - 0.05]], ORANGE);
  }
  // Pipes go down along the left wall, bend over the landing, and turn into the wall behind
  // a round collar before they reach the doorway.
  const steel = look("steel", [0.66, 0.56, 0.34], OPEN);
  for (let index = 0; index < 3; index += 1) {
    const y = 2.9 - index * 0.26;
    const endY = low + y + ((mid - low) * 1.2) / (front - half - 0.5);
    w.pipe([[right - 0.24, high + y, back], [right - 0.24, high + y, back + 0.8], [right - 0.24, mid + y, half - 0.4], [right - 0.24 - 0.3 * index, mid + y - 0.1, half + 0.5], [right - 0.24, endY + 0.18, front - 1.5], [right + 0.06, endY, front - 1.2]], 0.1, steel, [5, 6, 9][w.detail]);
    w.turned([right + 0.02, endY, front - 1.2], [-1, 0, 0], [[0, 0.17], [0.1, 0.17], [0.11, 0.09]], [7, 9, 14][w.detail], steel);
  }
}

// The white passage: pale tiles with dark edges, a shutter, and the glass door to the road.
function buildWhitePassage(w) {
  const shine = [];
  const { left, right, back, front, top } = WHITE_PASSAGE;
  const floor = HIGHS.white;
  const walls = wallsOf(WHITE_PASSAGE);
  const grey = look("concrete", [0.3, 0.3, 0.33], OPEN);
  const [wide, deep] = [walls.wide, walls.deep];
  slab(w, left, right, back, front, floor, look("squares", [0.8, 0.8, 0.84], OPEN));
  for (const z of [back + 0.24, front - 0.24]) {
    slab(w, LONG_STAIRS.right + 0.4, right, z - 0.24, z + 0.24, floor + 0.015, PAINTS.black(OPEN));
  }
  slab(w, left, right, back, front, top, DARK);
  patch(w, walls.west, [0, deep, floor, top], grey);
  patch(w, walls.south, [0, wide, floor, top], grey);
  const come = [LONG_STAIRS.left - left, LONG_STAIRS.right - left];
  holed(w, walls.north, [0, wide, floor, top], [[...come, floor, floor + 3]], grey);
  lump(w, walls.north, [come[1], come[1] + 0.24, floor, floor + 3.2], 0, 0.2, look("steel", [0.6, 0.56, 0.42], OPEN));
  lump(w, walls.north, [come[0], come[1] + 0.24, floor + 3, floor + 3.3], 0, 0.22, look("steel", [0.6, 0.56, 0.42], OPEN));
  trims(w, walls.north, [come[1] + 0.4, wide - 0.2], [floor, top], 33, OPEN, { step: 3.2 });
  trims(w, walls.south, [0.2, wide - 3.7], [floor, top], 34, OPEN, { step: 3.2 });
  // A shutter opposite the stairs, with a bench under it.
  shutter(w, walls.south, [wide - 3.3, wide - 0.4, floor + 1, floor + 3], look("container", [0.56, 0.56, 0.62], OPEN), { d: 0.12 });
  lump(w, walls.south, [wide - 3.4, wide - 0.3, floor, floor + 0.9], 0, 0.5, PAINTS.dark(OPEN));
  // The door: a steel frame, one glass leaf, and a gap to go through.
  // It stands a little before the wall of the road, so that the two never share a plane.
  const door = (u, v, d = 0) => {
    return walls.east(u, v, d + 0.06);
  };
  const gap = [0.5, 3];
  holed(w, door, [0, deep, floor, top], [[...gap, floor, floor + 2.7]], grey, { deep: 0.1, side: PAINTS.steel(OPEN) });
  for (const u of [gap[0], 1.76, gap[1]]) {
    lump(w, door, [u - 0.07, u + 0.07, floor, floor + 2.76], 0, 0.14, PAINTS.steel(OPEN));
  }
  lump(w, door, [gap[0] - 0.1, gap[1] + 0.1, floor + 2.7, floor + 2.9], 0, 0.18, PAINTS.steel(OPEN));
  patch(w, door, [1.83, gap[1] - 0.07, floor, floor + 0.7], PAINTS.dark(OPEN), 0.05);
  lump(w, door, [1.83, gap[1] - 0.07, floor + 0.7, floor + 0.8], 0.02, 0.1, PAINTS.steel(OPEN));
  // Tubes on the ceiling, pipes along the wall.
  for (const x of [left + 1.7, -140, -131.6]) {
    shine.push(ceilingLamp(w, [x, top - 0.1, (back + front) / 2], [1.5, 0.24], [0.88, 0.9, 1], { open: OPEN }));
  }
  pipes(w, [walls.south(0.2, floor + 2.7, 0.16), walls.south(wide - 3.8, floor + 2.7, 0.16)], 3, 0.07, PAINTS.steel(OPEN), [0, 0.8, 0]);
  for (const x of [-143, -137, -133.6]) {
    girder(w, [x, top - 0.2, back], [x, top - 0.2, front], 0.34, PAINTS.dark(OPEN));
  }
  shine.push(add([-146, floor + 1.6, -48.4], [0, 0, 0]).concat([4, 0.8, 0.84, 1, 0.12]));
  return shine;
}

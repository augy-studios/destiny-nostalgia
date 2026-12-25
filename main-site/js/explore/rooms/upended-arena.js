// Explore: the arena of Dominion, three floors of pale stone that float like
// trays, with their stairs, the blocks with red glass on top and the pillars with
// signs; and the long stair up to the platform under the great block.
import { ALTAR, AMBER, BACK, EAST_RISE, FRONT_STAIRS, LANDING, LONG_STAIRS, LOW, MIDDLE, MIDDLE_STAIRS, PATH_HALF, UPPER } from "./upended-plan.js";
import { KINDS, chanceAt, rectangle, roundedRectangle } from "./upended-shape.js";

// Where the glass blocks stand: the middle of the foot, its size, how high, and
// how much the glass rises to the east and to the front, in metres.
const TOWERS = [
  { x: -17.5, z: 19.4, floor: 2, wide: 3.7, deep: 3.7, height: 6.4, rise: [-0.5, 0.3], peak: 1, base: 1.3 },
  { x: -18.5, z: 5.5, floor: 2, wide: 3.5, deep: 3.5, height: 5.9, rise: [-0.3, 0.2], peak: 1, base: 0 },
  { x: 16.2, z: 1.6, floor: 2.48, wide: 3.4, deep: 3.4, height: 5.7, rise: [0.9, -0.5], peak: 0.6, base: 0 },
];
const WEDGES = [
  // Beside the landing, low and long.
  { x: 14.6, z: 21.6, floor: 0, wide: 6.4, deep: 3.6, height: 3.4, rise: [0.95, 0], cap: 1.05 },
  // The first pair, left and right of the path.
  { x: -7.4, z: -2.2, floor: 2, wide: 4.6, deep: 2.6, height: 2.7, rise: [0, 0], cap: 0.75, pillar: [0.5, 1.9], fillet: 1 },
  { x: 7.4, z: -2.2, floor: 2, wide: 4.6, deep: 2.6, height: 2.7, rise: [0, 0], cap: 0.75, pillar: [-0.5, 1.9], fillet: -1 },
  // The second pair, tall and slanting, at the edge of the back floor.
  { x: -16.4, z: -9.4, floor: 2, wide: 4.4, deep: 3, height: 5.3, rise: [-1.5, 0], cap: 1.4, pillar: [0.7, 2.1], fillet: 0 },
  { x: 16.4, z: -9.4, floor: 2, wide: 4.4, deep: 3, height: 5.3, rise: [1.5, 0], cap: 1.4, pillar: [-0.7, 2.1], fillet: 0 },
  // The third pair, beside the long stair.
  { x: -12.6, z: -29.2, floor: 4, wide: 5, deep: 3, height: 2.6, rise: [-0.35, 0], cap: 0.7, fillet: 1 },
  { x: 12.6, z: -29.2, floor: 4, wide: 5, deep: 3, height: 2.6, rise: [0.35, 0], cap: 0.7, fillet: -1 },
];
const PILLARS = [[-6.9, -27.4, 4], [6.9, -27.4, 4]];
const CORNER_PIECES = 5;

function spread(outline, amount, x, z) {
  return outline.map(([cornerX, cornerZ]) => {
    return [x + (cornerX - x) * amount, z + (cornerZ - z) * amount];
  });
}

// A floor that floats: a thin edge all round, and under it a flat bowl that ends
// in a smaller foot.
function addTray(builder, floor, { thick = 0.5, deep = 3, foot = 0.62, kind = KINDS.floor } = {}) {
  const outline = rectangle(floor.west, floor.east, floor.back, floor.front);
  const middleX = (floor.west + floor.east) / 2;
  const middleZ = (floor.back + floor.front) / 2;
  builder.solid(outline, outline, floor.height - thick, floor.height, KINDS.edge, { topKind: kind, bevel: 0.06, footShade: 0.8 });
  const low = spread(outline, foot, middleX, middleZ);
  builder.solid(low, outline, floor.height - thick - deep, floor.height - thick, KINDS.edge, { hasTop: false, bevel: 0, footShade: 0.5, topShade: 0.9, hasUnderside: true, underShade: 0.45 });
}

// The bowl under everything, which the light below pours out of.
function addHull(builder) {
  const top = rectangle(-25, 25, -30, 46);
  const middle = rectangle(-15, 15, -18, 28);
  const tip = rectangle(-3.4, 3.4, 0.6, 7.4);
  builder.solid(middle, top, -8, -3.2, KINDS.edge, { hasTop: false, bevel: 0, footShade: 0.55, topShade: 0.75 });
  builder.solid(tip, middle, -12, -8, KINDS.edge, { hasTop: false, bevel: 0, footShade: 0.8, topShade: 0.55, hasUnderside: true, underShade: 0.8 });
}

// A cap of red glass on an outline: a clear band and a top that slants.
function addGlass(builder, outline, bottom, height, lift, shrink) {
  let x = 0;
  let z = 0;
  for (const corner of outline) {
    x += corner[0] / outline.length;
    z += corner[1] / outline.length;
  }
  builder.solid(outline, spread(outline, shrink, x, z), bottom, bottom + height, KINDS.crystal, { bevel: 0.07, footShade: 0.75, lift });
}

// One of the three tall towers: leaning sides, a foot that flows out into the
// floor and a broken point of glass.
function addTower(builder, { x, z, floor, wide, deep, height, rise, peak, base }) {
  const foot = rectangle(x - wide / 2, x + wide / 2, z - deep / 2, z + deep / 2);
  let bottom = floor;
  if (base > 0) {
    // This one stands on a tall plinth with a curved front.
    const plinth = rectangle(x - wide / 2 - 0.9, x + wide / 2 + 0.7, z - deep / 2 - 0.6, z + deep / 2 + 1);
    builder.solid(plinth, plinth, floor - 2, floor + base, KINDS.stone, { bevel: 0.08, footShade: 0.6 });
    addFillet(builder, x + wide / 2 + 0.7, z - deep / 2 - 0.6, z + deep / 2 + 1, floor - 0.6, 1.7, 1, KINDS.stone);
    bottom = floor + base;
  }
  // The body leans in all the way up, with a pressed band near its foot.
  const neck = spread(foot, 0.78, x, z);
  const low = spread(foot, 0.985, x, z);
  builder.solid(foot, low, bottom, bottom + 0.55, KINDS.stone, { bevel: 0.05, footShade: 0.5 });
  builder.solid(spread(foot, 0.945, x, z), spread(foot, 0.93, x, z), bottom + 0.5, bottom + 0.85, KINDS.stone, { bevel: 0.03, footShade: 0.45, topShade: 0.6 });
  builder.solid(spread(foot, 0.965, x, z), neck, bottom + 0.8, bottom + height - 1.05, KINDS.stone, { bevel: 0, hasTop: false, footShade: 0.65 });
  // The foot runs out over the floor on the inner side.
  addFillet(builder, x + wide / 2, z - deep / 2 + 0.3, z + deep / 2 - 0.3, bottom, 0.75, 1, KINDS.stone);
  addFillet(builder, x - wide / 2, z - deep / 2 + 0.3, z + deep / 2 - 0.3, bottom, 0.75, -1, KINDS.stone);
  const top = bottom + height - 1.05;
  addGlass(builder, spread(neck, 1.015, x, z), top, 0.95, (atX, atZ) => {
    const across = (atX - x) / (wide / 2);
    const along = (atZ - z) / (deep / 2);
    return rise[0] * across + rise[1] * along;
  }, 0.97);
  // Its broken peak.
  const tip = [x + wide * 0.18 * Math.sign(rise[0]), top + 0.95 + peak + Math.abs(rise[0]) * 0.4, z - deep * 0.12];
  const crown = spread(neck, 0.95, x, z);
  crown.forEach((corner, index) => {
    const next = crown[(index + 1) % 4];
    const places = [corner, next].map(([atX, atZ]) => {
      return [atX, top + 0.93 + rise[0] * ((atX - x) / (wide / 2)) + rise[1] * ((atZ - z) / (deep / 2)), atZ, 0.85, 0, 0];
    });
    builder.triangle(places[0], places[1], [...tip, 1, 0, 0], [(corner[0] + next[0]) / 2 - x, 1, (corner[1] + next[1]) / 2 - z], KINDS.crystal);
  });
}

// A quarter-round that runs out of a wall at `x` into the floor, `way` 1 to the
// east and -1 to the west.
function addFillet(builder, x, back, front, floor, radius, way, kind) {
  const pieces = CORNER_PIECES;
  const line = [];
  for (let piece = 0; piece <= pieces; piece += 1) {
    const angle = (piece / pieces) * (Math.PI / 2);
    line.push([x + way * radius * (1 - Math.sin(angle)), floor + radius * (1 - Math.cos(angle))]);
  }
  for (let piece = 0; piece < pieces; piece += 1) {
    const [oneX, oneY] = line[piece];
    const [twoX, twoY] = line[piece + 1];
    builder.quad([oneX, oneY, back, 0.8, 0, 0], [oneX, oneY, front, 0.8, 0, 0], [twoX, twoY, front, 0.8, 0, 0], [twoX, twoY, back, 0.8, 0, 0], [way, 1, 0], kind);
    for (const [z, face] of [[back, -1], [front, 1]]) {
      builder.triangle([x, floor, z, 0.6, 0, 0], [oneX, oneY, z, 0.7, 0, 0], [twoX, twoY, z, 0.8, 0, 0], [0, 0, face], kind);
    }
  }
  const [endX, endY] = line[pieces];
  for (const [z, face] of [[back, -1], [front, 1]]) {
    builder.triangle([x, floor, z, 0.6, 0, 0], [endX, endY, z, 0.7, 0, 0], [x, floor + radius, z, 0.8, 0, 0], [0, 0, face], kind);
  }
}

// A pillar with four signs on its front and a red drop at its foot.
function addPillar(builder, x, z, floor, height = 3) {
  const foot = rectangle(x - 0.5, x + 0.5, z - 0.4, z + 0.4);
  const head = rectangle(x - 0.36, x + 0.36, z - 0.32, z + 0.18);
  builder.solid(foot, head, floor, floor + height, KINDS.stone, { bevel: 0.05, footShade: 0.6 });
  // The panel with the signs: u goes across it, v up it.
  const low = floor + 0.55;
  const high = floor + height - 0.12;
  const front = [z + 0.415 - 0.22 * (0.55 / height), z + 0.415 - 0.22 * ((height - 0.12) / height)];
  builder.quad([x - 0.34, low, front[0], 1, 0, 0], [x + 0.34, low, front[0], 1, 1, 0], [x + 0.27, high, front[1], 1, 1, 1], [x - 0.27, high, front[1], 1, 0, 1], [0, 0.1, 1], KINDS.glyph);
  builder.box(x - 0.4, x + 0.4, floor + height, floor + height + 0.09, z - 0.36, z + 0.22, KINDS.crystal, { bevel: 0.02 });
  // The drop, on a small round tongue.
  builder.solid(roundedRectangle(x - 0.16, x + 0.16, z + 0.3, z + 0.62, 0.15, 2), roundedRectangle(x - 0.09, x + 0.09, z + 0.36, z + 0.5, 0.08, 2), floor + 0.1, floor + 0.62, KINDS.lamp, { bevel: 0 });
  builder.solid(roundedRectangle(x - 0.42, x + 0.42, z + 0.2, z + 0.95, 0.35, 3), roundedRectangle(x - 0.34, x + 0.34, z + 0.2, z + 0.85, 0.3, 3), floor, floor + 0.12, KINDS.stone, { bevel: 0.02 });
}

// A low block with a slanting slab of glass.
function addWedge(builder, { x, z, floor, wide, deep, height, rise, cap, pillar, fillet }) {
  const foot = rectangle(x - wide / 2, x + wide / 2, z - deep / 2, z + deep / 2);
  const head = spread(foot, 0.95, x, z);
  function lift(atX) {
    return rise[0] * ((atX - x) / (wide / 2));
  }
  // The body follows the glass, so its own top slants a little less.
  builder.solid(foot, head, floor, floor + height - cap, KINDS.stone, { bevel: 0.02, footShade: 0.55, lift(atX) {
    return lift(atX) * 0.15;
  } });
  addGlass(builder, spread(head, 1.02, x, z), floor + height - cap - 0.3, cap + 0.3, lift, 0.985);
  // Panels let into the front, one of them deeper.
  const front = z + deep / 2;
  builder.box(x - wide * 0.36, x + wide * 0.02, floor + 0.5, floor + height - cap - 0.55, front - 0.1, front + 0.05, KINDS.stone, { bevel: 0.04, footShade: 0.8 });
  builder.box(x + wide * 0.12, x + wide * 0.36, floor + 0.5, floor + height - cap - 0.55, front - 0.1, front + 0.05, KINDS.stone, { bevel: 0.04, footShade: 0.8 });
  // The ends flow into the floor.
  addFillet(builder, x - wide / 2, z - deep / 2, z + deep / 2, floor, 0.45, -1, KINDS.stone);
  addFillet(builder, x + wide / 2, z - deep / 2, z + deep / 2, floor, 0.45, 1, KINDS.stone);
  if (fillet !== undefined && fillet !== 0) {
    addFillet(builder, x + (fillet * wide) / 2, z - deep / 2, z + deep / 2, floor, height * 0.62, fillet, KINDS.stone);
  }
  if (pillar !== undefined) {
    addPillar(builder, x + pillar[0], z + pillar[1], floor);
  }
}

// The landing with the sunk basin and the round plate, open to the front.
function addLanding(builder) {
  const { west, east, back, front, height } = LANDING;
  const basin = { west: -8.4, east: 7.6, back: 25.4, front: 37.6, floor: -0.95 };
  // Four pieces round the basin, and its mouth in the front steps.
  builder.box(west, basin.west, LOW.height - 0.1, height, back, front, KINDS.floor, { bevel: 0.05 });
  builder.box(basin.east, east, LOW.height - 0.1, height, back, front, KINDS.floor, { bevel: 0.05 });
  builder.box(basin.west, basin.east, LOW.height - 0.1, height, back, basin.back, KINDS.floor, { bevel: 0.05 });
  builder.box(basin.west, -1.5, LOW.height - 0.1, height, basin.front, front, KINDS.floor, { bevel: 0.05 });
  builder.box(1.5, basin.east, LOW.height - 0.1, height, basin.front, front, KINDS.floor, { bevel: 0.05 });
  // The corners of the basin are cut round, each by its own size.
  for (const [x, z, wayX, wayZ, cut] of [[basin.west, basin.back, 1, 1, 3.4], [basin.east, basin.back, -1, 1, 4.6], [basin.west, basin.front, 1, -1, 4.8], [basin.east, basin.front, -1, -1, 3]]) {
    const corner = [[x, z], [x + wayX * cut, z], [x + wayX * cut * 0.42, z + wayZ * cut * 0.3], [x + wayX * cut * 0.2, z + wayZ * cut * 0.55], [x, z + wayZ * cut]];
    builder.solid(corner, corner, basin.floor, height, KINDS.floor, { bevel: 0.03 });
  }
  builder.box(basin.west, basin.east, basin.floor - 0.2, basin.floor, basin.back, basin.front, KINDS.gloss, { bevel: 0, topShade: 0.7 });
  builder.box(-1.5, 1.5, basin.floor - 0.3, basin.floor, basin.front, front + 1.6, KINDS.gloss, { bevel: 0.05, topShade: 0.7 });
  // The plate: a dark six-sided table with a grey ring (drawn by the shader).
  const plate = [[-4.1, 31.7], [-2.9, 34.2], [2.9, 34.2], [4.1, 31.7], [2.9, 29.2], [-2.9, 29.2]];
  builder.solid(spread(plate, 1.06, 0, 31.7), plate, basin.floor, -0.12, KINDS.gloss, { bevel: 0.12, mark: 1 });
  // The steps down to the reflecting floor, on three sides, split by the mouth.
  const steps = 4;
  for (let index = 1; index < steps; index += 1) {
    const out = index * 0.62;
    const top = height - (index * -LOW.height) / steps;
    for (const [from, to] of [[west - out, -1.5], [1.5, east + out]]) {
      builder.box(from, to, LOW.height - 0.1, top, front, front + out, KINDS.stone, { bevel: 0.05, footShade: 0.5 });
    }
    builder.box(west - out, west, LOW.height - 0.1, top, back + 7, front, KINDS.stone, { bevel: 0.05, footShade: 0.5 });
    builder.box(east, east + out, LOW.height - 0.1, top, back + 7, front, KINDS.stone, { bevel: 0.05, footShade: 0.5 });
  }
}

// The raised floor on the east side, with its steps and the small stepped dais.
function addEastRise(builder) {
  const { west, back, front } = EAST_RISE;
  for (let index = 0; index < 3; index += 1) {
    const top = MIDDLE.height + 0.16 * (index + 1);
    builder.box(west + index * 0.5, MIDDLE.east, MIDDLE.height - 0.3, top, back + index * 0.2, front - index * 0.1, KINDS.floor, { bevel: 0.03, footShade: 0.6 });
  }
  for (let index = 0; index < 4; index += 1) {
    const inset = index * 0.6;
    builder.box(14.2 + inset, 21.5 - inset, EAST_RISE.height - 0.2, EAST_RISE.height + 0.19 * (index + 1), 7.6 + inset, 15 - inset, KINDS.floor, { bevel: 0.03, footShade: 0.6 });
  }
}

// The platform under the great block: a pyramid upside down, a floor of amber,
// four small pillars and the altar.
function addUpper(builder) {
  const { half, front, back, height, tip } = UPPER;
  const outline = rectangle(-half, half, back, front);
  const middle = (front + back) / 2;
  builder.solid(outline, outline, height - 2.2, height, KINDS.edge, { topKind: KINDS.floor, bevel: 0.08, footShade: 0.8 });
  builder.solid(spread(outline, 0.97, 0, middle), spread(outline, 1.03, 0, middle), height - 2.6, height - 2.2, KINDS.edge, { bevel: 0.05, footShade: 0.4, hasUnderside: true });
  builder.solid(spread(outline, 0.1, 0, middle), spread(outline, 0.97, 0, middle), tip, height - 2.6, KINDS.edge, { hasTop: false, bevel: 0, footShade: 0.6, hasUnderside: true });
  // The rim is three shallow steps high.
  for (let index = 0; index < 3; index += 1) {
    const wide = 1.1 - index * 0.36;
    const top = height + 0.14 * (index + 1);
    builder.box(-half, half, height - 0.1, top, back, back + wide, KINDS.slab, { bevel: 0.03 });
    builder.box(-half, -half + wide, height - 0.1, top, back, front, KINDS.slab, { bevel: 0.03 });
    builder.box(half - wide, half, height - 0.1, top, back, front, KINDS.slab, { bevel: 0.03 });
    builder.box(-half, -LONG_STAIRS.half, height - 0.1, top, front - wide, front, KINDS.slab, { bevel: 0.03 });
    builder.box(LONG_STAIRS.half, half, height - 0.1, top, front - wide, front, KINDS.slab, { bevel: 0.03 });
  }
  // The amber floor lies in a thin frame. It is drawn as lying lower.
  const amber = roundedRectangle(-AMBER.half, AMBER.half, AMBER.back, AMBER.front, 1.4, 4);
  builder.solid(spread(amber, 1.035, 0, middle), spread(amber, 1.035, 0, middle), height - 0.1, height + 0.05, KINDS.slab, { bevel: 0.02 });
  builder.solid(amber, amber, height - 0.1, height + 0.06, KINDS.amber, { bevel: 0 });
  for (const [x, z] of [[-half + 3, back + 4.5], [half - 3, back + 4.5], [-half + 3, front - 4.5], [half - 3, front - 4.5]]) {
    for (let index = 0; index < 3; index += 1) {
      const wide = 1.7 - index * 0.35;
      builder.box(x - wide, x + wide, height - 0.1, height + 0.17 * (index + 1), z - wide, z + wide, KINDS.slab, { bevel: 0.03 });
    }
    addPillar(builder, x, z, height + 0.5, 2.6);
  }
  // The two dark posts at the front corners.
  for (const side of [-1, 1]) {
    const post = rectangle(side * (half - 1.1) - 0.55, side * (half - 1.1) + 0.55, front - 1.7, front - 0.6);
    builder.solid(post, spread(post, 0.7, side * (half - 1.1), front - 1.15), height + 0.3, height + 3.1, KINDS.block, { bevel: 0.05 });
  }
  addAltar(builder);
}

// The altar: steps, a table with a lip and a wall with a picture of old weapons.
function addAltar(builder) {
  const { half, front, back, height } = ALTAR;
  const floor = UPPER.height;
  for (let index = 0; index < 3; index += 1) {
    const wide = half + 2.4 - index * 0.75;
    const near = front + 1.8 - index * 0.55;
    builder.solid(roundedRectangle(-wide, wide, back - 1, near, 0.5, 3), roundedRectangle(-wide, wide, back - 1, near, 0.5, 3), floor - 0.1, floor + 0.13 * (index + 1), KINDS.altar, { bevel: 0.03 });
  }
  builder.box(-half, half, floor + 0.3, height - 0.34, back, front, KINDS.altar, { bevel: 0.03, footShade: 0.5 });
  const lip = rectangle(-half, half, back, front);
  builder.solid(lip, spread(lip, 1.06, 0, (front + back) / 2), height - 0.34, height - 0.12, KINDS.altar, { bevel: 0.02 });
  builder.solid(spread(lip, 1.06, 0, (front + back) / 2), spread(lip, 1.05, 0, (front + back) / 2), height - 0.12, height, KINDS.altar, { bevel: 0.03 });
  // The half disc let into its front.
  const disc = [];
  for (let piece = 0; piece <= 10; piece += 1) {
    const angle = (piece / 10) * Math.PI;
    disc.push([Math.cos(angle) * 0.95, floor + 0.42 + Math.sin(angle) * 0.62, front + 0.02]);
  }
  builder.face(disc, [0, 0, 1], KINDS.gloss, 0.8);
  // The wall behind the table. u and v reach over its picture.
  const wall = { west: -half * 0.86, east: half * 0.86, low: height, high: height + 2.7, z: back + 1.1 };
  builder.box(wall.west - 0.12, wall.east + 0.12, wall.low, wall.high + 0.12, wall.z - 0.5, wall.z, KINDS.altar, { bevel: 0.05 });
  builder.quad([wall.west, wall.low + 0.15, wall.z + 0.02, 1, 0, 0], [wall.east, wall.low + 0.15, wall.z + 0.02, 1, 1, 0], [wall.east, wall.high, wall.z + 0.02, 1, 1, 1], [wall.west, wall.high, wall.z + 0.02, 1, 0, 1], [0, 0, 1], KINDS.altar);
}

export function buildArena(builder) {
  addHull(builder);
  addTray(builder, LOW, { deep: 2.2, foot: 0.78, kind: KINDS.floor });
  addTray(builder, MIDDLE, { deep: 2.4, foot: 0.7 });
  addTray(builder, BACK, { deep: 1.8, foot: 0.7 });
  addLanding(builder);
  builder.stairs(-FRONT_STAIRS.half, FRONT_STAIRS.half, FRONT_STAIRS, KINDS.stone);
  // The broad steps on the west and the east of the landing, up to the middle floor.
  builder.stairs(12.6, 24, { front: 29.4, back: 21.8, from: LOW.height, to: MIDDLE.height, count: 10 }, KINDS.stone);
  builder.stairs(-23, -FRONT_STAIRS.half, { front: 25.2, back: 21.8, from: LOW.height + 1.2, to: MIDDLE.height, count: 7 }, KINDS.stone);
  addEastRise(builder);
  // The floor behind juts out on both sides of the middle stairs.
  builder.stairs(-MIDDLE_STAIRS.half, MIDDLE_STAIRS.half, MIDDLE_STAIRS, KINDS.stone);
  builder.box(-13, -MIDDLE_STAIRS.half, MIDDLE.height - 0.2, BACK.height, -9, -4.6, KINDS.floor, { bevel: 0.05, footShade: 0.6 });
  builder.box(MIDDLE_STAIRS.half, 13, MIDDLE.height - 0.2, BACK.height, -9, -4.6, KINDS.floor, { bevel: 0.05, footShade: 0.6 });
  // Side steps from the middle floor to the back one, by the tall blocks.
  for (const side of [-1, 1]) {
    for (let index = 0; index < 5; index += 1) {
      const near = 13 + index * 0.5;
      builder.box(Math.min(side * 12, side * near), Math.max(side * 12, side * near), MIDDLE.height - 0.2, BACK.height - 0.36 * (index + 1), -7.9, -4.6 + index * 0.35, KINDS.stone, { bevel: 0.03 });
    }
    // Steps up to the top of the last pair of blocks.
    for (let index = 0; index < 5; index += 1) {
      const from = 15.2;
      const to = 19 - index * 0.62;
      builder.box(Math.min(side * from, side * to), Math.max(side * from, side * to), BACK.height - 0.1, BACK.height + 0.36 * (index + 1), -31 - index * 0.1, -27.4, KINDS.stone, { bevel: 0.03 });
    }
  }
  builder.stairs(-LONG_STAIRS.half, LONG_STAIRS.half, LONG_STAIRS, KINDS.stone);
  // The slope the long stair lies on.
  for (const side of [-1, 1]) {
    const x = side * LONG_STAIRS.half;
    builder.face([[x, LONG_STAIRS.from, LONG_STAIRS.front], [x, LONG_STAIRS.to, LONG_STAIRS.back], [x, LONG_STAIRS.to - 9, LONG_STAIRS.back - 3], [x, LONG_STAIRS.from - 1.5, LONG_STAIRS.front - 3]], [side, 0, 0], KINDS.edge, 0.7);
  }
  builder.face([[-LONG_STAIRS.half, LONG_STAIRS.from - 1.5, LONG_STAIRS.front - 3], [LONG_STAIRS.half, LONG_STAIRS.from - 1.5, LONG_STAIRS.front - 3], [LONG_STAIRS.half, LONG_STAIRS.to - 9, LONG_STAIRS.back - 3], [-LONG_STAIRS.half, LONG_STAIRS.to - 9, LONG_STAIRS.back - 3]], [0, -1, 0.5], KINDS.edge, 0.5);
  for (const tower of TOWERS) {
    addTower(builder, tower);
  }
  for (const wedge of WEDGES) {
    addWedge(builder, wedge);
  }
  for (const [x, z, floor] of PILLARS) {
    addPillar(builder, x, z, floor);
  }
  // Loose chips along the edges, so that they don't look ruled.
  for (let index = 0; index < 46; index += 1) {
    const isEast = chanceAt(index, 1) > 0.5;
    const z = -30 + chanceAt(index, 2) * 48;
    let x = MIDDLE.west - 0.06;
    if (isEast) {
      x = MIDDLE.east + 0.06;
    }
    let { height } = MIDDLE;
    if (z < MIDDLE.back) {
      height = BACK.height;
      x *= BACK.east / MIDDLE.east;
    }
    const long = 0.3 + chanceAt(index, 3) * 1.2;
    builder.box(x - 0.18, x + 0.18, height - 0.16 - chanceAt(index, 4) * 0.2, height - 0.02 - chanceAt(index, 5) * 0.04, z - long, z + long, KINDS.edge, { bevel: 0.02 });
  }
  addUpper(builder);
}

// The path and its side branches, as they are drawn on the picture of the floor
// (upended-paint.js): lines of [x, z] with their half width, and half discs.
export const PATHS = {
  lines: [
    [PATH_HALF, [[0, 27.4], [0, -60]]],
    [0.55, [[0, 17.6], [-12.5, 17.6]]],
    [0.55, [[0, 12.6], [-6, 12.6]]],
    [0.55, [[0, 5.6], [-14.6, 5.6]]],
    [0.55, [[0, 10.4], [8.8, 10.4], [9.8, 9.6], [12, 9.6]]],
    [0.62, [[0, 18.6], [9.5, 18.6], [15.6, 18.6], [17.8, 16.6], [17.8, 10.6]]],
    [0.55, [[-7, -0.2], [-7, 2.4], [7, 2.4], [7, -0.2]]],
    [0.4, [[0, -13.6], [-8.6, -13.6], [-10.6, -11.8], [-16.4, -11.8]]],
    [0.4, [[0, -13.6], [8.6, -13.6], [10.6, -11.8], [16.4, -11.8]]],
    [0.45, [[-6.9, -26.4], [-6.9, -21.4], [6.9, -21.4], [6.9, -26.4]]],
    [0.4, [[7.4, -17], [18, -17]]],
    [0.4, [[-7.4, -17], [-18, -17]]],
  ],
  // [x, z, radius, the way its round side looks]
  discs: [[-6.6, 12.9, 2.3, 1], [5.8, 10.1, 2, -1], [11, -17.2, 1.9, -1]],
};

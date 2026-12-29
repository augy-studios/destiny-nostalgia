// Explore: what grows and what runs in the Sunken Lair (see sunken-lair-around.js):
// the curtain of vines at the edge of the hole, the black moss that hangs from the
// roof, dry grass and shrubs on the bank, birches by the pool, and the two falls with
// their spray. Leaves are cards out of one sheet (KIND.leaf); nothing in it is
// see-through, so far away they stay as full and as light as near by.

import { BALL, BANK_HUT, BANK_PAD, HIGH_FALL, LOW_FALL, MIDDLE, POOL, SHELVES, WALK_HUTS, bankAt, insideBy, isBuiltOn, lipAt, mix, noise, rimAt, smooth, turnOf } from "./sunken-lair-around-plan.js";
import { AIR_GLSL, KIND, LEAF } from "./sunken-lair-around-look.js";
import { CORNER_NOISE_GLSL } from "../../fishing/corner-noise.js";

const FULL_TURN = Math.PI * 2;

// A card of leaves: `from` and `to` are the ends of its upper edge (or its lower one,
// where it grows up), `down` how far the other edge is from there.
function card(works, from, to, down, picture, { brown = 0, loose = 0.3, tint = [1, 1, 1], ao = 1, normal = null, isUp = false, tip = 1 } = {}) {
  const look = { kind: KIND.leaf, a: picture / 4, b: brown, tint, ao };
  const wayX = to[0] - from[0];
  const wayZ = to[2] - from[2];
  const long = Math.max(0.001, Math.hypot(wayX, wayZ));
  let facing = [-wayZ / long, 0.35, wayX / long];
  if (normal !== null) {
    facing = normal;
  }
  let edge = 0;
  let other = 1;
  if (isUp) {
    edge = 1;
    other = 0;
  }
  const tied = Object.assign({}, look, { c: 0 });
  const free = Object.assign({}, look, { c: loose });
  // `tip` is how wide its free edge is against the tied one.
  const end = (place, other) => {
    return [0, 1, 2].map((axis) => {
      return (place[axis] + other[axis]) / 2 + ((place[axis] - other[axis]) / 2) * tip + down[axis];
    });
  };
  const one = works.corner(from, facing, 0, edge, tied);
  const two = works.corner(to, facing, 1, edge, tied);
  const three = works.corner(end(to, from), facing, 1, other, free);
  const four = works.corner(end(from, to), facing, 0, other, free);
  works.triangle(one, two, three);
  works.triangle(one, three, four);
}

const GREEN = [0.42, 0.86, 0.15];
const SHADED = [0.34, 0.62, 0.14];
const DEEP_GREEN = [0.16, 0.27, 0.11];
const BLACK_MOSS = [0.075, 0.085, 0.06];

/* ------------------------------------------------------------------ */
/* What hangs                                                           */
/* ------------------------------------------------------------------ */

// How low the roof is over the bank's side of the hole. Returns a function of x and z
// that says the height of its underside there, or null where there is no roof.
function makeRoofAt(works) {
  const cells = new Map();
  works.eachTriangle((kind, corners) => {
    const middle = [0, 1, 2].map((axis) => {
      return (corners[0][axis] + corners[1][axis] + corners[2][axis]) / 3;
    });
    if (kind !== KIND.rock || middle[0] < -6 || middle[0] > 40 || middle[2] < -50 || middle[2] > -8 || middle[1] < 17 || middle[1] > 42) {
      return;
    }
    // Spread over the triangle, so that a large one leaves no cell out.
    for (let step = 0; step < 28; step += 1) {
      const first = (step % 7) / 6;
      const second = (Math.floor(step / 7) / 3) * (1 - first);
      const place = [0, 1, 2].map((axis) => {
        return corners[0][axis] * (1 - first - second) + corners[1][axis] * first + corners[2][axis] * second;
      });
      const name = Math.round(place[0]) + "," + Math.round(place[2]);
      const known = cells.get(name);
      if (known === undefined || place[1] < known) {
        cells.set(name, place[1]);
      }
    }
  });
  return (x, z) => {
    const height = cells.get(Math.round(x) + "," + Math.round(z));
    if (height === undefined) {
      return null;
    }
    return height;
  };
}

// The bright curtain along the right-hand edge of the hole.
function growCurtain(works, countOf) {
  const roofAt = makeRoofAt(works);
  works.into("vines");
  const count = countOf(1900, 1200, 420);
  const wider = countOf(1, 1.2, 1.8);
  for (let index = 0; index < count; index += 1) {
    const along = (index + noise(index, 1, 1)) / count;
    // Along the edge of the hole: thin where it starts on the left, full on the right.
    const x = mix(0.5, 29, Math.pow(along, 0.9));
    const z = -34 - 7 * smooth(0.75, 1, along);
    const turn = turnOf(x, z);
    const rim = rimAt(turn);
    const full = smooth(0.08, 0.45, along) * smooth(1.02, 0.86, along);
    const layer = noise(index * 2.7, 5, 5);
    // Some hang from the slope of the roof in front of the edge, some from its lip.
    const inward = Math.pow(layer, 1.6) * 6.5 * (0.35 + full);
    const reach = rim.radius - 0.7 + inward;
    const px = MIDDLE.x + Math.sin(turn) * reach;
    const pz = MIDDLE.z + Math.cos(turn) * reach;
    const under = roofAt(px, pz);
    let roof = rim.low + 3 + inward * 0.46;
    if (under !== null) {
      roof = Math.min(roof, under + 0.7);
    }
    const long = (1.8 + (2 + 6 * full) * noise(index * 3.1, 8, 2) * noise(along * 9, 3, 3) * 1.7) * (1 - 0.35 * layer);
    const wide = (1.7 + 1.9 * noise(index, 6, 1)) * wider;
    const yaw = turn + (noise(index * 1.3, 2, 7) - 0.5) * 1.5;
    const side = [Math.cos(yaw) * wide * 0.5, 0, -Math.sin(yaw) * wide * 0.5];
    // Shadows of the cables and the edge fall across it aslant.
    const band = smooth(0.36, 0.56, noise(px * 0.42 + pz * 0.55, 4, 2));
    const shade = (0.6 + 0.6 * noise(index * 0.9, 9, 9)) * (0.26 + 0.84 * band) * (1.15 - 0.4 * layer);
    card(works, [px - side[0], roof, pz - side[2]], [px + side[0], roof, pz + side[2]], [0, -long, 0], LEAF.vine, { loose: 0.35, tint: [GREEN[0] * shade, GREEN[1] * shade, GREEN[2] * shade], normal: [-0.35, 0.55, 0.76] });
  }
  // Long single strands with a ragged end, two on the right and one in the middle.
  for (const [sx, sz, top, long, tint] of [[22.6, -34.6, 22.5, 17, SHADED], [18.4, -33.6, 24, 11, SHADED], [8.6, -33.4, 29, 11, SHADED], [3.4, -34, 33, 10, SHADED], [4, -34, 34, 13, BLACK_MOSS]]) {
    for (let part = 0; part < 3; part += 1) {
      const turn = part * 1.05 + sx;
      const wide = [Math.cos(turn) * 0.8, 0, Math.sin(turn) * 0.8];
      card(works, [sx - wide[0], top, sz - wide[2]], [sx + wide[0], top, sz + wide[2]], [0, -long, 0], LEAF.vine, { loose: 0.8, tint, normal: [-0.35, 0.55, 0.76] });
    }
  }
}

// A bunch of moss that hangs from one spot, `long` metres, in a few crossed cards.
function hangMoss(works, place, long, wide, tint, seed) {
  const count = [2, 4, 6][works.detail];
  for (let part = 0; part < count; part += 1) {
    const turn = (part / count) * Math.PI + seed;
    const off = [(noise(part, seed, 1) - 0.5) * wide * 0.7, (noise(part, seed, 2) - 0.5) * wide * 0.7];
    const side = [Math.cos(turn) * wide * 0.5, 0, Math.sin(turn) * wide * 0.5];
    const own = long * (0.6 + 0.4 * noise(part, seed, 3));
    card(works, [place[0] - side[0] + off[0], place[1], place[2] - side[2] + off[1]], [place[0] + side[0] + off[0], place[1], place[2] + side[2] + off[1]], [0, -own, 0], LEAF.vine, { loose: 0.6, brown: 0.3, tint, tip: 0.45, normal: [side[2] * 0.2, 0.6, 0.7] });
  }
}

// How long something may hang from a place before it reaches the roof of a hut.
function roomOverHuts(place) {
  let room = 99;
  for (const hut of Object.values(WALK_HUTS)) {
    if (Math.hypot(place[0] - hut.x, place[2] - hut.z) < hut.radius + 3.4) {
      room = Math.min(room, place[1] - hut.y - hut.high - 1.6);
    }
  }
  return room;
}

// Moss from the roof, from the balloon, and over the far walls.
function hangAll(works, countOf) {
  works.into("vines");
  // The black beards at the front edge of the hole.
  const beards = [[-17.6, 30.6, -41.6, 9.5, 3], [-15.6, 31.4, -39.4, 6.5, 2.4], [-20, 30, -45, 6, 2.6], [-9, 33.4, -35, 3.5, 2], [-29, 30.4, -64, 6, 3], [-32, 28.4, -84, 7, 3], [-37, 28.4, -109, 6, 3]];
  beards.forEach((row, index) => {
    hangMoss(works, [row[0], row[1] + 1.4, row[2]], row[3] + 1.4, row[4], BLACK_MOSS, index + 1);
  });
  // Green and black on the right side of the balloon.
  for (let index = 0; index < 9; index += 1) {
    const turn = 0.95 + index * 0.075;
    const reach = (15.2 - (index % 3) * 1.2) * BALL.size;
    const top = BALL.y - (5.5 + (index % 3) * 3.4) * BALL.size;
    if (index % 3 === 1) {
      continue;
    }
    hangMoss(works, [BALL.x + Math.sin(turn) * reach, top, BALL.z + Math.cos(turn) * reach], 14, 3.4, [0.42, 0.72, 0.2], index + 20);
    hangMoss(works, [BALL.x + Math.sin(turn) * 13 * BALL.size, BALL.y - 11 * BALL.size, BALL.z + Math.cos(turn) * 13 * BALL.size], 10 + (index % 4) * 3.4, 2.2, BLACK_MOSS, index + 40);
  }
  // Green runs on the far walls over the pool and the ledges.
  const count = countOf(110, 64, 30);
  for (let index = 0; index < count; index += 1) {
    // In tongues of a few bunches each, with the bare wall between them.
    const tongue = Math.floor(index / 5);
    const place = (index % 5) - 2;
    const x = mix(-16, 66, (tongue + 0.25 + 0.5 * noise(tongue * 3.3, 4, 1)) / Math.ceil(count / 5)) + place * 1.5;
    const turn = turnOf(x, -196);
    const rim = rimAt(turn);
    const wall = MIDDLE.z + Math.cos(turn) * (rim.radius - 1);
    const top = 38 + 17 * noise(tongue * 2.3, 7, 7) - Math.abs(place) * 1.3 + 2 * noise(index, 6, 6);
    const at = [MIDDLE.x + Math.sin(turn) * (rim.radius + 1), top, wall];
    const long = Math.min((8 + 13 * noise(tongue, 3, 8)) * (1 - 0.24 * Math.abs(place)), roomOverHuts(at));
    if (long < 2.5) {
      continue;
    }
    hangMoss(works, at, long, 2.7, [DEEP_GREEN[0], DEEP_GREEN[1] * (0.7 + 0.6 * noise(index, 5, 5)), DEEP_GREEN[2]], index);
  }
}

/* ------------------------------------------------------------------ */
/* What stands                                                          */
/* ------------------------------------------------------------------ */

// A tuft or a shrub of crossed cards that grows up from a place.
function tuft(works, place, high, wide, picture, tint, brown, seed, cards) {
  for (let part = 0; part < cards; part += 1) {
    const turn = (part / cards) * Math.PI + seed;
    const side = [Math.cos(turn) * wide * 0.5, 0, Math.sin(turn) * wide * 0.5];
    const lean = (noise(seed, part, 3) - 0.5) * 0.5;
    card(works, [place[0] - side[0], place[1], place[2] - side[2]], [place[0] + side[0], place[1], place[2] + side[2]], [lean * high, high, lean * high * 0.5], picture, { brown, loose: 0.3, tint, normal: [side[2] * 0.3, 0.85, side[0] * -0.3], isUp: true });
  }
}

// Dry grass and shrubs over the bank, thickest by the lip and along the wall.
function growBank(works, countOf) {
  works.into("wide:bank-grass");
  const count = countOf(2600, 1350, 420);
  const larger = countOf(1, 1.15, 1.5);
  for (let index = 0; index < count; index += 1) {
    const x = mix(-52, 38, noise(index * 1.37, 2, 2) * 1.1 - 0.05);
    const z = lipAt(x) + 0.3 + 26 * noise(index * 2.11, 7, 3);
    if (insideBy(x, z) < 0.6 || Math.hypot(x - BANK_PAD.x, z - BANK_PAD.z) < BANK_PAD.radius + 0.5 || Math.hypot(x - BANK_HUT.x, z - BANK_HUT.z) < 7.6) {
      continue;
    }
    // In drifts, with the trodden earth bare between them.
    const drift = noise(x * 0.21 + 4, 5, z * 0.21);
    if (drift < 0.4 + 0.25 * smooth(8, 3, Math.hypot(x - 8, z - 10)) - 0.2 * smooth(4, 1, z - lipAt(x))) {
      continue;
    }
    const seed = index * 0.77;
    const size = (0.32 + 0.5 * noise(index, 8, 1)) * larger;
    const warm = noise(index, 1, 4);
    tuft(works, [x, bankAt(x, z) - 0.05, z], size * 1.25, size * 1.7, LEAF.grass, [0.19 + 0.12 * warm, 0.185 + 0.05 * warm, 0.07], 0.35 * warm, seed, 2);
  }
  const shrubs = countOf(84, 52, 24);
  for (let index = 0; index < shrubs; index += 1) {
    const x = mix(-50, 36, (index + noise(index, 3, 3)) / shrubs);
    let z = lipAt(x) + 0.8 + 2.6 * noise(index * 2.3, 1, 1);
    if (index % 3 === 0) {
      z = lipAt(x) + 5 + 12 * noise(index * 1.7, 5, 1);
    }
    if (insideBy(x, z) < 1 || Math.hypot(x - BANK_PAD.x, z - BANK_PAD.z) < BANK_PAD.radius + 1 || Math.hypot(x - BANK_HUT.x, z - BANK_HUT.z) < 8 || Math.hypot(x, z - 1) < 3.4 || Math.hypot(x - 8, z - 11) < 4) {
      continue;
    }
    const size = 0.8 + 1.15 * noise(index * 3.1, 4, 4);
    tuft(works, [x, bankAt(x, z) - 0.08, z], size * 1.1, size * 1.3, LEAF.shrub, [0.2, 0.26, 0.09], 0.4, index, [2, 3, 4][works.detail]);
  }
}

// A birch: a thin pale stem, some boughs, and clouds of leaf cards.
function birch(works, place, high, seed) {
  const bark = { kind: KIND.planks, tint: [1.4, 1.3, 1.2] };
  const lean = (noise(seed, 1, 1) - 0.5) * 0.24;
  const rows = [];
  for (let step = 0; step <= 5; step += 1) {
    const share = step / 5;
    rows.push([place[0] + lean * high * share * share, place[1] + high * 0.92 * share, place[2] + (noise(seed, step, 5) - 0.5) * 0.4]);
  }
  works.tube(rows, (share) => {
    return 0.012 * high * (1.12 - share);
  }, 6, bark);
  const clumps = [7, 14, 22][works.detail];
  for (let index = 0; index < clumps; index += 1) {
    const share = 0.28 + 0.72 * ((index + 0.5) / clumps);
    const turn = index * 2.4 + seed;
    const out = (high * 0.125 * Math.sin(Math.PI * Math.min(1, share * 0.92)) + 0.15) * (0.55 + 0.95 * noise(index * 1.7, seed, 4));
    const stem = rows[Math.min(5, Math.floor(share * 5))];
    const middle = [stem[0] + Math.sin(turn) * out, place[1] + high * share, stem[2] + Math.cos(turn) * out];
    works.tube([[stem[0], middle[1] - out * 0.6, stem[2]], middle], 0.03, 3, bark);
    const size = high * (0.17 - 0.07 * share) * [1.35, 0.95, 0.78][works.detail];
    for (let part = 0; part < 3; part += 1) {
      const yaw = turn + part * 1.05;
      const side = [Math.cos(yaw) * size, 0, Math.sin(yaw) * size];
      card(works, [middle[0] - side[0], middle[1] + size, middle[2] - side[2]], [middle[0] + side[0], middle[1] + size, middle[2] + side[2]], [0, -size * 2, 0], LEAF.birch, { loose: 0.4, tint: [0.5, 0.62, 0.17], normal: [Math.sin(turn) * 0.5, 0.75, Math.cos(turn) * 0.5] });
    }
  }
}

// Grass and birches on the shelves and the island.
function growShelves(works, countOf) {
  works.into("wide:back-green");
  const trees = [[43.6, -176.6, 8.6], [45.2, -178.4, 10.4], [61.4, -176, 8], [16.8, -167.8, 5.6], [63.4, -161.6, 7.4], [65, -163, 6.2]];
  trees.forEach((tree, index) => {
    birch(works, [tree[0], SHELVES.mossy.top - 0.3, tree[1]], tree[2], index * 3.3 + 1);
  });
  const count = countOf(560, 300, 110);
  for (let index = 0; index < count; index += 1) {
    const shelf = [SHELVES.mossy, SHELVES.mossy, SHELVES.mossy, { x: -8, z: -146, wide: 17, deep: 10, top: 3.1 }][index % 4];
    const turn = noise(index * 2.9, 3, 1) * FULL_TURN * 1.7;
    const away = 0.35 + 0.55 * noise(index * 1.3, 9, 2);
    const x = shelf.x + Math.sin(turn) * shelf.wide * away;
    const z = shelf.z + Math.cos(turn) * shelf.deep * away;
    if (Math.hypot((x - POOL.x) / POOL.wide, (z - POOL.z) / POOL.deep) < 1.06 || isBuiltOn(x, z)) {
      continue;
    }
    const size = 0.5 + 0.8 * noise(index, 5, 9);
    let picture = LEAF.grass;
    let tint = [0.56, 0.52, 0.18];
    if (index % 5 === 0) {
      picture = LEAF.shrub;
      tint = [0.46, 0.56, 0.2];
    }
    tuft(works, [x, shelf.top - 0.15, z], size, size * 1.5, picture, tint, 0.3 * noise(index, 2, 5), index, 2);
  }
}

// Slim birches at the wall behind the bank.
function growBankTrees(works) {
  works.into("wide:bank-grass");
  [[-17.4, 11.6, 8.4], [-13.2, 13, 9.6], [-29.4, 13.4, 7.4]].forEach(([x, z, high], index) => {
    birch(works, [x, bankAt(x, z) - 0.2, z], high, index * 2.7 + 2);
  });
}

// How far the cliff behind the dock and the boulder beside it reach towards the lake.
// Returns a function of x and y that says the least z of the rock there, or null.
function makeCliffAt(works) {
  const cells = new Map();
  works.eachTriangle((kind, corners) => {
    const middle = [0, 1, 2].map((axis) => {
      return (corners[0][axis] + corners[1][axis] + corners[2][axis]) / 3;
    });
    if (kind !== KIND.rock || middle[0] < 14 || middle[0] > 54 || middle[2] < -68 || middle[2] > -30 || middle[1] < 0 || middle[1] > 46) {
      return;
    }
    for (let step = 0; step < 78; step += 1) {
      const first = (step % 13) / 12;
      const second = (Math.floor(step / 13) / 5) * (1 - first);
      const place = [0, 1, 2].map((axis) => {
        return corners[0][axis] * (1 - first - second) + corners[1][axis] * first + corners[2][axis] * second;
      });
      const name = Math.round(place[0]) + "," + Math.round(place[1]);
      const known = cells.get(name);
      if (known === undefined || place[2] < known) {
        cells.set(name, place[2]);
      }
    }
  });
  return (x, y) => {
    const reach = cells.get(Math.round(x) + "," + Math.round(y));
    if (reach === undefined) {
      return null;
    }
    return reach;
  };
}

// The bright vines on the cliff behind the dock: tongues that hang down its face with
// the bare ochre rock between them, and short ones that carry the band on to the west
// along the lake side of the hole's edge.
function growCliffVines(works, countOf) {
  const cliffAt = makeCliffAt(works);
  works.into("cliff-vines");
  // Each tongue: its middle, how wide it is, its top and its foot.
  const tongues = [[27.4, 6.4, 33, 15], [33, 5, 34, 8], [38.6, 8, 35, 5.5], [45, 6, 34, 11], [22.6, 3.4, 27, 13]];
  const each = countOf(260, 140, 46);
  const larger = countOf(1, 1.3, 2.1);
  tongues.forEach(([middle, wide, top, foot], tongue) => {
    for (let index = 0; index < each; index += 1) {
      const across = noise(index * 1.7, tongue * 3, 2) * 2.2 - 1.1;
      const down = (index + noise(index, tongue, 9)) / each;
      const narrow = 1 - 0.55 * down * down;
      const x = middle + across * wide * 0.5 * narrow + 1.6 * (noise(down * 4, tongue, 6) - 0.5);
      // It ends in points: the sides stop higher up than the middle.
      const last = foot + (top - foot) * 0.45 * Math.abs(across) * noise(x * 0.9, tongue, 1) * 1.6;
      const start = top - 6.5 * noise(x * 0.55, tongue, 12) - 3 * Math.abs(across);
      const y = mix(start, Math.min(start - 2, last), down);
      const long = (2 + 2.4 * noise(index * 2.1, tongue, 4)) * Math.sqrt(larger);
      const upper = cliffAt(x, y);
      if (upper === null) {
        continue;
      }
      let lower = cliffAt(x, y - long);
      if (lower === null || Math.abs(lower - upper) > 4) {
        lower = upper;
      }
      const half = (0.8 + 0.6 * noise(index, 3, tongue)) * larger;
      const slant = (noise(index * 1.1, 5, tongue) - 0.5) * 1.1;
      const light = 0.5 + 0.85 * noise(index * 0.9, 9, tongue);
      const dry = noise(index * 1.9, 2, tongue);
      card(works, [x + half, y, upper - 0.45 - slant * 0.5], [x - half, y, upper - 0.45 + slant * 0.5], [0, -long, Math.min(0.6, lower - upper) - 0.25], LEAF.vine, { loose: 0.3, tint: [(0.42 + 0.2 * dry) * light, 0.68 * light, 0.24 * light], normal: [-0.35, 0.55, -0.76] });
    }
  });
  const count = countOf(420, 230, 90);
  for (let index = 0; index < count; index += 1) {
    const along = (index + noise(index, 1, 1)) / count;
    const x = mix(27, -11, along);
    const turn = turnOf(x, -34 - 6 * smooth(18, 27, x));
    const rim = rimAt(turn);
    const reach = rim.radius - 0.9 - 0.8 * noise(index, 4, 4);
    const crest = mix(rim.low + 1, Math.min(rim.high - 6, rim.low + 16), Math.pow(noise(index * 1.9, 6, 3), 1.3));
    if (noise(along * 13, 8, 5) < 0.18 + 0.3 * along) {
      continue;
    }
    const long = Math.min(crest - 24, 2 + 4.5 * noise(index * 2.7, 1, 8));
    if (long < 0.8) {
      continue;
    }
    const wide = (0.9 + 0.8 * noise(index, 7, 2)) * larger;
    const yaw = turn + (noise(index, 2, 7) - 0.5) * 0.8;
    const side = [Math.cos(yaw) * wide, -Math.sin(yaw) * wide];
    const px = MIDDLE.x + Math.sin(turn) * reach;
    const pz = MIDDLE.z + Math.cos(turn) * reach;
    const light = 0.6 + 0.7 * noise(index * 0.9, 9, 2);
    const slant = (noise(index * 1.3, 4, 8) - 0.5) * 2.4;
    card(works, [px + side[0], crest + slant, pz + side[1]], [px - side[0], crest - slant, pz - side[1]], [0, -long, 0], LEAF.vine, { loose: 0.35, tint: [0.48 * light, 0.68 * light, 0.23 * light], normal: [-0.35, 0.55, -0.76] });
  }
}

// Everything green.
export function buildPlants(works, countOf) {
  growCliffVines(works, countOf);
  growBankTrees(works);
  growCurtain(works, countOf);
  hangAll(works, countOf);
  growBank(works, countOf);
  growShelves(works, countOf);
}

/* ------------------------------------------------------------------ */
/* Water that runs                                                      */
/* ------------------------------------------------------------------ */

// The pool on the shelf.
export function buildPool(works) {
  works.into("shelf-camp");
  const columns = [20, 32, 44][works.detail];
  const rings = 5;
  works.skin(columns, rings, (column, ring) => {
    const turn = (column / columns) * FULL_TURN;
    const share = 1 - ring / rings;
    return [POOL.x + Math.sin(turn) * POOL.wide * share * 1.03, POOL.level, POOL.z + Math.cos(turn) * POOL.deep * share * 1.04];
  }, (column, ring, place) => {
    const foam = Math.max(smooth(7, 2, Math.hypot(place[0] - HIGH_FALL.x, place[2] - HIGH_FALL.z - 1.4)), smooth(9, 3, Math.hypot(place[0] - LOW_FALL.x - 3, place[2] - LOW_FALL.z + 5)));
    return { kind: KIND.pool, a: foam, tint: [1, 1, 1] };
  }, { isRound: true, spotAt: (column, ring, place) => {
    return [place[0], place[2]];
  } });
  // The stream from the pool over the edge of the shelf.
  const steps = 16;
  works.skin(8, steps, (column, row) => {
    const share = Math.min(1, row / (steps - 3));
    // The last steps bend down over the edge, into the fall.
    const over = Math.max(0, row - (steps - 3)) / 3;
    const bend = 1.5 * Math.sin(share * Math.PI * 2) * (1 - share);
    const wide = mix(5.8, LOW_FALL.wide * 1.35, share) * (0.9 + 0.3 * noise(row * 0.6, 3, 5));
    const side = ((column / 8) * 2 - 1) * wide * 0.5;
    const ripple = 0.14 * noise(column * 0.9, row * 0.8, 7);
    return [mix(POOL.x - 8.2, LOW_FALL.x, share) + side * 0.95 + bend, mix(POOL.level + 0.02, LOW_FALL.top + 0.1, share) + 0.2 * Math.sin(share * Math.PI) + ripple - over * over * 1.8, mix(POOL.z + 3.6, LOW_FALL.z - 0.4, share) + side * 0.3 + over * 1.5];
  }, (column) => {
    // c is how far a place is from the stream's edge.
    return { kind: KIND.pool, a: 0.6, b: 1, c: Math.min(1, (1 - Math.abs((column / 8) * 2 - 1)) * 2), tint: [0.9, 0.84, 0.86] };
  }, { isTurned: true, spotAt: (column, row) => {
    return [((column / 8) * 2 - 1) * 2.4, row * 1.35];
  } });
}

const FALL_VERTEX = `
attribute vec2 place;
attribute float kind;
varying vec2 vPlace;
varying float vKind;
varying vec3 vWorld;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vPlace = place;
  vKind = kind;
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;
const FALL_FRAGMENT = `
uniform float uTime;
varying vec2 vPlace;
varying float vKind;
varying vec3 vWorld;
${CORNER_NOISE_GLSL}
${AIR_GLSL}
void main() {
  float alpha = 0.0;
  vec3 colour = vec3(0.62, 0.47, 0.45);
  if (vKind < -0.5) {
    // The pale light that stands under the skylight of a hut, softest at its sides.
    float side = 1.0 - abs(vPlace.x * 2.0 - 1.0);
    colour = vec3(0.42, 0.62, 0.86);
    alpha = smoothstep(0.0, 0.75, side) * mix(0.2, 0.34, vPlace.y) * (0.86 + 0.14 * noise(vec2(vPlace.x * 5.0, vPlace.y * 2.0 - uTime * 0.05)));
    alpha *= smoothstep(0.6, 4.0, length(cameraPosition - vWorld)) * (1.0 - smoothstep(26.0, 40.0, length(cameraPosition - vWorld)));
  } else if (vKind < 0.5) {
    // The water itself: threads that fall faster the lower they are.
    float along = vPlace.y * 0.32 - uTime * 0.72;
    float threads = noise(vec2(vPlace.x * 17.0, along * 1.1)) * 0.55 + noise(vec2(vPlace.x * 39.0 + 5.0, along * 2.2)) * 0.45;
    float edge = min(vPlace.x, 1.0 - vPlace.x) * 2.0;
    alpha = smoothstep(0.0, 0.42, edge + (noise(vec2(vPlace.x * 9.0, along)) - 0.5) * 0.5) * (0.5 + 0.7 * threads);
    // It comes out of the rock by and by, not at a ruled edge.
    alpha *= smoothstep(0.0, 1.0, vPlace.y - 0.9 * noise(vec2(vPlace.x * 11.0, 2.0)));
    colour *= 0.55 + 0.95 * threads;
  } else {
    // Spray: soft puffs that drift up.
    float reach = length(vPlace - 0.5) * 2.0;
    float puff = noise(vPlace * 3.4 + vec2(vKind * 7.0, -uTime * 0.23)) * 0.6 + noise(vPlace * 7.0 + vec2(uTime * 0.11, -uTime * 0.31)) * 0.4;
    alpha = smoothstep(1.0, 0.15, reach) * smoothstep(0.22, 0.75, puff) * 0.5;
    colour *= 1.05;
    alpha *= smoothstep(1.5, 9.0, length(cameraPosition - vWorld));
  }
  gl_FragColor = vec4(throughAir(colour, vWorld, 0.0, 0.0), clamp(alpha, 0.0, 1.0));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

// The two falls and their spray, one mesh. `air` and `cornerNumbers` are shared with
// the solid things.
export function makeFalls(THREE, air, cornerNumbers) {
  const positions = [];
  const places = [];
  const kinds = [];
  const indices = [];
  // One strip of falling water, bowed out from the rock like a pipe cut in half.
  const pour = (x, z, top, foot, wide, bow) => {
    const start = positions.length / 3;
    const across = 8;
    const down = 14;
    for (let row = 0; row <= down; row += 1) {
      const share = row / down;
      const high = mix(top, foot, share);
      for (let column = 0; column <= across; column += 1) {
        const side = (column / across) * 2 - 1;
        const spread = wide * (0.5 + 0.13 * share);
        positions.push(x + side * spread, high, z + bow * (1 - side * side) + 0.9 * Math.sqrt(share) + 0.2 * noise(column, row, 2));
        places.push(column / across, top - high);
        kinds.push(0);
      }
    }
    for (let row = 0; row < down; row += 1) {
      for (let column = 0; column < across; column += 1) {
        const here = start + row * (across + 1) + column;
        indices.push(here, here + across + 1, here + 1, here + 1, here + across + 1, here + across + 2);
      }
    }
  };
  // One puff of spray: two cards that cross.
  const puff = (x, y, z, size, turn, number) => {
    for (const yaw of [turn, turn + 1.57]) {
      const start = positions.length / 3;
      const side = [Math.cos(yaw) * size, Math.sin(yaw) * size];
      positions.push(x - side[0], y - size, z - side[1], x + side[0], y - size, z + side[1], x + side[0], y + size, z + side[1], x - side[0], y + size, z - side[1]);
      places.push(0, 0, 1, 0, 1, 1, 0, 1);
      kinds.push(number, number, number, number);
      indices.push(start, start + 1, start + 2, start, start + 2, start + 3);
    }
  };
  // The light under the skylights of the great huts: three upright cards that cross.
  for (const hut of Object.values(WALK_HUTS)) {
    for (let card = 0; card < 3; card += 1) {
      const turn = (card * Math.PI) / 3 + 0.2;
      const start = positions.length / 3;
      const foot = hut.y + 1.5;
      const top = hut.y + hut.high * 0.97;
      for (const [side, high, reach] of [[-1, 0, 1.75], [1, 0, 1.75], [1, 1, 1.45], [-1, 1, 1.45]]) {
        positions.push(hut.x + Math.cos(turn) * side * reach, mix(foot, top, high), hut.z + Math.sin(turn) * side * reach);
        places.push((side + 1) / 2, high);
        kinds.push(-1);
      }
      indices.push(start, start + 1, start + 2, start, start + 2, start + 3);
    }
  }
  pour(HIGH_FALL.x, HIGH_FALL.z - 1.2, HIGH_FALL.top, POOL.level - 0.2, HIGH_FALL.wide, 0.8);
  pour(HIGH_FALL.x + 0.6, HIGH_FALL.z - 1.5, HIGH_FALL.top - 1, POOL.level - 0.2, HIGH_FALL.wide * 1.5, 0.5);
  pour(LOW_FALL.x, LOW_FALL.z + 0.2, LOW_FALL.top + 0.12, -0.6, LOW_FALL.wide, 0.7);
  pour(LOW_FALL.x - 0.4, LOW_FALL.z - 0.1, LOW_FALL.top, -0.6, LOW_FALL.wide * 1.4, 0.4);
  for (let index = 0; index < 5; index += 1) {
    puff(HIGH_FALL.x + (noise(index, 1, 1) - 0.5) * 6, POOL.level + 1.4 + index * 0.7, HIGH_FALL.z + 0.8 + noise(index, 4, 1) * 2, 2.6 + noise(index, 2, 2) * 1.6, index * 1.3, index + 1);
    puff(LOW_FALL.x + (noise(index, 5, 1) - 0.5) * 6, 1 + index * 0.6, LOW_FALL.z + 2 + noise(index, 6, 1) * 2, 2.4 + noise(index, 7, 2) * 1.6, index * 1.7, index + 7);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("place", new THREE.BufferAttribute(new Float32Array(places), 2));
  geometry.setAttribute("kind", new THREE.BufferAttribute(new Float32Array(kinds), 1));
  geometry.setIndex(indices);
  const material = new THREE.ShaderMaterial({
    uniforms: Object.assign({ cornerNumbers: { value: cornerNumbers } }, air),
    vertexShader: FALL_VERTEX,
    fragmentShader: FALL_FRAGMENT,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = "around-falls";
  return mesh;
}

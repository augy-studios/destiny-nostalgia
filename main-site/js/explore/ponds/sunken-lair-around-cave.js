// Explore: the rock of the Sunken Lair (see sunken-lair-around.js). One closed skin
// runs from the bed of the lake up the walls, over the roof to the edge of the great
// hole, up through it to the hilltop and down the outside of the hill into the mist,
// so that there is rock wherever one flies through it. The bank one arrives on, the
// shelves, the island, the passage to the crystal cave and the hills far off stand
// by themselves.

import { BOULDER, CLIFF, COLUMN, GROTTO, ISLAND, MIDDLE, PASSAGE, POOL, SHELVES, LOW_FALL, bankAt, creased, insideBy, isBuiltOn, lipAt, mix, noise, outOfHutAt, rimAt, shelfRiseAt, smooth, turnOf, wallAt } from "./sunken-lair-around-plan.js";
import { KIND } from "./sunken-lair-around-look.js";
import { curve, like } from "./sunken-lair-around-shapes.js";

const FULL_TURN = Math.PI * 2;
export const ROCK = { kind: KIND.rock, a: 0, b: 0, c: 0, tint: [1, 1, 1] };
export const EARTH = { kind: KIND.ground, a: 0.4, b: 0.25, c: 0, tint: [1, 1, 1] };

// Where the way in opens in the wall behind the bank.
const MOUTH = { x: 8, y: 6.4, z: 15, radius: 2.7 };

// How far the rock stands out at a place, in metres: broad swells, creases, and low
// down thick beds with hollows washed out between them.
function bulgeAt(x, y, z) {
  const broad = (noise(x * 0.045, y * 0.05, z * 0.045) - 0.5) * 9;
  const folds = (creased(x * 0.11 + 5, y * 0.06, z * 0.11) - 0.45) * 3.4;
  const small = (noise(x * 0.26, y * 0.34, z * 0.26) - 0.5) * 2.4 + (0.55 - creased(x * 0.21 + y * 0.16, y * 0.3 - x * 0.1, z * 0.21)) * 2.6 + (0.5 - creased(x * 0.5, y * 0.62, z * 0.5 + 9)) * 1.2;
  const low = smooth(24, 9, y);
  const place = y * 0.29 + noise(x * 0.05, 4, z * 0.05) * 3;
  const share = place - Math.floor(place);
  const bed = (smooth(0, 0.22, share) - smooth(0.55, 1, share)) * 2.4 * low * (0.4 + 0.9 * noise(x * 0.09, y * 0.2, z * 0.09));
  return broad + folds * (1 - 0.5 * low) + small + bed;
}

// How dark the rock is that daylight hardly reaches: under the roof, at the back of
// folds.
function openAt(x, y, z, facesUp) {
  const fold = smooth(-0.5, 0.7, (noise(x * 0.11, y * 0.09, z * 0.11) - 0.5) * 2 + (creased(x * 0.11 + 5, y * 0.06, z * 0.11) - 0.4));
  return (0.45 + 0.55 * fold) * (0.7 + 0.3 * facesUp);
}

/* ------------------------------------------------------------------ */
/* The skin                                                             */
/* ------------------------------------------------------------------ */

// The rows of the skin from the bed to the foot of the hill: [part, how far along it].
function skinRows(detail) {
  const counts = { bed: 2, wall: [9, 17, 26][detail], roof: [9, 17, 27][detail], lip: [4, 9, 14][detail], top: [4, 7, 10][detail], flank: [5, 9, 13][detail] };
  const rows = [];
  for (const [part, count] of Object.entries(counts)) {
    for (let step = 0; step < count; step += 1) {
      rows.push([part, step / count]);
    }
  }
  rows.push(["flank", 1]);
  return rows;
}

// Where the skin is, without its bumps: [reach from the middle, height, how much of
// the bumps it takes along the way outwards, and up].
function skinAt(turn, part, share, wall, rim) {
  if (part === "bed") {
    return [mix(0.001, wall.radius, share * 1.6), -6.5, 0, 0];
  }
  if (part === "wall") {
    const lean = Math.sin(share * Math.PI) * 1.5;
    return [wall.radius + lean, mix(-6.5, wall.bend, share), smooth(0, 0.2, share), 0];
  }
  if (part === "roof") {
    const arch = Math.sin(share * Math.PI) * 3;
    const rise = 1 - Math.pow(1 - share, 1.7);
    // Where the roof is only a narrow ledge it moves with the wall under it.
    const broad = smooth(8, 40, wall.radius - rim.radius);
    return [mix(wall.radius, rim.radius, share), mix(wall.bend, rim.low, rise) + arch * broad, mix(1, 0.8, share) - Math.sin(share * Math.PI) * 0.6 * broad, Math.sin(share * Math.PI) * broad];
  }
  if (part === "lip") {
    // Up through the hole: it opens a little, and rounds over at the top.
    return [rim.radius + share * 5 + share * share * 5, mix(rim.low, rim.high, Math.pow(share, 0.8)), 0.8 * smooth(1, 0.7, share), 0];
  }
  const edge = rim.radius + 10;
  const shoulder = Math.max(wall.radius + 16, edge + 24);
  if (part === "top") {
    return [mix(edge, shoulder, share), rim.high + Math.sin(share * Math.PI) * 5 - share * share * 9, 0.2 * share, smooth(0, 0.4, share)];
  }
  const down = Math.pow(share, 0.85);
  return [shoulder + share * 150, mix(rim.high - 9, -62, down) + Math.sin(share * Math.PI) * 4, mix(0.2, 1, smooth(0, 0.3, share)), mix(1, 0.6, smooth(0, 0.3, share))];
}

// How deep in the rock a place is, in metres: 0 in the cave, in the passage and
// outside. `hill` is how high the hill stands there. The bumps of the skin are left
// out, so the first few metres count as none.
export function rockDepthAt(place, hill) {
  const turn = turnOf(place.x, place.z);
  const wall = wallAt(turn);
  const rim = rimAt(turn);
  const reach = Math.hypot(place.x - MIDDLE.x, place.z - MIDDLE.z);
  let depth = Math.min(hill - place.y - 1, reach - wall.radius - 4);
  if (reach < wall.radius) {
    if (reach < rim.radius + 6) {
      return 0;
    }
    const share = (wall.radius - reach) / Math.max(1, wall.radius - rim.radius);
    const roof = skinAt(turn, "roof", share, wall, rim)[1];
    depth = Math.min(hill - place.y - 1, place.y - roof - 6, reach - rim.radius - 6);
  } else if (place.y > wall.bend) {
    depth = Math.min(depth, hill - place.y - 1);
  }
  for (const middle of PASSAGE) {
    depth = Math.min(depth, Math.hypot(place.x - middle[0], place.y - middle[1], (place.z - middle[2]) * 0.6) - 4.5);
  }
  depth = Math.min(depth, Math.hypot(place.x - GROTTO.x, place.y - GROTTO.y, place.z - GROTTO.z) - GROTTO.radius - 4);
  return Math.max(0, depth);
}

// Lays the skin of the whole hill.
export function buildSkin(works) {
  const columns = [128, 248, 420][works.detail];
  const rows = skinRows(works.detail);
  // More of them where one stands close to the wall.
  const turns = [];
  for (let column = 0; column <= columns; column += 1) {
    const share = (column / columns) * FULL_TURN;
    turns.push(share + 0.42 * Math.sin(share) * -1);
  }
  const rounds = turns.map((turn) => {
    return { wall: wallAt(turn), rim: rimAt(turn), sine: Math.sin(turn), cosine: Math.cos(turn) };
  });
  const placeAt = (column, row) => {
    const round = rounds[column];
    const [part, share] = rows[row];
    const [reach, level, out, up] = skinAt(turns[column], part, share, round.wall, round.rim);
    let x = MIDDLE.x + round.sine * reach;
    let z = MIDDLE.z + round.cosine * reach;
    let height = level;
    let bulge = bulgeAt(x, height, z);
    if (part === "top" || part === "flank") {
      // The hill outside rolls in bigger waves, with gullies down its sides.
      let gullied = 1;
      if (part === "top") {
        gullied = smooth(0.2, 1, share);
      }
      const gully = creased(round.sine * 4.3 + 7, 3 + height * 0.012, round.cosine * 4.3);
      bulge = -(bulge * 0.9 + (gully - 0.5) * 22 * gullied * smooth(0.0, 0.2, up)) + (noise(x * 0.02, 5, z * 0.02) - 0.5) * 16;
    }
    // Calm where the bank meets the wall and round the way in.
    const calm = smooth(2.2, 7, Math.hypot(x - MOUTH.x, height - MOUTH.y, (z - MOUTH.z) * 0.6));
    const behind = mix(0.55, 1, smooth(60, 90, Math.hypot(x, z - 40)));
    bulge *= calm * behind;
    x -= round.sine * bulge * out;
    z -= round.cosine * bulge * out;
    // The edge of the hole is broken into crags and gaps.
    if (part === "lip" || part === "top") {
      let crag = share;
      if (part === "top") {
        crag = 1 - share;
      }
      crag *= smooth(-58, -80, z);
      height += crag * ((noise(round.sine * 8 + 4, 1, round.cosine * 8) - 0.55) * 21 + (noise(round.sine * 21, 2, round.cosine * 21 + 5) - 0.5) * 9 + (0.5 - creased(round.sine * 34, 6, round.cosine * 34)) * 5);
    }
    // The hill stands higher over the crystal cave, so that it is well inside.
    let over = 0;
    if (part === "top" || part === "flank") {
      over = 24 * Math.exp(-((x - GROTTO.x) * (x - GROTTO.x) + (z - GROTTO.z - 6) * (z - GROTTO.z - 6)) / 900);
    }
    return [x, height - bulge * up + over, z];
  };
  // One bin for each quarter, so that what is behind one need not be drawn.
  const quarters = 4;
  const wide = columns / quarters;
  const outAt = rows.findIndex((row) => {
    return row[0] === "top";
  });
  const parts = [["cave", 0, outAt], ["hill", outAt, rows.length - 1]];
  for (const [name, from, to] of parts) {
    let split = quarters;
    if (name === "hill") {
      split = 2;
    }
    for (let quarter = 0; quarter < split; quarter += 1) {
      works.into(name + "-" + quarter);
      const start = quarter * (columns / split);
      works.skin(columns / split, to - from, (column, row) => {
        return placeAt((start + column + columns) % columns, from + row);
      }, (column, row, place, normal) => {
        const [part, share] = rows[from + row];
        if (part === "top" || part === "flank") {
          return like(ROCK, { a: 1, tint: [0.92, 0.95, 1], ao: 0.72 + 0.28 * noise(place[0] * 0.05, 1, place[2] * 0.05) });
        }
        let outside = 0;
        if (part === "lip") {
          outside = smooth(0.35, 1, share) * 0.9;
        }
        // Moss hangs where the vines are, on the right.
        const mossy = 0.75 * smooth(17, 4, Math.hypot(place[0] - 17, (place[1] - 27) * 0.7, place[2] + 32)) + 0.45 * smooth(26, 8, Math.hypot(place[0] - 52, place[1] - 18, place[2] + 168));
        return like(ROCK, { a: outside, b: mossy, ao: openAt(place[0], place[1], place[2], Math.max(0, normal[1])) });
      }, {
        isTurned: true,
        isPart: true,
        spotAt: () => {
          return [0, 0];
        },
        skips: (column, row) => {
          if (rows[from + row][0] !== "wall" || turns[start + column] > 0.6) {
            return false;
          }
          const place = placeAt(start + column, from + row);
          const next = placeAt(start + column + 1, from + row + 1);
          return Math.hypot((place[0] + next[0]) / 2 - MOUTH.x, ((place[1] + next[1]) / 2 - MOUTH.y) * 0.95) < MOUTH.radius;
        },
      });
    }
  }
  return wide;
}

/* ------------------------------------------------------------------ */
/* The bank                                                             */
/* ------------------------------------------------------------------ */

// The bank one arrives on, from the wall behind it to its broken lip and down the
// undercut face into the water.
export function buildBank(works) {
  works.into("bank");
  const columns = [72, 124, 220][works.detail];
  const back = [14, 24, 42][works.detail];
  const face = [5, 8, 11][works.detail];
  const left = -64;
  const right = 47;
  const depths = [];
  for (let column = 0; column <= columns; column += 1) {
    const x = left + ((right - left) * column) / columns;
    let far = lipAt(x) + 2;
    while (far < 26 && insideBy(x, far) > -2.5) {
      far += 0.5;
    }
    depths.push(far);
  }
  const placeAt = (column, row) => {
    const x = left + ((right - left) * column) / columns;
    const lip = lipAt(x);
    if (row >= face) {
      // Closer together at the lip.
      const share = Math.pow((row - face) / back, 1.35);
      const z = mix(lip, depths[column], share);
      return [x, bankAt(x, z), z];
    }
    // The face: beds that stand out and hollows between them.
    const share = row / face;
    const top = bankAt(x, lip);
    const y = mix(-5, top, share);
    const place = y * 0.62 + noise(x * 0.14, 2, 5) * 2.4;
    const own = place - Math.floor(place);
    const bed = (smooth(0, 0.25, own) - smooth(0.6, 1, own)) * 1.1;
    const cut = Math.sin(share * Math.PI) * (1.2 + 2.2 * noise(x * 0.11, 7, 3));
    return [x + (noise(x * 0.7, y * 0.8, 1) - 0.5) * 0.7, y + (noise(x * 0.8, y, 4) - 0.5) * 0.3, lip + cut - bed * Math.sin(share * Math.PI) - (1 - share) * 1.5 * noise(x * 0.2, 1, 1)];
  };
  works.skin(columns, back + face, placeAt, (column, row, place, normal) => {
    let stony = 0.95;
    if (row > face) {
      const gap = place[2] - lipAt(place[0]);
      stony = 0.72 * smooth(3.4, 0.5, gap) + 0.6 * smooth(4, 1, insideBy(place[0], place[2])) + 0.55 * smooth(0.55, 0.8, noise(place[0] * 0.23, 3, place[2] * 0.23));
    }
    const mossy = 0.38 + 0.6 * smooth(0.38, 0.75, noise(place[0] * 0.12 + 3, 6, place[2] * 0.12)) * smooth(-34, -18, place[0]);
    return like(EARTH, { a: Math.min(1, stony), b: mossy, ao: mix(0.35, 1, smooth(-1, 0.6, normal[1])) * mix(0.62, 1, smooth(0, 5, insideBy(place[0], place[2]))) });
  }, { isTurned: true });
}

// Broken stones along the bank: at the wall's foot, on the lip, in the water.
export function buildBankStones(works, countOf) {
  works.into("middle:bank");
  const count = countOf(120, 74, 34);
  for (let index = 0; index < count; index += 1) {
    const along = noise(index * 7.13, 2, 1);
    const x = mix(-58, 40, (index + along) / count);
    const pick = noise(index * 3.7, 9, 4);
    let z = lipAt(x) + 1 + pick * 3;
    let size = 0.25 + 0.7 * noise(index * 2.3, 8, 8);
    if (index % 3 === 0) {
      z = lipAt(x) + 3;
      while (insideBy(x, z) > 1.6 + pick * 2 && z < 20) {
        z += 0.6;
      }
      size *= 1.9;
    }
    let y = bankAt(x, z) - size * 0.12;
    if (index % 5 === 1) {
      z = lipAt(x) - 1.2 - pick * 3;
      y = -0.5 - pick * 0.3;
      size = 0.8 + size * 1.5;
    }
    if (Math.hypot(x - 8, z - 12) < 4.2 || Math.hypot(x - 0, z - 2) < 4 || Math.hypot(x + 15, z + 8.5) < 8 || Math.hypot(x + 36, z - 1.5) < 8.2) {
      continue;
    }
    works.stone([x, y, z], [size * 1.5, size, size * 1.25], like(ROCK, { b: 0.35 * pick, tint: [1.02, 0.98, 0.94] }), index + 11, 1);
  }
  // One pale flat boulder in the grass, west of where one arrives.
  works.stone([-10.4, bankAt(-10.4, 9.4) + 0.75, 9.4], [4.6, 2.3, 3.2], like(ROCK, { b: 0.06, tint: [1.34, 1.2, 1.1] }), 37, [2, 3, 5][works.detail]);
  // Wet boulders in the shallows under the right end of the bank.
  const wet = countOf(34, 22, 12);
  for (let index = 0; index < wet; index += 1) {
    const x = mix(3, 27, (index + noise(index, 4, 9)) / wet);
    const pick = noise(index * 2.9, 6, 3);
    const size = 1.3 + 3.4 * Math.pow(noise(index * 1.7, 2, 6), 1.3);
    works.stone([x, -0.75 + size * 0.12, lipAt(x) - 1.5 - 5 * pick], [size * 1.6, size * 1.05, size * 1.3], like(ROCK, { tint: [0.92, 0.9, 0.9] }), 510 + index, 2);
  }
  works.into("wide:bank");
  // The mouth of the way in: great broken blocks that lean on each other round it.
  for (let index = 0; index < 13; index += 1) {
    const turn = 0.16 + (index / 12) * (Math.PI - 0.32);
    const pick = noise(index * 2.3, 6, 1);
    const reach = 3.9 + 0.5 * pick;
    const size = 2.5 + 1.7 * pick;
    works.stone([MOUTH.x - Math.cos(turn) * reach, 5 + Math.sin(turn) * reach * 1.12, MOUTH.z + 0.3 + pick], [size * 1.1, size * 0.9, size * 1.3], like(ROCK, { b: 0.12 }), 70 + index * 3, 2);
  }
  // Broken beds of rock that stand out of the wall behind the bank, one over the other.
  const beds = countOf(70, 42, 20);
  for (let index = 0; index < beds; index += 1) {
    const x = mix(-42, 31, (index + noise(index, 7, 2) * 0.8) / beds);
    if (Math.abs(x - MOUTH.x) < 6.4) {
      continue;
    }
    let z = lipAt(x) + 3;
    while (insideBy(x, z) > -0.6 && z < 24) {
      z += 0.4;
    }
    let layer = index % 4;
    let deeper = 0;
    // On the right the wall leans back, so only the lowest beds stand out there.
    if (x > 11 || x < -32) {
      layer = 0;
      deeper = 1.1;
    }
    const pick = noise(index * 1.7, 3, 6);
    works.stone([x, bankAt(x, z - 3) + 0.5 + layer * 1.7 + pick, z + layer * 0.35 - 0.6 + deeper], [5 + 4.5 * pick, 1.3 + 1.1 * noise(index, 5, 5), 3.4 + 2.4 * pick], like(ROCK, { b: 0.1 * pick, tint: [1.05, 1, 0.96] }), 400 + index, 2);
  }
}

/* ------------------------------------------------------------------ */
/* Shelves                                                              */
/* ------------------------------------------------------------------ */

// How far the edge of a shelf is from its middle at a turn, 1 at its plain oval.
function shelfEdge(shelf, turn, seed) {
  const squared = 1 / Math.pow(Math.pow(Math.abs(Math.sin(turn)), 3.2) + Math.pow(Math.abs(Math.cos(turn)), 3.2), 1 / 3.2);
  return squared * (0.86 + 0.2 * noise(Math.sin(turn) * 3 + seed, 1, Math.cos(turn) * 3) + 0.07 * noise(Math.sin(turn) * 11 + seed, 4, Math.cos(turn) * 11));
}

// How deep the bed of the pool and of its stream lies under the top of the mossy shelf.
function poolDent(x, z) {
  const inPool = Math.hypot((x - POOL.x) / POOL.wide, (z - POOL.z) / POOL.deep);
  const share = Math.min(1, Math.max(0, (z - POOL.z - 5) / (LOW_FALL.z - POOL.z - 5)));
  const stream = Math.abs(x - mix(POOL.x - 9.4, LOW_FALL.x, share)) + 4 * smooth(3, 6, Math.abs(z - POOL.z - 13));
  return 1.5 * Math.max(smooth(1.25, 0.95, inPool), smooth(5, 2, stream));
}

// A shelf of rock: its face of beds, and earth on its top. topAt(x, z) may bend the
// top; look is that of the top.
function buildShelf(works, shelf, seed, top, { columns = 72, rows = 10, bumps = 0.7 } = {}) {
  const count = Math.round(columns * [0.55, 0.84, 1.4][works.detail]);
  const faces = Math.round(rows * [0.6, 1, 1.4][works.detail]);
  let rings = [3, 6, 8][works.detail];
  if (shelf === SHELVES.mossy || shelf === SHELVES.camp) {
    rings = [7, 11, 16][works.detail];
  }
  works.skin(count, faces + rings, (column, row) => {
    const turn = (column / count) * FULL_TURN;
    const edge = shelfEdge(shelf, turn, seed);
    const x = shelf.x + Math.sin(turn) * shelf.wide * edge;
    const z = shelf.z + Math.cos(turn) * shelf.deep * edge;
    if (row > faces) {
      const inner = 1 - (row - faces) / rings;
      const inX = mix(shelf.x, x, inner);
      const inZ = mix(shelf.z, z, inner);
      let dent = 0;
      if (shelf === SHELVES.mossy) {
        dent = poolDent(inX, inZ);
      }
      return [inX, shelf.top - dent + shelfRiseAt(shelf, inX, inZ) * Math.min(1, (1 - inner) * 7) + (noise(inX * 0.2, seed, inZ * 0.2) - 0.5) * bumps * (1 - inner * inner * 0.6) * outOfHutAt(shelf, inX, inZ), inZ];
    }
    const share = row / faces;
    const y = mix(shelf.foot, shelf.top - 0.2, share) + (noise(x * 0.3, share * 9, z * 0.3) - 0.5) * 0.5 * Math.sin(share * Math.PI);
    const place = y * 0.52 + noise(x * 0.07, seed, z * 0.07) * 2.6;
    const own = place - Math.floor(place);
    const bed = (smooth(0, 0.2, own) - smooth(0.55, 1, own)) * 1.5 * (0.4 + noise(x * 0.13, y * 0.3, z * 0.13));
    const cut = shelf.undercut * Math.sin(Math.min(1, share * 1.15) * Math.PI) * Math.min(shelf.deep, 14);
    const lump = (noise(x * 0.22, y * 0.25, z * 0.22) - 0.5) * 3 * Math.sin(share * Math.PI);
    const out = (bed + lump) * Math.min(1, share * 5) - cut + (1 - share) * 1.4 - smooth(0.93, 1, share) * 0.4;
    return [x + Math.sin(turn) * out, y, z + Math.cos(turn) * out];
  }, (column, row, place, normal) => {
    if (row < faces) {
      return like(EARTH, { a: 1, b: top.b * 0.5, ao: mix(0.28, 1, smooth(-0.8, 0.5, normal[1])) });
    }
    return like(top, { a: mix(top.a, 1, smooth(faces + 2, faces, row)), ao: 1 });
  }, { isRound: true, spotAt: () => {
    return [0, 0];
  } });
}

// All the shelves, the island, the pool's rim and the column.
export function buildShelves(works, countOf) {
  works.into("left");
  buildShelf(works, SHELVES.camp, 3, like(EARTH, { a: 0.35, b: 0.05 }), { columns: 94, rows: 11 });
  buildShelf(works, SHELVES.ledge, 8, like(EARTH, { a: 0.45, b: 0.15 }), { columns: 76, rows: 15 });
  works.into("back");
  buildShelf(works, SHELVES.high, 13, like(EARTH, { a: 0.4, b: 0.75 }), { columns: 66, rows: 14 });
  buildShelf(works, SHELVES.mossy, 21, like(EARTH, { a: 0.12, b: 0.8, tint: [1.2, 1.12, 0.74] }), { columns: 94, rows: 15 });
  // The island: a stack of slabs, each smaller than the one under it.
  works.into("island");
  const slabs = [[0, 0, 1, 1, 1.3], [1.5, -1.5, 0.82, 0.8, 3.3], [-5, -3.5, 0.56, 0.62, 5.7], [-7.5, -4.5, 0.42, 0.5, 7.6]];
  slabs.forEach((slab, index) => {
    let foot = slabs[Math.max(0, index - 1)][4] - 1;
    if (index === 0) {
      foot = -5;
    }
    buildShelf(works, { x: ISLAND.x + slab[0], z: ISLAND.z + slab[1], wide: ISLAND.wide * slab[2], deep: ISLAND.deep * slab[3], top: slab[4], foot, undercut: 0.08 }, 31 + index, like(EARTH, { a: 0.55, b: 0.35 }), { columns: 56, rows: 6, bumps: 0.4 });
  });
  // Worn boulders in rounded blocks between the hut's deck and the round one.
  const blocks = [[-13, 4.2, -143.6, 8.5, 13, 6.4], [-18.6, 3.4, -142.4, 7.6, 10.5, 7], [-7, 3.6, -145.4, 7, 11.5, 6], [-1.6, 2.4, -147.6, 6.4, 8, 6.4], [-24.4, 2.4, -145, 7, 8.4, 7.6], [-3.4, 1.4, -142.4, 5, 5.4, 4.4], [-13.6, 8.6, -145.6, 6.2, 5, 4]];
  blocks.forEach((block, index) => {
    works.stone(block.slice(0, 3), block.slice(3), like(ROCK, { b: 0.08, tint: [1.12, 0.92, 0.84] }), 860 + index * 3, [2, 3, 5][works.detail]);
  });
  // Boulders under the falls, along the shores, and on the shelves.
  works.into("back");
  const heap = countOf(38, 26, 12);
  for (let index = 0; index < heap; index += 1) {
    const turn = noise(index * 5.1, 3, 3) * FULL_TURN * 1.6;
    const away = 2.5 + 8 * noise(index * 2.7, 1, 6);
    const size = 1.4 + 3.4 * noise(index * 1.9, 5, 2);
    works.stone([LOW_FALL.x + Math.sin(turn) * away * 1.3, -0.3 + size * 0.1, LOW_FALL.z + 4 + Math.cos(turn) * away * 0.7], [size * 1.4, size, size * 1.2], like(ROCK, { b: 0.25 }), 130 + index, 1 + index % 2);
  }
  // Heaps of wet boulders in the lake at the foot of the walls.
  const shore = countOf(30, 24, 12);
  for (let index = 0; index < shore; index += 1) {
    const heapNumber = Math.floor(index / 4);
    const [atX, atZ] = [[47, -57], [-37, -40], [43, -42], [-37, -58], [51, -82], [-40, -28], [49, -70], [-44, -72]][heapNumber % 8];
    const pick = noise(index * 2.3, 9, 2);
    const turn = turnOf(atX, atZ) + (index % 4 - 1.5) * 0.055 + (pick - 0.5) * 0.04;
    const reach = wallAt(turn).radius - 0.5 - 6.5 * noise(index * 3.7, 2, 9);
    const size = 2.2 + 4.6 * noise(index * 1.9, 7, 4);
    const side = Math.sin(turn);
    works.into("left");
    if (side > 0) {
      works.into("right");
    }
    works.stone([MIDDLE.x + side * reach, -0.6 + size * 0.1, MIDDLE.z + Math.cos(turn) * reach], [size * 1.5, size * 1.05, size * 1.3], like(ROCK, { b: 0.1, tint: [0.94, 0.9, 0.9] }), 700 + index, 1);
  }
  // The lip of rock round the pool.
  works.into("back");
  const lip = countOf(40, 30, 18);
  for (let index = 0; index < lip; index += 1) {
    const turn = (index / lip) * FULL_TURN;
    const x = POOL.x + Math.sin(turn) * POOL.wide * (1.02 + 0.06 * noise(index, 1, 1));
    const z = POOL.z + Math.cos(turn) * POOL.deep * (1.04 + 0.08 * noise(index, 2, 2));
    // Where it runs over the edge there is none.
    if (Math.hypot(x - LOW_FALL.x, z - LOW_FALL.z) < 4) {
      continue;
    }
    const size = 0.8 + 1.2 * noise(index * 1.7, 5, 8);
    works.stone([x, POOL.level + 0.05, z], [size * 1.9, size * 0.8, size * 1.6], like(ROCK, { b: 0.7 }), 190 + index, 1);
  }
  // Mossy stones along both sides of the stream, and in it.
  const beside = countOf(26, 18, 10);
  for (let index = 0; index < beside; index += 1) {
    const share = (index + 0.5) / beside;
    let side = 3.1 + 0.9 * noise(index, 4, 2);
    if (index % 2 === 0) {
      side = -side;
    }
    if (index % 6 === 5) {
      side *= 0.25;
    }
    const size = 1 + 1.5 * noise(index * 2.3, 5, 1);
    const bend = 1.5 * Math.sin(share * Math.PI * 2) * (1 - share);
    works.stone([mix(POOL.x - 8.2, LOW_FALL.x, share) + side + bend, POOL.level - 0.1 + size * 0.05, mix(POOL.z + 5, LOW_FALL.z - 0.4, share) + side * 0.3], [size * 1.6, size * 0.8, size * 1.5], like(ROCK, { b: 0.55 * noise(index, 1, 9), tint: [0.8, 0.78, 0.78] }), 620 + index, 1);
  }
  works.into("middle:back");
  const loose = countOf(80, 46, 16);
  for (let index = 0; index < loose; index += 1) {
    const shelf = [SHELVES.camp, SHELVES.ledge, SHELVES.mossy, SHELVES.high][index % 4];
    const turn = noise(index * 4.1, 7, 3) * FULL_TURN * 1.6;
    const away = 0.45 + 0.48 * noise(index * 2.1, 2, 8);
    const size = 0.5 + 1.6 * noise(index * 1.3, 5, 6);
    const looseX = shelf.x + Math.sin(turn) * shelf.wide * away;
    const looseZ = shelf.z + Math.cos(turn) * shelf.deep * away;
    if (shelf === SHELVES.high || isBuiltOn(looseX, looseZ)) {
      continue;
    }
    works.into(["middle:left", "middle:left", "middle:back", "middle:back"][index % 4]);
    works.stone([looseX, shelf.top + shelfRiseAt(shelf, looseX, looseZ) + size * 0.05, looseZ], [size * 1.5, size * 0.8, size * 1.2], like(ROCK, { b: 0.35 }), 240 + index, 1);
  }
  // The column of sunlit rock, which leans to the wall behind it.
  works.into("right");
  const sides = [22, 44, 64][works.detail];
  const rows = [16, 26, 38][works.detail];
  works.skin(sides, rows, (side, row) => {
    const turn = (side / sides) * FULL_TURN;
    const share = row / rows;
    const y = mix(-6, 50, Math.sin(share * Math.PI * 0.5));
    const x = COLUMN.x + share * share * 27;
    const z = COLUMN.z - share * 3;
    const reach = COLUMN.wide * (1.25 - 0.3 * Math.sin(share * Math.PI) + 0.5 * share * share) * Math.sqrt(Math.max(0, 1 - share * share * share * share));
    const px = x + Math.sin(turn) * reach;
    const pz = z + Math.cos(turn) * reach;
    const out = bulgeAt(px, y, pz) * 0.9 + (0.5 - creased(px * 0.16, y * 0.035, pz * 0.16)) * 6 + (0.5 - creased(px * 0.4, y * 0.12, pz * 0.4)) * 2;
    return [px + Math.sin(turn) * out, y, pz + Math.cos(turn) * out];
  }, (side, row, place, normal) => {
    return like(ROCK, { ao: openAt(place[0], place[1], place[2], Math.max(0, normal[1])), tint: [1.08, 1.04, 1] });
  }, { isRound: true });
  works.into("bank");
  works.stone([BOULDER.x, BOULDER.y, BOULDER.z], [BOULDER.wide, BOULDER.tall, BOULDER.deep], like(ROCK, { b: 0.12, tint: [1.1, 1, 0.94] }), 5, [3, 6, 10][works.detail]);
  // The cliff the vines hang on, joined to the boulder and to the roof over it.
  works.stone([CLIFF.x, CLIFF.y, CLIFF.z], [CLIFF.wide, CLIFF.tall, CLIFF.deep], like(ROCK, { b: 0.1, tint: [1.22, 1.06, 0.86] }), 23, [3, 6, 10][works.detail]);
  works.stone([42, 14, -35], [23, 42, 25], like(ROCK, { b: 0.3, tint: [1.02, 0.98, 0.95] }), 15, [2, 5, 8][works.detail]);
  works.stone([40, 1, -20], [16, 20, 17], like(ROCK, { b: 0.2 }), 6, [2, 4, 7][works.detail]);
  works.stone([14, -1.4, -30], [6, 3.4, 5], like(ROCK, { b: 0.1 }), 8, 2);
}

/* ------------------------------------------------------------------ */
/* The way in                                                           */
/* ------------------------------------------------------------------ */

// The passage through the rock and the small crystal cave it comes from.
export function buildPassage(works, countOf) {
  works.into("way");
  const steps = [18, 30, 44][works.detail];
  const sides = [12, 18, 26][works.detail];
  const middles = curve(PASSAGE, steps);
  works.skin(sides, steps, (side, step) => {
    const turn = (side / sides) * FULL_TURN;
    const [x, y, z] = middles[step];
    const push = 1 + (noise(Math.sin(turn) * 2 + 3, z * 0.35, Math.cos(turn) * 2) - 0.5) * 0.5;
    // It opens out into the crystal cave.
    const flare = 1 + 0.6 * smooth(0.86, 1, step / steps) + 0.3 * smooth(0.12, 0, step / steps) + 0.12 * smooth(0.2, 0, step / steps) * noise(step, 3, 8);
    const wide = 2.3 * push * flare;
    let high = 2.7 * push * flare;
    // The floor is level and trodden.
    if (Math.cos(turn) < 0) {
      high = 1.75;
    }
    return [x + Math.sin(turn) * wide, y + Math.max(-1.72 + noise(x, z, 1) * 0.1, Math.cos(turn) * high), z];
  }, (side, step) => {
    const turn = (side / sides) * FULL_TURN;
    if (Math.cos(turn) < -0.55) {
      return like(EARTH, { a: 0.3, b: 0, ao: 0.6 });
    }
    return like(ROCK, { ao: 0.35 + 0.4 * noise(side, step, 2), tint: [0.86, 0.94, 1.12] });
  }, { isRound: true, isTurned: false });
  // The small cave itself.
  const columns = [20, 34, 48][works.detail];
  const rows = [12, 20, 28][works.detail];
  works.skin(columns, rows, (column, row) => {
    const turn = (column / columns) * FULL_TURN;
    const up = (row / rows) * Math.PI;
    const way = [Math.sin(turn) * Math.sin(up), -Math.cos(up), Math.cos(turn) * Math.sin(up)];
    const reach = GROTTO.radius * (0.86 + 0.34 * noise(way[0] * 2.2 + 4, way[1] * 2.2, way[2] * 2.2) + 0.12 * creased(way[0] * 5, way[1] * 5, way[2] * 5));
    let y = GROTTO.y + 4 + way[1] * reach;
    const x = GROTTO.x + way[0] * reach;
    const z = GROTTO.z + way[2] * reach;
    const floor = 6.2 + (noise(x * 0.4, 2, z * 0.4) - 0.5) * 0.7 + 0.12 * Math.hypot(x - GROTTO.x, z - GROTTO.z);
    if (y < floor) {
      y = floor;
    }
    return [x, y, z];
  }, (column, row, place, normal) => {
    if (normal[1] > 0.7) {
      return like(EARTH, { a: 0.7, b: 0, tint: [0.75, 0.9, 1.1] });
    }
    return like(ROCK, { ao: 0.75, tint: [0.7, 0.86, 1.1] });
  }, {
    isRound: true,
    isTurned: true,
    skips: (column, row) => {
      const turn = ((column + 0.5) / columns) * FULL_TURN;
      const y = -Math.cos(((row + 0.5) / rows) * Math.PI);
      return Math.abs(turn - Math.PI) < 0.28 && y > -0.62 && y < -0.2;
    },
  });
  works.into("way");
  // A slab lies over the step between the passage and the floor of the cave.
  works.stone([5.2, 6.1, 42.4], [12, 1.7, 5], like(ROCK, { tint: [0.75, 0.88, 1.1] }), 99, 2);
  works.stone([1.4, 7.4, 39.4], [3.4, 6.4, 4.4], like(ROCK, { tint: [0.75, 0.88, 1.1] }), 95, 2);
  works.stone([9.2, 7.4, 39.4], [3.4, 6.4, 4.4], like(ROCK, { tint: [0.75, 0.88, 1.1] }), 97, 2);
  works.stone([5.2, 5.66, 39.2], [15, 1.7, 8], like(ROCK, { tint: [0.75, 0.88, 1.1] }), 91, 2);
  const crystals = countOf(34, 24, 12);
  for (let index = 0; index < crystals; index += 1) {
    let turn = noise(index * 3.3, 4, 4) * FULL_TURN * 1.7;
    if (Math.abs((turn % FULL_TURN) - Math.PI) < 0.6) {
      turn += 1.4;
    }
    const away = 5.6 + 2.8 * noise(index * 2.2, 5, 1);
    let long = 1.2 + 3.6 * noise(index * 1.7, 3, 7) * noise(index, 2, 2) * 2;
    if (index % 4 === 0) {
      // Those that hang from the roof start well inside it.
      long += 1.8;
    }
    let base = [GROTTO.x + Math.sin(turn) * away, 6.6, GROTTO.z + Math.cos(turn) * away];
    let lean = [Math.sin(turn) * -0.35 + noise(index, 1, 9) - 0.5, 1, Math.cos(turn) * -0.35 + noise(index, 9, 1) - 0.5];
    if (index % 4 === 0) {
      base = [base[0], 18.5, base[2]];
      lean = [lean[0], -1, lean[2]];
    }
    const wide = 0.16 + long * 0.1;
    const tip = lean.map((part, axis) => {
      return base[axis] + part * long;
    });
    works.pole(base, tip, wide, wide * 0.72, 5, { kind: KIND.crystal, a: 0.55, tint: [1, 1, 1] });
    works.pole(tip, lean.map((part, axis) => {
      return tip[axis] + part * wide * 1.6;
    }), wide * 0.72, 0.03, 5, { kind: KIND.crystal, a: 0.8, tint: [1, 1, 1] });
  }
}

/* ------------------------------------------------------------------ */
/* Outside                                                              */
/* ------------------------------------------------------------------ */

// Dark ridges that stand in the mist round the hill: each a long hill of its own that
// rises out of the mist and sinks into it again, some near and some far behind.
export function buildFarHills(works) {
  works.into("far");
  // The way to its middle, how far round it reaches, how far off its two ends are,
  // how high it is, how thick.
  const ridges = [
    [0.35, 0.62, 520, 400, 44, 120], [1.5, 0.5, 430, 610, 62, 150], [2.45, 0.42, 660, 480, 50, 130], [3.35, 0.7, 470, 720, 74, 170],
    [4.6, 0.45, 590, 440, 52, 140], [5.5, 0.55, 480, 700, 58, 150], [0.95, 0.5, 900, 760, 104, 230], [2.85, 0.6, 980, 1150, 150, 290],
    [4.05, 0.42, 860, 1080, 118, 250], [5.05, 0.55, 1120, 930, 160, 300], [6.15, 0.5, 860, 1060, 122, 260], [1.95, 0.45, 1180, 1290, 170, 320],
  ];
  ridges.forEach(([middle, half, near, far, high, thick], number) => {
    const columns = [12, 22, 34][works.detail];
    const rows = [4, 6, 8][works.detail];
    works.skin(columns, rows, (column, row) => {
      const along = column / columns;
      const turn = middle + (along * 2 - 1) * half;
      const way = [Math.sin(turn), Math.cos(turn)];
      const share = row / rows;
      const swell = Math.pow(Math.sin(along * Math.PI), 0.7);
      const peak = high * swell * (0.62 + 0.7 * noise(along * 6 + number * 5, 2, 7)) + 0.16 * high * swell * (creased(along * 19, number, 3) - 0.4) - 60 * (1 - swell);
      const y = mix(-72, peak, Math.pow(Math.sin(share * Math.PI), 0.8));
      const wander = thick * 0.7 * (noise(along * 5 + number * 3, share * 2.4, 1) - 0.5) + thick * 0.25 * (creased(along * 15, share * 3, number) - 0.5);
      const out = mix(near, far, along) + (share - 0.5) * thick * 2 * (0.35 + 0.65 * swell) + wander;
      return [MIDDLE.x + way[0] * out, y - 20, MIDDLE.z + way[1] * out];
    }, (column, row) => {
      return like(ROCK, { a: 1, c: 1, tint: [0.72, 0.78, 0.88], ao: 0.7 + 0.3 * Math.sin((row / rows) * Math.PI) });
    }, { isTurned: true });
  });
}

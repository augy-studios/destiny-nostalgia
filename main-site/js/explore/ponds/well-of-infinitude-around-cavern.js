// Explore: the rock and the ice of the Well of Infinitude (see
// well-of-infinitude-around.js): the closed cavern over the milk and the hall, the
// passage through the ice behind it, the canyon it opens into, and the hill of ice
// and dark rock over it all, with old Vex blocks in it.

import { seededRandom } from "../../fishing/fish-models.js";
import { KIND } from "./well-of-infinitude-around-look.js";
import { CANYON, MIDDLE, PASSAGE, creased, hillAt, inPassageBy, insideBy, mix, noise, passageAt, roofAt, smooth, turnOf, wallAt } from "./well-of-infinitude-around-plan.js";
import { like } from "./sunken-lair-around-shapes.js";
import { PLATES, battlement, finest, shadeOf, vexBlock } from "./well-of-infinitude-around-vex.js";

const FULL_TURN = Math.PI * 2;
export const ROCK = { kind: KIND.rock, a: 0, b: 0, c: 0, tint: [1, 1, 1], ao: 1 };
export const ICE = { kind: KIND.ice, a: 0, b: 0.5, c: 0, tint: [1, 1, 1], ao: 1 };
const BANK = { kind: KIND.bank, a: 0, b: 0.35, c: 0, tint: [1, 1, 1], ao: 1 };
const BED = -5;

/* ------------------------------------------------------------------ */
/* The cavern                                                           */
/* ------------------------------------------------------------------ */

// How far the rock stands out into the cavern at a place: long folds that run up and
// over, and lumps between them.
function bulgeAt(x, y, z) {
  const broad = (noise(x * 0.04, y * 0.035, z * 0.04) - 0.5) * 11;
  const folds = (0.5 - creased(x * 0.085 + 5, y * 0.03, z * 0.085)) * 6;
  const lumps = (noise(x * 0.21, y * 0.24, z * 0.21) - 0.5) * 3 + (0.5 - creased(x * 0.31, y * 0.36, z * 0.31 + 9)) * 1.9;
  return broad + folds + lumps;
}

// Lays the inside of the cavern: from the bed of the lake up the wall and over the
// roof to its middle.
export function buildCavern(works) {
  const columns = [104, 168, 288][works.detail];
  const wallRows = [9, 15, 24][works.detail];
  const roofRows = [10, 15, 24][works.detail];
  const rows = 1 + wallRows + roofRows;
  const rounds = [];
  for (let column = 0; column <= columns; column += 1) {
    const turn = (column / columns) * FULL_TURN;
    rounds.push({ wall: wallAt(turn), sine: Math.sin(turn), cosine: Math.cos(turn) });
  }
  const placeAt = (column, row) => {
    const round = rounds[(column + columns) % columns];
    let reach = round.wall.radius;
    let height = BED;
    let out = 0;
    let up = 0;
    if (row === 0) {
      reach *= 0.9;
    } else if (row <= wallRows) {
      const share = (row - 1) / (wallRows - 1);
      height = mix(BED, round.wall.bend, share);
      reach += Math.sin(share * Math.PI) * 2;
      out = smooth(0, 0.25, share);
    } else {
      const share = Math.min(1, (row - wallRows) / roofRows);
      reach = mix(round.wall.radius, 0.01, share);
      height = roofAt(round.wall.bend, share);
      out = 1 - share;
      up = smooth(0, 0.4, share);
    }
    let x = MIDDLE.x + round.sine * reach;
    let z = MIDDLE.z + round.cosine * reach;
    let bulge = bulgeAt(x, height, z);
    // Calm round the way out, so that the ice there fits it.
    if (z > 62) {
      const own = passageAt(z);
      const calm = smooth(own.radius * 0.8, own.radius * 1.9, Math.hypot(x - own.x, height - 4));
      bulge *= mix(1, calm, smooth(62, 72, z));
    }
    x -= round.sine * bulge * out;
    z -= round.cosine * bulge * out;
    return [x, height - Math.abs(bulge) * up * 0.9, z];
  };
  const quarters = 4;
  const wide = columns / quarters;
  for (let quarter = 0; quarter < quarters; quarter += 1) {
    works.into("cavern-" + quarter);
    const start = quarter * wide;
    works.skin(wide, rows, (column, row) => {
      return placeAt(start + column, row);
    }, (column, row, place, normal) => {
      // Pale ice at the foot, where the milk lights it, and here and there higher up.
      const patch = noise(place[0] * 0.05, place[1] * 0.04, place[2] * 0.05);
      let icy = 0.9 * smooth(13, 1, place[1] - 9 * (patch - 0.4)) * smooth(0.30, 0.52, patch + 0.12);
      icy = Math.max(icy, 0.8 * smooth(0.62, 0.8, patch));
      // All of it is ice round the way out.
      icy = Math.max(icy, smooth(19, 9, Math.hypot(place[0] - 3, place[1] - 5)) * smooth(60, 76, place[2]));
      const fold = smooth(0.0, 0.5, creased(place[0] * 0.085 + 5, place[1] * 0.03, place[2] * 0.085));
      return like(ROCK, { b: icy, ao: (0.5 + 0.5 * (1 - fold * 0.6)) * (0.8 + 0.2 * Math.max(0, normal[1])) });
    }, {
      isTurned: true,
      isPart: true,
      spotAt: () => {
        return [0, 0];
      },
      skips: (column, row) => {
        if (row < 1 || row > wallRows) {
          return false;
        }
        const one = placeAt(start + column, row);
        const two = placeAt(start + column + 1, row + 1);
        const middle = [(one[0] + two[0]) / 2, (one[1] + two[1]) / 2, (one[2] + two[2]) / 2];
        return middle[2] > 66 && Math.hypot(middle[0] - 3, middle[1] - 4) < 12;
      },
    });
  }
}

// A broken lump: a ball with flat pieces struck off it, `size` [wide, high, deep].
function crag(works, place, size, look, seed) {
  const random = seededRandom(Math.floor(seed * 389) + 17);
  const cuts = [];
  for (let cut = 0; cut < 11; cut += 1) {
    const up = random() * 1.7 - 0.7;
    const turn = random() * FULL_TURN;
    const flat = Math.sqrt(Math.max(0.02, 1 - Math.min(1, up * up)));
    cuts.push([Math.sin(turn) * flat, up, Math.cos(turn) * flat, 0.52 + 0.34 * random()]);
  }
  const [columns, rows] = [[9, 5], [13, 7], [20, 11]][works.detail];
  works.skin(columns, rows, (column, row) => {
    const turn = (column / columns) * FULL_TURN;
    const tall = Math.max(0.001, (row / rows)) * Math.PI * 0.999;
    const way = [Math.sin(turn) * Math.sin(tall), -Math.cos(tall), Math.cos(turn) * Math.sin(tall)];
    let reach = 1;
    for (const [x, y, z, far] of cuts) {
      const towards = way[0] * x + way[1] * y + way[2] * z;
      if (towards > 0.1) {
        reach = Math.min(reach, far / towards);
      }
    }
    reach += (noise(way[0] * 4 + seed, way[1] * 4, way[2] * 4) - 0.5) * 0.14;
    return [place[0] + way[0] * reach * size[0] * 0.62, place[1] + way[1] * reach * size[1] * 0.62, place[2] + way[2] * reach * size[2] * 0.62];
  }, () => {
    return look;
  }, { isRound: true, spotAt: () => {
    return [0, 0];
  } });
}

// One icicle, or a pointed lump of ice: a thin cone with a ragged way down.
function icicle(works, place, long, thick, seed, look = ICE) {
  const sides = [3, 4, 5][works.detail];
  const lean = [(noise(seed * 3.1, 1, 2) - 0.5) * long * 0.06, (noise(seed * 5.3, 4, 1) - 0.5) * long * 0.06];
  const rings = [[0, 1.25], [0.3, 0.72 + 0.3 * noise(seed, 7, 7)], [0.68, 0.36]].map(([share, wide]) => {
    const numbers = [];
    for (let side = 0; side <= sides; side += 1) {
      const turn = (side / sides) * FULL_TURN + seed;
      numbers.push(works.corner([place[0] + Math.sin(turn) * thick * wide + lean[0] * share, place[1] - long * share, place[2] + Math.cos(turn) * thick * wide + lean[1] * share], [Math.sin(turn), -0.12, Math.cos(turn)], 0, 0, look));
    }
    return numbers;
  });
  const tip = works.corner([place[0] + lean[0], place[1] - long, place[2] + lean[1]], [0, -1, 0], 0, 0, look);
  for (let side = 0; side < sides; side += 1) {
    for (let ring = 0; ring < 2; ring += 1) {
      works.triangle(rings[ring + 1][side], rings[ring + 1][side + 1], rings[ring][side + 1]);
      works.triangle(rings[ring + 1][side], rings[ring][side + 1], rings[ring][side]);
    }
    works.triangle(tip, rings[2][side + 1], rings[2][side]);
  }
}

// Where the roof is at a place, without its bumps.
function roofOver(x, z) {
  const wall = wallAt(turnOf(x, z));
  const share = 1 - Math.hypot(x - MIDDLE.x, z - MIDDLE.z) / wall.radius;
  return roofAt(wall.bend, Math.max(0, share));
}

// The icicles: curtains of them on the roof near the walls.
export function buildIcicles(works) {
  const random = seededRandom(4177);
  // [turn round the middle, how far from the wall, how many, how wide, longest].
  const curtains = [
[0.36, 12, 30, 9, 12], [-0.34, 11, 34, 11, 14], [0.1, 20, 24, 8, 8], [0.72, 14, 26, 10, 12], [-0.72, 14, 28, 11, 13], [1.05, 9, 18, 10, 11], [-1.05, 9, 18, 10, 11],
  ];
  for (const [turn, from, most, wide, longest] of curtains) {
    works.into("icicles");
    const count = Math.round(most * [0.6, 1, 1.7][works.detail]);
    const wall = wallAt(turn);
    for (let index = 0; index < count; index += 1) {
      const aside = (random() + random() - 1) * wide;
      const reach = wall.radius - from - random() * 7;
      const own = turn + aside / reach;
      const x = MIDDLE.x + Math.sin(own) * reach;
      const z = MIDDLE.z + Math.cos(own) * reach;
      const long = longest * (0.25 + 0.75 * random() * random()) * (1 - Math.abs(aside / wide) * 0.5);
      icicle(works, [x, roofOver(x, z) + 1.5, z], long + 4, 0.22 + 0.5 * random() * random() + long * 0.018, index + turn * 10, like(ICE, { b: 0.15, tint: shadeOf(random, [0.92, 0.95, 0.9], 0.3), ao: 0.8 }));
    }
  }
}

// Boulders of ice and rock along the foot of the walls, and the low banks there.
export function buildBanks(works) {
  const random = seededRandom(913);
  const count = [46, 74, 120][works.detail];
  for (let index = 0; index < count; index += 1) {
    const turn = (index + random() * 0.7) * (FULL_TURN / count);
    const wall = wallAt(turn);
    const reach = wall.radius - 1 - random() * 6;
    const x = MIDDLE.x + Math.sin(turn) * reach;
    const z = MIDDLE.z + Math.cos(turn) * reach;
    if (z > 70 && Math.abs(x - 3) < 13) {
      continue;
    }
    works.into("banks");
    const wide = 3 + 8 * random() * random();
    let look = like(ICE, { b: 0.3, tint: shadeOf(random, [0.96, 0.98, 0.94], 0.25) });
    if (random() < 0.42) {
      look = like(ROCK, { b: 0.35, tint: shadeOf(random, [0.95, 0.95, 0.95], 0.3) });
    }
    crag(works, [x, wide * 0.12 + 0.2, z], [wide * 1.3, wide * (0.5 + 0.6 * random()), wide], look, index + 2.5);
  }
  // The strip of dirty frost between the hall's blocks and the wall behind them.
  works.into("banks");
  const [columns, rows] = [[14, 6], [24, 10], [40, 16]][works.detail];
  const strips = [[-52, -27.5, 36, 92, 0.5], [-28.5, 30, 78, 94, 0.5]];
  for (const [left, right, far, near, high] of strips) {
    works.skin(columns, rows, (column, row) => {
      const x = left + ((right - left) * column) / columns;
      const z = near - ((near - far) * row) / rows;
      const edge = Math.min(1, Math.min(column, columns - column, row, rows - row) / 2);
      const lift = 1.6 * smooth(9, 0, insideBy(x, z));
      const path = smooth(8, 4, Math.abs(x - 3)) * smooth(74, 80, z);
      const height = mix(high * 0.4 + lift + (noise(x * 0.34, 3, z * 0.34) - 0.4) * 1.1 + (noise(x * 1.1, 5, z * 1.1) - 0.5) * 0.3, 0.06 + (z - 79) * 0.028, path);
      return [x, mix(-1.6, height, smooth(0, 1, edge)), z];
    }, (column, row, place) => {
      return like(BANK, { b: 0.35 + 0.5 * noise(place[0] * 0.13, 2, place[2] * 0.13), ao: 0.9 });
    }, { spotAt: () => {
      return [0, 0];
    } });
  }
}

/* ------------------------------------------------------------------ */
/* The passage                                                          */
/* ------------------------------------------------------------------ */

// The flat faces that the cave's ice has broken into: planes round its middle line,
// [z, way across, way up, lean along it, how far out], in shares of its radius.
const FACES = [];
for (let index = 0; index < 74; index += 1) {
  const turn = index * 2.399963 + noise(index * 1.7, 3, 1);
  FACES.push([80 + index, Math.sin(turn), Math.cos(turn), (noise(index * 3.1, 5, 2) - 0.5) * 1.3, 0.84 + 0.34 * noise(index * 2.3, 1, 7)]);
}

// How far out the ice is in a direction across the cave, in shares of its radius.
function facesAt(z, side, up, radius) {
  let reach = 1.42;
  for (const [middle, across, high, lean, out] of FACES) {
    const along = (z - middle) / radius;
    const towards = across * side + high * up;
    if (Math.abs(along) > 1.7 || towards < 0.2) {
      continue;
    }
    const far = out + Math.max(0, Math.abs(along) - 0.7) * 0.6;
    reach = Math.min(reach, (far - lean * along * 0.5) / towards);
  }
  return Math.max(0.72, reach);
}

// The walls, the roof and the floor of the way out, in one skin, and what lies in it.
export function buildPassage(works) {
  works.into("passage");
  const around = [22, 34, 56][works.detail];
  const along = [20, 34, 58][works.detail];
  const [first, last] = [PASSAGE[0][2], PASSAGE[PASSAGE.length - 1][2]];
  works.skin(around, along, (column, row) => {
    const z = mix(first, last, row / along);
    const own = passageAt(z);
    const turn = (column / around) * FULL_TURN;
    const [side, up] = [Math.sin(turn), -Math.cos(turn)];
    const middle = own.floor + own.radius * 0.45;
    const ragged = facesAt(z, side, up, own.radius) + (noise(side * 5, up * 5, z * 0.5) - 0.5) * 0.05;
    const x = own.x + side * own.radius * ragged * 1.06;
    let y = middle + (up * own.radius * ragged) / 1.08;
    // Its floor is trodden flat, with drifts at the sides.
    const drift = own.floor - 0.12 + 1.7 * smooth(own.radius * 0.55, own.radius * 0.95, Math.abs(x - own.x)) + (noise(x * 0.5, 7, z * 0.5) - 0.5) * 0.6 * smooth(3, 6, Math.abs(x - own.x));
    if (up < 0.2) {
      y = Math.max(y, drift);
    }
    return [x, y, z];
  }, (column, row, place, normal) => {
    return like(ICE, { b: 0.75, c: 0.22 * smooth(0.4, 0.9, normal[1]), ao: 0.55 + 0.45 * smooth(-0.6, 0.8, normal[1] + noise(place[0] * 0.3, place[1] * 0.3, place[2] * 0.3)) });
  }, { isRound: true, isTurned: true, spotAt: () => {
    return [0, 0];
  } });
  const random = seededRandom(661);
  // Vex plates in the floor, and blocks that lean out of the ice.
  for (let index = 0; index < [6, 9, 14][works.detail]; index += 1) {
    const z = 86 + random() * 66;
    const own = passageAt(z);
    const x = own.x + (random() - 0.5) * own.radius * 1.05;
    works.at([x, own.floor - 0.06, z], (random() - 0.5) * 0.3, () => {
      works.block([1.2 + 2.6 * random(), 0.12 + 0.2 * random(), 1 + 2.4 * random()], { kind: KIND.floor, a: 0.2, b: 0, c: 0, tint: shadeOf(random, [0.72, 0.76, 0.8], 0.4), ao: 1 }, { bevel: 0.05 });
    });
  }
  const leaning = [[12, 2, 107, 0.3, 4.8, 24, -0.72], [-14, 6.4, 105, -0.3, 4.2, 20, 0.84], [-12, 2, 128.5, 0.2, 2.6, 8, 0.6], [8.4, 3, 137, -0.2, 2.4, 9, -0.35], [-7.4, 4.4, 143, 0.4, 2.2, 8, 0.3]];
  leaning.forEach(([x, y, z, yaw, wide, tall, roll], index) => {
    works.at([x, y - 1.5, z], yaw, () => {
      vexBlock(works, [wide, tall, wide * 0.9], index + 91, like(PLATES, { a: 0.24, tint: [0.62, 0.72, 0.84] }), { smallest: finest(works, 1.9), deepest: 0.3, bare: 0.03, spread: 0.14, dressing: 0.7 });
    }, { roll: -roll });
  });
  // Both ends widen into a thick, ragged lip of ice with icicles on it, that runs on
  // into the wall round it. [z, which way it faces, radius, x, how far out it goes].
  const rims = [[81, -1, 7.6, 3, 1.55], [152.5, 1, 7.6, 4.4, 1.05]];
  rims.forEach(([z, faces, radius, x, spread], rim) => {
    const floor = passageAt(z).floor;
    const [columns, rows] = [[20, 7], [32, 10], [54, 16]][works.detail];
    works.skin(columns, rows, (column, row) => {
      const turn = -2.35 + (4.7 * column) / columns;
      const share = row / rows;
      const reach = radius * (0.93 + spread * share * share + 0.1 * share);
      const out = faces * (4.6 * Math.sin(Math.min(1, share * 1.25) * Math.PI * 0.86) - 5.5 * share * share * share);
      const rough = (creased(Math.sin(turn) * 3.2 + rim, share * 2.4, Math.cos(turn) * 3.2) - 0.4) * 2.8 * (0.3 + share) + (noise(Math.sin(turn) * 7, share * 7, Math.cos(turn) * 7 + rim) - 0.5) * 1.1;
      return [x + Math.sin(turn) * (reach + rough * 0.5), floor + radius * 0.42 + Math.cos(turn) * (reach + rough * 0.5) * 0.94, z - faces * 1.5 + out + rough * 0.35 * faces];
    }, (column, row, place, normal) => {
      let look = like(ICE, { b: 0.55, c: 0.3 * smooth(0.5, 0.9, normal[1]), ao: 0.7 + 0.3 * smooth(-0.5, 0.6, normal[1]) });
      if (rim === 1) {
        look = like(look, { a: 0.75, c: 0.5 });
      }
      return look;
    }, { isTurned: faces < 0, spotAt: () => {
      return [0, 0];
    } });
    for (let index = 0; index < [10, 18, 30][works.detail]; index += 1) {
      const turn = (random() - 0.5) * 1.7;
      const long = 0.7 + 2.9 * random() * random();
      icicle(works, [x + Math.sin(turn) * (radius + 0.4), floor + radius * 0.42 + Math.cos(turn) * (radius + 0.5), z + (random() - 0.5) * 2.2], long + 0.7, 0.1 + 0.05 * long, index + rim * 9, like(ICE, { b: 0.9 }));
    }
  });
  // Broad broken slabs of ice that lie over one another beside the wet way.
  const slabs = [[4.6, 105, 6, 1.5, 4.4], [6.6, 111, 7, 2.4, 5], [2.6, 114.5, 4.6, 1.1, 3.6], [-13.6, 112, 6, 2.6, 7], [-13, 121, 6.4, 3.4, 6], [3.4, 121, 5.4, 2, 4.6], [-9.4, 128, 4.4, 1.8, 5], [5.4, 128.6, 5, 2.6, 4.4], [-3.4, 137, 3.4, 1.5, 4], [7.6, 98, 3.6, 1.6, 4.6], [-3.6, 99, 3.4, 1.4, 4.4]];
  slabs.forEach(([x, z, wide, high, deep], index) => {
    crag(works, [x, passageAt(z).floor + high * 0.16, z], [wide * 1.5, high * 1.3, deep * 1.5], like(ICE, { b: 0.7, c: 0.75, tint: shadeOf(random, [1.05, 1.06, 1.06], 0.1) }), index + 511);
  });
  // Lumps of ice along its sides.
  for (let index = 0; index < [16, 28, 46][works.detail]; index += 1) {
    const z = 88 + random() * 62;
    const own = passageAt(z);
    const side = Math.sign(random() - 0.5);
    const wide = 0.7 + 2.3 * random() * random();
    crag(works, [own.x + side * own.radius * (0.72 + 0.2 * random()), own.floor + wide * 0.2, z], [wide * 1.3, wide, wide], like(ICE, { b: 0.6, c: 0.4, tint: shadeOf(random, [1, 1, 1], 0.24) }), index + 131);
  }
}

/* ------------------------------------------------------------------ */
/* Outside                                                              */
/* ------------------------------------------------------------------ */

// The look of the hill at a place: snow and pale ice on what is flat, dark rock and
// clear blue ice on what is steep.
function hillLook(place, normal) {
  const patch = noise(place[0] * 0.03, 8, place[2] * 0.03);
  return like(ROCK, { a: 1, b: 0.25 + 0.65 * smooth(0.36, 0.62, patch + 0.12 * normal[1]), c: 0, ao: 0.62 + 0.38 * smooth(0.1, 0.5, creased(place[0] * 0.018 + 3, 1.7, place[2] * 0.018 + 5)) });
}

export function buildHill(works) {
  const columns = [88, 144, 248][works.detail];
  const rows = [26, 40, 66][works.detail];
  const halves = 2;
  const reachAt = (row) => {
    const share = row / rows;
    // Finer over the edge of the hill than far down in the mist.
    return 0.02 + 290 * (0.75 * share + 0.25 * share * share);
  };
  const placeAt = (column, row) => {
    const turn = (column / columns) * FULL_TURN;
    const reach = reachAt(row);
    const x = MIDDLE.x + Math.sin(turn) * reach;
    const z = MIDDLE.z + Math.cos(turn) * reach;
    return [x, hillAt(x, z), z];
  };
  for (let half = 0; half < halves; half += 1) {
    works.into("hill-" + half);
    const wide = columns / halves;
    const start = half * wide + columns * 0.25;
    works.skin(wide, rows, (column, row) => {
      return placeAt(start + column, row);
    }, (column, row, place, normal) => {
      return hillLook(place, normal);
    }, { isTurned: true, isPart: true, spotAt: () => {
      return [0, 0];
    }, skips: (column, row) => {
      // The canyon has a finer piece of its own.
      const one = placeAt(start + column, row);
      const two = placeAt(start + column + 1, row + 1);
      const [x, z] = [(one[0] + two[0]) / 2, (one[2] + two[2]) / 2];
      return Math.abs(x - CANYON.x) < 25 && z > CANYON.from - 12 && z < CANYON.to + 10;
    } });
  }
  // The canyon, whose steep sides need smaller squares.
  works.into("hill-canyon");
  const [across, back] = [[26, 34], [44, 54], [72, 88]][works.detail];
  works.skin(across, back, (column, row) => {
    const x = CANYON.x - 31 + (62 * column) / across;
    const z = CANYON.to + 16 - (84 * row) / back;
    // A little lower at its rim, where the big piece goes on.
    const rim = smooth(0, 3, Math.min(column, across - column, row, back - row));
    return [x, hillAt(x, z) - 0.5 * (1 - rim), z];
  }, (column, row, place, normal) => {
    return hillLook(place, normal);
  }, { spotAt: () => {
    return [0, 0];
  }, skips: (column, row) => {
    const x = CANYON.x - 31 + (62 * (column + 0.5)) / across;
    const z = CANYON.to + 16 - (84 * (row + 0.5)) / back;
    const height = hillAt(x, z);
    return z > 146 && z < 157 && (inPassageBy(x, height, Math.min(z, 153.9)) > -0.2 || (Math.abs(x - 4.4) < 6.2 && height > 5.9 && height < 24 && hillAt(x, z + 1.4) < 8));
  } });
}

// One tall column of ice with smooth, upright faces and a broken top.
function column(works, place, wide, tall, yaw, seed, lean) {
  const look = like(ICE, { a: 1, b: 0.85, c: 0.12, tint: [0.98, 0.98, 1.03] });
  works.at(place, yaw, () => {
    const sides = 7;
    const rings = [0, 0.12, 0.6, 1].map((share, ring) => {
      const spots = [];
      for (let side = 0; side < sides; side += 1) {
        const turn = ((side + 0.5 * (noise(seed, side * 3.3, 1) - 0.5)) / sides) * FULL_TURN;
        const reach = wide * (0.5 + 0.22 * noise(seed * 3, side * 2.1, 2)) * ([1.14, 1, 0.93, 0.8][ring] + 0.1 * (noise(seed * 7, side * 1.9, ring) - 0.5));
        const cut = tall * 0.3 * share * share * (noise(seed * 5, side * 1.1, 3) - 0.5);
        spots.push([Math.sin(turn) * reach + lean * share * tall, share * tall + cut, Math.cos(turn) * reach]);
      }
      return spots;
    });
    for (let ring = 0; ring < 3; ring += 1) {
      for (let side = 0; side < sides; side += 1) {
        const next = (side + 1) % sides;
        works.face([rings[ring][side], rings[ring][next], rings[ring + 1][next], rings[ring + 1][side]], like(look, { ao: 0.6 + 0.12 * (ring + noise(seed, side, 4)) }));
      }
    }
    works.lid(rings[3], like(look, { c: 0.8 }), true);
  });
}

// What stands in the canyon and in the ice of the hill.
export function buildOutside(works) {
  const random = seededRandom(2087);
  works.into("hill-things");
  // The canyon's walls: columns side by side in two rows, the ones behind higher.
  const each = [18, 24, 32][works.detail];
  for (const side of [-1, 1]) {
    for (let index = 0; index < each; index += 1) {
      const z = CANYON.from + 5 + ((CANYON.to - CANYON.from - 8) * (index + 0.6 * random())) / each;
      let out = CANYON.half + 1 + random() * 1.8;
      let more = 0;
      if (index % 2 === 1) {
        out += 4.4;
        more = 7;
      }
      const tall = (17 + 11 * random() + more) * mix(1, 0.5, smooth(CANYON.from + 24, CANYON.to + 4, z));
      column(works, [CANYON.x + side * out, hillAt(CANYON.x + side * (CANYON.half - 2), z) - 1.4, z], 3.6 + 2.6 * random(), tall, random() * 3, index * 7 + side * 3 + 40, side * 0.05 * (random() - 0.6));
    }
  }
  // The Vex floor that runs out between them, and its broken end.
  for (let row = 0; row < 11; row += 1) {
    for (let column = -2; column <= 2; column += 1) {
      const z = CANYON.from + 3.5 + row * 4.7;
      if (random() < 0.12 + 0.05 * row || (row > 8 && random() < 0.4)) {
        continue;
      }
      const size = [2.9 + 0.5 * random(), 0.5 + 0.2 * random(), 4.2 + 0.6 * random()];
      const look = { kind: KIND.floor, a: 0.2, b: 0, c: 0.25 * Math.round(random() * 0.6), tint: shadeOf(random, [0.54, 0.62, 0.74], 0.3), ao: 1 };
      works.at([CANYON.x + column * 3.4 + (random() - 0.5) * 0.4, CANYON.floor - 0.5 + (random() - 0.5) * 0.24, z], (random() - 0.5) * 0.05, () => {
        works.block(size, look, { bevel: 0.07 });
        if (random() < 0.55) {
          works.at([(random() - 0.5) * 1.2, size[1], (random() - 0.5) * 1.6], 0, () => {
            works.block([0.4 + 1.5 * random(), 0.1 + 0.12 * random(), 0.8 + 1.8 * random()], look, { bevel: 0.03 });
          });
        }
      }, { pitch: (random() - 0.5) * 0.03, roll: (random() - 0.5) * 0.03 });
    }
  }
  // Loose ice at the foot of the walls.
  for (let index = 0; index < [30, 52, 96][works.detail]; index += 1) {
    const z = CANYON.from + 5 + random() * (CANYON.to - CANYON.from - 6);
    const x = CANYON.x + Math.sign(random() - 0.5) * (CANYON.half - 2.8 + 1.5 * random());
    const wide = 0.6 + 2 * random() * random();
    crag(works, [x, hillAt(x, z) + wide * 0.18, z], [wide * 1.3, wide, wide], like(ICE, { a: 0.8, b: 0.6, c: 0.5, tint: shadeOf(random, [1, 1, 1], 0.3) }), index + 301);
  }
  // A great beam that leans over the canyon, and blocks on its left.
  const cold = like(PLATES, { kind: KIND.frozen, a: 0.24, tint: [0.56, 0.63, 0.74] });
  works.at([CANYON.x + 15, 3, 163], 0.5, () => {
    vexBlock(works, [4.4, 27, 3.8], 141, cold, { smallest: finest(works, 2.2), deepest: 0.4, bare: 0.04, spread: 0.14, dressing: 0.8 });
  }, { roll: 0.72 });
  works.at([CANYON.x - 8.2, 4.8, 160], 0.1, () => {
    battlement(works, 4.6, 8, 1.6, 4.4, 151, cold, { columns: 2, rows: 3, smallest: 0.8 });
  });
  // Old blocks that stick out of the hill: [x, z, wide, tall, roll, yaw].
  const stuck = [[54, 52, 8, 26, -0.8, 0.9], [30, -60, 12, 34, 0.45, 2.1], [-58, -70, 10, 30, -0.6, 1.2], [88, -30, 11, 36, 0.9, 0.2], [-20, -176, 12, 34, 0.5, 2.8], [66, -148, 9, 28, -0.7, 2.2], [-98, -130, 10, 30, 0.8, 1.9], [104, -104, 9, 28, 0.6, 1.4], [44, 112, 8, 24, -0.7, 0.2], [-46, 122, 13, 40, 0.75, 0.5]];
  stuck.forEach(([x, z, wide, tall, roll, yaw], index) => {
    works.at([x, hillAt(x, z) - tall * 0.42, z], yaw, () => {
      vexBlock(works, [wide, tall, wide * 0.8], index + 161, cold, { smallest: finest(works, 2.1), deepest: 0.8, bare: 0.2 });
      works.at([wide * 0.7, tall * 0.3, 0], 0, () => {
        vexBlock(works, [wide * 0.6, tall * 0.42, wide * 0.55], index + 181, cold, { smallest: finest(works, 2.1), deepest: 0.6, bare: 0.2 });
      });
    }, { roll });
  });
  // Clusters of broken ice along the edge of the hill, and dark crags between them.
  for (let index = 0; index < [15, 24, 38][works.detail]; index += 1) {
    const turn = random() * FULL_TURN;
    const reach = wallAt(turn).radius + 4 + random() * 70;
    const x = MIDDLE.x + Math.sin(turn) * reach;
    const z = MIDDLE.z + Math.cos(turn) * reach;
    if (Math.abs(x - CANYON.x) < 30 && z > 90) {
      continue;
    }
    if (random() < 0.35) {
      const wide = 10 + 16 * random();
      crag(works, [x, hillAt(x, z), z], [wide * 1.5, wide * (0.6 + 0.5 * random()), wide], like(ROCK, { a: 1, b: 0.15, tint: shadeOf(random, [1, 1, 1], 0.24) }), index + 401);
      continue;
    }
    const count = 2 + Math.floor(random() * 4);
    for (let piece = 0; piece < count; piece += 1) {
      const [px, pz] = [x + (random() - 0.5) * 13, z + (random() - 0.5) * 13];
      const tall = 9 + 17 * random() * random();
      column(works, [px, hillAt(px, pz) - 3, pz], 4 + 5 * random(), tall + 3, random() * 3, index * 5 + piece + 501, (random() - 0.5) * 0.7);
    }
  }
}

// The hills of ice far off in the mist.
export function buildFarHills(works) {
  works.into("hill-far");
  const hills = [[330, -210, 150, 74], [-360, -140, 170, 92], [-250, 330, 140, 66], [290, 290, 130, 58], [40, -480, 200, 104]];
  hills.forEach(([x, z, wide, tall], index) => {
    const [columns, rows] = [[22, 7], [30, 9], [44, 13]][works.detail];
    works.skin(columns, rows, (column, row) => {
      const turn = (column / columns) * FULL_TURN;
      const share = 1 - row / rows;
      const [sine, cosine] = [Math.sin(turn), Math.cos(turn)];
      const ragged = 1 + (creased(sine * 2 + index, 2, cosine * 2) - 0.5) * 0.5 * share + (noise(sine * 6 + index, share * 4, cosine * 6) - 0.5) * 0.2;
      const px = x + sine * wide * share * ragged;
      const pz = z + cosine * wide * share * ragged * 0.8;
      return [px, -70 + (tall + 70) * (1 - Math.pow(share, 1.25)) + (0.5 - creased(px * 0.03, 3, pz * 0.03)) * 24 * Math.min(1, share * 3), pz];
    }, (column, row, place, normal) => {
      return hillLook(place, normal);
    }, { isRound: true, spotAt: () => {
      return [0, 0];
    } });
  });
}

/* ------------------------------------------------------------------ */
/* In the rock                                                          */
/* ------------------------------------------------------------------ */

// How deep in the rock a place is, in metres: 0 in the cavern, in the passage and
// outside. The bumps are left out, so the first few metres count as none.
export function rockDepthAt(place) {
  const hill = hillAt(place.x, place.z);
  let depth = Math.min(hill - place.y - 2, -inPassageBy(place.x, place.y, place.z) - 4.5);
  if (depth <= 0) {
    return 0;
  }
  const inside = insideBy(place.x, place.z);
  if (inside > 0) {
    const roof = roofOver(place.x, place.z);
    depth = Math.min(depth, Math.max(place.y - roof - 4, BED - place.y));
  } else {
    depth = Math.min(depth, -inside - 6);
  }
  return Math.max(0, depth);
}

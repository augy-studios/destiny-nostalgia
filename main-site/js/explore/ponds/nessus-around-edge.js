// Explore: where the Cistern ends (see nessus-around.js): the cliffs that the
// whole place stands on, the lip that the milk pours over with its dark
// underside, roots and hanging drums, the falls, and the flat-topped cliffs that
// stand far out in the clouds. After real pictures: 03, 08, 09, 11 and 13. How
// deep the cliffs go is a guess, as no picture shows their feet.

import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";
import { countFor } from "../../fishing/scene-parts.js";
import { BLUE_LAMP, DARK_STONE, DARK_WORKS, MILK_LEVEL, RUST_TOP, WORKS, WORN, anyStone, panelWall } from "./nessus-around-landmarks.js";
import { BEDDED, PANELS, lookOf } from "./nessus-around-stone.js";

const FULL_TURN = Math.PI * 2;
const SEED = 1303;
const CLIFF_FOOT = -72;
// The rim of the slab, the way round that has the drop at the left hand, as
// [x, z, how high the cliff's top is].
export const RIM = [
  [-78, 47, 0.4], [-79, 14, 2.5], [-82, -12, 4], [-103, -22, 6.6], [-106, -112, 8.4], [-76, -128, 2.4], [-40, -134, 0.4], [28, -137, 0.7], [66, -134, 2.6], [104, -128, 5.4], [122, -104, 8], [123, -60, 21], [126, -10, 27],
  [122, 24, 26], [126, 60, 13], [127, 86, 7], [104, 92, 6], [58, 85, 4.4], [48, 60, 2.6], [26, 50, 0.6],
];
// The lip that the milk runs over goes from the rim's last place to its first.
export const LIP = { fromX: -76, toX: 25, z: 48 };
// Under the lip the cliff stands further back.
const HOLLOW_Z = 27;

/* ------------------------------------------------------------------ */
/* The cliffs                                                           */
/* ------------------------------------------------------------------ */

// Tall pale slabs side by side, some set forward as pilasters, with little
// blocks let into them near the top and red moss running down.
export function addCliffs(mason, quality) {
  const { random } = mason;
  const slabLook = lookOf({ tint: [0.98, 1, 0.97], moss: 0.34, mossColour: 0.06, shade: 0 });
  const lines = RIM.map(function toLine(place, index) {
    return [place, RIM[index + 1]];
  });
  lines.pop();
  lines.push([[27, LIP.z + 2, -2], [27, HOLLOW_Z, -2]], [[27, HOLLOW_Z, -4], [-78, HOLLOW_Z, -4]], [[-78, HOLLOW_Z, -2], [-78, LIP.z - 1, -2]]);
  lines.forEach(function buildLine(line, number) {
    mason.begin("cliff-" + Math.floor(number / 6));
    const [from, to] = line;
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    mason.moveTo(from[0], 0, from[1], Math.atan2(from[1] - to[1], to[0] - from[0]));
    // The drop is at the left hand, which is -z in this frame.
    let along = -2;
    while (along < length) {
      const wide = 6 + random() * random() * 20;
      const share = Math.min(1, Math.max(0, along / length));
      const top = from[2] + (to[2] - from[2]) * share + (random() - 0.4) * 1.3;
      const out = random() * random() * 3.2;
      mason.block({ x: along + wide / 2, y: CLIFF_FOOT, z: 4 - out, wide: wide * 1.005, tall: top - CLIFF_FOOT, deep: 10, wear: 0.4, knocks: 2, looseness: 0.004 }, slabLook);
      const isTall = top > 10;
      // Slabs of other heights before it, so that the wall is worked in depth.
      const facings = 1 + Math.floor(random() * countFor(quality, 1.9, 0.75, 0.4));
      for (let facing = 0; facing < facings; facing += 1) {
        const narrow = 2.6 + random() * wide * 0.7;
        const high = top - 1.5 - random() * random() * 26;
        const low = CLIFF_FOOT + random() * random() * 60;
        if (high - low < 3) {
          continue;
        }
        mason.block({ x: along + random() * wide, y: low, z: -1.4 - out - random() * 0.8, wide: narrow, tall: high - low, deep: 1.4 + random() * 1.6, wear: 0.2, knocks: 2, looseness: 0.006, isBare: true }, slabLook);
      }
      const lets = Math.floor(random() * countFor(quality, 6, 1.9, 0.6));
      const letX = along + random() * wide;
      const letY = top - 2 - random() * 9;
      for (let piece = 0; piece < lets; piece += 1) {
        const wideLet = 0.8 + random() * 3.4;
        mason.block({
          x: letX + (random() - 0.5) * 7, y: letY + (random() - 0.5) * 6, z: -1.2 - out, wide: wideLet, tall: 0.6 + random() * 2.2, deep: 1.4 + random() * 1.2, wear: 0.1, knocks: 1, isBare: true, top: top + 1,
        }, WORN);
      }
      if (isTall || random() < 0.3) {
        mason.block({ x: along + wide / 2, y: top - 0.4, z: 4.4 - random(), wide: wide * (0.5 + random() * 0.45), tall: 0.8 + random() * 2.4, deep: 5 + random() * 3, wear: 0.24, knocks: 3 }, RUST_TOP);
      }
      along += wide;
    }
  });
  mason.moveTo(0, 0, 0, 0);
}

/* ------------------------------------------------------------------ */
/* Under the lip                                                        */
/* ------------------------------------------------------------------ */

export function addUnderside(mason, quality) {
  mason.begin("underside");
  const { random } = mason;
  // The lip: a broken row of pale stones just under the milk.
  let along = LIP.fromX - 2;
  while (along < LIP.toX + 2) {
    const wide = 3 + random() * 8;
    mason.block({ x: along + wide / 2, y: -5 - random() * 4.5, z: LIP.z - 5.2, wide: wide * 1.004, tall: 1, deep: 9, looseness: 0.02, isBare: true }, DARK_STONE);
    const deep = 4 + random() * 4.6;
    mason.block({ x: along + wide / 2, y: MILK_LEVEL - 0.45 - deep, z: LIP.z - 5 + random() * 0.8, wide: wide * 1.004, tall: deep, deep: 9.4, wear: 0.3, knocks: 2, looseness: 0.006, isBare: true }, WORN);
    along += wide;
  }
  // The rough dark ceiling.
  mason.sheet({ columns: countFor(quality, 46, 30, 14), rows: countFor(quality, 9, 6, 3), isLevel: true, top: 0, foot: -400 }, lookOf({ picture: BEDDED, tint: [0.2, 0.18, 0.15], shade: 0 }), function ceiling(share, up) {
    const pointX = LIP.fromX - 3 + share * (LIP.toX - LIP.fromX + 6);
    const pointZ = HOLLOW_Z - 1 + up * (LIP.z - HOLLOW_Z - 3);
    return [pointX, -5.4 - 6.5 * fractalNoise(pointX * 0.09 + 30, pointZ * 0.13 + 30, SEED, 3) - 2 * Math.sin(up * Math.PI), pointZ];
  });
  // Plates and beams that stick out of it.
  for (let index = 0; index < countFor(quality, 115, 28, 3); index += 1) {
    const pointX = LIP.fromX + random() * (LIP.toX - LIP.fromX);
    const pointZ = HOLLOW_Z + 1 + random() * 16;
    let look = DARK_WORKS;
    if (random() < 0.4) {
      look = WORKS;
    }
    if (random() < 0.2) {
      look = DARK_STONE;
    }
    const tall = 1 + random() * random() * 7;
    mason.block({ x: pointX, y: -8.4 - tall * 0.7, z: pointZ, wide: 1 + random() * 6, tall, deep: 0.8 + random() * 4, tilt: (random() - 0.5) * 0.2, lean: (random() - 0.5) * 0.16, looseness: 0.03, isBare: true }, look);
  }
  // Ragged boards of dark bark that jut out sideways (picture 08).
  const board = lookOf({ picture: BEDDED, tint: [0.13, 0.11, 0.09], shade: 0 });
  for (let index = 0; index < countFor(quality, 26, 11, 5); index += 1) {
    const pointX = LIP.fromX + 6 + random() * (LIP.toX - LIP.fromX - 10);
    mason.block({ x: pointX, y: -9 - random() * 3, z: LIP.z - 15 + random() * 6, wide: 5 + random() * 8, tall: 0.5 + random() * 0.6, deep: 4 + random() * 5, turn: random() * FULL_TURN, tilt: (random() - 0.5) * 0.5, lean: (random() - 0.5) * 0.4, knocks: 6, looseness: 0.1, isBare: true }, board);
  }
  // Thick pointed roots, bent as if they had grown round something.
  const root = lookOf({ picture: BEDDED, tint: [0.15, 0.13, 0.12], shade: 0 });
  for (let index = 0; index < countFor(quality, 36, 20, 7); index += 1) {
    const pointX = LIP.fromX + 3 + random() * (LIP.toX - LIP.fromX - 6);
    const pointZ = HOLLOW_Z + 4 + random() * 15;
    const long = 4 + random() * random() * 17;
    const swingX = (random() - 0.5) * long * 0.7;
    const swingZ = (random() - 0.4) * long * 0.4;
    mason.limb([
      [pointX, -6, pointZ], [pointX + swingX * 0.5, -8.4 - long * 0.2, pointZ + swingZ * 0.4], [pointX + swingX * 0.86, -8.4 - long * 0.5, pointZ + swingZ * 0.7],
      [pointX + swingX, -8.4 - long * 0.78, pointZ + swingZ * 0.94], [pointX + swingX * 0.9, -8.4 - long, pointZ + swingZ],
    ], 0.24 + long * 0.045 * (0.5 + random()), 0.02, countFor(quality, 7, 5, 4), root);
  }
  // The hanging drums: round stones on one another, with narrow necks between.
  for (const [pointX, pointZ, scale, low] of [[-22, 39, 1, -36], [7, 35, 0.8, -29], [-54, 40, 0.72, -25]]) {
    // [from, to, how thick].
    for (const [from, to, radius] of [[-7, -14, 2], [-14, -15.2, 1.5], [-15.2, -23.6, 2.45], [-23.6, -26.4, 1.75], [-26.4, -28, 2.4], [-28, -30, 1.8], [-30, -36, 2.5]]) {
      const top = -7 + (from + 7) * (low + 7) / -29;
      const foot = -7 + (to + 7) * (low + 7) / -29;
      const columns = countFor(quality, 22, 11, 8);
      const wide = radius * scale;
      mason.sheet({ columns, rows: 1, isClosed: true, inside: [pointX, (top + foot) / 2, pointZ], top: 40, foot: -400 }, WORN, function side(share, up) {
        const angle = share * FULL_TURN;
        return [pointX + Math.cos(angle) * wide, foot + (top - foot) * up, pointZ + Math.sin(angle) * wide];
      });
      mason.sheet({ columns, rows: 1, isClosed: true, isLevel: true, inside: [pointX, 900, pointZ], top: 40, foot: -400 }, DARK_STONE, function under(share, up) {
        const angle = share * FULL_TURN;
        return [pointX + Math.cos(angle) * wide * up, foot, pointZ + Math.sin(angle) * wide * up];
      });
    }
  }
  // Lumps of blocks that hang below, let go by the rest (picture 08).
  for (const [pointX, pointY, pointZ] of [[-62, -21, 66], [-37, -24, 44]]) {
    for (let piece = 0; piece < 5; piece += 1) {
      mason.block({ x: pointX + (random() - 0.5) * 5, y: pointY + (random() - 0.5) * 5, z: pointZ + (random() - 0.5) * 4, wide: 2.4 + random() * 3, tall: 1.8 + random() * 2.4, deep: 2 + random() * 2.4, wear: 0.24, knocks: 4 }, anyStone(random));
    }
  }
  // Small blue lamps deep under it.
  for (let index = 0; index < 10; index += 1) {
    mason.block({ x: LIP.fromX + 8 + random() * 84, y: -10 - random() * 2, z: HOLLOW_Z + 3 + random() * 9, wide: 0.14, tall: 0.14 + random() * 0.4, deep: 0.14, isBare: true }, BLUE_LAMP);
  }
  // Plates in the cliff under the lip.
  mason.moveTo(-26, 0, HOLLOW_Z - 0.6, 0);
  panelWall(mason, {
    left: -46, right: 48, low: -20, high: -5, depth: 1.6, thick: 2.4, size: countFor(quality, 4.4, 7, 14),
    isOut(pointX, pointY) {
      return pointY < -9 - 9 * fractalNoise(pointX * 0.1 + 50, 4, SEED + 5, 2);
    },
  }, lookOf({ picture: PANELS, tint: [0.55, 0.52, 0.42], shade: 0 }));
  mason.moveTo(0, 0, 0, 0);
}

// The stones that stand on the lip and part the fall (pictures 05 and 13), and
// the low slabs along the north rim.
export function addLipStones(mason, quality) {
  mason.begin("lip");
  const { random } = mason;
  for (const [pointX, tall, wide] of [[-69, 2.4, 4.6], [-65.4, 3.4, 3.8], [-39.6, 1.4, 4.4], [-35.2, 5.2, 5], [-30.4, 6, 5.6], [-26, 2.8, 4.4], [-9.4, 0.9, 5.4], [-4.4, 1.4, 3.6], [22.4, 4, 4.4]]) {
    // They go down until the fall, which swings outward, has covered them.
    let foot = -26 - random() * 12;
    let forward = 0.4;
    if (tall < 2) {
      // Low ones only part the milk on top.
      foot = -4;
      forward = -2.6;
    } else if (pointX > 0) {
      // This one stands against the cliff, all the way down.
      foot = CLIFF_FOOT;
      forward = 1;
    }
    while (foot < tall - 0.3) {
      const high = Math.min(tall - foot, 3 + random() * 7 - Math.min(0, foot + 30) * 0.3);
      mason.block({ x: pointX + (random() - 0.5) * 1.1, y: foot, z: LIP.z + forward + (random() - 0.5) * 0.3, wide: wide * (0.8 + random() * 0.36), tall: high, deep: 4.6 + random() * 0.6, turn: (random() - 0.5) * 0.05, wear: 0.26, knocks: 4 }, anyStone(random));
      foot += high * 0.98;
    }
    if (tall > 3) {
      for (let piece = 0; piece < 3; piece += 1) {
        mason.block({ x: pointX + (random() - 0.5) * wide * 1.4, y: -1, z: LIP.z - 3 - random() * 4, wide: 2 + random() * 3, tall: 1.8 + random() * tall * 0.7, deep: 2 + random() * 2, wear: 0.2, knocks: 4 }, anyStone(random));
      }
    }
  }
  // The broken piles that stand up out of the cloud in front of the fall, by the
  // middle stones (F03 and picture 13) and by the west end: columns of blocks,
  // each of its own height, that lean on one another. How far down they go is a
  // guess.
  for (const [middleX, columns, spread] of [[-31.6, countFor(quality, 9, 5, 3), 7.4], [-66, countFor(quality, 4, 3, 2), 3.6]]) {
    for (let number = 0; number < columns; number += 1) {
      const aside = (number + 0.5) / columns * 2 - 1;
      const pointX = middleX + aside * spread + (random() - 0.5) * 1.4;
      const pointZ = LIP.z + 3.4 + (number % 2) * 1.9 + random() * 0.9;
      const wide = 3 + random() * 2.2;
      const top = 1.8 - Math.abs(aside) * 5 - random() * 6;
      let foot = CLIFF_FOOT;
      let long = 26 + random() * 14;
      while (foot < top - 0.4) {
        const high = Math.min(long, top - foot);
        mason.block({
          x: pointX + (random() - 0.5) * 0.9, y: foot, z: pointZ + (random() - 0.5) * 0.9, wide: wide * (0.8 + random() * 0.4), tall: high * 1.01, deep: 3.6 + random() * 1.6, turn: (random() - 0.5) * 0.09, wear: 0.24, knocks: 4, looseness: 0.012,
        }, anyStone(random));
        foot += high;
        long = 3 + random() * 7;
      }
    }
  }
  // North: a low broken kerb, with gaps in it (pictures 04 and 06).
  let along = -72;
  while (along < 56) {
    const wide = 3 + random() * 9;
    if (random() < 0.8) {
      mason.block({ x: along + wide / 2, y: -2, z: -129.6 + random() * 2.4, wide, tall: 2.6 + random() * random() * 5, deep: 3 + random() * 3, turn: (random() - 0.5) * 0.06, wear: 0.24, knocks: 3 }, anyStone(random));
    }
    along += wide + random() * 1.4;
  }
  for (let index = 0; index < countFor(quality, 50, 24, 2); index += 1) {
    mason.block({ x: -66 + random() * 100, y: -0.9, z: -126 + random() * 22, wide: 1.4 + random() * 7, tall: 1 + random() * 1.2, deep: 1 + random() * 2.4, turn: (random() - 0.5) * 0.4, wear: 0.16, knocks: 3 }, anyStone(random));
  }
  // The drowned wall left of the tower (picture 06).
  for (const [pointX, wide, tall] of [[-61, 12, 5.2], [-52.6, 5, 8], [-46, 9, 9], [-37.6, 7, 9.6], [-32, 4, 7.4], [-26.6, 7, 2]]) {
    mason.block({ x: pointX, y: -1, z: -98 + random() * 1.4, wide, tall: tall * 0.55 + 1, deep: 6, wear: 0.3, knocks: 3 }, WORN);
    mason.block({ x: pointX + 0.4, y: tall * 0.55 - 0.05, z: -97.6 + random(), wide: wide * 0.94, tall: tall * 0.45, deep: 5.4, wear: 0.36, knocks: 5 }, anyStone(random));
  }
}

/* ------------------------------------------------------------------ */
/* Falling milk                                                         */
/* ------------------------------------------------------------------ */

// All the falls as one geometry with its `flow` (see makeMilkMaterial).
export function makeFalls(THREE, quality, extraFalls) {
  const positions = [];
  const flows = [];
  const indices = [];
  // One sheet of milk. `placeAt(share, down)` gives [x, y, z, metres down along
  // it, how solid, how white].
  function pour(columns, rows, wide, placeAt) {
    const first = positions.length / 3;
    for (let row = 0; row <= rows; row += 1) {
      for (let column = 0; column <= columns; column += 1) {
        const place = placeAt(column / columns, row / rows);
        positions.push(place[0], place[1], place[2]);
        flows.push(column / columns * wide + first * 0.37, place[3], place[4], place[5]);
        if (row < rows && column < columns) {
          const here = first + row * (columns + 1) + column;
          indices.push(here, here + columns + 1, here + 1, here + 1, here + columns + 1, here + columns + 2);
        }
      }
    }
  }
  const wide = LIP.toX - LIP.fromX;
  pour(countFor(quality, 66, 34, 14), countFor(quality, 16, 11, 6), wide, function overLip(share, down) {
    const pointX = LIP.fromX + share * wide;
    const bulge = fractalNoise(pointX * 0.14 + 7, 3, SEED + 60, 2) - 0.5;
    // Level at first, then round the lip and down.
    const bend = Math.min(1, down / 0.22);
    const fallen = Math.max(0, (down - 0.22) / 0.78);
    const drop = 1.5 * (1 - Math.cos(bend * Math.PI / 2)) + fallen * 56;
    const out = 2.6 * Math.sin(bend * Math.PI / 2) + Math.sqrt(fallen) * 2.4;
    const solid = 1.12 - 0.72 * smoothStep(0.02, 1, fallen) + bulge * 0.5 * smoothStep(0, 0.3, fallen);
    return [pointX, MILK_LEVEL - drop + bulge * 0.12 * bend, LIP.z - 1.6 + out + bulge * 1.6 * bend, drop, solid, Math.min(1, 0.15 * bend + smoothStep(0, 0.1, fallen) * 0.85)];
  });
  for (const fall of extraFalls) {
    // Finer threads than in the great fall.
    pour(countFor(quality, 6, 4, 2), 8, fall.wide * 3.4, function strand(share, down) {
      const aside = (share - 0.5) * fall.wide * (1 - down * fall.narrow);
      const foot = fall.top + (fall.foot - fall.top) * down;
      return [
        fall.x + Math.cos(fall.turn) * aside, foot, fall.z - Math.sin(fall.turn) * aside + Math.sin(down * 1.5) * fall.out, down * (fall.top - fall.foot),
        fall.solid * (1 - down * fall.thins) * (0.45 + 0.55 * Math.sin(Math.PI * share)) * (0.5 + 0.5 * smoothStep(0, 0.16, down)), 1,
      ];
    });
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("flow", new THREE.BufferAttribute(new Float32Array(flows), 4));
  geometry.setIndex(indices);
  return geometry;
}

/* ------------------------------------------------------------------ */
/* Far out                                                              */
/* ------------------------------------------------------------------ */

// Flat-topped cliffs that stand out of the clouds all round, in groups, pale
// with rust on their tops (pictures 03 and 04).
export function addFarCliffs(mason, quality) {
  mason.begin("far");
  const { random } = mason;
  const look = lookOf({ tint: [0.86, 0.9, 0.86], moss: 0.62, mossColour: 1, shade: 0 });
  const groups = [
    [-250, -190, 1], [-150, -330, 1.3], [40, -330, 1.1], [190, -360, 1.5], [330, -180, 1.2], [370, 60, 1.4], [260, 230, 1], [60, 340, 1.3], [-140, 300, 1.2], [-300, 150, 1.4], [-370, -20, 1.2], [-540, -340, 2], [90, -640, 2.2],
    [610, -330, 2.1], [560, 420, 2], [-260, 640, 2.1], [-640, 190, 2],
  ];
  for (const [middleX, middleZ, scale] of groups) {
    const pieces = countFor(quality, 7, 4, 2);
    const way = random() * FULL_TURN;
    const level = -26 + random() * 24;
    for (let piece = 0; piece < pieces; piece += 1) {
      const along = (piece / pieces - 0.5) * 130 * scale + (random() - 0.5) * 20;
      const aside = (random() - 0.5) * 46 * scale;
      const top = level + (random() - 0.5) * 17 * scale - Math.abs(aside) * 0.12;
      const wide = (26 + random() * 46) * scale;
      const deep = (22 + random() * 34) * scale;
      const pointX = middleX + Math.cos(way) * along - Math.sin(way) * aside;
      const pointZ = middleZ + Math.sin(way) * along + Math.cos(way) * aside;
      const number = pieces * middleX + piece * 11;
      mason.moveTo(pointX, 0, pointZ, -way + (random() - 0.5) * 0.3);
      mason.drum({
        x: 0, z: 0, columns: countFor(quality, 12, 9, 6), rows: 1,
        footAt() {
          return -90;
        },
        topAt(angle) {
          return top + (fractalNoise(Math.cos(angle) * 2 + number * 0.01 + 40, Math.sin(angle) * 2 + 40 + piece, SEED + 90, 2) - 0.5) * 9 * scale;
        },
        radiusAt(angle, up) {
          // Four-sided at heart, with corners broken off by the noise.
          const square = Math.pow(Math.pow(Math.abs(Math.cos(angle) / wide), 5) + Math.pow(Math.abs(Math.sin(angle) / deep), 5), -0.2) * 0.5;
          return square * (0.62 + 0.76 * fractalNoise(Math.cos(angle) * 2.6 + piece * 5 + 30, Math.sin(angle) * 2.6 + 30, SEED + 91 + pieces, 2)) * (1.05 - up * 0.05);
        },
        cap: { rows: countFor(quality, 2, 1, 1), look, middle: top + (random() - 0.3) * 5 * scale, sag: -0.6 * scale, rough: 3.6 * scale },
      }, look);
    }
  }
  mason.moveTo(0, 0, 0, 0);
}

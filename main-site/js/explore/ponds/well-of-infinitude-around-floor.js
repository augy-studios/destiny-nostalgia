// Explore: the Vex floor of the Well of Infinitude and all that stands on it (see
// well-of-infinitude-around.js): the platform at the milk with its curved bases and
// heaps of blocks, the tall wall with the gateway, and the hall behind it with its
// machines.

import { seededRandom } from "../../fishing/fish-models.js";
import { KIND } from "./well-of-infinitude-around-look.js";
import { FLOORS, GATE } from "./well-of-infinitude-around-plan.js";
import { like } from "./sunken-lair-around-shapes.js";
import { PLATES, battlement, clad, finest, plateOn, shadeOf, vexBlock } from "./well-of-infinitude-around-vex.js";

const DECK = { kind: KIND.floor, a: 0.4, b: 0, c: 0, tint: [1, 1, 1], ao: 1 };
const BRONZE = { kind: KIND.bronze, a: 0.5, b: 0, c: 0, tint: [1, 1, 1], ao: 1 };
const PIPES = { kind: KIND.pipe, a: 0.5, b: 0.6, c: 0, tint: [1.05, 1, 0.95], ao: 1 };
const GLOW = { kind: KIND.glow, a: 0.2, b: 0, c: 0, tint: [1, 1.05, 0.95], ao: 1 };

/* ------------------------------------------------------------------ */
/* The floor                                                            */
/* ------------------------------------------------------------------ */

// One flat part of it, `top` metres up, covered with plates.
function buildDeck(works, [left, right, far, near], top, seed, { smallest = 3.2, deepest = 0.08, foot = -2.4 } = {}) {
  const random = seededRandom(seed * 71);
  const [wide, deep] = [right - left, near - far];
  const under = like(DECK, { tint: [0.6, 0.6, 0.6], a: 0 });
  const face = { at: [left, top, near], right: [1, 0, 0], up: [0, 0, -1], out: [0, 1, 0], shift: seed * 4.3 };
  works.face([[left, top, near], [right, top, near], [right, top, far], [left, top, far]], under, [[0, 0], [wide, 0], [wide, deep], [0, deep]]);
  const sides = [
    [[left, near], [right, near]], [[right, near], [right, far]], [[right, far], [left, far]], [[left, far], [left, near]],
  ];
  const plates = like(PLATES, { a: 0.04, tint: [0.8, 0.8, 0.78] });
  for (const [from, to] of sides) {
    works.face([[from[0], foot, from[1]], [to[0], foot, to[1]], [to[0], top, to[1]], [from[0], top, from[1]]], plates);
  }
  clad(works, face, wide, deep, random, DECK, {
    smallest: smallest * [1.6, 1.15, 1][works.detail], deepest, bare: 0.045,
    lookFor: () => {
      let shines = 0;
      if (random() < 0.13) {
        shines = 0.5;
      }
      return { a: random(), c: shines, tint: shadeOf(random, DECK.tint, 0.13) };
    },
  });
}

// Long strips and loose plates that lie on it, in the area [left, right, far, near].
function scatterStrips(works, [left, right, far, near], count, seed, top = 0) {
  const random = seededRandom(seed * 37);
  for (let index = 0; index < count; index += 1) {
    const x = left + (right - left) * random();
    const z = far + (near - far) * random();
    if (Math.abs(x) < 2.2 && z < 2) {
      continue;
    }
    const long = 1.6 + 6.4 * random() * random();
    let size = [long, 0.09 + 0.17 * random(), 0.35 + 0.9 * random()];
    if (random() < 0.5) {
      size = [size[2], size[1], size[0]];
    }
    const look = like(DECK, { tint: shadeOf(random, [0.95, 0.95, 0.95], 0.5), a: random() });
    works.at([x, top + 0.04, z], 0, () => {
      works.block(size, look, { bevel: 0.03 });
      if (random() < 0.3) {
        works.at([size[0] * 0.1, size[1], 0], 0, () => {
          works.block([size[0] * 0.5, 0.08, size[2] * 0.6], look, { bevel: 0.02 });
        });
      }
    });
  }
}

/* ------------------------------------------------------------------ */
/* Curved bases                                                         */
/* ------------------------------------------------------------------ */

// A block whose four sides sweep out into the floor like a skate ramp. `half` is
// [half its width, half its depth] at the top, `sweep` how far its foot runs out.
export function curvedBase(works, at, yaw, half, high, sweep, look = BRONZE) {
  const steps = [5, 8, 12][works.detail];
  const profile = [];
  for (let step = 0; step <= steps; step += 1) {
    const turn = (step / steps) * Math.PI * 0.5;
    profile.push([sweep * (1 - Math.sin(turn)), Math.min(high * 0.72, sweep) * (1 - Math.cos(turn)), Math.sin(turn), Math.cos(turn)]);
  }
  profile.push([0, high, 1, 0]);
  works.at(at, yaw, () => {
    const sides = [[1, 0, 0, 1], [0, -1, 1, 0], [-1, 0, 0, -1], [0, 1, -1, 0]];
    for (const [rightX, rightZ, outX, outZ] of sides) {
      const halfAlong = Math.abs(rightX) * half[0] + Math.abs(rightZ) * half[1];
      const halfOut = Math.abs(outX) * half[0] + Math.abs(outZ) * half[1];
      let along = 0;
      const rows = profile.map(([out, up, faceOut, faceUp], row) => {
        if (row > 0) {
          along += Math.hypot(out - profile[row - 1][0], up - profile[row - 1][1]);
        }
        const own = like(look, { ao: 0.62 + 0.38 * Math.min(1, up / 1.2 + out * 0.4) });
        return [-1, 1].map((side) => {
          const reach = side * (halfAlong + out);
          return works.corner([rightX * reach + outX * (halfOut + out), up, rightZ * reach + outZ * (halfOut + out)], [outX * faceOut, faceUp, outZ * faceOut], reach, along, own);
        });
      });
      for (let row = 0; row < rows.length - 1; row += 1) {
        works.triangle(rows[row][0], rows[row][1], rows[row + 1][1]);
        works.triangle(rows[row][0], rows[row + 1][1], rows[row + 1][0]);
      }
    }
    // A rim of thin metal and the flat top.
    works.at([0, high - 0.02, 0], 0, () => {
      works.block([half[0] * 2 + 0.24, 0.17, half[1] * 2 + 0.24], like(PIPES, { tint: [0.95, 1, 0.85], b: 0 }), { bevel: 0.04 });
    });
  });
}

// A base with a heap of blocks on it: [x, z, half wide, half deep, high, how high the
// blocks are, how far it sweeps out, floor].
const BASES = [
  [-14.8, 11.5, 4.4, 3.2, 3.3, 3.3, 2.7, 0], [15.4, 10, 4.2, 3.6, 3.3, 3.5, 2.7, 0],
  [-17.6, -4.1, 5.6, 2.1, 2.6, 2.9, 2.2, 0], [17.8, -4.7, 5.2, 2.1, 2.6, 3.6, 2.2, 0],
  [-34.5, 2.4, 4.6, 3.4, 3, 3.9, 2.5, 0], [-36, 19, 3.4, 2.6, 1.9, 2.4, 1.7, 0.32],
  [-10.8, 28.4, 6, 1.1, 2.4, 1.2, 1.9, 0], [11.4, 28.2, 6.4, 1.1, 2.6, 1.1, 1.9, 0],
];

function buildBases(works) {
  BASES.forEach(([x, z, halfX, halfZ, high, blocks, sweep, floor], index) => {
    works.into(binOf(x, z));
    curvedBase(works, [x, floor, z], 0, [halfX, halfZ], high, sweep);
    works.at([x, floor + high + 0.1, z], 0, () => {
      let rows = 2;
      if (halfZ < 1.5) {
        rows = 1;
      }
      battlement(works, halfX * 1.86, halfZ * 1.8, blocks * 0.34, blocks, index + 5, like(PLATES, { a: 0.07, c: 0.02, tint: [0.98, 0.95, 0.92] }), { columns: Math.round(halfX * 1.05), rows, smallest: 0.62 });
    });
  });
}

// The bin for a place on the platform or in the hall.
function binOf(x, z) {
  if (z > 40) {
    return "hall";
  }
  if (x < 0) {
    return "deck-left";
  }
  return "deck-right";
}

/* ------------------------------------------------------------------ */
/* The tall wall                                                        */
/* ------------------------------------------------------------------ */

// Its towers: [least x, most x, least z, most z, how high].
const TOWERS = [
  [-9.2, -GATE.wide / 2, 31.2, 38, 17.5], [-16.2, -9.4, 30.4, 37.4, 20.5], [-24, -16.4, 32, 38.4, 15], [-33, -24.2, 30.8, 38, 18.6], [-41, -33.2, 32.2, 38, 12.6], [-49, -41.2, 31.4, 39, 16.2],
  [GATE.wide / 2, 9.4, 31.2, 38, 19.4], [9.6, 16, 30.2, 37.6, 15.2], [16.2, 22.4, 31.8, 38.2, 21], [22.6, 28, 30.6, 37.4, 11.6],
  // On the far side of the inlet.
  [38, 43.4, 33, 40, 17.4], [43.6, 50, 31.4, 38, 12.8],
];

// A tower: a tall block, set back once or twice, with lines of light at its foot and
// broad golden plates on it.
function buildTower(works, [left, right, far, near, high], seed, { sides = ["front", "back", "right", "left", "top"], golden = 0.07, foot = 0 } = {}) {
  const random = seededRandom(seed * 83);
  const [wide, deep] = [right - left, near - far];
  const [x, z] = [(left + right) / 2, (far + near) / 2];
  const look = like(PLATES, { a: 0.4, tint: shadeOf(random, [1, 0.98, 0.95], 0.2) });
  const lookFor = (along, up) => {
    const own = { a: 0.34 + 0.2 * random(), tint: shadeOf(random, [0.92, 0.92, 0.88], 0.12) };
    if (up + base + foot < 5 && random() < 0.42) {
      own.c = 0.3;
    }
    if (up + base > 5 && random() < golden) {
      own.b = 0.12 + 0.3 * random();
    }
    return own;
  };
  const smallest = finest(works, 4);
  let base = 0;
  let up = 0;
  const parts = [0.66 + 0.1 * random(), 0.2, 0.14];
  parts.forEach((part, index) => {
    const tall = high * part;
    const shrink = 1 - index * (0.16 + 0.1 * random());
    works.at([x + (random() - 0.5) * wide * 0.16 * index, foot + up, z + (random() - 0.5) * deep * 0.16 * index], 0, () => {
      vexBlock(works, [wide * shrink, tall + 0.02, deep * shrink], seed * 3 + index, look, { sides, smallest, deepest: 0.42, bare: 0.04, dressing: 0.75, lookFor });
    });
    up += tall;
    base = up;
  });
  // Posts and smaller blocks on its top.
  works.at([x, foot + up, z], 0, () => {
    battlement(works, wide * 0.6, deep * 0.6, 0.5, 2.6, seed + 40, look, { columns: 3, rows: 2, smallest: 0.8 });
  });
}

// Long golden plates, one over the other, as on the wall beside the gateway.
function goldPlates(works, at, yaw, wide, count) {
  works.at(at, yaw, () => {
    for (let index = 0; index < count; index += 1) {
      const face = { at: [-wide / 2, index * 3.3, 0], right: [1, 0, 0], up: [0, 1, 0], out: [0, 0, 1], shift: index * 7 };
      plateOn(works, face, [[0, 0], [wide, 0], [wide, 1.35], [0, 1.35]], 0.42, like(PLATES, { a: 0.14, b: 0.85, tint: [1, 0.95, 0.88] }));
    }
  });
}

// The torn dish on top of the wall: a curved sheet on a mast.
function buildDish(works, at, yaw, size) {
  works.at(at, yaw, () => {
    works.pole([0, 0, 0], [0.4, size * 0.62, 0], 0.26, 0.16, 7, PIPES);
    works.pole([-size * 0.25, 0, 0.4], [-size * 0.2, size * 0.5, 0.1], 0.12, 0.09, 5, PIPES);
    const [columns, rows] = [[8, 5], [12, 7], [18, 10]][works.detail];
    works.skin(columns, rows, (column, row) => {
      const along = column / columns - 0.5;
      const back = row / rows - 0.5;
      return [along * size * (1.1 - 0.3 * back), size * (0.62 + 0.5 * along * along + 0.42 * back * back - 0.25 * along), back * size * 0.75];
    }, () => {
      return { kind: KIND.sail, a: 1, b: 0, c: 0, tint: [0.85, 0.85, 0.85], ao: 0.9 };
    }, { isTurned: true, spotAt: (column, row) => {
      return [column / columns, row / rows];
    } });
    works.tube([[-size * 0.52, size * 0.88, -size * 0.3], [-size * 0.1, size * 0.68, -size * 0.36], [size * 0.5, size * 0.74, -size * 0.3]], 0.09, 5, PIPES);
  });
}

export function buildTallWall(works) {
  TOWERS.forEach((tower, index) => {
    works.into("wall");
    let foot = 0;
    if (tower[0] < -33 || tower[1] > 30) {
      foot = -2;
    }
    buildTower(works, tower, index + 1, { foot });
  });
  works.into("wall");
  // Both sides of the wall have golden plates beside the gateway.
  goldPlates(works, [-12.8, 8.6, 30.4], Math.PI, 6, 3);
  goldPlates(works, [6, 9.4, 38], 0, 5.4, 2);
  goldPlates(works, [19.3, 10.2, 31.8], Math.PI, 5.2, 2);
  goldPlates(works, [-20, 7.6, 38.4], 0, 6.2, 2);
  buildDish(works, [-6, 20.5, 35], 0.5, 9);
  buildDish(works, [24.6, 13.6, 34], -0.7, 5.5);
  // A step on both sides of the gateway, with thin lights along it.
  for (const side of [-1, 1]) {
    works.at([side * (GATE.wide / 2 - 0.3), 0, 34.6], 0, () => {
      works.block([0.7, 0.42, 6.6], like(DECK, { tint: [0.8, 0.8, 0.8] }), { bevel: 0.05 });
      works.at([0, 0.42, 0], 0, () => {
        works.block([0.12, 0.05, 5.2], like(GLOW, { a: 0.07 }), { bevel: 0.01 });
      });
    });
  }
}

/* ------------------------------------------------------------------ */
/* The hall                                                             */
/* ------------------------------------------------------------------ */

// A machine: a tall upright case with a long shape like a keyhole cut into it, a
// golden plate behind that and pipes on both sides.
function buildMachine(works, at, yaw, high, seed) {
  const random = seededRandom(seed * 53);
  works.at(at, yaw, () => {
    const look = like(PLATES, { a: 0.12, tint: shadeOf(random, [0.92, 0.9, 0.86], 0.2) });
    const lookFor = () => {
      return { a: 0.2, b: 0.35 * random(), c: 0.05 };
    };
    works.at([-2.3, 0, 0], 0, () => {
      vexBlock(works, [1.5, high, 3.4], seed + 11, look, { smallest: finest(works, 1.45), deepest: 0.3, bare: 0.03, spread: 0.12, dressing: 0.4, lookFor });
    });
    works.at([2.3, 0, 0], 0, () => {
      vexBlock(works, [1.5, high * 0.96, 3.4], seed + 12, look, { smallest: finest(works, 1.45), deepest: 0.3, bare: 0.03, spread: 0.12, dressing: 0.4, lookFor });
    });
    works.at([0, 0, -0.9], 0, () => {
      vexBlock(works, [3.4, high * 0.98, 1.6], seed + 13, like(look, { tint: [0.6, 0.58, 0.55] }), { sides: ["back", "top"], smallest: finest(works, 1), deepest: 0.3 });
    });
    works.at([0, high * 0.86, 0.1], 0, () => {
      vexBlock(works, [3.3, high * 0.14, 3], seed + 14, look, { smallest: finest(works, 1.6), deepest: 0.3, bare: 0.03, spread: 0.12 });
    });
    works.at([0, 0, 0.1], 0, () => {
      vexBlock(works, [3.3, high * 0.13, 3.2], seed + 15, look, { smallest: finest(works, 1.6), deepest: 0.3, bare: 0.03, spread: 0.12 });
    });
    // The shape itself: a round head on a long body, in dark green metal, with a
    // broad golden plate down each side.
    const dark = { kind: KIND.pipe, a: 0.1, b: 0, c: 0, tint: [0.62, 0.72, 0.62], ao: 0.85 };
    works.at([0, high * 0.13, 0.12], 0, () => {
      works.lathe([[0.95, 0], [1.02, 0.4], [0.72, high * 0.2], [0.72, high * 0.42], [1.15, high * 0.5], [1.18, high * 0.58], [0.8, high * 0.68], [0.05, high * 0.7]], 14, dark, { squash: [1, 0.5] });
    });
    for (const side of [-1, 1]) {
      const face = { at: [side * 1.12 - 0.42, high * 0.15, 0.2], right: [1, 0, 0], up: [0, 1, 0], out: [0, 0, 1], shift: side * 3 };
      plateOn(works, face, [[0, 0], [0.84, 0], [0.84, high * 0.66], [0, high * 0.6]], 0.35, like(PLATES, { a: 0.1, b: 0.95, tint: [1.1, 1.05, 0.95] }));
      // A tall pipe down its front.
      works.pole([side * 3.3, 0, 1.4], [side * 3.3, high * 1.08, 1.4], 0.24, 0.24, 9, PIPES);
      works.pole([side * 3.9, 0, 0.9], [side * 3.9, high * 0.92, 0.9], 0.13, 0.13, 7, PIPES);
      for (let clamp = 1; clamp < 5; clamp += 1) {
        works.at([side * 3.3, high * 0.2 * clamp, 1.35], 0, () => {
          works.block([0.8, 0.3, 0.8], like(PLATES, { a: 0.02, tint: [0.7, 0.68, 0.64] }), { bevel: 0.05 });
        });
      }
    }
  });
}

// A tall curved fin with thin lights down its edge, as they stand at the inlet.
function buildFin(works, at, yaw, high, lean) {
  const rows = [6, 9, 14][works.detail];
  const shape = [[-0.5, -1.5], [0.5, -1.5], [0.42, 1.5], [-0.42, 1.5]];
  works.at(at, yaw, () => {
    const placeAt = (corner, row) => {
      const share = row / rows;
      const narrow = 1 - 0.62 * share * share;
      const [x, z] = shape[(corner + 4) % 4];
      return [x * narrow, high * share, z * narrow - lean * Math.sin(share * Math.PI * 0.62) + lean * share * share * 1.5];
    };
    for (let row = 0; row < rows; row += 1) {
      for (let corner = 0; corner < 4; corner += 1) {
        works.face([placeAt(corner + 1, row), placeAt(corner, row), placeAt(corner, row + 1), placeAt(corner + 1, row + 1)], like(PLATES, { a: 0.1, tint: [0.62, 0.58, 0.54] }), [[corner * 3 + 3, (row / rows) * high], [corner * 3, (row / rows) * high], [corner * 3, ((row + 1) / rows) * high], [corner * 3 + 3, ((row + 1) / rows) * high]]);
      }
      if (row > 0) {
        const [one, two] = [placeAt(2, row), placeAt(2, row + 0.8)];
        works.pole([0, one[1], one[2] + 0.03], [0, two[1], two[2] + 0.03], 0.016, 0.016, 4, like(GLOW, { a: 0.07 }));
      }
    }
    works.face([placeAt(1, rows), placeAt(0, rows), placeAt(3, rows), placeAt(2, rows)], like(PLATES, { a: 0.05, tint: [0.6, 0.6, 0.6] }));
    works.at([0, 0, 0], 0, () => {
      works.block([2.2, 1.7, 4.4], like(PLATES, { a: 0.05, tint: [0.75, 0.72, 0.68] }), { bevel: 0.12 });
    });
  });
}

// The blocks round the hall: [least x, most x, least z, most z, how high].
const HALL_BLOCKS = [
  [-34, -28.4, 39.4, 47, 14], [-35, -28.8, 47.2, 54, 19], [-34, -28.2, 60.2, 67, 16.5], [-33, -27.6, 67.2, 74, 11], [-27, -20, 73, 79.6, 14.5], [-19.6, -13, 75.4, 82, 9.4],
  [25.6, 31, 45, 52, 9.6], [26, 32, 58, 65, 15.4], [24.4, 31, 65.2, 72, 19], [18.6, 25.6, 72.4, 79, 12.4], [11.8, 18.4, 74, 81, 17.4],
];

// Gaps low in a block of the hall that let white light through, on the sides that
// look into the hall.
function litGaps(works, [left, right, far, near], seed) {
  const random = seededRandom(seed * 47);
  const faces = [];
  if (left > 0) {
    faces.push({ at: [left, 0, far], right: [0, 0, 1], up: [0, 1, 0], out: [-1, 0, 0], shift: seed * 3, wide: near - far });
  } else if (right < -20) {
    faces.push({ at: [right, 0, near], right: [0, 0, -1], up: [0, 1, 0], out: [1, 0, 0], shift: seed * 3, wide: near - far });
  }
  if (far > 60) {
    faces.push({ at: [right, 0, far], right: [-1, 0, 0], up: [0, 1, 0], out: [0, 0, -1], shift: seed * 5, wide: right - left });
  }
  for (const face of faces) {
    let along = 0.3 + random();
    while (along < face.wide - 1.2) {
      const long = Math.min(face.wide - along - 0.3, 1 + 2.6 * random());
      const foot = 2.7 + 0.5 * Math.floor(random() * 3);
      const seam = { kind: KIND.seam, a: 0.62 + 0.3 * random(), b: 0, c: 0, tint: [1, 1, 1], ao: 1 };
      plateOn(works, face, [[along, foot], [along + long, foot], [along + long, foot + 0.5 + 0.8 * random()], [along, foot + 0.6 + 0.6 * random()]], 0.46, seam, 0.05);
      along += long + 0.3 + 1.6 * random() * random();
    }
  }
}

export function buildHall(works) {
  HALL_BLOCKS.forEach((row, index) => {
    works.into("hall-walls");
    buildTower(works, row, index + 31, { golden: 0.42, foot: -1 });
    litGaps(works, row, index + 3);
  });
  works.into("hall");
  // Machines along the wall and on the left.
  buildMachine(works, [-12.6, 0, 41], 0, 13.5, 3);
  buildMachine(works, [14.4, 0, 41.2], 0, 14.5, 4);
  buildMachine(works, [-26.8, 0, 57], Math.PI / 2, 16.5, 5);
  buildMachine(works, [-8, 0, 77], Math.PI, 12, 6);
  buildMachine(works, [22.8, 0, 55], -Math.PI / 2, 12.5, 7);
  // The curved ledge with the great pipes that lie on it.
  curvedBase(works, [13.4, 0, 65.5], 0, [5.2, 3], 3.6, 2.7);
  for (const [up, back, long] of [[4.6, 1.1, 8.6], [4.6, -0.75, 7.8], [6.1, 0.2, 7.2]]) {
    const middle = 13.4 + (long - 8) * 0.4;
    works.pole([middle - long / 2, up, 65.5 + back], [middle + long / 2, up, 65.5 + back], 0.86, 0.86, 15, like(PIPES, { tint: [1.05, 0.98, 0.9] }));
    for (const end of [-0.42, -0.1, 0.24, 0.46]) {
      works.pole([middle + long * end - 0.14, up, 65.5 + back], [middle + long * end + 0.14, up, 65.5 + back], 0.96, 0.96, 15, like(PIPES, { tint: [0.7, 0.66, 0.6], b: 0 }));
    }
  }
  // A second one on the left, with blocks.
  curvedBase(works, [-17, 0, 65], 0, [3.6, 3.2], 2.8, 2.4);
  works.at([-17, 2.9, 65], 0, () => {
    battlement(works, 6.4, 5.4, 1.2, 4, 77, like(PLATES, { a: 0.07, b: 0.25 }), { columns: 3, rows: 2, smallest: 0.7 });
  });
  // Steps of broken plates in the middle.
  buildDeck(works, [-6.5, 7.5, 50, 59], 0.3, 21, { smallest: 1.8, deepest: 0.16, foot: -0.2 });
  buildDeck(works, [-4, 4.4, 52, 57.4], 0.56, 22, { smallest: 1.5, deepest: 0.12, foot: 0.1 });
  scatterStrips(works, FLOORS.hall, [26, 44, 80][works.detail], 9);
  // The fins stand where the milk comes in beside the wall.
  works.into("wall");
  buildFin(works, [29.6, -1.4, 41], 0.4, 15, 3.2);
  buildFin(works, [30.6, -1.4, 27], 2.7, 11, 2.4);
  buildFin(works, [-31, -1.4, 57], -0.9, 13, 2.8);
}

/* ------------------------------------------------------------------ */
/* All of the platform                                                  */
/* ------------------------------------------------------------------ */

export function buildFloor(works) {
  works.into("deck-left");
  buildDeck(works, FLOORS.left, 0, 1);
  buildDeck(works, [-43, -26, 9.5, 31], 0.32, 4, { foot: -0.4, deepest: 0.12 });
  scatterStrips(works, [-42, -6, -8, 29], [20, 36, 64][works.detail], 3);
  works.into("deck-right");
  buildDeck(works, FLOORS.middle, 0, 2);
  buildDeck(works, FLOORS.right, 0, 3);
  buildDeck(works, [19, 26.4, 14, 30.6], 0.3, 5, { foot: -0.4, deepest: 0.12 });
  scatterStrips(works, [-6, 26, -4, 29], [18, 34, 60][works.detail], 4);
  works.into("hall");
  buildDeck(works, FLOORS.hall, 0, 6, { smallest: 2.8, deepest: 0.13 });
  buildBases(works);
}

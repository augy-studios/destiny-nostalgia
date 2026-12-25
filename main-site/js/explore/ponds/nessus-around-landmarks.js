// Explore: the big things that stand on the Cistern's slab (see
// nessus-around.js): the tower's other sides, the cracked column, the leaning
// pillar, the island, the west walls, the cut drum, the mushroom rocks and the
// terraces with their spheres. Each follows real pictures of the place; what no
// picture shows is said where it is built.

import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";
import { countFor } from "../../fishing/scene-parts.js";
import { BEDDED, EARTH, LIGHT, PANELS, lookOf } from "./nessus-around-stone.js";

const FULL_TURN = Math.PI * 2;
const SEED = 611;
export const MILK_LEVEL = -0.2;

// The Hull (nessus-around-hull.js): where its north end stands, which way it
// runs, and how long it is. In its own frame x runs along it and z points out
// over the path.
export const HULL = { x: 60, z: -36, turn: -0.887, length: 71 };

export const PALE = lookOf({});
export const WORN = lookOf({ tint: [0.86, 0.88, 0.84], moss: 0.045, shade: 0.45 });
export const MOSSY = lookOf({ tint: [0.92, 0.94, 0.9], moss: 0.26, mossColour: 0.4, shade: 0.45 });
export const RUST_TOP = lookOf({ tint: [0.95, 0.96, 0.92], moss: 0.9, mossColour: 0.86, shade: 0.4 });
export const DARK_STONE = lookOf({ tint: [0.42, 0.42, 0.36], shade: 0.3 });
export const WORKS = lookOf({ picture: PANELS, tint: [0.92, 0.9, 0.78], shade: 0.45 });
export const DARK_WORKS = lookOf({ picture: PANELS, tint: [0.36, 0.37, 0.32], shade: 0.2 });
export const BLUE_LAMP = lookOf({ picture: LIGHT, tint: [0.35, 1.5, 1.9], shade: 0 });
export const RED_LAMP = lookOf({ picture: LIGHT, tint: [2.6, 0.62, 0.16], shade: 0 });
export const WHITE_LAMP = lookOf({ picture: LIGHT, tint: [1.7, 2.6, 3.2], shade: 0 });
const BROWN_ROCK = lookOf({ picture: BEDDED, tint: [1, 0.84, 0.72], moss: 0.8, mossColour: 1, shade: 0.5 });

// One of the looks of loose stones, some mossy, some worn, some clean.
export function anyStone(random) {
  const pick = random();
  if (pick < 0.24) {
    return MOSSY;
  }
  if (pick < 0.7) {
    return WORN;
  }
  return PALE;
}

/* ------------------------------------------------------------------ */
/* Things that are used everywhere                                      */
/* ------------------------------------------------------------------ */

// A wall of machine plates and boxes that stand out from each other, in a
// frame: from `left` to `right`, `low` to `high`, with its back at `depth` and
// its front toward +z. `isOut(x, y)` says where there is none.
export function panelWall(mason, spec, look) {
  const { random } = mason;
  // Splits a piece until it is small enough.
  function split(left, low, wide, tall, depth) {
    if (depth > 0 && Math.max(wide, tall * 0.7) > spec.size && random() < 0.95) {
      const share = 0.28 + random() * 0.44;
      if (wide > tall * (0.6 + random() * 0.8)) {
        split(left, low, wide * share, tall, depth - 1);
        split(left + wide * share, low, wide * (1 - share), tall, depth - 1);
      } else {
        split(left, low, wide, tall * share, depth - 1);
        split(left, low + tall * share, wide, tall * (1 - share), depth - 1);
      }
      return;
    }
    if (spec.isOut !== undefined && spec.isOut(left + wide / 2, low + tall / 2)) {
      return;
    }
    if (random() < 0.07) {
      return;
    }
    const out = spec.thick * (0.35 + random() * random() * 1.3);
    const light = 0.6 + random() * 0.6;
    const own = Object.assign({}, look, { tint: [look.tint[0] * light, look.tint[1] * light, look.tint[2] * light] });
    mason.block({ x: left + wide / 2, y: low, z: spec.depth + out / 2, wide: wide * 0.985, tall: tall * 0.98, deep: out, looseness: 0.004, isBare: true, hasBack: false }, own);
  }
  split(spec.left, spec.low, spec.right - spec.left, spec.high - spec.low, 7);
}

// Broken stones strewn along a line of [x, z] places. `heightAt(x, z)` is the
// ground there.
export function rubble(mason, spec) {
  const { random } = mason;
  for (let index = 0; index < spec.count; index += 1) {
    const part = random() * (spec.path.length - 1);
    const number = Math.min(spec.path.length - 2, Math.floor(part));
    const share = part - number;
    const from = spec.path[number];
    const to = spec.path[number + 1];
    const pointX = from[0] + (to[0] - from[0]) * share + (random() - 0.5) * spec.width;
    const pointZ = from[1] + (to[1] - from[1]) * share + (random() - 0.5) * spec.width;
    const size = spec.least + (spec.most - spec.least) * random() * random();
    let look = anyStone(random);
    if (spec.look !== undefined) {
      look = spec.look;
    }
    mason.block({
      x: pointX, y: spec.heightAt(pointX, pointZ) - size * 0.3, z: pointZ, wide: size * (0.8 + random() * 1.1), tall: size * (0.5 + random() * 0.6), deep: size * (0.7 + random() * 0.7),
      turn: random() * FULL_TURN, tilt: (random() - 0.5) * 0.5, lean: (random() - 0.5) * 0.4, wear: size * 0.07, knocks: 3, looseness: 0.07,
    }, look);
  }
}

// Stones laid on top of each other in a loose stack that steps back as it
// rises, as at the edges all over the place. Returns the height of its top.
export function stack(mason, spec) {
  const { random } = mason;
  let height = spec.y;
  let wide = spec.wide;
  let deep = spec.deep;
  let pointX = spec.x;
  let pointZ = spec.z;
  for (let layer = 0; layer < spec.layers; layer += 1) {
    const tall = spec.tall * (0.65 + random() * 0.7);
    const pieces = 1 + Math.floor(random() * 2.4);
    for (let piece = 0; piece < pieces; piece += 1) {
      const across = wide / pieces;
      const offset = (piece - (pieces - 1) / 2) * across;
      mason.block({
        x: pointX + Math.cos(spec.turn) * offset, y: height - 0.05, z: pointZ - Math.sin(spec.turn) * offset, wide: across * (0.94 + random() * 0.1), tall: tall * (0.9 + random() * 0.16),
        deep: deep * (0.85 + random() * 0.25), turn: spec.turn + (random() - 0.5) * 0.06, wear: 0.14 + random() * 0.12, knocks: 3, looseness: 0.012,
      }, anyStone(random));
    }
    height += tall;
    wide *= 0.6 + random() * 0.34;
    deep *= 0.65 + random() * 0.3;
    pointX += (random() - 0.5) * wide * 0.3;
    pointZ += (random() - 0.5) * deep * 0.3;
  }
  return height;
}

/* ------------------------------------------------------------------ */
/* The tower                                                            */
/* ------------------------------------------------------------------ */

// The star as the pond has it, and how much further from the raft it hangs here.
export const TOWER_STAR = { old: [-14.2, 25.5, -66.5], share: 1.12, place: [-15.9, 28.2, -74.5] };
// Where the corner over the star stands, which way the long face runs from it
// (x along that face, z out of it), and the size of the leaning slab.
const TOWER = { x: -10.8, z: -68.4, turn: 0.698, long: 46, deep: 16 };

// The torn rim of the slab: how high it is, `along` metres from the corner.
function tornRim(along) {
  if (along > 22) {
    return 14.6;
  }
  return 14.6 + 21.4 * Math.pow(1 - along / 22, 0.82);
}

// The tower (pictures 01, 04, 06, 07, 13 and F01 to F03): one slab with a long
// face and a narrow one, a roof that falls away from the corner between them,
// and that corner torn off below, so that the machine inside shows and the star
// hangs under the narrow face. It overhangs the block that it rests on. No
// picture shows its back: a guess, plain stone like the front.
export function addTower(mason, quality) {
  mason.begin("tower");
  const { random } = mason;
  const face = lookOf({ tint: [1.02, 1.03, 1], moss: 0.17, mossColour: 0.03, shade: 0.1 });
  const step = countFor(quality, 2.2, 3.4, 7);
  mason.moveTo(TOWER.x, MILK_LEVEL, TOWER.z, TOWER.turn);
  mason.slab({
    outline: [
      [0, 36, 0.3], [2.4, 33.4, 0.5], [5.4, 30.6, 0.6], [8.6, 27.8, 0.6], [11.6, 23, 0.6], [15.4, 19.6, 0.5], [19, 16, 0.4], [22.6, 14.6, 0.12], [45.4, 14.6, 0.12], [46.2, 28, 0.16], [45.8, 40, 0],
      [37.4, 42.9, 0], [37.2, 43.7, 0.1], [25, 48.2, 0], [24.8, 48.8, 0.1], [11, 54, 0], [10.6, 54.6, 0], [0.4, 58.4, 0.1],
    ],
    front: 0, deep: TOWER.deep, bevel: 0.45, rough: 0.14, step,
  }, face);
  // Somebody may come down on the roof.
  for (let strip = 0; strip < 12; strip += 1) {
    const along = (strip + 0.5) / 12 * TOWER.long;
    mason.addFloor(TOWER.long / 12, TOWER.deep, 58.6 - along * 0.4, along, -TOWER.deep / 2, 0, false);
  }
  // Worn slabs and moss along the edge of the roof.
  for (let index = 0; index < countFor(quality, 22, 12, 4); index += 1) {
    const along = 1.5 + random() * 42;
    let back = -0.9 - random() * 1.4;
    if (random() < 0.4) {
      back = -TOWER.deep + 1.4 + random();
    }
    mason.block({ x: along, y: 57.7 - along * 0.405, z: back, wide: 1.6 + random() * 5, tall: 0.5 + random() * 0.6, deep: 1.2 + random() * 1.6, tilt: -0.38, wear: 0.12, knocks: 3 }, lookOf({ moss: 0.7, mossColour: 0.03, shade: 0.2 }));
  }
  // The machine inside: a dark heart under the torn rim, in steps.
  const heart = lookOf({ picture: PANELS, tint: [0.3, 0.31, 0.26], shade: 0.2 });
  for (const [from, to, low] of [[5.6, 9, 17.5], [9, 13, 15.6], [13, 17, 14.8], [17, 21, 14.4]]) {
    mason.block({ x: (from + to) / 2, y: low, z: -8.6, wide: to - from, tall: tornRim(from) - low + 1.6, deep: 11.6, looseness: 0.004, isBare: true }, heart);
  }
  // Below the torn rim nothing hangs lower than this.
  function hemAt(along) {
    return 13.2 + 5.4 * smoothStep(9, 1, along) * smoothStep(-1, 3, along) + 1.1 * Math.sin(along * 1.7);
  }
  panelWall(mason, {
    left: 2.6, right: 23, low: 12.6, high: 35, depth: -3.4, thick: 2.4, size: countFor(quality, 1.5, 2.6, 4.6),
    isOut(along, up) {
      return up > tornRim(along) + 0.6 || up < hemAt(along);
    },
  }, lookOf({ picture: PANELS, tint: [1.65, 1.6, 1.36], shade: 0.2 }));
  // Behind the star, seen through the open end.
  mason.moveTo(TOWER.x, MILK_LEVEL, TOWER.z, TOWER.turn - Math.PI / 2);
  panelWall(mason, {
    left: -14.6, right: -2.2, low: 15.6, high: 36, depth: -6.4, thick: 2.2, size: countFor(quality, 1.7, 3, 5),
    isOut(pointX, pointY) {
      return pointY > 30 + pointX * 0.2 && random() < 0.3;
    },
  }, lookOf({ picture: PANELS, tint: [0.95, 0.95, 0.82], shade: 0.35 }));
  // The curtain of plates that still hangs at the far edge of the narrow face.
  panelWall(mason, {
    left: -15.8, right: -10.6, low: 14, high: 37, depth: -2.6, thick: 2.2, size: countFor(quality, 1.2, 2.2, 4.4),
    isOut(pointX, pointY) {
      return pointY < 17 + (pointX + 15.8) * 2.6 + Math.sin(pointX * 3) * 1.4;
    },
  }, lookOf({ picture: PANELS, tint: [1.15, 1.15, 1], shade: 0.4 }));
  // The ragged lower rim of the narrow face over it.
  mason.slab({ outline: [[-15.9, 35.6, 0.2], [-13, 34.4, 0.5], [-9, 36, 0.5], [-5, 34.8, 0.5], [-0.2, 35.6, 0.2], [-0.2, 38.4, 0], [-15.9, 38.4, 0]], front: 0.16, deep: 1.4, bevel: 0.12, rough: 0.3, step: countFor(quality, 1.1, 1.8, 5) }, lookOf({ tint: [0.94, 0.95, 0.9], shade: 0 }));
  mason.moveTo(TOWER.x, MILK_LEVEL, TOWER.z, TOWER.turn);
  // Broken ends that hang under it all.
  for (let index = 0; index < countFor(quality, 60, 24, 6); index += 1) {
    const along = 4 + random() * 19;
    const tall = 0.4 + random() * random() * 2.6;
    mason.block({ x: along, y: hemAt(along) + 1.4 - tall, z: -3 - random() * 11, wide: 0.7 + random() * 2.8, tall, deep: 0.8 + random() * 3, looseness: 0.01, isBare: true }, WORKS);
  }
  // Two courses, then the block that it stands on, pale and straight.
  mason.block({ x: 31, y: 12.4, z: -8.6, wide: 28.6, tall: 2.4, deep: 13.2, wear: 0.16, knocks: 2, looseness: 0.004, isBare: true }, WORN);
  mason.block({ x: 31.8, y: 9.4, z: -9, wide: 26.6, tall: 3.2, deep: 11.6, wear: 0.16, knocks: 2, looseness: 0.004, isBare: true }, lookOf({ tint: [0.86, 0.9, 0.86], shade: 0.2 }));
  mason.block({ x: 32.4, y: -1.6, z: -9.2, wide: 25, tall: 11.2, deep: 10.6, wear: 0.3, knocks: 2, looseness: 0.006, isBare: true }, lookOf({ tint: [0.84, 0.9, 0.86], shade: 0.3 }));
  mason.block({ x: 23.4, y: -1.6, z: -8.4, wide: 7, tall: 7.4, deep: 9, wear: 0.4, knocks: 4, looseness: 0.02, isBare: true }, WORN);
  // Drowned slabs round its foot.
  for (let index = 0; index < countFor(quality, 26, 18, 8); index += 1) {
    const angle = random() * FULL_TURN;
    mason.block({
      x: 31 + Math.cos(angle) * (16 + random() * 8), y: -0.6, z: -9 + Math.sin(angle) * (9 + random() * 9), wide: 2 + random() * 6, tall: 0.8 + random() * 1.6, deep: 1.4 + random() * 3,
      turn: (random() - 0.5) * 0.3, wear: 0.14, knocks: 3,
    }, anyStone(random));
  }
  mason.moveTo(0, MILK_LEVEL, 0, 0);
  // The star itself, so that it is there from every side.
  mason.sheet({ columns: 10, rows: 7, isClosed: true }, WHITE_LAMP, function star(along, up) {
    const angle = along * FULL_TURN;
    const rise = (up - 0.5) * Math.PI;
    return [TOWER_STAR.place[0] + Math.cos(angle) * Math.cos(rise) * 0.8, TOWER_STAR.place[1] + 0.2 + Math.sin(rise) * 0.8, TOWER_STAR.place[2] + Math.sin(angle) * Math.cos(rise) * 0.8];
  });
}

/* ------------------------------------------------------------------ */
/* The column                                                           */
/* ------------------------------------------------------------------ */

const COLUMN = { x: -47, z: -52 };
// Where on the column the triangle is, and where its skin is torn furthest, as
// angles from +x toward +z.
const NICHE_ANGLE = 1.95;
const WOUND_ANGLE = 0.72;

// How far apart two angles are.
function angleGap(first, second) {
  const gap = Math.abs(first - second) % FULL_TURN;
  return Math.min(gap, FULL_TURN - gap);
}

export function addColumn(mason, quality, heightAt) {
  mason.begin("column");
  const { random } = mason;
  mason.moveTo(COLUMN.x, 0, COLUMN.z, 0);
  const columns = countFor(quality, 80, 42, 17);
  // The lower rim of the pale skin: torn open to the south-east, low elsewhere.
  function skinFoot(angle) {
    const ragged = (fractalNoise(Math.cos(angle) * 7 + 20, Math.sin(angle) * 7 + 20, SEED, 3) - 0.5) * 6;
    const wound = 9.6 * smoothStep(0.72, 0.1, angleGap(angle, WOUND_ANGLE));
    return 5.6 + wound + ragged * (0.5 + 0.5 * smoothStep(1.6, 0.4, angleGap(angle, WOUND_ANGLE)));
  }
  const skin = lookOf({ tint: [1.02, 1.03, 0.99], shade: 0.28 });
  mason.drum({
    x: 0, z: 0, columns, rows: countFor(quality, 12, 7, 4), footAt: skinFoot,
    topAt() {
      return 22.6;
    },
    radiusAt(angle, up) {
      return 8.7 + up * 1.25 + (fractalNoise(Math.cos(angle) * 3 + 9, Math.sin(angle) * 3 + up * 2, SEED + 3, 2) - 0.5) * 0.4;
    },
    cap: { rows: 1, look: WORN, middle: 22.4, sag: 0.1, rough: 0 },
  }, skin);
  // The drum on top of it: a worn joint, then a broken rim that slants, with a
  // tall horn at one side.
  mason.drum({
    x: 0.3, z: 0, columns, rows: countFor(quality, 12, 7, 4),
    footAt(angle) {
      return 22.95 + 0.25 * Math.sin(angle * 2);
    },
    topAt(angle) {
      const horn = 3 * smoothStep(0.8, 0.45, angleGap(angle, 0.35));
      return 39.8 + 2.2 * Math.cos(angle - 0.5) + horn + (fractalNoise(Math.cos(angle) * 6 + 40, Math.sin(angle) * 6 + 40, SEED + 9, 2) - 0.5) * 1.5;
    },
    radiusAt(angle, up) {
      const lip = 0.35 * smoothStep(0.08, 0, up) + 0.6 * smoothStep(0.94, 1, up);
      return 9.7 + up * 0.75 - lip + (fractalNoise(Math.cos(angle) * 3 + 60, Math.sin(angle) * 3 + up * 3, SEED + 5, 2) - 0.5) * 0.5;
    },
    cap: { rows: 6, look: lookOf({ tint: [0.94, 0.95, 0.89], moss: 0.16, mossColour: 0.4 }), middle: 39.4, sag: 0.4, rough: 0.22 },
  }, skin);
  // A long flake that has come off its side, with its broken bed showing.
  mason.sheet({ columns: countFor(quality, 6, 4, 2), rows: countFor(quality, 22, 14, 7), inside: [0, 32, 0], top: 60 }, lookOf({ tint: [0.74, 0.76, 0.69], shade: 0 }), function flake(along, up) {
    // Both rims are broken, each its own way.
    const rim = (fractalNoise(up * 8 + 20 + Math.round(along) * 30, 6, SEED + 7, 3) - 0.5) * 0.36;
    const angle = 0.1 + 0.1 * Math.sin(up * 4) + (along - 0.5) * (0.36 + rim * Math.abs(along - 0.5) * 2) * Math.pow(Math.sin(Math.PI * (0.04 + up * 0.93)), 0.6);
    const radius = 10.14 + up * 0.62;
    return [0.3 + Math.cos(angle) * radius, 25.4 + up * 14.5, Math.sin(angle) * radius];
  });
  // The dark machine behind the skin.
  mason.drum({
    x: 0, z: 0, columns: countFor(quality, 30, 22, 14), rows: 3,
    footAt() {
      return -3;
    },
    topAt() {
      return 19;
    },
    radiusAt() {
      return 7.7;
    },
  }, DARK_WORKS);
  const plates = countFor(quality, 160, 44, 8);
  for (let index = 0; index < plates; index += 1) {
    const angle = random() * FULL_TURN;
    const top = skinFoot(angle) + 0.4;
    const height = -0.6 + random() * (top + 0.2);
    const tall = Math.min(0.5 + random() * 2.6, top - height + 0.5);
    let look = WORKS;
    if (random() < 0.5) {
      look = DARK_WORKS;
    }
    const radius = 7.7 + random() * 1.1;
    mason.moveTo(COLUMN.x, 0, COLUMN.z, -angle + Math.PI / 2);
    mason.block({ x: (random() - 0.5) * 0.6, y: height, z: radius - 0.5, wide: 0.6 + random() * 2.6, tall, deep: 1.2, looseness: 0.01, isBare: true }, look);
  }
  // Its lamps, blue and one or two of them orange.
  for (let index = 0; index < 14; index += 1) {
    const angle = WOUND_ANGLE + (random() - 0.5) * 1.7;
    mason.moveTo(COLUMN.x, 0, COLUMN.z, -angle + Math.PI / 2);
    let look = BLUE_LAMP;
    if (index % 6 === 5) {
      look = RED_LAMP;
    }
    mason.block({ x: 0, y: 4 + random() * 7, z: 8.5, wide: 0.07 + random() * 0.1, tall: 0.07 + random() * 0.3, deep: 0.2, isBare: true }, look);
  }
  // The nested triangles: two raised frames and a dark hollow between them.
  // A point on the drum: metres along its round side, metres up, metres out.
  function onSide(along, up, out) {
    const radius = 8.75 + (up - 6) / 16.6 * 1.25 + out;
    const angle = NICHE_ANGLE - along / 9.2;
    return [Math.cos(angle) * radius, up, Math.sin(angle) * radius];
  }
  mason.moveTo(COLUMN.x, 0, COLUMN.z, 0);
  for (const row of [[4.9, 20.2, 0.26, 0.95, skin], [3.3, 16.4, 0.42, 0.8, WORN], [2.1, 13.4, 0.2, 0.6, WORN]]) {
    for (const side of [-1, 1]) {
      const pieces = countFor(quality, 9, 6, 3);
      // A flat band with two square edges: each edge has its corners twice, so
      // that it isn't shaded as if it were round. The two legs meet in the middle.
      mason.sheet({ columns: 5, rows: pieces, inside: [0, 12, 0], top: 60 }, row[4], function leg(along, up) {
        const height = 6.2 + (row[1] - 6.2) * up;
        const edge = Math.round(along * 5);
        const out = [-0.3, row[2], row[2], row[2], row[2], -0.3][edge];
        const across = [0, 0.05, 0.05, 0.95, 0.95, 1][edge] * row[3] * 1.15;
        return onSide(side * Math.max(0, row[0] * (1 - up) - across), height, out);
      });
    }
  }
  mason.sheet({ columns: 6, rows: 5, inside: [0, 12, 0], top: 60 }, lookOf({ picture: PANELS, tint: [0.2, 0.21, 0.18], shade: 0 }), function hollow(along, up) {
    return onSide((along - 0.5) * 5.4 * (1 - up), 6 + 9 * up, 0.1);
  });

  // The courses of blocks at its foot, as the pond has them painted, with the
  // same stones going on round the sides that the pond never shows.
  mason.moveTo(0, MILK_LEVEL, 0, 0);
  for (const row of [
    [-61.4, -1, -42.4, 7.6, 5.4, 7, 0.02, 0, 1], [-53.4, -1, -42.2, 6.6, 5.1, 7, -0.03, 0.01, 0], [-47.7, 2.9, -43.4, 5.6, 1.5, 6, 0.02, 0, 0], [-47.6, -1, -45.4, 6, 4.4, 5, 0, 0, 1],
    [-42.7, -1, -42.2, 5.4, 4.9, 7, 0.02, -0.012, 0], [-38.6, -1, -42.6, 2.5, 4.5, 6, -0.05, 0.01, 0], [-59.2, 4.3, -43.8, 12.4, 3.9, 6, 0.01, 0.004, 1], [-46, 4, -43.6, 13.6, 4.3, 6, -0.015, -0.006, 0],
    [-37.2, -1, -45.2, 3.6, 7.6, 4, 0.1, 0.02, 0], [-34.2, -1, -46.4, 3.4, 6.1, 4, -0.08, -0.02, 1], [-31.6, -1, -44.6, 5.2, 3.7, 5, 0.04, 0.012, 0], [-28.2, -1, -43.8, 2.2, 3.2, 4, -0.12, 0, 0],
    [-54.4, 8, -44.6, 4.4, 4.6, 3, 0.16, 0.09, 1], [-50.7, 8, -44.4, 3.2, 2.7, 3, -0.2, -0.05, 0], [-57.8, 8, -45, 3.4, 5.4, 3, 0.1, -0.07, 1],
  ]) {
    let look = WORN;
    if (row[8] === 1) {
      look = MOSSY;
    }
    mason.block({ x: row[0], y: row[1], z: row[2] - row[5] / 2 + 1, wide: row[3], tall: row[4], deep: row[5], turn: row[6], tilt: row[7], wear: 0.26, knocks: 4, looseness: 0.015 }, look);
  }
  for (let index = 0; index < countFor(quality, 28, 17, 7); index += 1) {
    const angle = 1.5 + (index / 30) * 4.2 * (30 / countFor(quality, 28, 17, 7)) + random() * 0.1;
    const out = 10.6 + random() * 3.4;
    mason.block({
      x: COLUMN.x + Math.cos(angle) * out, y: -0.8 + Math.floor(random() * 1.6) * 1.5, z: COLUMN.z + Math.sin(angle) * out, wide: 2.4 + random() * 4, tall: 1.2 + random() * 2.2, deep: 1.8 + random() * 2,
      turn: -angle + Math.PI / 2 + (random() - 0.5) * 0.5, tilt: (random() - 0.5) * 0.06, wear: 0.2, knocks: 4,
    }, anyStone(random));
  }
  // Curved low walls round it on the lake's side, two broken rings of them.
  for (const [radius, from, to, tall, thick] of [[17.5, -0.35, 1.25, 1.9, 1.7], [22.5, 0.2, 1.75, 1.1, 1.3], [27.5, 0.5, 1.5, 0.45, 0.9]]) {
    let angle = from;
    while (angle < to) {
      const length = 2.6 + random() * 3.6;
      if (random() < 0.86) {
        mason.block({
          x: COLUMN.x + Math.cos(angle) * radius, y: -0.7, z: COLUMN.z + Math.sin(angle) * radius, wide: length, tall: 0.7 + tall * (0.6 + random() * 0.6), deep: thick * (0.8 + random() * 0.4),
          turn: -angle + Math.PI / 2, tilt: (random() - 0.5) * 0.05, wear: 0.16, knocks: 3,
        }, anyStone(random));
      }
      angle += (length + random() * 0.5) / radius;
    }
  }
  // Tiles strewn flat in the milk.
  rubble(mason, {
    count: countFor(quality, 80, 28, 10), path: [[-34, -30], [-24, -40], [-30, -58], [-50, -36]], width: 13, least: 0.5, most: 2.6,
    heightAt(pointX, pointZ) {
      return Math.max(-0.1, heightAt(pointX, pointZ));
    },
  });
  mason.moveTo(0, 0, 0, 0);
}

/* ------------------------------------------------------------------ */
/* The pillar and what lies round it                                    */
/* ------------------------------------------------------------------ */

export function addPillar(mason, quality, heightAt) {
  mason.begin("pillar");
  const { random } = mason;
  const step = countFor(quality, 1.7, 2.6, 6);
  // The great leaning slab with its moss top, thick enough to be a pillar.
  mason.moveTo(0, MILK_LEVEL, 0, 0);
  const face = lookOf({ tint: [0.9, 0.96, 0.9], moss: 1, mossColour: 0.4, shade: 0.3 });
  mason.slab({ outline: [[31.6, -2], [40.6, -2, 0.1], [44.6, 15.1, 0.15], [29.6, 17.2, 0.25], [27.9, 11.6, 0.2]], front: -48.2, deep: 14.5, bevel: 0.4, rough: 0.2, step }, face);
  // The crease that runs up its front, with moss in it.
  mason.slab({ outline: [[37.7, -1], [38.9, -1], [40.6, 14.8], [39.4, 15]], front: -47.95, deep: 1, bevel: 0.2, rough: 0.14, step }, MOSSY);
  // Its cap of dark moss, wider than the stone.
  mason.block({ x: 37, y: 14.75, z: -56.6, wide: 16.6, tall: 1.2, deep: 14, tilt: -0.137, wear: 0.24, knocks: 5, looseness: 0.03 }, lookOf({ tint: [0.8, 0.8, 0.72], moss: 1, mossColour: 0.42 }));
  // The slabs that have slipped against it, and the hump behind.
  mason.slab({ outline: [[39, -2], [60, -2], [58.6, 8.4], [50, 10.6, 0.4], [41.4, 9.6]], front: -51.6, deep: 9, bevel: 0.35, rough: 0.2, step }, MOSSY);
  mason.moveTo(48, MILK_LEVEL, -47.5, -0.16);
  mason.slab({ outline: [[-6, -2], [9, -2], [11, 5.4], [2, 8.6, 0.3], [-5, 6]], front: 0, deep: 4.4, bevel: 0.3, rough: 0.2, step }, WORN);
  mason.moveTo(0, MILK_LEVEL, 0, 0);
  mason.slab({ outline: [[57.8, -2], [77, -2], [75, 9.6], [66, 12.4, 0.4], [59.6, 10]], front: -47.4, deep: 8, bevel: 0.35, rough: 0.2, step }, MOSSY);
  mason.slab({ outline: [[17, -2], [31, -2], [29.6, 8, 0.4], [26, 12.6, 0.4], [21.4, 13.4, 0.3], [18.2, 7.4, 0.4]], front: -57, deep: 9, bevel: 0.7, rough: 0.4, step }, WORN);
  // Low falls in the gap at its left: ledges that the milk runs over.
  for (let index = 0; index < 5; index += 1) {
    mason.block({ x: 13 + index * 2.7, y: -1, z: -57 - index % 2 * 1.6, wide: 3, tall: 2 + random() * 2.4, deep: 3, turn: random() * 0.3, wear: 0.2, knocks: 4 }, MOSSY);
  }
  // The bronze sheet at its right foot: plates that lie aslant on a pale slab
  // and a bank of rubble (F07 and F09).
  mason.moveTo(38.5, -0.6, -28, 0.5);
  mason.block({ x: 0.4, y: -1.4, z: -1.5, wide: 14.6, tall: 9, deep: 2.4, lean: -0.86, tilt: 0.05, wear: 0.4, knocks: 5, looseness: 0.03, isBare: true }, WORN);
  for (let strip = 0; strip < 6; strip += 1) {
    const light = 0.62 + random() * 0.3;
    mason.block({
      x: -5.9 + strip * 2.36, y: -1 - random() * 0.4, z: 0.1 + random() * 0.2, wide: 2.34, tall: 5.6 + random() * 1.4 + strip * 0.4, deep: 0.7, lean: -0.86, tilt: 0.05, looseness: 0.006, isBare: true,
    }, lookOf({ picture: PANELS, tint: [0.95 * light, 0.66 * light, 0.38 * light], shade: 0.3 }));
  }
  mason.block({ x: 0.6, y: -1.6, z: -7.4, wide: 13, tall: 6, deep: 5, wear: 0.6, knocks: 8, looseness: 0.07 }, MOSSY);
  mason.moveTo(0, 0, 0, 0);
  rubble(mason, { count: countFor(quality, 90, 30, 7), path: [[27, -45], [31, -31], [36, -22], [41, -10]], width: 7, least: 0.25, most: 2.3, heightAt });
}

/* ------------------------------------------------------------------ */
/* The island                                                           */
/* ------------------------------------------------------------------ */

export function addIsland(mason, quality, heightAt) {
  mason.begin("island");
  const { random } = mason;
  // The boulders and hill blocks that the pond has painted here.
  const boulders = [
    [-20.6, -45.4, 4.6, 2.6, 4], [-16.4, -46.6, 5.6, 3.3, 5], [-11.2, -46.2, 6.4, 3, 5], [-5.6, -46.8, 5, 2.4, 4], [-0.8, -46.2, 5.2, 3, 5], [4.6, -46.8, 6.4, 3.6, 5], [9.8, -46.4, 5, 3, 4],
    [13.6, -47.6, 4.4, 2.2, 4], [-13.4, -52, 7.4, 4.6, 6], [7.6, -52.6, 7, 5.4, 6], [-22.4, -52.6, 5, 4.2, 5],
  ];
  mason.moveTo(0, MILK_LEVEL, 0, 0);
  for (const row of boulders) {
    const size = 0.55 + random() * 0.75;
    mason.block({
      x: row[0] + (random() - 0.5) * 2.4, y: -1.3, z: row[1] - 0.4 - random() * 5, wide: row[2] * (0.6 + size * 0.5), tall: row[3] * size + 1.3, deep: row[4] * size, turn: random() * FULL_TURN, tilt: (random() - 0.5) * 0.5, lean: (random() - 0.5) * 0.4,
      wear: 0.7, knocks: 9, looseness: 0.12,
    }, anyStone(random));
  }
  for (const row of [[-22, 7, 4.4, 5], [13.6, 8, 5.2, 6]]) {
    mason.block({ x: row[0], y: -1, z: -60, wide: row[1], tall: row[2], deep: row[3], turn: (random() - 0.5) * 0.3, tilt: (random() - 0.5) * 0.08, wear: 0.35, knocks: 5, looseness: 0.04 }, MOSSY);
  }
  mason.moveTo(0, 0, 0, 0);
  // The broken stone ring on the island's west side.
  for (let index = 0; index < 13; index += 1) {
    const angle = 0.4 + index * 0.4;
    if (index === 4 || index === 9) {
      continue;
    }
    const pointX = -14 + Math.cos(angle) * 6.4;
    const pointZ = -53.6 + Math.sin(angle) * 5.6;
    mason.block({ x: pointX, y: heightAt(pointX, pointZ) - 0.5, z: pointZ, wide: 2.7, tall: 1.1 + random() * 1.2, deep: 1, turn: -angle + Math.PI / 2, tilt: (random() - 0.5) * 0.12, wear: 0.14, knocks: 3 }, WORN);
  }
  rubble(mason, { count: countFor(quality, 70, 34, 4), path: [[-24, -44], [-8, -42.6], [6, -43], [16, -46], [12, -58], [-10, -62], [-24, -54]], width: 4, least: 0.2, most: 1.3, heightAt });
  // Old machine planking that lies half in the milk to the west (picture 04).
  for (const [pointX, pointZ, turn] of [[-27, -49, 0.5], [-31, -61, 0.9], [-24, -66, 0.2]]) {
    mason.moveTo(pointX, -0.5, pointZ, turn);
    for (let plank = 0; plank < countFor(quality, 9, 6, 3); plank += 1) {
      mason.block({ x: (random() - 0.5) * 1.6, y: random() * 0.5 + plank * 0.06, z: plank * 0.9 - 4, wide: 7 + random() * 4, tall: 0.5, deep: 0.8, tilt: 0.05, looseness: 0.02 }, lookOf({ picture: PANELS, tint: [0.44, 0.39, 0.28] }));
    }
  }
  mason.moveTo(0, 0, 0, 0);
  // Arcs of small stones that stand in the milk (picture 04).
  for (const [middleX, middleZ, radius, from, to] of [[-22, -80, 17, 0.2, 2.5], [-22, -80, 21, 0.5, 2.9], [18, -72, 13, 3.4, 5.6], [-46, -84, 11, 0, 2.4]]) {
    const pieces = countFor(quality, 24, 15, 6);
    for (let index = 0; index < pieces; index += 1) {
      const angle = from + (to - from) * (index + random() * 0.5) / pieces;
      if (random() < 0.2) {
        continue;
      }
      mason.block({
        x: middleX + Math.cos(angle) * radius, y: -0.8, z: middleZ + Math.sin(angle) * radius, wide: 0.8 + random() * 1.1, tall: 1 + random() * 0.8, deep: 0.7 + random() * 0.7, turn: -angle + random() * 0.5, wear: 0.1,
        knocks: 3,
      }, DARK_STONE);
    }
  }
  // The black spikes on the mud shores, south and north.
  const spike = lookOf({ tint: [0.12, 0.05, 0.06], shade: 0 });
  for (let index = 0; index < countFor(quality, 90, 34, 3); index += 1) {
    const pointX = -26 + random() * 42;
    let pointZ = -43.4 - random() * 4 - Math.abs(Math.sin(pointX * 0.7)) * 1.6;
    if (index % 2 === 1) {
      pointZ = -58.4 - random() * 5;
    }
    const tall = 0.35 + random() * 0.9;
    const base = heightAt(pointX, pointZ) - 0.2;
    if (base < -0.7) {
      continue;
    }
    mason.limb([[pointX, base, pointZ], [pointX + (random() - 0.5) * 0.1, base + tall * 0.6, pointZ], [pointX + (random() - 0.5) * 0.3, base + tall, pointZ + (random() - 0.5) * 0.2]], 0.055, 0.008, 4, spike);
  }
  // The trunk of the flat tree, forked low, its limbs reaching out level.
  const bark = lookOf({ tint: [0.15, 0.105, 0.085], shade: 0.2 });
  mason.moveTo(-2.6, 0.6, -53, 0);
  mason.limb([[0.4, -1, 0], [0.1, 1.5, 0.1], [-0.4, 3.4, 0], [0.2, 5.4, -0.2], [0, 7.4, 0]], 0.55, 0.24, countFor(quality, 8, 6, 4), bark);
  for (const [endX, endZ, from] of [[-6, 1, 3], [6.8, -1, 3.8], [3.4, 3.6, 4.6], [-3, -4, 4.8], [-4.4, 3.4, 5], [4.6, -4.2, 5.2]]) {
    mason.limb([[-0.2, from, 0], [endX * 0.3, from + 1.7, endZ * 0.3], [endX * 0.65, 7.2, endZ * 0.65 + 0.3], [endX, 8.3, endZ]], 0.26, 0.05, countFor(quality, 6, 4, 3), bark);
  }
  mason.moveTo(0, 0, 0, 0);
}

/* ------------------------------------------------------------------ */
/* The west walls                                                       */
/* ------------------------------------------------------------------ */

// Straight pale walls with flat tops of red-brown moss, then the drop.
export function addWestWalls(mason, quality) {
  mason.begin("west");
  const { random } = mason;
  const flat = lookOf({ tint: [0.96, 0.97, 0.93], moss: 1.1, mossColour: 0.8, shade: 0.35 });
  // [x, z, wide, deep, top].
  for (const row of [
    [-88, -36, 25, 24, 7.2], [-92, -60, 21, 23, 8.8], [-86.5, -82, 29, 20, 6.6], [-93, -102, 19, 19, 9.6], [-79, -101, 9, 15, 5.2], [-79, -53.5, 6, 11, 5.6], [-83, -20.6, 15, 7, 5.4],
  ]) {
    mason.block({ x: row[0], y: -9, z: row[1], wide: row[2], tall: row[4] + 9, deep: row[3], wear: 0.26, knocks: 3, looseness: 0.006 }, flat);
  }
  // A line of blocks along the milk, and kerbs and steps on the walls.
  let pointZ = -110;
  while (pointZ < -14) {
    const long = 2.6 + random() * 5.4;
    if (random() < 0.88) {
      const tall = 1.4 + random() * 2.6;
      mason.block({ x: -71.6 + random() * 1.4, y: -1.2, z: pointZ + long / 2, wide: 2.8 + random() * 2.2, tall, deep: long * 0.96, turn: (random() - 0.5) * 0.05, wear: 0.2, knocks: 3 }, anyStone(random));
      if (random() < 0.35) {
        mason.block({ x: -72.4, y: tall - 1.3, z: pointZ + long / 2, wide: 2.4, tall: 0.8 + random() * 1.4, deep: long * 0.7, wear: 0.16, knocks: 3 }, MOSSY);
      }
    }
    pointZ += long + random() * 0.6;
  }
  for (let index = 0; index < countFor(quality, 34, 20, 8); index += 1) {
    const spotZ = -108 + random() * 86;
    mason.block({ x: -76 - random() * 3, y: 4.6 + random() * 1.4, z: spotZ, wide: 1.4 + random() * 3, tall: 1 + random() * 2, deep: 2 + random() * 5, wear: 0.18, knocks: 3 }, RUST_TOP);
  }
  // The corner block in the south-west with a hollow of moss in its top
  // (picture 03).
  mason.moveTo(-68.4, 0, 12, 0.06);
  mason.block({ x: 0, y: -14, z: 0, wide: 13, tall: 20.4, deep: 14, wear: 0.4, knocks: 5, looseness: 0.012 }, flat);
  for (const row of [[0, -6.2, 13.4, 1.7], [-5.8, 0, 1.8, 11], [4.4, 5.8, 5, 2], [-3.4, 5.9, 4.4, 1.8]]) {
    mason.block({ x: row[0], y: 6.1, z: row[1], wide: row[2], tall: 1.1 + random() * 1.1, deep: row[3], wear: 0.2, knocks: 4 }, WORN);
  }
  mason.moveTo(0, 0, 0, 0);
  // Low walls that go on south from there to the fall.
  for (const row of [[-71.4, 26, 7, 12, 2.2], [-70.6, 38.4, 8.6, 13, 3.4], [-71, -4, 7.4, 13, 3]]) {
    mason.block({ x: row[0], y: -8, z: row[1], wide: row[2], tall: row[4] + 8, deep: row[3], wear: 0.24, knocks: 3, looseness: 0.012 }, RUST_TOP);
  }
}

/* ------------------------------------------------------------------ */
/* The cut drum, the mushroom rocks and the terraces                    */
/* ------------------------------------------------------------------ */

const STUMP = { x: 45, z: -95 };
// [x, z, foot height, top height, half width, half depth, turn].
export const MUSHROOMS = [
  [63, -112, 1.6, 15.5, 12, 8, 0.2], [84, -119, 1.6, 21, 15, 10, -0.2], [103, -102, 2, 24, 14, 11, 0.5], [79, -96, 2.2, 13.4, 13, 7.5, 0.1], [62, -90, 1.2, 8.4, 9.5, 5.4, -0.4], [98, -82, 3, 15.8, 11, 7, 0.9],
];

// The land inside a mushroom rock is only its foot; this says whether a place
// is under one of the caps.
export function addMushrooms(mason, quality, heightAt) {
  mason.begin("mushrooms");
  const { random } = mason;
  mason.moveTo(STUMP.x, 0, STUMP.z, 0);
  // Cut off slantwise, with rings to be seen on the cut (picture 04).
  mason.drum({
    x: 0, z: 0, columns: countFor(quality, 46, 28, 12), rows: countFor(quality, 8, 5, 2),
    footAt() {
      return -1.4;
    },
    topAt(angle) {
      return 14.6 - 3.8 * Math.sin(angle - 0.3) + (fractalNoise(Math.cos(angle) * 5 + 30, Math.sin(angle) * 5, SEED + 15, 2) - 0.5) * 1.6;
    },
    radiusAt(angle, up) {
      const joint = 0.5 * smoothStep(0.05, 0, Math.abs(up - 0.42));
      return 8.2 - joint + (fractalNoise(Math.cos(angle) * 3 + 11, Math.sin(angle) * 3 + up, SEED + 16, 2) - 0.5) * 0.9;
    },
    cap: { rows: countFor(quality, 7, 5, 2), look: lookOf({ tint: [0.9, 0.92, 0.86], moss: 0.24, mossColour: 0.4 }), middle: 14.6, sag: 0.5, rough: 0.35 },
  }, lookOf({ moss: 0.18, mossColour: 0.3, shade: 0.4 }));
  mason.moveTo(0, 0, 0, 0);
  rubble(mason, { count: countFor(quality, 40, 24, 8), path: [[33, -92], [42, -84], [54, -88]], width: 8, least: 0.6, most: 3.6, heightAt });
  // Two banded stacks and drowned slabs behind the tower (pictures 04, 07).
  const rocks = MUSHROOMS.concat([[30, -118, -1, 9.6, 4.4, 3.6, 0], [39, -121, -1, 11.4, 5, 4, 0.4]]);
  rocks.forEach(function raise(rock, number) {
    const [middleX, middleZ, foot, top, halfWide, halfDeep, turn] = rock;
    const isStack = number >= MUSHROOMS.length;
    mason.moveTo(middleX, 0, middleZ, turn);
    const columns = countFor(quality, 28, 16, 10);
    const ledges = [];
    for (let index = 0; index < 13; index += 1) {
      ledges.push(random());
    }
    // How wide the rock is at a height: a foot, a waist, and a cap that juts.
    function widthAt(up) {
      let share = 0.5 + 0.12 * Math.cos(up * 5) + 0.5 * smoothStep(0.45, 0.93, up);
      if (isStack) {
        share = 0.92 - 0.24 * up;
      }
      return share + (ledges[Math.floor(up * 12)] - 0.5) * 0.12;
    }
    mason.drum({
      x: 0, z: 0, columns, rows: countFor(quality, 12, 8, 5),
      footAt() {
        return foot - 2.4;
      },
      topAt(angle) {
        return top + (fractalNoise(Math.cos(angle) * 2 + number * 5, Math.sin(angle) * 2 + 7, SEED + 20, 2) - 0.5) * 1.1;
      },
      radiusAt(angle, up) {
        const oval = 1 / Math.hypot(Math.cos(angle) / halfWide, Math.sin(angle) / halfDeep);
        return oval * widthAt(up) * (0.78 + 0.44 * fractalNoise(Math.cos(angle) * 2.4 + number * 7, Math.sin(angle) * 2.4 + up * 0.8, SEED + 25, 3));
      },
      cap: { rows: 2, look: lookOf({ picture: EARTH, tint: [0.92, 0.42, 0.24], shade: 0 }), middle: top + 0.5, sag: 0, rough: 0.5, hasOwnFloor: true },
    }, BROWN_ROCK);
    if (!isStack) {
      // The caps are oval: two floors that cross fill them.
      mason.addFloor(halfWide * 1.9, halfDeep * 1.2, top + 0.4, 0, 0, 0, false);
      mason.addFloor(halfWide * 1.2, halfDeep * 1.9, top + 0.4, 0, 0, 0, false);
    }
  });
  mason.moveTo(0, 0, 0, 0);
}

// Whether a place lies in the hollow under the Hull, where no terrace may stand.
function isUnderHull(pointX, pointZ) {
  const sideX = pointX - HULL.x;
  const sideZ = pointZ - HULL.z;
  const along = sideX * Math.cos(HULL.turn) - sideZ * Math.sin(HULL.turn);
  const out = sideX * Math.sin(HULL.turn) + sideZ * Math.cos(HULL.turn);
  return along > -3 && along < HULL.length && out > -28;
}

// The zigzag wall along the milk, the blocks that climb behind it, and two
// great pale balls on their pedestals (pictures 02, 03, 04).
export function addTerraces(mason, quality, heightAt) {
  mason.begin("terraces");
  const { random } = mason;
  const zigzag = [[60, -108], [50, -103], [57, -92], [49, -83], [57, -75], [50, -66], [58, -60], [68, -64], [76, -58]];
  for (let index = 0; index + 1 < zigzag.length; index += 1) {
    const from = zigzag[index];
    const to = zigzag[index + 1];
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const turn = Math.atan2(from[1] - to[1], to[0] - from[0]);
    mason.moveTo(from[0], 0, from[1], turn);
    let along = -1;
    while (along < length) {
      const long = 3.4 + random() * 4.6;
      mason.block({ x: along + long / 2, y: -1.4, z: 0, wide: long * 1.01, tall: 5 + random() * 1.1, deep: 4 + random() * 0.8, wear: 0.2, knocks: 2, looseness: 0.008 }, RUST_TOP);
      along += long;
    }
  }
  mason.moveTo(0, 0, 0, 0);
  // Blocks in steps, higher and bigger to the east. [x, z, wide, deep, top].
  for (const row of [
    [63, -52, 9, 8, 6.4], [71, -53, 8, 9, 9.6], [80, -54, 11, 10, 11.4], [66, -43.6, 7, 6, 4.6], [74, -43.6, 8, 7, 7.2], [92, -58, 16, 14, 17.4], [98, -51, 12, 10, 12.6], [106, -56, 14, 18, 22], [103, -72, 13, 12, 14.6],
    [84, -69, 12, 8, 8.4], [60, -46.6, 4, 4, 7.6], [72, -48.6, 3, 3, 13.4],
  ]) {
    mason.block({ x: row[0], y: heightAt(row[0], row[1]) - 5, z: row[1], wide: row[2], tall: row[4] - heightAt(row[0], row[1]) + 5, deep: row[3], turn: (random() - 0.5) * 0.12, wear: 0.3, knocks: 3, looseness: 0.008 }, RUST_TOP);
  }
  for (let index = 0; index < countFor(quality, 46, 18, 3); index += 1) {
    const pointX = 58 + random() * 44;
    const pointZ = -66 + random() * 26;
    if (isUnderHull(pointX, pointZ)) {
      continue;
    }
    mason.block({
      x: pointX, y: heightAt(pointX, pointZ) - 1, z: pointZ, wide: 1.4 + random() * 4, tall: 1.8 + random() * 3.6 + (pointX - 58) * 0.09, deep: 1.4 + random() * 3.4, turn: Math.floor(random() * 4) * 0.785 * 0.1 + random() * 0.2, wear: 0.18,
      knocks: 4,
    }, anyStone(random));
  }
  for (const [pointX, pointY, pointZ, radius] of [[80, 11, -54.4, 3.6], [93, 17.2, -59, 4.6], [70.6, 9.4, -53.4, 1.5]]) {
    addBall(mason, quality, pointX, pointY + radius * 0.93, pointZ, radius);
  }
}

// One of the great pale balls: smooth stone with a seam and stains.
export function addBall(mason, quality, pointX, pointY, pointZ, radius) {
  mason.sheet({ columns: countFor(quality, 30, 17, 9), rows: countFor(quality, 18, 10, 6), isClosed: true, inside: [pointX, pointY, pointZ] }, lookOf({ tint: [0.98, 1, 0.96], shade: 0.3 }), function ball(along, up) {
    const angle = along * FULL_TURN;
    const rise = (up - 0.5) * Math.PI;
    const dent = 1 - 0.02 * smoothStep(0.05, 0, Math.abs(up - 0.56));
    return [pointX + Math.cos(angle) * Math.cos(rise) * radius * dent, pointY + Math.sin(rise) * radius * dent, pointZ + Math.sin(angle) * Math.cos(rise) * radius * dent];
  });
}

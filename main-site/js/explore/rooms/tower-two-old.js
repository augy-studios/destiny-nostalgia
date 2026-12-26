// Explore: the old Tower of the first Destiny as one sees it from the Tower of Destiny 2,
// after the Red War: a white block with a red band that leans over the wall, torn open on
// its north side, with the burnt remains of the plaza on top, one of its two spires still
// up, and cables that hold it. Flying up to it leads to the old Tower itself
// (tower-two-old-way.js).
import { SPIRE_HEIGHT } from "./tower-one-plan.js";
import { LEVELS, WALL } from "./tower-two-plan.js";
import { OLD_TOWER, fromOld, intoOld, wallsAt } from "./tower-two-old-plan.js";
import { add, chanceAt } from "./tower-two-welder.js";
import { PAINTS, barrel, girder, look, rope } from "./tower-two-parts.js";

const PALE = look("stone", [0.7, 0.69, 0.68]);
const RIBBED = look("stone", [0.63, 0.63, 0.64]);
const GREY = look("stone", [0.5, 0.5, 0.52]);
const RED = look("stone", [0.61, 0.21, 0.17]);
const SOOT = look("stone", [0.24, 0.23, 0.24]);
const DUSTY = look("stone", [0.42, 0.41, 0.41]);
const BLACK = look("steel", [0.13, 0.13, 0.15], 0.5);
const RUST = look("steel", [0.33, 0.25, 0.22], 0.8);
const ORANGE = look("container", [0.74, 0.4, 0.12]);

// A number from -1 to 1 that is always the same for the same place.
function wobble(one, two, three) {
  return chanceAt(one, two, three) * 2 - 1;
}

// Where shells hit: [side, along the wall from -1 to 1, height, how wide]. The sides are
// west, south, east and north.
const HITS = [
  ["west", -0.18, 101, 9], ["west", 0.42, 98, 6.5], ["west", 0.66, 104, 5], ["west", 0.24, 84, 6], ["west", -0.4, 78, 8], ["west", 0.1, 46, 5], ["west", 0.72, 27, 7],
  ["south", -0.7, 108, 8], ["south", -0.3, 98, 7], ["south", 0.5, 88, 6],
  ["east", 0.3, 92, 10], ["east", -0.5, 50, 8], ["east", -0.1, 22, 6], ["north", 0.4, 30, 7], ["north", -0.5, 50, 9],
];

// How deep the north side is torn open at a place of the walls, from 0 to 1. The tear
// runs down the corner to the west and widens on its way.
function tornAt(x, y, z) {
  const [wide, , north] = wallsAt(y);
  const share = (x + wide) / (wide * 2);
  const beside = (z + north) / north;
  const upper = Math.min(1, Math.max(0, (y - 53) / 12)) * Math.min(1, Math.max(0, (117 - y) / 6));
  const reach = 0.56 + 0.16 * Math.sin(y * 0.09 + 0.6) + 0.12 * wobble(Math.round(y / 4), 2, 301);
  const aside = Math.max(0, 1 - beside / reach) * Math.max(0, 1 - share * 1.5);
  return Math.min(1, aside * 2.2) * upper;
}

// The body: a skin round the four walls, pushed in and black where it is torn.
function buildBody(w, isUpper) {
  const across = [3, 6, 20][w.detail];
  let bands = [[-16, 57, [4, 6, 18][w.detail]]];
  if (isUpper) {
    bands = [[57, 58, 1], [58, 69, [1, 2, 4][w.detail]], [69, 120, [4, 6, 18][w.detail]]];
  }
  const heights = [bands[0][0]];
  for (const [from, to, count] of bands) {
    for (let index = 1; index <= count; index += 1) {
      heights.push(from + ((to - from) * index) / count);
    }
  }
  // The upper half stands out over the lower one like a lid.
  let out = 0;
  if (isUpper) {
    out = 1.7;
  }
  const sides = ["west", "south", "east", "north"];
  const cornersAt = (y) => {
    const [wide, south, north] = wallsAt(y);
    return [[-wide - out, -north - out], [-wide - out, south + out], [wide + out, south + out], [wide + out, -north - out]];
  };
  const rows = heights.map((y, row) => {
    const corners = cornersAt(y);
    const line = [];
    for (let side = 0; side < 4; side += 1) {
      const [from, to] = [corners[side], corners[(side + 1) % 4]];
      for (let step = 0; step < across; step += 1) {
        let share = step / across;
        let level = y;
        const isEdge = row === 0 || row === heights.length - 1 || y === OLD_TOWER.band[0] || y === OLD_TOWER.band[1];
        if (step > 0 && !isEdge && w.detail === 2) {
          share += (wobble(side * across + step, row, 302) * 0.24) / across;
          level += wobble(side * across + step, row, 303) * 0.6;
        }
        const [x, z] = [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share];
        const torn = tornAt(x, level, z);
        const deep = torn * (0.6 + 0.4 * chanceAt(step, row, 304));
        line.push([x * (1 - deep * 0.62), level, z * (1 - deep * 0.5)]);
      }
    }
    return line;
  });
  const lookAt = (row, column) => {
    const [x, y, z] = rows[row][column].map((value, axis) => {
      return (value + rows[row + 1][(column + 1) % (across * 4)][axis]) / 2;
    });
    if (tornAt(x, y, z) > 0.12) {
      return [BLACK, SOOT, BLACK][Math.floor(chanceAt(row, column, 305) * 3)];
    }
    if (y > OLD_TOWER.band[0] && y < OLD_TOWER.band[1]) {
      return RED;
    }
    if (isUpper) {
      return RIBBED;
    }
    return PALE;
  };
  w.skin(rows, PALE, { isRound: true, sharp: 0.9, lookAt });
  if (isUpper) {
    // The underside of the lid.
    const [low, high] = [cornersAt(57), wallsAt(57)];
    const inner = [[-high[0] + 1, -high[2] + 1], [-high[0] + 1, high[1] - 1], [high[0] - 1, high[1] - 1], [high[0] - 1, -high[2] + 1]];
    w.skin([inner, low].map((line) => {
      return line.map(([x, z]) => {
        return [x, 57, z];
      });
    }), GREY, { isRound: true, sharp: 0.9 });
  }
}

// A place on one of the walls: `along` runs from -1 to 1, `out` stands off the wall.
function onWall(side, along, y, out) {
  const [wide, south, north] = wallsAt(y);
  let lid = 0;
  if (y >= 57) {
    lid = 1.7;
  }
  const middle = (south - north) / 2;
  const half = (south + north) / 2;
  if (side === "west") {
    return [-wide - lid - out, y, middle + along * half];
  }
  if (side === "east") {
    return [wide + lid + out, y, middle + along * half];
  }
  if (side === "south") {
    return [along * wide, y, south + lid + out];
  }
  return [along * wide, y, -north - lid - out];
}

// Where the walls were hit they are patched with plates of all shades, a few of them
// still black, in a ragged heap of rows. Each stands off the wall by another bit than
// its neighbours, so no two of them ever share a plane.
function buildHits(w) {
  const size = [4.6, 3.1, 1.9][w.detail];
  HITS.forEach(([side, along, y, wide], index) => {
    const [, south, north] = wallsAt(y);
    const half = (south + north) / 2;
    const reach = Math.ceil((wide * 1.15) / size);
    for (let column = -reach; column <= reach; column += 1) {
      for (let row = -reach; row <= reach; row += 1) {
        const far = Math.hypot(column, row * 0.8) * size;
        const chance = chanceAt(index * 31 + column, row, 306);
        if (far > wide * (0.55 + 0.6 * chance)) {
          continue;
        }
        const paint = [DUSTY, GREY, SOOT, DUSTY, RIBBED, GREY][Math.floor(chanceAt(index * 17 + row, column, 304) * 6)];
        const out = 1 + 0.17 * (Math.abs(column) % 2) + 0.34 * (Math.abs(row) % 2) + 0.08 * (index % 2);
        const [left, right] = [column - 0.5 - 0.12 * chance, column + 0.5].map((place) => {
          return along + (place * size) / half;
        });
        const [low, high] = [y + (row - 0.5) * size, y + (row + 0.5 + 0.2 * chance) * size];
        const plate = [[left, low], [right, low], [right, high], [left, high]].map(([place, height]) => {
          return onWall(side, place, height, out);
        });
        if (side === "east" || side === "north") {
          // These two are seen from their other side.
          plate.reverse();
        }
        w.quad(...plate, paint);
      }
    }
  });
}

// The pieces of an upright fold between two heights that no hit has blown away.
function aroundHits(side, along, from, to) {
  let pieces = [[from, to]];
  for (const [hitSide, hitAlong, y, wide] of HITS) {
    const half = 27;
    const aside = Math.abs(along - hitAlong) * half;
    if (hitSide !== side || aside > wide * 0.8) {
      continue;
    }
    const gap = Math.sqrt(Math.max(0, wide * wide - aside * aside)) * 0.95;
    pieces = pieces.flatMap(([low, high]) => {
      return [[low, Math.min(high, y - gap)], [Math.max(low, y + gap), high]].filter(([start, end]) => {
        return end - start > 1;
      });
    });
  }
  return pieces;
}

// The upright folds of the upper half, a slot all the way up the west wall, the red line
// low down, and rows of small windows.
function buildFolds(w) {
  const count = [0, 9, 26][w.detail];
  for (const side of ["west", "south", "east", "north"]) {
    for (let index = 0; index < count; index += 1) {
      const along = -0.95 + (1.9 * (index + 0.5)) / count;
      const middle = onWall(side, along, 94, 0);
      if (tornAt(...middle) > 0 || tornAt(...onWall(side, along, 80, 0)) > 0 || tornAt(...onWall(side, along, 108, 0)) > 0) {
        continue;
      }
      let paint = RIBBED;
      if (chanceAt(index, 1, 307) > 0.72) {
        paint = GREY;
      }
      const up = add(onWall(side, along, 90, 1), onWall(side, along, 90, 0), -1);
      for (const [from, to] of aroundHits(side, along, 70.5, 112 + 6 * chanceAt(index, 2, 307))) {
        w.bar(onWall(side, along, from, 0.2), onWall(side, along, to, 0.2), 1.1, 1.3, paint, { up });
      }
    }
    // The lip over the red band and the edge along the top.
    for (const [y, thick, out] of [[70, 0.9, 0.5], [120, 1.8, 0.6]]) {
      if (side === "north" || (side === "west" && y < 100)) {
        continue;
      }
      w.bar(onWall(side, -1, y, out), onWall(side, 1, y, out), 1.6, thick, GREY);
    }
    if (w.detail > 0) {
      w.bar(onWall(side, -0.94, 13, 0.1), onWall(side, 0.94, 13, 0.1), 0.7, 0.8, RED);
      for (const y of [27, 41]) {
        w.bar(onWall(side, -0.94, y, 0.02), onWall(side, 0.94, y, 0.02), 0.5, 0.5, GREY);
      }
      const windows = [0, 7, 15][w.detail];
      for (let index = 0; index < windows; index += 1) {
        const along = -0.8 + 1.6 * chanceAt(index, side.length + side.charCodeAt(0), 308);
        const y = [22, 31, 40, 49][index % 4];
        let size = [0.7, 1.5, 2.6];
        if (side === "south" || side === "north") {
          size = [2.6, 1.5, 0.7];
        }
        w.box(onWall(side, along, y, 0), size, BLACK);
      }
    }
  }
  // The slot, with the pipe that ran in it.
  w.bar(onWall("west", -0.2, 2, 0.15), onWall("west", -0.3, 56, 0.15), 3.4, 1, BLACK, { up: [-1, 0, 0] });
  w.bar(onWall("west", -0.32, 71, 0.15), onWall("west", -0.32, 119, 0.15), 3, 1, BLACK, { up: [-1, 0, 0] });
  if (w.detail > 0) {
    w.turned(onWall("west", -0.2, 2, 1), add(onWall("west", -0.285, 48, 1), onWall("west", -0.2, 2, 1), -1), [[0, 0.9], [47, 0.9], [47.4, 0.2]], [0, 6, 10][w.detail], PALE);
  }
}

// The side to the City: long slanted feet below the lid, with dark shafts between them
// and what is left of the lifts.
function buildFeet(w) {
  const feet = 5;
  for (let index = 0; index < feet; index += 1) {
    const x = -28 + (56 * index) / (feet - 1);
    const top = [x * 0.98, 55, wallsAt(55)[1] + 1];
    // They run on down the face of the great wall.
    const low = [x * 1.08, -46, wallsAt(0)[1] + 21];
    const paint = [PALE, GREY][index % 2];
    w.bar(top, low, 5, 9, paint, { up: [0, 0.3, 1], hasEnds: true });
    // Each foot stands on a pillar of the great wall, which goes down to the City and is
    // deep enough to reach into the wall behind it.
    const [east, height, south] = fromOld(low);
    const [head, ground] = [height + 12, LEVELS.ground - 4].map((level) => {
      return intoOld([east, level, south - 14]);
    });
    const outwards = add(intoOld([0, 0, 1]), intoOld([0, 0, 0]), -1);
    w.bar(head, ground, 8, 40, GREY, { up: outwards, hasEnds: true });
    if (index === feet - 1) {
      continue;
    }
    const shaft = x + 7;
    w.bar([shaft, 56, wallsAt(56)[1] + 0.6], [shaft * 1.06, -30, wallsAt(0)[1] + 13], 8.4, 1.4, BLACK, { up: [0, 0.3, 1] });
    const things = [2, 6, 13][w.detail];
    for (let part = 0; part < things; part += 1) {
      const share = (part + chanceAt(part, index, 310)) / things;
      const y = 50 - 68 * share;
      const z = wallsAt(56)[1] + 2.4 + (wallsAt(0)[1] + 10 - wallsAt(56)[1]) * share;
      const size = 1.2 + 2 * chanceAt(part, index, 311);
      w.box([shaft + wobble(part, index, 312) * 2.4, y, z], [size * 1.5, size * 1.3, 2.2], [ORANGE, PALE, GREY, ORANGE][part % 4]);
    }
    if (w.detail > 0) {
      for (const beside of [-2.6, 2.4]) {
        w.bar([shaft + beside, 54, wallsAt(54)[1] + 1.8], [(shaft + beside) * 1.05, -24, wallsAt(0)[1] + 13.4], 0.7, 0.7, PAINTS.steel(), { up: [0, 0.3, 1] });
      }
    }
  }
}

// Three ways square to each other for a piece that has fallen askew: turned about the
// upright by `turn`, then tipped to its side by `roll` and forward or back by `pitch`.
function askew(turn, pitch, roll) {
  const [side, front] = [[Math.cos(turn), 0, Math.sin(turn)], [-Math.sin(turn), 0, Math.cos(turn)]];
  const level = add([0, 0, 0], side, Math.cos(roll));
  const above = add([0, Math.cos(roll), 0], side, -Math.sin(roll));
  const across = add(level, [0, 1, 0], Math.sin(roll));
  return [
    across,
    add(add([0, 0, 0], above, Math.cos(pitch)), front, Math.sin(pitch)),
    add(add([0, 0, 0], front, Math.cos(pitch)), above, -Math.sin(pitch)),
  ];
}

// The floors that still hold in the torn corner. They hang in two loose groups with a
// slab that slid down between them: [height, how far in from the west wall and from the
// north wall, size, turn, pitch, roll, paint].
const TORN_FLOORS = [
  [61.5, 9, 13, [20, 1.6, 27], 0.05, 0.03, -0.05, DUSTY],
  [68, 12, 9, [15, 1.1, 16], -0.32, -0.12, 0.17, GREY],
  [77.5, 8, 14, [11, 1.3, 23], 0.24, 0.72, 0.3, PALE],
  [89, 12, 12, [23, 2, 21], -0.08, 0.06, 0.09, RIBBED],
  [94, 8, 8, [12, 1, 15], 0.4, -0.2, -0.24, RUST],
  [110, 13, 14, [24, 1.7, 25], 0.12, 0.1, -0.13, DUSTY],
];

// The torn corner: floors that end in the air, bent girders and loose slabs.
function buildTear(w) {
  TORN_FLOORS.forEach(([y, fromWest, fromNorth, size, turn, pitch, roll, paint], index) => {
    const [wide, , north] = wallsAt(y);
    const [long, , deep] = size;
    w.within([-wide + fromWest, y, -north + fromNorth], ...askew(turn, pitch, roll), () => {
      w.box([0, 0, 0], size, paint);
      for (let bar = 0; bar < [1, 4, 9][w.detail]; bar += 1) {
        // Girders reach out of the broken edge, some of them bent down.
        const z = (chanceAt(index, bar, 314) - 0.5) * deep * 0.9;
        const elbow = [-long * 0.5 - 3 * chanceAt(index, bar, 315), 0.2 + wobble(index, bar, 316), z];
        w.bar([0, 0, z], elbow, 0.5, 0.6, RUST);
        w.bar(elbow, add(elbow, [-1 - 3 * chanceAt(index, bar, 317), 1.4 - 5 * chanceAt(index, bar, 318), 2 * wobble(index, bar, 319)]), 0.4, 0.5, RUST);
      }
    });
  });
  // Plates of the wall that still hang there.
  const plates = [3, 6, 11][w.detail];
  for (let index = 0; index < plates; index += 1) {
    const y = 60 + 54 * chanceAt(index, 1, 320);
    const [wide, , north] = wallsAt(y);
    const turn = wobble(index, 2, 320) * 0.6;
    const z = -north + 26 * chanceAt(index, 3, 320) ** 1.4;
    w.within([-wide - 1.4 - 2 * chanceAt(index, 4, 320), y, z], [Math.cos(turn), 0.2 * turn, Math.sin(turn)], [0.1, 1, turn * 0.5], [-Math.sin(turn), 0, Math.cos(turn)], () => {
      w.box([0, 0, 0], [0.8, 3 + 7 * chanceAt(index, 5, 320), 2.4 + 5 * chanceAt(index, 6, 320)], [RIBBED, SOOT, RED, DUSTY][index % 4]);
    });
  }
}

// A spire of the old Tower: two legs that meet, and a long point. `scale` is that of the
// real one, `end` how much of its height is left. It is stouter here, as in the game.
function spire(w, foot, scale, end, paint) {
  const outline = (level, middle, half, deep) => {
    return [[-half, -deep * 0.5], [0, -deep], [half, -deep * 0.5], [half, deep * 0.5], [0, deep], [-half, deep * 0.5]].map(([one, two]) => {
      return add(foot, [two * scale * 1.5, level * scale, (middle + one) * scale * 1.5]);
    });
  };
  for (const side of [-1, 1]) {
    w.skin([[-8, 15.4, 3.2, 8], [8, 9.6, 3.2, 7], [25, 4.4, 4.4, 5.3]].map(([level, middle, half, deep]) => {
      return outline(level, side * middle, half, deep);
    }), paint, { isRound: true, sharp: 0.85 });
  }
  const levels = [[24.6, 8.8, 5.3], [50, 5.6, 3.9], [88, 2.6, 2], [SPIRE_HEIGHT, 0.2, 0.2]].filter(([level]) => {
    return level <= SPIRE_HEIGHT * end;
  });
  w.skin(levels.map(([level, half, deep]) => {
    return outline(level, 0, half, deep);
  }), paint, { isRound: true, sharp: 0.85 });
}

// The three broken blocks of the tall building, each with its own slanted top:
// [west, east, north, south, foot, the heights of its corners from the north-west round
// by the south, how much narrower its top is, the paints of its sides from the west round
// by the south].
const STUMP_BLOCKS = [
  [-22, 11, -25, -4, 119.5, [131, 137, 132, 126], 0.1, [SOOT, DUSTY, GREY, GREY]],
  [-18, 1, -23, -7, 124, [150, 146, 139, 145], 0.14, [GREY, SOOT, SOOT, DUSTY]],
  [-14.5, -3, -21, -10, 137, [163.2, 161.8, 158.2, 159.6], 0.2, [DUSTY, SOOT, GREY, SOOT]],
];

// The big plates that slid off it: [middle, size, turn, pitch, roll, paint]. They are few
// and all of another size and slant, so the heap never looks as if it had been stacked.
const STUMP_PLATES = [
  [[-7, 134, -25.5], [21, 1.5, 15], 0.16, -0.95, 0.12, PALE],
  [[6, 131.5, -17], [19, 1.8, 16], -0.35, -0.2, -0.42, RIBBED],
  [[-20, 141, -16], [17, 1.4, 19], 0.22, 0.12, 0.5, DUSTY],
  [[-4, 147.5, -17], [22, 1.6, 13], -0.2, -0.16, -0.3, PALE],
  [[-13, 153, -22], [12, 1.2, 14], 0.5, -0.7, 0.2, GREY],
  [[-9, 161, -15], [16, 1.5, 11], -0.12, 0.2, -0.48, RIBBED],
  [[13, 125, -23], [13, 1.3, 9], 0.7, -0.3, 0.26, SOOT],
];

// The burnt stump of the tall building.
function buildStump(w) {
  for (const [west, east, north, south, foot, tops, narrow, paints] of STUMP_BLOCKS) {
    const [middle, centre] = [(west + east) / 2, (north + south) / 2];
    const corners = [[west, north], [west, south], [east, south], [east, north]];
    const low = corners.map(([x, z]) => {
      return [x, foot, z];
    });
    const high = corners.map(([x, z], index) => {
      return [x + (middle - x) * narrow * 2, tops[index], z + (centre - z) * narrow * 2];
    });
    w.skin([low, high], SOOT, { isRound: true, sharp: 0.9, lookAt: (row, column) => {
      return paints[column];
    } });
    w.quad(high[0], high[1], high[2], high[3], SOOT);
  }
  STUMP_PLATES.forEach(([middle, size, turn, pitch, roll, paint], index) => {
    w.within(middle, ...askew(turn, pitch, roll), () => {
      w.box([0, 0, 0], size, paint);
      // Bent girders stick out of the edges of the plates.
      for (let bar = 0; bar < [1, 4, 8][w.detail]; bar += 1) {
        const side = Math.sign(chanceAt(index, bar, 323) - 0.5);
        const from = [side * size[0] * 0.44, 0, wobble(index, bar, 324) * size[2] * 0.42];
        const elbow = add(from, [side * (2 + 3 * chanceAt(index, bar, 325)), 0.6 * wobble(index, bar, 326), 0]);
        w.bar(from, elbow, 0.45, 0.45, RUST);
        w.bar(elbow, add(elbow, [side * 2 * chanceAt(index, bar, 328), -2.6 * chanceAt(index, bar, 329), wobble(index, bar, 330)]), 0.4, 0.4, RUST);
      }
    });
  });
}

// What is left of the plaza and the buildings on top.
function buildCrown(w) {
  const { ledge, crown } = OLD_TOWER;
  const [wide, south, north] = wallsAt(ledge);
  w.quad([-wide - 1.7, ledge, -north - 1.7], [wide + 1.7, ledge, -north - 1.7], [wide + 1.7, ledge, south + 1.7], [-wide - 1.7, ledge, south + 1.7], DUSTY);
  // The pale foot of the plaza, narrower to its top, on the south half.
  const foot = [[ledge - 1, 0, 1], [ledge + 8, 0.09, 0.9], [crown, 0.2, 0.66]].map(([y, share, reach]) => {
    const [left, right] = [-9 + share * 14, (south - 1) * reach];
    return [[-wide * reach, left], [-wide * reach, right], [wide * reach, right], [wide * reach, left]].map(([x, z]) => {
      return [x, y, z];
    });
  });
  w.skin(foot, PALE, { isRound: true, sharp: 0.9 });
  const last = foot[2];
  w.quad(last[0], last[1], last[2], last[3], GREY);
  // The plaza's round rim, broken off on both sides, still stands out over the City.
  const steps = [6, 10, 18][w.detail];
  const rimAt = (radius, y) => {
    return Array.from({ length: steps + 1 }, (empty, index) => {
      const angle = -0.98 + (1.86 * index) / steps;
      const torn = radius - 3 * chanceAt(index, 1, 321) * Number(radius > 30);
      return [Math.sin(angle) * torn, y, -14 + Math.cos(angle) * torn];
    });
  };
  w.skin([rimAt(20, crown + 0.4), rimAt(39, crown - 2.4), rimAt(38, crown - 5.4), rimAt(22, crown - 8)], DUSTY, { sharp: 0.7 });
  for (let index = 0; index < [4, 8, 16][w.detail]; index += 1) {
    const angle = -0.9 + 1.7 * chanceAt(index, 2, 321);
    const from = [Math.sin(angle) * 34, crown - 4, -14 + Math.cos(angle) * 34];
    w.bar(from, add(from, [Math.sin(angle) * 6 * chanceAt(index, 3, 321), -2 - 5 * chanceAt(index, 4, 321), Math.cos(angle) * 6]), 0.5, 0.7, RUST);
  }

  buildStump(w);
  // Pieces of the ledge and of its huts, on the north half and along the west edge.
  for (let index = 0; index < [4, 12, 26][w.detail]; index += 1) {
    const x = -wide + wide * 2 * chanceAt(index, 1, 327) ** 1.6;
    const z = -north + 2 + (north + south - 6) * chanceAt(index, 2, 327);
    const size = 1.6 + 3.6 * chanceAt(index, 3, 327);
    const turn = wobble(index, 4, 327);
    w.within([x, ledge + size * 0.3, z], [Math.cos(turn), 0.24 * turn, Math.sin(turn)], [0, 1, 0.2 * turn], [-Math.sin(turn), 0, Math.cos(turn)], () => {
      w.box([0, 0, 0], [size * 1.7, size, size * 1.3], [DUSTY, SOOT, PALE, RUST][index % 4]);
    });
  }
  // One spire still stands. The other has snapped, and its point lies over the edge.
  const scale = (OLD_TOWER.tip - crown + 3) / SPIRE_HEIGHT;
  spire(w, [-6, crown - 3, 1], scale, 1, PALE);
  spire(w, [-15, ledge + 2, -21], scale, 0.42, SOOT);
  w.within([-24, ledge + 2.6, -4], [0, 0, 1], [-0.94, -0.3, 0], [0.3, -0.94, 0], () => {
    w.skin([[0, 1.5], [13, 0.9], [22, 0.08]].map(([level, half]) => {
      return [[-half, 0], [0, -half * 0.8], [half, 0], [0, half * 0.8]].map(([one, two]) => {
        return [one, level, two];
      });
    }), GREY, { isRound: true, sharp: 0.85 });
  });
}

// The scaffold and the crane of those who hold it up, and tanks, at its foot on the west.
function buildWorks(w) {
  const yellow = PAINTS.yellow();
  const steel = PAINTS.steel();
  const [x] = onWall("west", 0, 8, 0);
  const north = -wallsAt(30)[2];
  // A tall scaffold along the north corner, up to the tear.
  for (const z of [north + 1, north + 9]) {
    w.truss([x - 4.6, -2, z], [x - 0.6, 62, z], { wide: 3, high: 3, bay: [16, 8, 4][w.detail], thick: 0.45, strut: 0.24, look: yellow, sides: ["left", "left right", "left right top bottom"][w.detail] });
  }
  for (let y = 8; y < 60; y += [26, 13, 9][w.detail]) {
    w.box([x - 4.4 + y * 0.06, y, north + 5], [4.4, 0.5, 13], RUST);
  }
  // The frame with lamps low on the wall, and a crane's arm before it.
  const bays = [2, 3, 5][w.detail];
  for (let index = 0; index <= bays; index += 1) {
    const z = 2 + (22 * index) / bays;
    w.bar([x - 7, -4, z], [x - 7, 16, z], 0.6, 0.6, steel);
    w.bar([x - 7, 16, z], [x + 1, 17, z], 0.5, 0.5, steel);
    if (index < bays) {
      const next = 2 + (22 * (index + 1)) / bays;
      w.bar([x - 7, 6, z], [x - 7, 16, next], 0.3, 0.3, steel);
      w.bar([x - 7, 16, z], [x - 7, 6, next], 0.3, 0.3, steel);
    }
  }
  for (const y of [6, 16]) {
    w.bar([x - 7, y, 2], [x - 7, y, 24], 0.6, 0.6, steel, { hasEnds: true });
  }
  girder(w, [x - 9.6, 9, -6], [x - 9.6, 9.6, 16], 1.8, yellow);
  w.box([x - 9.6, 7, -6], [3, 4, 3], yellow);
  for (const z of [-13, -19]) {
    barrel(w, [x - 7, 0, z], 2.6, 5.4, PAINTS.white());
  }
}

// Builds the ruin. Gives the shine of its lamps, in the Tower's own metres.
export function buildOldTower(w) {
  const { foot, east, up, south, crown, ledge, tip } = OLD_TOWER;
  w.within(foot, east, up, south, () => {
    buildBody(w, false);
    buildBody(w, true);
    buildFolds(w);
    buildHits(w);
    buildFeet(w);
    buildTear(w);
    buildCrown(w);
    buildWorks(w);
  });
  // Two thick cables and a thin one hold it from further along the wall.
  const anchorAt = (x) => {
    return [x, LEVELS.wall + 12, WALL.z - Math.sqrt(WALL.radius ** 2 - x * x)];
  };
  const cable = look("steel", [0.17, 0.17, 0.2]);
  const steps = [6, 10, 18][w.detail];
  rope(w, fromOld([14, crown - 5, 21]), anchorAt(478), 15, cable, { thick: 1, count: steps });
  rope(w, fromOld([19, crown - 5, 17]), anchorAt(486), 15, cable, { thick: 1, count: steps });
  if (w.detail > 0) {
    rope(w, fromOld([29, 92, 20]), anchorAt(410), 13, cable, { thick: 0.6, count: steps });
  }
  const shine = [];
  const lamp = (place, size, colour, strength) => {
    shine.push([...fromOld(place), size, ...colour, strength]);
  };
  for (const [y, z] of [[17.4, 4], [17.4, 12], [17.4, 23], [9.8, 17]]) {
    lamp([-43, y, z], 4, [1, 0.74, 0.46], 0.9);
  }
  lamp([-36, 63, -18], 5, [1, 0.62, 0.34], 0.8);
  lamp([-24, 88, -22], 5, [1, 0.6, 0.32], 0.7);
  lamp([-6, tip + 1, 1], 7, [1, 0.24, 0.14], -0.9);
  lamp([-20, ledge + 14, -18], 6, [1, 0.24, 0.14], -0.8);
  return shine;
}

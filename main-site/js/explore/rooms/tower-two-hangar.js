// Explore: the Hangar of the Tower of Destiny 2: a tall steel hall whose great door
// opens to the mountains in the north, with red legs, cranes and ducts, Amanda
// Holliday's work place, and a sunken dock in the south that looks out over the City.
// The corners of the crew along its walls are in tower-two-crew.js.
import { HANGAR, HANGAR_DOOR, HANGAR_PIT, LEVELS } from "./tower-two-plan.js";
import { add, chanceAt, unitOf } from "./tower-two-welder.js";
import { PAINTS, barrel, cone, crate, girder, holed, look, lump, patch, pipes, plane, rack, rope, roundWall, signOn, slab, stairs, table, wallLamp } from "./tower-two-parts.js";

const { left, right, back, front, top } = HANGAR;
const PIT = HANGAR_PIT;
const DEEP = LEVELS.hangarPit;
const WALL = look("concrete", [0.42, 0.42, 0.44], 0.05);
const PADDED = look("quilt", [0.56, 0.55, 0.53], 0.06);
const DARK = look("steel", [0.22, 0.22, 0.27], 0.05);
const DECK = look("deck", [0.36, 0.35, 0.37], 0.12);
const RED = look("steel", [0.62, 0.05, 0.07], 0.1);
const YELLOW = PAINTS.yellow(0.12);
const COLD = look("lamp", [0.86, 0.92, 1], 1);

// How high the great door is at this x: square in the west, a long curve in the east.
export function doorTop(x) {
  const west = Math.min(Math.max((x - HANGAR_DOOR.left) / 3, 0), 1);
  const east = Math.min(Math.max((HANGAR_DOOR.right - x) / 17, 0), 1);
  const round = Math.sqrt(Math.max(1 - (1 - east) ** 2, 0));
  return HANGAR_DOOR.top * Math.min(0.86 + 0.14 * west, round);
}

// The floor with its painted strips and lit landing places, and the sunken dock.
export function buildHangarFloor(w) {
  const shine = [];
  const apron = HANGAR.bay[2];
  slab(w, left, right, back, PIT.back, 0, DECK);
  slab(w, left, PIT.left, PIT.back, front, 0, DECK);
  slab(w, PIT.right, right, PIT.back, front, 0, DECK);
  slab(w, HANGAR.bay[0], HANGAR_DOOR.right + 2, apron, back, 0, PAINTS.concrete());
  // Two landing places with a bright line round them, on darker plates.
  for (const [x, z, wide, long] of [[108, -44, 26, 17], [103, -16, 24, 18]]) {
    w.box([x, 0.02, z], [wide, 0.08, long], look("concrete", [0.27, 0.26, 0.28], 0.1), "bottom");
    for (const [sideX, sideZ, sizeX, sizeZ] of [[0, long / 2, wide, 0.16], [0, -long / 2, wide, 0.16], [wide / 2, 0, 0.16, long], [-wide / 2, 0, 0.16, long]]) {
      w.box([x + sideX, 0.08, z + sideZ], [sizeX + 0.7, 0.2, sizeZ + 0.7], DARK, "bottom");
      w.box([x + sideX, 0.2, z + sideZ], [sizeX, 0.06, sizeZ], COLD, "bottom");
    }
    for (let index = 0; index < 5; index += 1) {
      const share = (index + 0.5) / 5 - 0.5;
      shine.push([x + share * wide, 0.4, z + long / 2, 2.8, 0.8, 0.86, 1, 0.26]);
      shine.push([x + share * wide, 0.4, z - long / 2, 2.8, 0.8, 0.86, 1, 0.26]);
    }
    for (const sideX of [-1, 1]) {
      shine.push([x + (sideX * wide) / 2, 0.4, z + long / 4, 2.8, 0.8, 0.86, 1, 0.26]);
      shine.push([x + (sideX * wide) / 2, 0.4, z - long / 4, 2.8, 0.8, 0.86, 1, 0.26]);
    }
    // A yellow frame and cross inside.
    for (const [sideX, sideZ, sizeX, sizeZ] of [[0, long / 2 - 1.6, wide - 3.2, 0.2], [0, 1.6 - long / 2, wide - 3.2, 0.2], [wide / 2 - 1.6, 0, 0.2, long - 3.2], [1.6 - wide / 2, 0, 0.2, long - 3.2]]) {
      w.box([x + sideX, 0.075, z + sideZ], [sizeX, 0.02, sizeZ], YELLOW, "bottom");
    }
    signOn(w, (u, v, d = 0) => {
      return [x + u, 0.075 + d, z - v];
    }, [-3, 3, -3, 3], 0.01, "pad", [0.27, 0.26, 0.28], 0.1);
  }
  // Roads of dashes, yellow lines, and gratings set into the deck.
  for (const [from, to] of [[[87, -57], [87, 1]], [[120, -57], [120, 1]]]) {
    w.box([from[0], 0.015, (from[1] + to[1]) / 2], [2, 0.03, to[1] - from[1]], look("concrete", [0.22, 0.22, 0.24], 0.1), "bottom");
    const count = 26;
    for (let index = 0; index < count; index += 1) {
      const z = from[1] + ((to[1] - from[1]) * (index + 0.5)) / count;
      w.box([from[0], 0.035, z], [1, 0.02, 0.9], PAINTS.white(0.2), "bottom");
    }
  }
  for (const [x, z, sizeX, sizeZ] of [[81, -30, 0.16, 54], [130, -30, 0.16, 54], [105, -33.5, 48, 0.16], [105, -4.6, 48, 0.16]]) {
    w.box([x, 0.02, z], [sizeX, 0.03, sizeZ], YELLOW, "bottom");
  }
  for (const [x, z, sizeX, sizeZ] of [[79, -48, 5, 8], [79, -14, 5, 7], [127, -46, 5, 8], [127, -26, 5, 8], [104, -30, 9, 3.4], [96, -1.4, 12, 3], [115, -1.4, 10, 3]]) {
    w.box([x, 0.03, z], [sizeX, 0.05, sizeZ], PAINTS.grate(0.1), "bottom");
  }
  // The edge of the apron, with low walls between its lamps.
  for (let index = 0; index < 6; index += 1) {
    const x = HANGAR.bay[0] + 3 + index * 8.6;
    w.box([x, 0.5, apron + 0.6], [5, 1, 0.9], PAINTS.concrete(), "bottom");
    w.box([x + 4.2, 0.2, apron + 0.6], [0.5, 0.4, 0.5], look("lamp", [1, 0.4, 0.2], 0.9), "bottom");
    shine.push([x + 4.2, 0.6, apron + 0.6, 2.4, 1, 0.34, 0.18, -0.8]);
  }
  // The dock: its floor, its sides, and lamps along them.
  slab(w, PIT.left, PIT.right, PIT.back, front, DEEP, look("deck", [0.3, 0.28, 0.27], 0.2));
  const sides = [[plane([PIT.left, 0, PIT.back], [1, 0]), PIT.right - PIT.left], [plane([PIT.left, 0, front], [0, -1]), front - PIT.back], [plane([PIT.right, 0, PIT.back], [0, 1]), front - PIT.back]];
  for (const [on, long] of sides) {
    patch(w, on, [0, long, DEEP, 0], look("panel", [0.4, 0.36, 0.3], 0.1));
    lump(w, on, [0, long, -0.6, 0.02], 0, 0.3, look("hazard", [0.7, 0.56, 0.12], 0.2));
    const count = Math.round(long / 6);
    for (let index = 0; index < count; index += 1) {
      const u = (long * (index + 0.5)) / count;
      lump(w, on, [u - 0.3, u + 0.3, DEEP, -0.6], 0, 0.4, DARK);
      w.box(on(u + 1.6, DEEP + 3.6, 0.2), [0.5, 0.5, 0.5], look("lamp", [1, 0.78, 0.3], 0.9));
      shine.push([...on(u + 1.6, DEEP + 3.6, 0.6), 4, 1, 0.74, 0.28, 0.5]);
    }
  }
  w.railing([[PIT.left - 0.3, 0, front - 0.5], [PIT.left - 0.3, 0, PIT.back - 0.3], [92, 0, PIT.back - 0.3]], PAINTS.rail(0.1), { high: 1.1, step: 1.8, bars: 2 });
  w.railing([[96.4, 0, PIT.back - 0.3], [PIT.right + 0.3, 0, PIT.back - 0.3], [PIT.right + 0.3, 0, front - 0.5]], PAINTS.rail(0.1), { high: 1.1, step: 1.8, bars: 2 });
  stairs(w, [94.2, 0, PIT.back - 0.1], [94.2, DEEP, PIT.back + 8], 3.4, 26, PAINTS.grate(0.1), DARK, DEEP);
  // Tanks, drums and pipes down there.
  for (const [x, z, radius, high] of [[88.6, 6, 1.5, 4.2], [88.6, 9.6, 1.5, 4.2], [122.6, 5, 1.7, 5], [122.6, 9.2, 1.7, 5]]) {
    w.turned([x, DEEP, z], [0, 1, 0], [[0, radius], [high - 0.8, radius], [high - 0.2, radius * 0.7], [high, 0.1]], [10, 14, 22][w.detail], look("steel", [0.56, 0.55, 0.52], 0.1));
    for (const level of [0.8, 2.4]) {
      w.turned([x, DEEP + level, z], [0, 1, 0], [[0, radius], [0, radius + 0.06], [0.24, radius + 0.06], [0.24, radius]], [10, 14, 22][w.detail], YELLOW);
    }
  }
  for (let index = 0; index < 8; index += 1) {
    barrel(w, [100 + (index % 4) * 1.1, DEEP, 4 + Math.floor(index / 4) * 1.1], 0.42, 1.1, [PAINTS.white(0.1), PAINTS.steel(0.1), PAINTS.blue(0.1)][index % 3]);
  }
  pipes(w, [[PIT.left + 0.6, DEEP + 1.4, front - 1], [PIT.left + 0.6, DEEP + 1.4, PIT.back + 0.6], [PIT.right - 0.6, DEEP + 1.4, PIT.back + 0.6]], 3, 0.18, PAINTS.steel(0.1), [0, 0.5, 0]);
  return shine;
}

// The four walls and the ceiling: the great door, tall windows, and yellow panels.
export function buildHangarWalls(w) {
  const shine = [];
  const wide = right - left;
  const deep = front - back;
  // The north wall is cut in columns, so that the door can have its curve.
  const [from, to] = [HANGAR_DOOR.left, HANGAR_DOOR.right];
  const north = plane([left, 0, back], [1, 0]);
  patch(w, north, [0, from - left, 0, top], WALL);
  patch(w, north, [to - left, wide, 0, top], WALL);
  const steps = [20, 34, 52][w.detail];
  const places = [];
  for (let index = 0; index <= steps; index += 1) {
    // Closer together in the curve.
    const share = 1 - (1 - index / steps) ** 1.5;
    places.push(from + (to - from) * share);
  }
  for (let index = 0; index < steps; index += 1) {
    const [one, two] = [places[index], places[index + 1]];
    const [highOne, highTwo] = [doorTop(one + 0.001), doorTop(two - 0.001)];
    w.quad([one, highOne, back], [two, highTwo, back], [two, top, back], [one, top, back], WALL, [[one, highOne], [two, highTwo], [two, top], [one, top]]);
    w.quad([one, highOne, back - 3], [two, highTwo, back - 3], [two, highTwo, back], [one, highOne, back], PAINTS.steel(0.4));
    w.bar([one, highOne - 0.12, back + 0.5], [two, highTwo - 0.12, back + 0.5], 1, 0.7, YELLOW, { up: [0, 0, 1] });
    if (index % 5 === 2) {
      w.box([one, highOne - 0.6, back + 0.6], [0.3, 0.3, 0.3], look("lamp", [1, 0.86, 0.6], 0.95));
      shine.push([one, highOne - 0.7, back + 0.8, 2.6, 1, 0.84, 0.56, 0.6]);
    }
  }
  w.quad([from, 0, back - 3], [from, 0, back], [from, doorTop(from), back], [from, doorTop(from), back - 3], PAINTS.steel(0.5));
  for (let index = 0; index < 4; index += 1) {
    const x = left + 1.2 + index * 2.2;
    girder(w, [x, 0, back + 0.4], [x, top, back + 0.4], 0.6, DARK, [1, 0, 0]);
  }
  // West: the door to the passage, girders, and a walk with a rail.
  const west = plane([left, 0, front], [0, -1]);
  holed(w, west, [0, deep, 0, top], [[front + 4, front + 9, 0, 4.2], [front + 25, front + 33, 9, 14]], WALL, { deep: 0.6, side: DARK });
  // East: three slanted windows full of daylight, over panels in yellow.
  const east = plane([right, 0, back], [0, 1]);
  const windows = [[8, 17, 8.6, 14], [24, 33, 8.6, 14], [40, 49, 8.6, 14]];
  holed(w, east, [0, deep, 0, top], windows, WALL, { deep: 1.4, side: PAINTS.steel(0.4) });
  for (const [windowLeft, windowRight, low, high] of windows) {
    for (let bar = 1; bar < 3; bar += 1) {
      const u = windowLeft + ((windowRight - windowLeft) * bar) / 3;
      w.bar(east(u - 0.8, low, -0.6), east(u + 0.8, high, -0.6), 0.24, 0.3, DARK);
    }
    shine.push([...east((windowLeft + windowRight) / 2, 11.4, 1.4), 13, 0.76, 0.86, 1, 0.2]);
  }
  for (let index = 0; index < 7; index += 1) {
    const u = 2 + index * 11;
    lump(w, east, [u, u + 9.4, 5.2, 7.6], 0, 0.7, look("container", [0.62, 0.44, 0.1], 0.12));
    lump(w, west, [u, u + 9.4, 15.4, 17.6], 0, 0.7, look("container", [0.62, 0.44, 0.1], 0.12));
  }
  for (const [on, long] of [[west, deep], [east, deep]]) {
    const count = 9;
    for (let index = 0; index <= count; index += 1) {
      const u = 0.6 + ((long - 1.2) * index) / count;
      if (on === west && u > front + 2.4 && u < front + 10) {
        continue;
      }
      const foot = on(u, 0, 0.5);
      girder(w, foot, add(foot, [0, top, 0]), 0.8, DARK, [1, 0, 0]);
      // Small blue lamps climb the posts, and pads line the wall between them.
      for (const v of [9.4, 12.2, 15]) {
        w.box(on(u, v, 1.02), [0.2, 0.2, 0.2], look("lamp", [0.3, 0.4, 1], 1));
        shine.push([...on(u, v, 1.2), 1.6, 0.34, 0.44, 1, 1]);
      }
      if (index < count && !(on === west && index < 6)) {
        const each = (long - 1.2) / count;
        for (const [low, high] of [[0.7, 4.6], [9.4, 13.4]]) {
          if (on === east && low > 5) {
            continue;
          }
          lump(w, on, [u + 0.8, u + each / 2 - 0.1, low, high], 0, 0.24, PADDED);
          lump(w, on, [u + each / 2 + 0.1, u + each - 0.8, low, high], 0, 0.24, PADDED);
        }
      }
    }
  }
  // South: wide openings over the dock that look out over the City, and solid ends.
  const south = plane([right, 0, front], [-1, 0]);
  const hole = [right - PIT.right + 1.4, right - PIT.left - 1.4, DEEP + 1.4, 12.6];
  holed(w, south, [0, wide, DEEP, top], [hole], WALL, { deep: 1.6, side: PAINTS.steel(0.5) });
  for (const share of [0.34, 0.67]) {
    const u = hole[0] + (hole[1] - hole[0]) * share;
    lump(w, south, [u - 0.5, u + 0.5, hole[2], hole[3]], -1.2, -0.2, DARK);
  }
  lump(w, south, [hole[0], hole[1], 8.4, 9.2], -1.1, -0.3, DARK);
  signOn(w, south, [3, 7.4, 6, 10.4], 0.06, "letter", [0.66, 0.5, 0.1], 0.2);
  w.railing([[PIT.left + 1.4, DEEP + 1.4, front + 0.4], [PIT.right - 1.4, DEEP + 1.4, front + 0.4]], PAINTS.black(0.4), { high: 1.1, step: 2.4 });
  // The ceiling, with a skylight frame that is only dark glass.
  slab(w, left, right, back, front, top, look("concrete", [0.15, 0.15, 0.19], 0.02));
  shine.push(wallLamp(w, west, [front + 6.5, 5], [0.7, 0.84, 1], { long: 2.4 }));
  return shine;
}

// Pillars, trusses, ducts, cranes and all the small lamps under the roof.
export function buildHangarFrame(w) {
  const shine = [];
  // Red legs that lean together, as those of a crane, under dark posts.
  const pillars = [[90, -30.6], [120.6, -32], [120.6, -6], [90, -3.6]];
  for (const [x, z] of pillars) {
    girder(w, [x, 12.6, z], [x, top, z], 1.2, DARK, [1, 0, 0]);
    w.box([x, 12.4, z], [2.6, 0.9, 1.9], RED);
    for (const side of [-1, 1]) {
      // A slanted leg in red with a row of white stripes, on a dark foot.
      const [foot, head] = [[x + side * 4.6, 0.5, z], [x + side * 0.7, 12.4, z]];
      const way = unitOf(add(head, foot, -1));
      w.bar(foot, head, 1, 1.3, RED, { up: [0, 0, 1] });
      const stripes = [6, 14, 18][w.detail];
      for (let index = 0; index < stripes; index += 1) {
        const middle = add(foot, way, 3 + (index * 6.6) / stripes);
        const aslant = [way[0] * 0.24, way[1] * 0.24, 0];
        for (const face of [-0.68, 0.68]) {
          const at = (across, along) => {
            return [middle[0] + way[1] * across + way[0] * along + aslant[0] * across * 2, middle[1] - way[0] * across + way[1] * along + aslant[1] * across * 2, z + face];
          };
          w.quad(at(-0.3, -0.1), at(0.3, -0.1), at(0.3, 0.1), at(-0.3, 0.1), PAINTS.white(0.12));
        }
        // The same on the side that looks away from the other leg.
        const out = add(middle, [way[1], -way[0], 0], side * 0.53);
        w.quad(add(out, [-way[0] * 0.24, -way[1] * 0.24, -0.4]), add(out, [way[0] * 0.04, way[1] * 0.04, 0.4]), add(out, [way[0] * 0.24, way[1] * 0.24, 0.4]), add(out, [-way[0] * 0.04, -way[1] * 0.04, -0.4]), PAINTS.white(0.12));
      }
      w.box([foot[0], 0.3, z], [2.2, 0.6, 2.2], look("hazard", [0.7, 0.56, 0.12], 0.1), "bottom");
      shine.push([foot[0], 1.4, z + 1.2, 2.2, 1, 0.34, 0.16, 0.3]);
    }
    w.bar([x - 2.9, 5.8, z], [x + 2.9, 5.8, z], 0.4, 0.5, RED);
  }
  // Two layers of trusses: long ones, and short ones across. The plain level has fewer
  // struts in them.
  const bay = [9.6, 4.6, 3.4][w.detail];
  const sides = ["left right", "left right top bottom", "left right top bottom"][w.detail];
  const lines = [[82, 98, 112, 128], [82, 90, 98, 105, 112, 120.6, 128], [82, 90, 98, 105, 112, 120.6, 128]][w.detail];
  for (const x of lines) {
    w.truss([x, top - 1.6, back], [x, top - 1.6, front], { wide: 0.7, high: 1.5, bay, sides, thick: 0.14, strut: 0.08, look: DARK });
  }
  const crossings = [4, 8, 11][w.detail];
  for (let index = 0; index < crossings; index += 1) {
    const z = back + 3 + ((front - back - 6) * index) / (crossings - 1);
    w.truss([left, top - 3.1, z], [right, top - 3.1, z], { wide: 0.6, high: 1.2, bay, sides, thick: 0.14, strut: 0.08, look: [DARK, PAINTS.rail(0.06)][index % 2] });
  }
  for (const z of [-46, -20, 6]) {
    girder(w, [left, 13.6, z], [right, 13.6, z], 1, look("container", [0.62, 0.44, 0.1], 0.08));
  }
  // Blue and warm lamps between them.
  for (let index = 0; index < [24, 40, 56][w.detail]; index += 1) {
    const x = left + 3 + 54 * chanceAt(index, 1, 211);
    const z = back + 3 + 72 * chanceAt(index, 2, 211);
    const y = top - 3.9 - 2 * chanceAt(index, 3, 211);
    let colour = [0.3, 0.38, 1];
    if (index % 3 === 0) {
      colour = [1, 0.7, 0.4];
    }
    w.box([x, y + 0.1, z], [0.3, 0.16, 0.3], look("lamp", colour, 0.95));
    shine.push([x, y, z, 1.9, ...colour, 0.9]);
  }
  // Ducts, thick and thin, with bends.
  const tin = look("steel", [0.44, 0.42, 0.44], 0.06);
  const ducts = [
    [[[76.6, 8.6, front - 1], [76.6, 8.6, -20], [80, 12, -26], [80, 12, back + 2]], 0.8],
    [[[133.4, 10.4, back + 2], [133.4, 10.4, -8], [130, 13.4, -2], [130, 13.4, front - 1]], 0.8],
    [[[76, 14.8, -12], [100, 14.8, -12], [104, 11.6, -12], [122, 11.6, -12], [134, 11.6, -12]], 0.7],
    [[[76, 15.6, -37], [96, 15.6, -37], [100, 14.6, -40], [134, 14.6, -40]], 0.6],
    [[[122, 7.8, -56], [122, 7.8, -40], [126, 7.8, -34], [134, 7.8, -34]], 0.9],
  ];
  for (const [line, radius] of ducts) {
    w.pipe(line, radius, tin, [8, 11, 16][w.detail]);
    for (let index = 0; index < line.length - 1; index += 1) {
      const way = add(line[index + 1], line[index], -1);
      const long = Math.hypot(...way);
      const rings = Math.floor(long / 5);
      for (let ring = 1; ring <= rings; ring += 1) {
        w.turned(add(line[index], way, ring / (rings + 1)), way, [[0, radius], [0.01, radius + 0.09], [0.3, radius + 0.09], [0.31, radius]], [8, 11, 16][w.detail], DARK);
      }
    }
  }
  pipes(w, [[left + 1, 12, back + 1], [left + 1, 12, front]], 4, 0.12, tin, [0, 0.36, 0]);
  // A walk along the west and north sides, on brackets, with stairs.
  slab(w, left, left + 3.4, back, -8, 7, PAINTS.grate(0.08));
  w.railing([[left + 3.4, 7, back + 0.4], [left + 3.4, 7, -8], [left, 7, -8]], YELLOW, { high: 1.1, step: 2, bars: 2 });
  for (let index = 0; index < 9; index += 1) {
    const z = back + 2 + index * 5.6;
    w.bar([left + 0.4, 5, z], [left + 3.4, 6.8, z], 0.2, 0.2, DARK);
    w.bar([left, 6.84, z], [left + 3.4, 6.84, z], 0.2, 0.2, DARK);
  }
  slab(w, right - 4, right, back, front - 6, 7.8, PAINTS.grate(0.08));
  w.railing([[right - 4, 7.8, back + 0.4], [right - 4, 7.8, front - 6]], YELLOW, { high: 1.1, step: 2.4, bars: 2 });
  stairs(w, [right - 5.4, 7.8, 2], [right - 5.4, 0, 12], 2, 26, PAINTS.grate(0.08), DARK, 0);
  // A yellow crane under the roof with two slings, and a big red arm.
  w.truss([left + 2, 16.4, -26.4], [right - 2, 16.4, -26.4], { wide: 1.4, high: 1.2, bay: [5, 2.4, 2.4][w.detail], thick: 0.2, strut: 0.1, look: YELLOW });
  w.box([99, 15.4, -26.4], [3, 1, 2.6], YELLOW);
  for (const side of [-3, 3]) {
    w.bar([99 + side, 14.4, -26.4], [99, 15.2, -26.4], 0.4, 0.4, YELLOW);
    w.box([99 + side, 14.2, -26.4], [1.2, 0.6, 1.2], YELLOW);
    for (const loop of [-0.3, 0.3]) {
      w.bar([99 + side + loop, 13.9, -26.4], [99 + side + loop, 10.4, -26.4], 0.16, 0.5, PAINTS.black(0.06));
    }
    w.box([99 + side, 10.4, -26.4], [0.8, 0.2, 0.5], PAINTS.black(0.06));
  }
  const red = PAINTS.redSteel(0.1);
  const joints = [[128, 0.6, -14], [128.4, 7, -15.4], [123.6, 10.4, -18], [121.4, 7.4, -19.4]];
  w.turned(joints[0], [0, 1, 0], [[-0.6, 1.7], [0.2, 1.7], [0.4, 1.1], [1.2, 0.9]], 16, DARK);
  for (let index = 0; index < 3; index += 1) {
    girder(w, joints[index], joints[index + 1], 0.9 - index * 0.16, red);
    w.turned(add(joints[index + 1], [0, 0, -0.6]), [0, 0, 1], [[0, 0.02], [0, 0.56], [1.2, 0.56], [1.2, 0.02]], 14, DARK);
  }
  for (const [from, to, sag] of [[[80, 17, -50], [96, 14, -34], 3], [[112, 17, -48], [130, 13, -30], 2.6], [[84, 16, -4], [104, 17, -16], 3], [[110, 16, 0], [132, 12, -8], 2.4]]) {
    rope(w, from, to, sag, PAINTS.black(0.05), { thick: 0.07 });
  }
  // The hook on its chain in the great door.
  w.bar([99, 17, -52], [99, 11.6, -52], 0.07, 0.07, PAINTS.black(0.1));
  roundWall(w, [99, -52], [[0.02, 11.6], [0.3, 11.4], [0.3, 10.9], [0.02, 10.8]], 0, Math.PI * 2, 10, YELLOW);
  return shine;
}

// Amanda Holliday's place in the south-west, and loads all over the deck.
export function buildHangarThings(w) {
  const shine = [];
  // Stacked plates with a cone and a bottle, blue crates, and the hanging container.
  for (let index = 0; index < 8; index += 1) {
    w.box([98, 0.1 + index * 0.17, -1], [4, 0.13, 2.2], look("steel", [0.36, 0.4, 0.46], 0.1));
  }
  for (const x of [96.8, 99.2]) {
    w.box([x, 0.7, -1], [0.3, 1.44, 2.3], PAINTS.black(0.1));
  }
  cone(w, [97.6, 1.42, -1.2], 0.1);
  const box = [96.6, 4.6, 0.6];
  w.box(box, [5.4, 2.2, 1.8], PAINTS.yellow(0.14));
  for (const side of [-0.92, 0.92]) {
    signOn(w, (u, v, d = 0) => {
      return [box[0] + u * Math.sign(side), box[1] + v, box[2] + side + d * Math.sign(side)];
    }, [-2.5, 2.5, 0, 0.9], 0.02, "screen", [0.24, 0.26, 0.32], 0.1);
    w.box([box[0], box[1] - 0.2, box[2] + side], [3.8, 0.5, 0.06], look("hazard", [0.7, 0.56, 0.12], 0.14));
  }
  for (const [x, z] of [[-2.4, -0.7], [2.4, -0.7], [2.4, 0.7], [-2.4, 0.7]]) {
    w.bar([box[0] + x, box[1] + 1.1, box[2] + z], [box[0], 13.4, box[2]], 0.05, 0.05, PAINTS.black(0.1));
  }
  const loads = [
    [102.4, 0.6, 1.3, PAINTS.blue(0.1), 0], [92.6, -3, 1.2, PAINTS.blue(0.1), 0.2], [92.4, -1.4, 1, PAINTS.rail(0.1), 0], [82, 4, 1.4, PAINTS.blue(0.1), 0.1], [82.2, 6.2, 1.2, PAINTS.wood(0.1), 0],
    [83.4, -52, 1.4, PAINTS.blue(0.1), 0.3], [128, -52, 1.6, PAINTS.blue(0.1), 0], [130, -50, 1.4, PAINTS.yellow(0.1), 0.1], [131, -22, 1.4, PAINTS.blue(0.1), 0], [131, -20, 1.4, PAINTS.rail(0.1), 0],
    [129, 4, 1.5, PAINTS.white(0.1), 0], [130, 7, 1.5, PAINTS.blue(0.1), 0.2], [116, -28, 1.4, PAINTS.black(0.1), 0.2], [93.6, -26.8, 1.2, PAINTS.blue(0.1), 0.5],
  ];
  loads.forEach(([x, z, size, paint, turn], index) => {
    crate(w, [x, 0, z], [size, size * 0.86, size], paint, turn);
    if (index % 3 === 0) {
      crate(w, [x + 0.1, size * 0.86, z], [size * 0.7, 0.6, size * 0.7], PAINTS.steel(0.1), turn + 0.4);
    }
  });
  for (const [x, z] of [[88.6, -8], [90.2, -9.4], [85.4, -21], [118.6, -22], [117.6, -36], [95, -36], [124, -11], [110, -34]]) {
    cone(w, [x, 0.02, z], 0.12);
  }
  // Her benches with tools, a half open engine, and lights on stands.
  table(w, [80, 0, -1.6], [1.2, 0.95, 4], PAINTS.steel(0.1));
  table(w, [84.4, 0, 1.2], [4, 0.95, 1.2], PAINTS.wood(0.1));
  rack(w, [76, 0, 1], [1, 0], [5, 2.8], 21, 0.1);
  rack(w, [76, 0, 8], [1, 0], [5, 2.8], 22, 0.1);
  w.turned([78.6, 1.7, 14], [1, 0, 0.2], [[0, 0.5], [0.2, 0.98], [1.6, 1.1], [1.7, 0.86], [2.4, 0.86], [2.5, 1.02], [3.4, 0.94], [3.8, 0.4], [3.82, 0.02]], [12, 18, 26][w.detail], look("steel", [0.5, 0.48, 0.47], 0.1));
  for (let index = 0; index < 7; index += 1) {
    const turn = index * 0.9;
    w.bar([80.4 + Math.sin(index) * 0.5, 1.8 + Math.cos(turn) * 1.02, 14.4 + Math.sin(turn) * 1.02], [82, 1.8 + Math.cos(turn + 0.4) * 1.04, 14.7 + Math.sin(turn + 0.4) * 1.04], 0.12, 0.12, [look("brass", [0.5, 0.3, 0.14], 0.1), PAINTS.rail(0.1)][index % 2]);
  }
  for (const x of [79.2, 81.6]) {
    w.box([x, 0.4, 14.4], [0.4, 0.8, 1.8], YELLOW, "bottom");
  }
  for (const [x, z] of [[88, 0.4], [79, -8], [123, -26.4], [98, -36.4]]) {
    // A lamp on three legs.
    for (let leg = 0; leg < 3; leg += 1) {
      const turn = leg * 2.09;
      w.bar([x + Math.cos(turn) * 0.5, 0, z + Math.sin(turn) * 0.5], [x, 1, z], 0.05, 0.05, YELLOW);
    }
    w.bar([x, 1, z], [x, 2.4, z], 0.06, 0.06, YELLOW);
    w.box([x, 2.6, z], [0.9, 0.44, 0.24], PAINTS.black(0.1));
    w.box([x, 2.6, z + 0.13], [0.78, 0.34, 0.02], COLD);
    shine.push([x, 2.6, z + 0.3, 3.4, 0.8, 0.88, 1, 0.7]);
  }
  // Lakshmi's old corner by the big pipe in the east, and red barriers.
  w.turned([125.4, 1.6, -56], [0, 0, 1], [[0, 1.5], [14, 1.5]], [10, 16, 24][w.detail], look("panel", [0.44, 0.43, 0.47], 0.1));
  for (const z of [-54, -49, -44]) {
    w.box([125.4, 0.3, z], [2.6, 0.6, 0.6], DARK, "bottom");
  }
  for (const [x, z, long] of [[106.4, 0.9, 4]]) {
    w.box([x, 0.9, z], [long, 0.34, 0.08], look("hazard", [0.66, 0.1, 0.06], 0.14));
    for (const end of [-long / 2 + 0.3, long / 2 - 0.3]) {
      w.bar([x + end, 0, z], [x + end, 1.1, z], 0.1, 0.1, PAINTS.rail(0.1));
    }
  }
  return shine;
}

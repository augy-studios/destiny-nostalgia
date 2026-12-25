// Explore: the two rooms that lie beyond the Hall of Heroes' doors (see
// neomuna-pouka-pond-around.js). Through the eight-sided doorway, the memorial room:
// huge and pale, with a wall of small shelves that thin falls run down, columns with
// pinched waists, green glass that hangs from the roof and rows of upright stones. And
// through the square door the teal passage that you come in by.

import { ENTRANCE, MEMORIAL, PASSAGE } from "./neomuna-pouka-pond-around-plan.js";
import { DOOR_OUTLINE } from "./neomuna-pouka-pond-around-hall.js";
import { VEIL } from "./neomuna-pouka-pond-around-look.js";
import { KIND, ZONE, fillOutline, frameRound, lookLike, planeOf, roundedOutline, shade } from "./neomuna-pouka-pond-around-shapes.js";

const FULL_TURN = Math.PI * 2;
const PALE = { colour: [186, 182, 196], kind: KIND.grain, tile: 3, zone: ZONE.memorial };
const BLUE_GREY = lookLike(PALE, { colour: [126, 130, 176], tile: 2.2 });
const LILAC = lookLike(PALE, { colour: [186, 172, 186] });
const DARK = lookLike(PALE, { colour: [66, 60, 74] });
const DARK_COLUMN = lookLike(PALE, { colour: [78, 82, 98], tile: 4 });
const SHINING_COLUMN = lookLike(PALE, { colour: [132, 134, 154], kind: KIND.polish, tile: 4 });
const TEAL_WALL = lookLike(PALE, { colour: [92, 124, 126], tile: 4 });
const WALK = { colour: [255, 246, 238], kind: KIND.maze, tile: 2.6, zone: ZONE.memorial };
const LIGHT = { colour: [240, 250, 252], kind: KIND.grain, tile: 6, zone: ZONE.glowing };
const CYAN = { colour: [110, 220, 246], kind: KIND.grain, tile: 6, zone: ZONE.glowing };

// How high the floors of the memorial room lie.
export const LEVELS = { floor: 0.22, plaza: 0.56, water: 0.16, terrace: 1.3 };
// The round plaza, the two pools on both sides of the walk, the terrace before the wall.
export const PLAZA = { x: 32, radius: 11 };
export const POOLS = { fromX: 40.5, toX: 62, near: 2.7, far: 6.4 };
export const TERRACE_X = 65.4;
// The beds with red-flowered plants: [x, z, half length, half width].
export const BEDS = [[45, -3.6, 3.4, 1.7], [45.5, 19.8, 3.2, 1.7], [57, -5.2, 3, 1.5], [58, 21.4, 3, 1.5], [30, -9, 2.8, 1.5], [30.5, 25.4, 2.8, 1.5]];
// The great columns.
export const COLUMNS = [[45, -12.6], [45, 28.6], [63, -13.6], [63, 29.6]];

/* ------------------------------------------------------------------ */
/* The memorial room                                                    */
/* ------------------------------------------------------------------ */

// The floors: the plaza with its curved trough, the walk with the maze, the pools, the
// side floors and the steps up to the terrace.
function addFloors(works, veils) {
  works.use("beyond");
  const { fromX, toX, halfWide, z } = MEMORIAL;
  const sides = works.pick(72, 44, 24);
  const grille = { colour: [104, 104, 124], kind: KIND.mat, tile: 1.5, zone: ZONE.memorial };
  works.flat([[fromX, LEVELS.floor, z + halfWide], [POOLS.fromX, LEVELS.floor, z + halfWide], [POOLS.fromX, LEVELS.floor, z - halfWide], [fromX, LEVELS.floor, z - halfWide]], grille);
  for (const side of [-1, 1]) {
    works.flat([[POOLS.fromX, LEVELS.floor, z + side * POOLS.far], [TERRACE_X, LEVELS.floor, z + side * POOLS.far], [TERRACE_X, LEVELS.floor, z + side * halfWide], [POOLS.fromX, LEVELS.floor, z + side * halfWide]], PALE);
    // Broad joints across the pale floor.
    for (let joint = 0; joint < works.pick(6, 6, 2); joint += 1) {
      const x = POOLS.fromX + 1.5 + joint * 3.9;
      works.box([x - 0.04, LEVELS.floor - 0.05, z + side * (POOLS.far + 0.6)], [x + 0.04, LEVELS.floor + 0.008, z + side * halfWide], DARK);
    }
    // The pool's bed and its rounded, dark and white edges.
    works.box([POOLS.fromX - 5, -0.75, z + side * POOLS.near], [POOLS.toX, -0.7, z + side * POOLS.far], lookLike(PALE, { colour: [70, 104, 104] }));
    works.box([POOLS.fromX - 3, -0.72, z + side * (POOLS.far + 0.02)], [POOLS.toX + 0.4, LEVELS.plaza - 0.04, z + side * (POOLS.far + 0.42)], DARK, 0.08);
    works.box([POOLS.fromX - 2.6, LEVELS.floor, z + side * (POOLS.far + 0.42)], [POOLS.toX + 0.8, LEVELS.floor + 0.2, z + side * (POOLS.far + 0.66)], lookLike(PALE, { colour: [226, 222, 232] }), 0.05);
    works.box([POOLS.toX, -0.72, z + side * POOLS.near], [POOLS.toX + 0.5, LEVELS.plaza - 0.04, z + side * (POOLS.far + 0.42)], DARK, 0.08);
    const reach = [POOLS.fromX - 2.2, POOLS.toX + 0.1];
    veils.add([[reach[0], LEVELS.water, z + side * POOLS.near], [reach[1], LEVELS.water, z + side * POOLS.near], [reach[1], LEVELS.water, z + side * (POOLS.far + 0.1)], [reach[0], LEVELS.water, z + side * (POOLS.far + 0.1)]], VEIL.pool);
  }
  // The plaza: a big round step, blue-grey on top with a dark rim and a lilac edge.
  works.pot([PLAZA.x, 0, z], [
    [PLAZA.radius + 0.1, LEVELS.floor, LILAC], [PLAZA.radius + 0.1, 0.4, LILAC], [PLAZA.radius, 0.5, LILAC], [PLAZA.radius - 0.18, LEVELS.plaza, DARK], [PLAZA.radius - 0.55, LEVELS.plaza, undefined],
  ], sides);
  works.pot([PLAZA.x, 0, z], [[6.6, LEVELS.plaza, lookLike(DARK, { colour: [104, 86, 96] })], [6.25, LEVELS.plaza, undefined]], sides);
  // Its top is laid in one direction, so that the picture does not run out from the middle.
  for (const [near, far] of [[6.6, PLAZA.radius - 0.55], [0.05, 6.25]]) {
    works.sheet(sides, 1, (columnShare, rowShare) => {
      const reach = near + (far - near) * rowShare;
      return [PLAZA.x + Math.cos(columnShare * FULL_TURN) * reach, LEVELS.plaza, z + Math.sin(columnShare * FULL_TURN) * reach];
    }, () => { return [0, 1, 0]; }, BLUE_GREY);
  }
  // A trough that opens toward the wall: its sunken edge shows as a dark, lit band.
  works.pot([PLAZA.x, 0, z], [[6.62, LEVELS.plaza + 0.01, DARK], [6.5, LEVELS.plaza + 0.07, LILAC], [6.34, LEVELS.plaza + 0.07, DARK], [6.22, LEVELS.plaza + 0.01, undefined]], Math.round(sides * 0.7), [0.55, 5.73]);
  // The walk to the terrace, with the maze on it and a round end on the plaza.
  works.box([PLAZA.x, LEVELS.water - 0.8, z - POOLS.near], [TERRACE_X, LEVELS.plaza + 0.04, z + POOLS.near], DARK, 0.04);
  works.box([PLAZA.x, LEVELS.plaza, z - POOLS.near + 0.34], [TERRACE_X, LEVELS.plaza + 0.075, z + POOLS.near - 0.34], WALK, 0.01);
  works.pot([PLAZA.x, 0, z], [[POOLS.near, LEVELS.plaza, DARK], [POOLS.near, LEVELS.plaza + 0.04, DARK], [POOLS.near - 0.34, LEVELS.plaza + 0.075, WALK], [0.02, LEVELS.plaza + 0.075, undefined]], Math.round(sides / 2), [Math.PI / 2, Math.PI * 1.5]);
  // The long plinth on the walk, with cut corners, and dark blocks with lamps beside it.
  works.prism([[33.4, z - 0.7], [34.1, z - 1.25], [47, z - 1.05], [47.6, z - 0.5], [47.6, z + 0.5], [47, z + 1.05], [34.1, z + 1.25], [33.4, z + 0.7]], LEVELS.plaza, LEVELS.plaza + 0.62, lookLike(PALE, { colour: [128, 124, 152] }), 0.12);
  for (const [x, side, high] of [[37.2, -1, 0.5], [39.4, -1, 0.72], [41.4, -1, 0.46], [50.6, 1, 0.6], [53.5, -1, 0.5]]) {
    works.box([x - 0.5, LEVELS.plaza, z + side * 1.95 - 0.34], [x + 0.5, LEVELS.plaza + high, z + side * 1.95 + 0.34], DARK, 0.05);
    works.box([x - 0.42, LEVELS.plaza + high * 0.3, z + side * 1.95 - 0.35], [x + 0.42, LEVELS.plaza + high * 0.42, z + side * 1.95 + 0.35], lookLike(LIGHT, { colour: [226, 200, 150] }));
  }
  // Steps up to the terrace, all the way across.
  for (let step = 0; step < 6; step += 1) {
    const up = LEVELS.floor + ((LEVELS.terrace - LEVELS.floor) * (step + 1)) / 6;
    works.box([TERRACE_X + step * 0.42, 0, z - halfWide], [TERRACE_X + step * 0.42 + 0.5, up, z + halfWide], shadeLook(PALE, 0.86 + step * 0.03), 0.03);
  }
  works.box([TERRACE_X + 2.9, 0.4, z - halfWide], [toX, LEVELS.terrace, z + halfWide], PALE, 0.02);
}

// A look with its colour made `times` as bright.
function shadeLook(look, times) {
  return lookLike(look, { colour: shade(look.colour, times) });
}

// The far wall: rows of small shelves between thin ribs, green and brown streaks, falls.
function addShelfWall(works, veils) {
  works.use("beyond", true);
  const { toX, halfWide, z, top } = MEMORIAL;
  const back = lookLike(PALE, { colour: [150, 158, 168], tile: 5 });
  works.box([toX, 0, z - halfWide], [toX + 0.8, top + 0.6, z + halfWide], back);
  const columns = 19;
  const rows = works.pick(14, 12, 6);
  const wide = (halfWide * 2 - 5) / columns;
  const shelf = lookLike(PALE, { colour: [212, 214, 222] });
  const under = lookLike(PALE, { colour: [92, 104, 112] });
  for (let column = 0; column <= columns; column += 1) {
    const across = z - halfWide + 2.5 + column * wide;
    works.box([toX - 0.26, LEVELS.terrace, across - 0.09], [toX, top - 3, across + 0.09], lookLike(PALE, { colour: [118, 128, 138] }));
    if (column === columns) {
      continue;
    }
    for (let row = 0; row < rows; row += 1) {
      const up = LEVELS.terrace + 1.2 + row * ((top - 7) / rows);
      const from = across + wide * 0.2;
      const to = across + wide * 0.8;
      if (works.random() < 0.05) {
        continue;
      }
      // The board, and the slanting shade that it throws on the wall.
      const board = shadeLook(shelf, 0.82 + works.random() * 0.3);
      works.flat([[toX - 0.86, up, from], [toX - 0.86, up, to], [toX - 0.02, up, to], [toX - 0.02, up, from]], shadeLook(under, 0.9));
      if (works.detail < 2) {
        works.flat([[toX - 0.86, up + 0.09, from], [toX - 0.86, up + 0.09, to], [toX - 0.02, up + 0.09, to], [toX - 0.02, up + 0.09, from]], board);
        works.flat([[toX - 0.86, up, from], [toX - 0.86, up, to], [toX - 0.86, up + 0.09, to], [toX - 0.86, up + 0.09, from]], board);
      } else {
        works.box([toX - 0.86, up, from], [toX - 0.02, up + 0.09, to], board);
      }
      if (works.detail === 2) {
        works.flat([[toX - 0.012, up - 0.02, to], [toX - 0.012, up - 0.02, from], [toX - 0.012, up - 0.95, from + wide * 0.42], [toX - 0.012, up - 0.95, to + wide * 0.36]], under);
        works.flat([[toX - 0.8, up, from + 0.1], [toX - 0.02, up - 0.3, from + 0.1], [toX - 0.02, up, from + 0.1]], under);
      } else {
        works.flat([[toX - 0.012, up - 0.02, to], [toX - 0.012, up - 0.02, from], [toX - 0.012, up - 0.95, from + wide * 0.42], [toX - 0.012, up - 0.95, to + wide * 0.36]], under);
      }
    }
  }
  // Hanging dry roots and stains down the wall, as torn strips.
  const strips = works.pick(60, 40, 0);
  for (let strip = 0; strip < strips; strip += 1) {
    const across = z + (works.random() - 0.5) * (halfWide * 1.7);
    const from = LEVELS.terrace + 3 + works.random() * 11;
    const long = 2 + works.random() * 5;
    const half = 0.05 + works.random() * 0.13;
    const colour = [[96, 100, 84], [118, 102, 92], [78, 100, 92]][Math.floor(works.random() * 3)];
    works.flat([[toX - 0.03, from, across - half], [toX - 0.03, from - long * 0.3, across - half * 1.5], [toX - 0.03, from - long, across + (works.random() - 0.5) * 0.2], [toX - 0.03, from - long * 0.5, across + half], [toX - 0.03, from - 0.2, across + half * 1.3]], lookLike(PALE, { colour }));
  }
  // The falls, each out of a shelf, with a splash at its foot.
  for (const [across, up, half] of [[-15.6, 8.5, 0.5], [-12.4, 13.2, 0.55], [-7.5, 14.5, 0.75], [-3.4, 18.4, 0.62], [3.7, 18.6, 0.6], [6.4, 15, 0.85], [10.6, 11, 0.45], [13.3, 14.2, 0.6], [17.5, 9.4, 0.5]]) {
    const near = toX - 0.9;
    veils.add([[near - 0.2, LEVELS.terrace, z + across - half * 1.25], [near - 0.2, LEVELS.terrace, z + across + half * 1.25], [near, up, z + across + half * 0.8], [near, up, z + across - half * 0.8]], VEIL.fall);
    veils.add([[near - 1.0, LEVELS.terrace + 0.05, z + across - half * 1.8], [near - 1.0, LEVELS.terrace + 0.05, z + across + half * 1.8], [near - 0.35, LEVELS.terrace + 1.7, z + across + half * 1.2], [near - 0.35, LEVELS.terrace + 1.7, z + across - half * 1.2]], VEIL.spray);
    works.box([near - 1.4, LEVELS.terrace - 0.01, z + across - half * 2.2], [near + 0.8, LEVELS.terrace + 0.16, z + across - half * 2], DARK, 0.03);
    works.box([near - 1.4, LEVELS.terrace - 0.01, z + across + half * 2], [near + 0.8, LEVELS.terrace + 0.16, z + across + half * 2.2], DARK, 0.03);
    works.box([near - 1.5, LEVELS.terrace - 0.01, z + across - half * 2.2], [near - 1.35, LEVELS.terrace + 0.16, z + across + half * 2.2], DARK, 0.03);
  }
}

// The other three walls and the ceiling with its stepped, waving lip and round light.
function addShell(works, veils) {
  works.use("beyond", true);
  const { fromX, toX, halfWide, z, top } = MEMORIAL;
  const door = DOOR_OUTLINE.map((place) => { return [z + place[0], place[1]]; });
  const outline = [[z - halfWide, 0], [z + halfWide, 0], [z + halfWide, top], [z - halfWide, top]];
  works.wallWithHoles(fromX - 0.5, 0.5, outline, [door], lookLike(TEAL_WALL, { zone: ZONE.outside }), TEAL_WALL);
  const nearPlane = planeOf([fromX, 0, 0], [0, 0, 1], [0, 1, 0], [1, 0, 0]);
  frameRound(works, nearPlane, door, [[0.9, 0, TEAL_WALL], [0.85, 0.2, PALE], [0.5, 0.34, PALE], [0.3, 0.3, DARK], [0.22, 0.2, DARK], [0.2, 0.2, PALE], [0, 0.12, PALE], [0, -0.5, undefined]]);
  // The two long walls: tall fields of faint gold signs on teal, between dark uprights.
  for (const side of [-1, 1]) {
    const at = z + side * halfWide;
    works.box([fromX - 0.5, 0, at], [toX + 0.8, top + 0.6, at + side * 0.8], TEAL_WALL);
    const plane = planeOf([0, 0, at], [1, 0, 0], [0, 1, 0], [0, 0, -side]);
    for (let field = 0; field < 9; field += 1) {
      const from = fromX + 1.6 + field * 5.9;
      works.box(plane.at(from - 0.5, 0, -0.1), plane.at(from - 0.1, top, 0.5), DARK_COLUMN, 0.06);
      works.box(plane.at(from + 0.2, 4.4, -0.1), plane.at(from + 4.9, top - 1, 0.08), lookLike(TEAL_WALL, { colour: [116, 128, 116] }), 0.02);
      if (works.detail === 0) {
        continue;
      }
      const gold = lookLike(TEAL_WALL, { colour: [168, 146, 108] });
      for (const [middle, half] of [[7.6, 1.5], [13.2, 2.4], [19.6, 1.8]]) {
        const sign = [[0, half], [0.7, half * 0.6], [0.7, -half * 0.6], [0, -half], [-0.7, -half * 0.6], [-0.7, half * 0.6]].map((place) => { return [from + 2.5 + place[0], middle + place[1]]; });
        frameRound(works, plane, sign, [[0.05, 0.085, gold], [-0.03, 0.085, undefined]]);
        if (works.detail < 2) {
          continue;
        }
        frameRound(works, plane, sign.map((place) => { return [from + 2.5 + (place[0] - from - 2.5) * 0.5, middle + (place[1] - middle) * 0.6]; }), [[0.04, 0.085, gold], [-0.02, 0.085, undefined]]);
      }
    }
    // A gallery along the foot of the wall, with a dark rail and low lamps like wings.
    works.box(plane.at(fromX, 3.7, 0), plane.at(toX, 4.1, 2.2), PALE, 0.1);
    for (let post = 0; post < 9; post += 1) {
      const from = fromX + 1.3 + post * 5.9;
      if (works.detail === 0 && post % 3 !== 1) {
        continue;
      }
      works.pot([from, 0, at - side * 1.7], [[0.62, LEVELS.floor, DARK], [0.5, 0.5, DARK], [0.2, 1.4, DARK], [0.2, 2.5, DARK], [0.55, 3.5, DARK], [0.6, 3.72, undefined]], works.pick(14, 6, 4));
      const lamp = plane.at(from + 2.9, 2.2, 0.12);
      works.box([lamp[0] - 0.07, 1.5, lamp[2] - 0.05], [lamp[0] + 0.07, 2.9, lamp[2] + 0.05], lookLike(LIGHT, { colour: [255, 206, 120] }), 0.02);
      if (works.detail === 0) {
        continue;
      }
      frameRound(works, plane, [[from + 2.9, 3.1], [from + 3.35, 2.2], [from + 2.9, 1.3], [from + 2.45, 2.2]], [[0.06, 0.02, lookLike(PALE, { colour: [186, 140, 84] })], [0, 0.12, lookLike(PALE, { colour: [186, 140, 84] })], [-0.08, 0.05, undefined]]);
    }
  }
  // The ceiling, with a round opening of light, and the lip of the far wall in three steps.
  const middle = [47, 0, z];
  const sides = works.pick(48, 26, 13);
  for (const [x0, x1, z0, z1] of [[fromX, 33.8, -halfWide, halfWide], [60.2, toX, -halfWide, halfWide], [33.8, 60.2, -halfWide, -13.2], [33.8, 60.2, 13.2, halfWide]]) {
    works.flat([[x0, top + 0.05, z + z0], [x1, top + 0.05, z + z0], [x1, top + 0.05, z + z1], [x0, top + 0.05, z + z1]], PALE);
  }
  works.pot(middle, [[18.8, top, PALE], [13.2, top - 0.02, DARK], [13, top - 0.3, PALE], [12.6, top - 0.35, DARK_COLUMN], [12.4, top + 0.2, lookLike(LIGHT, { colour: [214, 226, 236] })], [12.2, top + 1.6, undefined]], sides);
  // The opening is closed by a shallow dome of stepped rings, with the light between them,
  // and ribs that run up to its middle.
  const glow = lookLike(LIGHT, { colour: [186, 206, 212] });
  const hazy = lookLike(LIGHT, { colour: [152, 176, 182] });
  works.pot(middle, [
    [12.4, top + 1.2, glow], [11.2, top + 1.24, PALE], [11.1, top + 0.7, PALE], [9.3, top + 0.8, DARK], [9.25, top + 1.3, glow], [8.1, top + 1.34, PALE], [8.0, top + 0.9, PALE], [6.3, top + 1.0, DARK], [6.2, top + 1.4, hazy], [4.9, top + 1.44, PALE], [4.8, top + 1.05, PALE], [3.0, top + 1.1, DARK], [2.95, top + 1.5, hazy], [0.02, top + 1.55, undefined],
  ], sides);
  // With few rings left, on a weak device, the middle needs a pane of its own.
  if (works.detail === 0) {
    works.pot(middle, [[3.05, top + 1.02, hazy], [0.02, top + 1.03, undefined]], sides);
  }
  const ribs = works.pick(12, 12, 6);
  for (let rib = 0; rib < ribs; rib += 1) {
    const turn = (rib / ribs) * FULL_TURN;
    const way = [Math.cos(turn), Math.sin(turn)];
    works.bar([[middle[0] + way[0] * 12.6, top + 0.5, z + way[1] * 12.6], [middle[0] + way[0] * 7.5, top + 0.78, z + way[1] * 7.5], [middle[0] + way[0] * 2.8, top + 1.0, z + way[1] * 2.8]], 0.2, 0.14, 1, 4, DARK_COLUMN);
  }
  for (const [reach, up, high] of [[2.4, 22.4, 1.1], [3.8, 23.8, 1.0], [5.6, 25.2, 1.4]]) {
    // Each step waves out and in along the wall.
    const line = [];
    const steps = works.pick(40, 14, 7);
    for (let step = 0; step <= steps; step += 1) {
      const across = (step / steps) * 2 - 1;
      const bulge = Math.exp(-across * across * 16) * 1.5 - Math.exp(-Math.pow(Math.abs(across) - 0.55, 2) * 20) * 0.9;
      line.push([toX - reach - bulge, up, z + across * halfWide]);
    }
    works.run(line, [[-7, -0.05, PALE], [-0.1, 0, lookLike(PALE, { colour: [226, 226, 232] })], [0, 0.1, PALE], [0, high * 0.45, DARK], [-0.1, high * 0.5, PALE], [0.04, high * 0.55, PALE], [0.04, high, PALE], [-7, high + 0.1, undefined]], () => { return { out: [-1, 0, 0], up: [0, 1, 0] }; }, false);
  }
  // Sheets of green glass that hang from the roof, cut off on a slant.
  const glass = [[38, -7, 2.2, 13, 1.2], [40.5, -5.4, 1.3, 10.6, 3], [44, -8.6, 2.4, 9.4, 1.4], [46.5, -6.2, 1.2, 7.6, 2.4], [50, 3.6, 1.6, 12.8, 2], [52.5, 5, 2.2, 8.8, 3.4], [55, 4, 1.3, 6.2, 1.6], [49, 13.6, 2.6, 14, 2.8], [52, 15.2, 1.8, 11.6, -3.2], [45, 16.4, 1.4, 12, 2], [41, 9.8, 1.5, 15.4, 1.8], [57.5, -3.2, 1.8, 10.4, 2.6], [58, 11.4, 1.7, 9.2, -2.2], [36, 14.2, 1.9, 16, 2.4]];
  for (const [x, across, half, low, slant] of glass) {
    // Higher over the middle, so that the shelf wall stays in view.
    const foot = low + 5 - Math.min(3, Math.abs(across) * 0.2);
    const turn = (works.random() - 0.5) * 0.9;
    const way = [Math.sin(turn) * half, Math.cos(turn) * half];
    for (const near of [0, 0.14]) {
      veils.add([[x + near - way[0], foot, z + across - way[1]], [x + near + way[0], foot + slant, z + across + way[1]], [x + near + way[0], top - 0.1, z + across + way[1]], [x + near - way[0], top - 0.1, z + across - way[1]]], VEIL.glass);
    }
  }
}

// A column as wide as a house, dark and round, that stands on a waist like an hourglass.
function addColumns(works) {
  works.use("beyond");
  const sides = works.pick(32, 15, 8);
  const teal = lookLike(PALE, { colour: [70, 138, 126] });
  for (const [x, z] of COLUMNS) {
    works.pot([x, 0, z], [
      [3.59, LEVELS.floor, DARK], [3.59, 0.62, LILAC], [3.43, 0.7, lookLike(DARK, { colour: [52, 40, 46], tile: 1 })], [2.50, 0.72, teal], [2.46, 1.7, teal], [2.34, 1.78, DARK], [2.24, 1.95, SHINING_COLUMN], [1.74, 2.4, SHINING_COLUMN], [1.24, 3.3, SHINING_COLUMN], [0.96, 4.4, SHINING_COLUMN], [0.88, 5.5, SHINING_COLUMN], [1.0, 6.6, SHINING_COLUMN], [1.4, 7.7, SHINING_COLUMN], [2.0, 8.5, SHINING_COLUMN],
      [2.26, 8.7, DARK_COLUMN], [2.28, 8.95, DARK], [2.14, 9.0, DARK], [2.14, 9.1, DARK_COLUMN], [2.23, 9.16, DARK_COLUMN], [2.23, 9.34, DARK], [2.03, 9.42, SHINING_COLUMN], [2.03, MEMORIAL.top + 0.2, undefined],
    ], sides);
    // A seam with studs up one side.
    for (const turn of [0.6, 2.7, 4.8]) {
      const at = [x + Math.cos(turn) * 2.03, z + Math.sin(turn) * 2.03];
      works.box([at[0] - 0.07, 9.4, at[1] - 0.07], [at[0] + 0.07, MEMORIAL.top, at[1] + 0.07], DARK, 0.02, -turn);
    }
  }
}

// The upright stones: each a bent plate of pale metal on a flared foot, with a small sign.
function addStones(works) {
  works.use("beyond");
  const { z } = MEMORIAL;
  const metal = lookLike(PALE, { colour: [204, 194, 208], kind: KIND.polish, tile: 2 });
  const places = [];
  for (const side of [-1, 1]) {
    places.push([27.6, side * 9.6], [30.2, side * 11.6], [33.6, side * 12.4], [36.6, side * 11.2], [39.4, side * 9.4], [47.5, side * 9.2], [50.6, side * 9.6], [53.4, side * 8.8], [24.6, side * 13.4], [35, side * 16.4]);
    for (let stone = 0; stone < works.pick(9, 7, 3); stone += 1) {
      places.push([68.8 + (stone % 2) * 0.5, side * (2.4 + stone * works.pick(2.5, 3.2, 7))]);
    }
  }
  for (const [index, [x, across]] of places.entries()) {
    // A weak device leaves out every third stone.
    if (works.detail === 0 && index % 3 === 2) {
      continue;
    }
    const isFar = x > 66;
    let ground = LEVELS.floor;
    if (isFar) {
      ground = LEVELS.terrace;
    }
    const high = 2.1 + works.random() * 0.5;
    const facing = Math.atan2(-across, PLAZA.x - x);
    let steps = works.pick(8, 5, 3);
    if (isFar) {
      steps = works.pick(7, 3, 2);
    }
    // Its outline: dark sides and back, with a bright bent plate before them.
    const outline = [];
    for (let step = 0; step <= steps; step += 1) {
      const turn = facing - 1.25 + (step / steps) * 2.5;
      outline.push([x + Math.cos(turn) * 0.62 - Math.cos(facing) * 0.3, z + across + Math.sin(turn) * 0.62 - Math.sin(facing) * 0.3]);
    }
    works.prism(outline, ground + 0.12, ground + high, lookLike(DARK, { colour: [34, 32, 42] }), 0.03, metal);
    const heart = [x - Math.cos(facing) * 0.3, ground + 0.12, z + across - Math.sin(facing) * 0.3];
    works.pot(heart, [[0.65, 0, metal], [0.65, high - 0.11, metal], [0.6, high - 0.07, undefined]], works.pick(14, 6, 4), [facing - 0.82, facing + 0.82]);
    works.pot([x, ground, z + across], [[0.86, 0, DARK], [0.84, 0.05, metal], [0.68, 0.14, metal], [0.5, 0.36, undefined]], works.pick(14, 9, 6));
    if (!isFar && works.detail > 0) {
      const out = [Math.cos(facing), Math.sin(facing)];
      const plane = planeOf([x + out[0] * 0.36, ground + high - 0.42, z + across + out[1] * 0.36], [-out[1], 0, out[0]], [0, 1, 0], [out[0], 0, out[1]]);
      const colour = [[206, 74, 52], [70, 150, 190], [224, 150, 70], [120, 90, 170]][Math.floor(works.random() * 4)];
      for (const [right, up, half] of [[0, 0, 0.055], [-0.1, 0, 0.035], [0.1, 0, 0.035], [0, 0.1, 0.03], [0, -0.1, 0.03]]) {
        fillOutline(works, plane, [[right, up + half], [right + half, up], [right, up - half], [right - half, up]], 0.012, lookLike(PALE, { colour }));
      }
    }
  }
}

// The beds, the round table with the figure of light, and small dark vases.
function addBedsAndFigure(works) {
  works.use("beyond");
  const { z } = MEMORIAL;
  const soil = lookLike(DARK, { colour: [58, 44, 48], tile: 1 });
  for (const [x, across, halfLong, halfWide] of BEDS) {
    const outline = roundedOutline(halfLong, halfWide, halfWide * 0.9, works.pick(6, 4, 2)).map((place) => { return [x + place[0], across + place[1]]; });
    works.prism(outline, LEVELS.floor, LEVELS.floor + 0.62, DARK, 0.08, soil);
    works.prism(outline.map((place) => { return [x + (place[0] - x) * 1.05, across + (place[1] - across) * 1.08]; }), LEVELS.floor, LEVELS.floor + 0.12, LILAC, 0.03);
  }
  const foot = [58.6, LEVELS.plaza, z + 1.0];
  works.pot([60.5, 0, z + 9.4], [[1.7, LEVELS.floor, DARK], [1.7, 0.5, lookLike(CYAN, { colour: [70, 190, 190] })], [1.7, 0.62, DARK], [1.5, 0.7, lookLike(PALE, { colour: [70, 138, 140] })], [1.1, 1.1, lookLike(PALE, { colour: [90, 150, 150] })], [1.3, 1.24, DARK], [1.3, 1.36, lookLike(CYAN, { colour: [120, 230, 236] })], [0.02, 1.37, undefined]], works.pick(28, 16, 9));
  // The figure: a tall hero with folded arms, made of light.
  const at = [60.5, 1.36, z + 9.4];
  const limbs = [
    [[[-0.02, 0, 0.17], [0, 0.45, 0.18], [0, 0.92, 0.12]], 0.09, 0.13], [[[0.04, 0, -0.17], [0.02, 0.45, -0.18], [0, 0.92, -0.12]], 0.09, 0.13],
    [[[0, 0.86, 0], [0, 1.2, 0], [0.02, 1.52, 0]], 0.19, 0.25], [[[0, 1.5, 0.27], [-0.06, 1.24, 0.34], [-0.2, 1.18, 0.02]], 0.09, 0.07], [[[0, 1.5, -0.27], [-0.06, 1.22, -0.34], [-0.22, 1.24, -0.02]], 0.09, 0.07],
    [[[0, 1.52, 0], [0, 1.66, 0], [0, 1.7, 0]], 0.09, 0.09], [[[0, 1.66, 0], [-0.01, 1.79, 0], [0, 1.93, 0]], 0.12, 0.08],
  ];
  for (const [line, thick, thin] of limbs) {
    works.bar(line.map((place) => { return [at[0] + place[0] * 1.3, at[1] + place[1] * 1.3, at[2] + place[2] * 1.3]; }), thick * 1.3, thin * 1.3, works.pick(5, 3, 2), works.pick(10, 6, 3), CYAN);
  }
  for (const [x, across, high] of [[42.2, -2.2, 0.9], [52.4, 2.1, 0.8], [foot[0], 2.0, 0.7]]) {
    works.pot([x, LEVELS.plaza, z + across], [[0.24, 0, DARK], [0.3, 0.1, DARK], [0.34, high * 0.5, DARK], [0.2, high * 0.8, DARK], [0.26, high, DARK], [0.18, high - 0.02, undefined]], works.pick(14, 10, 6));
  }
}

/* ------------------------------------------------------------------ */
/* The way in                                                           */
/* ------------------------------------------------------------------ */

// The passage: tall panels of teal metal that lean in, a dark floor, thick leaning posts
// before the hall's door and panels with the maze beside it.
function addPassage(works) {
  works.use("beyond");
  const { fromX, toX, halfWide, high, z } = PASSAGE;
  const teal = { colour: [104, 146, 154], kind: KIND.grain, tile: 3.4, zone: ZONE.passage };
  const dark = lookLike(teal, { colour: [40, 50, 56] });
  const post = lookLike(teal, { colour: [120, 164, 172] });
  const floor = { colour: [62, 76, 84], kind: KIND.grain, tile: 2.6, zone: ZONE.passage };
  works.box([fromX, -0.3, z - halfWide - 0.3], [toX + 0.1, 0.03, z + halfWide + 0.3], floor);
  for (let joint = 1; joint < 5; joint += 1) {
    works.box([fromX + joint * 3.2 - 0.03, 0, z - halfWide], [fromX + joint * 3.2 + 0.03, 0.04, z + halfWide], dark, 0.01);
  }
  const lean = 1.5;
  for (const side of [-1, 1]) {
    const foot = z + side * halfWide;
    const top = z + side * (halfWide - lean);
    // Panels with dark joints between them, a little out of line with one another.
    for (let panel = 0; panel < 4; panel += 1) {
      const from = fromX + panel * 4.075 + 0.03;
      const to = from + 4.01;
      const step = side * (works.random() * 0.05);
      for (const [low, tall] of [[0.02, 2.05], [2.1, high]]) {
        const lowZ = foot + ((top - foot) * low) / high + step;
        const highZ = foot + ((top - foot) * tall) / high + step;
        const places = [[from, low, lowZ], [to, low, lowZ], [to, tall, highZ], [from, tall, highZ]];
        works.flat(places, shadeLook(teal, 0.88 + works.random() * 0.2));
      }
      works.flat([[from - 0.1, 0, foot + side * 0.12], [to + 0.1, 0, foot + side * 0.12], [to + 0.1, high, top + side * 0.12], [from - 0.1, high, top + side * 0.12]], dark);
    }
    // Leaning posts, close to the door and half way.
    for (const x of [toX - 2.6, fromX + 7.2]) {
      const line = [[foot - side * 0.2, 0], [top - side * 0.5, high]];
      works.prism([[x - 0.32, line[0][0] - side * 0.36], [x + 0.32, line[0][0] - side * 0.36], [x + 0.32, line[0][0] + side * 0.4], [x - 0.32, line[0][0] + side * 0.4]], 0, 2.1, post, 0.08);
      works.bar([[x, 1.8, line[0][0]], [x, high * 0.55, (line[0][0] + line[1][0]) / 2], [x, high + 0.1, line[1][0]]], 0.3, 0.42, 3, 6, post);
    }
    // Dark benches along both sides, with folded cloth on them.
    works.box([fromX + 1.2, 0.03, foot - side * 1.15], [toX - 4, 0.42, foot - side * 0.3], dark, 0.06);
    for (let cloth = 0; cloth < works.pick(5, 5, 1); cloth += 1) {
      const x = fromX + 2 + works.random() * 8;
      works.box([x, 0.4, foot - side * 1.0], [x + 0.5 + works.random() * 0.8, 0.52 + works.random() * 0.25, foot - side * 0.45], shadeLook(dark, 0.8 + works.random() * 0.7), 0.05, (works.random() - 0.5) * 0.4);
    }
  }
  works.flat([[fromX, high, z - halfWide + lean], [toX, high, z - halfWide + lean], [toX, high, z + halfWide - lean], [fromX, high, z + halfWide - lean]], teal);
  works.box([toX - 1.7, high - 1.5, z - 3.4], [toX, high + 0.02, z + 3.4], dark, 0.1);
  works.box([fromX + 1.5, high - 0.1, z - 0.7], [toX - 3.2, high - 0.02, z - 0.5], lookLike(LIGHT, { colour: [170, 236, 240] }));
  works.box([fromX + 1.5, high - 0.1, z + 0.5], [toX - 3.2, high - 0.02, z + 0.7], lookLike(LIGHT, { colour: [170, 236, 240] }));
  // The green maze panels beside the hall's door, and a stand with a screen.
  const maze = { colour: [66, 118, 104], kind: KIND.maze, tile: 2.6, zone: ZONE.passage };
  for (const side of [-1, 1]) {
    works.box([toX - 0.12, 0.3, z + side * 2.45], [toX + 0.05, 4.8, z + side * 4.4], maze, 0.03);
  }
  works.box([toX - 0.1, 4.2, z - 2.5], [toX + 0.05, 4.95, z + 2.5], dark, 0.04);
  works.box([toX - 1.2, 0.03, z - 3.9], [toX - 0.6, 1.0, z - 2.9], post, 0.05);
  works.box([toX - 1.25, 1.1, z - 3.95], [toX - 1.05, 1.62, z - 2.85], dark, 0.05);
  works.box([toX - 1.27, 1.17, z - 3.85], [toX - 1.24, 1.55, z - 2.95], lookLike(CYAN, { colour: [150, 196, 180] }));
  // The outer end: a wall with a square door like the inner one, open to the landing deck.
  const door = roundedOutline(ENTRANCE.halfWide, ENTRANCE.high / 2, 0.5, works.pick(5, 4, 2)).map((place) => { return [z + place[0], 0.1 + ENTRANCE.high / 2 + place[1]]; });
  works.wallWithHoles(fromX - 0.4, 0.4, [[z - halfWide - 0.4, 0], [z + halfWide + 0.4, 0], [z + halfWide + 0.4, high + 0.4], [z - halfWide - 0.4, high + 0.4]], [door], { colour: [150, 140, 166], kind: KIND.grain, tile: 3, zone: ZONE.outside }, teal);
  frameRound(works, planeOf([fromX, 0, 0], [0, 0, 1], [0, 1, 0], [1, 0, 0]), door, [[0.4, 0, dark], [0.38, 0.14, dark], [0.1, 0.16, post], [0, 0.1, dark], [0, -0.4, undefined]]);
}

// Builds both rooms. See-through things go to `veils`.
export async function addBeyond(works, veils, breathe) {
  addFloors(works, veils);
  addShelfWall(works, veils);
  await breathe();
  addShell(works, veils);
  addColumns(works);
  await breathe();
  addStones(works);
  addBedsAndFigure(works);
  addPassage(works);
  await breathe();
}

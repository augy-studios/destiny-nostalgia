// Explore: the houses of Midtown. One way to build a house (floors, windows, ledges,
// eaves, a roof with things on it), and the houses that are known from the pictures:
// the blue one at the dock, the big one with the pagoda roofs by the garden, the ivy
// one at the marina, the block with the glass end, the red and white one, and the rest
// of the streets.
//
// `town` gathers what is built: { yard, random, level (0 low, 1 medium, 2 high),
// ivy (places for hanging plants), shade (what throws shadows) }.

import * as paint from "./midtown-around-paint.js";
import { BIG_HOUSE, COURT, HOUSES, MARKET, STREET, planPath, planPlace } from "./midtown-around-plan.js";
import { hangingPath, sidesOf, widened } from "./midtown-around-shapes.js";

// Turns a hex colour into the three parts the shader works with.
export function tone(hex, times = 1) {
  return [1, 3, 5].map((start) => {
    return Math.pow(parseInt(hex.slice(start, start + 2), 16) / 255, 2.2) * times;
  });
}

// A look: which sheet, its colour, and how many metres the sheet covers.
export function look(sheet, hex, tile, more = {}) {
  return Object.assign({ sheet, colour: tone(hex), tile }, more);
}

// The looks that many houses share.
export const LOOKS = {
  blue: look(paint.PLASTER, "#a3aee0", 7),
  cream: look(paint.PLASTER, "#f4e4cc", 7),
  white: look(paint.PLASTER, "#efeaf0", 7),
  lilac: look(paint.PLASTER, "#dcd4ee", 7),
  teal: look(paint.PLASTER, "#7aa8a6", 6),
  red: look(paint.PLASTER, "#9a6460", 6),
  brown: look(paint.PLASTER, "#8a6a62", 6),
  sand: look(paint.PLASTER, "#dcc096", 6),
  concrete: look(paint.CONCRETE, "#e9e6e6", 6),
  darkConcrete: look(paint.CONCRETE, "#a6a4ac", 6),
  rubble: look(paint.RUBBLE, "#f4ece4", 6),
  tiles: look(paint.TILES, "#d2d2de", 3.2),
  eaves: look(paint.WOOD, "#6a5650", 1.6),
  wood: look(paint.WOOD, "#a08672", 2),
  darkWood: look(paint.WOOD, "#5a4c48", 2),
  stone: look(paint.CONCRETE, "#efe8de", 4),
  metal: look(paint.METAL, "#c4c8d0", 3),
  darkMetal: look(paint.METAL, "#6a6c76", 3),
  copper: look(paint.METAL, "#8a6a60", 2),
  frieze: look(paint.FRIEZE, "#e8d6cc", 2.4),
  greenPaint: look(paint.PLASTER, "#8a9a96", 3),
  roofFloor: look(paint.CONCRETE, "#a9a6aa", 11),
};
const WINDOW = look(paint.WINDOWS, "#ffffff", 1);
const DOOR = look(paint.DOORS, "#ffffff", 1);

// Finds places on one side of a house: how far from its left end as you look at it, how
// high, and how far out from the wall.
export function onSide(side) {
  return function place(along, height, out = 0) {
    return [side.to[0] - side.along[0] * along + side.out[0] * out, height, side.to[1] - side.along[1] * along + side.out[1] * out];
  };
}

// One window or door: its picture a little sunk behind a frame that stands out, with a
// sill, and sometimes a head stone.
export function opening(town, place, middle, foot, wide, high, picture, frame, options = {}) {
  const { yard } = town;
  let area = picture.area;
  if (area === undefined) {
    area = [0, 0, 1, 1];
  }
  const left = middle - wide / 2;
  const right = middle + wide / 2;
  yard.picture([place(left, foot, 0.03), place(right, foot, 0.03), place(right, foot + high, 0.03), place(left, foot + high, 0.03)], picture.look, area);
  if (options.isBare === true) {
    return;
  }
  const thick = 0.1 + wide * 0.03;
  yard.bar(place(left - 0.14, foot - 0.06, 0.14), place(right + 0.14, foot - 0.06, 0.14), 0.34, 0.16, frame, 0.03);
  yard.bar(place(left - 0.1, foot + high + 0.05, 0.1), place(right + 0.1, foot + high + 0.05, 0.1), 0.24, 0.18, frame, 0.03);
  yard.bar(place(left - 0.03, foot, 0.07), place(left - 0.03, foot + high, 0.07), 0.16, thick, frame);
  yard.bar(place(right + 0.03, foot, 0.07), place(right + 0.03, foot + high, 0.07), 0.16, thick, frame);
}

// The pictures that openings can show.
export const PICTURES = {
  wood: { look: WINDOW, area: paint.LEFT_TOP },
  shutters: { look: WINDOW, area: paint.RIGHT_TOP },
  rose: { look: WINDOW, area: paint.LEFT_FOOT },
  round: { look: WINDOW, area: paint.RIGHT_FOOT },
  arch: { look: DOOR, area: paint.LEFT_TOP },
  grille: { look: DOOR, area: paint.RIGHT_TOP },
  gate: { look: DOOR, area: paint.LEFT_FOOT },
  whiteDoor: { look: DOOR, area: paint.RIGHT_FOOT },
};

// A row of one kind of opening along a side, evenly spaced, a few left out.
function openingRow(town, side, foot, row) {
  const place = onSide(side);
  const room = side.long - 1.2;
  const count = Math.floor(room / row.every);
  if (count < 1) {
    return;
  }
  const gap = room / count;
  for (let index = 0; index < count; index += 1) {
    if (town.random() < 0.09) {
      continue;
    }
    let picture = PICTURES[row.kind];
    if (row.other !== undefined && town.random() < 0.3) {
      picture = PICTURES[row.other];
    }
    opening(town, place, 0.6 + gap * (index + 0.5), foot + row.foot, row.wide, row.high, picture, row.frame);
    if (row.isWithBox === true && town.random() < 0.35 && town.level > 0) {
      const middle = 0.6 + gap * (index + 0.5);
      town.yard.box(place(middle, foot + row.foot - 0.34, 0.3), row.wide, 0.3, 0.32, Math.atan2(side.along[1], side.along[0]), LOOKS.copper, 0.03);
      const at = place(middle, foot + row.foot + 0.05, 0.32);
      town.ivy.push({ at, out: side.out, wide: row.wide * 1.1, high: 0.8, kind: "flowers" });
    }
  }
}

// Ivy that falls from a ledge along a side, or climbs up from the street.
export function ivyOn(town, side, from, to, top, long, kind = "hanging", size = 1) {
  const place = onSide(side);
  const step = 1.15 * size;
  for (let along = from; along <= to; along += step) {
    const deep = long * (0.55 + 0.6 * town.random());
    let at = place(along + (town.random() - 0.5) * 0.7, top, 0.16 + town.random() * 0.12);
    if (kind === "climbing") {
      at = place(along + (town.random() - 0.5) * 0.7, top + deep * 0.5, 0.14 + town.random() * 0.1);
    }
    town.ivy.push({ at, out: side.out, wide: (1.5 + town.random() * 1.1) * size, high: deep, kind });
  }
}

// A skirt of tiled roof: from an outline, `reach` metres out and `drop` down, with
// boards under it, brackets and round ridges on its corners.
export function skirtRoof(town, outline, height, reach, drop, inside = 0) {
  const { yard } = town;
  const high = widened(outline, -inside);
  const low = widened(outline, reach);
  const under = height - drop;
  for (let index = 0; index < low.length; index += 1) {
    const next = (index + 1) % low.length;
    const [first, second, third, fourth] = [low[next], low[index], high[index], high[next]];
    // The tiles bend up a little toward the eaves, in two flat pieces.
    const middle = [[(first[0] + fourth[0]) / 2, (first[1] + fourth[1]) / 2], [(second[0] + third[0]) / 2, (second[1] + third[1]) / 2]];
    const bent = under + drop * 0.36;
    yard.face([[first[0], under, first[1]], [second[0], under, second[1]], [middle[1][0], bent, middle[1][1]], [middle[0][0], bent, middle[0][1]]], LOOKS.tiles);
    yard.face([[middle[0][0], bent, middle[0][1]], [middle[1][0], bent, middle[1][1]], [third[0], height, third[1]], [fourth[0], height, fourth[1]]], LOOKS.tiles);
    // The board along the edge, and the boards under the roof.
    yard.bar([first[0], under - 0.06, first[1]], [second[0], under - 0.06, second[1]], 0.18, 0.26, LOOKS.eaves, 0.03);
    const wallFirst = widened(outline, -0.02)[next];
    const wallSecond = widened(outline, -0.02)[index];
    yard.face([[second[0], under - 0.08, second[1]], [first[0], under - 0.08, first[1]], [wallFirst[0], under + drop * 0.1, wallFirst[1]], [wallSecond[0], under + drop * 0.1, wallSecond[1]]], LOOKS.eaves, [0.8, 0.8, 0.45, 0.45]);
    yard.pipe([[first[0], under + 0.08, first[1]], [middle[0][0], bent + 0.08, middle[0][1]], [fourth[0], height + 0.06, fourth[1]]], [0.15, 0.13, 0.13], 5, LOOKS.tiles, true);
    if (town.level > 0) {
      const long = Math.hypot(first[0] - second[0], first[1] - second[1]);
      const count = Math.floor(long / countBy(town.level, 1.5, 1.05));
      for (let beam = 1; beam < count; beam += 1) {
        const share = beam / count;
        const outer = [second[0] + (first[0] - second[0]) * share, second[1] + (first[1] - second[1]) * share];
        const inner = [wallSecond[0] + (wallFirst[0] - wallSecond[0]) * share, wallSecond[1] + (wallFirst[1] - wallSecond[1]) * share];
        yard.bar([outer[0] * 0.92 + inner[0] * 0.08, under - 0.16, outer[1] * 0.92 + inner[1] * 0.08], [inner[0], under - 0.1, inner[1]], 0.13, 0.17, LOOKS.eaves);
      }
    }
  }
}

// The first number at medium, the second at high.
function countBy(level, medium, high) {
  if (level > 1) {
    return high;
  }
  return medium;
}

// Boxes, pipes, dishes and masts on a flat roof. `spots` are [x, z].
export function roofThings(town, outline, height, count) {
  const { yard, random } = town;
  const corners = widened(outline, -1.4);
  let middle = [0, 0];
  for (const corner of corners) {
    middle = [middle[0] + corner[0] / corners.length, middle[1] + corner[1] / corners.length];
  }
  const turn = Math.atan2(corners[1][1] - corners[0][1], corners[1][0] - corners[0][0]);
  for (let index = 0; index < count; index += 1) {
    const corner = corners[Math.floor(random() * corners.length)];
    const share = 0.15 + random() * 0.75;
    const at = [middle[0] + (corner[0] - middle[0]) * share, height, middle[1] + (corner[1] - middle[1]) * share];
    const kind = random();
    if (kind < 0.36) {
      const wide = 1 + random() * 1.4;
      yard.box(at, wide, 0.8 + random() * 0.8, 0.9 + random() * 0.6, turn, LOOKS.metal, 0.05);
      yard.turned([at[0], at[2]], [[0.36, height + 1], [0.36, height + 1.75], [0.28, height + 1.8], [0.01, height + 1.72]], 8, LOOKS.darkMetal);
    } else if (kind < 0.56) {
      yard.turned([at[0], at[2]], [[0.8, height], [0.84, height + 0.1], [0.84, height + 1.9], [0.7, height + 2.05], [0.01, height + 2.12]], 10, LOOKS.metal);
    } else if (kind < 0.78) {
      const tall = 2.4 + random() * 3;
      yard.pipe([[at[0], height, at[2]], [at[0], height + tall, at[2]]], 0.05, 5, LOOKS.darkMetal, true);
      for (let bar = 0; bar < 3; bar += 1) {
        yard.bar([at[0] - 0.5, height + tall - 0.3 - bar * 0.4, at[2] - 0.2], [at[0] + 0.5, height + tall - 0.3 - bar * 0.4, at[2] + 0.2], 0.05, 0.05, LOOKS.darkMetal);
      }
      dish(town, [at[0], height + tall * 0.55, at[2]], turn + random() * 6, 0.55);
    } else {
      // A slanted sun panel on legs.
      const half = 0.9;
      const cosine = Math.cos(turn);
      const sine = Math.sin(turn);
      const low = height + 0.35;
      const high = height + 1.15;
      const panel = look(paint.GLASS, "#5a6ca0", 2.2);
      const places = [[at[0] - cosine * half + sine * half, low, at[2] - sine * half - cosine * half], [at[0] + cosine * half + sine * half, low, at[2] + sine * half - cosine * half], [at[0] + cosine * half - sine * half, high, at[2] + sine * half + cosine * half], [at[0] - cosine * half - sine * half, high, at[2] - sine * half + cosine * half]];
      yard.face([places[0], places[3], places[2], places[1]], panel);
      for (let leg = 0; leg < 4; leg += 1) {
        yard.bar([places[leg][0], height, places[leg][2]], places[leg], 0.06, 0.06, LOOKS.darkMetal);
        yard.bar(places[leg], places[(leg + 1) % 4], 0.07, 0.09, LOOKS.metal);
      }
    }
  }
}

// Slanted sun panels side by side on a frame, all turned the same way.
export function sunPanels(town, at, count) {
  const { yard } = town;
  const panel = look(paint.GLASS, "#7480a4", 3);
  for (let index = 0; index < count; index += 1) {
    const z = at[2] + (index - (count - 1) / 2) * 1.5;
    const lift = 0.9 + 0.25 * ((index * 7) % 3);
    const places = [[at[0] + 0.9, at[1] + lift, z - 0.66], [at[0] + 0.9, at[1] + lift, z + 0.66], [at[0] - 0.8, at[1] + lift + 1.5, z + 0.66], [at[0] - 0.8, at[1] + lift + 1.5, z - 0.66]];
    yard.face(places.slice().reverse(), panel);
    for (let edge = 0; edge < 4; edge += 1) {
      yard.bar(places[edge], places[(edge + 1) % 4], 0.08, 0.12, LOOKS.metal);
    }
    yard.bar([at[0], at[1] - 0.4, z], [at[0], at[1] + lift + 0.7, z], 0.1, 0.1, LOOKS.darkMetal);
    yard.bar([at[0] + 0.7, at[1] - 0.4, z], [at[0] - 0.4, at[1] + lift + 1.1, z], 0.07, 0.07, LOOKS.darkMetal);
  }
}

// A lattice mast with a crown of upright panels, small drums and a dish, as they stand
// on many roofs here.
export function antennaMast(town, at, base, tall) {
  const { yard } = town;
  const half = 0.2;
  if (town.level === 0) {
    yard.pipe([[at[0], base - 0.3, at[1]], [at[0], base + tall * 0.8, at[1]]], 0.14, 4, LOOKS.darkMetal);
  }
  for (const [x, z] of [[-half, -half], [half, -half], [0, half]]) {
    yard.bar([at[0] + x, base - 0.3, at[1] + z], [at[0] + x * 0.6, base + tall * 0.8, at[1] + z * 0.6], 0.06, 0.06, LOOKS.darkMetal);
  }
  if (town.level > 0) {
    for (let height = 0; height < tall * 0.75; height += 0.7) {
      yard.bar([at[0] - half, base + height, at[1] - half], [at[0] + half, base + height + 0.5, at[1] - half], 0.04, 0.05, LOOKS.darkMetal);
      yard.bar([at[0] + half, base + height, at[1] - half], [at[0], base + height + 0.5, at[1] + half], 0.04, 0.05, LOOKS.darkMetal);
    }
  }
  yard.pipe([[at[0], base + tall * 0.7, at[1]], [at[0], base + tall, at[1]]], 0.07, 5, LOOKS.darkMetal, true);
  for (let panel = 0; panel < 5; panel += 1) {
    const angle = panel * 1.257 + tall;
    const x = at[0] + Math.cos(angle) * 0.62;
    const z = at[1] + Math.sin(angle) * 0.62;
    yard.bar([x, base + tall * 0.66, z], [x, base + tall * 0.66 + 1.1, z], 0.3, 0.16, LOOKS.metal, 0.03);
    yard.bar([at[0], base + tall * 0.66 + 0.4, at[1]], [x, base + tall * 0.66 + 0.4, z], 0.06, 0.06, LOOKS.darkMetal);
  }
  for (const share of [0.3, 0.46, 0.84, 0.93]) {
    yard.turned(at, [[0.04, base + tall * share], [0.24, base + tall * share + 0.04], [0.24, base + tall * share + 0.3], [0.04, base + tall * share + 0.36]], 7, LOOKS.darkMetal);
  }
  dish(town, [at[0], base + tall * 0.4, at[1]], tall * 1.7, 0.42);
}

// A round dish on a short arm that looks along `turn`.
export function dish(town, at, turn, radius) {
  const rows = [];
  const way = [Math.cos(turn) * 0.8, 0.6, Math.sin(turn) * 0.8];
  for (const [far, wide] of [[0, 0.02], [0.05, 0.4], [0.17, 0.78], [0.3, 1]]) {
    rows.push({ at: [at[0] + way[0] * (0.25 + far * radius), at[1] + way[1] * (0.25 + far * radius), at[2] + way[2] * (0.25 + far * radius)], wide: wide * radius });
  }
  town.yard.pipe(rows.map((row) => { return row.at; }), rows.map((row) => { return row.wide; }), 10, LOOKS.metal);
  town.yard.bar([at[0], at[1], at[2]], [at[0] + way[0] * (0.3 + radius), at[1] + way[1] * (0.3 + radius), at[2] + way[2] * (0.3 + radius)], 0.05, 0.05, LOOKS.darkMetal);
}

// A small balcony with a floor, rails and brackets, on a side of a house.
export function balcony(town, side, middle, height, wide, deep, rail = LOOKS.darkMetal) {
  const { yard } = town;
  const place = onSide(side);
  const left = middle - wide / 2;
  const right = middle + wide / 2;
  yard.bar(place(left, height - 0.12, deep / 2), place(right, height - 0.12, deep / 2), deep, 0.22, LOOKS.stone, 0.05);
  for (const along of [left + 0.2, right - 0.2]) {
    yard.bar(place(along, height - 0.9, 0.05), place(along, height - 0.22, deep * 0.8), 0.16, 0.18, LOOKS.stone);
  }
  for (const [from, to] of [[place(left, 0, deep - 0.06), place(right, 0, deep - 0.06)], [place(left, 0, 0), place(left, 0, deep - 0.06)], [place(right, 0, 0), place(right, 0, deep - 0.06)]]) {
    const long = Math.hypot(to[0] - from[0], to[2] - from[2]);
    yard.bar([from[0], height + 1, from[2]], [to[0], height + 1, to[2]], 0.1, 0.08, rail);
    yard.bar([from[0], height + 0.16, from[2]], [to[0], height + 0.16, to[2]], 0.06, 0.06, rail);
    const count = Math.max(1, Math.round(long / 0.32));
    if (town.level > 0) {
      for (let post = 0; post <= count; post += 1) {
        const share = post / count;
        yard.bar([from[0] + (to[0] - from[0]) * share, height, from[2] + (to[2] - from[2]) * share], [from[0] + (to[0] - from[0]) * share, height + 1, from[2] + (to[2] - from[2]) * share], 0.045, 0.045, rail);
      }
    }
  }
}

// A cloth or tin roof over a door or a shop, on two arms.
export function awning(town, side, middle, height, wide, deep, cloth) {
  const { yard } = town;
  const place = onSide(side);
  const left = middle - wide / 2;
  const right = middle + wide / 2;
  const front = height - deep * 0.36;
  yard.face([place(left, front, deep), place(right, front, deep), place(right, height, 0.02), place(left, height, 0.02)], cloth);
  yard.face([place(left, front - 0.28, deep), place(right, front - 0.28, deep), place(right, front, deep), place(left, front, deep)], cloth);
  for (const along of [left, right]) {
    yard.bar(place(along, front - 0.02, deep - 0.03), place(along, height, 0.03), 0.06, 0.08, LOOKS.darkMetal);
    yard.bar(place(along, front - 0.1, deep - 0.1), place(along, front - 0.5, 0.03), 0.05, 0.05, LOOKS.darkMetal);
  }
}

// A lamp in an iron cage on an arm, with warm light in it.
export function wallLamp(town, side, along, height) {
  const { yard } = town;
  const place = onSide(side);
  yard.bar(place(along, height, 0), place(along, height + 0.12, 0.6), 0.06, 0.06, LOOKS.darkMetal);
  const at = place(along, height - 0.3, 0.6);
  yard.turned([at[0], at[2]], [[0.06, height - 0.42], [0.16, height - 0.3], [0.16, height - 0.02], [0.03, height + 0.12]], 7, look(paint.PLASTER, "#ffd9a0", 2, { glow: 1.6 }));
  yard.turned([at[0], at[2]], [[0.24, height], [0.02, height + 0.16]], 7, LOOKS.darkMetal);
}

// Pipes and boxes that run up a wall.
function wallPipes(town, side, bottom, top) {
  if (side.long < 4) {
    return;
  }
  const place = onSide(side);
  const { yard, random } = town;
  const along = 0.5 + random() * 0.6;
  yard.pipe([place(along, bottom, 0.14), place(along, top - 0.4, 0.14), place(along + 0.2, top, 0.1)], 0.075, 6, LOOKS.copper);
  if (town.level > 0) {
    for (let height = bottom + 1.4; height < top - 1; height += 2.8) {
      yard.bar(place(along - 0.16, height, 0.07), place(along + 0.16, height, 0.07), 0.2, 0.07, LOOKS.darkMetal);
    }
    if (random() < 0.6) {
      const middle = side.long * (0.3 + random() * 0.4);
      const height = bottom + (top - bottom) * (0.35 + random() * 0.4);
      yard.bar(place(middle - 0.5, height, 0.32), place(middle + 0.5, height, 0.32), 0.5, 0.66, LOOKS.metal, 0.05);
      yard.pipe([place(middle + 0.3, height - 0.3, 0.2), place(middle + 0.3, bottom + 0.3, 0.1)], 0.035, 4, LOOKS.darkMetal);
    }
  }
}

// Builds a house from the street up. `floors` are [{ high, wall, row, ledge }], from
// below; `roof` is "tiles" or "flat".
export function house(town, { outline, base, floors, roof, ivy = 0.35, things = 5, reach = 1.2, isPlain = false }) {
  const { yard, random } = town;
  yard.shiftBy(random());
  let bottom = base;
  const sides = sidesOf(outline);
  floors.forEach((floor, index) => {
    const top = bottom + floor.high;
    let foot = 1;
    if (index === 0) {
      foot = 0.72;
    }
    yard.sides(outline, bottom, top, floor.wall, foot);
    for (const side of sides) {
      if (floor.row !== undefined) {
        openingRow(town, side, bottom, floor.row);
      }
      if (floor.frieze === true && side.long > 0.8) {
        const place = onSide(side);
        const wide = side.long / 3.6;
        const picture = Object.assign({}, LOOKS.frieze);
        yard.picture([place(0, top - 0.95, 0.09), place(side.long, top - 0.95, 0.09), place(side.long, top - 0.08, 0.09), place(0, top - 0.08, 0.09)], picture, [0, 0, wide, 0.5]);
        yard.bar(place(0, top - 0.98, 0.08), place(side.long, top - 0.98, 0.08), 0.2, 0.1, LOOKS.wood);
      }
      // A ledge between the floors, broken into lengths that don't quite line up.
      if (floor.ledge !== undefined) {
        const place = onSide(side);
        yard.bar(place(-0.1, top, 0.09), place(side.long + 0.1, top, 0.09), 0.34, 0.24, floor.ledge, 0.05);
      }
    }
    bottom = top;
  });
  // A rough foot of stone, and the corners.
  for (const side of sides) {
    const place = onSide(side);
    yard.bar(place(-0.06, base + 0.22, 0.06), place(side.long + 0.06, base + 0.22, 0.06), 0.24, 0.46, LOOKS.darkConcrete, 0.05);
    if (!isPlain) {
      wallPipes(town, side, base, bottom);
    }
    if (random() < ivy && side.long > 3) {
      const from = random() * side.long * 0.4;
      ivyOn(town, side, from, from + side.long * (0.25 + random() * 0.35), bottom - 0.1, 3.6);
    }
  }
  if (roof === "tiles") {
    skirtRoof(town, outline, bottom + 1.1, reach, 1.5, 2.1);
    yard.level(widened(outline, -2.1), bottom + 1.1, LOOKS.roofFloor);
    const small = widened(outline, -1.6);
    roofThings(town, small, bottom + 1.05, Math.min(things, 2 + town.level * 2));
  } else if (roof === "flat") {
    // A low wall round a flat roof.
    const inner = widened(outline, -0.34);
    const last = floors[floors.length - 1].wall;
    yard.sides(outline, bottom, bottom + 0.8, last);
    yard.level(inner, bottom + 0.05, LOOKS.roofFloor);
    for (const side of sides) {
      const place = onSide(side);
      yard.bar(place(-0.05, bottom + 0.84, -0.15), place(side.long + 0.05, bottom + 0.84, -0.15), 0.46, 0.14, LOOKS.stone, 0.04);
      yard.face([place(side.long, bottom, -0.34), place(0, bottom, -0.34), place(0, bottom + 0.8, -0.34), place(side.long, bottom + 0.8, -0.34)], LOOKS.darkConcrete);
    }
    roofThings(town, outline, bottom + 0.05, things);
  }
  town.shade.push({ outline: widened(outline, 0.1), top: bottom + 0.2 });
  yard.shiftBy(0);
  return bottom;
}

// A big picture board on a frame: `at` is the middle of its foot, `turn` the way it
// looks (0 is +x).
export function board(town, at, turn, wide, high, area) {
  const { yard } = town;
  const across = [-Math.sin(turn), Math.cos(turn)];
  const out = [Math.cos(turn), Math.sin(turn)];
  // A place on the board.
  function place(along, height, away) {
    return [at[0] - across[0] * along + out[0] * away, at[1] + height, at[2] - across[1] * along + out[1] * away];
  }
  const half = wide / 2;
  yard.picture([place(-half, 1, 0.12), place(half, 1, 0.12), place(half, 1 + high, 0.12), place(-half, 1 + high, 0.12)], look(paint.SIGNS, "#f4f4f4", 1, { glow: 0.16 }), area);
  yard.bar(place(-half, 1 + high / 2, 0), place(half, 1 + high / 2, 0), 0.2, high, LOOKS.metal, 0.03);
  for (const height of [0.95, 1.05 + high]) {
    yard.bar(place(-half - 0.15, height, 0.06), place(half + 0.15, height, 0.06), 0.36, 0.2, LOOKS.copper, 0.04);
  }
  for (const along of [-half - 0.05, half + 0.05]) {
    yard.bar(place(along, 0.9, 0.06), place(along, 1.1 + high, 0.06), 0.36, 0.2, LOOKS.copper, 0.04);
  }
  for (const along of [-half * 0.7, 0, half * 0.7]) {
    yard.bar(place(along, 0, 0), place(along, 1 + high * 0.9, -0.2), 0.16, 0.16, LOOKS.darkMetal);
    yard.bar(place(along, 0, -high * 0.45), place(along, 1 + high * 0.7, -0.25), 0.12, 0.12, LOOKS.darkMetal);
  }
  yard.bar(place(-half, 0.7, 0.9), place(half, 0.7, 0.9), 0.9, 0.08, LOOKS.darkMetal);
  yard.bar(place(-half, 1.6, 1.35), place(half, 1.6, 1.35), 0.05, 0.05, LOOKS.darkMetal);
}

// A sign of glowing tubes that hangs on an arm, seen from both sides. `area` is its
// picture; `turn` is the way it looks.
export function neonSign(town, at, turn, wide, high, area) {
  const { yard } = town;
  const across = [-Math.sin(turn) * wide / 2, Math.cos(turn) * wide / 2];
  const out = [Math.cos(turn) * 0.09, Math.sin(turn) * 0.09];
  const shine = look(paint.NEON, "#ffffff", 1, { glow: 2.1 });
  for (const way of [1, -1]) {
    const places = [[-1, 0], [1, 0], [1, high], [-1, high]].map(([along, height]) => {
      return [at[0] + across[0] * along * -way + out[0] * way, at[1] + height, at[2] + across[1] * along * -way + out[1] * way];
    });
    yard.picture(places, shine, area);
  }
  const rim = [];
  for (let step = 0; step <= 14; step += 1) {
    const angle = (step / 14) * Math.PI * 2;
    rim.push([at[0] + across[0] * Math.cos(angle) * 1.04, at[1] + high / 2 + Math.sin(angle) * high * 0.52, at[2] + across[1] * Math.cos(angle) * 1.04]);
  }
  yard.pipe(rim, 0.09, 5, LOOKS.darkMetal);
}

// Rows of windows that the houses share.
const ROWS = {
  shutters: { kind: "shutters", every: 3, wide: 1.5, high: 1.9, foot: 0.8, frame: LOOKS.wood },
  wood: { kind: "wood", other: "rose", every: 2.9, wide: 1.4, high: 1.7, foot: 0.8, frame: LOOKS.wood, isWithBox: true },
  rose: { kind: "rose", every: 3.4, wide: 1.4, high: 1.6, foot: 0.9, frame: LOOKS.stone, isWithBox: true },
  round: { kind: "round", other: "wood", every: 3.1, wide: 1.2, high: 1.8, foot: 0.7, frame: LOOKS.stone },
  doors: { kind: "arch", other: "whiteDoor", every: 4.2, wide: 2.4, high: 2.9, foot: 0, frame: LOOKS.rubble },
  gates: { kind: "gate", other: "whiteDoor", every: 4.6, wide: 3, high: 2.7, foot: 0, frame: LOOKS.darkMetal },
  grilles: { kind: "grille", other: "round", every: 4, wide: 2.3, high: 1.2, foot: 1.3, frame: LOOKS.wood },
};

/* ------------------------------------------------------------------ */
/* The houses in the pictures                                           */
/* ------------------------------------------------------------------ */

// The blue house at the dock: a pale foot, two blue floors with laced shutters, a roof
// in two steps, and ivy on both edges.
function buildDockHouse(town) {
  const { yard } = town;
  const outline = HOUSES.dock;
  const top = house(town, {
    outline, base: STREET, roof: "none", ivy: 0, things: 0,
    floors: [
      { high: 4.1, wall: LOOKS.cream, row: Object.assign({}, ROWS.round, { every: 4.6, wide: 1, high: 1.5, foot: 1.6 }), ledge: LOOKS.wood },
      { high: 3.3, wall: LOOKS.blue, row: Object.assign({}, ROWS.shutters, { every: 2.7, wide: 1.25, high: 1.8 }) },
      { high: 3.2, wall: LOOKS.blue, row: Object.assign({}, ROWS.shutters, { every: 2.7, wide: 1.25, high: 1.8 }) },
    ],
  });
  skirtRoof(town, outline, top + 0.9, 1.3, 1.1, 0.7);
  const upper = widened(outline, -0.7);
  yard.sides(upper, top + 0.7, top + 1.8, LOOKS.darkWood);
  skirtRoof(town, upper, top + 2.6, 1.2, 1, 2);
  yard.level(widened(upper, -2), top + 2.6, LOOKS.roofFloor);
  roofThings(town, widened(upper, -1.4), top + 2.55, 3);
  const sides = sidesOf(outline);
  for (const side of sides) {
    // What looks to the canal and to the garden is grown over at its corners.
    ivyOn(town, side, 0.2, 1.4, top - 0.1, 5);
    ivyOn(town, side, Math.max(2.4, side.long - 1.2), side.long, top - 0.1, 7);
    ivyOn(town, side, side.long * 0.25, side.long * 0.8, STREET + 4.2, 1.8);
    if (side.long > 5) {
      ivyOn(town, side, side.long * 0.3, side.long * 0.52, STREET, 2.8, "climbing");
    }
  }
  // The low blue and white room with tiles at its back, over the quay's steps.
  const annex = planPath([[452, 262], [474, 252], [490, 314], [552, 322], [548, 344], [466, 336]]);
  house(town, { outline: annex, base: STREET, roof: "tiles", ivy: 0.8, things: 1, reach: 0.8, isPlain: true, floors: [{ high: 3.3, wall: LOOKS.white, row: ROWS.rose, ledge: LOOKS.wood }] });
}

// The big house: brick arches with carved doors below, teal with a band of carved
// stars, white floors stepping back, a dark tiled roof over each.
function buildBigHouse(town) {
  const { yard } = town;
  const base = STREET;
  yard.shiftBy(0.31);
  const arches = Object.assign({}, ROWS.doors, { every: 3.7, wide: 2.7, high: 3.3, other: undefined });
  house(town, {
    outline: BIG_HOUSE, base, roof: "none", ivy: 0, things: 0,
    floors: [
      { high: 4.1, wall: LOOKS.teal, frieze: true, row: Object.assign(arches, { high: 2.8 }) },
      { high: 2.7, wall: LOOKS.lilac, row: Object.assign({}, ROWS.wood, { every: 2.6, wide: 1.4, high: 1.6, foot: 0.5 }), ledge: LOOKS.wood },
    ],
  });
  skirtRoof(town, BIG_HOUSE, base + 7.7, 1.5, 1.4, 1.1);
  const second = planPath([[812, 262], [828, 220], [928, 188], [950, 200], [1012, 166], [1050, 232], [946, 306], [900, 334], [830, 308]]);
  yard.level(widened(BIG_HOUSE, -1.05), base + 7.66, LOOKS.roofFloor);
  house(town, {
    outline: second, base: base + 7.2, roof: "none", ivy: 0.2, things: 0,
    floors: [
      { high: 3.5, wall: LOOKS.lilac, row: Object.assign({}, ROWS.wood, { every: 2.5, foot: 0.55, high: 1.6 }) },
    ],
  });
  skirtRoof(town, second, base + 11.7, 1.4, 1.3, 1);
  yard.level(widened(second, -0.9), base + 11.66, LOOKS.roofFloor);
  const third = planPath([[846, 232], [986, 186], [1016, 234], [936, 286], [866, 300]]);
  house(town, { outline: third, base: base + 11.3, roof: "none", ivy: 0, things: 0, floors: [{ high: 3.2, wall: LOOKS.white, row: Object.assign({}, ROWS.wood, { every: 2.4, foot: 0.4, high: 1.5 }) }] });
  skirtRoof(town, third, base + 15.4, 1.5, 1.3, 1.6);
  yard.level(widened(third, -1.5), base + 15.36, LOOKS.roofFloor);
  const top = planPath([[884, 232], [956, 208], [976, 240], [898, 270]]);
  house(town, { outline: top, base: base + 15, roof: "tiles", ivy: 0, things: 2, reach: 1.1, floors: [{ high: 2.4, wall: LOOKS.darkWood, row: Object.assign({}, ROWS.wood, { every: 1.9, wide: 1.2, high: 1.3, foot: 0.5 }) }] });
  roofThings(town, planPath([[976, 196], [1000, 190], [1010, 230], [980, 250]]), base + 15.4, 2);
  sunPanels(town, [planPlace(928, 238)[0], base + 18.6, planPlace(928, 238)[1]], 4);
  antennaMast(town, planPlace(940, 230), base + 18.4, 7.4);
  antennaMast(town, planPlace(1004, 240), base + 11.7, 9);
  antennaMast(town, planPlace(1024, 214), base + 7.7, 11);
  // Rooms on brackets that stand out over the garden and the street.
  for (const side of sidesOf(BIG_HOUSE)) {
    if (side.long < 7) {
      continue;
    }
    const place = onSide(side);
    const middle = side.long * 0.5;
    for (const along of [middle - 1.4, middle, middle + 1.4]) {
      yard.bar(place(along, base + 3.1, 0.1), place(along, base + 4.1, 1.1), 0.2, 0.3, LOOKS.darkWood);
    }
    yard.bar(place(middle - 1.8, base + 5.3, 0.6), place(middle + 1.8, base + 5.3, 0.6), 1.2, 2.2, LOOKS.teal, 0.06);
    const front = Object.assign({}, side, { to: [side.to[0] + side.out[0] * 1.2, side.to[1] + side.out[1] * 1.2] });
    opening(town, onSide(front), middle - 0.85, base + 4.7, 1.4, 1.3, PICTURES.wood, LOOKS.wood);
    opening(town, onSide(front), middle + 0.85, base + 4.7, 1.4, 1.3, PICTURES.wood, LOOKS.wood);
    wallLamp(town, side, side.long * 0.16, base + 3.2);
    wallLamp(town, side, side.long * 0.84, base + 3.2);
    ivyOn(town, side, side.long * 0.78, side.long - 0.2, base + 6.4, 3.4);
  }
  yard.shiftBy(0);
  // The dragon of light over the street, on the corner to the alley.
  const corner = planPlace(822, 330);
  yard.bar([corner[0], base + 8.6, corner[1]], [corner[0] - 1.9, base + 8.6, corner[1] + 0.2], 0.12, 0.14, LOOKS.darkMetal);
  yard.bar([corner[0], base + 4.8, corner[1]], [corner[0] - 1.9, base + 4.8, corner[1] + 0.2], 0.12, 0.14, LOOKS.darkMetal);
  neonSign(town, [corner[0] - 1.5, base + 4.8, corner[1] + 0.1], Math.PI / 2, 2.3, 3.8, paint.LEFT_TOP);
}

// The narrow house at the marina: red-brown below, pale above, balconies, ivy.
function buildMarinaHouse(town) {
  const top = house(town, {
    outline: HOUSES.marina, base: STREET, roof: "tiles", ivy: 0.9, things: 4, reach: 1.1,
    floors: [
      { high: 3.7, wall: LOOKS.brown, row: ROWS.doors, ledge: LOOKS.wood },
      { high: 3.2, wall: LOOKS.red, frieze: true, row: Object.assign({}, ROWS.wood, { high: 1.4, foot: 0.5 }) },
      { high: 3.2, wall: LOOKS.cream, row: ROWS.wood, ledge: LOOKS.stone },
      { high: 3, wall: LOOKS.white, row: ROWS.shutters },
    ],
  });
  sunPanels(town, [planPlace(1215, 140)[0], top + 1.2, planPlace(1215, 140)[1]], 4);
  antennaMast(town, planPlace(1200, 160), top + 1, 5);
  antennaMast(town, planPlace(1170, 170), top + 1, 8.6);
  for (const side of sidesOf(HOUSES.marina)) {
    if (side.long > 5) {
      balcony(town, side, side.long * 0.5, STREET + 7.1, 3, 1.1);
      ivyOn(town, side, side.long * 0.55, side.long, top, 9);
      ivyOn(town, side, 0.3, side.long * 0.3, top, 5);
      wallLamp(town, side, side.long * 0.2, STREET + 3.1);
    }
  }
  house(town, { outline: HOUSES.marinaPorch, base: STREET, roof: "tiles", ivy: 0.9, things: 2, reach: 1.3, floors: [{ high: 3.6, wall: LOOKS.sand, row: ROWS.doors, ledge: LOOKS.wood }] });
}

// The concrete block behind the big house: long rows of windows, a glass end toward the
// market, ivy from every ledge.
function buildBlock(town) {
  const { yard } = town;
  const outline = HOUSES.block;
  const base = STREET;
  let bottom = base;
  yard.shiftBy(0.18);
  yard.sides(outline, bottom, bottom + 4.2, LOOKS.darkConcrete, 0.7);
  for (const side of sidesOf(outline)) {
    if (side.long > 3) {
      openingRow(town, side, base, ROWS.gates);
    }
  }
  bottom += 4.2;
  const ribbon = look(paint.RIBBON, "#f2ece8", 1);
  const glass = look(paint.GLASS, "#ffffff", 1, { glow: 0.12 });
  for (let floor = 0; floor < 3; floor += 1) {
    for (const side of sidesOf(outline)) {
      const place = onSide(side);
      const middleX = (side.from[0] + side.to[0]) / 2;
      const middleZ = (side.from[1] + side.to[1]) / 2;
      let sheet = ribbon;
      let wide = side.long / 5.4;
      if (middleZ > 20 && middleX > -30) {
        sheet = glass;
        wide = side.long / 6;
      }
      yard.picture([place(0, bottom), place(side.long, bottom), place(side.long, bottom + 3.5), place(0, bottom + 3.5)], sheet, [0.1, 0, 0.1 + wide, 1]);
      yard.bar(place(-0.2, bottom + 3.55, 0.18), place(side.long + 0.2, bottom + 3.55, 0.18), 0.72, 0.34, LOOKS.concrete, 0.07);
      yard.bar(place(0, bottom + 0.98, 0.08), place(side.long, bottom + 0.98, 0.08), 0.24, 0.14, LOOKS.concrete, 0.03);
      if (floor === 1 && side.long > 5) {
        ivyOn(town, side, side.long * 0.1, side.long * 0.75, bottom + 3.4, 2.4);
      } else if (side.long > 4) {
        ivyOn(town, side, side.long * 0.5, side.long * 0.95, bottom + 3.4, 1.7);
      }
      if (town.level > 0) {
        for (let post = 1; post < side.long / 5.4; post += 1) {
          yard.bar(place(post * 5.4 - 0.5, bottom, 0.12), place(post * 5.4 - 0.5, bottom + 3.4, 0.12), 0.3, 0.42, LOOKS.concrete, 0.05);
        }
      }
    }
    bottom += 3.6;
  }
  yard.level(widened(outline, 0.4), bottom - 0.02, LOOKS.roofFloor);
  for (const side of sidesOf(outline)) {
    const place = onSide(side);
    yard.bar(place(-0.1, bottom + 0.3, 0.1), place(side.long + 0.1, bottom + 0.3, 0.1), 0.34, 0.66, LOOKS.concrete, 0.06);
  }
  roofThings(town, outline, bottom, 5 + town.level * 5);
  town.shade.push({ outline, top: bottom });
  // The screens on the roof: teal and white, and the blue one farther on.
  board(town, [planPlace(1080, 430)[0], bottom, planPlace(1080, 430)[1]], -0.35, 8, 5.2, paint.LEFT_FOOT);
  yard.shiftBy(0);
}

// The red and white house with the bent front and the shop's gates (11).
function buildRedHouse(town) {
  const outline = HOUSES.red;
  const top = house(town, {
    outline, base: STREET, roof: "flat", ivy: 0.8, things: 6, reach: 0.9,
    floors: [
      { high: 3.4, wall: LOOKS.red, row: ROWS.gates, ledge: LOOKS.stone },
      { high: 3.3, wall: LOOKS.white, row: Object.assign({}, ROWS.rose, { every: 3 }), frieze: true },
      { high: 3.3, wall: LOOKS.white, row: ROWS.wood, ledge: LOOKS.wood },
      { high: 3, wall: LOOKS.cream, row: Object.assign({}, ROWS.shutters, { every: 2.8 }) },
    ],
  });
  antennaMast(town, planPlace(800, 470), top + 1, 8);
  antennaMast(town, planPlace(730, 460), top + 1, 6);
  const stripes = look(paint.SIGNS, "#ffffff", 1);
  for (const side of sidesOf(outline)) {
    if (side.long > 5.5) {
      awningPicture(town, side, side.long * 0.5, STREET + 3.5, 3.6, 1.3, stripes);
      balcony(town, side, side.long * 0.3, STREET + 6.9, 2.4, 1);
    }
  }
  return top;
}

// An awning of the red and white cloth, whose picture is a part of a sheet.
function awningPicture(town, side, middle, height, wide, deep, cloth) {
  const { yard } = town;
  const place = onSide(side);
  const front = height - deep * 0.4;
  yard.picture([place(middle - wide / 2, front, deep), place(middle + wide / 2, front, deep), place(middle + wide / 2, height, 0.04), place(middle - wide / 2, height, 0.04)], cloth, paint.RIGHT_FOOT);
  yard.bar(place(middle - wide / 2, front - 0.05, deep), place(middle + wide / 2, front - 0.05, deep), 0.07, 0.12, LOOKS.stone);
  for (const along of [middle - wide / 2, middle + wide / 2]) {
    yard.bar(place(along, front - 0.05, deep), place(along, front - 0.55, 0.03), 0.05, 0.05, LOOKS.darkMetal);
  }
}

// The block with the plant's board on it, over the dock house in the first picture, and
// the teal machine house with its pipes (12).
function buildTealBlock(town) {
  const { yard } = town;
  const top = house(town, {
    outline: HOUSES.stone, base: STREET, roof: "flat", ivy: 0.8, things: 5,
    floors: [
      { high: 4.2, wall: LOOKS.rubble, row: ROWS.gates, ledge: LOOKS.stone },
      { high: 3.6, wall: LOOKS.teal, row: ROWS.grilles, ledge: LOOKS.concrete },
      { high: 3.6, wall: LOOKS.teal, row: ROWS.rose, ledge: LOOKS.concrete },
      { high: 3.8, wall: LOOKS.concrete, row: ROWS.grilles, ledge: LOOKS.concrete },
    ],
  });
  const mast = planPlace(520, 480);
  // A lattice mast beside it.
  for (const [offAcross, offAway] of [[0, 0], [0.9, 0], [0, 0.9], [0.9, 0.9]]) {
    yard.bar([mast[0] + offAcross, top, mast[1] + offAway], [mast[0] + 0.45 + (offAcross - 0.45) * 0.4, top + 14, mast[1] + 0.45 + (offAway - 0.45) * 0.4], 0.1, 0.1, LOOKS.copper);
  }
  for (let ring = 0; ring < 9; ring += 1) {
    const share = ring / 9;
    const wide = 0.9 * (1 - 0.6 * share);
    const edge = 0.45 - wide / 2;
    const height = top + ring * 1.5 + 0.8;
    yard.bar([mast[0] + edge, height, mast[1] + edge], [mast[0] + edge + wide, height + 0.6, mast[1] + edge + wide], 0.07, 0.07, LOOKS.copper);
    yard.bar([mast[0] + edge + wide, height, mast[1] + edge], [mast[0] + edge, height + 0.6, mast[1] + edge + wide], 0.07, 0.07, LOOKS.copper);
  }
  // Fat pipes that run up its street side.
  for (const side of sidesOf(HOUSES.stone)) {
    if (side.long > 8) {
      const place = onSide(side);
      for (const along of [side.long - 1.4, side.long - 2.3]) {
        yard.pipe([place(along, STREET, 0.4), place(along, STREET + 9, 0.4), place(along, STREET + 9.8, 0)], 0.32, 9, LOOKS.greenPaint);
      }
    }
  }
}

/* ------------------------------------------------------------------ */
/* The streets behind                                                   */
/* ------------------------------------------------------------------ */

// Every other house, each with its own floors and colours.
function buildOthers(town) {
  const shop = { high: 3.6, wall: LOOKS.brown, row: ROWS.doors, ledge: LOOKS.stone };
  const list = [
    { outline: HOUSES.blockSouth, base: STREET, roof: "flat", things: 6, floors: [{ high: 4, wall: LOOKS.darkConcrete, row: ROWS.gates, ledge: LOOKS.stone }, { high: 3.4, wall: LOOKS.concrete, row: ROWS.grilles, ledge: LOOKS.concrete }, { high: 3.4, wall: LOOKS.white, row: ROWS.rose, ledge: LOOKS.concrete }] },
    { outline: HOUSES.west, base: COURT, roof: "tiles", things: 4, floors: [{ high: 3.6, wall: LOOKS.brown, row: ROWS.doors, ledge: LOOKS.wood }, { high: 3.2, wall: LOOKS.sand, frieze: true, row: Object.assign({}, ROWS.wood, { high: 1.4, foot: 0.5 }) }, { high: 3, wall: LOOKS.white, row: ROWS.shutters }] },
    { outline: HOUSES.middle, base: COURT, roof: "tiles", things: 4, floors: [shop, { high: 3.3, wall: LOOKS.white, frieze: true, row: Object.assign({}, ROWS.wood, { high: 1.4, foot: 0.5 }) }, { high: 3.1, wall: LOOKS.red, row: ROWS.wood, ledge: LOOKS.wood }] },
    { outline: HOUSES.round, base: COURT, roof: "flat", things: 6, floors: [{ high: 3.8, wall: LOOKS.concrete, row: ROWS.gates, ledge: LOOKS.concrete }, { high: 3.4, wall: LOOKS.teal, row: ROWS.rose, ledge: LOOKS.concrete }, { high: 3.4, wall: LOOKS.concrete, row: ROWS.grilles, ledge: LOOKS.concrete }] },
    { outline: HOUSES.corner, base: COURT, roof: "tiles", things: 5, floors: [shop, { high: 3.2, wall: LOOKS.lilac, row: ROWS.wood, ledge: LOOKS.wood }, { high: 3.2, wall: LOOKS.lilac, row: ROWS.round, ledge: LOOKS.wood }] },
    { outline: HOUSES.green, base: STREET, roof: "tiles", things: 4, ivy: 1, floors: [{ high: 4.1, wall: LOOKS.red, row: ROWS.doors, ledge: LOOKS.stone }, { high: 3.3, wall: LOOKS.sand, row: ROWS.wood, ledge: LOOKS.wood }, { high: 3.1, wall: LOOKS.cream, row: ROWS.shutters }] },
    { outline: HOUSES.plaza, base: STREET, roof: "flat", things: 7, floors: [{ high: 4.4, wall: LOOKS.concrete, row: ROWS.gates, ledge: LOOKS.concrete }, { high: 3.5, wall: LOOKS.white, row: ROWS.rose, ledge: LOOKS.concrete }, { high: 3.5, wall: LOOKS.teal, row: ROWS.grilles, ledge: LOOKS.concrete }] },
    { outline: HOUSES.street, base: STREET, roof: "tiles", things: 4, floors: [shop, { high: 3.4, wall: LOOKS.cream, frieze: true, row: Object.assign({}, ROWS.wood, { high: 1.4, foot: 0.5 }) }, { high: 3.2, wall: LOOKS.blue, row: ROWS.shutters, ledge: LOOKS.wood }] },
    { outline: HOUSES.shop, base: STREET, roof: "tiles", things: 4, floors: [{ high: 3.4, wall: LOOKS.red, row: ROWS.gates, ledge: LOOKS.stone }, { high: 3.2, wall: LOOKS.white, row: ROWS.wood, ledge: LOOKS.wood }, { high: 3, wall: LOOKS.white, row: ROWS.round }] },
    { outline: HOUSES.gate, base: MARKET, roof: "tiles", things: 3, floors: [{ high: 3.4, wall: LOOKS.sand, row: ROWS.doors, ledge: LOOKS.stone }, { high: 3, wall: LOOKS.teal, row: ROWS.wood, ledge: LOOKS.wood }] },
    { outline: HOUSES.kiosk, base: MARKET, roof: "tiles", things: 2, reach: 1.5, floors: [{ high: 3.4, wall: LOOKS.wood, row: Object.assign({}, ROWS.wood, { wide: 1.8, every: 2.4 }), ledge: LOOKS.wood }] },
    { outline: HOUSES.rugs, base: STREET, roof: "flat", things: 4, floors: [{ high: 3.8, wall: LOOKS.sand, row: ROWS.doors, ledge: LOOKS.stone }, { high: 3.3, wall: LOOKS.teal, row: ROWS.wood, ledge: LOOKS.stone }] },
  ];
  for (const entry of list) {
    const top = house(town, entry);
    for (const side of sidesOf(entry.outline)) {
      if (side.long > 6 && town.random() < 0.6) {
        balcony(town, side, side.long * (0.3 + town.random() * 0.4), entry.base + entry.floors[0].high + 0.1, 2.4, 1);
      }
      if (side.long > 4 && town.random() < 0.7) {
        wallLamp(town, side, side.long * 0.5, entry.base + 3);
      }
      if (side.long > 4.5 && town.random() < 0.55) {
        const cloth = look(paint.PLASTER, ["#a8483e", "#6a8f8a", "#d9b46a", "#8a5ea8"][Math.floor(town.random() * 4)], 3);
        awning(town, side, side.long * 0.5, entry.base + 3.2, 2.6, 1.2, cloth);
      }
      if (entry.ivy === 1) {
        ivyOn(town, side, 0.3, side.long - 0.3, top, 6.5);
        ivyOn(town, side, 0.6, side.long * 0.6, entry.base, 3.4, "climbing");
      }
    }
  }
}

// Cables from house to house, washing on lines, and the red cloths over the street.
function buildLines(town) {
  const { yard, random } = town;
  const wire = look(paint.PLASTER, "#1c1a20", 4);
  const cloths = ["#c8bfb4", "#b04a42", "#d8a65a", "#7f93b8", "#e4dfdc", "#5f8a7c"];
  // One cloth hung over a line between two shares of it.
  function hang(path, share, wide, long, hex) {
    const spot = path[Math.floor(share * (path.length - 1))];
    const next = path[Math.min(path.length - 1, Math.floor(share * (path.length - 1)) + 1)];
    const way = [next[0] - spot[0], next[2] - spot[2]];
    const flat = Math.hypot(way[0], way[1]);
    if (flat < 0.01) {
      return;
    }
    const half = [way[0] / flat * wide / 2, way[1] / flat * wide / 2];
    const lean = (random() - 0.5) * 0.3;
    const side = [-half[1] / wide * lean, half[0] / wide * lean];
    const cloth = look(paint.PLASTER, hex, 2.4);
    const top = [[spot[0] - half[0], spot[1], spot[2] - half[1]], [spot[0] + half[0], spot[1], spot[2] + half[1]]];
    const middle = top.map((place) => { return [place[0] + side[0] * 1.6, place[1] - long * 0.55, place[2] + side[1] * 1.6]; });
    const foot = top.map((place, index) => { return [place[0] - side[0], place[1] - long * (0.94 + 0.12 * index * random()), place[2] - side[1]]; });
    yard.face([middle[0], middle[1], top[1], top[0]], cloth);
    yard.face([foot[0], foot[1], middle[1], middle[0]], cloth);
  }
  // One broad cloth between two places: it hangs through, folds, and is widest in the
  // middle.
  function sweep(from, to, sag, wide) {
    const pieces = 6 + town.level * 3;
    const path = hangingPath(from, to, sag * 0.6, pieces);
    const red = look(paint.PLASTER, "#d8402c", 3, { glow: 0.05 });
    const long = Math.hypot(to[0] - from[0], to[2] - from[2]);
    const side = [-(to[2] - from[2]) / long, (to[0] - from[0]) / long];
    // The three lines of the cloth at a place along it.
    function rowAt(index) {
      const share = index / pieces;
      const open = wide * (0.25 + 0.75 * Math.sin(share * Math.PI)) * (0.9 + 0.2 * Math.sin(index * 2.3));
      const fold = 0.28 * Math.sin(index * 1.7 + from[0]);
      const [x, y, z] = path[index];
      return [[x + side[0] * fold, y, z + side[1] * fold], [x - side[0] * 0.24, y - open * 0.55, z - side[1] * 0.24], [x + side[0] * (0.3 - fold), y - open * 1.15, z + side[1] * (0.3 - fold)]];
    }
    for (let index = 0; index < pieces; index += 1) {
      const here = rowAt(index);
      const next = rowAt(index + 1);
      yard.face([here[1], next[1], next[0], here[0]], red, [0.8, 0.8, 1, 1]);
      yard.face([here[2], next[2], next[1], here[1]], red, [1, 1, 0.8, 0.8]);
    }
  }
  const washing = [
    [[600, 322], [604, 408], 8.2], [[560, 324], [540, 414], 9], [[690, 300], [676, 420], 7.4], [[852, 344], [846, 442], 9.2], [[884, 346], [900, 432], 10.6],
    [[1004, 300], [1030, 366], 8.4], [[1160, 226], [1150, 362], 9.4], [[1364, 440], [1462, 420], 9], [[1364, 540], [1470, 540], 10.4], [[1300, 600], [1412, 660], 9.4], [[1240, 720], [1338, 746], 10], [[614, 640], [580, 670], 10.4],
    [[796, 640], [880, 640], 11], [[1028, 690], [1070, 700], 11.6], [[1010, 540], [980, 610], 10.6], [[1240, 660], [1262, 580], 9.6], [[1210, 850], [1086, 890], 7.8],
  ];
  washing.forEach(([from, to, height], index) => {
    const first = planPlace(from[0], from[1]);
    const second = planPlace(to[0], to[1]);
    const path = hangingPath([first[0], height + 2, first[1]], [second[0], height + 1.4 + random() * 1.2, second[1]], 0.7, 12);
    yard.pipe(path, 0.025 + 0.012 * (2 - town.level), 3, wire);
    if (index % 3 === 2) {
      // Two long red cloths that sweep over the street, slung from house to house.
      sweep([first[0], height + 2.4, first[1]], [second[0], height + 0.9, second[1]], 1.5, 0.9);
      sweep([first[0], height + 0.9, first[1] + 0.8], [second[0], height + 2.2, second[1] + 0.8], 1.1, 0.7);
    } else {
      for (let piece = 0; piece < 5; piece += 1) {
        hang(path, 0.14 + piece * 0.17, 0.5 + random() * 0.6, 0.8 + random() * 0.7, cloths[Math.floor(random() * cloths.length)]);
      }
    }
  });
  for (let cable = 0; cable < 16 + town.level * 10; cable += 1) {
    const pair = washing[cable % washing.length];
    const first = planPlace(pair[0][0] + (random() - 0.5) * 90, pair[0][1]);
    const second = planPlace(pair[1][0] + (random() - 0.5) * 90, pair[1][1]);
    yard.pipe(hangingPath([first[0], pair[2] + 3 + random() * 3, first[1]], [second[0], pair[2] + 3 + random() * 3, second[1]], 0.6 + random(), 8), 0.035, 3, wire);
  }
}

// Signs of light over the high street: the bowl, the eye.
function buildSigns(town) {
  const { yard } = town;
  for (const [across, down, height, turn, area] of [[1372, 520, 6.4, Math.PI / 2, paint.RIGHT_TOP], [1290, 756, 6.2, 0.6, paint.LEFT_FOOT], [720, 424, 6.4, 0, paint.LEFT_FOOT], [1230, 742, 9, 0.6, paint.LEFT_TOP]]) {
    const at = planPlace(across, down);
    yard.bar([at[0] - Math.sin(turn) * 1.8, height + 2.4, at[1] + Math.cos(turn) * 1.8], [at[0] + Math.sin(turn) * 1.4, height + 2.4, at[1] - Math.cos(turn) * 1.4], 0.12, 0.14, LOOKS.darkMetal);
    neonSign(town, [at[0], height, at[1]], turn, 2.3, 2.3, area);
  }
}

// Builds all houses. `breathe` lets the page go on in between.
export async function buildHouses(town, breathe) {
  for (const build of [buildDockHouse, buildBigHouse, buildMarinaHouse, buildBlock, buildRedHouse, buildTealBlock, buildOthers, buildLines, buildSigns]) {
    build(town);
    await breathe();
  }
}

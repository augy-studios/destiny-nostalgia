// Explore: the ground of Midtown and what stands on it: the worn street with its
// kerbs and cobbles, the garden with the stepping stones, the bent tree's stone box and
// the round pot, the courts with their steps, the market lawn, the footbridge, stalls,
// sandbags, and the thick walls that close the map toward the city.

import * as paint from "./midtown-around-paint.js";
import { BED, BOUNDS, COURT, COURTS, COURT_TREE, EAST_LAND, FAR_BANK, HOUSES, BIG_HOUSE, LAWNS, MARKET, MARKET_COURT, POT, SOUTH_LAND, STEPPING_PATH, STREET, STREETS, TREE_BOX, WATER, WEST_LAND, planPath, planPlace } from "./midtown-around-plan.js";
import { LOOKS, awning, ivyOn, look, onSide } from "./midtown-around-houses.js";
import { crate, lampPost, stairs } from "./midtown-around-canal.js";
import { sidesOf, widened } from "./midtown-around-shapes.js";

const ROAD = look(paint.ASPHALT, "#ffffff", 6);
const COURT_FLOOR = look(paint.SLABS, "#c6c6ba", 4);
const PAVING = look(paint.BRICKS, "#eadfdc", 3.4);
const SLABS = look(paint.SLABS, "#cfc9c6", 5);
const STEP_STONE = look(paint.CONCRETE, "#d9dce8", 5.3);
const LAWN = look(paint.GRASS, "#f4f0dc", 4.6);
const FAR_LAWN = look(paint.GRASS, "#b4bc9c", 13);
const KERB = look(paint.SLABS, "#d8d2d2", 3);
const SACK = look(paint.PLASTER, "#7d8a5c", 2);

// The two edges of a street, as outlines: [left, right] lists of places.
function edgesOf(path, half) {
  const left = [];
  const right = [];
  for (let index = 0; index < path.length; index += 1) {
    const before = path[Math.max(0, index - 1)];
    const after = path[Math.min(path.length - 1, index + 1)];
    const long = Math.hypot(after[0] - before[0], after[1] - before[1]);
    const across = [-(after[1] - before[1]) / long * half, (after[0] - before[0]) / long * half];
    left.push([path[index][0] + across[0], path[index][1] + across[1]]);
    right.push([path[index][0] - across[0], path[index][1] - across[1]]);
  }
  return [left, right];
}

// Puts more places on a path, in soft bends.
function softened(path) {
  const line = [];
  for (let index = 0; index < path.length - 1; index += 1) {
    const [first, second, third, fourth] = [path[Math.max(0, index - 1)], path[index], path[index + 1], path[Math.min(path.length - 1, index + 2)]];
    for (const share of [0, 0.5]) {
      line.push([0, 1].map((part) => {
        return 0.5 * (2 * second[part] + (third[part] - first[part]) * share + (2 * first[part] - 5 * second[part] + 4 * third[part] - fourth[part]) * share * share + (3 * second[part] - first[part] - 3 * third[part] + fourth[part]) * share * share * share);
      }));
    }
  }
  line.push(path[path.length - 1]);
  return line;
}

/* ------------------------------------------------------------------ */
/* The ground                                                           */
/* ------------------------------------------------------------------ */

// The plates of the ground, one on the other, each a hand higher.
function buildGround(town) {
  const { yard } = town;
  yard.within("ground");
  yard.level(WEST_LAND, STREET - 0.1, SLABS);
  // The streets lie a little lower than the pavement beside them.
  for (const street of STREETS) {
    const path = softened(street.path);
    const [left, right] = edgesOf(path, street.half);
    for (let index = 0; index < path.length - 1; index += 1) {
      yard.face([[right[index][0], STREET - 0.05, right[index][1]], [left[index][0], STREET - 0.05, left[index][1]], [left[index + 1][0], STREET - 0.05, left[index + 1][1]], [right[index + 1][0], STREET - 0.05, right[index + 1][1]]].reverse(), ROAD);
      for (const edge of [left, right]) {
        const from = edge[index];
        const to = edge[index + 1];
        // Kerb stones, some sunk, some moved.
        const sunk = 0.03 * town.random();
        yard.bar([from[0], STREET - 0.02 - sunk, from[1]], [to[0], STREET - 0.02 - sunk * town.random(), to[1]], 0.34, 0.24, KERB, 0.05);
      }
    }
  }
  // Brick pavements round the houses.
  for (const name of Object.keys(HOUSES)) {
    let height = STREET;
    if (["west", "middle", "round", "corner"].includes(name)) {
      height = COURT;
    } else if (["gate", "kiosk"].includes(name)) {
      height = MARKET;
    }
    if (name !== "dock") {
      pavement(town, widened(HOUSES[name], 1.5), height);
    }
  }
  pavement(town, widened(BIG_HOUSE, 1), STREET);
  for (const lawn of LAWNS) {
    yard.level(lawn, STREET + 0.05, LAWN);
  }
  // The raised ground of the courts, with walls of rough stone round it.
  for (const [outline, height, bottom] of [[COURTS, COURT, STREET], [MARKET_COURT, MARKET, STREET]]) {
    yard.level(outline, height, COURT_FLOOR);
    yard.sides(outline, bottom - 0.2, height, LOOKS.rubble, 0.7);
    for (const side of sidesOf(outline)) {
      const place = onSide(side);
      yard.bar(place(-0.05, height, -0.1), place(side.long + 0.05, height, -0.1), 0.5, 0.18, LOOKS.stone, 0.05);
    }
  }
  yard.within("bank");
  for (const land of [EAST_LAND, SOUTH_LAND]) {
    yard.level(land, FAR_BANK, FAR_LAWN);
  }
  // The bed of the canal, and the city's ground out to the haze.
  yard.level([[-262, -330], [262, -330], [262, 262], [-262, 262]], BED, look(paint.CONCRETE, "#4c5648", 9));
  const far = look(paint.CONCRETE, "#8c90a0", 60);
  // Its inner edge lies under the land and the water, so that nothing shows between.
  // Its outer edge lies far out in the mist, and is round.
  const count = 24;
  const corners = [[], []];
  for (let corner = 0; corner < count; corner += 1) {
    const angle = ((corner + 0.5) / count) * Math.PI * 2;
    const long = 1 / Math.max(Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle)));
    corners[0].push([Math.cos(angle) * long * 236, Math.sin(angle) * long * 270 - 34]);
    corners[1].push([Math.cos(angle) * 4200, Math.sin(angle) * 4200]);
  }
  for (let index = 0; index < count; index += 1) {
    const next = (index + 1) % count;
    yard.face([[corners[0][index][0], WATER - 1, corners[0][index][1]], [corners[0][next][0], WATER - 1, corners[0][next][1]], [corners[1][next][0], STREET, corners[1][next][1]], [corners[1][index][0], STREET, corners[1][index][1]]], far);
  }
  yard.within(null);
}

// A pavement with a broken outline, a step higher than the street.
function pavement(town, outline, height) {
  town.yard.level(outline, height + 0.08, PAVING);
  town.yard.sides(outline, height - 0.12, height + 0.08, KERB);
}

/* ------------------------------------------------------------------ */
/* The garden                                                           */
/* ------------------------------------------------------------------ */

// The square stones, the tree's box, the pot, and the lattice for climbing plants.
function buildGarden(town) {
  const { yard, random } = town;
  STEPPING_PATH.forEach((stone, index) => {
    // Square stones, laid along the way by hand, one corner or another worn off.
    const next = STEPPING_PATH[Math.min(STEPPING_PATH.length - 1, index + 1)];
    const before = STEPPING_PATH[Math.max(0, index - 1)];
    const turn = Math.atan2(next[1] - before[1], next[0] - before[0]) + (random() - 0.5) * 0.35;
    const outline = [];
    for (let corner = 0; corner < 4; corner += 1) {
      const angle = turn + (corner + 0.5) / 4 * Math.PI * 2;
      const reach = 0.62 * (0.9 + 0.16 * random());
      outline.push([stone[0] + Math.cos(angle - 0.1) * reach, stone[1] + Math.sin(angle - 0.1) * reach]);
      outline.push([stone[0] + Math.cos(angle + 0.1) * reach * (0.9 + 0.1 * random()), stone[1] + Math.sin(angle + 0.1) * reach]);
    }
    yard.block(outline, STREET - 0.05, STREET + 0.13 + random() * 0.04, STEP_STONE);
  });
  // The pale box of the bent tree, its corners held by stone posts.
  const [boxX, boxZ] = TREE_BOX;
  const half = 1.9;
  const box = [[boxX - half, boxZ - half], [boxX + half, boxZ - half], [boxX + half, boxZ + half], [boxX - half, boxZ + half]];
  yard.sides(box, STREET - 0.1, STREET + 1.25, LOOKS.concrete, 0.7);
  yard.level(widened(box, -0.3), STREET + 1.1, LAWN);
  for (const side of sidesOf(box)) {
    const place = onSide(side);
    yard.bar(place(-0.08, STREET + 1.3, -0.14), place(side.long + 0.08, STREET + 1.3, -0.14), 0.5, 0.24, LOOKS.stone, 0.06);
    for (const [from, to] of [[1.2, 1.9], [1.9, 2.6]]) {
      yard.bar(place(from, STREET + 0.85 - Math.abs(from - 1.9) * 0.8, 0.02), place(to, STREET + 0.85 - Math.abs(to - 1.9) * 0.8, 0.02), 0.07, 0.09, LOOKS.stone);
    }
  }
  town.trees.push({ x: boxX, y: STREET + 1.05, z: boxZ, tall: 6.4, kind: "garden" });
  // The round pot with the violet flowers, on its foot.
  yard.turned(POT, [[1.15, STREET], [1.2, STREET + 0.14], [1.05, STREET + 0.24], [0.6, STREET + 0.28], [0.68, STREET + 0.42], [0.92, STREET + 0.66], [1.05, STREET + 0.98], [1.09, STREET + 1.3], [1.03, STREET + 1.56], [0.97, STREET + 1.66], [1.12, STREET + 1.72], [1.13, STREET + 1.86], [1, STREET + 1.9], [0.92, STREET + 1.72], [0.02, STREET + 1.7]], 14 + town.level * 7, look(paint.PLASTER, "#8d8a96", 2.4));
  for (let plant = 0; plant < 15; plant += 1) {
    const angle = random() * 6.3;
    const away = random() * 0.95;
    town.ivy.push({ at: [POT[0] + Math.cos(angle) * away, STREET + 2.1 + random() * 0.5, POT[1] + Math.sin(angle) * away], out: [Math.cos(angle), Math.sin(angle)], wide: 1.1, high: 1, kind: "flowers" });
  }
  // The lattice along the big house, with plants in front of it.
  for (const side of sidesOf(BIG_HOUSE)) {
    if (side.out[0] < 0.3 || side.long < 5) {
      continue;
    }
    const place = onSide(side);
    lattice(town, place, side.long * 0.62, side.long - 0.3, STREET + 0.1, 2.6);
    for (let along = side.long * 0.62; along < side.long; along += 0.9) {
      town.ivy.push({ at: place(along, STREET + 0.7 + random() * 0.5, 0.75), out: side.out, wide: 1.5, high: 1.3, kind: "bush" });
    }
  }
  for (const [across, down, wide] of [[822, 176, 0.42], [838, 166, 0.34], [762, 300, 0.4], [800, 224, 0.5], [1086, 196, 0.45], [1096, 206, 0.36], [1140, 178, 0.4], [604, 268, 0.42], [600, 214, 0.36]]) {
    smallPot(town, planPlace(across, down), STREET + 0.05, wide);
  }
  sandbags(town, planPlace(642, 292), 0.3, STREET, 5);
  sandbags(town, planPlace(764, 330), 1.2, STREET, 4);
}

// Crossed thin boards between two distances along a wall.
export function lattice(town, place, from, to, foot, high) {
  const { yard } = town;
  const wide = to - from;
  for (const height of [foot, foot + high]) {
    yard.bar(place(from, height, 0.35), place(to, height, 0.35), 0.1, 0.1, LOOKS.darkWood);
  }
  if (town.level === 0) {
    return;
  }
  const step = 0.7;
  for (let along = -high; along < wide; along += step) {
    const start = Math.max(0, along);
    const end = Math.min(wide, along + high);
    yard.bar(place(from + start, foot + start - along, 0.33), place(from + end, foot + end - along, 0.33), 0.035, 0.07, LOOKS.wood);
    yard.bar(place(from + start, foot + high - (start - along), 0.37), place(from + end, foot + high - (end - along), 0.37), 0.035, 0.07, LOOKS.wood);
  }
}

// A clay pot with a plant.
export function smallPot(town, at, ground, wide) {
  town.yard.turned(at, [[wide * 0.62, ground], [wide * 0.95, ground + wide * 0.9], [wide, ground + wide * 1.3], [wide * 1.1, ground + wide * 1.34], [wide * 1.1, ground + wide * 1.5], [wide * 0.9, ground + wide * 1.5], [0.02, ground + wide * 1.36]], 9, look(paint.PLASTER, "#a8694c", 2));
  for (let plant = 0; plant < 4; plant += 1) {
    const angle = plant * 1.6 + wide * 9;
    town.ivy.push({ at: [at[0] + Math.cos(angle) * wide * 0.4, ground + wide * 2.1, at[1] + Math.sin(angle) * wide * 0.4], out: [Math.cos(angle), Math.sin(angle)], wide: wide * 2.3, high: wide * 2.1, kind: "flowers" });
  }
}

// Green sacks in rows on each other.
export function sandbags(town, at, turn, ground, count) {
  for (let row = 0; row < 3; row += 1) {
    for (let sack = 0; sack < count - row; sack += 1) {
      const along = (sack - (count - row) / 2) * 0.62 + 0.1 * town.random();
      const middle = [at[0] + Math.cos(turn) * along, ground + 0.12 + row * 0.2, at[1] + Math.sin(turn) * along];
      const lean = turn + (town.random() - 0.5) * 0.3;
      const half = [Math.cos(lean) * 0.32, Math.sin(lean) * 0.32];
      const soft = [0, 0.33, 0.67, 1].map((share) => {
        return [middle[0] + half[0] * (share * 2 - 1), middle[1] - 0.02 * Math.abs(share - 0.5), middle[2] + half[1] * (share * 2 - 1)];
      });
      town.yard.pipe(soft, [0.09, 0.15, 0.15, 0.09], 6, SACK, true);
    }
  }
}

/* ------------------------------------------------------------------ */
/* Walls and steps                                                      */
/* ------------------------------------------------------------------ */

// The thick walls at the back of the map: rough stone below, plaster above, posts,
// blind arches, ivy, and roofs of what stands behind.
function buildBounds(town) {
  const { yard, random } = town;
  for (const { path, height } of BOUNDS) {
    for (let index = 0; index < path.length - 1; index += 1) {
      const from = path[index];
      const to = path[index + 1];
      const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
      const way = [(to[0] - from[0]) / long, (to[1] - from[1]) / long];
      const across = [-way[1] * 0.6, way[0] * 0.6];
      const top = STREET + height + (random() - 0.5) * 1.4;
      const outline = [[from[0] + across[0] - way[0] * 0.5, from[1] + across[1] - way[1] * 0.5], [to[0] + across[0] + way[0] * 0.5, to[1] + across[1] + way[1] * 0.5], [to[0] - across[0] + way[0] * 0.5, to[1] - across[1] + way[1] * 0.5], [from[0] - across[0] - way[0] * 0.5, from[1] - across[1] - way[1] * 0.5]];
      yard.shiftBy(random());
      const wall = [LOOKS.sand, LOOKS.white, LOOKS.red, LOOKS.concrete, LOOKS.red][Math.floor(random() * 5)];
      yard.sides(outline, STREET - 0.2, STREET + 3.6, LOOKS.rubble, 0.7);
      yard.sides(outline, STREET + 3.6, top, wall);
      yard.level(outline, top, LOOKS.stone);
      for (const side of sidesOf(outline)) {
        if (side.long < 2.5) {
          continue;
        }
        const place = onSide(side);
        yard.bar(place(-0.1, STREET + 3.6, 0.08), place(side.long + 0.1, STREET + 3.6, 0.08), 0.34, 0.26, LOOKS.stone, 0.05);
        yard.bar(place(-0.1, top + 0.05, 0), place(side.long + 0.1, top + 0.05, 0), 0.6, 0.3, LOOKS.stone, 0.06);
        const count = Math.floor(side.long / 4.4);
        for (let post = 0; post <= count; post += 1) {
          const along = 0.3 + (post / Math.max(1, count)) * (side.long - 0.6);
          yard.bar(place(along, STREET, 0.12), place(along, top, 0.12), 0.44, 0.6, LOOKS.concrete, 0.07);
        }
        // Most of it hangs full of ivy, in long falls over a close green coat.
        const start = random() * 0.25;
        ivyOn(town, side, 0.5 + side.long * start, side.long * (0.7 + random() * 0.3), top + 0.1, 3.4 + random() * 3);
        if (random() < 0.6) {
          ivyOn(town, side, side.long * start, side.long * (0.55 + random() * 0.3), STREET + 0.9, 2, "climbing");
          ivyOn(town, side, side.long * start, side.long * (0.45 + random() * 0.3), STREET + 2.4, 2.2, "climbing");
        }
      }
      town.shade.push({ outline, top });
    }
  }
}

// The round gate at the foot of the high street: a dark wall with a ring of carved
// stone, and a wooden door with a round window in it.
function buildMoonGate(town) {
  const { yard, level } = town;
  const at = planPlace(1086, 1064);
  const toward = planPlace(1118, 980);
  const long = Math.hypot(toward[0] - at[0], toward[1] - at[1]);
  const out = [(toward[0] - at[0]) / long, (toward[1] - at[1]) / long];
  const place = onSide({ to: at, along: [-out[1], out[0]], out });
  const stone = look(paint.PLASTER, "#5d6474", 5);
  const carved = look(paint.FRIEZE, "#8f97ac", 2.2);
  const door = look(paint.WOOD, "#a5795c", 1.8);
  const round = 16 + level * 8;
  // The middle of the ring, over the step.
  const high = STREET + 2.7;
  function ring(radius, away) {
    const path = [];
    for (let step = 0; step <= round; step += 1) {
      const angle = (step / round) * Math.PI * 2;
      path.push(place(Math.cos(angle) * radius, high + Math.sin(angle) * radius, away));
    }
    return path;
  }
  yard.bar(place(-5.2, STREET + 3.4, 0), place(5.2, STREET + 3.4, 0), 1.6, 7.2, stone, 0.1);
  yard.bar(place(-5.5, STREET + 7.1, 0), place(5.5, STREET + 7.1, 0), 2.1, 0.5, LOOKS.stone, 0.1);
  yard.pipe(ring(3.02, 0.82), 0.2, 6, LOOKS.stone);
  yard.pipe(ring(2.62, 0.86), 0.28, 7, carved);
  yard.pipe(ring(2.2, 0.84), 0.17, 6, LOOKS.stone);
  // The leaves of the door, and the round window over both.
  const edge = ring(2.2, 0.83);
  const glass = ring(1.05, 0.9);
  for (let step = 0; step < round; step += 1) {
    yard.face([place(0, high, 0.83), edge[step], edge[step + 1]].reverse(), door);
    yard.face([place(0, high, 0.9), glass[step], glass[step + 1]].reverse(), look(paint.GLASS, "#d8c8a4", 3, { glow: 0.2 }));
  }
  yard.pipe(glass, 0.1, 5, LOOKS.copper);
  yard.bar(place(0, high - 2.1, 0.92), place(0, high + 2.1, 0.92), 0.14, 0.1, LOOKS.darkWood);
  for (const along of [-0.55, 0.55]) {
    yard.bar(place(along, high - 0.9, 0.93), place(along, high + 0.9, 0.93), 0.07, 0.05, LOOKS.darkWood);
  }
  yard.bar(place(-2.6, STREET + 0.14, 1.3), place(2.6, STREET + 0.14, 1.3), 1.2, 0.3, LOOKS.stone, 0.06);
  for (const along of [-4.3, 4.3]) {
    yard.bar(place(along, STREET, 0.9), place(along, STREET + 7, 0.9), 0.6, 0.7, LOOKS.darkConcrete, 0.08);
  }
}

// The stairs between streets and courts.
function buildStairs(town) {
  const list = [
    [[440, 418], STREET, [440, 470], COURT, 5], [[646, 404], STREET, [646, 470], COURT, 4], [[932, 420], STREET, [962, 500], COURT, 2.4],
    [[1290, 640], STREET, [1240, 622], COURT, 5], [[1090, 830], STREET, [1040, 826], COURT, 5], [[1590, 690], STREET, [1640, 680], MARKET, 4],
    [[1600, 540], STREET, [1666, 560], MARKET, 4], [[1440, 846], STREET, [1520, 800], MARKET, 4],
  ];
  for (const [from, low, to, high, wide] of list) {
    const first = planPlace(from[0], from[1]);
    const second = planPlace(to[0], to[1]);
    stairs(town, [first[0], low, first[1]], [second[0], high, second[1]], wide, LOOKS.concrete);
  }
}

/* ------------------------------------------------------------------ */
/* Courts, market and street                                            */
/* ------------------------------------------------------------------ */

// A stall with a table, goods, and a cloth roof on four posts.
function stall(town, at, ground, turn, cloth) {
  const { yard, random } = town;
  const cosine = Math.cos(turn);
  const sine = Math.sin(turn);
  // A place in the stall.
  function place(along, height, across) {
    return [at[0] + cosine * along - sine * across, ground + height, at[1] + sine * along + cosine * across];
  }
  for (const along of [-1.4, 1.4]) {
    yard.bar(place(along, 0, -0.9), place(along, 2.7, -0.9), 0.1, 0.1, LOOKS.wood);
    yard.bar(place(along, 0, 0.9), place(along, 2.3, 0.9), 0.1, 0.1, LOOKS.wood);
  }
  for (const [along, next] of [[-1.6, -0.5], [-0.5, 0.55], [0.55, 1.6]]) {
    const sag = 0.1 + 0.06 * random();
    yard.face([place(along, 2.3, 1.15), place(next, 2.3 - sag * 0.4, 1.15), place(next, 2.58 - sag, 0), place(along, 2.56, 0)], cloth);
    yard.face([place(along, 2.56, 0), place(next, 2.58 - sag, 0), place(next, 2.8, -1.1), place(along, 2.8, -1.1)], cloth);
    yard.face([place(along, 2, 1.17), place(next, 2.04, 1.17), place(next, 2.3 - sag * 0.4, 1.15), place(along, 2.3, 1.15)], cloth);
  }
  yard.bar(place(-1.35, 0.86, 0.3), place(1.35, 0.86, 0.3), 1, 0.1, LOOKS.wood, 0.02);
  yard.bar(place(-1.3, 0.42, 0.3), place(1.3, 0.42, 0.3), 0.86, 0.78, LOOKS.darkWood, 0.03);
  const goods = ["#d8772e", "#c23a3a", "#8fa04a", "#d9b24a", "#7a5fa8"];
  for (let box = 0; box < 5; box += 1) {
    const middle = place(-1.05 + box * 0.52, 0.92, 0.3);
    yard.box(middle, 0.44, 0.16, 0.6, turn, LOOKS.wood, 0.02);
    const colour = look(paint.PLASTER, goods[Math.floor(random() * goods.length)], 1);
    for (let fruit = 0; fruit < 2 + town.level * 2; fruit += 1) {
      const spot = place(-1.18 + box * 0.52 + (fruit % 2) * 0.2, 0, 0.1 + Math.floor(fruit / 2) * 0.2);
      yard.turned([spot[0], spot[2]], [[0.02, ground + 1.06], [0.1, ground + 1.1], [0.1, ground + 1.17], [0.02, ground + 1.23]], 6, colour);
    }
  }
}

// A wooden kiosk with a round roof and shutters, as it stands on the street by the
// market.
function kiosk(town, at, ground, turn) {
  const { yard } = town;
  const cosine = Math.cos(turn);
  const sine = Math.sin(turn);
  // A place in the kiosk.
  function place(along, height, across) {
    return [at[0] + cosine * along - sine * across, ground + height, at[1] + sine * along + cosine * across];
  }
  yard.box([at[0], ground, at[1]], 5, 1.1, 2.4, turn, LOOKS.copper, 0.07);
  yard.box([at[0], ground + 1.1, at[1]], 4.7, 0.1, 2.7, turn, LOOKS.wood, 0.02);
  for (const along of [-2.35, -0.8, 0.8, 2.35]) {
    for (const across of [-1.05, 1.05]) {
      yard.bar(place(along, 1.1, across), place(along, 2.5, across), 0.12, 0.12, LOOKS.wood);
    }
  }
  // Its closed side boards with an iron lattice in the middle, the same on both sides.
  yard.box([at[0], ground + 1.15, at[1]], 4.6, 1.4, 1.8, turn, LOOKS.darkWood, 0.03);
  for (const way of [1, -1]) {
    yard.picture([place(-2 * way, 1.25, 0.93 * way), place(2 * way, 1.25, 0.93 * way), place(2 * way, 2.4, 0.93 * way), place(-2 * way, 2.4, 0.93 * way)], look(paint.DOORS, "#e8d8c8", 1), paint.RIGHT_TOP);
  }
  const rows = 7;
  for (let row = 0; row < rows; row += 1) {
    const [first, second] = [row, row + 1].map((step) => {
      const angle = (step / rows) * Math.PI;
      return [Math.cos(angle) * 1.45, 2.45 + Math.sin(angle) * 0.85];
    });
    yard.face([place(-2.75, first[1], first[0]), place(-2.75, second[1], second[0]), place(2.75, second[1], second[0]), place(2.75, first[1], first[0])], look(paint.PLASTER, "#6f9a86", 3));
  }
  for (const along of [-2.75, 2.75]) {
    const hoop = [];
    for (let row = 0; row <= rows; row += 1) {
      const angle = (row / rows) * Math.PI;
      hoop.push(place(along, 2.45 + Math.sin(angle) * 0.85, Math.cos(angle) * 1.45));
    }
    yard.pipe(hoop, 0.08, 5, LOOKS.copper);
    for (let row = 1; row < rows - 1; row += 1) {
      yard.face([hoop[0], hoop[row], hoop[row + 1]], LOOKS.wood);
    }
  }
}

// The court with the old tree and its red lanterns, the fountain, benches, stalls.
function buildCourts(town) {
  const { yard, random } = town;
  const middle = [COURT_TREE.x, COURT_TREE.z];
  yard.turned(middle, [[COURT_TREE.radius + 0.4, COURT], [COURT_TREE.radius + 0.4, COURT + 0.5], [COURT_TREE.radius + 0.25, COURT + 0.62], [COURT_TREE.radius - 0.1, COURT + 0.62], [COURT_TREE.radius - 0.1, COURT + 0.4]], 20, LOOKS.stone);
  yard.turned(middle, [[COURT_TREE.radius, COURT + 0.42], [0.02, COURT + 0.6]], 14, LAWN);
  town.trees.push({ x: middle[0], y: COURT + 0.45, z: middle[1], tall: 9, kind: "court" });
  const shine = look(paint.PLASTER, "#c8283a", 1, { glow: 0.32 });
  const gold = look(paint.METAL, "#c79a48", 1);
  for (let lantern = 0; lantern < 9; lantern += 1) {
    const angle = lantern * 0.7;
    const away = 1.7 + (lantern % 3) * 1.1;
    const at = [middle[0] + Math.cos(angle) * away, middle[1] + Math.sin(angle) * away];
    const low = COURT + 3 + (lantern * 0.37) % 1.3;
    // Long ones of red cloth between two gilded rings, with a tassel below.
    yard.turned(at, [[0.02, low - 0.42], [0.07, low - 0.1], [0.05, low]], 5, shine);
    yard.turned(at, [[0.05, low], [0.2, low + 0.02], [0.2, low + 0.1], [0.15, low + 0.12]], 8, gold);
    yard.turned(at, [[0.15, low + 0.1], [0.18, low + 0.55], [0.15, low + 1]], 8, shine);
    yard.turned(at, [[0.15, low + 0.98], [0.23, low + 1.02], [0.21, low + 1.12], [0.03, low + 1.2]], 8, gold);
    yard.pipe([[at[0], low + 1.2, at[1]], [at[0], low + 2.4, at[1]]], 0.015 + 0.01 * (2 - town.level), 3, LOOKS.darkMetal);
  }
  // The fountain of the plaza by the garden (the round thing on the plan).
  const well = planPlace(1830, 812);
  yard.turned(well, [[1.9, MARKET], [1.9, MARKET + 0.5], [1.75, MARKET + 0.6], [1.5, MARKET + 0.6], [1.5, MARKET + 0.2], [0.4, MARKET + 0.2], [0.34, MARKET + 1.4], [0.9, MARKET + 1.55], [0.96, MARKET + 1.7], [0.2, MARKET + 1.62], [0.14, MARKET + 2.3], [0.02, MARKET + 2.4]], 16, LOOKS.stone);
  yard.turned(well, [[1.52, MARKET + 0.44], [0.36, MARKET + 0.44]], 16, look(paint.GLASS, "#5a6f9a", 6));
  const cloths = ["#a8443e", "#d6a050", "#4c8f8a", "#8c6cb0", "#c9c0b2"];
  for (const [across, down, ground, turn] of [[930, 556, COURT, 0.2], [1044, 598, COURT, 0], [1078, 562, COURT, 1.5], [1140, 622, COURT, 0.4], [870, 800, COURT, 1.5], [930, 640, COURT, 1.6], [310, 404, STREET, 0.3], [1380, 760, STREET, 0.6], [1750, 860, MARKET, 0.9], [920, 900, COURT, 1.2], [980, 930, COURT, 0]]) {
    if (across === 930 && down === 640) {
      continue;
    }
    stall(town, planPlace(across, down), ground, turn, look(paint.PLASTER, cloths[Math.floor(random() * 5)], 3));
  }
  kiosk(town, planPlace(1378, 336), STREET, 0.05);
  kiosk(town, planPlace(764, 356), STREET, 0.35);
  // Planters with low trees on the long court.
  for (const [across, down] of [[1010, 812], [700, 640], [1500, 700]]) {
    const at = planPlace(across, down);
    let ground = COURT;
    if (across > 1200) {
      ground = STREET;
    }
    const box = [[at[0] - 1.4, at[1] - 1.4], [at[0] + 1.4, at[1] - 1.4], [at[0] + 1.4, at[1] + 1.4], [at[0] - 1.4, at[1] + 1.4]];
    if (across === 1010) {
      yard.sides(box, ground, ground + 0.8, LOOKS.stone, 0.7);
      yard.level(box, ground + 0.76, LAWN);
      town.trees.push({ x: at[0], y: ground + 0.7, z: at[1], tall: 5.4, kind: "yellow" });
    }
  }
  for (const [across, down, ground, count] of [[1090, 540, COURT, 5], [420, 400, STREET, 5], [1430, 640, STREET, 5], [1180, 800, STREET, 4], [860, 830, COURT, 5], [1700, 940, MARKET, 5]]) {
    sandbags(town, planPlace(across, down), random() * 3, ground, count);
  }
  for (const [across, down, ground] of [[600, 560, COURT], [606, 552, COURT], [850, 470, STREET], [1330, 600, STREET], [1322, 606, STREET], [1190, 900, STREET], [1530, 780, MARKET], [1620, 780, MARKET], [1400, 440, STREET], [300, 380, STREET], [292, 388, STREET], [250, 396, STREET]]) {
    const at = planPlace(across, down);
    crate(town, [at[0], ground, at[1]], 0.7 + random() * 0.5, random() * 3);
  }
  for (const [across, down, ground] of [[700, 316, STREET], [560, 372, STREET], [900, 372, STREET], [1130, 320, STREET], [1330, 288, STREET], [1448, 480, STREET], [1420, 620, STREET], [1240, 830, STREET], [1130, 880, STREET], [760, 700, COURT], [1000, 760, COURT], [540, 590, COURT], [1700, 830, MARKET], [330, 340, STREET], [180, 420, STREET]]) {
    lampPost(town, planPlace(across, down), ground, 3.6);
  }
}

// The market lawn's two square piers with trees, and the footbridge from the raised
// lawn into the big house.
function buildMarket(town) {
  const { yard } = town;
  for (const [across, down] of [[1460, 208], [1530, 292], [1684, 362]]) {
    const at = planPlace(across, down);
    const box = [[at[0] - 1.5, at[1] - 1.5], [at[0] + 1.5, at[1] - 1.5], [at[0] + 1.5, at[1] + 1.5], [at[0] - 1.5, at[1] + 1.5]];
    yard.sides(box, BED, STREET + 1.3, LOOKS.concrete, 0.8);
    yard.level(box, STREET + 1.2, LAWN);
    for (const side of sidesOf(box)) {
      const place = onSide(side);
      yard.bar(place(-0.1, STREET + 1.32, -0.12), place(side.long + 0.1, STREET + 1.32, -0.12), 0.5, 0.26, LOOKS.stone, 0.06);
      ivyOn(town, side, 0.4, side.long - 0.4, STREET + 1.2, 1.6);
    }
    if (across < 1600) {
      town.trees.push({ x: at[0], y: STREET + 1.1, z: at[1], tall: 5.6, kind: "garden" });
    }
  }
  // The raised lawn's curved wall, and flowers on it.
  const lawn = LAWNS[2];
  yard.sides(lawn, STREET - 0.1, STREET + 1.6, LOOKS.concrete, 0.75);
  yard.level(lawn, STREET + 1.55, LAWN);
  for (const side of sidesOf(lawn)) {
    const place = onSide(side);
    yard.bar(place(-0.05, STREET + 1.62, -0.12), place(side.long + 0.05, STREET + 1.62, -0.12), 0.46, 0.2, LOOKS.stone, 0.05);
    for (let along = 0.6; along < side.long; along += 1) {
      town.ivy.push({ at: place(along, STREET + 1.95, -0.7), out: side.out, wide: 1.2, high: 0.9, kind: "flowers" });
    }
  }
  const from = planPlace(966, 306);
  const to = planPlace(1050, 356);
  const pieces = 7;
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const across = [-(to[1] - from[1]) / long, (to[0] - from[0]) / long];
  for (let piece = 0; piece < pieces; piece += 1) {
    const spots = [piece, piece + 1].map((step) => {
      const share = step / pieces;
      return [from[0] + (to[0] - from[0]) * share, STREET + 5.2 - 2 * Math.pow(share * 1.4 - 0.4, 2), from[1] + (to[1] - from[1]) * share];
    });
    yard.bar(spots[0], spots[1], 3.2, 0.42, LOOKS.concrete, 0.08);
    for (const side of [-1.5, 1.5]) {
      const rail = spots.map((spot) => { return [spot[0] + across[0] * side, spot[1] + 1.1, spot[2] + across[1] * side]; });
      yard.bar(rail[0], rail[1], 0.1, 0.1, LOOKS.darkMetal);
      yard.bar([rail[0][0], rail[0][1] - 1, rail[0][2]], rail[0], 0.07, 0.07, LOOKS.darkMetal);
      yard.bar([rail[0][0], rail[0][1] - 0.5, rail[0][2]], [rail[1][0], rail[1][1] - 0.5, rail[1][2]], 0.05, 0.05, LOOKS.darkMetal);
    }
  }
}

// Shops' cloth roofs where walls meet the street, for colour at eye height.
function buildStreetSide(town) {
  for (const [name, cloth] of [["block", "#a0463e"], ["blockSouth", "#6a8a84"], ["green", "#d8a450"], ["street", "#a0463e"]]) {
    for (const side of sidesOf(HOUSES[name])) {
      if (side.long > 8) {
        awning(town, side, side.long * 0.32, STREET + 3.3, 3.2, 1.4, look(paint.PLASTER, cloth, 3));
      }
    }
  }
}

// Builds the ground and all that stands on it.
export async function buildStreets(town, breathe) {
  for (const build of [buildGround, buildGarden, buildBounds, buildStairs, buildMoonGate, buildCourts, buildMarket, buildStreetSide]) {
    build(town);
    await breathe();
  }
}

// Explore: the Deverloper 03, the long rig behind the Stormvogel at the Sinking Docks: a
// dark riveted hull with a pointed prow in the west and a black lattice under its east
// end, and on it the red 03 tower, silos, a dish and the tall white block with the diamond.
//
// It is built straight, along x, and turned into its place. Its far side was never seen.

import { sidesOf, widened } from "./midtown-around-shapes.js";
import { DEVERLOPER_DECK, DEVERLOPER_RIG, PIPE_HEIGHT, plainBox, roundedBox } from "./sinking-docks-around-plan.js";
import { HIGH_SIGNS, LOOKS, LOW_SIGNS, MORE_SIGNS, RED_PAINT, WHITE_PAINT, band, canister, clutter, crate, crates, crossPipe, dish, house, ladder, leg, mast, pipeRun, radome, rail, railRound, stairs, tank, tinted, truss, walkway, wallSign } from "./sinking-docks-around-kit.js";
import { hullSign, loftHull, paintedWall, placedRig } from "./sinking-docks-around-frame.js";

const DECK = DEVERLOPER_DECK;
const FOOT = DECK - 9.6;
const WORN_PAINT = [0.42, 0.15, 0.15];
const RIVETS = tinted(LOOKS.dark, 1.5, 1.5, 1.5);
const STATIONS = [
  { x: -52, deck: DECK + 0.4, near: 1.4, far: -1.4, foot: DECK - 0.8, footNear: 1, footFar: -1 },
  { x: -29, deck: DECK, near: 14, far: -14, foot: FOOT, footNear: 9.6, footFar: -9.6 },
  { x: 40, deck: DECK, near: 14, far: -14, foot: FOOT, footNear: 9.6, footFar: -9.6 },
  { x: 56, deck: DECK, near: 9, far: -9, foot: DECK - 1.2, footNear: 8.6, footFar: -8.6 },
];
const LEGS = [[-20, -6], [-20, 6], [3, -6], [3, 6], [30, -6], [30, 6]];

// The hull with its names, the lattice under its overhang, rows of small things along it.
function buildHull(rig) {
  const { yard } = rig;
  const shape = loftHull(rig, STATIONS, {
    look: RIVETS,
    underAt(index) {
      if (index === 2) {
        return LOOKS.black;
      }
      return LOOKS.under;
    },
  });
  const pale = [0.66, 0.7, 0.6];
  hullSign(rig, shape, "near", -16, 9, DECK - 6.6, DECK - 3.8, HIGH_SIGNS.developer, pale);
  hullSign(rig, shape, "near", 19.4, 25.2, DECK - 6.8, DECK - 2.6, LOW_SIGNS.three, pale);
  hullSign(rig, shape, "far", 9, -15, DECK - 6.6, DECK - 3.8, HIGH_SIGNS.developer, pale);
  // The black lattice: long bars and cross bars a hand under the slope.
  const [low, high] = [STATIONS[2], STATIONS[3]];
  // The place on the slope at a share of its length and of its width.
  function onSlope(share, side) {
    const half = low.footNear + (high.footNear - low.footNear) * share;
    return [low.x + (high.x - low.x) * share, low.foot + (high.foot - low.foot) * share - 0.35, half * side];
  }
  const bars = [6, 12, 20][rig.level];
  for (let bar = 0; bar <= bars; bar += 1) {
    yard.bar(onSlope(bar / bars, -1), onSlope(bar / bars, 1), 0.2, 0.36, LOOKS.iron, 0.03);
  }
  const lines = [4, 7, 10][rig.level];
  for (let line = 0; line <= lines; line += 1) {
    yard.bar(onSlope(0, line / lines * 2 - 1), onSlope(1, line / lines * 2 - 1), 0.16, 0.24, LOOKS.iron, 0.02);
  }
  for (const [share, side] of [[0.24, 0.3], [0.42, -0.5], [0.46, -0.34], [0.7, 0.5], [0.8, -0.2]]) {
    const at = onSlope(share, side);
    rig.lamps.push({ at: [at[0], at[1] - 0.2, at[2]], colour: "#7fa8ff", size: 0.32, blink: 0 });
  }
  // Air pipes, a ledge and rivets along the near side.
  for (const height of [DECK - 1.3, DECK - 8.6]) {
    const z = shape.nearAt(0, height) + 0.16;
    yard.bar([-28, height, z], [39, height, z], 0.3, 0.26, LOOKS.steel, 0.05);
  }
  if (rig.level > 0) {
    for (let x = -26; x <= 39; x += [3, 1.5, 0.9][rig.level]) {
      for (const height of [DECK - 2, DECK - 7.4]) {
        yard.box([x, height, shape.nearAt(x, height) + 0.08], 0.16, 0.16, 0.12, 0, LOOKS.steel);
      }
    }
  }
  pipeRun(rig, [[13, DECK - 7.8, shape.nearAt(13, DECK - 7.8) + 0.3], [13, DECK - 7.8, shape.nearAt(13, DECK - 7.8) + 0.8], [11.6, FOOT - 0.6, 8]], 0.24, LOOKS.steel);
  for (const [x, look] of [[8.4, tinted(LOOKS.cyanSteel, 0.8, 1, 0.8)], [9.6, LOOKS.cream]]) {
    const [bottom, top] = [DECK - 8, DECK - 7.4];
    yard.face([[x, bottom, shape.nearAt(x, bottom) + 0.12], [x + 0.6, bottom, shape.nearAt(x, bottom) + 0.12], [x + 0.6, top, shape.nearAt(x, top) + 0.12], [x, top, shape.nearAt(x, top) + 0.12]], look);
  }
  railRound(rig, widened(shape.outline, -0.4), DECK, LOOKS.steel);
}

// The red tower with the big 03, its white other half, and the green vent boxes round it.
function buildNumberTower(rig) {
  const { yard } = rig;
  const top = DECK + 20;
  const white = roundedBox(-38, -8.4, -20.4, 8.4, 2.2, rig.level + 2);
  house(rig, white, DECK, top - 0.8, 0.5, LOOKS.white, { rim: LOOKS.steel });
  band(rig, white, DECK + 0.02, DECK + 1.5, DECK, top - 0.8, 0.5, LOOKS.skirt, 0.05);
  // Red skin round its west end, whose edge bends as it goes up.
  const west = roundedBox(-38.5, -8.9, -27, 8.9, 2.4, rig.level + 2);
  house(rig, west, DECK, top, 0.5, LOOKS.crimson, { rim: LOOKS.iron, roof: LOOKS.dark });
  const south = { side: "s", at: 8.9, foot: DECK, top, lean: 0.5 };
  wallSign(rig, south, -36, -30.4, DECK + 9.4, DECK + 13.8, LOW_SIGNS.three, WHITE_PAINT);
  wallSign(rig, { side: "w", at: -38.5, foot: DECK, top, lean: 0.5 }, -3.2, 3.2, DECK + 8.8, DECK + 14, LOW_SIGNS.three, WHITE_PAINT);
  wallSign(rig, { side: "s", at: 8.4, foot: DECK, top: top - 0.8, lean: 0.5 }, -26, -22, DECK + 2.6, DECK + 7.4, LOW_SIGNS.letter, RED_PAINT);
  const plates = [6, 10, 14][rig.level];
  paintedWall(rig, (share, up) => { return [-27.2 + 3 * share, DECK + 1.6 + (top - DECK - 3) * up, 8.5 - 0.5 * up]; }, [(up) => { return 0.5 + 0.4 * Math.sin(up * 6.4); }], [LOOKS.crimson, LOOKS.white], plates);
  for (const height of [DECK + 6.4, DECK + 13.4]) {
    band(rig, white, height, height + 0.2, DECK, top - 0.8, 0.5, LOOKS.steel, 0.12);
  }
  // Grey vent boxes and pipes on its south side.
  for (const [x, y, size] of [[-25.4, 11.4, 1.5], [-22.4, 11, 1.9], [-22.6, 14.8, 1.3]]) {
    yard.box([x, DECK + y, 8.6], size * 1.5, size, 1, 0, tinted(LOOKS.dull, 0.6, 0.8, 0.74), 0.12);
    yard.box([x, DECK + y + 0.2, 9.14], size * 1.1, size * 0.6, 0.12, 0, LOOKS.iron);
  }
  pipeRun(rig, [[-20, top - 2, 7], [-19.4, DECK + 8, 8], [-19.4, DECK, 8]], 0.6, LOOKS.dull);
  mast(rig, -34, -3, top, 12, 1.4, 7);
  mast(rig, -29.8, 3, top, 9, 1.2, 6);
  mast(rig, -24, -4, top - 0.8, 7, 1, 4);
  clutter(rig, [-36, -6, -23, 5], top - 0.4, 9);
  railRound(rig, widened(white, -0.8), top - 0.8, LOOKS.steel, (x) => { return x < -27; });
  ladder(rig, -20, -3, DECK, top, [1, 0]);
}

// Five tall grey silos in a row with galleries round their heads, a low red house and the
// big dish before them.
function buildSilos(rig) {
  const { yard } = rig;
  for (let index = 0; index < 5; index += 1) {
    const x = -17.8 + index * 3.9;
    const z = -6.4 + (index % 2) * 3.4;
    const tall = 28.6 + (index % 3) * 0.9;
    tank(rig, x, z, DECK, DECK + tall, 2, LOOKS.dull, { foot: tinted(LOOKS.dull, 0.66, 0.7, 0.68), legs: 1 });
    yard.turned([x, z], [[2, DECK + tall - 1.9], [2.5, DECK + tall - 1.8], [2.5, DECK + tall - 1.5], [2, DECK + tall - 1.4]], [10, 16, 20][rig.level], LOOKS.iron);
    // The cowl on top stands on little posts.
    yard.turned([x, z], [[1.3, DECK + tall], [1.3, DECK + tall + 1.4], [1.9, DECK + tall + 1.5], [1.9, DECK + tall + 1.9], [0.1, DECK + tall + 2.4]], 12, LOOKS.steel);
    ladder(rig, x, z + 2.2, DECK + 1, DECK + tall + 1, [0, 1]);
  }
  walkway(rig, [-18.4, DECK + 13, 0.8], [0.6, DECK + 13, 0.8], 1.6, true);
  house(rig, plainBox(-16, 3.4, -0.6, 11), DECK, DECK + 5.6, 0.6, LOOKS.crimson, { rim: LOOKS.iron, roof: LOOKS.dark });
  wallSign(rig, { side: "s", at: 11, foot: DECK, top: DECK + 5.6, lean: 0.6 }, -13, -7, DECK + 3.4, DECK + 4.6, MORE_SIGNS.safety, [0.74, 0.62, 0.34]);
  band(rig, plainBox(-16, 3.4, -0.6, 11), DECK + 0.3, DECK + 2.6, DECK, DECK + 5.6, 0.6, LOOKS.white, 0.05);
  yard.turned([-6, 7], [[1.9, DECK + 5.6], [1.6, DECK + 7.6], [1, DECK + 8]], 16, LOOKS.steel);
  dish(rig, [-6, DECK + 13, 7.4], 7, 2.1, 0.62);
    crate(rig, -17.6, DECK, 10, 2.2, 1.6, 1.8, 0.2, [0.6, 0.9, 0.8]);
  canister(rig, -15, DECK, 12, 0.4, 1.6, 0.4, LOOKS.orange);
}

/* ------------------------------------------------------------------ */
/* The white block                                                      */
/* ------------------------------------------------------------------ */

const BLOCK = { fromX: 1.4, toX: 38.4, fromZ: -10.6, toZ: 11, foot: DECK, top: DECK + 37 };

// The great white block, which towers over all the other houses: a red stripe over its
// foot, the diamond left of the scaffold, the name above it, black slots at its corners.
function buildBlock(rig) {
  const { yard } = rig;
  const { fromX, toX, fromZ, toZ, foot, top } = BLOCK;
  const lean = 0.9;
  const outline = roundedBox(fromX, fromZ, toX, toZ, 1.8, rig.level + 1);
  house(rig, outline, foot, top, lean, tinted(LOOKS.white, 1.3, 1.34, 1.3), { rim: LOOKS.steel });
  band(rig, outline, foot + 2, foot + 3.6, foot, top, lean, tinted(LOOKS.redSteel, 1.1, 1.2, 1), 0.05);
  for (const height of [foot + 9.4, foot + 16, foot + 23, foot + 30.4]) {
    band(rig, outline, height, height + 0.24, foot, top, lean, LOOKS.steel, 0.1);
  }
  const south = { side: "s", at: toZ, foot, top, lean };
  wallSign(rig, south, 7, 20.4, foot + 16.6, foot + 30, LOW_SIGNS.diamond, WORN_PAINT);
  wallSign(rig, south, 5.4, 25, foot + 31, foot + 35.2, HIGH_SIGNS.developer, WORN_PAINT);
  wallSign(rig, { side: "w", at: fromX, foot, top, lean }, -8, 8, foot + 30.9, foot + 34.4, HIGH_SIGNS.developer, WORN_PAINT);
  wallSign(rig, { side: "n", at: fromZ, foot, top, lean }, 30, 10, foot + 30.9, foot + 34.9, HIGH_SIGNS.developer, WORN_PAINT);
  // How far in the walls lie at a height.
  function backAt(height) {
    return lean * (height - foot) / (top - foot);
  }
  // Upright seams between the plates of its front.
  if (rig.level > 0) {
    for (let x = fromX + 3.1; x < toX - 2; x += 3.1) {
      yard.bar([x, foot + 0.2, toZ + 0.02], [x, top - 0.6, toZ - lean + 0.04], 0.12, 0.1, LOOKS.steel);
    }
  }
  // Black slots, three over each other, that bend round the corners.
  for (const first of [foot + 29.4, foot + 20.6, foot + 13.8]) {
    for (let slot = 0; slot < 3; slot += 1) {
      const height = first - slot * 1.15;
      const back = backAt(height);
      for (const [x, wide] of [[fromX + 2.6, 2.6], [toX - 2.8, 3]]) {
        yard.box([x, height, toZ - back], wide, 0.5, 0.26, 0, LOOKS.black);
        yard.box([x, height + 0.54, toZ - back], wide + 0.1, 0.1, 0.4, 0, LOOKS.steel);
      }
      yard.box([toX - back, height, toZ - 3.4], 0.26, 0.5, 3, 0, LOOKS.black);
      yard.box([fromX + back, height, toZ - 3.4], 0.26, 0.5, 3, 0, LOOKS.black);
    }
  }
  // The scaffold up its front: posts, floors of mesh, cross bars, a cable duct.
  const [left, right] = [27.6, 32.6];
  for (const x of [left, right]) {
    for (const z of [toZ + 0.5, toZ + 2.3]) {
      yard.bar([x, foot, z], [x, top - 5, z], 0.24, 0.24, LOOKS.steel, 0.03);
    }
  }
  const floors = 9;
  const rise = 3.5;
  for (let floor = 0; floor < floors; floor += 1) {
    const height = foot + 2.8 + floor * rise;
    walkway(rig, [left, height, toZ + 1.4], [right, height, toZ + 1.4], 1.7, false);
    rail(rig, [[left, height, toZ + 2.3], [right, height, toZ + 2.3]], LOOKS.steel, 1);
    if (floor < floors - 1) {
      let ends = [left, right];
      if (floor % 2 === 1) {
        ends = [right, left];
      }
      yard.bar([ends[0], height, toZ + 2.3], [ends[1], height + rise, toZ + 2.3], 0.15, 0.15, LOOKS.steel);
      yard.bar([ends[1], height, toZ + 0.5], [ends[0], height + rise, toZ + 0.5], 0.15, 0.15, LOOKS.steel);
    }
  }
  for (const [x, radius, look] of [[33.6, 0.4, LOOKS.steel], [34.8, 0.24, LOOKS.rust], [26.6, 0.2, LOOKS.steel]]) {
    pipeRun(rig, [[x, foot, toZ + 0.5], [x, top - 1.2, toZ - 0.2]], radius, look);
  }
  // Small boxes, handles and pipes on the plates.
  for (const [x, y] of [[8.4, 11.4], [11, 6], [22.6, 12], [23, 6.4], [36.6, 17], [7, 5]]) {
    yard.box([x, foot + y, toZ - backAt(foot + y) + 0.18], 0.8, 1.2, 0.5, 0, LOOKS.dull, 0.06);
  }
  pipeRun(rig, [[6, foot + 8, toZ + 0.2], [26, foot + 8, toZ + 0.2]], 0.18, LOOKS.steel);
  // The white boxes with a red stripe that run along the rim of the deck beside it.
  yard.box([20, DECK, 13], 26, 1.7, 1.4, 0, LOOKS.white, 0.1);
  yard.box([20, DECK + 0.6, 13.02], 26.04, 0.34, 1.44, 0, tinted(LOOKS.redSteel, 1.1, 1.2, 1));
  pipeRun(rig, [[7, DECK + 2.1, 12.8], [27, DECK + 2.1, 12.8]], 0.3, LOOKS.dull);

  // The roof stands out on a deep truss all round.
  const crown = plainBox(fromX - 1.6, fromZ - 1.6, toX + 1.6, toZ + 1.6);
  const roof = top + 1.9;
  yard.level(crown, roof, LOOKS.deck);
  yard.level(crown, roof - 0.3, LOOKS.under, true);
  yard.sides(crown, roof - 0.3, roof, LOOKS.steel);
  rig.shade.push({ outline: crown, top: roof });
  for (const side of sidesOf(widened(crown, -0.15))) {
    truss(rig, [side.from[0], roof - 0.35, side.from[1]], [side.to[0], roof - 0.35, side.to[1]], 1.7, LOOKS.steel, 2.4);
  }
  clutter(rig, [fromX + 3, fromZ + 3, toX - 3, toZ - 3], roof, 13);
  mast(rig, fromX + 6, fromZ + 5, roof, 15, 1.7, 7);
  mast(rig, toX - 9, toZ - 6, roof, 13, 1.6, 7);
  radome(rig, toX - 7, roof, fromZ + 5, 2.3);
  // Its big dish on the roof's left corner, as one sees it from the bridge.
  yard.turned([9, 6], [[1.1, roof], [0.8, roof + 3]], 10, LOOKS.steel);
  dish(rig, [8.6, roof + 4.4, 6.4], 4.4, -2.2, 0.6);
  railRound(rig, crown, roof, LOOKS.steel);
  // Stairs from the deck to the scaffold.
  stairs(rig, [37.4, DECK, 12.6], [32.8, DECK + 2.8, 12.4], 1.1);
  crates(rig, 45, DECK, 1, 7, 4);
  tank(rig, 44, -5.4, DECK, DECK + 6, 1.6, LOOKS.teal);
}

// Legs that open into arches under the hull, pipes from leg to leg with loose gratings on
// them, red light girders and a few warm lamps.
function buildUnderside(rig) {
  const { yard } = rig;
  for (const [x, z] of LEGS) {
    leg(rig, x, z, FOOT + 0.3, 2.8, { flare: 2.2 });
  }
  crossPipe(rig, LEGS[0], LEGS[2], PIPE_HEIGHT, 1.1, true);
  crossPipe(rig, LEGS[1], LEGS[3], PIPE_HEIGHT, 1.1, true);
  crossPipe(rig, LEGS[2], LEGS[4], PIPE_HEIGHT + 0.2, 1.1, true);
  crossPipe(rig, LEGS[3], LEGS[5], PIPE_HEIGHT, 1.1, true);
  crossPipe(rig, LEGS[0], LEGS[1], PIPE_HEIGHT, 1.1, false);
  crossPipe(rig, LEGS[4], LEGS[5], PIPE_HEIGHT, 1.1, false);
  for (const z of [-2.6, 2.6]) {
    truss(rig, [-27, FOOT - 0.4, z], [32, FOOT - 0.4, z], 1.3, tinted(LOOKS.redSteel, 1.1, 1, 1), 2.6);
  }
  for (const [x, z] of [[-12, 0], [13, 1], [31, -2]]) {
    yard.pipe([[x, FOOT, z], [x, FOOT - 1.4, z]], [0.14, 0.4], 8, LOOKS.iron, true);
    rig.lamps.push({ at: [x, FOOT - 1.6, z], colour: "#ffd890", size: 1.1, blink: 0 });
    rig.pools.push({ x, z, size: 11, light: 0.55 });
  }
  pipeRun(rig, [[-26, FOOT - 0.8, 0], [31, FOOT - 0.8, 0]], 0.5, tinted(LOOKS.redSteel, 0.8, 1, 1));
  // Loose gratings that lead from pipe to pipe.
  const high = PIPE_HEIGHT + 1.4;
  for (const [from, to] of [[[-8, high, 5.6], [-8.4, high + 0.1, 0]], [[-8.4, high + 0.12, 0], [-7.8, high, -5.4]], [[15, high, 5.6], [15.4, high + 0.1, -0.2]], [[15.4, high + 0.12, -0.2], [14.8, high + 0.2, -5.4]]]) {
    walkway(rig, from, to, 2.3, false);
  }
  // An old ladder up to a hatch.
  ladder(rig, 9, 7.6, PIPE_HEIGHT + 1.3, FOOT - 0.1, [0, 1]);
}

export async function buildDeverloper(base, breathe) {
  base.yard.within("deverloper");
  base.cut.within("deverloper");
  const rig = placedRig(base, DEVERLOPER_RIG);
  base.yard.shiftBy(0.39);
  buildHull(rig);
  buildUnderside(rig);
  await breathe();
  buildNumberTower(rig);
  buildSilos(rig);
  await breathe();
  base.yard.shiftBy(0.73);
  buildBlock(rig);
  base.yard.shiftBy(0);
  base.yard.within(null);
  base.cut.within(null);
  await breathe();
}

// Explore: what people built in the garden of the Landing (see
// the-landing-around.js): the two Guardians on their pillars, the bridge with
// the star tiles, the pergola, the copper balls, the mound with its steps, the
// stalls, planters and the fountain, and the round tree platform over the gorge.

import { LEAVES, TILES } from "./the-landing-around-paint.js";
import { BRIDGE, DRUM, FOUNTAIN, HOUSE, MOUND, PERGOLA, PILLARS, TREE_DECK, eastCliffAt, heightAt } from "./the-landing-around-plan.js";
import { addBlossom, addBush, addCurtain, addPine, addSpriteCard, addTrunk, addTuft, addWallIvy } from "./the-landing-around-plants.js";
import { KIND, addArch, addBlock, addBoulder, addGrid, addStem, addTurned, addUprightSheet, curve, makeFrame, vary } from "./the-landing-around-shapes.js";

const CONCRETE = { colour: [122, 125, 119], kind: KIND.concrete, moss: 0.4 };
const PALE = { colour: [176, 174, 160], kind: KIND.concrete, moss: 0.3 };
const STATUE = { colour: [142, 146, 134], kind: KIND.concrete, moss: 0.52 };
const COPPER = { colour: [172, 90, 62], kind: KIND.copper, moss: 0.12 };
const WOOD = { colour: [150, 98, 60], kind: KIND.wood, moss: 0.22 };
const IRON = { colour: [104, 126, 112], kind: KIND.metal, moss: 0.2 };
const DARK_METAL = { colour: [118, 120, 116], kind: KIND.metal, moss: 0.25 };
const PLAIN = { colour: [206, 206, 206], kind: 0, moss: 0.3 };
const CLEAN = { colour: [206, 206, 206], kind: 0, moss: 0 };
const BLUE_RIM = { colour: [58, 124, 158], kind: KIND.plaster, moss: 0.2 };

/* ------------------------------------------------------------------ */
/* Small things that stand in many places                               */
/* ------------------------------------------------------------------ */

// A string of small flags between two places, sagging by `sag` metres.
export function addBunting(builder, sector, from, to, sag) {
  const heap = builder.solid(sector);
  const { random } = builder;
  const long = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  const flags = Math.max(4, Math.round((long / 0.62) * builder.share(1, 0.8, 0.45)));
  const side = [(to[2] - from[2]) / long, 0, -(to[0] - from[0]) / long];
  // A place on the string.
  function at(share) {
    return [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share - sag * 4 * share * (1 - share), from[2] + (to[2] - from[2]) * share];
  }
  const colours = [[44, 142, 122], [206, 52, 50], [58, 160, 138], [186, 196, 184], [198, 44, 46]];
  const string = [];
  for (let step = 0; step <= 14; step += 1) {
    const place = at(step / 14);
    string.push([place[0], place[1], place[2], 0.018]);
  }
  addStem(heap, string, 3, { colour: [90, 84, 78], kind: KIND.cloth, sway: 0.5 }, 0);
  for (let flag = 0; flag < flags; flag += 1) {
    if (random() < 0.08) {
      continue;
    }
    const first = at((flag + 0.15) / flags);
    const second = at((flag + 0.85) / flags);
    const blow = 0.1 + 0.3 * random();
    const deep = 0.34 + 0.14 * random();
    const look = { colour: vary(colours[flag % 5], random, 0.16), kind: KIND.cloth, sway: 0.5 };
    addGrid(heap, 1, 1, (across, along) => {
      const top = first.map((part, axis) => { return part + (second[axis] - part) * across; });
      const down = 1 - along;
      return [top[0] + side[0] * blow * down, top[1] - deep * down * (1 - 0.18 * across), top[2] + side[2] * blow * down];
    }, look);
  }
}

// A copper ball; with `stand` it rests on a fluted foot in a round basin.
export function addBall(builder, sector, place, radius, stand) {
  const heap = builder.solid(sector);
  const steps = builder.count(18, 0.75, 0.5);
  const frame = makeFrame(place[0], place[1], place[2], radius * 7);
  let foot = -0.12;
  if (stand > 0) {
    addTurned(heap, frame, [[radius * 0.95, -0.4], [radius * 0.9, 0.16], [radius * 0.56, 0.3], [radius * 0.42, stand * 0.5], [radius * 0.5, stand * 0.82], [radius * 0.78, stand], [0, stand + 0.02]], steps, PALE);
    foot = stand - 0.1;
  }
  const profile = [];
  const rows = Math.ceil(steps * 0.6);
  for (let row = 0; row <= rows; row += 1) {
    const angle = (row / rows) * Math.PI;
    profile.push([Math.sin(angle) * radius, foot + radius - Math.cos(angle) * radius]);
  }
  addTurned(heap, frame, profile, steps, COPPER);
}

// A planter box of concrete with green in it. `size` is [wide, tall, deep].
export function addPlanter(builder, sector, place, size, turn, cell, options = {}) {
  const heap = builder.solid(sector);
  const frame = makeFrame(place[0], place[1], place[2], turn);
  const [wide, tall, deep] = size;
  addBlock(heap, frame, [-wide / 2, -0.5, -deep / 2], [wide / 2, tall - 0.2, deep / 2], CONCRETE, { chip: 0.07, cell: 1.2 });
  addBlock(heap, frame, [-wide / 2 - 0.09, tall - 0.24, -deep / 2 - 0.09], [wide / 2 + 0.09, tall, deep / 2 + 0.09], PALE, { chip: 0.06, cell: 1.2 });
  const { bushes = Math.max(1, Math.round((wide * deep) / 1.6)) } = options;
  for (let bush = 0; bush < bushes; bush += 1) {
    const share = (bush + 0.5) / bushes - 0.5;
    addBush(builder, sector, frame.at(share * wide * 0.9, tall - 0.1, (builder.random() - 0.5) * deep * 0.4), Math.min(1.1, Math.max(0.5, Math.min(wide, deep) * 0.55)), cell, { cards: 10 });
  }
  addCurtain(builder, sector, frame.at(-wide / 2, tall + 0.05, deep / 2 + 0.1), frame.at(wide / 2, tall + 0.05, deep / 2 + 0.1), tall * 0.8, frame.way(0, 0, 1), { share: 0.55, wide: 1.1 });
  addCurtain(builder, sector, frame.at(wide / 2 + 0.1, tall + 0.05, deep / 2), frame.at(wide / 2 + 0.1, tall + 0.05, -deep / 2), tall * 0.7, frame.way(1, 0, 0), { share: 0.5, wide: 1.1 });
}

// An iron railing between two places, with a hand rail and posts.
export function addRailing(builder, sector, from, to, tall = 1.1, look = IRON) {
  addUprightSheet(builder.tile(sector), from, to, 0, tall, TILES.railing, 1.5, PLAIN);
  const heap = builder.solid(sector);
  addStem(heap, [[from[0], from[1] + tall, from[2], 0.055], [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2 + tall - 0.03, (from[2] + to[2]) / 2, 0.055], [to[0], to[1] + tall, to[2], 0.055]], 5, look, 0.1);
}

/* ------------------------------------------------------------------ */
/* The Guardians on the pillars                                         */
/* ------------------------------------------------------------------ */

// A stone Guardian in a long robe who leans on a sword. `turn` is where they
// look, `size` their height in metres.
function addGuardian(builder, place, turn, size) {
  const heap = builder.solid("pond");
  const unit = size / 4.6;
  const base = makeFrame(place[0], place[1], place[2], turn);
  const steps = builder.count(16, 0.8, 0.6);
  // Round parts, squashed front to back.
  function turned(across, up, out, profile, squash, look, options) {
    addTurned(heap, base.inner(across * unit, up * unit, out * unit), profile.map((row) => { return [row[0] * unit, row[1] * unit]; }), steps, look, { squash, rough: 0.12, ...options });
  }
  function limb(points) {
    addStem(heap, points.map(([across, up, out, radius]) => {
      const at = base.at(across * unit, up * unit, out * unit);
      return [at[0], at[1], at[2], radius * unit];
    }), Math.max(6, steps - 6), STATUE, 0.18);
  }
  addBlock(heap, base, [-0.9 * unit, -0.1, -0.75 * unit], [0.9 * unit, 0.24 * unit, 0.75 * unit], CONCRETE, { chip: 0.06, cell: 0.8 });
  // Boots, legs and the long coat that hangs open before them.
  limb([[-0.3, 0.2, 0.24, 0.15], [-0.28, 0.42, 0.06, 0.14], [-0.24, 1.1, 0.08, 0.16], [-0.17, 2, 0.02, 0.22]]);
  limb([[0.34, 0.2, 0.16, 0.15], [0.3, 0.42, 0.02, 0.14], [0.25, 1.1, 0.06, 0.16], [0.17, 2, 0.02, 0.22]]);
  turned(0, 0.2, -0.06, [[0.66, 0.12], [0.61, 0.5], [0.5, 1.1], [0.4, 1.75], [0.35, 2.05], [0, 2.08]], 0.7, STATUE, { folds: 0.09, from: 0.55, to: Math.PI * 2 - 0.55 });
  turned(0, 0.2, -0.05, [[0.5, 0.16], [0.44, 0.9], [0.34, 1.9]], 0.7, STATUE, { folds: 0.06, from: 0.5, to: Math.PI * 2 - 0.5 });
  // Waist, chest and the slope of the shoulders, with a mantle over them.
  turned(0, 1.8, 0, [[0, 0], [0.34, 0.02], [0.37, 0.16], [0.32, 0.4], [0.37, 0.7], [0.47, 1.02], [0.5, 1.2], [0.4, 1.4], [0.2, 1.52], [0, 1.54]], 0.62, STATUE, {});
  turned(0, 2.06, 0, [[0.37, 0], [0.41, 0.03], [0.41, 0.12], [0.37, 0.15]], 0.66, STATUE, {});
  turned(0, 2.62, -0.02, [[0.64, 0], [0.62, 0.22], [0.52, 0.42], [0.34, 0.62], [0.2, 0.76]], 0.68, STATUE, { folds: 0.05 });
  for (const side of [-1, 1]) {
    limb([[side * 0.5, 3.02, 0, 0.15], [side * 0.62, 2.72, 0.02, 0.165], [side * 0.64, 2.3, 0.12, 0.13], [side * 0.44, 2.06, 0.42, 0.115], [side * 0.1, 2.12, 0.62, 0.085]]);
  }
  // The hood, open to the front, and the face plate in it.
  turned(0, 3.24, -0.01, [[0.2, 0], [0.235, 0.12], [0.25, 0.32], [0.235, 0.5], [0.16, 0.66], [0, 0.73]], 1.15, STATUE, {});
  addBlock(heap, base, [-0.13 * unit, 3.36 * unit, 0.12 * unit], [0.13 * unit, 3.78 * unit, 0.33 * unit], STATUE, { chip: 0.06, cell: 0.3, rough: 0 });
  // The great sword before them, its point between their feet.
  addBlock(heap, base, [-0.1 * unit, 0.2 * unit, 0.57 * unit], [0.1 * unit, 1.86 * unit, 0.67 * unit], STATUE, { chip: 0.02, cell: 0.8 });
  addBlock(heap, base, [-0.36 * unit, 1.82 * unit, 0.55 * unit], [0.36 * unit, 1.94 * unit, 0.69 * unit], STATUE, { chip: 0.03, cell: 0.8 });
  limb([[0, 1.9, 0.62, 0.05], [0, 2.2, 0.62, 0.055], [0, 2.32, 0.62, 0.08]]);
  // What has grown on them.
  addBush(builder, "pond", base.at(0.5 * unit, 0.1, -0.5 * unit), 0.5, LEAVES.clump, { cards: 8 });
  addCurtain(builder, "pond", base.at(-0.5 * unit, 3.1 * unit, 0.3 * unit), base.at(0.4 * unit, 2.7 * unit, 0.4 * unit), 1.7 * unit, base.way(0, 0, 1), { share: 0.9, wide: 0.7 });
  addCurtain(builder, "pond", base.at(0.5 * unit, 3 * unit, -0.35 * unit), base.at(-0.4 * unit, 2.9 * unit, -0.4 * unit), 1.4 * unit, base.way(0, 0, -1), { share: 0.7, wide: 0.7 });
}

// A long banner before a face of a pillar, bowed by the wind. `face` has the wall
// at its z 0.
function addBanner(builder, face, across, top, wide, long) {
  const cell = TILES.banner;
  addGrid(builder.tile("pond"), 2, 8, (shareX, shareY) => {
    const down = 1 - shareY;
    return face.at(across + (shareX - 0.5) * wide, top - long * down, 0.1 + 0.28 * Math.sin(down * 3.4) * down);
  }, (shareX, shareY) => { return { colour: [216, 216, 216], kind: 0, sway: 0.7 * (1 - shareY) }; }, [cell[0], cell[3], cell[2], cell[1]]);
}

// Both pillars with their Guardians, and the low wall before the first.
function addPillars(builder) {
  const heap = builder.solid("pond");
  PILLARS.forEach((pillar, number) => {
    const frame = makeFrame(pillar.x, 0, pillar.z, pillar.turn);
    const half = pillar.wide / 2;
    builder.floor("pond", () => {
      addBlock(heap, frame, [-half, -1, -half], [half, pillar.top - 0.35, half], { ...CONCRETE, moss: 0.66 }, { rough: 0.05, chip: 0.14, cell: 0.8 });
      addBlock(heap, frame, [-half - 0.1, pillar.top - 0.4, -half - 0.1], [half + 0.1, pillar.top - 0.12, half + 0.1], BLUE_RIM, { rough: 0.02, chip: 0.06, cell: 1.2 });
      addBlock(heap, frame, [-half + 0.1, pillar.top - 0.2, -half + 0.1], [half - 0.1, pillar.top, half - 0.1], CONCRETE, { rough: 0.02, chip: 0.05, cell: 1.2 });
    });
    addGuardian(builder, frame.at(0, pillar.top, 0), pillar.turn - 2.5 + number * 0.5, 4.5);
    addBanner(builder, frame.inner(half + 0.05, 0, 0, Math.PI / 2), -0.1, pillar.top - 0.3, 1.5, 5.4);
    if (number === 0) {
      addBanner(builder, frame.inner(-half - 0.05, 0, 0, -Math.PI / 2), 0.1, pillar.top - 0.3, 1.6, 5.2);
    } else {
      addBanner(builder, frame.inner(0, 0, -half - 0.05, Math.PI), 0.1, pillar.top - 0.3, 1.6, 5.2);
    }
    addCurtain(builder, "pond", frame.at(half, pillar.top, half), frame.at(half - 1.4, pillar.top, half), 2.6, frame.way(0, 0, 1), { share: 0.9, wide: 0.9 });
    addCurtain(builder, "pond", frame.at(-half, pillar.top, 0.9), frame.at(-half, pillar.top, half), 2.4, frame.way(-1, 0, 0), { share: 0.7, wide: 0.9 });
    addCurtain(builder, "pond", frame.at(half, pillar.top, -half), frame.at(half, pillar.top, -0.8), 2.6, frame.way(1, 0, 0), { share: 0.8, wide: 0.9 });
    addWallIvy(builder, "pond", frame, [-half, 0.4], [half, 4.6], half, 0.3);
    addWallIvy(builder, "pond", makeFrame(pillar.x, 0, pillar.z, pillar.turn - Math.PI / 2), [-half, 0.4], [half, 5], half, 0.45);
  });
  // The low concrete wall that stands before the first.
  const slab = makeFrame(3.35, 0, -21.6, -0.16);
  builder.floor("pond", () => {
    addBlock(heap, slab, [-1.35, -0.8, -0.35], [1.35, 6.9, 0.35], CONCRETE, { rough: 0.05, chip: 0.1, cell: 1.5 });
    addBlock(heap, slab.inner(1.3, 0, -0.2, -0.75), [0, -0.8, -0.3], [2.2, 5.6, 0.3], { ...CONCRETE, moss: 0.7 }, { rough: 0.04, chip: 0.06, cell: 0.9 });
  });
  addCurtain(builder, "pond", slab.at(1.3, 6.9, 0.4), slab.at(0.1, 6.95, 0.4), 1.6, slab.way(0, 0, 1), { share: 0.7, wide: 0.8 });
}

/* ------------------------------------------------------------------ */
/* The bridge, and the back of the drum                                 */
/* ------------------------------------------------------------------ */

// The arch over the channel, ringed with star tiles, with a wall on each side.
function addBridge(builder) {
  const heap = builder.solid("pond");
  const frame = makeFrame(BRIDGE.x, 0, BRIDGE.z, BRIDGE.turn);
  const { radius } = BRIDGE;
  const spring = 0.75;
  const deck = spring + radius + 0.75;
  const deep = 3.9;
  addArch(heap, frame.inner(0, -1.3, 0), { half: radius, spring: spring + 1.3, wide: 5.6, tall: deck + 1.3, deep, steps: builder.count(14, 0.8, 0.6), look: CONCRETE, rimLook: PALE, rough: 0.05 });
  builder.floor("pond", () => {
    addBlock(heap, frame, [-7.6, deck - 0.3, -deep / 2 - 0.12], [6.6, deck, deep / 2 + 0.12], PALE, { rough: 0.05, chip: 0.08, cell: 1.3 });
  }, true);
  const cell = TILES.star;
  const band = TILES.band;
  for (const side of [1, -1]) {
    const out = side * (deep / 2 + 0.06);
    const count = 7;
    for (let part = 0; part < count; part += 1) {
      addGrid(builder.tile("pond"), 3, 1, (across, along) => {
        let turn = Math.PI * (1 - (part + across) / count);
        if (side === -1) {
          turn = Math.PI * ((part + across) / count);
        }
        const reach = radius + 0.1 + 1.5 * along;
        return frame.at(Math.cos(turn) * reach, spring + Math.sin(turn) * reach, out + side * 0.09);
      }, PLAIN, [cell[0], cell[3], cell[2], cell[1]]);
    }
    // Pale worn ribs of stone hold the ring of tiles, inside and outside.
    for (const [reach, thick] of [[radius + 0.04, 0.13], [radius + 1.64, 0.11]]) {
      const rib = [];
      for (let step = 0; step <= 14; step += 1) {
        const turn = (Math.PI * step) / 14;
        const at = frame.at(Math.cos(turn) * reach, spring + Math.sin(turn) * reach, out + side * 0.04);
        rib.push([at[0], at[1], at[2], thick]);
      }
      addStem(heap, rib, builder.count(5, 0.8, 0.6), PALE, 0.3);
    }
    // The walls beside the way, with their carved band.
    builder.floor("pond", () => {
      addBlock(heap, frame, [-7.4, deck - 0.1, out - side * 0.3 - 0.16], [6.4, deck + 0.92, out - side * 0.3 + 0.16], CONCRETE, { rough: 0.04, chip: 0.08, cell: 1.2 });
    }, true);
    addUprightSheet(builder.tile("pond"), frame.at(-7.4 * side, 0, out + side * 0.03), frame.at(6.4 * side, 0, out + side * 0.03), deck + 0.42, deck + 0.86, band, 1.7, PLAIN);
    addCurtain(builder, "pond", frame.at(-6.8, deck + 0.95, out + side * 0.05), frame.at(6, deck + 0.95, out + side * 0.05), 1.5, frame.way(0, 0, side), { share: 0.26, wide: 1.2 });
  }
  // Ramps down to the garden and to the cliff.
  builder.floor("pond", () => {
    const steps = 9;
    for (let step = 0; step < steps; step += 1) {
      const high = deck - 0.06 - ((step + 1) * (deck - 2.3)) / steps;
      addBlock(heap, frame, [-8.1 - step * 0.55, -0.4, -deep / 2 + 0.2], [-7.4 - step * 0.55, high, deep / 2 - 0.2], PALE, { rough: 0.03, chip: 0.05, cell: 1.4, sides: [0, 1, 3, 4] });
    }
  });
  addTuft(builder, "pond", frame.at(-6.6, deck, 0.9), 0.8, LEAVES.fern);
  addBush(builder, "pond", frame.at(5.8, deck, -1), 0.9, LEAVES.blue);
}

// The side of the drum that Fishing never shows: boards, star tiles, a blue rim.
function addDrumBack(builder) {
  const frame = makeFrame(DRUM.x, 0, DRUM.z, 0);
  const steps = builder.count(30, 0.8, 0.6);
  addTurned(builder.solid("pond"), frame, [[1.95, -1.2], [1.95, 2.1], [1.7, 2.14]], steps, { colour: [66, 98, 120], kind: KIND.wood, moss: 0.35 });
  addTurned(builder.solid("pond"), frame, [[1.99, 2.02], [2.06, 2.06], [2.06, 2.22], [1.7, 2.24]], steps, BLUE_RIM, { from: 1.9, to: 4.4 });
  const cell = TILES.star;
  for (const [turn, up] of [[2.4, 0.95], [3.3, 0.95], [4.2, 0.95]]) {
    addGrid(builder.tile("pond"), 5, 1, (across, along) => {
      const angle = turn + (across - 0.5) * 0.82;
      return frame.at(Math.sin(angle) * 1.985, up + (along - 0.5) * 1.62, Math.cos(angle) * 1.985);
    }, PLAIN, [cell[0], cell[3], cell[2], cell[1]]);
  }
  for (let part = 0; part < 14; part += 1) {
    const angle = 2 + (part / 14) * 2.6;
    addCurtain(builder, "pond", frame.at(Math.sin(angle) * 2.05, 2.25, Math.cos(angle) * 2.05), frame.at(Math.sin(angle + 0.2) * 2.05, 2.25, Math.cos(angle + 0.2) * 2.05), 1.3, frame.way(Math.sin(angle), 0, Math.cos(angle)), { share: 0.5, wide: 0.7 });
  }
}

/* ------------------------------------------------------------------ */
/* The pergola                                                          */
/* ------------------------------------------------------------------ */

// The carved frame with its arches, torn cloths and vines.
function addPergola(builder) {
  const heap = builder.solid("garden");
  const tiles = builder.tile("garden");
  const base = heightAt(PERGOLA.x, PERGOLA.z);
  const frame = makeFrame(PERGOLA.x, base, PERGOLA.z, PERGOLA.turn);
  const { long, wide, tall } = PERGOLA;
  const bays = 5;
  const bay = long / bays;
  // One side of the pergola: posts, arches and the carved beam. `side` is a frame
  // whose x runs along it and whose z comes out.
  function addSide(side, count, width) {
    for (let post = 0; post <= count; post += 1) {
      const across = (post - count / 2) * width;
      addBlock(heap, side, [across - 0.15, -0.6, -0.15], [across + 0.15, tall, 0.15], WOOD, { rough: 0.015, chip: 0.025, cell: 1.5 });
      addBlock(heap, side, [across - 0.26, -0.6, -0.26], [across + 0.26, 0.42, 0.26], PALE, { rough: 0.02, chip: 0.05, cell: 1 });
      for (const foot of [-0.75, 0.75]) {
        if ((post > 0 || foot > 0) && (post < count || foot < 0)) {
          addBlock(heap, side, [across + foot - 0.075, -0.4, -0.075], [across + foot + 0.075, tall - 0.6, 0.075], WOOD, { rough: 0.01, chip: 0.015, cell: 2 });
        }
      }
    }
    addBlock(heap, side, [-(count * width) / 2 - 0.3, tall - 0.12, -0.24], [(count * width) / 2 + 0.3, tall + 0.18, 0.24], { ...WOOD, glow: 0.004 }, { rough: 0.03, chip: 0.03, cell: 1.6 });
    addBlock(heap, side, [-(count * width) / 2, tall - 0.95, -0.13], [(count * width) / 2, tall - 0.8, 0.13], { ...WOOD, glow: 0.004 }, { rough: 0.02, chip: 0.02, cell: 1.6 });
    // Carved panels between the two beams, on both sides.
    for (const face of [1, -1]) {
      addUprightSheet(tiles, side.at((-count * width * face) / 2, 0, face * 0.09), side.at((count * width * face) / 2, 0, face * 0.09), tall - 0.82, tall - 0.1, TILES.lattice, 1.1, PLAIN);
    }
    for (let part = 0; part < count; part += 1) {
      const middle = (part + 0.5 - count / 2) * width;
      // The round arch: a wooden bow with blue pierced metal in its corners.
      const half = width / 2 - 0.85;
      const foot = tall - 0.95 - half;
      const bow = [];
      for (let step = 0; step <= 10; step += 1) {
        const angle = Math.PI * (1 - step / 10);
        const at = side.at(middle + Math.cos(angle) * half, foot + Math.sin(angle) * half, 0);
        bow.push([at[0], at[1], at[2], 0.085]);
      }
      addStem(heap, bow, 5, WOOD, 0.1);
      for (const corner of [-1, 1]) {
        for (const face of [1, -1]) {
          const pierced = TILES.pierced;
          addGrid(tiles, 5, 1, (across, along) => {
            let share = across;
            if (face * corner < 0) {
              share = 1 - across;
            }
            const angle = (share * Math.PI) / 2;
            const lineX = Math.cos(angle) * half;
            const reach = Math.sin(angle) * half + (half - Math.sin(angle) * half) * along;
            return side.at(middle + corner * lineX, foot + reach, face * 0.05);
          }, PLAIN, [pierced[0], pierced[3], pierced[2], pierced[1]]);
        }
      }
    }
  }
  const near = frame.inner(0, 0, wide / 2);
  const back = frame.inner(0, 0, -wide / 2, Math.PI);
  const left = frame.inner(-long / 2, 0, 0, -Math.PI / 2);
  const right = frame.inner(long / 2, 0, 0, Math.PI / 2);
  addSide(near, bays, bay);
  addSide(back, bays, bay);
  addSide(left, 3, wide / 3);
  addSide(right, 3, wide / 3);
  // Beams across, and the torn orange cloths over them.
  for (let beam = 1; beam < bays * 2; beam += 1) {
    const across = (beam / (bays * 2) - 0.5) * long;
    addBlock(heap, frame, [across - 0.09, tall - 0.02, -wide / 2], [across + 0.09, tall + 0.2, wide / 2], WOOD, { rough: 0.03, chip: 0.02, cell: 1.8 });
  }
  const cloth = TILES.cloth;
  for (const [fromX, toX, fromZ, toZ, sag] of [[-10.8, -5.6, -5.2, 0.4, 0.5], [-10.4, -6.2, 0.8, 5.2, 0.9], [-5.2, -0.4, -4.8, 3, 0.55], [0.6, 5.4, -5.3, -0.6, 0.6], [0.2, 4.2, 0.6, 4.9, 1.1], [6.4, 10.9, -4.6, 1.6, 0.5], [7, 10.6, 2.4, 5.2, 0.8]]) {
    addGrid(tiles, 7, 7, (across, along) => {
      const wave = Math.sin(across * 9 + along * 4 + fromX) * 0.13 + Math.sin(along * 11 + fromZ) * 0.09;
      const deep = sag * 4 * across * (1 - across) * (0.6 + 0.4 * along);
      return frame.at(fromX + (toX - fromX) * across, tall + 0.42 - deep + wave, toZ + (fromZ - toZ) * along);
    }, { colour: [214, 206, 200], kind: 0, sway: 0.2 }, [cloth[0], cloth[3], cloth[2], cloth[1]]);
  }
  // Red cloths that hang inside.
  for (const [across, out, turn, long2] of [[-6.9, -2, 0.3, 2.8], [2.3, 1.6, 1.4, 2.5], [6.9, -1, -0.4, 3]]) {
    const hang = frame.inner(across, 0, out, turn);
    addGrid(builder.solid("garden"), 5, 4, (shareX, shareY) => {
      return hang.at((shareX - 0.5) * 1.9, tall - 0.1 - long2 * (1 - shareY), Math.sin(shareX * 9) * 0.12);
    }, (shareX, shareY) => { return { colour: [158, 52, 46], kind: KIND.cloth, sway: 0.35 * (1 - shareY) }; });
  }
  // Vines: thick curtains along the sides that face the garden, thinner behind.
  for (const [side, count, width, share, drop] of [[near, bays, bay, 0.55, 2.6], [back, bays, bay, 0.7, 3], [left, 3, wide / 3, 0.6, 2.4], [right, 3, wide / 3, 0.6, 2.6]]) {
    const half = (count * width) / 2;
    addCurtain(builder, "garden", side.at(-half, tall + 0.24, 0.3), side.at(half, tall + 0.24, 0.3), drop, side.way(0, 0, 1), { share, wide: 1.3, shade: 1.08 });
    addCurtain(builder, "garden", side.at(-half, tall + 0.2, 0.1), side.at(half, tall + 0.2, 0.1), drop * 0.5, side.way(0, 0, 1), { share: 0.62, wide: 1.2, shade: 1.08 });
    for (let clump = 0; clump < count * 3; clump += 1) {
      const across = ((clump + builder.random()) / (count * 3) - 0.5) * half * 2;
      addSpriteCard(builder.leaf("garden"), side.at(across, tall + 0.32, 0), 1.7, 1.5, builder.random() * 6, 0.85, LEAVES.clump, { colour: [214, 214, 208], kind: 0, sway: 0.05 }, [0, 1, 0]);
    }
  }
  // Long boxes with green, and a low table.
  addPlanter(builder, "garden", frame.at(-4.6, 0, -3.4), [3.2, 0.9, 1.1], PERGOLA.turn, LEAVES.lilac);
  addPlanter(builder, "garden", frame.at(4.6, 0, -3.6), [3.2, 0.9, 1.1], PERGOLA.turn, LEAVES.clump);
  addPlanter(builder, "garden", frame.at(8.6, 0, 2.6), [1.1, 0.8, 2.6], PERGOLA.turn, LEAVES.blue);
  addBlock(heap, frame, [-1.3, 0, 0.2], [1.2, 0.55, 1.5], { colour: [170, 88, 62], kind: KIND.wood, moss: 0.1 }, { chip: 0.05, cell: 1 });
  for (const [across, out] of [[-10.6, 5.2], [10.4, -5.1], [0.5, -5.2]]) {
    addTuft(builder, "garden", frame.at(across, 0, out), 1, LEAVES.fern);
  }
}

/* ------------------------------------------------------------------ */
/* The stone garden                                                     */
/* ------------------------------------------------------------------ */

// The round grass mound with its ring of stone steps, open toward the house.
function addMound(builder) {
  const heap = builder.solid("garden");
  const frame = makeFrame(MOUND.x, heightAt(MOUND.x, MOUND.z), MOUND.z, 0);
  builder.floor("garden", () => {
    for (let ring = 0; ring < 4; ring += 1) {
      const outer = MOUND.radius - ring * 0.62;
      const top = -1.0 + ring * 0.34;
      addTurned(heap, frame, [[outer, top - 1], [outer + 0.01, top - 0.05], [outer - 0.05, top], [outer - 0.75, top + 0.015]], builder.count(40, 0.75, 0.5), PALE, { rough: 0.015, from: -0.7, to: 3.4 });
    }
  });
}

// A low stall with a half-round metal roof; its light is still on.
function addStall(builder, place, turn, size) {
  const heap = builder.solid("garden");
  const frame = makeFrame(place[0], place[1], place[2], turn);
  const half = size * 0.62;
  addBlock(heap, frame, [-half + 0.06, -1, -half * 0.8], [half - 0.06, size * 0.95, half * 0.5], { colour: [82, 66, 56], kind: KIND.wood, moss: 0.45 }, { rough: 0.05, chip: 0.05, cell: 0.7 });
  const shop = TILES.shop;
  addGrid(builder.tile("garden"), 1, 1, (across, along) => { return frame.at((across - 0.5) * half * 1.9, along * size * 0.98, half * 0.5 + 0.04); }, { colour: [206, 206, 206], kind: 0, glow: 0.42 }, [shop[0], shop[3], shop[2], shop[1]]);
  // The roof: a bent sheet with an edge, and iron legs.
  for (const [reach, side] of [[half + 0.14, 1], [half + 0.06, -1]]) {
    addGrid(heap, 12, 1, (across, along) => {
      const angle = Math.PI * across;
      return frame.at(-Math.cos(angle) * reach, size * 0.82 + Math.sin(angle) * reach * 0.72, side * (0.5 - along) * half * 2.5);
    }, DARK_METAL);
  }
  addCurtain(builder, "garden", frame.at(half + 0.14, size * 1.05, half * 1.2), frame.at(half + 0.14, size * 1.05, -half * 1.2), size * 0.6, frame.way(1, 0, 0), { share: 0.8, wide: 0.9 });
  addCurtain(builder, "garden", frame.at(-half, size * 1.36, -half * 1.27), frame.at(half, size * 1.36, -half * 1.27), size * 0.8, frame.way(0, 0, -1), { share: 0.9, wide: 0.9 });
  for (const side of [-1, 1]) {
    for (const deep of [-half * 1.1, half * 1.1]) {
      const from = frame.at(side * (half + 0.1), -0.8, deep);
      const to = frame.at(side * (half + 0.1), size * 0.86, deep);
      addStem(heap, [[from[0], from[1], from[2], 0.05], [to[0], to[1], to[2], 0.05]], 5, DARK_METAL, 0.05);
    }
  }
}

// A grey stone post with a flat pyramid on it.
function addPost(builder, place, turn, size) {
  const heap = builder.solid("garden");
  const frame = makeFrame(place[0], place[1], place[2], turn);
  builder.floor("garden", () => {
    addBlock(heap, frame, [-size * 0.42, -0.4, -size * 0.42], [size * 0.42, size * 0.8, size * 0.42], CONCRETE, { chip: 0.06, cell: 0.8 });
    addBlock(heap, frame, [-size * 0.6, size * 0.76, -size * 0.6], [size * 0.6, size * 0.9, size * 0.6], PALE, { chip: 0.05, cell: 0.8 });
    addBlock(heap, frame, [-size * 0.56, size * 0.88, -size * 0.56], [size * 0.56, size * 1.12, size * 0.56], CONCRETE, { chip: 0.03, cell: 0.8, taper: 0.62 });
  });
  // Ivy has crept down all its sides from under the cap.
  for (let side = 0; side < 4; side += 1) {
    const face = frame.inner(0, 0, 0, (side * Math.PI) / 2);
    addCurtain(builder, "garden", face.at(-size * 0.46, size * 0.84, size * 0.5), face.at(size * 0.46, size * 0.84, size * 0.5), size * 0.75, face.way(0, 0, 1), { share: 0.85, wide: 0.7 });
  }
}

// The fountain before the pergola: two bowls, a ball on top, a round basin.
function addFountain(builder) {
  const heap = builder.solid("garden");
  const base = heightAt(FOUNTAIN.x, FOUNTAIN.z);
  const frame = makeFrame(FOUNTAIN.x, base, FOUNTAIN.z, 0.4);
  const steps = builder.count(28, 0.8, 0.6);
  addTurned(heap, frame, [[3.6, -0.5], [3.62, 0.5], [3.5, 0.58], [3.2, 0.56], [3.16, 0.1], [0, 0.08]], steps, PALE);
  addTurned(heap, frame, [[1, 0], [0.8, 0.3], [0.5, 0.7], [0.48, 1.3], [0.9, 1.55], [1.75, 1.85], [1.85, 2.0], [1.7, 2.02], [0.4, 1.86], [0.34, 2.5], [0.6, 2.7], [0, 2.72]], steps, CONCRETE);
  addBall(builder, "garden", frame.at(0, 2.66, 0), 0.72, 0);
  addCurtain(builder, "garden", frame.at(-1.2, 2.02, 1.3), frame.at(1.2, 2.02, 1.3), 1.1, frame.way(0, 0, 1), { share: 0.6, wide: 0.8 });
}

// A torn red sail on a leaning mast, as they stand on the cliff's top.
export function addSail(builder, sector, place, tall, turn) {
  const heap = builder.solid(sector);
  const frame = makeFrame(place[0], place[1], place[2], turn);
  const top = frame.at(tall * 0.34, tall, 0);
  const foot = frame.at(0, -0.6, 0);
  addStem(heap, [[foot[0], foot[1], foot[2], 0.12], [(foot[0] + top[0]) / 2, (foot[1] + top[1]) / 2, (foot[2] + top[2]) / 2, 0.09], [top[0], top[1], top[2], 0.04]], 5, WOOD, 0.1);
  addGrid(heap, 4, 7, (across, along) => {
    const high = tall * (0.1 + 0.88 * along);
    const wide = tall * 0.26 * Math.pow(1 - along, 0.7) * (1 + 0.12 * Math.sin(along * 15));
    return frame.at(high * 0.34 - across * wide, high, Math.sin(across * 2.6 + along * 2) * 0.42 * across);
  }, (across) => { return { colour: [198, 70, 52], kind: KIND.cloth, sway: 0.75 * across }; });
}

// Everything in the garden between the pond and the great wall.
export function addGarden(builder) {
  addPillars(builder);
  addBridge(builder);
  addDrumBack(builder);
  addPergola(builder);
  addMound(builder);
  addFountain(builder);

  // Puts something on the ground at a place.
  function onLand(pointX, pointZ, more = 0) {
    return [pointX, heightAt(pointX, pointZ) + more, pointZ];
  }
  // Copper balls: the biggest on their fluted feet.
  for (const [pointX, pointZ, radius, stand] of [[-10, -42, 0.95, 0.9], [-17.6, -47.6, 1.05, 0], [-6.4, -61.6, 1.45, 0.5], [-20.5, -58, 0.8, 0.7], [-1.6, -39, 0.7, 0], [9, -44.6, 0.75, 0], [-27.6, -63.4, 0.8, 0], [12.6, -33.2, 0.7, 0]]) {
    addBall(builder, "garden", onLand(pointX, pointZ), radius, stand);
  }
  // The orange tree in its double cube.
  for (const [pointX, pointZ, size, tall] of [[-13, -52, 2.4, 6.6]]) {
    const at = onLand(pointX, pointZ);
    addPlanter(builder, "garden", at, [size * 1.5, 0.9, size * 1.5], 0.5, LEAVES.grass, { bushes: 4 });
    addPlanter(builder, "garden", [at[0], at[1] + 0.7, at[2]], [size, 1.5, size], 0.5, LEAVES.clump, { bushes: 4 });
    addBlossom(builder, "garden", [at[0], at[1] + 2.1, at[2]], { tall, tone: "orange", cards: 90 });
  }
  addStall(builder, onLand(-4.6, -52.6), 2.2, 2.1);
  addStall(builder, onLand(-13.6, -58.8), 0.4, 1.9);
  addStall(builder, onLand(5.8, -41.6), -0.6, 1.9);
  for (const [pointX, pointZ, turn, size] of [[-3.4, -46.4, 0.5, 1.7], [10.6, -38.4, 0.7, 1.4], [-24, -66.6, 0.86, 1.3], [-19.8, -72, 0.86, 1.3], [15, -36.8, 0.4, 1.4]]) {
    addPost(builder, onLand(pointX, pointZ), turn, size);
  }
  // Pots and hedges with lilac flowers.
  for (const [pointX, pointZ, size, cell, tall] of [[-6.6, -45.6, 1.5, LEAVES.lilac, 0.8], [-13.6, -46.4, 1.7, LEAVES.lilac, 0.8], [-8, -57.6, 1.3, LEAVES.clump, 0.7], [-16.4, -61, 1.3, LEAVES.lilac, 0.7], [3, -40, 1.6, LEAVES.lilac, 0.9], [13.6, -39.6, 1.6, LEAVES.lilac, 0.9], [-27.6, -57, 1.5, LEAVES.clump, 0.8], [-22.5, -41, 1.4, LEAVES.blue, 0.8]]) {
    addPlanter(builder, "garden", onLand(pointX, pointZ), [size, tall, size], pointX, cell, { bushes: 3 });
  }
  // Benches of stone along the paths.
  for (const [pointX, pointZ, turn] of [[-2, -48.6, 1.2], [-18.6, -53.6, 0.2], [6.4, -46.6, 0.5], [-24.6, -60, 1.9]]) {
    const frame = makeFrame(pointX, heightAt(pointX, pointZ), pointZ, turn);
    addBlock(builder.solid("garden"), frame, [-1.1, 0.34, -0.28], [1.1, 0.52, 0.28], PALE, { chip: 0.05, cell: 0.8 });
    addBlock(builder.solid("garden"), frame, [-0.85, -0.2, -0.2], [-0.55, 0.38, 0.2], CONCRETE, { chip: 0.04, cell: 0.8 });
    addBlock(builder.solid("garden"), frame, [0.55, -0.2, -0.2], [0.85, 0.38, 0.2], CONCRETE, { chip: 0.04, cell: 0.8 });
  }
  // Pines: the one behind the copper woman, and a few more.
  addPine(builder, "pond", onLand(0.6, -24.6), { tall: 7.4, reach: 3.2, lean: [-1.2, 1], pads: 9, cards: 18 });
  addPine(builder, "garden", onLand(-15.4, -74.6), { tall: 4.6, reach: 3, lean: [1.4, 0.6], pads: 7 });
  addPine(builder, "garden", onLand(13.4, -44.8), { tall: 5.4, reach: 3.2, lean: [-1, 1], pads: 7 });
  addPine(builder, "pond", onLand(27, -25.4), { tall: 5.4, reach: 3, lean: [-1.4, 0.4], pads: 7 });
  // Bushes with lilac flowers on the drum's far side and along the wall.
  for (const [pointX, pointZ, size, cell] of [[-3.4, -20, 1.2, LEAVES.lilac], [-6.6, -20.4, 1, LEAVES.clump], [1, -19.4, 0.9, LEAVES.lilac], [-10.6, -21.4, 1.3, LEAVES.lilac], [2, -28.6, 1.3, LEAVES.clump], [13, -26.8, 1.2, LEAVES.blue], [7.4, -36.8, 1.3, LEAVES.lilac], [14, -30.6, 0.9, LEAVES.blue]]) {
    addBush(builder, "pond", onLand(pointX, pointZ), size, cell, { cards: 16 });
  }
  // The strings of flags.
  addBunting(builder, "pond", [-26, heightAt(HOUSE.x + 5, HOUSE.z + 4) + 20.2, -54], [PILLARS[0].x - 0.8, PILLARS[0].top + 0.5, PILLARS[0].z + 0.6], 3.4);
  addBunting(builder, "pond", [PILLARS[0].x + 0.8, PILLARS[0].top + 0.6, PILLARS[0].z], [PILLARS[1].x - 0.6, PILLARS[1].top + 0.6, PILLARS[1].z + 1], 1.6);
  addBunting(builder, "pond", [PILLARS[1].x + 1, PILLARS[1].top + 0.4, PILLARS[1].z + 1], [31.4, 9.4, -17.6], 2.2);
}

/* ------------------------------------------------------------------ */
/* Over the gorge                                                       */
/* ------------------------------------------------------------------ */

// A narrow green iron bridge between two places, on two beams with struts.
export function addIronBridge(builder, sector, from, to, wide, rise = 0.6) {
  const heap = builder.solid(sector);
  const long = Math.hypot(to[0] - from[0], to[2] - from[2]);
  const turn = Math.atan2(-(to[2] - from[2]), to[0] - from[0]);
  const spans = Math.max(2, Math.round(long / 3.4));
  // The height of the deck at a share of its way.
  function deckAt(share) {
    return from[1] + (to[1] - from[1]) * share + rise * 4 * share * (1 - share);
  }
  for (let span = 0; span < spans; span += 1) {
    const share = (span + 0.5) / spans;
    const slope = Math.atan2(deckAt((span + 1) / spans) - deckAt(span / spans), long / spans);
    const middle = [from[0] + (to[0] - from[0]) * share, deckAt(share), from[2] + (to[2] - from[2]) * share];
    const frame = makeFrame(middle[0], middle[1], middle[2], turn);
    const half = long / spans / 2;
    const lift = Math.tan(slope) * half;
    builder.floor(sector, () => {
      addGrid(heap, 2, 1, (across, along) => { return frame.at((across * 2 - 1) * (half + 0.02), (across * 2 - 1) * lift + 0.02, (0.5 - along) * wide); }, { colour: [128, 110, 88], kind: KIND.wood, moss: 0.35 });
    }, true);
    addGrid(heap, 2, 1, (across, along) => { return frame.at((across * 2 - 1) * (half + 0.02), (across * 2 - 1) * lift - 0.24, (along - 0.5) * wide); }, IRON);
    for (const side of [-1, 1]) {
      const out = (side * wide) / 2;
      const ends = [-1, 1].map((end) => { return frame.at(end * half, end * lift, out); });
      addStem(heap, [[ends[0][0], ends[0][1] - 0.12, ends[0][2], 0.15], [ends[1][0], ends[1][1] - 0.12, ends[1][2], 0.15]], 4, IRON, 0.1);
      const low = frame.at(0, -1.1, out);
      addStem(heap, [[ends[0][0], ends[0][1] - 0.2, ends[0][2], 0.06], [low[0], low[1], low[2], 0.06], [ends[1][0], ends[1][1] - 0.2, ends[1][2], 0.06]], 4, IRON, 0.1);
      addRailing(builder, sector, ends[0], ends[1]);
    }
    if (span % 2 === 0) {
      addCurtain(builder, sector, frame.at(-half, -0.1, wide / 2 + 0.1), frame.at(half, -0.1, wide / 2 + 0.1), 2.4, frame.way(0, 0, 1), { share: 0.7, wide: 1.2 });
      addCurtain(builder, sector, frame.at(half, -0.1, -wide / 2 - 0.1), frame.at(-half, -0.1, -wide / 2 - 0.1), 2, frame.way(0, 0, -1), { share: 0.6, wide: 1.2 });
    }
  }
}

// The round platform with the pink tree, which great boughs hold over the
// gorge, and the iron bridges to it.
export function addTreeDeck(builder) {
  const heap = builder.solid("east");
  const { x, z, y, radius } = TREE_DECK;
  const frame = makeFrame(x, y, z, 0.4);
  const steps = builder.count(34, 0.8, 0.6);
  builder.floor("east", () => {
    addTurned(heap, frame, [[radius - 1.2, -2.1], [radius - 0.3, -1.2], [radius, -0.9], [radius + 0.04, -0.12], [radius - 0.06, 0], [0, 0.02]], steps, { colour: [168, 164, 148], kind: KIND.concrete, moss: 0.55 }, { rough: 0.03 });
    addTurned(heap, frame, [[2.4, -0.1], [2.42, 0.7], [2.2, 0.78], [1.9, 0.74], [1.8, 0.5], [0, 0.55]], steps, PALE);
  }, true);
  addTurned(heap, frame, [[0, -5.6], [1.7, -5], [3.4, -3.6], [radius - 1.2, -2.05]], steps, { colour: [134, 126, 108], kind: KIND.rock, moss: 0.5 }, { rough: 0.5 });
  addBlossom(builder, "east", frame.at(0, 0.6, 0), { tall: 9, tone: "pink", wide: 3.4, cards: 130 });
  const band = TILES.mosaic;
  for (let part = 0; part < 14; part += 1) {
    addGrid(builder.tile("east"), 2, 1, (across, along) => {
      const angle = ((part + across) / 14) * Math.PI * 2;
      const reach = 2.7 + (1 - along) * 2;
      return frame.at(Math.sin(angle) * reach, 0.05, Math.cos(angle) * reach);
    }, PLAIN, [band[0], band[3], band[2], band[1]]);
  }
  // The boughs that hold it, from both cliffs.
  const bark = { colour: [124, 96, 72], kind: KIND.bark, moss: 0.5 };
  for (const [fromX, fromY, fromZ, low, thick] of [[29, -7, -24, -7, 1.3], [30, -13, -13, -9, 0.9], [84, -9, -27, -8, 1.4], [84, -5, -11, -6, 0.9], [28, -4, -32, -5, 0.7]]) {
    const midX = (fromX + x) / 2;
    const midZ = (fromZ + z) / 2 + (thick - 1) * 6;
    addTrunk(builder, "east", [[fromX, fromY, fromZ, thick * 1.5], [fromX + (x - fromX) * 0.3, y + low - 3.4, fromZ + (midZ - fromZ) * 0.7, thick * 1.15], [midX, y + low - 1.5, midZ, thick], [x + (fromX - x) * 0.14, y - 3.2, z + (fromZ - z) * 0.3, thick * 0.75], [x - (fromX - x) * 0.16, y - 1.5, z - (fromZ - z) * 0.4, thick * 0.4]], 0.6);
    // A bare branch that forks off and reaches past the platform.
    const side = Math.sign(fromZ - z + 0.1);
    addStem(heap, curve([[midX, y + low - 1.5, midZ, thick * 0.5], [midX + (x - midX) * 0.3, y + low - 0.6, midZ + side * 3.4, thick * 0.3], [midX + (x - midX) * 0.4, y + low + 1.4, midZ + side * 6.8, thick * 0.18], [midX + (x - midX) * 0.2, y + low + 2.2, midZ + side * 10.4, 0.03]], 2), 5, bark, 0.7);
  }
  for (let part = 0; part < 16; part += 1) {
    const angle = (part / 16) * Math.PI * 2;
    const next = angle + 0.4;
    addCurtain(builder, "east", frame.at(Math.sin(angle) * radius, 0, Math.cos(angle) * radius), frame.at(Math.sin(next) * radius, 0, Math.cos(next) * radius), 2.8, frame.way(Math.sin(angle), 0, Math.cos(angle)), { share: 0.75, wide: 1.4 });
  }
  const homeEnd = [36.4, heightAt(35.6, -27) + 0.15, -27];
  const eastEnd = [75.6, heightAt(77, -19) + 0.15, -19];
  addIronBridge(builder, "east", homeEnd, [x - radius + 0.3, y + 0.05, z - 0.8], 2.2);
  addIronBridge(builder, "east", [x + radius - 0.3, y + 0.05, z + 0.3], eastEnd, 2.2);
  addBunting(builder, "east", [homeEnd[0], homeEnd[1] + 3.6, homeEnd[2] - 1.4], frame.at(-1, 6.6, 0), 1.6);
  addBunting(builder, "east", frame.at(1, 6.6, 0), [eastEnd[0], eastEnd[1] + 4, eastEnd[2] - 1.4], 1.8);
  for (const end of [homeEnd, eastEnd]) {
    addStem(heap, [[end[0], end[1] - 0.6, end[2] - 1.4, 0.11], [end[0], end[1] + 3.8, end[2] - 1.4, 0.07]], 6, WOOD, 0.1);
  }
}

// The round white balconies that the cliff across the gorge has swallowed, with
// the red tree over them.
export function addBuriedBalconies(builder) {
  const heap = builder.solid("east");
  const white = { colour: [206, 204, 192], kind: KIND.plaster, moss: 0.45 };
  const glass = TILES.window;
  const steps = builder.count(26, 0.8, 0.6);
  for (const [pointZ, base, radius, floors] of [[-30, 9, 6.4, 4], [-13, 14, 5, 3]]) {
    const middleX = eastCliffAt(pointZ) + 0.4;
    const frame = makeFrame(middleX, base, pointZ, -Math.PI / 2 + 0.12);
    addTurned(heap, frame, [[radius - 1, -4], [radius - 1, floors * 3.3 + 1.2], [0, floors * 3.3 + 1.6]], steps, white, { from: -1.9, to: 1.9 });
    for (let floor = 0; floor < floors; floor += 1) {
      const up = floor * 3.3;
      const reach = radius + 0.3 * Math.sin(floor * 2 + pointZ);
      addTurned(heap, frame, [[reach - 1.2, up - 0.36], [reach, up - 0.3], [reach + 0.05, up + 0.9], [reach - 0.12, up + 0.98], [reach - 0.2, up + 0.06], [radius - 1.1, up + 0.05]], steps, white, { from: -1.8, to: 1.8 });
      for (let pane = -3; pane <= 3; pane += 1) {
        addGrid(builder.tile("east"), 2, 1, (across, along) => {
          const angle = pane * 0.42 + (across - 0.5) * 0.36;
          return frame.at(Math.sin(angle) * (radius - 0.94), up + 0.2 + along * 2.3, Math.cos(angle) * (radius - 0.94));
        }, PLAIN, [glass[0], glass[3], glass[2], glass[1]]);
      }
      for (let part = 0; part < 7; part += 1) {
        const angle = -1.6 + part * 0.46;
        addCurtain(builder, "east", frame.at(Math.sin(angle) * (reach + 0.1), up + 1, Math.cos(angle) * (reach + 0.1)), frame.at(Math.sin(angle + 0.4) * (reach + 0.1), up + 1, Math.cos(angle + 0.4) * (reach + 0.1)), 1.9, frame.way(Math.sin(angle), 0, Math.cos(angle)), { share: 0.66, wide: 1.5 });
      }
    }
  }
  // Rock and earth that lie over them again.
  for (const [pointZ, height, size] of [[-37.4, 12, 4], [-22, 11, 4.6], [-29, 26, 5], [-12, 26.4, 4.4], [-6.6, 15, 3.6]]) {
    addBoulder(heap, [eastCliffAt(pointZ) + size * 0.55, height, pointZ], [size * 1.1, size * 0.72, size * 1.35], builder.count(14, 0.75, 0.6), Math.round(pointZ * 11 + 900), { colour: [120, 124, 116], kind: KIND.rock, moss: 0.8 });
  }
  const top = eastCliffAt(-20) + 5;
  addBlossom(builder, "east", [top, heightAt(top, -20), -20], { tall: 11, tone: "pink", cards: 90 });
}

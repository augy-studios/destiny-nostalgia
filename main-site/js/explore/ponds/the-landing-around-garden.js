// Explore: what people built in the garden of the Landing (see
// the-landing-around.js): the two Guardians on their pillars, the double arch
// over the channel, the pergola, the copper balls, the mound with its steps, the
// stalls, the fountain in its square pool, and the stone lawn over the channel.

import { LEAVES, TILES } from "./the-landing-around-paint.js";
import { BRIDGE, DRUM, FOUNTAIN, HOUSE, LAWN, MAPLE, MOUND, PERGOLA, PILLARS, heightAt } from "./the-landing-around-plan.js";
import { addBlossom, addBush, addCurtain, addPine, addSpriteCard, addTuft, addWallIvy } from "./the-landing-around-plants.js";
import { KIND, addArch, addBlock, addBoulder, addGrid, addStem, addTurned, addUprightSheet, makeFrame, vary } from "./the-landing-around-shapes.js";

const CONCRETE = { colour: [122, 125, 119], kind: KIND.concrete, moss: 0.4 };
const PALE = { colour: [176, 174, 160], kind: KIND.concrete, moss: 0.3 };
const CREAM = { colour: [166, 170, 138], kind: KIND.concrete, moss: 0.4 };
const MOSSY = { colour: [116, 124, 100], kind: KIND.concrete, moss: 0.68 };
const STATUE = { colour: [142, 146, 134], kind: KIND.concrete, moss: 0.52 };
const COPPER = { colour: [160, 100, 84], kind: KIND.copper, moss: 0.12 };
const WOOD = { colour: [104, 74, 54], kind: KIND.wood, moss: 0.08 };
const BOARDS = { colour: [104, 82, 64], kind: KIND.wood, moss: 0.03 };
const IRON = { colour: [104, 126, 112], kind: KIND.metal, moss: 0.2 };
const DARK_METAL = { colour: [118, 120, 116], kind: KIND.metal, moss: 0.25 };
const PLAIN = { colour: [206, 206, 206], kind: 0, moss: 0.3 };
const GREEN_STONE = { colour: [128, 146, 122], kind: KIND.concrete, moss: 0.46 };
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
  const steps = builder.count(30, 0.8, 0.54);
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

// A wooden rail with square posts and thin turned bars between two places.
export function addWoodRail(builder, sector, from, to, tall = 1.15) {
  const heap = builder.solid(sector);
  const long = Math.hypot(to[0] - from[0], to[2] - from[2]);
  const frame = makeFrame(from[0], from[1], from[2], Math.atan2(-(to[2] - from[2]), to[0] - from[0]));
  const rise = (to[1] - from[1]) / long;
  const posts = Math.max(1, Math.round(long / 2.6));
  for (let post = 0; post <= posts; post += 1) {
    const across = (post / posts) * long;
    const up = across * rise;
    addBlock(heap, frame, [across - 0.09, up - 0.3, -0.09], [across + 0.09, up + tall + 0.16, 0.09], WOOD, { rough: 0.005, chip: 0.015, cell: 3 });
    addBlock(heap, frame, [across - 0.13, up + tall + 0.14, -0.13], [across + 0.13, up + tall + 0.22, 0.13], WOOD, { rough: 0.005, chip: 0.015, cell: 3 });
  }
  for (const [up, thick] of [[tall, 0.06], [0.2, 0.045]]) {
    const first = frame.at(0, up, 0);
    const last = frame.at(long, long * rise + up, 0);
    addStem(heap, [[first[0], first[1], first[2], thick], [last[0], last[1], last[2], thick]], 4, WOOD, 0.05);
  }
  const bars = Math.round((long / 0.34) * builder.share(1, 0.8, 0.5));
  for (let bar = 0; bar < bars; bar += 1) {
    const across = ((bar + 0.5) / bars) * long;
    const foot = frame.at(across, across * rise + 0.2, 0);
    let shape = [[foot[0], foot[1], foot[2], 0.024], [foot[0], foot[1] + 0.3, foot[2], 0.04], [foot[0], foot[1] + 0.5, foot[2], 0.024], [foot[0], foot[1] + tall - 0.2, foot[2], 0.03]];
    if (builder.share(1, 1, 0) === 0) {
      // On a phone's screen a plain bar looks the same.
      shape = [shape[0], shape[3]];
    }
    addStem(heap, shape, 4, WOOD, 0);
  }
}

// The corners of a square with its own corners cut off, counted round it.
function squareCorner(half, slant, index) {
  const near = half - slant;
  return [[-near, half], [near, half], [half, near], [half, -near], [near, -half], [-near, -half], [-half, -near], [-half, near]][index % 8];
}

// Courses round a square pool with cut corners. `profile` is rows of [half its
// width, height] from its foot up and inward; `slant` how much of the corners is
// cut at the first row. With `cell` it is laid with that tile, `size` metres each.
function addSquareRing(heap, frame, profile, slant, look, cell = null, size = 1) {
  for (let step = 0; step < profile.length - 1; step += 1) {
    const [lowHalf, low] = profile[step];
    const [highHalf, high] = profile[step + 1];
    for (let side = 0; side < 8; side += 1) {
      const slants = [lowHalf, highHalf].map((half) => { return slant + (half - profile[0][0]) * 0.586; });
      const corners = [squareCorner(lowHalf, slants[0], side), squareCorner(lowHalf, slants[0], side + 1), squareCorner(highHalf, slants[1], side), squareCorner(highHalf, slants[1], side + 1)];
      const long = Math.hypot(corners[1][0] - corners[0][0], corners[1][1] - corners[0][1]);
      let pieces = 1;
      let columns = Math.max(1, Math.round(long / 2));
      let picture = null;
      if (cell !== null) {
        pieces = Math.max(1, Math.round(long / size));
        columns = 1;
        picture = [cell[0], cell[3], cell[2], cell[1]];
      }
      for (let piece = 0; piece < pieces; piece += 1) {
        addGrid(heap, columns, 1, (across, along) => {
          const share = (piece + across) / pieces;
          const below = [0, 1].map((axis) => { return corners[0][axis] + (corners[1][axis] - corners[0][axis]) * share; });
          const above = [0, 1].map((axis) => { return corners[2][axis] + (corners[3][axis] - corners[2][axis]) * share; });
          return frame.at(below[0] + (above[0] - below[0]) * along, low + (high - low) * along, below[1] + (above[1] - below[1]) * along);
        }, look, picture);
      }
    }
  }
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
    addGuardian(builder, frame.at(0, pillar.top, 0), pillar.turn - 2.5 + number * 0.5, 6.6);
    addBanner(builder, frame.inner(half + 0.05, 0, 0, Math.PI / 2), -0.1, pillar.top - 0.3, 2, 7.8);
    if (number === 0) {
      addBanner(builder, frame.inner(-half - 0.05, 0, 0, -Math.PI / 2), 0.1, pillar.top - 0.3, 2, 7.4);
    } else {
      addBanner(builder, frame.inner(0, 0, -half - 0.05, Math.PI), 0.1, pillar.top - 0.3, 2, 7.4);
    }
    addCurtain(builder, "pond", frame.at(half, pillar.top, half), frame.at(half - 1.4, pillar.top, half), 2.6, frame.way(0, 0, 1), { share: 0.9, wide: 0.9 });
    addCurtain(builder, "pond", frame.at(-half, pillar.top, 0.9), frame.at(-half, pillar.top, half), 2.4, frame.way(-1, 0, 0), { share: 0.7, wide: 0.9 });
    addCurtain(builder, "pond", frame.at(half, pillar.top, -half), frame.at(half, pillar.top, -0.8), 2.6, frame.way(1, 0, 0), { share: 0.8, wide: 0.9 });
    addWallIvy(builder, "pond", frame, [-half, 0.4], [half, 4.6], half, 0.3);
    addWallIvy(builder, "pond", makeFrame(pillar.x, 0, pillar.z, pillar.turn - Math.PI / 2), [-half, 0.4], [half, 5], half, 0.45);
  });
  // The low concrete wall that stands before the first.
  const slab = makeFrame(3.35, 0, -21, -0.16);
  builder.floor("pond", () => {
    addBlock(heap, slab, [-1.35, -0.8, -0.35], [1.35, 6.9, 0.35], CONCRETE, { rough: 0.05, chip: 0.1, cell: 1.5 });
    addBlock(heap, slab.inner(1.3, 0, -0.2, -0.75), [0, -0.8, -0.3], [2.2, 5.6, 0.3], { ...CONCRETE, moss: 0.7 }, { rough: 0.04, chip: 0.06, cell: 0.9 });
  });
  addCurtain(builder, "pond", slab.at(1.3, 6.9, 0.4), slab.at(0.1, 6.95, 0.4), 1.6, slab.way(0, 0, 1), { share: 0.7, wide: 0.8 });
}

/* ------------------------------------------------------------------ */
/* The bridge, and the back of the drum                                 */
/* ------------------------------------------------------------------ */

// One arch over the channel. `middle` is how far out it stands in the bridge's
// frame; with `hasStars` its outer face has worn star tiles round the opening.
function addChannelArch(builder, frame, middle, hasStars) {
  const heap = builder.solid("pond");
  const { radius, spring, deck } = BRIDGE;
  const deep = 3.8;
  const arch = frame.inner(0, 0, middle);
  addArch(heap, arch.inner(0, -1.3, 0), { half: radius, spring: spring + 1.3, wide: 7.6, tall: deck + 1.13, deep, steps: builder.count(20, 0.8, 0.6), look: MOSSY, rimLook: CREAM, rough: 0.05 });
  for (const side of [1, -1]) {
    const face = arch.inner(0, 0, 0, ((1 - side) / 2) * Math.PI);
    const out = deep / 2 + 0.05;
    // Rounded worn ribs round the opening.
    for (const [reach, thick, off] of [[radius + 0.02, 0.17, 0], [radius + 0.62, 0.1, 0.04]]) {
      const rib = [];
      for (let step = 0; step <= 16; step += 1) {
        const turn = (Math.PI * step) / 16;
        const at = face.at(Math.cos(turn) * reach, spring + Math.sin(turn) * reach, out + off);
        rib.push([at[0], at[1], at[2], thick]);
      }
      addStem(heap, rib, builder.count(6, 0.8, 0.6), CREAM, 0.3);
    }
    // A carved band over it, and one of small tiles at the water.
    addUprightSheet(builder.tile("pond"), face.at(-7.5, 0, out + 0.03), face.at(7.5, 0, out + 0.03), deck - 0.52, deck - 0.1, TILES.band, 1.5, { colour: [176, 182, 158], kind: 0, moss: 0.5 });
    for (const [from, to] of [[-7.4, -radius - 0.3], [radius + 0.3, 7.4]]) {
      addUprightSheet(builder.tile("pond"), face.at(from, 0, out + 0.03), face.at(to, 0, out + 0.03), 0.2, 0.75, TILES.zigzag, 0.9, { colour: [196, 190, 180], kind: 0, moss: 0.4 });
    }
    if (hasStars && side === -1) {
      const cell = TILES.star;
      const count = 9;
      for (let part = 0; part < count; part += 1) {
        // Half of them have come off.
        if (part === 2 || part === 5 || part === 6) {
          continue;
        }
        addGrid(builder.tile("pond"), 3, 1, (across, along) => {
          const turn = Math.PI * (1 - (part + across) / count);
          const reach = radius + 0.72 + 1.35 * along;
          return face.at(Math.cos(turn) * reach, Math.min(deck - 0.56, spring + Math.sin(turn) * reach), out + 0.05);
        }, { colour: [176, 190, 184], kind: 0, moss: 0.62 }, [cell[0], cell[3], cell[2], cell[1]]);
      }
    }
    addCurtain(builder, "pond", face.at(-6.8, deck + 0.95, out), face.at(6.8, deck + 0.95, out), 2, face.way(0, 0, 1), { share: 0.42, wide: 1.4 });
  }
  builder.floor("pond", () => {
    addBlock(heap, arch, [-8, deck - 0.24, -deep / 2 - 0.14], [7.4, deck, deep / 2 + 0.14], CREAM, { rough: 0.05, chip: 0.08, cell: 1.3 });
  }, true);
  builder.floor("pond", () => {
    for (const side of [1, -1]) {
      addBlock(heap, arch, [-7.4, deck - 0.1, side * (deep / 2 - 0.2) - 0.16], [7, deck + 0.9, side * (deep / 2 - 0.2) + 0.16], MOSSY, { rough: 0.05, chip: 0.1, cell: 1.2 });
      addBlock(heap, arch, [-7.5, deck + 0.88, side * (deep / 2 - 0.2) - 0.24], [7.1, deck + 1.02, side * (deep / 2 - 0.2) + 0.24], CREAM, { rough: 0.05, chip: 0.08, cell: 1.3 });
    }
  }, true);
}

// The two arches over the channel, one behind the other, with a small side room
// on both banks between them.
function addBridge(builder) {
  const heap = builder.solid("pond");
  const frame = makeFrame(BRIDGE.x, 0, BRIDGE.z, BRIDGE.turn);
  const { radius, deck, apart } = BRIDGE;
  addChannelArch(builder, frame, 0, false);
  addChannelArch(builder, frame, -apart, true);
  for (const side of [-1, 1]) {
    const room = frame.inner(side * (radius + 1.5), -1, -apart / 2, (-side * Math.PI) / 2);
    addArch(heap, room, { half: 0.85, spring: 3, wide: 1.7, tall: deck + 0.62, deep: 2.4, steps: 8, look: MOSSY, rimLook: CREAM, rough: 0.04 });
    addBlock(heap, room, [-0.9, 0, -1.3], [0.9, 4.2, -1.1], { colour: [26, 34, 32], kind: KIND.concrete, moss: 0.4 }, { cell: 5, sides: [0] });
    // The way from one deck to the other over that room.
    builder.floor("pond", () => {
      addBlock(heap, frame, [side * 5.7 - 1.7, deck - 0.3, -apart + 1.7], [side * 5.7 + 1.7, deck - 0.14, -1.7], CREAM, { rough: 0.04, chip: 0.05, cell: 1.4 });
    }, true);
    addCurtain(builder, "pond", room.at(-1.6, deck + 0.9, 1.3), room.at(1.6, deck + 0.9, 1.3), 2.6, room.way(0, 0, 1), { share: 0.7, wide: 1.1 });
  }
  // Steps down to the garden.
  builder.floor("pond", () => {
    const steps = 14;
    for (let step = 0; step < steps; step += 1) {
      const high = deck - 0.06 - ((step + 1) * (deck - 2)) / steps;
      addBlock(heap, frame, [-8.5 - step * 0.46, -0.4, -1.4], [-7.98 - step * 0.46, high, 1.4], PALE, { rough: 0.03, chip: 0.05, cell: 1.4, sides: [0, 1, 3, 4] });
    }
  });
  addTuft(builder, "pond", frame.at(-6.6, deck, 0.9), 0.8, LEAVES.fern);
  addBush(builder, "pond", frame.at(6.2, deck, -0.6), 0.9, LEAVES.blue);
  addBush(builder, "pond", frame.at(-6, deck, -apart + 0.8), 0.8, LEAVES.lilac);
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
  // `doors` says for each bay: "" for an open arch, "door" for two carved leaves,
  // "lattice" for a screen.
  function addSide(side, count, width, doors) {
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
      if (doors[part] !== "") {
        const cell = TILES[doors[part]];
        const reach = width / 2 - 0.86;
        for (const face of [1, -1]) {
          addGrid(tiles, 1, 1, (across, along) => { return side.at(middle + face * (across * 2 - 1) * reach, 0.1 + along * (tall - 1.02), face * 0.06); }, { colour: [214, 196, 184], kind: 0, moss: 0.16 }, [cell[0], cell[3], cell[2], cell[1]]);
        }
        addBlock(heap, side, [middle - reach, -0.4, -0.12], [middle + reach, 0.14, 0.12], WOOD, { rough: 0.01, chip: 0.02, cell: 2 });
        continue;
      }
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
  addSide(near, bays, bay, ["", "lattice", "", "", ""]);
  addSide(back, bays, bay, ["door", "door", "", "door", "lattice"]);
  addSide(left, 3, wide / 3, ["", "", "lattice"]);
  addSide(right, 3, wide / 3, ["door", "", "door"]);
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
    }, { colour: [146, 98, 92], kind: 0, sway: 0.2, moss: 0.4 }, [cloth[0], cloth[3], cloth[2], cloth[1]]);
  }
  // Red cloths that hang inside.
  for (const [across, out, turn, long2] of [[-6.9, -2, 0.3, 2.8], [2.3, 1.6, 1.4, 2.5], [6.9, -1, -0.4, 3]]) {
    const hang = frame.inner(across, 0, out, turn);
    addGrid(builder.solid("garden"), 5, 4, (shareX, shareY) => {
      return hang.at((shareX - 0.5) * 1.9, tall - 0.1 - long2 * (1 - shareY), Math.sin(shareX * 9) * 0.12);
    }, (shareX, shareY) => { return { colour: [176, 46, 62], kind: KIND.cloth, sway: 0.35 * (1 - shareY) }; });
  }
  // Vines: thick curtains along the sides that face the garden, thinner behind.
  for (const [side, count, width, share, drop] of [[near, bays, bay, 0.7, 2.6], [back, bays, bay, 0.84, 2.4], [left, 3, wide / 3, 0.75, 2.4], [right, 3, wide / 3, 0.84, 2.4]]) {
    const half = (count * width) / 2;
    addCurtain(builder, "garden", side.at(-half, tall + 0.24, 0.3), side.at(half, tall + 0.24, 0.3), drop, side.way(0, 0, 1), { share, wide: 1.3, shade: 1.08 });
    addCurtain(builder, "garden", side.at(-half, tall + 0.2, 0.1), side.at(half, tall + 0.2, 0.1), drop * 0.5, side.way(0, 0, 1), { share: 0.62, wide: 1.2, shade: 1.08 });
    for (let clump = 0; clump < count * 3; clump += 1) {
      const across = ((clump + builder.random()) / (count * 3) - 0.5) * half * 2;
      addSpriteCard(builder.leaf("garden"), side.at(across, tall + 0.32, 0), 1.7, 1.5, builder.random() * 6, 0.85, LEAVES.clump, { colour: [214, 214, 208], kind: 0, sway: 0.05 }, [0, 1, 0]);
    }
  }
  // Cream paving in the grass, some of it gone.
  builder.floor("garden", () => {
    for (let slab = 0; slab < 40; slab += 1) {
      const across = (Math.floor(slab / 2) - 9.5) * 1.12;
      const deep = ((slab % 2) - 0.5) * 1.16 + 0.1 * Math.sin(slab * 7);
      if ((slab * 0.618) % 1 < 0.2) {
        continue;
      }
      const at = frame.at(across, 0, deep);
      addBlock(heap, makeFrame(at[0], heightAt(at[0], at[2]), at[2], PERGOLA.turn + 0.05 * Math.sin(slab * 3)), [-0.52, -0.3, -0.54], [0.52, 0.05 + 0.03 * Math.sin(slab * 5), 0.54], PALE, { rough: 0.02, chip: 0.04, cell: 1.2, sides: [0, 1, 2, 3, 4] });
    }
  });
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
function addStall(builder, place, turn, size, roof = DARK_METAL) {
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
    }, roof);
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

// The fountain before the pergola: a square pool with cut corners and a border of
// tiles, a drum with openings in it, a broad bowl and one great copper ball.
function addFountain(builder) {
  const heap = builder.solid("garden");
  const base = heightAt(FOUNTAIN.x, FOUNTAIN.z);
  const frame = makeFrame(FOUNTAIN.x, base, FOUNTAIN.z, FOUNTAIN.turn);
  const steps = builder.count(36, 0.8, 0.6);
  const { half } = FOUNTAIN;
  builder.floor("garden", () => {
    // Two broad steps and the wall, then the inside down to the pool's floor.
    addSquareRing(heap, frame, [[half + 2.1, -0.9], [half + 2.1, 0.14], [half + 2.06, 0.2], [half + 1.4, 0.21], [half + 1.36, 0.42], [half + 1.32, 0.46], [half + 0.8, 0.47], [half + 0.76, 0.52]], 2.9, PALE);
    addSquareRing(heap, frame, [[half + 0.72, 0.44], [half + 0.72, 0.94], [half + 0.8, 0.98], [half + 0.8, 1.06], [half + 0.7, 1.1]], 2.1, PALE);
    addSquareRing(heap, frame, [[half + 0.7, 1.1], [half - 0.3, 1.11]], 2.04, PALE);
    addSquareRing(heap, frame, [[half - 0.3, 1.11], [half - 0.34, 0.2]], 1.46, CONCRETE);
  });
  addSquareRing(builder.tile("garden"), frame, [[half + 0.66, 1.125], [half - 0.28, 1.135]], 2.02, { colour: [232, 228, 218], kind: 0, moss: 0.14 }, TILES.border, 0.94);
  addSquareRing(builder.tile("garden"), frame, [[half + 0.75, 0.56], [half + 0.75, 0.92]], 2.12, { colour: [176, 182, 162], kind: 0, moss: 0.4 }, TILES.band, 1);
  // Clipped hedges on its corners.
  for (const [across, out] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    for (let clump = 0; clump < 4; clump += 1) {
      const slide = (clump - 1.5) * 0.72;
      addBush(builder, "garden", frame.at(across * (half + 1.1) - across * Math.max(0, slide), 0.3, out * (half + 1.1) + out * Math.min(0, slide)), 0.78, [LEAVES.clump, LEAVES.lilac][clump % 2], { cards: 9 });
    }
  }
  // The drum: feet between dark openings, under and over them a moulding.
  addTurned(heap, frame, [[2.1, 0.1], [2.1, 0.95], [2, 1.02], [1.5, 1.04]], steps, GREEN_STONE, { rough: 0.02 });
  addTurned(heap, frame, [[1.16, 0.9], [1.16, 2.3]], steps, { colour: [30, 44, 42], kind: KIND.concrete, moss: 0.4 });
  for (let foot = 0; foot < 8; foot += 1) {
    const angle = (foot / 8) * Math.PI * 2;
    const post = frame.inner(Math.sin(angle) * 1.3, 0, Math.cos(angle) * 1.3, angle);
    addBlock(heap, post, [-0.24, 1, -0.24], [0.24, 2.28, 0.26], GREEN_STONE, { rough: 0.02, chip: 0.05, cell: 0.8, sides: [0, 2, 3] });
  }
  addTurned(heap, frame, [[1.5, 2.2], [1.68, 2.28], [1.68, 2.42], [1.4, 2.52], [1.3, 2.62], [1.7, 2.92], [2.02, 3.26], [2.1, 3.5], [2.06, 3.62], [1.94, 3.64], [1.86, 3.5], [0, 3.44]], steps, GREEN_STONE, { rough: 0.02 });
  addTurned(heap, frame, [[2.12, 3.42], [2.18, 3.5], [2.12, 3.58]], steps, PALE);
  // The ball lies on a bed of flowers.
  for (let clump = 0; clump < 9; clump += 1) {
    const angle = clump * 0.7;
    addBush(builder, "garden", frame.at(Math.sin(angle) * 1.02, 3.4, Math.cos(angle) * 1.02), 0.62, [LEAVES.lilac, LEAVES.clump, LEAVES.blue][clump % 3], { cards: 8 });
  }
  addBall(builder, "garden", frame.at(0, 3.72, 0), 1.12, 0);
}

/* ------------------------------------------------------------------ */
/* The stone lawn over the channel                                      */
/* ------------------------------------------------------------------ */

// The worn lawn of white stone between low kerbs, two tall concrete walls before
// it, a boardwalk over the drop, and a round pot with a wide shrub.
function addLawn(builder) {
  const heap = builder.solid("lawn");
  const frame = makeFrame(LAWN.x, LAWN.height, LAWN.z, LAWN.turn);
  const { halfWide, halfDeep } = LAWN;
  const { random } = builder;
  builder.floor("lawn", () => {
    for (const [from, to] of [[[-halfWide, -halfDeep], [halfWide, -halfDeep + 0.42]], [[-halfWide, halfDeep - 0.42], [halfWide, halfDeep]], [[-halfWide, -halfDeep + 0.44], [-halfWide + 0.42, halfDeep - 0.44]], [[halfWide - 0.42, -halfDeep + 0.44], [halfWide, halfDeep - 0.44]]]) {
      addBlock(heap, frame, [from[0], -0.9, from[1]], [to[0], 0.3, to[1]], PALE, { rough: 0.04, chip: 0.06, cell: 1.4 });
    }
    // Slabs of worn white stone; the grass has taken most of them.
    for (let row = 0; row < 8; row += 1) {
      for (let column = 0; column < 10; column += 1) {
        const chance = random();
        // Bare in the middle and toward the drop, all but gone along the walls.
        if (chance < 0.42 + 0.3 * Math.abs(Math.sin(row * 0.9 + column * 0.55))) {
          continue;
        }
        const across = -halfWide + 1.1 + column * 1.42;
        const deep = -halfDeep + 1.1 + row * 1.4;
        addBlock(heap, frame.inner(across, 0, deep, (random() - 0.5) * 0.05), [-0.68, -0.4, -0.67], [0.68, 0.02 + 0.1 * chance, 0.67], { colour: [154 + 16 * random(), 162 + 12 * random(), 150], kind: KIND.concrete, moss: 0.3 + 0.4 * random() }, { rough: 0.015, chip: 0.05, cell: 1.4, sides: [0, 1, 2, 3, 4] });
      }
    }
  });
  // Long grass with small white flowers between them.
  for (let tuft = 0; tuft < builder.count(70, 0.7, 0.3); tuft += 1) {
    addTuft(builder, "lawn", frame.at((random() - 0.5) * halfWide * 1.8, 0.02, (random() - 0.5) * halfDeep * 1.8), 0.4 + 0.4 * random(), LEAVES.grass, 3, 0.9);
  }
  // Loose dark pebbles.
  for (let pebble = 0; pebble < builder.count(44, 0.7, 0.4); pebble += 1) {
    const size = 0.07 + 0.14 * random();
    addBoulder(heap, frame.at((random() - 0.5) * halfWide * 1.9, 0.1, (random() - 0.5) * halfDeep * 1.9), [size, size * 0.6, size * 0.8], 4, pebble * 7 + 50, { colour: [70, 76, 78], kind: KIND.rock, moss: 0.2 }, pebble);
  }
  // The two walls that one comes in between, with ivy over their tops.
  for (const [across, deep, turn, long, tall] of [[-halfWide - 2.2, -4.2, 1.42, 6, 3], [-halfWide - 1.7, 4.3, 1.66, 5.4, 2.7]]) {
    const wall = frame.inner(across, 0, deep, turn);
    builder.floor("lawn", () => {
      addBlock(heap, wall, [-long / 2, -2.4, -0.3], [long / 2, tall, 0.3], CONCRETE, { rough: 0.03, chip: 0.1, cell: 1.3 });
    });
    for (const face of [1, -1]) {
      addCurtain(builder, "lawn", wall.at(-long / 2, tall + 0.05, face * 0.34), wall.at(long / 2, tall + 0.05, face * 0.34), 2, wall.way(0, 0, face), { share: 0.66, wide: 1.1 });
    }
  }
  // The brown boardwalk that stands out over the drop.
  const deck = frame.inner(1.2, 0.12, -halfDeep - 0.3);
  const deckHalf = 5;
  builder.floor("lawn", () => {
    const boards = builder.count(20, 0.8, 0.5);
    for (let board = 0; board < boards; board += 1) {
      const from = -deckHalf + (board / boards) * deckHalf * 2;
      addBlock(heap, deck, [from, -0.12, -6.6], [from + (deckHalf * 2) / boards - 0.03, 0.02 * (board % 2), 0.2], { ...BOARDS, colour: [104 + (board * 17) % 24, 78 + (board * 11) % 16, 58] }, { rough: 0.01, chip: 0.01, cell: 3.4 });
    }
  }, true);
  for (const across of [-deckHalf + 0.4, 0, deckHalf - 0.4]) {
    addBlock(heap, deck, [across - 0.14, -0.5, -6.6], [across + 0.14, -0.14, 0.4], WOOD, { rough: 0.02, chip: 0.03, cell: 2 });
    const top = deck.at(across, -0.4, -6.2);
    const foot = deck.at(across, -5.4, -0.6);
    addStem(heap, [[top[0], top[1], top[2], 0.14], [foot[0], foot[1], foot[2], 0.16]], 5, WOOD, 0.1);
  }
  addWoodRail(builder, "lawn", deck.at(-deckHalf, 0, -0.4), deck.at(-deckHalf, 0, -6.4));
  addWoodRail(builder, "lawn", deck.at(-deckHalf, 0, -6.4), deck.at(deckHalf, 0, -6.4));
  addWoodRail(builder, "lawn", deck.at(deckHalf, 0, -6.4), deck.at(deckHalf, 0, -0.4));
  // The round pot.
  const pot = frame.inner(halfWide - 2, 0, 1.4);
  addTurned(heap, pot, [[1.1, -0.2], [1.14, 0.1], [0.9, 0.2], [1.05, 0.5], [1.3, 0.86], [1.42, 0.94], [1.42, 1.1], [1.2, 1.12], [1.1, 0.96], [0, 0.98]], builder.count(28, 0.8, 0.6), PALE, { rough: 0.02 });
  for (const [across, deep, size, cell] of [[0, 0, 1.5, LEAVES.lilac], [0.7, 0.4, 1.2, LEAVES.lilac], [-0.7, -0.3, 1.2, LEAVES.clump], [0.1, -0.8, 1.1, LEAVES.lilac]]) {
    addBush(builder, "lawn", pot.at(across, 0.9, deep), size, cell, { cards: 16 });
  }
  addPine(builder, "lawn", frame.at(halfWide + 1.4, -0.4, halfDeep - 1), { tall: 5.4, reach: 3.2, lean: [1, 1], pads: 7 });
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

// A lamp post of iron with a round glass.
function addLamp(builder, place, turn) {
  const heap = builder.solid("garden");
  const frame = makeFrame(place[0], place[1], place[2], turn);
  addTurned(heap, frame, [[0.26, -0.3], [0.26, 0.24], [0.16, 0.34], [0.1, 0.5], [0.07, 1.2], [0.1, 1.26], [0.06, 1.34], [0.05, 3.6]], 8, IRON);
  const arm = [[0, 3.5, 0], [0.2, 3.95, 0], [0.62, 4.1, 0], [0.9, 3.9, 0]].map(([across, up, out]) => {
    const at = frame.at(across, up, out);
    return [at[0], at[1], at[2], 0.035];
  });
  addStem(heap, arm, 5, IRON, 0);
  addTurned(heap, frame.inner(0.9, 3.4, 0), [[0, 0], [0.12, 0.03], [0.17, 0.16], [0.13, 0.32], [0.05, 0.4]], 10, { colour: [236, 222, 190], kind: KIND.plaster, moss: 0, glow: 0.5 });
  addTurned(heap, frame.inner(0.9, 3.4, 0), [[0.2, 0.33], [0.1, 0.44], [0, 0.52]], 10, IRON);
}

// The square planter with a diamond of star tiles on a round pale step, on the
// bank beside the pond.
function addBankPlanter(builder) {
  const heap = builder.solid("pond");
  const place = [-9.6, heightAt(-9.6, 2.4), 2.4];
  const frame = makeFrame(place[0], place[1], place[2], 0.5);
  const steps = builder.count(30, 0.8, 0.6);
  builder.floor("pond", () => {
    addTurned(heap, frame, [[2.3, -0.8], [2.3, 0.1], [2.24, 0.17], [1.6, 0.19], [0, 0.2]], steps, { ...PALE, colour: [196, 194, 180] }, { rough: 0.02 });
    addSquareRing(heap, frame, [[1.26, 0.1], [1.26, 1.3], [1.36, 1.36], [1.36, 1.5], [1.1, 1.52], [1.06, 1.36], [0.1, 1.38]], 0.5, CONCRETE);
  });
  const star = TILES.star;
  for (let side = 0; side < 4; side += 1) {
    const face = frame.inner(0, 0, 0, (side * Math.PI) / 2);
    addGrid(builder.tile("pond"), 1, 1, (across, along) => {
      const right = across - 0.5;
      const up = along - 0.5;
      return face.at((right - up) * 0.62, 0.74 + (right + up) * 0.62, 1.29);
    }, PLAIN, [star[0], star[3], star[2], star[1]]);
  }
  addBush(builder, "pond", frame.at(0, 1.4, 0), 1.1, LEAVES.lilac, { cards: 14 });
  addBush(builder, "pond", frame.at(0.4, 1.4, 0.5), 0.8, LEAVES.clump, { cards: 10 });
  addTuft(builder, "pond", frame.at(1.7, 0.1, 1.2), 0.8, LEAVES.teal, 3);
}

// Everything in the garden between the pond and the great wall.
export function addGarden(builder) {
  addPillars(builder);
  addBridge(builder);
  addDrumBack(builder);
  addPergola(builder);
  addMound(builder);
  addFountain(builder);
  addLawn(builder);
  addBankPlanter(builder);

  // Puts something on the ground at a place.
  function onLand(pointX, pointZ, more = 0) {
    return [pointX, heightAt(pointX, pointZ) + more, pointZ];
  }
  // Copper balls: three by the maple, one at the steps of the mound.
  for (const [pointX, pointZ, radius, stand] of [[-10.8, -36.6, 1, 0.5], [-18.6, -35.4, 0.86, 0], [-12.4, -41.6, 0.92, 0], [-28.4, -33, 0.9, 0.4], [12.6, -39, 0.8, 0]]) {
    addBall(builder, "garden", onLand(pointX, pointZ), radius, stand);
  }
  // The deep red maple in its double cube.
  const size = 2.5;
  const maple = onLand(MAPLE.x, MAPLE.z);
  addPlanter(builder, "garden", maple, [size * 1.5, 0.9, size * 1.5], 0.5, LEAVES.grass, { bushes: 4 });
  addPlanter(builder, "garden", [maple[0], maple[1] + 0.7, maple[2]], [size, 1.5, size], 0.5, LEAVES.clump, { bushes: 4 });
  addBlossom(builder, "garden", [maple[0], maple[1] + 2.1, maple[2]], { tall: 7.6, tone: "orange", wide: 3, cards: 104, tint: [0.88, 0.50, 0.44] });
  // The stall with the round metal roof, and the red one by the fountain.
  addStall(builder, onLand(-8.6, -43.2), 2.5, 2.2);
  addStall(builder, onLand(-23.6, -60.6), 1.2, 2, { colour: [112, 44, 40], kind: KIND.metal, moss: 0.3 });
  for (const [pointX, pointZ, turn, wide] of [[-3.2, -34.6, 0.5, 1.5], [12.6, -36.6, 0.7, 1.4], [-24.4, -45, 0.86, 1.3], [0.6, -41.6, 0.9, 1.4]]) {
    addPost(builder, onLand(pointX, pointZ), turn, wide);
  }
  addLamp(builder, onLand(-7, -39.4), 2.2);
  addLamp(builder, onLand(-20.4, -50), 0.6);
  // Pots and hedges with lilac flowers.
  for (const [pointX, pointZ, size, cell, tall] of [[-10.6, -40, 1.5, LEAVES.lilac, 0.8], [-15.6, -50.4, 1.7, LEAVES.lilac, 0.8], [-20.6, -58.4, 1.3, LEAVES.clump, 0.7], [0.4, -45.8, 1.4, LEAVES.lilac, 0.7], [6.4, -39.4, 1.6, LEAVES.lilac, 0.9], [-27, -48.4, 1.5, LEAVES.clump, 0.8], [-25.4, -40.6, 1.4, LEAVES.blue, 0.8]]) {
    addPlanter(builder, "garden", onLand(pointX, pointZ), [size, tall, size], pointX, cell, { bushes: 3 });
  }
  // Benches of stone along the paths.
  for (const [pointX, pointZ, turn] of [[-1, -40.4, 2.27], [-17.6, -49.6, 0.2], [5.6, -34.4, 0.6]]) {
    const frame = makeFrame(pointX, heightAt(pointX, pointZ), pointZ, turn);
    addBlock(builder.solid("garden"), frame, [-1.1, 0.34, -0.28], [1.1, 0.52, 0.28], PALE, { chip: 0.05, cell: 0.8 });
    addBlock(builder.solid("garden"), frame, [-0.85, -0.2, -0.2], [-0.55, 0.38, 0.2], CONCRETE, { chip: 0.04, cell: 0.8 });
    addBlock(builder.solid("garden"), frame, [0.55, -0.2, -0.2], [0.85, 0.38, 0.2], CONCRETE, { chip: 0.04, cell: 0.8 });
  }
  // Pines: the one behind the copper woman, and a few more.
  addPine(builder, "pond", onLand(0.6, -24.6), { tall: 7.4, reach: 3.2, lean: [-1.2, 1], pads: 9, cards: 18 });
  addPine(builder, "garden", onLand(-10.4, -76), { tall: 5.6, reach: 3, lean: [1.4, 0.6], pads: 7 });
  addPine(builder, "garden", onLand(13.6, -43.4), { tall: 5.4, reach: 3.2, lean: [-1, 1], pads: 7 });
  addPine(builder, "pond", onLand(28, -24.6), { tall: 5.4, reach: 3, lean: [-1.4, 0.4], pads: 7 });
  // Bushes with lilac flowers on the drum's far side and along the wall.
  for (const [pointX, pointZ, size, cell] of [[-3.4, -20, 1.2, LEAVES.lilac], [-6.6, -20.4, 1, LEAVES.clump], [1, -19.4, 0.9, LEAVES.lilac], [-10.6, -21.4, 1.3, LEAVES.lilac], [2, -28.6, 1.3, LEAVES.clump], [14, -23.6, 1.2, LEAVES.blue], [8.4, -36.8, 1.3, LEAVES.lilac], [14, -31.6, 0.9, LEAVES.blue]]) {
    addBush(builder, "pond", onLand(pointX, pointZ), size, cell, { cards: 16 });
  }
  // The strings of flags.
  addBunting(builder, "pond", [HOUSE.x + 5, HOUSE.floor + 9.4, HOUSE.z + 3], [PILLARS[0].x - 0.8, PILLARS[0].top + 0.5, PILLARS[0].z + 0.6], 3.4);
  addBunting(builder, "pond", [PILLARS[0].x + 0.8, PILLARS[0].top + 0.6, PILLARS[0].z], [PILLARS[1].x - 0.6, PILLARS[1].top + 0.6, PILLARS[1].z + 1], 1.6);
  addBunting(builder, "pond", [PILLARS[1].x + 1, PILLARS[1].top + 0.4, PILLARS[1].z + 1], [33.6, 13.6, -21], 2.2);
}

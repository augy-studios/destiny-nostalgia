// Explore: the sunken garden at the Farm: the red wall that holds the yard up, with
// its pale coping, the two pillars and the worn steps between them, the round basin
// with the three-tiered fountain, and what is kept there: a broken cart, a barrow,
// a bent rig with a terminal, a second terminal, a lantern, the blue tent and the
// rusty tank by the garage.

import { countFor } from "../../fishing/scene-parts.js";
import { GARDEN_LEVEL, GARDEN_STEPS, GARDEN_WALLS, YARD_LEVEL } from "./the-farm-around-land.js";
import { BRICK, CLOTH, PLANK, ROCK, RUST, STEEL, lookOf } from "./the-farm-around-look.js";
import { BLACK, DARK_IRON, GREY, IRON, WHITE, addCrate, addDrum, addFlat, addHose, addSheet, addTurned, glowOf } from "./the-farm-around-parts.js";

// The basin: where it is, how wide, and how high its water stands.
export const FOUNTAIN = { x: -43, z: 51, radius: 4.5, water: GARDEN_LEVEL + 0.36 };

const WALL_BRICKS = [lookOf(BRICK, 1.9, [1.34, 0.98, 0.86], 0.25), lookOf(BRICK, 1.9, [1.16, 0.82, 0.72], 0.3), lookOf(BRICK, 1.9, [1.5, 1.12, 0.98], 0.2)];
const COPING = lookOf(ROCK, 2.4, [1.34, 1.32, 1.22], 0.5);
const PALE_STONE = lookOf(ROCK, 2, [1.28, 1.24, 1.12], 0.45);
const STEP_STONE = lookOf(ROCK, 2.2, [0.84, 0.76, 0.66], 0.5);
const DARK_STONE = lookOf(ROCK, 1.8, [0.42, 0.4, 0.38], 0.35);

/* ------------------------------------------------------------------ */
/* Wall, pillars and steps                                              */
/* ------------------------------------------------------------------ */

// One length of the wall along places [x, z]. lossAt(share) is how much of its height
// is gone there (metres), with `share` from 0 to 1 along it. Stones stand out of its
// face, and the coping is laid in blocks with a gap here and there.
function addWallLine(made, random, level, places, lossAt) {
  let whole = 0;
  for (let index = 1; index < places.length; index += 1) {
    whole += Math.hypot(places[index][0] - places[index - 1][0], places[index][1] - places[index - 1][1]);
  }
  let passed = 0;
  for (let index = 1; index < places.length; index += 1) {
    const from = places[index - 1];
    const to = places[index];
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const turn = -Math.atan2(to[1] - from[1], to[0] - from[0]);
    const pieces = Math.max(1, Math.round(long / 1.5));
    for (let piece = 0; piece < pieces; piece += 1) {
      const share = (piece + 0.5) / pieces;
      const loss = Math.max(0, lossAt((passed + share * long) / whole) + (random() - 0.5) * 0.06);
      const foot = GARDEN_LEVEL - 0.7;
      const tall = YARD_LEVEL + 0.34 - loss - foot;
      if (tall < 0.9) {
        continue;
      }
      made.moveTo(from[0] + (to[0] - from[0]) * share, foot, from[1] + (to[1] - from[1]) * share, turn);
      made.setFootShade(0.3);
      const wide = long / pieces;
      made.box(wide + 0.12, tall, 0.46 + random() * 0.05, 0, 0, 0, WALL_BRICKS[Math.floor(random() * 3)]);
      if (loss < 0.35) {
        made.box(wide - 0.02, 0.2 + random() * 0.04, 0.72 + random() * 0.05, (random() - 0.5) * 0.03, tall, (random() - 0.5) * 0.03, COPING, (random() - 0.5) * 0.03, (random() - 0.5) * 0.02);
      } else if (level > 0) {
        made.box(wide * 0.5, 0.2 + random() * 0.3, 0.42, (random() - 0.5) * wide * 0.5, tall - 0.04, 0, WALL_BRICKS[2], 0, (random() - 0.5) * 0.1);
      }
      // Bricks that stand out, on the garden's side and the other.
      for (let stone = 0; stone < level * 6; stone += 1) {
        const brick = WALL_BRICKS[stone % 3];
        made.box(0.2 + random() * 0.24, 0.09 + random() * 0.09, 0.56 + random() * 0.09, (random() - 0.5) * (wide - 0.3), 0.8 + random() * (tall - 1.05), 0, brick, 0, (random() - 0.5) * 0.08);
      }
    }
    passed += long;
  }
}

// A square pillar with a stepped cap at the head of the steps.
function addPillar(made, level, x, z) {
  made.moveTo(x, GARDEN_LEVEL - 0.5, z, 0.03);
  made.setFootShade(0.25);
  const top = YARD_LEVEL + 1.05 - GARDEN_LEVEL + 0.5;
  made.box(1.22, top, 1.22, 0, 0, 0, PALE_STONE);
  made.box(1.36, 0.36, 1.36, 0, YARD_LEVEL - GARDEN_LEVEL + 0.42, 0, PALE_STONE);
  made.box(1.6, 0.17, 1.6, 0, top, 0, COPING);
  made.box(1.44, 0.13, 1.44, 0, top + 0.17, 0, PALE_STONE);
  made.box(1.04, 0.13, 1.04, 0, top + 0.3, 0, COPING);
  made.box(0.7, 0.1, 0.7, 0, top + 0.43, 0, PALE_STONE);
  if (level > 0) {
    // Joints between its courses.
    for (const height of [0.9, 1.5, 2.1, 2.72]) {
      made.box(1.235, 0.03, 1.235, 0, height, 0, lookOf(ROCK, 1, [0.42, 0.4, 0.36]));
    }
  }
}

// A dark urn on a foot.
function addUrn(THREE, made, level, x, y, z) {
  made.moveTo(x, y, z);
  made.setFootShade(0.1);
  addTurned(THREE, made, [[0.34, 0], [0.34, 0.1], [0.16, 0.16], [0.13, 0.32], [0.36, 0.5], [0.46, 0.74], [0.4, 0.8], [0.56, 0.9], [0.54, 0.96], [0.36, 0.9], [0.05, 0.8]], 8 + level * 4, 0, 0, DARK_STONE);
}

// The steps, each tread of two or three worn slabs, between low brick cheeks.
function addSteps(THREE, made, random, level) {
  const { fromX, toX, topZ, footZ } = GARDEN_STEPS;
  const treads = 10;
  const rise = (YARD_LEVEL - GARDEN_LEVEL) / treads;
  const deep = (footZ - topZ) / treads;
  made.moveTo(0, 0, 0);
  made.setFootShade(0);
  for (let tread = 0; tread < treads; tread += 1) {
    const top = YARD_LEVEL + 0.02 - tread * rise;
    const z = topZ + (tread + 0.5) * deep;
    const cuts = [fromX + 0.1, fromX + 1.2 + random() * 0.6, fromX + 2.4 + random() * 0.5, toX - 0.1];
    for (let slab = 1; slab < cuts.length; slab += 1) {
      const light = 0.86 + random() * 0.3;
      made.box(cuts[slab] - cuts[slab - 1] - 0.015, 0.6, deep + 0.09 + random() * 0.03, (cuts[slab] + cuts[slab - 1]) / 2, top - 0.6 - random() * 0.02, z, lookOf(ROCK, 2.2, [0.86 * light, 0.77 * light, 0.66 * light], 0.5), (random() - 0.5) * 0.012);
    }
    // The nosing, worn pale.
    made.box(toX - fromX - 0.3, 0.05, 0.06, (fromX + toX) / 2, top - 0.075, z + deep / 2 + 0.05, STEP_STONE);
  }
  for (const x of [fromX - 0.22, toX + 0.22]) {
    for (let piece = 0; piece < 4; piece += 1) {
      const top = YARD_LEVEL + 0.3 - piece * 0.42;
      made.box(0.5, top - GARDEN_LEVEL + 0.5, 1.02, x, GARDEN_LEVEL - 0.5, topZ + 0.5 + piece * 1, WALL_BRICKS[piece % 3]);
      made.box(0.66, 0.14, 1.04, x, top, topZ + 0.5 + piece * 1, COPING);
    }
  }
  addPillar(made, level, fromX - 0.55, topZ - 0.2);
  addPillar(made, level, toX + 0.55, topZ - 0.2);
  addUrn(THREE, made, level, fromX - 1.5, YARD_LEVEL + 0.55, topZ + 1.1);
  addUrn(THREE, made, level, toX + 1.6, YARD_LEVEL + 0.55, topZ + 0.02);
  // Worn slabs that lead to the basin and on toward the shack.
  made.moveTo(0, 0, 0);
  made.setFootShade(0);
}

/* ------------------------------------------------------------------ */
/* The fountain                                                         */
/* ------------------------------------------------------------------ */

function addFountain(THREE, made, random, level) {
  const { x, z, radius } = FOUNTAIN;
  const sides = 20 + level * 14;
  made.moveTo(x, GARDEN_LEVEL, z);
  made.setFootShade(0);
  // The rim: an upright skirt, a rounded pale lip, and down into the water.
  addTurned(THREE, made, [[radius + 0.12, -0.5], [radius + 0.12, 0.08], [radius + 0.02, 0.14], [radius + 0.02, 0.34]], sides, 0, 0, lookOf(ROCK, 2, [0.92, 0.86, 0.76], 0.45));
  addTurned(THREE, made, [[radius + 0.02, 0.33], [radius + 0.2, 0.36], [radius + 0.24, 0.44], [radius + 0.18, 0.54], [radius - 0.16, 0.55], [radius - 0.24, 0.46], [radius - 0.18, 0.4], [radius - 0.16, -0.1]], sides, 0, 0, lookOf(ROCK, 1.7, [1.42, 1.38, 1.22], 0.3));
  // The floor under the water, and pads on it.
  made.round(radius - 0.1, radius - 0.1, 0.1, sides, 0, 0.04, 0, lookOf(ROCK, 3, [0.3, 0.34, 0.2]));
  for (let pad = 0; pad < 16 + level * 26; pad += 1) {
    const angle = random() * 6.283;
    const out = 1.9 + 2.2 * Math.sqrt(random());
    const size = 0.12 + random() * 0.17;
    const light = 0.7 + random() * 0.6;
    const corners = [];
    for (let corner = 0; corner < 6; corner += 1) {
      const heading = random() * 0.3 + (corner / 6.6) * 6.283;
      corners.push([Math.sin(angle) * out + Math.cos(heading) * size, Math.cos(angle) * out + Math.sin(heading) * size]);
    }
    addFlat(made, corners, 0.374 + (pad % 9) * 0.002, 0.012, lookOf(CLOTH, 3, [0.34 * light, 0.46 * light, 0.12 * light]));
  }
  // The middle: a footed base, two wide bowls, a neck, and the ring that has slid.
  const turned = 10 + level * 6;
  addTurned(THREE, made, [[1.25, 0], [1.25, 0.5], [1.1, 0.56], [0.95, 0.62], [0.95, 0.98], [1.34, 1.1], [1.72, 1.24], [1.76, 1.36], [1.6, 1.36], [1.2, 1.24], [0.7, 1.2]], turned, 0, 0, DARK_STONE);
  addTurned(THREE, made, [[0.56, 1.1], [0.5, 1.5], [0.6, 1.62], [1.02, 1.74], [1.24, 1.86], [1.26, 1.97], [1.12, 1.97], [0.8, 1.88], [0.3, 1.84]], turned, 0, 0, DARK_STONE);
  addTurned(THREE, made, [[0.32, 1.8], [0.24, 2.05], [0.36, 2.2], [0.3, 2.3], [0.05, 2.32]], turned, 0, 0, DARK_STONE);
  for (let block = 0; block < 6; block += 1) {
    const angle = (block / 6) * 6.283;
    made.box(0.3, 0.95, 0.34, Math.sin(angle) * 1.12, 0.1, Math.cos(angle) * 1.12, DARK_STONE, angle);
  }
  // The tilted ring on top, with a snapped spout through it.
  made.moveTo(x, GARDEN_LEVEL + 2.3, z, 0.5, 0.34, 0.3);
  addTurned(THREE, made, [[0.42, 0], [0.66, 0.02], [0.74, 0.12], [0.7, 0.26], [0.56, 0.3], [0.46, 0.24], [0.42, 0]], turned, 0, 0, DARK_STONE);
  made.beam([-0.5, 0.18, -0.1], [0.62, 0.42, 0.14], 0.17, lookOf(ROCK, 1.4, [0.92, 0.9, 0.84]));
}

/* ------------------------------------------------------------------ */
/* What is kept there                                                   */
/* ------------------------------------------------------------------ */

// A spoked wooden wheel standing upright, its axle along z.
export function addSpokedWheel(farm, level, x, y, z, radius, look) {
  const pieces = 12 + level * 4;
  for (let piece = 0; piece < pieces; piece += 1) {
    const angle = (piece / pieces) * 6.283;
    const next = ((piece + 1) / pieces) * 6.283;
    farm.beam([x + Math.cos(angle) * radius, y + Math.sin(angle) * radius, z], [x + Math.cos(next) * radius, y + Math.sin(next) * radius, z], 0.09, look, 0.1);
  }
  for (let spoke = 0; spoke < 10; spoke += 1) {
    const angle = (spoke / 10) * 6.283;
    farm.beam([x, y, z], [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius, z], 0.082, look, 0.05);
  }
  farm.box(0.26, 0.26, 0.24, x, y - 0.13, z, look);
}

// The broken cart: one large wheel left, its bed down on the other side.
function addCart(farm, level, x, z) {
  const wood = lookOf(PLANK, 1.8, [1.0, 0.68, 0.46], 0.2);
  const rusty = lookOf(PLANK, 1.8, [0.84, 0.44, 0.28], 0.1);
  farm.moveTo(x, GARDEN_LEVEL + 0.02, z, 0.5, 0.17, -0.12);
  farm.setFootShade(0.15);
  farm.box(3, 0.1, 1.5, 0.5, 0.78, 0, wood);
  for (const side of [-0.76, 0.76]) {
    for (const height of [0.9, 1.14, 1.38]) {
      farm.box(2.9, 0.2, 0.06, 0.5, height, side, wood, 0, (height - 1.14) * 0.04);
    }
    for (const post of [-0.8, 0.5, 1.8]) {
      farm.box(0.09, 0.86, 0.12, post, 0.74, side * 1.05, rusty);
    }
  }
  farm.box(0.06, 0.5, 1.5, 1.98, 0.9, 0, wood);
  for (const side of [-0.4, 0.4]) {
    farm.beam([-1, 0.8, side], [-2.9, 0.16, side * 1.2], 0.1, wood);
  }
  addSpokedWheel(farm, level, -0.2, 0.76, 1.02, 0.76, rusty);
  // The tail board has come off and leans on the bed.
  farm.moveTo(x + 2.2, GARDEN_LEVEL, z - 0.7, 0.3, 0, -0.5);
  for (let board = 0; board < 4; board += 1) {
    farm.box(1.3, 0.07, 0.3, 0.3, 0.1, -0.5 + board * 0.32, wood);
  }
}

// The rusty barrow, tipped forward.
function addBarrow(farm, made, level, x, z) {
  made.moveTo(x, GARDEN_LEVEL + 0.05, z, 2.3, 0, 0.1);
  made.setFootShade(0.1);
  const tin = lookOf(RUST, 1.8, [1.1, 0.7, 0.52]);
  made.slab([[-0.6, 0.42, 0.34], [0.55, 0.42, 0.34], [0.55, 0.42, -0.34], [-0.6, 0.42, -0.34]], 0.05, tin);
  for (const side of [-1, 1]) {
    const corners = [[-0.6, 0.4, side * 0.33], [0.55, 0.4, side * 0.33], [0.85, 0.78, side * 0.5], [-0.8, 0.78, side * 0.5]];
    if (side < 0) {
      corners.reverse();
    }
    made.slab(corners, 0.04, tin);
    farm.moveTo(x, GARDEN_LEVEL + 0.05, z, 2.3, 0, 0.1);
    farm.beam([0.9, 0.24, side * 0.12], [-1.7, 0.52, side * 0.42], 0.09, lookOf(PLANK, 1.4, [0.9, 0.74, 0.5]));
  }
  made.slab([[0.55, 0.4, -0.33], [0.55, 0.4, 0.33], [0.85, 0.78, 0.5], [0.85, 0.78, -0.5]], 0.04, tin);
  const wheel = made.makeRound(0.24, 0.24, 0.1, 10);
  wheel.rotateX(Math.PI / 2);
  wheel.translate(0.92, 0.22, 0);
  made.add(wheel, DARK_IRON);
}

// A terminal: a tall hood with a lamp, a round badge, a slanted screen and a keypad.
function addTerminal(made, level, x, z, turn, height = 0) {
  made.moveTo(x, GARDEN_LEVEL + height, z, turn);
  made.setFootShade(0.1);
  const orange = lookOf(RUST, 2, [1.5, 0.86, 0.4]);
  made.box(0.92, 0.12, 0.7, 0, 0, 0, GREY);
  made.box(0.78, 2.5, 0.3, 0, 0.1, -0.16, lookOf(STEEL, 2, [0.3, 0.32, 0.33]));
  made.box(0.94, 0.12, 0.62, 0, 2.58, -0.02, orange);
  for (const side of [-0.43, 0.43]) {
    made.box(0.07, 2.5, 0.36, side, 0.1, -0.13, orange);
  }
  made.box(0.7, 0.05, 0.3, 0, 2.5, 0.06, glowOf([1.7, 1.25, 0.7]));
  made.box(0.64, 0.7, 0.05, 0, 1.68, 0.02, lookOf(STEEL, 1, [0.86, 0.88, 0.86]));
  if (level > 0) {
    made.slab([[-0.2, 2.24, 0.06], [0, 1.86, 0.06], [0.2, 2.24, 0.06], [0, 2.1, 0.06]], 0.01, BLACK);
  }
  made.slab([[-0.32, 1.02, 0.36], [0.32, 1.02, 0.36], [0.32, 1.42, 0.1], [-0.32, 1.42, 0.1]], 0.05, lookOf(STEEL, 1, [0.2, 0.22, 0.24]));
  made.slab([[-0.26, 1.09, 0.33], [0.26, 1.09, 0.33], [0.26, 1.38, 0.14], [-0.26, 1.38, 0.14]], 0.02, glowOf([0.25, 0.52, 0.6]));
  made.box(0.5, 0.9, 0.3, 0, 0.12, 0.14, GREY);
}

// The bent rig by the steps: a hoop of plates, orange over flaking green, on a dark
// frame, with hoses that hang from it.
function addRig(THREE, made, random, level, x, z, turn) {
  made.moveTo(x, GARDEN_LEVEL, z, turn);
  made.setFootShade(0.15);
  const pieces = 9;
  const places = [];
  for (let piece = 0; piece <= pieces; piece += 1) {
    const angle = -0.25 + (piece / pieces) * 2.35;
    places.push([-1.7 + Math.sin(angle) * 0.3 + (1 - Math.cos(angle)) * 1.5, 0.3 + Math.sin(angle) * 2.35]);
  }
  for (let piece = 0; piece < pieces; piece += 1) {
    const from = places[piece];
    const to = places[piece + 1];
    let look = lookOf(RUST, 1.8, [1.5, 0.92, 0.42]);
    if (piece % 3 === 0) {
      look = lookOf(STEEL, 1.6, [0.34, 0.44, 0.24], 0.3);
    }
    for (const side of [-0.42, 0.42]) {
      made.beam([from[0], from[1], side], [to[0], to[1], side], 0.24, look, 0.1);
    }
    if (piece % 2 === 0) {
      made.beam([(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, -0.42], [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, 0.42], 0.1, DARK_IRON);
    } else {
      made.slab([[from[0] + 0.05, from[1], -0.36], [from[0] + 0.05, from[1], 0.36], [to[0] + 0.05, to[1], 0.36], [to[0] + 0.05, to[1], -0.36]], 0.04, look);
    }
  }
  made.box(1.5, 0.16, 1.2, -0.9, 0, 0, BLACK);
  made.box(0.7, 1.2, 0.8, -0.7, 0.14, 0, lookOf(STEEL, 1.6, [0.26, 0.3, 0.3]));
  made.box(0.5, 0.3, 0.6, -0.7, 1.34, 0, GREY);
  if (level > 0) {
    addHose(THREE, made, [[-1.2, 2.2, 0.1], [-0.9, 1.1, 0.4], [-0.5, 0.5, 0.6], [0.1, 0.1, 0.7], [0.9, 0.06, 0.4]], 0.09, 10, 5, BLACK);
    addHose(THREE, made, [[-0.9, 2.5, -0.2], [-0.4, 1.4, -0.4], [0.2, 0.8, -0.2]], 0.07, 8, 5, BLACK);
  }
}

// Builds the whole garden. heightAt(x, z) is the ground.
export function addGarden(THREE, { farm, made, random, quality, heightAt }) {
  const level = countFor(quality, 2, 1, 0);
  addWallLine(made, random, level, GARDEN_WALLS[0], function whole() {
    return 0;
  });
  addWallLine(made, random, level, GARDEN_WALLS[1], function broken(share) {
    return Math.max(0, share - 0.52) * 3.6 * (0.6 + 0.8 * random());
  });
  addSteps(THREE, made, random, level);
  addFountain(THREE, made, random, level);
  // Broken paving from the foot of the steps to the shack.
  const stones = 16 + level * 14;
  made.moveTo(0, 0, 0);
  made.setFootShade(0);
  for (let stone = 0; stone < stones; stone += 1) {
    const share = stone / stones;
    let x = -48 + Math.sin(share * 9) * 0.9 + (random() - 0.5) * 1.6;
    let z = 46.6 + share * 14;
    if (share > 0.6) {
      x += (share - 0.6) * 14;
    }
    if (stone % 4 === 3) {
      x = -36 + random() * 5;
      z = 56 + random() * 7;
    }
    const size = 0.4 + random() * 0.45;
    const light = 0.8 + random() * 0.4;
    const corners = [];
    const around = 5 + Math.floor(random() * 3);
    for (let corner = 0; corner < around; corner += 1) {
      const heading = (corner / around) * 6.283;
      const reach = size * (0.75 + random() * 0.4);
      corners.push([x + Math.cos(heading) * reach * 1.2, z + Math.sin(heading) * reach]);
    }
    addFlat(made, corners, heightAt(x, z) + 0.06 + random() * 0.03, 0.3, lookOf(ROCK, 2.4, [1.06 * light, 1.02 * light, 0.92 * light], 0.5));
  }
  addRig(THREE, made, random, level, -51.2, 48.4, 2.5);
  addTerminal(made, level, -51.4, 46.2, 0.7);
  addTerminal(made, level, -37, 43.6, 0.1);
  addCrate(made, level, -49.6, GARDEN_LEVEL + 0.05, 47.6, 0.4, 1.3, 0.62, 0.7, 0);
  addCrate(made, level, -40, GARDEN_LEVEL + 0.02, 43.6, -0.15, 1.3, 0.6, 0.7, 2);
  addCart(farm, level, -53.6, 56.4);
  addBarrow(farm, made, level, -52.9, 51.8);
  // The lantern on its bent pole.
  farm.moveTo(-45.6, GARDEN_LEVEL - 0.2, 60.4, 0.6);
  farm.setFootShade(0.1);
  farm.beam([0, 0, 0], [0.1, 2.7, 0], 0.11, lookOf(PLANK, 1.6, [0.7, 0.56, 0.42]));
  farm.beam([0.1, 2.6, 0], [0.75, 2.72, 0], 0.09, lookOf(PLANK, 1.6, [0.7, 0.56, 0.42]));
  made.moveTo(-45.6, GARDEN_LEVEL - 0.2, 60.4, 0.6);
  made.setFootShade(0);
  made.box(0.24, 0.3, 0.24, 0.7, 2.24, 0, glowOf([1.7, 0.95, 0.4]));
  made.box(0.32, 0.06, 0.32, 0.7, 2.54, 0, DARK_IRON);
  made.box(0.3, 0.05, 0.3, 0.7, 2.2, 0, DARK_IRON);
  // The rusty tank that lies by the garage, on two sleepers.
  const lying = made.makeRound(0.95, 0.95, 3.6, 12 + level * 7);
  lying.rotateZ(Math.PI / 2);
  made.moveTo(-32.8, GARDEN_LEVEL + 1.2, 46.6, 0.35);
  made.add(lying, lookOf(RUST, 3, [1.3, 0.8, 0.56]));
  for (const side of [-1.1, 0, 1.1]) {
    const band = made.makeRound(1, 1, 0.12, 12 + level * 7);
    band.rotateZ(Math.PI / 2);
    band.translate(side, 0, 0);
    made.add(band, IRON);
  }
  for (const side of [-1.1, 1.1]) {
    made.box(0.3, 0.5, 1.8, side, -1.25, 0, DARK_STONE);
  }
  // The blue tent with crates under it.
  made.moveTo(-26, heightAt(-26, 53), 53, 0.35);
  made.setFootShade(0.05);
  const blue = lookOf(CLOTH, 2.6, [0.46, 0.56, 0.78]);
  for (const side of [-1, 1]) {
    addSheet(THREE, made, 6, 2 + level, 5, 2.6, blue, function placeAt(across, down) {
      const sag = 0.16 * Math.sin(across * Math.PI * 2) * down;
      return [side * (across - 0.5) * 5, 2.5 - down * 1.25 - 0.22 * Math.sin(across * Math.PI) * (1 - down) + sag, side * down * 1.9];
    });
    for (const post of [-2.3, 2.3]) {
      made.beam([post, 0, side * 1.9], [post, 1.3, side * 1.9], 0.09, GREY);
    }
  }
  for (const post of [-2.45, 2.45]) {
    made.beam([post, 0, 0], [post, 2.56, 0], 0.09, GREY);
  }
  addCrate(made, level, -26.8, heightAt(-26.8, 53), 53, 0.4, 1.4, 0.8, 0.8, 1);
  addCrate(made, level, -25, heightAt(-25, 52.4), 52.4, 0.2, 1, 0.6, 0.7, 0);
  addDrum(made, level, -28.6, heightAt(-28.6, 51.6), 51.6, 0.32, 0.95, IRON);
  addDrum(made, level, -38.8, heightAt(-38.8, 62.6), 62.4, 0.32, 0.95, WHITE);
}

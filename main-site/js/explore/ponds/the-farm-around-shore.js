// Explore: what stands on the lawn between the farmhouse and the lake: the brown
// headland rock that hangs over, the mesh cage with its racks at its foot, the tall
// white machine on its round base, the timber deck with red seats sunk into it, and
// the floor of dark six-sided plates before the porch.

import { countFor } from "../../fishing/scene-parts.js";
import { BRICK, CELL, CLOTH, PLANK, ROCK, RUST, STEEL, lookOf } from "./the-farm-around-look.js";
import { BLACK, DARK_IRON, GREY, WHITE, addCrate, addDrum, addFlat, addHexPlates, addTurned, glowOf } from "./the-farm-around-parts.js";
import { addBoulder } from "./the-farm-around-rock.js";

export const LAWN_DECK = { fromX: -24, toX: -13, fromZ: -8, toZ: 1, rise: 1 };
export const CAGE = { x: -44, z: 1 };
export const MACHINE = { x: -36, z: -5 };

const TIMBER = lookOf(PLANK, 2.2, [0.84, 0.62, 0.46], 0.15);
const BROWN_ROCK = [1.0, 0.8, 0.62];

// The rock itself, for the pile of rocks: a foot, a broad head that hangs over it to
// the yard and the lake, ledges round it and scree.
export function addShoreRock(THREE, pile, { quality, random, heightAt }) {
  const large = countFor(quality, 4, 2, 1);
  const middling = countFor(quality, 3, 2, 1);
  const small = countFor(quality, 2, 1, 0);
  for (const [x, z, y, wide, tall, deep, turn, detail] of [
    [-51.4, -2.4, 3.6, 3.7, 4.2, 3.5, 0.2, large], [-50.4, -2.2, 8.2, 4.8, 3.3, 4.1, -0.15, large], [-53.6, -4, 9.6, 3.6, 2.7, 3.4, 0.5, large],
    [-55.6, -1.4, 3.4, 3, 2.6, 2.7, 0.7, middling], [-49.2, 1.2, 2.9, 2.8, 1.2, 1.7, 0.3, middling], [-47.4, -4.6, 2.8, 2.4, 1.1, 2.1, -0.4, middling], [-54, 1.6, 3.2, 2.8, 1.5, 1.9, -0.2, middling],
  ]) {
    addBoulder(THREE, pile, random, { x, y, z, wide, tall, deep, turn, square: 0.62, layers: 0.7, detail, moss: 0.22, tint: BROWN_ROCK });
  }
  const count = countFor(quality, 34, 14, 6);
  for (let stone = 0; stone < count; stone += 1) {
    const angle = -0.6 + random() * 3.4;
    const out = 3.6 + random() * 3.4;
    const x = -50.4 + Math.sin(angle) * out;
    const z = -1 + Math.cos(angle) * out;
    if (!(x > -46.4 && z > -1.2 && z < 3)) {
      const size = 0.25 + random() * random() * 0.8;
      addBoulder(THREE, pile, random, { x, y: heightAt(x, z) + size * 0.2, z, wide: size, tall: size * 0.62, deep: size * 0.8, turn: random() * 6.283, square: 0.5, layers: 0.5, detail: small, moss: 0.3, tint: BROWN_ROCK });
    }
  }
}

// The cage: a frame of tube with nets over it, racks of rifles, olive crates, a
// lamp, a round target, and a few plates before it.
function addCage(made, cards, random, level, heightAt) {
  const { x, z } = CAGE;
  const ground = heightAt(x, z);
  const turn = 0.25;
  made.moveTo(x, ground, z, turn);
  made.setFootShade(0.1);
  const wide = 1.6;
  const deep = 1.05;
  const tall = 2.35;
  for (const sideX of [-wide, 0, wide]) {
    for (const sideZ of [-deep, deep]) {
      made.beam([sideX, 0, sideZ], [sideX, tall, sideZ], 0.1, BLACK);
    }
    made.beam([sideX, tall, -deep], [sideX, tall, deep], 0.1, BLACK);
  }
  for (const height of [0.08, 1.2, tall]) {
    for (const sideZ of [-deep, deep]) {
      if (height !== 1.2 || sideZ < 0) {
        made.beam([-wide, height, sideZ], [wide, height, sideZ], 0.09, BLACK);
      }
    }
    for (const sideX of [-wide, wide]) {
      made.beam([sideX, height, -deep], [sideX, height, deep], 0.09, BLACK);
    }
  }
  made.box(wide * 2, 0.06, deep * 2, 0, 0.02, 0, DARK_IRON);
  // Its back is dark cloth, the other sides and the top are net.
  made.box(wide * 2 - 0.1, tall - 0.2, 0.04, 0, 0.1, -deep + 0.09, lookOf(CLOTH, 2, [0.16, 0.14, 0.13]));
  const cosine = Math.cos(turn);
  const sine = Math.sin(turn);
  // A place in the cage's frame as a place of the map.
  function placed([acrossX, height, acrossZ]) {
    return [x + acrossX * cosine + acrossZ * sine, ground + height, z - acrossX * sine + acrossZ * cosine];
  }
  const nets = [
    [[-wide, tall + 0.05, deep], [wide, tall + 0.05, deep], [wide, tall + 0.05, -deep], [-wide, tall + 0.05, -deep]],
    [[-wide - 0.04, 0.1, -deep], [-wide - 0.04, 0.1, deep], [-wide - 0.04, tall, deep], [-wide - 0.04, tall, -deep]],
    [[wide + 0.04, 0.1, deep], [wide + 0.04, 0.1, -deep], [wide + 0.04, tall, -deep], [wide + 0.04, tall, deep]],
  ];
  for (const net of nets) {
    cards.addCard(net.map(placed), CELL.net, [0.12, 0.12, 0.13], [0, 0.6, 0.6]);
  }
  // Rifles in their rack, seen from the front as dark bars with a stock.
  for (let rifle = 0; rifle < 4 + level * 3; rifle += 1) {
    const across = -1.3 + rifle * (2.4 / (3 + level * 3));
    made.beam([across, 1.15, -deep + 0.3], [across + 0.05, 2.1, -deep + 0.16], 0.085, GREY, 0.05);
    made.box(0.08, 0.34, 0.14, across, 0.98, -deep + 0.32, lookOf(PLANK, 1, [0.5, 0.3, 0.2]));
  }
  made.box(2.8, 0.07, 0.3, 0, 0.92, -deep + 0.32, DARK_IRON);
  for (let bench = 0; bench < 2; bench += 1) {
    const olive = lookOf(STEEL, 1.5, [0.5, 0.54, 0.36]);
    made.box(1.36, 0.62, 0.66, -0.74 + bench * 1.46, 0.1, 0.5, olive);
    for (const side of [-0.42, 0, 0.42]) {
      made.box(0.09, 0.14, 0.04, -0.74 + bench * 1.46 + side, 0.46, 0.845, lookOf(STEEL, 1, [0.9, 0.88, 0.8]));
    }
    made.box(0.5, 0.2, 0.34, -0.9 + bench * 1.5, 0.73, 0.5, lookOf(STEEL, 1, [0.66, 0.68, 0.62]), 0.1);
  }
  // The round metal target leaning in the corner.
  made.moveTo(...placed([0.5, 1.25, 0]), turn, Math.PI / 2 - 0.2);
  for (const [radius, low] of [[0.42, 0], [0.32, 0.04], [0.18, 0.08], [0.07, 0.12]]) {
    made.round(radius, radius, 0.04, 14 + level * 4, 0, low, 0, lookOf(STEEL, 1, [1.1 - low * 3, 1.1 - low * 3, 1.06 - low * 3]));
  }
  // The lamp on the grass, a drum, plates and more crates.
  const lamp = placed([-0.6, 0, 1.8]);
  made.moveTo(lamp[0], heightAt(lamp[0], lamp[2]), lamp[2]);
  made.box(0.24, 0.12, 0.24, 0, 0, 0, BLACK);
  made.box(0.16, 0.36, 0.16, 0, 0.12, 0, glowOf([1.7, 1.6, 1.4]));
  made.box(0.24, 0.1, 0.24, 0, 0.48, 0, BLACK);
  addHexPlates(made, level, { x: x + 1.4, z: z + 3.2, turn: 0.4, size: 1.05, spots: [[0, 0], [1, 0], [0, 1]], heightAt });
  addDrum(made, level, x - 2.3, heightAt(x - 2.3, z + 0.9), z + 0.9, 0.32, 0.95, GREY);
  addCrate(made, level, x + 2.7, heightAt(x + 2.7, z - 0.6), z - 0.6, 1.2, 1.4, 0.7, 0.8, 2);
}

// The tall white machine: a round base with red cases on it, a turned stem of drums
// and joints, and an upper tube that bends over like a swan's neck.
function addMachine(THREE, made, level, heightAt) {
  const { x, z } = MACHINE;
  const ground = heightAt(x, z);
  const sides = 12 + level * 7;
  const red = lookOf(STEEL, 1.6, [0.66, 0.22, 0.17]);
  made.moveTo(x, ground, z, 0.5);
  made.setFootShade(0.1);
  addTurned(THREE, made, [[2.5, -0.2], [2.5, 0.22], [2.3, 0.36], [1.5, 0.42], [1.4, 0.62], [0.8, 0.66]], sides, 0, 0, WHITE);
  for (let block = 0; block < 6; block += 1) {
    const angle = (block / 6) * 6.283 + 0.3;
    made.box(0.7, 0.34, 0.5, Math.sin(angle) * 2, 0.32, Math.cos(angle) * 2, WHITE, angle);
    if (block % 2 === 0) {
      made.box(0.9, 0.5, 0.6, Math.sin(angle) * 3, 0, Math.cos(angle) * 3, red, angle + 0.2);
      made.box(0.94, 0.08, 0.64, Math.sin(angle) * 3, 0.2, Math.cos(angle) * 3, BLACK, angle + 0.2);
    }
  }
  addTurned(THREE, made, [[0.72, 0.6], [0.76, 1.3], [0.62, 1.44], [0.62, 1.8], [0.8, 1.9], [0.8, 2.36], [0.5, 2.5], [0.46, 3]], sides, 0, 0, WHITE);
  made.round(0.66, 0.66, 0.14, sides, 0, 1.56, 0, BLACK);
  made.round(0.84, 0.84, 0.1, sides, 0, 2.08, 0, GREY);
  for (const side of [-0.7, 0.7]) {
    made.box(0.26, 0.9, 0.4, side, 1.2, 0, WHITE);
    made.beam([side, 2, 0], [side * 0.5, 3.1, 0], 0.17, GREY);
  }
  // The neck in short drums, each a little further round, ending in a dark mouth.
  const pieces = 7;
  let at = [0, 3];
  for (let piece = 0; piece < pieces; piece += 1) {
    const lean = piece * 0.4;
    const next = [at[0] + Math.sin(lean) * 0.62, at[1] + Math.cos(lean) * 0.62];
    const drum = made.makeRound(0.4 - piece * 0.008, 0.44 - piece * 0.008, 0.62, sides);
    drum.rotateX(lean);
    drum.translate(0, (at[1] + next[1]) / 2, (at[0] + next[0]) / 2);
    let look = WHITE;
    if (piece % 3 === 2) {
      look = lookOf(STEEL, 1.4, [0.16, 0.24, 0.42]);
    }
    made.add(drum, look);
    const ring = made.makeRound(0.47, 0.47, 0.09, sides);
    ring.rotateX(lean);
    ring.translate(0, at[1], at[0]);
    made.add(ring, GREY);
    at = next;
  }
  const mouth = made.makeRound(0.5, 0.36, 0.5, sides);
  mouth.rotateX(pieces * 0.4 + 0.1);
  mouth.translate(0, at[1] - 0.2, at[0]);
  made.add(mouth, BLACK);
  // A smaller one further out, still folded.
  made.moveTo(x - 2.6, heightAt(x - 2.6, z - 3.6), z - 3.6, 0.2);
  addTurned(THREE, made, [[1.1, -0.2], [1.1, 0.26], [0.7, 0.34], [0.4, 0.4], [0.4, 1.5], [0.52, 1.6], [0.52, 1.9], [0.2, 2.1], [0.02, 2.16]], sides, 0, 0, WHITE);
  made.round(0.44, 0.44, 0.1, sides, 0, 0.9, 0, BLACK);
}

// The timber deck by the lake with a sunken place of red seats in its middle, steps
// toward the house and a row of posts behind it.
function addDeck(farm, made, random, level, heightAt) {
  const { fromX, toX, fromZ, toZ, rise } = LAWN_DECK;
  const middleX = (fromX + toX) / 2;
  const middleZ = (fromZ + toZ) / 2;
  const ground = heightAt(middleX, toZ + 1);
  const top = ground + rise;
  farm.moveTo(0, top, 0);
  farm.setFootShade(0);
  made.moveTo(0, top, 0);
  made.setFootShade(0);
  // The hole: 5 by 3.6 metres.
  const hole = { fromX: middleX - 2.6, toX: middleX + 2.6, fromZ: middleZ - 1.9, toZ: middleZ + 1.7 };
  const boards = 16 + level * 14;
  for (let board = 0; board < boards; board += 1) {
    const x = fromX + ((board + 0.5) / boards) * (toX - fromX);
    const light = 0.78 + random() * 0.4;
    const look = lookOf(PLANK, 2.2, [1.0 * light, 0.72 * light, 0.52 * light], 0.12, true);
    const wide = (toX - fromX) / boards - 0.02;
    if (x > hole.fromX && x < hole.toX) {
      farm.box(wide, 0.1, hole.fromZ - fromZ, x, -0.1 + random() * 0.012, (hole.fromZ + fromZ) / 2, look);
      farm.box(wide, 0.1, toZ - hole.toZ, x, -0.1 + random() * 0.012, (hole.toZ + toZ) / 2, look);
    } else {
      farm.box(wide, 0.1, toZ - fromZ + (random() - 0.5) * 0.14, x, -0.1 + random() * 0.012, middleZ, look);
    }
  }
  // Its sides, on posts that go into the bank.
  for (const [from, to] of [[[fromX, toZ], [toX, toZ]], [[fromX, fromZ], [toX, fromZ]], [[fromX, fromZ], [fromX, toZ]], [[toX, fromZ], [toX, toZ]]]) {
    farm.beam([from[0], -0.28, from[1]], [to[0], -0.28, to[1]], 0.2, TIMBER, 0.32);
    farm.beam([from[0], -0.74, from[1]], [to[0], -0.74, to[1]], 0.16, TIMBER, 0.3);
  }
  for (let post = 0; post <= 4; post += 1) {
    for (const z of [fromZ + 0.1, middleZ, toZ - 0.1]) {
      farm.box(0.26, 4, 0.26, fromX + 0.15 + (post / 4) * (toX - fromX - 0.3), -4.14, z, TIMBER);
    }
  }
  // The seats: a red cushion all round the hole, a back, and a dark low table.
  const cushion = lookOf(CLOTH, 1.6, [1.12, 0.36, 0.26]);
  made.box(5.2, 0.08, 3.6, middleX, -0.86, middleZ - 0.1, lookOf(PLANK, 2, [0.42, 0.34, 0.3]));
  for (const [x, z, long, deep] of [[middleX, hole.fromZ + 0.36, 5.1, 0.7], [middleX, hole.toZ - 0.36, 5.1, 0.7], [hole.fromX + 0.37, middleZ - 0.1, 0.7, 2.1], [hole.toX - 0.37, middleZ - 0.1, 0.7, 2.1]]) {
    made.box(long, 0.42, deep, x, -0.78, z, lookOf(BRICK, 1.6, [0.62, 0.5, 0.44]));
    made.box(long + 0.02, 0.16, deep + 0.04, x, -0.36, z, cushion);
  }
  for (const [x, z, long, deep] of [[middleX, hole.fromZ - 0.12, 5.6, 0.3], [middleX - 1.7, hole.toZ + 0.12, 2, 0.3], [hole.fromX - 0.14, middleZ - 0.1, 0.3, 3.9], [hole.toX + 0.14, middleZ - 0.1, 0.3, 3.9]]) {
    made.box(long, 0.42, deep, x, 0.014, z, cushion);
  }
  made.box(1.5, 0.1, 0.9, middleX, -0.42, middleZ - 0.1, TIMBER);
  made.box(0.4, 0.4, 0.4, middleX, -0.8, middleZ - 0.1, DARK_IRON);
  // Steps toward the house, off the middle.
  for (let step = 0; step < 4; step += 1) {
    farm.box(2.6, 0.12, 0.42, fromX + 2.2, -0.24 - step * 0.22, toZ + 0.32 + step * 0.36, TIMBER);
  }
  for (const side of [0.9, 3.5]) {
    farm.beam([fromX + side, -0.16, toZ], [fromX + side, -1.1, toZ + 1.7], 0.14, TIMBER, 0.24);
  }
  // Posts behind it with a rope.
  for (let post = 0; post < 6; post += 1) {
    const x = fromX + 0.5 + post * 2;
    farm.box(0.18, 1.3, 0.18, x, 0.01, fromZ + 0.2, TIMBER);
    if (post > 0) {
      farm.beam([x - 2, 1.12, fromZ + 0.2], [x - 1, 0.9, fromZ + 0.2], 0.085, lookOf(CLOTH, 1, [0.8, 0.7, 0.54]));
      farm.beam([x - 1, 0.9, fromZ + 0.2], [x, 1.12, fromZ + 0.2], 0.085, lookOf(CLOTH, 1, [0.8, 0.7, 0.54]));
    }
  }
  addCrate(made, level, fromX - 1.2, ground, toZ - 1.6, 1.4, 1.3, 0.66, 0.8, 0);
  addCrate(made, level, toX - 1, top, toZ - 0.9, 0.1, 1.2, 0.6, 0.7, 1);
}

// Builds all but the rock.
export function addShoreThings(THREE, { farm, made, cards, random, quality, heightAt }) {
  const level = countFor(quality, 2, 1, 0);
  addCage(made, cards, random, level, heightAt);
  addMachine(THREE, made, level, heightAt);
  addDeck(farm, made, random, level, heightAt);
  addHexPlates(made, level, { x: -28, z: 5.4, turn: 0.12, size: 1.5, spots: [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 0], [0, 1], [0, 2], [1, -1], [1, 0], [1, 1], [-2, 0], [2, 0], [2, 1]], heightAt });
  // Flat stones from the porch's steps to the plates, and on to the deck.
  made.moveTo(0, 0, 0);
  made.setFootShade(0);
  for (let stone = 0; stone < 9 + level * 6; stone += 1) {
    const share = stone / (9 + level * 6);
    let x = -25 + (random() - 0.5) * 3;
    let z = 11.6 - share * 5;
    if (share > 0.66) {
      x = -26 + (share - 0.66) * 14;
      z = 4.4 - (share - 0.66) * 6 + (random() - 0.5);
    }
    const size = 0.42 + random() * 0.4;
    const corners = [];
    for (let corner = 0; corner < 7; corner += 1) {
      const heading = (corner / 7) * 6.283;
      corners.push([x + Math.cos(heading) * size * (0.8 + random() * 0.4) * 1.3, z + Math.sin(heading) * size * (0.8 + random() * 0.4)]);
    }
    const light = 0.86 + random() * 0.3;
    addFlat(made, corners, heightAt(x, z) + 0.05 + (stone % 5) * 0.012, 0.26, lookOf(ROCK, 2.6, [1.3 * light, 1.26 * light, 1.16 * light], 0.3));
  }
  made.moveTo(-34.6, heightAt(-34.6, 6), 6, 0.4);
  made.box(1, 0.5, 0.6, 0, 0, 0, lookOf(RUST, 1.6, [0.5, 0.56, 0.4]));
}

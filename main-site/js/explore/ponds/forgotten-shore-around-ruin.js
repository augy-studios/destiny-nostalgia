// Explore: the twin-tower ruin on the headland of the Forgotten Shore (see
// forgotten-shore-around.js): two slabs of dark, rusty steel with flat grated
// caps and a lattice bridge between them, the great round tank on the side of
// the sea, scaffolding, pipes, and broken blocks and posts round its foot.

import { KIND, PAINT } from "./forgotten-shore-around-look.js";

const STEEL = { kind: KIND.metal, a: 0.86, c: PAINT.brown, tint: [1.12, 0.84, 0.74] };
const DARK = { kind: KIND.metal, a: 0.9, c: PAINT.brown, tint: [0.55, 0.46, 0.44] };
const EDGE = { kind: KIND.metal, a: 0.84, c: PAINT.red, tint: [0.7, 0.66, 0.66] };
const PALE = { kind: KIND.metal, a: 0.56, c: PAINT.cream, tint: [0.9, 0.86, 0.84] };
const BLOCK = { kind: KIND.concrete, a: 0.7, b: 0.4, tint: [0.92, 0.82, 0.76] };

// Its middle, and how far round it the ground is taken.
export const RUIN = [70, -195];
const REACH = 25;

// Whether a place is under the ruin, or within `room` metres of it.
// The parts are written down for a smaller ruin than the pictures show.
const SIZE = 1.26;

export function isOnRuin(pointX, pointZ, room) {
  return Math.hypot(pointX - RUIN[0], pointZ - RUIN[1]) < REACH - 5 + room;
}

// One of the two slabs: ribbed steel walls in tiers, a stepped shoulder, a cap
// with a rim and a grating one can stand on.
function addTower(yard, random, place, size, quality) {
  const [wide, high, deep] = size;
  yard.within(place, [0, 0, 0], function tower() {
    yard.box([wide, high, deep], [0, 0, 0], STEEL);
    yard.box([wide * 0.56, high * 0.72, deep + 1.6], [wide * 0.12, 0, 0], STEEL);
    yard.box([wide + 1.3, high * 0.34, deep * 0.7], [0, 0, deep * 0.05], DARK);
    // Bands and upright ribs, as the plates are bolted on.
    for (let band = 1; band < 7; band += 1) {
      const level = high * band / 7;
      yard.box([wide + 0.24, 0.26, deep + 0.24], [0, level, 0], DARK);
    }
    let ribs = 4;
    if (quality === "low") {
      ribs = 2;
    }
    for (let rib = 0; rib <= ribs; rib += 1) {
      const across = (rib / ribs - 0.5) * (deep - 0.3);
      for (const side of [-1, 1]) {
        yard.beam([side * (wide / 2 + 0.08), 0, across], [side * (wide / 2 + 0.08), high, across], 0.24, DARK, 0.2);
      }
    }
    for (const side of [-1, 1]) {
      yard.beam([-wide * 0.3, 0, side * (deep / 2 + 0.08)], [-wide * 0.3, high, side * (deep / 2 + 0.08)], 0.24, DARK, 0.2);
      // Slits near the top (03).
      yard.face([[-wide * 0.2, high - 3.1, side * (deep / 2 + 0.14)], [wide * 0.42, high - 3.1, side * (deep / 2 + 0.14)], [wide * 0.42, high - 1.1, side * (deep / 2 + 0.14)], [-wide * 0.2, high - 1.1, side * (deep / 2 + 0.14)]], { kind: KIND.grate, tint: [0.8, 0.7, 0.66] });
    }
    // The cap: a worn bright rim, a lower step and the grating in the middle.
    yard.box([wide + 0.9, 0.7, deep + 0.9], [0, high, 0], EDGE);
    yard.box([wide * 0.8, 0.62, deep * 0.74], [0, high + 0.7, 0], STEEL);
    yard.face([[-wide * 0.33, high + 1.36, deep * 0.3], [wide * 0.33, high + 1.36, deep * 0.3], [wide * 0.33, high + 1.36, -deep * 0.3], [-wide * 0.33, high + 1.36, -deep * 0.3]], { kind: KIND.grate, tint: [1.2, 1.05, 0.95] });
    for (const side of [-1, 1]) {
      yard.beam([side * wide * 0.34, high + 1.36, -deep * 0.31], [side * wide * 0.34, high + 1.36, deep * 0.31], 0.16, DARK, 0.18);
      yard.beam([-wide * 0.34, high + 1.36, side * deep * 0.31], [wide * 0.34, high + 1.36, side * deep * 0.31], 0.16, DARK, 0.18);
    }
    // Small boxes and pipes that cling to the walls.
    for (let box = 0; box < 5; box += 1) {
      const side = Math.sign(random() - 0.5);
      yard.box([0.9 + random(), 1 + random() * 1.6, 0.7], [(random() - 0.5) * wide * 0.7, high * (0.15 + random() * 0.6), side * (deep / 2 + 0.95)], DARK);
    }
    yard.pipe([-wide * 0.42, 0, deep / 2 + 0.45], [-wide * 0.42, high * 0.86, deep / 2 + 0.45], 0.24, 0.24, 7, DARK);
    yard.pipe([-wide * 0.42, high * 0.86, deep / 2 + 0.45], [-wide * 0.1, high * 0.93, deep / 2 + 0.1], 0.24, 0.24, 7, DARK);
  });
}

// A girder of open steelwork from one place to another, `high` and `wide` metres.
function addGirder(yard, from, to, high, wide) {
  const look = { kind: KIND.lattice, a: high / 25.5, b: 0.95, c: 0.45, tint: [1, 0.76, 0.66] };
  const long = Math.hypot(to[0] - from[0], to[2] - from[2]);
  const sideX = -(to[2] - from[2]) / long * wide / 2;
  const sideZ = (to[0] - from[0]) / long * wide / 2;
  for (const side of [-1, 1]) {
    const low = [[from[0] + sideX * side, from[1], from[2] + sideZ * side], [to[0] + sideX * side, to[1], to[2] + sideZ * side]];
    yard.face([low[0], low[1], [low[1][0], low[1][1] + high, low[1][2]], [low[0][0], low[0][1] + high, low[0][2]]], look, [[0, 0], [long, 0], [long, high], [0, high]]);
    for (const level of [0, high]) {
      yard.beam([low[0][0], low[0][1] + level, low[0][2]], [low[1][0], low[1][1] + level, low[1][2]], 0.26, DARK, 0.26);
    }
  }
  const floor = { kind: KIND.lattice, a: wide / 25.5, b: 0.95, c: 0.3, tint: [0.9, 0.7, 0.6] };
  yard.face([[from[0] - sideX, from[1], from[2] - sideZ], [to[0] - sideX, to[1], to[2] - sideZ], [to[0] + sideX, to[1], to[2] + sideZ], [from[0] + sideX, from[1], from[2] + sideZ]], floor, [[0, 0], [long, 0], [long, wide], [0, wide]]);
}

// The tank: a round drum with a stepped, domed lid, hoops, and a stair round it.
function addTank(yard, place, radius, high, sides) {
  yard.within(place, [0, 0, 0], function tank() {
    const profile = [[radius * 1.06, 0], [radius * 1.06, 1.1], [radius, 1.3], [radius, high * 0.7], [radius * 1.05, high * 0.71], [radius * 1.05, high * 0.76], [radius * 0.94, high * 0.8], [radius * 0.9, high * 0.92], [radius * 0.62, high], [radius * 0.6, high + 1.4], [radius * 0.52, high + 1.5]];
    const rings = profile.map(function hoop(row) {
      const ring = [];
      for (let step = 0; step < sides; step += 1) {
        const angle = -step / sides * Math.PI * 2;
        ring.push([Math.cos(angle) * row[0], row[1], Math.sin(angle) * row[0]]);
      }
      return ring;
    });
    yard.loft(rings, PALE, { endCap: true, looks(ring) {
      if (ring < 2 || ring === 4) {
        return DARK;
      }
      if (ring > 6) {
        return STEEL;
      }
      return null;
    } });
    const steps = sides + 4;
    for (let step = 0; step < steps; step += 1) {
      const angle = 1.2 + step / steps * 2.6;
      const next = 1.2 + (step + 1) / steps * 2.6;
      const out = radius + 0.6;
      const low = high * 0.72 * step / steps;
      const top = high * 0.72 * (step + 1) / steps;
      yard.beam([Math.cos(angle) * out, low, Math.sin(angle) * out], [Math.cos(next) * out, top, Math.sin(next) * out], 0.9, DARK, 0.12);
      yard.beam([Math.cos(angle) * (out + 0.42), low + 1, Math.sin(angle) * (out + 0.42)], [Math.cos(next) * (out + 0.42), top + 1, Math.sin(next) * (out + 0.42)], 0.06, DARK);
    }
  });
}

// Scaffolding: a cage of thin posts with floors of planks, some gone.
function addScaffold(yard, random, place, bays, floorsUp, turn) {
  yard.within(place, [turn, 0, 0], function cage() {
    for (let bay = 0; bay <= bays; bay += 1) {
      for (const across of [0, 2.4]) {
        yard.beam([bay * 2.6, -1.5, across], [bay * 2.6, floorsUp * 2.7 + random() * 1.6, across], 0.12, DARK);
      }
    }
    for (let level = 1; level <= floorsUp; level += 1) {
      for (const across of [0, 2.4]) {
        yard.beam([0, level * 2.7, across], [bays * 2.6, level * 2.7, across], 0.1, DARK);
        yard.beam([0, (level - 1) * 2.7, across], [2.6, level * 2.7, across], 0.07, DARK);
      }
      for (let bay = 0; bay < bays; bay += 1) {
        if (random() < 0.7) {
          yard.box([2.5, 0.09, 2.2], [bay * 2.6 + 1.3, level * 2.7, 1.2], STEEL, 0, 0, (random() - 0.5) * 0.08);
        }
      }
    }
  });
}

// Puts the ruin down.
export async function addRuin(yard, random, quality, ground, floors, breathe) {
  const base = ground.heightAt(RUIN[0], RUIN[1]);
  let sides = 26;
  if (quality === "high") {
    sides = 44;
  }
  if (quality === "low") {
    sides = 12;
  }
  yard.within([RUIN[0], base, RUIN[1]], [0.12, 0, 0], function ruin() {
    // The slabs stand 9 m apart; the left one by the sea is the higher.
    addTower(yard, random, [-7.4, -2, 0.6], [5.4, 26, 8.4], quality);
    addTower(yard, random, [6.6, -2, -0.8], [5.2, 25, 8], quality);
    addGirder(yard, [-4.7, 20, 2.4], [4, 19.4, 1.4], 2.6, 2.2);
    addGirder(yard, [-4.7, 21.6, -2], [4, 21, -2.6], 1.8, 1.8);
    addGirder(yard, [-4.7, 9, 0], [4, 9, -0.6], 1.6, 2.6);
    yard.beam([-4.7, 17, 3], [4, 23, 3], 0.3, DARK);
    // A lower block between and before them, with doors in the dark.
    yard.box([19, 6.6, 9], [0, -2, 1], STEEL);
    yard.box([20, 0.4, 10], [0, 4.6, 1], EDGE);
    for (const door of [-5, 0.4, 5.6]) {
      yard.box([2.1, 3, 0.2], [door, 0.1, 5.55], { kind: KIND.metal, a: 0.4, c: PAINT.brown, tint: [0.14, 0.12, 0.12] });
      yard.beam([door - 1.15, 0, 5.62], [door - 1.15, 3.2, 5.62], 0.2, DARK);
      yard.beam([door + 1.15, 0, 5.62], [door + 1.15, 3.2, 5.62], 0.2, DARK);
      yard.beam([door - 1.25, 3.2, 5.62], [door + 1.25, 3.2, 5.62], 0.24, DARK);
    }
    // Pipes that climb from the tank to the slabs.
    for (let pipe = 0; pipe < 4; pipe += 1) {
      const high = 3 + pipe * 2.1;
      yard.pipe([-17, high, 2.4 - pipe * 1.5], [-10, high, 2.4 - pipe * 1.5], 0.32, 0.32, 8, DARK);
      yard.pipe([-10, high, 2.4 - pipe * 1.5], [-10, high + 5, 2.4 - pipe * 1.5], 0.32, 0.32, 8, DARK);
    }
    addTank(yard, [-22, -3.5, 1], 7.4, 17, sides);
    addScaffold(yard, random, [-9, -0.5, 6.4], 5, 4, 0);
    addScaffold(yard, random, [10.6, -0.5, -4], 3, 5, -1.4);
  }, SIZE);
  floors.push({ x: RUIN[0] - 7.4 * SIZE, z: RUIN[1] + 1.5 * SIZE, turn: 0.12, halfWide: 3 * SIZE, halfDeep: 4.6 * SIZE, top: base + 25.4 * SIZE });
  floors.push({ x: RUIN[0] + 6.4 * SIZE, z: RUIN[1] - 1.6 * SIZE, turn: 0.12, halfWide: 2.9 * SIZE, halfDeep: 4.4 * SIZE, top: base + 24.4 * SIZE });
  floors.push({ x: RUIN[0], z: RUIN[1] + 1, turn: 0.12, halfWide: 9.6 * SIZE, halfDeep: 5 * SIZE, top: base + 5 * SIZE });
  floors.push({ x: RUIN[0] - 21.8 * SIZE, z: RUIN[1] + 3.6 * SIZE, turn: 0, halfWide: 6 * SIZE, halfDeep: 6 * SIZE, top: base + 13 * SIZE, isRound: true });
  await breathe();

  // Broken posts and blocks that stick up out of the head round it (ref 06).
  let blocks = 34;
  if (quality === "low") {
    blocks = 10;
  }
  for (let block = 0; block < blocks; block += 1) {
    const angle = 0.2 + block / blocks * Math.PI * 2;
    const out = 22 + random() * 7;
    const pointX = RUIN[0] + 4 + Math.cos(angle) * out * 1.05;
    const pointZ = RUIN[1] + Math.sin(angle) * out * 0.95;
    const height = ground.heightAt(pointX, pointZ);
    if (height < 3) {
      continue;
    }
    const wide = 0.9 + random() * 1.5;
    const tall = 1.6 + random() * random() * 5;
    let look = BLOCK;
    if (block % 3 === 0) {
      look = { kind: KIND.metal, a: 0.7, c: PAINT.red, tint: [1, 0.9, 0.86] };
    }
    yard.within([pointX, height - 0.6, pointZ], [random() * 6, (random() - 0.5) * 0.24, (random() - 0.5) * 0.3], function post() {
      yard.box([wide, tall, wide * 0.9], [0, 0, 0], look);
      yard.box([wide * 1.4, 0.4, wide * 1.3], [0.1, tall * 0.62, 0], look, 0.05);
      yard.beam([wide * 0.3, tall, 0], [wide * 0.5, tall + 0.9 + random(), 0.2], 0.09, DARK);
      yard.beam([-wide * 0.2, tall, 0.2], [-wide * 0.5, tall + 0.6 + random(), 0.1], 0.07, DARK);
    });
  }
  // Loose walls that still stand, tall square posts and girders leaning on them.
  let walls = 11;
  if (quality === "low") {
    walls = 5;
  }
  for (let wall = 0; wall < walls; wall += 1) {
    const angle = 2.9 + wall / walls * Math.PI * 1.55;
    const out = 17 + random() * 6;
    const pointX = RUIN[0] + Math.cos(angle) * out * 1.2;
    const pointZ = RUIN[1] - Math.sin(angle) * out * 0.9;
    const height = ground.heightAt(pointX, pointZ);
    if (height < 3) {
      continue;
    }
    const long = 5 + random() * 6;
    const tall = 3.4 + random() * 4.4;
    yard.within([pointX, height - 0.9, pointZ], [angle + 1.57 + (random() - 0.5) * 0.7, (random() - 0.5) * 0.1, (random() - 0.5) * 0.06], function stand() {
      // Torn away in steps towards one end, with a doorway in some.
      yard.box([long * 0.42, tall, 0.5], [-long * 0.29, 0, 0], STEEL);
      yard.box([long * 0.3, tall * (0.5 + random() * 0.3), 0.46], [long * 0.07, 0, 0], STEEL);
      yard.box([long * 0.2, tall * (0.24 + random() * 0.26), 0.46], [long * 0.36, 0, 0], DARK);
      yard.beam([-long * 0.5, tall, 0], [-long * 0.08, tall, 0], 0.7, DARK, 0.24);
      yard.beam([-long * 0.5, 0, 0.3], [-long * 0.5, tall + 0.8, 0.3], 0.4, DARK);
      yard.beam([-long * 0.08, 0, 0.3], [-long * 0.08, tall + 1.7 * random(), 0.3], 0.36, DARK);
      yard.box([1, 1.7, 1], [long * 0.62, 0, 1 + random()], BLOCK, random());
      if (wall % 2 === 0) {
        yard.box([1.5, tall * 0.9 + 1.4, 1.4], [long * 0.72, 0, -1], STEEL, 0.2, 0.05, 0.08);
        yard.box([1.8, 0.5, 1.7], [long * 0.72, tall * 0.6, -1], DARK, 0.2, 0.05, 0.08);
      } else {
        yard.beam([long * 0.5, 0, 1.6], [-long * 0.2, tall + 2.4, 0.4], 0.44, DARK);
        yard.beam([long * 0.9, 0, 1.2], [long * 0.55, tall + 1.4, 1], 0.34, DARK);
      }
    });
  }
  // A signal mast by the edge, and struts down the rock to the sea.
  const mast = [RUIN[0] + 18, RUIN[1] + 9];
  const foot = ground.heightAt(mast[0], mast[1]);
  yard.pipe([mast[0], foot - 1, mast[1]], [mast[0] + 0.4, foot + 15, mast[1]], 0.22, 0.09, 6, DARK);
  for (const level of [6, 9, 12]) {
    yard.beam([mast[0] - 1.6, foot + level, mast[1]], [mast[0] + 1.8, foot + level, mast[1]], 0.1, DARK);
  }
  for (let strut = 0; strut < 7; strut += 1) {
    const pointZ = RUIN[1] - 12 + strut * 5;
    yard.beam([RUIN[0] - 30, base - 1, pointZ], [RUIN[0] - 41, -4, pointZ + 1], 0.34, DARK);
  }
  await breathe();
}

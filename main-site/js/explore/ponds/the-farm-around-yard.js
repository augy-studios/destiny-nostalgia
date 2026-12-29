// Explore: what stands about at the Farm that has no file of its own: the old
// tractor and the truck, tents and the small white craft behind the field, poles
// with their wires, the pads on the headland, the windpump, small footbridges and
// the chickens.

import { countFor } from "../../fishing/scene-parts.js";
import { PLANK, ROCK, RUST, STEEL, STONE, lookOf } from "./the-farm-around-look.js";

const WOOD = lookOf(PLANK, 2.4, [0.86, 0.72, 0.56], 0.25);
const OLD_WOOD = lookOf(PLANK, 2.4, [0.5, 0.41, 0.33], 0.4);
const IRON = lookOf(RUST, 4, [0.94, 0.82, 0.76], 0.2);
const DARK_IRON = lookOf(RUST, 3, [0.4, 0.34, 0.33]);
const WHITE = lookOf(STEEL, 3, [1.24, 1.22, 1.16]);
const BLACK = lookOf(STEEL, 2, [0.05, 0.05, 0.055]);
const WIRE = lookOf(STEEL, 2, [0.09, 0.085, 0.085]);

/* ------------------------------------------------------------------ */
/* Machines                                                             */
/* ------------------------------------------------------------------ */

// A tyre standing upright, its axle along z.
function addTyre(made, x, y, z, radius, wide, level) {
  const tyre = made.makeRound(radius, radius, wide, 9 + level * 5);
  tyre.rotateX(Math.PI / 2);
  tyre.translate(x, y, z);
  made.add(tyre, lookOf(RUST, 1.4, [0.16, 0.17, 0.18]));
  const hub = made.makeRound(radius * 0.5, radius * 0.5, wide * 1.12, 7 + level * 3);
  hub.rotateX(Math.PI / 2);
  hub.translate(x, y, z);
  made.add(hub, IRON);
}

// The old tractor: engine, tank, seat, roll bar, mirror, tyres with treads.
function addTractor(made, random, level, x, z, ground, turn) {
  const paint = lookOf(RUST, 1.7, [1.5, 1.16, 0.86]);
  const pale = lookOf(STEEL, 1.5, [1.1, 0.94, 0.7]);
  made.moveTo(x, ground, z, turn);
  made.setFootShade(0.2);
  made.box(2.1, 0.62, 0.66, 0.85, 0.92, 0, paint);
  made.box(1.9, 0.3, 0.6, 0.85, 1.5, 0, pale);
  made.round(0.34, 0.34, 0.5, 8 + level * 3, 1.5, 1.72, 0, pale);
  made.box(0.12, 0.74, 0.62, 1.92, 0.86, 0, DARK_IRON);
  made.box(1.9, 0.3, 0.42, -0.6, 0.68, 0, DARK_IRON);
  made.box(0.7, 0.62, 0.8, -1.2, 0.75, 0, paint);
  made.box(0.6, 0.1, 0.62, -0.75, 1.3, 0, paint);
  made.box(0.1, 0.5, 0.62, -1.08, 1.36, 0, paint, 0, 0.14);
  // Mudguards over the hind wheels.
  for (const side of [-1, 1]) {
    made.slab([[-1.65, 1.42, side * 1.06], [-1.65, 1.42, side * 0.5], [-0.25, 1.62, side * 0.5], [-0.25, 1.62, side * 1.06]], 0.08, pale);
    made.slab([[-0.25, 1.62, side * 1.06], [-0.25, 1.62, side * 0.5], [0.12, 1.1, side * 0.5], [0.12, 1.1, side * 1.06]], 0.08, paint);
    addTyre(made, -0.85, 0.8, side * 0.84, 0.8, 0.42, level);
    addTyre(made, 1.45, 0.46, side * 0.66, 0.46, 0.26, level);
    for (let tread = 0; tread < 8 + level * 8; tread += 1) {
      const angle = (tread / (8 + level * 8)) * 6.283;
      made.beam([-0.85 + Math.cos(angle) * 0.82, 0.8 + Math.sin(angle) * 0.82, side * 0.62], [-0.85 + Math.cos(angle + 0.2) * 0.82, 0.8 + Math.sin(angle + 0.2) * 0.82, side * 1.05], 0.07, BLACK);
    }
    made.beam([-0.3, 1.1, side * 0.46], [-0.3, 2.75, side * 0.46], 0.07, IRON);
  }
  made.beam([-0.3, 2.75, -0.46], [-0.3, 2.75, 0.46], 0.07, IRON);
  made.beam([-0.3, 2.1, 0.46], [-0.2, 2.2, 0.8], 0.04, IRON);
  made.box(0.05, 0.3, 0.24, -0.2, 2.1, 0.86, DARK_IRON);
  // Steering wheel and exhaust.
  const wheel = made.makeRound(0.24, 0.24, 0.04, 10 + level * 4);
  wheel.rotateZ(0.7);
  wheel.translate(-0.1, 1.86, 0);
  made.add(wheel, BLACK);
  made.beam([-0.1, 1.84, 0], [0.24, 1.4, 0], 0.05, IRON);
  made.beam([1, 1.7, 0.22], [1, 2.5, 0.22], 0.09, IRON);
}

// The rusty truck beside the barn, half in the wood.
function addTruck(made, level, x, z, ground) {
  const paint = lookOf(RUST, 2.4, [1.35, 0.98, 0.8], 0.4);
  made.moveTo(x, ground, z, 0.32);
  made.setFootShade(0.3);
  made.box(6, 0.32, 1.1, 0, 0.72, 0, DARK_IRON);
  made.box(1.5, 1, 1.9, 2.5, 0.86, 0, paint);
  made.box(1.6, 0.8, 2.1, 1.1, 0.86, 0, paint);
  for (const [postX, postZ] of [[1.85, 0.98], [1.85, -0.98], [0.36, 0.98], [0.36, -0.98]]) {
    made.beam([postX, 1.6, postZ], [postX - 0.08, 2.4, postZ * 0.94], 0.12, paint);
  }
  made.box(1.8, 0.14, 2.1, 1.05, 2.36, 0, paint);
  made.box(1.1, 0.5, 1.7, 1, 1.1, 0, BLACK);
  made.box(0.1, 0.6, 1.3, 3.28, 1, 0, DARK_IRON);
  for (const side of [-0.72, 0.72]) {
    made.box(0.12, 0.24, 0.24, 3.28, 1.3, side, WHITE);
  }
  made.box(3.2, 0.14, 2.2, -1.5, 1.06, 0, DARK_IRON);
  for (const side of [-1.06, 1.06]) {
    made.box(3.2, 0.5, 0.08, -1.5, 1.2, side, paint, 0, 0.02);
    addTyre(made, 2.3, 0.5, side * 0.86, 0.52, 0.32, level);
    addTyre(made, -1.8, 0.5, side * 0.86, 0.52, 0.32, level);
  }
}

// What lies behind the field: tents on the slope and the white craft.
function addBeyond(made, level, heightAt) {
  // Tents on the slope behind.
  for (const [x, z, turn] of [[-116, 134, 0.4], [-122, 142, 0.9], [-112, 146, -0.3], [-128, 131, 0.2], [-104, 152, 1.1], [-119, 154, 0.5]]) {
    made.moveTo(x, heightAt(x, z) - 0.1, z, turn);
    made.setFootShade(0.2);
    const tent = lookOf(STEEL, 4, [0.27, 0.31, 0.33]);
    made.slab([[-1.7, 0, 1.4], [1.7, 0, 1.4], [1.2, 1.5, 0], [-1.2, 1.5, 0]], 0.06, tent);
    made.slab([[1.7, 0, -1.4], [-1.7, 0, -1.4], [-1.2, 1.5, 0], [1.2, 1.5, 0]], 0.06, tent);
    made.slab([[1.7, 0, 1.4], [1.7, 0, -1.4], [1.2, 1.5, 0]], 0.06, tent);
    made.slab([[-1.7, 0, -1.4], [-1.7, 0, 1.4], [-1.2, 1.5, 0]], 0.06, tent);
  }
  addCraft(made, level, heightAt);
}

// The small white craft that came down behind the field: a flat body, a broken
// wing, two thrusters, black tiles.
function addCraft(made, level, heightAt) {
  const x = -78;
  const z = 160;
  const hull = lookOf(STEEL, 3, [1.3, 1.26, 1.2]);
  made.moveTo(x, heightAt(x, z) - 0.4, z, 0.7, 0.05, 0.09);
  made.setFootShade(0.3);
  made.slab([[-7, 1.5, 0.8], [-1, 1.9, 2.6], [5, 1.8, 2.2], [6.4, 1.6, 0], [5, 1.8, -2.2], [-1, 1.9, -2.6], [-7, 1.5, -0.8]], 1.7, hull);
  made.slab([[-3.4, 2.7, 0.7], [2, 2.9, 1.3], [2, 2.9, -1.3], [-3.4, 2.7, -0.7]], 1.2, lookOf(STEEL, 3, [0.5, 0.52, 0.56]));
  made.slab([[0, 1.6, 2.3], [3.6, 0.6, 8.2], [5, 0.6, 8], [4.6, 1.6, 2.1]], 0.4, hull);
  made.slab([[4.6, 1.6, -2.1], [4.8, 2.7, -6], [3.4, 2.7, -6.2], [0, 1.6, -2.3]], 0.4, hull);
  for (const side of [-1.6, 1.6]) {
    const thruster = made.makeRound(0.95, 0.75, 2.6, 9 + level * 4);
    thruster.rotateZ(Math.PI / 2);
    thruster.translate(6.2, 1.6, side);
    made.add(thruster, lookOf(STEEL, 2, [0.36, 0.38, 0.42]));
  }
  made.beam([5.4, 1.7, 0.4], [6.8, 5.2, 0.6], 0.5, hull, 1.6);
  for (let tile = 0; tile < 6 + level * 6; tile += 1) {
    made.box(0.9, 0.05, 0.7, -5 + tile * 0.62, 1.9, Math.sin(tile * 2.1) * 1.7, BLACK, tile);
  }
}

/* ------------------------------------------------------------------ */
/* Bridges, poles, headland                                             */
/* ------------------------------------------------------------------ */

// A plank bridge over the ditch: boards that don't lie straight, on two beams.
function addBridge(farm, random, level, x, z, turn, long, wide, top) {
  farm.moveTo(x, top, z, turn);
  farm.setFootShade(0);
  for (const side of [-0.4, 0.4]) {
    farm.beam([side * wide, -0.28, -long / 2], [side * wide, -0.28, long / 2], 0.32, OLD_WOOD);
  }
  const boards = Math.round(long * (1.5 + level * 1.1));
  for (let board = 0; board < boards; board += 1) {
    const light = 0.75 + random() * 0.5;
    farm.box(wide * (0.95 + random() * 0.12), 0.09, (long / boards) * 0.94, (random() - 0.5) * 0.14, -0.09 + random() * 0.03, -long / 2 + ((board + 0.5) / boards) * long, lookOf(PLANK, 2, [1.05 * light, 0.82 * light, 0.58 * light], 0.3, true), (random() - 0.5) * 0.05);
  }
}

// Wooden poles with cross arms and pots, and the wires between them.
function addPoles(farm, made, level, heightAt) {
  const lines = [[[-46.6, 83, 9.5], [-88, 97.6, 9], [-109, 101, 26]], [[-96, 100, 8.5], [-132, 122, 8.5], [-168, 140, 9]], [[-54.6, 13, 9], [-54.8, 26, 9.4]]];
  for (const line of lines) {
    let before = null;
    line.forEach(function addPole([x, z, tall]) {
      const ground = heightAt(x, z);
      if (tall < 20) {
        farm.moveTo(x, ground - 0.6, z, 0.5);
        farm.setFootShade(0.2);
        farm.round(0.12, 0.17, tall + 0.6, 6 + level * 2, 0, 0, 0, OLD_WOOD);
        farm.beam([-0.95, tall - 0.4, 0], [0.95, tall - 0.4, 0], 0.12, OLD_WOOD);
        farm.beam([-0.7, tall - 1.2, 0], [0.7, tall - 1.2, 0], 0.11, OLD_WOOD);
        for (const side of [-0.85, -0.4, 0.4, 0.85]) {
          farm.box(0.1, 0.2, 0.1, side, tall - 0.34, 0, lookOf(STONE, 2, [1.8, 1.8, 1.7]));
        }
      }
      const top = [x, ground + tall - 0.2, z];
      if (before !== null) {
        for (const aside of [-0.8, 0, 0.8]) {
          sagWire(made, [before[0] + aside * 0.7, before[1], before[2] + aside * 0.5], [top[0] + aside * 0.7, top[1], top[2] + aside * 0.5], 1.6, 5 + level * 3, 0.045);
        }
      }
      before = top;
    });
  }
}

// One thin wire that sags in the middle.
function sagWire(made, from, to, sag, pieces, thickness) {
  made.moveTo(0, 0, 0);
  made.setFootShade(0);
  let before = from;
  for (let piece = 1; piece <= pieces; piece += 1) {
    const share = piece / pieces;
    const place = [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share - sag * 4 * share * (1 - share), from[2] + (to[2] - from[2]) * share];
    made.beam(before, place, thickness, WIRE);
    before = place;
  }
}

// The landing pads on the headland, dark six-sided plates with red lamps, and
// the nests of sandbags on its rocks.
function addHeadland(made, random, level, heightAt, topAt) {
  for (const [x, z, size] of [[-54, -21, 2.3], [-46.6, -24.6, 1.9]]) {
    const ground = heightAt(x, z);
    made.moveTo(x, ground, z, random());
    made.setFootShade(0);
    made.round(size, size * 1.05, 0.5, 6, 0, -0.32, 0, lookOf(STEEL, 2.4, [0.2, 0.21, 0.23]));
    made.round(size * 0.74, size * 0.74, 0.05, 6, 0, 0.18, 0, lookOf(STEEL, 2, [0.36, 0.37, 0.38]));
    for (let lamp = 0; lamp < 6; lamp += 1) {
      const angle = (lamp / 6) * 6.283;
      made.box(0.14, 0.12, 0.14, Math.sin(angle) * size * 0.9, 0.16, Math.cos(angle) * size * 0.9, lookOf(STEEL, 1, [3.4, 0.3, 0.18]));
    }
  }
  for (const [x, z, turn] of [[-50.4, -37, 0], [9.4, 7.8, 2.4]]) {
    for (let row = 0; row < 3; row += 1) {
      for (let bag = 0; bag < 6 + level; bag += 1) {
        const angle = turn + 1.6 + (bag + (row % 2) * 0.5) * (3.1 / (6 + level));
        const pointX = x + Math.sin(angle) * 1.6;
        const pointZ = z + Math.cos(angle) * 1.6;
        const light = 0.8 + random() * 0.4;
        const base = topAt(x, z);
        made.moveTo(pointX, base + row * 0.25, pointZ, angle);
        const sack = made.makeRound(0.15, 0.15, 0.72, 6 + level * 2);
        sack.rotateZ(Math.PI / 2);
        sack.translate(0, 0.12, 0);
        made.add(sack, lookOf(ROCK, 3, [1.05 * light, 0.92 * light, 0.66 * light], 0.3));
      }
    }
  }
}

// The windpump by the house: a thin lattice mast with a fan and a tail.
function addWindpump(made, level, x, z, ground) {
  made.moveTo(x, ground, z, 0.7);
  made.setFootShade(0.1);
  const top = 13;
  for (const [sideX, sideZ] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    made.beam([sideX * 1.1, -0.4, sideZ * 1.1], [sideX * 0.18, top, sideZ * 0.18], 0.1, IRON);
  }
  for (let brace = 0; brace < 4 + level; brace += 1) {
    const low = (brace / (4 + level)) * top;
    const high = ((brace + 1) / (4 + level)) * top;
    const wideLow = 1.1 - (low / top) * 0.92;
    const wideHigh = 1.1 - (high / top) * 0.92;
    for (const [fromX, fromZ, toX, toZ] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) {
      made.beam([fromX * wideLow, low, fromZ * wideLow], [toX * wideHigh, high, toZ * wideHigh], 0.055, IRON);
    }
  }
  const blades = 10 + level * 4;
  for (let blade = 0; blade < blades; blade += 1) {
    const angle = (blade / blades) * 6.283;
    const next = angle + 3.6 / blades;
    made.slab([[Math.cos(angle) * 0.35, top + 0.3 + Math.sin(angle) * 0.35, 0.5], [Math.cos(angle) * 1.6, top + 0.3 + Math.sin(angle) * 1.6, 0.5], [Math.cos(next) * 1.6, top + 0.3 + Math.sin(next) * 1.6, 0.66]], 0.03, WHITE);
  }
  made.beam([0, top + 0.3, 0.7], [0, top + 0.3, -2.2], 0.1, IRON);
  made.box(0.05, 0.9, 1.1, 0, top - 0.1, -2.4, lookOf(RUST, 2, [1, 0.8, 0.7]));
}

/* ------------------------------------------------------------------ */
/* Chickens                                                             */
/* ------------------------------------------------------------------ */

// The chickens: round body, tail, neck, head with comb and beak, two legs.
function addChickens(made, random, level, heightAt) {
  const places = [[-46, 31], [-44.6, 33], [-43.4, 30.2], [-48.6, 50.6], [-46.8, 54.6], [-39.6, 37.4], [-37.2, 57.4], [-51.6, 58.8], [-30.4, 9.6]];
  for (const [x, z] of places) {
    const kinds = [[1.2, 1.14, 1.02], [0.72, 0.36, 0.17], [0.3, 0.22, 0.18]];
    const colour = kinds[Math.floor(random() * 3)];
    const feathers = lookOf(STEEL, 0.7, colour);
    const isPecking = random() < 0.4;
    made.moveTo(x, heightAt(x, z) + 0.02, z, random() * 6.283);
    made.setFootShade(0);
    for (const [low, tall, bottom, top] of [[0.13, 0.08, 0.06, 0.13], [0.21, 0.1, 0.13, 0.13], [0.31, 0.07, 0.13, 0.05]]) {
      const ring = made.makeRound(top, bottom, tall, 6 + level * 2);
      ring.scale(1.35, 1, 0.92);
      ring.translate(0, low + tall / 2, 0);
      made.add(ring, feathers);
    }
    made.slab([[-0.14, 0.24, 0.05], [-0.3, 0.44, 0.03], [-0.16, 0.36, 0.02]], 0.07, feathers);
    let head = [0.2, 0.45];
    if (isPecking) {
      head = [0.27, 0.13];
    }
    made.beam([0.1, 0.3, 0], [head[0], head[1], 0], 0.085, feathers);
    made.box(0.1, 0.09, 0.08, head[0] + 0.02, head[1] - 0.03, 0, feathers);
    made.box(0.07, 0.05, 0.02, head[0] + 0.02, head[1] + 0.05, 0, lookOf(STEEL, 1, [1.3, 0.12, 0.08]));
    made.box(0.05, 0.025, 0.03, head[0] + 0.09, head[1], 0, lookOf(STEEL, 1, [1.3, 0.72, 0.14]));
    for (const side of [-0.05, 0.05]) {
      made.beam([0, -0.02, side], [0, 0.16, side], 0.022, lookOf(STEEL, 1, [1.1, 0.66, 0.2]));
    }
  }
}

// Builds all of it. `topAt(x, z)` is the top of the rocks there.
export async function addYardThings(THREE, { farm, made, random, quality, heightAt, topAt, breathe }) {
  const level = countFor(quality, 2, 1, 0);
  addTractor(made, random, level, -97.6, 121.6, heightAt(-97.6, 121.6), 0.62);
  addBeyond(made, level, heightAt);
  await breathe();
  // The garden's little bridge to the silos, and one far up the river.
  addBridge(farm, random, level, -40.6, 77.8, 0.1, 9.4, 1.8, 1.95);
  addBridge(farm, random, level, -118, 90.4, -0.05, 9.6, 2.6, 2.7);
  addPoles(farm, made, level, heightAt);
  addHeadland(made, random, level, heightAt, topAt);
  addWindpump(made, level, -20.4, 60.4, heightAt(-20.4, 60.4));
  addTruck(made, level, -92, 26, heightAt(-92, 26));
  addChickens(made, random, level, heightAt);
  // Steps from the jetty's back to the lawn.
  farm.moveTo(0, 0, 0);
  farm.setFootShade(0);
  for (let step = 0; step < 4; step += 1) {
    const z = 1.75 + step * 0.72;
    farm.box(3 + random() * 0.3, 0.6, 0.62, -0.6 + random() * 0.2, Math.max(0.06, heightAt(-0.6, z) + 0.05) - 0.56, z, WOOD, (random() - 0.5) * 0.05);
  }
}

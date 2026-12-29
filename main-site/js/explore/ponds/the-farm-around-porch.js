// Explore: the lake side of the farmhouse: the wide porch under its timber gable
// with broken brick walls, slatted benches and seven stone steps, the two orange
// riding machines on it, and the little annex at the corner with its arched window,
// its red gutters and the dark door that looks along the terrace.
//
// Places are in metres of the map; heights count from the yard.

import { countFor } from "../../fishing/scene-parts.js";
import { fractalNoise } from "../../fishing/scene-terrain.js";
import { openingCorners } from "./around-kit.js";
import { BRICK, CELL, CLOTH, PLANK, PLASTER, ROCK, RUST, SHINGLE, STEEL, lookOf } from "./the-farm-around-look.js";
import { BLACK, DARK_IRON, GREY, WHITE, addCrate, addDrum, addSheet, addTurned, addWalker, glowOf } from "./the-farm-around-parts.js";

export const PORCH = { fromX: -33, toX: -20.5, fromZ: 14.5, toZ: 23, top: 1.1, eave: 3.4, ridge: 6, stepsFrom: -27, stepsTo: -23 };
export const ANNEX = { fromX: -36, toX: -31.5, fromZ: 19.5, toZ: 24, eave: 4, ridge: 6 };

const TIMBER = lookOf(PLANK, 2.2, [0.86, 0.74, 0.58], 0.2);
const OLD_TIMBER = lookOf(PLANK, 2.2, [0.5, 0.4, 0.32], 0.4);
const SLAT = lookOf(PLANK, 1.8, [1.06, 0.92, 0.76]);
const RED_BRICKS = lookOf(BRICK, 1.9, [0.98, 0.72, 0.62], 0.35);
const WALL = lookOf(PLASTER, 4.4, [0.98, 0.98, 0.92], 0.2);
const SLABS = lookOf(ROCK, 2.6, [0.9, 1, 1.1], 0.15);
const COBBLES = lookOf(BRICK, 3, [0.4, 0.56, 0.76], 0.25);
const PALE_STONE = lookOf(ROCK, 2, [1.36, 1.32, 1.2], 0.2);
const GUTTER = lookOf(RUST, 2, [0.72, 0.3, 0.24]);
const DARK = lookOf(PLASTER, 3, [0.035, 0.035, 0.04]);

// The look of one piece of red tile roof, each a little different.
export function tileLook(random, moss = 0.2) {
  const light = 0.7 + random() * 0.55;
  return lookOf(SHINGLE, 2.6, [1.14 * light, 0.84 * light, 0.76 * light], moss);
}

// Lays a sloping roof side of separate tiled pieces between its eave and ridge, from
// one [x, y, z] end to the other; `up` is the way from eave to ridge. Pieces for
// which isGone(along, high) says so are left out. The side that is seen from above
// is the outer one when along x up looks up.
export function addTileRoof(farm, random, { from, along, up, columns, rows, isGone, moss }) {
  for (let column = 0; column < columns; column += 1) {
    for (let row = 0; row < rows; row += 1) {
      if (!isGone((column + 0.5) / columns, (row + 0.5) / rows)) {
        const lift = 0.02 + random() * 0.05 + (column % 2) * 0.012;
        const corners = [[column, row - 0.03], [column + 1.012, row - 0.03], [column + 1.012, row + 1.03], [column, row + 1.03]].map(function place([across, high]) {
          const share = across / columns;
          const climb = high / rows;
          return [from[0] + along[0] * share + up[0] * climb, from[1] + along[1] * share + up[1] * climb + lift + 0.02 * (1 - climb), from[2] + along[2] * share + up[2] * climb];
        });
        farm.slab(corners, 0.09, tileLook(random, moss));
      }
    }
  }
}

// The porch's base: brick walls round it, broken toward the steps, and the floor of
// large slabs in the middle with dark cobbles on both sides.
function addBase(farm, made, random, level) {
  const { fromX, toX, fromZ, toZ, top, stepsFrom, stepsTo } = PORCH;
  // Cobbles left and right; toward the annex they end at its wall.
  made.box(5.9, 1.9, ANNEX.fromZ - fromZ - 0.3, (fromX + stepsFrom) / 2 - 0.02, top - 1.9, (fromZ + ANNEX.fromZ) / 2 + 0.12, COBBLES);
  made.box(4.38, 1.88, toZ - ANNEX.fromZ + 0.1, (ANNEX.toX + stepsFrom) / 2 + 0.05, top - 1.89, (toZ + ANNEX.fromZ) / 2, COBBLES);
  made.box(toX - stepsTo, 1.9, toZ - fromZ - 0.24, (toX + stepsTo) / 2, top - 1.9, (toZ + fromZ) / 2 + 0.12, COBBLES);
  for (let row = 0; row < 4; row += 1) {
    for (let column = 0; column < 2; column += 1) {
      const light = 0.86 + random() * 0.26;
      made.box(1.96, 1.9, 2.08, stepsFrom + 1 + column * 2, top - 1.88 + random() * 0.012, fromZ + 1.12 + row * 2.1, lookOf(ROCK, 2.6, [0.9 * light, 1 * light, 1.1 * light], 0.12));
    }
  }
  // Long kerbs beside the slabs.
  for (const x of [stepsFrom - 0.06, stepsTo + 0.06]) {
    made.box(0.24, 0.1, toZ - fromZ - 0.4, x, top - 0.03, (fromZ + toZ) / 2, SLABS);
  }
  // Steps: seven, each of a few worn blocks.
  for (let step = 0; step < 7; step += 1) {
    const light = 0.9 + random() * 0.2;
    const height = top - (step + 1) * (top / 7);
    for (const [from, to] of [[stepsFrom - 0.05, stepsFrom + 1.5 + (step % 3) * 0.3], [stepsFrom + 1.52 + (step % 3) * 0.3, stepsTo + 0.05]]) {
      made.box(to - from, 0.7, 0.44, (from + to) / 2, height - 0.7 + random() * 0.012, fromZ - 0.2 - step * 0.36, lookOf(ROCK, 2, [1.28 * light, 1.24 * light, 1.18 * light], 0.3), (random() - 0.5) * 0.01);
    }
  }
  // Brick walls in broken lengths, with pale stones on what is left of them.
  const runs = [[[fromX, fromZ], [stepsFrom - 0.3, fromZ], 0.55], [[stepsTo + 0.3, fromZ], [toX, fromZ], 0.6], [[toX, fromZ], [toX, toZ], 0.5], [[fromX, fromZ], [fromX, ANNEX.fromZ - 0.1], 0.3]];
  for (const [from, to, tall] of runs) {
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const pieces = Math.round(long / 0.62);
    const turn = -Math.atan2(to[1] - from[1], to[0] - from[0]);
    for (let piece = 0; piece < pieces; piece += 1) {
      const share = (piece + 0.5) / pieces;
      const x = from[0] + (to[0] - from[0]) * share;
      const z = from[1] + (to[1] - from[1]) * share;
      const height = tall * (0.35 + random() * 0.9);
      made.box(long / pieces + 0.03, top + 0.9 + height, 0.4 + random() * 0.05, x, -0.9, z, RED_BRICKS, turn);
      if (random() < 0.45) {
        made.box(0.34 + random() * 0.4, 0.14, 0.5, x, top + height - 0.02, z, PALE_STONE, turn + (random() - 0.5) * 0.16);
      }
    }
  }
}

// Posts, beams, rafters and the gable in front, and the red roof with its holes.
function addRoof(farm, random, level) {
  const { fromX, toX, fromZ, toZ, eave, ridge, top } = PORCH;
  const middle = (fromX + toX) / 2;
  const front = fromZ + 0.1;
  for (const [x, z] of [[fromX + 0.15, front], [-29.6, front], [-24.4 - 2.9, front], [-22.7, front], [toX - 0.15, front], [toX - 0.15, 18.8], [fromX + 0.15, 18.6]]) {
    farm.beam([x, top - 0.2, z], [x + (random() - 0.5) * 0.12, eave, z], 0.2, TIMBER);
    if (level > 0) {
      farm.beam([x, eave - 0.9, z], [x + 0.7, eave, z], 0.12, TIMBER);
      farm.beam([x, eave - 0.9, z], [x - 0.7, eave, z], 0.12, TIMBER);
    }
  }
  farm.beam([fromX - 0.3, eave, front], [toX + 0.3, eave, front], 0.24, TIMBER);
  for (const x of [fromX + 0.1, toX - 0.1]) {
    let end = toZ;
    if (x < middle) {
      end = ANNEX.fromZ - 0.05;
    }
    farm.beam([x, eave, fromZ - 0.7], [x, eave, end], 0.22, TIMBER);
  }
  // The open gable: king post, struts, and a few boards left in it.
  farm.beam([middle, eave, front], [middle, ridge - 0.15, front], 0.2, TIMBER);
  for (const side of [-1, 1]) {
    farm.beam([middle + side * 6.5, eave - 0.1, front - 0.6], [middle, ridge - 0.02, front - 0.6], 0.22, TIMBER);
    farm.beam([middle + side * 0.1, eave + 0.2, front], [middle + side * 2.6, ridge - 1.1, front], 0.16, TIMBER);
    farm.beam([middle + side * 3.8, eave, front], [middle + side * 3.4, ridge - 1.42, front], 0.14, TIMBER);
  }
  farm.beam([middle, ridge - 0.12, fromZ - 0.8], [middle, ridge - 0.12, toZ], 0.22, TIMBER);
  const rafters = 5 + level * 3;
  for (let rafter = 0; rafter < rafters; rafter += 1) {
    const z = fromZ - 0.2 + (rafter / (rafters - 1)) * (toZ - fromZ);
    for (const side of [-1, 1]) {
      farm.beam([middle + side * 6.75, eave - 0.16, z], [middle, ridge - 0.14, z], 0.12, OLD_TIMBER);
    }
  }
  for (const side of [-1, 1]) {
    for (const share of [0.25, 0.5, 0.75]) {
      farm.beam([middle + side * 6.7 * (1 - share), eave - 0.06 + (ridge - eave) * share, fromZ - 0.6], [middle + side * 6.7 * (1 - share), eave - 0.06 + (ridge - eave) * share, toZ], 0.085, OLD_TIMBER);
    }
  }
  // Tiles; toward the front of both sides they are partly gone.
  addTileRoof(farm, random, { from: [middle - 6.9, eave - 0.08, fromZ - 0.8], along: [0, 0, toZ - fromZ + 0.7], up: [6.9, ridge - eave + 0.12, 0], columns: 6 + level * 3, rows: 3 + level, moss: 0.25, isGone(along, high) {
    return (along < 0.3 && high < 0.6 && random() < 0.75) || random() < 0.05;
  } });
  addTileRoof(farm, random, { from: [middle + 6.9, eave - 0.08, toZ - 0.1], along: [0, 0, fromZ - toZ - 0.7], up: [-6.9, ridge - eave + 0.12, 0], columns: 6 + level * 3, rows: 3 + level, moss: 0.25, isGone(along, high) {
    return (along > 0.45 && along < 0.7 && high > 0.3) || random() < 0.06;
  } });
}

// A slatted bench: seat and back of slats on dark iron feet. It looks toward -z.
function addBench(farm, made, x, y, z, long) {
  farm.moveTo(x, y, z);
  farm.setFootShade(0);
  for (let slat = 0; slat < 4; slat += 1) {
    farm.box(long, 0.05, 0.12, 0, 0.44, -0.24 + slat * 0.15, SLAT);
  }
  for (let slat = 0; slat < 4; slat += 1) {
    farm.box(long, 0.12, 0.05, 0, 0.56 + slat * 0.15, 0.27 + slat * 0.04, SLAT);
  }
  made.moveTo(x, y, z);
  made.setFootShade(0);
  for (const side of [-long / 2 + 0.25, 0, long / 2 - 0.25]) {
    made.box(0.09, 0.44, 0.5, side, 0, -0.02, BLACK);
    made.beam([side, 0.4, 0.24], [side, 1.16, 0.44], 0.09, BLACK);
  }
}

// What stands on the porch: benches and planters before it, two machines, rings,
// a table with chairs, shelves with red cases.
function addPorchThings(THREE, farm, made, random, level, ground) {
  const { fromZ, top } = PORCH;
  const floor = ground + top;
  addBench(farm, made, -30, ground, fromZ - 0.75, 4.2);
  addBench(farm, made, -21.4, ground, fromZ - 0.75, 2.6);
  for (const [x, z] of [[-27.6, fromZ - 0.3], [-22.4, fromZ - 0.3], [-33.4, fromZ - 0.4]]) {
    made.moveTo(x, ground, z);
    addTurned(THREE, made, [[0.3, 0], [0.34, 0.1], [0.26, 0.24], [0.42, 0.66], [0.52, 0.84], [0.46, 0.9], [0.3, 0.8]], 8 + level * 4, 0, 0, lookOf(ROCK, 1.6, [0.72, 0.74, 0.68], 0.5));
  }
  addWalker(THREE, made, level, -22, floor, 17, 3.5, 1.15);
  addWalker(THREE, made, level, -21.6, floor + 1.35, 20.6, 3.3, 1);
  made.moveTo(-21.8, floor, 20.6, 0.1);
  for (const [x, z] of [[-1.1, -1.4], [1, -1.4], [-1.1, 1.4], [1, 1.4]]) {
    made.box(0.12, 2.6, 0.12, x, 0, z, DARK_IRON);
  }
  for (const height of [1.24, 2.5]) {
    made.box(2.4, 0.09, 3, 0, height, 0, DARK_IRON);
  }
  made.box(1.6, 0.6, 0.9, 0, 2.6, 0.6, lookOf(STEEL, 1.6, [0.72, 0.17, 0.13]));
  // The round machine with its blue white rings.
  made.moveTo(-23.7, floor + 0.86, 19.4, 0.5, -Math.PI / 2);
  for (const [radius, low, look] of [[0.8, 0, GREY], [0.86, 0.16, lookOf(STEEL, 1.4, [0.9, 0.42, 0.2])], [0.8, 0.34, BLACK], [0.86, 0.5, lookOf(STEEL, 1.4, [0.9, 0.42, 0.2])], [0.74, 0.66, GREY]]) {
    made.round(radius, radius, 0.13, 12 + level * 6, 0, low, 0, look);
  }
  made.round(0.44, 0.44, 0.8, 12 + level * 4, 0, 0.05, 0, BLACK);
  addTurned(THREE, made, [[0.45, 0.83], [0.5, 0.83], [0.5, 0.86], [0.45, 0.86]], 12 + level * 6, 0, 0, lookOf(STEEL, 1.4, [0.42, 0.62, 0.78]));
  // Drums and crates beside them.
  addDrum(made, level, -24, floor, 21.8, 0.3, 0.9, GREY);
  addDrum(made, level, -24.7, floor, 22.1, 0.3, 0.9, lookOf(STEEL, 1.6, [0.3, 0.42, 0.5]));
  addCrate(made, level, -20.4, ground, 12.6, 0.2, 1.5, 0.7, 0.8, 1);
  // The table and its chairs at the end toward the annex.
  farm.moveTo(-29.4, floor, 19, 0.2);
  farm.box(1.7, 0.06, 1, 0, 0.74, 0, OLD_TIMBER);
  for (const [x, z] of [[-0.75, -0.4], [0.75, -0.4], [-0.75, 0.4], [0.75, 0.4]]) {
    farm.box(0.082, 0.74, 0.082, x, 0, z, OLD_TIMBER);
  }
  for (const [x, z, turn] of [[-28.6, 17.8, 0.3], [-30.3, 20.2, 2.9], [-27.9, 19.6, -1.3]]) {
    farm.moveTo(x, floor, z, turn);
    farm.box(0.46, 0.05, 0.46, 0, 0.44, 0, SLAT);
    for (const [legX, legZ, tall] of [[-0.2, -0.2, 1.02], [0.2, -0.2, 1.02], [-0.2, 0.2, 0.44], [0.2, 0.2, 0.44]]) {
      farm.box(0.082, tall, 0.082, legX, 0, legZ, SLAT);
    }
    for (const height of [0.68, 0.88]) {
      farm.box(0.42, 0.1, 0.04, 0, height, -0.2, SLAT);
    }
  }
  // Loose planks that lean on the rail, and the rail itself at the open end.
  farm.moveTo(0, floor, 0);
  for (let plank = 0; plank < 4; plank += 1) {
    farm.beam([-31.6 + plank * 0.16, 0.05 + plank * 0.02, 16 + plank * 0.3], [-32.7 + plank * 0.1, 0.8, 17.6 + plank * 0.24], 0.2, SLAT, 0.05);
  }
  for (const [x, z] of [[-32.9, 15.6], [-32.9, 17.2], [-32.9, 19.2]]) {
    farm.box(0.12, 1.05, 0.12, x, 0, z, TIMBER);
  }
  farm.beam([-32.9, 1, 14.7], [-32.9, 1.02, 19.4], 0.11, TIMBER);
  farm.beam([-32.9, 0.56, 14.7], [-32.9, 0.54, 19.4], 0.09, TIMBER);
}

// The annex: plaster on a foot of bricks, the arched window toward the barn, the
// stone framed door, gutters, and a tiled roof.
function addAnnex(THREE, farm, made, cards, random, level, ground) {
  const { fromX, toX, fromZ, toZ, eave, ridge } = ANNEX;
  const middleZ = (fromZ + toZ) / 2;
  const deep = toZ - fromZ;
  // The gable toward the barn; along runs from the lake side inland.
  farm.wall([fromX, fromZ], [fromX, toZ], -0.3, [[0, -0.8], [deep, -0.8], [deep, eave], [deep / 2, ridge - 0.12], [0, eave]], [openingCorners(deep / 2, 1.6, 0.8, 1.5, 6)], WALL);
  farm.wall([fromX + 0.02, toZ - 0.02], [toX, toZ - 0.02], -0.3, [[0, -0.8], [toX - fromX, -0.8], [toX - fromX, eave], [0, eave]], [openingCorners(1.75, 0.16, 1.3, 2.5)], WALL);
  farm.wall([toX, fromZ + 0.02], [fromX + 0.02, fromZ + 0.02], -0.3, [[0, -0.8], [toX - fromX, -0.8], [toX - fromX, eave], [0, eave]], [], WALL);
  farm.box(toX - fromX - 0.9, 3.7, deep - 0.9, (fromX + toX) / 2, 0.1, middleZ, DARK);
  // The foot of bricks, a finger before the plaster.
  made.box(0.12, 1.5, deep + 0.2, fromX - 0.05, -0.7, middleZ, RED_BRICKS);
  made.box(1, 1.45, 0.12, fromX + 0.44, -0.7, toZ + 0.04, RED_BRICKS);
  made.box(1.9, 1.42, 0.12, toX - 1.05, -0.7, toZ + 0.04, RED_BRICKS);
  // Door: stone frame with a lintel, a step and a cobbled landing.
  const doorX = fromX + 1.77;
  for (const side of [-0.78, 0.78]) {
    made.box(0.26, 2.62, 0.2, doorX + side, 0.04, toZ + 0.05, PALE_STONE);
  }
  made.box(2.1, 0.3, 0.26, doorX, 2.66, toZ + 0.06, PALE_STONE);
  made.box(2.24, 0.09, 0.34, doorX, 2.96, toZ + 0.08, PALE_STONE);
  farm.box(0.09, 2.5, 0.09, doorX - 0.6, 0.16, toZ - 0.1, TIMBER);
  farm.box(0.09, 2.5, 0.09, doorX + 0.6, 0.16, toZ - 0.1, TIMBER);
  made.box(1.9, 0.5, 0.7, doorX, -0.34, toZ + 0.3, SLABS);
  made.box(4.6, 0.5, 1.9, -33.9, -0.46, toZ + 1, COBBLES);
  // Window: cross bars and a pale sill.
  farm.box(0.082, 1.5, 0.09, fromX + 0.14, 1.6, middleZ, TIMBER);
  farm.box(0.082, 0.09, 0.8, fromX + 0.14, 2.35, middleZ, TIMBER);
  made.box(0.34, 0.12, 1.1, fromX - 0.04, 1.47, middleZ, PALE_STONE);
  // Gutters and the pipe at the corner.
  for (const z of [fromZ - 0.42, toZ + 0.42]) {
    made.beam([fromX - 0.36, eave - 0.24, z], [toX, eave - 0.24, z], 0.18, GUTTER);
  }
  made.beam([fromX - 0.16, 0, toZ + 0.2], [fromX - 0.16, eave - 0.5, toZ + 0.2], 0.13, lookOf(RUST, 2, [1.2, 0.66, 0.42]));
  made.beam([fromX - 0.16, eave - 0.5, toZ + 0.2], [fromX - 0.2, eave - 0.26, toZ + 0.42], 0.13, lookOf(RUST, 2, [1.2, 0.66, 0.42]));
  for (const height of [0.8, 1.9, 3]) {
    made.box(0.22, 0.09, 0.22, fromX - 0.16, height, toZ + 0.2, DARK_IRON);
  }
  // Roof, with boards along its edge.
  const wide = toX - fromX + 0.45;
  addTileRoof(farm, random, { from: [fromX - 0.4, eave - 0.2, toZ + 0.4], along: [wide, 0, 0], up: [0, ridge - eave + 0.2, -(deep / 2 + 0.4)], columns: 4 + level * 2, rows: 2 + level, moss: 0.15, isGone() {
    return false;
  } });
  addTileRoof(farm, random, { from: [toX + 0.05, eave - 0.2, fromZ - 0.4], along: [-wide, 0, 0], up: [0, ridge - eave + 0.2, deep / 2 + 0.4], columns: 4 + level * 2, rows: 2 + level, moss: 0.15, isGone() {
    return false;
  } });
  for (const side of [-1, 1]) {
    farm.beam([fromX - 0.34, eave - 0.3, middleZ + side * (deep / 2 + 0.36)], [fromX - 0.34, ridge - 0.12, middleZ], 0.16, GUTTER);
  }
  const base = ground;
  cards.addIvy(random, { from: [fromX - 0.06, fromZ], to: [fromX - 0.06, toZ], bottom: base, top: base + ridge - 0.4, size: 0.9, tone: [0.9, 1, 0.82], isLeafy(along, height) {
    const isInWindow = Math.abs(along - deep / 2) < 0.75 && height - base > 1.3 && height - base < 3.3;
    const roof = eave + (1 - Math.abs(along / (deep / 2) - 1)) * (ridge - eave) - 0.3;
    const climbs = fractalNoise(along * 0.42 + 2, (height - base) * 0.16, 77, 2) + 0.1 * Math.abs(along / (deep / 2) - 1);
    return !isInWindow && height - base < roof && climbs > 0.52;
  } });
}

// The back wall of the porch is the house's: door frame, boarded window and ivy.
function addBackWall(farm, made, cards, random, level, ground) {
  const z = PORCH.toZ;
  for (const side of [-0.8, 0.8]) {
    made.box(0.26, 2.5, 0.2, -26.6 + side, PORCH.top, z - 0.1, PALE_STONE);
  }
  made.box(2.1, 0.3, 0.26, -26.6, PORCH.top + 2.44, z - 0.12, PALE_STONE);
  for (let board = 0; board < 5; board += 1) {
    farm.box(0.22, 1.7, 0.05, -30.2 + board * 0.27, PORCH.top + 0.8 + random() * 0.1, z - 0.08, SLAT, 0, (random() - 0.5) * 0.06);
  }
  farm.beam([-30.6, PORCH.top + 1.2, z - 0.14], [-28.9, PORCH.top + 1.7, z - 0.14], 0.14, SLAT, 0.04);
  cards.addIvy(random, { from: [-20.7, z - 0.06], to: [-25.4, z - 0.06], bottom: ground + PORCH.top, top: ground + 4.4, size: 1, tone: [0.62, 0.74, 0.6], isLeafy(along, height) {
    return random() < 0.75 - 0.5 * ((height - ground - 1) / 3.4);
  } });
  cards.addIvy(random, { from: [-28.6, z - 0.06], to: [-31.4, z - 0.06], bottom: ground + PORCH.top, top: ground + 2.4, size: 0.9, tone: [0.62, 0.74, 0.6], isLeafy() {
    return random() < 0.7;
  } });
  // Clover that hangs over the broken wall.
  for (let tuft = 0; tuft < 4 + level * 4; tuft += 1) {
    const x = -32.6 + random() * 5;
    const y = ground + PORCH.top + 0.1 + random() * 0.4;
    cards.addCard([[x - 0.5, y - 0.5, PORCH.fromZ - 0.32], [x + 0.5, y - 0.5, PORCH.fromZ - 0.32], [x + 0.5, y + 0.4, PORCH.fromZ - 0.1], [x - 0.5, y + 0.4, PORCH.fromZ - 0.1]], CELL.clover, [0.8, 0.8, 0.8], [0, 0.7, -0.6]);
  }
}

// Builds porch and annex on ground of this height.
export function addPorch(THREE, { farm, made, cards, random, quality, ground }) {
  const level = countFor(quality, 2, 1, 0);
  // Goes back to the map's own axes, with heights from the ground.
  function stand() {
    farm.moveTo(0, ground, 0);
    made.moveTo(0, ground, 0);
    farm.setFootShade(0.15);
    made.setFootShade(0.2);
  }
  stand();
  addBase(farm, made, random, level);
  addRoof(farm, random, level);
  addAnnex(THREE, farm, made, cards, random, level, ground);
  addBackWall(farm, made, cards, random, level, ground);
  // A blue sheet by the machines, a white lamp under the roof.
  addSheet(THREE, made, 5, 4, 2.6, 2.4, lookOf(CLOTH, 2.4, [0.14, 0.24, 0.72]), function placeAt(across, down) {
    return [-25.2 + across * 2.4, PORCH.top + 0.06 + 0.05 * Math.max(0, Math.sin(across * 9 + down * 5)), 17.6 + down * 2.6];
  });
  made.box(1.2, 0.08, 0.12, -26.8, PORCH.eave - 0.24, 18.6, glowOf([1.3, 1.4, 1.4]));
  made.box(1.3, 0.05, 0.2, -26.8, PORCH.eave - 0.155, 18.6, WHITE);
  addPorchThings(THREE, farm, made, random, level, ground);
  stand();
}

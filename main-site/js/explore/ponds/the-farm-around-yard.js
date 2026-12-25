// Explore: what stands about in the yard and round the field of the Farm: the
// two rusty silos and their tanks, the shack with the water wheel and the yellow
// awning, the paved ring, low broken walls, the bridges, the rail fence and the
// old tractor, tents, poles with their wires, the pads on the headland, and the
// chickens.

import { countFor } from "../../fishing/scene-parts.js";
import { distanceToPath, openingCorners } from "./around-kit.js";
import { DITCH, FIELD } from "./the-farm-around-land.js";
import { BRICK, PLANK, ROCK, RUST, SHEET, SHINGLE, STEEL, STONE, lookOf } from "./the-farm-around-look.js";

const WOOD = lookOf(PLANK, 2.4, [0.86, 0.72, 0.56], 0.25);
const OLD_WOOD = lookOf(PLANK, 2.4, [0.5, 0.41, 0.33], 0.4);
const LOG = lookOf(PLANK, 1.8, [0.52, 0.44, 0.33], 1);
const IRON = lookOf(RUST, 4, [0.94, 0.82, 0.76], 0.2);
const DARK_IRON = lookOf(RUST, 3, [0.4, 0.34, 0.33]);
const WHITE = lookOf(STEEL, 3, [1.24, 1.22, 1.16]);
const BLACK = lookOf(STEEL, 2, [0.05, 0.05, 0.055]);
const PAVING = lookOf(ROCK, 2.6, [1.3, 1.22, 1.1], 0.6);
const BRICKS = lookOf(BRICK, 2.3, [0.98, 0.9, 0.84], 0.5);
const CLOTH = lookOf(STEEL, 6, [0.24, 0.31, 0.42]);
const WIRE = lookOf(STEEL, 2, [0.09, 0.085, 0.085]);

/* ------------------------------------------------------------------ */
/* Silos and tanks                                                      */
/* ------------------------------------------------------------------ */

// One tall silo: a drum of plates with rims, a lattice window high up, patches of
// odd plates, a domed cap and a stub on it. The ivy is dark moss on its shade.
function addSilo(made, random, level, x, z, ground, tall) {
  const sides = 14 + level * 8;
  const radius = 3.2;
  made.moveTo(x, ground - 0.8, z, random() * 3);
  made.setFootShade(0.45);
  // Dark with ivy and wet up to the windows, orange above.
  made.round(radius, radius, tall * 0.56, sides, 0, 0, 0, lookOf(RUST, 5, [0.5, 0.5, 0.38], 1));
  made.round(radius, radius, tall * 0.44 - 2.2, sides, 0, tall * 0.56, 0, IRON);
  for (let ring = 0; ring < 5 + level * 2; ring += 1) {
    const height = 0.4 + (ring / (5 + level * 2)) * (tall - 2.6);
    made.round(radius + 0.09, radius + 0.09, 0.16, sides, 0, height, 0, DARK_IRON, true);
  }
  for (const [low, high, from, to] of [[0, 0.75, radius + 0.24, radius * 0.93], [0.75, 1.5, radius * 0.93, radius * 0.66], [1.5, 2, radius * 0.66, radius * 0.24]]) {
    made.round(to, from, high - low, sides, 0, tall - 2.2 + low, 0, IRON);
  }
  made.round(0.62, 0.72, 0.9, 8 + level * 2, 0, tall - 0.3, 0, DARK_IRON);
  made.round(0.8, 0.8, 0.14, 8 + level * 2, 0, tall + 0.6, 0, IRON);
  // Odd plates riveted on, some bright, some nearly black.
  for (let plate = 0; plate < 10 + level * 14; plate += 1) {
    const angle = random() * 6.283;
    const light = 0.3 + random() * 0.7;
    const wide = 1 + random() * 0.8;
    made.box(wide, 1.2 + random() * 1.8, 0.1, Math.sin(angle) * (radius - 0.02), 1 + random() * (tall - 6), Math.cos(angle) * (radius - 0.02), lookOf(RUST, 2.6, [1.08 * light, 0.86 * light, 0.8 * light], 0.3), angle);
  }
  // The openings with bars across, dark inside.
  for (let opening = 0; opening < 4; opening += 1) {
    const angle = (opening / 4) * 6.283 + 0.4;
    const outX = Math.sin(angle);
    const outZ = Math.cos(angle);
    made.box(1.5, 2.4, 0.16, outX * (radius - 0.02), tall - 7, outZ * (radius - 0.02), BLACK, angle);
    for (let bar = -1; bar <= 1; bar += 1) {
      made.box(0.08, 2.5, 0.08, outX * (radius + 0.1) + outZ * bar * 0.42, tall - 7.05, outZ * (radius + 0.1) - outX * bar * 0.42, IRON, angle);
    }
    made.box(1.6, 0.1, 0.1, outX * (radius + 0.1), tall - 5.9, outZ * (radius + 0.1), IRON, angle);
  }
  // A ladder in its cage, and a pipe down the side.
  for (const side of [-0.28, 0.28]) {
    made.beam([side, 0.4, radius + 0.3], [side, tall - 1.8, radius + 0.3], 0.07, DARK_IRON);
  }
  for (let rung = 0; rung < 12 + level * 16; rung += 1) {
    made.beam([-0.28, 0.8 + (rung / (12 + level * 16)) * (tall - 3), radius + 0.3], [0.28, 0.8 + (rung / (12 + level * 16)) * (tall - 3), radius + 0.3], 0.05, DARK_IRON);
  }
  made.beam([radius + 0.24, 0, 0.6], [radius + 0.24, tall - 2.4, 0.6], 0.3, DARK_IRON);
}

// A round open tank with a rim, and scaffolding round its top.
function addTank(made, x, z, ground, radius, tall, sides) {
  made.moveTo(x, ground - 0.7, z);
  made.setFootShade(0.45);
  made.round(radius, radius, tall, sides, 0, 0, 0, IRON);
  made.round(radius + 0.14, radius + 0.14, 0.2, sides, 0, tall - 0.12, 0, DARK_IRON);
  made.round(radius * 0.97, radius * 0.97, 0.1, sides, 0, tall + 0.03, 0, lookOf(RUST, 2, [0.22, 0.2, 0.2]));
  for (const share of [0.33, 0.66]) {
    made.round(radius + 0.07, radius + 0.07, 0.13, sides, 0, tall * share, 0, DARK_IRON, true);
  }
}

/* ------------------------------------------------------------------ */
/* The shack with the water wheel                                       */
/* ------------------------------------------------------------------ */

// A roof side of loose shingle boards between its eave and its ridge.
function addShackRoof(farm, random, { from, to, eave, ridge, level, holes }) {
  const strips = 5 + level * 4;
  for (let strip = 0; strip < strips; strip += 1) {
    const left = from + (strip / strips) * (to - from);
    const right = from + ((strip + 1) / strips) * (to - from) + 0.04;
    const rows = 2 + level;
    for (let row = 0; row < rows; row += 1) {
      if (random() >= holes) {
        const low = row / rows - 0.02;
        const high = (row + 1) / rows + 0.03;
        const lift = random() * 0.09;
        const light = 0.7 + random() * 0.6;
        const corners = [
          [left, eave[0] + (ridge[0] - eave[0]) * low + lift, eave[1] + (ridge[1] - eave[1]) * low], [right, eave[0] + (ridge[0] - eave[0]) * low + lift, eave[1] + (ridge[1] - eave[1]) * low],
          [right, eave[0] + (ridge[0] - eave[0]) * high + lift * 0.4, eave[1] + (ridge[1] - eave[1]) * high], [left, eave[0] + (ridge[0] - eave[0]) * high + lift * 0.4, eave[1] + (ridge[1] - eave[1]) * high],
        ];
        if (eave[1] < ridge[1]) {
          corners.reverse();
        }
        farm.slab(corners, 0.09, lookOf(SHINGLE, 1.9, [1.3 * light, 0.92 * light, 0.72 * light], 0.8));
      }
    }
  }
}

// The shack: an open porch with a red floor under a yellow cloth, two mossy
// roofs, and the great wheel in the ditch at its side.
function addMill(farm, made, random, level, ground) {
  const turn = 0.22;
  farm.moveTo(-41, ground, 66.5, turn);
  made.moveTo(-41, ground, 66.5, turn);
  farm.setFootShade(0.35);
  made.setFootShade(0.3);
  // Its floor stands on posts over the ditch at the back.
  farm.box(9.4, 0.3, 7.4, 0, 0.35, 0, WOOD);
  for (const x of [-4.4, 0, 4.4]) {
    for (const z of [-3.4, 0, 3.4]) {
      farm.box(0.28, 3.4, 0.28, x, -2.9, z, OLD_WOOD);
    }
  }
  // The red carpet on it, steps, and the back room with its door.
  farm.box(6, 0.05, 3.4, -0.6, 0.65, -1.8, lookOf(PLANK, 3, [1.05, 0.16, 0.12]));
  for (let step = 0; step < 2; step += 1) {
    farm.box(5, 0.2, 0.5, -0.6, 0.22 - step * 0.2, -3.95 - step * 0.45, WOOD);
  }
  farm.wall([-4.6, 0.4], [4.6, 0.4], 0.16, [[0, 0.6], [9.2, 0.6], [9.2, 3.5], [0, 3.5]], [openingCorners(3.3, 0.66, 1.2, 2.1), openingCorners(6.6, 1.5, 1.6, 1)], WOOD);
  farm.wall([-4.6, 3.5], [4.6, 3.5], 0.16, [[0, 0.4], [9.2, 0.4], [9.2, 3.2], [0, 3.2]], [openingCorners(4.6, 1.5, 1.2, 1)], WOOD);
  farm.wall([-4.6, 0.4], [-4.6, 3.6], 0.16, [[0, 0.4], [3.2, 0.4], [3.2, 3.3], [0, 4.4]], [], WOOD);
  farm.wall([4.6, 0.4], [4.6, 3.6], 0.16, [[0, 0.4], [3.2, 0.4], [3.2, 3.3], [0, 4.4]], [openingCorners(1.6, 1.5, 1, 1)], WOOD);
  farm.box(8.7, 2.5, 2.7, 0, 0.7, 1.95, lookOf(PLANK, 3, [0.12, 0.09, 0.07]));
  // Posts, plates and rails of the porch.
  for (const x of [-4.5, -1.5, 1.7, 4.5]) {
    farm.box(0.2, 2.9, 0.2, x, 0.6, -3.5, WOOD);
    farm.beam([x, 3.3, -3.5], [x, 4.7, 0.2], 0.15, WOOD);
  }
  farm.beam([-4.8, 3.42, -3.5], [4.8, 3.42, -3.5], 0.2, WOOD);
  for (const [from, to] of [[[-4.5, -3.5], [-4.5, 0.3]], [[4.5, -3.5], [4.5, 0.3]], [[1.7, -3.5], [4.5, -3.5]]]) {
    for (const height of [1.1, 1.55]) {
      farm.beam([from[0], height, from[1]], [to[0], height, to[1]], 0.1, WOOD);
    }
  }
  addShackRoof(farm, random, { from: -5.3, to: 5.2, eave: [3.25, -4.3], ridge: [5.1, 0.6], level, holes: 0.02 });
  addShackRoof(farm, random, { from: -5.3, to: 5.2, eave: [3.05, 4.3], ridge: [5.1, 0.6], level, holes: 0.03 });
  // The higher roof behind, with a gap in it.
  addShackRoof(farm, random, { from: -1.2, to: 4.8, eave: [4.7, -0.6], ridge: [6.5, 1.7], level, holes: 0.08 });
  addShackRoof(farm, random, { from: -1.2, to: 4.8, eave: [4.5, 4], ridge: [6.5, 1.7], level, holes: 0.08 });
  for (const x of [-1, 4.6]) {
    farm.wall([x, -0.4], [x, 3.8], 0.12, [[0, 4.4], [4.2, 4.4], [4.2, 4.6], [2.1, 6.4], [0, 4.7]], [], OLD_WOOD);
  }
  made.box(0.8, 2.6, 0.8, 2.6, 5, -0.2, lookOf(RUST, 2, [0.7, 0.5, 0.42]));
  made.round(0.2, 0.24, 1.7, 7 + level * 2, 2.6, 7.5, -0.2, IRON);
  // The yellow cloth over the steps.
  const cloth = lookOf(STEEL, 6, [1.2, 0.86, 0.13]);
  const peak = [-4.6, 3.5, -3.6];
  farm.setFootShade(0);
  made.setFootShade(0);
  made.slab([[-5.4, 2.1, -6], [-2.4, 2.7, -4.9], [1.9, 3.3, -3.6], peak], 0.04, cloth);
  made.beam([-5.4, -0.4, -6], [-5.4, 2.2, -6], 0.08, WOOD);
  // What is sold there: lamps, boxes, jars.
  for (let thing = 0; thing < 7 + level * 7; thing += 1) {
    const light = 0.5 + random();
    const kinds = [[0.4, 0.62, 0.72], [0.9, 0.5, 0.2], [0.3, 0.34, 0.4], [0.8, 0.76, 0.6]];
    const colour = kinds[thing % 4];
    made.box(0.3 + random() * 0.5, 0.25 + random() * 0.7, 0.3 + random() * 0.3, -4 + random() * 8, 0.68, -0.9 + random() * 0.9, lookOf(STEEL, 1.2, [colour[0] * light, colour[1] * light, colour[2] * light]), random());
  }
  // The white cabinets and tanks at the corner by the wheel.
  made.setFootShade(0.2);
  made.box(1.1, 2.1, 0.5, 5.6, 4.2, 0.4, lookOf(STEEL, 1.1, [0.72, 0.72, 0.72]));
  made.beam([5.6, -2.4, 0.4], [5.6, 6.8, 0.4], 0.2, WHITE);
  for (const [x, z, height] of [[6.4, 1.4, 1], [6.4, 1.4, 2.5], [6.4, 1.4, 4], [7, 0.2, 4.4]]) {
    made.round(0.52, 0.52, 1.1, 8 + level * 3, x, height, z, lookOf(STEEL, 1.3, [0.66, 0.68, 0.72]));
    made.round(0.6, 0.6, 0.12, 8 + level * 3, x, height + 1.1, z, WHITE);
  }
  addWheel(farm, level, [7.6, 1.7, 4.6], 3.4);
}

// The water wheel: two rims, spokes and paddles, turning over the ditch, still.
function addWheel(farm, level, middle, radius) {
  const spokes = 8 + level * 2;
  const steps = spokes * 2;
  const wood = lookOf(PLANK, 1.8, [0.86, 0.5, 0.3], 0.3);
  farm.setFootShade(0);
  farm.beam([middle[0] - 1.6, middle[1], middle[2]], [middle[0] + 1.3, middle[1], middle[2]], 0.34, OLD_WOOD);
  for (let step = 0; step < steps; step += 1) {
    const angle = (step / steps) * Math.PI * 2;
    const next = ((step + 1) / steps) * Math.PI * 2;
    for (const side of [-0.62, 0.62]) {
      farm.beam([middle[0] + side, middle[1] + Math.cos(angle) * radius, middle[2] + Math.sin(angle) * radius], [middle[0] + side, middle[1] + Math.cos(next) * radius, middle[2] + Math.sin(next) * radius], 0.12, wood, 0.42);
      if (step % 2 === 0) {
        farm.beam([middle[0] + side, middle[1], middle[2]], [middle[0] + side, middle[1] + Math.cos(angle) * radius, middle[2] + Math.sin(angle) * radius], 0.13, wood);
      }
    }
    const inner = radius - 0.55;
    farm.beam([middle[0] - 0.6, middle[1] + Math.cos(angle) * (inner + 0.4), middle[2] + Math.sin(angle) * (inner + 0.4)], [middle[0] + 0.6, middle[1] + Math.cos(angle) * (inner + 0.4), middle[2] + Math.sin(angle) * (inner + 0.4)], 0.07, wood, 0.6);
  }
  for (const side of [-1.3, 1.2]) {
    farm.beam([middle[0] + side, middle[1] - 5, middle[2] - 0.9], [middle[0] + side, middle[1], middle[2]], 0.24, OLD_WOOD);
    farm.beam([middle[0] + side, middle[1] - 5, middle[2] + 0.9], [middle[0] + side, middle[1], middle[2]], 0.24, OLD_WOOD);
  }
}

/* ------------------------------------------------------------------ */
/* The yard                                                             */
/* ------------------------------------------------------------------ */

// Flat broken stones over a round or a long patch.
function addPaving(made, random, heightAt, { x, z, reachX, reachZ, count, size }) {
  for (let stone = 0; stone < count; stone += 1) {
    const angle = stone * 2.4;
    const out = Math.sqrt((stone + 0.4) / count);
    const pointX = x + Math.cos(angle) * out * reachX;
    const pointZ = z + Math.sin(angle) * out * reachZ;
    const corners = [];
    const around = 5 + Math.floor(random() * 2);
    const light = 0.75 + random() * 0.45;
    const lift = 0.05 + random() * 0.05;
    for (let corner = 0; corner < around; corner += 1) {
      const heading = -(corner / around) * 6.283;
      const reach = size * (0.72 + random() * 0.45);
      const cornerX = pointX + Math.cos(heading) * reach;
      const cornerZ = pointZ + Math.sin(heading) * reach;
      corners.push([cornerX, heightAt(cornerX, cornerZ) + lift, cornerZ]);
    }
    made.slab(corners, 0.3, lookOf(ROCK, 2.2, [1.34 * light, 1.26 * light, 1.14 * light], 0.45));
  }
}

// A low broken wall of bricks along places [x, z]; every length ends at another
// height.
function addLowWall(made, random, heightAt, places, tall, thick, look) {
  for (let index = 1; index < places.length; index += 1) {
    const from = places[index - 1];
    const to = places[index];
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const pieces = Math.max(1, Math.round(long / 1.3));
    for (let piece = 0; piece < pieces; piece += 1) {
      const share = (piece + 0.5) / pieces;
      const x = from[0] + (to[0] - from[0]) * share;
      const z = from[1] + (to[1] - from[1]) * share;
      const height = tall * (0.62 + random() * 0.5);
      made.box(long / pieces + 0.06, height + 0.6, thick * (0.92 + random() * 0.16), x, heightAt(x, z) - 0.6, z, look, -Math.atan2(to[1] - from[1], to[0] - from[0]) + (random() - 0.5) * 0.03, (random() - 0.5) * 0.03);
      if (random() < 0.6) {
        made.box(long / pieces + 0.1, 0.16, thick * 1.25, x, heightAt(x, z) + height - 0.04, z, PAVING, -Math.atan2(to[1] - from[1], to[0] - from[0]) + (random() - 0.5) * 0.08);
      }
    }
  }
}

// The paved ring with its small centre stone, the crooked paving round it, the
// round lawn's wall and the tanks in brick by the track.
function addYard(farm, made, random, level, heightAt) {
  made.moveTo(0, 0, 0);
  made.setFootShade(0);
  const middle = [-43, 51];
  const ground = heightAt(middle[0], middle[1]);
  const pieces = 12 + level * 8;
  for (const [near, far, lift] of [[1.7, 2.5, 0.1], [2.62, 3.5, 0.07], [3.62, 4.4, 0.05]]) {
    for (let piece = 0; piece < pieces; piece += 1) {
      const from = (piece / pieces) * 6.283 + near;
      const to = ((piece + 0.94) / pieces) * 6.283 + near;
      const light = 0.8 + random() * 0.35;
      const corners = [[from, far], [to, far], [to, near], [from, near]].map(function place([angle, reach]) {
        return [middle[0] + Math.sin(angle) * reach, ground + lift + random() * 0.03, middle[1] + Math.cos(angle) * reach];
      });
      made.slab(corners, 0.4, lookOf(ROCK, 2, [1.3 * light, 1.22 * light, 1.08 * light], 0.35));
    }
  }
  made.round(0.7, 0.82, 0.5, 8 + level * 4, middle[0], ground - 0.1, middle[1], PAVING);
  made.round(0.34, 0.5, 0.75, 7 + level * 3, middle[0], ground + 0.38, middle[1], PAVING);
  made.round(0.56, 0.4, 0.22, 8 + level * 3, middle[0], ground + 1.1, middle[1], PAVING);
  addPaving(made, random, heightAt, { x: -38, z: 43, reachX: 3, reachZ: 4, count: 16 + level * 20, size: 0.75 });
  addPaving(made, random, heightAt, { x: -46.5, z: 24, reachX: 4.4, reachZ: 5.4, count: 12 + level * 18, size: 0.8 });
  addPaving(made, random, heightAt, { x: -5, z: 8, reachX: 3, reachZ: 5.6, count: 8 + level * 8, size: 0.7 });
  // The curved wall round the lawn, from the house to the shack, broken once.
  const lawn = [];
  for (let step = 0; step <= 18; step += 1) {
    const angle = 2.75 + step * 0.21;
    lawn.push([-43 + Math.sin(angle) * 10.4, 51 + Math.cos(angle) * 10.4]);
  }
  addLowWall(made, random, heightAt, lawn.slice(0, 9), 0.75, 0.5, BRICKS);
  addLowWall(made, random, heightAt, lawn.slice(10), 1.05, 0.5, BRICKS);
  addLowWall(made, random, heightAt, [[-39.6, 14], [-42.4, 10], [-43, 4]], 0.8, 0.5, lookOf(ROCK, 4, [1, 0.96, 0.86], 1));
  addLowWall(made, random, heightAt, [[-20, 11], [-14.4, 15], [-12.8, 22]], 0.7, 0.5, lookOf(ROCK, 4, [1, 0.96, 0.86], 1));
  // Round rusty tanks sunk in the ground by the track (picture 04).
  for (const [x, z, radius] of [[-58.4, 56.4, 1.5], [-62.2, 58.6, 1.25], [-65.4, 61, 1.55]]) {
    const foot = heightAt(x, z);
    made.moveTo(x, foot - 0.4, z);
    made.setFootShade(0.25);
    made.round(radius, radius, 1.5, 10 + level * 5, 0, 0, 0, IRON);
    made.round(radius * 1.06, radius * 1.06, 0.2, 10 + level * 5, 0, 1.45, 0, IRON);
    made.round(radius * 0.4, radius * 0.94, 0.24, 10 + level * 5, 0, 1.64, 0, lookOf(RUST, 2, [1.1, 0.9, 0.8]));
  }
  // The blue tent over a trailer.
  made.moveTo(-34.6, heightAt(-34.6, 56), 56, 0.5);
  made.setFootShade(0.25);
  made.box(4.4, 0.5, 2.2, 0, 0.55, 0, DARK_IRON);
  made.slab([[-2.3, 0.9, 1.5], [2.3, 0.9, 1.5], [2.1, 2.6, 0.35], [-2.1, 2.5, 0.35]], 0.06, CLOTH);
  made.slab([[2.3, 0.9, -1.5], [-2.3, 0.9, -1.5], [-2.1, 2.5, 0.35], [2.1, 2.6, 0.35]], 0.06, CLOTH);
  made.slab([[-2.2, 1, 1.4], [-2.1, 2.5, 0.35], [-2.2, 1, -1.4]], 0.05, CLOTH);
  made.slab([[2.2, 1, -1.4], [2.1, 2.6, 0.35], [2.2, 1, 1.4]], 0.05, CLOTH);
  for (const x of [-1.4, 1.4]) {
    for (const z of [-1.1, 1.1]) {
      addTyre(made, x, 0.4, z, 0.42, 0.26, level);
    }
  }
  // Crates and drums, a few by each building.
  const heaps = [[-52, 16], [-41.4, 46], [-55.8, 30], [-37.4, 62], [-48, 58], [-16, 28], [-58, 18]];
  for (const [x, z] of heaps) {
    for (let crate = 0; crate < 2 + level * 2; crate += 1) {
      const pointX = x + (random() - 0.5) * 3;
      const pointZ = z + (random() - 0.5) * 3;
      const size = 0.55 + random() * 0.5;
      made.moveTo(pointX, heightAt(pointX, pointZ) - 0.06, pointZ, random() * 3);
      if (crate % 3 === 2) {
        made.round(0.34, 0.34, 0.98, 8 + level * 3, 0, 0, 0, lookOf(RUST, 1.6, [0.9, 0.95, 1.05]));
      } else {
        made.box(size * 1.6, size, size, 0, 0, 0, lookOf(STEEL, 1.4, [0.24, 0.29, 0.34]));
        made.box(size * 1.64, 0.08, size * 1.04, 0, size * 0.7, 0, lookOf(STEEL, 1.4, [0.55, 0.52, 0.42]));
      }
    }
  }
  // Steps, wood and a cart at the back of the jetty.
  farm.moveTo(0, 0, 0);
  farm.setFootShade(0);
  for (let step = 0; step < 4; step += 1) {
    const z = 1.75 + step * 0.72;
    farm.box(3 + random() * 0.3, 0.6, 0.62, -0.6 + random() * 0.2, Math.max(0.06, heightAt(-0.6, z) + 0.05) - 0.56, z, WOOD, (random() - 0.5) * 0.05);
  }
}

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

/* ------------------------------------------------------------------ */
/* The field                                                            */
/* ------------------------------------------------------------------ */

// The rail fence along places [x, z]: posts that lean, two rails, some fallen.
function addFence(farm, random, heightAt, places) {
  let before = null;
  for (let index = 1; index < places.length; index += 1) {
    const from = places[index - 1];
    const to = places[index];
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const spans = Math.max(1, Math.round(long / 3));
    for (let span = 0; span <= spans; span += 1) {
      const x = from[0] + ((to[0] - from[0]) * span) / spans;
      const z = from[1] + ((to[1] - from[1]) * span) / spans;
      const ground = heightAt(x, z);
      const top = 1 + random() * 0.24;
      if (span > 0 || before === null) {
        farm.beam([x, ground - 0.4, z], [x + (random() - 0.5) * 0.16, ground + top, z + (random() - 0.5) * 0.16], 0.15, WOOD, 0.12);
      }
      if (before !== null && span > 0) {
        for (const rail of [0.46, 0.9]) {
          let end = ground + rail + (random() - 0.5) * 0.1;
          if (random() < 0.1) {
            end = ground + 0.06;
          }
          farm.beam([before[0], before[1] + rail, before[2]], [x, end, z], 0.06, WOOD, 0.14);
        }
      }
      before = [x, ground, z];
    }
  }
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

// The field: goal patches of dark plates, benches, logs, the fence, the
// tractor, tents, the small white craft and stumps.
function addField(farm, made, random, level, heightAt) {
  made.moveTo(0, 0, 0);
  made.setFootShade(0);
  farm.moveTo(0, 0, 0);
  farm.setFootShade(0);
  for (const x of [FIELD.x - 24, FIELD.x + 24]) {
    for (let stone = 0; stone < 14 + level * 14; stone += 1) {
      const angle = stone * 2.4;
      const out = Math.sqrt((stone + 0.5) / (14 + level * 14));
      const pointX = x + Math.cos(angle) * out * 3;
      const pointZ = FIELD.z + Math.sin(angle) * out * 4.4;
      const corners = [];
      for (let corner = 0; corner < 6; corner += 1) {
        const heading = -(corner / 6) * 6.283 + 0.3;
        corners.push([pointX + Math.cos(heading) * 0.7, heightAt(pointX, pointZ) + 0.07 + random() * 0.02, pointZ + Math.sin(heading) * 0.7]);
      }
      made.slab(corners, 0.3, lookOf(STEEL, 1.5, [0.3, 0.32, 0.37]));
    }
  }
  addFence(farm, random, heightAt, [[-32, 128], [-44, 134], [-58, 138.6], [-66, 139]]);
  addFence(farm, random, heightAt, [[-74, 139], [-88, 136.6], [-98, 130], [-104, 121]]);
  addFence(farm, random, heightAt, [[-99, 106], [-96.6, 100], [-90, 97]]);
  addFence(farm, random, heightAt, [[-104, 34], [-103, 45], [-97, 53]]);
  addTractor(made, random, level, -95.6, 121.4, heightAt(-95.6, 121.4), 0.62);
  // Benches that lean back.
  for (const [x, z, turn] of [[-46, 133, 0.35], [-86, 132.4, -0.4]]) {
    made.moveTo(x, heightAt(x, z), z, turn);
    made.setFootShade(0.15);
    made.box(4.6, 0.1, 0.55, 0, 0.5, 0, WHITE);
    made.slab([[-2.3, 0.6, 0.34], [2.3, 0.6, 0.34], [2.3, 1.7, 0.8], [-2.3, 1.7, 0.8]], 0.1, WHITE);
    made.box(4.7, 0.14, 0.2, 0, 0.3, -0.24, lookOf(STEEL, 1.2, [0.14, 0.5, 0.42]));
    for (const side of [-2, 0, 2]) {
      made.beam([side, -0.2, -0.2], [side, 0.5, -0.2], 0.09, IRON);
      made.beam([side, -0.2, 0.7], [side, 1.4, 0.7], 0.09, IRON);
    }
  }
  // Mossy logs along the ditch, and stumps.
  for (const [x, z, turn, long, thick] of [[-49, 87, 0.3, 5.4, 0.34], [-53, 88.6, -0.2, 4, 0.28], [-74, 92.4, 0.14, 6, 0.36], [-83, 95.4, 0.5, 4.4, 0.3], [-39, 87, 1, 3.4, 0.3], [-30, 100, 1.3, 5, 0.33]]) {
    const log = made.makeRound(thick, thick * 1.14, long, 7 + level * 4);
    log.rotateZ(Math.PI / 2);
    farm.moveTo(x, heightAt(x, z) + thick * 0.72, z, turn, 0, (random() - 0.5) * 0.09);
    farm.add(log, LOG);
  }
  for (const [x, z] of [[-55, 95.6], [-38, 97], [-92, 103], [-34, 112]]) {
    farm.moveTo(x, heightAt(x, z) - 0.2, z, random() * 3);
    farm.round(0.46, 0.72, 0.9 + random() * 0.4, 8 + level * 4, 0, 0, 0, LOG);
  }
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
  const lines = [[[-44, 82, 9.5], [-88, 95, 9], [-109, 101, 26]], [[-96, 100, 8.5], [-132, 122, 8.5], [-168, 140, 9]], [[-51, 6, 9], [-54, 26, 9.4]]];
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
  for (const [x, z, size] of [[-54, -21, 2.3], [-46.6, -24.6, 1.9], [-60, -14.4, 2]]) {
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
  const places = [[-51, 30], [-52.6, 32], [-49.4, 33.2], [-53.8, 45.6], [-51.6, 47], [-40.6, 38], [-42, 35.6], [-57, 64], [-54.6, 61.4]];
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
  addSilo(made, random, level, -30.4, 82, heightAt(-30.4, 82), 21.5);
  addSilo(made, random, level, -34.4, 90.6, heightAt(-34.4, 90.6), 22.5);
  await breathe();
  addTank(made, -36.6, 78.2, heightAt(-36.6, 80.6), 2.2, 7.4, 12 + level * 7);
  addTank(made, -25.4, 73.4, heightAt(-25.4, 70), 1.5, 4.2, 10 + level * 6);
  // The tank that lies on its side.
  const lying = made.makeRound(1.5, 1.5, 6.4, 12 + level * 7);
  lying.rotateZ(Math.PI / 2);
  made.moveTo(-27.6, heightAt(-27.6, 66.4) + 1.2, 66.4, 0.5, 0, 0.05);
  made.setFootShade(0);
  made.add(lying, IRON);
  addMill(farm, made, random, level, heightAt(-41, 64.6) - 0.1);
  await breathe();
  addYard(farm, made, random, level, heightAt);
  await breathe();
  addField(farm, made, random, level, heightAt);
  await breathe();
  addBridge(farm, random, level, -66, 83.6, 0.05, 11, 4.6, 2.9);
  addBridge(farm, random, level, -50, 79, 0.24, 9.4, 2, 2.7);
  addBridge(farm, random, level, -118, 90.4, -0.05, 9.6, 2.6, 2.7);
  addPoles(farm, made, level, heightAt);
  addHeadland(made, random, level, heightAt, topAt);
  addWindpump(made, level, -21.6, 57, heightAt(-21.6, 57));
  addTruck(made, level, -84, 23.4, heightAt(-84, 23.4));
  addChickens(made, random, level, heightAt);
  // Loose sheets of iron over the ditch by the barn (pictures 03 and 10).
  for (let sheet = 0; sheet < 5 + level * 4; sheet += 1) {
    const x = -78 + random() * 8;
    const z = 78 + random() * 4.6;
    if (distanceToPath(DITCH, x, z) > 2.4) {
      farm.moveTo(x, heightAt(x, z) + 0.1, z, random() * 3, (random() - 0.5) * 0.3, (random() - 0.5) * 0.3);
      farm.box(1.6 + random(), 0.05, 1 + random() * 0.8, 0, 0, 0, lookOf(SHEET, 2.6, [1.3, 0.8, 0.5], 0.6));
    }
  }
}

// Explore: the sides of the church and of the balcony flats that Fishing left
// blank, because nobody could walk round them there. No picture shows them
// clearly, so they carry on what stands next to them: the church's long side
// with its windows and buttresses, and the flats' plain grey slabs.

import { fractalNoise } from "../../fishing/scene-terrain.js";
import { LOOK, SURFACE } from "./edz-around-look.js";
import { SEED } from "./edz-around-ground.js";
import { makeWall } from "./edz-around-houses.js";

// Where Fishing's church stands, how it is turned, and its scale
// (edz-church.js). The sizes below are in the church's own metres.
const CHURCH = { x: 11.3, floor: 0.9, z: -66, turn: -1, scale: 0.61 };
const NAVE = { start: -3.2, end: -31.2, half: 4.7, eaves: 9.6, ridge: 15.7, bay: 4.3 };
// Fishing's two slabs of flats (edz-town.js): `bitten` storeys are gone from
// the end of the first one, `bite` metres wide.
const FLATS = [
  { x: 27, z: -110, turn: 0.14, width: 10.4, floors: 6, bitten: 2, bite: 2.6 },
  { x: 38.5, z: -113, turn: 0.02, width: 10.4, floors: 5, bitten: 0, bite: 0 },
];
const FLAT_STOREY = 2.15;
const FLAT_DEPTH = 8;

const PLASTER = { surface: SURFACE.concrete, tile: 5, colour: [1.62, 1.55, 1.4] };
const TRIM = { surface: SURFACE.concrete, tile: 3, colour: [1.02, 0.98, 0.9] };
const PLINTH = { surface: SURFACE.concrete, tile: 3, colour: [0.72, 0.7, 0.64] };
const SLAB = { surface: SURFACE.concrete, tile: 5, colour: [0.86, 0.9, 0.92] };
const PARAPET = { surface: SURFACE.concrete, tile: 4, colour: [1.24, 1.25, 1.22] };

// The corners of a pointed window from its left foot round to its right one:
// [across, up] with 0 in the middle. `grow` makes it that much bigger.
function pointedCorners(half, sill, spring, grow, steps) {
  const wide = half + grow;
  const corners = [[wide, sill - grow], [wide, spring]];
  for (let step = 1; step < steps; step += 1) {
    const share = step / steps;
    corners.push([wide * Math.cos(share * 1.2) - wide * 0.36 * share * share, spring + wide * 1.7 * Math.sin(share * Math.PI * 0.5)]);
  }
  corners.push([0, spring + wide * 1.75]);
  const left = corners.slice(0, -1).reverse().map(function mirror(corner) {
    return [-corner[0], corner[1]];
  });
  return corners.concat(left);
}

// A piece of flat wall outline laid `out` metres before the wall.
function addOutline(builder, wall, middle, corners, out, look) {
  builder.panel(corners.map(function onWall(corner) {
    return wall.at(middle + corner[0], corner[1], out);
  }), look);
}

// A straight block on a wall, from `left` to `right` and `bottom` to `top`,
// standing `out` metres before it.
function addBlock(builder, wall, block, look) {
  const { left, right, bottom, top, out } = block;
  builder.panel([wall.at(left, bottom, out), wall.at(right, bottom, out), wall.at(right, top, out), wall.at(left, top, out)], look, [0.82, 0.82, 1.04, 1.04], left * 0.17);
  builder.panel([wall.at(left, bottom, 0), wall.at(left, bottom, out), wall.at(left, top, out), wall.at(left, top, 0)], look);
  builder.panel([wall.at(right, bottom, out), wall.at(right, bottom, 0), wall.at(right, top, 0), wall.at(right, top, out)], look);
  builder.panel([wall.at(left, top, out), wall.at(right, top, out), wall.at(right, top, 0), wall.at(left, top, 0)], look);
}

// A buttress in three steps, each one shallower than the one under it.
function addButtress(builder, wall, middle, size) {
  for (const step of [[-2.4, 2.6, 1, 1.15, PLINTH], [2.6, 6, 0.8, 0.86, PLASTER], [6, 6.25, 0.96, 0.98, TRIM], [6.25, 9, 0.62, 0.55, PLASTER], [9, 9.3, 0.74, 0.62, TRIM]]) {
    addBlock(builder, wall, { left: middle - step[2] * 0.36 * size, right: middle + step[2] * 0.36 * size, bottom: step[0] * size, top: step[1] * size, out: step[3] * size }, step[4]);
  }
}

// A bare patch where the plaster has come off the bricks, with a torn edge.
function addBarePatch(builder, wall, middle, height, size, random) {
  const corners = [];
  for (let step = 0; step < 9; step += 1) {
    const angle = (step / 9) * Math.PI * 2;
    const reach = size * (0.6 + random() * 0.55);
    corners.push([Math.cos(angle) * reach * 0.8, height + Math.sin(angle) * reach]);
  }
  addOutline(builder, wall, middle, corners, 0.035, LOOK.brick);
}

// One tall window: stone round it, black glass, a post and two crossbars.
function addTallWindow(builder, wall, middle, size, steps) {
  const half = 1 * size;
  const sill = 2.6 * size;
  const spring = 6.4 * size;
  addOutline(builder, wall, middle, pointedCorners(half, sill, spring, 0.24 * size, steps), 0.05, TRIM);
  addOutline(builder, wall, middle, pointedCorners(half, sill, spring, 0, steps), 0.08, LOOK.dark);
  addBlock(builder, wall, { left: middle - 0.07 * size, right: middle + 0.07 * size, bottom: sill, top: spring + 1.5 * size, out: 0.13 }, PLINTH);
  let bars = [3.9, 5.2, 6.4];
  if (steps < 5) {
    bars = [5.2];
  }
  for (const bar of bars) {
    addBlock(builder, wall, { left: middle - half, right: middle + half, bottom: bar * size, top: (bar + 0.1) * size, out: 0.12 }, PLINTH);
  }
  addBlock(builder, wall, { left: middle - half * 1.3, right: middle + half * 1.3, bottom: sill - 0.32 * size, top: sill - 0.05 * size, out: 0.3 * size }, TRIM);
}

// The far long side of the nave and its end wall.
function addNaveBack(builder, random, steps) {
  const size = CHURCH.scale;
  builder.moveTo(CHURCH.x, CHURCH.floor, CHURCH.z, CHURCH.turn);
  const long = makeWall([NAVE.start * size, -NAVE.half * size - 0.02], [NAVE.end * size, -NAVE.half * size - 0.02]);
  const bays = 6;
  const wide = long.length / bays;
  for (let bay = 0; bay < bays; bay += 1) {
    const left = bay * wide;
    builder.panel([long.at(left, -2.4 * size, 0.02), long.at(left + wide, -2.4 * size, 0.02), long.at(left + wide, NAVE.eaves * size, 0.02), long.at(left, NAVE.eaves * size, 0.02)], PLASTER, [0.52, 0.55, 0.94, 0.9], bay * 0.29);
    addTallWindow(builder, long, left + wide / 2, size, steps);
    addButtress(builder, long, left + wide, size);
    addBarePatch(builder, long, left + wide * (0.12 + random() * 0.1), (3 + random() * 5) * size, (0.5 + random() * 0.7) * size, random);
  }
  addBlock(builder, long, { left: 0, right: long.length, bottom: -2.4 * size, top: 2.1 * size, out: 0.2 }, PLINTH);
  addBlock(builder, long, { left: -0.1, right: long.length + 0.1, bottom: (NAVE.eaves - 0.5) * size, top: (NAVE.eaves - 0.1) * size, out: 0.28 }, TRIM);

  // The end wall under the gable.
  const half = NAVE.half * size;
  const end = makeWall([NAVE.end * size - 0.04, -half], [NAVE.end * size - 0.04, half]);
  builder.panel([end.at(0, -2.4 * size, 0.03), end.at(half * 2, -2.4 * size, 0.03), end.at(half * 2, NAVE.eaves * size, 0.03), end.at(half, NAVE.ridge * size, 0.03), end.at(0, NAVE.eaves * size, 0.03)], PLASTER, [0.5, 0.5, 0.86, 1, 0.86]);
  addTallWindow(builder, end, half, size * 1.16, steps);
  for (const side of [0.24, half * 2 - 0.24]) {
    addButtress(builder, end, side, size);
  }
  addBlock(builder, end, { left: 0, right: half * 2, bottom: -2.4 * size, top: 2.1 * size, out: 0.2 }, PLINTH);
  addBarePatch(builder, end, half * 0.4, 7.2 * size, 0.9 * size, random);
  addBarePatch(builder, end, half * 1.66, 4.4 * size, 0.7 * size, random);
}

// A window of the flats: a dark pane in a pale frame, over a sill.
function addFlatWindow(builder, wall, middle, bottom, wide, high, isOpen) {
  let pane = LOOK.gloom;
  if (isOpen) {
    pane = LOOK.dark;
  }
  addOutline(builder, wall, middle, [[-wide / 2 - 0.08, bottom - 0.08], [wide / 2 + 0.08, bottom - 0.08], [wide / 2 + 0.08, bottom + high + 0.08], [-wide / 2 - 0.08, bottom + high + 0.08]], 0.02, PARAPET);
  addOutline(builder, wall, middle, [[-wide / 2, bottom], [wide / 2, bottom], [wide / 2, bottom + high], [-wide / 2, bottom + high]], 0.04, pane);
  if (!isOpen) {
    addOutline(builder, wall, middle + wide * 0.12, [[-0.035, bottom], [0.035, bottom], [0.035, bottom + high], [-0.035, bottom + high]], 0.06, PARAPET);
  }
  addBlock(builder, wall, { left: middle - wide / 2 - 0.12, right: middle + wide / 2 + 0.12, bottom: bottom - 0.18, top: bottom - 0.08, out: 0.14 }, PARAPET);
}

// The open back of a slab of flats, its top and its blind ends. The back has a
// stair with small windows in the middle and flats at both sides of it.
function addFlatsBack(builder, random, plan, heightAt, level) {
  builder.moveTo(plan.x, heightAt(plan.x, plan.z) - 1.5, plan.z, plan.turn);
  const half = plan.width / 2;
  const deep = FLAT_DEPTH / 2 + 0.02;
  const top = 2.2 + plan.floors * FLAT_STOREY;
  const lowTop = top - plan.bitten * FLAT_STOREY - 0.7 * Math.min(1, plan.bitten);
  const back = makeWall([half, -deep], [-half, -deep]);
  // The slab itself, one sheet for each storey so that they weather apart.
  for (let floor = -1; floor <= plan.floors; floor += 1) {
    const bottom = 1.5 + floor * FLAT_STOREY;
    let left = 0;
    if (floor >= plan.floors - plan.bitten) {
      left = plan.bite;
    }
    let height = FLAT_STOREY;
    if (floor === plan.floors) {
      height = top - bottom;
    }
    const shade = 0.8 + 0.3 * fractalNoise(floor * 0.7 + plan.x, 3, SEED + 33, 2);
    builder.panel([back.at(left, bottom, 0), back.at(plan.width, bottom, 0), back.at(plan.width, bottom + height, 0), back.at(left, bottom + height, 0)], SLAB, [shade * 0.86, shade * 0.9, shade, shade], floor * 0.37 + plan.x);
    if (level === 0 || floor < 0 || floor === plan.floors) {
      continue;
    }
    addBlock(builder, back, { left, right: plan.width, bottom: bottom - 0.07, top: bottom + 0.07, out: 0.07 }, PARAPET);
    for (const share of [0.13, 0.33, 0.52, 0.7, 0.88]) {
      const middle = share * plan.width;
      if (middle < left + 0.8) {
        continue;
      }
      if (share === 0.52) {
        addFlatWindow(builder, back, middle, bottom + 1.25, 0.6, 0.55, random() < 0.6);
      } else {
        addFlatWindow(builder, back, middle, bottom + 0.72, 1.05 + random() * 0.25, 1, random() < 0.45);
      }
    }
  }
  // Roofs, with an upstand round them.
  builder.box(plan.width - plan.bite * Math.min(1, plan.bitten), 0.16, FLAT_DEPTH, -(plan.bite * Math.min(1, plan.bitten)) / 2, top, 0, LOOK.mossRoofing);
  if (plan.bitten > 0) {
    builder.box(plan.bite, 0.12, FLAT_DEPTH, half - plan.bite / 2, lowTop, 0, LOOK.roofing);
  }
  if (level < 2) {
    return;
  }
  builder.box(2.2, 1.5, 2.4, -1.4, top + 0.1, -1.6, SLAB);
  // The two blind ends: a small window on each landing.
  for (const wall of [makeWall([half + 0.01, deep], [half + 0.01, -deep]), makeWall([-half - 0.01, -deep], [-half - 0.01, deep])]) {
    for (let floor = 0; floor < plan.floors - plan.bitten; floor += 1) {
      const bottom = 1.5 + floor * FLAT_STOREY;
      addFlatWindow(builder, wall, 2.3, bottom + 0.9, 0.7, 0.8, random() < 0.5);
      addFlatWindow(builder, wall, 5.7, bottom + 0.72, 1.1, 1, random() < 0.5);
      addBlock(builder, wall, { left: 0, right: FLAT_DEPTH, bottom: bottom - 0.05, top: bottom + 0.05, out: 0.06 }, PARAPET);
    }
  }
}

// Closes everything Fishing left open or blank behind the church. `level` is 0
// (plain) to 2.
export function addChurchBacks(builder, random, pond, level) {
  let steps = 5;
  if (level < 2) {
    steps = 3;
  }
  addNaveBack(builder, random, steps);
  for (const plan of FLATS) {
    addFlatsBack(builder, random, plan, pond.heightAt, level);
  }
}

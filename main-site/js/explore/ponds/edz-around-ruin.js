// Explore: the house behind The Outskirts' crescent that stands torn open over the
// road, and the way up to it: a brick pier, a broken wall, a slope of rubble and a
// ramp of planks. From its upper floor one looks down the stream.
//
// The house stands in a frame of its own (RUIN in edz-around-plan.js): z looks out
// of its open side, 0 is its lower floor.

import { fractalNoise } from "../../fishing/scene-terrain.js";
import { LOOK, SURFACE } from "./edz-around-look.js";
import { BUNKER, RAMP, RUIN, SEED } from "./edz-around-plan.js";
import { addPaleWall } from "./edz-around-square.js";
import { addCable } from "./edz-around-street.js";

const HALF_WIDE = RUIN.width / 2;
const HALF_DEEP = RUIN.depth / 2;
// How far the upper floor still reaches to the right, and to the open side.
const UPPER = { left: -HALF_WIDE, right: 2.6, front: 3.4 };
const PLASTER = { surface: SURFACE.concrete, tile: 4.4, colour: [0.9, 0.86, 0.78] };
const OLD_PAINT = { surface: SURFACE.concrete, tile: 4.4, colour: [0.42, 0.44, 0.46] };

// A broken wall of brick with a ragged top: `heights` stand at equal steps from
// `from` to `to` ([x, z] in the builder's frame), `thick` metres deep.
function addRaggedWall(builder, from, to, bottom, heights, thick, outside, inside) {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const wayX = (to[0] - from[0]) / length;
  const wayZ = (to[1] - from[1]) / length;
  // A place along the wall, up it and back from its face.
  function at(along, up, back) {
    return [from[0] + wayX * along + wayZ * back, up, from[1] + wayZ * along - wayX * back];
  }
  const step = length / (heights.length - 1);
  for (let index = 0; index < heights.length - 1; index += 1) {
    const left = index * step;
    const right = left + step;
    const low = heights[index];
    const high = heights[index + 1];
    // Bricks have come away in steps.
    const middle = left + step * 0.5;
    const tops = [[left, low], [middle, low], [middle, high], [right, high]];
    // Each half to its own height, as two pieces: one bent piece would overlap.
    for (const half of [[left, middle, low], [middle, right, high]]) {
      builder.panel([at(half[0], bottom, 0), at(half[1], bottom, 0), at(half[1], half[2], 0), at(half[0], half[2], 0)], outside, [0.7, 0.7, 1, 1], half[0] / outside.tile);
    }
    let foot = bottom;
    if (inside.length > 1) {
      // Rooms were painted dark above a pale band.
      foot = Math.min(low, high, inside[2]);
      builder.panel([at(right, bottom, thick), at(left, bottom, thick), at(left, foot, thick), at(right, foot, thick)], inside[1], [0.55, 0.55, 0.9, 0.9], left / 3);
    }
    for (const half of [[left, middle, low], [middle, right, high]]) {
      builder.panel([at(half[1], foot, thick), at(half[0], foot, thick), at(half[0], half[2], thick), at(half[1], half[2], thick)], inside[0], [0.8, 0.8, 1, 1], half[0] / 3);
    }
    for (let part = 0; part < 3; part += 1) {
      const here = tops[part];
      const next = tops[part + 1];
      builder.panel([at(here[0], here[1], 0), at(next[0], next[1], 0), at(next[0], next[1], thick), at(here[0], here[1], thick)], LOOK.brick, [1.1, 1.1, 0.9, 0.9]);
    }
  }
  for (const end of [[0, heights[0], 1], [length, heights[heights.length - 1], -1]]) {
    let corners = [at(end[0], bottom, thick), at(end[0], bottom, 0), at(end[0], end[1], 0), at(end[0], end[1], thick)];
    if (end[2] < 0) {
      corners = corners.reverse();
    }
    builder.panel(corners, LOOK.brick, [0.7, 0.7, 1, 1]);
  }
}

// A row of heights that wander about `middle` by up to `most`.
function wanderingHeights(count, middle, most, seed) {
  const heights = [];
  for (let index = 0; index < count; index += 1) {
    heights.push(middle + (fractalNoise(index * 0.9, seed, SEED + 251, 2) - 0.5) * 2 * most);
  }
  return heights;
}

// A steel cabinet or a bookcase with its shelves showing.
function addCabinet(builder, pointX, foot, pointZ, turn, look) {
  const cosine = Math.cos(turn);
  const sine = Math.sin(turn);
  // Moves a box within the cabinet's own frame.
  function part(width, height, depth, offX, up, offZ, piece) {
    builder.box(width, height, depth, pointX + offX * cosine + offZ * sine, foot + up, pointZ - offX * sine + offZ * cosine, piece, turn, true);
  }
  part(1.1, 2, 0.05, 0, 0, -0.24, LOOK.gloom);
  part(0.05, 2, 0.5, -0.55, 0, 0, look);
  part(0.05, 2, 0.5, 0.55, 0, 0, look);
  for (let shelf = 0; shelf < 5; shelf += 1) {
    part(1.1, 0.05, 0.48, 0, 0.04 + shelf * 0.485, 0, look);
  }
}

// The two floors, their walls and what is left inside.
function addShell(builder, random, level) {
  builder.moveTo(RUIN.x, RUIN.floor, RUIN.z, RUIN.turn);
  const { storey } = RUIN;
  const steps = [5, 8, 13][level];
  // The back wall stands whole, the sides step down to the open front.
  const back = wanderingHeights(steps, storey + 2.5, 0.9, 1);
  addRaggedWall(builder, [HALF_WIDE, -HALF_DEEP], [-HALF_WIDE, -HALF_DEEP], -2.2, back, 0.42, LOOK.brick, [OLD_PAINT, PLASTER, 1.3]);
  const left = wanderingHeights(steps, storey + 1.9, 0.8, 5).map(function drop(height, index) { return height - 2.6 * Math.pow(index / (steps - 1), 2.4); });
  addRaggedWall(builder, [-HALF_WIDE, -HALF_DEEP], [-HALF_WIDE, HALF_DEEP - 0.4], -2.2, left, 0.42, LOOK.brick, [OLD_PAINT, PLASTER, 1.3]);
  const right = wanderingHeights(steps, storey + 0.9, 1, 9).map(function drop(height, index) { return height - 3 * Math.pow(1 - index / (steps - 1), 1.6); });
  addRaggedWall(builder, [HALF_WIDE, HALF_DEEP - 1.6], [HALF_WIDE, -HALF_DEEP], -2.2, right, 0.42, LOOK.brick, [OLD_PAINT, PLASTER, 1.3]);
  // The lower floor: boards on a base of old concrete, broken at its front edge.
  const columns = 3 + level * 3;
  // How far a floor still reaches at a place along it.
  function edgeAt(alongX, reach, seed) {
    return reach - 1.5 * fractalNoise(alongX * 0.55 + seed, seed, SEED + 253, 2);
  }
  for (const floor of [{ up: 0, left: -HALF_WIDE + 0.4, right: HALF_WIDE - 0.4, reach: HALF_DEEP + 1.4, thick: 1.6, seed: 2, look: LOOK.darkPlank }, { up: storey, left: UPPER.left + 0.4, right: UPPER.right, reach: UPPER.front + 0.7, thick: 0.3, seed: 7, look: LOOK.concrete }]) {
    for (let column = 0; column < columns; column += 1) {
      const from = floor.left + (column / columns) * (floor.right - floor.left);
      const to = floor.left + ((column + 1) / columns) * (floor.right - floor.left);
      const near = edgeAt(from, floor.reach, floor.seed);
      const far = edgeAt(to, floor.reach, floor.seed);
      const rear = -HALF_DEEP + 0.4;
      builder.panel([[from, floor.up, near], [to, floor.up, far], [to, floor.up, rear], [from, floor.up, rear]], floor.look, [1, 1, 0.6, 0.6], from / floor.look.tile);
      builder.panel([[from, floor.up - floor.thick, near], [to, floor.up - floor.thick, far], [to, floor.up, far], [from, floor.up, near]], LOOK.rubble, [0.5, 0.5, 0.9, 0.9]);
      if (floor.up > 0) {
        builder.panel([[to, floor.up - floor.thick, far], [from, floor.up - floor.thick, near], [from, floor.up - floor.thick, rear], [to, floor.up - floor.thick, rear]], LOOK.gloom);
      }
    }
    if (floor.up > 0) {
      builder.panel([[floor.right, floor.up - floor.thick, 3], [floor.right, floor.up - floor.thick, -HALF_DEEP + 0.4], [floor.right, floor.up, -HALF_DEEP + 0.4], [floor.right, floor.up, 3]], LOOK.timber);
    }
  }
  // Bare joists where the upper floor has gone, some snapped.
  const joists = 2 + level * 3;
  for (let joist = 0; joist < joists; joist += 1) {
    const alongZ = -HALF_DEEP + 0.9 + (joist / joists) * (RUIN.depth - 2.4);
    let end = HALF_WIDE - 0.3;
    let sag = 0;
    if (joist % 3 === 1) {
      end = UPPER.right + 0.8 + random() * 1.2;
      sag = 0.5;
    }
    builder.beam([UPPER.right - 0.6, storey - 0.17, alongZ], [end, storey - 0.17 - sag, alongZ], 0.19, LOOK.timber);
  }
  // Posts, and what is left of the roof's frame against the back wall.
  for (const post of [[-1.4, 3], [2.4, 2.8]]) {
    builder.beam([post[0], 0, post[1]], [post[0] + 0.06, storey - 0.2, post[1]], 0.26, LOOK.timber);
  }
  builder.beam([-HALF_WIDE + 0.5, storey - 0.36, 3], [3.4, storey - 0.4, 2.8], 0.24, LOOK.timber);
  // The nearest two have snapped off short: whoever floats in the middle of the
  // floor would have them before the eye.
  for (const [rafter, reach] of [[-4.4, 0.2], [-2.6, -1.9], [-0.6, -2.7]]) {
    builder.beam([rafter, storey + 2.9, -HALF_DEEP + 0.4], [rafter + 0.2, storey + 2.9 - (reach + HALF_DEEP) * 0.2, reach + (random() - 0.5) * 0.4], 0.17, LOOK.timber);
  }
  builder.panel([[-5, storey + 2.35, -1.2], [-1.6, storey + 2.2, -1.4], [-1.2, storey + 3.05, -HALF_DEEP + 0.4], [-5, storey + 3.1, -HALF_DEEP + 0.4]], LOOK.mossRoofing);
  if (level === 0) {
    return;
  }
  // Below: cabinets, a sofa, boards and reeds of lath.
  addCabinet(builder, -3.6, 0, -3.3, 0, LOOK.darkPlank);
  addCabinet(builder, -2.3, 0, -3.35, 0.05, LOOK.greyTank);
  addCabinet(builder, 4.4, 0, -1.2, -1.5, LOOK.greyTank);
  builder.box(2.1, 0.42, 0.9, 1.6, 0.02, -3.1, LOOK.gloom, 0.08);
  builder.box(2.1, 0.5, 0.24, 1.55, 0.42, -3.42, LOOK.gloom, 0.08);
  for (const arm of [0.6, 2.62]) {
    builder.box(0.22, 0.66, 0.9, arm, 0.02, -3.1, LOOK.gloom, 0.08);
  }
  for (let lath = 0; lath < level * 14; lath += 1) {
    const spotX = -1.6 + random() * 2.6;
    const spotZ = -1 + random() * 2.4;
    builder.beam([spotX, 0.05 + random() * 0.22, spotZ], [spotX + (random() - 0.5) * 2, 0.05 + random() * 0.3, spotZ + (random() - 0.5) * 2], 0.07, LOOK.plank);
  }
  // Above: the frame of a bunk bed, a pale mattress and a stove.
  for (const corner of [[-4.8, -0.8], [-2.7, -0.8], [-4.8, -1.8], [-2.7, -1.8]]) {
    builder.beam([corner[0], storey, corner[1]], [corner[0], storey + 1.75, corner[1]], 0.07, LOOK.cable);
  }
  for (const up of [0.4, 1.3]) {
    for (const rail of [-0.8, -1.8]) {
      builder.beam([-4.8, storey + up, rail], [-2.7, storey + up, rail], 0.07, LOOK.cable);
    }
    for (let slat = 0; slat < 6; slat += 1) {
      builder.beam([-4.6 + slat * 0.36, storey + up, -0.8], [-4.6 + slat * 0.36, storey + up, -1.8], 0.045, LOOK.cable);
    }
  }
  builder.box(1.9, 0.2, 0.9, -3.4, storey + 0.02, 0.9, LOOK.signWhite, 0.3);
  builder.box(0.8, 0.9, 0.6, 1.4, storey, -3.2, LOOK.rustRed, 0.1);
  // Paper blown about, a little over the boards and each at its own height.
  for (let sheet = 0; sheet < 6; sheet += 1) {
    builder.box(0.5, 0.012, 0.36, -4 + random() * 6, storey + 0.012 + sheet * 0.004, 1 + random() * 1.4, LOOK.signWhite, random() * 3);
  }
  // Cables across the opening, and the trunk that leans in it.
  for (let line = 0; line < 4; line += 1) {
    addCable(builder, [-HALF_WIDE + 0.2, storey + 3.5 - line * 0.13, 2.6 - line * 0.2], [HALF_WIDE + 2.4, storey + 3.9 + line * 0.16, 3.2], 0.5 + line * 0.24, 0.022, 6 + level * 3);
  }
  builder.tube([[HALF_WIDE + 1.6, -2.4, 4.8], [HALF_WIDE + 0.2, 3, 4], [HALF_WIDE - 1.4, 8.4, 3.2]], [0.42, 0.34, 0.2], 9, LOOK.bark);
}

// The way up from the square: pier, wall, rubble and planks.
function addWayUp(builder, random, level, heightAt) {
  const { from, to, width } = RAMP;
  const turn = Math.atan2(to[0] - from[0], to[2] - from[2]);
  const length = Math.hypot(to[0] - from[0], to[2] - from[2]);
  builder.moveTo(from[0], 0, from[2], turn);
  // The fallen floor lies under trodden earth: a hump of it, worn hollow in the
  // middle, that runs out into the rubble on both sides.
  const across = [4, 8, 12][level];
  const onward = [4, 8, 14][level];
  // The height of the planks' own line at a place along the way.
  function lineAt(alongZ) {
    return from[1] + (to[1] - from[1]) * (alongZ / length);
  }
  builder.sheet(across, onward, function placeAt(column, row) {
    const side = (column / across) * 2 - 1;
    const alongZ = -0.9 + (row / onward) * (length + 1.7);
    const bumps = fractalNoise(column * 0.9 + 3, row * 0.8 + 5, SEED + 255, 2) - 0.5;
    let up = lineAt(alongZ) + 0.02 + bumps * 0.24 - 0.12 * (1 - side * side);
    if (column === 0 || column === across) {
      up = up - 0.9;
    }
    if (row === 0) {
      up = up - 0.5;
    }
    return [-side * (width / 2 + 0.5 + bumps * 0.8), up, alongZ];
  }, function lookAt(column, row) {
    const side = (column / across) * 2 - 1;
    return { spot: [side * width * 0.5 / LOOK.dust.tile, (row / onward) * length / LOOK.dust.tile], shade: 0.74 + 0.5 * fractalNoise(column * 0.7, row * 0.7, SEED + 256, 2) + 0.12 * (1 - side * side) };
  }, LOOK.dust);
  // The ends of old boards that still stick out of it.
  for (let board = 0; board < 3 + level * 5; board += 1) {
    const alongZ = 0.3 + ((board + random() * 0.7) / (3 + level * 5)) * (length - 0.8);
    let side = 1;
    if (board % 2 === 0) {
      side = -1;
    }
    const reach = 0.5 + random() * 1.1;
    const foot = side * (width / 2 + 0.5 - reach);
    const end = side * (width / 2 + 0.2 + random() * 0.7);
    const skew = (random() - 0.5) * 0.5;
    const up = lineAt(alongZ) + 0.05;
    const corners = [[foot, up - 0.04, alongZ + 0.15], [end, up - 0.02 + random() * 0.12, alongZ + 0.15 + skew], [end, up - 0.02 + random() * 0.12, alongZ - 0.13 + skew], [foot, up - 0.04, alongZ - 0.13]];
    if (side < 0) {
      corners.reverse();
    }
    builder.panel(corners, LOOK.wornPlank, null, board * 0.13);
  }
  builder.moveTo(0, 0, 0);
  // The pier on the left, with its flat cap.
  const pier = [-78.4, 76.4];
  const foot = heightAt(pier[0], pier[1]);
  builder.box(1, 3.1, 1, pier[0], foot - 0.5, pier[1], LOOK.brick, 0.5);
  builder.box(1.24, 0.16, 1.24, pier[0], foot + 2.6, pier[1], LOOK.warmStone, 0.5, true);
  // The broken wall on the right, stepping down to the ramp.
  const wallBase = heightAt(-76.4, 67) - 0.6;
  const steps = 5 + level * 5;
  const heights = [];
  for (let step = 0; step < steps; step += 1) {
    const share = step / (steps - 1);
    heights.push(wallBase + 0.9 + 4.2 * Math.min(1, share * 2.2) + (random() - 0.5) * 0.5);
  }
  addRaggedWall(builder, [-78.6, 69.8], [-73.4, 61.6], wallBase - 0.8, heights, 0.5, LOOK.brick, [LOOK.brick]);
  // A whole slope of rubble between the pier and the wall: a bed of broken stone,
  // and the bigger pieces lying on it.
  const wayX = (to[0] - from[0]) / length;
  const wayZ = (to[2] - from[2]) / length;
  // The height of the slope at a place: `along` the way up, `aside` from its middle.
  function slopeAt(along, aside) {
    const share = Math.max(0, Math.min(1, along / length));
    const pointX = from[0] + wayX * along - wayZ * aside;
    const pointZ = from[2] + wayZ * along + wayX * aside;
    const lumps = fractalNoise(pointX * 0.7 + 4, pointZ * 0.7 + 8, SEED + 257, 3) - 0.5;
    const fall = Math.max(0, Math.abs(aside) - 2.2);
    let up = from[1] + (to[1] - from[1]) * share - 0.16 - fall * 0.2 + lumps * 0.7;
    up = up - 1.2 * Math.max(0, fall - 2.6) - 0.9 * Math.max(0, -along);
    if (Math.abs(aside) > 1.6) {
      // It also lies over the grass there, thinner toward its rim.
      const rim = Math.min(along + 2, length + 1 - along, 6.2 - Math.abs(aside));
      up = Math.max(up, heightAt(pointX, pointZ) - 0.02 + lumps * 1.1 - 0.5 * Math.max(0, 1.4 - rim));
    }
    return { x: pointX, y: up, z: pointZ };
  }
  const bedWide = [5, 12, 20][level];
  const bedLong = [5, 10, 17][level];
  builder.sheet(bedWide, bedLong, function placeAt(column, row) {
    const place = slopeAt(-1.8 + (row / bedLong) * (length + 2.4), 5.8 - (column / bedWide) * 11.6);
    return [place.x, place.y, place.z];
  }, function lookAt(column, row) {
    return { spot: [column * 0.3, row * 0.3], shade: 0.5 + 0.55 * fractalNoise(column * 1.3, row * 1.3, SEED + 258, 2) };
  }, LOOK.rockRubble);
  const stones = 26 + level * 105;
  for (let stone = 0; stone < stones; stone += 1) {
    const along = -2.2 + random() * (length + 2.6);
    let aside = 2.4 + random() * 3.5;
    // More of it lies on the side of the wall.
    if (stone % 5 < 2) {
      aside = -aside;
    }
    const place = slopeAt(along, aside);
    const base = Math.max(heightAt(place.x, place.z), place.y);
    const size = 0.16 + random() * random() * 0.62;
    if (stone % 4 === 0) {
      builder.box(size * 1.3, size * 0.55, size * 0.8, place.x, base - size * 0.1, place.z, LOOK.brick, random() * 6);
    } else {
      builder.rock(place.x, base - size * 0.35, place.z, size, random() * 6, LOOK.rockRubble);
    }
  }
}

// The yard before the house: its thick old wall, crates, split wood, and the
// boulders and trunks at the foot of the hill behind.
function addYard(builder, random, level, heightAt) {
  addPaleWall(builder, -89.6, RUIN.floor - 0.6, 72.2, 0.75, [[-3.2, 0.5], [-1.6, 1.1], [-1, 3.6], [0.1, 4.4], [0.9, 3.9], [1.2, 1.8], [2.2, 1.2], [3.4, 0.5]], 1.1, level);
  builder.moveTo(0, 0, 0);
  for (const crate of [[-82.4, 63.4, 1.5, 0.4], [-81.8, 61.6, 1.2, 1], [-95.6, 71.6, 1.2, 0.2]]) {
    const foot = Math.max(heightAt(crate[0], crate[1]), RUIN.floor - 0.6);
    builder.box(crate[2], crate[2] * 0.9, crate[2], crate[0], foot, crate[1], LOOK.darkPlank, crate[3]);
    builder.box(crate[2] + 0.08, 0.1, crate[2] + 0.08, crate[0], foot + crate[2] * 0.9, crate[1], LOOK.timber, crate[3]);
  }
  if (level === 0) {
    return;
  }
  for (let log = 0; log < level * 12; log += 1) {
    const pointX = -87.4 + (random() - 0.5) * 2.4;
    const pointZ = 70.6 + (random() - 0.5) * 2;
    const base = Math.max(heightAt(pointX, pointZ), RUIN.floor - 0.4);
    builder.beam([pointX, base + 0.05 + random() * 0.4, pointZ], [pointX + (random() - 0.5) * 1.7, base + 0.05 + random() * 0.6, pointZ + (random() - 0.5) * 1.7], 0.12, LOOK.plank);
  }
  for (let stone = 0; stone < level * 26; stone += 1) {
    const pointX = -98 + random() * 14;
    const pointZ = 46 + random() * 9;
    const size = 0.4 + random() * random() * 1.7;
    builder.rock(pointX, heightAt(pointX, pointZ) - size * 0.3, pointZ, size, random() * 6, LOOK.boulder);
  }
}

// The blockhouse behind the fountain's far side: two floors of pale broken
// concrete with square holes for windows, its mossy roof caved in.
function addBunker(builder, random, level, heightAt) {
  const base = heightAt(BUNKER.x, BUNKER.z) - 0.4;
  builder.moveTo(BUNKER.x, base, BUNKER.z, BUNKER.turn);
  const { width, depth } = BUNKER;
  // One wall of piers, sills and lintels: `at(along)` gives the middle of a piece.
  function addFrame(length, isAcross, out, seed) {
    // A piece of wall from `from` to `to` along it.
    function piece(from, to, bottom, height) {
      const middle = (from + to) / 2;
      if (isAcross) {
        builder.box(to - from, height, 0.5, middle, bottom, out, LOOK.paleWall);
      } else {
        builder.box(0.5, height, to - from, out, bottom, middle, LOOK.paleWall);
      }
    }
    const bays = 3;
    const pier = 1.1;
    const bay = (length - pier) / bays;
    for (let storey = 0; storey < 2; storey += 1) {
      const foot = storey * 3.1;
      for (let index = 0; index <= bays; index += 1) {
        const from = -length / 2 + index * bay;
        const isBroken = storey === 1 && fractalNoise(index * 1.7, seed, SEED + 261, 2) > 0.52;
        let high = 2.5;
        if (isBroken) {
          high = 0.8 + random() * 0.9;
        }
        piece(from, from + pier, foot, high);
        if (index === bays) {
          continue;
        }
        piece(from + pier, from + bay, foot, 0.9);
        if (!isBroken && !(storey === 1 && index === 1)) {
          piece(from, from + bay + 0.02, foot + 2.5, 0.6);
        }
      }
    }
  }
  addFrame(width, true, depth / 2, 1);
  addFrame(width, true, -depth / 2, 4);
  addFrame(depth - 1.02, false, width / 2 - 0.27, 7);
  addFrame(depth - 1.02, false, 0.27 - width / 2, 10);
  // The floor between, and the roof that hangs down into the upper rooms.
  builder.box(width - 1.1, 0.24, depth - 1.1, 0, 2.8, 0, LOOK.darkConcrete, 0, true);
  const roof = 6.2;
  builder.panel([[-width / 2, roof, depth / 2], [-0.4, 3.5, depth / 2 - 0.9], [-0.7, 3.4, 0.6 - depth / 2], [-width / 2, roof + 0.1, -depth / 2]], LOOK.mossRoofing);
  builder.panel([[-0.1, 3.5, depth / 2 - 0.8], [width / 2, roof - 0.7, depth / 2], [width / 2, roof, -depth / 2], [0, 3.4, 0.5 - depth / 2]], LOOK.mossRoofing);
  for (let stone = 0; stone < level * 16; stone += 1) {
    const angle = random() * 6.3;
    const size = 0.2 + random() * random() * 0.9;
    builder.rock(Math.sin(angle) * (width / 2 + random() * 2), 0.2, Math.cos(angle) * (depth / 2 + random() * 2.4), size, random() * 6, LOOK.rubble);
  }
}

// Builds the house and the way up to it. `level` is 0 (plain) to 2 (everything).
export function addRuin(builder, random, level, heightAt) {
  addWayUp(builder, random, level, heightAt);
  addYard(builder, random, level, heightAt);
  addShell(builder, random, level);
  addBunker(builder, random, level, heightAt);
}

// The floors and the planks at a place, for whoever floats there at `nearY`, or
// null beside them.
export function ruinTop(pointX, pointZ, nearY) {
  const { from, to, width } = RAMP;
  const acrossX = to[0] - from[0];
  const acrossZ = to[2] - from[2];
  const length = Math.hypot(acrossX, acrossZ);
  const share = ((pointX - from[0]) * acrossX + (pointZ - from[2]) * acrossZ) / (length * length);
  const aside = Math.abs((pointX - from[0]) * acrossZ - (pointZ - from[2]) * acrossX) / length;
  if (share > -0.05 && share < 1.05 && aside < width / 2) {
    return from[1] + (to[1] - from[1]) * share;
  }
  const offX = pointX - RUIN.x;
  const offZ = pointZ - RUIN.z;
  const alongX = offX * Math.cos(RUIN.turn) - offZ * Math.sin(RUIN.turn);
  const alongZ = offX * Math.sin(RUIN.turn) + offZ * Math.cos(RUIN.turn);
  if (Math.abs(alongX) > HALF_WIDE - 0.4 || alongZ < -HALF_DEEP + 0.4 || alongZ > HALF_DEEP + 0.4) {
    return null;
  }
  const isUp = nearY > RUIN.floor + RUIN.storey - 0.7;
  if (isUp && alongX < UPPER.right && alongZ < UPPER.front - 0.6) {
    return RUIN.floor + RUIN.storey;
  }
  return RUIN.floor;
}

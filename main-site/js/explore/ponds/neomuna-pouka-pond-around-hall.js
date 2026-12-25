// Explore: the Hall of Heroes itself, round and behind the Pouka Pond (see
// neomuna-pouka-pond-around.js): its floor with the round wooden ring and the black
// pot, the four walls, the eight-sided doorway, the ceiling with the skylight, and what
// was only painted in the pond made solid.

import { DOORWAY, ENTRANCE, HALL, MEMORIAL, RING, SKYLIGHT, SLOTS } from "./neomuna-pouka-pond-around-plan.js";
import { KIND, ZONE, fillOutline, frameRound, lookLike, planeOf, roundedOutline, shade } from "./neomuna-pouka-pond-around-shapes.js";

const HALL_PAINT = { colour: [100, 112, 124], kind: KIND.grain, tile: 2.6, zone: ZONE.hall };
const WALL = lookLike(HALL_PAINT, { colour: [72, 98, 118] });
const WALL_LIGHT = lookLike(HALL_PAINT, { colour: [88, 112, 130] });
const WALL_FOOT = lookLike(HALL_PAINT, { colour: [44, 52, 62] });
const GROOVE = lookLike(HALL_PAINT, { colour: [20, 26, 32] });
const EDGE_LIGHT = lookLike(HALL_PAINT, { colour: [150, 176, 184] });
const TEAL = lookLike(HALL_PAINT, { colour: [64, 116, 116] });
const TEAL_DARK = lookLike(HALL_PAINT, { colour: [34, 58, 60] });
const STONE = lookLike(HALL_PAINT, { colour: [186, 180, 194] });
const STONE_DARK = lookLike(HALL_PAINT, { colour: [92, 86, 100] });
const WOOD = { colour: [206, 100, 50], kind: KIND.wood, tile: 3.2, zone: ZONE.hall };
const MAZE = { colour: [255, 250, 244], kind: KIND.maze, tile: 2.6, zone: ZONE.hall };
const MAT = { colour: [68, 76, 124], kind: KIND.mat, tile: 1.15, zone: ZONE.hall };
const CEILING = lookLike(HALL_PAINT, { colour: [40, 56, 58], tile: 3.4 });
const BEAM = lookLike(HALL_PAINT, { colour: [54, 80, 82] });
const POT = lookLike(HALL_PAINT, { colour: [47, 44, 57], tile: 1.8 });
const LAMP_WHITE = { colour: [236, 250, 250], kind: KIND.grain, tile: 6, zone: ZONE.glowing };
const LAMP_WARM = { colour: [255, 226, 168], kind: KIND.grain, tile: 6, zone: ZONE.glowing };
const ROCK = lookLike(HALL_PAINT, { colour: [120, 108, 118], tile: 1.1 });

const FLOOR_LEVEL = 0.05;
const FULL_TURN = Math.PI * 2;

/* ------------------------------------------------------------------ */
/* The floor                                                            */
/* ------------------------------------------------------------------ */

// The dark blue matting from the pond's rim to the walls, with wide seams in it, and
// white slabs between the rim and the ring. nearestAt(x) is where the rim ends.
function addFloor(works, nearestAt) {
  works.use("floor");
  const columns = works.pick(64, 40, 24);
  const { sideX, backZ } = HALL;
  // The part of a wall's length that is left once the rim's own floor starts.
  works.sheet(columns, 1, (columnShare, rowShare) => {
    const x = -sideX + sideX * 2 * columnShare;
    const near = nearestAt(x);
    return [x, FLOOR_LEVEL, near + (backZ - near) * rowShare];
  }, () => { return [0, 1, 0]; }, MAT, (columnShare, rowShare) => {
    const x = -sideX + sideX * 2 * columnShare;
    const near = nearestAt(x);
    return [x / MAT.tile, (near + (backZ - near) * rowShare) / MAT.tile];
  });
  // Strips of floor beside the pond, back to the amber alcoves.
  for (const side of [-1, 1]) {
    works.box([side * 14.75, 0.01, -20.3], [side * sideX, FLOOR_LEVEL + 0.002, -4.2], MAT);
    works.box([side * 14.7, 0, -20.3], [side * 14.82, FLOOR_LEVEL + 0.035, -4.4], STONE_DARK, 0.012);
  }
  // Seams in the matting: dark joints with a worn metal strip in them.
  for (const z of [19.9, 24.6, 29.3]) {
    works.box([-sideX, 0.02, z - 0.035], [sideX, FLOOR_LEVEL + 0.012, z + 0.035], STONE_DARK, 0.005);
  }
  for (const x of [-12.4, 12.4]) {
    works.box([x - 0.03, 0.02, -3.6], [x + 0.03, FLOOR_LEVEL + 0.011, backZ], STONE_DARK, 0.005);
  }
  // White slabs before the seat and on to the right, cut to the round of the ring.
  const cuts = [-11.9, -9.2, -6.4, -3.7, -1.2, 1.3, 3.9];
  for (let index = 0; index < cuts.length - 1; index += 1) {
    const from = cuts[index] + 0.025;
    const to = cuts[index + 1] - 0.025;
    const outline = [[from, Math.max(-4.38, nearestAt(from) + 0.1)], [to, Math.max(-4.38, nearestAt(to) + 0.1)]];
    for (let step = 0; step <= 4; step += 1) {
      const x = to + ((from - to) * step) / 4;
      outline.push([x, RING.z - Math.sqrt(Math.max(0, 11.08 * 11.08 - x * x))]);
    }
    if (outline[2][1] - outline[0][1] > 0.2) {
      works.prism(outline, 0, FLOOR_LEVEL + 0.045 + works.random() * 0.012, lookLike(STONE, { colour: shade([206, 202, 212], 0.92 + works.random() * 0.12) }), 0.014);
    }
  }
  // Bits of floor slab lying loose by the pond's right corner, as in the game.
  for (const [x, z, reach] of [[8.6, -3.4, 0.62], [10.3, -2.2, 0.48], [12.9, -5.4, 0.55], [-13.4, -3, 0.5]]) {
    addFlatRock(works, [x, FLOOR_LEVEL - 0.03, z], reach, 0.09, lookLike(STONE, { colour: [128, 122, 140] }));
  }
}

// The round floor: a grey edge with vents, a white line, a broad ring of wood, a dark step,
// the disc with the maze, and in its middle the bed and the great black pot.
function addRing(works) {
  works.use("floor");
  const sides = works.pick(96, 56, 27);
  const middle = [RING.x, 0, RING.z];
  const white = lookLike(STONE, { colour: [232, 228, 236] });
  works.pot(middle, [
    [11, 0, STONE_DARK], [11, 0.11, STONE], [10.94, 0.14, STONE], [9.72, 0.14, GROOVE], [9.7, 0.115, GROOVE], [9.64, 0.115, GROOVE], [9.62, 0.155, white], [9.38, 0.155, GROOVE], [9.36, 0.13, undefined],
  ], sides);
  // The wood is laid in one direction, as a sheet of rings.
  works.pot(middle, [[5.36, 0.13, STONE_DARK], [5.34, 0.13, undefined]], sides);
  works.sheet(sides, 1, (columnShare, rowShare) => {
    const reach = 5.3 + 4.08 * rowShare;
    return [Math.cos(columnShare * FULL_TURN) * reach, 0.13, RING.z + Math.sin(columnShare * FULL_TURN) * reach];
  }, () => { return [0, 1, 0]; }, WOOD);
  // Dark joints that run outward through the wood.
  for (let joint = 0; joint < 12; joint += 1) {
    const turn = (joint / 12) * FULL_TURN + 0.13;
    addSpoke(works, turn, 5.4, 9.36, 0.022, 0.136, lookLike(HALL_PAINT, { colour: [70, 44, 36] }));
  }
  // Two rings of vents in the grey edge, of uneven length, with some left out.
  const vents = works.pick(76, 50, 14);
  for (let vent = 0; vent < vents; vent += 1) {
    if (works.random() < 0.2) {
      continue;
    }
    const start = (vent / vents) * FULL_TURN;
    const long = (FULL_TURN / vents) * (0.45 + works.random() * 0.36);
    addArcMark(works, start, long, 10.1, 10.38, 0.146, GROOVE);
    if (works.detail > 0) {
      const teeth = works.pick(9, 4, 0);
      for (let tooth = 0; tooth < teeth; tooth += 1) {
        addArcMark(works, start + ((tooth + 0.3) / teeth) * long, (long / teeth) * 0.42, 10.14, 10.34, 0.151, STONE_DARK);
      }
    }
  }
  // The white half step on the side of the way in, with the maze on it.
  works.pot(middle, [[6.75, 0.13, white], [6.75, 0.25, white], [6.62, 0.27, MAZE], [5.4, 0.27, undefined]], Math.round(sides * 0.3), [2.52, 3.76]);
  for (const turn of [2.52, 3.76]) {
    const ends = [];
    for (const reach of [5.3, 6.75]) {
      ends.push([RING.x + Math.cos(turn) * reach, RING.z + Math.sin(turn) * reach]);
    }
    works.flat([[ends[0][0], 0.13, ends[0][1]], [ends[1][0], 0.13, ends[1][1]], [ends[1][0], 0.265, ends[1][1]], [ends[0][0], 0.265, ends[0][1]]], white);
  }
  // Up the dark step to the maze, and the bed for the plants.
  const step = lookLike(HALL_PAINT, { colour: [44, 40, 48] });
  works.pot(middle, [
    [5.42, 0.12, step], [5.42, 0.34, step], [5.34, 0.4, step], [5, 0.4, lookLike(STONE, { colour: [168, 160, 168] })], [4.94, 0.415, MAZE], [3.3, 0.415, undefined],
  ], sides);
  works.pot(middle, [[3.3, 0.41, STONE], [3.3, 0.62, STONE], [3.24, 0.68, STONE], [2.96, 0.68, STONE], [2.92, 0.62, undefined]], Math.round(sides * 0.7));
  works.pot(middle, [[2.94, 0.6, lookLike(HALL_PAINT, { colour: [44, 34, 36], tile: 0.9 })], [1.8, 0.66, undefined]], Math.round(sides * 0.6));
  // The pot: a black drum, a little wider at its shoulder, with an open top full of earth.
  works.pot(middle, [
    [1.70, 0.5, POT], [1.74, 0.72, POT], [1.77, 1.5, POT], [1.74, 2.3, POT], [1.66, 2.86, POT], [1.57, 3.12, POT], [1.46, 3.26, POT], [1.36, 3.29, POT], [1.32, 3.24, GROOVE], [1.30, 3.0, undefined],
  ], Math.round(sides * 0.6));
  works.pot(middle, [[1.31, 3.05, lookLike(HALL_PAINT, { colour: [62, 46, 40], tile: 0.8 })], [0.01, 3.16, undefined]], Math.round(sides * 0.5));
  // The three small white pots that stand on the maze before the bed.
  for (const across of [-1.15, 0.05, 1.3]) {
    const foot = [RING.x - Math.sqrt(3.62 * 3.62 - across * across), 0.415, RING.z + across];
    works.pot(foot, [[0.13, 0, white], [0.17, 0.3, white], [0.13, 0.3, GROOVE], [0.12, 0.22, undefined]], 4);
    works.pot(foot, [[0.125, 0.24, GROOVE], [0.01, 0.25, undefined]], 4);
  }
}

// A thin mark on the ring from one radius to another, straight out from its middle.
function addSpoke(works, turn, from, to, half, up, look) {
  const out = [Math.cos(turn), Math.sin(turn)];
  const aside = [-out[1] * half, out[0] * half];
  works.flat([[RING.x + out[0] * from + aside[0], up, RING.z + out[1] * from + aside[1]], [RING.x + out[0] * to + aside[0], up, RING.z + out[1] * to + aside[1]], [RING.x + out[0] * to - aside[0], up, RING.z + out[1] * to - aside[1]], [RING.x + out[0] * from - aside[0], up, RING.z + out[1] * from - aside[1]]], look);
}

// A flat mark that follows the round of the ring.
function addArcMark(works, start, long, from, to, up, look) {
  const places = [];
  for (const [turn, reach] of [[start, from], [start, to], [start + long, to], [start + long, from]]) {
    places.push([RING.x + Math.cos(turn) * reach, up, RING.z + Math.sin(turn) * reach]);
  }
  // Turned so that it faces up.
  works.flat(places.reverse(), look);
}

// The mats that lead to the ring: cream and brown stripes from the way in, and an
// orange-brown one to the doorway.
function addMats(works) {
  works.use("floor");
  const stripes = [[196, 178, 150], [112, 64, 52], [206, 188, 158], [104, 60, 50], [196, 178, 150]];
  stripes.forEach((colour, index) => {
    const wide = 3.9 / stripes.length;
    const from = ENTRANCE.z - 1.95 + index * wide;
    works.box([-HALL.sideX - 0.6, 0, from + 0.01], [-10.86, FLOOR_LEVEL + 0.03, from + wide - 0.01], { colour, kind: KIND.mat, tile: 0.9, zone: ZONE.hall, isTurned: true }, 0.01);
  });
  works.box([10.86, 0, DOORWAY.z - 2.2], [HALL.sideX + 0.4, FLOOR_LEVEL + 0.03, DOORWAY.z + 2.2], lookLike(WOOD, { colour: [176, 104, 70] }), 0.01);
  for (const side of [-1, 1]) {
    works.box([10.8, 0, DOORWAY.z + side * 2.2], [HALL.sideX + 0.2, FLOOR_LEVEL + 0.06, DOORWAY.z + side * 2.5], STONE, 0.015);
  }
}

/* ------------------------------------------------------------------ */
/* The walls                                                            */
/* ------------------------------------------------------------------ */

// The eight-sided doorway, as [away from its middle, up].
export const DOOR_OUTLINE = [[-3.3, 0.22], [3.3, 0.22], [4.15, 1.1], [4.15, 4.05], [2.45, 6.15], [-2.45, 6.15], [-4.15, 4.05], [-4.15, 1.1]];

// The slot like a T lying on its side; its stem points `toward` the doorway.
function slotOutline(toward) {
  const places = [];
  // Up one side of the pill, with round ends, and out round the stem.
  for (let step = 0; step <= 6; step += 1) {
    const turn = Math.PI + (step / 6) * Math.PI;
    places.push([Math.cos(turn) * 0.42, 1.34 + Math.sin(turn) * 0.42]);
  }
  places.push([0.42, 2.3], [0.52, 2.42]);
  for (let step = 0; step <= 5; step += 1) {
    const turn = -Math.PI / 2 + (step / 5) * Math.PI;
    places.push([1.62 + Math.cos(turn) * 0.32, 2.74 + Math.sin(turn) * 0.32]);
  }
  places.push([0.52, 3.06], [0.42, 3.18]);
  for (let step = 0; step <= 6; step += 1) {
    const turn = (step / 6) * Math.PI;
    places.push([Math.cos(turn) * 0.42, 4.7 + Math.sin(turn) * 0.42]);
  }
  return places.map((place) => { return [place[0] * toward, place[1]]; });
}

// The plane of a side wall's inner face, with `across` along the hall (+z).
function sidePlane(side) {
  return planeOf([side * HALL.sideX, 0, 0], [0, 0, 1], [0, 1, 0], [-side, 0, 0]);
}

// A thin groove in a wall: dark, with a lit lip under or beside it.
function addGroove(works, plane, from, to, wide = 0.03) {
  const isLevel = Math.abs(to[0] - from[0]) > Math.abs(to[1] - from[1]);
  let aside = [wide, 0];
  if (isLevel) {
    aside = [0, wide];
  }
  for (const [start, end, near, look] of [[0, 1, 0.006, GROOVE], [-0.45, 0, 0.007, EDGE_LIGHT]]) {
    works.flat([
      plane.at(from[0] + aside[0] * start, from[1] + aside[1] * start, near), plane.at(to[0] + aside[0] * start, to[1] + aside[1] * start, near),
      plane.at(to[0] + aside[0] * end, to[1] + aside[1] * end, near), plane.at(from[0] + aside[0] * end, from[1] + aside[1] * end, near),
    ], look);
  }
}

// A slab on a wall that stands out a little, with cut edges.
function addSlab(works, plane, from, to, out, look, bevel = 0.02) {
  works.box(plane.at(from[0], from[1], -0.05), plane.at(to[0], to[1], out), look, bevel);
}

// A row of small round studs with a dark rim, as along the hall's seams.
function addStuds(works, plane, from, to, count) {
  if (works.detail < 2) {
    return;
  }
  for (let stud = 0; stud < count; stud += 1) {
    const share = (stud + 0.5) / count;
    const across = from[0] + (to[0] - from[0]) * share;
    const up = from[1] + (to[1] - from[1]) * share;
    const outline = roundedOutline(0.045, 0.045, 0.045, 1);
    fillOutline(works, plane, outline.map((place) => { return [across + place[0], up + place[1]]; }), 0.012, GROOVE);
    fillOutline(works, plane, outline.map((place) => { return [across + place[0] * 0.55, up + place[1] * 0.55]; }), 0.016, EDGE_LIGHT);
  }
}

// What both side walls and the back wall share between two places along them: a dark foot
// band, seams, and slabs that stand out. `isFree(from, to)` tells whether a stretch is
// free of doors and slots.
function dressWall(works, plane, start, end, isFree) {
  addSlab(works, plane, [start, 0], [start + 0.02, 0.01], 0.01, WALL_FOOT, 0);
  const joints = [];
  let place = start;
  let turn = 0;
  while (place < end - 1.2) {
    joints.push(place);
    place += [3.1, 2.2, 4.0, 2.7, 3.4][turn % 5];
    turn += 1;
  }
  joints.push(end);
  for (let index = 0; index < joints.length - 1; index += 1) {
    const from = joints[index];
    const to = joints[index + 1];
    if (!isFree(from, to)) {
      continue;
    }
    // The foot: a dark plinth with a lit top edge.
    addSlab(works, plane, [from + 0.01, 0], [to - 0.01, 0.42], 0.09, WALL_FOOT, 0.03);
    addSlab(works, plane, [from + 0.01, 0.46], [to - 0.01, 0.53], 0.06, WALL_LIGHT, 0.015);
    addGroove(works, plane, [from, 0.55], [from, 7.7]);
    if (index % 3 === 1) {
      // A tall slab with rounded shoulders.
      const outline = roundedOutline((to - from) / 2 - 0.35, 2.5, 0.35, works.pick(5, 3, 2)).map((spot) => { return [(from + to) / 2 + spot[0], 4.0 + spot[1]]; });
      frameRound(works, plane, outline, [[0.05, 0, WALL_LIGHT], [0.0, 0.05, WALL_LIGHT], [-0.06, 0.05, undefined]]);
      fillOutline(works, plane, outline, 0.05, WALL);
      addGroove(works, plane, [from + 0.8, 5.35], [to - 0.8, 5.35], 0.02);
    } else {
      addGroove(works, plane, [from, 2.74], [to, 2.74], 0.045);
      addStuds(works, plane, [from + 0.2, 2.86], [to - 0.2, 2.86], 6);
      addSlab(works, plane, [from + 0.12, 5.9], [to - 0.12, 7.5], 0.045, WALL_LIGHT, 0.02);
    }
  }
}

// A T slot: its frame, its walls and the pale light at its back.
function addSlot(works, plane, middleZ, toward) {
  const outline = slotOutline(toward).map((place) => { return [middleZ + place[0], place[1]]; });
  frameRound(works, plane, outline, [
    [0.2, 0, TEAL_DARK], [0.18, 0.05, WALL_FOOT], [0.06, 0.07, TEAL_DARK], [0.02, 0.03, STONE_DARK], [0, -0.02, STONE_DARK], [0, -0.5, undefined],
  ]);
  const pale = lookLike(HALL_PAINT, { colour: [196, 176, 160] });
  fillOutline(works, plane, outline, -0.5, pale);
  // One side of the slot is a dark rail.
  works.box(plane.at(middleZ - 0.12 * toward, 1.0, -0.49), plane.at(middleZ - 0.3 * toward, 5.0, -0.32), STONE_DARK, 0.03);
  works.box(plane.at(middleZ + 0.2 * toward, 2.6, -0.49), plane.at(middleZ + 1.7 * toward, 2.68, -0.4), STONE_DARK, 0.01);
}

// The doorway in the right wall: a thick rounded teal frame and a short way through, with
// lamps in its roof and pale sides.
function addDoorway(works, plane) {
  works.use("walls");
  const outline = DOOR_OUTLINE.map((place) => { return [DOORWAY.z + place[0], place[1]]; });
  frameRound(works, plane, outline, [
    [0.75, 0, TEAL_DARK], [0.72, 0.16, TEAL], [0.58, 0.24, TEAL], [0.36, 0.26, TEAL], [0.24, 0.2, GROOVE], [0.2, 0.14, GROOVE], [0.16, 0.14, TEAL], [0.05, 0.12, TEAL], [0, 0.04, TEAL], [0, -0.55, GROOVE], [0.08, -0.6, GROOVE], [0.08, -0.74, undefined],
  ]);
  // The way through: lined in pale green metal, ribbed at both ends. Its last piece lies
  // just behind the memorial room's own lining, so that the two don't flicker.
  const lining = lookLike(HALL_PAINT, { colour: [150, 190, 182], zone: ZONE.hall });
  const long = MEMORIAL.fromX - HALL.sideX;
  const rib = lookLike(lining, { colour: [96, 140, 134] });
  frameRound(works, plane, outline, [[0.02, -0.7, rib], [0.02, -1.05, GROOVE], [0.08, -1.07, GROOVE], [0.08, -1.12, lining], [0.02, -1.14, lining], [0.02, -(long - 0.4), rib], [0.012, -(long - 0.38), rib], [0.012, -long, undefined]]);
  // A floor of its own, and lamps let into its roof.
  works.box([HALL.sideX - 0.1, 0, DOORWAY.z - 3.25], [MEMORIAL.fromX + 0.1, 0.24, DOORWAY.z + 3.25], lookLike(HALL_PAINT, { colour: [110, 128, 128] }), 0.02);
  for (const side of [-1, 1]) {
    works.box([HALL.sideX + 1.2, 6.02, DOORWAY.z + side * 1.5 - 0.12], [MEMORIAL.fromX - 0.55, 6.13, DOORWAY.z + side * 1.5 + 0.12], LAMP_WHITE);
    works.box([HALL.sideX + 1.1, 6.05, DOORWAY.z + side * 1.5 - 0.22], [MEMORIAL.fromX - 0.45, 6.15, DOORWAY.z + side * 1.5 + 0.22], rib, 0.02);
    // The white bench wall inside: a low wide sill with a leaning back.
    const wall = DOORWAY.z + side * 4.1;
    works.box([HALL.sideX + 0.9, 0.2, wall - side * 1.05], [MEMORIAL.fromX - 0.5, 0.92, wall], lookLike(HALL_PAINT, { colour: [212, 208, 220] }), 0.06);
    works.box([HALL.sideX + 1.1, 1.1, wall - side * 0.18], [MEMORIAL.fromX - 0.7, 2.7, wall], lookLike(HALL_PAINT, { colour: [206, 204, 216] }), 0.07);
    works.box([HALL.sideX + 1.1, 2.95, wall - side * 0.12], [MEMORIAL.fromX - 0.7, 3.9, wall], lookLike(HALL_PAINT, { colour: [186, 190, 202] }), 0.05);
  }
}

// The right wall, from the amber alcove to the back.
function addRightWall(works) {
  works.use("walls");
  const plane = sidePlane(1);
  const from = -16.9;
  const door = DOOR_OUTLINE.map((place) => { return [DOORWAY.z + place[0], place[1]]; });
  const slots = SLOTS.concat([{ z: -13.6, toward: 1 }]);
  const holes = slots.map((slot) => { return slotOutline(slot.toward).map((place) => { return [slot.z + place[0], place[1]]; }); });
  const outline = [[from, 0], [HALL.backZ, 0], [HALL.backZ, HALL.wallTop], [from, HALL.wallTop]];
  works.wallWithHoles(HALL.sideX, HALL.thick, outline, holes.concat([door]), WALL, WALL_FOOT);
  works.flat([[HALL.sideX, 0, from], [HALL.sideX + HALL.thick, 0, from], [HALL.sideX + HALL.thick, HALL.wallTop, from], [HALL.sideX, HALL.wallTop, from]], WALL);
  for (const slot of slots) {
    addSlot(works, plane, slot.z, slot.toward);
  }
  addDoorway(works, plane);
  // The strip of teal light over the doorway, in a dark tray.
  works.box(plane.at(DOORWAY.z - 2.7, 6.98, -0.02), plane.at(DOORWAY.z + 2.7, 7.26, 0.2), TEAL_DARK, 0.03);
  works.box(plane.at(DOORWAY.z - 2.55, 7.04, 0.1), plane.at(DOORWAY.z + 2.55, 7.18, 0.24), lookLike(LAMP_WHITE, { colour: [176, 250, 232] }));
  // The long groove that joins the slots with the doorway's frame.
  addGroove(works, plane, [SLOTS[0].z + 1.98, 2.74], [DOORWAY.z - 4.9, 2.74], 0.05);
  addGroove(works, plane, [DOORWAY.z + 4.9, 2.74], [SLOTS[1].z - 1.98, 2.74], 0.05);
  for (const z of [-4.4, 1.9, 14.1, 20.4]) {
    addGroove(works, plane, [z, 0.5], [z, 7.8]);
  }
  addStuds(works, plane, [SLOTS[0].z + 2.2, 2.9], [DOORWAY.z - 5, 2.9], 5);
  addStuds(works, plane, [DOORWAY.z + 5, 2.9], [SLOTS[1].z - 2.2, 2.9], 5);
  // The plinth stops at the doorway's frame.
  for (const [start, end] of [[from, -4.4], [-4.4, 3.05], [12.95, 20.4]]) {
    addSlab(works, plane, [start + 0.02, 0], [end - 0.02, 0.36], 0.12, WALL_FOOT, 0.04);
    addSlab(works, plane, [start + 0.02, 0.41], [end - 0.02, 0.47], 0.06, WALL_LIGHT, 0.015);
  }
  // Rows of short vents, and two long upright grooves.
  for (const [start, up] of [[-11.0, 6.9], [-7.9, 1.1]]) {
    for (let vent = 0; vent < works.pick(12, 8, 0); vent += 1) {
      const across = start + vent * 0.2;
      works.flat([plane.at(across, up, 0.056), plane.at(across + 0.07, up, 0.056), plane.at(across + 0.07, up + 0.42, 0.056), plane.at(across, up + 0.42, 0.056)], GROOVE);
    }
  }
  for (const x of [-10.6, -5.2]) {
    addSlab(works, plane, [x, 0.7], [x + 0.09, 5.2], 0.075, WALL_FOOT, 0);
  }
  // Tall flat slabs between slot and doorway, set a finger's width off the wall.
  for (const [start, end] of [[-11.2, -8.4], [-8.2, -4.6]]) {
    addSlab(works, plane, [start, 0.62], [end, 5.3], 0.05, WALL, 0.02);
    addSlab(works, plane, [start, 5.42], [end, 7.6], 0.05, WALL_LIGHT, 0.02);
  }
  dressWall(works, plane, 20.4, HALL.backZ, (start) => { return start < 21 || start > 32.5; });
  // The pale round column before the alcove.
  works.pot([15.35, 0, -16.6], [[0.36, 1.55, STONE], [0.35, 1.6, lookLike(STONE, { colour: [224, 212, 226] })], [0.35, 8.3, undefined]], works.pick(22, 14, 9));
  // The upright fins beside the alcove.
  for (let fin = 0; fin < 4; fin += 1) {
    addSlab(works, plane, [-16.0 + fin * 0.34, 0.4], [-15.86 + fin * 0.34, 7.9], 0.16, STONE_DARK, 0.03);
  }
}

// The left wall: plain and dark, with a round column, a low shelf and the way in.
function addLeftWall(works) {
  works.use("walls");
  const plane = sidePlane(-1);
  const from = -16.2;
  const door = roundedOutline(ENTRANCE.halfWide, ENTRANCE.high / 2, 0.55, works.pick(6, 4, 3)).map((place) => { return [ENTRANCE.z + place[0], 0.12 + ENTRANCE.high / 2 + place[1]]; });
  const outline = [[from, 0], [HALL.backZ, 0], [HALL.backZ, HALL.wallTop], [from, HALL.wallTop]];
  works.wallWithHoles(-HALL.sideX - HALL.thick, HALL.thick, outline, [door], lookLike(WALL_FOOT, { zone: ZONE.passage }), WALL);
  frameRound(works, plane, door, [
    [0.55, 0, TEAL_DARK], [0.52, 0.14, WALL_FOOT], [0.4, 0.2, WALL_FOOT], [0.2, 0.2, TEAL_DARK], [0.12, 0.1, GROOVE], [0.02, 0.06, TEAL], [0, 0, TEAL_DARK], [0, -HALL.thick, undefined],
  ]);
  works.box([-HALL.sideX - HALL.thick, 0, ENTRANCE.z - 1.5], [-HALL.sideX + 0.3, 0.13, ENTRANCE.z + 1.5], STONE_DARK, 0.02);
  dressWall(works, plane, from, HALL.backZ, (start, end) => { return end < ENTRANCE.z - 2.5 || start > ENTRANCE.z + 2.5; });
  for (const [start, end] of [[-0.4, 5.2], [10.8, 14.3]]) {
    addSlab(works, plane, [start, 0], [end, 0.42], 0.09, WALL_FOOT, 0.03);
    addGroove(works, plane, [start, 5.2], [end, 5.2], 0.04);
  }
  // The dark round column before the alcove, with a collar at its foot and top.
  works.pot([-15.1, 0, -14.4], [[0.46, 0.04, WALL_FOOT], [0.46, 0.3, WALL_FOOT], [0.36, 0.36, WALL_FOOT], [0.36, 7.7, WALL_FOOT], [0.44, 7.76, WALL_FOOT], [0.44, 8.2, undefined]], works.pick(24, 16, 10));
  // The low shelf along the wall with a small screen on it.
  const shelf = lookLike(HALL_PAINT, { colour: [58, 56, 66] });
  works.box([-15.95, 0.05, -11.6], [-14.7, 0.5, -5.2], shelf, 0.05);
  works.box([-15.95, 0.86, -11.4], [-14.9, 0.96, -5.4], shelf, 0.03);
  for (const z of [-11.2, -8.4, -5.7]) {
    works.box([-15.9, 0.4, z - 0.06], [-15.0, 0.9, z + 0.06], shelf, 0.02);
  }
  works.box([-15.6, 0.98, -9.9], [-15.5, 1.56, -8.9], lookLike(HALL_PAINT, { colour: [26, 28, 36] }), 0.02);
  works.box([-15.51, 1.02, -9.85], [-15.49, 1.52, -8.95], { colour: [96, 124, 132], kind: KIND.grain, tile: 1, zone: ZONE.glowing });
  for (const [z, high] of [[-10.6, 0.3], [-10.3, 0.2], [-7.6, 0.34], [-6.4, 0.22]]) {
    works.pot([-15.3, 0.96, z], [[0.09, 0, STONE], [0.12, high * 0.5, STONE], [0.05, high * 0.8, STONE], [0.07, high, undefined]], 9);
  }
}

// The back wall. No picture shows it as one piece, so it goes on as the side walls do.
function addBackWall(works) {
  works.use("walls");
  const { sideX, backZ, top, thick } = HALL;
  const plane = planeOf([0, 0, backZ], [1, 0, 0], [0, 1, 0], [0, 0, -1]);
  works.box([-sideX - thick, 0, backZ], [sideX + thick, top + 0.3, backZ + thick], WALL);
  dressWall(works, plane, -sideX, sideX, (start) => { return start > -3.6 && start < 2.6; });
  // Between nook and lounge stands a wide pier with three deep upright flutes.
  addSlab(works, plane, [-2.6, 0], [1.4, 9.9], 0.5, WALL_LIGHT, 0.08);
  for (const x of [-1.7, -0.6, 0.5]) {
    const flute = roundedOutline(0.22, 3.2, 0.22, 4).map((place) => { return [x + place[0], 4.4 + place[1]]; });
    frameRound(works, planeOf([0, 0, backZ - 0.5], [1, 0, 0], [0, 1, 0], [0, 0, -1]), flute, [[0.07, 0, STONE_DARK], [0.05, 0.04, STONE_DARK], [0, 0.03, undefined]]);
    fillOutline(works, planeOf([0, 0, backZ - 0.5], [1, 0, 0], [0, 1, 0], [0, 0, -1]), flute, 0.012, GROOVE);
  }
}

/* ------------------------------------------------------------------ */
/* The ceiling                                                          */
/* ------------------------------------------------------------------ */

// The dark sloping beams along both sides of the pond's ceiling, as [from the middle, up].
const SOFFIT = [[10.2, 10], [10.2, 9.35], [10.7, 9.3], [10.75, 9.14], [11.7, 8.98], [11.76, 8.93], [12, 8.9], [13.8, 8.52], [13.86, 8.47], [14.2, 8.4], [16, 8.0]];

// The ceiling behind the pond's: dark, with plain teal beams, and the skylight over the
// ring. The beams at the sides go on as they start over the pond.
function addCeiling(works) {
  works.use("ceiling");
  const { ceilingX, top, backZ } = HALL;
  const plates = [
    [-ceilingX, SKYLIGHT.fromX, -6.3, backZ], [SKYLIGHT.toX, ceilingX, -6.3, backZ],
    [SKYLIGHT.fromX, SKYLIGHT.toX, -6.3, SKYLIGHT.fromZ], [SKYLIGHT.fromX, SKYLIGHT.toX, SKYLIGHT.toZ, backZ],
  ];
  for (const [fromX, toX, fromZ, toZ] of plates) {
    works.flat([[fromX, top, fromZ], [toX, top, fromZ], [toX, top, toZ], [fromX, top, toZ]], CEILING);
  }
  // A lip where the painted ceiling over the pond ends.
  works.box([-ceilingX, 9.6, -6.75], [ceilingX, 10.05, -6.1], BEAM, 0.06);
  for (const side of [-1, 1]) {
    for (let step = 0; step < SOFFIT.length - 1; step += 1) {
      const here = SOFFIT[step];
      const next = SOFFIT[step + 1];
      let look = BEAM;
      if (step === 2 || step === 4 || step === 7) {
        look = GROOVE;
      }
      works.flat([[side * here[0], here[1], 1.98], [side * next[0], next[1], 1.98], [side * next[0], next[1], backZ], [side * here[0], here[1], backZ]], look);
    }
    // Ribs across the slope, one of them a lamp.
    for (let rib = 0; rib < 8; rib += 1) {
      const z = 4.2 + rib * 3.9;
      works.bar([[side * 10.7, 9.16, z], [side * 13.3, 8.6, z], [side * 15.9, 8.0, z]], 0.13, 0.13, works.pick(2, 1, 1), works.pick(4, 4, 3), TEAL_DARK);
    }
  }
  // Beams across the hall, and two along it beside the skylight. Those at the skylight's ends
  // stand a finger behind the walls of its shaft.
  for (const z of [SKYLIGHT.fromZ - 0.37, SKYLIGHT.toZ + 0.37, 22.4, 27.2]) {
    works.box([-ceilingX, 9.35, z - 0.35], [ceilingX, 10.05, z + 0.35], BEAM, 0.07);
    works.box([-ceilingX, 9.3, z - 0.16], [ceilingX, 9.36, z + 0.16], TEAL_DARK, 0.02);
  }
  for (const side of [-1, 1]) {
    works.box([side * 3.3, 9.38, -6.2], [side * 3.9, 10.05, backZ], BEAM, 0.07);
    works.box([side * 8.0, 9.7, -6.2], [side * 8.3, 10.05, backZ], TEAL_DARK, 0.04);
  }
  // The shaft of the skylight, paler toward the day.
  const shaft = [lookLike(HALL_PAINT, { colour: [120, 138, 150] }), lookLike(HALL_PAINT, { colour: [196, 206, 220] })];
  const corners = [[SKYLIGHT.fromX, SKYLIGHT.fromZ], [SKYLIGHT.toX, SKYLIGHT.fromZ], [SKYLIGHT.toX, SKYLIGHT.toZ], [SKYLIGHT.fromX, SKYLIGHT.toZ]];
  corners.forEach((here, index) => {
    const next = corners[(index + 1) % 4];
    for (const [low, high, look] of [[9.4, 11, shaft[0]], [11, SKYLIGHT.roof, shaft[1]]]) {
      works.flat([[here[0], low, here[1]], [next[0], low, next[1]], [next[0], high, next[1]], [here[0], high, here[1]]], look);
    }
  });
  // The bars that hold its panes.
  const bar = lookLike(HALL_PAINT, { colour: [70, 82, 92] });
  for (let step = 1; step < 6; step += 1) {
    const z = SKYLIGHT.fromZ + ((SKYLIGHT.toZ - SKYLIGHT.fromZ) * step) / 6;
    works.box([SKYLIGHT.fromX, SKYLIGHT.roof - 0.32, z - 0.09], [SKYLIGHT.toX, SKYLIGHT.roof - 0.02, z + 0.09], bar, 0.03);
  }
  // Deep blades under the panes: they let the daylight down, and hide the sky from whoever
  // stands on the floor. Only from right below does one look out.
  const blade = lookLike(HALL_PAINT, { colour: [84, 104, 108] });
  const blades = works.pick(10, 10, 6);
  for (let step = 1; step < blades; step += 1) {
    const z = SKYLIGHT.fromZ + ((SKYLIGHT.toZ - SKYLIGHT.fromZ) * step) / blades;
    works.box([SKYLIGHT.fromX, 10.25, z - 0.05], [SKYLIGHT.toX, 11.9, z + 0.05], blade);
  }
  for (const x of [-2.1, -1.05, 0, 1.05, 2.1]) {
    works.box([x - 0.05, 10.35, SKYLIGHT.fromZ], [x + 0.05, 11.8, SKYLIGHT.toZ], blade);
  }
  for (const x of [-1.9, 1.9]) {
    works.box([x - 0.07, SKYLIGHT.roof - 0.26, SKYLIGHT.fromZ], [x + 0.07, SKYLIGHT.roof - 0.02, SKYLIGHT.toZ], bar, 0.02);
  }
}

/* ------------------------------------------------------------------ */
/* The pond's own back wall, made solid                                 */
/* ------------------------------------------------------------------ */

// Adds one flat, broken rock: a lump whose rim goes in and out, with a flat top.
export function addFlatRock(works, foot, reach, high, look) {
  const count = works.pick(9, 9, 6) + Math.floor(works.random() * works.pick(4, 4, 2));
  const outline = [];
  const stretch = 0.6 + works.random() * 0.4;
  const turned = works.random() * 6.3;
  for (let step = 0; step < count; step += 1) {
    const turn = (step / count) * FULL_TURN;
    const out = reach * (0.76 + works.random() * 0.34);
    const across = Math.cos(turn) * out;
    const along = Math.sin(turn) * out * stretch;
    outline.push([foot[0] + across * Math.cos(turned) - along * Math.sin(turned), foot[2] + across * Math.sin(turned) + along * Math.cos(turned)]);
  }
  works.prism(outline, foot[1], foot[1] + high, look, Math.min(high * 0.45, reach * 0.2));
}

// Heaps of flat stones: before the doorway, by the pond's corner and beside the entrance.
function addRockHeaps(works) {
  works.use("walls");
  for (const [x, z, size] of [[12.9, 2.1, 1.3], [14.6, 15.4, 1.0], [-13.9, 1.8, 0.9]]) {
    let up = 0.03;
    const storeys = Math.round(works.pick(4, 4, 1) + size * 2);
    for (let storey = 0; storey < storeys; storey += 1) {
      const high = 0.12 + works.random() * 0.15;
      const reach = size * (0.95 - (storey / storeys) * 0.62) * (0.86 + works.random() * 0.3);
      addFlatRock(works, [x + (works.random() - 0.5) * 0.3, up, z + (works.random() - 0.5) * 0.3], reach, high, lookLike(ROCK, { colour: shade([124, 110, 122], 0.75 + works.random() * 0.5) }));
      up += high * 0.93;
    }
    for (let stone = 0; stone < works.pick(6, 3, 1); stone += 1) {
      const turn = works.random() * 6.3;
      addFlatRock(works, [x + Math.cos(turn) * size * 1.25, 0.03, z + Math.sin(turn) * size * 1.25], 0.16 + works.random() * 0.24, 0.1 + works.random() * 0.12, ROCK);
    }
  }
}

// The lilac panel gets sides, a top and frames that stand out, the pond a back wall, and
// the painted dark hills at the foot of it become layers of real slabs.
function addPanelSolid(works) {
  works.use("walls");
  const lilac = lookLike(HALL_PAINT, { colour: [136, 126, 148], tile: 2.2 });
  const metal = lookLike(HALL_PAINT, { colour: [156, 146, 166] });
  const dark = lookLike(HALL_PAINT, { colour: [54, 49, 60] });
  const front = -26.4;
  for (const side of [-1, 1]) {
    works.box([side * 6.99, 1.3, front - 0.9], [side * 7.12, 9.8, front + 0.03], lilac, 0.02);
  }
  works.box([-7.12, 9.75, front - 0.9], [7.12, 9.87, front + 0.03], lilac, 0.02);
  // Six pipes in two bundles.
  for (const middle of [-3.35, 3.34]) {
    for (let pipe = 0; pipe < 3; pipe += 1) {
      const x = middle + (pipe - 1) * 0.5;
      works.pot([x, 0, front], [[0.13, 2.2, metal], [0.13, 9.1, undefined]], works.pick(9, 6, 3), [0, Math.PI]);
      if (works.detail === 0) {
        continue;
      }
      works.pot([x, 0, front], [[0.17, 5.2, dark], [0.17, 5.42, undefined]], works.pick(9, 6, 4), [0, Math.PI]);
    }
    works.box([middle - 0.85, 2.0, front], [middle + 0.85, 2.24, front + 0.2], dark, 0.04);
    works.box([middle - 0.85, 9.06, front], [middle + 0.85, 9.3, front + 0.2], dark, 0.04);
  }
  // A frame round each pill.
  const plane = planeOf([0, 0, front], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
  for (const [up, halfWide, halfHigh] of [[8.55, 0.88, 0.32], [5.88, 0.92, 0.36], [3.53, 0.95, 0.39]]) {
    const outline = roundedOutline(halfWide * 1.86, halfHigh * 1.8, halfHigh * 1.8, works.pick(8, 5, 3)).map((place) => { return [place[0], up + place[1]]; });
    frameRound(works, plane, outline, [[0.07, 0, dark], [0.06, 0.09, metal], [0, 0.12, metal], [-0.07, 0.1, dark], [-0.09, 0.02, undefined]]);
  }
  // Behind it all the hall's own wall.
  works.box([-HALL.sideX - HALL.thick, -1.2, HALL.pondBackZ - HALL.thick], [HALL.sideX + HALL.thick, HALL.top + 0.3, HALL.pondBackZ - 0.05], WALL_FOOT);
  // The dark layered rock: long broken slabs, stepped back as they rise.
  const slate = lookLike(HALL_PAINT, { colour: [40, 37, 46], tile: 1.6 });
  for (const [from, to, most] of [[-15.6, -1.3, 3.0], [1.3, 15.6, 3.4]]) {
    const layers = works.pick(13, 8, 3);
    for (let layer = 0; layer < layers; layer += 1) {
      const share = layer / layers;
      const middle = from + (to - from) * (0.2 + works.random() * 0.6);
      const half = (to - from) * (0.62 - share * 0.42) * (0.5 + works.random() * 0.4);
      const outline = [];
      const count = works.pick(11, 11, 5);
      for (let step = 0; step <= count; step += 1) {
        const x = Math.max(from, Math.min(to, middle - half + (half * 2 * step) / count));
        // Where the slab ends at a wall, only one corner may stand there.
        if (outline.length > 0 && Math.abs(x - outline[outline.length - 1][0]) < 0.02) {
          continue;
        }
        outline.push([x, front + 0.68 - share * 0.62 - works.random() * 0.3 - Math.pow(Math.abs(step / count - 0.5) * 2, 3) * 0.3]);
      }
      outline.push([Math.min(to, middle + half), front - 0.75], [Math.max(from, middle - half), front - 0.75]);
      const up = 1.35 + share * most;
      works.prism(outline, up, up + (most / layers) * (1.1 + works.random() * 0.8), lookLike(slate, { colour: shade([46, 42, 52], 0.6 + works.random() * 0.6) }), 0.05);
    }
  }
}

// Builds the hall. nearestAt(x) is how near the floor may come to the pond at x.
export async function addHall(works, nearestAt, breathe) {
  addFloor(works, nearestAt);
  addRing(works);
  addMats(works);
  await breathe();
  addRightWall(works);
  await breathe();
  addLeftWall(works);
  addBackWall(works);
  await breathe();
  addCeiling(works);
  addRockHeaps(works);
  addPanelSolid(works);
  await breathe();
}

// Looks that the other rooms and corners share with the hall.
export const HALL_LOOKS = { HALL_PAINT, WALL, WALL_LIGHT, WALL_FOOT, GROOVE, EDGE_LIGHT, TEAL, TEAL_DARK, STONE, STONE_DARK, LAMP_WHITE, LAMP_WARM, ROCK, MAT, WOOD, MAZE, BEAM };

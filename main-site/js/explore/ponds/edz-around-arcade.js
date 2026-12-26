// Explore: the building with the arches in the north of The Outskirts' square: a
// front of sooty stone blocks half swallowed by a bank of grass, with two dark
// halls one can fly into.
//
// It is built in a frame of its own (ARCADE in edz-around-plan.js): x runs along
// the front to the right, z comes out toward the square, 0 is the halls' floor.

import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";
import { LOOK, SURFACE } from "./edz-around-look.js";
import { ARCADE, BANK_PATCHES, HALLS, SEED, arcadeToWorld } from "./edz-around-plan.js";
import { bankSurface, landHeight } from "./edz-around-ground.js";
import { addLoosestrife, addPaleWall } from "./edz-around-square.js";

const WALL_TOP = 5.55;
const CEILING = 4.72;
const THICK = 0.7;
const INNER = { surface: SURFACE.concrete, tile: 4, colour: [0.3, 0.29, 0.27] };
const FLOOR = { surface: SURFACE.concrete, tile: 4.4, colour: [0.34, 0.31, 0.27] };

// The arches: their middle along the wall, width, the height where the round
// starts and the height of the crown.
const FRONT_ARCHES = [{ middle: 2.95, width: 3.5, spring: 2.45, crown: 3.8 }, { middle: 7.5, width: 3.7, spring: 2.45, crown: 3.85 }];
const SIDE_ARCHES = [{ middle: 2.7, width: 2.8, spring: 2.3, crown: 3.4 }, { middle: 7.3, width: 2.8, spring: 2.3, crown: 3.4 }];

// The outline of an arch's round part as [along, up], from left to right.
export function archCurve(arch, steps) {
  const line = [];
  for (let step = 0; step <= steps; step += 1) {
    const angle = Math.PI * (1 - step / steps);
    line.push([arch.middle + Math.cos(angle) * arch.width * 0.5, arch.spring + Math.sin(angle) * (arch.crown - arch.spring)]);
  }
  return line;
}

// A wall with arches cut through it. `place(along, up, back)` gives a corner,
// `size` is { left, right, bottom, top }. It has two faces and the stone between.
export function addArchedWall(builder, place, size, arches, thick, looks, steps) {
  for (const face of [0, thick]) {
    // One upright piece of the wall's face.
    function lay(corners) {
      const places = corners.map(function lift(corner) { return place(corner[0], corner[1], face); });
      let look = looks.outside;
      if (face > 0) {
        places.reverse();
        look = looks.inside;
      }
      const shades = places.map(function shadeOf(corner) { return 0.72 + 0.28 * Math.min(1, Math.max(0, corner[1] / 4)); });
      builder.panel(places, look, shades, corners[0][0] * 0.13);
    }
    let from = size.left;
    for (const arch of arches) {
      const left = arch.middle - arch.width / 2;
      const right = arch.middle + arch.width / 2;
      lay([[from, size.bottom], [left, size.bottom], [left, size.top], [from, size.top]]);
      const curve = archCurve(arch, steps);
      for (let step = 0; step < steps; step += 1) {
        lay([curve[step], curve[step + 1], [curve[step + 1][0], size.top], [curve[step][0], size.top]]);
      }
      from = right;
    }
    lay([[from, size.bottom], [size.right, size.bottom], [size.right, size.top], [from, size.top]]);
  }
  for (const arch of arches) {
    const left = arch.middle - arch.width / 2;
    const right = arch.middle + arch.width / 2;
    const line = [[left, size.bottom]].concat(archCurve(arch, steps), [[right, size.bottom]]);
    for (let step = 0; step < line.length - 1; step += 1) {
      const here = line[step];
      const next = line[step + 1];
      builder.panel([place(here[0], here[1], 0), place(here[0], here[1], thick), place(next[0], next[1], thick), place(next[0], next[1], 0)], looks.reveal, [0.9, 0.6, 0.6, 0.9]);
    }
  }
}

// A block of stone that stands out of a wall by `out`, chamfered on its rim.
export function addBlock(builder, place, corners, out, look, shade) {
  const heart = [0, 1].map(function mean(axis) {
    return corners.reduce(function add(total, corner) { return total + corner[axis]; }, 0) / corners.length;
  });
  const rim = corners.map(function outerRim(corner) { return place(corner[0], corner[1], -0.002); });
  const face = corners.map(function innerRim(corner) {
    const offX = corner[0] - heart[0];
    const offY = corner[1] - heart[1];
    const length = Math.max(0.01, Math.hypot(offX, offY));
    return place(corner[0] - offX / length * 0.05, corner[1] - offY / length * 0.05, -out);
  });
  builder.panel(face, look, face.map(function alike() { return shade; }), heart[0] * 0.17 + heart[1] * 0.23);
  for (let index = 0; index < corners.length; index += 1) {
    const next = (index + 1) % corners.length;
    builder.panel([rim[index], rim[next], face[next], face[index]], look, [shade * 0.7, shade * 0.7, shade * 1.05, shade * 1.05]);
  }
}

// The ring of wedge stones round an arch.
export function addArchStones(builder, place, arch, wide, count, out, look, random) {
  const inner = archCurve(arch, count);
  const outer = archCurve({ middle: arch.middle, width: arch.width + wide * 2, spring: arch.spring, crown: arch.crown + wide }, count);
  for (let stone = 0; stone < count; stone += 1) {
    // They hardly touch: the gap is the joint.
    const corners = [inner[stone], inner[stone + 1], outer[stone + 1], outer[stone]];
    addBlock(builder, place, corners, out + random() * 0.04, look, 0.8 + random() * 0.4);
  }
}

// Courses of blocks up a pier.
function addCourses(builder, place, left, right, bottom, top, look, random) {
  const rows = Math.round((top - bottom) / 0.52);
  const high = (top - bottom) / rows;
  for (let row = 0; row < rows; row += 1) {
    const low = bottom + row * high;
    const cuts = [left, right];
    if (right - left > 0.8) {
      cuts.splice(1, 0, left + (right - left) * (0.36 + 0.28 * (row % 2)));
    }
    for (let part = 0; part < cuts.length - 1; part += 1) {
      addBlock(builder, place, [[cuts[part] + 0.015, low + 0.015], [cuts[part + 1] - 0.015, low + 0.015], [cuts[part + 1] - 0.015, low + high - 0.015], [cuts[part] + 0.015, low + high - 0.015]], 0.06 + random() * 0.05, look, 0.75 + random() * 0.5);
    }
  }
}

// The front and the west side, with everything on them.
function addWalls(builder, random, level) {
  // A place on the front, and one on the west side as seen from out there.
  function onFront(along, up, back) {
    return [along, up, -back];
  }
  function onSide(along, up, back) {
    return [back, up, along - ARCADE.depth];
  }
  const steps = [6, 10, 14][level];
  const looks = { outside: LOOK.darkAshlar, inside: INNER, reveal: LOOK.darkAshlar };
  addArchedWall(builder, onFront, { left: 0, right: ARCADE.width, bottom: -1.4, top: WALL_TOP }, FRONT_ARCHES, THICK, looks, steps);
  const side = SIDE_ARCHES.map(function turn(arch) { return Object.assign({}, arch, { middle: ARCADE.depth - arch.middle }); }).reverse();
  addArchedWall(builder, onSide, { left: 0, right: ARCADE.depth, bottom: -1.4, top: WALL_TOP }, side, THICK, looks, steps);
  // A ledge along the top, where the bank begins.
  builder.beam([-0.1, WALL_TOP, -0.2], [ARCADE.width + 0.4, WALL_TOP, -0.2], 0.62, LOOK.darkAshlar);
  builder.beam([0.2, WALL_TOP, 0.1], [0.2, WALL_TOP, -ARCADE.depth - 0.4], 0.62, LOOK.darkAshlar);
  // The boards over the second side arch: they lean every which way.
  const boarded = side[0];
  for (let board = 0; board < 8; board += 1) {
    const from = boarded.middle - boarded.width / 2 + (board / 8) * boarded.width + 0.03;
    const top = 2.5 + 0.8 * Math.sin(((board + 0.5) / 8) * Math.PI) + random() * 0.2;
    const lean = (random() - 0.5) * 0.2;
    builder.panel([onSide(from, -0.3, 0.24 + 0.05 * (board % 2)), onSide(from + 0.33, -0.3, 0.24 + 0.05 * (board % 2)), onSide(from + 0.33 + lean, top, 0.24 + 0.05 * (board % 2)), onSide(from + lean, top, 0.24 + 0.05 * (board % 2))], LOOK.plank, [0.5, 0.5, 0.8, 0.8], board * 0.13);
  }
  // An iron bar across each front arch, and the frame of the glass that was.
  for (const arch of FRONT_ARCHES) {
    const left = arch.middle - arch.width / 2;
    const right = arch.middle + arch.width / 2;
    builder.beam([left, arch.spring, -0.32], [right, arch.spring, -0.32], 0.11, LOOK.cable);
    if (level > 0) {
      const curve = archCurve({ middle: arch.middle, width: arch.width - 0.12, spring: arch.spring, crown: arch.crown - 0.06 }, steps);
      builder.tube(curve.map(function lay(spot) { return [spot[0], spot[1], -0.32]; }), curve.map(function thin() { return 0.05; }), 4, LOOK.cable);
    }
  }
  // The shop's sign, blue black, its letters long gone.
  builder.box(8.2, 0.74, 0.16, 5.3, 4.44, 0.1, LOOK.signBlack);
  if (level === 0) {
    return;
  }
  for (const arch of FRONT_ARCHES) {
    addArchStones(builder, onFront, arch, 0.5, level * 5 + 1, 0.07, LOOK.darkAshlar, random);
  }
  for (const arch of side) {
    addArchStones(builder, onSide, arch, 0.42, level * 4 + 1, 0.07, LOOK.darkAshlar, random);
  }
  for (const pier of [[0, 1.2], [4.7, 5.65], [9.35, 11.1], [16.4, 17.6]]) {
    addCourses(builder, onFront, pier[0], pier[1], -0.2, 2.42, LOOK.darkAshlar, random);
  }
  for (const pier of [[0, 2.3], [5.15, 6.85], [9.75, 11]]) {
    addCourses(builder, onSide, pier[0], pier[1], -0.2, 2.28, LOOK.darkAshlar, random);
  }
  // The shutter of the second shop: dark slats, some hanging.
  for (let slat = 0; slat < 11; slat += 1) {
    const low = 0.1 + slat * 0.27;
    const sag = 0.05 * Math.sin(slat * 5);
    builder.panel([[11.4, low, 0.05], [16.1, low + sag, 0.05], [16.1, low + sag + 0.25, 0.015], [11.4, low + 0.25, 0.015]], LOOK.gloom, [0.7, 0.7, 1.4, 1.4], slat * 0.2);
  }
  addBlock(builder, onFront, [[11.1, 3.05], [16.4, 3.05], [16.4, 3.4], [11.1, 3.4]], 0.14, LOOK.darkAshlar, 1.1);
}

// The halls: floors, walls, ceilings with beams, and what was left in them.
function addHalls(builder, random, level) {
  const { first, second } = HALLS;
  for (const hall of [first, second]) {
    const [left, right, back, front] = hall;
    builder.panel([[left - 0.7, 0, front + 0.72], [right, 0, front + 0.72], [right, 0, back], [left - 0.7, 0, back]], FLOOR, [0.9, 0.7, 0.45, 0.5]);
    builder.panel([[left, CEILING, back], [right, CEILING, back], [right, CEILING, front], [left, CEILING, front]], INNER, [0.34, 0.34, 0.6, 0.6]);
    builder.panel([[left, 0, back], [right, 0, back], [right, CEILING, back], [left, CEILING, back]], INNER, [0.5, 0.5, 0.36, 0.36]);
  }
  // Between the halls stands a wall with a doorway, z -7.3 to -4.2.
  for (const face of [first[1], second[0]]) {
    const isFirst = face === first[1];
    for (const part of [[-0.7, -4.2, 0, CEILING], [-4.2, -7.3, 2.9, CEILING], [-7.3, first[2], 0, CEILING]]) {
      let corners = [[face, part[2], part[0]], [face, part[2], part[1]], [face, part[3], part[1]], [face, part[3], part[0]]];
      if (isFirst) {
        builder.panel(corners, INNER, [0.8, 0.6, 0.4, 0.55]);
      } else {
        corners = corners.reverse();
        builder.panel(corners, INNER, [0.4, 0.3, 0.3, 0.4]);
      }
    }
  }
  builder.panel([[first[1], 2.9, -4.2], [first[1], 2.9, -7.3], [second[0], 2.9, -7.3], [second[0], 2.9, -4.2]], INNER);
  builder.panel([[first[1], 0, -4.2], [second[0], 0, -4.2], [second[0], 0, -7.3], [first[1], 0, -7.3]], FLOOR);
  builder.panel([[second[1], 0, second[3]], [second[1], 0, second[2]], [second[1], CEILING, second[2]], [second[1], CEILING, second[3]]], INNER, [0.3, 0.3, 0.2, 0.2]);
  builder.panel([[second[1], 0, second[3]], [second[0], 0, second[3]], [second[0], CEILING, second[3]], [second[1], CEILING, second[3]]], INNER, [0.3, 0.3, 0.2, 0.2]);
  if (level === 0) {
    return;
  }
  for (const beamZ of [-3.2, -5.9, -8.6]) {
    builder.beam([first[0], CEILING - 0.16, beamZ], [first[1], CEILING - 0.16, beamZ], 0.34, LOOK.timber);
  }
  // A pillar, the counter, crates and a rusty generator on skids.
  builder.box(0.62, CEILING, 0.62, 5.2, 0, -5.9, LOOK.darkAshlar);
  builder.box(0.86, 0.3, 0.86, 5.2, CEILING - 0.46, -5.9, LOOK.darkAshlar);
  builder.box(4.2, 1.05, 0.7, 3.2, 0, -8.9, LOOK.darkPlank);
  builder.box(4.4, 0.08, 0.86, 3.2, 1.05, -8.9, LOOK.timber);
  for (const crate of [[9.4, -9.7, 1.1, 0.2], [8.2, -9.9, 0.8, -0.3], [9.5, -9.6, 0.7, 0.5, 1.1], [16, -9.6, 1.2, 0.1], [15.9, -8.2, 0.8, 0.6]]) {
    let foot = 0;
    if (crate[4] !== undefined) {
      foot = crate[4];
    }
    builder.box(crate[2], crate[2] * 0.9, crate[2], crate[0], foot, crate[1], LOOK.darkPlank, crate[3]);
  }
  builder.box(1.8, 1, 0.9, 8.7, 0.18, -3.1, LOOK.rustGreen, 0.2);
  builder.box(1.9, 0.18, 1, 8.7, 0, -3.1, LOOK.gloom, 0.2);
  builder.tube([[9.2, 1.1, -3.1], [9.2, 1.7, -3.1], [9.5, 1.9, -3.2]], [0.06, 0.06, 0.06], 6, LOOK.redIron);
  // Dirt and stones blown in through the arches, bits of ceiling further back.
  for (let stone = 0; stone < level * 18; stone += 1) {
    const spotX = 1.2 + random() * 8.6;
    const spotZ = -0.3 - random() * random() * 9;
    builder.rock(spotX, -0.03, spotZ, 0.08 + random() * random() * 0.34, random() * 6, LOOK.rubble);
  }
  for (let plank = 0; plank < 7; plank += 1) {
    const spotX = 1.6 + random() * 8;
    const spotZ = -2 - random() * 7;
    builder.beam([spotX, 0.06 + random() * 0.05, spotZ], [spotX + (random() - 0.5) * 2.6, 0.08 + random() * 0.5, spotZ + (random() - 0.5) * 2.6], 0.1, LOOK.timber);
  }
}

// The paved strip before the arches, with its kerb, and the rubble on the bank.
function addSurroundings(builder, random, level) {
  const left = -1.6;
  const right = ARCADE.width + 0.8;
  builder.panel([[left, -0.03, 2.7], [right, -0.03, 2.7], [right, -0.01, 0.02], [left, -0.01, 0.02]], LOOK.cobbles, [0.85, 0.85, 0.7, 0.7]);
  const kerbs = Math.round((right - left) / 1.2);
  for (let kerb = 0; kerb < kerbs && level > 0; kerb += 1) {
    const from = left + (kerb / kerbs) * (right - left);
    builder.box((right - left) / kerbs - 0.03, 0.55, 0.26, from + 0.6, -0.52 + 0.02 * Math.sin(kerb * 9), 2.8, LOOK.warmStone, 0.02 * Math.sin(kerb * 4));
  }
  if (level === 0) {
    builder.panel([[left, -0.6, 2.72], [right, -0.6, 2.72], [right, -0.03, 2.72], [left, -0.03, 2.72]], LOOK.warmStone);
    return;
  }
  // Broken masonry over the second shop and down the slope beside it.
  builder.moveTo(0, 0, 0);
  for (let stone = 0; stone < level * 95; stone += 1) {
    const alongX = 9 + random() * 17;
    let alongZ = -1.4 - random() * 5;
    if (alongX > 18) {
      // Thickest where the building ends.
      alongZ = -3 + random() * (4 + (alongX - 18) * 1.4);
    }
    const [pointX, pointZ] = arcadeToWorld(alongX, alongZ);
    const top = bankSurface(pointX, pointZ);
    if (top === null || top < landHeight(pointX, pointZ) - 0.1) {
      continue;
    }
    const size = 0.14 + random() * random() * 0.72;
    if (stone % 4 === 0) {
      builder.box(size * 2.2, size, size * 1.3, pointX, top - size * 0.3, pointZ, LOOK.rockRubble, random() * 6);
    } else {
      builder.rock(pointX, top - size * 0.35, pointZ, size, random() * 6, LOOK.rockRubble);
    }
  }
  const [wallX, wallZ] = arcadeToWorld(7.4, -4.6);
  addPaleWall(builder, wallX, bankSurface(wallX, wallZ) - 0.4, wallZ, ARCADE.turn + 0.2, [[-3.6, 0.5], [-2.7, 1.7], [-1.9, 1.5], [-1.2, 3], [-0.2, 3.3], [0.5, 2.1], [1.6, 1.8], [2.6, 0.9], [3.8, 0.4]], 0.95, level);
  addBankStones(builder, random, level);
  for (const flower of [[21, 1], [23, 3.4], [20, -1.4]]) {
    const [pointX, pointZ] = arcadeToWorld(flower[0], flower[1]);
    addLoosestrife(builder, random, function topOf(placeX, placeZ) {
      const top = bankSurface(placeX, placeZ);
      if (top === null) {
        return -9;
      }
      return Math.max(top, 0.8);
    }, pointX, pointZ, 8);
  }
}

// What came down with the houses that stood here: mossy lumps and blocks in the
// grass of the bank, on the side of the lake too, thicker toward its foot.
function addBankStones(builder, random, level) {
  builder.moveTo(0, 0, 0);
  for (let stone = 0; stone < level * 62; stone += 1) {
    const alongX = -4 + random() * 34;
    const alongZ = -8 - Math.pow(random(), 0.6) * 20;
    const [pointX, pointZ] = arcadeToWorld(alongX, alongZ);
    const top = bankSurface(pointX, pointZ);
    const heap = fractalNoise(pointX * 0.19 + 8, pointZ * 0.19 + 3, SEED + 227, 2);
    if (top === null || top < landHeight(pointX, pointZ) - 0.1 || heap < 0.4 + random() * 0.2) {
      continue;
    }
    const size = 0.24 + random() * random() * 1.05;
    if (stone % 5 === 0) {
      builder.box(size * 1.9, size * 0.8, size * 1.2, pointX, top - size * 0.35, pointZ, LOOK.rockRubble, random() * 6);
    } else {
      builder.rock(pointX, top - size * 0.35, pointZ, size, random() * 6, LOOK.boulder);
    }
  }
}

// Builds it. `level` is 0 (plain) to 2 (everything).
export function addArcade(builder, random, level) {
  builder.moveTo(ARCADE.x, ARCADE.floor, ARCADE.z, ARCADE.turn);
  addWalls(builder, random, level);
  addHalls(builder, random, level);
  addSurroundings(builder, random, level);
}

// The patches of the bank over it for makeFineLand (edz-around-ground.js), in
// cells of about `cell` metres.
export function bankPatches(cell) {
  return BANK_PATCHES.map(function patchOf([left, right, back, front]) {
    const columns = Math.max(2, Math.round((right - left) / cell));
    const rows = Math.max(2, Math.round((front - back) / cell));
    return {
      columns, rows,
      placeAt(column, row) {
        return arcadeToWorld(left + (column / columns) * (right - left), back + (row / rows) * (front - back));
      },
    };
  });
}

// How the bank is tinted: dry grass, bare earth where it is trodden.
export function bankTint(pointX, pointZ) {
  const drift = 0.6 + 0.4 * fractalNoise(pointX * 0.09 + 50, pointZ * 0.09 + 50, SEED + 221, 3);
  const dry = fractalNoise(pointX * 0.06 + 90, pointZ * 0.06, SEED + 223, 2);
  const tint = [drift * (1.5 + dry * 0.7), drift * (1.16 + dry * 0.35), drift * 0.96];
  // Earth shows where it has slipped, in patches.
  const bare = smoothStep(0.54, 0.7, fractalNoise(pointX * 0.17 + 20, pointZ * 0.17 + 60, SEED + 225, 3)) * 0.75;
  for (let index = 0; index < 3; index += 1) {
    tint[index] = tint[index] + ([1.9, 1.16, 0.98][index] * drift - tint[index]) * bare;
  }
  return tint;
}

// Where ivy hangs over the front's edge: { x, y, z, turn } for each of `count`
// clumps, given a random number maker.
export function arcadeIvyPlaces(random, count) {
  const places = [];
  for (let index = 0; index < count; index += 1) {
    const isSide = index % 4 === 3;
    let alongX = random() * (ARCADE.width + 0.6);
    let hang = random() * random() * 1.5;
    if (alongX > 10.2) {
      // The second shop is all but hidden.
      hang = random() * 4.6;
    } else if (random() < 0.24) {
      // Runners between the arches.
      alongX = [0.5, 5.2, 10][index % 3] + (random() - 0.5) * 0.7;
      hang = random() * 4.4;
    }
    let alongZ = 0.22 + random() * 0.12;
    let turn = ARCADE.turn;
    if (isSide) {
      alongZ = -random() * ARCADE.depth;
      alongX = -0.2 - random() * 0.12;
      hang = random() * random() * 2.8;
      turn = turn - Math.PI / 2;
    }
    const [pointX, pointZ] = arcadeToWorld(alongX, alongZ);
    places.push({ x: pointX, y: ARCADE.floor + WALL_TOP + 0.35 - hang, z: pointZ, turn });
  }
  return places;
}

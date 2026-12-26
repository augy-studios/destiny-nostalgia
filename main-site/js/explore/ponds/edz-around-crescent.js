// Explore: the curved row of houses on the square of The Outskirts. It begins in
// the north with a plastered corner house that stands in the sun, runs round to
// the west behind curtains of ivy, and ends torn open: floors that stop in the
// air under a scrap of mossy roof.
//
// Everything stands in a frame whose middle is the fountain, so a place is an
// angle and a distance (see squarePlace in edz-around-square.js).

import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";
import { LOOK, SURFACE } from "./edz-around-look.js";
import { addBand, addChimney, addDormer, addWall, heightOfStorey, makeWall } from "./edz-around-houses.js";
import { SEED, SQUARE, TERRACE } from "./edz-around-plan.js";

const PIECES = 5;
const WALL_TOP = heightOfStorey(TERRACE.storeys + 1);
const CORNER_TINT = [0.72, 0.61, 0.5];
const ROW_TINT = [0.52, 0.49, 0.41];

// A place in the frame, from an angle, a distance and a height.
function at(angle, away, up) {
  return [Math.sin(angle) * away, up, Math.cos(angle) * away];
}

// The four corners of a house between two angles, seen from the square: front
// left, front right, back right, back left.
function footprint(start, end) {
  const { inner, outer } = TERRACE;
  return [[end, inner], [start, inner], [start, outer], [end, outer]].map(function place(corner) {
    return [Math.sin(corner[0]) * corner[1], Math.cos(corner[0]) * corner[1]];
  });
}

// Small blocks under the eaves along a wall.
function addBrackets(builder, wall, bottom, gap) {
  const count = Math.max(2, Math.round(wall.length / gap));
  for (let index = 0; index <= count; index += 1) {
    const middle = (index / count) * wall.length;
    addBand(builder, wall, Math.max(0, middle - 0.09), Math.min(wall.length, middle + 0.09), bottom, 0.3, 0.27, LOOK.ledge);
  }
}

// The corner house: a flat plastered front, square stones up its edges and a
// drainpipe.
function addCornerHouse(builder, random, detail) {
  const corners = footprint(TERRACE.from, TERRACE.cornerTo);
  const plan = { storeys: TERRACE.storeys, wallTop: WALL_TOP, tint: CORNER_TINT, blueFrom: 99, ruin: 0.42, roof: "mansard", detail, groundCell: "ashlar", holes: [], hasPlainWindows: true };
  for (const side of [0, 1, 2]) {
    const wall = makeWall(corners[side], corners[side + 1]);
    let sidePlan = Object.assign({}, plan, { wallNumber: side });
    if (side === 2) {
      sidePlan = Object.assign(sidePlan, { detail: Math.min(1, detail) });
    }
    addWall(builder, wall, sidePlan, random);
    if (detail === 0 || side === 2) {
      continue;
    }
    addBrackets(builder, wall, WALL_TOP - 0.72, 0.62);
    for (let row = 0; row < 17; row += 1) {
      const wide = 0.34 + 0.2 * (row % 2);
      const bottom = 3.6 + row * 0.44;
      addBand(builder, wall, 0, wide, bottom, 0.4, 0.05, LOOK.warmStone, false);
      addBand(builder, wall, wall.length - wide, wall.length, bottom, 0.4, 0.05, LOOK.warmStone, false);
    }
    builder.tube([wall.at(wall.length * 0.68, 0.2, 0.16), wall.at(wall.length * 0.68, WALL_TOP - 0.6, 0.16)], [0.07, 0.07], 6, LOOK.dark);
  }
}

// The houses between the corner and the torn end. The first has lost the front
// of its rooms: they lie open over a ledge.
function addRow(builder, random, detail) {
  const step = (TERRACE.tornFrom - TERRACE.cornerTo) / PIECES;
  for (let piece = 0; piece < PIECES; piece += 1) {
    const start = TERRACE.cornerTo + piece * step;
    const corners = footprint(start, start + step);
    const plan = {
      storeys: TERRACE.storeys, wallTop: WALL_TOP, tint: ROW_TINT, blueFrom: 99, ruin: 0.75, roof: "mansard", detail, groundCell: "arcade", holes: [], hasPlainWindows: true,
    };
    if (piece === 0) {
      plan.holes = [{ wall: 0, share: 0, wide: 2, storey: 1, high: 2 }];
    } else if (piece === 3) {
      plan.holes = [{ wall: 0, share: 0.5, wide: 1, storey: 2, high: 1 }];
    }
    const front = makeWall(corners[0], corners[1]);
    addWall(builder, front, Object.assign({}, plan, { wallNumber: 0 }), random);
    addWall(builder, makeWall(corners[2], corners[3]), Object.assign({}, plan, { wallNumber: 2, detail: Math.min(1, detail), groundCell: "ashlar" }), random);
    if (detail === 0) {
      continue;
    }
    // Brick piers between the arches.
    for (const share of [0, 0.5]) {
      addBand(builder, front, front.length * share - 0.02, front.length * share + 0.42, -0.2, 2.96, 0.2, LOOK.brick, false);
    }
    addBand(builder, front, 0, front.length, 2.74, 0.42, 0.13, LOOK.brick);
    if (detail > 1) {
      addBrackets(builder, front, WALL_TOP - 0.72, 0.72);
    }
  }
}

// Two party walls stand far over the roof like blades, their backs sloping down.
function addBlades(builder) {
  for (const angle of [4.03, 4.28]) {
    const half = 0.5 / TERRACE.inner;
    const outline = [[28.4, WALL_TOP + 0.6], [36.2, WALL_TOP + 0.6], [35.9, WALL_TOP + 4.2], [31.4, WALL_TOP + 6.4], [28.9, WALL_TOP + 8.2], [28.4, WALL_TOP + 8.1]];
    const right = outline.map(function lay(place) { return at(angle - half, place[0], place[1]); });
    const left = outline.map(function lay(place) { return at(angle + half, place[0], place[1]); });
    builder.panel(right, LOOK.brick, [0.8, 0.8, 1, 1.1, 1.1, 1]);
    builder.panel(left.slice().reverse(), LOOK.paleWall, [0.7, 0.7, 0.75, 0.72, 0.6, 0.6]);
    for (let index = 0; index < outline.length; index += 1) {
      const next = (index + 1) % outline.length;
      let look = LOOK.warmStone;
      if (index === 2 || index === 3) {
        look = LOOK.mossRoofing;
      }
      builder.panel([right[index], left[index], left[next], right[next]].reverse(), look);
    }
  }
}

// The rusty mansard over the whole row, one curved sheet that sags between the
// walls, and its gable at the corner house.
function addRoof(builder, detail) {
  const { from, tornFrom, inner, outer } = TERRACE;
  const profile = [[inner - 0.4, 0], [inner + 0.2, 0.95], [inner + 0.95, 2.6], [inner + 1.2, 2.82], [(inner + outer) / 2, 3.9], [outer - 1.2, 2.75], [outer - 1, 2.55], [outer + 0.34, 0]];
  let columns = 34;
  if (detail === 0) {
    columns = 12;
  }
  builder.sheet(columns, profile.length - 1, function placeAt(column, row) {
    const angle = tornFrom + (column / columns) * (from - tornFrom);
    let sag = 0.5 * fractalNoise(column * 0.55, row * 0.3, SEED + 131, 2) * Math.min(1, row) * Math.min(1, 7 - row);
    if (angle < TERRACE.cornerTo) {
      sag = sag * 0.3;
    }
    return at(angle, profile[row][0], WALL_TOP + profile[row][1] - sag);
  }, function lookAt(column, row) {
    const along = (column / columns) * (from - tornFrom) * inner;
    const up = [0, 1.1, 2.9, 3.2, 6.8, 10.4, 10.7, 13.6][row];
    return { spot: [along / LOOK.rust.tile, up / LOOK.rust.tile], shade: 0.74 + 0.5 * fractalNoise(column * 0.5, row * 0.6, SEED + 133, 2) };
  }, LOOK.terraceRoof);
  const rim = profile.map(function lift(place) { return at(from, place[0], WALL_TOP + place[1]); });
  builder.panel(rim, LOOK.brick);
  if (detail === 0) {
    return;
  }
  // Dormers, more of them on the corner house.
  const spots = [[3.41, 1], [3.51, 1], [3.61, 1], [3.76, 0.8], [3.92, 0.8], [4.14, 0.8], [4.4, 0.8], [4.58, 0.8]];
  for (const spot of spots) {
    const wall = makeWall([Math.sin(spot[0] + 0.05) * inner, Math.cos(spot[0] + 0.05) * inner], [Math.sin(spot[0] - 0.05) * inner, Math.cos(spot[0] - 0.05) * inner]);
    addDormer(builder, wall, wall.length / 2, WALL_TOP + 0.55, LOOK.terraceRoof);
  }
}

// The end that fell: half a front, floors that stop in the air, the wall of the
// neighbour with its old plaster, and a tongue of roof hanging out over nothing.
// Places for the leaves that hang from the scrap of roof over the torn end:
// { x, y, z, turn } for `count` clumps, most of them along its edges.
export function tornRoofPlaces(random, count) {
  const { tornFrom, to, inner } = TERRACE;
  const places = [];
  for (let index = 0; index < count; index += 1) {
    const share = Math.pow(random(), 0.7);
    let row = random() * 5;
    if (index % 3 > 0) {
      row = random() * 0.5;
    }
    const angle = tornFrom - 0.01 + share * (to + 0.05 - tornFrom);
    const up = WALL_TOP + 0.25 + 1.5 * Math.sin(Math.min(1, row / 3.4) * 1.5) - 1.7 * share * share - random() * 0.9;
    const place = at(angle, inner - 0.8 + row * 1.5, up);
    places.push({ x: SQUARE.x + place[0], y: TERRACE.base + place[1], z: SQUARE.z + place[2], turn: angle + Math.PI });
  }
  return places;
}

function addTornEnd(builder, random, detail) {
  const { tornFrom, to, inner, outer, storeys } = TERRACE;
  const breakAt = 4.83;
  const corners = footprint(tornFrom, breakAt);
  const plan = { storeys, wallTop: WALL_TOP, tint: [0.64, 0.56, 0.45], blueFrom: 99, ruin: 0.6, roof: "torn", detail, groundCell: "arcade", holes: [], hasPlainWindows: true };
  addWall(builder, makeWall(corners[0], corners[1]), Object.assign({}, plan, { wallNumber: 0 }), random);
  const back = footprint(tornFrom, 4.79);
  addWall(builder, makeWall(back[2], back[3]), Object.assign({}, plan, { wallNumber: 2, detail: Math.min(1, detail) }), random);
  // The neighbour's wall, room over room, with what is left of their paint.
  const paints = [[0.62, 0.42, 0.32], [0.8, 0.72, 0.54], [0.56, 0.62, 0.56], [0.86, 0.74, 0.6]];
  for (let storey = 0; storey <= storeys; storey += 1) {
    const bottom = heightOfStorey(storey);
    const top = heightOfStorey(storey + 1);
    const look = { surface: SURFACE.concrete, tile: 5, colour: paints[storey] };
    builder.panel([at(tornFrom + 0.004, outer - 0.3, bottom), at(tornFrom + 0.004, inner + 0.3, bottom), at(tornFrom + 0.004, inner + 0.3, top), at(tornFrom + 0.004, outer - 0.3, top)], look, [0.7, 0.8, 1, 0.8], storey * 0.3);
    if (storey === 0) {
      continue;
    }
    // A floor slab with a ragged edge, thick enough to show its joists.
    const steps = 7;
    const ends = [];
    for (let step = 0; step <= steps; step += 1) {
      ends.push(Math.min(to, breakAt + 0.012 + (0.02 + 0.055 * random()) * (1.2 - storey * 0.16) - 0.05 * smoothStep(0.5, 1, step / steps)));
    }
    for (let step = 0; step < steps; step += 1) {
      const near = inner + 0.15 + (step / steps) * (outer - inner - 0.4);
      const far = inner + 0.15 + ((step + 1) / steps) * (outer - inner - 0.4);
      const upper = [at(tornFrom, near, bottom + 0.02), at(tornFrom, far, bottom + 0.02), at(ends[step + 1], far, bottom - 0.03), at(ends[step], near, bottom - 0.03)];
      const under = upper.map(function lower(place) { return [place[0], place[1] - 0.3, place[2]]; });
      builder.panel(upper, LOOK.plank, [0.4, 0.4, 0.7, 0.7]);
      builder.panel(under.slice().reverse(), LOOK.gloom);
      builder.panel([under[3], under[2], upper[2], upper[3]], LOOK.timber);
      if (detail > 0) {
        const reach = ends[step] + 0.01 + random() * 0.03;
        builder.beam(at(tornFrom, near + 0.3, bottom - 0.2), at(reach, near + 0.3, bottom - 0.24 - random() * 0.2), 0.17, LOOK.timber);
      }
    }
    // What still stands of the front past the break: a jamb and a bit of wall.
    const jamb = 0.5 + random() * 1.2;
    builder.panel([at(breakAt + jamb / inner, inner, bottom - 0.4), at(breakAt, inner, bottom - 0.4), at(breakAt, inner, top - 0.5), at(breakAt + jamb / inner * 0.5, inner, bottom + 1.1)], LOOK.brick);
    builder.panel([at(breakAt, inner + 0.42, bottom - 0.4), at(breakAt, inner, bottom - 0.4), at(breakAt, inner, top), at(breakAt, inner + 0.42, top)], LOOK.brick);
  }
  // The scrap of roof: planks and moss four metres out, tipping down.
  const columns = 8;
  builder.sheet(columns, 5, function placeAt(column, row) {
    const share = 1 - column / columns;
    const ragged = 0.05 * fractalNoise(row * 1.7, 4, SEED + 135, 2);
    const angle = tornFrom - 0.01 + share * (to + 0.03 - tornFrom + ragged);
    const away = inner - 0.7 + row * 1.5;
    const droop = 1.7 * share * share + 0.35 * fractalNoise(column * 0.9, row * 0.9, SEED + 137, 2);
    return at(angle, away, WALL_TOP + 0.3 + 1.5 * Math.sin(Math.min(1, row / 3.4) * 1.5) - droop);
  }, function lookAt(column, row) {
    return { spot: [column * 0.16, row * 0.2], shade: 0.7 + 0.5 * fractalNoise(column, row, SEED + 139, 2) };
  }, LOOK.mossRoofing);
  for (let beam = 0; beam < 6 && detail > 0; beam += 1) {
    const away = inner - 0.3 + beam * 1.3;
    builder.beam(at(tornFrom, away, WALL_TOP + 0.15), at(to - 0.06 + random() * 0.1, away, WALL_TOP - 0.9 - random() * 0.7), 0.17, LOOK.timber);
  }
  if (detail === 0) {
    return;
  }
  // Bricks and beams at its foot.
  for (let index = 0; index < 34; index += 1) {
    const place = at(4.8 + random() * 0.2, inner - 1.4 + random() * 9, 0);
    const size = 0.16 + random() * random() * 0.6;
    if (index % 3 === 0) {
      builder.box(size * 2, size * 0.8, size, place[0], 0.05 * index % 0.6, place[2], LOOK.brick, random() * 6);
    } else {
      builder.rock(place[0], -0.1 + 0.6 * random(), place[2], size, random() * 6, LOOK.rubble);
    }
  }
  for (let index = 0; index < 6; index += 1) {
    const from = at(4.78 + random() * 0.12, inner + 1 + random() * 6, 0.3 + random() * 2.4);
    const end = at(4.88 + random() * 0.14, inner - 1.6 + random() * 8, 0.1);
    builder.beam(from, end, 0.18, LOOK.timber);
  }
}

// What hangs on the front and stands before it: two tall signs, a street lamp's
// arm, a rusty planter by the brick arches, and two bare trunks that have fallen
// against the corner house.
function addTrimmings(builder, random, detail) {
  const { inner } = TERRACE;
  for (const [angle, bottom] of [[4.5, 4.4], [4.12, 4]]) {
    builder.beam(at(angle, inner, bottom + 0.6), at(angle, inner - 1, bottom + 0.6), 0.08, LOOK.dark);
    builder.beam(at(angle, inner, bottom + 3.8), at(angle, inner - 1, bottom + 3.8), 0.08, LOOK.dark);
    for (let part = 0; part < 6; part += 1) {
      const look = [LOOK.signRed, LOOK.signWhite][part % 2];
      const low = bottom + part * 0.75;
      const half = 0.05 / inner;
      const frontal = [at(angle - half, inner - 0.98, low), at(angle - half, inner - 0.3, low), at(angle - half, inner - 0.3, low + 0.75), at(angle - half, inner - 0.98, low + 0.75)];
      const backward = [at(angle + half, inner - 0.3, low), at(angle + half, inner - 0.98, low), at(angle + half, inner - 0.98, low + 0.75), at(angle + half, inner - 0.3, low + 0.75)];
      builder.panel(frontal, look, [0.85, 0.85, 1, 1]);
      builder.panel(backward, look, [0.85, 0.85, 1, 1]);
      builder.panel([backward[1], frontal[0], frontal[3], backward[2]], look);
    }
  }
  if (detail === 0) {
    return;
  }
  // The planter, a steel trough with a folded rim.
  const [planterX, , planterZ] = at(4.6, inner - 1.5, 0);
  builder.box(3.2, 0.85, 1, planterX, 0, planterZ, LOOK.signRed, 4.6 + Math.PI);
  builder.box(3.4, 0.14, 1.2, planterX, 0.8, planterZ, LOOK.rustRed, 4.6 + Math.PI);
  builder.box(3, 0.06, 0.8, planterX, 0.92, planterZ, LOOK.mossRoofing, 4.6 + Math.PI);
  for (const trunk of [[3.72, 24.6, 3.62, 27.1, 14], [3.8, 23.8, 3.88, 27.3, 15.5]]) {
    const foot = at(trunk[0], trunk[1], -0.4);
    const top = at(trunk[2], trunk[3], trunk[4]);
    const middle = [(foot[0] + top[0]) / 2 + 0.25, trunk[4] * 0.52, (foot[2] + top[2]) / 2];
    builder.tube([foot, middle, top], [0.24, 0.17, 0.05], 7, LOOK.bark);
    for (let twig = 0; twig < 5; twig += 1) {
      const share = 0.5 + twig * 0.09;
      const from = [0, 1, 2].map(function mix(axis) { return foot[axis] + (top[axis] - foot[axis]) * share; });
      builder.tube([from, [from[0] + (random() - 0.5) * 1.6, from[1] + 0.7, from[2] + (random() - 0.5) * 1.6]], [0.05, 0.015], 4, LOOK.bark);
    }
  }
  for (const [angle, width] of [[3.46, 3], [3.86, 2.6], [4.62, 2.6]]) {
    const [pointX, , pointZ] = at(angle, inner + 5, 0);
    addChimney(builder, pointX, WALL_TOP + 2.9, pointZ, width, 1.9, angle - Math.PI / 2, random, detail);
  }
}

// Builds the whole row. `level` is 0 (plain) to 2 (everything).
export async function addCrescent(builder, random, level, breathe) {
  const base = TERRACE.base;
  builder.moveTo(SQUARE.x, base, SQUARE.z);
  addRoof(builder, level);
  addBlades(builder);
  addRow(builder, random, level);
  await breathe();
  addCornerHouse(builder, random, level);
  addTornEnd(builder, random, level);
  addTrimmings(builder, random, level);
  if (level > 0) {
    // The arcade's floor: a low kerb along the whole front.
    const steps = 20;
    for (let step = 0; step < steps; step += 1) {
      const start = TERRACE.from + (step / steps) * (TERRACE.to - TERRACE.from);
      const end = TERRACE.from + ((step + 1) / steps) * (TERRACE.to - TERRACE.from);
      builder.panel([at(end, 25.6, 0.12), at(start, 25.6, 0.12), at(start, 27.7, 0.16), at(end, 27.7, 0.16)], LOOK.cobbles, null, step * 0.2);
      builder.panel([at(end, 25.6, -0.5), at(start, 25.6, -0.5), at(start, 25.6, 0.12), at(end, 25.6, 0.12)], LOOK.warmStone);
    }
  }
}

// A place on the row's roof for what grows there: `share` runs along it and
// `back` from its eaves (0) to its ridge (1).
export function terraceRoofPlace(share, back) {
  const angle = TERRACE.from + share * (TERRACE.to - TERRACE.from);
  const middle = (TERRACE.inner + TERRACE.outer) / 2;
  const away = TERRACE.inner + (middle - TERRACE.inner) * back;
  let height = WALL_TOP + 2.5 * smoothStep(0, 0.26, back) + 1.4 * back;
  if (angle > TERRACE.tornFrom) {
    const out = (angle - TERRACE.tornFrom) / (TERRACE.to - TERRACE.tornFrom);
    height = WALL_TOP + 0.4 + 1.3 * back - 1.7 * out * out;
  }
  return [SQUARE.x + Math.sin(angle) * away, TERRACE.base + height, SQUARE.z + Math.cos(angle) * away];
}

// A place on its front for ivy: { x, y, z, turn }, by a share along it, a height
// and the metres it stands off the wall.
export function terraceWallPlace(share, up, out) {
  const angle = TERRACE.from + share * (TERRACE.to - TERRACE.from);
  const away = TERRACE.inner - out;
  return { x: SQUARE.x + Math.sin(angle) * away, y: TERRACE.base + up, z: SQUARE.z + Math.cos(angle) * away, turn: angle + Math.PI };
}

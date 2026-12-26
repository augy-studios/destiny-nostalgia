// Explore: the houses of the Trostland, with all their sides and their roofs.
//
// A house is a list of corners seen from above ([x, z], front left first, then
// front right and on round) with walls raised on every edge. Each wall is laid
// out in pieces one window wide and one storey high, from the sheet of fronts
// in edz-around-look.js. Near houses get real holes for their windows, houses
// further off have them painted.
//
// The roofs are what flyers see: mansards of ribbed metal with dormers, flat
// roofs behind parapets with tanks and rows of chimneys, and houses that have
// fallen in and stand open to the sky.

import { CELL, LOOK, SURFACE, TINT } from "./edz-around-look.js";

// Sizes of a house, in metres.
const BAY_WIDTH = 2.45;
const GROUND_HEIGHT = 3.3;
const STOREY_HEIGHT = 2.8;
// How far the walls go on under the doorstep, for sloping ground.
const FOUNDATION = 5;
const REVEAL = 0.24;

// A piece of wall seen from outside, from [x, z] to [x, z].
export function makeWall(from, to) {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const direction = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
  return {
    length,
    // The place `along` the wall, `up` it and `out` of it.
    at(alongWall, up, out) {
      return [from[0] + direction[0] * alongWall - direction[1] * out, up, from[1] + direction[1] * alongWall + direction[0] * out];
    },
  };
}

// The four corners of an upright patch of a wall.
function patch(wall, left, right, bottom, top, out) {
  return [wall.at(left, bottom, out), wall.at(right, bottom, out), wall.at(right, top, out), wall.at(left, top, out)];
}

// The places on the sheet for shares [left, bottom, right, top] of a cell.
function cellSpots(cell, shares) {
  const inset = 0.004;
  // One corner of the cell on the picture.
  function spot(across, up) {
    return [(cell.column + inset + across * (1 - inset * 2)) / 4, 1 - (cell.row + 1 - inset - up * (1 - inset * 2)) / 4];
  }
  return [spot(shares[0], shares[1]), spot(shares[2], shares[1]), spot(shares[2], shares[3]), spot(shares[0], shares[3])];
}

// How light a wall is at a height: dirty at its foot, in shade under the eaves.
function wallShade(up, wallTop) {
  const foot = Math.min(1, Math.max(0, up / 5));
  let shade = 0.66 + 0.34 * foot;
  if (up > wallTop - 0.2) {
    shade = shade * 0.78;
  }
  return shade;
}

// One piece of front: `box` is [left, right, bottom, top] on the wall.
function addPiece(builder, wall, box, cellName, tint, wallTop, isDeep) {
  const cell = CELL[cellName];
  const look = { surface: SURFACE.front, tile: 1, colour: tint };
  const [left, right, bottom, top] = box;
  const low = wallShade(bottom, wallTop);
  const high = wallShade(top, wallTop);
  if (!isDeep || cell.opening === null) {
    builder.face(patch(wall, left, right, bottom, top, 0), cellSpots(cell, [0, 0, 1, 1]), look, [low, low, high, high]);
    return;
  }
  const [holeLeft, holeBottom, holeRight, holeTop] = cell.opening;
  // Draws a part of the window, from shares of its opening.
  function part(shares, out) {
    const lowShade = low + (high - low) * shares[1];
    const highShade = low + (high - low) * shares[3];
    builder.face(
      patch(wall, left + (right - left) * shares[0], left + (right - left) * shares[2], bottom + (top - bottom) * shares[1], bottom + (top - bottom) * shares[3], out),
      cellSpots(cell, shares), look, [lowShade, lowShade, highShade, highShade],
    );
  }
  if (holeBottom > 0) {
    part([0, 0, 1, holeBottom], 0);
  }
  part([0, holeTop, 1, 1], 0);
  part([0, holeBottom, holeLeft, holeTop], 0);
  part([holeRight, holeBottom, 1, holeTop], 0);
  part(cell.opening, -REVEAL);
  // The sides of the hole.
  const edgeLeft = left + (right - left) * holeLeft;
  const edgeRight = left + (right - left) * holeRight;
  const edgeBottom = bottom + (top - bottom) * holeBottom;
  const edgeTop = bottom + (top - bottom) * holeTop;
  const reveal = { surface: SURFACE.concrete, tile: 3, colour: [0.5, 0.47, 0.42] };
  builder.panel([wall.at(edgeLeft, edgeBottom, 0), wall.at(edgeLeft, edgeBottom, -REVEAL), wall.at(edgeLeft, edgeTop, -REVEAL), wall.at(edgeLeft, edgeTop, 0)], reveal);
  builder.panel([wall.at(edgeRight, edgeBottom, -REVEAL), wall.at(edgeRight, edgeBottom, 0), wall.at(edgeRight, edgeTop, 0), wall.at(edgeRight, edgeTop, -REVEAL)], reveal);
  builder.panel([wall.at(edgeLeft, edgeTop, -REVEAL), wall.at(edgeRight, edgeTop, -REVEAL), wall.at(edgeRight, edgeTop, 0), wall.at(edgeLeft, edgeTop, 0)], reveal, [0.6, 0.6, 0.6, 0.6]);
  // The sill stands out a little.
  if (holeBottom > 0.1) {
    addBand(builder, wall, edgeLeft - 0.08, edgeRight + 0.08, edgeBottom - 0.12, 0.13, 0.12, LOOK.ledge);
  }
}

// A band of stone along a wall: front, top and, where it can be seen, its
// underside.
export function addBand(builder, wall, left, right, bottom, height, out, look, hasUnderside = true) {
  const top = bottom + height;
  builder.panel(patch(wall, left, right, bottom, top, out), look, null, left * 0.31);
  builder.panel([wall.at(left, top, out), wall.at(right, top, out), wall.at(right, top, 0), wall.at(left, top, 0)], look, [1.1, 1.1, 1.1, 1.1]);
  if (hasUnderside) {
    builder.panel([wall.at(left, bottom, 0), wall.at(right, bottom, 0), wall.at(right, bottom, out), wall.at(left, bottom, out)], look, [0.5, 0.5, 0.5, 0.5]);
  }
}

// A ragged hole through a wall in the rectangle [left, right, bottom, top],
// with broken bricks round it and torn floors in the dark behind.
export function addTornHole(builder, wall, box, tint, random, options = {}) {
  let depth = 3.4;
  if (options.depth !== undefined) {
    depth = options.depth;
  }
  let floors = 1;
  if (options.floors !== undefined) {
    floors = options.floors;
  }
  const [left, right, bottom, top] = box;
  const width = right - left;
  const height = top - bottom;
  const steps = 18;
  const rim = [];
  const hole = [];
  for (let step = 0; step < steps; step += 1) {
    const angle = (step / steps) * Math.PI * 2 + 0.01;
    const across = Math.cos(angle);
    const up = Math.sin(angle);
    const reach = 0.5 / Math.max(Math.abs(across), Math.abs(up));
    rim.push([left + (0.5 + across * reach) * width, bottom + (0.5 + up * reach) * height]);
    const bite = 0.66 + random() * 0.26;
    hole.push([left + (0.5 + across * reach * bite) * width, bottom + (0.5 + up * reach * bite) * height]);
  }
  const look = { surface: SURFACE.front, tile: 1, colour: tint };
  // Where a place on the wall lies on the picture of flaked plaster.
  function spotOf(place) {
    return cellSpots(CELL.flaked, [Math.min(1, Math.max(0, (place[0] - left) / width)) * 0.24, Math.min(1, Math.max(0, (place[1] - bottom) / height)), 1, 1])[0];
  }
  for (let step = 0; step < steps; step += 1) {
    const next = (step + 1) % steps;
    const pieces = [rim[step], rim[next], hole[next], hole[step]];
    const shades = pieces.map(function shadeOf(place) { return wallShade(place[1], 99); });
    builder.face(pieces.map(function placeOf(place) { return wall.at(place[0], place[1], 0); }), pieces.map(spotOf), look, shades);
    // The square's own corners, which the steps round the rim cut off.
    const isTurning = Math.abs(rim[step][0] - rim[next][0]) > 0.01 && Math.abs(rim[step][1] - rim[next][1]) > 0.01;
    if (isTurning) {
      let cornerX = left;
      if (rim[step][0] + rim[next][0] > left + right) {
        cornerX = right;
      }
      let cornerY = bottom;
      if (rim[step][1] + rim[next][1] > bottom + top) {
        cornerY = top;
      }
      const corner = [rim[step], [cornerX, cornerY], rim[next]];
      builder.face(corner.map(function placeOf(place) { return wall.at(place[0], place[1], 0); }), corner.map(spotOf), look, corner.map(function shadeOf(place) { return wallShade(place[1], 99); }));
    }
    builder.panel([wall.at(hole[step][0], hole[step][1], 0), wall.at(hole[next][0], hole[next][1], 0), wall.at(hole[next][0], hole[next][1], -0.42), wall.at(hole[step][0], hole[step][1], -0.42)], LOOK.brick, [0.95, 0.95, 0.5, 0.5]);
  }
  // The rooms behind: back, sides, and floors that hang out into the hole.
  builder.panel(patch(wall, left, right, bottom, top, -depth), LOOK.gloom);
  builder.panel([wall.at(left, bottom, -0.4), wall.at(left, bottom, -depth), wall.at(left, top, -depth), wall.at(left, top, -0.4)], LOOK.gloom);
  builder.panel([wall.at(right, bottom, -depth), wall.at(right, bottom, -0.4), wall.at(right, top, -0.4), wall.at(right, top, -depth)], LOOK.gloom);
  for (let floor = 0; floor <= floors; floor += 1) {
    const up = bottom + (floor / floors) * height;
    const reach = -0.4 - random() * depth * 0.4;
    builder.panel([wall.at(left, up, reach), wall.at(right, up, -0.4 - random() * depth * 0.5), wall.at(right, up, -depth), wall.at(left, up, -depth)], LOOK.gloom, [1.9, 1.7, 0.7, 0.7]);
    if (floor > 0 && options.isPlain !== true) {
      for (let beam = 0; beam < 4; beam += 1) {
        const across = left + width * (0.18 + random() * 0.64);
        builder.beam(wall.at(across, up - 0.15, -depth + 0.2), wall.at(across + (random() - 0.5) * 0.9, up - 0.2 - random() * 1.5, 0.1 + random() * 0.5), 0.15, LOOK.timber);
      }
    }
  }
}

// The cell for a window, by how ruined the house is.
function pickCell(random, storey, storeys, ruin, plan) {
  if (plan.kind === "flats") {
    return "balcony";
  }
  if (plan.kind === "office") {
    return "office";
  }
  if (storey === 0) {
    if (plan.groundCell !== undefined) {
      return plan.groundCell;
    }
    const chance = random();
    if (chance < 0.62) {
      return "ashlar";
    }
    if (chance < 0.82) {
      return "shop";
    }
    return "shutter";
  }
  const chance = random();
  if (chance < ruin * 0.42) {
    return "flaked";
  }
  if (storey === storeys && storeys > 1 && plan.hasPlainWindows !== true) {
    if (chance < 0.6) {
      return "arched";
    }
    return "archedBroken";
  }
  if (chance < 0.55) {
    return "sash";
  }
  if (chance < 0.75) {
    return "curtain";
  }
  if (chance < 0.92) {
    return "broken";
  }
  return "boarded";
}

// The rows of the sheet that make a strip four windows wide in one piece, for
// houses nobody comes close to.
const UPPER_STRIPS = [0, 0, 1, 0];
const GROUND_STRIP = 2;

// One storey of a wall in strips: far fewer pieces than window by window.
// `row` is { bays, bottom, top, isGround, wallTop, colour }.
function addStrips(builder, wall, row, random) {
  const width = wall.length / row.bays;
  const low = wallShade(row.bottom, row.wallTop);
  const high = wallShade(row.top, row.wallTop);
  let bay = 0;
  while (bay < row.bays) {
    const count = Math.min(4, row.bays - bay);
    const first = Math.floor(random() * (5 - count));
    let sheetRow = GROUND_STRIP;
    if (!row.isGround) {
      sheetRow = UPPER_STRIPS[Math.floor(random() * UPPER_STRIPS.length)];
    }
    const left = cellSpots({ column: first, row: sheetRow }, [0, 0, 1, 1]);
    const right = cellSpots({ column: first + count - 1, row: sheetRow }, [0, 0, 1, 1]);
    let spots = [left[0], right[1], right[2], left[3]];
    if (random() < 0.5) {
      spots = [right[1], left[0], left[3], right[2]];
    }
    const light = 0.9 + random() * 0.18;
    const look = { surface: SURFACE.front, tile: 1, colour: [row.colour[0] * light, row.colour[1] * light, row.colour[2] * light] };
    builder.face(patch(wall, bay * width, (bay + count) * width, row.bottom, row.top, 0), spots, look, [low, low, high, high]);
    bay = bay + count;
  }
}

// A far house's whole wall in the fewest pieces: the sheet's upper rows lie over
// its ground floors, so one piece shows three storeys at once.
function addFarWall(builder, wall, plan, random) {
  const bays = Math.max(1, Math.round(wall.length / BAY_WIDTH));
  const width = wall.length / bays;
  const parts = [];
  let storey = 0;
  while (storey <= plan.storeys) {
    let rows = 2;
    let topRow = 0;
    if (storey === 0) {
      rows = Math.min(3, plan.storeys + 1);
      topRow = 3 - rows;
    } else if (storey === plan.storeys) {
      rows = 1;
    }
    parts.push({ storey, rows, topRow });
    storey = storey + rows;
  }
  for (const part of parts) {
    const bottom = heightOfStorey(part.storey);
    const top = heightOfStorey(part.storey + part.rows);
    const low = wallShade(bottom, plan.wallTop) * (0.92 + random() * 0.12);
    for (let bay = 0; bay < bays; bay += 4) {
      const count = Math.min(4, bays - bay);
      const upper = cellSpots({ column: 0, row: part.topRow }, [0, 0, 1, 1]);
      const lower = cellSpots({ column: count - 1, row: part.topRow + part.rows - 1 }, [0, 0, 1, 1]);
      let spots = [[upper[0][0], lower[0][1]], [lower[1][0], lower[0][1]], [lower[1][0], upper[2][1]], [upper[0][0], upper[2][1]]];
      if (random() < 0.5) {
        spots = [spots[1], spots[0], spots[3], spots[2]];
      }
      builder.face(patch(wall, bay * width, (bay + count) * width, bottom, top, 0), spots, { surface: SURFACE.front, tile: 1, colour: plan.tint }, [low, low, 1, 1]);
    }
  }
}

// Raises one wall of a house. `plan` is as for addHouse.
export function addWall(builder, wall, plan, random) {
  const { storeys, wallTop, tint, ruin } = plan;
  const bays = Math.max(1, Math.round(wall.length / BAY_WIDTH));
  const width = wall.length / bays;
  if (plan.hasNoFoot !== true) {
    builder.panel(patch(wall, 0, wall.length, -FOUNDATION, 0, 0.05), LOOK.ledge, [0.6, 0.6, 0.7, 0.7]);
  }
  const isBlind = wall.length < 1.3;
  if (plan.detail === 0 && plan.kind === undefined) {
    addFarWall(builder, wall, plan, random);
    if (plan.roof === "open") {
      addBrokenTop(builder, wall, wallTop, tint, random);
    } else {
      builder.panel(patch(wall, -0.2, wall.length + 0.2, wallTop - 0.42, wallTop + 0.04, 0.24), LOOK.ledge);
    }
    return;
  }
  const taken = new Set();
  if (plan.holes !== undefined) {
    for (const hole of plan.holes) {
      if (hole.wall !== plan.wallNumber) {
        continue;
      }
      const from = Math.floor(hole.share * bays);
      const wide = Math.min(hole.wide, bays - from);
      for (let bay = from; bay < from + wide; bay += 1) {
        for (let storey = hole.storey; storey < hole.storey + hole.high; storey += 1) {
          taken.add(bay + ":" + storey);
        }
      }
      addTornHole(builder, wall, [from * width, (from + wide) * width, heightOfStorey(hole.storey), heightOfStorey(hole.storey + hole.high)], tint, random, { floors: hole.high });
    }
  }
  for (let storey = 0; storey <= storeys; storey += 1) {
    const bottom = heightOfStorey(storey);
    const top = heightOfStorey(storey + 1);
    let paint = tint;
    if (storey >= plan.blueFrom) {
      paint = TINT.blue;
    }
    if (storey === 0 && plan.groundTint !== undefined) {
      paint = plan.groundTint;
    }
    if (plan.detail < 2 && taken.size === 0 && !isBlind && plan.kind === undefined && plan.isStripped !== false) {
      addStrips(builder, wall, { bays, bottom, top, isGround: storey === 0, wallTop, colour: paint }, random);
      continue;
    }
    for (let bay = 0; bay < bays; bay += 1) {
      if (taken.has(bay + ":" + storey)) {
        continue;
      }
      let name = pickCell(random, storey, storeys, ruin, plan);
      if (isBlind || (plan.isBlind === true && random() < 0.75)) {
        name = "bare";
      }
      // No two pieces are quite as light.
      const light = 0.93 + random() * 0.14;
      addPiece(builder, wall, [bay * width, (bay + 1) * width, bottom, top], name, [paint[0] * light, paint[1] * light, paint[2] * light], wallTop, plan.detail >= 2);
      if (name === "balcony" && plan.detail >= 1) {
        addBalcony(builder, wall, bay * width, (bay + 1) * width, bottom);
      }
    }
  }
  if (plan.detail >= 1 && plan.kind !== "flats" && plan.kind !== "office") {
    addBand(builder, wall, -0.12, wall.length + 0.12, GROUND_HEIGHT - 0.14, 0.3, 0.16, LOOK.ledge, plan.detail >= 2);
    if (plan.detail >= 2) {
      for (let storey = 2; storey <= storeys; storey += 1) {
        addBand(builder, wall, -0.07, wall.length + 0.07, heightOfStorey(storey) - 0.08, 0.18, 0.09, LOOK.ledge);
      }
    }
  }
  if (plan.roof !== "open" && plan.roof !== "torn" && plan.kind !== "flats") {
    addBand(builder, wall, -0.4, wall.length + 0.4, wallTop - 0.42, 0.46, 0.36, LOOK.ledge, plan.detail >= 2);
  }
  if (plan.roof === "open") {
    addBrokenTop(builder, wall, wallTop, tint, random);
  }
}

// Fills one plain side of a house whose storeys are not as high as ours: the
// far sides of the houses Fishing drew. `size` is { height, storeys, tint }.
export function addPlainSide(builder, wall, size, random) {
  const bays = Math.max(1, Math.round(wall.length / BAY_WIDTH));
  const rows = size.storeys + 1;
  builder.panel(patch(wall, 0, wall.length, -FOUNDATION, 0, 0), LOOK.ledge);
  for (let row = 0; row < rows; row += 1) {
    addStrips(builder, wall, { bays, bottom: (row / rows) * size.height, top: ((row + 1) / rows) * size.height, isGround: row === 0, wallTop: size.height, colour: size.tint }, random);
  }
  addBand(builder, wall, -0.1, wall.length + 0.1, size.height - 0.3, 0.32, 0.2, LOOK.ledge);
}

// A balcony's floor and its pale parapet, chipped here and there.
function addBalcony(builder, wall, left, right, bottom) {
  addBand(builder, wall, left + 0.05, right - 0.05, bottom - 0.08, 0.16, 1.05, LOOK.concrete);
  const front = [wall.at(left + 0.05, bottom, 1.05), wall.at(right - 0.05, bottom, 1.05), wall.at(right - 0.05, bottom + 0.86, 1.05), wall.at(left + 0.05, bottom + 0.86, 1.05)];
  builder.panel(front, LOOK.concrete, [0.8, 0.8, 1.05, 1.05], left * 0.21 + bottom * 0.13);
  builder.panel([wall.at(right - 0.05, bottom, 1.05), wall.at(right - 0.05, bottom, 0), wall.at(right - 0.05, bottom + 0.86, 0), wall.at(right - 0.05, bottom + 0.86, 1.05)], LOOK.concrete);
}

// The torn upper edge of a wall whose roof is gone, thick enough to be seen
// from above, with bricks on its inside.
function addBrokenTop(builder, wall, wallTop, tint, random) {
  const count = Math.max(2, Math.round(wall.length / 1.3));
  const heights = [];
  for (let step = 0; step <= count; step += 1) {
    heights.push(wallTop + Math.pow(random(), 1.6) * 2.9);
  }
  const look = { surface: SURFACE.front, tile: 1, colour: tint };
  const thick = -0.42;
  for (let step = 0; step < count; step += 1) {
    const left = (step / count) * wall.length;
    const right = ((step + 1) / count) * wall.length;
    const low = heights[step];
    const high = heights[step + 1];
    const across = (step % 4) / 4;
    const spots = cellSpots(CELL.bare, [across, 0, across + 0.25, 1]);
    builder.face([wall.at(left, wallTop, 0), wall.at(right, wallTop, 0), wall.at(right, high, 0), wall.at(left, low, 0)], spots, look);
    builder.panel([wall.at(right, wallTop - 2.6, thick), wall.at(left, wallTop - 2.6, thick), wall.at(left, low, thick), wall.at(right, high, thick)], LOOK.brick, [0.55, 0.55, 0.95, 0.95]);
    builder.panel([wall.at(left, low, 0), wall.at(right, high, 0), wall.at(right, high, thick), wall.at(left, low, thick)], LOOK.brick);
  }
}

// The height of a storey's floor over the doorstep.
export function heightOfStorey(storey) {
  if (storey === 0) {
    return 0;
  }
  return GROUND_HEIGHT + (storey - 1) * STOREY_HEIGHT;
}

// Moves a footprint's edges out (or in, below 0) by `amount` metres.
export function offsetCorners(corners, amount) {
  const moved = [];
  const count = corners.length;
  for (let index = 0; index < count; index += 1) {
    const before = corners[(index + count - 1) % count];
    const here = corners[index];
    const after = corners[(index + 1) % count];
    const firstLength = Math.hypot(here[0] - before[0], here[1] - before[1]);
    const secondLength = Math.hypot(after[0] - here[0], after[1] - here[1]);
    const first = [-(here[1] - before[1]) / firstLength, (here[0] - before[0]) / firstLength];
    const second = [-(after[1] - here[1]) / secondLength, (after[0] - here[0]) / secondLength];
    const sum = [first[0] + second[0], first[1] + second[1]];
    const stretch = amount * 2 / Math.max(0.4, sum[0] * sum[0] + sum[1] * sum[1]);
    moved.push([here[0] + sum[0] * stretch, here[1] + sum[1] * stretch]);
  }
  return moved;
}

/* ------------------------------------------------------------------ */
/* Roofs                                                                */
/* ------------------------------------------------------------------ */

// A dormer on a wall's side of a mansard: its window, cheeks and little gable.
export function addDormer(builder, wall, middle, bottom, look) {
  const half = 0.68;
  const top = bottom + 1.42;
  const front = -0.16;
  const back = -1.35;
  const face = { surface: SURFACE.front, tile: 1, colour: [0.92, 0.84, 0.74] };
  builder.face(patch(wall, middle - half, middle + half, bottom, top, front), cellSpots(CELL.dormer, [0, 0, 1, 1]), face);
  builder.face([wall.at(middle - half - 0.14, top, front), wall.at(middle + half + 0.14, top, front), wall.at(middle, top + 0.5, front)], cellSpots(CELL.dormer, [0, 0.9, 1, 1]).slice(0, 3), face);
  builder.panel([wall.at(middle - half, bottom, back), wall.at(middle - half, bottom, front), wall.at(middle - half, top, front), wall.at(middle - half, top, back)], look, [0.7, 0.7, 0.8, 0.8]);
  builder.panel([wall.at(middle + half, bottom, front), wall.at(middle + half, bottom, back), wall.at(middle + half, top, back), wall.at(middle + half, top, front)], look, [0.7, 0.7, 0.8, 0.8]);
  builder.panel([wall.at(middle - half - 0.18, top - 0.05, front + 0.14), wall.at(middle, top + 0.56, front + 0.14), wall.at(middle, top + 0.56, back - 0.7), wall.at(middle - half - 0.18, top - 0.05, back - 0.4)], look);
  builder.panel([wall.at(middle, top + 0.56, front + 0.14), wall.at(middle + half + 0.18, top - 0.05, front + 0.14), wall.at(middle + half + 0.18, top - 0.05, back - 0.4), wall.at(middle, top + 0.56, back - 0.7)], look);
}

// A mansard over any footprint: steep ribbed sides, a curb, a low slope and
// the flat middle. `decay` tears sheets out of the steep part.
export function addMansard(builder, corners, wallTop, plan, random) {
  const look = plan.roofLook;
  const levels = [
    { corners: offsetCorners(corners, 0.32), height: wallTop + 0.02 },
    { corners: offsetCorners(corners, -0.22), height: wallTop + 0.95 },
    { corners: offsetCorners(corners, -0.95), height: wallTop + 2.55 },
    { corners: offsetCorners(corners, -1.12), height: wallTop + 2.72 },
  ];
  let inset = 3;
  if (plan.roofInset !== undefined) {
    inset = plan.roofInset;
  }
  levels.push({ corners: offsetCorners(corners, -inset), height: wallTop + 2.72 + (inset - 1.12) * 0.36 });
  if (plan.detail === 0) {
    // From afar the steep part and the flat one are enough.
    levels.splice(3, 1);
    levels.splice(1, 1);
  }
  const count = corners.length;
  // Old roofs hang: every corner has sunk by its own share, the higher the more.
  const sags = levels.map(function sagRow(level, row) {
    return corners.map(function sagOf() {
      if (row === 0) {
        return 0;
      }
      return random() * plan.ruin * [0, 0.12, 0.4, 0.5, 1.5][row + 5 - levels.length];
    });
  });
  for (let index = 0; index < count; index += 1) {
    const next = (index + 1) % count;
    const wall = makeWall(corners[index], corners[next]);
    let pieces = Math.max(1, Math.round(wall.length / 6));
    if (plan.detail === 0) {
      pieces = 1;
    }
    for (let level = 0; level < levels.length - 1; level += 1) {
      const low = levels[level];
      const high = levels[level + 1];
      for (let piece = 0; piece < pieces; piece += 1) {
        const from = piece / pieces;
        const to = (piece + 1) / pieces;
        // A place along one side of the roof, at one of its rows.
        function at(row, share) {
          const start = row.corners[index];
          const end = row.corners[next];
          const sag = sags[levels.indexOf(row)];
          return [start[0] + (end[0] - start[0]) * share, row.height - sag[index] - (sag[next] - sag[index]) * share, start[1] + (end[1] - start[1]) * share];
        }
        const quad = [at(low, from), at(low, to), at(high, to), at(high, from)];
        const rusty = 0.88 + random() * 0.24;
        const isTorn = plan.detail > 0 && (level === 1 || level === 3) && wall.length > 5 && random() < plan.ruin * 0.62;
        if (isTorn) {
          addTornSheet(builder, quad, look, random);
          continue;
        }
        const colour = [look.colour[0] * rusty, look.colour[1] * (0.5 + rusty * 0.5), look.colour[2] * (0.6 + rusty * 0.4)];
        builder.panel(quad, { surface: look.surface, tile: look.tile, colour }, null, index * 0.37 + piece * 0.61);
      }
    }
    if (plan.detail >= 1 && wall.length > 3.4 && plan.hasDormers !== false) {
      const dormers = Math.max(1, Math.floor((wall.length - 1.2) / (4.6 - Math.min(plan.detail, 2) * 0.8)));
      for (let dormer = 0; dormer < dormers; dormer += 1) {
        if (random() > plan.ruin * 0.4) {
          addDormer(builder, wall, ((dormer + 0.5) / dormers) * wall.length + (random() - 0.5) * 0.25, wallTop + 0.55, look);
        }
      }
    }
  }
  const crown = levels[levels.length - 1];
  const crownSags = sags[levels.length - 1];
  builder.panel(crown.corners.map(function lift(corner, index) { return [corner[0], crown.height - crownSags[index], corner[1]]; }), look, null, 0.2);
}

// A sheet of roof with its middle gone: bare rafters over the dark.
function addTornSheet(builder, quad, look, random) {
  const [lowLeft, lowRight, highRight, highLeft] = quad;
  // A place between two corners, sunk by a few centimetres if asked.
  function between(from, to, share, sink = 0) {
    return [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share - sink, from[2] + (to[2] - from[2]) * share];
  }
  const left = 0.1 + random() * 0.25;
  const right = 0.7 + random() * 0.22;
  const lean = (random() - 0.5) * 0.2;
  builder.panel([lowLeft, between(lowLeft, lowRight, left), between(highLeft, highRight, left + lean), highLeft], look);
  builder.panel([between(lowLeft, lowRight, right), lowRight, highRight, between(highLeft, highRight, right + lean)], look);
  builder.panel([between(lowLeft, lowRight, 0, 0.7), between(lowLeft, lowRight, 1, 0.7), between(highLeft, highRight, 1, 0.7), between(highLeft, highRight, 0, 0.7)], LOOK.dark);
  for (const share of [0.3, 0.5, 0.68]) {
    if (random() < 0.8) {
      builder.beam(between(lowLeft, lowRight, share, 0.12), between(highLeft, highRight, share, 0.12), 0.13, LOOK.timber);
    }
  }
}

// A flat roof behind a parapet. Its coping is stone, or the orange metal of
// the houses by the square.
export function addFlatRoof(builder, corners, wallTop, plan) {
  const inner = offsetCorners(corners, -0.38);
  const outer = offsetCorners(corners, 0.08);
  const top = wallTop + 0.72;
  let coping = LOOK.ledge;
  if (plan.hasRustyCoping === true) {
    coping = LOOK.coping;
  }
  for (let index = 0; index < corners.length; index += 1) {
    const next = (index + 1) % corners.length;
    builder.panel([[corners[index][0], wallTop, corners[index][1]], [corners[next][0], wallTop, corners[next][1]], [corners[next][0], top, corners[next][1]], [corners[index][0], top, corners[index][1]]], LOOK.ledge, [0.85, 0.85, 1, 1], index * 0.31);
    builder.panel([[inner[next][0], wallTop, inner[next][1]], [inner[index][0], wallTop, inner[index][1]], [inner[index][0], top, inner[index][1]], [inner[next][0], top, inner[next][1]]], LOOK.ledge, [0.55, 0.55, 0.85, 0.85], index * 0.41);
    builder.panel([[outer[index][0], top, outer[index][1]], [outer[next][0], top, outer[next][1]], [inner[next][0], top + 0.04, inner[next][1]], [inner[index][0], top + 0.04, inner[index][1]]], coping, null, index * 0.7);
  }
  let deck = LOOK.roofing;
  if (plan.isMossy === true) {
    deck = LOOK.mossRoofing;
  }
  builder.panel(inner.map(function lift(corner) { return [corner[0], wallTop + 0.1, corner[1]]; }), deck, null, plan.shift);
}

// The bottom of a house that has fallen in: moss and rubble two metres down
// inside its walls.
function addFallenFloor(builder, corners, wallTop, random) {
  const inner = offsetCorners(corners, -0.4);
  const height = wallTop - 2.5;
  builder.panel(inner.map(function lower(corner) { return [corner[0], height, corner[1]]; }), LOOK.mossRoofing, null, random());
  let left = Infinity;
  let right = -Infinity;
  let far = Infinity;
  let near = -Infinity;
  for (const corner of inner) {
    left = Math.min(left, corner[0]);
    right = Math.max(right, corner[0]);
    far = Math.min(far, corner[1]);
    near = Math.max(near, corner[1]);
  }
  // What is left of the inner walls, and beams lying across.
  builder.box((right - left) * 0.42, 1.6, 0.3, left + (right - left) * 0.24, height, (far + near) / 2, LOOK.brick);
  builder.box(0.3, 2.3, (near - far) * 0.4, left + (right - left) * 0.6, height, far + (near - far) * 0.24, LOOK.brick);
  for (let beam = 0; beam < 6; beam += 1) {
    const pointX = left + random() * (right - left);
    const pointZ = far + random() * (near - far);
    builder.beam([pointX, height + 0.1, pointZ], [left + random() * (right - left), height + 0.4 + random() * 1.7, far + random() * (near - far)], 0.17, LOOK.timber);
  }
}

// A row of chimneys: a slab of brick and plaster with orange pots on top.
// `detail` is as for a house.
export function addChimney(builder, pointX, bottom, pointZ, width, height, turn, random, detail = 2) {
  const look = { surface: SURFACE.concrete, tile: 3, colour: [0.72, 0.69, 0.64] };
  builder.box(width, height, 0.72, pointX, bottom, pointZ, look, turn);
  builder.box(width + 0.2, 0.17, 0.92, pointX, bottom + height, pointZ, LOOK.ledge, turn, true);
  if (detail === 0) {
    // From afar the row of pots is one orange line.
    builder.box(width * 0.86, 0.55, 0.3, pointX, bottom + height + 0.14, pointZ, LOOK.pot, turn);
    return;
  }
  const pots = Math.max(1, Math.round(width / 0.62));
  for (let pot = 0; pot < pots; pot += 1) {
    if (random() < 0.22) {
      continue;
    }
    const across = ((pot + 0.5) / pots - 0.5) * width;
    const tall = 0.45 + random() * 0.4;
    const potX = pointX + across * Math.cos(turn);
    const potZ = pointZ - across * Math.sin(turn);
    const foot = bottom + height + 0.1;
    if (detail === 1) {
      builder.beam([potX, foot, potZ], [potX, foot + tall, potZ], 0.3, LOOK.pot);
      continue;
    }
    builder.turned(potX, potZ, [[0.17, foot], [0.15, foot + tall], [0.19, foot + tall + 0.05], [0.04, foot + tall]], 7, LOOK.pot);
  }
}

// A water tank with a cone or dome for a lid, on short legs, as they stand on
// roofs all over the town.
export function addTank(builder, pointX, bottom, pointZ, radius, height, look, sides) {
  const foot = bottom + radius * 0.75;
  for (let leg = 0; leg < 4; leg += 1) {
    const angle = (leg / 4) * Math.PI * 2 + 0.6;
    const next = angle + Math.PI / 2;
    const place = [pointX + Math.cos(angle) * radius * 0.75, pointZ + Math.sin(angle) * radius * 0.75];
    builder.beam([place[0], bottom, place[1]], [place[0], foot, place[1]], 0.14, LOOK.redIron);
    if (sides > 12) {
      builder.beam([place[0], bottom + 0.1, place[1]], [pointX + Math.cos(next) * radius * 0.75, foot - 0.1, pointZ + Math.sin(next) * radius * 0.75], 0.07, LOOK.redIron);
    }
  }
  builder.turned(pointX, pointZ, [[0, foot], [radius, foot], [radius, foot + height]], sides, look);
  for (const share of [0.12, 0.45, 0.78]) {
    if (sides > 9) {
      builder.turned(pointX, pointZ, [[radius + 0.04, foot + height * share], [radius + 0.04, foot + height * share + 0.1]], sides, LOOK.redIron);
    }
  }
  builder.turned(pointX, pointZ, [[radius * 1.14, foot + height - 0.04], [radius * 0.74, foot + height + radius * 0.35], [radius * 0.12, foot + height + radius * 0.66], [0, foot + height + radius * 0.95]], sides, look);
}

// What stands about on flat roofs: stair huts, pipes, low walls.
function addRoofThings(builder, plan, random) {
  const { wallTop } = plan;
  let left = Infinity;
  let right = -Infinity;
  let far = Infinity;
  let near = -Infinity;
  for (const corner of plan.corners) {
    left = Math.min(left, corner[0]);
    right = Math.max(right, corner[0]);
    far = Math.min(far, corner[1]);
    near = Math.max(near, corner[1]);
  }
  const width = right - left;
  const depth = near - far;
  if (plan.hasHut !== false && width > 8) {
    const pointX = left + width * (0.3 + random() * 0.4);
    const pointZ = far + depth * 0.36;
    builder.box(2.4, 1.9, 2, pointX, wallTop, pointZ, { surface: SURFACE.concrete, tile: 4, colour: [0.86, 0.82, 0.74] });
    builder.box(2.8, 0.16, 2.4, pointX, wallTop + 1.9, pointZ, LOOK.rust, 0, true);
    builder.panel([[pointX - 0.45, wallTop + 0.1, pointZ + 1.02], [pointX + 0.4, wallTop + 0.1, pointZ + 1.02], [pointX + 0.4, wallTop + 1.7, pointZ + 1.02], [pointX - 0.45, wallTop + 1.7, pointZ + 1.02]], LOOK.dark);
  }
  let vents = Math.round(width / 5);
  if (plan.detail === 0) {
    vents = 1;
  }
  for (let vent = 0; vent < vents; vent += 1) {
    const pointX = left + 1 + random() * (width - 2);
    const pointZ = far + 1 + random() * (depth - 2);
    builder.box(0.5 + random() * 0.6, 0.4 + random() * 0.4, 0.5 + random() * 0.5, pointX, wallTop + 0.05, pointZ, LOOK.pot, random() * 3);
  }
  if (plan.detail >= 1 && random() < 0.7) {
    const pointZ = far + depth * (0.3 + random() * 0.5);
    builder.beam([left + 0.6, wallTop + 0.24, pointZ], [right - 1.2, wallTop + 0.24, pointZ + 0.4], 0.13, LOOK.pipe);
  }
}

// Builds one house. `plan`: {
//   x, y, z, turn          where its middle stands
//   width, depth, or corners ([x, z], front left first, against the clock)
//   storeys                over the ground floor
//   tint, blueFrom         its colour, and the storey from which it is blue
//   hidden                 numbers of the walls a neighbour covers
//   roof                   "mansard", "flat", "open" or "none"
//   roofLook, roofInset, hasDormers, hasRustyCoping, isMossy
//   ruin (0 to 1), holes ([{ wall, share, wide, storey, high }])
//   chimneys, tanks        [[x, z, width or radius, height, turn], ...]
//   kind                   "flats" (balconies), "office" (rusty panels)
//   detail                 0 painted, 1 with ledges and dormers, 2 real windows
// }
// Returns { wallTop, corners }.
export function addHouse(builder, plan, random) {
  let corners = plan.corners;
  if (corners === undefined) {
    const halfWidth = plan.width / 2;
    const halfDepth = plan.depth / 2;
    corners = [[-halfWidth, halfDepth], [halfWidth, halfDepth], [halfWidth, -halfDepth], [-halfWidth, -halfDepth]];
  }
  const wallTop = heightOfStorey(plan.storeys + 1);
  const whole = Object.assign({ blueFrom: 99, ruin: 0.3, tint: TINT.soot, detail: 1, roof: "flat", roofLook: LOOK.metal, chimneys: [], tanks: [], hidden: [], shift: random() }, plan, { corners, wallTop });
  builder.moveTo(plan.x, plan.y, plan.z, plan.turn);
  for (let index = 0; index < corners.length; index += 1) {
    if (whole.hidden.includes(index)) {
      continue;
    }
    const wall = makeWall(corners[index], corners[(index + 1) % corners.length]);
    addWall(builder, wall, Object.assign({}, whole, { wallNumber: index }), random);
  }
  if (whole.roof === "mansard") {
    addMansard(builder, corners, wallTop, whole, random);
  } else if (whole.roof === "flat") {
    addFlatRoof(builder, corners, wallTop, whole);
    addRoofThings(builder, whole, random);
  } else if (whole.roof === "open") {
    addFallenFloor(builder, corners, wallTop, random);
  }
  for (const chimney of whole.chimneys) {
    addChimney(builder, chimney[0], wallTop - 0.2, chimney[1], chimney[2], chimney[3], chimney[4], random, whole.detail);
  }
  let sides = 14;
  if (whole.detail === 1) {
    sides = 11;
  } else if (whole.detail < 1) {
    sides = 8;
  }
  for (const tank of whole.tanks) {
    let tankLook = LOOK.tank;
    if (tank[4] === "grey") {
      tankLook = LOOK.greyTank;
    }
    addTank(builder, tank[0], wallTop + 0.1, tank[1], tank[2], tank[3], tankLook, sides);
  }
  return whole;
}

/* ------------------------------------------------------------------ */
/* The letters on the hotel's roof                                      */
/* ------------------------------------------------------------------ */

// Each letter as strokes in a square one high and 0.7 wide.
const LETTERS = {
  T: [[0, 0.93, 0.7, 0.93], [0.35, 0, 0.35, 0.93]],
  R: [[0.08, 0, 0.08, 1], [0.08, 0.93, 0.5, 0.93], [0.5, 0.93, 0.62, 0.74], [0.62, 0.74, 0.5, 0.52], [0.5, 0.52, 0.08, 0.5], [0.34, 0.5, 0.64, 0.02]],
  O: [[0.2, 0.06, 0.05, 0.3], [0.05, 0.3, 0.05, 0.7], [0.05, 0.7, 0.2, 0.94], [0.2, 0.94, 0.5, 0.94], [0.5, 0.94, 0.65, 0.7], [0.65, 0.7, 0.65, 0.3], [0.65, 0.3, 0.5, 0.06], [0.5, 0.06, 0.2, 0.06]],
  S: [[0.62, 0.78, 0.48, 0.94], [0.48, 0.94, 0.2, 0.94], [0.2, 0.94, 0.08, 0.76], [0.08, 0.76, 0.2, 0.56], [0.2, 0.56, 0.52, 0.44], [0.52, 0.44, 0.63, 0.25], [0.63, 0.25, 0.5, 0.06], [0.5, 0.06, 0.2, 0.06], [0.2, 0.06, 0.06, 0.22]],
  L: [[0.1, 0, 0.1, 1], [0.1, 0.07, 0.64, 0.07]],
  A: [[0.03, 0, 0.35, 1], [0.35, 1, 0.67, 0], [0.16, 0.34, 0.54, 0.34]],
  N: [[0.07, 0, 0.07, 1], [0.07, 0.96, 0.63, 0.04], [0.63, 0, 0.63, 1]],
  D: [[0.08, 0, 0.08, 1], [0.08, 0.93, 0.42, 0.93], [0.42, 0.93, 0.64, 0.68], [0.64, 0.68, 0.64, 0.32], [0.64, 0.32, 0.42, 0.07], [0.42, 0.07, 0.08, 0.07]],
};

// Writes a word in rusty iron letters: `width` metres wide and `height` high,
// its foot at `bottom`, facing the front of the frame, held up from behind.
export function addSign(builder, word, width, height, bottom, pointZ, random) {
  const step = width / word.length;
  for (let index = 0; index < word.length; index += 1) {
    const left = -width / 2 + index * step + step * 0.08;
    const size = Math.min(step * 1.22, height);
    // None of them hangs quite straight.
    const lean = (random() - 0.5) * 0.09;
    const drop = (random() - 0.5) * height * 0.07;
    // A place on the letter, from shares of its size.
    function place(across, up) {
      return [left + across * size + up * lean * height, bottom + drop + up * height, pointZ];
    }
    for (const stroke of LETTERS[word[index]]) {
      const from = place(stroke[0], stroke[1]);
      const to = place(stroke[2], stroke[3]);
      addStroke(builder, from, to, height * 0.17, 0.34);
    }
    builder.beam([left + size * 0.35, bottom + height * 0.7, pointZ - 0.15], [left + size * 0.35, bottom - 0.5, pointZ - 1.5], 0.08, LOOK.redIron);
    builder.beam([left + size * 0.35, bottom - 0.6, pointZ - 0.2], [left + size * 0.35, bottom + height * 0.3, pointZ - 0.2], 0.09, LOOK.redIron);
  }
  builder.beam([-width / 2, bottom - 0.05, pointZ - 0.2], [width / 2, bottom - 0.05, pointZ - 0.2], 0.12, LOOK.redIron);
}

// One stroke of a letter: a flat box, `thick` in the plane and `depth` deep.
function addStroke(builder, from, to, thick, depth) {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const ahead = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
  const half = thick / 2;
  const reach = half * 0.7;
  const start = [from[0] - ahead[0] * reach, from[1] - ahead[1] * reach];
  const end = [to[0] + ahead[0] * reach, to[1] + ahead[1] * reach];
  const side = [ahead[1] * half, -ahead[0] * half];
  const outline = [[start[0] + side[0], start[1] + side[1]], [end[0] + side[0], end[1] + side[1]], [end[0] - side[0], end[1] - side[1]], [start[0] - side[0], start[1] - side[1]]];
  const front = from[2] + depth / 2;
  const back = from[2] - depth / 2;
  builder.panel(outline.map(function lift(place) { return [place[0], place[1], front]; }), LOOK.letters, null, from[0] * 0.3);
  builder.panel(outline.slice().reverse().map(function lift(place) { return [place[0], place[1], back]; }), LOOK.letters);
  for (let index = 0; index < 4; index += 1) {
    const here = outline[index];
    const next = outline[(index + 1) % 4];
    builder.panel([[here[0], here[1], back], [next[0], next[1], back], [next[0], next[1], front], [here[0], here[1], front]], LOOK.letters, [0.6, 0.6, 0.7, 0.7]);
  }
}

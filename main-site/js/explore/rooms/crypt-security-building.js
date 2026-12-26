// Explore, Restricted: the building before the crash, after pictures 01 to 06:
// a rusty wall with a bay of machines, a steep black roof with snow on its lower
// edge, a notch with two fat ducts, a chimney with an aerial, and the lit porch.
// No picture shows its back or its flat top: the back goes on as the front does,
// and the vents on the top are a guess.
import { isInside, outlinePoints } from "../../play/crypt-security-scene-plan.js";
import { BAY, deepAt, EAVE, HALL_AT, NOTCH, PORCH, porchHalfAt, ROOF, SHELL, shellGapAt, toBuilding, WALL_FOOT } from "./crypt-security-plan.js";
import { between, makeRandom, unitOf } from "./crypt-security-shaper.js";
import { CUT_EAST, CUT_HIGH } from "./crypt-security-shades.js";
import { GATE } from "./crypt-security-way-plan.js";

// Half the width of the gate with both its leaves.
const GATE_WIDE = 2.75;
const STEPS = { low: 4.2, medium: 2.6, high: 1.4 };
const ROOF_ROWS = { low: 6, medium: 8, high: 15 };
// West of here the building stands in the ice and behind the cliff.
const HIDDEN_FROM = -58;
const RUST = [0.080, 0.066, 0.068];
const SLATE = [0.040, 0.034, 0.040];
const DARK = [0.055, 0.05, 0.055];
const STEEL = [0.17, 0.165, 0.17];
const PALE = [0.46, 0.45, 0.44];

// A place on the outline. A spot is { side, x } on a straight side, or { bend }
// on the round end: 0 at the front, 1 at the back. `inset` metres further in.
function placeAt(spot, inset, y) {
  if (spot.side !== undefined) {
    return [spot.x, y, SHELL.middle + spot.side * (deepAt(spot.x) - inset)];
  }
  const angle = (spot.bend - 0.5) * Math.PI;
  return [SHELL.bend + Math.cos(angle) * (SHELL.wide - inset), y, SHELL.middle + Math.sin(angle) * (SHELL.deep - inset)];
}

// Metres along the wall, for its plates.
function runAt(spot) {
  if (spot.side === -1) {
    return spot.x;
  }
  if (spot.side === 1) {
    return SHELL.bend * 2 + 96 - spot.x;
  }
  return SHELL.bend + spot.bend * 96;
}

// Which way is out of the building at a place.
function outwardOf([x, , z]) {
  if (x <= SHELL.bend) {
    return [0, 0.2, Math.sign(z - SHELL.middle)];
  }
  return [(x - SHELL.bend) / SHELL.wide, 0.2, (z - SHELL.middle) / SHELL.deep];
}

// Spots along the front from one x to another.
// Behind the cliff, where nobody can come close, they lie further apart.
function frontSpots(from, to, step) {
  if (from < HIDDEN_FROM && to > HIDDEN_FROM) {
    return [...frontSpots(from, HIDDEN_FROM, step).slice(0, -1), ...frontSpots(HIDDEN_FROM, to, step)];
  }
  let gap = step;
  if (to <= HIDDEN_FROM) {
    gap = Math.max(4.2, step * 1.7);
  }
  const count = Math.max(1, Math.round((to - from) / gap));
  return Array.from({ length: count + 1 }, (unused, index) => { return { side: -1, x: from + ((to - from) * index) / count }; });
}

// Spots round the east end and back along the other side.
function endSpots(step, west) {
  const bends = Math.round(96 / step);
  const round = Array.from({ length: bends }, (unused, index) => { return { bend: (index + 1) / bends }; });
  const back = frontSpots(west, SHELL.bend, step).slice(0, -1).reverse();
  return [...round, ...back.map(({ x }) => { return { side: 1, x }; })];
}

// A piece of wall: `rows` holds [inset, y]; `spotsAt(y)` its places at a height.
function addWall(shaper, rows, spotsAt) {
  shaper.net(rows.map(([inset, y]) => {
    return spotsAt(y).map((spot) => { return { at: placeAt(spot, inset, y), sheet: [runAt(spot), y] }; });
  }), outwardOf);
}

// The walls: the upper one with the porch cut out of it, the bay, the foot.
function addWalls(shaper, step) {
  const upper = [BAY.high, 4.4, 5.8, 7.2, EAVE];
  shaper.use("wall", RUST);
  addWall(shaper, upper.map((y) => { return [0, y]; }), (y) => {
    return [...frontSpots(PORCH.x + porchHalfAt(y), SHELL.bend, step), ...endSpots(step, SHELL.west)];
  });
  addWall(shaper, upper.map((y) => { return [0, y]; }), (y) => { return frontSpots(SHELL.west, PORCH.x - porchHalfAt(y), step); });
  const low = [[0.05, WALL_FOOT], [-0.5, -9], [-0.5, -4], [0, BAY.low]];
  const whole = [...frontSpots(SHELL.west, SHELL.bend, step), ...endSpots(step, SHELL.west)];
  addWall(shaper, low, () => { return whole; });
  // The bay: its floor, its dark back and its ceiling, open at the porch.
  const sections = [
    [...frontSpots(PORCH.x + PORCH.low, SHELL.bend, step), ...endSpots(step, SHELL.west)],
    frontSpots(SHELL.west, PORCH.x - PORCH.low, step),
  ];
  for (const spots of sections) {
    shaper.use("metal", DARK);
    for (const [rows, way] of [[[[0, BAY.low], [BAY.deep, BAY.low]], 1], [[[BAY.deep, BAY.low], [BAY.deep, BAY.high]], 0], [[[0, BAY.high], [BAY.deep, BAY.high]], -1]]) {
      shaper.net(rows.map(([inset, y]) => {
        return spots.map((spot) => { return { at: placeAt(spot, inset, y), sheet: [runAt(spot), y + inset] }; });
      }), (place) => {
        const outward = outwardOf(place);
        return [outward[0] * Number(way === 0), way, outward[2] * Number(way === 0)];
      });
    }
    // The lips over and under the bay, and the ribs that hold them apart.
    shaper.use("metal", STEEL);
    shaper.tube(spots.map((spot) => { return placeAt(spot, -0.08, BAY.high); }), 0.13, 5);
    shaper.tube(spots.map((spot) => { return placeAt(spot, -0.12, BAY.low); }), 0.16, 5);
  }
  const eaveSpots = whole;
  shaper.use("metal", [0.10, 0.095, 0.10]);
  shaper.tube(eaveSpots.map((spot) => { return placeAt(spot, -0.75, EAVE - 0.12); }), 0.24, 6);
  // The underside of the eave.
  shaper.net([[-0.75, EAVE - 0.1], [0.3, EAVE - 0.1]].map(([inset, y]) => {
    return eaveSpots.map((spot) => { return { at: placeAt(spot, inset, y), sheet: [runAt(spot), inset] }; });
  }), () => { return [0, -1, 0]; });
}

// How high the roof ends at a spot: the part west of the notch stands higher.
function topAt(spot) {
  if (spot.side !== undefined && spot.x <= NOTCH.from + 0.01) {
    return ROOF.highTop;
  }
  return ROOF.top;
}

// A place on the slope of the roof, a share of the way up.
function slopeAt(spot, share) {
  return placeAt(spot, -0.75 + (ROOF.inset + 0.75) * share, EAVE + (topAt(spot) - EAVE) * share);
}

// One stretch of the roof's slope, and what lies flat behind its upper edge.
function addSlope(shaper, spots, rows) {
  const lines = Array.from({ length: rows + 1 }, (unused, row) => {
    const share = row / rows;
    return spots.map((spot) => { return { at: slopeAt(spot, share), sheet: [runAt(spot), share * 18] }; });
  });
  shaper.use("roof", SLATE);
  shaper.net(lines, (place) => {
    const way = outwardOf(place);
    return [way[0], 1, way[2]];
  });
}

// The roof: two slopes with the notch between them, and the flat top.
function addRoof(shaper, step, rows) {
  const east = [...frontSpots(NOTCH.to, SHELL.bend, step), ...endSpots(step, SHELL.west)];
  const west = frontSpots(SHELL.west, NOTCH.from, step);
  const middle = frontSpots(NOTCH.from, NOTCH.to, step);
  addSlope(shaper, east, rows);
  addSlope(shaper, west, rows);
  // Under the notch the slope ends in a ledge.
  shaper.use("roof", SLATE);
  shaper.net([0, 0.5, 1].map((row) => {
    return middle.map((spot) => { return { at: slopeAt({ side: -1, x: spot.x }, row * NOTCH.share), sheet: [spot.x, row * 3.6] }; });
  }), () => { return [0, 1, -1]; });
  // The flat top, from both edges to the middle.
  const top = [...frontSpots(SHELL.west, SHELL.bend, step), ...endSpots(step, SHELL.west)];
  const spine = top.map((spot) => {
    let x = SHELL.bend;
    if (spot.x !== undefined) {
      ({ x } = spot);
    }
    return [x, ROOF.top + 0.25, SHELL.middle];
  });
  const edges = top.map((spot) => { return placeAt(spot, ROOF.inset, ROOF.top); });
  shaper.use("roof", [0.05, 0.045, 0.055]);
  shaper.net([0, 0.33, 0.66, 1].map((share) => {
    return top.map((spot, index) => { return { at: between(edges[index], spine[index], share), sheet: [runAt(spot), 18.5 + share * 15] }; });
  }), () => { return [0, 1, 0]; });
  // The higher part has a wall of its own at its back and its end.
  const back = SHELL.middle - 6;
  const front = placeAt({ side: -1, x: 0 }, ROOF.inset, 0)[2];
  const edge = frontSpots(SHELL.west, NOTCH.from, step);
  shaper.net([0, 0.5, 1].map((share) => {
    return edge.map((spot) => {
      const [x, y, z] = placeAt(spot, ROOF.inset, ROOF.highTop);
      return { at: [x, y, z + (back - z) * share], sheet: [x, 18.5 + share * 11] };
    });
  }), () => { return [0, 1, 0]; });
  shaper.use("wall", RUST);
  shaper.quad([SHELL.west, ROOF.top - 0.1, back], [NOTCH.from, ROOF.top - 0.1, back], [NOTCH.from, ROOF.highTop, back], [SHELL.west, ROOF.highTop, back], [0, 4], [0, 0, 1], step * 2);
  shaper.quad([NOTCH.from, ROOF.top - 0.1, front], [NOTCH.from, ROOF.top - 0.1, back], [NOTCH.from, ROOF.highTop, back], [NOTCH.from, ROOF.highTop, front], [0, 4], [1, 0, 0], step * 2);
  // The lip along the upper edge.
  shaper.use("metal", [0.075, 0.07, 0.078]);
  shaper.tube(east.map((spot) => { return slopeAt(spot, 1); }), 0.2, 5);
  shaper.tube(west.map((spot) => { return slopeAt(spot, 1); }), 0.2, 5);
}

// Inside the notch: cheeks, two fat ducts over a slanted back, a white cabin,
// and the chimney with its rail and aerial.
function addNotch(shaper, quality) {
  const foot = slopeAt({ side: -1, x: NOTCH.to }, NOTCH.share);
  const deepZ = SHELL.middle - SHELL.deep + ROOF.inset + 1.2;
  const ledgeZ = SHELL.middle - SHELL.deep + NOTCH.inset + 1.4;
  for (const [x, way, spot] of [[NOTCH.to, -1, { side: -1, x: NOTCH.to }], [NOTCH.from, 1, { side: -1, x: NOTCH.from }]]) {
    shaper.use("wall", [0.08, 0.062, 0.062]);
    const top = slopeAt(spot, 1);
    shaper.triangle([[x, foot[1], foot[2]], [x, foot[1], top[2]], [x, top[1], top[2]]], [[foot[2], foot[1]], [top[2], foot[1]], [top[2], top[1]]], [way, 0, 0]);
    shaper.quad([x, foot[1], top[2]], [x, foot[1], deepZ + 2], [x, top[1], deepZ + 2], [x, top[1], top[2]], [top[2], foot[1]], [way, 0, 0], 3);
    shaper.use("metal", STEEL);
    shaper.tube([[x, foot[1] + 0.1, foot[2] - 0.1], [x, top[1] + 0.05, top[2]]], 0.13, 5);
  }
  shaper.use("roof", SLATE);
  shaper.quad([NOTCH.from, foot[1], foot[2]], [NOTCH.to, foot[1], foot[2]], [NOTCH.to, foot[1], ledgeZ], [NOTCH.from, foot[1], ledgeZ], [0, 0.4], [0, 1, 0], 1.2);
  shaper.use("wall", [0.09, 0.07, 0.07]);
  shaper.quad([NOTCH.from, foot[1], ledgeZ], [NOTCH.to, foot[1], ledgeZ], [NOTCH.to, ROOF.top - 1.6, deepZ], [NOTCH.from, ROOF.top - 1.6, deepZ], [0, 0], [0, 1, -1], 2);
  shaper.quad([NOTCH.from, ROOF.top - 1.6, deepZ], [NOTCH.to, ROOF.top - 1.6, deepZ], [NOTCH.to, ROOF.top, deepZ + 1.6], [NOTCH.from, ROOF.top, deepZ + 1.6], [0, 0], [0, 1, -1], 2);
  // The ducts: broad humps that bend over the top and run down into the ledge.
  let sides = 9;
  if (quality === "low") {
    sides = 6;
  }
  for (const x of [NOTCH.from + 1.65, NOTCH.from + 4.2]) {
    const path = [[x, foot[1] + 0.2, ledgeZ + 0.1], [x, foot[1] + 2, ledgeZ + 0.9], [x, foot[1] + 5.2, ledgeZ + 4.1], [x, ROOF.top - 1.3, deepZ - 0.8], [x, ROOF.top - 0.2, deepZ + 1], [x, ROOF.top, deepZ + 3.4]];
    shaper.use("pipe", [0.30, 0.30, 0.34]);
    shaper.tube(path, 1.12, sides);
    shaper.use("metal", [0.07, 0.068, 0.075]);
    for (const place of path.slice(1, 5)) {
      shaper.lathe([place[0], place[1] - 0.12, place[2]], [[1.2, 0], [1.2, 0.24]], sides);
    }
  }
  // The cabin on the ledge.
  const cabin = [NOTCH.from + 2.9, foot[1], foot[2] + 0.9];
  shaper.use("panel", [0.21, 0.205, 0.21]);
  shaper.block(cabin, [3.5, 2.2, 1.6], 0, [1, 1], 1);
  shaper.use("metal", DARK);
  shaper.block([cabin[0] - 0.3, cabin[1] + 0.2, cabin[2] - 0.86], [0.34, 1.9, 0.16]);
  shaper.block([cabin[0] + 1.1, cabin[1] + 1.2, cabin[2] - 0.86], [0.7, 0.6, 0.12]);
  shaper.block([cabin[0], cabin[1] + 2.2, cabin[2]], [3.8, 0.16, 1.9]);
  shaper.use("lamp", [0.45, 1, 0.75], 1.6);
  shaper.block([cabin[0] + 0.5, cabin[1] + 1.55, cabin[2] - 0.86], [0.12, 0.12, 0.1]);
  // The chimney in the notch's east corner.
  const chimney = [NOTCH.to - 0.95, ROOF.top - 3.4, deepZ - 0.6];
  shaper.use("pipe", STEEL);
  shaper.lathe(chimney, [[0.95, 0], [0.95, 3.6], [1.12, 3.7], [1.12, 4.1], [0.86, 4.25], [0.86, 4.7], [0, 4.75]], 12);
  shaper.use("metal", DARK);
  const deck = chimney[1] + 4.75;
  shaper.lathe([chimney[0], deck + 0.9, chimney[2]], [[0.92, 0], [0.92, 0.07]], 10);
  for (let post = 0; post < 5; post += 1) {
    const angle = post * 1.257;
    shaper.block([chimney[0] + Math.sin(angle) * 0.9, deck - 0.1, chimney[2] + Math.cos(angle) * 0.9], [0.06, 1.06, 0.06]);
  }
  addAerial(shaper, [chimney[0] - 0.3, deck, chimney[2]], 5.6);
}

// A thin mast with crossbars and a red lamp at its top.
function addAerial(shaper, at, tall) {
  shaper.use("metal", [0.06, 0.06, 0.065]);
  shaper.tube([at, [at[0] + 0.05, at[1] + tall * 0.6, at[2]], [at[0] - 0.04, at[1] + tall, at[2]]], 0.08, 5, 0.035);
  const bars = [[0.32, 0.5, 0.1], [0.46, 0.34, -0.14], [0.6, 0.62, 0.2], [0.68, 0.4, -0.05], [0.8, 0.3, 0.12], [0.92, 0.18, 0]];
  for (const [share, wide, shift] of bars) {
    shaper.block([at[0] + shift, at[1] + tall * share, at[2]], [wide, 0.06, 0.06], share * 9);
    shaper.block([at[0] + shift + wide * 0.4, at[1] + tall * share - 0.18, at[2]], [0.1, 0.36, 0.1], share * 9);
  }
  shaper.use("lamp", [1, 0.10, 0.06], 5);
  shaper.block([at[0] - 0.04, at[1] + tall, at[2]], [0.13, 0.16, 0.13]);
}

// Machines in the bay: white boxes, tanks on their side, pipes and lamps.
function addMachines(shaper, random, quality) {
  const spots = [];
  let x = -40;
  while (x < PORCH.x - PORCH.low - 1.2) {
    spots.push({ side: -1, x });
    x += 0.75 + random();
  }
  x = PORCH.x + PORCH.low + 1.2;
  while (x < SHELL.bend) {
    spots.push({ side: -1, x });
    x += 0.75 + random();
  }
  for (let bend = 0.02; bend < 0.86; bend += 0.009 + random() * 0.011) {
    spots.push({ bend });
  }
  const colours = [PALE, STEEL, [0.30, 0.29, 0.28], DARK, [0.21, 0.23, 0.22]];
  for (const [index, spot] of spots.entries()) {
    const at = placeAt(spot, 0.45, BAY.low);
    const outward = unitOf([outwardOf(at)[0], 0, outwardOf(at)[2]]);
    const turn = Math.atan2(outward[0], outward[2]);
    const kind = Math.floor(random() * 6);
    const colour = colours[Math.floor(random() * colours.length)];
    if (kind < 3) {
      const tall = 0.7 + random() * 1.6;
      shaper.use("panel", colour);
      shaper.block(at, [0.6 + random() * 0.9, tall, 0.9], turn);
      if (quality !== "low") {
        shaper.use("metal", DARK);
        shaper.block([at[0] + outward[0] * 0.46, at[1] + tall * 0.35, at[2] + outward[2] * 0.46], [0.4, tall * 0.35, 0.06], turn);
      }
      if (index % 5 === 0) {
        shaper.use("lamp", [0.35, 1, 0.72], 2.4);
        shaper.block([at[0] + outward[0] * 0.5, at[1] + tall * 0.8, at[2] + outward[2] * 0.5], [0.1, 0.1, 0.06], turn);
      }
    } else if (kind < 5) {
      const half = 0.6 + random() * 0.6;
      const high = 0.7 + random() * 1.1;
      const along = [outward[2], 0, -outward[0]];
      const ends = [-half, -half * 0.8, half * 0.8, half].map((share) => { return [at[0] + along[0] * share, at[1] + high, at[2] + along[2] * share]; });
      shaper.use("pipe", colour);
      shaper.tube(ends, 0.36 + random() * 0.18, 8);
      shaper.use("metal", DARK);
      shaper.block(at, [0.3, high, 0.4], turn);
    } else {
      shaper.use("metal", STEEL);
      shaper.block(at, [0.16, BAY.high - BAY.low, 0.3], turn);
      shaper.block([at[0], at[1] + 1.1, at[2]], [1.5, 0.12, 0.12], turn);
    }
  }
  // Pipes all along the back of the bay.
  shaper.use("pipe", [0.13, 0.12, 0.12]);
  for (const [inset, y, radius] of [[1, 2.55, 0.16], [1.15, 2.1, 0.1], [1, 0.95, 0.2]]) {
    shaper.tube([...frontSpots(PORCH.x + PORCH.low, SHELL.bend, 6), ...endSpots(6, -20)].map((spot) => { return placeAt(spot, inset, y); }), radius, 5);
    shaper.tube(frontSpots(-44, PORCH.x - PORCH.low, 9).map((spot) => { return placeAt(spot, inset, y); }), radius, 5);
  }
}

// The slots in the upper wall, each a dark hole with a frame and machines, and
// the long ones by the banner with a pipe in them.
function addSlots(shaper) {
  const slots = [[{ bend: 0.24 }, 1.3], [{ bend: 0.16 }, 2.7], [{ bend: 0.09 }, 1.6], [{ bend: 0.33 }, 1.8], [{ bend: 0.45 }, 2.6], [{ side: -1, x: -20 }, 5.2], [{ side: -1, x: -28.5 }, 4.6], [{ side: 1, x: 2 }, 3], [{ side: 1, x: -14 }, 4]];
  for (const [spot, wide] of slots) {
    const at = placeAt(spot, 0, 6);
    const outward = unitOf([outwardOf(at)[0], 0, outwardOf(at)[2]]);
    const turn = Math.atan2(outward[0], outward[2]);
    // A block just in front of the wall, `aside` along it and `high` up.
    function put(name, colour, aside, high, size, forward, glow = 0) {
      shaper.use(name, colour, glow);
      shaper.block([at[0] + outward[2] * aside + outward[0] * forward, at[1] + high, at[2] - outward[0] * aside + outward[2] * forward], size, turn);
    }
    put("metal", [0.012, 0.011, 0.014], 0, 0, [wide, 1.1, 0.2], 0);
    put("metal", STEEL, 0, 1.08, [wide + 0.5, 0.2, 0.5], 0.16);
    put("metal", STEEL, 0, -0.16, [wide + 0.4, 0.16, 0.36], 0.12);
    put("metal", STEEL, -wide / 2 - 0.1, -0.1, [0.2, 1.3, 0.42], 0.12);
    put("metal", STEEL, wide / 2 + 0.1, -0.1, [0.2, 1.3, 0.42], 0.12);
    put("panel", PALE, -wide * 0.24, 0.08, [wide * 0.3, 0.55, 0.26], 0.12);
    put("pipe", [0.24, 0.23, 0.23], wide * 0.2, 0.3, [wide * 0.42, 0.34, 0.3], 0.14);
    put("lamp", [0.4, 1, 0.8], wide * 0.02, 0.35, [0.09, 0.09, 0.06], 0.3, 2);
  }
}

// The porch: its slanted sides, ceiling, back wall with the round-marked door,
// the ladder on its west side, icicles and rags.
function addPorch(shaper, random, step) {
  const { x, front, back, floor } = PORCH;
  const ceiling = EAVE - 0.1;
  const wall = [0.135, 0.105, 0.098];
  shaper.use("panel", wall);
  for (const side of [-1, 1]) {
    const rows = [floor, BAY.high, ceiling].map((y) => { return [x + side * porchHalfAt(y), y]; });
    for (let row = 0; row < 2; row += 1) {
      const [lowX, lowY] = rows[row];
      const [highX, highY] = rows[row + 1];
      shaper.quad([lowX, lowY, front], [lowX, lowY, back], [highX, highY, back], [highX, highY, front], [0, lowY], [-side, 0, 0], step);
    }
    // The thick frame of the opening.
    shaper.use("metal", [0.13, 0.11, 0.105]);
    shaper.tube([[x + side * PORCH.low, floor, front - 0.05], [x + side * PORCH.low, BAY.high, front - 0.05], [x + side * PORCH.high, ceiling, front - 0.05]], 0.2, 6);
    shaper.use("panel", wall);
  }
  shaper.quad([x - PORCH.high, ceiling, front], [x + PORCH.high, ceiling, front], [x + PORCH.high, ceiling, back], [x - PORCH.high, ceiling, back], [0, 0], [0, -1, 0], step);
  // The back wall, left open where the gate stands ajar.
  const [left, right] = [GATE.x - GATE_WIDE, GATE.x + GATE_WIDE];
  for (const [from, to, low, high] of [[x - PORCH.low, left, floor, ceiling], [right, x + PORCH.low, floor, ceiling], [left, right, GATE.top, ceiling]]) {
    shaper.quad([from, low, back], [to, low, back], [to, high, back], [from, high, back], [from, low], [0, 0, -1], step);
  }
  shaper.use("deck", [0.23, 0.21, 0.21]);
  shaper.quad([x - PORCH.low, floor, front - 1.4], [x + PORCH.low, floor, front - 1.4], [x + PORCH.low, floor, back], [x - PORCH.low, floor, back], [0, 0], [0, 1, 0], step * 0.7);
  // Ribs and seams on the back wall.
  shaper.use("metal", [0.16, 0.125, 0.11]);
  for (const aside of [-6, -3.6, 6.4]) {
    shaper.block([x + aside, floor, back - 0.12], [0.22, ceiling - floor, 0.24]);
  }
  shaper.block([x, GATE.top + 0.55, back - 0.16], [15, 0.3, 0.32]);
  addGate(shaper, floor, back);
  addDrift(shaper, floor, back);
  // Yellow and white rails: the ladder that leans on the west jamb.
  for (const [aside, colour] of [[0.1, [0.62, 0.40, 0.03]], [0.75, [0.55, 0.53, 0.50]]]) {
    shaper.use("panel", colour);
    shaper.tube([[x - PORCH.low - 0.4 + aside, 2.4, front - 0.35], [x - PORCH.high + aside, ceiling, front - 0.35]], 0.14, 4);
  }
  shaper.use("metal", STEEL);
  for (let rung = 0.06; rung < 0.98; rung += 0.085) {
    const [rungX, rungY] = between([x - PORCH.low - 0.3, 2.4], [x - PORCH.high + 0.1, ceiling], rung).slice(0, 2);
    shaper.tube([[rungX, rungY, front - 0.35], [rungX + 0.65, rungY, front - 0.35]], 0.045, 4);
  }
  // Icicles under the eave: thick by the lamp, thinner further on.
  for (let index = 0; index < 64; index += 1) {
    let iceX = x + 5.4 - random() ** 2 * 8;
    let long = 0.3 + random() ** 2 * 2.4;
    if (index > 38) {
      iceX = -34 + random() * 56;
      long = 0.2 + random() * 0.6;
    }
    const foot = placeAt({ side: -1, x: Math.min(iceX, SHELL.bend) }, -0.75, EAVE - 0.25);
    shaper.use("icicle", [0.42, 0.52, 0.64]);
    shaper.tube([foot, [foot[0] + 0.03, foot[1] - long * 0.5, foot[2]], [foot[0], foot[1] - long, foot[2]]], 0.06 + long * 0.045, 4, 0.01);
  }
  // Torn cloths that hang in the porch.
  addCloth(shaper, [x - 0.4, 8.1, back - 0.9], [1.7, 0, 0.2], 5.4, 5, 0.1);
  addCloth(shaper, [x - 4.4, 8, front + 2.6], [-1.6, -0.2, -2.6], 4, 8, 0.14);
}

// Snow that blew in and lies right of the gate, highest in the corner.
function addDrift(shaper, floor, back) {
  const [rows, columns] = [9, 14];
  const [west, east] = [PORCH.x - PORCH.low + 0.3, GATE.x - GATE.half - 0.15];
  shaper.use("snow", [0.60, 0.66, 0.78]);
  const spots = Array.from({ length: rows + 1 }, (unused, row) => {
    return Array.from({ length: columns + 1 }, (nothing, column) => {
      const share = column / columns;
      const x = west + (east - west) * share;
      const deep = 5.4 - 2.6 * share + Math.sin(column * 1.3) * 0.35;
      const out = row / rows;
      const ripple = 1 + 0.16 * Math.sin(column * 1.9 + row * 1.1) + 0.1 * Math.sin(column * 0.7 - row * 2.3);
      const height = (1.05 - 0.72 * share) * (1 - out) ** 1.6 * ripple;
      return { at: [x, floor - 0.06 + height + 0.1 * Math.sin(Math.PI * out), back - 0.03 - deep * out], sheet: [x, deep * out] };
    });
  });
  shaper.net(spots, () => { return [0, 1, 0]; });
}

// The tall gate in the back wall: two leaves that stand ajar, with half of a round
// relief on each, and the frame round them.
function addGate(shaper, floor, back) {
  const { half, top, x } = GATE;
  const wide = GATE_WIDE - half;
  for (const side of [-1, 1]) {
    const middle = x + side * (half + wide / 2);
    shaper.use("panel", [0.125, 0.07, 0.062]);
    shaper.block([middle, floor, back + 0.02], [wide, top - floor, 0.34], 0, [1, 1], 0.9);
    // Panels, bolts and a worn edge along the gap.
    shaper.use("panel", [0.075, 0.042, 0.038]);
    shaper.block([middle + side * 0.12, floor + 0.35, back - 0.19], [wide * 0.62, 0.7, 0.1]);
    shaper.block([middle + side * 0.12, top - 0.95, back - 0.19], [wide * 0.62, 0.7, 0.1]);
    shaper.use("metal", [0.12, 0.095, 0.085]);
    shaper.block([x + side * (half + 0.09), floor, back - 0.18], [0.18, top - floor, 0.12]);
    for (let bolt = 0; bolt < 7; bolt += 1) {
      shaper.block([x + side * (half + 0.09), floor + 0.4 + bolt * 0.76, back - 0.26], [0.07, 0.07, 0.06]);
    }
    const facing = Math.PI * Number(side < 0);
    for (const [outer, inner, shade, out] of [[1.62, 1.36, 0.19, 0.21], [1.08, 0.80, 0.16, 0.22], [0.40, 0, 0.07, 0.23]]) {
      shaper.use("panel", [shade, shade * 0.6, shade * 0.52]);
      addDisc(shaper, [x + side * half, 2.9, back - out], outer, inner, [facing - Math.PI / 2, facing + Math.PI / 2]);
    }
    // The frame beside it, thick, with a step.
    shaper.use("metal", [0.10, 0.08, 0.075]);
    shaper.block([x + side * (GATE_WIDE + 0.16), floor, back - 0.16], [0.36, top + 0.3 - floor, 0.44]);
    shaper.use("metal", [0.19, 0.15, 0.135]);
    shaper.block([x + side * (GATE_WIDE + 0.42), floor, back - 0.1], [0.2, top + 0.5 - floor, 0.3]);
  }
  shaper.use("metal", [0.10, 0.08, 0.075]);
  shaper.block([x, top + 0.02, back - 0.16], [GATE_WIDE * 2 + 0.68, 0.34, 0.44]);
}

// A flat ring on the back wall of the porch, or a part of one.
function addDisc(shaper, at, outer, inner, [start, end]) {
  const pieces = 14;
  for (let side = 0; side < pieces; side += 1) {
    const angles = [side, side + 1].map((index) => { return start + ((end - start) * index) / pieces; });
    const spots = [[angles[0], inner], [angles[1], inner], [angles[1], outer], [angles[0], outer]].map(([angle, reach]) => {
      return [at[0] + Math.cos(angle) * reach, at[1] + Math.sin(angle) * reach, at[2]];
    });
    shaper.quad(...spots, [side, 0], [0, 0, -1]);
  }
}

// A cloth that hangs from `at` along `wide` for `tall` metres, in folds, with
// a torn lower edge.
function addCloth(shaper, at, wide, tall, columns, dark) {
  const rows = 7;
  const across = columns * 2;
  shaper.use("cloth", [dark * 2.1, dark * 1.7, dark * 1.35]);
  const spots = Array.from({ length: rows + 1 }, (unused, row) => {
    return Array.from({ length: across + 1 }, (nothing, column) => {
      const share = column / across;
      const fall = (row / rows) * tall * (0.82 + 0.18 * Math.abs(Math.sin(column * 2.3 + tall)));
      const fold = Math.sin(column * 1.9 + tall) * 0.14 * (0.4 + row / rows);
      return { at: [at[0] + wide[0] * share * (1 - row * 0.03), at[1] + wide[1] * share - fall - Math.sin(share * Math.PI) * 0.35, at[2] + wide[2] * share + fold], sheet: [share * 3, fall] };
    });
  });
  // The folds are in the shader; the cloth itself faces the court.
  const facing = unitOf([wide[2], 0.05, -Math.abs(wide[0])]);
  shaper.net(spots, () => { return facing; }, { normalOf() { return facing; } });
}

// The House's great banner on the wall right of the porch (pictures 02 and 06).
// The shader paints its mark, from [0, 0] at its lower left to [1, 1].
function addBanner(shaper) {
  const rows = 12;
  const columns = 14;
  shaper.use("banner", [0.21, 0.195, 0.18]);
  const spots = Array.from({ length: rows + 1 }, (unused, row) => {
    return Array.from({ length: columns + 1 }, (nothing, column) => {
      const share = column / columns;
      const down = row / rows;
      const narrow = 1 - 0.26 * Math.sin(Math.min(1, down * 1.5) * Math.PI * 0.5);
      const sag = Math.sin(share * Math.PI) * 0.9 * (1 - down);
      const torn = Math.abs(Math.sin(column * 5.1)) * 0.5 * down;
      const fold = (Math.sin(column * 1.7 + row * 0.35) + Math.sin(column * 0.8 - row * 0.5) * 0.8) * 0.06;
      return { at: [-19.6 + (0.5 - share) * 4.9 * narrow, 7.2 - down * 8 - sag + torn, PORCH.front - 0.7 + fold], sheet: [share, 1 - down] };
    });
  });
  shaper.net(spots, () => { return [0, 0, -1]; }, { normalOf() { return [0, 0.05, -1]; } });
  shaper.use("metal", STEEL);
  shaper.tube([[-22.6, 7.35, PORCH.front - 0.65], [-19.6, 7.15, PORCH.front - 0.7], [-16.6, 7.35, PORCH.front - 0.65]], 0.07, 5);
}

// Things that stand on the flat top, which no picture shows: vents, a hatch and
// a run of pipe, all half under snow.
function addTop(shaper, random, step) {
  for (let index = 0; index < 11; index += 1) {
    const x = -34 + index * 5.4 + random() * 3;
    const z = -10 + random() * 14;
    if (index % 2 === 0) {
      shaper.use("pipe", STEEL);
      shaper.lathe([x, ROOF.top - 0.1, z], [[0.7, 0], [0.7, 0.9], [1.05, 1], [0.95, 1.35], [0, 1.5]], 9);
    } else {
      shaper.use("panel", [0.15, 0.145, 0.15]);
      shaper.block([x, ROOF.top - 0.2, z], [1.6 + random() * 2, 0.7 + random() * 0.8, 1.4 + random()], random() * 0.2, [0.95, 0.95], step);
    }
  }
  shaper.use("pipe", [0.12, 0.115, 0.12]);
  shaper.tube([[-30, ROOF.top + 0.5, 3], [-8, ROOF.top + 0.5, 3.6], [12, ROOF.top + 0.5, 2], [18, ROOF.top + 0.4, -3]], 0.3, 6);
}

// A flat ring at a height, from the lab's own wall out to the building's, or to where
// the part of it round the hall ends.
function addRing(shaper, y, inset) {
  const middle = [HALL_AT.x, HALL_AT.z];
  const inner = outlinePoints(0.3, 24).map(([hallX, hallZ]) => { const { x, z } = toBuilding(hallX, hallZ); return [x, z]; });
  const rows = [[], [], []];
  // Straight lines from the lab's corners to the far ends of the building.
  const angles = [...inner.map(([x, z]) => { return Math.atan2(z - middle[1], x - middle[0]); }), ...[[SHELL.west, -1], [SHELL.west, 1], [CUT_EAST, -1], [CUT_EAST, 1]].map(([x, side]) => { return Math.atan2(SHELL.middle + side * deepAt(x) - middle[1], x - middle[0]); })];
  for (let index = 0; index < 90; index += 1) {
    angles.push((index / 90 - 0.5) * Math.PI * 2);
  }
  angles.sort((first, second) => { return first - second; });
  angles.push(angles[0] + Math.PI * 2);
  for (const angle of angles) {
    const way = [Math.cos(angle), Math.sin(angle)];
    // How far one can go this way until 'isOut' says so.
    const [near, far] = [
      (x, z) => { return !isInside(inner, x, z); },
      (x, z) => { return shellGapAt(x, z) > -inset || x > CUT_EAST; },
    ].map((isOut) => {
      let low = 0;
      let high = 90;
      for (let round = 0; round < 22; round += 1) {
        const reach = (low + high) / 2;
        if (isOut(middle[0] + way[0] * reach, middle[1] + way[1] * reach)) {
          high = reach;
        } else {
          low = reach;
        }
      }
      return low;
    });
    [near, (near + far) / 2, far].forEach((reach, row) => {
      const x = middle[0] + way[0] * reach;
      const z = middle[1] + way[1] * reach;
      rows[row].push({ at: [x, y, z], sheet: [x, z] });
    });
  }
  shaper.net(rows, () => { return [0, 1, 0]; });
}

// The floor of the dark space between the building's wall and the lab, the lid
// that is seen where the building is cut open, and the end in the ice.
function addInside(shaper, step) {
  shaper.use("deck", [0.07, 0.07, 0.075]);
  addRing(shaper, HALL_AT.y - 0.36, 0.3);
  shaper.use("section", [0.1, 0.1, 0.1]);
  // A hand under the top of the lab's own door block, which reaches into it.
  addRing(shaper, CUT_HIGH - 0.06, 0);
  // The west end, which stands in the ice.
  const [near, distant] = [placeAt({ side: -1, x: SHELL.west }, 0, 0)[2], placeAt({ side: 1, x: SHELL.west }, 0, 0)[2]];
  const front = placeAt({ side: -1, x: SHELL.west }, ROOF.inset, 0)[2];
  const back = placeAt({ side: 1, x: SHELL.west }, ROOF.inset, 0)[2];
  shaper.use("wall", RUST);
  shaper.quad([SHELL.west, WALL_FOOT, near], [SHELL.west, WALL_FOOT, distant], [SHELL.west, EAVE, distant], [SHELL.west, EAVE, near], [0, WALL_FOOT], [-1, 0, 0], step * 3);
  shaper.quad([SHELL.west, EAVE, near], [SHELL.west, EAVE, distant], [SHELL.west, ROOF.top, back], [SHELL.west, ROOF.highTop, front], [0, EAVE], [-1, 0, 0], step * 3);
  // Where the open part ends, a wall shuts off the rest.
  shaper.use("section", [0.05, 0.05, 0.055]);
  const [first, last] = [placeAt({ side: -1, x: CUT_EAST }, 0, 0)[2], placeAt({ side: 1, x: CUT_EAST }, 0, 0)[2]];
  const [high, low] = [placeAt({ side: -1, x: CUT_EAST }, ROOF.inset, 0)[2], placeAt({ side: 1, x: CUT_EAST }, ROOF.inset, 0)[2]];
  shaper.quad([CUT_EAST, CUT_HIGH - 0.06, first], [CUT_EAST, CUT_HIGH - 0.06, last], [CUT_EAST, EAVE, last], [CUT_EAST, EAVE, first], [0, 0], [-1, 0, 0], step * 3);
  shaper.quad([CUT_EAST, EAVE, first], [CUT_EAST, EAVE, last], [CUT_EAST, ROOF.top, low], [CUT_EAST, ROOF.highTop, high], [0, 0], [-1, 0, 0], step * 3);
}

// What of the building throws shadows: its lower and its upper half, cut by
// planes all round, with the porch left open.
function addShadows(shaper) {
  const middle = [-80, 2, SHELL.middle];
  // Planes round the building, `inset` metres in from its wall, that lean by `lean`.
  function planesRound(lean, height, inset = 0) {
    const planes = [];
    for (let index = 0; index < 20; index += 1) {
      const angle = (index / 20) * Math.PI * 2;
      const [across, deep] = [Math.cos(angle), Math.sin(angle)];
      let far = SHELL.bend * across + Math.hypot(SHELL.wide * across, SHELL.deep * deep);
      if (across < -0.01) {
        far = SHELL.west * across + SHELL.deep * Math.abs(deep);
      }
      far += SHELL.middle * deep - inset;
      const [flat, up] = lean;
      planes.push([across * flat, up, deep * flat, far * flat + height * up]);
    }
    return planes;
  }
  const round = planesRound([1, 0], 0);
  const slope = unitOf([ROOF.top - EAVE, ROOF.inset, 0]);
  const reach = 140;
  // The upper wall and the foot stand out; the bay between them lies back.
  const inner = planesRound([1, 0], 0, BAY.deep);
  for (const planes of [[...inner, [0, 1, 0, EAVE]], [...round, [0, 1, 0, EAVE], [0, -1, 0, -BAY.high]]]) {
    shaper.solid([...planes, [0, 0, -1, -PORCH.back]], middle, reach);
    shaper.solid([...planes, [0, 0, 1, PORCH.back], [-1, 0, 0, -(PORCH.x + PORCH.low)]], middle, reach);
    shaper.solid([...planes, [0, 0, 1, PORCH.back], [1, 0, 0, PORCH.x - PORCH.low]], middle, reach);
  }
  shaper.solid([...round, [0, 1, 0, -0.3]], middle, reach);
  shaper.solid([...planesRound([slope[0], slope[1]], EAVE), [0, 1, 0, ROOF.top], [0, -1, 0, -EAVE]], middle, reach);
}

// Builds the whole building: what stands on the ground into `walls`, and all
// that goes when it opens into `roof`. `rest` lets the page breathe.
export async function buildBuilding(walls, roof, quality, rest) {
  const random = makeRandom(2020);
  const step = STEPS[quality];
  addShadows(walls);
  addWalls(walls, step);
  addRoof(roof, step, ROOF_ROWS[quality]);
  await rest();
  addNotch(roof, quality);
  addTop(roof, random, step);
  addMachines(walls, random, quality);
  await rest();
  addSlots(walls);
  addPorch(walls, random, Math.min(step, 1.3));
  addBanner(walls);
  addInside(walls, step);
}

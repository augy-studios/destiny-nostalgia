// The town of Reestablish Power from outside: ground, buildings, roofs, the hatch with its block, the
// canyon and the Spire. Modelled after the pictures of the real one; the numbers in brackets are theirs.
// x runs to the right, y up and z towards the canyon, so the Spire stands at the far end of -z.
//
// Built once into one mesh for each paint. What stands inside the buildings is in
// reestablish-power-scene-rooms.js, and cables and nodes are in reestablish-power-scene-cables.js.

import { add, createShaper } from "./reestablish-power-scene-shapes.js";
import { createRandom } from "./reestablish-power-scene-paint.js";
import { BLACK, crate, drum, generator, lattice, loosePlate, lyingTank, OCHRE, ORANGE, pallet, railing, RUSTED, scatter, scrap } from "./reestablish-power-scene-parts.js";

export const ROOF = 7;
// The hatch: its middle in z and half its size. Its block stands behind it, towards the Spire.
export const HATCH_MIDDLE = 7.6;
export const HATCH_HALF = 5.5;

// The buildings: how far their yellow band reaches. side is -1 for the left of the street.
export const BUILDINGS = {
  leftSpire: { side: -1, front: 13, back: 29, near: -8, far: 17 },
  leftCanyon: { side: -1, front: 13, back: 29, near: 23, far: 50 },
  leftSmall: { side: -1, front: 15.5, back: 26, near: 54, far: 69 },
  rightSpire: { side: 1, front: 13, back: 30, near: -8, far: 17 },
  rightCanyon: { side: 1, front: 13, back: 30, near: 23, far: 50 },
};

// The rooms on the roofs: [left, right, near, far]. All of them open towards the Spire.
export const ROOF_ROOMS = {
  top: [-28, -20.1, 7.6, 16.1],
  small: [-24.6, -16.3, 55.8, 66.4],
  lab: [19.3, 28.4, 7.4, 16.2],
  hut: [20.2, 28.2, 44, 49.6],
};

/* A soft noise in code, for the shapes of sand and rock. */

function hash(x, y, z) {
  let value = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177);
  value = Math.imul(value ^ (value >>> 13), 1103515245);
  return ((value ^ (value >>> 16)) >>> 0) / 4294967296;
}
export function noiseAt(x, y, z) {
  const [left, low, near] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const parts = [x - left, y - low, z - near].map((value) => { return value * value * (3 - 2 * value); });
  let total = 0;
  for (let index = 0; index < 8; index += 1) {
    const [right, up, far] = [index % 2, Math.floor(index / 2) % 2, Math.floor(index / 4)];
    let share = 1;
    [right, up, far].forEach((isFar, axis) => {
      if (isFar === 1) {
        share *= parts[axis];
      } else {
        share *= 1 - parts[axis];
      }
    });
    total += hash(left + right, low + up, near + far) * share;
  }
  return total;
}
function smooth(low, high, value) {
  const share = Math.min(1, Math.max(0, (value - low) / (high - low)));
  return share * share * (3 - 2 * share);
}

// How high the sand lies at a place. Flat round the hatch, blown up against the walls.
export function groundAt(x, z) {
  const across = Math.abs(x);
  let height = (noiseAt(x * 0.16, 3, z * 0.16) - 0.42) * 0.55 * smooth(7.5, 12, across);
  height += (noiseAt(x * 0.5, 7, z * 0.5) - 0.5) * 0.07;
  // The dune before the back of the right building (3-1), and the drift in the corner by the boxes (4-5).
  height += 1.05 * Math.exp(-(((x - 24) / 5) ** 2 + ((z + 13) / 3) ** 2));
  height += 1.15 * Math.exp(-(((x - 20.6) / 2) ** 2 + ((z - 24) / 1.8) ** 2)) + 0.6 * Math.exp(-(((x - 15.4) / 1.5) ** 2 + ((z - 25) / 1.1) ** 2));
  height += 0.5 * Math.exp(-(((x + 13) / 4) ** 2 + ((z - 45) / 4) ** 2));
  // Open desert past the last buildings.
  const open = Math.max(smooth(-13, -40, z), smooth(56, 72, z));
  height += open * (noiseAt(x * 0.045, 11, z * 0.045) - 0.35) * 2.6 * smooth(3, 16, across + Math.abs(z) * 0.04);
  height *= smooth(0.4, 3, Math.max(across - 6.4, Math.abs(z - 5) - 9.5));
  for (const { side, front, back, near, far } of Object.values(BUILDINGS)) {
    const inX = x * side;
    if (inX > front + 3.6 && inX < back - 1 && z > near + 1.4 && z < far - 1.4) {
      return -14;
    }
  }
  return height;
}

// How much sand there is instead of slabs: least down the middle of the street (01).
function sandAt([x, , z]) {
  const patches = noiseAt(x * 0.13, 5, z * 0.13);
  const street = Math.exp(-((x / 9.5) ** 4)) * smooth(94, 74, z) * smooth(13, 22, z);
  // By the hatch the sand has it, but for a few slabs before the block (03).
  const byHatch = Math.exp(-((x / 6) ** 2)) * smooth(-26, -10, z) * smooth(22, 13, z);
  return 0.9 - street * (0.62 + patches * 0.36) - byHatch * (0.3 + patches * 0.5);
}

function buildGround(shaper) {
  shaper.use("slab");
  const step = 1.3 / shaper.detail ** 0.74;
  function patch(left, right, near, far, size) {
    const columns = Math.max(1, Math.round((right - left) / size));
    const lines = Math.max(1, Math.round((far - near) / size));
    const rows = [];
    for (let row = 0; row <= lines; row += 1) {
      const z = far - (row / lines) * (far - near);
      rows.push(Array.from({ length: columns + 1 }, (unused, column) => {
        const x = left + (column / columns) * (right - left);
        return [x, groundAt(x, z), z];
      }));
    }
    shaper.grid(rows, { sandAt, isLeftOut: ([, y]) => { return y < -10; } });
  }
  const [low, high] = [HATCH_MIDDLE - HATCH_HALF - 0.35, HATCH_MIDDLE + HATCH_HALF + 0.35];
  const edge = HATCH_HALF + 0.35;
  patch(-44, -edge, -40, 100, step);
  patch(edge, 44, -40, 100, step);
  patch(-edge, edge, -40, low, step);
  patch(-edge, edge, high, 100, step);
  // The desert, coarser and coarser.
  patch(-170, 170, -330, -39.5, 9 / shaper.detail ** 0.4);
}

/* The buildings. */

// The way round a building's edge, against the clock from above, `out` metres outside it.
// Every place comes with the way out from the wall there.
function edgeOf({ side, front, back, near, far }, out, { radius = 3.4, step = 1.6, turns = 7 } = {}) {
  const [left, right] = [Math.min(side * front, side * back), Math.max(side * front, side * back)];
  const corners = [[right, far, 90], [right, near, 0], [left, near, -90], [left, far, 180]];
  const places = [];
  corners.forEach(([x, z, from], index) => {
    const middleX = x - Math.sign(x - (left + right) / 2) * radius;
    const middleZ = z - Math.sign(z - (near + far) / 2) * radius;
    for (let part = 0; part <= turns; part += 1) {
      const angle = ((from - (part / turns) * 90) * Math.PI) / 180;
      const way = [Math.cos(angle), 0, Math.sin(angle)];
      places.push([middleX + way[0] * (radius + out), 0, middleZ + way[2] * (radius + out)]);
    }
    const [nextX, nextZ, nextFrom] = corners[(index + 1) % 4];
    const nextAngle = (nextFrom * Math.PI) / 180;
    const next = [nextX - Math.sign(nextX - (left + right) / 2) * radius + Math.cos(nextAngle) * (radius + out), 0, nextZ - Math.sign(nextZ - (near + far) / 2) * radius + Math.sin(nextAngle) * (radius + out)];
    const last = places[places.length - 1];
    const count = Math.max(1, Math.round(Math.hypot(next[0] - last[0], next[2] - last[2]) / step));
    for (let part = 1; part < count; part += 1) {
      places.push(add(last, add(next, last, -1), part / count));
    }
  });
  return places;
}

// The yellow band round a roof (10), from its lower lip to the flat top. [out, height].
// Its flat face and the slope above it meet in an edge, so each is a piece of its own, with its tint.
const BAND = [
  { tint: [0.7, 0.62, 0.55], rows: [[-0.75, 4.86], [-0.1, 4.9], [0.03, 4.98]] },
  { tint: [0.76, 0.82, 0.86], rows: [[0.03, 4.98], [0.05, 5.4], [0.05, 5.85], [0.03, 6.2]] },
  { tint: [1.5, 1.5, 1.4], rows: [[0.03, 6.2], [-0.05, 6.3], [-0.72, 6.88], [-0.84, 6.96], [-1.15, 7]] },
];

function buildBand(shaper, building, { wear = 1 } = {}) {
  // Fewer pieces where the picture is made for small machines.
  let strutStep = 1;
  let round = { step: 1.6, turns: 7 };
  if (shaper.detail === 1) {
    strutStep = 2;
  }
  if (shaper.detail < 0.5) {
    round = { step: 4.4, turns: 5 };
  } else if (shaper.detail < 1) {
    round = { step: 2.6, turns: 7 };
  }
  function bandRow([out, height]) {
    return edgeOf(building, out, round).map((place) => {
      // Bumps and dents, so that no edge is quite straight.
      const dent = (noiseAt(place[0] * 0.55, height, place[2] * 0.55) - 0.5) * 0.09 * wear;
      const middleX = (building.side * (building.front + building.back)) / 2;
      return [place[0] + Math.sign(place[0] - middleX) * dent, height + dent * 0.25, place[2]];
    });
  }
  for (const { tint, rows } of BAND) {
    shaper.use("yellow", tint, 0.02);
    shaper.grid(rows.map(bandRow), { isRound: true, isLevel: true });
  }
  // The pressed brown edge on top: outside, rim and inside.
  shaper.use("pressed", [1, 1, 1], 0.02);
  const rim = [[-1.15, 6.98], [-1.15, 7.72], [-1.29, 7.72], [-1.29, 6.98]].map(([out, height]) => {
    return edgeOf(building, out, round).map(([x, , z]) => { return [x, height, z]; });
  });
  shaper.grid(rim, { isRound: true, isHard: true });
  // Below the band: a dark gap with struts, and a thin rail that runs round under it.
  shaper.use("steel", [0.4, 0.3, 0.24], 0.02);
  let rail = [[-0.9, 4.32], [-0.42, 4.32], [-0.36, 4.36], [-0.36, 4.5], [-0.42, 4.54], [-0.9, 4.54]];
  if (shaper.detail < 1) {
    rail = [[-0.9, 4.32], [-0.36, 4.32], [-0.36, 4.54], [-0.9, 4.54]];
  }
  rail = rail.map(([out, height]) => {
    return edgeOf(building, out, round).map(([x, , z]) => { return [x, height, z]; });
  });
  shaper.grid(rail, { isRound: true, isHard: true });
  shaper.use("steel", [0.55, 0.49, 0.43]);
  const inner = edgeOf(building, -0.7, round);
  const outer = edgeOf(building, -0.22, round);
  for (let index = 0; index < inner.length; index += strutStep) {
    shaper.beam(add(inner[index], [0, 4.5, 0]), add(outer[index], [0, 5, 0]), 0.09, 0.06);
  }
  // Short white lamps between them, every few metres (10).
  shaper.use("glow", [1.5, 1.36, 1.12]);
  for (let index = 3; index < inner.length; index += 3 * Math.max(1, Math.round(2.6 / (round.step * 1.2)))) {
    shaper.beam(add(inner[index], add(outer[index], inner[index], -1), 0.5).map((value, axis) => { return value + [0, 4.6, 0][axis]; }), add(outer[index], [0, 4.92, 0]), 0.1, 0.07);
  }
  // The pale panels under the overhang (3-1, 4-5).
  shaper.use("steel", [0.6, 0.55, 0.48]);
  const soffit = [[-0.7, 4.94], [-3.2, 4.88]].map(([out, height]) => {
    return edgeOf(building, out, { ...round, radius: 3.5 }).map(([x, , z]) => { return [x, height, z]; });
  });
  shaper.grid(soffit, { isRound: true, isTurned: true });
}

// The flat roof inside the band.
function buildRoof(shaper, { side, front, back, near, far }, sandy) {
  const [left, right] = [Math.min(side * front, side * back) + 1.2, Math.max(side * front, side * back) - 1.2];
  const [low, high] = [near + 1.2, far - 1.2];
  const radius = 2.3;
  let columns = 12;
  let lines = Math.round((high - low) / 1.4);
  if (shaper.detail < 0.4) {
    columns = 8;
    lines = Math.round((high - low) / 2.4);
  }
  const rows = [];
  for (let row = 0; row <= lines; row += 1) {
    rows.push(Array.from({ length: columns + 1 }, (unused, column) => {
      let x = left + (column / columns) * (right - left);
      let z = high - (row / lines) * (high - low);
      const overX = Math.max(0, radius - (x - left), radius - (right - x));
      const overZ = Math.max(0, radius - (z - low), radius - (high - z));
      const far2 = Math.hypot(overX, overZ);
      if (overX > 0 && overZ > 0 && far2 > radius) {
        x -= Math.sign(x - (left + right) / 2) * overX * (1 - radius / far2);
        z -= Math.sign(z - (low + high) / 2) * overZ * (1 - radius / far2);
      }
      // Out of the way of the rooms' own floors.
      const isInRoom = Object.values(ROOF_ROOMS).some(([roomLeft, roomRight, roomNear, roomFar]) => {
        return x > roomLeft && x < roomRight && z > roomNear && z < roomFar;
      });
      if (isInRoom) {
        return [x, ROOF - 0.5, z];
      }
      return [x, ROOF + sandy * 0.35 * Math.max(0, noiseAt(x * 0.3, 2, z * 0.3) - 0.5), z];
    }));
  }
  shaper.use("slab", [1.12, 1.08, 1]);
  shaper.grid(rows, { sandAt: ([x, , z]) => { return 0.12 + sandy * 0.7 * noiseAt(x * 0.2, 9, z * 0.2); } });
}

// A wall that stands back under the roof, with posts, a foot and a beam along its top. It runs
// from [x, z] to [x, z] with its front on the left hand; `doors` are gaps: [from, to] in metres along it.
function buildFacade(shaper, from, to, doors, paint = "dark") {
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const front = [-(to[1] - from[1]) / long, 0, (to[0] - from[0]) / long];
  const right = [(to[0] - from[0]) / long, 0, (to[1] - from[1]) / long];
  shaper.within({ at: [from[0], 0, from[1]], right, up: [0, 1, 0], front }, () => {
    const top = 4.92;
    const stops = [0];
    for (const [start, end] of doors) {
      stops.push(start, end);
    }
    stops.push(long);
    for (let index = 0; index < stops.length; index += 2) {
      const [start, end] = [stops[index], stops[index + 1]];
      if (end - start < 0.05) {
        continue;
      }
      shaper.use(paint, [1, 1, 1], 0.03);
      shaper.face([[start, -0.5, 0], [end, -0.5, 0], [end, top, 0], [start, top, 0]]);
      shaper.use("steel", [0.3, 0.27, 0.25], 0.12);
      shaper.box([(start + end) / 2, 0.12, 0.12], [end - start, 0.3, 0.26]);
      // A finger behind the front of the posts.
      shaper.box([(start + end) / 2, 4.2, 0.08], [end - start, 0.22, 0.24]);
      // Posts at uneven steps, some of them ochre.
      let place = start + 0.15;
      let count = index;
      while (place < end - 0.1) {
        let tint = [0.62, 0.55, 0.49];
        let wide = 0.24;
        if (count % 4 === 1) {
          tint = [1.35, 0.92, 0.42];
          wide = 0.7;
        }
        shaper.use("steel", tint, 0.04);
        shaper.box([place, 2.3, 0.1], [wide, 4.7, 0.24], { bevel: 0.04 });
        if (count % 2 === 0 && place + 1.2 < end) {
          // A pale little vent near the ground (10).
          shaper.use("cells", [1.7, 1.55, 1.3]);
          shaper.box([place + 0.75, 0.85, 0.06], [0.7, 0.46, 0.1], { cells: { front: "vent" } });
        }
        place += [3.1, 2.4, 2.9, 3.4][count % 4];
        count += 1;
      }
    }
    doors.forEach(([start, end]) => {
      buildDoorFrame(shaper, start, end, top, paint);
    });
  });
}

// A wide doorway: ochre and grey posts, a lamp strip under the lintel, crumpled blue sheets (4-4, 10).
function buildDoorFrame(shaper, start, end, top, paint) {
  const high = 3.7;
  shaper.use(paint);
  shaper.face([[start, high, 0], [end, high, 0], [end, top, 0], [start, top, 0]]);
  for (const [x, way] of [[start, 1], [end, -1]]) {
    shaper.use("brown", [1.3, 1.36, 0.95], 0.04);
    shaper.box([x - way * 0.5, 2.2, 0.14], [0.75, 4.6, 0.34], { bevel: 0.05 });
    shaper.use("steel", [0.5, 0.5, 0.52], 0.04);
    shaper.box([x + way * 0.02, high / 2, -0.35], [0.24, high, 1.2], { bevel: 0.04 });
    shaper.use("cells", [0.42, 0.5, 0.68]);
    const inner = x + way * 0.15;
    const [near, far] = [0.2, -1.1];
    if (way > 0) {
      shaper.face([[inner, 0, near], [inner, 0, far], [inner, high - 0.1, far], [inner, high - 0.1, near]], { cell: "sheet" });
    } else {
      shaper.face([[inner, 0, far], [inner, 0, near], [inner, high - 0.1, near], [inner, high - 0.1, far]], { cell: "sheet" });
    }
  }
  shaper.use("cells", [0.34, 0.42, 0.6]);
  shaper.face([[start, high - 0.05, -1.1], [end, high - 0.05, -1.1], [end, high - 0.05, 0.2], [start, high - 0.05, 0.2]], { cell: "sheet" });
  shaper.use("steel", [0.34, 0.33, 0.33]);
  shaper.box([(start + end) / 2, high + 0.08, -0.3], [end - start + 0.4, 0.26, 1.1]);
  shaper.use("glow", [2.6, 3.3, 4.2]);
  shaper.box([(start + end) / 2, high - 0.12, 0.06], [end - start - 0.5, 0.07, 0.07]);
  shaper.use("steel", [0.36, 0.34, 0.32], 0.4);
  shaper.box([(start + end) / 2, 0.03, -0.2], [end - start, 0.14, 1.5]);
}

// The gangways and roof blocks behind the parapets.
function block(shaper, [left, right, near, far], height, { paint = "brown", isOpen = false } = {}) {
  const middle = [(left + right) / 2, ROOF, (near + far) / 2];
  const size = [right - left, height, far - near];
  shaper.within({ at: middle }, () => {
    const [x, z] = [size[0] / 2, size[2] / 2];
    shaper.use(paint, [1, 1, 1], 0.02);
    shaper.face([[-x, 0, z], [x, 0, z], [x, height, z], [-x, height, z]]);
    if (!isOpen) {
      shaper.face([[x, 0, -z], [-x, 0, -z], [-x, height, -z], [x, height, -z]]);
    }
    shaper.face([[x, 0, z], [x, 0, -z], [x, height, -z], [x, height, z]]);
    shaper.face([[-x, 0, -z], [-x, 0, z], [-x, height, z], [-x, height, -z]]);
    shaper.use("steel", [0.27, 0.23, 0.2], 0.04);
    for (const [cornerX, cornerZ] of [[-x, -z], [x, -z], [x, z], [-x, z]]) {
      shaper.box([cornerX, height / 2, cornerZ], [0.28, height, 0.28], { bevel: 0.05 });
    }
    if (isOpen) {
      // Only round the walls, or it would lie over the floor of the room.
      for (const side of [-x, x]) {
        shaper.box([side, 0.1, 0], [0.36, 0.24, size[2] + 0.24], { bevel: 0.05 });
      }
      shaper.box([0, 0.1, -z], [size[0], 0.24, 0.3], { bevel: 0.05 });
      shaper.box([0, 0.1, z], [size[0], 0.24, 0.3], { bevel: 0.05 });
    } else {
      shaper.box([0, 0.1, 0], [size[0] + 0.24, 0.24, size[2] + 0.24], { bevel: 0.05 });
    }
    shaper.use("steel", [0.5, 0.42, 0.34], 0.2);
    shaper.box([0, height + 0.07, 0], [size[0] + 0.5, 0.22, size[2] + 0.5], { bevel: 0.06 });
  });
}

// A room on a roof as it looks from outside: like a block, but open towards the Spire or with a
// doorway there. `gap` is the open part of its front: [left, right, height].
function shell(shaper, [left, right, near, far], height, gap, sideTint) {
  block(shaper, [left, right, near + 0.3, far], height, { isOpen: true });
  shaper.within({ at: [0, ROOF, near] }, () => {
    const [gapLeft, gapRight, gapHigh] = gap;
    shaper.use("brown", [1, 1, 1], 0.02);
    for (const [from, to] of [[left, gapLeft], [gapRight, right]]) {
      if (to - from > 0.1) {
        shaper.face([[to, 0, 0], [from, 0, 0], [from, height, 0], [to, height, 0]]);
      }
    }
    shaper.face([[gapRight, gapHigh, 0], [gapLeft, gapHigh, 0], [gapLeft, height, 0], [gapRight, height, 0]]);
    shaper.use("steel", sideTint, 0.05);
    for (const [x, way] of [[gapLeft, 1], [gapRight, -1]]) {
      shaper.box([x - way * 0.2, gapHigh / 2, 0.05], [0.46, gapHigh, 0.5], { bevel: 0.06 });
    }
    shaper.use("steel", [0.3, 0.27, 0.25], 0.05);
    shaper.box([(gapLeft + gapRight) / 2, gapHigh + 0.12, 0], [gapRight - gapLeft + 0.8, 0.3, 0.6], { bevel: 0.05 });
    shaper.box([(left + right) / 2, 0.1, -0.05], [right - left + 0.2, 0.24, 0.3], { bevel: 0.05 });
  });
}

function buildBuildings(shaper) {
  const { leftSpire, leftCanyon, leftSmall, rightSpire, rightCanyon } = BUILDINGS;
  buildBand(shaper, leftSpire);
  buildBand(shaper, leftCanyon);
  buildBand(shaper, leftSmall, { wear: 1.3 });
  buildBand(shaper, rightSpire);
  buildBand(shaper, rightCanyon);
  buildRoof(shaper, leftSpire, 0.24);
  buildRoof(shaper, leftCanyon, 0.35);
  buildRoof(shaper, leftSmall, 0.3);
  buildRoof(shaper, rightSpire, 0.6);
  buildRoof(shaper, rightCanyon, 0.45);
  // The left side: one long ground floor behind the gap, a doorway on the hatch and one on the street.
  buildFacade(shaper, [-15.6, 17.6], [-15.6, -5.6], [[6.0, 11.2]]);
  buildFacade(shaper, [-15.6, -5.6], [-27, -5.6], []);
  buildFacade(shaper, [-15.6, 47.6], [-15.6, 22.4], [[8.6, 14.6]]);
  buildFacade(shaper, [-17.4, 22.4], [-17.4, 17.6], [], "brown");
  buildFacade(shaper, [-15.6, 22.4], [-17.4, 22.4], []);
  buildFacade(shaper, [-17.4, 17.6], [-15.6, 17.6], []);
  buildFacade(shaper, [-27, 47.6], [-15.6, 47.6], []);
  buildFacade(shaper, [-17.6, 66.6], [-17.6, 56.4], []);
  buildFacade(shaper, [-17.6, 56.4], [-24.6, 56.4], []);
  // The right side.
  buildFacade(shaper, [15.6, -5.6], [15.6, 14.6], []);
  buildFacade(shaper, [27.6, -5.6], [15.6, -5.6], []);
  buildFacade(shaper, [15.6, 14.6], [27.6, 14.6], [], "brown");
  buildFacade(shaper, [15.6, 25.4], [15.6, 47.6], [[2.6, 8.6]]);
  buildFacade(shaper, [27.6, 25.4], [15.6, 25.4], []);
  buildFacade(shaper, [15.6, 47.6], [27.6, 47.6], []);
  buildCorner(shaper);
}

// The inner corner by the boxes (4-5): a second wall closes the gap between the two right buildings,
// and an open steel frame runs round it under the roof.
function buildCorner(shaper) {
  buildFacade(shaper, [21.6, 14.6], [21.6, 25.4], []);
  const rust = [0.6, 0.42, 0.31];
  const [low, high] = [4.55, 5.35];
  // The frame's outer edge, with a round corner where it comes out over the crates.
  const outer = [[19.4, 15], [19.4, 21.4], [18.8, 22.7], [17.6, 23.2], [14.6, 23.2], [13.6, 23.6], [13.1, 24.6], [13, 26]];
  const inner = [[21.5, 15], [21.5, 22], [21.5, 25.2], [18.6, 25.2], [15.4, 25.2], [15.5, 25.3], [15.5, 25.6], [15.5, 26]];
  shaper.use("steel", rust, 0.02);
  for (let index = 0; index < outer.length - 1; index += 1) {
    const [x, z] = outer[index];
    const [nextX, nextZ] = outer[index + 1];
    shaper.beam([x, low, z], [nextX, low, nextZ], 0.22, 0.2);
    shaper.beam([x, high, z], [nextX, high, nextZ], 0.22, 0.2);
    const count = Math.max(1, Math.round(Math.hypot(nextX - x, nextZ - z) / 1.5));
    for (let part = 0; part < count; part += 1) {
      const from = [x + ((nextX - x) * part) / count, 0, z + ((nextZ - z) * part) / count];
      const to = [x + ((nextX - x) * (part + 1)) / count, 0, z + ((nextZ - z) * (part + 1)) / count];
      shaper.beam(add(from, [0, low, 0]), add(to, [0, high, 0]), 0.09);
      shaper.beam(add(from, [0, low, 0]), add(from, [0, high, 0]), 0.09);
    }
    shaper.beam([x, low, z], [inner[index][0], low, inner[index][1]], 0.12);
    shaper.beam([x, low, z], [inner[index + 1][0], low, inner[index + 1][1]], 0.09);
  }
  shaper.beam([21.4, low - 0.2, 15], [21.4, low - 0.2, 25.2], 0.26);
  shaper.beam([21.4, low - 0.2, 25.2], [15.6, low - 0.2, 25.2], 0.26);
  // Ribbed columns on both sides of the node.
  for (const x of [16.3, 19.2]) {
    shaper.use("steel", [0.85, 0.72, 0.56], 0.04);
    shaper.box([x, 2.2, 25.2], [0.5, 4.5, 0.34], { bevel: 0.05 });
    shaper.use("steel", [0.3, 0.27, 0.25]);
    for (const shift of [-0.13, 0, 0.13]) {
      shaper.box([x + shift, 2.4, 25.01], [0.05, 3.6, 0.05]);
    }
  }
}

// The rooms on the roofs are shells here; what's in them is in the rooms' file.
function buildRoofs(shaper) {
  // The Spire end on the left: a long block with three tanks (02, 08), and the open top room.
  block(shaper, [-27, -21.7, -7, 5], 2.9);
  for (const [z, size] of [[-4.6, 1.5], [-1.1, 1.52], [2.4, 1.46]]) {
    drum(shaper, [-24.4, 9.95, z], size, 1.35);
  }
  shaper.use("steel", BLACK, 0.04);
  for (const [z, thick] of [[4.75, 0.2], [4.2, 0.13], [3.85, 0.1]]) {
    shaper.tube([[-21.35, 7.1, z], [-21.3, 8.8, z], [-21.4, 9.75, z], [-22.2, 10, z]], thick, { sides: 9 });
    shaper.tube([[-21.33, 8.1, z], [-21.33, 8.24, z]], thick + 0.05, { sides: 9 });
  }
  // A machine and its pipes left of the block, and a valve on the wall (08).
  shaper.box([-21.9, 7.75, 6.1], [1.7, 1.5, 1.5], { bevel: 0.1 });
  for (const y of [7.5, 7.85, 8.2]) {
    shaper.tube([[-20.95, y, 5.4], [-20.8, y, 6], [-20.95, y, 6.7]], 0.08, { sides: 7 });
  }
  shaper.tube([[-21.6, 9.2, 1.4], [-21.3, 9.2, 1.4], [-21.2, 8.9, 1.4], [-21.2, 7.2, 1.4]], 0.19, { sides: 10 });
  shaper.box([-21.35, 9.25, 1.4], [0.4, 0.34, 0.7], { bevel: 0.06 });
  shaper.use("steel", BLACK, 0.04);
  shaper.tube([[-21.6, 7.3, 1.6], [-21.2, 7.3, 1.2], [-21.2, 7.3, -3], [-21.6, 7.3, -3.4]], 0.12, { sides: 8 });
  // The canyon end on the left: the generator, a round hatch with a bent pipe, and a tall block.
  generator(shaper, [-21.2, ROOF, 32.6], 0);
  block(shaper, [-28.2, -24.4, 37, 47.5], 4.6);
  shaper.use("steel", [0.42, 0.37, 0.33], 0.16);
  shaper.turned([-26.4, ROOF, 27.6], [[1.7, 0], [1.72, 0.45], [1.5, 0.55], [1.45, 0.42], [0.1, 0.44]], 34, { isHard: true });
  shaper.tube([[-26.4, 7.3, 27.6], [-26.4, 8.3, 27.6], [-26.1, 8.75, 27.8], [-24.9, 8.85, 28.4], [-23.9, 8.5, 28.9], [-23.7, 7, 29]], 0.42, { sides: 14 });
  loosePlate(shaper, [-16.8, ROOF, 41.5], 2.2, 24);
  shell(shaper, ROOF_ROOMS.top, 4.3, [-27.4, -20.7, 3.6], [0.42, 0.36, 0.3]);
  shell(shaper, ROOF_ROOMS.small, 4.6, [-24, -16.9, 3.9], [0.42, 0.36, 0.3]);
  shell(shaper, ROOF_ROOMS.lab, 4.5, [20, 27.4, 3.8], [1.05, 0.72, 0.36]);
  shell(shaper, ROOF_ROOMS.hut, 3.7, [23.4, 25.4, 2.5], [0.42, 0.36, 0.3]);
  // The dark plate beside the hut's doorway, where its node hangs (3-2).
  shaper.use("cells", [0.55, 0.52, 0.5]);
  shaper.box([21.5, 8.75, 43.95], [2.1, 3.3, 0.3], { cells: { back: "console" } });
  shaper.use("steel", [0.36, 0.31, 0.27], 0.03);
  for (const x of [20.4, 22.6]) {
    shaper.box([x, 8.8, 43.85], [0.24, 3.6, 0.42], { bevel: 0.05 });
  }
  shaper.box([21.5, 10.45, 43.85], [2.4, 0.3, 0.42], { bevel: 0.05 });
  // The bridge to the small room.
  shaper.use("steel", [0.5, 0.44, 0.38], 0.15);
  for (let z = 49.2; z < 55.4; z += 0.36) {
    shaper.box([-20.4, 7.5, z], [2.3, 0.07, 0.29], { bevel: 0.01 });
  }
  shaper.use("steel", [0.34, 0.3, 0.27], 0.05);
  shaper.beam([-21.6, 7.4, 48.8], [-21.6, 7.4, 55.6], 0.2, 0.26);
  shaper.beam([-19.2, 7.4, 48.8], [-19.2, 7.4, 55.6], 0.2, 0.26);
  railing(shaper, [[-21.6, 7.5, 49], [-21.6, 7.5, 55.4]], 1, [0.75, 0.56, 0.32]);
  railing(shaper, [[-19.2, 7.5, 49], [-19.2, 7.5, 55.4]], 1, [0.75, 0.56, 0.32]);
  // The right canyon end: the low hut (its shell is with the rooms), and two huge tanks beside it (3-2).
  lyingTank(shaper, [17.9, ROOF, 48.4], 2.15, 5.4);
  lyingTank(shaper, [14.2, ROOF, 47.6], 1.6, 4.4);
  shaper.use("steel", [0.3, 0.25, 0.22], 0.05);
  shaper.box([17.9, 8.2, 41.9], [1, 2.4, 0.7], { bevel: 0.08 });
  for (const y of [7.7, 8.35, 9]) {
    shaper.within({ at: [17.9, y, 41.55], tilt: -90 }, () => {
      shaper.turned([0, 0, 0], [[0.27, 0], [0.27, 0.07], [0.2, 0.09], [0.12, 0.03], [0.01, 0.03]], 18, { isHard: true });
    });
  }
  block(shaper, [23.4, 28.6, 26, 33.5], 3.4);
  loosePlate(shaper, [16.4, ROOF, 31], 2.4, -14);
  // The right Spire end: the lab's shell is with the rooms; three tanks on their block again.
  block(shaper, [21.4, 27.6, -6.8, 3.6], 3.1);
  for (const [z, size] of [[-4.4, 1.6], [-0.7, 1.56], [2.6, 1.2]]) {
    drum(shaper, [24.6, 10.15, z], size, 1.5);
  }
  shaper.use("steel", BLACK, 0.05);
  shaper.box([17.8, 7.5, -4.4], [1.7, 1, 1.3], { bevel: 0.08 });
  shaper.tube([[17.8, 7.9, -3.9], [17.8, 8.5, -3.3], [18.6, 8.5, -2.6], [20.4, 8.1, -2.4], [21.4, 7.9, -2.4]], 0.17, { sides: 9 });
  // Dark flaps and hoses that hang over the bands (01, 02).
  shaper.use("steel", [0.13, 0.12, 0.12], 0.03);
  for (const [x, z, wide, long] of [[-12.75, 15.4, 0.5, 3.1], [-12.75, 24.2, 1.1, 2.9], [-12.75, 25.5, 0.7, 3.7], [12.75, 24.6, 1, 3.3], [12.75, 40, 0.6, 2.8], [12.75, 41, 0.9, 3.6]]) {
    shaper.box([x, 7.6 - long / 2, z], [0.09, long, wide], { roll: x * 0.12 });
  }
  shaper.use("steel", [0.27, 0.36, 0.38], 0.03);
  for (const [side, z] of [[-1, 12.6], [-1, 41.8], [1, 44.2], [1, 13.6]]) {
    shaper.tube([[side * 15.2, 7.9, z], [side * 13.3, 8, z + 0.1], [side * 12.6, 6.8, z + 0.3], [side * 12.7, 4.4, z + 0.2], [side * 13.2, 2.4, z + 0.5], [side * 14.4, 0.2, z + 0.4]], 0.15, { sides: 9 });
  }
}

/* The hatch (02) and the block with the last nodes (03, 14). */

function buildHatchBlock(shaper) {
  const [low, high] = [HATCH_MIDDLE - HATCH_HALF, HATCH_MIDDLE + HATCH_HALF];
  // A low concrete edge round the hole.
  shaper.use("slab", [0.95, 0.9, 0.82], 0.16);
  for (const side of [-1, 1]) {
    shaper.box([side * (HATCH_HALF + 0.28), 0.03, HATCH_MIDDLE], [0.56, 0.3, HATCH_HALF * 2 + 1.1], { bevel: 0.07 });
  }
  shaper.box([0, 0.03, low - 0.28], [HATCH_HALF * 2, 0.3, 0.56], { bevel: 0.07 });
  shaper.box([0, 0.03, high + 0.28], [HATCH_HALF * 2, 0.3, 0.56], { bevel: 0.07 });
  shaper.within({ at: [0, 0, -1] }, () => {
    shaper.use("steel", BLACK, 0.08);
    shaper.box([0, 0.08, 0], [7.4, 0.2, 4], { bevel: 0.05 });
    // The two sloping lids like car bonnets, and the ridge between them.
    for (const side of [-1, 1]) {
      shaper.use("steel", [0.3, 0.28, 0.27], 0.03);
      shaper.box([side * 0.86, 0.95, -0.15], [1.12, 0.13, 2.7], { roll: side * -33, bevel: 0.05 });
      shaper.box([side * 0.9, 0.5, -0.15], [1.15, 0.75, 2.6], { bevel: 0.08 });
      shaper.use("steel", [0.2, 0.19, 0.19]);
      for (const z of [-1.3, -0.45, 0.45, 1.05]) {
        shaper.box([side * 0.88, 1.03, z], [1.16, 0.06, 0.07], { roll: side * -33 });
      }
      shaper.use("steel", ORANGE);
      shaper.box([side * 0.62, 1.5, 0.25], [0.09, 0.09, 1.7], { bevel: 0.025 });
      shaper.use("steel", [0.3, 0.27, 0.24]);
      shaper.box([side * 0.62, 1.34, -0.5], [0.1, 0.34, 0.12]);
      shaper.box([side * 0.62, 1.34, 1], [0.1, 0.34, 0.12]);
      // Ribbed gangways between the lids and the nodes.
      shaper.use("steel", [0.26, 0.24, 0.23], 0.05);
      for (let x = 1.5; x < 1.95; x += 0.1) {
        shaper.box([side * x, 0.42, 1.15], [0.05, 0.1, 1]);
        shaper.box([side * x, 0.42, -1.2], [0.05, 0.1, 1]);
      }
    }
    shaper.use("steel", [0.17, 0.165, 0.17], 0.02);
    shaper.box([0, 0.75, -0.1], [0.62, 1.3, 3.1], { bevel: 0.06 });
    shaper.use("steel", [0.1, 0.1, 0.1]);
    for (const x of [-0.16, 0, 0.16]) {
      shaper.tube([[x, 1.43, -1.6], [x, 1.45, 1.2]], 0.05, { sides: 7 });
    }
    // The thick pipe over its back, down to the hatch.
    shaper.use("steel", [0.22, 0.21, 0.21]);
    shaper.tube([[0, 1.3, 1.1], [0, 1.45, 1.6], [0, 1.15, 2.1], [0, 0.4, 2.45], [0, -0.3, 2.75]], 0.17, { sides: 11 });
    for (const [y, z] of [[1.4, 1.75], [0.8, 2.3]]) {
      shaper.tube([[0, y + 0.07, z - 0.07], [0, y - 0.07, z + 0.07]], 0.23, { sides: 11 });
    }
    // Yellow rails in front and behind, with a gap for the pipe.
    for (const side of [-1, 1]) {
      railing(shaper, [[side * 0.45, 0.1, 2.05], [side * 3.6, 0.1, 2.05]], 0.95, OCHRE);
      railing(shaper, [[side * 0.45, 0.1, -2.05], [side * 3.6, 0.1, -2.05]], 0.95, OCHRE);
      railing(shaper, [[side * 1.55, 0.3, -1.5], [side * 1.55, 0.3, -0.7]], 0.8, OCHRE);
      // The boxes the nodes lie on.
      for (const z of [-1.15, 1.15]) {
        shaper.use("steel", [0.27, 0.26, 0.26], 0.05);
        shaper.box([side * 2.35, 0.38, z], [1.35, 0.5, 1.3], { bevel: 0.1 });
        shaper.box([side * 3.18, 0.42, z], [0.5, 0.6, 0.7], { bevel: 0.08 });
      }
    }
  });
}

/* What lies and stands about. */

function buildClutter(shaper, random) {
  // The pile at the Spire corner of the right building (02), and the ones by the gap (4-5).
  const crates = [
    [[14.2, 0, -7.4], 4, ["front", "left", "back"]], [[11.9, 0, -7.9], -6, ["left", "back"]], [[14.1, 2, -7.3], 9, ["left", "front"]],
    [[10.6, 0, -5.1], 21, ["left", "front", "back"]], [[16.4, 0, -8.6], -3, ["back"]],
    [[13.7, 0, 23.4], 5, ["back", "left"]], [[13.8, 2, 23.3], -4, ["back", "left", "front"]], [[14.2, 0, 16.6], 12, ["front", "left"]],
    [[-14.4, 0, 21.2], -8, ["right", "front"]], [[-14.6, 0, 25.4], 6, ["right"]],
    [[13.8, 0, 52.5], -14, ["left", "front"]], [[-12.8, 0, 52.6], 17, ["right", "back"]], [[-13, 2, 52.4], 5, ["right", "back"]], [[-15.1, 0, 52.9], -4, ["right"]],
    [[12, 0, 38.6], 10, ["left", "back"]],
  ];
  for (const [at, yaw, foil] of crates) {
    crate(shaper, at, { yaw, foil, sand: 0.04 });
  }
  // A heap under a dark green sheet (04).
  shaper.use("steel", [0.17, 0.2, 0.15], 0.12);
  const folds = [];
  for (let row = 0; row <= 9; row += 1) {
    folds.push(Array.from({ length: 28 }, (unused, step) => {
      const angle = (step / 28) * Math.PI * 2;
      const share = row / 9;
      const square = 1 / Math.max(Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle)));
      const wide = (1.5 - share ** 6 * 1.45) * Math.min(1.22, square) * (1 + (1 - share) * 0.13 * Math.sin(angle * 7 + 1));
      return [11.3 + Math.cos(angle) * wide, Math.min(1.75, share * 2.4) + 0.08 * Math.sin(angle * 5), 31.4 + Math.sin(angle) * wide * 0.8];
    }));
  }
  shaper.grid(folds, { isRound: true, isTurned: true });
  for (const [x, z, size, yaw, tilt] of [[-8.6, -7.4, 3, 12, 0], [7.6, -8.2, 2.6, -20, 3], [-11.6, -4.6, 3.2, 8, 0], [6.4, 19.6, 2.8, 31, 0], [-4.6, 22.5, 3.4, -8, 0], [9.3, 27.4, 2.4, 15, -4], [-7.6, 37, 2.6, 41, 0], [4.6, 44.5, 3.4, -6, 0], [-3.4, 54.4, 2.7, 24, 0]]) {
    loosePlate(shaper, [x, groundAt(x, z), z], size, yaw, tilt);
  }
  for (const [x, z, yaw] of [[8.8, -11.2, 34], [9.9, 34.6, -28], [-8.8, 30.2, 80], [8.6, 47.2, 12], [-10.4, 50.4, -20]]) {
    pallet(shaper, [x, groundAt(x, z), z], yaw);
  }
  // A coil of hose (01).
  shaper.use("steel", [0.12, 0.115, 0.115], 0.08);
  const coil = [];
  for (let step = 0; step < 70; step += 1) {
    const angle = step * 0.32;
    coil.push([4.6 + Math.cos(angle) * (1 + 0.08 * Math.sin(step * 0.7)), 0.07 + step * 0.0035, 38 + Math.sin(angle) * (0.62 + 0.06 * Math.cos(step))]);
  }
  if (shaper.detail > 0.4) {
    shaper.tube(coil, 0.055, { sides: 6 });
  }
  for (const [x, z, size] of [[-6.9, -4.2, 0.9], [-12.6, 9.4, 0.6], [-9.2, -1.4, 0.8], [7.8, 10.2, 0.8], [-6.8, 17.8, 0.9], [-10.4, 26.8, 1.1], [-9.4, 27.8, 0.7], [6.9, 24.2, 0.7], [17, 37, 0.9], [18.4, 35.6, 0.7]]) {
    let y = groundAt(x, z);
    if (y < -2) {
      y = ROOF;
    }
    scrap(shaper, [x, y, z], size, random);
  }
  function isFree(x, z) {
    const isOnHatch = Math.abs(x) < 6.4 && z > -3.6 && z < 13.8;
    return !isOnHatch && groundAt(x, z) > -2;
  }
  scatter(shaper, random, [-13.5, 13.5, -16, 66], { stones: 120, plants: 46 }, groundAt, isFree);
  scatter(shaper, random, [13, 34, -26, -8.5], { stones: 34, plants: 26 }, groundAt, isFree);
  scatter(shaper, random, [-34, 34, -46, -16], { stones: 40, plants: 40 }, groundAt, isFree);
  scatter(shaper, random, [11, 28, 17, 23.5], { stones: 26, plants: 14 }, groundAt, isFree);
  scatter(shaper, random, [-30, 26, 56, 92], { stones: 50, plants: 40 }, groundAt, isFree);
  scatter(shaper, random, [-27, -15, -6, 47], { stones: 26, plants: 12 }, () => { return ROOF; }, (x, z) => {
    return z < 15.5 || z > 24.5;
  });
  scatter(shaper, random, [15, 27, -6, 47], { stones: 26, plants: 14 }, () => { return ROOF; }, (x, z) => {
    return z < 15.5 || z > 24.5;
  });
}

// The frame that carries the top left cable up over the gap (10), and the black mast behind the
// left building.
function buildFrames(shaper) {
  shaper.use("steel", [0.33, 0.28, 0.25], 0.03);
  lattice(shaper, [-13.6, 0, 20], [-13.6, 8.4, 20], 0.36, 5, 0.12);
  shaper.beam([-13.6, 8.4, 16.4], [-13.6, 8.4, 23.6], 0.22);
  shaper.beam([-14.6, 8.4, 16.4], [-14.6, 8.4, 23.6], 0.16);
  for (let z = 16.8; z < 23.6; z += 1.1) {
    shaper.beam([-13.6, 8.4, z], [-14.6, 8.4, z + 0.5], 0.07);
  }
  shaper.use("steel", [0.14, 0.13, 0.13]);
  lattice(shaper, [-33, 0, 27], [-33, 23, 27], 1.6, 9, 0.24);
  shaper.box([-33, 13.2, 27], [4.6, 3.2, 4.2], { bevel: 0.2 });
  shaper.box([-31.4, 15.4, 28.4], [2.2, 1.6, 2], { bevel: 0.15 });
  shaper.box([-31.6, 20.4, 28.2], [0.35, 4.4, 3.2], { roll: -9, bevel: 0.05 });
  shaper.box([-34.6, 18.6, 25.8], [0.35, 3, 2.4], { roll: 12, bevel: 0.05 });
  shaper.beam([-31.4, 18, 28.2], [-33, 17.4, 27], 0.3);
}

/* The canyon and the Spire. */

// How far a block of rock stands out, at a place along a wall and a height. Blocks lie in layers
// of uneven height, taller than wide, and the joints of one layer aren't above those of the next.
function blockAt(along, y, seed) {
  const bent = y + noiseAt(along * 0.06, 3, seed) * 3;
  const layer = Math.floor(bent / 8.2);
  const long = 3.4 + 3.4 * hash(layer, 5, seed);
  const place = along / long + hash(layer, 9, seed) * 7;
  const part = Math.floor(place);
  // Rounded off towards its own edges.
  const rim = Math.min(1, 5 * Math.min(place - part, part + 1 - place) * long / 6, 7 * Math.min(bent / 8.2 - layer, layer + 1 - bent / 8.2));
  return hash(part, layer, seed) * 3 * (0.4 + 0.6 * rim) + rim * 0.9;
}

// A wall of broken red rock along a line of places. Its height at every place is the third number.
export function buildCliff(shaper, line, { step = 1.7, tint = [0.72, 0.95, 1.1], seed = 0, lean = 0.2, rough = 1, rowCount = 24 } = {}) {
  const spots = [];
  for (let index = 0; index < line.length - 1; index += 1) {
    const [fromX, fromZ, fromHigh] = line[index];
    const [toX, toZ, toHigh] = line[index + 1];
    const count = Math.max(1, Math.round((Math.hypot(toX - fromX, toZ - fromZ) / step) * shaper.detail));
    for (let part = 0; part < count; part += 1) {
      const share = part / count;
      spots.push([fromX + (toX - fromX) * share, fromZ + (toZ - fromZ) * share, fromHigh + (toHigh - fromHigh) * share]);
    }
  }
  spots.push(line[line.length - 1]);
  const lines = Math.round(rowCount * shaper.detail ** 0.5);
  const rows = [];
  // Flat tops that end in steps, with a broken edge.
  const jagged = spots.map(([x, z]) => {
    return 0.84 + 0.09 * smooth(0.32, 0.46, noiseAt(x * 0.055 + seed, 1, z * 0.055)) + 0.07 * smooth(0.5, 0.6, noiseAt(x * 0.09 + seed, 7, z * 0.09)) + 0.045 * noiseAt(x * 0.3, 1, z * 0.3);
  });
  // No thin spikes: whatever stands out over less than about eighteen metres is taken off.
  const reach = Math.max(1, Math.round((9 / step) * shaper.detail));
  const around = (list, index) => { return list.slice(Math.max(0, index - reach), index + reach + 1); };
  const lowest = jagged.map((unused, index) => { return Math.min(...around(jagged, index)); });
  const tops = lowest.map((unused, index) => { return Math.max(...around(lowest, index)) + 0.02 * noiseAt(index * 0.7, 3, seed); });
  for (let row = 0; row <= lines; row += 1) {
    const share = row / lines;
    rows.push(spots.map(([x, z, high], index) => {
      const top = tops[index];
      const before = spots[Math.max(0, index - 1)];
      const after = spots[Math.min(spots.length - 1, index + 1)];
      const long = Math.max(0.01, Math.hypot(after[0] - before[0], after[1] - before[1]));
      // Outwards is on the right hand of the line.
      const outX = -(after[1] - before[1]) / long;
      const outZ = (after[0] - before[0]) / long;
      const y = -1.5 + share ** 1.15 * (high + 1.5) * top;
      const big = noiseAt(x * 0.075 + seed, y * 0.05, z * 0.075) * 9;
      const layers = noiseAt(x * 0.04 + seed, y * 0.2, z * 0.04) * 2.6;
      const small = noiseAt(x * 0.33, y * 0.42 + seed, z * 0.33) * 2.1;
      const cracks = Math.abs(noiseAt(x * 0.2 + 9, y * 0.04, z * 0.2 + seed) - 0.5) * 5;
      const blocks = blockAt(index * step / shaper.detail, y, seed);
      const out = (big + layers + small * 0.6 + cracks + blocks - 8.6 - share * high * lean) * rough + 2.2 * Math.exp(-share * 9);
      return [x + outX * out, y, z + outZ * out];
    }));
  }
  shaper.use("rock", tint);
  // The top lies back over the edge, so that nobody sees how thin the wall is.
  const [edge, under] = [rows[rows.length - 1], rows[rows.length - 4]];
  rows.push(edge.map((place, index) => {
    return add(place, add(place, under[index], -1), -0.0001).map((value, axis) => {
      const inwards = [spots[index][0] - place[0], 0.5 * noiseAt(place[0] * 0.4, 4, place[2] * 0.4) - 0.9, spots[index][1] - place[2]];
      return value + inwards[axis] * [0.12, 1, 0.12][axis];
    });
  }));
  shaper.grid(rows, { isUpright: true, sandAt: ([, y]) => { return Math.max(0, 0.75 - (y + 0.5) * 0.35); } });
}

function buildCanyon(shaper) {
  // Behind the left buildings, lower at the Spire's end; then the V behind the start; then the right.
  buildCliff(shaper, [[-31, -62, 7], [-36, -46, 20], [-38, -32, 27], [-40, -16, 30], [-42, 6, 30], [-43, 30, 28], [-44, 56, 48], [-36, 78, 55], [-20, 96, 58], [-7, 118, 60], [-4, 150, 62]].reverse(), { seed: 3 });
  buildCliff(shaper, [[5, 150, 62], [7, 120, 60], [19, 97, 56], [35, 80, 50], [44, 58, 44], [44, 30, 30], [43, 8, 22], [44, -12, 13], [48, -30, 5]].reverse(), { seed: 21 });
  // A tall rock past the left building (01).
  buildCliff(shaper, [[-54, -84, 6], [-44, -78, 17], [-37, -70, 18], [-42, -58, 14], [-60, -50, 8]].reverse(), { seed: 40, step: 1.9, rough: 0.6, tint: [0.8, 0.82, 0.88] });
}

// A block with slanting sides, wider at its foot than at its top.
function taperedBlock(shaper, x, [low, high], [footWide, topWide], [footDeep, topDeep], z = 0) {
  const corners = (wide, y, deep) => {
    return [[x - wide / 2, y, z + deep / 2], [x + wide / 2, y, z + deep / 2], [x + wide / 2, y, z - deep / 2], [x - wide / 2, y, z - deep / 2]];
  };
  const foot = corners(footWide, low, footDeep);
  const top = corners(topWide, high, topDeep);
  for (const [one, two] of [[0, 1], [1, 2], [3, 0]]) {
    shaper.face([foot[one], foot[two], top[two], top[one]]);
  }
  shaper.face(top);
}

// A wide platform of steel lattice round the Spire at one of its joints.
function spireDeck(shaper, y, wide, deep, high) {
  const [halfWide, halfDeep] = [wide / 2, deep / 2];
  const edge = [[-halfWide, -halfDeep], [-halfWide, halfDeep], [halfWide, halfDeep], [halfWide, -halfDeep]];
  shaper.use("spire", [0.62, 0.52, 0.42]);
  shaper.box([0, y, 0], [wide, 0.9, deep]);
  shaper.use("spire", [0.42, 0.34, 0.28]);
  for (let index = 0; index < 3; index += 1) {
    const [x, z] = edge[index];
    const [nextX, nextZ] = edge[index + 1];
    shaper.beam([x, y + high, z], [nextX, y + high, nextZ], 0.7);
    let step = 6;
    if (shaper.detail < 0.4) {
      step = 11;
    }
    const count = Math.round(Math.hypot(nextX - x, nextZ - z) / step);
    for (let part = 0; part < count; part += 1) {
      const from = [x + ((nextX - x) * part) / count, y, z + ((nextZ - z) * part) / count];
      const to = [x + ((nextX - x) * (part + 1)) / count, y, z + ((nextZ - z) * (part + 1)) / count];
      shaper.beam(from, add(to, [0, high, 0]), 0.45);
      shaper.beam(add(from, [0, high, 0]), to, 0.45);
    }
  }
  if (shaper.detail < 0.4) {
    return;
  }
  // The slanting struts that carry it.
  for (const side of [-1, 1]) {
    for (const z of [halfDeep - 0.5, 0]) {
      shaper.beam([side * halfWide, y, z], [side * (halfWide - 7), y - 9, z - 2], 0.8);
    }
  }
}

// A dark fin with four sides, like a kite standing on its long point.
function spireFin(shaper, at, size) {
  shaper.use("spire", [0.34, 0.29, 0.26]);
  shaper.turned(at, [[0.2, -size * 1.5], [size, 0], [size * 0.9, size * 0.25], [0.2, size * 0.7]], 4, { isHard: true });
}

// The Spire (01): a pale tower in three steps with a wide platform at every joint, dark fins on
// its shoulders and at its foot, a strip of warm light, and a front plate that leans out below.
function buildSpire(shaper) {
  shaper.within({ at: [0, -4, -250] }, () => {
    const sections = [
      { heights: [0, 92], wides: [66, 58], deeps: [36, 30] },
      { heights: [92, 126], wides: [50, 48], deeps: [27, 26] },
      { heights: [126, 180], wides: [41, 39], deeps: [24, 23] },
      { heights: [180, 246], wides: [31, 28], deeps: [20, 18] },
    ];
    for (const { heights, wides, deeps } of sections) {
      const [low, high] = heights;
      shaper.use("spire", [0.98, 0.9, 0.78]);
      taperedBlock(shaper, 0, heights, wides, deeps);
      // Pale slabs on its front, with dark joints between, and yellow edges.
      for (const side of [-1, 1]) {
        const count = Math.round((high - low) / 23);
        for (let index = 0; index < count; index += 1) {
          const from = low + ((high - low) * index) / count + 0.6;
          const to = low + ((high - low) * (index + 1)) / count - 0.6;
          const share = (index + 0.5) / count;
          const wide = wides[0] + (wides[1] - wides[0]) * share;
          const deep = deeps[0] + (deeps[1] - deeps[0]) * share;
          shaper.use("spire", [1.3 - (index % 2) * 0.12, 1.2 - (index % 2) * 0.12, 1.02 - (index % 2) * 0.1]);
          taperedBlock(shaper, side * wide * 0.25, [from, to], [wide * 0.26, wide * 0.24], [2.4, 2.2], deep / 2);
        }
        shaper.use("spire", [1.55, 1.16, 0.56]);
        taperedBlock(shaper, side * wides[0] * 0.455, heights, [wides[0] * 0.07, wides[0] * 0.065], [2.2, 2], deeps[0] / 2 - 0.4);
        // Lattice masts up its corners.
        shaper.use("spire", [0.5, 0.41, 0.33]);
        lattice(shaper, [side * (wides[0] / 2 + 2), low, deeps[0] / 2 - 2], [side * (wides[1] / 2 + 2), high, deeps[1] / 2 - 2], 1.3, Math.round((high - low) / 7), 0.55);
      }
      shaper.use("spire", [0.4, 0.33, 0.28]);
      shaper.box([0, (low + high) / 2, deeps[1] / 2 + 0.2], [wides[1] * 0.2, high - low, 1.6]);
    }
    // The front plate: narrow, and leaning out towards the foot, with a ladder up its middle.
    for (const side of [-1, 1]) {
      shaper.use("spire", [1.42, 1.32, 1.12]);
      const [topIn, topOut, footIn, footOut] = [1.7, 7.4, 1.9, 10.4].map((value) => { return value * side; });
      const [footFront, topFront] = [29, 17];
      const front = [[footIn, 3, footFront], [footOut, 3, footFront], [topOut, 90, topFront], [topIn, 90, topFront]];
      const outside = [[footOut, 3, footFront], [footOut, 3, 15], [topOut, 90, 13], [topOut, 90, topFront]];
      if (side > 0) {
        shaper.face(front);
        shaper.use("spire", [0.8, 0.72, 0.6]);
        shaper.face(outside);
      } else {
        shaper.face([front[1], front[0], front[3], front[2]]);
        shaper.use("spire", [0.95, 0.86, 0.72]);
        shaper.face([outside[1], outside[0], outside[3], outside[2]]);
      }
    }
    shaper.use("spire", [0.42, 0.35, 0.29]);
    for (let y = 8; y < 88; y += 6) {
      const z = 28 - ((y - 3) / 87) * 12;
      shaper.beam([-1.9, y, z], [1.9, y + 5, z - 0.7], 0.45);
      shaper.beam([-1.9, y, z], [1.9, y, z], 0.5);
    }
    spireDeck(shaper, 40, 70, 44, 3.4);
    spireDeck(shaper, 92, 66, 40, 4.4);
    spireDeck(shaper, 126, 57, 34, 4);
    spireDeck(shaper, 180, 48, 31, 4.4);
    spireDeck(shaper, 214, 38, 27, 3.6);
    // The wide strip of warm light up the two upper steps.
    shaper.use("glow", [1.75, 1.22, 0.56]);
    shaper.box([0, 154, 13.6], [5.4, 45, 0.8]);
    shaper.box([0, 206, 11], [4.4, 40, 0.8]);
    for (const side of [-1, 1]) {
      for (const [x, y, z, size] of [[30, 118, 9, 8.5], [27, 112, 13, 6], [35, 26, 14, 10], [31, 12, 19, 8], [24, 172, 9, 6]]) {
        spireFin(shaper, [side * x, y, z], size);
      }
      // The arms with cables out to the sides near the top.
      shaper.use("spire", [0.42, 0.35, 0.28]);
      for (const y of [176, 188]) {
        shaper.beam([side * 18, y, 10], [side * 44, y + 3, 10], 1.3);
        shaper.beam([side * 18, y - 7, 10], [side * 43, y + 2, 10], 0.8);
        shaper.beam([side * 18, y - 1, 14], [side * 44, y + 3, 11], 0.7);
        shaper.beam([side * 31, y - 3, 10], [side * 31, y + 1.5, 10], 0.7);
      }
      shaper.beam([side * 44, 190, 10], [side * 200, 262, 60], 0.45);
    }
    spireFin(shaper, [0, 124, 14], 9);
    spireFin(shaper, [0, 14, 25], 8);
    spireFin(shaper, [0, 186, 11], 8);
  });
  // Low ruins and a fence in the haze round its foot (01, 14).
  const random = createRandom(17);
  // Raised decks on slanting legs, a cabin on one of them, and broken bits between (14).
  for (const [x, z, long, high, cabin] of [[-24, -118, 34, 2.4, 0.3], [37, -140, 40, 3.4, null], [-72, -165, 46, 3, -0.2], [84, -178, 38, 4, null]]) {
    shaper.use("spire", [0.34, 0.28, 0.24]);
    shaper.box([x, high, z], [long, 0.5, 9]);
    shaper.box([x + long * 0.3, high + 0.8, z + 1], [long * 0.3, 0.35, 5], { yaw: 4 });
    for (let place = -long / 2 + 1; place < long / 2 - 2; place += 3.4) {
      shaper.beam([x + place, -0.8, z + 4], [x + place + 1.3, high, z + 4], 0.34);
      shaper.beam([x + place + 2.9, -0.8, z + 4], [x + place + 1.6, high, z + 4], 0.34);
    }
    if (cabin !== null) {
      shaper.box([x + long * cabin, high + 2.1, z + 2], [3, 3.8, 3.4], { yaw: 12 });
      shaper.box([x + long * cabin, high + 4.2, z + 2], [3.5, 0.5, 3.9], { yaw: 12 });
    }
  }
  shaper.use("spire", [0.5, 0.41, 0.33]);
  for (let index = 0; index < 16; index += 1) {
    const x = (random() - 0.5) * 230;
    const z = -130 - random() * 100;
    if (Math.abs(x) > 9) {
      const high = 0.8 + random() * 1.6;
      shaper.box([x, high / 2 - 0.4, z], [2 + random() * 6, high, 2 + random() * 4], { yaw: random() * 90, roll: random() * 16 - 8 });
    }
  }
  shaper.use("steel", RUSTED);
  for (let x = -44; x < 44; x += 4) {
    shaper.beam([x, -0.6, -92], [x, 1.9, -92], 0.16);
    shaper.beam([x, 1.6, -92], [x + 4, 1.6, -92], 0.1);
    shaper.beam([x, 0.8, -92], [x + 4, 0.8, -92], 0.08);
  }
}

// Builds it all. Returns { near, far }: lists of [paint, geometry]. The far part (canyon, Spire)
// throws no shadow on the town.
export function buildTown(THREE, detail) {
  const near = createShaper(THREE, detail);
  const random = createRandom(7);
  buildGround(near);
  buildBuildings(near);
  buildRoofs(near);
  buildHatchBlock(near);
  buildClutter(near, random);
  buildFrames(near);
  const far = createShaper(THREE, detail);
  buildCanyon(far);
  buildSpire(far);
  return { near: near.build(), far: far.build() };
}

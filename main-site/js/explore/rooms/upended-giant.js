// Explore: the Upended itself, the great block far under the arena, and Xita, the
// worm in the red clouds below it.
import { CLOUDS, GIANT, giantHalfAt } from "./upended-plan.js";
import { KINDS, chanceAt } from "./upended-shape.js";

const FACE_ROWS = 6;
// How far the block's plain corners are cut off, in metres.
const CORNER_CUT = 1.6;

// Half of the width of the slit at this height: it closes a little downwards.
function slitAt(y) {
  const share = (y - GIANT.bottom) / (GIANT.top - GIANT.bottom);
  return GIANT.slit * (0.5 + 0.5 * share);
}

// The way from the middle to a corner of the block at this height.
function cornerAt(y) {
  return giantHalfAt(y) * Math.SQRT2;
}

// One of the four faces: `side` is 1 for east, `way` 1 for the front. u runs from
// the plain corner (0) to the split one (1), v from the top down.
function addFace(builder, side, way) {
  const rim = GIANT.top - 6;
  for (let row = 0; row < FACE_ROWS; row += 1) {
    const high = rim + ((GIANT.bottom - rim) * row) / FACE_ROWS;
    const low = rim + ((GIANT.bottom - rim) * (row + 1)) / FACE_ROWS;
    const corners = [[high, 0], [high, 1], [low, 1], [low, 0]].map(([y, share]) => {
      const far = cornerAt(y);
      const slit = slitAt(y);
      const x = (far - CORNER_CUT) + (slit - (far - CORNER_CUT)) * share;
      return [side * x, y, GIANT.z + way * (far - x), 1, 0.001 + share * 0.998, (rim - y) / (rim - GIANT.bottom)];
    });
    builder.quad(corners[0], corners[1], corners[2], corners[3], [side, 0, way], KINDS.giant);
    // The wall of the slit, from the edge in to the shaft in the middle.
    const walls = [high, low].map((y) => {
      const slit = slitAt(y);
      return [[side * slit, y, GIANT.z + way * (cornerAt(y) - slit)], [side * slit, y, GIANT.z + way * Math.sqrt(GIANT.shaft ** 2 - slit ** 2)]];
    });
    builder.quad([...walls[0][0], 1, -1, 0], [...walls[0][1], 1, -1, 1], [...walls[1][1], 1, -1, 1], [...walls[1][0], 1, -1, 0], [-side, 0, 0], KINDS.giant);
  }
  // The shaft: three flat pieces between the slit and the plain corner.
  const from = Math.asin(GIANT.slit / GIANT.shaft);
  for (let piece = 0; piece < 3; piece += 1) {
    const angles = [piece, piece + 1].map((step) => {
      return from + ((Math.PI / 2 - from) * step) / 3;
    });
    const line = angles.map((angle) => {
      return [side * Math.sin(angle) * GIANT.shaft, GIANT.z + way * Math.cos(angle) * GIANT.shaft];
    });
    builder.quad([line[0][0], GIANT.top, line[0][1], 1, -1, 1], [line[1][0], GIANT.top, line[1][1], 1, -1, 1], [line[1][0], GIANT.bottom, line[1][1], 1, -1, 1], [line[0][0], GIANT.bottom, line[0][1], 1, -1, 1], [-side, 0, -way], KINDS.giant);
  }
}

// The top and the underside, on side 1 or -1: the top steps up to the middle.
function addEnds(builder, side) {
  const steps = [[0, -6], [6.5, -4], [13, -2], [20, 0]];
  const { shaft, z } = GIANT;
  steps.forEach(([inset, height], index) => {
    const y = GIANT.top + height;
    const far = cornerAt(GIANT.top - 6) - inset;
    const slit = GIANT.slit;
    const deep = Math.sqrt(shaft ** 2 - slit ** 2);
    for (const way of [-1, 1]) {
      builder.face([[side * slit, y, z + way * (far - slit)], [side * far, y, z], [side * shaft, y, z], [side * slit, y, z + way * deep]].map((corner) => {
        return [...corner, 0.95, -1, 0];
      }), [0, 1, 0], KINDS.giant);
      if (index > 0) {
        builder.quad([side * slit, y, z + way * (far - slit), 1, -1, 0], [side * far, y, z, 1, -1, 0], [side * far, y - 2, z, 0.4, -1, 0], [side * slit, y - 2, z + way * (far - slit), 0.4, -1, 0], [side, 0, way], KINDS.giant);
        builder.quad([side * slit, y, z + way * (far - slit), 1, -1, 0], [side * slit, y, z + way * deep, 1, -1, 1], [side * slit, y - 2, z + way * deep, 1, -1, 1], [side * slit, y - 2, z + way * (far - slit), 1, -1, 0], [-side, 0, 0], KINDS.giant);
      }
    }
  });
  const far = cornerAt(GIANT.bottom);
  const slit = slitAt(GIANT.bottom);
  for (const way of [-1, 1]) {
    builder.face([[side * slit, GIANT.bottom, z + way * (far - slit)], [side * far, GIANT.bottom, z], [side * shaft, GIANT.bottom, z], [side * slit, GIANT.bottom, z + way * shaft]].map((corner) => {
      return [...corner, 1, -1, 0];
    }), [0, -1, 0], KINDS.giant);
  }
  // The plain corner, cut off.
  const rim = GIANT.top - 6;
  const [high, low] = [rim, GIANT.bottom].map((y) => {
    return cornerAt(y) - CORNER_CUT;
  });
  builder.quad([side * high, rim, z - CORNER_CUT, 1, -1, 0], [side * high, rim, z + CORNER_CUT, 1, -1, 0], [side * low, GIANT.bottom, z + CORNER_CUT, 1, -1, 0], [side * low, GIANT.bottom, z - CORNER_CUT, 1, -1, 0], [side, 0, 0], KINDS.giant);
}

// Plates and small lit windows that lie about on the steps of the top.
function addTopThings(builder, count) {
  for (let index = 0; index < count; index += 1) {
    const step = index % 3;
    const inset = [3.2, 9.7, 16.4][step] + (chanceAt(index, 21) - 0.5) * 2;
    const y = GIANT.top - 6 + step * 2;
    const far = cornerAt(GIANT.top - 6) - inset;
    const share = 0.1 + 0.8 * chanceAt(index, 22);
    const side = Math.sign(chanceAt(index, 23) - 0.5);
    const way = Math.sign(chanceAt(index, 24) - 0.5);
    const x = side * far * share;
    const z = GIANT.z + way * far * (1 - share);
    const size = 0.8 + chanceAt(index, 25) * 1.8;
    let kind = KINDS.edge;
    if (index % 27 === 0) {
      kind = KINDS.lamp;
    }
    // Turned like the faces: a square on its corner.
    const corners = [[x - size, z], [x, z + size], [x + size, z], [x, z - size]];
    builder.solid(corners, corners, y - 0.1, y + 0.3 + chanceAt(index, 26) * 0.9, kind, { bevel: 0, mark: -1 });
  }
}

export function buildGiant(builder, detail) {
  for (const side of [-1, 1]) {
    for (const way of [-1, 1]) {
      addFace(builder, side, way);
    }
    addEnds(builder, side);
  }
  addTopThings(builder, Math.min(40 * detail, 70));
}

// A bent line of [x, y, z, radius] with rings that swell a little, one by one.
function wormLine(count, placeAt) {
  const line = [];
  for (let index = 0; index <= count; index += 1) {
    const [x, y, z, radius] = placeAt(index / count);
    line.push([x, y, z, radius * (1 + 0.07 * (index % 2))]);
  }
  return line;
}

// One of the four jaws: it rises out of the throat, arches over and ends in a
// long beak that points down, with a comb of spikes on its back.
function addJaw(builder, angle, size, sides, pieces) {
  const alongX = Math.sin(angle);
  const alongZ = Math.cos(angle);
  const line = wormLine(pieces, (share) => {
    const out = 7 + 52 * size * share ** 0.92;
    const height = CLOUDS - 6 + 34 * size * Math.sin(Math.min(1, share * 1.12) * Math.PI * 0.62) - 7 * share ** 3;
    const radius = 10.5 * size * (1 - 0.62 * share) + 1.2 * Math.sin(share * Math.PI);
    return [alongX * out, height, GIANT.z + alongZ * out, radius];
  });
  builder.tube(line, sides, KINDS.hide, { squash: 0.72 });
  const last = line[line.length - 1];
  const beak = [];
  for (let index = 0; index <= 4; index += 1) {
    const share = index / 4;
    beak.push([last[0] + alongX * (6 * share - 3 * share * share) * size, last[1] - 24 * size * share ** 1.4, last[2] + alongZ * (6 * share - 3 * share * share) * size, last[3] * 0.92 * (1 - share) + 0.15]);
  }
  builder.tube(beak, Math.max(5, sides - 2), KINDS.hide);
  // The comb, in two rows that lean outwards.
  for (let index = 2; index < line.length; index += 1) {
    const [x, y, z, radius] = line[index];
    for (const side of [-1, 1]) {
      const aside = side * radius * 0.42;
      const footX = x + alongZ * aside;
      const footZ = z - alongX * aside;
      const long = (5 + 6 * chanceAt(index, angle, side)) * size * (0.6 + index / line.length);
      builder.spike([footX, y + radius * 0.55, footZ], [footX + alongX * long * 0.42 + alongZ * side * long * 0.3, y + radius * 0.55 + long, footZ + alongZ * long * 0.42 - alongX * side * long * 0.3], radius * 0.17 + 0.3, KINDS.hide);
    }
  }
}

// Xita: the open mouth under the beam, and her body that winds round it through
// the clouds.
export function buildWorm(builder, detail) {
  const sides = 6 + detail * 3;
  const pieces = 7 + detail * 3;
  [[0.25, 0.9], [1.35, 1], [2.75, 0.8], [3.75, 0.86], [4.95, 1.04]].forEach(([angle, size]) => {
    addJaw(builder, angle, size, sides, pieces);
  });
  const throat = wormLine(6, (share) => {
    return [0, CLOUDS - 34 + share * 27, GIANT.z, 25 - 13 * share ** 3];
  });
  builder.tube(throat, sides + 3, KINDS.hide);
  const body = wormLine(46 * detail, (share) => {
    const angle = 0.5 + share * 8.2;
    const far = 96 + share * 128 + 14 * Math.sin(share * 21);
    // She comes up out of the clouds four times.
    const height = CLOUDS - 8 + 29 * Math.max(-0.35, Math.sin(share * 25 + 0.9)) * (0.5 + 0.6 * share);
    return [Math.sin(angle) * far, height, GIANT.z + Math.cos(angle) * far, 15 + 9 * Math.sin(share * Math.PI)];
  });
  builder.tube(body, sides + 1, KINDS.hide, { squash: 0.8 });
  // Spines along her back, laid back like hair.
  for (let index = 2; index < body.length - 2; index += 1) {
    const [x, y, z, radius] = body[index];
    if (y < CLOUDS - 16) {
      continue;
    }
    const [nextX, , nextZ] = body[index + 1];
    const length = Math.hypot(nextX - x, nextZ - z);
    for (let row = 0; row < 1 + detail; row += 1) {
      const angle = ((row + 0.5) / (1 + detail) - 0.5) * 2.1;
      const long = 5 + 6 * chanceAt(index, row, 31);
      const outX = ((nextZ - z) / length) * Math.sin(angle);
      const outZ = (-(nextX - x) / length) * Math.sin(angle);
      const foot = [x + outX * radius, y + Math.cos(angle) * radius * 0.78, z + outZ * radius];
      builder.spike(foot, [foot[0] + outX * long * 0.6 - ((nextX - x) / length) * long, foot[1] + Math.cos(angle) * long * 0.7, foot[2] + outZ * long * 0.6 - ((nextZ - z) / length) * long], 1.5, KINDS.hide);
    }
  }
}

// Warpriest: the tools his body is modelled with (see warpriest-scene-boss.js).
//   sculpt()     a solid through a row of outlines, with its corners worn round: skull, shoulders, jaws, boots
//   shield()     a thick, bent plate of bone cut to an outline, with a raised rim
//   spike()      a bent thorn, round and smooth
//   turnedOver() the same shape for the other side of the body
//
// All of them give smooth shapes whose light runs over their edges instead of stopping at them. Each carries:
//   userData.tones   how bright every point is next to the rest
//   userData.wear    how worn every point is, 0 to 1. The figures' material rubs those places pale, raggedly
//   its texture places, laid in one cell of the picture from warpriest-scene-armour.js

import { clamp, smoothStep } from "./warpriest-scene-paint.js";

function minus(first, second) {
  return [first[0] - second[0], first[1] - second[1], first[2] - second[2]];
}

function crossOf(first, second) {
  return [first[1] * second[2] - first[2] * second[1], first[2] * second[0] - first[0] * second[2], first[0] * second[1] - first[1] * second[0]];
}

function lengthOf(place) {
  return Math.hypot(place[0], place[1], place[2]);
}

// The place `share` of the way from one place to another.
function towards(first, second, share) {
  return [first[0] + (second[0] - first[0]) * share, first[1] + (second[1] - first[1]) * share, first[2] + (second[2] - first[2]) * share];
}

// How sharply a line turns at `middle`: 0 where it runs straight on, 1 at a clear corner.
function cornerAt(before, middle, after) {
  const first = minus(middle, before);
  const second = minus(after, middle);
  const lengths = lengthOf(first) * lengthOf(second);
  if (lengths < 0.0000001) {
    return 0;
  }
  const along = clamp((first[0] * second[0] + first[1] * second[1] + first[2] * second[2]) / lengths, -1, 1);
  return smoothStep(0.25, 1, Math.acos(along));
}

// Puts more places on a line through `points`. Every corner is cut off `bevel` metres from it, and `middles` places
// go between two corners. `soft` (0 to 1) is how far the line swings through the corners in one
// curve instead of running straight between them. Returns { places, wear }.
function refine(points, isClosed, bevel, middles, soft) {
  const count = points.length;
  let segments = count;
  if (!isClosed) {
    segments = count - 1;
  }
  function pointAt(index) {
    if (isClosed) {
      return points[(index + count) % count];
    }
    return points[clamp(index, 0, count - 1)];
  }
  const places = [];
  const wear = [];
  for (let segment = 0; segment < segments; segment += 1) {
    const [before, start, end, after] = [pointAt(segment - 1), pointAt(segment), pointAt(segment + 1), pointAt(segment + 2)];
    const cut = Math.min(0.3, bevel / Math.max(0.0001, lengthOf(minus(end, start))));
    const shares = [cut];
    for (let middle = 1; middle <= middles; middle += 1) {
      shares.push(cut + ((1 - cut * 2) * middle) / (middles + 1));
    }
    shares.push(1 - cut);
    if (!isClosed && segment === 0) {
      shares.unshift(0);
    }
    if (!isClosed && segment === segments - 1) {
      shares.push(1);
    }
    shares.forEach((share, number) => {
      const straight = towards(start, end, share);
      const place = [0, 1, 2].map((axis) => {
        const square = share * share;
        const cube = square * share;
        const curved = 0.5 * (2 * start[axis] + (end[axis] - before[axis]) * share + (2 * before[axis] - 5 * start[axis] + 4 * end[axis] - after[axis]) * square + (3 * start[axis] - before[axis] - 3 * end[axis] + after[axis]) * cube);
        return straight[axis] + (curved - straight[axis]) * soft;
      });
      places.push(place);
      let worn = 0;
      if (share <= cut) {
        worn = cornerAt(before, start, end);
      } else if (number >= shares.length - 2 && share >= 1 - cut) {
        worn = cornerAt(start, end, after);
      }
      wear.push(worn);
    });
  }
  return { places, wear };
}

// Turns rows of places (each row a closed ring with the same number of them) into a closed shape. The middle of the first
// and the last row close its ends. options:
//   tones, wear   the same rows, with a number for each place
//   rough, noise  metres its skin is pushed in and out, and the noise that does it
//   place(at, facing)   gives the texture place [u, v] of a corner of a face that looks towards `facing`
function skinOver(THREE, rows, options) {
  const { tones, wear, rough, noise } = options;
  const count = rows[0].length;
  const points = [];
  const pointTones = [];
  const pointWear = [];
  rows.forEach((row, number) => {
    row.forEach((place, index) => {
      points.push(place);
      pointTones.push(tones[number][index]);
      pointWear.push(wear[number][index]);
    });
  });
  for (const number of [0, rows.length - 1]) {
    const middle = [0, 0, 0];
    for (const place of rows[number]) {
      for (let axis = 0; axis < 3; axis += 1) {
        middle[axis] += place[axis] / count;
      }
    }
    points.push(middle);
    pointTones.push(tones[number][0]);
    pointWear.push(0);
  }
  const faces = [];
  for (let row = 0; row < rows.length - 1; row += 1) {
    for (let index = 0; index < count; index += 1) {
      const next = (index + 1) % count;
      const low = row * count;
      const high = low + count;
      faces.push([low + index, low + next, high + index], [low + next, high + next, high + index]);
    }
  }
  const last = (rows.length - 1) * count;
  for (let index = 0; index < count; index += 1) {
    const next = (index + 1) % count;
    faces.push([points.length - 2, next, index], [points.length - 1, last + index, last + next]);
  }
  // If it came out inside out, every face is turned round.
  let volume = 0;
  for (const [first, second, third] of faces) {
    const side = crossOf(points[second], points[third]);
    volume += points[first][0] * side[0] + points[first][1] * side[1] + points[first][2] * side[2];
  }
  if (volume < 0) {
    for (const face of faces) {
      [face[1], face[2]] = [face[2], face[1]];
    }
  }
  // Places that lie on top of each other share one facing.
  const welds = new Map();
  const weldOf = points.map((place) => {
    const key = place.map((value) => {
      return Math.round(value * 5000);
    }).join(" ");
    if (!welds.has(key)) {
      welds.set(key, welds.size);
    }
    return welds.get(key);
  });
  let facings = [];
  function findFacings() {
    facings = Array.from({ length: welds.size }, () => {
      return [0, 0, 0];
    });
    for (const face of faces) {
      const side = crossOf(minus(points[face[1]], points[face[0]]), minus(points[face[2]], points[face[0]]));
      for (const corner of face) {
        const facing = facings[weldOf[corner]];
        facing[0] += side[0];
        facing[1] += side[1];
        facing[2] += side[2];
      }
    }
    for (const facing of facings) {
      const length = Math.max(0.0000000001, lengthOf(facing));
      facing[0] /= length;
      facing[1] /= length;
      facing[2] /= length;
    }
  }
  findFacings();
  if (rough > 0) {
    points.forEach((place, index) => {
      const facing = facings[weldOf[index]];
      const push = (noise.cloud(place[0] * 9 + place[2] * 6 + 40, place[1] * 9 + place[2] * 4 + 60) - 0.5) * 2 * rough;
      points[index] = [place[0] + facing[0] * push, place[1] + facing[1] * push, place[2] + facing[2] * push];
    });
    findFacings();
  }
  const placed = [];
  const normals = [];
  const maps = [];
  const shapeTones = [];
  const shapeWear = [];
  for (const face of faces) {
    const side = crossOf(minus(points[face[1]], points[face[0]]), minus(points[face[2]], points[face[0]]));
    if (lengthOf(side) < 0.00000001) {
      continue;
    }
    for (const corner of face) {
      placed.push(...points[corner]);
      normals.push(...facings[weldOf[corner]]);
      maps.push(...options.place(points[corner], side));
      shapeTones.push(pointTones[corner]);
      shapeWear.push(pointWear[corner]);
    }
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute("position", new THREE.BufferAttribute(new Float32Array(placed), 3));
  shape.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(normals), 3));
  shape.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(maps), 2));
  shape.userData.tones = shapeTones;
  shape.userData.wear = shapeWear;
  return shape;
}

// The lowest and highest corner of the box round some rows of places.
function boxRound(rows) {
  const low = [Infinity, Infinity, Infinity];
  const high = [-Infinity, -Infinity, -Infinity];
  for (const row of rows) {
    for (const place of row) {
      for (let axis = 0; axis < 3; axis += 1) {
        low[axis] = Math.min(low[axis], place[axis]);
        high[axis] = Math.max(high[axis], place[axis]);
      }
    }
  }
  return { low, high };
}

// A solid through `rings`, a list of outlines with the same number of [x, y, z] places each. options:
//   bevel      metres its edges are worn off
//   soft       0 for flat faces between the edges, 1 for one round, swelling form
//   around, along   how many more places go between two corners of an outline, and between two outlines
//   tones      one number for each outline: how bright it is
//   wear       how much of the wear on its edges is kept, 0 to 1
//   rough, noise    see skinOver
//   cell       which part of the armour picture it shows: [left, bottom, right, top]
//   frontCell  another part for the faces that look towards +z, stretched over all of them
export function sculpt(THREE, rings, options) {
  const settings = Object.assign({ bevel: 0.012, soft: 0.35, around: 1, along: 1, tones: null, wear: 1, rough: 0.004, noise: null, cell: [0, 0, 1, 1], frontCell: null }, options);
  const lines = rings.map((ring) => {
    return refine(ring, true, settings.bevel, settings.around, settings.soft);
  });
  const width = lines[0].places.length;
  const rows = [];
  const wear = [];
  const tones = [];
  for (let index = 0; index < width; index += 1) {
    const column = refine(lines.map((line) => {
      return line.places[index];
    }), false, settings.bevel, settings.along, settings.soft);
    column.places.forEach((place, number) => {
      if (rows.length <= number) {
        rows.push([]);
        wear.push([]);
        tones.push([]);
      }
      const share = (number / (column.places.length - 1)) * (rings.length - 1);
      const ring = Math.min(rings.length - 2, Math.floor(share));
      const part = share - ring;
      let worn = lines[ring].wear[index] * (1 - part) + lines[ring + 1].wear[index] * part;
      if (number > 0 && number < column.places.length - 1) {
        worn = Math.max(worn, column.wear[number]);
      }
      let tone = 1;
      if (settings.tones !== null) {
        tone = settings.tones[ring] * (1 - part) + settings.tones[ring + 1] * part;
      }
      rows[number].push(place);
      wear[number].push(worn * settings.wear);
      tones[number].push(tone);
    });
  }
  // Its two ends are worn round as well.
  for (const number of [0, rows.length - 1]) {
    const { low, high } = boxRound([rows[number]]);
    const middle = towards(low, high, 0.5);
    rows[number] = rows[number].map((place) => {
      return towards(middle, place, 0.86);
    });
  }
  const { low, high } = boxRound(rows);
  const longest = Math.max(high[0] - low[0], high[1] - low[1], high[2] - low[2]);
  function place(at, side) {
    const [wide, tall, deep] = side.map(Math.abs);
    let [across, up] = [0, 1];
    let cell = settings.cell;
    let spans = [longest, longest];
    if (deep >= wide && deep >= tall) {
      if (settings.frontCell !== null && side[2] > 0) {
        cell = settings.frontCell;
        spans = [high[0] - low[0], high[1] - low[1]];
      }
    } else if (wide >= tall) {
      across = 2;
    } else {
      up = 2;
    }
    return inCell(cell, (at[across] - low[across]) / spans[0], (at[up] - low[up]) / spans[1]);
  }
  return skinOver(THREE, rows, { tones, wear, rough: settings.rough, noise: settings.noise, place });
}

// A place in one cell of the picture, a hair inside its edges.
function inCell(cell, across, up) {
  return [cell[0] + (cell[2] - cell[0]) * (0.02 + clamp(across, 0, 1) * 0.96), cell[1] + (cell[3] - cell[1]) * (0.02 + clamp(up, 0, 1) * 0.96)];
}

// A plate of bone cut to `outline`, a list of [x, y] places as seen from its front (+z). options:
//   depth     how thick it is
//   rim       how far its rim stands up over the bone next to it
//   ridge     the raised line down its face: [low y, high y, z, x]
//   dome      0 for a sharp ridge, 1 for a round swell
//   curve     how far its sides bend back round the limb, for every metre squared
//   bow       the same for its two ends
//   finely    how many more places go along each side
//   detail    how many rows of places lie between its rim and its ridge: 0 for few, 2 for all
//   keels     more raised lines: [x, y, x, y, how high, how far they reach to each side]
//   cell, rough, noise, wear   as in sculpt()
export function shield(THREE, outline, options) {
  const settings = Object.assign({ depth: 0.024, rim: 0.008, ridge: [0, 0, 0.06, 0], dome: 0.6, curve: 2, bow: 0, finely: 1, cell: [0, 0, 1, 1], rough: 0.005, noise: null, wear: 1, detail: 2, keels: [] }, options);
  const { depth, rim, ridge, curve, bow } = settings;
  const edge = refine(outline.map(([x, y]) => {
    return [x, y, 0];
  }), true, 0.014, settings.finely, 0.55);
  // How far from the ridge each row lies (1 at the edge), how high it is over the edge, how worn and how bright.
  let profile = [
    [0.9, -depth, 0.1, 0.3], [0.985, -depth * 0.55, 0.25, 0.6], [1, 0, 0.85, 0.95], [0.965, rim * 0.8 + depth * 0.3, 1, 1.1], [0.9, rim + depth * 0.3, 0.75, 1.08],
    [0.84, depth * 0.3, 0, 0.8], [0.66, depth * 0.3, 0.05, 0.95], [0.42, depth * 0.3, 0.1, 1], [0.18, depth * 0.3, 0.4, 1.04], [0, depth * 0.3, 0.72, 1.06],
  ];
  if (settings.detail === 0) {
    profile = [profile[1], profile[2], profile[4], profile[7], profile[9]];
  } else if (settings.detail === 1) {
    profile = [profile[1], profile[2], profile[3], profile[5], profile[7], profile[9]];
  }
  const rows = [];
  const wear = [];
  const tones = [];
  for (const [share, high, worn, tone] of profile) {
    const rubs = [];
    const swell = 1 - share;
    const round = Math.sqrt(Math.max(0, 1 - share * share));
    const rise = (swell + (round - swell) * settings.dome) * ridge[2];
    rows.push(edge.places.map(([x, y]) => {
      const top = [ridge[3], clamp(y, ridge[0], ridge[1])];
      const at = [top[0] + (x - top[0]) * share, top[1] + (y - top[1]) * share];
      const middle = (ridge[0] + ridge[1]) / 2;
      let keel = 0;
      let rub = 0;
      for (const [startX, startY, endX, endY, tall, reach] of settings.keels) {
        const wide = endX - startX;
        const long = endY - startY;
        const along = clamp(((at[0] - startX) * wide + (at[1] - startY) * long) / (wide * wide + long * long), 0, 1);
        const away = Math.hypot(at[0] - startX - wide * along, at[1] - startY - long * along);
        keel = Math.max(keel, tall * Math.max(0, 1 - away / reach));
        rub = Math.max(rub, 1 - away / (reach * 0.5));
      }
      rubs.push(rub);
      return [at[0], at[1], high + rise + keel - curve * (at[0] - ridge[3]) ** 2 - bow * (at[1] - middle) ** 2];
    }));
    wear.push(edge.places.map((place, index) => {
      return Math.max(worn * (0.75 + 0.25 * edge.wear[index]), rubs[index] * 0.95) * settings.wear;
    }));
    tones.push(edge.places.map(() => {
      return tone;
    }));
  }
  const { low, high } = boxRound(rows);
  function place(at) {
    return inCell(settings.cell, (at[0] - low[0]) / (high[0] - low[0]), (at[1] - low[1]) / (high[1] - low[1]));
  }
  return skinOver(THREE, rows, { tones, wear, rough: settings.rough, noise: settings.noise, place });
}

// A bent thorn from one place to another by way of a third, `radius` thick at its foot. options: { sides, steps, cell,
// flat (how thick it is one way next to the other), wear }.
export function spike(THREE, from, by, to, radius, options) {
  const settings = Object.assign({ sides: 6, steps: 4, cell: [0, 0, 1, 1], flat: 1, wear: 1 }, options);
  const rows = [];
  const wear = [];
  const tones = [];
  let across = null;
  for (let step = 0; step <= settings.steps; step += 1) {
    const share = step / settings.steps;
    const middle = towards(towards(from, by, share), towards(by, to, share), share);
    const along = towards(minus(by, from), minus(to, by), share);
    const length = Math.max(0.0001, lengthOf(along));
    if (across === null) {
      let aside = [0, 0, 1];
      if (Math.abs(along[2]) > length * 0.8) {
        aside = [1, 0, 0];
      }
      across = aside;
    }
    const up = crossOf(along, across);
    const upLength = Math.max(0.0001, lengthOf(up));
    const right = crossOf(up, along);
    const rightLength = Math.max(0.0001, lengthOf(right));
    const thick = radius * (1 - share ** 1.4) + 0.0008;
    const row = [];
    for (let side = 0; side < settings.sides; side += 1) {
      const angle = (side / settings.sides) * Math.PI * 2;
      const wide = (Math.cos(angle) * thick) / rightLength;
      const high = (Math.sin(angle) * thick * settings.flat) / upLength;
      row.push([middle[0] + right[0] * wide + up[0] * high, middle[1] + right[1] * wide + up[1] * high, middle[2] + right[2] * wide + up[2] * high]);
    }
    rows.push(row);
    wear.push(row.map(() => {
      return share * 0.9 * settings.wear;
    }));
    tones.push(row.map(() => {
      return 0.55 + share * 0.6;
    }));
  }
  const { low, high } = boxRound(rows);
  const longest = Math.max(high[0] - low[0], high[1] - low[1], high[2] - low[2]);
  function place(at) {
    return inCell(settings.cell, ((at[0] - low[0] + at[2] - low[2]) / longest) * 0.4, ((at[1] - low[1]) / longest) * 0.4);
  }
  return skinOver(THREE, rows, { tones, wear, rough: 0, noise: null, place });
}

// Turns a shape over from one side of the body to the other, picture and all.
export function turnedOver(shape) {
  const place = shape.attributes.position;
  const normal = shape.attributes.normal;
  const map = shape.attributes.uv;
  // Three corners make a face. The last two change places, or it would look inwards.
  function swap(values, size, index) {
    for (let part = 0; part < size; part += 1) {
      const former = values[(index + 1) * size + part];
      values[(index + 1) * size + part] = values[(index + 2) * size + part];
      values[(index + 2) * size + part] = former;
    }
  }
  for (let index = 0; index < place.count; index += 1) {
    place.setX(index, -place.getX(index));
    normal.setX(index, -normal.getX(index));
  }
  for (let index = 0; index < place.count; index += 3) {
    swap(place.array, 3, index);
    swap(normal.array, 3, index);
    swap(map.array, 2, index);
    swap(shape.userData.tones, 1, index);
    swap(shape.userData.wear, 1, index);
  }
  return shape;
}

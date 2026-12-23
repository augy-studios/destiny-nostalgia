// Warpriest: modelling as if in clay. bones.mjs and rocks.mjs make their forms with it, and scripts/bake-warpriest.mjs keeps
// what comes out in files, because working it out takes seconds. The site only reads those: see
// main-site/js/play/warpriest-scene-clay.js.
//
// A form is a function (x, y, z) that says how far a place is from the skin of a body: below 0 inside it, above 0 outside.
// Forms can be run together, cut out of each other and bent, which gives heavy, grown shapes that no row of outlines can.
//   ball, rod, block, wedge, slab    simple forms
//   joined, without, within          several forms made into one, with soft seams
//   mirrored                         a form on both sides
//   mould()                          turns a form into a skin of flat faces
//
// mould() feels its way along the skin with a net of small cells, then takes out the places that a flat stretch can
// do without, so that most of what is drawn goes where the form turns.

import { clamp } from "../../main-site/js/play/warpriest-scene-paint.js";

/* ------------------------------------------------------------------ */
/* Forms                                                                */
/* ------------------------------------------------------------------ */

// An egg round `centre` with three half sizes.
export function ball(centre, reach) {
  const [middleX, middleY, middleZ] = centre;
  const [wide, tall, deep] = reach;
  return (x, y, z) => {
    const across = (x - middleX) / wide;
    const up = (y - middleY) / tall;
    const along = (z - middleZ) / deep;
    const near = Math.sqrt(across * across + up * up + along * along);
    const slope = Math.sqrt((across / wide) ** 2 + (up / tall) ** 2 + (along / deep) ** 2);
    if (slope < 0.000001) {
      return -Math.min(wide, tall, deep);
    }
    return (near * (near - 1)) / slope;
  };
}

// A round bar from one place to another, `first` thick at its start and `last` at its end.
export function rod(from, to, first, last) {
  const [startX, startY, startZ] = from;
  const wide = to[0] - startX;
  const tall = to[1] - startY;
  const deep = to[2] - startZ;
  const square = wide * wide + tall * tall + deep * deep;
  return (x, y, z) => {
    const besideX = x - startX;
    const besideY = y - startY;
    const besideZ = z - startZ;
    const share = Math.max(0, Math.min(1, (besideX * wide + besideY * tall + besideZ * deep) / square));
    const awayX = besideX - wide * share;
    const awayY = besideY - tall * share;
    const awayZ = besideZ - deep * share;
    return Math.sqrt(awayX * awayX + awayY * awayY + awayZ * awayZ) - (first + (last - first) * share);
  };
}

// A row of bars through `points`, each [x, y, z, thickness].
export function bow(points, soft) {
  const bars = [];
  for (let index = 0; index < points.length - 1; index += 1) {
    bars.push(rod(points[index], points[index + 1], points[index][3], points[index + 1][3]));
  }
  return joined(soft, ...bars);
}

// A block with rounded edges.
export function block(centre, half, round) {
  const [middleX, middleY, middleZ] = centre;
  const [wide, tall, deep] = [half[0] - round, half[1] - round, half[2] - round];
  return (x, y, z) => {
    const across = Math.abs(x - middleX) - wide;
    const up = Math.abs(y - middleY) - tall;
    const along = Math.abs(z - middleZ) - deep;
    const outX = Math.max(0, across);
    const outY = Math.max(0, up);
    const outZ = Math.max(0, along);
    return Math.sqrt(outX * outX + outY * outY + outZ * outZ) + Math.min(0, Math.max(across, up, along)) - round;
  };
}

// What lies behind all of `cuts`, each [a place on it, the way it faces]. `soft` rounds the edges between them.
export function wedge(cuts, soft) {
  const planes = cuts.map(([place, out]) => {
    const length = Math.hypot(...out);
    const facing = [out[0] / length, out[1] / length, out[2] / length];
    return [facing[0], facing[1], facing[2], facing[0] * place[0] + facing[1] * place[1] + facing[2] * place[2]];
  });
  return (x, y, z) => {
    let far = -9;
    for (const [outX, outY, outZ, distance] of planes) {
      far = softMost(far, outX * x + outY * y + outZ * z - distance, soft);
    }
    return far;
  };
}

// How far a place is from an outline of [x, y] corners: below 0 inside.
export function outlineDistance(outline) {
  const count = outline.length;
  return (x, y) => {
    let nearest = Infinity;
    let isInside = false;
    for (let index = 0; index < count; index += 1) {
      const [startX, startY] = outline[index];
      const [endX, endY] = outline[(index + 1) % count];
      const wide = endX - startX;
      const tall = endY - startY;
      const besideX = x - startX;
      const besideY = y - startY;
      const share = Math.max(0, Math.min(1, (besideX * wide + besideY * tall) / (wide * wide + tall * tall)));
      const awayX = besideX - wide * share;
      const awayY = besideY - tall * share;
      nearest = Math.min(nearest, awayX * awayX + awayY * awayY);
      if ((startY > y) !== (endY > y) && x < startX + (wide * (y - startY)) / tall) {
        isInside = !isInside;
      }
    }
    if (isInside) {
      return -Math.sqrt(nearest);
    }
    return Math.sqrt(nearest);
  };
}

// A thick slab cut to an outline of [x, y] corners. bend(x, y) is where the middle of its thickness lies in z, and
// `thick` is a number or a function of (x, y).
export function slab(outline, thick, soft, bend) {
  const beside = outlineDistance(outline);
  let half = thick;
  if (typeof thick !== "function") {
    half = () => {
      return thick / 2;
    };
  }
  return (x, y, z) => {
    return softMost(beside(x, y), (Math.abs(z - bend(x, y)) - half(x, y)) * 0.86, soft);
  };
}

// The larger of two distances, with a round edge `soft` metres wide where they meet.
export function softMost(first, second, soft) {
  const overlap = Math.max(0, soft - Math.abs(first - second));
  return Math.max(first, second) + (overlap * overlap) / (soft * 4 + 0.0000001);
}

function softLeast(first, second, soft) {
  const overlap = Math.max(0, soft - Math.abs(first - second));
  return Math.min(first, second) - (overlap * overlap) / (soft * 4 + 0.0000001);
}

// Forms run together. `soft` is how wide the seams between them are filled.
export function joined(soft, ...forms) {
  return (x, y, z) => {
    let near = forms[0](x, y, z);
    for (let index = 1; index < forms.length; index += 1) {
      near = softLeast(near, forms[index](x, y, z), soft);
    }
    return near;
  };
}

// The first form with the others taken out of it.
export function without(soft, form, ...holes) {
  return (x, y, z) => {
    let near = form(x, y, z);
    for (const hole of holes) {
      near = softMost(near, -hole(x, y, z), soft);
    }
    return near;
  };
}

// Only what lies in all of the forms.
export function within(soft, ...forms) {
  return (x, y, z) => {
    let near = forms[0](x, y, z);
    for (let index = 1; index < forms.length; index += 1) {
      near = softMost(near, forms[index](x, y, z), soft);
    }
    return near;
  };
}

// The same form on both sides of x 0.
export function mirrored(form) {
  return (x, y, z) => {
    return form(Math.abs(x), y, z);
  };
}

/* ------------------------------------------------------------------ */
/* From a form to a skin                                                */
/* ------------------------------------------------------------------ */

const DIRECTIONS = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

// Which way the skin faces at a place: straight up the slope of the distance, felt at the four corners of a small pyramid
// round it. Fills in and gives back `slope`.
const slope = [0, 0, 0];
function slopeAt(form, x, y, z, step) {
  const first = form(x + step, y - step, z - step);
  const second = form(x - step, y - step, z + step);
  const third = form(x - step, y + step, z - step);
  const fourth = form(x + step, y + step, z + step);
  const slopeX = first - second - third + fourth;
  const slopeY = third - first - second + fourth;
  const slopeZ = second - first - third + fourth;
  const length = Math.max(0.0000001, Math.sqrt(slopeX * slopeX + slopeY * slopeY + slopeZ * slopeZ));
  slope[0] = slopeX / length;
  slope[1] = slopeY / length;
  slope[2] = slopeZ / length;
  return slope;
}

// Lays a net over the skin of `form` inside the box from `low` to `high`, with cells `cell` wide. Every cell the skin
// runs through gets one place, pulled to where the faces round it meet, so that sharp edges stay sharp.
// Returns { places, faces }: three numbers for each place, and three places for each face.
function layNet(form, low, high, cell) {
  const [wide, tall, deep] = [0, 1, 2].map((axis) => {
    return Math.max(2, Math.ceil((high[axis] - low[axis]) / cell)) + 1;
  });
  const steps = [1, wide, wide * tall];
  const depths = new Float32Array(wide * tall * deep);
  // Whole blocks that are far from the skin are only asked once.
  const BLOCK = 4;
  const enough = cell * BLOCK * 1.15;
  const half = (BLOCK - 1) / 2;
  for (let blockZ = 0; blockZ < deep; blockZ += BLOCK) {
    for (let blockY = 0; blockY < tall; blockY += BLOCK) {
      for (let blockX = 0; blockX < wide; blockX += BLOCK) {
        const middle = form(low[0] + (blockX + half) * cell, low[1] + (blockY + half) * cell, low[2] + (blockZ + half) * cell);
        const isFar = Math.abs(middle) > enough;
        const endX = Math.min(wide, blockX + BLOCK);
        const endY = Math.min(tall, blockY + BLOCK);
        const endZ = Math.min(deep, blockZ + BLOCK);
        for (let z = blockZ; z < endZ; z += 1) {
          for (let y = blockY; y < endY; y += 1) {
            for (let x = blockX; x < endX; x += 1) {
              let depth = middle;
              if (!isFar) {
                depth = form(low[0] + x * cell, low[1] + y * cell, low[2] + z * cell);
              }
              // The box is closed: nothing sticks out of it.
              if (x === 0 || y === 0 || z === 0 || x === wide - 1 || y === tall - 1 || z === deep - 1) {
                depth = Math.max(depth, cell * 0.2);
              }
              depths[x + y * wide + z * steps[2]] = depth;
            }
          }
        }
      }
    }
  }
  // Where the skin crosses the lines of the net: a place and a facing each, noted down for the four cells round the line.
  const MOST = 12;
  const crossings = [];
  const noted = new Int32Array(depths.length * MOST);
  const counts = new Uint8Array(depths.length);
  const quads = [];
  const place = [0, 0, 0];
  for (let z = 0; z < deep - 1; z += 1) {
    for (let y = 0; y < tall - 1; y += 1) {
      for (let x = 0; x < wide - 1; x += 1) {
        const corner = x + y * wide + z * steps[2];
        const own = depths[corner];
        for (let axis = 0; axis < 3; axis += 1) {
          const other = depths[corner + steps[axis]];
          if ((own < 0) === (other < 0)) {
            continue;
          }
          place[0] = low[0] + x * cell;
          place[1] = low[1] + y * cell;
          place[2] = low[2] + z * cell;
          place[axis] += (own / (own - other)) * cell;
          const facing = slopeAt(form, place[0], place[1], place[2], cell * 0.1);
          const number = crossings.length;
          crossings.push(place[0], place[1], place[2], facing[0], facing[1], facing[2]);
          const first = corner - steps[(axis + 1) % 3];
          const second = corner - steps[(axis + 2) % 3];
          const far = first - steps[(axis + 2) % 3];
          for (const near of [corner, first, far, second]) {
            noted[near * MOST + counts[near]] = number;
            counts[near] += 1;
          }
          if (own < 0) {
            quads.push(corner, first, far, second);
          } else {
            quads.push(second, far, first, corner);
          }
        }
      }
    }
  }
  const places = [];
  const numbers = new Int32Array(depths.length);
  for (let corner = 0; corner < counts.length; corner += 1) {
    const count = counts[corner];
    if (count === 0) {
      continue;
    }
    let [startX, startY, startZ] = [0, 0, 0];
    for (let index = 0; index < count; index += 1) {
      const number = noted[corner * MOST + index];
      startX += crossings[number] / count;
      startY += crossings[number + 1] / count;
      startZ += crossings[number + 2] / count;
    }
    let [x, y, z] = [startX, startY, startZ];
    for (let turn = 0; turn < 7; turn += 1) {
      let [pushX, pushY, pushZ] = [0, 0, 0];
      for (let index = 0; index < count; index += 1) {
        const number = noted[corner * MOST + index];
        const [outX, outY, outZ] = [crossings[number + 3], crossings[number + 4], crossings[number + 5]];
        const away = (outX * (crossings[number] - x) + outY * (crossings[number + 1] - y) + outZ * (crossings[number + 2] - z)) / count;
        pushX += outX * away;
        pushY += outY * away;
        pushZ += outZ * away;
      }
      const reach = cell * 0.7;
      x = clamp(x + pushX, startX - reach, startX + reach);
      y = clamp(y + pushY, startY - reach, startY + reach);
      z = clamp(z + pushZ, startZ - reach, startZ + reach);
    }
    numbers[corner] = places.length / 3;
    places.push(x, y, z);
  }
  const faces = new Int32Array((quads.length / 4) * 6);
  for (let quad = 0; quad < quads.length / 4; quad += 1) {
    const first = numbers[quads[quad * 4]];
    const second = numbers[quads[quad * 4 + 1]];
    const third = numbers[quads[quad * 4 + 2]];
    const fourth = numbers[quads[quad * 4 + 3]];
    faces.set([first, second, third, first, third, fourth], quad * 6);
  }
  return { places: new Float64Array(places), faces };
}

/* ------------------------------------------------------------------ */
/* Leaving out what isn't needed                                        */
/* ------------------------------------------------------------------ */

// The side of a face as a direction, as long as twice its area. Fills in `side` from `at` on.
function noteSide(places, first, second, third, side, at) {
  const wideX = places[second * 3] - places[first * 3];
  const wideY = places[second * 3 + 1] - places[first * 3 + 1];
  const wideZ = places[second * 3 + 2] - places[first * 3 + 2];
  const longX = places[third * 3] - places[first * 3];
  const longY = places[third * 3 + 1] - places[first * 3 + 1];
  const longZ = places[third * 3 + 2] - places[first * 3 + 2];
  side[at] = wideY * longZ - wideZ * longY;
  side[at + 1] = wideZ * longX - wideX * longZ;
  side[at + 2] = wideX * longY - wideY * longX;
}

// A list of folds that always gives back the cheapest first. Each fold is a number, and `costs` says what it costs.
function makeQueue(costs) {
  const entries = [];
  function add(entry) {
    const cost = costs[entry];
    let index = entries.length;
    entries.push(entry);
    while (index > 0) {
      const above = (index - 1) >> 1;
      if (costs[entries[above]] <= cost) {
        break;
      }
      entries[index] = entries[above];
      index = above;
    }
    entries[index] = entry;
  }
  function take() {
    const first = entries[0];
    const last = entries.pop();
    if (entries.length > 0) {
      const cost = costs[last];
      let index = 0;
      while (true) {
        let below = index * 2 + 1;
        if (below >= entries.length) {
          break;
        }
        if (below + 1 < entries.length && costs[entries[below + 1]] < costs[entries[below]]) {
          below += 1;
        }
        if (costs[entries[below]] >= cost) {
          break;
        }
        entries[index] = entries[below];
        index = below;
      }
      entries[index] = last;
    }
    return first;
  }
  function isEmpty() {
    return entries.length === 0;
  }
  return { add, take, isEmpty };
}

// Folds edges away until `most` faces are left, those first that change the form least. No edge gets longer than
// `longest`. Changes `places`, and returns the faces that are left.
function thinOut(places, faces, most, longest) {
  const count = places.length / 3;
  // Every place remembers the planes it lies on, summed up in ten numbers. How far a new place is from all of
  // them says what a fold would cost.
  const planes = new Float64Array(count * 10);
  const facesOf = Array.from({ length: count }, () => {
    return [];
  });
  const side = [0, 0, 0];
  const after = [0, 0, 0];
  for (let face = 0; face < faces.length; face += 3) {
    noteSide(places, faces[face], faces[face + 1], faces[face + 2], side, 0);
    const length = Math.sqrt(side[0] * side[0] + side[1] * side[1] + side[2] * side[2]);
    for (let index = 0; index < 3; index += 1) {
      facesOf[faces[face + index]].push(face);
    }
    if (length < 0.0000000001) {
      continue;
    }
    const x = side[0] / length;
    const y = side[1] / length;
    const z = side[2] / length;
    const at = faces[face] * 3;
    const distance = -(x * places[at] + y * places[at + 1] + z * places[at + 2]);
    for (let index = 0; index < 3; index += 1) {
      const start = faces[face + index] * 10;
      planes[start] += x * x * length;
      planes[start + 1] += x * y * length;
      planes[start + 2] += x * z * length;
      planes[start + 3] += x * distance * length;
      planes[start + 4] += y * y * length;
      planes[start + 5] += y * z * length;
      planes[start + 6] += y * distance * length;
      planes[start + 7] += z * z * length;
      planes[start + 8] += z * distance * length;
      planes[start + 9] += distance * distance * length;
    }
  }
  function costAt(first, second, x, y, z) {
    const one = first * 10;
    const two = second * 10;
    return (planes[one] + planes[two]) * x * x + (planes[one + 4] + planes[two + 4]) * y * y + (planes[one + 7] + planes[two + 7]) * z * z
      + 2 * ((planes[one + 1] + planes[two + 1]) * x * y + (planes[one + 2] + planes[two + 2]) * x * z + (planes[one + 5] + planes[two + 5]) * y * z)
      + 2 * ((planes[one + 3] + planes[two + 3]) * x + (planes[one + 6] + planes[two + 6]) * y + (planes[one + 8] + planes[two + 8]) * z)
      + planes[one + 9] + planes[two + 9];
  }

  // The folds on offer. A fold is only good while neither of its two places has changed: `stamps` counts their changes.
  const costs = [];
  const folds = [];
  const stamps = new Int32Array(count);
  const queue = makeQueue(costs);
  function offer(first, second) {
    const [startX, startY, startZ] = [places[first * 3], places[first * 3 + 1], places[first * 3 + 2]];
    const [endX, endY, endZ] = [places[second * 3], places[second * 3 + 1], places[second * 3 + 2]];
    const square = (startX - endX) ** 2 + (startY - endY) ** 2 + (startZ - endZ) ** 2;
    if (square > longest * longest) {
      return;
    }
    let best = 0;
    let cost = costAt(first, second, startX, startY, startZ);
    const atEnd = costAt(first, second, endX, endY, endZ);
    if (atEnd < cost) {
      cost = atEnd;
      best = 1;
    }
    const between = costAt(first, second, (startX + endX) / 2, (startY + endY) / 2, (startZ + endZ) / 2);
    if (between < cost) {
      cost = between;
      best = 0.5;
    }
    // Between equals, short edges go first.
    costs.push(Math.max(0, cost) + square * square * 0.0004);
    folds.push(first, second, best, stamps[first], stamps[second]);
    queue.add(costs.length - 1);
  }

  // Marks every place next to one, with a new mark each time.
  const marks = new Int32Array(count);
  let mark = 0;
  function neighboursOf(corner) {
    mark += 1;
    const found = [];
    for (const face of facesOf[corner]) {
      for (let index = 0; index < 3; index += 1) {
        const other = faces[face + index];
        if (other !== corner && marks[other] !== mark) {
          marks[other] = mark;
          found.push(other);
        }
      }
    }
    return found;
  }

  // A fold may not turn a face over, nor stretch one too far.
  function isSafe(corner, other, x, y, z) {
    const start = corner * 3;
    const [formerX, formerY, formerZ] = [places[start], places[start + 1], places[start + 2]];
    let isFine = true;
    for (const face of facesOf[corner]) {
      const [first, second, third] = [faces[face], faces[face + 1], faces[face + 2]];
      if (first === other || second === other || third === other) {
        continue;
      }
      noteSide(places, first, second, third, side, 0);
      places[start] = x;
      places[start + 1] = y;
      places[start + 2] = z;
      noteSide(places, first, second, third, after, 0);
      const facing = side[0] * after[0] + side[1] * after[1] + side[2] * after[2];
      const lengths = Math.sqrt((side[0] ** 2 + side[1] ** 2 + side[2] ** 2) * (after[0] ** 2 + after[1] ** 2 + after[2] ** 2));
      if (facing < lengths * 0.35) {
        isFine = false;
      }
      for (const one of [first, second, third]) {
        if ((places[one * 3] - x) ** 2 + (places[one * 3 + 1] - y) ** 2 + (places[one * 3 + 2] - z) ** 2 > longest * longest * 1.7) {
          isFine = false;
        }
      }
      places[start] = formerX;
      places[start + 1] = formerY;
      places[start + 2] = formerZ;
      if (!isFine) {
        return false;
      }
    }
    return true;
  }

  for (let corner = 0; corner < count; corner += 1) {
    for (const other of neighboursOf(corner)) {
      if (other > corner) {
        offer(corner, other);
      }
    }
  }
  let left = faces.length / 3;
  while (left > most && !queue.isEmpty()) {
    const fold = queue.take() * 5;
    const [first, second, share] = [folds[fold], folds[fold + 1], folds[fold + 2]];
    if (stamps[first] !== folds[fold + 3] || stamps[second] !== folds[fold + 4]) {
      continue;
    }
    // Both ends must share exactly two neighbours, or the skin would tear or pinch.
    const near = neighboursOf(second);
    let shared = 0;
    const others = neighboursOf(first);
    for (const one of near) {
      if (marks[one] === mark) {
        shared += 1;
      }
    }
    const x = places[first * 3] + (places[second * 3] - places[first * 3]) * share;
    const y = places[first * 3 + 1] + (places[second * 3 + 1] - places[first * 3 + 1]) * share;
    const z = places[first * 3 + 2] + (places[second * 3 + 2] - places[first * 3 + 2]) * share;
    if (shared !== 2 || others.length < 3 || !isSafe(first, second, x, y, z) || !isSafe(second, first, x, y, z)) {
      continue;
    }
    places[first * 3] = x;
    places[first * 3 + 1] = y;
    places[first * 3 + 2] = z;
    for (let index = 0; index < 10; index += 1) {
      planes[first * 10 + index] += planes[second * 10 + index];
    }
    for (const face of facesOf[second]) {
      const corners = [faces[face], faces[face + 1], faces[face + 2]];
      if (corners.includes(first)) {
        left -= 1;
        for (const corner of corners) {
          if (corner !== second) {
            facesOf[corner].splice(facesOf[corner].indexOf(face), 1);
          }
        }
        faces[face] = -1;
        continue;
      }
      faces[face + corners.indexOf(second)] = first;
      facesOf[first].push(face);
    }
    facesOf[second] = [];
    stamps[first] += 1;
    stamps[second] += 1;
    for (const other of neighboursOf(first)) {
      offer(first, other);
    }
  }
  const kept = [];
  for (let face = 0; face < faces.length; face += 3) {
    if (faces[face] >= 0) {
      kept.push(faces[face], faces[face + 1], faces[face + 2]);
    }
  }
  return kept;
}

/* ------------------------------------------------------------------ */
/* The finished shape                                                   */
/* ------------------------------------------------------------------ */

// Makes the skin of a form. options:
//   low, high    the corners of a box it lies in
//   cell         how fine the net is, in metres
//   faces        how many faces it may have
//   longest      the longest an edge may get, in cells
//   isEven       true when both sides of x 0 are alike. Then only one is modelled, and the other is its mirror image
//   push(x, y, z, facing)   metres to push each place out or in: roughness that is too fine to be part of the form
//   crease       faces that meet at a sharper angle than this (as a cosine) get a hard edge between them
//   wornAt       how far apart it feels for worn edges and dirty hollows, in metres
//   wear(x, y, z, facing, worn)    how rubbed a place is, 0 to 1, from how much of an edge it is
//   tone(x, y, z, facing, hollow)  how bright it is, from how deep in a hollow it lies (0 to 1)
//   picture      how the painted surface lies on it: see readClay() in warpriest-scene-clay.js
// Returns { places, faces, tones, wear, isEven, crease, onCut, picture }: three numbers for each place, three places for each
// face, and one tone and one wear for each place.
export function mould(form, options) {
  const settings = Object.assign({ faces: 2000, longest: 7, isEven: false, push: null, crease: 0.55, wornAt: 0.02, wear: null, tone: null }, options);
  const { isEven, cell } = settings;
  let whole = form;
  let low = settings.low;
  let most = settings.faces;
  if (isEven) {
    // Cut through the middle. The faces of the cut hold its edge in place and are left out at the end.
    whole = (x, y, z) => {
      return Math.max(-x, form(x, y, z));
    };
    low = [-cell * 1.4, low[1], low[2]];
    most = Math.round(most * 0.54);
  }
  const { places, faces: net } = layNet(whole, low, settings.high, cell);
  const onCut = cell * 0.02;
  if (settings.push !== null) {
    const pushes = new Float64Array(places.length);
    for (let at = 0; at < places.length; at += 3) {
      const [x, y, z] = [places[at], places[at + 1], places[at + 2]];
      const facing = slopeAt(form, x, y, z, cell * 0.5);
      if (isEven && x < onCut) {
        facing[0] = 0;
      }
      const amount = settings.push(x, y, z, facing);
      pushes[at] = facing[0] * amount;
      pushes[at + 1] = facing[1] * amount;
      pushes[at + 2] = facing[2] * amount;
    }
    for (let at = 0; at < places.length; at += 1) {
      places[at] += pushes[at];
    }
  }
  let faces = thinOut(places, net, most, cell * settings.longest);
  if (isEven) {
    // The faces of the cut are left out, and so are the narrow ones that round off its edge. What was joined to them goes to
    // the very middle, where it meets its mirror image. Otherwise a thin line would run down it.
    const others = [];
    for (let face = 0; face < faces.length; face += 3) {
      const corners = [faces[face], faces[face + 1], faces[face + 2]];
      const [first, second, third] = corners.map((corner) => {
        return [places[corner * 3], places[corner * 3 + 1], places[corner * 3 + 2]];
      });
      const side = [
        (second[1] - first[1]) * (third[2] - first[2]) - (second[2] - first[2]) * (third[1] - first[1]),
        (second[2] - first[2]) * (third[0] - first[0]) - (second[0] - first[0]) * (third[2] - first[2]),
        (second[0] - first[0]) * (third[1] - first[1]) - (second[1] - first[1]) * (third[0] - first[0]),
      ];
      const isNear = Math.max(first[0], second[0], third[0]) < cell * 0.7;
      if (isNear && side[0] < -0.35 * Math.hypot(...side)) {
        for (const corner of corners) {
          places[corner * 3] = 0;
        }
      } else {
        others.push(...corners);
      }
    }
    faces = others;
  }
  // Only the places that are still part of a face are kept.
  const numbers = new Map();
  for (const corner of faces) {
    if (!numbers.has(corner)) {
      numbers.set(corner, numbers.size);
    }
  }
  // How worn and how bright each place is.
  const step = settings.wornAt;
  const kept = [];
  const worns = [];
  const brights = [];
  for (const corner of numbers.keys()) {
    const [x, y, z] = [places[corner * 3], places[corner * 3 + 1], places[corner * 3 + 2]];
    let around = -6 * form(x, y, z);
    for (const [aside, up, along] of DIRECTIONS) {
      around += form(x + aside * step, y + up * step, z + along * step) + form(x - aside * step, y - up * step, z - along * step);
    }
    const bend = around / step;
    const facing = slopeAt(form, x, y, z, step * 0.4);
    let worn = clamp(bend * 0.9, 0, 1);
    const hollow = clamp(-bend * 1.1, 0, 1);
    if (settings.wear !== null) {
      worn = settings.wear(x, y, z, facing, worn);
    }
    let tone = 1 - hollow * 0.6;
    if (settings.tone !== null) {
      tone = settings.tone(x, y, z, facing, hollow);
    }
    kept.push(x, y, z);
    worns.push(worn);
    brights.push(tone);
  }
  return {
    places: kept, faces: faces.map((corner) => { return numbers.get(corner); }), tones: brights, wear: worns, isEven, crease: settings.crease, onCut, picture: settings.picture,
  };
}

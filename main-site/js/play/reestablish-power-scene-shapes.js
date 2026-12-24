// The modelling tools for Reestablish Power's town. A shaper gathers surfaces, one mesh for each
// paint, so that a whole street is drawn in a dozen goes. Every point carries its place, the way it
// looks, its spot on the paint, a tint and how much sand lies on it.

import { CELLS, PAINT_SIZES } from "./reestablish-power-scene-paint.js";

const TURN = Math.PI * 2;

/* Small helpers for places written as [x, y, z]. */

export function add(first, second, share = 1) {
  return [first[0] + second[0] * share, first[1] + second[1] * share, first[2] + second[2] * share];
}
export function cross(first, second) {
  return [first[1] * second[2] - first[2] * second[1], first[2] * second[0] - first[0] * second[2], first[0] * second[1] - first[1] * second[0]];
}
export function dotOf(first, second) {
  return first[0] * second[0] + first[1] * second[1] + first[2] * second[2];
}
export function unit(vector) {
  const length = Math.max(0.000001, Math.hypot(...vector));
  return vector.map((value) => {
    return value / length;
  });
}
export function distance(first, second) {
  return Math.hypot(first[0] - second[0], first[1] - second[1], first[2] - second[2]);
}

// Two directions square to `normal` and to each other: [right, up].
export function frameFor(normal) {
  let guide = [0, 1, 0];
  if (Math.abs(normal[1]) > 0.98) {
    guide = [0, 0, -1];
  }
  const right = unit(cross(guide, normal));
  return [right, unit(cross(normal, right))];
}

// A smooth line through `places` with a point about every `step` metres.
export function smoothLine(places, step) {
  const points = [];
  for (let index = 0; index < places.length - 1; index += 1) {
    const before = places[Math.max(0, index - 1)];
    const from = places[index];
    const to = places[index + 1];
    const after = places[Math.min(places.length - 1, index + 2)];
    const count = Math.max(1, Math.round(distance(from, to) / step));
    for (let part = 0; part < count; part += 1) {
      const t = part / count;
      points.push([0, 1, 2].map((axis) => {
        const tangentFrom = (to[axis] - before[axis]) * 0.5;
        const tangentTo = (after[axis] - from[axis]) * 0.5;
        const t2 = t * t;
        const t3 = t2 * t;
        return from[axis] * (2 * t3 - 3 * t2 + 1) + tangentFrom * (t3 - 2 * t2 + t) + to[axis] * (3 * t2 - 2 * t3) + tangentTo * (t3 - t2);
      }));
    }
  }
  points.push(places[places.length - 1]);
  return points;
}

// Makes one mesh of all parts with the same paint, so that a place needs few draw calls.
export function joinPaints(THREE, parts) {
  const byPaint = new Map();
  for (const [paint, geometry] of parts) {
    if (!byPaint.has(paint)) {
      byPaint.set(paint, []);
    }
    byPaint.get(paint).push(geometry);
  }
  return Array.from(byPaint, ([paint, geometries]) => {
    if (geometries.length === 1) {
      return [paint, geometries[0]];
    }
    const joined = new THREE.BufferGeometry();
    for (const [name, { itemSize }] of Object.entries(geometries[0].attributes)) {
      const length = geometries.reduce((sum, geometry) => { return sum + geometry.attributes[name].array.length; }, 0);
      const values = new Float32Array(length);
      let filled = 0;
      for (const geometry of geometries) {
        values.set(geometry.attributes[name].array, filled);
        filled += geometry.attributes[name].array.length;
      }
      joined.setAttribute(name, new THREE.BufferAttribute(values, itemSize));
    }
    const indexes = [];
    let first = 0;
    for (const geometry of geometries) {
      for (const index of geometry.index.array) {
        indexes.push(first + index);
      }
      first += geometry.attributes.position.count;
      geometry.dispose();
    }
    joined.setIndex(new THREE.BufferAttribute(new Uint32Array(indexes), 1));
    return [paint, joined];
  });
}

// `detail` is 1 for everything, or less to make every curve out of fewer pieces.
export function createShaper(THREE, detail = 1) {
  const buckets = new Map();
  let bucket = null;
  let paint = "steel";
  let tint = [1, 1, 1];
  let sand = 0;
  // Where things are being built: a place and three directions, or null for the town itself.
  let frame = null;
  let shift = 0.37;

  function move(place) {
    if (frame === null) {
      return place;
    }
    return add(add(add(frame.at, frame.right, place[0]), frame.up, place[1]), frame.front, place[2]);
  }
  function turn(direction) {
    if (frame === null) {
      return direction;
    }
    return unit(add(add(add([0, 0, 0], frame.right, direction[0]), frame.up, direction[1]), frame.front, direction[2]));
  }
  // u and v are metres on the paint, or 0 to 1 in a cell of the sheet.
  function point(place, normal, u, v) {
    bucket.positions.push(...move(place));
    bucket.normals.push(...turn(normal));
    bucket.uvs.push(u, v);
    bucket.tints.push(tint[0], tint[1], tint[2], sand);
    bucket.count += 1;
    return bucket.count - 1;
  }
  function onPaint(u, v) {
    if (PAINT_SIZES[paint] === undefined) {
      return [u, v];
    }
    return [u / PAINT_SIZES[paint][0], v / PAINT_SIZES[paint][1]];
  }
  function onCell(cell, u, v) {
    const index = CELLS[cell];
    return [((index % 4) + 0.012 + u * 0.976) / 4, 1 - (Math.floor(index / 4) + 0.012 + (1 - v) * 0.976) / 4];
  }
  function fewer(count, givenLeast) {
    let least = givenLeast;
    if (detail < 0.4) {
      least = Math.ceil(givenLeast * 0.72);
    }
    return Math.max(Math.min(count, least), Math.round(count * detail));
  }

  const shaper = {
    detail,

    // The paint for what comes next. Tints multiply it.
    use(name, givenTint = [1, 1, 1], givenSand = 0) {
      paint = name;
      tint = givenTint;
      sand = givenSand;
      if (!buckets.has(name)) {
        buckets.set(name, { positions: [], normals: [], uvs: [], tints: [], indexes: [], count: 0 });
      }
      bucket = buckets.get(name);
    },

    // Builds in a frame of its own: `at`, turned `yaw` degrees, and tilted if asked. Or give
    // `right`, `up` and `front` straight away.
    within({ at, yaw = 0, tilt = 0, roll = 0, right = null, up = null, front = null, scale = 1 }, build) {
      const outer = frame;
      let axes = [right, up, front];
      if (right === null) {
        const matrix = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler((tilt * Math.PI) / 180, (yaw * Math.PI) / 180, (roll * Math.PI) / 180, "YXZ"));
        const parts = matrix.elements;
        axes = [[parts[0], parts[1], parts[2]], [parts[4], parts[5], parts[6]], [parts[8], parts[9], parts[10]]];
      }
      const place = move(at);
      axes = axes.map((axis) => {
        if (outer === null) {
          return axis.map((value) => { return value * scale; });
        }
        return add(add(add([0, 0, 0], outer.right, axis[0] * scale), outer.up, axis[1] * scale), outer.front, axis[2] * scale);
      });
      frame = { at: place, right: axes[0], up: axes[1], front: axes[2] };
      build();
      frame = outer;
    },

    // A flat four-sided face, its corners given against the clock as seen from its front,
    // starting at the bottom left. With `cell` it shows that thing from the sheet.
    face(corners, { cell = null, span = [1, 1] } = {}) {
      const normal = unit(cross(add(corners[1], corners[0], -1), add(corners[3], corners[0], -1)));
      const wide = distance(corners[0], corners[1]);
      const high = distance(corners[0], corners[3]);
      let left = 0;
      let low = 0;
      if (cell === null) {
        // The paint carries on from one face to the next one beside it.
        left = corners[0][0] * 0.91 + corners[0][2] * 0.77 + shift;
        low = corners[0][1];
      }
      const spots = [[0, 0], [1, 0], [1, 1], [0, 1]];
      const [first, second, third, fourth] = corners.map((corner, index) => {
        const [u, v] = spots[index];
        if (cell === null) {
          return point(corner, normal, ...onPaint(left + u * wide, low + v * high));
        }
        return point(corner, normal, ...onCell(cell, u * span[0], v * span[1]));
      });
      bucket.indexes.push(first, second, third, first, third, fourth);
    },

    // A round plate facing +z that shows the middle of a thing from the sheet.
    disc([x, y, z], radius, cell) {
      const count = fewer(36, 16);
      const middle = point([x, y, z], [0, 0, 1], ...onCell(cell, 0.5, 0.5));
      const edge = Array.from({ length: count }, (unused, step) => {
        const angle = (step / count) * TURN;
        const [across, up] = [Math.cos(angle), Math.sin(angle)];
        return point([x + across * radius, y + up * radius, z], [0, 0, 1], ...onCell(cell, 0.5 + across * 0.48, 0.5 + up * 0.48));
      });
      edge.forEach((one, step) => {
        bucket.indexes.push(middle, one, edge[(step + 1) % count]);
      });
    },

    // A triangle with its own spots on a cell: used for the plates of a node.
    triangle(corners, cell) {
      const normal = unit(cross(add(corners[1], corners[0], -1), add(corners[2], corners[0], -1)));
      const spots = [[0, 0], [1, 0], [0.5, 1]];
      const points = corners.map((corner, index) => {
        return point(corner, normal, ...onCell(cell, ...spots[index]));
      });
      bucket.indexes.push(...points);
    },

    // A box round `at`, with worn edges that catch the light. `cells` names what's on its sides:
    // { front, back, left, right, top } from the sheet.
    box(at, size, { bevel = 0.03, cells = null, yaw = 0, tilt = 0, roll = 0, hasNoEnds = false } = {}) {
      if (yaw !== 0 || tilt !== 0 || roll !== 0) {
        shaper.within({ at, yaw, tilt, roll }, () => {
          shaper.box([0, 0, 0], size, { bevel, cells });
        });
        return;
      }
      const half = size.map((value) => { return value / 2; });
      let edge = Math.min(bevel, half[0] * 0.6, half[1] * 0.6, half[2] * 0.6);
      if (detail < 0.5 || (paint === "spire" && detail < 1) || Math.max(...size) < 2.7 - detail * 2.4) {
        edge = 0;
      }
      if (detail < 1 && Math.min(...size) < 0.22) {
        // The worn edge of a thin bar shows on big machines only.
        edge = 0;
      }
      shift = (shift * 1.618 + 0.271) % 7;
      const sides = [["right", 0, 1], ["left", 0, -1], ["top", 1, 1], ["bottom", 1, -1], ["front", 2, 1], ["back", 2, -1]];
      const corners = {};
      if (hasNoEnds) {
        sides.length = 4;
      }
      for (const [name, axis, sign] of sides) {
        const normal = [0, 0, 0];
        normal[axis] = sign;
        let [right, up] = [[0, 0, -sign], [0, 1, 0]];
        if (axis === 1) {
          [right, up] = [[1, 0, 0], [0, 0, -sign]];
        } else if (axis === 2) {
          [right, up] = [[sign, 0, 0], [0, 1, 0]];
        }
        const rightAxis = right.findIndex((value) => { return value !== 0; });
        const upAxis = up.findIndex((value) => { return value !== 0; });
        const wide = half[rightAxis] - edge;
        const high = half[upAxis] - edge;
        const ids = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([across, along]) => {
          const place = [0, 0, 0];
          place[axis] = sign * half[axis];
          place[rightAxis] = right[rightAxis] * across * wide;
          place[upAxis] = up[upAxis] * along * high;
          let spot = onPaint(across * wide + at[0] + at[2] + shift, along * high + at[1]);
          if (cells !== null && cells[name] !== undefined) {
            spot = onCell(cells[name], across * 0.5 + 0.5, along * 0.5 + 0.5);
          } else if (cells !== null) {
            spot = onCell("braced", across * 0.5 + 0.5, along * 0.5 + 0.5);
          }
          const id = point(add(at, place), normal, ...spot);
          const key = place.map((value) => { return Math.sign(value); });
          corners[`${axis}:${key.join(",")}`] = id;
          return id;
        });
        bucket.indexes.push(ids[0], ids[1], ids[2], ids[0], ids[2], ids[3]);
      }
      if (edge < 0.004) {
        return;
      }
      // The worn edges and corners between the sides.
      const corner = (axis, x, y, z) => { return corners[`${axis}:${x},${y},${z}`]; };
      for (const one of [-1, 1]) {
        for (const two of [-1, 1]) {
          const strips = [
            [corner(1, one, two, 1), corner(1, one, two, -1), corner(0, one, two, -1), corner(0, one, two, 1), one * two],
            [corner(2, 1, one, two), corner(2, -1, one, two), corner(1, -1, one, two), corner(1, 1, one, two), one * two],
            [corner(0, one, 1, two), corner(0, one, -1, two), corner(2, one, -1, two), corner(2, one, 1, two), one * two],
          ];
          for (const [a, b, c, d, way] of strips) {
            if (way > 0) {
              bucket.indexes.push(a, d, b, d, c, b);
            } else {
              bucket.indexes.push(a, b, d, d, b, c);
            }
          }
          for (const three of [-1, 1]) {
            const [a, b, c] = [corner(0, one, two, three), corner(1, one, two, three), corner(2, one, two, three)];
            if (one * two * three > 0) {
              bucket.indexes.push(a, b, c);
            } else {
              bucket.indexes.push(a, c, b);
            }
          }
        }
      }
    },

    // A surface through a grid of places: rows[row][column]. `isRound` joins the last column to
    // the first. Its front is where the rows go up and the columns go right. `isHard` keeps the
    // edges between the rows sharp, and `isLevel` the layers of the paint level. `isUpright` stands
    // them on end and half as big again, for rock in tall blocks. Pieces with all four corners in
    // `isLeftOut` aren't made.
    grid(rows, { isRound = false, isTurned = false, isHard = false, isLevel = false, isUpright = false, cell = null, sandAt = null, tintAt = null, isLeftOut = null } = {}) {
      const across = rows[0].length;
      let columns = across;
      if (isRound) {
        columns = across + 1;
      }
      const baseTint = tint;
      const baseSand = sand;
      const alongs = [0];
      for (let column = 1; column < columns; column += 1) {
        alongs.push(alongs[column - 1] + distance(rows[0][column % across], rows[0][column - 1]));
      }
      let high = 0;
      function addRow(rowIndex, below, above, height) {
        const start = bucket.count;
        for (let column = 0; column < columns; column += 1) {
          const place = rows[rowIndex][column % across];
          let left = Math.max(0, column - 1);
          let right = Math.min(across - 1, column + 1);
          if (isRound) {
            left = (column + across - 1) % across;
            right = (column + 1) % across;
          }
          let alongRow = add(rows[rowIndex][right], rows[rowIndex][left], -1);
          if (Math.hypot(...alongRow) < 0.0001) {
            alongRow = add(rows[above][right], rows[below][left], -1);
          }
          const alongColumn = add(rows[above][column % across], rows[below][column % across], -1);
          let normal = unit(cross(alongRow, alongColumn));
          if (isTurned) {
            normal = normal.map((value) => { return -value; });
          }
          if (sandAt !== null) {
            sand = sandAt(place, rowIndex, column);
          }
          if (tintAt !== null) {
            tint = tintAt(place, rowIndex, column);
          }
          let spot = onPaint(alongs[column], height);
          if (isLevel) {
            spot = onPaint(alongs[column], place[1]);
          }
          if (isUpright) {
            spot = onPaint(place[1] * 0.68, alongs[column] * 0.68);
          }
          if (cell !== null) {
            spot = onCell(cell, column / (columns - 1), rowIndex / (rows.length - 1));
          }
          point(place, normal, ...spot);
        }
        return start;
      }
      let before = null;
      const middle = Math.floor(across / 3);
      for (let row = 0; row < rows.length; row += 1) {
        if (row > 0) {
          high += distance(rows[row][middle], rows[row - 1][middle]);
        }
        let start = null;
        if (isHard && row > 0) {
          start = addRow(row, row - 1, row, high);
        } else if (!isHard) {
          start = addRow(row, Math.max(0, row - 1), Math.min(rows.length - 1, row + 1), high);
        }
        if (row > 0) {
          for (let column = 0; column < columns - 1; column += 1) {
            const one = before + column;
            const over = start + column;
            if (isLeftOut !== null && isLeftOut(rows[row][column]) && isLeftOut(rows[row][column + 1]) && isLeftOut(rows[row - 1][column]) && isLeftOut(rows[row - 1][column + 1])) {
              continue;
            }
            if (isTurned) {
              bucket.indexes.push(one, over, one + 1, one + 1, over, over + 1);
            } else {
              bucket.indexes.push(one, one + 1, over, one + 1, over + 1, over);
            }
          }
        }
        before = start;
        if (isHard && row < rows.length - 1) {
          before = addRow(row, row, row + 1, high);
        }
      }
      tint = baseTint;
      sand = baseSand;
    },

    // A round rod along `places`; `width` is its radius or a function of the share of the way.
    tube(places, width, { sides: givenSides = 8, isClosed = false, capped = false } = {}) {
      const sides = fewer(givenSides, 5);
      let side = null;
      const count = places.length;
      const rows = places.map((place, index) => {
        let before = places[Math.max(0, index - 1)];
        let after = places[Math.min(count - 1, index + 1)];
        if (isClosed) {
          before = places[(index + count - 1) % count];
          after = places[(index + 1) % count];
        }
        const ahead = unit(add(after, before, -1));
        if (side === null) {
          [side] = frameFor(ahead);
        }
        const over = unit(cross(ahead, side));
        side = unit(cross(over, ahead));
        let radius = width;
        if (typeof width === "function") {
          radius = width(index / (count - 1));
        }
        return Array.from({ length: sides }, (unused, step) => {
          const angle = (step / sides) * TURN;
          return add(add(place, side, Math.cos(angle) * radius), over, Math.sin(angle) * radius);
        });
      });
      if (isClosed) {
        rows.push(rows[0]);
      }
      shaper.grid(rows, { isRound: true });
      if (capped) {
        for (const [ring, middle] of [[rows[0].slice().reverse(), places[0]], [rows[rows.length - 1], places[count - 1]]]) {
          shaper.grid([ring, ring.map((place) => { return add(place, add(middle, place, -1), 0.98); })], { isRound: true });
        }
      }
    },

    // A straight square beam from one place to another. Thin and far ones go without their ends,
    // which nobody can see.
    beam(from, to, wide, deep = wide) {
      const front = unit(add(to, from, -1));
      const [right, up] = frameFor(front);
      shaper.within({ at: add(from, add(to, from, -1), 0.5), right, up, front }, () => {
        const hasNoEnds = Math.max(wide, deep) < 0.15 || paint === "spire";
        shaper.box([0, 0, 0], [wide, deep, distance(from, to)], { bevel: 0, hasNoEnds });
      });
    },

    // Something turned on a lathe round the upright through `at`: profile is [radius, height]
    // from the foot up.
    turned(at, profile, givenSides = 28, { isHard = false } = {}) {
      const sides = fewer(givenSides, 14);
      const rows = profile.map(([radius, height]) => {
        return Array.from({ length: sides }, (unused, step) => {
          const angle = (step / sides) * TURN;
          return [at[0] + Math.sin(angle) * radius, at[1] + height, at[2] + Math.cos(angle) * radius];
        });
      });
      shaper.grid(rows, { isRound: true, isHard });
    },

    // An uneven ball: a stone, a lump or a limb. `lump` makes it less round.
    ball(at, sizes, { fineness = 8, lump = 0, seed = 1 } = {}) {
      const across = fewer(fineness * 2, 7);
      const rows = [];
      const up = fewer(fineness, 5);
      for (let row = 0; row <= up; row += 1) {
        const lift = -Math.PI / 2 + (row / up) * Math.PI;
        rows.push(Array.from({ length: across }, (unused, step) => {
          const angle = (step / across) * TURN;
          const direction = [Math.cos(lift) * Math.sin(angle), Math.sin(lift), Math.cos(lift) * Math.cos(angle)];
          const far = 1 + lump * (Math.sin(direction[0] * 5.1 + seed * 3.7) * 0.5 + Math.sin(direction[1] * 6.3 + seed * 1.9) * 0.4 + Math.sin(direction[2] * 7.7 + seed * 5.3) * 0.4);
          return add(at, direction.map((value, axis) => { return value * sizes[axis] * far; }));
        }));
      }
      shaper.grid(rows, { isRound: true });
    },

    // Two crossed cards with a cut-out plant on them.
    plant(at, size, kind, angle) {
      for (const turnBy of [0, 1.9]) {
        const x = Math.cos(angle + turnBy) * size * 0.5;
        const z = Math.sin(angle + turnBy) * size * 0.5;
        const corners = [[at[0] - x, at[1], at[2] - z], [at[0] + x, at[1], at[2] + z], [at[0] + x, at[1] + size, at[2] + z], [at[0] - x, at[1] + size, at[2] - z]];
        const spots = [[0, 0], [1, 0], [1, 1], [0, 1]];
        const ids = corners.map((corner, index) => {
          return point(corner, [0, 1, 0], (kind + spots[index][0]) / 4, spots[index][1]);
        });
        bucket.indexes.push(ids[0], ids[1], ids[2], ids[0], ids[2], ids[3]);
      }
    },

    // A few bent blades of moss, for what has to be one paint with the rest.
    tuft(at, size, angle) {
      for (const turnBy of [0, 1.3, 2.4]) {
        const [x, z] = [Math.cos(angle + turnBy) * size * 0.3, Math.sin(angle + turnBy) * size * 0.3];
        const [near, far, top] = [[at[0] - x, at[1], at[2] - z], [at[0] + x, at[1], at[2] + z], [at[0] + z * 0.8, at[1] + size * 0.45, at[2] - x * 0.8]];
        const ids = [near, far, top].map((corner) => { return point(corner, [0, 1, 0], 0.3, 0.3); });
        bucket.indexes.push(ids[0], ids[1], ids[2], ids[1], ids[0], ids[2]);
      }
    },

    // The finished shapes: [name of the paint, geometry] for each.
    build() {
      return Array.from(buckets, ([name, made]) => {
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(made.positions), 3));
        geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(made.normals), 3));
        geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(made.uvs), 2));
        geometry.setAttribute("aTint", new THREE.BufferAttribute(new Float32Array(made.tints), 4));
        geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(made.indexes), 1));
        return [name, geometry];
      });
    },
  };
  return shaper;
}

// What Iatros's cave is built with: a dice that always falls the same way, lumpy noise for rock,
// and the builder, who joins thousands of small pieces into one mesh per surface.

import { metresOf } from "./iatros-scene-shade.js";

// A row of numbers from 0 to 1 that is the same every time for one start number.
export function seededRandom(start) {
  let state = start >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

// A number from 0 to 1 for a place on a grid.
function chanceAt(x, y, z) {
  let number = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647);
  number = Math.imul(number ^ (number >>> 13), 1274126177);
  number = Math.imul(number ^ (number >>> 16), 2246822519);
  return ((number ^ (number >>> 13)) >>> 0) / 4294967296;
}

function smooth(share) {
  return share * share * (3 - 2 * share);
}

// Soft noise from 0 to 1 anywhere in space.
export function noiseAt(x, y, z) {
  const left = Math.floor(x);
  const low = Math.floor(y);
  const back = Math.floor(z);
  const alongX = smooth(x - left);
  const alongY = smooth(y - low);
  const alongZ = smooth(z - back);
  let sum = 0;
  for (let corner = 0; corner < 8; corner += 1) {
    const stepX = corner & 1;
    const stepY = (corner >> 1) & 1;
    const stepZ = corner >> 2;
    const share = (1 - stepX + (2 * stepX - 1) * alongX) * (1 - stepY + (2 * stepY - 1) * alongY) * (1 - stepZ + (2 * stepZ - 1) * alongZ);
    sum += share * chanceAt(left + stepX, low + stepY, back + stepZ);
  }
  return sum;
}

// How far rock bulges out at a place, from 0 to about 1: boulders pressed together, with
// creases between them.
function boulderAt(x, y, z) {
  const left = Math.floor(x);
  const low = Math.floor(y);
  const back = Math.floor(z);
  let nearest = 9;
  let second = 9;
  for (let stepX = -1; stepX <= 1; stepX += 1) {
    for (let stepY = -1; stepY <= 1; stepY += 1) {
      for (let stepZ = -1; stepZ <= 1; stepZ += 1) {
        const cellX = left + stepX;
        const cellY = low + stepY;
        const cellZ = back + stepZ;
        const chance = chanceAt(cellX, cellY, cellZ);
        const gapX = cellX + chance - x;
        const gapY = cellY + ((chance * 57.31) % 1) - y;
        const gapZ = cellZ + ((chance * 913.7) % 1) - z;
        const gap = gapX * gapX + gapY * gapY + gapZ * gapZ;
        if (gap < nearest) {
          second = nearest;
          nearest = gap;
        } else if (gap < second) {
          second = gap;
        }
      }
    }
  }
  const crease = Math.min(1, (Math.sqrt(second) - Math.sqrt(nearest)) * 2.1);
  return Math.sqrt(Math.max(0, 1 - nearest * 0.8)) * (0.45 + 0.55 * crease);
}

// Lumps of about `size` metres, with a `fine` share of smaller ones on them.
export function lumpsAt(place, size, fine = 0.28) {
  const [x, y, z] = place;
  const bend = noiseAt(x / size + 7, y / size, z / size) * 0.9;
  const large = boulderAt(x / size + bend, y / size, z / size - bend);
  const small = boulderAt((x / size) * 2.7, (y / size) * 2.7 + bend, (z / size) * 2.7);
  return large * (1 - fine) + small * fine;
}

const PLAIN_TINT = [1, 1, 1, 0];
// For things that aren't blocks: no edge to wear.
const NO_FACE = [0, 0, 90, 90];

// Collects pieces by surface and joins each surface into one mesh. `detail` is the share of
// the corners that round and lumpy things get: 1, or less for the low quality.
export function createBuilder(THREE, random, detail = 1) {
  const heaps = new Map();
  const point = new THREE.Vector3();
  const facing = new THREE.Vector3();

  function heapOf(surface) {
    if (!heaps.has(surface)) {
      heaps.set(surface, { position: [], normal: [], uv: [], face: [], tint: [] });
    }
    return heaps.get(surface);
  }

  function addPoint(heap, x, y, z, normal, u, v, face, tint) {
    heap.position.push(x, y, z);
    heap.normal.push(normal[0], normal[1], normal[2]);
    heap.uv.push(u, v);
    heap.face.push(face[0], face[1], face[2], face[3]);
    heap.tint.push(tint[0], tint[1], tint[2], tint[3]);
  }

  function crossOf(first, second, fourth) {
    const a = [second[0] - first[0], second[1] - first[1], second[2] - first[2]];
    const b = [fourth[0] - first[0], fourth[1] - first[1], fourth[2] - first[2]];
    const normal = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const length = Math.hypot(...normal);
    if (length < 1e-9) {
      return null;
    }
    return [normal[0] / length, normal[1] / length, normal[2] / length];
  }

  const builder = {
    detail,

    // A flat piece with four corners, in order round it, `size` metres wide and high.
    quad(surface, corners, size, { tint = PLAIN_TINT, hasEdge = true } = {}) {
      const heap = heapOf(surface);
      const normal = crossOf(corners[0], corners[1], corners[3]);
      if (normal === null) {
        return;
      }
      const metres = metresOf(surface);
      const left = random();
      const low = random();
      const signs = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      for (const index of [0, 1, 2, 0, 2, 3]) {
        let face = NO_FACE;
        if (hasEdge) {
          face = [(signs[index][0] * size[0]) / 2, (signs[index][1] * size[1]) / 2, size[0] / 2, size[1] / 2];
        }
        const [x, y, z] = corners[index];
        addPoint(heap, x, y, z, normal, left + ((signs[index][0] + 1) / 2) * (size[0] / metres), low + ((signs[index][1] + 1) / 2) * (size[1] / metres), face, tint);
      }
    },

    // A block with its middle at `at`. `turn` is a Three.js quaternion, or a number for a turn
    // round the upright. `taper` is the size of its top as a share of its foot.
    block(surface, { at, size, turn = 0, taper = 1, tint = PLAIN_TINT }) {
      const corners = [];
      for (let index = 0; index < 8; index += 1) {
        const isTop = (index >> 1) & 1;
        let share = 1;
        if (isTop === 1) {
          share = taper;
        }
        point.set(((index & 1) - 0.5) * size[0] * share, (isTop - 0.5) * size[1], ((index >> 2) - 0.5) * size[2] * share);
        if (typeof turn === "number") {
          const cosine = Math.cos(turn);
          const sine = Math.sin(turn);
          point.set(point.x * cosine + point.z * sine, point.y, -point.x * sine + point.z * cosine);
        } else {
          point.applyQuaternion(turn);
        }
        corners.push([point.x + at[0], point.y + at[1], point.z + at[2]]);
      }
      const [width, height, depth] = size;
      const sides = [
        [[4, 5, 7, 6], width, height],
        [[1, 0, 2, 3], width, height],
        [[5, 1, 3, 7], depth, height],
        [[0, 4, 6, 2], depth, height],
        [[6, 7, 3, 2], width, depth],
        [[0, 1, 5, 4], width, depth],
      ];
      for (const [order, wide, high] of sides) {
        this.quad(surface, order.map((index) => { return corners[index]; }), [wide, high], { tint });
      }
    },

    // A bent sheet of `columns` by `rows`: placeAt(u, v) gives its places for u and v from 0 to
    // 1. Its light runs smoothly over it. tintAt(u, v, place) gives the colour, uvAt(place, u, v)
    // where the picture lies.
    sheet(surface, mostColumns, mostRows, placeAt, { tintAt = null, uvAt = null, isClosed = false, leastDetail = 0 } = {}) {
      // Big shapes against the light keep `leastDetail` even when the rest is built coarsely.
      const fine = Math.max(detail, leastDetail);
      const columns = Math.max(3, Math.round(mostColumns * fine));
      const rows = Math.max(1, Math.round(mostRows * Math.min(1, fine * 1.2)));
      const heap = heapOf(surface);
      const metres = metresOf(surface);
      const places = [];
      for (let row = 0; row <= rows; row += 1) {
        for (let column = 0; column <= columns; column += 1) {
          let u = column / columns;
          if (isClosed && column === columns) {
            u = 0;
          }
          places.push(placeAt(u, row / rows));
        }
      }
      const wide = columns + 1;
      const normals = places.map((place, index) => {
        const column = index % wide;
        const row = Math.floor(index / wide);
        let left = index - 1;
        let right = index + 1;
        if (column === 0) {
          left = index;
          if (isClosed) {
            left = index + columns - 1;
          }
        }
        if (column === columns) {
          right = index;
          if (isClosed) {
            right = index - columns + 1;
          }
        }
        const low = places[Math.max(0, row - 1) * wide + column];
        const high = places[Math.min(rows, row + 1) * wide + column];
        const a = [places[right][0] - places[left][0], places[right][1] - places[left][1], places[right][2] - places[left][2]];
        const b = [high[0] - low[0], high[1] - low[1], high[2] - low[2]];
        const normal = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
        const length = Math.hypot(...normal);
        if (length < 1e-9) {
          return [0, 1, 0];
        }
        return [normal[0] / length, normal[1] / length, normal[2] / length];
      });
      const tints = places.map((place, index) => {
        if (tintAt === null) {
          return PLAIN_TINT;
        }
        return tintAt((index % wide) / columns, Math.floor(index / wide) / rows, place);
      });
      for (let row = 0; row < rows; row += 1) {
        for (let column = 0; column < columns; column += 1) {
          const first = row * wide + column;
          for (const index of [first, first + 1, first + wide + 1, first, first + wide + 1, first + wide]) {
            const place = places[index];
            let uv = [(place[0] + place[2] * 0.7) / metres, (place[1] + place[2] * 0.2) / metres];
            if (uvAt !== null) {
              uv = uvAt(place, (index % wide) / columns, Math.floor(index / wide) / rows);
            }
            addPoint(heap, place[0], place[1], place[2], normals[index], uv[0], uv[1], NO_FACE, tints[index]);
          }
        }
      }
    },

    // A thick limb of rock, root or wire along a list of points. `radiusAt(v)` is its thickness,
    // `lump` how many metres it bulges out, in lumps of `lumpSize` metres.
    limb(surface, points, radiusAt, { sides = 10, steps = 20, lump = 0, lumpSize = 1, fine = 0.28, tintAt = null, squash = 1, leastDetail = 0 } = {}) {
      const curve = new THREE.CatmullRomCurve3(points.map((spot) => { return new THREE.Vector3(...spot); }));
      const middle = new THREE.Vector3();
      const way = new THREE.Vector3();
      const across = new THREE.Vector3();
      const other = new THREE.Vector3();
      const helper = new THREE.Vector3(0.31, 0.2, 0.93);
      const cache = new Map();
      function frameAt(v) {
        if (!cache.has(v)) {
          curve.getPoint(v, middle);
          curve.getTangent(v, way);
          across.crossVectors(way, helper).normalize();
          other.crossVectors(way, across).normalize();
          cache.set(v, { middle: middle.toArray(), across: across.toArray(), other: other.toArray(), radius: radiusAt(v) });
        }
        return cache.get(v);
      }
      this.sheet(surface, sides, steps, (u, v) => {
        const frame = frameAt(v);
        const angle = u * Math.PI * 2;
        const cosine = Math.cos(angle);
        const sine = Math.sin(angle) * squash;
        const out = [0, 1, 2].map((axis) => { return frame.across[axis] * cosine + frame.other[axis] * sine; });
        let radius = frame.radius;
        if (lump > 0) {
          const spot = [0, 1, 2].map((axis) => { return frame.middle[axis] + out[axis] * radius; });
          radius += (lumpsAt(spot, lumpSize, fine) - 0.45) * lump;
        }
        return [0, 1, 2].map((axis) => { return frame.middle[axis] + out[axis] * radius; });
      }, { tintAt, isClosed: true, leastDetail });
    },

    // Something turned on a lathe. `outline` is a list of [radius, height] from bottom to top,
    // `place` a matrix or null. Every stretch of it keeps a hard edge.
    lathe(surface, outline, { sides = 32, place = null, tint = PLAIN_TINT, arc = Math.PI * 2, start = 0, uvAt = null } = {}) {
      const heap = heapOf(surface);
      const count = Math.max(6, Math.round((sides * arc * Math.min(1, detail * 1.25)) / (Math.PI * 2)));
      const metres = metresOf(surface);
      let way = random();
      for (let part = 1; part < outline.length; part += 1) {
        const [lowRadius, lowHeight] = outline[part - 1];
        const [highRadius, highHeight] = outline[part];
        const length = Math.hypot(highRadius - lowRadius, highHeight - lowHeight);
        const outward = (highHeight - lowHeight) / length;
        const upward = -(highRadius - lowRadius) / length;
        for (let side = 0; side < count; side += 1) {
          for (const [around, up] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
            const angle = start + ((side + around) / count) * arc;
            const radius = lowRadius + (highRadius - lowRadius) * up;
            point.set(Math.sin(angle) * radius, lowHeight + (highHeight - lowHeight) * up, Math.cos(angle) * radius);
            facing.set(Math.sin(angle) * outward, upward, Math.cos(angle) * outward);
            let uv = [(angle * Math.max(lowRadius, highRadius, 0.3)) / metres, way + (length * up) / metres];
            if (uvAt !== null) {
              uv = uvAt(point);
            }
            if (place !== null) {
              point.applyMatrix4(place);
              facing.transformDirection(place);
            }
            addPoint(heap, point.x, point.y, point.z, facing.toArray(), uv[0], uv[1], NO_FACE, tint);
          }
        }
        way += length / metres;
      }
    },

    // A broken slab lying more or less flat: `outline` is a list of [x, z] round its middle.
    // Its rim gets extra corners, small bites and a worn edge. `tilt` is a quaternion or null.
    slab(surface, { at, outline, thickness, tilt = null, tint = PLAIN_TINT, bite = 0.22 }) {
      const heap = heapOf(surface);
      const metres = metresOf(surface);
      const rim = [];
      outline.forEach((corner, index) => {
        const next = outline[(index + 1) % outline.length];
        const length = Math.hypot(next[0] - corner[0], next[1] - corner[1]);
        const pieces = Math.max(1, Math.round((length / 0.9) * detail));
        for (let step = 0; step < pieces; step += 1) {
          const share = (step + random() * 0.6) / pieces;
          let x = corner[0] + (next[0] - corner[0]) * share;
          let z = corner[1] + (next[1] - corner[1]) * share;
          let inward = random() * random() * bite;
          if (random() < 0.12) {
            inward += bite * 1.6;
          }
          const far = Math.hypot(x, z);
          x -= (x / far) * inward;
          z -= (z / far) * inward;
          rim.push([x, z]);
        }
      });
      const turn = random() * 6.28;
      const cosine = Math.cos(turn) / metres;
      const sine = Math.sin(turn) / metres;
      const shift = [random(), random()];
      function put(x, y, z, normal, u, v) {
        point.set(x, y, z);
        facing.set(...normal);
        if (tilt !== null) {
          point.applyQuaternion(tilt);
          facing.applyQuaternion(tilt);
        }
        addPoint(heap, point.x + at[0], point.y + at[1], point.z + at[2], facing.toArray(), u, v, NO_FACE, tint);
      }
      function top(x, y, z, normal) {
        put(x, y, z, normal, x * cosine + z * sine + shift[0], z * cosine - x * sine + shift[1]);
      }
      const bevel = rim.map(() => { return 0.05 + random() * 0.16; });
      let around = random() * 4;
      rim.forEach(([x, z], index) => {
        const other = (index + 1) % rim.length;
        const [nextX, nextZ] = rim[other];
        const length = Math.hypot(nextX - x, nextZ - z);
        const out = [(z - nextZ) / length, 0, (nextX - x) / length];
        if (out[0] * x + out[2] * z < 0) {
          out[0] = -out[0];
          out[2] = -out[2];
        }
        const slope = [out[0] * 0.7, 0.7, out[2] * 0.7];
        const [innerX, innerZ] = [x * (1 - bevel[index] / 3), z * (1 - bevel[index] / 3)];
        const [innerNextX, innerNextZ] = [nextX * (1 - bevel[other] / 3), nextZ * (1 - bevel[other] / 3)];
        const drop = -bevel[index];
        const nextDrop = -bevel[other];
        top(0, 0, 0, [0, 1, 0]);
        top(innerX, 0, innerZ, [0, 1, 0]);
        top(innerNextX, 0, innerNextZ, [0, 1, 0]);
        for (const [cornerX, cornerY, cornerZ] of [[innerX, 0, innerZ], [x, drop, z], [nextX, nextDrop, nextZ], [innerX, 0, innerZ], [nextX, nextDrop, nextZ], [innerNextX, 0, innerNextZ]]) {
          top(cornerX, cornerY, cornerZ, slope);
        }
        const low = 0.86 + random() * 0.1;
        const right = around + length / metres;
        for (const [cornerX, cornerY, cornerZ, u] of [[x, drop, z, around], [x * low, -thickness, z * low, around], [nextX * low, -thickness, nextZ * low, right], [x, drop, z, around], [nextX * low, -thickness, nextZ * low, right], [nextX, nextDrop, nextZ, right]]) {
          put(cornerX, cornerY, cornerZ, out, u, cornerY / metres);
        }
        around = right;
      });
    },

    // How many triangles there are so far.
    countTriangles() {
      let sum = 0;
      for (const heap of heaps.values()) {
        sum += heap.position.length / 9;
      }
      return sum;
    },

    // Joins everything so far. Returns a list of { surface, geometry }.
    finish() {
      const pieces = [];
      for (const [surface, heap] of heaps) {
        const geometry = new THREE.BufferGeometry();
        for (const [name, list, size] of [["position", heap.position, 3], ["normal", heap.normal, 3], ["uv", heap.uv, 2], ["aFace", heap.face, 4], ["aTint", heap.tint, 4]]) {
          geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(list), size));
        }
        pieces.push({ surface, geometry });
      }
      heaps.clear();
      return pieces;
    },
  };
  return builder;
}

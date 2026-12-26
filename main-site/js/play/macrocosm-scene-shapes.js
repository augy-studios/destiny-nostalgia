// Tools for modelling Macrocosm's room by code: joining many small pieces into one mesh, and
// the shapes the Three.js build of this site doesn't have: tapered tubes, bodies lofted from
// one outline to the next, and curved plates with a real thickness.

import { layeredNoise, mix, smoothStep, tilingNoise } from "./macrocosm-scene-paint.js";

/* Joining models. */

// Collects models by the surface they use and joins each group into one mesh. `detail`
// (0 to 1) is how finely round and uneven things are cut: see steps().
export function createJoiner(THREE, detail = 1) {
  const buckets = new Map();
  const point = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const tint = new THREE.Color();

  // Adds a geometry. Options: matrix; colour; uv "box" lays the picture on by
  // position, "own" keeps what the model brings, "flat" lays it from above over
  // `flatCentre` and `flatRadius` (flatMirror -1 turns it over); scale is metres per picture; dirt darkens the lowest metre;
  // `metal` (0 to 1) is kept beside the colour, for materials that shine more on their metal parts.
  function add(name, geometry, options) {
    const { matrix = null, colour = "#ffffff", uv = "box", scale = 4, dirt = 0, flatCentre = null, flatRadius = 1, flatMirror = 1, metal = 0 } = options;
    let source = geometry;
    if (geometry.index !== null) {
      source = geometry.toNonIndexed();
    }
    const positions = source.getAttribute("position");
    const normals = source.getAttribute("normal");
    const ownSpots = source.getAttribute("uv");
    source.computeBoundingBox();
    const box = source.boundingBox.clone();
    if (matrix !== null) {
      box.applyMatrix4(matrix);
    }
    for (let corner = 0; corner < positions.count; corner += 3) {
      const corners = [];
      for (let step = 0; step < 3; step += 1) {
        point.fromBufferAttribute(positions, corner + step);
        normal.fromBufferAttribute(normals, corner + step);
        if (matrix !== null) {
          point.applyMatrix4(matrix);
          normal.transformDirection(matrix);
        }
        corners.push([point.x, point.y, point.z, normal.x, normal.y, normal.z, corner + step]);
      }
      if (!buckets.has(name)) {
        buckets.set(name, { positions: [], normals: [], uvs: [], colours: [] });
      }
      const bucket = buckets.get(name);
      const middle = [0, 1, 2].map((axis) => { return Math.abs(corners[0][axis + 3] + corners[1][axis + 3] + corners[2][axis + 3]); });
      for (const [x, y, z, normalX, normalY, normalZ, number] of corners) {
        bucket.positions.push(x, y, z);
        bucket.normals.push(normalX, normalY, normalZ);
        if (uv === "own") {
          bucket.uvs.push(ownSpots.getX(number), ownSpots.getY(number));
        } else if (uv === "flat") {
          const partX = ((x - flatCentre[0]) * flatMirror) / flatRadius;
          const partZ = (z - flatCentre[1]) / flatRadius;
          bucket.uvs.push(0.5 + partX * 0.5, 0.5 - partZ * 0.5);
        } else if (middle[1] >= middle[0] && middle[1] >= middle[2]) {
          bucket.uvs.push(x / scale, z / scale);
        } else if (middle[0] >= middle[2]) {
          bucket.uvs.push(z / scale, y / scale);
        } else {
          bucket.uvs.push(x / scale, y / scale);
        }
        tint.set(colour);
        const patch = 0.84 + layeredNoise(x * 0.11 + 7, z * 0.11 + y * 0.17 + 3, 8, 2) * 0.32;
        let shade = patch;
        if (dirt > 0) {
          shade *= mix(1 - dirt, 1, smoothStep(box.min.y, box.min.y + 1.4, y));
        }
        bucket.colours.push(tint.r * shade, tint.g * shade, tint.b * shade, metal);
      }
    }
    if (source !== geometry) {
      source.dispose();
    }
    geometry.dispose();
  }

  // Turns one group into a geometry ready for a mesh.
  function build(name) {
    const bucket = buckets.get(name);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(bucket.positions), 3));
    geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(bucket.normals), 3));
    geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(bucket.uvs), 2));
    geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(bucket.colours), 4));
    return geometry;
  }
  return {
    add,
    build,
    // How many parts to cut something into: `count` at full detail, never under `least`.
    steps(count, least = 1) {
      return Math.max(least, Math.round(count * detail));
    },
  };
}

// A matrix from a position, a turn (radians round x, y and z) and a size.
export function place(THREE, position, turn = [0, 0, 0], size = [1, 1, 1]) {
  const rotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(turn[0], turn[1], turn[2], "YXZ"));
  return new THREE.Matrix4().compose(new THREE.Vector3(...position), rotation, new THREE.Vector3(...size));
}

// Pushes every point of a model in or out a little, so no edge is straight. Points that
// share a spot move together, so nothing tears open.
export function roughen(geometry, amount, frequency, seed) {
  const positions = geometry.getAttribute("position");
  for (let index = 0; index < positions.count; index += 1) {
    const x = positions.getX(index);
    const y = positions.getY(index);
    const z = positions.getZ(index);
    const first = tilingNoise((x + seed) * frequency + 20, (y + z * 0.7) * frequency + 20, 64) - 0.5;
    const second = tilingNoise((y + seed) * frequency + 31, (z - x * 0.6) * frequency + 11, 64) - 0.5;
    const third = tilingNoise((z - seed) * frequency + 7, (x + y * 0.8) * frequency + 41, 64) - 0.5;
    positions.setXYZ(index, x + first * amount * 2, y + second * amount * 2, z + third * amount * 2);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/* Shapes. */

// Builds a model from rows of points. rows[n][m] is [x, y, z]; every row has as many points.
// The end of each row is joined to its start. The picture runs along the rows.
function skin(THREE, rows) {
  const across = rows[0].length;
  const positions = [];
  const uvs = [];
  const faces = [];
  rows.forEach((row, rowIndex) => {
    row.forEach((point, index) => {
      positions.push(point[0], point[1], point[2]);
      uvs.push(index / across, rowIndex / (rows.length - 1));
    });
  });
  for (let row = 0; row < rows.length - 1; row += 1) {
    for (let column = 0; column < across; column += 1) {
      const first = row * across + column;
      const second = row * across + ((column + 1) % across);
      faces.push(first, second, first + across, second, second + across, first + across);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
}

// A value from a list, `share` (0 to 1) of the way through it, mixed between neighbours.
function along(list, share) {
  const reach = Math.min(0.9999, Math.max(0, share)) * (list.length - 1);
  return mix(list[Math.floor(reach)], list[Math.floor(reach) + 1], reach % 1);
}

// A tube through a list of points whose thickness changes: arms, crests, trims.
// `radii` is a list of them from start to end.
export function taperedTube(THREE, points, { radii, sides = 8, steps = 12 }) {
  const curve = new THREE.CatmullRomCurve3(points.map((point) => {
    return new THREE.Vector3(...point);
  }));
  const front = new THREE.Vector3(0, 0, 1);
  const side = new THREE.Vector3();
  const upward = new THREE.Vector3();
  const rows = [];
  // One extra ring at each end closes the tube with a small round cap.
  for (let step = -1; step <= steps + 1; step += 1) {
    const share = Math.min(1, Math.max(0, step / steps));
    const middle = curve.getPoint(share);
    const ahead = curve.getTangent(share);
    let radius = along(radii, share);
    if (step === -1 || step === steps + 1) {
      radius *= 0.02;
    }
    side.copy(ahead).cross(front).normalize();
    upward.copy(side).cross(ahead).normalize();
    const row = [];
    for (let corner = 0; corner < sides; corner += 1) {
      const angle = (-corner / sides) * Math.PI * 2;
      const wide = Math.cos(angle) * radius;
      const deep = Math.sin(angle) * radius;
      row.push([middle.x + side.x * wide + upward.x * deep, middle.y + side.y * wide + upward.y * deep, middle.z + side.z * wide + upward.z * deep]);
    }
    rows.push(row);
  }
  return skin(THREE, rows);
}

// A body lofted through outlines: sections is a list of [x, y, z, half width, half depth].
// `axis` says which way it grows: "y" for torsos and helmets, "z" for boots and guns.
// `square` is 1 for round outlines and nearer 0 for boxier ones.
export function loft(THREE, sections, { axis = "y", sides = 16, square = 1, smooth = 1 }) {
  const rows = [];
  const count = (sections.length - 1) * smooth;
  for (let step = -1; step <= count + 1; step += 1) {
    const share = Math.min(1, Math.max(0, step / count));
    const [x, y, z, wide, deep] = [0, 1, 2, 3, 4].map((part) => {
      return along(sections.map((section) => { return section[part]; }), share);
    });
    let grow = 1;
    if (step === -1 || step === count + 1) {
      grow = 0.02;
    }
    const row = [];
    for (let corner = 0; corner < sides; corner += 1) {
      const angle = ((corner + 0.5) / sides) * Math.PI * 2;
      const cosine = Math.cos(angle);
      const sine = Math.sin(angle);
      const first = Math.sign(cosine) * Math.pow(Math.abs(cosine), square) * wide * grow;
      const second = Math.sign(sine) * Math.pow(Math.abs(sine), square) * deep * grow;
      if (axis === "y") {
        row.push([x + first, y, z - second]);
      } else {
        row.push([x + first, y + second, z]);
      }
    }
    rows.push(row);
  }
  return skin(THREE, rows);
}

// A curved plate with a thickness. surface(across, along) gives a point for two shares from
// 0 to 1. The plate gets an outer face, an inner one `thick` behind it, and a rim.
export function plate(THREE, surface, { across = 10, along: lengthwise = 8, thick = 0.05 }) {
  const step = 0.004;
  const first = new THREE.Vector3();
  const second = new THREE.Vector3();
  const rows = [];
  for (let row = 0; row <= lengthwise; row += 1) {
    const front = [];
    const back = [];
    for (let column = 0; column <= across; column += 1) {
      const shareAcross = mix(step, 1 - step, column / across);
      const shareAlong = mix(step, 1 - step, row / lengthwise);
      const point = surface(shareAcross, shareAlong);
      const beside = surface(shareAcross + step, shareAlong);
      const above = surface(shareAcross, shareAlong + step);
      first.set(beside[0] - point[0], beside[1] - point[1], beside[2] - point[2]);
      second.set(above[0] - point[0], above[1] - point[1], above[2] - point[2]);
      first.cross(second).normalize();
      front.push(point);
      back.unshift([point[0] - first.x * thick, point[1] - first.y * thick, point[2] - first.z * thick]);
    }
    rows.push([...front, ...back]);
  }
  // Closed at both ends by pinching the last row together.
  const pinch = (row) => {
    return row.map((point, index) => {
      const other = row[row.length - 1 - index];
      return point.map((value, axis) => { return (value + other[axis]) / 2; });
    });
  };
  return skin(THREE, [pinch(rows[0]), ...rows, pinch(rows[rows.length - 1])]);
}

// Darkens the places where pieces meet, as soft light would leave them: for each corner it
// looks a little way out along the surface and counts how much of the model is in the way.
function shadeCreases(geometry, { cell, strength }) {
  const positions = geometry.getAttribute("position").array;
  const normals = geometry.getAttribute("normal").array;
  const colours = geometry.getAttribute("color");
  const filled = new Set();
  const keyOf = (x, y, z) => {
    return (Math.floor(x / cell) + 512) * 1048576 + (Math.floor(y / cell) + 512) * 1024 + Math.floor(z / cell) + 512;
  };
  for (let corner = 0; corner < positions.length; corner += 9) {
    // Each triangle fills the boxes at its corners, its middle and half way between.
    const points = [0, 3, 6].map((shift) => { return [positions[corner + shift], positions[corner + shift + 1], positions[corner + shift + 2]]; });
    for (const [first, second, third] of [[1, 0, 0], [0, 1, 0], [0, 0, 1], [0.34, 0.33, 0.33], [0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5]]) {
      const [x, y, z] = [0, 1, 2].map((axis) => { return points[0][axis] * first + points[1][axis] * second + points[2][axis] * third; });
      filled.add(keyOf(x, y, z));
    }
  }
  for (let corner = 0; corner < positions.length; corner += 3) {
    let blocked = 0;
    for (const [reach, sideways, upward] of [[2.2, 0, 0.2], [2, 0.9, 0], [2, -0.9, 0], [2, 0, 1], [3.4, 0, 0.6], [3.4, 0.9, 0.4], [3.4, -0.9, 0.4], [5, 0, 1.2]]) {
      const x = positions[corner] + (normals[corner] * reach + normals[corner + 2] * sideways) * cell;
      const y = positions[corner + 1] + (normals[corner + 1] * reach + upward) * cell;
      const z = positions[corner + 2] + (normals[corner + 2] * reach - normals[corner] * sideways) * cell;
      if (filled.has(keyOf(x, y, z))) {
        blocked += 1;
      }
    }
    const light = 1 - strength * Math.min(1, blocked / 6);
    const index = corner / 3;
    colours.setXYZ(index, colours.getX(index) * light, colours.getY(index) * light, colours.getZ(index) * light);
  }
  return geometry;
}

// Collects the pieces of one body part and joins them, with dark creases between them.
// add(geometry, colour, { at, turn, size, metal }).
export function sculpt(THREE, build, creases = { cell: 0.075, strength: 0.84 }) {
  const joiner = createJoiner(THREE);
  build((geometry, colour, { at = [0, 0, 0], turn = [0, 0, 0], size = [1, 1, 1], metal = 0 } = {}) => {
    joiner.add("part", geometry, { matrix: place(THREE, at, turn, size), colour, scale: 1.3, metal });
  });
  return shadeCreases(joiner.build("part"), creases);
}

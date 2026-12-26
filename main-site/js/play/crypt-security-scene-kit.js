// Crypt Security: the modeller of the 3D rooms (see crypt-security-scene.js). Things are made of
// a few shapes (blocks with rounded edges, turned shapes, tubes, long mouldings, plates with
// holes) and gathered by surface, so a whole floor is drawn in a handful of calls. Each corner
// carries its colour, how much it glows and which switch (slot) its glow hangs on.

import { SHEET } from "./crypt-security-scene-paint.js";

const FACETS_SMOOTH = Math.cos(0.75);

function crossOf(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function unitOf(a) {
  const length = Math.hypot(a[0], a[1], a[2]);
  if (length === 0) {
    return [0, 1, 0];
  }
  return [a[0] / length, a[1] / length, a[2] / length];
}

function toLinear(value) {
  if (value <= 0.04045) {
    return value / 12.92;
  }
  return Math.pow((value + 0.055) / 1.055, 2.4);
}

// A "#rrggbb" colour as three numbers of light.
export function lightOf(hex) {
  const value = parseInt(hex.slice(1), 16);
  return [toLinear(Math.floor(value / 65536) / 255), toLinear((Math.floor(value / 256) % 256) / 255), toLinear((value % 256) / 255)];
}

// The gathered corners of one surface.
function makeBucket() {
  return { positions: [], normals: [], uvs: [], paints: [], glows: [], indices: [] };
}

// One of two values.
export function pick(isFirst, first, second) {
  if (isFirst) {
    return first;
  }
  return second;
}

// The corners [x, y, z] of an upright rounded oblong, going round to the left as seen from the front.
export function roundRing(middleX, middleY, z, width, height, reach, steps) {
  const points = [];
  for (const [signX, signY, from] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) {
    for (let index = 0; index <= steps; index += 1) {
      const angle = (from + index / steps) * (Math.PI / 2);
      points.push([middleX + signX * (width / 2 - reach) + Math.cos(angle) * reach, middleY + signY * (height / 2 - reach) + Math.sin(angle) * reach, z]);
    }
  }
  return points;
}

export function makeModeller(THREE) {
  const buckets = new Map();
  // Where shapes go now: a turn round y after a lean, and a shift.
  let spot = { x: 0, y: 0, z: 0, cos: 1, sin: 0, leanCos: 1, leanSin: 0, rollCos: 1, rollSin: 0 };
  let look = { map: "plain", mode: "solid", colour: [1, 1, 1], alpha: 1, glow: 0, slot: 0, metres: 4 };
  let detail = 1;

  function turned(point) {
    // Roll (round z), then lean (round x), then turn (round y).
    const x = point[0] * spot.rollCos - point[1] * spot.rollSin;
    const rolled = point[0] * spot.rollSin + point[1] * spot.rollCos;
    const y = rolled * spot.leanCos - point[2] * spot.leanSin;
    const z = rolled * spot.leanSin + point[2] * spot.leanCos;
    return [x * spot.cos + z * spot.sin, y, -x * spot.sin + z * spot.cos];
  }

  // Puts the next shapes at a place. `turn` is round y (0 faces south), `lean` tips the top to
  // the front and `roll` leans it sideways.
  function at(x, y, z, turn = 0, lean = 0, roll = 0) {
    spot = { x, y, z, cos: Math.cos(turn), sin: Math.sin(turn), leanCos: Math.cos(lean), leanSin: Math.sin(lean), rollCos: Math.cos(roll), rollSin: Math.sin(roll) };
  }

  // Picks the surface of the next shapes: { map, mode, colour, alpha, glow, slot, metres }.
  function use(settings) {
    look = { map: "plain", mode: "solid", colour: [1, 1, 1], alpha: 1, glow: 0, slot: 0, metres: 4, ...settings };
    if (typeof look.colour === "string") {
      look.colour = lightOf(look.colour);
    }
  }

  function bucketNow() {
    const name = `${look.mode}:${look.map}`;
    if (!buckets.has(name)) {
      buckets.set(name, makeBucket());
    }
    return buckets.get(name);
  }

  // Adds one corner and returns its number. Without a uv the place itself gives it.
  function corner(bucket, point, normal, uv, fade = 1) {
    const place = turned(point);
    const facing = turned(normal);
    const x = place[0] + spot.x;
    const y = place[1] + spot.y;
    const z = place[2] + spot.z;
    bucket.positions.push(x, y, z);
    bucket.normals.push(facing[0], facing[1], facing[2]);
    if (uv) {
      bucket.uvs.push(uv[0], uv[1]);
    } else if (Math.abs(facing[1]) > 0.7) {
      bucket.uvs.push(x / look.metres, z / look.metres);
    } else if (Math.abs(facing[0]) > Math.abs(facing[2])) {
      bucket.uvs.push(z / look.metres, y / look.metres);
    } else {
      bucket.uvs.push(x / look.metres, y / look.metres);
    }
    bucket.paints.push(look.colour[0], look.colour[1], look.colour[2], look.alpha * fade);
    bucket.glows.push(look.glow, look.slot);
    return bucket.positions.length / 3 - 1;
  }

  // A net of corners: rows of points with normals and uvs, joined by triangles.
  function net(rows, columns, cornerAt, isFlipped) {
    const bucket = bucketNow();
    const numbers = [];
    for (let row = 0; row <= rows; row += 1) {
      for (let column = 0; column <= columns; column += 1) {
        const { point, normal, uv, fade } = cornerAt(row, column);
        numbers.push(corner(bucket, point, normal, uv, fade));
      }
    }
    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        const first = numbers[row * (columns + 1) + column];
        const second = numbers[row * (columns + 1) + column + 1];
        const third = numbers[(row + 1) * (columns + 1) + column];
        const fourth = numbers[(row + 1) * (columns + 1) + column + 1];
        if (isFlipped) {
          bucket.indices.push(first, second, third, second, fourth, third);
        } else {
          bucket.indices.push(first, third, second, second, third, fourth);
        }
      }
    }
  }

  // Four corners in order (bottom left, bottom right, top right, top left), split so no piece is
  // longer than `largest`. `cell` is a place on the sheet, or null to use metres.
  function quad(a, b, c, d, { largest = 1.2, cell = null } = {}) {
    const wide = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const tall = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]);
    const columns = Math.max(1, Math.ceil((wide / largest) * detail));
    const rows = Math.max(1, Math.ceil((tall / largest) * detail));
    const normal = unitOf(crossOf([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [d[0] - a[0], d[1] - a[1], d[2] - a[2]]));
    net(rows, columns, (row, column) => {
      const across = column / columns;
      const up = row / rows;
      const point = [0, 1, 2].map((part) => {
        return (a[part] * (1 - across) + b[part] * across) * (1 - up) + (d[part] * (1 - across) + c[part] * across) * up;
      });
      let uv = null;
      if (cell !== null) {
        uv = [cell[0] + cell[2] * across, 1 - cell[1] - cell[3] * (1 - up)];
      }
      return { point, normal, uv };
    }, true);
  }

  // A flat picture from the sheet, middle at x, y, facing the front (+z).
  function decal(name, x, y, z, width, height, largest = 1.5) {
    const left = x - width / 2;
    const bottom = y - height / 2;
    quad([left, bottom, z], [left + width, bottom, z], [left + width, bottom + height, z], [left, bottom + height, z], { cell: SHEET[name], largest });
  }

  // The outline of a rounded oblong, going round once.
  function ringOf(width, depth, reach, steps) {
    const points = [];
    const bend = Math.max(0.0001, Math.min(reach, width / 2, depth / 2));
    for (const [signX, signZ, from] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) {
      for (let index = 0; index <= steps; index += 1) {
        const angle = (from + index / steps) * (Math.PI / 2);
        points.push([signX * (width / 2 - bend) + Math.cos(angle) * bend, signZ * (depth / 2 - bend) + Math.sin(angle) * bend, Math.cos(angle), Math.sin(angle)]);
      }
    }
    return points;
  }

  // A block standing on y 0 at x, y, z, with rounded upright edges (`corner`) and softly cut
  // top and bottom edges (`bevel`). `taper` narrows the top.
  function block(x, y, z, width, height, depth, { corner: reach = 0.02, bevel = 0.02, steps = 1, largest = 1.4, taper = 1, isOpen = false } = {}) {
    // Nobody sees the rounding on small things, least of all where there's less detail.
    const isPlain = Math.max(width, height, depth) < 0.12 + (1 - detail) * 0.75;
    let ring = ringOf(width, depth, reach, steps);
    let cut = Math.min(bevel, height / 2.5);
    if (isPlain) {
      ring = ringOf(width, depth, 0, 1);
      cut = 0;
    }
    ring.push(ring[0]);
    const pieces = Math.max(1, Math.ceil(((height - cut * 2) / largest) * detail));
    const levels = [[cut, 0]];
    for (let index = 0; index <= pieces; index += 1) {
      levels.push([0, cut + ((height - cut * 2) * index) / pieces]);
    }
    levels.push([cut, height]);
    // The sides and both cut edges, each with its own corners so the edges stay crisp.
    function band(from, to, tilt) {
      net(to - from, ring.length - 1, (row, column) => {
        const [inset, up] = levels[from + row];
        const place = ring[column];
        const scale = 1 - ((1 - taper) * up) / height;
        const normal = unitOf([place[2], tilt, place[3]]);
        return { point: [x + (place[0] - place[2] * inset) * scale, y + up, z + (place[1] - place[3] * inset) * scale], normal, uv: null };
      }, false);
    }
    band(1, levels.length - 2, 0);
    if (cut > 0) {
      band(0, 1, -0.8);
      band(levels.length - 2, levels.length - 1, 0.8);
    }
    if (isOpen) {
      return;
    }
    const bucket = bucketNow();
    for (const [up, side, scale] of [[0, -1, 1], [height, 1, taper]]) {
      const middle = corner(bucket, [x, y + up, z], [0, side, 0], null);
      const rim = ring.map((place) => {
        return corner(bucket, [x + (place[0] - place[2] * cut) * scale, y + up, z + (place[1] - place[3] * cut) * scale], [0, side, 0], null);
      });
      for (let index = 0; index < rim.length - 1; index += 1) {
        if (side > 0) {
          bucket.indices.push(middle, rim[index + 1], rim[index]);
        } else {
          bucket.indices.push(middle, rim[index], rim[index + 1]);
        }
      }
    }
  }

  // The normals of a line of [out, up] places: soft where it bends a little, crisp where it
  // bends a lot. Gives [normal at the start, normal at the end] for each piece.
  function profileNormals(profile) {
    const pieces = [];
    for (let index = 0; index < profile.length - 1; index += 1) {
      const out = profile[index + 1][0] - profile[index][0];
      const up = profile[index + 1][1] - profile[index][1];
      const length = Math.hypot(out, up);
      if (length === 0) {
        pieces.push([1, 0]);
      } else {
        pieces.push([up / length, -out / length]);
      }
    }
    function between(first, second, itself) {
      if (!first || !second || first[0] * second[0] + first[1] * second[1] < FACETS_SMOOTH) {
        return itself;
      }
      const sum = [first[0] + second[0], first[1] + second[1]];
      const length = Math.hypot(sum[0], sum[1]);
      return [sum[0] / length, sum[1] / length];
    }
    return pieces.map((piece, index) => {
      return [between(pieces[index - 1], piece, piece), between(piece, pieces[index + 1], piece)];
    });
  }

  // A turned shape: a line of [radius, height] places from the bottom up, round x, z. `fades` can
  // thin it out along the line.
  function lathe(x, y, z, profile, { segments = 24, from = 0, to = Math.PI * 2, around = null, fades = null } = {}) {
    const count = Math.max(5, Math.round((segments * (0.35 + detail * 0.65) * (to - from)) / (Math.PI * 2)));
    const normals = profileNormals(profile);
    let widest = 0.01;
    for (const place of profile) {
      widest = Math.max(widest, place[0]);
    }
    // How often the surface repeats round it, whole so there's no seam.
    let repeats = around;
    if (repeats === null) {
      repeats = Math.max(1, Math.round((widest * Math.PI * 2) / look.metres));
    }
    let along = 0;
    for (let index = 0; index < profile.length - 1; index += 1) {
      const length = Math.hypot(profile[index + 1][0] - profile[index][0], profile[index + 1][1] - profile[index][1]);
      const start = along;
      net(1, count, (row, column) => {
        const angle = from + ((to - from) * column) / count;
        const place = profile[index + row];
        const normal = normals[index][row];
        let fade = 1;
        if (fades !== null) {
          fade = fades[index + row];
        }
        return {
          fade,
          point: [x + Math.sin(angle) * place[0], y + place[1], z + Math.cos(angle) * place[0]],
          normal: [Math.sin(angle) * normal[0], normal[1], Math.cos(angle) * normal[0]],
          uv: [(angle / (Math.PI * 2)) * repeats, (start + length * row) / look.metres],
        };
      }, true);
      along += length;
    }
  }

  // A tube through points. `radius` is a number or a function of the way along, 0 to 1.
  function tube(points, radius, { sides = 8, pieces = 0, isStraight = false } = {}) {
    const lines = points.map((point) => {
      return new THREE.Vector3(point[0], point[1], point[2]);
    });
    let samples = lines;
    if (!isStraight) {
      const curve = new THREE.CatmullRomCurve3(lines, false, "centripetal");
      let count = pieces;
      if (count === 0) {
        count = Math.max(4, Math.round(points.length * 5 * detail));
      }
      samples = curve.getPoints(count);
    }
    const around = Math.max(4, Math.round(sides * (0.35 + detail * 0.65)));
    const frames = [];
    let side = null;
    let along = 0;
    samples.forEach((point, index) => {
      const ahead = samples[Math.min(index + 1, samples.length - 1)].clone().sub(samples[Math.max(index - 1, 0)]).normalize();
      if (side === null) {
        side = new THREE.Vector3(0, 1, 0);
        if (Math.abs(ahead.y) > 0.9) {
          side.set(1, 0, 0);
        }
      }
      side = side.clone().sub(ahead.clone().multiplyScalar(side.dot(ahead))).normalize();
      if (index > 0) {
        along += point.distanceTo(samples[index - 1]);
      }
      frames.push({ point, side, other: ahead.clone().cross(side), along });
    });
    net(frames.length - 1, around, (row, column) => {
      const frame = frames[row];
      const angle = (column / around) * Math.PI * 2;
      let reach = radius;
      if (typeof radius === "function") {
        reach = radius(row / (frames.length - 1));
      }
      const normal = [0, 0, 0];
      ["x", "y", "z"].forEach((part, index) => {
        normal[index] = frame.side[part] * Math.cos(angle) + frame.other[part] * Math.sin(angle);
      });
      return {
        point: [frame.point.x + normal[0] * reach, frame.point.y + normal[1] * reach, frame.point.z + normal[2] * reach],
        normal,
        uv: [column / around, frame.along / look.metres],
      };
    }, true);
  }

  // A moulding along a flat path of [x, z] places: the profile's [out, up] goes to the right of
  // the way you walk.
  function sweep(path, profile, { isClosed = false, y = 0, largest = 0 } = {}) {
    let places = path;
    if (isClosed) {
      places = [...path, path[0]];
    }
    if (largest > 0) {
      const finer = [];
      places.forEach((place, index) => {
        finer.push(place);
        const next = places[index + 1];
        if (next) {
          const count = Math.ceil((Math.hypot(next[0] - place[0], next[1] - place[1]) / largest) * detail);
          for (let step = 1; step < count; step += 1) {
            finer.push([place[0] + ((next[0] - place[0]) * step) / count, place[1] + ((next[1] - place[1]) * step) / count]);
          }
        }
      });
      places = finer;
    }
    const last = places.length - 1;
    const sides = [];
    for (let index = 0; index < last; index += 1) {
      const deltaX = places[index + 1][0] - places[index][0];
      const deltaZ = places[index + 1][1] - places[index][1];
      const length = Math.hypot(deltaX, deltaZ) + 1e-9;
      sides.push([-deltaZ / length, deltaX / length, length]);
    }
    const frames = [];
    let along = 0;
    places.forEach((place, index) => {
      let before = sides[index - 1];
      let after = sides[index];
      if (index === 0 && isClosed) {
        before = sides[last - 1];
      }
      if (index === last && isClosed) {
        after = sides[0];
      }
      if (!before) {
        before = after;
      }
      if (!after) {
        after = before;
      }
      const sum = [before[0] + after[0], before[1] + after[1]];
      const size = Math.max(0.35, (sum[0] * sum[0] + sum[1] * sum[1]) / 2);
      if (index > 0) {
        along += sides[index - 1][2];
      }
      frames.push({ place, out: [sum[0] / size, sum[1] / size], along });
    });
    const normals = profileNormals(profile);
    let rise = 0;
    for (let index = 0; index < profile.length - 1; index += 1) {
      const length = Math.hypot(profile[index + 1][0] - profile[index][0], profile[index + 1][1] - profile[index][1]);
      const start = rise;
      net(1, frames.length - 1, (row, column) => {
        const frame = frames[column];
        const [out, up] = profile[index + row];
        const normal = normals[index][row];
        const flat = Math.hypot(frame.out[0], frame.out[1]) + 1e-9;
        return {
          point: [frame.place[0] + frame.out[0] * out, y + up, frame.place[1] + frame.out[1] * out],
          normal: [(frame.out[0] / flat) * normal[0], normal[1], (frame.out[1] / flat) * normal[0]],
          uv: [frame.along / look.metres, (start + length * row) / look.metres],
        };
      }, false);
      rise += length;
    }
  }

  // A flat plate with corners [x, z] and holes, facing up or down.
  function plate(corners, y, { holes = [], isDown = false } = {}) {
    function shapeOf(points) {
      const shape = new THREE.Shape();
      points.forEach((point, index) => {
        if (index === 0) {
          shape.moveTo(point[0], point[1]);
        } else {
          shape.lineTo(point[0], point[1]);
        }
      });
      return shape;
    }
    const shape = shapeOf(corners);
    shape.holes = holes.map(shapeOf);
    const solid = new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false, curveSegments: 1 });
    const places = solid.getAttribute("position");
    const facings = solid.getAttribute("normal");
    const bucket = bucketNow();
    let side = 1;
    if (isDown) {
      side = -1;
    }
    for (let index = 0; index < places.count; index += 3) {
      if (facings.getZ(index) > 0.5) {
        const numbers = [0, 1, 2].map((step) => {
          return corner(bucket, [places.getX(index + step), y, places.getY(index + step)], [0, side, 0], null);
        });
        if (isDown) {
          bucket.indices.push(numbers[0], numbers[1], numbers[2]);
        } else {
          bucket.indices.push(numbers[0], numbers[2], numbers[1]);
        }
      }
    }
    solid.dispose();
  }

  // A straight bar between two places. `isFlat` keeps its height to the front, for frames.
  function bar(from, to, width, height = width, isFlat = false) {
    const ahead = unitOf([to[0] - from[0], to[1] - from[1], to[2] - from[2]]);
    let up = [0, 1, 0];
    if (isFlat || Math.abs(ahead[1]) > 0.9) {
      up = [0, 0, 1];
    }
    const side = unitOf(crossOf(up, ahead));
    const top = crossOf(ahead, side);
    function place(base, right, above) {
      return [0, 1, 2].map((part) => {
        return base[part] + (side[part] * right * width) / 2 + (top[part] * above * height) / 2;
      });
    }
    const steps = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let index = 0; index < 4; index += 1) {
      const [firstRight, firstAbove] = steps[index];
      const [secondRight, secondAbove] = steps[(index + 1) % 4];
      quad(place(from, secondRight, secondAbove), place(from, firstRight, firstAbove), place(to, firstRight, firstAbove), place(to, secondRight, secondAbove), { largest: 2.5 });
    }
    quad(place(to, -1, -1), place(to, 1, -1), place(to, 1, 1), place(to, -1, 1), { largest: 9 });
    quad(place(from, 1, -1), place(from, -1, -1), place(from, -1, 1), place(from, 1, 1), { largest: 9 });
  }

  // Skin between closed rings of [x, y, z] corners, which all have the same number of corners.
  // For rings that go round to the left as seen from the front, going inwards from one ring to the
  // next gives a face to the front, and going back gives a face to the middle.
  function loft(rings) {
    for (let index = 0; index < rings.length - 1; index += 1) {
      const pair = [rings[index], rings[index + 1]];
      const count = pair[0].length;
      const normals = pair[0].map((place, spot) => {
        const next = pair[0][(spot + 1) % count];
        const previous = pair[0][(spot + count - 1) % count];
        const other = pair[1][spot];
        return unitOf(crossOf([next[0] - previous[0], next[1] - previous[1], next[2] - previous[2]], [other[0] - place[0], other[1] - place[1], other[2] - place[2]]));
      });
      net(1, count, (row, column) => {
        const spot = column % count;
        return { point: pair[row][spot], normal: normals[spot], uv: null };
      }, true);
    }
  }

  // A soft glow that faces you.
  function halo(x, y, z, size, colour, glow, { slot = 0, wide = 1, mode = "halo" } = {}) {
    const kept = look;
    use({ mode, map: "none", colour, glow, slot });
    const bucket = bucketNow();
    const numbers = [[0, 0], [1, 0], [1, 1], [0, 1]].map((uv) => {
      const number = corner(bucket, [x, y, z], [0, 1, 0], uv);
      bucket.normals[number * 3] = size;
      bucket.normals[number * 3 + 1] = wide;
      return number;
    });
    bucket.indices.push(numbers[0], numbers[1], numbers[2], numbers[0], numbers[2], numbers[3]);
    look = kept;
  }

  // The triangles of a bucket without those that have two corners in one place.
  function solidOnly(bucket) {
    const { positions, indices } = bucket;
    function isSame(first, second) {
      return Math.abs(positions[first * 3] - positions[second * 3]) + Math.abs(positions[first * 3 + 1] - positions[second * 3 + 1]) + Math.abs(positions[first * 3 + 2] - positions[second * 3 + 2]) < 0.0005;
    }
    const kept = [];
    for (let index = 0; index < indices.length; index += 3) {
      const [first, second, third] = [indices[index], indices[index + 1], indices[index + 2]];
      if (!isSame(first, second) && !isSame(second, third) && !isSame(first, third)) {
        kept.push(first, second, third);
      }
    }
    return kept;
  }

  // Turns everything gathered into geometries, by "mode:map", with the light worked out by
  // lightAt, and starts afresh.
  function gather(lightAt) {
    const made = [];
    for (const [name, bucket] of buckets) {
      const count = bucket.positions.length / 3;
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(bucket.positions), 3));
      geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(bucket.normals), 3));
      geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(bucket.uvs), 2));
      geometry.setAttribute("paint", new THREE.BufferAttribute(new Float32Array(bucket.paints), 4));
      geometry.setAttribute("glow", new THREE.BufferAttribute(new Float32Array(bucket.glows), 2));
      const baked = new Float32Array(count * 3);
      // Glows are kept as four corners in one place, and only spread out when they're drawn.
      const isFlat = name.startsWith("halo") || name.startsWith("fire");
      const isLit = !name.startsWith("halo") && !name.startsWith("ground") && !name.startsWith("add") && !name.startsWith("fire");
      if (isLit) {
        for (let index = 0; index < count; index += 1) {
          const place = index * 3;
          const light = lightAt(bucket.positions[place], bucket.positions[place + 1], bucket.positions[place + 2], bucket.normals[place], bucket.normals[place + 1], bucket.normals[place + 2], false);
          baked[place] = light[0];
          baked[place + 1] = light[1];
          baked[place + 2] = light[2];
        }
      }
      geometry.setAttribute("baked", new THREE.BufferAttribute(baked, 3));
      geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(pick(isFlat, bucket.indices, solidOnly(bucket))), 1));
      const [mode, map] = name.split(":");
      made.push({ mode, map, geometry });
    }
    buckets.clear();
    return made;
  }

  function setDetail(value) {
    detail = value;
  }

  // Whether shapes are made for a small phone, so that a model can leave out its finest parts.
  function isCoarse() {
    return detail < 0.5;
  }

  return { at, use, net, quad, decal, block, lathe, tube, sweep, plate, bar, loft, halo, gather, setDetail, isCoarse };
}

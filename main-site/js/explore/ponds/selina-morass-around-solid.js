// Explore: the building blocks of the Selina Morass (see selina-morass-around.js):
// heaps that gather everything solid into one shape, with grids of corners,
// round roots and trunks, and boxes.

// Starts a heap. A corner has a place, a way it faces, where it lies on its
// picture (in metres) and its mark (selina-morass-around-look.js).
export function makeHeap() {
  const positions = [];
  const normals = [];
  const places = [];
  const marks = [];
  const indices = [];

  // Adds one corner and returns its number. `tone` 1 is plain; `moss` and `open`
  // go from 0 to 1.
  function corner(point, normal, across, along, kind, tone, moss, open) {
    positions.push(point[0], point[1], point[2]);
    normals.push(normal[0], normal[1], normal[2]);
    places.push(across, along);
    marks.push(kind, Math.min(255, tone * 128), Math.min(255, Math.max(0, moss * 255)), Math.min(255, Math.max(0, open * 255)));
    return positions.length / 3 - 1;
  }

  // Adds a sheet of `rows` by `columns` corners. `at(row, column)` returns
  // { point, across, along, tone, moss, open }; faces look to the left of the way
  // the rows go. With `isRound` the last column joins the first one; `isGap(row,
  // column)` leaves squares out.
  function grid(rows, columns, kind, at, { isRound = false, isGap = null } = {}) {
    const points = [];
    for (let row = 0; row < rows; row += 1) {
      const line = [];
      for (let column = 0; column < columns; column += 1) {
        line.push(at(row, column));
      }
      points.push(line);
    }
    // The corner beside one, which goes round a round sheet.
    function besides(row, column) {
      let place = column;
      if (isRound) {
        // The first and the last column are the same corners.
        if (place < 0) {
          place = columns - 2;
        } else if (place >= columns) {
          place = 1;
        }
      }
      return points[Math.min(rows - 1, Math.max(0, row))][Math.min(columns - 1, Math.max(0, place))].point;
    }
    const first = positions.length / 3;
    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        const here = points[row][column];
        const up = besides(row + 1, column);
        const down = besides(row - 1, column);
        const right = besides(row, column + 1);
        const left = besides(row, column - 1);
        const alongX = up[0] - down[0];
        const alongY = up[1] - down[1];
        const alongZ = up[2] - down[2];
        const acrossX = right[0] - left[0];
        const acrossY = right[1] - left[1];
        const acrossZ = right[2] - left[2];
        const normalX = acrossY * alongZ - acrossZ * alongY;
        const normalY = acrossZ * alongX - acrossX * alongZ;
        const normalZ = acrossX * alongY - acrossY * alongX;
        const long = Math.max(0.000001, Math.hypot(normalX, normalY, normalZ));
        corner(here.point, [normalX / long, normalY / long, normalZ / long], here.across, here.along, kind, here.tone, here.moss, here.open);
      }
    }
    for (let row = 0; row < rows - 1; row += 1) {
      for (let column = 0; column < columns - 1; column += 1) {
        if (isGap !== null && isGap(row, column)) {
          continue;
        }
        const start = first + row * columns + column;
        indices.push(start, start + 1, start + columns, start + 1, start + columns + 1, start + columns);
      }
    }
  }

  // Adds a flat piece through four corners, in a ring, seen from the side where
  // they run against the clock.
  function flat(ring, kind, tone, moss, open, wide = 1, tall = 1) {
    const [a, b, , d] = ring;
    const toB = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const toD = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const normal = [toB[1] * toD[2] - toB[2] * toD[1], toB[2] * toD[0] - toB[0] * toD[2], toB[0] * toD[1] - toB[1] * toD[0]];
    const long = Math.max(0.000001, Math.hypot(...normal));
    const facing = normal.map((value) => { return value / long; });
    const start = positions.length / 3;
    corner(ring[0], facing, 0, 0, kind, tone, moss, open);
    corner(ring[1], facing, wide, 0, kind, tone, moss, open);
    corner(ring[2], facing, wide, tall, kind, tone, moss, open);
    corner(ring[3], facing, 0, tall, kind, tone, moss, open);
    indices.push(start, start + 1, start + 2, start, start + 2, start + 3);
  }

  // Adds a box: its middle, its size along its own three axes, and how it is
  // turned: round the upright, then tipped, then rolled.
  function box(middle, size, turn, kind, { tone = 1, moss = 0, open = 1, tip = 0, roll = 0 } = {}) {
    const half = size.map((value) => { return value / 2; });
    // Turns a place in the box to where it is in the world.
    function outOf(x, y, z) {
      const rolledX = x * Math.cos(roll) - y * Math.sin(roll);
      const rolledY = x * Math.sin(roll) + y * Math.cos(roll);
      const tippedY = rolledY * Math.cos(tip) - z * Math.sin(tip);
      const tippedZ = rolledY * Math.sin(tip) + z * Math.cos(tip);
      return [middle[0] + rolledX * Math.cos(turn) + tippedZ * Math.sin(turn), middle[1] + tippedY, middle[2] - rolledX * Math.sin(turn) + tippedZ * Math.cos(turn)];
    }
    const [x, y, z] = half;
    const sides = [
      [[-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z], size[0], size[1]],
      [[x, -y, -z], [-x, -y, -z], [-x, y, -z], [x, y, -z], size[0], size[1]],
      [[x, -y, z], [x, -y, -z], [x, y, -z], [x, y, z], size[2], size[1]],
      [[-x, -y, -z], [-x, -y, z], [-x, y, z], [-x, y, -z], size[2], size[1]],
      [[-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z], size[0], size[2]],
      [[-x, -y, -z], [x, -y, -z], [x, -y, z], [-x, -y, z], size[0], size[2]],
    ];
    for (const side of sides) {
      const ring = side.slice(0, 4).map((place) => { return outOf(...place); });
      if (side[4] > side[5]) {
        // Turned a quarter, so that the grain always runs the long way.
        flat([ring[1], ring[2], ring[3], ring[0]], kind, tone, moss, open, side[5], side[4]);
      } else {
        flat(ring, kind, tone, moss, open, side[4], side[5]);
      }
    }
  }

  return {
    corner,
    grid,
    flat,
    box,
    positions,
    indices,
    // How many triangles there are so far.
    count() {
      return indices.length / 3;
    },
    // Ends the heap as a geometry.
    finish(THREE) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
      geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(normals), 3));
      geometry.setAttribute("place", new THREE.BufferAttribute(new Float32Array(places), 2));
      geometry.setAttribute("mark", new THREE.BufferAttribute(new Uint8Array(marks), 4, true));
      geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(indices), 1));
      geometry.computeBoundingSphere();
      return geometry;
    },
  };
}

// A smooth line through `points` ([x, y, z, size]); returns [x, y, z, size] at a
// share of the way, 0 to 1.
export function smoothLine(points) {
  const last = points.length - 1;
  return function lineAt(share) {
    const place = Math.min(last - 0.00001, Math.max(0, share * last));
    const index = Math.floor(place);
    const step = place - index;
    const before = points[Math.max(0, index - 1)];
    const from = points[index];
    const to = points[index + 1];
    const after = points[Math.min(last, index + 2)];
    return from.map((value, part) => {
      const slopeFrom = (to[part] - before[part]) / 2;
      const slopeTo = (after[part] - value) / 2;
      const square = step * step;
      const cube = square * step;
      return value * (2 * cube - 3 * square + 1) + slopeFrom * (cube - 2 * square + step) + to[part] * (3 * square - 2 * cube) + slopeTo * (cube - square);
    });
  };
}

// Adds a round root, trunk or limb along `points` ([x, y, z, radius]).
//
// `steps` and `sides` say how fine; `ropes` how many thick strands it is twisted
// from (0: plain) and `depth` how deep the gaps between them are; `knots` how
// lumpy it is (0 to about 0.3); `openAt(point, up)` how much sky a corner sees.
export function addRoot(heap, points, { steps, sides, ropes = 0, depth = 0.2, twist = 1.4, knots = 0, kind = 1, tone = 1, moss = 0.6, openAt = null, seed = 1 }) {
  const lineAt = smoothLine(points);
  const frames = [];
  let sideWay = null;
  let long = 0;
  for (let step = 0; step <= steps; step += 1) {
    const here = lineAt(step / steps);
    const ahead = lineAt(Math.min(1, (step + 0.5) / steps));
    const back = lineAt(Math.max(0, (step - 0.5) / steps));
    const way = [ahead[0] - back[0], ahead[1] - back[1], ahead[2] - back[2]];
    const wayLong = Math.max(0.0001, Math.hypot(...way));
    way.forEach((value, part) => { way[part] = value / wayLong; });
    if (sideWay === null) {
      sideWay = [way[1], -way[0], 0];
      if (Math.hypot(...sideWay) < 0.1) {
        sideWay = [0, way[2], -way[1]];
      }
    }
    // The side goes along without turning round the line.
    const into = sideWay[0] * way[0] + sideWay[1] * way[1] + sideWay[2] * way[2];
    const next = sideWay.map((value, part) => { return value - way[part] * into; });
    const nextLong = Math.max(0.0001, Math.hypot(...next));
    sideWay = next.map((value) => { return value / nextLong; });
    const other = [way[1] * sideWay[2] - way[2] * sideWay[1], way[2] * sideWay[0] - way[0] * sideWay[2], way[0] * sideWay[1] - way[1] * sideWay[0]];
    if (step > 0) {
      const former = frames[step - 1].here;
      long += Math.hypot(here[0] - former[0], here[1] - former[1], here[2] - former[2]);
    }
    frames.push({ here, side: sideWay, other, long });
  }
  const widest = Math.max(...points.map((point) => { return point[3]; }));
  const round = Math.max(1, Math.round((widest * Math.PI * 2) / 1.9)) * 1.9;
  heap.grid(steps + 1, sides + 1, kind, function rootCorner(row, column) {
    const { here, side, other, long: along } = frames[row];
    const turn = (column / sides) * Math.PI * 2;
    let swell = 1;
    if (ropes > 0) {
      const strand = turn * ropes + along * twist / Math.max(0.4, widest) + seed;
      swell += depth * (Math.abs(Math.sin(strand / 2)) * 1.5 - 0.9) + depth * 0.4 * Math.sin(turn * 2 + along * 0.7 + seed * 3);
    }
    if (knots > 0) {
      const bulge = Math.sin(along * 0.83 + seed * 5.1) * 0.5 + Math.sin(along * 1.9 + turn + seed * 2.3) * 0.45 + Math.sin(along * 3.7 - turn * 2 + seed) * 0.25;
      swell += knots * bulge;
    }
    const reach = here[3] * swell;
    const outX = Math.cos(turn) * side[0] + Math.sin(turn) * other[0];
    const outY = Math.cos(turn) * side[1] + Math.sin(turn) * other[1];
    const outZ = Math.cos(turn) * side[2] + Math.sin(turn) * other[2];
    const point = [here[0] + outX * reach, here[1] + outY * reach, here[2] + outZ * reach];
    let open = 0.72 + 0.28 * outY;
    if (openAt !== null) {
      open *= openAt(point, outY);
    }
    if (swell < 1) {
      open *= 1 - Math.min(0.6, (1 - swell) * 1.6);
    }
    return { point, across: (column / sides) * round, along, tone, moss: moss * (0.65 + 0.35 * outY), open };
  }, { isRound: true });
}

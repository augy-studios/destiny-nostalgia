// The modelling tools for The Vault's room: grids of points turned into smooth surfaces, tubes,
// turned pieces, flat bands and cut plates, all gathered into one mesh. Every point carries its
// colour and what it's made of, so a whole machine is drawn in one go.
//
// What it's made of (the `kind` of a look): 0 dressed stone, 1 dark bronze, 2 rough rock,
// 3 bark, 4 cloth, 5 growth and earth.

const TURN = Math.PI * 2;

// Three small helpers for places written as [x, y, z].
export function add(first, second, share = 1) {
  return [first[0] + second[0] * share, first[1] + second[1] * share, first[2] + second[2] * share];
}
function cross(first, second) {
  return [first[1] * second[2] - first[2] * second[1], first[2] * second[0] - first[0] * second[2], first[0] * second[1] - first[1] * second[0]];
}
function unit(vector) {
  const length = Math.max(0.000001, Math.hypot(...vector));
  return vector.map((value) => { return value / length; });
}

// Two directions square to `normal` and to each other: [right, up]. For anything that isn't
// lying flat, up is as near to the real up as it can be.
export function frameFor(normal) {
  let guide = [0, 1, 0];
  if (Math.abs(normal[1]) > 0.98) {
    guide = [0, 0, -1];
  }
  const right = unit(cross(guide, normal));
  return [right, unit(cross(normal, right))];
}

// A place in the room from the angle round the machine (0 is Stairs, in degrees, the way
// round of a clock seen from above is negative), the distance from its middle and the height.
export function around(degrees, radius, height = 0) {
  const angle = (degrees * Math.PI) / 180;
  return [Math.sin(angle) * radius, height, Math.cos(angle) * radius];
}

// `detail` is 1 for everything, or less to make every curve out of fewer pieces.
export function createShaper(THREE, detail = 1) {
  const positions = [];
  const normals = [];
  const looks = [];
  const kinds = [];
  const indexes = [];

  function point(place, normal, look) {
    positions.push(...place);
    normals.push(...normal);
    looks.push(...look.colour);
    kinds.push(look.kind);
    return positions.length / 3 - 1;
  }

  // Fewer of something round, but never too few to look round.
  function fewer(count, least) {
    return Math.max(Math.min(count, least), Math.round(count * detail));
  }

  const shaper = {
    THREE,

    // A surface through a grid of places: rows[row][column]. `isRound` joins the last column
    // to the first. Its front is where the rows go up and the columns go right.
    grid(rows, look, { isRound = false, isTurned = false } = {}) {
      const across = rows[0].length;
      const start = positions.length / 3;
      rows.forEach((row, rowIndex) => {
        row.forEach((place, column) => {
          let left = Math.max(0, column - 1);
          let right = Math.min(across - 1, column + 1);
          if (isRound) {
            left = (column + across - 1) % across;
            right = (column + 1) % across;
          }
          const alongRow = add(row[right], row[left], -1);
          const alongColumn = add(rows[Math.min(rows.length - 1, rowIndex + 1)][column], rows[Math.max(0, rowIndex - 1)][column], -1);
          let normal = unit(cross(alongRow, alongColumn));
          if (isTurned) {
            normal = normal.map((value) => { return -value; });
          }
          point(place, normal, look);
        });
      });
      let columns = across - 1;
      if (isRound) {
        columns = across;
      }
      for (let row = 0; row < rows.length - 1; row += 1) {
        for (let column = 0; column < columns; column += 1) {
          const one = start + row * across + column;
          const two = start + row * across + ((column + 1) % across);
          if (isTurned) {
            indexes.push(one, one + across, two, two, one + across, two + across);
          } else {
            indexes.push(one, two, one + across, two, two + across, one + across);
          }
        }
      }
    },

    // A flat four-sided face, its corners given against the clock as seen from its front.
    face(corners, look) {
      const normal = unit(cross(add(corners[1], corners[0], -1), add(corners[2], corners[0], -1)));
      const [first, second, third, fourth] = corners.map((corner) => { return point(corner, normal, look); });
      indexes.push(first, second, third, first, third, fourth);
    },

    // A box, turned `degrees` round its upright, its foot at `at`.
    box(at, size, look, degrees = 0) {
      const angle = (degrees * Math.PI) / 180;
      const corner = (x, y, z) => {
        const across = (x * size[0]) / 2;
        const deep = (z * size[2]) / 2;
        return [at[0] + across * Math.cos(angle) + deep * Math.sin(angle), at[1] + y * size[1], at[2] - across * Math.sin(angle) + deep * Math.cos(angle)];
      };
      shaper.face([corner(-1, 0, 1), corner(1, 0, 1), corner(1, 1, 1), corner(-1, 1, 1)], look);
      shaper.face([corner(1, 0, -1), corner(-1, 0, -1), corner(-1, 1, -1), corner(1, 1, -1)], look);
      shaper.face([corner(1, 0, 1), corner(1, 0, -1), corner(1, 1, -1), corner(1, 1, 1)], look);
      shaper.face([corner(-1, 0, -1), corner(-1, 0, 1), corner(-1, 1, 1), corner(-1, 1, -1)], look);
      shaper.face([corner(-1, 1, 1), corner(1, 1, 1), corner(1, 1, -1), corner(-1, 1, -1)], look);
    },

    // A round rod along `places`. `width` is its radius, or a function of the share of the
    // way along. A closed one ends where it starts.
    tube(givenPlaces, width, look, { sides: givenSides = 8, isClosed = false, flat = 1 } = {}) {
      const sides = fewer(givenSides, 3);
      let places = givenPlaces;
      if (!isClosed && detail < 1 && places.length > 3) {
        const last = fewer(places.length - 1, 3);
        places = Array.from({ length: last + 1 }, (unused, index) => { return givenPlaces[Math.round((index / last) * (givenPlaces.length - 1))]; });
      }
      const count = places.length;
      let side = null;
      const rows = places.map((place, index) => {
        let before = places[Math.max(0, index - 1)];
        let after = places[Math.min(count - 1, index + 1)];
        if (isClosed) {
          before = places[(index + count - 1) % count];
          after = places[(index + 1) % count];
        }
        const ahead = unit(add(after, before, -1));
        if (side === null) {
          side = frameFor(ahead)[0];
        }
        // Carried along from the last ring, so that the rod doesn't twist.
        const over = unit(cross(ahead, side));
        side = unit(cross(over, ahead));
        let radius = width;
        if (typeof width === "function") {
          radius = width(index / (count - 1));
        }
        return Array.from({ length: sides }, (unused, step) => {
          const angle = (step / sides) * TURN;
          return add(add(place, side, Math.cos(angle) * radius), over, Math.sin(angle) * radius * flat);
        });
      });
      if (isClosed) {
        rows.push(rows[0]);
      }
      shaper.grid(rows, look, { isRound: true });
    },

    // Something turned on a lathe round the upright through `at`: profile is [radius, height]
    // from the foot up.
    turned(at, profile, look, givenSides = 24) {
      const sides = fewer(givenSides, 12);
      const rows = [];
      for (const [radius, height] of profile) {
        rows.push(Array.from({ length: sides }, (unused, step) => {
          const angle = (step / sides) * TURN;
          return [at[0] + Math.sin(angle) * radius, at[1] + height, at[2] + Math.cos(angle) * radius];
        }));
      }
      shaper.grid(rows, look, { isRound: true });
    },

    // Part of a ring with a square edge: `wide` across its face and `deep` through.
    band(middle, normal, radius, { wide, deep, start = 0, end = 360, steps: givenSteps = 64 }, look) {
      const steps = fewer(givenSteps, 18);
      const [right, up] = frameFor(normal);
      const isWhole = end - start >= 360;
      const spots = Array.from({ length: steps + 1 }, (unused, step) => {
        const angle = ((start + ((end - start) * step) / steps) * Math.PI) / 180;
        const outward = add(right.map((value) => { return value * Math.cos(angle); }), up, Math.sin(angle));
        return { outward, at: add(middle, outward, radius) };
      });
      const corners = [[-1, 1], [1, 1], [1, -1], [-1, -1]];
      corners.forEach((corner, index) => {
        const next = corners[(index + 1) % 4];
        const edge = ([outward, forward]) => {
          return spots.map((spot) => { return add(add(spot.at, spot.outward, (outward * wide) / 2), normal, (forward * deep) / 2); });
        };
        shaper.grid([edge(corner), edge(next)], look, { isTurned: true });
      });
      if (!isWhole) {
        for (const spot of [spots[0], spots[steps]]) {
          const corner = ([outward, forward]) => { return add(add(spot.at, spot.outward, (outward * wide) / 2), normal, (forward * deep) / 2); };
          shaper.face(corners.map(corner), look);
          shaper.face(corners.slice().reverse().map(corner), look);
        }
      }
    },

    // A round rod bent into a ring.
    hoop(middle, normal, radius, width, look, { steps: givenSteps = 48, sides = 7 } = {}) {
      const steps = fewer(givenSteps, 12);
      const [right, up] = frameFor(normal);
      const places = Array.from({ length: steps }, (unused, step) => {
        const angle = (step / steps) * TURN;
        return add(add(middle, right, Math.cos(angle) * radius), up, Math.sin(angle) * radius);
      });
      shaper.tube(places, width, look, { sides, isClosed: true });
    },

    // One of Three.js's own shapes, moved into place.
    shape(geometry, matrix, look) {
      const start = positions.length / 3;
      geometry.applyMatrix4(matrix);
      const places = geometry.getAttribute("position");
      const directions = geometry.getAttribute("normal");
      for (let index = 0; index < places.count; index += 1) {
        point([places.getX(index), places.getY(index), places.getZ(index)], unit([directions.getX(index), directions.getY(index), directions.getZ(index)]), look);
      }
      if (geometry.index === null) {
        for (let index = 0; index < places.count; index += 1) {
          indexes.push(start + index);
        }
      } else {
        for (const index of geometry.index.array) {
          indexes.push(start + index);
        }
      }
      geometry.dispose();
    },

    // A ball, or an egg with three sizes.
    ball(at, size, look, fineness = 2) {
      const sizes = [size, size, size].flat().slice(0, 3);
      const geometry = new THREE.SphereGeometry(1, fewer(6 + fineness * 5, 6), fewer(4 + fineness * 4, 4));
      const matrix = new THREE.Matrix4().makeScale(...sizes);
      matrix.setPosition(...at);
      // The directions of a stretched ball are worked out again.
      geometry.applyMatrix4(matrix);
      geometry.computeVertexNormals();
      shaper.shape(geometry, new THREE.Matrix4(), look);
    },

    // How many points there are so far.
    pointCount() {
      return positions.length / 3;
    },

    // The finished shape.
    build() {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
      geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(normals), 3));
      geometry.setAttribute("aColour", new THREE.BufferAttribute(new Float32Array(looks), 3));
      geometry.setAttribute("aKind", new THREE.BufferAttribute(new Float32Array(kinds), 1));
      geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(indexes), 1));
      return geometry;
    },
  };
  return shaper;
}

// A soft line through a few places, as many steps as asked.
export function bend(THREE, places, steps) {
  const curve = new THREE.CatmullRomCurve3(places.map((place) => { return new THREE.Vector3(...place); }));
  return curve.getPoints(steps).map((place) => { return [place.x, place.y, place.z]; });
}

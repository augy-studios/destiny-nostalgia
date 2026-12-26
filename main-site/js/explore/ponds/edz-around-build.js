// Explore: puts walls, roofs, pipes and statues together for the scenery round
// The Outskirts. Every piece goes straight into long lists of corners, and the
// lists become one mesh: thousands of small pieces, one draw call.
//
// A "look" says what a piece is made of: { surface (a number of SURFACE in
// edz-around-look.js), tile (metres one picture covers), colour ([red, green,
// blue], 1 is the picture as it is), moss (of rock only, see there) }.
//
// Pieces are placed in a frame of their own (moveTo): x to the right, y up and
// z toward whoever looks at the front.

// Takes `second` from `first`, both [x, y, z].
function minus(first, second) {
  return [first[0] - second[0], first[1] - second[1], first[2] - second[2]];
}

// The direction square to two others, one metre long.
function squareTo(first, second) {
  const across = first[1] * second[2] - first[2] * second[1];
  const up = first[2] * second[0] - first[0] * second[2];
  const out = first[0] * second[1] - first[1] * second[0];
  const length = Math.hypot(across, up, out);
  if (length < 0.000001) {
    return [0, 1, 0];
  }
  return [across / length, up / length, out / length];
}

// How far `first` reaches along `second`.
function along(first, second) {
  return first[0] * second[0] + first[1] * second[1] + first[2] * second[2];
}

// The same direction, one metre long.
function unit(direction) {
  const length = Math.hypot(direction[0], direction[1], direction[2]);
  if (length < 0.000001) {
    return [1, 0, 0];
  }
  return [direction[0] / length, direction[1] / length, direction[2] / length];
}

// Makes an empty builder. A coarse one makes simpler boulders.
export function makeBuilder(isCoarse = false) {
  let positions = [];
  let normals = [];
  let surfaces = [];
  let colours = [];
  const frame = { x: 0, y: 0, z: 0, cosine: 1, sine: 0 };

  // Adds one corner: its place and facing in the frame, its spot on the
  // picture, and its light (a number, or [red, green, blue]).
  function corner(place, facing, across, up, look, shade) {
    positions.push(
      frame.x + place[0] * frame.cosine + place[2] * frame.sine,
      frame.y + place[1],
      frame.z - place[0] * frame.sine + place[2] * frame.cosine,
    );
    normals.push(facing[0] * frame.cosine + facing[2] * frame.sine, facing[1], facing[2] * frame.cosine - facing[0] * frame.sine);
    if (look.moss === undefined) {
      surfaces.push(across, up, look.surface);
    } else {
      // Rock is laid on by its place, so its first number is free for this.
      surfaces.push(look.moss, up, look.surface);
    }
    let tint = shade;
    if (!Array.isArray(shade)) {
      tint = [shade, shade, shade];
    }
    colours.push(look.colour[0] * tint[0], look.colour[1] * tint[1], look.colour[2] * tint[2]);
  }

  // A flat piece through its corners, which run against the clock as seen from
  // the front. `spots` are their places on the picture, `shades` their light,
  // `facings` their directions for round things; the last two may be null.
  function face(corners, spots, look, shades = null, facings = null) {
    const flat = squareTo(minus(corners[1], corners[0]), minus(corners[corners.length - 1], corners[0]));
    for (let index = 1; index < corners.length - 1; index += 1) {
      for (const pick of [0, index, index + 1]) {
        let shade = 1;
        if (shades !== null) {
          shade = shades[pick];
        }
        let facing = flat;
        if (facings !== null) {
          facing = facings[pick];
        }
        corner(corners[pick], facing, spots[pick][0], spots[pick][1], look, shade);
      }
    }
  }

  // The same with the picture laid on in metres along the first edge. `shift`
  // moves it, so that neighbours differ.
  function panel(corners, look, shades = null, shift = 0) {
    const edge = unit(minus(corners[1], corners[0]));
    const facing = squareTo(edge, minus(corners[corners.length - 1], corners[0]));
    const upward = squareTo(facing, edge);
    const spots = [];
    for (const place of corners) {
      const from = minus(place, corners[0]);
      spots.push([along(from, edge) / look.tile + shift, along(from, upward) / look.tile + shift * 0.37]);
    }
    face(corners, spots, look, shades);
  }

  // A box whose middle is at (x, z) and whose foot is at `bottom`. `turn` turns
  // it about its own middle. `hasFoot` draws its underside too.
  function box(width, height, depth, pointX, bottom, pointZ, look, turn = 0, hasFoot = false) {
    const cosine = Math.cos(turn);
    const sine = Math.sin(turn);
    // A corner of the box, from shares of its width, height and depth.
    function place(sideX, up, sideZ) {
      const localX = sideX * width * 0.5;
      const localZ = sideZ * depth * 0.5;
      return [pointX + localX * cosine + localZ * sine, bottom + up * height, pointZ - localX * sine + localZ * cosine];
    }
    const shift = Math.abs(pointX * 0.37 + pointZ * 0.61 + bottom * 0.23) % 1;
    panel([place(-1, 0, 1), place(1, 0, 1), place(1, 1, 1), place(-1, 1, 1)], look, null, shift);
    panel([place(1, 0, 1), place(1, 0, -1), place(1, 1, -1), place(1, 1, 1)], look, null, shift);
    panel([place(1, 0, -1), place(-1, 0, -1), place(-1, 1, -1), place(1, 1, -1)], look, null, shift);
    panel([place(-1, 0, -1), place(-1, 0, 1), place(-1, 1, 1), place(-1, 1, -1)], look, null, shift);
    panel([place(-1, 1, 1), place(1, 1, 1), place(1, 1, -1), place(-1, 1, -1)], look, null, shift);
    if (hasFoot) {
      panel([place(-1, 0, -1), place(1, 0, -1), place(1, 0, 1), place(-1, 0, 1)], look, null, shift);
    }
  }

  // A pipe or arm through a list of [x, y, z] points with a radius at each.
  function tube(points, radii, sides, look) {
    const rings = [];
    let length = 0;
    for (let index = 0; index < points.length; index += 1) {
      const before = points[Math.max(0, index - 1)];
      const after = points[Math.min(points.length - 1, index + 1)];
      const ahead = unit(minus(after, before));
      let helper = [0, 1, 0];
      if (Math.abs(ahead[1]) > 0.9) {
        helper = [1, 0, 0];
      }
      const sideways = squareTo(ahead, helper);
      const upward = squareTo(sideways, ahead);
      if (index > 0) {
        length = length + Math.hypot(...minus(points[index], points[index - 1]));
      }
      const ring = { places: [], facings: [], length };
      for (let step = 0; step <= sides; step += 1) {
        // Square ones lie flat on their sides, not on an edge.
        let angle = (step / sides) * Math.PI * 2;
        if (sides === 4) {
          angle = angle + Math.PI / 4;
        }
        const facing = [0, 1, 2].map(function mix(axis) {
          return sideways[axis] * Math.cos(angle) + upward[axis] * Math.sin(angle);
        });
        ring.facings.push(facing);
        ring.places.push([0, 1, 2].map(function reach(axis) {
          return points[index][axis] + facing[axis] * radii[index];
        }));
      }
      rings.push(ring);
    }
    for (let index = 0; index < rings.length - 1; index += 1) {
      const near = rings[index];
      const far = rings[index + 1];
      const girth = Math.PI * 2 * radii[index];
      for (let step = 0; step < sides; step += 1) {
        const left = (step / sides) * girth / look.tile;
        const right = ((step + 1) / sides) * girth / look.tile;
        let facings = [near.facings[step + 1], near.facings[step], far.facings[step], far.facings[step + 1]];
        if (sides === 4) {
          facings = null;
        }
        face(
          [near.places[step + 1], near.places[step], far.places[step], far.places[step + 1]],
          [[right, near.length / look.tile], [left, near.length / look.tile], [left, far.length / look.tile], [right, far.length / look.tile]],
          look, null, facings,
        );
      }
    }
  }

  return {
    // Sets where the next pieces stand: a place and a turn about y.
    moveTo(pointX, pointY, pointZ, turn = 0) {
      frame.x = pointX;
      frame.y = pointY;
      frame.z = pointZ;
      frame.cosine = Math.cos(turn);
      frame.sine = Math.sin(turn);
    },
    // Where a place of the frame is in the world.
    toWorld(place) {
      return [frame.x + place[0] * frame.cosine + place[2] * frame.sine, frame.y + place[1], frame.z - place[0] * frame.sine + place[2] * frame.cosine];
    },
    face,
    panel,
    box,
    tube,
    // A straight beam with a square section from one [x, y, z] to another.
    beam(from, to, thickness, look) {
      const half = thickness * 0.71;
      tube([from, to], [half, half], 4, look);
    },
    // A round thing about an upright line at (x, z): `profile` is a list of
    // [radius, height] from the foot up. `keep(share, row)` may leave pieces
    // out (share goes once round, 0 to 1); null keeps all of them.
    turned(pointX, pointZ, profile, sides, look, keep = null) {
      const widest = Math.max(...profile.map(function radiusOf(row) {
        return row[0];
      }));
      const turns = Math.max(1, Math.round((Math.PI * 2 * widest) / look.tile));
      let height = 0;
      for (let row = 0; row < profile.length - 1; row += 1) {
        const low = profile[row];
        const high = profile[row + 1];
        const rise = Math.hypot(high[0] - low[0], high[1] - low[1]);
        const lean = [(high[1] - low[1]) / Math.max(rise, 0.0001), -(high[0] - low[0]) / Math.max(rise, 0.0001)];
        for (let step = 0; step < sides; step += 1) {
          if (keep !== null && !keep((step + 0.5) / sides, row)) {
            continue;
          }
          const corners = [];
          const facings = [];
          const spots = [];
          for (const pick of [[step, low, height], [step + 1, low, height], [step + 1, high, height + rise], [step, high, height + rise]]) {
            const angle = (pick[0] / sides) * Math.PI * 2;
            corners.push([pointX + Math.sin(angle) * pick[1][0], pick[1][1], pointZ + Math.cos(angle) * pick[1][0]]);
            facings.push([Math.sin(angle) * lean[0], lean[1], Math.cos(angle) * lean[0]]);
            spots.push([(pick[0] / sides) * turns, pick[2] / look.tile]);
          }
          face(corners, spots, look, null, facings);
        }
        height = height + rise;
      }
    },
    // A sheet of corners that follows `placeAt(column, row)` -> [x, y, z], with
    // rounded light. `lookAt(column, row)` gives { spot, shade } for a corner.
    sheet(columns, rows, placeAt, lookAt, look) {
      const places = [];
      const facings = [];
      const looks = [];
      for (let row = 0; row <= rows; row += 1) {
        for (let column = 0; column <= columns; column += 1) {
          places.push(placeAt(column, row));
          looks.push(lookAt(column, row));
        }
      }
      const across = columns + 1;
      // Where a sheet closes on itself, the light goes round without a seam.
      const isRing = Math.hypot(...minus(places[0], places[columns])) < 0.0001;
      for (let row = 0; row <= rows; row += 1) {
        for (let column = 0; column <= columns; column += 1) {
          let before = Math.max(0, column - 1);
          let after = Math.min(columns, column + 1);
          if (isRing && column === 0) {
            before = columns - 1;
          } else if (isRing && column === columns) {
            after = 1;
          }
          const left = places[row * across + before];
          const right = places[row * across + after];
          const low = places[Math.max(0, row - 1) * across + column];
          const high = places[Math.min(rows, row + 1) * across + column];
          facings.push(squareTo(minus(right, left), minus(high, low)));
        }
      }
      for (let row = 0; row < rows; row += 1) {
        for (let column = 0; column < columns; column += 1) {
          const first = row * across + column;
          const picks = [first, first + 1, first + across + 1, first + across];
          face(
            picks.map(function placeOf(pick) { return places[pick]; }),
            picks.map(function spotOf(pick) { return looks[pick].spot; }),
            look,
            picks.map(function shadeOf(pick) { return looks[pick].shade; }),
            picks.map(function facingOf(pick) { return facings[pick]; }),
          );
        }
      }
    },
    // A boulder: a lumpy ball, flattened, its foot in the ground, simpler when small. `wobble` is a
    // number that gives each its own shape.
    rock(pointX, bottom, pointZ, size, wobble, look) {
      let columns = 7;
      let rows = 4;
      if (isCoarse || size < 0.6) {
        columns = 5;
        rows = 2;
      }
      this.sheet(columns, rows, function placeAt(column, row) {
        const angle = -((column % columns) / columns) * Math.PI * 2 + wobble;
        const rise = (row / rows) * Math.PI * 0.62 - 0.3;
        const lump = 1 + 0.26 * Math.sin(angle * 2 + wobble * 3 + row) + 0.16 * Math.sin(angle * 3 - wobble * 5 + row * 2.1);
        let reach = Math.cos(rise) * size * lump;
        if (row === rows) {
          reach = 0;
        }
        return [pointX - Math.sin(angle) * reach * 1.25, bottom + Math.sin(rise) * size * 0.86 * (0.8 + 0.2 * lump), pointZ + Math.cos(angle) * reach];
      }, function lookAt(column, row) {
        return { spot: [column * size * 0.9 / look.tile + wobble, row * size * 0.6 / look.tile], shade: 0.62 + 0.13 * row };
      }, look);
    },
    // How many triangles are waiting.
    count() {
      return positions.length / 9;
    },
    // Makes one mesh of everything so far and starts anew.
    build(THREE, material, name) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
      geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(normals), 3));
      geometry.setAttribute("surface", new THREE.BufferAttribute(new Float32Array(surfaces), 3));
      geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
      geometry.computeBoundingSphere();
      positions = [];
      normals = [];
      surfaces = [];
      colours = [];
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = name;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      return mesh;
    },
  };
}

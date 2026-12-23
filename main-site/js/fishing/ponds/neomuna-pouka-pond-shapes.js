// Fishing: the tools that the Pouka Pond (ponds/neomuna-pouka-pond.js) is built with:
// piles of curved sheets, each corner coloured by the soft light of the room.
//
// A pile gathers many shapes for one mesh. Colours are [red, green, blue], 0 to 255, as
// they should look on the screen (see scene-paintings.js).

import { smoothStep } from "../scene-terrain.js";

// Where the player's eye is, to know which side of a sheet is seen.
const EYE = [0, 1.7, 0.2];
// Toward the light: high, behind the player's left shoulder.
const LIGHT = [-0.25, 0.72, 0.65];
// The haze that gathers round the waterfall, and the warm light in the two alcoves.
const HAZE = [150, 139, 160];
const ALCOVE_GLOW = [255, 196, 120];

// Mixes two colours, `share` of the way from one to the other.
export function blend(from, to, share) {
  return [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share, from[2] + (to[2] - from[2]) * share];
}

// Makes a colour `times` as bright.
export function dimmed(colour, times) {
  return [colour[0] * times, colour[1] * times, colour[2] * times];
}

// A colour for a canvas's pen, with an `alpha` of its own.
export function inkOf(colour, alpha = 1) {
  return "rgba(" + Math.round(colour[0]) + ", " + Math.round(colour[1]) + ", " + Math.round(colour[2]) + ", " + alpha + ")";
}

// One part of a screen colour as the renderer counts it.
function toLinear(level) {
  const share = Math.max(0, level / 255);
  if (share <= 0.04045) {
    return share / 12.92;
  }
  return Math.pow((share + 0.055) / 1.055, 2.4);
}

// Lays the room's haze over a colour at a place: most near the waterfall.
export function hazeOver(colour, place) {
  const away = smoothStep(9, 27, EYE[2] - place[2]);
  const beside = 1 - 0.72 * smoothStep(4, 13, Math.abs(place[0]));
  return blend(colour, HAZE, 0.36 * away * beside);
}

// The light of the room on a colour that faces `normal`.
export function lightInRoom(normal, place, colour) {
  const facing = Math.max(0, normal[0] * LIGHT[0] + normal[1] * LIGHT[1] + normal[2] * LIGHT[2]);
  // The middle of the room is the bright part: it darkens to both sides.
  const beside = 1 - 0.34 * smoothStep(6, 16, Math.abs(place[0]));
  const lit = dimmed(colour, (0.46 + 0.62 * facing + 0.06 * normal[1]) * beside);
  const glow = 0.16 * smoothStep(9, 14, Math.abs(place[0])) * smoothStep(-19, -24, place[2]) * smoothStep(1, 6, place[1]);
  for (let part = 0; part < 3; part += 1) {
    lit[part] += colour[part] * ALCOVE_GLOW[part] * glow * 0.0039;
  }
  return hazeOver(lit, place);
}

// For what shines by itself, or is shaded already.
export function noLight(normal, place, colour) {
  return colour;
}

// An empty pile.
export function makePile() {
  return { positions: [], places: [], colours: [], indices: [] };
}

// One place less another.
function minus(first, second) {
  return [first[0] - second[0], first[1] - second[1], first[2] - second[2]];
}

// The way a sheet faces at one of its corners, toward the eye.
function normalAt(points, columns, column, row, rows) {
  const stride = columns + 1;
  const right = points[row * stride + Math.min(columns, column + 1)].place;
  const left = points[row * stride + Math.max(0, column - 1)].place;
  const above = points[Math.min(rows, row + 1) * stride + column].place;
  const below = points[Math.max(0, row - 1) * stride + column].place;
  const across = minus(right, left);
  const along = minus(above, below);
  const normal = [across[1] * along[2] - across[2] * along[1], across[2] * along[0] - across[0] * along[2], across[0] * along[1] - across[1] * along[0]];
  const size = Math.hypot(normal[0], normal[1], normal[2]);
  if (size < 0.0000001) {
    return [0, 1, 0];
  }
  const toEye = minus(EYE, points[row * stride + column].place);
  let turn = 1 / size;
  if (normal[0] * toEye[0] + normal[1] * toEye[1] + normal[2] * toEye[2] < 0) {
    turn = -turn;
  }
  return [normal[0] * turn, normal[1] * turn, normal[2] * turn];
}

// Adds a sheet of `columns` by `rows` pieces. pointAt(columnShare, rowShare) gives each
// corner's `place` ([x, y, z]), its `spot` in the texture ([across, up]) and its `colour`.
export function addSheet(pile, columns, rows, pointAt, light = lightInRoom) {
  const points = [];
  for (let row = 0; row <= rows; row += 1) {
    for (let column = 0; column <= columns; column += 1) {
      points.push(pointAt(column / columns, row / rows));
    }
  }
  const first = pile.positions.length / 3;
  for (let index = 0; index < points.length; index += 1) {
    const { place, spot, colour } = points[index];
    const column = index % (columns + 1);
    const row = Math.floor(index / (columns + 1));
    let shown = colour;
    if (light !== noLight) {
      shown = light(normalAt(points, columns, column, row, rows), place, colour);
    }
    pile.positions.push(place[0], place[1], place[2]);
    pile.places.push(spot[0], spot[1]);
    pile.colours.push(toLinear(shown[0]), toLinear(shown[1]), toLinear(shown[2]));
  }
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const corner = first + row * (columns + 1) + column;
      pile.indices.push(corner, corner + 1, corner + columns + 2, corner, corner + columns + 2, corner + columns + 1);
    }
  }
}

// Turns a pile into a geometry.
export function geometryOf(THREE, pile) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pile.positions), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(pile.places), 2));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(pile.colours), 3));
  geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(pile.indices), 1));
  geometry.computeBoundingSphere();
  return geometry;
}

// A smooth path over the ground through `corners` ([x, z]), in `count` even steps. Each of
// its places holds `x`, `z`, the way out from it (`outX`, `outZ`, to the right-hand side as
// you walk it, seen from above with z toward you) and how far `along` it is (metres).
export function smoothPath(THREE, corners, count, isClosed) {
  const line = [];
  for (const corner of corners) {
    line.push(new THREE.Vector3(corner[0], 0, corner[1]));
  }
  const spots = new THREE.CatmullRomCurve3(line, isClosed, "centripetal").getSpacedPoints(count);
  const path = [];
  let along = 0;
  for (let index = 0; index < spots.length; index += 1) {
    let before = Math.max(0, index - 1);
    let after = Math.min(spots.length - 1, index + 1);
    if (isClosed && (index === 0 || index === spots.length - 1)) {
      before = spots.length - 2;
      after = 1;
    }
    const wayX = spots[after].x - spots[before].x;
    const wayZ = spots[after].z - spots[before].z;
    const size = Math.max(0.0001, Math.hypot(wayX, wayZ));
    if (index > 0) {
      along += Math.hypot(spots[index].x - spots[index - 1].x, spots[index].z - spots[index - 1].z);
    }
    path.push({ x: spots[index].x, z: spots[index].z, outX: -wayZ / size, outZ: wayX / size, along });
  }
  return path;
}

// A closed path round a rectangle with round corners.
export function roundedPath(THREE, middle, halfX, halfZ, radius, count) {
  const corners = [];
  for (const corner of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) {
    for (let step = 0; step <= 3; step += 1) {
      const turn = ((corner[2] + step / 3) * Math.PI) / 2;
      corners.push([middle[0] + corner[0] * (halfX - radius) + Math.cos(turn) * radius, middle[1] + corner[1] * (halfZ - radius) + Math.sin(turn) * radius]);
    }
  }
  // Walked the other way round, so that "out" is outward.
  return smoothPath(THREE, corners.reverse(), count, true);
}

// Runs a cross-section along a path. `section` lists its corners in order: how far `out`
// from the path, how far `up` (metres) and the `colour` of the strip that starts there.
// Every strip has sharp edges. `wearAt(along, out)`, if given, is how bright each place is.
export function addRun(pile, path, section, wearAt) {
  let across = 0;
  for (let strip = 0; strip < section.length - 1; strip += 1) {
    const from = section[strip];
    const to = section[strip + 1];
    const wide = Math.hypot(to.out - from.out, to.up - from.up);
    const start = across;
    if (from.colour !== undefined) {
      addSheet(pile, path.length - 1, 1, function onStrip(columnShare, rowShare) {
        const step = path[Math.round(columnShare * (path.length - 1))];
        const out = from.out + (to.out - from.out) * rowShare;
        let colour = from.colour;
        if (wearAt !== undefined) {
          colour = dimmed(colour, wearAt(step.along, out));
        }
        return {
          place: [step.x + step.outX * out, from.up + (to.up - from.up) * rowShare, step.z + step.outZ * out],
          spot: [step.along / 1.6, (start + wide * rowShare) / 1.6],
          colour,
        };
      });
    }
    across += wide;
  }
}

// A round bar through `points` ([x, y, z]) whose radius goes from `thick` to `thin`.
export function addBar(THREE, pile, points, thick, thin, segments, sides, spotAt, colour) {
  const line = [];
  for (const point of points) {
    line.push(new THREE.Vector3(point[0], point[1], point[2]));
  }
  const curve = new THREE.CatmullRomCurve3(line);
  const middles = curve.getPoints(segments);
  const frames = curve.computeFrenetFrames(segments, false);
  addSheet(pile, sides, segments, function onBar(columnShare, rowShare) {
    const step = Math.round(rowShare * segments);
    const turn = columnShare * Math.PI * 2;
    const reach = thick + (thin - thick) * rowShare;
    const side = Math.cos(turn) * reach;
    const lift = Math.sin(turn) * reach;
    const middle = middles[step];
    const normal = frames.normals[step];
    const other = frames.binormals[step];
    return {
      place: [middle.x + normal.x * side + other.x * lift, middle.y + normal.y * side + other.y * lift, middle.z + normal.z * side + other.z * lift],
      spot: spotAt(columnShare, rowShare),
      colour,
    };
  });
}

// The colour part of the way up a ring of a turned thing: what glows runs softly from one
// colour to the next, and stone keeps its edges.
function ringColour(from, to, share, light) {
  if (light !== noLight || to === undefined) {
    return from;
  }
  return blend(from, to, share);
}

// An upright round thing, turned like a pot: `section` lists [radius, height, colour].
// `wearAt(turn, radius, up)`, if given, is how bright each place on it is.
export function addTurned(pile, middle, section, sides, light = lightInRoom, wearAt = undefined) {
  for (let ring = 0; ring < section.length - 1; ring += 1) {
    const from = section[ring];
    const to = section[ring + 1];
    if (from[2] === undefined) {
      continue;
    }
    addSheet(pile, sides, 1, function onRing(columnShare, rowShare) {
      const turn = columnShare * Math.PI * 2;
      const radius = from[0] + (to[0] - from[0]) * rowShare;
      const up = from[1] + (to[1] - from[1]) * rowShare;
      let colour = ringColour(from[2], to[2], rowShare, light);
      if (wearAt !== undefined) {
        colour = dimmed(colour, wearAt(turn, radius, up));
      }
      return {
        place: [middle[0] + Math.cos(turn) * radius, middle[1] + up, middle[2] + Math.sin(turn) * radius],
        spot: [columnShare * Math.max(1, Math.round(from[0] * 4)), (up + radius) / 1.6],
        colour,
      };
    }, light);
  }
}

// A box between two corners, for the solid parts.
export function addBox(pile, from, to, colour, light = lightInRoom) {
  const faces = [
    [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, 0], [1, 0, 0], [0, 1, 0]], [[0, 0, 0], [0, 0, 1], [0, 1, 0]],
    [[1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 0], [1, 0, 0], [0, 0, 1]],
  ];
  for (const face of faces) {
    addSheet(pile, 1, 1, function onFace(columnShare, rowShare) {
      const place = [];
      for (let part = 0; part < 3; part += 1) {
        const share = face[0][part] + face[1][part] * columnShare + face[2][part] * rowShare;
        place.push(from[part] + (to[part] - from[part]) * share);
      }
      return { place, spot: [(place[0] + place[2]) / 1.6, (place[1] + place[2] * 0.3) / 1.6], colour };
    }, light);
  }
}

// Explore: the tools that the stones of the Cistern are cut with (see
// nessus-around.js). A mason collects triangles into a few big meshes, one for
// each part of the place, so that hundreds of stones cost a handful of draws.
//
// How every shape looks is told by a "look":
//   picture     0 stone, 1 machine panels, 2 earth, 3 bedded rock, 4 a light
//   tint        [red, green, blue] that the picture is multiplied by
//   moss        0 to 1: how far moss covers the top and hangs down the sides
//   mossColour  0 wine red, 0.5 dark olive, 1 rust; for panels, how much red
//               light falls on them
//   shade       0 to 1: how dark the foot is

const FULL_TURN = Math.PI * 2;

export const STONE = 0;
export const PANELS = 1;
export const EARTH = 2;
export const BEDDED = 3;
export const LIGHT = 4;

const BASE_LOOK = { picture: STONE, tint: [1, 1, 1], moss: 0, mossColour: 0, shade: 0.35 };

// A look with some of its parts changed.
export function lookOf(changes) {
  return Object.assign({}, BASE_LOOK, changes);
}

function crossOf(first, second) {
  return [first[1] * second[2] - first[2] * second[1], first[2] * second[0] - first[0] * second[2], first[0] * second[1] - first[1] * second[0]];
}

function dotOf(first, second) {
  return first[0] * second[0] + first[1] * second[1] + first[2] * second[2];
}

function minus(first, second) {
  return [first[0] - second[0], first[1] - second[1], first[2] - second[2]];
}

function unit(way) {
  const length = Math.max(0.000001, Math.hypot(way[0], way[1], way[2]));
  return [way[0] / length, way[1] / length, way[2] / length];
}

/* ------------------------------------------------------------------ */
/* Solids cut by planes                                                 */
/* ------------------------------------------------------------------ */

// The six faces of a box round 0, 0, 0, with its foot at y 0. The side faces
// lean a little, each its own way, so that no stone is a clean box.
function boxFaces(random, wide, tall, deep, looseness) {
  // How far a corner is pulled aside.
  function pull(size) {
    return (random() - 0.5) * 2 * looseness * size;
  }
  const corners = [];
  for (const up of [0, 1]) {
    for (const [sideX, sideZ] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      corners.push([sideX * wide / 2 + pull(wide), up * tall, sideZ * deep / 2 + pull(deep)]);
    }
  }
  const lift = pull(tall) * 0.8;
  const roll = pull(tall) * 0.8;
  for (let index = 4; index < 8; index += 1) {
    corners[index][1] = corners[index][1] + lift * Math.sign(corners[index][0]) + roll * Math.sign(corners[index][2]);
  }
  return [[4, 7, 6, 5], [0, 1, 2, 3], [1, 0, 4, 5], [3, 2, 6, 7], [2, 1, 5, 6], [0, 3, 7, 4]].map(function toFace(order) {
    return order.map(function toCorner(index) {
      return corners[index];
    });
  });
}

// Cuts everything off that lies beyond a plane, and closes the cut.
function cutFaces(faces, normal, reach) {
  const kept = [];
  const rim = [];
  for (const face of faces) {
    const points = [];
    for (let index = 0; index < face.length; index += 1) {
      const here = face[index];
      const next = face[(index + 1) % face.length];
      const hereOut = dotOf(here, normal) - reach;
      const nextOut = dotOf(next, normal) - reach;
      if (hereOut <= 0) {
        points.push(here);
      }
      if ((hereOut < 0 && nextOut > 0) || (hereOut > 0 && nextOut < 0)) {
        const share = hereOut / (hereOut - nextOut);
        const crossing = [here[0] + (next[0] - here[0]) * share, here[1] + (next[1] - here[1]) * share, here[2] + (next[2] - here[2]) * share];
        points.push(crossing);
        rim.push(crossing);
      }
    }
    if (points.length > 2) {
      kept.push(points);
    }
  }
  if (rim.length < 3) {
    return kept;
  }
  // The points of the cut, in order round its middle.
  const middle = [0, 0, 0];
  for (const point of rim) {
    middle[0] += point[0] / rim.length;
    middle[1] += point[1] / rim.length;
    middle[2] += point[2] / rim.length;
  }
  const across = unit(minus(rim[0], middle));
  const along = crossOf(normal, across);
  const round = rim.map(function toAngle(point) {
    const arm = minus(point, middle);
    return { point, angle: Math.atan2(dotOf(arm, along), dotOf(arm, across)) };
  });
  round.sort(function byAngle(first, second) {
    return first.angle - second.angle;
  });
  const cap = [];
  for (const entry of round) {
    const last = cap[cap.length - 1];
    if (last === undefined || Math.hypot(last[0] - entry.point[0], last[1] - entry.point[1], last[2] - entry.point[2]) > 0.002) {
      cap.push(entry.point);
    }
  }
  if (cap.length > 2) {
    kept.push(cap);
  }
  return kept;
}

// Knocks corners and edges off a stone. `wear` is metres of rounding along the
// edges, `knocks` how many corners are gone, `detail` 2, 1 or 0: small stones
// and poor devices make do with fewer cuts.
function weather(random, faces, size, wear, knocks, detail) {
  const [wide, tall, deep] = size;
  let result = faces;
  // The plane that takes `depth` metres off whatever lies furthest that way.
  function shave(way, depth) {
    const normal = unit(way);
    let furthest = -Infinity;
    for (const face of result) {
      for (const point of face) {
        furthest = Math.max(furthest, dotOf(point, normal));
      }
    }
    result = cutFaces(result, normal, furthest - depth);
  }
  let ways = [[1, 1, 0], [-1, 1, 0], [0, 1, 1], [0, 1, -1], [1, 0, 1], [1, 0, -1], [-1, 0, 1], [-1, 0, -1]];
  const largest = Math.max(wide, tall, deep);
  if (detail < 2 || largest < 6) {
    ways = [[1, 1, 0], [-1, 1, 0], [0, 1, 1]];
  }
  if (detail === 0 || largest < 6.5 - detail * 1.6) {
    ways = [];
  }
  if (wear > 0) {
    for (const way of ways) {
      shave([way[0] + (random() - 0.5) * 0.24, way[1] + (random() - 0.5) * 0.3, way[2] + (random() - 0.5) * 0.24], wear * (0.45 + random() * 1.1));
    }
  }
  let most = Math.min(knocks, 1 + detail * 2);
  if (largest < 1.3) {
    most = Math.min(knocks, detail);
  } else if (largest > 4) {
    most = Math.min(knocks, 1 + detail * 4);
  }
  for (let knock = 0; knock < most; knock += 1) {
    let up = 0.4 + random() * 0.9;
    if (random() < 0.2) {
      up = -up;
    }
    let sideX = 1;
    let sideZ = 1;
    if (random() < 0.5) {
      sideX = -1;
    }
    if (random() < 0.5) {
      sideZ = -1;
    }
    const least = Math.min(wide, tall, deep);
    shave([sideX * (0.3 + random()), up, sideZ * (0.3 + random())], least * (0.05 + random() * random() * 0.3));
  }
  return result;
}

/* ------------------------------------------------------------------ */
/* The mason                                                            */
/* ------------------------------------------------------------------ */

// Triangles of a flat outline (a list of [x, y]) that may have hollows in it.
function earsOf(outline) {
  const left = outline.map(function toIndex(point, index) {
    return index;
  });
  let area = 0;
  outline.forEach(function addUp(point, index) {
    const next = outline[(index + 1) % outline.length];
    area += point[0] * next[1] - next[0] * point[1];
  });
  if (area < 0) {
    left.reverse();
  }
  // Twice the area of a corner, above 0 where it turns to the left.
  function turnOf(first, second, third) {
    return (second[0] - first[0]) * (third[1] - first[1]) - (second[1] - first[1]) * (third[0] - first[0]);
  }
  const triangles = [];
  let tries = 0;
  while (left.length > 3 && tries < left.length) {
    const before = left[0];
    const here = left[1];
    const after = left[2];
    const corners = [outline[before], outline[here], outline[after]];
    let isEar = turnOf(corners[0], corners[1], corners[2]) > 0;
    for (const other of left) {
      if (!isEar) {
        break;
      }
      if (other !== before && other !== here && other !== after) {
        const point = outline[other];
        isEar = !(turnOf(corners[0], corners[1], point) >= 0 && turnOf(corners[1], corners[2], point) >= 0 && turnOf(corners[2], corners[0], point) >= 0);
      }
    }
    if (isEar) {
      triangles.push([before, here, after]);
      left.splice(1, 1);
      tries = 0;
    } else {
      left.push(left.shift());
      tries += 1;
    }
  }
  triangles.push([left[0], left[1], left[2]]);
  return triangles;
}

// Makes a mason. Parts are started with begin(name) and turned into meshes by
// build(). Its shapes stand in a frame that moveTo() sets: a place and a turn
// about the upright.
// `detail` is 2 at high, 1 at medium and 0 at low.
// `joined` puts parts of other names into one mesh: { name: name of the mesh }.
export function makeMason(THREE, random, detail, joined) {
  const parts = new Map();
  // Tops that somebody can come down on: { x, z, cosine, sine, halfWide,
  // halfDeep, isRound, top, reach }.
  const floors = [];
  // The slabs, whose tops are as uneven as their outlines: { x, z (the middle),
  // cosine, sine (how it stands), halfDeep, outline (points [across from the
  // middle, height]), top (the highest), reach }.
  const slabs = [];
  let part = null;
  let frame = { x: 0, y: 0, z: 0, cosine: 1, sine: 0 };

  // Goes on with a part, or starts it.
  function begin(partName) {
    let name = partName;
    if (joined[partName] !== undefined) {
      name = joined[partName];
    }
    if (!parts.has(name)) {
      parts.set(name, { positions: [], normals: [], colours: [], places: [], marks: [], indices: [] });
    }
    part = parts.get(name);
    moveTo(0, 0, 0, 0);
  }

  function moveTo(pointX, pointY, pointZ, turn) {
    frame = { x: pointX, y: pointY, z: pointZ, cosine: Math.cos(turn), sine: Math.sin(turn) };
  }

  // From the frame to the world.
  function placed(point) {
    return [frame.x + point[0] * frame.cosine + point[2] * frame.sine, frame.y + point[1], frame.z - point[0] * frame.sine + point[2] * frame.cosine];
  }

  // Adds one corner, in the world, and returns its number. `span` is
  // { foot, top }: the lowest and the highest point of the shape.
  function corner(point, normal, uv, look, span) {
    const number = part.positions.length / 3;
    part.positions.push(point[0], point[1], point[2]);
    part.normals.push(normal[0], normal[1], normal[2]);
    const rise = Math.min(1, Math.max(0, (point[1] - span.foot) / Math.max(0.6, Math.min(5, (span.top - span.foot) * 0.7))));
    const light = 1 - look.shade * (1 - rise);
    part.colours.push(look.tint[0] * light, look.tint[1] * light, look.tint[2] * light);
    part.places.push(uv[0], uv[1]);
    part.marks.push(Math.max(0, span.top - point[1]), look.moss, look.picture, look.mossColour);
    return number;
  }

  // Where a point lies on the picture: along the wall and up, or flat.
  function uvOf(point, normal, shift) {
    if (Math.abs(normal[1]) > 0.72) {
      return [point[0] + shift, point[2] + shift * 0.7];
    }
    const flat = Math.max(0.001, Math.hypot(normal[0], normal[2]));
    return [(point[0] * normal[2] - point[2] * normal[0]) / flat + shift, point[1] + shift * 0.6];
  }

  // Adds one flat face; its points are in the world.
  function face(points, look, span, shift, middle) {
    let normal = [0, 0, 0];
    for (let index = 1; index + 1 < points.length; index += 1) {
      const next = crossOf(minus(points[index], points[0]), minus(points[index + 1], points[0]));
      normal = [normal[0] + next[0], normal[1] + next[1], normal[2] + next[2]];
    }
    if (Math.hypot(normal[0], normal[1], normal[2]) < 0.00001) {
      return;
    }
    normal = unit(normal);
    let order = points;
    if (middle !== null && dotOf(normal, minus(points[0], middle)) < 0) {
      normal = [-normal[0], -normal[1], -normal[2]];
      order = points.slice().reverse();
    }
    const numbers = order.map(function add(point) {
      return corner(point, normal, uvOf(point, normal, shift), look, span);
    });
    for (let index = 1; index + 1 < numbers.length; index += 1) {
      part.indices.push(numbers[0], numbers[index], numbers[index + 1]);
    }
  }

  // Remembers the top of a shape.
  function addFloor(wide, deep, top, middleX, middleZ, turn, isRound) {
    const middle = placed([middleX, 0, middleZ]);
    const heading = Math.atan2(frame.sine, frame.cosine) + turn;
    floors.push({ x: middle[0], z: middle[2], cosine: Math.cos(heading), sine: Math.sin(heading), halfWide: wide / 2, halfDeep: deep / 2, isRound, top: frame.y + top, reach: Math.hypot(wide, deep) / 2 });
  }

  // A worn stone block. `spec`: { x, y (its foot), z, wide, tall, deep, turn,
  // tilt, lean (radians about z and x), wear, knocks, looseness, top (where its
  // moss starts, if not at its own top), isBare (nobody can stand on it) }.
  function block(spec, look) {
    let wear = 0;
    if (spec.wear !== undefined) {
      wear = spec.wear;
    }
    let knocks = 0;
    if (spec.knocks !== undefined) {
      knocks = spec.knocks;
    }
    let looseness = 0.02;
    if (spec.looseness !== undefined) {
      looseness = spec.looseness;
    }
    let turn = 0;
    if (spec.turn !== undefined) {
      turn = spec.turn;
    }
    const faces = weather(random, boxFaces(random, spec.wide, spec.tall, spec.deep, looseness), [spec.wide, spec.tall, spec.deep], wear, knocks, detail);
    const cosine = Math.cos(turn);
    const sine = Math.sin(turn);
    let tilt = [1, 0];
    if (spec.tilt !== undefined) {
      tilt = [Math.cos(spec.tilt), Math.sin(spec.tilt)];
    }
    let lean = [1, 0];
    if (spec.lean !== undefined) {
      lean = [Math.cos(spec.lean), Math.sin(spec.lean)];
    }
    const span = { foot: Infinity, top: -Infinity };
    const ready = faces.map(function toWorld(points) {
      return points.map(function move(point) {
        const tiltedX = point[0] * tilt[0] - point[1] * tilt[1];
        const tiltedY = point[0] * tilt[1] + point[1] * tilt[0];
        const leantY = tiltedY * lean[0] - point[2] * lean[1];
        const leantZ = tiltedY * lean[1] + point[2] * lean[0];
        const result = placed([spec.x + tiltedX * cosine + leantZ * sine, spec.y + leantY, spec.z - tiltedX * sine + leantZ * cosine]);
        span.foot = Math.min(span.foot, result[1]);
        span.top = Math.max(span.top, result[1]);
        return result;
      });
    });
    const middle = placed([spec.x, spec.y + spec.tall / 2, spec.z]);
    if (spec.isBare !== true && spec.wide * spec.deep > 3) {
      addFloor(spec.wide, spec.deep, spec.y + spec.tall, spec.x, spec.z, turn, false);
    }
    if (spec.top !== undefined) {
      span.top = spec.top;
    }
    const shift = random() * 40;
    const isGrounded = span.foot < -60 || (span.foot < -0.4 && span.foot > -4);
    for (const points of ready) {
      // Nobody sees what a stone stands on, or the back of a plate in a wall.
      const isFoot = isGrounded && points.every(function isLow(point) {
        return point[1] < span.foot + 0.4;
      });
      if (!isFoot && !(spec.hasBack === false && points === ready[2])) {
        face(points, look, span, shift, middle);
      }
    }
  }

  // A slab with any outline, a list of [x, y], standing upright with its front
  // at `front` and going back (-z) for `deep` metres. Long sides are broken up
  // by `rough` metres. `bevel` is how worn its rims are.
  function slab(spec, look) {
    const outline = [];
    spec.outline.forEach(function breakUp(point, index) {
      const next = spec.outline[(index + 1) % spec.outline.length];
      const length = Math.hypot(next[0] - point[0], next[1] - point[1]);
      let rough = spec.rough;
      if (point[2] !== undefined) {
        rough = point[2];
      }
      const pieces = Math.max(1, Math.round(length / spec.step));
      for (let piece = 0; piece < pieces; piece += 1) {
        const share = piece / pieces;
        const aside = (random() - 0.5) * 2 * rough;
        let push = 0;
        if (piece > 0) {
          push = aside;
        }
        outline.push([point[0] + (next[0] - point[0]) * share - (next[1] - point[1]) / length * push, point[1] + (next[1] - point[1]) * share + (next[0] - point[0]) / length * push]);
      }
    });
    let middleX = 0;
    let middleY = 0;
    const span = { foot: Infinity, top: -Infinity };
    for (const point of outline) {
      middleX += point[0] / outline.length;
      middleY += point[1] / outline.length;
      span.foot = Math.min(span.foot, frame.y + point[1]);
      span.top = Math.max(span.top, frame.y + point[1]);
    }
    const halfDeep = spec.deep / 2;
    const [slabX, , slabZ] = placed([middleX, 0, spec.front - halfDeep]);
    const halfWide = outline.reduce(function widest(most, point) { return Math.max(most, Math.abs(point[0] - middleX)); }, 0);
    slabs.push({
      x: slabX, z: slabZ, cosine: frame.cosine, sine: frame.sine, halfDeep, top: span.top, reach: Math.hypot(halfWide, halfDeep),
      outline: outline.map(function toMiddle(point) { return [point[0] - middleX, frame.y + point[1]]; }),
    });
    // The outline drawn in by `inset` metres, at a depth.
    function ring(inset, depth) {
      return outline.map(function shrink(point) {
        const away = Math.max(0.001, Math.hypot(point[0] - middleX, point[1] - middleY));
        const share = 1 - Math.min(0.4, inset / away);
        return placed([middleX + (point[0] - middleX) * share, middleY + (point[1] - middleY) * share, spec.front - depth]);
      });
    }
    const middle = placed([middleX, middleY, spec.front - spec.deep / 2]);
    const shift = random() * 40;
    const rings = [ring(spec.bevel, 0), ring(0, spec.bevel), ring(0, spec.deep - spec.bevel), ring(spec.bevel, spec.deep)];
    const triangles = earsOf(outline);
    for (const flat of [rings[0], rings[3]]) {
      const normalWay = unit(crossOf(minus(flat[triangles[0][1]], flat[triangles[0][0]]), minus(flat[triangles[0][2]], flat[triangles[0][0]])));
      let normal = normalWay;
      if (dotOf(normal, minus(flat[0], middle)) < 0) {
        normal = [-normal[0], -normal[1], -normal[2]];
      }
      const numbers = flat.map(function add(point) {
        return corner(point, normal, uvOf(point, normal, shift), look, span);
      });
      for (const triangle of triangles) {
        part.indices.push(numbers[triangle[0]], numbers[triangle[1]], numbers[triangle[2]]);
      }
    }
    for (let step = 0; step < 3; step += 1) {
      for (let index = 0; index < outline.length; index += 1) {
        const next = (index + 1) % outline.length;
        face([rings[step][index], rings[step][next], rings[step + 1][next], rings[step + 1][index]], look, span, shift, null);
      }
    }
  }

  // A curved sheet: `placeAt(along, up)` with both from 0 to 1 gives a point of
  // the frame, or null for a hole. `settings`: { columns, rows, isClosed (round
  // and back to the start), isLevel (its picture lies flat, as on the ground), top and foot (heights for moss and shade), uvAt,
  // tintAt, inside (a point of the frame the normals look away from) }.
  function sheet(settings, look, placeAt) {
    const { columns, rows } = settings;
    const points = [];
    const grid = [];
    let foot = Infinity;
    let top = -Infinity;
    for (let row = 0; row <= rows; row += 1) {
      for (let column = 0; column <= columns; column += 1) {
        const local = placeAt(column / columns, row / rows);
        grid.push(local);
        if (local === null) {
          points.push(null);
          continue;
        }
        const point = placed(local);
        points.push(point);
        foot = Math.min(foot, point[1]);
        top = Math.max(top, point[1]);
      }
    }
    if (settings.top !== undefined) {
      top = settings.top;
    }
    if (settings.foot !== undefined) {
      foot = settings.foot;
    }
    const span = { foot, top };
    const width = columns + 1;
    const normals = points.map(function flat() {
      return [0, 0, 0];
    });
    const triangles = [];
    // Adds a triangle and its share of its corners' normals.
    function addTriangle(first, second, third) {
      if (points[first] === null || points[second] === null || points[third] === null) {
        return;
      }
      const way = crossOf(minus(points[second], points[first]), minus(points[third], points[first]));
      for (const number of [first, second, third]) {
        normals[number][0] += way[0];
        normals[number][1] += way[1];
        normals[number][2] += way[2];
      }
      triangles.push(first, second, third);
    }
    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        const here = row * width + column;
        addTriangle(here, here + 1, here + width);
        addTriangle(here + 1, here + width + 1, here + width);
      }
    }
    if (settings.isClosed === true) {
      for (let row = 0; row <= rows; row += 1) {
        const first = normals[row * width];
        const last = normals[row * width + columns];
        for (let axis = 0; axis < 3; axis += 1) {
          const sum = first[axis] + last[axis];
          first[axis] = sum;
          last[axis] = sum;
        }
      }
    }
    let inside = null;
    if (settings.inside !== undefined) {
      inside = placed(settings.inside);
    }
    const shift = random() * 40;
    // How long the sheet is both ways, so that its picture isn't stretched.
    let long = 0;
    let high = 0;
    const middleRow = Math.floor(rows / 2) * width;
    const middleColumn = Math.floor(columns / 2);
    for (let column = 0; column < columns; column += 1) {
      const here = points[middleRow + column];
      const next = points[middleRow + column + 1];
      if (here !== null && next !== null) {
        long += Math.hypot(next[0] - here[0], next[1] - here[1], next[2] - here[2]);
      }
    }
    for (let row = 0; row < rows; row += 1) {
      const here = points[row * width + middleColumn];
      const next = points[(row + 1) * width + middleColumn];
      if (here !== null && next !== null) {
        high += Math.hypot(next[0] - here[0], next[1] - here[1], next[2] - here[2]);
      }
    }
    const numbers = points.map(function add(point, index) {
      if (point === null) {
        return -1;
      }
      let normal = unit(normals[index]);
      if (inside !== null && dotOf(normal, minus(point, inside)) < 0) {
        normal = [-normal[0], -normal[1], -normal[2]];
      }
      const along = (index % width) / columns;
      const up = Math.floor(index / width) / rows;
      let uv = null;
      if (settings.uvAt !== undefined) {
        uv = settings.uvAt(along, up, grid[index]);
      } else {
        uv = [along * long + shift, up * high + shift * 0.6];
      }
      if (settings.isLevel === true) {
        uv = [point[0], point[2]];
      }
      let ownLook = look;
      if (settings.lookAt !== undefined) {
        ownLook = settings.lookAt(along, up, grid[index], look);
      }
      return corner(point, normal, uv, ownLook, span);
    });
    for (const number of triangles) {
      part.indices.push(numbers[number]);
    }
  }

  // A drum: a round stone with its axis upright. `radiusAt(angle, share)` and
  // `topAt(angle)`, `footAt(angle)` give its shape in metres round x, z. With
  // `cap` its top is closed, sagging by `cap.sag` metres; whoever calls lays its
  // floors when `cap.hasOwnFloor` is set.
  function drum(spec, look) {
    const { columns, rows } = spec;
    // A point of its side.
    function sideAt(along, up) {
      const angle = along * FULL_TURN;
      const foot = spec.footAt(angle);
      const height = foot + (spec.topAt(angle) - foot) * up;
      const radius = spec.radiusAt(angle, up);
      return [spec.x + Math.cos(angle) * radius, height, spec.z + Math.sin(angle) * radius];
    }
    let highest = -Infinity;
    for (let step = 0; step < 24; step += 1) {
      highest = Math.max(highest, spec.topAt(step / 24 * FULL_TURN));
    }
    let round = 0;
    for (let step = 0; step < 12; step += 1) {
      round += spec.radiusAt(step / 12 * FULL_TURN, 0.5) / 12;
    }
    const settings = {
      columns, rows, isClosed: true, inside: [spec.x, (spec.footAt(0) + highest) / 2, spec.z], top: frame.y + highest,
      uvAt(along, up, point) {
        return [along * FULL_TURN * round, point[1]];
      },
    };
    if (spec.lookAt !== undefined) {
      settings.lookAt = spec.lookAt;
    }
    sheet(settings, look, sideAt);
    if (spec.cap === undefined) {
      return;
    }
    sheet({ columns, rows: spec.cap.rows, isLevel: true, inside: [spec.x, -900, spec.z], top: frame.y + highest }, spec.cap.look, function capAt(along, up) {
      const angle = along * FULL_TURN;
      const radius = spec.radiusAt(angle, 1) * (1 - up);
      const middle = spec.cap.middle;
      const height = spec.topAt(angle) * (1 - up) + middle * up - spec.cap.sag * Math.min(1, up * 5) + (random() - 0.5) * spec.cap.rough;
      return [spec.x + Math.cos(angle) * radius, height, spec.z + Math.sin(angle) * radius];
    });
    if (spec.cap.hasOwnFloor === true) {
      return;
    }
    addFloor(round * 2, round * 2, spec.cap.middle - spec.cap.sag, spec.x, spec.z, 0, true);
  }

  // A crooked limb: a root or a trunk, along points of the frame, thick at its
  // start and pointed at its end. `sides` is how round it is.
  function limb(points, thick, thin, sides, look) {
    const rings = points.length - 1;
    sheet({ columns: sides, rows: rings, isClosed: true, top: -999, foot: -9999 }, look, function limbAt(along, up) {
      const number = Math.min(rings, Math.round(up * rings));
      const here = points[number];
      const before = points[Math.max(0, number - 1)];
      const after = points[Math.min(rings, number + 1)];
      const way = unit(minus(after, before));
      let side = crossOf(way, [0, 1, 0]);
      if (Math.hypot(side[0], side[1], side[2]) < 0.2) {
        side = crossOf(way, [1, 0, 0]);
      }
      side = unit(side);
      const other = crossOf(way, side);
      const radius = thick + (thin - thick) * up;
      const angle = along * FULL_TURN;
      return [0, 1, 2].map(function toAxis(axis) {
        return here[axis] + (side[axis] * Math.cos(angle) + other[axis] * Math.sin(angle)) * radius;
      });
    });
  }

  // One mesh for each part.
  function build(material) {
    const meshes = [];
    for (const [name, data] of parts) {
      if (data.indices.length === 0) {
        continue;
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(data.positions), 3));
      geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(data.normals), 3));
      geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(data.colours), 3));
      geometry.setAttribute("place", new THREE.BufferAttribute(new Float32Array(data.places), 2));
      geometry.setAttribute("mark", new THREE.BufferAttribute(new Float32Array(data.marks), 4));
      geometry.setIndex(data.indices);
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = "around-" + name;
      meshes.push(mesh);
    }
    return meshes;
  }

  return { random, begin, moveTo, block, slab, sheet, drum, limb, addFloor, build, floors, slabs };
}

// Explore: the building blocks for the Landing (see the-landing-around.js).
//
// A "heap" gathers corners and faces and becomes one mesh. Each corner has a
// colour (as on the screen, 0 to 255), a mark (what it is made of, how mossy it
// is, how much it sways, how much it glows) and, for pictures, a place on them.
// Nothing here has ruled edges: every block is bent a little by one soft noise
// in space, so that neighbours still fit together.

import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";
import { lumpAt } from "./the-landing-around-plan.js";

// What things are made of (see the shader in the-landing-around-look.js).
export const KIND = { rock: 0, concrete: 1, plaster: 2, wood: 3, metal: 4, bark: 5, cloth: 6, copper: 7 };

// A share out of a look, 0 where the look doesn't name it.
function shareOf(value) {
  if (value === undefined) {
    return 0;
  }
  return value;
}

// Makes an empty heap. `detail` is how finely blocks are cut, 1 for most.
export function makeHeap(detail = 1) {
  const positions = [];
  const normals = [];
  const colours = [];
  const marks = [];
  const places = [];
  const indices = [];
  return {
    detail,
    positions,
    indices,
    // Adds a corner and returns its number. `look` is { colour, kind, moss,
    // sway, glow }; `normal` is worked out later where it is left out.
    corner(pointX, pointY, pointZ, look, across = 0, down = 0, normal = null) {
      positions.push(pointX, pointY, pointZ);
      if (normal === null) {
        normals.push(0, 0, 0);
      } else {
        normals.push(normal[0], normal[1], normal[2]);
      }
      let shade = 1;
      if (look.shade !== undefined) {
        shade = look.shade;
      }
      colours.push(Math.min(255, look.colour[0] * shade), Math.min(255, look.colour[1] * shade), Math.min(255, look.colour[2] * shade));
      marks.push(look.kind * 16, shareOf(look.moss) * 255, shareOf(look.sway) * 255, shareOf(look.glow) * 255);
      places.push(across, down);
      return positions.length / 3 - 1;
    },
    face(first, second, third) {
      indices.push(first, second, third);
    },
    count() {
      return positions.length / 3;
    },
    triangles() {
      return indices.length / 3;
    },
    // Ends the heap as a geometry. Corners without a normal get a smooth one.
    finish(THREE) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
      geometry.setIndex(indices);
      geometry.computeVertexNormals();
      const smooth = geometry.getAttribute("normal");
      for (let index = 0; index < smooth.count; index += 1) {
        const at = index * 3;
        if (normals[at] !== 0 || normals[at + 1] !== 0 || normals[at + 2] !== 0) {
          smooth.setXYZ(index, normals[at], normals[at + 1], normals[at + 2]);
        }
      }
      geometry.setAttribute("tint", new THREE.BufferAttribute(new Uint8Array(colours), 3, true));
      geometry.setAttribute("mark", new THREE.BufferAttribute(new Uint8Array(marks), 4, true));
      geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(places), 2));
      geometry.computeBoundingSphere();
      return geometry;
    },
  };
}

// Axes of their own for a thing: at(x, y, z) gives the place in the world, way()
// a direction. `turn` is about the upright line; z comes out of its front.
export function makeFrame(pointX, pointY, pointZ, turn = 0) {
  const cosine = Math.cos(turn);
  const sine = Math.sin(turn);
  return {
    turn,
    at(across, up, out) {
      return [pointX + across * cosine + out * sine, pointY + up, pointZ - across * sine + out * cosine];
    },
    way(across, up, out) {
      return [across * cosine + out * sine, up, -across * sine + out * cosine];
    },
    // Axes that stand in these ones.
    inner(across, up, out, moreTurn = 0) {
      const place = this.at(across, up, out);
      return makeFrame(place[0], place[1], place[2], turn + moreTurn);
    },
  };
}

// Bends a place by soft noise, the same for everything that meets there.
function bend(place, rough) {
  if (rough === 0) {
    return place;
  }
  const [pointX, pointY, pointZ] = place;
  return [
    pointX + (lumpAt(pointX * 1.1, pointY * 1.1, pointZ * 1.1, 3) - 0.5) * rough * 2,
    pointY + (lumpAt(pointZ * 1.1, pointX * 1.1, pointY * 1.1, 5) - 0.5) * rough * 1.4,
    pointZ + (lumpAt(pointY * 1.1, pointZ * 1.1, pointX * 1.1, 7) - 0.5) * rough * 2,
  ];
}

// A sheet of corners `placeAt(across, along)` for shares 0 to 1, joined to a
// grid. `lookAt` may be a look or a function of the shares that gives one.
export function addGrid(heap, columns, rows, placeAt, lookAt, picture = null) {
  const first = heap.count();
  for (let row = 0; row <= rows; row += 1) {
    for (let column = 0; column <= columns; column += 1) {
      const across = column / columns;
      const along = row / rows;
      let look = lookAt;
      if (typeof lookAt === "function") {
        look = lookAt(across, along);
      }
      const place = placeAt(across, along);
      let placeX = across;
      let placeY = along;
      if (picture !== null) {
        placeX = picture[0] + (picture[2] - picture[0]) * across;
        placeY = picture[1] + (picture[3] - picture[1]) * along;
      }
      heap.corner(place[0], place[1], place[2], look, placeX, placeY);
    }
  }
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const here = first + row * (columns + 1) + column;
      heap.face(here, here + 1, here + columns + 2);
      heap.face(here, here + columns + 2, here + columns + 1);
    }
  }
}

// The six sides of a block: which axis each looks along, and its own two.
const SIDES = [[[0, 0, 1], [1, 0, 0]], [[0, 0, -1], [-1, 0, 0]], [[1, 0, 0], [0, 0, -1]], [[-1, 0, 0], [0, 0, 1]], [[0, 1, 0], [1, 0, 0]], [[0, -1, 0], [1, 0, 0]]];

// A worn block in a frame, `from` and `to` its two far corners. `options`:
// { rough (how far it is bent, metres), cell (how finely it is cut), chip (how
// much of its corners is gone), sides (which of SIDES), lean (metres its top
// moves out) }.
export function addBlock(heap, frame, from, to, look, options = {}) {
  const { rough = 0.03, cell = 2.5, chip = 0.05, sides = [0, 1, 2, 3, 4, 5], taper = 0 } = options;
  const half = [(to[0] - from[0]) / 2, (to[1] - from[1]) / 2, (to[2] - from[2]) / 2];
  const middle = [(to[0] + from[0]) / 2, (to[1] + from[1]) / 2, (to[2] + from[2]) / 2];
  for (const side of sides) {
    const [out, right] = SIDES[side];
    let upward = [0, 1, 0];
    if (side === 4) {
      upward = [0, 0, -1];
    } else if (side === 5) {
      upward = [0, 0, 1];
    }
    const spanAcross = Math.abs(right[0]) * half[0] + Math.abs(right[2]) * half[2];
    const spanAlong = Math.abs(upward[1]) * half[1] + Math.abs(upward[2]) * half[2];
    const columns = Math.max(1, Math.min(24, Math.round(((spanAcross * 2) / cell) * heap.detail)));
    const rows = Math.max(1, Math.min(24, Math.round(((spanAlong * 2) / cell) * heap.detail)));
    addGrid(heap, columns, rows, (across, along) => {
      const shareX = across * 2 - 1;
      const shareY = along * 2 - 1;
      const place = [0, 0, 0];
      let atEdges = 0;
      for (let axis = 0; axis < 3; axis += 1) {
        const share = out[axis] + right[axis] * shareX + upward[axis] * shareY;
        if (Math.abs(share) > 0.999) {
          atEdges += 1;
        }
        place[axis] = share;
      }
      const world = frame.at(middle[0] + place[0] * half[0], middle[1] + place[1] * half[1], middle[2] + place[2] * half[2]);
      // Edges are worn by an uneven amount.
      let worn = 0;
      if (atEdges > 1) {
        worn = chip * (0.3 + 1.5 * lumpAt(world[0] * 2.1, world[1] * 2.1, world[2] * 2.1, 19));
      }
      const slim = 1 - taper * (place[1] * 0.5 + 0.5);
      const local = [0, 1, 2].map((axis) => {
        let reach = half[axis];
        if (axis !== 1) {
          reach *= slim;
        }
        return middle[axis] + place[axis] * Math.max(reach * 0.3, reach - worn);
      });
      return bend(frame.at(local[0], local[1], local[2]), rough);
    }, look);
  }
}

// A round thing: `profile` is [radius, height] from its foot up, round the
// upright line of the frame. Its ends are closed where the radius is 0.
export function addTurned(heap, frame, profile, sides, look, options = {}) {
  const { rough = 0, squash = 1, from = 0, to = Math.PI * 2, folds = 0 } = options;
  addGrid(heap, sides, profile.length - 1, (across, along) => {
    const row = profile[Math.round(along * (profile.length - 1))];
    const angle = from + (to - from) * across;
    let radius = row[0];
    if (rough > 0) {
      const wave = lumpAt(Math.cos(angle) * 2.1 + row[1] * 0.5, row[1] * 0.7, Math.sin(angle) * 2.1, 29, 3) - 0.5;
      radius *= 1 + wave * rough;
    }
    // Cloth that hangs in folds.
    radius *= 1 + folds * Math.sin(angle * 9 + row[1] * 0.7 + 1.3 * Math.sin(angle * 2));
    return frame.at(Math.sin(angle) * radius, row[1], Math.cos(angle) * radius * squash);
  }, look);
}

// A bent stem through `points` ([x, y, z, radius] each), with closed ends.
// `knots` is how knobbly it is, 0 to 1.
export function addStem(heap, points, sides, look, knots = 0.25) {
  const rings = points.length;
  // The bark runs along the stem: its picture goes round a thick one a whole
  // number of times, and is measured in metres the other way.
  let long = 0;
  let thick = 0;
  points.forEach((point, index) => {
    thick = Math.max(thick, point[3]);
    if (index > 0) {
      long += Math.hypot(point[0] - points[index - 1][0], point[1] - points[index - 1][1], point[2] - points[index - 1][2]);
    }
  });
  const shift = points[0][0] * 0.37 + points[0][2] * 0.21;
  let rounds = (thick * Math.PI * 2) / 3.1;
  if (rounds > 1) {
    rounds = Math.round(rounds);
  }
  const picture = [0, shift, rounds, shift + long];
  addGrid(heap, sides, rings + 1, (across, along) => {
    const ring = Math.round(along * (rings + 1));
    const here = Math.max(0, Math.min(rings - 1, ring - 1));
    const before = points[Math.max(0, here - 1)];
    const after = points[Math.min(rings - 1, here + 1)];
    let way = [after[0] - before[0], after[1] - before[1], after[2] - before[2]];
    const length = Math.max(0.0001, Math.hypot(way[0], way[1], way[2]));
    way = way.map((part) => { return part / length; });
    // Two ways across the stem.
    let first = [way[2], 0, -way[0]];
    let size = Math.hypot(first[0], first[2]);
    if (size < 0.15) {
      first = [1, 0, 0];
      size = Math.hypot(1 - way[0] * way[0], way[0] * way[1], way[0] * way[2]);
      first = [(1 - way[0] * way[0]) / size, (-way[0] * way[1]) / size, (-way[0] * way[2]) / size];
    } else {
      first = [first[0] / size, 0, first[2] / size];
    }
    const second = [way[1] * first[2] - way[2] * first[1], way[2] * first[0] - way[0] * first[2], way[0] * first[1] - way[1] * first[0]];
    const point = points[here];
    let radius = point[3];
    if (ring === 0 || ring === rings + 1) {
      radius = 0;
    }
    const angle = across * Math.PI * 2;
    const cosine = Math.cos(angle);
    const sine = Math.sin(angle);
    radius *= 1 + knots * (lumpAt(cosine * 1.7 + point[0], point[1] * 0.45, sine * 1.7 + point[2], 43, 2) - 0.5) * 1.6;
    return [0, 1, 2].map((axis) => { return point[axis] + (first[axis] * cosine + second[axis] * sine) * radius; });
  }, look, picture);
}

// Points of a soft curve through `points`, `steps` between each two.
export function curve(points, steps) {
  const rows = [];
  for (let index = 0; index < points.length - 1; index += 1) {
    const before = points[Math.max(0, index - 1)];
    const from = points[index];
    const to = points[index + 1];
    const after = points[Math.min(points.length - 1, index + 2)];
    for (let step = 0; step < steps; step += 1) {
      const share = step / steps;
      const square = share * share;
      const cube = square * share;
      rows.push(from.map((value, part) => {
        return 0.5 * (2 * value + (to[part] - before[part]) * share + (2 * before[part] - 5 * value + 4 * to[part] - after[part]) * square + (3 * value - before[part] - 3 * to[part] + after[part]) * cube);
      }));
    }
  }
  rows.push(points[points.length - 1].slice());
  return rows;
}

// A boulder: a round body whose faces are worn flat here and there, with beds in
// it. `size` is its half width, height and depth; `blocky` is how square it is, 0
// for a ball to 1.
export function addBoulder(heap, place, size, detail, seed, look, turn = 0, blocky = 0.3) {
  const frame = makeFrame(place[0], place[1], place[2], turn);
  const least = Math.min(size[0], size[1], size[2]);
  // Coarser where the whole heap is: at medium and low.
  const rings = Math.min(detail, Math.max(5, Math.round(detail * (0.6 + 0.4 * heap.detail))));
  addGrid(heap, rings * 2, rings, (across, along) => {
    const angle = across * Math.PI * 2;
    const tilt = (along - 0.5) * Math.PI;
    const wayX = Math.cos(tilt) * Math.sin(angle);
    const wayY = Math.sin(tilt);
    const wayZ = Math.cos(tilt) * Math.cos(angle);
    // Between a ball and a block, so that it has shoulders.
    const most = Math.max(Math.abs(wayX), Math.abs(wayY) * 1.05, Math.abs(wayZ));
    const square = 1 + blocky * (1 / most - 1);
    const sideX = wayX * size[0] * square;
    const sideY = wayY * size[1] * square;
    const sideZ = wayZ * size[2] * square;
    const broad = lumpAt(sideX * (1.1 / least), sideY * (1.1 / least), sideZ * (1.1 / least), seed, 3) - 0.5;
    const bed = Math.abs(((sideY / least) * 1.7 + broad * 2.2 + 8) % 1 - 0.5);
    const reach = 1 + broad * 0.62 - 0.1 * smoothStep(0.14, 0, bed);
    return frame.at(sideX * reach, sideY * reach, sideZ * reach);
  }, look);
}

// A card for leaves: a square of a picture. `middle` is its place, `right` and
// `up` half of its sides, `cell` [left, top, right, bottom] on the picture. Its
// light comes from `normal`.
export function addCard(heap, middle, right, up, cell, look, normal, swayFoot = 1) {
  const foot = { ...look, sway: shareOf(look.sway) * swayFoot };
  const rows = [[-1, -1, cell[0], cell[3], foot], [1, -1, cell[2], cell[3], foot], [1, 1, cell[2], cell[1], look], [-1, 1, cell[0], cell[1], look]];
  const numbers = rows.map(([across, along, placeX, placeY, tint]) => {
    return heap.corner(middle[0] + right[0] * across + up[0] * along, middle[1] + right[1] * across + up[1] * along, middle[2] + right[2] * across + up[2] * along, tint, placeX, placeY, normal);
  });
  heap.face(numbers[0], numbers[1], numbers[2]);
  heap.face(numbers[0], numbers[2], numbers[3]);
}

// A wall with a round arch in it, as thick as `deep`, standing in a frame with
// the arch's middle at x 0 and its foot at y 0. `options`: { half (half the
// opening), spring (how high the round part begins), wide (half the wall), tall,
// steps, look, rimLook }.
export function addArch(heap, frame, options) {
  const { half, spring, wide, tall, deep, steps = 10, look, rimLook = look, rise = half, rough = 0.02 } = options;
  const line = [[-half, 0], [-half, spring]];
  for (let step = 1; step < steps; step += 1) {
    const angle = Math.PI * (1 - step / steps);
    line.push([Math.cos(angle) * half, spring + Math.sin(angle) * rise]);
  }
  line.push([half, spring], [half, 0]);
  // The wall's outline, a point for each of the arch's.
  const outer = line.map((point, index) => {
    if (index === 0) {
      return [-wide, 0];
    }
    if (index === line.length - 1) {
      return [wide, 0];
    }
    const share = (index - 1) / (line.length - 3);
    if (share < 0.25) {
      return [-wide, spring + (tall - spring) * share * 4];
    }
    if (share > 0.75) {
      return [wide, spring + (tall - spring) * (1 - share) * 4];
    }
    return [-wide + (share - 0.25) * 2 * wide * 2, tall];
  });
  for (const side of [1, -1]) {
    addGrid(heap, line.length - 1, 1, (across, along) => {
      let place = Math.round(across * (line.length - 1));
      if (side === -1) {
        place = line.length - 1 - place;
      }
      let point = line[place];
      if (along > 0.5) {
        point = outer[place];
      }
      return bend(frame.at(point[0], point[1], (side * deep) / 2), rough);
    }, look);
  }
  // The inside of the arch, and the wall's own outer edge.
  addGrid(heap, line.length - 1, 1, (across, along) => {
    const point = line[Math.round(across * (line.length - 1))];
    return bend(frame.at(point[0], point[1], (along - 0.5) * deep), rough);
  }, rimLook);
  addGrid(heap, outer.length - 1, 1, (across, along) => {
    const point = outer[Math.round(across * (outer.length - 1))];
    return bend(frame.at(point[0], point[1], (0.5 - along) * deep), rough);
  }, look);
}

// A cloth or a rail between two places: an upright sheet of a picture, as many
// times side by side as fits `size` metres.
export function addUprightSheet(heap, from, to, low, high, cell, size, look) {
  const long = Math.hypot(to[0] - from[0], to[2] - from[2]);
  const count = Math.max(1, Math.round(long / size));
  for (let part = 0; part < count; part += 1) {
    addGrid(heap, 1, 1, (across, along) => {
      const share = (part + across) / count;
      return [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share + low + (high - low) * along, from[2] + (to[2] - from[2]) * share];
    }, look, [cell[0], cell[3], cell[2], cell[1]]);
  }
}

// A colour made lighter or darker by chance.
export function vary(colour, random, amount) {
  const share = 1 + (random() - 0.5) * 2 * amount;
  return colour.map((part) => { return Math.min(255, part * share); });
}

export { fractalNoise, smoothStep };

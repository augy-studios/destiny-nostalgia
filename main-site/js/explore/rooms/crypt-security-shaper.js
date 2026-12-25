// Explore, Restricted: puts shapes together for the outside of the lab, and
// works out once, while building, how much light reaches every corner of them.
// Every shape says what it is made of (SURFACES in crypt-security-shades.js),
// its colour, and where its plates run, in metres.
import { LAMP, SUN, SURFACES } from "./crypt-security-shades.js";

// The light is looked up from a little in front of a surface, in metres.
const LIFT = 0.12;
// Which ways the sky is felt for, to darken corners: across, up, deep.
const FEELERS = [[0, 1, 0], [0.8, 0.6, 0], [-0.8, 0.6, 0], [0, 0.6, 0.8], [0, 0.6, -0.8]];
const FEELER_LONG = 14;
const CORNERS_BEFORE_REST = 24000;

// A row of numbers from 0 to 1 that is the same on every visit.
export function makeRandom(seed) {
  let state = seed;
  return function random() {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

// One fixed number from 0 to 1 for a whole-numbered place.
function hashAt(x, z) {
  let mixed = Math.imul(x, 374761393) + Math.imul(z, 668265263);
  mixed = Math.imul(mixed ^ (mixed >>> 13), 1274126177);
  return ((mixed ^ (mixed >>> 16)) >>> 0) / 4294967296;
}

// Smooth hills and hollows from 0 to 1.
export function noiseAt(x, z) {
  const cellX = Math.floor(x);
  const cellZ = Math.floor(z);
  const partX = x - cellX;
  const partZ = z - cellZ;
  const easeX = partX * partX * (3 - 2 * partX);
  const easeZ = partZ * partZ * (3 - 2 * partZ);
  const near = hashAt(cellX, cellZ) * (1 - easeX) + hashAt(cellX + 1, cellZ) * easeX;
  const far = hashAt(cellX, cellZ + 1) * (1 - easeX) + hashAt(cellX + 1, cellZ + 1) * easeX;
  return near * (1 - easeZ) + far * easeZ;
}

// From 0 at `from` to 1 at `to`, without corners.
export function rise(from, to, value) {
  const share = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return share * share * (3 - 2 * share);
}

function minus(first, second) {
  return [first[0] - second[0], first[1] - second[1], first[2] - second[2]];
}

function crossOf(first, second) {
  return [first[1] * second[2] - first[2] * second[1], first[2] * second[0] - first[0] * second[2], first[0] * second[1] - first[1] * second[0]];
}

function dotOf(first, second) {
  return first[0] * second[0] + first[1] * second[1] + first[2] * second[2];
}

export function unitOf(way) {
  const long = Math.max(0.000001, Math.hypot(way[0], way[1], way[2]));
  return [way[0] / long, way[1] / long, way[2] / long];
}

// The place a share of the way from one to another.
export function between(first, second, share) {
  return [first[0] + (second[0] - first[0]) * share, first[1] + (second[1] - first[1]) * share, first[2] + (second[2] - first[2]) * share];
}

// The part of a flat piece that lies behind a plane [x, y, z, far].
function clipPiece(piece, plane) {
  const left = [];
  piece.forEach((place, index) => {
    const next = piece[(index + 1) % piece.length];
    const here = dotOf(place, plane) - plane[3];
    const there = dotOf(next, plane) - plane[3];
    if (here <= 0) {
      left.push(place);
    }
    if ((here < 0 && there > 0) || (here > 0 && there < 0)) {
      left.push(between(place, next, here / (here - there)));
    }
  });
  return left;
}

// Whether a straight line meets a solid block within `long` metres. The block
// is { middle, reach, planes }: the space behind all of its planes.
function isBlockedBy(block, from, way, long) {
  const toMiddle = minus(block.middle, from);
  const along = dotOf(toMiddle, way);
  const aside = dotOf(toMiddle, toMiddle) - along * along;
  if (along < -block.reach || along > long + block.reach || aside > block.reach * block.reach) {
    return false;
  }
  let enters = 0;
  let leaves = long;
  for (const plane of block.planes) {
    const speed = plane[0] * way[0] + plane[1] * way[1] + plane[2] * way[2];
    const gap = plane[3] - (plane[0] * from[0] + plane[1] * from[1] + plane[2] * from[2]);
    if (Math.abs(speed) < 0.000001) {
      if (gap < 0) {
        return false;
      }
    } else if (speed > 0) {
      leaves = Math.min(leaves, gap / speed);
    } else {
      enters = Math.max(enters, gap / speed);
    }
    if (enters >= leaves) {
      return false;
    }
  }
  return true;
}

// Gathers triangles. `blocks` is the list of solid things that throw shadows;
// several shapers can share one.
export function createShaper(THREE, blocks) {
  const places = [];
  const normals = [];
  const tints = [];
  const traits = [];
  let surface = SURFACES.snow;
  let tint = [1, 1, 1];
  let glow = 0;

  // One corner of a triangle.
  function corner(place, normal, along, high) {
    places.push(place[0], place[1], place[2]);
    normals.push(normal[0], normal[1], normal[2]);
    tints.push(tint[0], tint[1], tint[2]);
    traits.push(surface, glow, along, high);
  }

  // What the next shapes are made of.
  function use(name, colour, brightness = 0) {
    surface = SURFACES[name];
    tint = colour;
    glow = brightness;
  }

  // A triangle; `sheet` holds [along, high] for each corner. With `outward` it
  // is turned over when it would face the other way.
  function triangle(corners, sheet = [[0, 0], [1, 0], [0, 1]], outward = null, normalOf = null) {
    let normal = unitOf(crossOf(minus(corners[1], corners[0]), minus(corners[2], corners[0])));
    let order = [0, 1, 2];
    if (outward !== null && dotOf(normal, outward) < 0) {
      normal = [-normal[0], -normal[1], -normal[2]];
      order = [0, 2, 1];
    }
    for (const index of order) {
      let own = normal;
      if (normalOf !== null) {
        own = normalOf(corners[index], normal);
      }
      corner(corners[index], own, sheet[index][0], sheet[index][1]);
    }
  }

  // A flat piece with four corners, whose plates start at [along, high]. It is
  // laid in smaller pieces of about `step` metres, so that shadows fall on it.
  function quad(first, second, third, fourth, start = [0, 0], outward = null, step = 100) {
    const wide = Math.max(Math.hypot(...minus(second, first)), Math.hypot(...minus(third, fourth)));
    const tall = Math.max(Math.hypot(...minus(fourth, first)), Math.hypot(...minus(third, second)));
    const columns = Math.max(1, Math.round(wide / step));
    const rows = Math.max(1, Math.round(tall / step));
    // The corner at a share along and a share up.
    function spotAt(column, row) {
      return between(between(first, second, column / columns), between(fourth, third, column / columns), row / rows);
    }
    function sheetAt(column, row) {
      return [start[0] + (wide * column) / columns, start[1] + (tall * row) / rows];
    }
    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        const spots = [[column, row], [column + 1, row], [column + 1, row + 1], [column, row + 1]];
        for (const three of [[0, 1, 2], [0, 2, 3]]) {
          triangle(three.map((index) => { return spotAt(...spots[index]); }), three.map((index) => { return sheetAt(...spots[index]); }), outward);
        }
      }
    }
  }

  // A net of rows of { at, sheet } that faces `outwardOf(place)`; the places of
  // a row may lie in any curve. `isKept(row, column)` leaves holes in it.
  function net(rows, outwardOf, { isKept = null, normalOf = null } = {}) {
    for (let row = 0; row < rows.length - 1; row += 1) {
      for (let column = 0; column < rows[row].length - 1; column += 1) {
        if (isKept === null || isKept(row, column)) {
          const spots = [rows[row][column], rows[row][column + 1], rows[row + 1][column + 1], rows[row + 1][column]];
          const outward = outwardOf(spots[0].at);
          for (const three of [[0, 1, 2], [0, 2, 3]]) {
            triangle(three.map((index) => { return spots[index].at; }), three.map((index) => { return spots[index].sheet; }), outward, normalOf);
          }
        }
      }
    }
  }

  // A block that can be turned, and can be narrower at its top. `at` is the
  // middle of its foot; `size` is [across, up, deep]; `top` the share left.
  function block(at, size, turn = 0, top = [1, 1], step = 100) {
    const cosine = Math.cos(turn);
    const sine = Math.sin(turn);
    function cornerAt(sideX, sideZ, isTop) {
      let share = [1, 1];
      if (isTop) {
        share = top;
      }
      const x = (sideX * size[0] * share[0]) / 2;
      const z = (sideZ * size[2] * share[1]) / 2;
      return [at[0] + x * cosine + z * sine, at[1] + size[1] * Number(isTop), at[2] - x * sine + z * cosine];
    }
    const ring = [[-1, 1], [1, 1], [1, -1], [-1, -1]];
    const low = ring.map(([x, z]) => { return cornerAt(x, z, false); });
    const high = ring.map(([x, z]) => { return cornerAt(x, z, true); });
    const start = [at[0] * 1.7 + at[2] * 0.6, at[1]];
    for (let side = 0; side < 4; side += 1) {
      const next = (side + 1) % 4;
      quad(low[side], low[next], high[next], high[side], start, null, step);
    }
    quad(high[0], high[1], high[2], high[3], start, null, step);
    quad(low[3], low[2], low[1], low[0], start, null, step);
  }

  // A round wall: `profile` is a list of [radius, height], from the foot up on
  // the outside. It can go only part of the way round.
  function lathe(at, profile, segments, from = 0, whole = Math.PI * 2) {
    let run = 0;
    for (let row = 0; row < profile.length - 1; row += 1) {
      const [lowReach, lowHeight] = profile[row];
      const [highReach, highHeight] = profile[row + 1];
      const widest = Math.max(lowReach, highReach);
      for (let side = 0; side < segments; side += 1) {
        const first = from + (whole * side) / segments;
        const second = from + (whole * (side + 1)) / segments;
        // Round on the way round, with an edge between two bands.
        const slope = unitOf([highHeight - lowHeight, lowReach - highReach, 0]);
        const [[lowFirst, lowSecond], [highFirst, highSecond]] = [[lowReach, lowHeight], [highReach, highHeight]].map(([reach, height]) => {
          return [first, second].map((angle) => {
            return { at: [at[0] + Math.sin(angle) * reach, at[1] + height, at[2] + Math.cos(angle) * reach], normal: [Math.sin(angle) * slope[0], slope[1], Math.cos(angle) * slope[0]], sheet: [angle * widest, run + height - lowHeight] };
          });
        });
        for (const spot of [lowFirst, lowSecond, highSecond, lowFirst, highSecond, highFirst]) {
          corner(spot.at, spot.normal, spot.sheet[0], spot.sheet[1]);
        }
      }
      run += Math.hypot(highReach - lowReach, highHeight - lowHeight);
    }
  }

  // A round bar through some places, thinner towards its end when `last` says so.
  function tube(path, radius, sides = 6, last = radius) {
    const rings = path.map((place, index) => {
      const before = path[Math.max(0, index - 1)];
      const after = path[Math.min(path.length - 1, index + 1)];
      const way = unitOf(minus(after, before));
      let helper = [0, 1, 0];
      if (Math.abs(way[1]) > 0.9) {
        helper = [1, 0, 0];
      }
      const right = unitOf(crossOf(helper, way));
      const up = crossOf(way, right);
      const reach = radius + ((last - radius) * index) / (path.length - 1);
      return Array.from({ length: sides + 1 }, (unused, side) => {
        const angle = (side / sides) * Math.PI * 2;
        return [0, 1, 2].map((axis) => {
          return place[axis] + (right[axis] * Math.cos(angle) + up[axis] * Math.sin(angle)) * reach;
        });
      });
    });
    for (let index = 0; index < rings.length - 1; index += 1) {
      for (let side = 0; side < sides; side += 1) {
        quad(rings[index][side], rings[index][side + 1], rings[index + 1][side + 1], rings[index + 1][side], [side * radius, index * 2]);
      }
    }
    for (let side = 1; side < sides - 1; side += 1) {
      triangle([rings[0][0], rings[0][side + 1], rings[0][side]]);
      triangle([rings[rings.length - 1][0], rings[rings.length - 1][side], rings[rings.length - 1][side + 1]]);
    }
  }

  // Remembers a solid thing for the shadows only.
  function solid(planes, middle, reach) {
    blocks.push({ planes, middle, reach });
  }

  // The same for a standing box: middle of its foot, size and turn.
  function solidBox(at, size, turn = 0) {
    const cosine = Math.cos(turn);
    const sine = Math.sin(turn);
    const middle = [at[0], at[1] + size[1] / 2, at[2]];
    const planes = [];
    for (const [way, half] of [[[cosine, 0, -sine], size[0] / 2], [[0, 1, 0], size[1] / 2], [[sine, 0, cosine], size[2] / 2]]) {
      planes.push([...way, dotOf(way, middle) + half], [-way[0], -way[1], -way[2], -dotOf(way, middle) + half]);
    }
    solid(planes, middle, Math.hypot(...size) / 2);
  }

  // A broken lump of ice or stone: what is left between flat cuts at random.
  // `size` is [across, up, deep] from middle to edge, `lean` tips its top over
  // along x and z, and `cuts` says how many faces it has at most. With `square`
  // it starts as a block with six sides, whose corners the cuts take off.
  function lump(random, at, size, { cuts = 16, turn = 0, lean = [0, 0], step = 4, isSolid = true, square = 0 } = {}) {
    const cosine = Math.cos(turn);
    const sine = Math.sin(turn);
    // Puts a place of the round lump where it belongs.
    function placed([x, y, z]) {
      const wideX = x * size[0];
      const tall = y * size[1];
      const wideZ = z * size[2];
      return [at[0] + wideX * cosine + wideZ * sine + lean[0] * tall, at[1] + tall, at[2] - wideX * sine + wideZ * cosine + lean[1] * tall];
    }
    const cutPlanes = [];
    if (square > 0) {
      for (const side of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
        const way = unitOf(side.map((value) => { return value + (random() - 0.5) * 0.42; }));
        cutPlanes.push([...way, square * (0.84 + random() * 0.3)]);
      }
    }
    for (let index = 0; index < cuts; index += 1) {
      // Spread evenly over a ball, then knocked out of place.
      const height = 1 - (2 * (index + 0.5)) / cuts;
      const angle = index * 2.39996 + random() * 0.9;
      const flat = Math.sqrt(1 - height * height);
      const way = unitOf([Math.cos(angle) * flat + (random() - 0.5) * 0.9, height + (random() - 0.5) * 0.9, Math.sin(angle) * flat + (random() - 0.5) * 0.9]);
      let far = 0.5 + random() * 0.5;
      if (square > 0) {
        far = 0.72 + random() * 0.36;
      }
      cutPlanes.push([...way, far]);
    }
    const middle = placed([0, 0, 0]);
    const worldPlanes = [];
    let swell = Math.min(...size) * 0.07;
    if (square > 0) {
      swell *= 0.6;
    }
    for (const plane of cutPlanes) {
      let helper = [0, 1, 0];
      if (Math.abs(plane[1]) > 0.9) {
        helper = [1, 0, 0];
      }
      const right = unitOf(crossOf(helper, plane));
      const up = crossOf(plane, right);
      let piece = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([across, high]) => {
        return [0, 1, 2].map((axis) => { return plane[axis] * plane[3] + (right[axis] * across + up[axis] * high) * 3; });
      });
      for (const other of cutPlanes) {
        if (other !== plane && piece.length > 2) {
          piece = clipPiece(piece, other);
        }
      }
      if (piece.length > 2) {
        const rim = piece.map(placed);
        let heart = [0, 0, 0];
        for (const place of rim) {
          heart = [heart[0] + place[0] / rim.length, heart[1] + place[1] / rim.length, heart[2] + place[2] / rim.length];
        }
        let face = unitOf(crossOf(minus(rim[1], rim[0]), minus(rim[2], rim[0])));
        if (dotOf(face, minus(heart, middle)) < 0) {
          face = [-face[0], -face[1], -face[2]];
        }
        // A little less than the dented face, which would else shade itself.
        worldPlanes.push([...face, dotOf(face, heart) - swell * 1.3]);
        rim.forEach((place, index) => {
          facet([heart, place, rim[(index + 1) % rim.length]], { face, middle, swell, step });
        });
      }
    }
    if (isSolid) {
      solid(worldPlanes, middle, Math.hypot(...size) * (1 + Math.hypot(...lean)));
    }
  }

  // One wedge of a lump's face, from its heart to one edge, split up and dented
  // so that no edge is ruled. Its sheet holds how far the edge is, in metres,
  // and the way the whole face looks, packed into one number; its normals turn
  // outwards along the edge, where the ice is worn round.
  function facet(corners, { face, middle, swell, step }) {
    const longest = Math.max(Math.hypot(...minus(corners[1], corners[0])), Math.hypot(...minus(corners[2], corners[1])));
    const count = Math.max(1, Math.min(6, Math.round(longest / step)));
    const code = Math.round((face[0] * 0.5 + 0.5) * 255) + Math.round((face[1] * 0.5 + 0.5) * 255) * 256 + Number(face[2] < 0) * 65536;
    const edge = unitOf(minus(corners[2], corners[1]));
    const inwards = minus(corners[0], corners[1]);
    const deep = Math.sqrt(Math.max(0, dotOf(inwards, inwards) - dotOf(inwards, edge) ** 2));
    // The dents depend on the place only, so that neighbours stay joined.
    function dented(row, column) {
      const place = between(between(corners[0], corners[1], row / count), between(corners[0], corners[2], row / count), column / Math.max(1, row));
      const scale = 0.32 / Math.max(0.3, swell);
      const push = [
        noiseAt(place[1] * scale + 9, place[2] * scale + place[0] * scale * 0.4) - 0.5,
        noiseAt(place[0] * scale + 31, place[2] * scale - place[1] * scale * 0.3) - 0.5,
        noiseAt(place[0] * scale + place[1] * scale * 0.5, place[2] * scale + 57) - 0.5,
      ];
      const outward = unitOf(minus(place, middle));
      const share = row / count;
      return {
        at: [place[0] + push[0] * swell * 2, place[1] + push[1] * swell * 2, place[2] + push[2] * swell * 2],
        normal: unitOf([face[0] + outward[0] * share * 1.1, face[1] + outward[1] * share * 1.1, face[2] + outward[2] * share * 1.1]),
        sheet: [deep * (1 - share), code],
      };
    }
    // One small triangle, with the normals and sheets of its own corners.
    function piece(spots) {
      const own = new Map(spots.map((spot) => { return [spot.at, spot.normal]; }));
      triangle(spots.map((spot) => { return spot.at; }), spots.map((spot) => { return spot.sheet; }), face, (place) => { return own.get(place); });
    }
    for (let row = 0; row < count; row += 1) {
      for (let column = 0; column <= row; column += 1) {
        piece([dented(row, column), dented(row + 1, column), dented(row + 1, column + 1)]);
        if (column < row) {
          piece([dented(row, column), dented(row + 1, column + 1), dented(row, column + 1)]);
        }
      }
    }
  }

  // Whether something solid stands in the way.
  function isShaded(from, way, long) {
    for (const thing of blocks) {
      if (isBlockedBy(thing, from, way, long)) {
        return true;
      }
    }
    return false;
  }

  // How much of the sun, the porch lamp and the sky a corner gets, from 0 to 1.
  function lightAt(place, normal, isFar) {
    if (isFar) {
      return [1, 0, 1];
    }
    const from = [place[0] + normal[0] * LIFT, place[1] + normal[1] * LIFT, place[2] + normal[2] * LIFT];
    let sun = 0;
    if (dotOf(normal, SUN) > -0.25 && !isShaded(from, SUN, 160)) {
      sun = 1;
    }
    let lamp = 0;
    const toLamp = minus(LAMP, from);
    const away = Math.hypot(...toLamp);
    if (away < 75 && !isShaded(from, unitOf(toLamp), away - 0.5)) {
      lamp = 1;
    }
    let sky = 0;
    for (const feeler of FEELERS) {
      const way = unitOf([feeler[0] + normal[0] * 0.8, feeler[1] + normal[1] * 0.8, feeler[2] + normal[2] * 0.8]);
      if (!isShaded(from, way, FEELER_LONG)) {
        sky += 1 / FEELERS.length;
      }
    }
    return [sun, lamp, sky];
  }

  // The finished geometry of everything gathered so far, with its light worked
  // out. `rest` lets the page breathe.
  async function gather(rest) {
    const lights = new Uint8Array(places.length);
    const known = new Map();
    for (let index = 0; index < places.length; index += 3) {
      const place = [places[index], places[index + 1], places[index + 2]];
      const normal = [normals[index], normals[index + 1], normals[index + 2]];
      const key = `${place.map((value) => { return Math.round(value * 12); }).join()}:${normal.map((value) => { return Math.round(value * 3); }).join()}`;
      let light = known.get(key);
      if (light === undefined) {
        light = lightAt(place, normal, Math.hypot(place[0], place[2] + 40) > 130);
        known.set(key, light);
      }
      lights[index] = Math.round(light[0] * 255);
      lights[index + 1] = Math.round(light[1] * 255);
      lights[index + 2] = Math.round(light[2] * 255);
      if (index % (CORNERS_BEFORE_REST * 3) === 0) {
        await rest();
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(places), 3));
    geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(normals), 3));
    geometry.setAttribute("tint", new THREE.BufferAttribute(new Float32Array(tints), 3));
    geometry.setAttribute("trait", new THREE.BufferAttribute(new Float32Array(traits), 4));
    geometry.setAttribute("light", new THREE.BufferAttribute(lights, 3, true));
    return geometry;
  }

  return { use, triangle, quad, net, block, lathe, tube, lump, solid, solidBox, gather };
}

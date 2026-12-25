// Explore: the tools the Valley, in Eternity, is built with. A heap gathers the
// corners and triangles of everything of stone, sorted into sectors round the
// middle so that what is behind you isn't drawn. When all of it stands, a map of
// how high things reach (makeTops) says for every corner how much of the sky it
// sees and whether the star's light gets to it, once and for all.
//
// Each corner carries, besides its place and the way it faces:
//   paint   a colour (0 to 1) and how much of it there is: a stain on rock, or
//           the whole colour of cut stone and gold
//   shade   how deep in a crack it lies, the light, what it is made of (KINDS)
//           and how worn it is, each 0 to 1

import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";
import { LIGHT_WAY, MIDDLE } from "./valley-eternity-around-plan.js";

// What a thing is made of, as the stone's shader reads it.
// Worn rock is rock whose sides run softly into each other.
export const KINDS = { rock: 0, wornRock: 0.06, marble: 0.2, gold: 0.4, floor: 0.6, glow: 0.8, sand: 1 };

const SECTORS = 10;
// The height that stands for nothing at all, far under everything.
export const NOTHING = -60;
const PAINT_NONE = [0, 0, 0, 0];

/* ------------------------------------------------------------------ */
/* The heap                                                             */
/* ------------------------------------------------------------------ */

// Makes an empty heap; the higher `coarseness`, the fewer corners blocks get, and
// `sectorCount` says into how many meshes it is split. add(place, facing, paint, crack,
// kind, wear) puts a corner in the sector chosen last with choose(x, z) and gives its
// number; triangle() joins three of them.
export function makeHeap(coarseness = 1, sectorCount = SECTORS) {
  const sectors = [];
  for (let index = 0; index < sectorCount; index += 1) {
    sectors.push({ places: [], facings: [], paints: [], shades: [], indices: [], isCast: [] });
  }
  let current = sectors[0];
  let doesCast = true;
  return {
    sectors,
    coarseness,
    choose(pointX, pointZ) {
      const angle = Math.atan2(pointX - MIDDLE[0], pointZ - MIDDLE[1]) / (Math.PI * 2) + 1;
      current = sectors[Math.floor(angle * sectorCount) % sectorCount];
    },
    // Whether what comes next throws shade and can be stood on.
    setCasting(flag) {
      doesCast = flag;
    },
    add(place, facing, paint, crack, kind, wear) {
      let shown = paint;
      if (paint === null) {
        shown = PAINT_NONE;
      }
      current.places.push(place[0], place[1], place[2]);
      current.facings.push(facing[0], facing[1], facing[2]);
      current.paints.push(shown[0], shown[1], shown[2], shown[3]);
      current.shades.push(crack, 1, kind, wear);
      return current.places.length / 3 - 1;
    },
    triangle(first, second, third) {
      current.indices.push(first, second, third);
      current.isCast.push(doesCast);
    },
  };
}

// Turns a heap into meshes with one material, and empties it.
export function buildHeap(THREE, heap, material) {
  const meshes = [];
  heap.sectors.forEach((sector, number) => {
    if (sector.indices.length === 0) {
      return;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(sector.places), 3));
    geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(sector.facings), 3));
    geometry.setAttribute("paint", new THREE.BufferAttribute(asBytes(sector.paints), 4, true));
    geometry.setAttribute("shade", new THREE.BufferAttribute(asBytes(sector.shades), 4, true));
    geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(sector.indices), 1));
    geometry.computeBoundingSphere();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = "around-stone-" + number;
    meshes.push(mesh);
  });
  heap.sectors.length = 0;
  return meshes;
}

// Numbers from 0 to 1 as bytes.
function asBytes(values) {
  const bytes = new Uint8Array(values.length);
  for (let index = 0; index < values.length; index += 1) {
    bytes[index] = Math.round(Math.min(1, Math.max(0, values[index])) * 255);
  }
  return bytes;
}

/* ------------------------------------------------------------------ */
/* Rocks                                                                */
/* ------------------------------------------------------------------ */

const balls = new Map();

// A ball of triangles, each side cut in two `detail` times: { places, triangles }.
function ballOf(detail) {
  if (balls.has(detail)) {
    return balls.get(detail);
  }
  const golden = (1 + Math.sqrt(5)) / 2;
  const places = [[-1, golden, 0], [1, golden, 0], [-1, -golden, 0], [1, -golden, 0], [0, -1, golden], [0, 1, golden], [0, -1, -golden], [0, 1, -golden], [golden, 0, -1], [golden, 0, 1], [-golden, 0, -1], [-golden, 0, 1]].map(toLengthOne);
  let triangles = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  for (let step = 0; step < detail; step += 1) {
    const middles = new Map();
    const between = (first, second) => {
      const key = Math.min(first, second) * 100000 + Math.max(first, second);
      if (!middles.has(key)) {
        const from = places[first];
        const to = places[second];
        middles.set(key, places.length);
        places.push(toLengthOne([from[0] + to[0], from[1] + to[1], from[2] + to[2]]));
      }
      return middles.get(key);
    };
    const smaller = [];
    for (const [first, second, third] of triangles) {
      const one = between(first, second);
      const two = between(second, third);
      const three = between(third, first);
      smaller.push([first, one, three], [second, two, one], [third, three, two], [one, two, three]);
    }
    triangles = smaller;
  }
  const ball = { places, triangles };
  balls.set(detail, ball);
  return ball;
}

// A way (three numbers) made one long.
export function toLengthOne(way) {
  const long = Math.max(0.000001, Math.hypot(way[0], way[1], way[2]));
  return [way[0] / long, way[1] / long, way[2] / long];
}

// Lets the page breathe easier: the balls are only needed while building.
export function forgetBalls() {
  balls.clear();
}

// Turns a way by `lean` ([about z, about x]) and then by `turn` about the upright.
function turnWay(way, lean, turn) {
  const [leanSide, leanFront] = lean;
  let across = way[0] * Math.cos(leanSide) + way[1] * Math.sin(leanSide);
  const upright = -way[0] * Math.sin(leanSide) + way[1] * Math.cos(leanSide);
  const up = upright * Math.cos(leanFront) - way[2] * Math.sin(leanFront);
  const deep = upright * Math.sin(leanFront) + way[2] * Math.cos(leanFront);
  const wayX = across * Math.cos(turn) + deep * Math.sin(turn);
  across = -across * Math.sin(turn) + deep * Math.cos(turn);
  return [wayX, up, across];
}

// Moves a way that nearly points at the edge between the two foremost faces until it
// does. A way with no edge close by stays as it is.
function moveToEdge(way, faces, reach) {
  let first = null;
  let next = null;
  let firstShare = 0;
  let nextShare = 0;
  for (const face of faces) {
    const share = (face[0] * way[0] + face[1] * way[1] + face[2] * way[2]) / face[3];
    if (share > firstShare) {
      next = first;
      nextShare = firstShare;
      first = face;
      firstShare = share;
    } else if (share > nextShare) {
      next = face;
      nextShare = share;
    }
  }
  if (next === null) {
    return way;
  }
  const slope = [0, 1, 2].map((axis) => { return first[axis] / first[3] - next[axis] / next[3]; });
  const long = Math.hypot(slope[0], slope[1], slope[2]);
  const off = firstShare - nextShare;
  if (long < 0.05 || off / long > reach) {
    return way;
  }
  const move = off / (long * long);
  return toLengthOne([way[0] - slope[0] * move, way[1] - slope[1] * move, way[2] - slope[2] * move]);
}

// Adds one broken rock: a ball cut flat by planes, so that it has faces, edges and
// a top like a real one, no two alike. `rock`: { at: [x, y, z], size: [half width,
// half height, half depth], turn, lean: [side, front], detail (2 to 5), planes (how
// many random cuts), cuts (rows of [x, y, z, how far out] of its own), edge (how
// sharp, 8 to 40), rough, paint, paintAt(place) }.
export function addRock(heap, random, rock) {
  const { at, size, detail, turn = 0, lean = [0, 0], planes = 13, cuts = [], edge = 22, rough = 0.05, paint = null, paintAt = null, kind = KINDS.rock } = rock;
  const ball = ballOf(detail);
  const faces = cuts.map((cut) => {
    return [...toLengthOne(cut), cut[3]];
  });
  for (let index = 0; index < planes; index += 1) {
    // Spread evenly round, then shifted, so that no side is left out.
    const upright = 1 - (2 * (index + 0.5)) / planes;
    const angle = index * 2.39996 + random() * 1.3;
    const flat = Math.sqrt(1 - upright * upright);
    faces.push([...toLengthOne([Math.cos(angle) * flat + (random() - 0.5) * 0.5, upright + (random() - 0.5) * 0.4, Math.sin(angle) * flat + (random() - 0.5) * 0.5]), 0.72 + random() * 0.26]);
  }
  const shift = random() * 400;
  heap.choose(at[0], at[2]);
  const numbers = [];
  // Corners closer than this to an edge between two faces move onto it, so that even
  // a rock of few triangles has sharp edges.
  const reach = 0.62 / Math.pow(2, detail);
  for (const ballWay of ball.places) {
    const way = moveToEdge(ballWay, faces, reach);
    let total = 0;
    const facing = [0, 0, 0];
    let nearest = 9;
    let second = 9;
    for (const face of faces) {
      const towards = face[0] * way[0] + face[1] * way[1] + face[2] * way[2];
      if (towards < 0.05) {
        continue;
      }
      const out = face[3] / towards;
      const share = Math.exp(-edge * out);
      total += share;
      facing[0] += face[0] * share;
      facing[1] += face[1] * share;
      facing[2] += face[2] * share;
      if (out < nearest) {
        second = nearest;
        nearest = out;
      } else if (out < second) {
        second = out;
      }
    }
    let radius = Math.min(1.25, -Math.log(Math.max(total, 1e-12)) / edge);
    const bumps = fractalNoise(way[0] * 2.6 + shift, way[1] * 2.1 + way[2] * 2.9, 61, 3) - 0.5;
    const flutes = fractalNoise(way[0] * 5 + way[2] * 4 + shift, way[1] * 1.2, 67, 2) - 0.5;
    radius *= 1 + rough * (2.2 * bumps + 1.2 * flutes);
    const place = turnWay([way[0] * radius * size[0], way[1] * radius * size[1], way[2] * radius * size[2]], lean, turn);
    const long = toLengthOne(facing);
    const out = toLengthOne(turnWay([(long[0] + way[0] * 0.22 + flutes * 0.5) / size[0], (long[1] + way[1] * 0.22 + bumps * 0.5) / size[1], (long[2] + way[2] * 0.22 - flutes * 0.4) / size[2]], lean, turn));
    const spot = [at[0] + place[0], at[1] + place[1], at[2] + place[2]];
    let colour = paint;
    if (paintAt !== null) {
      colour = paintAt(spot);
    }
    const wear = smoothStep(0.09, 0, second - nearest);
    numbers.push(heap.add(spot, out, colour, 1, kind, wear));
  }
  for (const [first, next, last] of ball.triangles) {
    heap.triangle(numbers[first], numbers[next], numbers[last]);
  }
}

/* ------------------------------------------------------------------ */
/* Shards                                                               */
/* ------------------------------------------------------------------ */

// Cuts a solid, given as its flat sides (lists of places), by a plane: what lies
// further out than `far` along `way` goes, and a new side closes the cut.
function cutSolid(sides, way, far) {
  const kept = [];
  const rim = [];
  for (const side of sides) {
    const next = [];
    for (let index = 0; index < side.length; index += 1) {
      const from = side[index];
      const to = side[(index + 1) % side.length];
      const fromOut = from[0] * way[0] + from[1] * way[1] + from[2] * way[2] - far;
      const toOut = to[0] * way[0] + to[1] * way[1] + to[2] * way[2] - far;
      if (fromOut <= 0) {
        next.push(from);
      }
      if (fromOut * toOut < 0) {
        const share = fromOut / (fromOut - toOut);
        const spot = [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share, from[2] + (to[2] - from[2]) * share];
        next.push(spot);
        rim.push(spot);
      }
    }
    if (next.length > 2) {
      kept.push(next);
    }
  }
  if (rim.length < 3) {
    return kept;
  }
  // The new side's corners in their order round its middle.
  const middle = [0, 1, 2].map((axis) => { return rim.reduce((total, spot) => { return total + spot[axis]; }, 0) / rim.length; });
  let across = [way[1], -way[0], 0];
  if (Math.hypot(way[0], way[1]) < 0.3) {
    across = [0, way[2], -way[1]];
  }
  const first = toLengthOne(across);
  const second = crossOf([0, 0, 0], way, first);
  const placed = rim.map((spot) => {
    const off = [spot[0] - middle[0], spot[1] - middle[1], spot[2] - middle[2]];
    return { spot, angle: Math.atan2(off[0] * second[0] + off[1] * second[1] + off[2] * second[2], off[0] * first[0] + off[1] * first[1] + off[2] * first[2]) };
  });
  placed.sort((one, other) => { return one.angle - other.angle; });
  const side = [];
  for (const { spot } of placed) {
    const last = side[side.length - 1];
    if (last === undefined || Math.hypot(spot[0] - last[0], spot[1] - last[1], spot[2] - last[2]) > 0.001) {
      side.push(spot);
    }
  }
  if (side.length > 2) {
    kept.push(side);
  }
  return kept;
}

const UNIT_SIDES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map((way) => {
  const first = [way[1], way[2], way[0]];
  const second = [way[2], way[0], way[1]];
  return [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([one, two]) => {
    return [0, 1, 2].map((axis) => { return way[axis] + first[axis] * one + second[axis] * two; });
  });
});

// Adds a great splinter of rock with flat sides and sharp, slightly crooked edges.
// `shard`: { at, size: [half width, half height, half depth], turn, lean: [side,
// front], cuts (rows of [x, y, z, how far out]), chips (how many random corners are
// off), crooked (metres), parts (how often a side's edge is divided), paintAt, backShade (0 to 1:
// how dark its back is) }.
export function addShard(heap, random, shard) {
  const { at, size, turn = 0, lean = [0, 0], cuts = [], chips = 6, crooked = 0.35, parts = 2, paintAt = null, kind = KINDS.rock, paint = null, backShade = 0 } = shard;
  let sides = UNIT_SIDES;
  for (const cut of cuts) {
    sides = cutSolid(sides, toLengthOne(cut), cut[3]);
  }
  for (let index = 0; index < chips; index += 1) {
    // Corners and edges go first, each at a slant of its own.
    const corner = toLengthOne([Math.sign(random() - 0.5) * (0.35 + random()), random() * 1.7 - 0.55, Math.sign(random() - 0.35) * (0.35 + random())]);
    const reach = Math.abs(corner[0]) + Math.abs(corner[1]) + Math.abs(corner[2]);
    sides = cutSolid(sides, corner, reach * (0.52 + random() * 0.24));
  }
  heap.choose(at[0], at[2]);
  // Places in the world, moved a little by where they are, so that two sides that
  // meet stay together.
  const settle = (way) => {
    const place = turnWay([way[0] * size[0], way[1] * size[1], way[2] * size[2]], lean, turn);
    const spot = [at[0] + place[0], at[1] + place[1], at[2] + place[2]];
    const pushX = fractalNoise(spot[0] * 0.31 + spot[1] * 0.2, spot[2] * 0.31 - spot[1] * 0.17, 501, 2) - 0.5;
    const pushZ = fractalNoise(spot[2] * 0.33 - spot[1] * 0.21 + 40, spot[0] * 0.33 + spot[1] * 0.18, 503, 2) - 0.5;
    return [spot[0] + pushX * crooked * 3, spot[1] + (pushX - pushZ) * crooked * 1.4, spot[2] + pushZ * crooked * 3];
  };
  const paintFor = (spot) => {
    if (paintAt !== null) {
      return paintAt(spot);
    }
    return paint;
  };
  for (const side of sides) {
    const middle = [0, 1, 2].map((axis) => { return side.reduce((total, spot) => { return total + spot[axis]; }, 0) / side.length; });
    let facing = toLengthOne(crossOf(side[0], side[1], side[2]));
    if (facing[0] * middle[0] + facing[1] * middle[1] + facing[2] * middle[2] < 0) {
      facing = [-facing[0], -facing[1], -facing[2]];
    }
    // A side that nobody sees, under the ground, is left out.
    if (facing[1] < -0.97) {
      continue;
    }
    facing = toLengthOne(turnWay([facing[0] / size[0], facing[1] / size[1], facing[2] / size[2]], lean, turn));
    const heart = settle(middle);
    const centre = heap.add(heart, facing, paintFor(heart), 1, kind, 0);
    const ring = [];
    for (let index = 0; index < side.length; index += 1) {
      const from = side[index];
      const to = side[(index + 1) % side.length];
      for (let part = 0; part < parts; part += 1) {
        const share = part / parts;
        const way = [0, 1, 2].map((axis) => { return from[axis] + (to[axis] - from[axis]) * share; });
        const spot = settle(way);
        const outward = toLengthOne([spot[0] - at[0], spot[1] - at[1], spot[2] - at[2]]);
        // Darker toward its back, where it stands close against the next one.
        const crack = 1 - backShade * smoothStep(0.45, -0.35, way[2]);
        ring.push(heap.add(spot, toLengthOne([facing[0] + outward[0] * 0.16, facing[1] + outward[1] * 0.16, facing[2] + outward[2] * 0.16]), paintFor(spot), crack, kind, 0.8));
      }
    }
    ring.forEach((corner, index) => {
      heap.triangle(centre, corner, ring[(index + 1) % ring.length]);
    });
  }
}

/* ------------------------------------------------------------------ */
/* Boulders                                                             */
/* ------------------------------------------------------------------ */

// Adds one worn boulder of the great walls: an upright lump with flattened sides
// and a round head, as wide as `size` says. It is a net of corners `across` by
// `upward`, laid round its front; with `isClosed` it goes all the way round, for
// those that stand free. `boulder`: { at, size: [half width, half height, half
// depth], turn, lean, across, upward, isClosed, paintAt }.
export function addBoulder(heap, random, boulder) {
  const { at, size, turn = 0, lean = [0, 0], across, upward, isClosed = false, paintAt = null } = boulder;
  // The flat sides it once broke along; how far out each lies.
  const slant = random() - 0.5;
  const faces = [
    [...toLengthOne([slant * 0.7, random() * 0.36 - 0.1, 1]), 0.62 + random() * 0.14],
    [...toLengthOne([1, random() * 0.3, slant * 0.8 + 0.2]), 0.7 + random() * 0.14],
    [...toLengthOne([-1, random() * 0.3, 0.2 - slant * 0.8]), 0.7 + random() * 0.14],
    [...toLengthOne([random() - 0.5, 1, random() * 0.7]), 0.76 + random() * 0.12],
    [0, -1, 0, 0.9],
    [0, 0, -1, 0.8],
    [...toLengthOne([Math.sign(slant) * (0.5 + random() * 0.5), random() * 0.9, 0.9]), 0.68 + random() * 0.12],
    [...toLengthOne([-Math.sign(slant) * (0.6 + random() * 0.6), 0.5 + random() * 0.7, 0.5]), 0.7 + random() * 0.14],
  ];
  const edge = 10 + random() * 7;
  const shift = random() * 300;
  let halfTurn = 1.95;
  let columns = across;
  if (isClosed) {
    halfTurn = Math.PI;
    columns = Math.round(across * 1.5);
  }
  heap.choose(at[0], at[2]);
  const places = [];
  for (let row = 0; row <= upward; row += 1) {
    // From well under its middle up to the crown.
    const height = -0.95 + (Math.PI / 2 + 0.95) * (row / upward);
    for (let column = 0; column <= columns; column += 1) {
      const angle = halfTurn * ((2 * column) / columns - 1);
      const way = [Math.sin(angle) * Math.cos(height), Math.sin(height), Math.cos(angle) * Math.cos(height)];
      let total = 0;
      for (const face of faces) {
        const towards = face[0] * way[0] + face[1] * way[1] + face[2] * way[2];
        if (towards > 0.05) {
          total += Math.exp((-edge * face[3]) / towards);
        }
      }
      let radius = Math.min(1.3, -Math.log(Math.max(total, 1e-12)) / edge);
      radius *= 1 + 0.3 * (fractalNoise(way[0] * 2.2 + shift, way[1] * 1.7 + way[2] * 2.2, 71, 3) - 0.5);
      const place = turnWay([way[0] * radius * size[0], way[1] * radius * size[1], way[2] * radius * size[2]], lean, turn);
      places.push({ spot: [at[0] + place[0], at[1] + place[1], at[2] + place[2]], front: way[2] });
    }
  }
  const wide = columns + 1;
  // The way a corner faces, from the corners beside, over and under it.
  function facingAt(row, column) {
    let before = Math.max(0, column - 1);
    let after = Math.min(columns, column + 1);
    if (isClosed && (column === 0 || column === columns)) {
      before = columns - 1;
      after = 1;
    }
    const low = Math.max(0, row - 1);
    const high = Math.min(upward, row + 1);
    // At the crown all corners are one: its neighbours are the ones just under it.
    const level = Math.min(row, upward - 1);
    if (row === upward) {
      return toLengthOne(turnWay([0, 1, 0], lean, turn));
    }
    const left = places[level * wide + before].spot;
    const right = places[level * wide + after].spot;
    const under = places[low * wide + column].spot;
    const over = places[high * wide + column].spot;
    const side = [right[0] - left[0], right[1] - left[1], right[2] - left[2]];
    const rise = [over[0] - under[0], over[1] - under[1], over[2] - under[2]];
    return toLengthOne(crossOf([0, 0, 0], side, rise));
  }
  const numbers = places.map((corner, index) => {
    const row = Math.floor(index / wide);
    let paint = null;
    if (paintAt !== null) {
      paint = paintAt(corner.spot);
    }
    // Dark where it goes in between its neighbours.
    let open = 1;
    if (!isClosed) {
      open = 0.16 + 0.84 * smoothStep(-0.2, 0.42, corner.front + 0.55 * smoothStep(0.62, 1, row / upward));
    }
    return heap.add(corner.spot, facingAt(row, index % wide), paint, open, KINDS.wornRock, 0);
  });
  for (let row = 0; row < upward; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const here = row * wide + column;
      heap.triangle(numbers[here], numbers[here + 1], numbers[here + wide]);
      if (row < upward - 1) {
        heap.triangle(numbers[here + 1], numbers[here + wide + 1], numbers[here + wide]);
      }
    }
  }
}

/* ------------------------------------------------------------------ */
/* Cut stone                                                            */
/* ------------------------------------------------------------------ */

// The six sides of a block, by its corners: 0 to 3 round its foot, 4 to 7 above them.
const SIDES = [[4, 5, 6, 7], [3, 2, 1, 0], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]];

// Where a side is cut into smaller squares: close to its edges first, for the worn
// corner, then every `cell` metres.
function cutsAlong(long, cell, bevel) {
  // On the lowest quality blocks have no worn rim of their own.
  if (bevel === 0) {
    return [0, 1];
  }
  const rim = Math.min(0.3, bevel / Math.max(long, 0.01));
  const cuts = [0, rim];
  const steps = Math.max(1, Math.round((long * (1 - 2 * rim)) / cell));
  for (let step = 1; step < steps; step += 1) {
    cuts.push(rim + ((1 - 2 * rim) * step) / steps);
  }
  cuts.push(1 - rim, 1);
  return cuts;
}

// Adds a block of cut stone from its eight corners (see SIDES), which need not be
// square. Its edges are worn round and here and there broken. `look`: { kind, paint,
// cell (metres between corners), wear (how far edges are worn, metres), chips (how
// deep breaks go), paints (one paint for each of the six sides, or null) }.
export function addBlock(heap, corners, look = {}) {
  const { kind = KINDS.marble, paint = null, wear = 0.09, chips = 0.35, paints = null } = look;
  let { cell = 2.2 } = look;
  cell *= heap.coarseness;
  let bevel = 0.32;
  if (heap.coarseness > 3) {
    bevel = 0;
  }
  const middle = [0, 1, 2].map((axis) => {
    return corners.reduce((total, corner) => { return total + corner[axis]; }, 0) / 8;
  });
  heap.choose(middle[0], middle[2]);
  SIDES.forEach((side, number) => {
    const [first, second, third, fourth] = side.map((corner) => { return corners[corner]; });
    const longAcross = Math.max(distance(first, second), distance(fourth, third));
    const longUp = Math.max(distance(first, fourth), distance(second, third));
    if (longAcross < 0.02 || longUp < 0.02) {
      return;
    }
    let facing = crossOf(first, second, fourth);
    if (Math.hypot(facing[0], facing[1], facing[2]) < 0.0001) {
      facing = crossOf(third, fourth, second);
    }
    facing = toLengthOne(facing);
    const outward = (first[0] - middle[0]) * facing[0] + (first[1] - middle[1]) * facing[1] + (first[2] - middle[2]) * facing[2];
    if (outward < 0) {
      facing = [-facing[0], -facing[1], -facing[2]];
    }
    let colour = paint;
    if (paints !== null && paints[number] !== null) {
      colour = paints[number];
    }
    const across = cutsAlong(longAcross, cell, bevel);
    const upward = cutsAlong(longUp, cell, bevel);
    const numbers = [];
    for (const up of upward) {
      for (const along of across) {
        const spot = [0, 1, 2].map((axis) => {
          const low = first[axis] + (second[axis] - first[axis]) * along;
          const high = fourth[axis] + (third[axis] - fourth[axis]) * along;
          return low + (high - low) * up;
        });
        const isRim = up === 0 || up === 1 || along === 0 || along === 1;
        let out = facing;
        let worn = 0;
        if (isRim) {
          // Both sides that meet here move it the same way, so no gap opens.
          const inward = toLengthOne([middle[0] - spot[0], middle[1] - spot[1], middle[2] - spot[2]]);
          const broken = smoothStep(0.56, 0.74, fractalNoise(spot[0] * 0.8 + spot[1] * 0.6, spot[2] * 0.8 - spot[1] * 0.4, 131, 2));
          const deep = wear + chips * broken;
          spot[0] += inward[0] * deep;
          spot[1] += inward[1] * deep;
          spot[2] += inward[2] * deep;
          if (bevel > 0) {
            out = toLengthOne([facing[0] - inward[0] * 0.7, facing[1] - inward[1] * 0.7, facing[2] - inward[2] * 0.7]);
            worn = 1;
          }
        }
        numbers.push(heap.add(spot, out, colour, 1, kind, worn));
      }
    }
    for (let row = 0; row < upward.length - 1; row += 1) {
      for (let column = 0; column < across.length - 1; column += 1) {
        const here = row * across.length + column;
        heap.triangle(numbers[here], numbers[here + 1], numbers[here + across.length]);
        heap.triangle(numbers[here + 1], numbers[here + across.length + 1], numbers[here + across.length]);
      }
    }
  });
}

// How far two places are from each other.
function distance(from, to) {
  return Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
}

// The way that stands square on the lines from `from` to two other places.
function crossOf(from, first, second) {
  const one = [first[0] - from[0], first[1] - from[1], first[2] - from[2]];
  const two = [second[0] - from[0], second[1] - from[1], second[2] - from[2]];
  return [one[1] * two[2] - one[2] * two[1], one[2] * two[0] - one[0] * two[2], one[0] * two[1] - one[1] * two[0]];
}

// Adds a round bar through `points`, `radiusAt(share)` thick, with closed ends.
export function addBar(heap, points, radiusAt, sides, look) {
  const { kind = KINDS.gold, paint = null } = look;
  heap.choose(points[0][0], points[0][2]);
  const rows = [];
  points.forEach((point, index) => {
    const before = points[Math.max(0, index - 1)];
    const after = points[Math.min(points.length - 1, index + 1)];
    const ahead = toLengthOne([after[0] - before[0], after[1] - before[1], after[2] - before[2]]);
    let aside = [0, 1, 0];
    if (Math.abs(ahead[1]) > 0.8) {
      aside = [1, 0, 0];
    }
    const first = toLengthOne(crossOf([0, 0, 0], ahead, aside));
    const second = crossOf([0, 0, 0], ahead, first);
    const radius = radiusAt(index / (points.length - 1));
    const row = [];
    for (let step = 0; step < sides; step += 1) {
      const angle = (step / sides) * Math.PI * 2;
      const out = [0, 1, 2].map((axis) => { return first[axis] * Math.cos(angle) + second[axis] * Math.sin(angle); });
      row.push(heap.add([point[0] + out[0] * radius, point[1] + out[1] * radius, point[2] + out[2] * radius], out, paint, 1, kind, 0));
    }
    rows.push(row);
  });
  for (let index = 0; index < rows.length - 1; index += 1) {
    for (let step = 0; step < sides; step += 1) {
      const next = (step + 1) % sides;
      heap.triangle(rows[index][step], rows[index][next], rows[index + 1][step]);
      heap.triangle(rows[index][next], rows[index + 1][next], rows[index + 1][step]);
    }
  }
  for (const end of [rows[0], rows[rows.length - 1]]) {
    for (let step = 1; step < sides - 1; step += 1) {
      heap.triangle(end[0], end[step], end[step + 1]);
    }
  }
}

// Adds a smooth ball. `bandAt(way)` gives the paint of each corner.
export function addBall(heap, at, radius, detail, kind, bandAt) {
  const ball = ballOf(detail);
  heap.choose(at[0], at[2]);
  const numbers = ball.places.map((way) => {
    return heap.add([at[0] + way[0] * radius, at[1] + way[1] * radius, at[2] + way[2] * radius], way, bandAt(way), 1, kind, 0);
  });
  for (const [first, second, third] of ball.triangles) {
    heap.triangle(numbers[first], numbers[second], numbers[third]);
  }
}

/* ------------------------------------------------------------------ */
/* How high things reach                                                */
/* ------------------------------------------------------------------ */

// Reads heaps into a map of the highest thing over every square metre:
// heightAt(x, z), -Infinity where there is nothing.
export function makeTops(heaps, box) {
  const columns = Math.ceil(box.toX - box.fromX);
  const rows = Math.ceil(box.toZ - box.fromZ);
  const tops = new Float32Array(columns * rows).fill(-Infinity);
  for (const heap of heaps) {
    for (const sector of heap.sectors) {
      const { places, indices, isCast } = sector;
      for (let start = 0; start < indices.length; start += 3) {
        if (isCast[start / 3]) {
          addTriangle(places, indices[start] * 3, indices[start + 1] * 3, indices[start + 2] * 3);
        }
      }
    }
  }

  // Writes one triangle into every square whose middle it covers.
  function addTriangle(places, first, second, third) {
    const firstX = places[first] - box.fromX;
    const firstZ = places[first + 2] - box.fromZ;
    const secondX = places[second] - box.fromX;
    const secondZ = places[second + 2] - box.fromZ;
    const thirdX = places[third] - box.fromX;
    const thirdZ = places[third + 2] - box.fromZ;
    const span = (secondZ - thirdZ) * (firstX - thirdX) + (thirdX - secondX) * (firstZ - thirdZ);
    const fromColumn = Math.max(0, Math.floor(Math.min(firstX, secondX, thirdX)));
    const toColumn = Math.min(columns - 1, Math.floor(Math.max(firstX, secondX, thirdX)));
    const fromRow = Math.max(0, Math.floor(Math.min(firstZ, secondZ, thirdZ)));
    const toRow = Math.min(rows - 1, Math.floor(Math.max(firstZ, secondZ, thirdZ)));
    for (let row = fromRow; row <= toRow; row += 1) {
      for (let column = fromColumn; column <= toColumn; column += 1) {
        if (Math.abs(span) < 0.0001) {
          continue;
        }
        const alongX = column + 0.5 - thirdX;
        const alongZ = row + 0.5 - thirdZ;
        const firstShare = ((secondZ - thirdZ) * alongX + (thirdX - secondX) * alongZ) / span;
        const secondShare = ((thirdZ - firstZ) * alongX + (firstX - thirdX) * alongZ) / span;
        if (firstShare < -0.02 || secondShare < -0.02 || firstShare + secondShare > 1.02) {
          continue;
        }
        const height = firstShare * places[first + 1] + secondShare * places[second + 1] + (1 - firstShare - secondShare) * places[third + 1];
        const cell = row * columns + column;
        if (height > tops[cell]) {
          tops[cell] = height;
        }
      }
    }
  }

  // The height over one square.
  function squareAt(column, row) {
    if (column < 0 || row < 0 || column >= columns || row >= rows) {
      return -Infinity;
    }
    return tops[row * columns + column];
  }

  return {
    // The highest thing at a place, as a step.
    heightAt(pointX, pointZ) {
      return squareAt(Math.floor(pointX - box.fromX), Math.floor(pointZ - box.fromZ));
    },
    // The same, smooth between the squares; NOTHING where there is nothing.
    smoothHeightAt(pointX, pointZ) {
      const across = pointX - box.fromX - 0.5;
      const down = pointZ - box.fromZ - 0.5;
      const column = Math.floor(across);
      const row = Math.floor(down);
      const shareX = across - column;
      const shareZ = down - row;
      const near = Math.max(NOTHING, squareAt(column, row)) * (1 - shareX) + Math.max(NOTHING, squareAt(column + 1, row)) * shareX;
      const far = Math.max(NOTHING, squareAt(column, row + 1)) * (1 - shareX) + Math.max(NOTHING, squareAt(column + 1, row + 1)) * shareX;
      return near * (1 - shareZ) + far * shareZ;
    },
  };
}

// How far apart the looks toward the light are (metres).
const LIGHT_STEPS = [];
for (let step = 0, away = 1.6; step < 19; step += 1) {
  LIGHT_STEPS.push(away);
  away *= 1.22;
}
const SKY_WAYS = [0, 1, 2, 3, 4, 5, 6, 7].map((step) => {
  return [Math.cos((step * Math.PI) / 4 + 0.2), Math.sin((step * Math.PI) / 4 + 0.2)];
});
const SKY_STEPS = [1.8, 4.5, 10, 21];

// How much light and sky reach a place that faces `facing`: writes the share of the
// light (0 to 1) and of the sky (0 to 1) into `result`.
function lookUp(tops, place, facing, result) {
  const long = Math.hypot(LIGHT_WAY[0], LIGHT_WAY[1], LIGHT_WAY[2]);
  const startX = place[0] + facing[0] * 1.1;
  const startY = place[1] + facing[1] * 0.6 + 0.35;
  const startZ = place[2] + facing[2] * 1.1;
  let light = 1;
  for (const away of LIGHT_STEPS) {
    const over = tops.heightAt(startX + (LIGHT_WAY[0] / long) * away, startZ + (LIGHT_WAY[2] / long) * away);
    const clear = startY + (LIGHT_WAY[1] / long) * away - over;
    light = Math.min(light, 0.5 + clear / (0.5 + away * 0.09));
    if (light <= 0) {
      light = 0;
      break;
    }
  }
  let sky = 0;
  for (const way of SKY_WAYS) {
    let steepest = 0;
    for (const away of SKY_STEPS) {
      const over = tops.heightAt(startX + way[0] * away, startZ + way[1] * away) - startY;
      steepest = Math.max(steepest, over / away);
    }
    sky += 1 - steepest / Math.sqrt(1 + steepest * steepest);
  }
  result.light = light;
  result.sky = sky / SKY_WAYS.length;
}

// Works out light and sky for every corner of a heap.
export async function lightHeap(heap, tops, breathe) {
  const result = { light: 1, sky: 1 };
  const place = [0, 0, 0];
  const facing = [0, 0, 0];
  for (const sector of heap.sectors) {
    const { places, facings, shades } = sector;
    for (let corner = 0; corner < places.length / 3; corner += 1) {
      for (let axis = 0; axis < 3; axis += 1) {
        place[axis] = places[corner * 3 + axis];
        facing[axis] = facings[corner * 3 + axis];
      }
      lookUp(tops, place, facing, result);
      shades[corner * 4] *= 0.2 + 0.8 * smoothStep(0, 0.85, result.sky);
      shades[corner * 4 + 1] = result.light;
      if (corner % 3000 === 0) {
        await breathe();
      }
    }
  }
}

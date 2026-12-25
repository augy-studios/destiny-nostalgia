// Explore: the rock of the Bay of Drowned Wishes. Everything here is a closed
// body, seen from all sides: the split boulders that carry the trees, the bare
// pointed rocks, the pinnacle, and the cliff of stacked blocks with its flat
// mossy top and its back.
//
// A "heap" gathers bodies and turns them into one mesh. Each corner has a mark:
// what it is made of (KIND), how light the stone is, how mossy its top, and how
// open it is to the sky.

import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";
import { CLIFF, DOOR, LAIR, MOUTH, PINNACLE } from "./drowned-wishes-around-plan.js";

export const KIND = { rock: 0, cliff: 1, spire: 2, glow: 3, cave: 4, pale: 6 };

/* ------------------------------------------------------------------ */
/* Heaps                                                                */
/* ------------------------------------------------------------------ */

// Makes a heap. `topsList` gets a [positions, indices] row for every body that
// one can come to rest on and that throws a shadow.
export function makeHeap(topsList) {
  const positions = [];
  const indices = [];
  const marks = [];
  return {
    // Adds a corner, and returns its number.
    corner(pointX, pointY, pointZ, mark) {
      positions.push(pointX, pointY, pointZ);
      marks.push(mark[0], mark[1], mark[2], mark[3]);
      return positions.length / 3 - 1;
    },
    face(first, second, third) {
      indices.push(first, second, third);
    },
    // How many corners there are so far, to tell bodies apart.
    count() {
      return positions.length / 3;
    },
    triangles() {
      return indices.length / 3;
    },
    // Ends the heap: a geometry with smooth normals. The light is added later.
    finish(THREE, isSolid = true) {
      const geometry = new THREE.BufferGeometry();
      const placed = new Float32Array(positions);
      geometry.setAttribute("position", new THREE.BufferAttribute(placed, 3));
      geometry.setAttribute("mark", new THREE.BufferAttribute(new Float32Array(marks), 4));
      geometry.setIndex(indices);
      geometry.computeVertexNormals();
      geometry.computeBoundingSphere();
      if (isSolid) {
        topsList.push([placed, indices]);
      }
      return geometry;
    },
  };
}

// Joins the corners of a grid whose rows are lists of corner numbers. The first
// row is the lowest, and columns run so that the outside is on the right of up.
// `gone` holds corners between which nothing is drawn.
export function weave(heap, rows, isTurned, gone) {
  for (let row = 1; row < rows.length; row += 1) {
    for (let column = 1; column < rows[row].length; column += 1) {
      const lowLeft = rows[row - 1][column - 1];
      const lowRight = rows[row - 1][column];
      const highLeft = rows[row][column - 1];
      const highRight = rows[row][column];
      if (gone !== undefined && gone.has(lowLeft) && gone.has(lowRight) && gone.has(highLeft) && gone.has(highRight)) {
        continue;
      }
      if (isTurned) {
        heap.face(lowLeft, highLeft, lowRight);
        heap.face(lowRight, highLeft, highRight);
      } else {
        heap.face(lowLeft, lowRight, highLeft);
        heap.face(lowRight, highRight, highLeft);
      }
    }
  }
}
/* ------------------------------------------------------------------ */
/* Boulders                                                             */
/* ------------------------------------------------------------------ */

// Adds one body of split stone. `outline` is its shape from the front, corners
// [x, y] in metres round its middle, clockwise or not; `deep` how thick it is.
// Every side of the outline becomes two flat faces that meet at it, so that it
// has this very outline from the front and hard edges from everywhere.
// `options`: { x, y, z (where the middle stands), turn (about y), detail (how
// finely it is cut), rough (metres), seed, tone, moss, pinch (how sharp the
// ridge along the outline is, 0 to 1), splits: [[across, slope, depth], ...] }.
export function addSplitStone(heap, outline, deep, given) {
  const options = Object.assign({ kind: KIND.rock, splits: [] }, given);
  const planes = [];
  const half = deep / 2;
  let middleX = 0;
  let middleY = 0;
  for (const corner of outline) {
    middleX += corner[0] / outline.length;
    middleY += corner[1] / outline.length;
  }
  for (let index = 0; index < outline.length; index += 1) {
    const from = outline[index];
    const to = outline[(index + 1) % outline.length];
    let normalX = to[1] - from[1];
    let normalY = from[0] - to[0];
    const length = Math.hypot(normalX, normalY);
    if (length < 0.001) {
      continue;
    }
    normalX /= length;
    normalY /= length;
    let away = (from[0] - middleX) * normalX + (from[1] - middleY) * normalY;
    if (away < 0) {
      away = -away;
      normalX = -normalX;
      normalY = -normalY;
    }
    const wobble = fractalNoise(index * 3.7 + 5, options.seed * 0.1 + 5, options.seed, 1);
    for (const side of [-1, 1]) {
      const lean = options.pinch * (0.55 + 0.9 * fractalNoise(index * 2.3 + 9, side + 9, options.seed + 3, 1));
      planes.push([normalX, normalY, lean * side, away]);
    }
    if (wobble > 0.62) {
      planes.push([normalX * 0.72, normalY * 0.72, 0.7, away * 0.72 + half * 0.52]);
    }
  }
  const seedTilt = fractalNoise(options.seed * 0.37 + 3, 7, 17, 1) - 0.5;
  planes.push([seedTilt * 0.5, 0.16, 1, half], [-seedTilt * 0.6, 0.12, -1, half]);
  planes.push([0.45, 0.1, 0.85, half * 1.12], [-0.5, 0.2, 0.8, half * 1.1], [0.55, 0.25, -0.8, half * 1.08], [-0.45, 0.05, -0.88, half * 1.1]);

  // In the caves a corner this open would count as crystal.
  let most = 1;
  if (options.kind === KIND.cave) {
    most = 0.58;
  }
  const around = options.detail * 2;
  const rowCount = options.detail;
  const cosine = Math.cos(options.turn);
  const sine = Math.sin(options.turn);
  const rows = [];
  for (let row = 0; row <= rowCount; row += 1) {
    const numbers = [];
    const tilt = (row / rowCount - 0.5) * Math.PI;
    for (let column = 0; column <= around; column += 1) {
      if (column === around) {
        numbers.push(numbers[0]);
        continue;
      }
      const angle = (column / around) * Math.PI * 2;
      const wayX = Math.cos(tilt) * Math.cos(angle);
      const wayY = Math.sin(tilt);
      const wayZ = -Math.cos(tilt) * Math.sin(angle);
      let reach = Infinity;
      for (const plane of planes) {
        const toward = wayX * plane[0] + wayY * plane[1] + wayZ * plane[2];
        if (toward > 0.0001) {
          reach = Math.min(reach, plane[3] / toward);
        }
      }
      let sideX = wayX * reach;
      let sideY = wayY * reach;
      let sideZ = wayZ * reach;
      const broad = fractalNoise(sideX * 0.42 + sideZ * 0.3 + 40, sideY * 0.42 - sideZ * 0.22 + 40, options.seed + 5, 3) - 0.5;
      const chips = fractalNoise(sideX * 1.3 - sideZ * 0.9 + 60, sideY * 1.4 + sideZ * 0.8 + 60, options.seed + 7, 2) - 0.5;
      // Chunks have broken off along flat faces, each to its own depth.
      const chunk = 3.2 * options.rough + 0.7;
      const drum = sideX * 0.8 + sideZ * 0.75;
      const broken = blocksAt(drum + 50, sideY + 50, chunk * 1.3, chunk, options.seed + 13) - 0.55;
      let push = 1 + (broad * 0.9 + chips * 0.7 + broken * 0.95) * options.rough / Math.max(1, reach);
      let open = 1;
      // Splits run right through the body, deep and narrow.
      for (const split of options.splits) {
        const wander = (fractalNoise(sideY * 0.35 + 9, split[0] + 9, options.seed + 11, 2) - 0.5) * 1.6;
        const gap = Math.abs(sideX - split[0] - sideY * split[1] - wander);
        const cut = 1 - smoothStep(0.1, 0.62, gap);
        push -= cut * split[2] / Math.max(1, reach);
        open -= cut * 0.62;
      }
      sideX = sideX * push + middleX;
      sideY = sideY * push + middleY;
      sideZ *= push;
      const height = options.y + sideY;
      const mark = [options.kind, options.tone * (0.86 + 0.5 * broad), options.moss, Math.max(0.15, open) * (0.55 + 0.45 * smoothStep(-0.6, 2.4, height)) * most];
      numbers.push(heap.corner(options.x + sideX * cosine + sideZ * sine, height, options.z - sideX * sine + sideZ * cosine, mark));
    }
    rows.push(numbers);
  }
  weave(heap, rows, false);
}

// A plain loose rock, for heaps at the cliff's foot: a stone cut by chance.
export function addLooseRock(heap, random, place, size, detail, options) {
  const corners = [];
  const count = 5 + Math.floor(random() * 3);
  const start = random() * 6.3;
  for (let index = 0; index < count; index += 1) {
    const angle = start + ((index + 0.5 * random()) / count) * Math.PI * 2;
    const reach = size * (0.42 + 0.2 * random());
    corners.push([Math.cos(angle) * reach * 1.2, Math.sin(angle) * reach * options.flat]);
  }
  addSplitStone(heap, corners, size * (0.7 + 0.4 * random()), {
    x: place[0], y: place[1], z: place[2], turn: random() * 6.3, detail, rough: size * 0.09, seed: 900 + Math.floor(random() * 900), tone: options.tone, moss: options.moss, pinch: 0.55, kind: options.kind,
  });
}

// The drawing units of the great boulders (js/fishing/ponds/drowned-wishes-parts.js)
// turned into metres here: across from `middle`, up from `foot`.
function fromDrawing(points, middle, foot, size) {
  return points.map((point) => {
    return [(point[0] - middle) * size, (foot - point[1]) * size];
  });
}

// Where the great boulders stand. `size` is metres for a unit of the drawings.
export const LEFT = { x: -38, z: -48, middle: 480, foot: 1180, size: 0.0367 };
export const MIDDLE = { x: 10, z: -69, middle: 1630, foot: 1108, size: 0.049 };
export const RIGHT = { x: 41, z: -47, middle: 2560, foot: 1090, size: 0.038 };
export const DOME = { x: 13, z: 27 };

// The three great boulders with trees, and the bare pyramid by the middle one:
// what the pool mirrors.
export function addGreatBoulders(heap, detail) {
  // The big one on the left: a hump under the tree, a ledge, two slabs that
  // overlap like tiles, and a long slope down to the right.
  const left = { x: LEFT.x, y: -0.5, turn: 0, rough: 0.75, tone: 0.64, moss: 0.3, pinch: 0.42 };
  addSplitStone(heap, fromDrawing([[20, 1215], [16, 800], [40, 720], [128, 648], [262, 672], [340, 760], [420, 1215]], 480, 1180, LEFT.size), 18, { ...left, z: LEFT.z - 2, detail, seed: 401, splits: [[-11, 0.2, 2], [-3, -0.15, 1.4]] });
  addSplitStone(heap, fromDrawing([[90, 1215], [100, 800], [124, 788], [446, 790], [600, 905], [720, 1010], [930, 1215]], 480, 1180, LEFT.size), 19, { ...left, z: LEFT.z + 3.4, detail, seed: 403, splits: [[-2.1, -0.5, 1.9], [6, -0.7, 1.3]] });
  addSplitStone(heap, fromDrawing([[330, 1215], [350, 770], [386, 702], [472, 734], [560, 800], [650, 900], [765, 992], [980, 1215]], 480, 1180, LEFT.size), 15, { ...left, z: LEFT.z - 2.5, detail, seed: 405, splits: [[6.4, -0.7, 1.8]] });
  // The middle one: a steep face to the left and long slabs running down to the
  // right (and to the far side, as the picture from behind shows).
  const middle = { x: MIDDLE.x, y: -0.5, turn: 0, rough: 0.5, tone: 0.86, moss: 0.12, pinch: 0.4 };
  addSplitStone(heap, fromDrawing([[1500, 1130], [1474, 1008], [1487, 938], [1512, 893], [1548, 868], [1640, 890], [1690, 950], [1756, 1130]], 1630, 1108, MIDDLE.size), 11.5, { ...middle, z: MIDDLE.z, detail, seed: 411, splits: [[-1.4, -0.15, 1.5]] });
  addSplitStone(heap, fromDrawing([[1600, 1130], [1610, 920], [1650, 892], [1700, 940], [1740, 992], [1790, 1062], [1826, 1130]], 1630, 1108, MIDDLE.size), 8.5, { ...middle, z: MIDDLE.z + 1.6, detail, seed: 413, splits: [[2.4, -0.62, 1.2]] });
  addSplitStone(heap, fromDrawing([[1540, 1130], [1560, 985], [1620, 960], [1690, 1040], [1720, 1130]], 1630, 1108, MIDDLE.size), 7, { ...middle, z: MIDDLE.z - 5.5, turn: 0.5, detail: Math.ceil(detail * 0.7), seed: 415 });
  // The dark one at the cliff's foot, wide at the top and leaning out over its
  // own narrow foot.
  const right = { x: RIGHT.x, y: -0.3, turn: 0.1, rough: 0.45, tone: 0.72, moss: 0.25, pinch: 0.34 };
  addSplitStone(heap, fromDrawing([[2480, 1120], [2400, 962], [2330, 860], [2316, 800], [2352, 746], [2470, 752], [2640, 770], [2748, 900], [2880, 1120]], 2560, 1090, RIGHT.size), 13, { ...right, z: RIGHT.z, detail, seed: 431, splits: [[2.6, -0.5, 1.4]] });
}

// The dome by the start, the bare rocks all round, and the heaps at the cliff.
export function addBoulders(heap, detail, random) {
  // The dome beside the start: a round head on broad shoulders, one tree on each side.
  const dome = { x: DOME.x, y: -0.4, turn: -0.5, rough: 0.6, tone: 0.9, moss: 0.4, pinch: 0.62 };
  addSplitStone(heap, [[-4.8, -4], [-4.4, 6], [-3.2, 10], [-0.6, 12.2], [2.2, 11.6], [4.2, 8.6], [5.4, 4], [6.4, -4]], 10.5, { ...dome, z: DOME.z, detail, seed: 441, splits: [[-2.8, 0.1, 1.2]] });
  addSplitStone(heap, [[-7.8, -4], [-7, 4.6], [-5.6, 6], [-3, 5], [-2, -4]], 8, { ...dome, z: DOME.z + 0.6, detail: Math.ceil(detail * 0.8), seed: 443 });
  addSplitStone(heap, [[-2.8, -4], [-1.8, 5.4], [0.4, 7.4], [3.6, 6.8], [6.4, 3.2], [9.4, -4]], 9, { ...dome, z: DOME.z - 3.4, detail, seed: 445, splits: [[2.6, -0.5, 1]] });
  // The pyramid, the low pale rock, the wedge one can stand on, and pointed
  // rocks out in the mist: x, z, turn, outline, depth, tone.
  const bare = [
    [25.5, -76, 0.1, [[-3.4, -1], [-0.4, 6.4], [2.2, 4.3], [7, -1]], 6.6, 1],
    [-17, -61, 0, [[-7.4, -1], [-6.6, 3.4], [-2.4, 5.6], [2.6, 6.2], [5.8, 4.4], [8.6, -1]], 9, 1.16],
    [-6, -91, 0.3, [[-9, -1], [-7, 3], [-2, 8.2], [1.4, 8.6], [4.6, 6.8], [9.6, -1]], 11, 1.1],
    [-16, -93, 1.2, [[-3, -1], [-0.6, 4.6], [3.6, -1]], 4.6, 1.02],
    [62, -96, 0.6, [[-3, -1], [0.4, 3.4], [2.8, 2.6], [4, -1]], 4.4, 0.9],
    [-58, -84, 0.9, [[-5, -1], [-1, 5.6], [1.6, 4.4], [6.4, -1]], 6.4, 1],
    [-86, -40, 2.2, [[-6, -1], [-1.4, 5.4], [6.4, -1]], 6.6, 1],
    [-98, -96, 0.4, [[-7, -1], [-0.8, 7.6], [2.4, 5.4], [8, -1]], 8, 1],
    [-64, 24, 1.4, [[-4.4, -1], [-0.8, 3.6], [2.2, 3], [5, -1]], 5, 0.95],
    [-36, -128, 2.6, [[-5, -1], [-1.6, 5.2], [6, -1]], 6, 1],
    [31, -99, 1.8, [[-2.4, -1], [-0.4, 3], [3, -1]], 3.4, 1],
    [-108, 6, 0.2, [[-6, -1], [0.6, 6.8], [7.4, -1]], 7, 1],
  ];
  bare.forEach((row, index) => {
    // They go down well under the water, or they would taper toward it and seem
    // to float.
    const outline = row[3].map((corner) => {
      if (corner[1] === -1) {
        return [corner[0] * 1.1, -1 - row[4] * 0.45];
      }
      return corner;
    });
    addSplitStone(heap, outline, row[4] * 1.15, { x: row[0], y: -0.3, z: row[1], turn: row[2], detail: Math.ceil(detail * 0.62), rough: 0.4, seed: 451 + index * 2, tone: row[5], moss: 0.06, pinch: 0.55, splits: [[0.8, -0.4, 0.7]] });
  });
  // The dark rock with ferns on top that closes the far end's left side.
  addSplitStone(heap, [[-8, -2], [-8.6, 5], [-7.6, 12], [-4, 14.6], [3, 13.8], [7, 9], [9.4, -2]], 13, { x: 8, y: 0, z: -145, turn: 0.3, detail, rough: 0.8, seed: 481, tone: 0.8, moss: 0.95, pinch: 0.45, splits: [[-2, 0.1, 1.4], [4, -0.3, 1.2]] });
  addSplitStone(heap, [[-6, -2], [-4.6, 3.4], [0, 5.4], [5, 3], [7, -2]], 9, { x: -3, y: 0, z: -138, turn: 1.1, detail: Math.ceil(detail * 0.7), rough: 0.5, seed: 483, tone: 0.85, moss: 0.3, pinch: 0.5 });
  // The heap at the cliff's foot with a small tree on it, and the smooth rock
  // that leans over the cave's mouth.
  const pile = [[54, -9, 7.6], [59, -14, 9], [51, -15, 5.4], [56, -3, 6.4], [48, -8, 3.6], [55, -19, 4.6]];
  for (const rock of pile) {
    addLooseRock(heap, random, [rock[0], rock[2] * 0.24 + 0.4, rock[1]], rock[2], Math.ceil(detail * 0.62), { tone: 0.95, moss: 0.3, flat: 0.95 });
  }
  addSplitStone(heap, [[-9, -2], [-11, 7], [-8.6, 15], [-4, 17], [0, 9], [5.4, -2]], 13, { x: -2, y: 0, z: 63, turn: -0.15, detail, rough: 0.35, seed: 491, tone: 0.8, moss: 0.12, pinch: 0.5 });
}

// Loose rocks along the cliff's foot, and slabs like planks beside the door and
// at the far end. `groundAt(x, z)` gives the ground's height.
export function addFootRocks(heap, random, detail, count, groundAt) {
  for (let index = 0; index < count; index += 1) {
    const along = 4 + random() * (CLIFF.length - 9);
    const number = Math.floor(along);
    const share = along - number;
    const from = CLIFF[number].inner;
    const to = CLIFF[number + 1].inner;
    const out = 1 + random() * random() * 7;
    const pointX = from[0] + (to[0] - from[0]) * share - out * 0.9;
    const pointZ = from[1] + (to[1] - from[1]) * share - out * 0.2;
    const nearDoor = Math.hypot(pointX - 80, pointZ + 117.5) < 6.5;
    const nearMouth = Math.hypot(pointX - 11, pointZ - 62) < 12;
    if (nearDoor || nearMouth) {
      continue;
    }
    const size = 0.8 + random() * random() * 4.6;
    addLooseRock(heap, random, [pointX, groundAt(pointX, pointZ) + size * 0.12, pointZ], size, Math.max(4, Math.ceil(detail * 0.3)), { tone: 0.72 + random() * 0.3, moss: 0.35, flat: 0.85 });
  }
}

// The pale ledges at the far end: flat slabs lying one on another, with broken
// steps between them. Rows of [x, z, width, depth, least top, turn].
const LEDGES = [
  [46, -141, 17, 12, 1.7, 0.2], [39, -136, 10, 8, 1.25, 0.5], [55, -146, 12, 10, 2.4, -0.2], [34, -131, 8, 5.4, 0.7, 0.3], [30, -139, 9, 6, 0.8, 0.9], [66, -128, 7, 3.4, 2.7, 0.5], [68.5, -131, 8, 2.8, 3.5, 0.35], [43, -148, 11, 7, 1.5, -0.4],
];

// Adds the ledges. `groundAt(x, z)` gives the ground's height.
export function addLedges(heap, detail, groundAt) {
  LEDGES.forEach((row, index) => {
    const wide = row[2] / 2;
    const outline = [[-wide, -2.4], [-wide * 1.04, 0.1], [-wide * 0.86, 0.5], [wide * 0.9, 0.42], [wide, -0.1], [wide * 0.94, -2.4]];
    const top = Math.max(row[4], groundAt(row[0], row[1]) + 0.25 + index * 0.06);
    addSplitStone(heap, outline, row[3], { x: row[0], y: top - 0.45, z: row[1], turn: row[5], detail: Math.ceil(detail * 0.8), rough: 0.22, seed: 501 + index * 3, tone: 1.3, moss: 0.05, pinch: 0.12, kind: KIND.pale, splits: [[wide * 0.3, 0.6, 0.8]] });
  });
}

/* ------------------------------------------------------------------ */
/* Blocks: the pinnacle and the cliff                                   */
/* ------------------------------------------------------------------ */

// A number from 0 to 1 for a cell of a grid.
function chance(column, row, seed) {
  const value = Math.sin(column * 127.1 + row * 311.7 + seed * 74.7) * 43758.5453;
  return value - Math.floor(value);
}

// How far the rock stands out at a place on a wall (metres `along` it and up):
// upright blocks one above another, each with its own depth and tilt, and clean
// breaks between them.
export function blocksAt(along, up, wide, tall, seed) {
  const bend = (fractalNoise(along * 0.12 + 30, up * 0.12 + 30, seed, 2) - 0.5) * wide * 0.9;
  const column = Math.floor((along + bend) / wide);
  let nearest = Infinity;
  let depth = 0;
  for (let across = -1; across <= 1; across += 1) {
    const shift = chance(column + across, 5, seed + 1) * tall;
    const row = Math.floor((up + shift) / tall);
    for (let level = -1; level <= 1; level += 1) {
      const middleAlong = (column + across + 0.2 + 0.6 * chance(column + across, row + level, seed + 2)) * wide;
      const middleUp = (row + level + 0.2 + 0.6 * chance(column + across, row + level, seed + 3)) * tall - shift;
      const offAlong = along + bend - middleAlong;
      const offUp = up - middleUp;
      const away = Math.max(Math.abs(offAlong) / wide, Math.abs(offUp) / tall) + 0.25 * (Math.abs(offAlong) / wide + Math.abs(offUp) / tall);
      if (away < nearest) {
        nearest = away;
        const lean = chance(column + across, row + level, seed + 5) - 0.5;
        const nod = chance(column + across, row + level, seed + 6) - 0.35;
        depth = chance(column + across, row + level, seed + 4) + lean * offAlong / wide * 1.1 - nod * offUp / tall * 0.9;
      }
    }
  }
  return depth;
}

// The free pinnacle: widest a third of the way up, overhanging its foot, drawn
// out to a blunt point. Levels of [height, half width, half depth, lean x].
const PINNACLE_LEVELS = [[-2, 6.6, 5.2, 0], [5, 6.2, 5, 0], [13, 6.8, 5.8, -0.4], [19, 8.2, 6.8, -0.8], [30, 8.2, 6.6, -0.6], [42, 7.2, 5.8, 0], [50, 6.2, 5, 0.6], [57, 5, 4.2, 1.4], [63, 3.6, 3.2, 2.3], [67, 2.2, 2, 3], [70, 0.7, 0.7, 3.4]];

// Adds the pinnacle.
export function addPinnacle(heap, detail) {
  const around = Math.round(detail * 2.3);
  const rowCount = Math.round(detail * 2.4);
  const rows = [];
  for (let row = 0; row <= rowCount; row += 1) {
    const height = -2 + (72 * row) / rowCount;
    let number = 1;
    while (number < PINNACLE_LEVELS.length - 1 && PINNACLE_LEVELS[number][0] < height) {
      number += 1;
    }
    const low = PINNACLE_LEVELS[number - 1];
    const high = PINNACLE_LEVELS[number];
    const share = Math.min(1, (height - low[0]) / (high[0] - low[0]));
    const level = low.map((value, index) => {
      return value + (high[index] - value) * share;
    });
    const numbers = [];
    for (let column = 0; column <= around; column += 1) {
      if (column === around) {
        numbers.push(numbers[0]);
        continue;
      }
      const angle = (column / around) * Math.PI * 2;
      // The noise must join up again after one turn, so it is read off a drum.
      const drum = Math.abs(((column / around) * 2) % 2 - 1) * 26;
      const stands = blocksAt(drum, height, 4.4, 17, 611) * 3 + blocksAt(drum + 90, height, 2.3, 6, 613) * 0.9 - 1.9;
      const squared = Math.pow(Math.pow(Math.abs(Math.cos(angle)), 3) + Math.pow(Math.abs(Math.sin(angle)), 3), -0.33);
      const fade = Math.min(1, level[1] / 3);
      const pointX = PINNACLE.x + level[3] + Math.cos(angle) * (level[1] * squared + stands * fade);
      const pointZ = PINNACLE.z - Math.sin(angle) * (level[2] * squared + stands * fade);
      numbers.push(heap.corner(pointX, height + stands * 0.5 * fade, pointZ, [KIND.rock, 0.86 + 0.12 * stands, 0.35, 0.6 + 0.4 * smoothStep(-2, 1.5, stands)]));
    }
    rows.push(numbers);
  }
  weave(heap, rows, false);
}

// Where the cliff's foot is at a share of its length, 0 to 1: { inner, outer,
// height, lean }, bent smoothly through its corners.
function cliffAt(share) {
  const place = share * (CLIFF.length - 1);
  const number = Math.min(CLIFF.length - 2, Math.floor(place));
  const along = place - number;
  const from = CLIFF[number];
  const to = CLIFF[number + 1];
  // A value on the way from one corner to the next.
  function between(first, second) {
    return first + (second - first) * along;
  }
  return {
    inner: [between(from.inner[0], to.inner[0]), between(from.inner[1], to.inner[1])],
    outer: [between(from.outer[0], to.outer[0]), between(from.outer[1], to.outer[1])],
    height: between(from.height, to.height),
    lean: between(from.lean, to.lean),
  };
}

// How far the face is drawn into the rock at a place, in metres: 0 nearly
// everywhere, a little round the door and the cave's mouth. The holes themselves
// are cut by the shader (openingAt in the look file), or their rims would be
// steps of the size of the cliff's squares.
function drawnIn(pointX, pointZ, up) {
  let inside = 9;
  if (Math.abs(pointX - DOOR.x) < 12) {
    const along = pointZ - DOOR.z;
    inside = Math.hypot((along + 0.22 * (up - DOOR.floor - 2.4)) / DOOR.halfWide, (up - DOOR.floor - 2.3) / DOOR.tall);
  }
  if (Math.abs(pointZ - MOUTH.z) < 12) {
    inside = Math.min(inside, Math.hypot((pointX - MOUTH.x) / MOUTH.halfWide, (up - MOUTH.floor - 2.2) / MOUTH.tall));
  }
  return 1.2 * smoothStep(1.6, 1, inside);
}

// How far across the cliff's top its rows of corners lie, 0 to 1: closest at the
// edge and round the hole over the chamber.
const TOP_SHARES = [0.012, 0.035, 0.065, 0.105, 0.155, 0.215, 0.285, 0.35, 0.4, 0.43, 0.455, 0.48, 0.505, 0.53, 0.555, 0.58, 0.61, 0.66, 0.73, 0.82, 0.91, 1];

// Adds a stretch of the cliff, from one share of its length to another: its face
// toward the bay, its top, and its back down into the mist.
export function addCliff(heap, fromShare, toShare, sizes) {
  const { cell } = sizes;
  const shares = TOP_SHARES.filter((share, index) => {
    return sizes.isFine || index % 2 === 1;
  });
  const topRows = shares.length;
  const columns = Math.max(2, Math.round((290 * (toShare - fromShare)) / cell));
  const faceRows = Math.round(52 / (cell * 1.1));
  const rows = [];
  // Corners that lie in the hole over the chamber; what lies between four of them is left out.
  const gone = new Set();
  for (let row = 0; row <= faceRows + topRows + 4; row += 1) {
    rows.push([]);
  }
  for (let column = 0; column <= columns; column += 1) {
    const share = fromShare + ((toShare - fromShare) * column) / columns;
    const here = cliffAt(share);
    const along = share * 290;
    let wayX = here.outer[0] - here.inner[0];
    let wayZ = here.outer[1] - here.inner[1];
    const width = Math.hypot(wayX, wayZ);
    wayX /= width;
    wayZ /= width;
    const height = Math.max(0.4, here.height + (blocksAt(along, 200, 13, 40, 623) - 0.5) * 9 * Math.min(1, here.height / 20));
    const boldness = Math.min(1, here.height / 24);
    let crest = 0;
    // The face, from under the ground to the edge.
    for (let row = 0; row <= faceRows; row += 1) {
      const up = -3 + (height + 3) * Math.pow(row / faceRows, 0.94);
      // Nothing stands in front of the door and the cave's mouth.
      const fromDoor = Math.hypot(here.inner[0] - DOOR.x, here.inner[1] - DOOR.z, (up - DOOR.floor - 2) * 0.7);
      const fromMouth = Math.hypot(here.inner[0] - MOUTH.x, here.inner[1] - MOUTH.z, (up - MOUTH.floor - 2) * 0.8);
      const calm = 0.12 + 0.88 * smoothStep(4, 12, fromDoor) * smoothStep(9, 18, fromMouth);
      const stands = calm * (blocksAt(along, up, 7.4, 36, 627) - 0.5) * 10 * boldness + (blocksAt(along + 40, up, 3.4, 11, 629) - 0.5) * 3 * calm * boldness + (fractalNoise(along * 0.5 + 9, up * 0.5 + 9, 631, 2) - 0.5) * 0.9;
      const share2 = Math.max(0, up) / 52;
      const round = 2.4 * smoothStep(height - 4, height, up);
      let out = stands + here.lean * share2 * 1.2 - 2.4 * share2 - round;
      crest = out;
      out -= drawnIn(here.inner[0], here.inner[1], up);
      const open = 0.3 + 0.7 * smoothStep(-4.4, 3, stands);
      rows[row].push(heap.corner(here.inner[0] - wayX * out, up, here.inner[1] - wayZ * out, [KIND.cliff, 0.78 + 0.06 * stands, 0.55, open]));
    }
    // The top: broad broken blocks, highest behind the edge.
    for (let row = 1; row <= topRows; row += 1) {
      const inward = shares[row - 1];
      const pointX = here.inner[0] - wayX * crest + (here.outer[0] - here.inner[0] + wayX * crest) * inward;
      const pointZ = here.inner[1] - wayZ * crest + (here.outer[1] - here.inner[1] + wayZ * crest) * inward;
      const swell = Math.sin(Math.min(1, inward * 1.15) * Math.PI) * 5 * boldness;
      const steps = (blocksAt(pointX, pointZ, 15, 14, 641) - 0.5) * 3 * boldness * smoothStep(0, 0.08, inward) * smoothStep(1, 0.85, inward);
      const fromHole = Math.hypot(pointX - LAIR.holeX, pointZ - LAIR.holeZ) / LAIR.holeRadius;
      const dip = 5 * smoothStep(1.25, 0.95, fromHole);
      // The edge is notched; further in the blocks of the top take over.
      const level = height + (here.height - height) * smoothStep(0, 0.32, inward);
      const lumps = (fractalNoise(pointX * 0.045 + 20, pointZ * 0.045 + 20, 643, 3) - 0.5) * 11 * boldness * smoothStep(0.03, 0.2, inward) * smoothStep(1, 0.8, inward);
      rows[faceRows + row].push(heap.corner(pointX, level + lumps + swell + steps - dip, pointZ, [KIND.cliff, 0.95, 1, 0.9]));
      if (fromHole < 1.02) {
        gone.add(rows[faceRows + row][column]);
      }
    }
    // The far side, which only shows from outside the bay.
    for (let row = 1; row <= 4; row += 1) {
      const down = row / 4;
      const up = height + (-6 - height) * down;
      const stands = (blocksAt(along + 300, up, 11, 16, 647) - 0.5) * 9 * boldness;
      rows[faceRows + topRows + row].push(heap.corner(here.outer[0] + wayX * (stands + down * 4), up, here.outer[1] + wayZ * (stands + down * 4), [KIND.cliff, 0.86, 0.5, 0.8]));
    }
  }
  weave(heap, rows, true, gone);
}

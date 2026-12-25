// The room of Hexahedron itself: six huge plastered sides with blocks, beams and stairs
// jutting out of all of them, a round target on each, and the dark cube in the middle.
//
// The room never moves. When it "turns", the camera and everybody in it go round instead,
// which looks the same, so the hard shadows only have to be worked out once.
//
// SIDES as in js/games/hexahedron-ops.js: 0 is down (-y), 1 up, 2 ahead (-z), 3 behind,
// 4 right (+x) and 5 left. Lengths are in metres.

import { seededRandom } from "./hexahedron-scene-paint.js";

export const HALF_ROOM = 22;
export const CUBE_SIZE = 9;
export const DISC_RADIUS = 4.2;

// For each side: the way it faces, and two directions along it.
export const SIDES = [
  { normal: [0, 1, 0], along: [1, 0, 0], up: [0, 0, -1] },
  { normal: [0, -1, 0], along: [1, 0, 0], up: [0, 0, 1] },
  { normal: [0, 0, 1], along: [1, 0, 0], up: [0, 1, 0] },
  { normal: [0, 0, -1], along: [-1, 0, 0], up: [0, 1, 0] },
  { normal: [-1, 0, 0], along: [0, 0, 1], up: [0, 1, 0] },
  { normal: [1, 0, 0], along: [0, 0, -1], up: [0, 1, 0] },
];

// What a face is made of, for the shader.
const PLASTER = 0;
const CARVED = 1;
const HOLED = 2;
const PANEL = 3;
const OPENING = 4;
const RINGS = 5;
const CUBE_FACE = 6;

// How many metres one plaster picture covers.
const PLASTER_METRES = 13;

/* ------------------------------------------------------------------ */
/* Building faces                                                       */
/* ------------------------------------------------------------------ */

function cross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function normalised(vector) {
  const length = Math.hypot(vector[0], vector[1], vector[2]);
  return [vector[0] / length, vector[1] / length, vector[2] / length];
}

// Collects faces for one mesh.
function createFaces() {
  const positions = [];
  const normals = [];
  const uvs = [];
  const faces = [];
  const kinds = [];
  const shades = [];

  // Adds a triangle or a four-cornered face, corners anticlockwise from its front.
  // `look`: { kind, side, shade, spots (each corner's place on the face, 0 to 1), uvs }.
  function addFace(corners, look) {
    const normal = normalised(cross(
      corners[1].map((value, axis) => { return value - corners[0][axis]; }),
      corners[2].map((value, axis) => { return value - corners[0][axis]; }),
    ));
    let order = [0, 1, 2];
    if (corners.length === 4) {
      order = [0, 1, 2, 0, 2, 3];
    }
    for (const corner of order) {
      positions.push(...corners[corner]);
      normals.push(...normal);
      uvs.push(...look.uvs[corner]);
      faces.push(...look.spots[corner]);
      kinds.push(look.kind, look.side);
      shades.push(look.shade);
    }
  }

  return {
    addFace,
    // Makes the geometry.
    build(THREE) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
      geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(normals), 3));
      geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
      geometry.setAttribute("face", new THREE.BufferAttribute(new Float32Array(faces), 2));
      geometry.setAttribute("kind", new THREE.BufferAttribute(new Float32Array(kinds), 2));
      geometry.setAttribute("shade", new THREE.BufferAttribute(new Float32Array(shades), 1));
      return geometry;
    },
  };
}

// The place in the room of a spot on a side: `across` and `up` from its middle, `out` from
// its surface into the room.
export function placeOnSide(side, across, up, out) {
  const { normal, along, up: upward } = SIDES[side];
  return [0, 1, 2].map((axis) => {
    return normal[axis] * (out - HALF_ROOM) + along[axis] * across + upward[axis] * up;
  });
}

const UNIT_CORNERS = [[0, 0], [1, 0], [1, 1], [0, 1]];

// Adds a box standing on (or floating off) a side. `box`: { from, to } as [across, up, out].
// `ends` says what its far end is made of, `shade` how pale it is.
function addBox(faces, side, { from, to }, { ends = PLASTER, shade = 1, slip = 0 }) {
  const size = [0, 1, 2].map((axis) => { return to[axis] - from[axis]; });
  // Each face by its fixed axis and which end of it, with the two axes along it.
  const sheets = [
    { axis: 0, isFar: true, first: 1, second: 2 }, { axis: 0, isFar: false, first: 2, second: 1 },
    { axis: 1, isFar: true, first: 2, second: 0 }, { axis: 1, isFar: false, first: 0, second: 2 },
    { axis: 2, isFar: true, first: 0, second: 1 }, { axis: 2, isFar: false, first: 1, second: 0 },
  ];
  for (const { axis, isFar, first, second } of sheets) {
    const corners = [];
    const uvs = [];
    for (const [one, two] of UNIT_CORNERS) {
      const spot = [0, 0, 0];
      spot[axis] = from[axis];
      if (isFar) {
        spot[axis] = to[axis];
      }
      spot[first] = from[first] + one * size[first];
      spot[second] = from[second] + two * size[second];
      corners.push(placeOnSide(side, spot[0], spot[1], spot[2]));
      uvs.push([(spot[first] + slip * 3.1) / PLASTER_METRES, (spot[second] + slip * 7.7 + axis * 4.3) / PLASTER_METRES]);
    }
    let kind = PLASTER;
    if (axis === 2 && isFar) {
      kind = ends;
    }
    if (ends === HOLED && axis !== 2) {
      kind = HOLED;
    }
    faces.addFace(corners, { kind, side, shade, spots: UNIT_CORNERS, uvs });
  }
}

// A round shape on a side, from its outline: [radius, out] pairs from the outside in.
function addRound(faces, side, outline, { segments, shade }) {
  for (let step = 0; step < segments; step += 1) {
    const angles = [step, step + 1].map((count) => { return (count / segments) * Math.PI * 2; });
    for (let ring = 0; ring < outline.length - 1; ring += 1) {
      const [outerRadius, outerOut] = outline[ring];
      const [innerRadius, innerOut] = outline[ring + 1];
      const rims = [[outerRadius, outerOut, angles[0]], [outerRadius, outerOut, angles[1]], [innerRadius, innerOut, angles[1]], [innerRadius, innerOut, angles[0]]];
      let corners = rims;
      if (innerRadius === 0) {
        corners = rims.slice(0, 3);
      }
      let kind = PLASTER;
      if (ring === outline.length - 2) {
        kind = RINGS;
      }
      faces.addFace(corners.map(([radius, out, angle]) => {
        return placeOnSide(side, Math.cos(angle) * radius, Math.sin(angle) * radius, out);
      }), {
        kind,
        side,
        shade,
        spots: corners.map(([radius, , angle]) => {
          return [0.5 + (Math.cos(angle) * radius) / (2 * DISC_RADIUS), 0.5 + (Math.sin(angle) * radius) / (2 * DISC_RADIUS)];
        }),
        uvs: corners.map(([radius, out, angle]) => {
          return [(angle * 5) / PLASTER_METRES, (radius + out) / PLASTER_METRES];
        }),
      });
    }
  }
}

// A great slab whose one long edge has broken away, showing the rough stone inside.
function addTornSlab(faces, side, { across, up, out, length, width, thick, facing }, random) {
  const rows = 130;
  const columns = 18;
  const bites = Array.from({ length: 7 }, () => {
    return { at: random() * length, size: 0.8 + random() * 2.6, depth: 0.5 + random() * 2.1 };
  });
  // How far the edge has crumbled at a height, before the small roughness.
  function crumbled(distance) {
    let depth = 0.35 + 0.3 * Math.sin(distance * 1.7) * Math.sin(distance * 0.61 + 2);
    for (const bite of bites) {
      depth += bite.depth * Math.exp(-(((distance - bite.at) / bite.size) ** 2));
    }
    return Math.min(depth, width * 0.7);
  }
  // Lumps of every size: big hollows, then smaller and smaller stones.
  const waves = Array.from({ length: 22 }, (unused, index) => {
    const often = 0.7 * 1.24 ** index;
    return { along: often * (0.5 + random()), through: often * (random() - 0.5) * 2, start: random() * 7, size: 0.42 / often ** 0.62 };
  });
  function lumpAt(distance, through) {
    let lump = 0;
    for (const wave of waves) {
      lump += (Math.abs(Math.sin(distance * wave.along + through * wave.through + wave.start)) - 0.62) * wave.size;
    }
    return lump;
  }
  const edge = [];
  for (let row = 0; row <= rows; row += 1) {
    const distance = (row / rows) * length;
    edge.push(Array.from({ length: columns + 1 }, (unused, column) => {
      const share = column / columns;
      const bulge = Math.sin(share * Math.PI) * 0.35;
      const rough = lumpAt(distance, (share - 0.5) * thick);
      return [across + facing * (width - crumbled(distance) + bulge + rough), up + (share - 0.5) * thick, out + distance];
    }));
  }
  // One face the right way round for the side the slab's edge is on.
  function addPatch(corners, shade) {
    let ordered = corners;
    if (facing < 0) {
      ordered = corners.slice().reverse();
    }
    faces.addFace(ordered.map((corner) => { return placeOnSide(side, ...corner); }), {
      kind: PLASTER,
      side,
      shade,
      spots: UNIT_CORNERS,
      uvs: ordered.map((corner) => { return [(corner[0] + corner[1]) / PLASTER_METRES, (corner[2] + corner[1]) / PLASTER_METRES]; }),
    });
  }
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const lump = lumpAt((row / rows) * length, (column / columns - 0.5) * thick);
      addPatch([edge[row][column], edge[row][column + 1], edge[row + 1][column + 1], edge[row + 1][column]], Math.min(Math.max(0.62 + lump * 0.55, 0.16), 1.1));
    }
    // The straight edge.
    const back = [edge[row][0], edge[row + 1][0], edge[row + 1][columns], edge[row][columns]].map((corner) => { return [across, corner[1], corner[2]]; });
    addPatch(back, 1);
    // The two flat faces, from the straight edge to the broken one.
    for (const [column, isTop] of [[columns, true], [0, false]]) {
      const start = edge[row][column];
      const end = edge[row + 1][column];
      const corners = [[across, start[1], start[2]], start, end, [across, end[1], end[2]]];
      if (isTop) {
        corners.reverse();
      }
      addPatch(corners, 1);
    }
  }
  const end = edge[rows];
  for (let column = 0; column < columns; column += 1) {
    addPatch([[across, end[column][1], end[column][2]], end[column], end[column + 1], [across, end[column + 1][1], end[column + 1][2]]], 0.9);
  }
}

/* ------------------------------------------------------------------ */
/* Where everything goes                                                */
/* ------------------------------------------------------------------ */

// Lines of sight that must stay clear, for somebody standing on side `floor` and looking at
// side `front`: from the camera to the target, the smoke, the cube and the places to stand.
export const EYE = { back: 16.5, height: 5 };

// The six places to stand, as [right, back] from the middle plate, in the order of the rules:
// front left, front right, right, back right, back left, left.
export const SPOT_PLACES = [[-4.6, -7.2], [4.6, -7.2], [8.8, -0.4], [4.8, 5.6], [-4.8, 5.6], [-8.8, -0.4]];

// How near the middle of the room the camera swings while the room turns.
const TURN_RADIUS = 11;
// How much room it needs on its way.
const TURN_CLEARANCE = 1.7;

// Where the camera is at `share` (0 to 1) of a turn of the room, put into `result`. All three
// are { position, quaternion }. The camera goes round the middle of the room as if it were
// fixed to the end of a stick, so that the whole room seems to turn round you.
export function turnView(start, end, share, result) {
  const startLength = start.position.length();
  const endLength = end.position.length();
  const swing = Math.sin(share * Math.PI) ** 0.65;
  const distance = (startLength + (endLength - startLength) * share) * (1 - swing) + TURN_RADIUS * swing;
  // Where the middle of the room is, as the camera sees it, at the start and at the end.
  const first = start.position.clone().normalize().applyQuaternion(start.quaternion.clone().invert());
  const last = end.position.clone().normalize().applyQuaternion(end.quaternion.clone().invert());
  result.quaternion.copy(start.quaternion).slerp(end.quaternion, share);
  result.position.copy(first.lerp(last, share)).normalize().multiplyScalar(distance).applyQuaternion(result.quaternion);
}

// Places the camera passes while the room turns, for every way the room can lie, every wall
// that can become the floor, and somebody who looks ahead or at that wall when it starts.
function turnPlaces(THREE) {
  const places = new Map();
  const result = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion() };
  // The camera of somebody who stands on `floor` with `front` ahead, and looks at `faced`.
  function viewOf(floor, faced) {
    const upward = new THREE.Vector3(...SIDES[floor].normal);
    const back = new THREE.Vector3(...SIDES[faced].normal);
    const basis = new THREE.Matrix4().makeBasis(upward.clone().cross(back), upward, back);
    return {
      position: upward.clone().multiplyScalar(EYE.height - HALF_ROOM).addScaledVector(back, EYE.back),
      quaternion: new THREE.Quaternion().setFromRotationMatrix(basis),
    };
  }
  function addTurn(start, end) {
    for (let step = 2; step <= 38; step += 1) {
      turnView(start, end, step / 40, result);
      const place = result.position.toArray();
      places.set(place.map((value) => { return Math.round(value * 2); }).join(" "), place);
    }
  }
  const opposite = (side) => { return side + 1 - 2 * (side % 2); };
  for (let floor = 0; floor < 6; floor += 1) {
    for (let front = 0; front < 6; front += 1) {
      if (Math.floor(front / 2) === Math.floor(floor / 2)) {
        continue;
      }
      const beside = [0, 1, 2, 3, 4, 5].filter((side) => {
        return Math.floor(side / 2) !== Math.floor(floor / 2) && Math.floor(side / 2) !== Math.floor(front / 2);
      });
      // As turnFrame() in js/games/hexahedron-ops.js: the wall that becomes the floor, and
      // what is ahead after that.
      const turns = [[front, opposite(floor)], [opposite(front), floor], [beside[0], front], [beside[1], front]];
      for (const [wall, ahead] of turns) {
        const end = viewOf(wall, ahead);
        for (const start of [viewOf(floor, front), viewOf(floor, wall)]) {
          addTurn(start, end);
          // Half a turn can go either way round.
          if (Math.abs(start.quaternion.dot(end.quaternion)) < 0.01) {
            const { x, y, z, w } = end.quaternion;
            addTurn(start, { position: end.position, quaternion: new THREE.Quaternion(-x, -y, -z, -w) });
          }
        }
      }
    }
  }
  return Array.from(places.values());
}

function sightLines() {
  const lines = [];
  for (let floor = 0; floor < 6; floor += 1) {
    for (let front = 0; front < 6; front += 1) {
      if (Math.floor(front / 2) === Math.floor(floor / 2)) {
        continue;
      }
      const upward = SIDES[floor].normal;
      const back = SIDES[front].normal;
      const beside = cross(upward, back);
      // A place by how far right, up and back it is.
      const spot = (right, height, behind) => {
        return [0, 1, 2].map((axis) => {
          return beside[axis] * right + upward[axis] * (height - HALF_ROOM) + back[axis] * behind;
        });
      };
      const eye = spot(0, EYE.height, EYE.back);
      const targets = [[0, HALF_ROOM + 3.5, -21], [-3.4, HALF_ROOM, -20.5], [3.4, HALF_ROOM, -20.5], [0, 2, -17], [0, 5, -17], [0, HALF_ROOM - 3, 3], [-3, HALF_ROOM - 4, 0], [3, HALF_ROOM - 4, 0]];
      for (const [right, behind] of SPOT_PLACES) {
        targets.push([right, 0.4, behind], [right - 1.4, 2.6, behind], [right + 1.4, 2.6, behind]);
      }
      for (const target of targets) {
        lines.push([eye, spot(...target)]);
      }
    }
  }
  return lines;
}

// Whether the line from `start` to `end` goes through a box in the room.
function crosses(line, low, high) {
  let enter = 0;
  let leave = 1;
  for (let axis = 0; axis < 3; axis += 1) {
    const start = line[0][axis];
    const change = line[1][axis] - start;
    if (Math.abs(change) < 1e-6) {
      if (start < low[axis] || start > high[axis]) {
        return false;
      }
    } else {
      const first = (low[axis] - start) / change;
      const second = (high[axis] - start) / change;
      enter = Math.max(enter, Math.min(first, second));
      leave = Math.min(leave, Math.max(first, second));
    }
  }
  return enter <= leave;
}

// The broken slabs. Nothing else stands where they do. `length` is the room kept free for
// one; `reach` is how far the stone comes out when that is less, so that the camera passes
// over it while the room turns.
const TORN_SLABS = [
  { side: 0, across: 17.5, up: 7.4, out: 0, length: 20, reach: 15.5, width: 5.6, thick: 2.6, facing: -1 },
  { side: 2, across: -19, up: -11, out: 0, length: 13, width: 5, thick: 2.2, facing: 1 },
  { side: 4, across: 16, up: 13, out: 0, length: 14, width: 5, thick: 2.4, facing: -1 },
];

// Builds all six sides. Returns the faces of the blocks and of the shell round them.
function buildRoom(THREE, seed) {
  const random = seededRandom(seed);
  const flightPlaces = turnPlaces(THREE);
  const shell = createFaces();
  const blocks = createFaces();
  const lines = sightLines();

  // The box's lowest and highest corners in the room, a little bigger by `margin`.
  function bounds(side, box, margin) {
    const one = placeOnSide(side, ...box.from);
    const other = placeOnSide(side, ...box.to);
    return {
      low: one.map((value, axis) => { return Math.min(value, other[axis]) - margin; }),
      high: one.map((value, axis) => { return Math.max(value, other[axis]) + margin; }),
    };
  }

  const slabs = TORN_SLABS.map(({ side, across, up, length, width, thick, facing }) => {
    return bounds(side, { from: [across, up - thick / 2, 0], to: [across + facing * width, up + thick / 2, length] }, 0.3);
  });

  // Whether a box may stand there: clear of every line of sight and of the big cube.
  function isFree(side, box) {
    const { low, high } = bounds(side, box, 0.7);
    const reach = CUBE_SIZE / 2 + 3;
    if (low.every((value, axis) => { return value < reach && high[axis] > -reach; })) {
      return false;
    }
    const meetsSlab = slabs.some((slab) => {
      return slab.low.every((value, axis) => { return value < high[axis] && slab.high[axis] > low[axis]; });
    });
    return !meetsSlab && !lines.some((line) => { return crosses(line, low, high); });
  }

  // Whether the camera would fly into a box while the room turns.
  function isInTheWay(side, box) {
    const { low, high } = bounds(side, box, TURN_CLEARANCE);
    return flightPlaces.some((place) => {
      return place.every((value, axis) => { return value > low[axis] && value < high[axis]; });
    });
  }

  // The box, or as much of it as stays out of the camera's way: one that floats moves back
  // towards its side, and one that juts out gets shorter. Null when nothing is left.
  function clearOfCamera(side, box) {
    let { from, to } = box;
    while (isInTheWay(side, { from, to })) {
      if (from[2] > 0) {
        from = [from[0], from[1], from[2] - 1];
      }
      to = [to[0], to[1], to[2] - 1];
      if (from[2] < 0 || to[2] - from[2] < 1.2) {
        return null;
      }
    }
    if (from[2] !== box.from[2] && !isFree(side, { from, to })) {
      return null;
    }
    return { from, to };
  }

  // Tries places until one is free. `make` gives a box.
  function tryBox(side, make, look) {
    for (let attempt = 0; attempt < 60; attempt += 1) {
      const box = make();
      if (isFree(side, box)) {
        const slip = random() * 9;
        const cleared = clearOfCamera(side, box);
        if (cleared !== null) {
          addBox(blocks, side, cleared, { ...look, slip });
        }
        return box;
      }
    }
    return null;
  }

  function between(low, high) {
    return low + random() * (high - low);
  }

  // A box from its middle on the side, its size and how far out it starts.
  function boxAt(across, up, wide, tall, start, long) {
    return { from: [across - wide / 2, up - tall / 2, start], to: [across + wide / 2, up + tall / 2, start + long] };
  }

  for (let side = 0; side < 6; side += 1) {
    // The side itself, in nine sheets so the plaster never lines up with the next side's.
    for (let column = 0; column < 3; column += 1) {
      for (let row = 0; row < 3; row += 1) {
        const step = (HALF_ROOM * 2) / 3;
        const corners = UNIT_CORNERS.map(([one, two]) => { return [-HALF_ROOM + (column + one) * step, -HALF_ROOM + (row + two) * step]; });
        shell.addFace(corners.map(([across, up]) => { return placeOnSide(side, across, up, 0); }), {
          kind: PLASTER,
          side,
          shade: 0.92,
          spots: UNIT_CORNERS,
          uvs: corners.map(([across, up]) => { return [across / PLASTER_METRES + side * 0.37, up / PLASTER_METRES + side * 0.61]; }),
        });
      }
    }
    addRound(blocks, side, [[5.5, 0], [5.5, 0.4], [5.15, 0.42], [5.15, 0.68], [4.8, 0.7], [4.8, 0.95], [DISC_RADIUS, 0.98], [DISC_RADIUS, 0.62], [0, 0.62]], { segments: 72, shade: 0.4 });

    // Great slabs, as deep as a house.
    for (let count = 0; count < 4; count += 1) {
      tryBox(side, () => { return boxAt(between(-20, 20), between(-20, 20), between(4, 8.5), between(3.5, 7.5), 0, between(4, 12)); }, { shade: [0.16, 0.95, 0.22, 0.85][count] });
    }
    // Square pillars.
    for (let count = 0; count < 7; count += 1) {
      const wide = between(1.6, 3);
      let ends = PLASTER;
      if (random() < 0.45) {
        ends = CARVED;
      }
      let shade = between(0.7, 1);
      if (count % 3 === 0) {
        shade = 0.24;
      }
      tryBox(side, () => { return boxAt(between(-20.5, 20.5), between(-20.5, 20.5), wide, wide, 0, between(4, 13)); }, { ends, shade });
    }
    // Long thin beams with pale ends.
    for (let count = 0; count < 4; count += 1) {
      tryBox(side, () => { return boxAt(between(-20, 20), between(-20, 20), 0.75, 0.75, 0, between(8, 16)); }, { ends: CARVED, shade: 0.55 });
    }
    // Blocks that float.
    for (let count = 0; count < 6; count += 1) {
      let wide = between(1.4, 3.6);
      let ends = PLASTER;
      if (count < 2) {
        ends = HOLED;
        wide = between(1.3, 1.9);
      }
      tryBox(side, () => { return boxAt(between(-17, 17), between(-17, 17), wide, wide * between(0.8, 1.15), between(3, 13), wide * between(0.9, 2.2)); }, { ends, shade: between(0.8, 1.05) });
    }
    // Two flights of shallow stairs that lead nowhere.
    for (let flight = 0; flight < 2; flight += 1) {
      const wide = between(4, 7);
      const steps = 14;
      const run = 0.55;
      const rise = 0.3;
      let start = null;
      for (let attempt = 0; attempt < 60 && start === null; attempt += 1) {
        const candidate = [between(-20, 20 - wide), between(-20, 20 - steps * run)];
        if (isFree(side, { from: [...candidate, 0], to: [candidate[0] + wide, candidate[1] + steps * run, steps * rise] })) {
          start = candidate;
        }
      }
      if (start !== null) {
        for (let step = 0; step < steps; step += 1) {
          addBox(blocks, side, { from: [start[0], start[1] + step * run, 0], to: [start[0] + wide, start[1] + (step + 1) * run, (step + 1) * rise] }, { shade: 0.95, slip: flight * 3 });
        }
      }
    }
    // A bright, oily window beside the target, half hidden behind its rim, and a far opening.
    if (side === 2 || side === 3 || side === 5) {
      const across = [0, 0, -5.5, 4.5, 0, -4.5][side];
      const up = [0, 0, 4.6, 5, 0, 5.4][side];
      addWindow(shell, side, { across, up, wide: 10.5, tall: 11.5, kind: PANEL });
    }
    for (let count = 0; count < 2; count += 1) {
      addWindow(shell, side, { across: between(-19, 19), up: between(10, 19) * Math.sign(random() - 0.5), wide: between(1.6, 3), tall: between(4, 7), kind: OPENING });
    }
  }
  // Broken slabs, on three of the sides.
  for (const slab of TORN_SLABS) {
    let { length } = slab;
    if (slab.reach !== undefined) {
      length = slab.reach;
    }
    addTornSlab(blocks, slab.side, { ...slab, length }, random);
  }
  return { shell, blocks };
}

// A window: a glowing sheet just off the side.
function addWindow(faces, side, { across, up, wide, tall, kind }) {
  const corners = UNIT_CORNERS.map(([one, two]) => { return [across + (one - 0.5) * wide, up + (two - 0.5) * tall]; });
  faces.addFace(corners.map(([acrossAt, upAt]) => { return placeOnSide(side, acrossAt, upAt, 0.05 + kind * 0.01); }), {
    kind,
    side,
    shade: 1,
    spots: UNIT_CORNERS,
    uvs: corners.map(([acrossAt, upAt]) => { return [acrossAt / PLASTER_METRES + side * 0.3, upAt / PLASTER_METRES]; }),
  });
}

/* ------------------------------------------------------------------ */
/* The light                                                            */
/* ------------------------------------------------------------------ */

// Shared by every shader in the room. One half of the room is cold and the other hot:
//   roomWarmth(place)   0 in the cold half, 1 in the hot one
//   lightTint(place)    the colour of light that falls there
//   hazeTint(place)     the colour of the haze there
const SPOT_LIST = SPOT_PLACES.map(([right, back]) => { return `vec2(${right.toFixed(2)}, ${back.toFixed(2)})`; }).join(", ");

export const LIGHT_CODE = `
  uniform float uCharge;
  uniform vec3 uFloorUp;
  uniform vec3 uFloorRight;
  uniform float uSpotLight[6];
  float roomWarmth(vec3 place) {
    float across = dot(place, vec3(0.80, -0.22, -0.42)) / ${HALF_ROOM.toFixed(1)};
    across += 0.12 * sin(place.y * 0.16 + place.z * 0.09);
    return smoothstep(-0.52, 0.46, across) * (1.0 - uCharge);
  }
  vec3 lightTint(vec3 place) {
    vec3 colour = mix(vec3(0.20, 0.72, 1.10), vec3(1.30, 0.36, 0.46), roomWarmth(place));
    return mix(colour, vec3(0.16, 0.52, 1.75), uCharge * 0.85);
  }
  vec3 hazeTint(vec3 place) {
    float warmth = roomWarmth(place);
    vec3 colour = mix(vec3(0.022, 0.085, 0.165), vec3(0.205, 0.050, 0.098), warmth);
    colour += vec3(0.030, 0.0, 0.060) * warmth * (1.0 - warmth) * 4.0;
    return mix(colour, vec3(0.004, 0.040, 0.29), uCharge * 0.9);
  }
  // The stage round the plate in the middle: x and y are where a place is on it (right and
  // back), z its height above the floor.
  vec3 onStage(vec3 place) {
    return vec3(dot(place, uFloorRight), dot(place, cross(uFloorRight, uFloorUp)), dot(place, uFloorUp) + ${HALF_ROOM.toFixed(1)});
  }
  // How much of the slanting light over the lit places to stand reaches a place: hard-edged
  // slabs of it, so that anybody can see which places are lit.
  float stageLight(vec3 spot) {
    float light = 0.0;
    vec2 places[6] = vec2[6](${SPOT_LIST});
    for (int index = 0; index < 6; index++) {
      vec2 away = spot.xy - places[index] - vec2(0.42, -0.30) * spot.z;
      float turn = 0.30 + float(index) * 0.9;
      vec2 turned = abs(vec2(away.x * cos(turn) + away.y * sin(turn), away.y * cos(turn) - away.x * sin(turn)));
      light += uSpotLight[index] * step(turned.x, 2.25) * step(turned.y, 1.75);
    }
    return min(light, 1.0);
  }
`;

// The haze is thin close by and thickens with distance, so near blocks stay dark and sharp.
const HAZE_DENSITY = 0.0265;

// applyHaze(colour, place): what is left of a colour after the haze, with the beams of
// light that hang in it. HAZE_STEPS is how many places along the way are looked at.
const HAZE_CODE = `
  uniform mat4 roomShadow[2];
  float litShare(vec3 place) {
    #if defined( USE_SHADOWMAP ) && HAZE_STEPS > 0
      vec4 first = roomShadow[0] * vec4(place, 1.0);
      vec4 second = roomShadow[1] * vec4(place, 1.0);
      return texture(directionalShadowMap[0], vec3(first.xy, first.z - 0.001)) + texture(directionalShadowMap[1], vec3(second.xy, second.z - 0.001));
    #else
      return 0.5;
    #endif
  }
  vec3 applyHaze(vec3 colour, vec3 place) {
    vec3 way = place - cameraPosition;
    float distance = length(way);
    vec3 beams = vec3(0.0);
    #if HAZE_STEPS > 0
      float start = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
      float each = distance / float(HAZE_STEPS);
      for (int index = 0; index < HAZE_STEPS; index++) {
        float along = (float(index) + start) * each;
        vec3 spot = cameraPosition + way * (along / distance);
        float depth = along * ${HAZE_DENSITY};
        float clear = exp(-depth * depth);
        beams += (hazeTint(spot) * 0.95 + lightTint(spot) * 0.15 * litShare(spot)) * clear * 2.0 * depth * each * ${HAZE_DENSITY};
      }
    #else
      vec3 middle = cameraPosition + way * 0.6;
      beams = (hazeTint(middle) * 0.95 + lightTint(middle) * 0.1) * (1.0 - exp(-pow(distance * ${HAZE_DENSITY}, 2.0)));
    #endif
    return colour * exp(-pow(distance * ${HAZE_DENSITY}, 2.0)) + beams;
  }
`;

const VERTEX_VARYINGS = `
  attribute vec2 face;
  attribute vec2 kind;
  attribute float shade;
  varying vec2 vFace;
  flat varying vec2 vKind;
  varying float vShade;
  varying vec3 vPlace;
`;

const SURFACE_CODE = `
  uniform sampler2D uCarving;
  uniform float uSideGlow[6];
  uniform float uFaceGlow[6];
  uniform float uSeconds;
  varying vec2 vFace;
  flat varying vec2 vKind;
  varying float vShade;
  varying vec3 vPlace;

  bool isKind(float wanted) {
    return abs(vKind.x - wanted) < 0.5;
  }

  // The distance from the edge of a line, as 1 on it and 0 beside it, never thinner than a pixel.
  float lineAt(float distance, float halfWidth) {
    float soft = max(fwidth(distance), 0.00001);
    return (1.0 - smoothstep(halfWidth, halfWidth + soft * 1.5, abs(distance))) * min(1.0, halfWidth * 2.0 / max(soft, 0.00001));
  }

  // Oil on water: cream light with bands of pink, cyan and gold where it lies thicker.
  vec3 oilyLight(vec2 spot, vec2 paint) {
    float slow = textureLod(map, paint * 0.20 + vec2(uSeconds * 0.0008, 0.3), 5.0).r;
    float other = textureLod(map, paint * vec2(0.42, 0.16) + 0.4, 4.0).r;
    float thickness = slow * 3.4 + other * 2.6 + spot.y * 0.5;
    vec3 bands = 0.5 + 0.5 * cos(6.28318 * (thickness + vec3(0.0, 0.36, 0.67)));
    float patches = smoothstep(0.60, 0.70, other * 0.5 + slow * 0.62);
    vec3 cream = vec3(1.55, 1.42, 1.22) * (0.72 + 0.5 * slow);
    return mix(cream, bands * 1.7, patches * 0.62);
  }
`;

const DIFFUSE_CODE = `
  #include <map_fragment>
  float broadPlaster = texture2D(map, vMapUv).r;
  float finePlaster = texture2D(map, vMapUv * 4.3 + 0.17).r;
  float flaked = texture2D(map, vMapUv).b;
  float wear = broadPlaster * 0.75 + finePlaster * 0.4;
  diffuseColor.rgb = vec3(0.70, 0.67, 0.66) * (0.42 + wear * 0.62) * vShade;
  vec2 fromEdge = min(vFace, 1.0 - vFace);
  vec3 glowing = vec3(0.0);
  if (isKind(1.0)) {
    float cut = texture2D(uCarving, vFace).r;
    diffuseColor.rgb = mix(vec3(0.86, 0.50, 0.27) * (0.5 + wear * 0.6), vec3(0.20, 0.09, 0.05), cut * 0.75);
    glowing = vec3(0.46, 0.235, 0.115) * (1.0 - cut * 0.8) * wear;
  } else if (isKind(2.0)) {
    // A pale cube with a square hole and one thin ring on every face.
    vec2 hole = abs(vFace - vec2(0.56, 0.6));
    float inHole = step(max(hole.x, hole.y), 0.13);
    float ring = lineAt(length(vFace - 0.5) - 0.4, 0.003);
    diffuseColor.rgb = mix(vec3(0.86, 0.66, 0.50) * (0.5 + wear * 0.6), vec3(0.02), max(inHole, ring * 0.5));
    glowing = diffuseColor.rgb * vec3(0.22, 0.17, 0.15);
  } else if (isKind(3.0)) {
    diffuseColor.rgb = vec3(0.05);
    glowing = oilyLight(vFace, vMapUv) * (0.35 + 0.65 * smoothstep(0.0, 0.10, min(fromEdge.x, fromEdge.y)));
  } else if (isKind(4.0)) {
    diffuseColor.rgb = vec3(0.05);
    glowing = lightTint(vPlace) * (0.6 + 2.6 * smoothstep(0.0, 1.0, vFace.y)) + vec3(0.5) * vFace.y;
  } else if (isKind(5.0)) {
    // The target: thin bright rings, closer to white in the middle.
    float radius = length(vFace - 0.5) * 2.0;
    float glow = 0.0;
    for (int side = 0; side < 6; side++) {
      if (abs(float(side) - vKind.y) < 0.5) {
        glow = uSideGlow[side];
      }
    }
    float wave = abs(fract(radius * 13.0) - 0.5) * 2.0;
    float soft = max(fwidth(radius * 13.0) * 1.2, 0.00001);
    float ring = smoothstep(0.62 - soft, 0.62 + soft, wave) * smoothstep(1.02, 0.94, radius);
    ring = mix(ring, 0.38, smoothstep(0.45, 1.1, soft));
    vec3 light = mix(lightTint(vPlace), vec3(1.0, 1.05, 1.1), 0.72);
    glowing = light * (ring * (0.65 + 1.5 * exp(-radius * radius * 5.0)) + 0.16 + 0.7 * exp(-radius * radius * 9.0)) * glow * 1.6;
    diffuseColor.rgb *= mix(0.55, 1.35, ring);
  } else if (isKind(6.0)) {
    float glow = 0.0;
    for (int side = 0; side < 6; side++) {
      if (abs(float(side) - vKind.y) < 0.5) {
        glow = uFaceGlow[side];
      }
    }
    vec2 fromMiddle = vFace - 0.5;
    float ring = lineAt(length(fromMiddle) - 0.31, 0.0052);
    // A chord across the ring, a little off its middle.
    vec2 across = vec2(cos(0.7), sin(0.7));
    float chord = lineAt(dot(fromMiddle, across) - 0.13, 0.0036) * step(length(fromMiddle), 0.31);
    // Worn metal plates.
    vec2 plates = abs(fract(vFace * 3.0) - 0.5);
    float seam = smoothstep(0.485, 0.5, max(plates.x, plates.y));
    diffuseColor.rgb = mix(vec3(0.030, 0.012, 0.011), vec3(0.34, 0.17, 0.085), glow) * (0.35 + wear) * (1.0 - seam * 0.6);
    glowing = vec3(0.62, 0.95, 1.15) * max(ring, chord) * mix(0.10, 3.4, glow) + vec3(0.13, 0.060, 0.028) * glow * wear;
  } else {
    // Oily stains, as if colour had soaked into the plaster.
    float stain = smoothstep(0.70, 0.84, textureLod(map, vMapUv * 0.33 + 0.61, 3.0).r);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.28, 0.46) * wear, stain * 0.4);
    diffuseColor.rgb *= 1.0 - flaked * 0.22;
  }
`;

// The openings the light falls through, as [across, up, wide, tall, turn] on a sheet that
// stands in front of each light. Everything else on the sheet is dark.
const LIGHT_HOLES = [
  [[-15, 9, 13, 9, 0.1], [4, 16, 9, 12, 0.1], [15, -2, 8, 15, 0.1], [-4, -6, 11, 7, 0.1], [-14, -13, 9, 16, 0.1], [7, -20, 12, 8, 0.1], [-2, 3.5, 5, 5, 0.1], [24, 14, 8, 8, 0.1]],
  [[12, 11, 12, 10, -0.16], [-9, 14, 10, 8, -0.16], [-14, -5, 9, 12, -0.16], [6, -9, 10, 8, -0.16], [21, -7, 8, 9, -0.16], [-3, -20, 11, 7, -0.16], [1, 3, 5, 4, -0.16], [-25, 8, 7, 8, -0.16]],
];
const LIGHT_WAYS = [[0.62, 0.66, 0.43], [-0.55, -0.52, -0.65]];

// A dark sheet with openings, drawn only into the shadows. Small squares, minus the ones
// whose middle is in an opening.
function makeSheet(THREE, holes) {
  const step = 0.5;
  const reach = 44;
  const positions = [];
  function isOpen(x, y) {
    return holes.some(([across, up, wide, tall, turn]) => {
      const alongX = (x - across) * Math.cos(turn) + (y - up) * Math.sin(turn);
      const alongY = (y - up) * Math.cos(turn) - (x - across) * Math.sin(turn);
      return Math.abs(alongX) < wide * 0.62 && Math.abs(alongY) < tall * 0.62;
    });
  }
  // Runs of dark squares become one strip each.
  for (let y = -reach; y < reach; y += step) {
    let start = null;
    for (let x = -reach; x <= reach; x += step) {
      const isDark = x < reach && !isOpen(x + step / 2, y + step / 2);
      if (isDark && start === null) {
        start = x;
      }
      if (!isDark && start !== null) {
        positions.push(start, y, 0, x, y, 0, x, y + step, 0, start, y, 0, x, y + step, 0, start, y + step, 0);
        start = null;
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  return geometry;
}

/* ------------------------------------------------------------------ */
/* The room                                                             */
/* ------------------------------------------------------------------ */

const HAZE_STEP_COUNTS = { high: 18, medium: 11, low: 0 };
const SHADOW_SIZES = { high: 4096, medium: 2048, low: 1024 };

// Builds the room into `scene`. Returns { uniforms, dispose() }; uniforms.uSideGlow and
// uFaceGlow hold how brightly each side's target and each face of the cube shine (0 to 1),
// uCharge how blue the whole room has gone, uSeconds the time, uFloorUp and uFloorRight which
// way up the players stand and uSpotLight how bright each of their six places is.
export function createRoomShell(THREE, { scene, pictures, quality, seed = 77 }) {
  const uniforms = {
    uSideGlow: { value: [0, 0, 0, 0, 0, 0] },
    uFaceGlow: { value: [0, 0, 0, 0, 0, 0] },
    uSeconds: { value: 0 },
    uCharge: { value: 0 },
    uFloorUp: { value: new THREE.Vector3(0, 1, 0) },
    uFloorRight: { value: new THREE.Vector3(1, 0, 0) },
    uSpotLight: { value: [0, 0, 0, 0, 0, 0] },
    uCarving: { value: pictures.carving },
    roomShadow: { value: [] },
  };
  const disposables = [];

  // The two lights, opposite each other, so that no side is ever left dark.
  for (const [index, way] of LIGHT_WAYS.entries()) {
    const light = new THREE.DirectionalLight(0xffffff, 17);
    light.position.set(way[0] * 62, way[1] * 62, way[2] * 62);
    light.castShadow = true;
    light.shadow.mapSize.set(SHADOW_SIZES[quality], SHADOW_SIZES[quality]);
    light.shadow.camera.left = -40;
    light.shadow.camera.right = 40;
    light.shadow.camera.bottom = -40;
    light.shadow.camera.top = 40;
    light.shadow.camera.near = 1;
    light.shadow.camera.far = 122;
    light.shadow.bias = -0.0006;
    light.shadow.normalBias = 0.04;
    light.shadow.radius = 1.3;
    scene.add(light, light.target);
    uniforms.roomShadow.value.push(light.shadow.matrix);
    const sheetMaterial = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide });
    const sheet = new THREE.Mesh(makeSheet(THREE, LIGHT_HOLES[index]), sheetMaterial);
    sheet.position.set(way[0] * 48, way[1] * 48, way[2] * 48);
    sheet.lookAt(0, 0, 0);
    sheet.castShadow = true;
    scene.add(sheet);
    disposables.push(sheet.geometry, sheetMaterial, light.shadow);
  }

  const material = new THREE.MeshStandardMaterial({ map: pictures.plaster, bumpMap: pictures.plaster, bumpScale: 5, roughness: 0.93, metalness: 0 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${VERTEX_VARYINGS}`)
      .replace("#include <project_vertex>", "#include <project_vertex>\nvFace = face; vKind = kind; vShade = shade; vPlace = (modelMatrix * vec4(position, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n#define HAZE_STEPS ${HAZE_STEP_COUNTS[quality]}\n${LIGHT_CODE}`)
      .replace("#include <map_pars_fragment>", `#include <map_pars_fragment>\n${SURFACE_CODE}`)
      .replace("#include <shadowmap_pars_fragment>", `#include <shadowmap_pars_fragment>\n${HAZE_CODE}`)
      .replace("#include <map_fragment>", DIFFUSE_CODE)
      .replace("#include <emissivemap_fragment>", `
        // A window in the floor is dull, or it would pass for a lit place to stand.
        vec3 windowSpot = onStage(vPlace);
        if ((isKind(${PANEL}.0) || isKind(${OPENING}.0)) && windowSpot.z < 1.2 && max(abs(windowSpot.x), abs(windowSpot.y)) < 14.0) {
          glowing *= 0.07;
        }
        totalEmissiveRadiance += glowing;`)
      .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
        // On the stage only its own light counts: the beams that cross the room stop short of it.
        vec3 stageSpot = onStage(vPlace);
        bool isOnStage = stageSpot.z < 1.2 && max(abs(stageSpot.x), abs(stageSpot.y)) < 11.6 + sin(stageSpot.x * 0.8 + stageSpot.y) * 0.25;
        if (isOnStage) {
          reflectedLight.directDiffuse = BRDF_Lambert(diffuseColor.rgb) * 15.0 * stageLight(stageSpot);
        }
        reflectedLight.directDiffuse *= lightTint(vPlace);
        reflectedLight.directSpecular *= 0.0;
        // What bounces round the room: a little more from the way each half is lit.
        vec3 roomNormal = normalize(normal * mat3(viewMatrix));
        float facing = 0.5 + 0.5 * dot(roomNormal, normalize(vec3(-0.75, 0.35, 0.56)));
        facing *= facing;
        reflectedLight.indirectDiffuse += hazeTint(vPlace) * diffuseColor.rgb * (0.06 + 1.05 * facing);`)
      .replace("#include <opaque_fragment>", "#include <opaque_fragment>\ngl_FragColor.rgb = applyHaze(gl_FragColor.rgb, vPlace);");
  };
  disposables.push(material);

  const { shell, blocks } = buildRoom(THREE, seed);
  const shellMesh = new THREE.Mesh(shell.build(THREE), material);
  const blocksMesh = new THREE.Mesh(blocks.build(THREE), material);
  shellMesh.receiveShadow = true;
  blocksMesh.receiveShadow = true;
  blocksMesh.castShadow = true;
  scene.add(shellMesh, blocksMesh);

  // The cube over the middle. Its faces belong to the sides they look at.
  const cubeFaces = createFaces();
  for (let side = 0; side < 6; side += 1) {
    const half = CUBE_SIZE / 2;
    // Seen from inside the room its face looks towards the side, so the corners run the other way.
    const corners = UNIT_CORNERS.map(([one, two]) => { return placeOnSide(side, (one * 2 - 1) * half, (two * 2 - 1) * half, HALF_ROOM - half); });
    cubeFaces.addFace(corners.reverse(), { kind: CUBE_FACE, side, shade: 1, spots: UNIT_CORNERS, uvs: UNIT_CORNERS.map(([one, two]) => { return [one * 0.7 + side * 0.2, two * 0.7]; }) });
  }
  const cube = new THREE.Mesh(cubeFaces.build(THREE), material);
  cube.castShadow = true;
  cube.receiveShadow = true;
  scene.add(cube);

  // Bright lines along the cube's edges that shoot past its corners.
  const lineMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute float along;
      varying float vAlong;
      void main() {
        vAlong = along;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying float vAlong;
      void main() {
        float past = max(abs(vAlong) - ${(CUBE_SIZE / 2).toFixed(2)}, 0.0);
        gl_FragColor = vec4(vec3(0.55, 0.95, 1.2) * 1.7 * exp(-past * 1.3), 1.0);
      }
    `,
  });
  const lineGeometry = makeEdgeLines(THREE);
  const lineMesh = new THREE.Mesh(lineGeometry, lineMaterial);
  scene.add(lineMesh);
  disposables.push(shellMesh.geometry, blocksMesh.geometry, cube.geometry, lineGeometry, lineMaterial);

  return {
    uniforms,
    dispose() {
      for (const item of disposables) {
        item.dispose();
      }
    },
  };
}

// Twelve thin rods along the edges of the cube, longer than the edges.
function makeEdgeLines(THREE) {
  const half = CUBE_SIZE / 2 + 0.02;
  const long = CUBE_SIZE / 2 + 2.6;
  const thin = 0.02;
  const positions = [];
  const alongs = [];
  for (let axis = 0; axis < 3; axis += 1) {
    const first = (axis + 1) % 3;
    const second = (axis + 2) % 3;
    for (const [one, two] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      // Two crossed ribbons.
      for (const [wideFirst, wideSecond] of [[thin, 0], [0, thin]]) {
        const corner = (end, width) => {
          const spot = [0, 0, 0];
          spot[axis] = end * long;
          spot[first] = one * half + width * wideFirst;
          spot[second] = two * half + width * wideSecond;
          return spot;
        };
        const ribbon = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1], [1, 1], [1, -1], [-1, -1], [-1, 1], [1, 1], [-1, -1]];
        for (const [end, width] of ribbon) {
          positions.push(...corner(end, width));
          alongs.push(end * long);
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("along", new THREE.BufferAttribute(new Float32Array(alongs), 1));
  return geometry;
}

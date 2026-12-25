// Explore: the room inside the Hexahedron, made anew from pictures of the real
// one. The game draws a simpler room, which stays the game's own. What stands
// where is in hexahedron-room-plan.js, the light and the haze in
// hexahedron-room-shade.js.
import { seededRandom } from "../../play/hexahedron-scene-paint.js";
import { FLOOR, HALF_ROOM, heapAt, HEAPS } from "./hexahedron-ground.js";
import { BLOCKS, DISC_RADIUS, DISCS, HOLES, PILLARS, RUBBLE, SIDES, SLANT, STAIRS } from "./hexahedron-room-plan.js";
import { BONE, COPPER, createRoomSurfaces, CUBE, GLOW, OILY, PLASTER, RINGS, SAND, WATER } from "./hexahedron-room-shade.js";
import { createShapes } from "./hexahedron-shapes.js";

const PLASTER_TINT = [0.7, 0.66, 0.65];
const COPPER_TINT = [0.62, 0.27, 0.17];
const SAND_TINT = [0.78, 0.7, 0.72];
const BONE_TINT = [0.62, 0.34, 0.24];
// The dark cube in the middle: half its size, and how far its lines run past its corners.
const HALF_DARK_CUBE = 4.6;
const PAST_CORNER = 2.8;
// How finely heaps and stones are made.
const HEAP_STEPS = { high: 46, medium: 32, low: 18 };
const ROUNDNESS = { high: 1, medium: 0.75, low: 0.5 };
const STONE_SHARES = { high: 1, medium: 0.8, low: 0.35 };

// What the end of a beam is covered with.
const TIPS = {
  copper: { tint: COPPER_TINT, kind: COPPER },
  pale: { tint: [1.02, 0.94, 0.86], kind: PLASTER },
};

function tinted(tint, shade) {
  return tint.map((part) => { return part * shade; });
}

// A place on a side: how far along its two axes, and how far out into the room.
function onSide(name, first, second, out) {
  const { axis, end, along } = SIDES[name];
  const spot = [0, 0, 0];
  spot[axis] = end * (HALF_ROOM - out);
  spot[along[0]] = first;
  spot[along[1]] = second;
  return spot;
}

// Everything that is built of flat faces goes through these.
function createBuilder(shapes) {
  // A face from its corners in any order round it, looking the way `outward` says.
  function panel(corners, outward, tint, kind) {
    const a = corners[1].map((value, axis) => { return value - corners[0][axis]; });
    const b = corners[2].map((value, axis) => { return value - corners[0][axis]; });
    const normal = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const isAhead = normal[0] * outward[0] + normal[1] * outward[1] + normal[2] * outward[2] > 0;
    let ordered = corners;
    if (!isAhead) {
      ordered = corners.slice().reverse();
    }
    shapes.face(ordered, tint, kind);
  }

  // A box on a side. Its edges are a little worn.
  function box(side, first, second, out, tint, kind, edge = 0.05) {
    const low = onSide(side, first[0], second[0], out[0]);
    const high = onSide(side, first[1], second[1], out[1]);
    shapes.block({
      at: low.map((value, axis) => { return (value + high[axis]) / 2; }),
      size: low.map((value, axis) => { return Math.abs(high[axis] - value); }),
      tint, kind, edge,
    });
  }
  return { panel, box };
}

// The way into the room from a side.
function inwardOf(name) {
  const { axis, end } = SIDES[name];
  const way = [0, 0, 0];
  way[axis] = -end;
  return way;
}

/* ------------------------------------------------------------------ */
/* The six sides                                                        */
/* ------------------------------------------------------------------ */

// What is left of some rectangles when another is cut out of them. A rectangle
// is [left, right, low, high].
function cutOut(rectangles, [left, right, low, high]) {
  return rectangles.flatMap((whole) => {
    const [from, to, bottom, top] = whole;
    if (right <= from || left >= to || high <= bottom || low >= top) {
      return [whole];
    }
    const innerLow = Math.max(bottom, low);
    const innerHigh = Math.min(top, high);
    return [
      [from, to, bottom, innerLow], [from, to, innerHigh, top],
      [from, Math.max(from, left), innerLow, innerHigh], [Math.min(to, right), to, innerLow, innerHigh],
    ].filter((piece) => { return piece[1] - piece[0] > 0.001 && piece[3] - piece[2] > 0.001; });
  });
}

// What the bottom of a hole is made of: { tint, kind }.
function bottomOf(end) {
  if (end === "plaster") {
    return { tint: tinted(PLASTER_TINT, 0.8), kind: PLASTER };
  }
  if (end === "water") {
    return { tint: [0.05, 0.035, 0.05], kind: WATER };
  }
  if (end === "oily") {
    return { tint: [1.25, 1.05, 0.95], kind: OILY };
  }
  return { tint: end, kind: GLOW };
}

function addSides(shapes, { panel }) {
  for (const name of Object.keys(SIDES)) {
    const holes = HOLES.filter(({ side }) => { return side === name; });
    let left = [[-HALF_ROOM, HALF_ROOM, -HALF_ROOM, HALF_ROOM]];
    for (const { first, second } of holes) {
      left = cutOut(left, [...first, ...second]);
    }
    const inward = inwardOf(name);
    for (const [from, to, low, high] of left) {
      panel([onSide(name, from, low, 0), onSide(name, to, low, 0), onSide(name, to, high, 0), onSide(name, from, high, 0)], inward, PLASTER_TINT, PLASTER);
    }
    const { along } = SIDES[name];
    for (const { first, second, deep, end } of holes) {
      if (end === "none") {
        continue;
      }
      for (const [index, [low, high]] of [first, second].entries()) {
        const other = [second, first][index];
        for (const [value, sign] of [[low, 1], [high, -1]]) {
          const way = [0, 0, 0];
          way[along[index]] = sign;
          const corners = [[other[0], 0], [other[1], 0], [other[1], -deep], [other[0], -deep]].map(([across, out]) => {
            if (index === 0) {
              return onSide(name, value, across, out);
            }
            return onSide(name, across, value, out);
          });
          panel(corners, way, tinted(PLASTER_TINT, 0.85), PLASTER);
        }
      }
      const { tint, kind } = bottomOf(end);
      panel([onSide(name, first[0], second[0], -deep), onSide(name, first[1], second[0], -deep), onSide(name, first[1], second[1], -deep), onSide(name, first[0], second[1], -deep)], inward, tint, kind);
    }
  }
}

// A flight of steps along one of the side's axes.
function addStairs({ box }, { side, first, second, along, isDown, out, count, shade }) {
  const range = { first, second }[along];
  const step = (range[1] - range[0]) / count;
  for (let index = 0; index < count; index += 1) {
    let share = (index + 1) / count;
    if (isDown) {
      share = 1 - index / count;
    }
    const part = [range[0] + index * step, range[0] + (index + 1) * step];
    const height = [out[0] - 0.12, out[0] + (out[1] - out[0]) * share];
    if (along === "first") {
      box(side, part, second, height, tinted(PLASTER_TINT, shade), PLASTER, 0.03);
    } else {
      box(side, first, part, height, tinted(PLASTER_TINT, shade), PLASTER, 0.03);
    }
  }
}

// The huge slanting flight on the right wall: rows of steps that follow one edge.
function addSlant({ box }) {
  const { edge, step, wide, wideBelow, below, out, shade } = SLANT;
  function edgeAt(y) {
    for (let index = 0; index + 1 < edge.length; index += 1) {
      const [fromZ, fromY] = edge[index];
      const [toZ, toY] = edge[index + 1];
      if (y <= fromY && y >= toY) {
        return fromZ + ((fromY - y) / (fromY - toY)) * (toZ - fromZ);
      }
    }
    return edge[edge.length - 1][0];
  }
  for (let y = edge[0][1]; y > edge[edge.length - 1][1] + step; y -= step) {
    const start = edgeAt(y);
    let end = Math.min(start + wide, 3);
    if (y < below) {
      end = Math.min(HALF_ROOM, start + wideBelow);
    }
    if (end > start) {
      box("right", [start, end], [y - step, y], [-0.1, out], tinted(PLASTER_TINT, shade), PLASTER, 0.03);
    }
  }
}

function addBlocks(builder, blocks) {
  for (const { side, first, second, out, shade = 1, kind = "plaster", tip = "none", hasHole = false, crest = false } of blocks) {
    if (kind === "copper") {
      builder.box(side, first, second, out, COPPER_TINT, COPPER, 0.02);
      continue;
    }
    builder.box(side, first, second, [out[0] - 0.05, out[1]], tinted(PLASTER_TINT, shade), PLASTER);
    if (tip !== "none") {
      const { tint, kind: tipKind } = TIPS[tip];
      builder.box(side, first, second, [out[1] - 0.02, out[1] + 0.16], tint, tipKind, 0.04);
    }
    const middle = [(first[0] + first[1]) / 2, (second[0] + second[1]) / 2];
    if (hasHole) {
      // A small square hole, off the middle of its end.
      const reach = (first[1] - first[0]) * 0.11;
      builder.box(side, [middle[0] - reach * 0.4, middle[0] + reach * 1.6], [middle[1] - reach * 0.4, middle[1] + reach * 1.6], [out[1] - 0.05, out[1] + 0.012], [0.01, 0.01, 0.012], PLASTER, 0);
    }
    if (crest) {
      // The faces on top and towards the higher end of its first axis are carved copper.
      const [end, top] = [first[1], second[1]];
      builder.box(side, [first[0] + 0.02, end + 0.1], [top - 0.02, top + 0.14], [out[0], out[1] - 0.02], tinted(COPPER_TINT, 0.6), COPPER, 0.04);
      builder.box(side, [end - 0.02, end + 0.1], [second[0] + 0.02, top], [out[0], out[1] - 0.02], tinted(COPPER_TINT, 0.6), COPPER, 0.04);
    }
  }
}

// A target: a round drum with a worn rim, and its face of fine rings.
function addDisc(shapes, { side, out, glow }) {
  const { axis, end } = SIDES[side];
  // A lathe turns round the upright axis: this leans it over to the side.
  const turns = { 0: [0, 0, (end * Math.PI) / 2], 1: [0, ((end + 1) / 2) * Math.PI, 0], 2: [0, (-end * Math.PI) / 2, 0] }[axis];
  const at = onSide(side, 0, 0, 0);
  const rim = DISC_RADIUS + 0.7;
  shapes.lathe({ at, turns, outline: [[rim, -1.4], [rim, out - 0.1], [rim - 0.1, out], [rim - 0.28, out]], tint: [0.42, 0.2, 0.18], kind: PLASTER, segments: 56 });
  shapes.lathe({ at, turns, outline: [[rim - 0.28, out], [rim - 0.3, out + 0.1], [DISC_RADIUS + 0.14, out + 0.1], [DISC_RADIUS, out - 0.06]], tint: [0.34, 0.12, 0.11], kind: PLASTER, segments: 56 });
  shapes.lathe({ at, turns, outline: [[DISC_RADIUS, out - 0.06], [0, out - 0.06]], tint: [glow, glow, glow], kind: RINGS, segments: 56 });
}

/* ------------------------------------------------------------------ */
/* On the floor                                                         */
/* ------------------------------------------------------------------ */

function addPillars({ box }) {
  for (const { at: [x, z], wide, top, belt, shade } of PILLARS) {
    const half = wide / 2;
    const tint = tinted(PLASTER_TINT, shade * 0.86);
    const copper = tinted(COPPER_TINT, 0.35 + shade * 0.65);
    function piece(reach, low, high, colour, kind) {
      box("floor", [x - reach, x + reach], [z - reach, z + reach], [low - FLOOR, high - FLOOR], colour, kind, 0.04);
    }
    piece(half, FLOOR - 0.2, top, tint, PLASTER);
    piece(half + 0.03, belt - 0.26, belt, copper, COPPER);
    piece(half + 0.03, belt - 0.42, belt - 0.34, copper, COPPER);
  }
}

// A heap of sand: a round of the height that hexahedron-ground.js gives.
function addHeap(shapes, { at, half }, steps) {
  const rings = Math.round(steps / 2);
  function pointAt(ring, step) {
    const angle = (step / steps) * Math.PI * 2;
    const far = (ring / rings) * 1.18;
    const x = Math.min(HALF_ROOM - 0.02, Math.max(-HALF_ROOM + 0.02, at[0] + Math.cos(angle) * far * half[0]));
    const z = Math.min(HALF_ROOM - 0.02, Math.max(-HALF_ROOM + 0.02, at[1] + Math.sin(angle) * far * half[1]));
    const slopeX = (heapAt(x + 0.2, z) - heapAt(x - 0.2, z)) / 0.4;
    const slopeZ = (heapAt(x, z + 0.2) - heapAt(x, z - 0.2)) / 0.4;
    const length = Math.hypot(slopeX, 1, slopeZ);
    return { spot: [x, FLOOR + heapAt(x, z) - 0.02, z], normal: [-slopeX / length, 1 / length, -slopeZ / length] };
  }
  shapes.net({ rows: rings, columns: steps, pointAt, tint: SAND_TINT, kind: SAND });
}

// A stone: a ball stretched to `size` with pieces cut off it.
function addStone(shapes, random, { at, size, tint, kind = PLASTER, turn = 0, lean = 0, rough = 0.3, rings = 5, steps = 8 }) {
  const shift = random() * 7;
  function pointAt(ring, step) {
    const down = (ring / rings) * Math.PI;
    const round = (step / steps) * Math.PI * 2;
    const cut = 1 - rough * (0.5 + 0.5 * Math.sin(round * 3 + down * 5 + shift) * Math.sin(down * 4 + shift * 2));
    const x = Math.sin(down) * Math.cos(round) * size[0] * cut;
    const y = Math.cos(down) * size[1] * cut;
    const z = Math.sin(down) * Math.sin(round) * size[2] * cut;
    const leantY = y * Math.cos(lean) - z * Math.sin(lean);
    const leantZ = y * Math.sin(lean) + z * Math.cos(lean);
    const way = [x * Math.cos(turn) + leantZ * Math.sin(turn), leantY, leantZ * Math.cos(turn) - x * Math.sin(turn)];
    const length = Math.max(0.001, Math.hypot(...way));
    return { spot: way.map((value, axis) => { return at[axis] + value; }), normal: way.map((value) => { return value / length; }) };
  }
  shapes.net({ rows: rings, columns: steps, pointAt, tint, kind });
}

// A row of old backbones in the sand, each with its two short wings and a spike.
function addBones(shapes, random) {
  for (let count = 0; count < 6; count += 1) {
    const x = 1.9 - count * 1.3;
    const z = 9.2 + Math.sin(count * 0.8) * 0.5;
    const y = FLOOR + Math.max(0, heapAt(x, z)) + 0.42 - (count % 2) * 0.12;
    const turn = 0.5 + count * 0.12;
    const tint = tinted(BONE_TINT, 0.9 + random() * 0.4);
    const tall = 1.05 + random() * 0.5;
    addStone(shapes, random, { at: [x, y, z], size: [0.62, 0.6, 0.5], turn, tint, kind: BONE, rough: 0.5, rings: 8, steps: 12 });
    // The spike is a flat, chipped plate that leans back.
    shapes.block({ at: [x - 0.1, y + tall * 0.75, z - 0.2], size: [0.24, tall * 1.5, 0.62], turns: [turn, -0.3 - random() * 0.12, 0.1 - random() * 0.2], tint, kind: BONE, edge: 0.09, taper: 0.38 });
    addStone(shapes, random, { at: [x - 0.12, y + tall * 0.62, z - 0.1], size: [0.24, tall * 0.62, 0.42], turn, lean: -0.3, tint, kind: BONE, rough: 0.55, rings: 8, steps: 10 });
    for (const side of [-1, 1]) {
      shapes.block({ at: [x + Math.cos(turn) * side * 0.75, y + 0.34, z - Math.sin(turn) * side * 0.75], size: [1, 0.2, 0.36], turns: [turn, 0, side * 0.34], tint, kind: BONE, edge: 0.07 });
      addStone(shapes, random, { at: [x + Math.cos(turn) * side * 0.5, y + 0.22, z - Math.sin(turn) * side * 0.5], size: [0.5, 0.24, 0.32], turn, tint, kind: BONE, rough: 0.5 });
    }
  }
}

function addRubble(shapes, random, share) {
  for (const { from, to, count, size } of RUBBLE) {
    for (let index = 0; index < Math.round(count * share); index += 1) {
      const along = random();
      const at = from.map((value, axis) => { return value + (to[axis] - value) * along + (random() - 0.5) * size * 1.4; });
      const big = size * (0.35 + random() * 0.8);
      addStone(shapes, random, { at, size: [big, big * (0.5 + random() * 0.5), big * (0.6 + random() * 0.5)], turn: random() * 6, lean: random() * 2, tint: tinted(PLASTER_TINT, 0.35 + random() * 0.4), rings: 4, steps: 6 });
    }
  }
  // Flakes of plaster that lie on the sand close to the door.
  for (let index = 0; index < 40 * share; index += 1) {
    const x = 4.4 + random() * 9;
    const z = 17 + random() * 4.4;
    addStone(shapes, random, { at: [x, FLOOR + heapAt(x, z) + 0.03, z], size: [0.06 + random() * 0.14, 0.04, 0.05 + random() * 0.09], turn: random() * 6, tint: tinted(PLASTER_TINT, 0.5), rings: 3, steps: 5 });
  }
}

/* ------------------------------------------------------------------ */
/* The dark cube                                                        */
/* ------------------------------------------------------------------ */

// Thin lines of light along its edges, that run on past its corners and glint there.
function makeCubeLines(THREE) {
  const positions = [];
  const others = [];
  const looks = [];
  function addPiece(start, end, thick, bright, dim) {
    const corners = [[start, end, -1, bright], [end, start, 1, dim], [end, start, -1, dim], [start, end, -1, bright], [start, end, 1, bright], [end, start, -1, dim]];
    for (const [here, other, side, strength] of corners) {
      positions.push(...here);
      others.push(...other);
      looks.push(side, thick, strength);
    }
  }
  const half = HALF_DARK_CUBE + 0.012;
  for (let axis = 0; axis < 3; axis += 1) {
    for (const [one, two] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      function spotAt(along) {
        const spot = [0, 0, 0];
        spot[axis] = along;
        spot[(axis + 1) % 3] = one * half;
        spot[(axis + 2) % 3] = two * half;
        return spot;
      }
      for (const way of [-1, 1]) {
        addPiece(spotAt(0), spotAt(way * (half - 1)), 0.009, 0.55, 0.6);
        addPiece(spotAt(way * (half - 1)), spotAt(way * half), 0.01, 0.6, 1.9);
        addPiece(spotAt(way * half), spotAt(way * (half + 0.5)), 0.01, 1.9, 0.65);
        addPiece(spotAt(way * (half + 0.5)), spotAt(way * (half + PAST_CORNER)), 0.007, 0.65, 0);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("aOther", new THREE.BufferAttribute(new Float32Array(others), 3));
  geometry.setAttribute("aLine", new THREE.BufferAttribute(new Float32Array(looks), 3));
  return geometry;
}

// Builds the room into `group`. `pictures` are the game's { plaster, carving }.
// Returns { update(seconds), dispose() }.
export async function buildRoom({ THREE, renderer, quality }, group, pictures, rest) {
  const shell = createShapes(THREE, ROUNDNESS[quality]);
  addSides(shell, createBuilder(shell));
  const things = createShapes(THREE, ROUNDNESS[quality]);
  const builder = createBuilder(things);
  const onRight = createShapes(THREE, ROUNDNESS[quality]);
  const rightBuilder = createBuilder(onRight);
  for (const [parts, isRight] of [[builder, false], [rightBuilder, true]]) {
    addBlocks(parts, BLOCKS.filter(({ side }) => { return (side === "right") === isRight; }));
    for (const flight of STAIRS.filter(({ side }) => { return (side === "right") === isRight; })) {
      addStairs(parts, flight);
    }
  }
  addSlant(rightBuilder);
  addPillars(builder);
  await rest();
  for (const disc of DISCS) {
    if (disc.side === "right") {
      addDisc(onRight, disc);
    } else {
      addDisc(things, disc);
    }
  }
  const random = seededRandom(50213);
  for (const heap of HEAPS) {
    addHeap(things, heap, HEAP_STEPS[quality]);
  }
  addBones(things, random);
  addRubble(things, random, STONE_SHARES[quality]);
  const size = HALF_DARK_CUBE * 2;
  things.block({ at: [0, 0, 0], size: [size, size, size], tint: [0.13, 0.042, 0.036], kind: CUBE, edge: 0.03 });
  await rest();
  const surfaces = createRoomSurfaces(THREE, { quality, pictures });
  const sides = new THREE.Mesh(shell.build(), surfaces.wall);
  // Shadows are drawn right before the first thing that is seen.
  sides.onBeforeRender = surfaces.takeShadows;
  const furniture = new THREE.Mesh(things.build(), surfaces.wall);
  // The pink light comes in through the right wall, so what is on it stops none.
  const beside = new THREE.Mesh(onRight.build(), surfaces.wall);
  beside.onBeforeRender = surfaces.takeShadows;
  furniture.castShadow = true;
  furniture.onBeforeRender = surfaces.takeShadows;
  const lines = new THREE.Mesh(makeCubeLines(THREE), surfaces.line);
  lines.frustumCulled = false;
  lines.renderOrder = 3;
  group.add(sides, furniture, beside, lines, ...surfaces.lights);
  return {
    update(seconds) {
      surfaces.uniforms.uSeconds.value = seconds;
      renderer.getDrawingBufferSize(surfaces.uniforms.uFrame.value);
    },
    dispose() {
      surfaces.dispose();
    },
  };
}

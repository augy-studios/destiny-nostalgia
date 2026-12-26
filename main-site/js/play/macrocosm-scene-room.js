// The hall of Macrocosm (Root of Nightmares), built after screenshots of the real one: a
// long wet black walkway to a floor with three plates and mossy broken statues, steps up
// to a terrace, four floating triangles with gold inlay, a curtain of darkness
// at the back with a door tower behind it, blocks hanging from the ceiling, leaning gate pillars, and the huge
// pearly growths of the Traveler all along the left. Teal haze swallows the far things.
//
// Metres: x to the right, y up, z towards the entrance. The front plate is near (0, 0, 0).
// The hall is about half the real size from side to side, so that all four triangles fit
// in one picture. createSurroundings(THREE, { scene, textures, quality, layout }) returns
//   { uniforms, lampSpots, setMood(amount), setGlory(swell, waves), setCurtain(open, shown), update(seconds) }.
// Models that share a surface are joined into one mesh, which keeps draw calls low.

import { CURTAIN, CURTAIN_CODE, curtainEdgeCode, makeCurtain, makeDoorTower, TOWER } from "./macrocosm-scene-curtain.js";
import { mix, seededRandom } from "./macrocosm-scene-paint.js";
import { makeGrowthMaterial, makeGrowths } from "./macrocosm-scene-growths.js";
import { createJoiner, loft, place, plate, roughen } from "./macrocosm-scene-shapes.js";

// The middles of the four triangles: left near, right near, left far, right far.
export const TRIANGLE_CENTRES = [[-14.2, 0.4, 2.2], [14.2, 0.4, 2.2], [-15.8, 5.2, -14.4], [15.8, 5.2, -14.4]];
// Where the three planets of a left triangle hang from its middle: the first by the
// walkway, the second far out, the third at the back. The right side is the mirror image.
const CORNERS = [[4.6, 3.1], [-3.6, 3], [-1.1, -4.3]];
// The middles of the three plates: left, front, right.
export const PLATE_CENTRES = [[-4.7, 0.34, -3.4], [0, 0.34, 0.8], [4.7, 0.34, -3.4]];
// The terrace at the top of the steps, in front of the curtain: its height and its front edge.
const TERRACE_HEIGHT = 3.9;
const TERRACE_FRONT = -15.4;
const WALKWAY_START = 7.5;
const WALKWAY_END = 96;
const FLOOR_BACK = -15.4;
// How tall the blocks at the three corners of each triangle are, next to the usual height, so
// that no side is the mirror image of the other: some are broken off, one is nearly gone.
const BLOCK_HEIGHTS = [[1, 0.94, 1.1], [0.52, 1.3, 0.78], [1, 0.7, 1.15], [1.2, 0.9, 0.6]];

// How far each planet hangs from its corner, [x, y, z] by place, so that no two triangles look
// the same: in the real hall nothing is at quite the same height as its opposite number.
const PLANET_SHIFTS = [
  [0.5, 0.1, 0.5], [-0.3, 0.5, 0], [-0.3, 0.7, -0.3], [0.2, 0.6, 0.3], [0.5, 1.1, -0.4], [0.3, -0.1, 0.4],
  [0.4, -0.4, 0], [-0.5, 0.7, 0.2], [0.1, 0.2, -0.6], [-0.6, 0.6, 0.3], [0.6, -0.6, 0], [0.4, 0.5, -0.5],
];

// The measures the planets and lights are placed by. Explore has a hall of its own at the real
// size and gives those of macrocosm-scene-wide.js instead, which has the same fields.
export const GAME_LAYOUT = {
  triangles: TRIANGLE_CENTRES,
  corners: CORNERS,
  shifts: PLANET_SHIFTS,
  triangleHeight: 5,
  plates: PLATE_CENTRES,
  plateHeights: [6.4, 11.2, 6.4],
  plateSize: 1,
  // The near planets are the big ones, as in the hall; the far ones are half lost in the haze.
  // The one over the front plate is the biggest of all, right in front of the curtain.
  radii: { near: 1.95, far: 1.45, middle: 1.78, front: 2.15 },
  curtain: CURTAIN,
  tower: TOWER,
  beams: { count: 5, at: [0.6, 30, -28], step: [0.9, 0, 4], wide: 15, tall: 72, isFromBehind: false },
  lampSpots: null,
  key: { from: [7, 34, -30], to: [0, 0, -3], half: 28, near: 14, far: 80, normalBias: 0.06, power: 1 },
};

// Where a planet hangs: places 0 to 11 over the triangles, 12 to 14 over the plates.
export function planetHome(place, layout = GAME_LAYOUT) {
  if (place >= 12) {
    const [x, y, z] = layout.plates[place - 12];
    return [x, y + layout.plateHeights[place - 12], z];
  }
  const triangle = Math.floor(place / 3);
  const [x, y, z] = layout.triangles[triangle];
  const [across, along] = layout.corners[place % 3];
  let mirror = 1;
  if (triangle % 2 === 1) {
    mirror = -1;
  }
  const shift = layout.shifts[place];
  return [x + across * mirror + shift[0], y + layout.triangleHeight + shift[1], z + along + shift[2]];
}

// Where a triangle's Lieutenant stands: in front of its banner block.
export function lieutenantSpot(triangle) {
  const [x, y, z] = TRIANGLE_CENTRES[triangle];
  return [x, y, z + 2];
}

/* The stonework. */

// An upright slab between two corners, with a slight lean inwards, as every block here has.
function taperedBlock(THREE, width, height, depth, taper = 0.9) {
  const geometry = new THREE.BoxGeometry(width, height, depth);
  const positions = geometry.getAttribute("position");
  for (let index = 0; index < positions.count; index += 1) {
    if (positions.getY(index) > 0) {
      positions.setX(index, positions.getX(index) * taper);
      positions.setZ(index, positions.getZ(index) * taper);
    }
  }
  geometry.translate(0, height / 2, 0);
  geometry.computeVertexNormals();
  return geometry;
}

// The outline of a triangle's slab, a bit wider than its planets, with cut-off corners.
function triangleShape(THREE, triangle, grow) {
  const corners = CORNERS.map(([across, along]) => {
    let mirror = 1;
    if (triangle % 2 === 1) {
      mirror = -1;
    }
    return [across * mirror * grow, -along * grow];
  });
  const shape = new THREE.Shape();
  corners.forEach((corner, index) => {
    const before = corners[(index + 2) % 3];
    const after = corners[(index + 1) % 3];
    const first = [mix(corner[0], before[0], 0.07), mix(corner[1], before[1], 0.07)];
    const second = [mix(corner[0], after[0], 0.07), mix(corner[1], after[1], 0.07)];
    if (index === 0) {
      shape.moveTo(...first);
    } else {
      shape.lineTo(...first);
    }
    shape.lineTo(...second);
  });
  shape.closePath();
  return shape;
}

// What holds a triangle up from below: ribs across it, and thick rounded brackets that
// sweep out under its front edge.
function addBrackets(THREE, joiner, [x, y, z], mirror) {
  for (const [offset, width] of [[-2, 4.6], [0.4, 6.6], [2.6, 8.6]]) {
    joiner.add("slab", new THREE.BoxGeometry(width, 0.5, 0.42), { matrix: place(THREE, [x - mirror * 0.4, y - 2.35, z + offset]), colour: "#141b1f", scale: 3 });
  }
  for (const [start, end] of [[-4.4, -0.7], [0.1, 4.6]]) {
    const arch = new THREE.Shape();
    arch.moveTo(start, 0);
    arch.lineTo(end, 0);
    arch.lineTo(end, -1.2);
    arch.lineTo(end - 0.4, -1.2);
    arch.quadraticCurveTo(end - 0.45, -0.42, end - 1.2, -0.42);
    arch.lineTo(start + 1.2, -0.42);
    arch.quadraticCurveTo(start + 0.45, -0.42, start + 0.4, -1.2);
    arch.lineTo(start, -1.2);
    arch.closePath();
    joiner.add("slab", new THREE.ExtrudeGeometry(arch, { depth: 0.5, bevelEnabled: false, curveSegments: joiner.steps(8, 3) }), { matrix: place(THREE, [x, y - 1.05, z + 3.5], [0, 0, 0], [mirror, 1, mirror]), colour: "#1a2226", scale: 3 });
  }
}

// The front edge of a triangle, which is the one you see: a second lip that juts out in
// uneven lengths, worn paler here and there, and small sunk panels in the side below it.
function addFrontEdge(THREE, joiner, random, [x, y, z], mirror) {
  const front = z + CORNERS[0][1] * 1.45;
  const from = CORNERS[1][0] * 1.32;
  const to = CORNERS[0][0] * 1.38;
  let walked = from;
  while (walked < to - 0.3) {
    const piece = Math.min(to - walked, 0.7 + random() * 2);
    const middle = x + (walked + piece / 2) * mirror;
    const colour = ["#5c6d74", "#42515a", "#8b9da4", "#4d5d64"][Math.floor(random() * 4)];
    joiner.add("slab", new THREE.BoxGeometry(piece - 0.05, 0.12 + random() * 0.08, 0.22 + random() * 0.14), { matrix: place(THREE, [middle, y - 0.42 - random() * 0.05, front + 0.05]), colour, scale: 2.2 });
    walked += piece;
  }
  const count = joiner.steps(10, 0);
  for (let index = 0; index < count; index += 1) {
    const middle = x + mix(from + 0.7, to - 0.7, (index + 0.2 + random() * 0.6) / count) * mirror;
    const wide = 0.2 + random() * 0.4;
    // A dark hollow under a pale sill.
    joiner.add("slab", new THREE.BoxGeometry(wide, 0.22, 0.06), { matrix: place(THREE, [middle, y - 0.84, front - 0.28 + 0.1]), colour: "#05080a", scale: 1.4 });
    joiner.add("slab", new THREE.BoxGeometry(wide + 0.08, 0.05, 0.12), { matrix: place(THREE, [middle, y - 0.98, front - 0.28 + 0.12]), colour: "#76888f", scale: 1.4 });
  }
}

// The four floating triangles: a gold and black top, a stepped rim, dark beams below,
// low walls at the corners and the block with the red banner.
function addTriangles(THREE, joiner, random) {
  TRIANGLE_CENTRES.forEach(([x, y, z], triangle) => {
    let mirror = 1;
    if (triangle % 2 === 1) {
      mirror = -1;
    }
    const layers = [[1.36, 0.16, 0.02, "#7e8f97"], [1.45, 0.26, -0.14, "#4d5d64"], [1.41, 0.1, -0.4, "#93a5ac"], [1.36, 0.62, -0.5, "#222c31"], [1.12, 0.44, -1.12, "#161e22"], [0.86, 0.7, -1.56, "#10171a"]];
    for (const [grow, depth, top, colour] of layers) {
      const geometry = new THREE.ExtrudeGeometry(triangleShape(THREE, triangle, grow), { depth, bevelEnabled: false });
      geometry.rotateX(-Math.PI / 2);
      joiner.add("slab", geometry, { matrix: place(THREE, [x, y + top - depth, z]), colour, scale: 5 });
    }
    const top = new THREE.ExtrudeGeometry(triangleShape(THREE, triangle, 1.24), { depth: 0.05, bevelEnabled: false });
    top.rotateX(-Math.PI / 2);
    joiner.add("inlay", top, { matrix: place(THREE, [x, y + 0.02, z]), colour: "#ffffff", uv: "flat", flatCentre: [x, z], flatRadius: 7.4, flatMirror: mirror });
    addFrontEdge(THREE, joiner, random, [x, y, z], mirror);
    // A low rim along each side, broken into pieces.
    CORNERS.forEach((corner, index) => {
      const next = CORNERS[(index + 1) % 3];
      const from = [corner[0] * mirror * 1.3, corner[1] * 1.3];
      const to = [next[0] * mirror * 1.3, next[1] * 1.3];
      const angle = -Math.atan2(to[1] - from[1], to[0] - from[0]);
      const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
      let walked = 0.7;
      while (walked < length - 1.2) {
        const piece = Math.min(length - 0.7 - walked, 1 + random() * 2.6);
        const share = (walked + piece / 2) / length;
        joiner.add("slab", new THREE.BoxGeometry(piece - 0.1, 0.16 + random() * 0.14, 0.34), { matrix: place(THREE, [x + mix(from[0], to[0], share), y + 0.12, z + mix(from[1], to[1], share)], [0, angle, 0]), colour: "#8798a0", scale: 3 });
        walked += piece;
      }
      // The wall under the planet at this corner.
      const spot = [x + corner[0] * mirror * 1.02, y, z + corner[1] * 1.02];
      const turn = Math.atan2(corner[0] * mirror, corner[1]);
      const tall = (2.3 + random() * 0.4) * BLOCK_HEIGHTS[triangle][index];
      // Two leaves with a joint between them, a stepped foot and worn caps.
      for (const half of [-1, 1]) {
        const shift = half * 0.5;
        const leaf = [spot[0] + Math.cos(turn) * shift, y, spot[2] - Math.sin(turn) * shift];
        joiner.add("slab", taperedBlock(THREE, 0.94, tall - random() * 0.16, 0.86, 0.9), { matrix: place(THREE, leaf, [0, turn, 0]), colour: "#4e5f68", scale: 2.4, dirt: 0.5 });
        joiner.add("slab", new THREE.BoxGeometry(0.8, 0.1, 0.62), { matrix: place(THREE, [leaf[0], y + tall, leaf[2]], [0, turn, 0]), colour: "#7c8f97", scale: 1.6 });
      }
      for (const [grow, height] of [[1.2, 0.14], [1, 0.32]]) {
        joiner.add("slab", new THREE.BoxGeometry(2.1 * grow, height, 1.15 * grow), { matrix: place(THREE, [spot[0], y + height / 2, spot[2]], [0, turn, 0]), colour: "#3d4b52", scale: 2.4 });
      }
    });
    // The banner block: it flares at the foot, and a red cloth hangs down its front.
    const block = [x + 0.1 * mirror, y, z - 1.1];
    joiner.add("slab", loft(THREE, [[0, 0, 0, 1.02, 0.78], [0, 0.14, 0, 0.98, 0.74], [0, 0.36, 0, 0.78, 0.58], [0, 1.5, 0, 0.72, 0.54], [0, 1.66, 0, 0.66, 0.48]], { sides: joiner.steps(24, 12), square: 0.24, smooth: joiner.steps(3, 1) }), { matrix: place(THREE, block), colour: "#20282c", scale: 2.2 });
    joiner.add("slab", plate(THREE, (across, along) => {
      return [(across - 0.5) * 0.5, 1.68 - along * 1.44, 0.56 + Math.max(0, along - 0.7) * 0.7];
    }, { across: 2, along: joiner.steps(8, 4), thick: 0.05 }), { matrix: place(THREE, block), colour: "#7e0d16", scale: 1.4 });
    joiner.add("slab", new THREE.BoxGeometry(0.5, 0.05, 1), { matrix: place(THREE, [block[0], y + 1.69, block[2]]), colour: "#7e0d16", scale: 1.4 });
    addBrackets(THREE, joiner, [x, y, z], mirror);
  });
}

// The hall goes on outside and below the triangles: hazy decks of black stone at several
// heights, with stepped edges, stumps on top and broken corners. No two sides are alike.
function addOuterDecks(THREE, joiner, random) {
  const decks = [
    { at: [-20.5, -5.4, 1], size: [13, 9], turn: 0.16, stumps: 3 },
    { at: [-12.2, -9.6, 5], size: [9, 8], turn: -0.12, stumps: 2 },
    { at: [-24.5, -1.4, -10], size: [11, 8], turn: 0.05, stumps: 3 },
    { at: [23.5, -3.4, -3], size: [12, 12], turn: -0.1, stumps: 4 },
    { at: [13.6, -8.4, 3], size: [10, 7], turn: 0.2, stumps: 2 },
    { at: [21.5, -11.6, 6], size: [12, 8], turn: -0.24, stumps: 2 },
  ];
  for (const { at, size, turn, stumps } of decks) {
    const [x, y, z] = at;
    const [width, depth] = size;
    // Adds a block given by where it is on the deck, before the deck is turned.
    const onDeck = (geometry, across, up, along, colour, scale) => {
      const cosine = Math.cos(turn);
      const sine = Math.sin(turn);
      joiner.add("far", geometry, { matrix: place(THREE, [x + across * cosine + along * sine, y + up, z - across * sine + along * cosine], [0, turn, 0]), colour, scale });
    };
    for (const [grow, height, top, colour] of [[1, 0.3, 0, "#8ea2aa"], [1.05, 0.5, -0.3, "#5c6e76"], [0.98, 0.9, -0.8, "#34434a"], [0.78, 1.2, -1.7, "#27343a"]]) {
      onDeck(new THREE.BoxGeometry(width * grow, height, depth * grow), 0, top - height / 2, 0, colour, 5);
    }
    // The front edge has lost pieces, and what is left juts out in uneven lengths.
    let walked = -width / 2;
    while (walked < width / 2 - 0.6) {
      const piece = Math.min(width / 2 - walked, 0.8 + random() * 2.2);
      if (random() < 0.72) {
        onDeck(new THREE.BoxGeometry(piece - 0.12, 0.2 + random() * 0.24, 0.6 + random() * 0.7), walked + piece / 2, -0.04, depth / 2 + 0.3, "#6f828a", 3);
      }
      walked += piece;
    }
    for (let stump = 0; stump < stumps; stump += 1) {
      const wide = 0.8 + random() * 0.8;
      const tall = 0.8 + random() * 2.2;
      onDeck(taperedBlock(THREE, wide, tall, wide, 0.86), ((stump + 0.3 + random() * 0.4) / stumps - 0.5) * width * 0.86, 0, (random() - 0.6) * depth * 0.6, "#4d5e66", 3);
    }
  }
}

// The outer front corner of the right near triangle has broken off: its slab ends in a ragged
// edge there, and the piece hangs askew a little below, with smaller lumps round it.
function addBrokenCorner(THREE, joiner) {
  const outline = [[-2.5, -1], [-1.9, 0.5], [-2.3, 1.3], [-0.6, 1.1], [0.1, 1.7], [1.5, 1.2], [2.3, 0.2], [1.8, -1.2], [0.4, -1.5], [-0.9, -1.2]];
  const shape = new THREE.Shape();
  outline.forEach(([x, y], index) => {
    if (index === 0) {
      shape.moveTo(x, y);
    } else {
      shape.lineTo(x, y);
    }
  });
  shape.closePath();
  const at = [21.4, -1.7, 6.6];
  for (const [depth, bottom, size, colour] of [[0.24, 0, 1, "#8ea2aa"], [0.5, -0.5, 0.94, "#4d5d64"], [0.5, -1, 0.7, "#222c31"]]) {
    const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
    geometry.rotateX(-Math.PI / 2);
    geometry.scale(size, 1, size);
    geometry.translate(0, bottom, 0);
    joiner.add("slab", geometry, { matrix: place(THREE, at, [0.2, 0.3, -0.3]), colour, scale: 3 });
  }
  const lumps = [[18.9, -2.6, 7.4, 0.7], [23.6, -0.4, 5.6, 0.5], [22.6, -3.9, 7.6, 0.85], [19.7, -4.3, 6.2, 0.45], [24.6, -2.8, 6.8, 0.38]];
  lumps.forEach(([x, y, z, size], index) => {
    joiner.add("slab", taperedBlock(THREE, size * 1.5, size, size, 0.7), { matrix: place(THREE, [x, y, z], [index * 0.7, index * 1.3, 0.4 - index * 0.35]), colour: "#66777f", scale: 2 });
  });
}

// The walkway, the main floor and its steps. Their wet tops are drawn by makeWetFloor.
function addFloors(THREE, joiner, random) {
  const middle = (WALKWAY_START + WALKWAY_END) / 2;
  const length = WALKWAY_END - WALKWAY_START;
  joiner.add("slab", new THREE.BoxGeometry(11, 1.4, length), { matrix: place(THREE, [0, -0.74, middle]), colour: "#2f3c42", scale: 5 });
  for (const side of [-1, 1]) {
    joiner.add("slab", new THREE.BoxGeometry(0.4, 0.34, length), { matrix: place(THREE, [side * 5.4, 0.1, middle]), colour: "#6b7c84", scale: 4 });
    joiner.add("slab", new THREE.BoxGeometry(0.9, 0.7, length - 2), { matrix: place(THREE, [side * 5.9, -0.5, middle]), colour: "#3b494f", scale: 4 });
    // The notched edge of the pale aprons at the front of the main floor.
    for (let index = 0; index < 7; index += 1) {
      joiner.add("slab", new THREE.BoxGeometry(0.7, 0.3 + random() * 0.2, 0.62), { matrix: place(THREE, [side * (8.9 + (index % 2) * 0.14), -0.05, 6.2 - index * 1.05]), colour: "#5d6e76", scale: 2 });
    }
  }
  joiner.add("slab", new THREE.BoxGeometry(17.4, 1.3, WALKWAY_START - FLOOR_BACK), { matrix: place(THREE, [0, -0.7, (WALKWAY_START + FLOOR_BACK) / 2]), colour: "#46555c", scale: 5 });
  // The raised middle that the plates lie on, up two low steps.
  joiner.add("slab", new THREE.BoxGeometry(14.6, 0.16, 11.4), { matrix: place(THREE, [0, 0.08, -2.4]), colour: "#71828a", scale: 4 });
  joiner.add("slab", new THREE.BoxGeometry(13.8, 0.16, 10.6), { matrix: place(THREE, [0, 0.22, -2.4]), colour: "#5a6b73", scale: 4 });
}

// The steps up both sides, the pale wall between them with its chain, and the terrace: a
// worn parapet along its edge, broken posts, and low steps up to the foot of the curtain.
function addTerrace(THREE, joiner, random) {
  const height = TERRACE_HEIGHT;
  joiner.add("slab", new THREE.BoxGeometry(25, height + 2, 9), { matrix: place(THREE, [0, height / 2 - 1.02, TERRACE_FRONT - 4.6]), colour: "#3c4b52", scale: 5 });
  joiner.add("slab", new THREE.BoxGeometry(25.4, 0.3, 9.4), { matrix: place(THREE, [0, height - 0.1, TERRACE_FRONT - 4.6]), colour: "#7d9099", scale: 5 });
  joiner.add("pale", new THREE.BoxGeometry(8.8, height - 0.5, 0.2), { matrix: place(THREE, [0, height / 2 - 0.1, TERRACE_FRONT + 0.02]), colour: "#cfe6ec", scale: 5 });
  for (const level of [0.95, 2, 3]) {
    joiner.add("slab", new THREE.BoxGeometry(8.8, 0.08, 0.3), { matrix: place(THREE, [0, level, TERRACE_FRONT + 0.1]), colour: "#33434a", scale: 4 });
  }
  for (const side of [-1, 1]) {
    const count = 11;
    for (let step = 0; step < count; step += 1) {
      const top = height * (1 - (step + 1) / count);
      joiner.add("slab", new THREE.BoxGeometry(6.4 + step * 0.16, 0.2, 0.72), { matrix: place(THREE, [side * (7.8 + step * 0.05), top + 0.02, TERRACE_FRONT + 0.3 + step * 0.42], [0, side * 0.12, 0]), colour: "#8296a0", scale: 3.4 });
      joiner.add("slab", new THREE.BoxGeometry(6.3 + step * 0.16, top + 0.3, 0.6), { matrix: place(THREE, [side * (7.8 + step * 0.05), top / 2 - 0.2, TERRACE_FRONT + 0.2 + step * 0.42], [0, side * 0.12, 0]), colour: "#2e3b41", scale: 3.4 });
    }
    joiner.add("slab", taperedBlock(THREE, 1.5, 3.4, 1.4, 0.82), { matrix: place(THREE, [side * 4.75, 0, TERRACE_FRONT + 0.9]), colour: "#2c383d", scale: 3, dirt: 0.4 });
  }
  // The parapet over the pale wall, in pieces with a gap in the middle where the chain hangs.
  for (const side of [-1, 1]) {
    let walked = 0.7;
    while (walked < 4.2) {
      const piece = Math.min(4.3 - walked, 0.7 + random() * 0.9);
      const tall = 0.34 + random() * 0.3;
      const middle = side * (walked + piece / 2);
      joiner.add("slab", taperedBlock(THREE, piece - 0.06, tall, 0.6, 0.94), { matrix: place(THREE, [middle, height + 0.04, TERRACE_FRONT - 0.3]), colour: "#52636b", scale: 2.4 });
      joiner.add("slab", new THREE.BoxGeometry(piece, 0.09, 0.7), { matrix: place(THREE, [middle, height + tall + 0.06, TERRACE_FRONT - 0.3]), colour: "#8fa2aa", scale: 2 });
      walked += piece;
    }
    // Broken posts of many heights stand further back, as the hall is full of them.
    for (const [x, z, tall, wide] of [[5.6, -17.2, 2.1, 0.9], [7, -18.6, 1.3, 1.1], [9.3, -17.6, 2.7, 1], [10.7, -19.4, 1.7, 1.2]]) {
      const high = tall * (0.85 + random() * 0.3);
      joiner.add("slab", taperedBlock(THREE, wide, high, wide, 0.9), { matrix: place(THREE, [side * x, height, z], [0, random() * 0.4 - 0.2, 0]), colour: "#39474d", scale: 2.4, dirt: 0.4 });
      joiner.add("slab", new THREE.BoxGeometry(wide * 1.02, 0.14, wide * 1.02), { matrix: place(THREE, [side * x, height + high * 0.78, z], [0, 0.1, 0]), colour: "#6c7e86", scale: 2 });
      joiner.add("moss", roughen(new THREE.SphereGeometry(wide * 0.62, joiner.steps(12, 6), joiner.steps(8, 4)), 0.2, 2, tall * 10), { matrix: place(THREE, [side * x, height + high, z], [0, 0, 0], [1, 0.4, 1]), colour: "#65734a", scale: 1.4 });
    }
  }
  // Low steps lead on to the foot of the curtain.
  for (const [wide, z, top] of [[9.6, -20.4, 0.22], [8.6, -21.6, 0.46], [7.6, -22.8, 0.7]]) {
    joiner.add("slab", new THREE.BoxGeometry(wide, 0.24, 3.4), { matrix: place(THREE, [0, height + top - 0.08, z]), colour: "#8296a0", scale: 3.4 });
  }
  // The links of the chain, turned a quarter each time.
  for (let link = 0; link < joiner.steps(15, 7); link += 1) {
    joiner.add("slab", new THREE.TorusGeometry(0.13, 0.045, joiner.steps(6, 4), joiner.steps(10, 6)), { matrix: place(THREE, [0, 0.35 + link * 0.23, TERRACE_FRONT + 0.32], [0, (link % 2) * 1.4 + 0.2, 0], [0.8, 1.3, 1]), colour: "#1c2529", scale: 1 });
  }
}

// One broken statue, much taller than a Guardian: a stepped black base with carved scales up
// its front, a tall block, and what's left of a figure or an arch, eaten away and mossy.
// Arches have a niche with light in it; `niches` collects where those go.
// `damage` says what broke off a figure: the side that lost its arm and shoulder (-1 or 1), and
// whether the other arm is left. `isSmall` figures have no arms at all.
function addStatue(THREE, joiner, random, { position, size, seed, isArch, damage = 0, isSmall = false, niches }) {
  const matrixAt = (at, turn = [0, 0, 0]) => {
    return place(THREE, [position[0] + at[0] * size, position[1] + at[1] * size, position[2] + at[2] * size], turn, [size, size, size]);
  };
  for (const [width, height, bottom] of [[2.7, 0.34, 0], [2.4, 0.3, 0.34], [2.14, 0.72, 0.64], [2.3, 0.16, 1.36]]) {
    joiner.add("slab", new THREE.BoxGeometry(width, height, width), { matrix: matrixAt([0, bottom + height / 2, 0]), colour: "#3a464b", scale: 2.2, dirt: 0.3 });
  }
  // Rows of carved scales, like tiles on a roof.
  for (let row = 0; row < 4; row += 1) {
    for (let column = -1; column <= 1; column += 1) {
      joiner.add("slab", new THREE.TorusGeometry(0.16, 0.035, joiner.steps(5, 3), joiner.steps(9, 5), Math.PI), { matrix: matrixAt([column * 0.32 + (row % 2) * 0.16 - 0.08, 0.72 + row * 0.16, 1.08]), colour: "#8b9ca2", scale: 1 });
    }
  }
  const cuts = joiner.steps(12, 5);
  // Rounds off a lump of stone and wears it away.
  const worn = (geometry, amount) => { return roughen(roughen(geometry, amount, 1.3, seed), amount * 0.42, 5, seed + 9); };
  const stone = ["#65734a", "#72804f", "#7f8a59"];
  if (isArch) {
    joiner.add("moss", worn(loft(THREE, [[0, 1.5, 0, 0.92, 0.72], [0, 2.7, 0, 0.9, 0.7], [0, 3.5, 0, 0.78, 0.62], [0.08, 3.95, 0, 0.4, 0.4]], { sides: joiner.steps(20, 9), square: 0.55, smooth: joiner.steps(5, 2) }), 0.15), { matrix: matrixAt([0, 0, 0]), colour: stone[seed % 3], scale: 2 });
    // Two tall windows side by side under one arch, set back in a black frame.
    joiner.add("slab", new THREE.BoxGeometry(1.06, 1.5, 0.3), { matrix: matrixAt([0, 2.24, 0.72]), colour: "#161c1e", scale: 1.6 });
    joiner.add("slab", new THREE.CylinderGeometry(0.53, 0.53, 0.3, joiner.steps(18, 8)), { matrix: matrixAt([0, 2.98, 0.72], [Math.PI / 2, 0, 0]), colour: "#161c1e", scale: 1.6 });
    joiner.add("moss", new THREE.TorusGeometry(0.58, 0.1, joiner.steps(7, 4), joiner.steps(16, 7), Math.PI), { matrix: matrixAt([0, 2.98, 0.8]), colour: stone[seed % 3], scale: 1 });
    for (const shift of [-0.23, 0.23]) {
      niches.push({ position: [position[0] + shift * size, position[1] + 2.2 * size, position[2] + 0.86 * size], size });
    }
    // Round stubs of columns beside it.
    for (const [x, tall] of [[1.7, 0.9], [2.2, 0.7], [2.68, 1]]) {
      joiner.add("slab", new THREE.CylinderGeometry(0.17, 0.2, tall, joiner.steps(12, 6)), { matrix: matrixAt([x * (1 - (seed % 2) * 2), tall / 2, 0.5]), colour: "#4d5b60", scale: 1.6 });
    }
    return;
  }
  if (!isSmall) {
    addBrokenFigure(THREE, joiner, { matrixAt, worn, stone, seed, damage, turn: (random() - 0.5) * 0.5 });
    return;
  }
  // The tall dark block, and on it what is left of a body: hips, chest and the stump of a neck.
  joiner.add("slab", taperedBlock(THREE, 1.9, 1.5, 1.7, 0.94), { matrix: matrixAt([0, 1.5, 0]), colour: "#262f30", scale: 2.4 });
  joiner.add("moss", worn(loft(THREE, [[0, 2.8, 0, 0.94, 0.8], [0.06, 3.25, 0, 0.74, 0.62], [0, 3.8, 0.02, 0.98, 0.66], [-0.08, 4.25, 0, 0.84, 0.54], [-0.1, 4.45, 0, 0.36, 0.34], [-0.12, 4.75, 0.04, 0.3, 0.3]], { sides: cuts * 2, square: 0.8, smooth: joiner.steps(6, 2) }), 0.35), { matrix: matrixAt([0, 0, 0], [0, (random() - 0.5) * 0.6, 0]), colour: stone[seed % 3], scale: 2 });
}

// One of the two huge figures that frame the curtain. A black block as tall as a
// house carries a mossy mound, and out of that rises what is left of a body: a bent back, one
// shoulder with the stump of an arm, and a neck. The side `damage` names is torn away.
function addBrokenFigure(THREE, joiner, { matrixAt, worn, stone, seed, damage, turn }) {
  const sides = joiner.steps(18, 7);
  const smooth = joiner.steps(5, 2);
  const kept = -damage;
  // The block: two leaves of unequal height with a dark joint between them, under a worn cap.
  joiner.add("slab", taperedBlock(THREE, 1.18, 2.1, 1.9, 0.93), { matrix: matrixAt([kept * 0.4, 1.5, 0]), colour: "#1c2322", scale: 3.4 });
  joiner.add("slab", taperedBlock(THREE, 0.95, 1.62, 1.8, 0.9), { matrix: matrixAt([damage * 0.56, 1.5, 0.03]), colour: "#181e1e", scale: 3.4 });
  // Moss and rubble run down over it, lower on the broken side.
  joiner.add("moss", worn(loft(THREE, [[0, 2.7, 0, 1.02, 0.9], [kept * 0.08, 3.2, 0, 1.12, 0.98], [kept * 0.16, 3.75, 0, 0.92, 0.78], [kept * 0.24, 4.05, 0, 0.6, 0.5]], { sides, square: 0.7, smooth }), 0.35), { matrix: matrixAt([0, 0, 0], [0, turn, 0]), colour: stone[seed % 3], scale: 1.6 });
  joiner.add("moss", worn(loft(THREE, [[damage * 0.66, 2.1, 0.3, 0.42, 0.62], [damage * 0.72, 2.8, 0.2, 0.46, 0.6], [damage * 0.58, 3.3, 0.1, 0.24, 0.3]], { sides: Math.round(sides * 0.7), smooth }), 0.3), { matrix: matrixAt([0, 0, 0]), colour: stone[(seed + 1) % 3], scale: 1.4 });
  // The body, leaning to the side that is left.
  joiner.add("moss", worn(loft(THREE, [[kept * 0.2, 3.7, 0, 0.5, 0.46], [kept * 0.26, 4.2, 0.03, 0.42, 0.38], [kept * 0.3, 4.62, 0.06, 0.56, 0.4], [kept * 0.26, 4.86, 0.04, 0.3, 0.3], [kept * 0.12, 5.05, 0.12, 0.26, 0.28]], { sides, square: 0.8, smooth }), 0.24), { matrix: matrixAt([0, 0, 0], [0, turn, 0]), colour: stone[(seed + 2) % 3], scale: 1.6 });
  // One arm is left as far as the elbow, held straight out; of the other there is only a splinter.
  joiner.add("moss", worn(loft(THREE, [[0, 0, 0, 0.27, 0.27], [0.04, 0.4, 0, 0.2, 0.2], [0, 0.78, 0.03, 0.16, 0.17]], { sides: Math.round(sides * 0.6), smooth }), 0.14), { matrix: matrixAt([kept * 0.5, 4.66, 0.06], [0, 0, kept * -1.42]), colour: stone[seed % 3], scale: 1.4 });
  joiner.add("moss", worn(loft(THREE, [[0, 0, 0, 0.24, 0.26], [0.02, 0.34, 0, 0.08, 0.1]], { sides: Math.round(sides * 0.5), smooth: 2 }), 0.12), { matrix: matrixAt([damage * -0.02, 4.55, 0], [0, 0, damage * -1.1]), colour: stone[(seed + 1) % 3], scale: 1.4 });
  // Bright wet runs down the joint, as the light at the back catches it.
  joiner.add("slab", new THREE.BoxGeometry(0.03, 1.5, 0.05), { matrix: matrixAt([damage * 0.08, 2.4, 0.94]), colour: "#aebfc2", scale: 2 });
}

function addStatues(THREE, joiner, random) {
  const niches = [];
  const spots = [
    { position: [-9.1, 0, -4.4], size: 1.62, isArch: false, damage: 1 }, { position: [9.2, 0, -4.7], size: 1.7, isArch: false, damage: 1 },
    { position: [-3.7, 0.3, -7.6], size: 0.8, isArch: false, isSmall: true }, { position: [3.8, 0.3, -7.8], size: 0.74, isArch: false, isSmall: true },
    { position: [-8.7, 0, -8.9], size: 0.9, isArch: true }, { position: [7.3, 0, -8.9], size: 0.98, isArch: true },
  ];
  // The two huge ones stand on wings of the floor, out past its edge.
  for (const side of [-1, 1]) {
    joiner.add("slab", new THREE.BoxGeometry(4.4, 1.6, 6.4), { matrix: place(THREE, [side * 10.4, -0.82, -4.6]), colour: "#3b494f", scale: 4 });
  }
  spots.forEach((spot, index) => {
    addStatue(THREE, joiner, random, { ...spot, seed: index * 7 + 3, niches });
  });
  return niches;
}

// One side of the gate. Three pairs of leaning columns stand along the walkway with blue
// panels between them, and carry a huge black beam that overhangs the way in. Its inner
// edge leans in as it rises, so the opening is wide below and narrow at the top.
function addGate(THREE, joiner, side) {
  // A long slab along the walkway, given by its outline across it: [x, y] corners.
  const slabAlong = (outline, from, to, colour, scale, surface) => {
    const shape = new THREE.Shape();
    outline.forEach(([x, y], index) => {
      if (index === 0) {
        shape.moveTo(side * x, y);
      } else {
        shape.lineTo(side * x, y);
      }
    });
    shape.closePath();
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: to - from, bevelEnabled: false });
    joiner.add(surface, geometry, { matrix: place(THREE, [0, 0, from]), colour, scale });
  };
  // The beam overhead, with a stepped ledge under its front end.
  slabAlong([[4.7, 32], [7.5, 8.2], [30, 8.2], [30, 32]], 38.4, 57, "#1b2040", 13, "gate");
  slabAlong([[7.3, 8.3], [7, 7.5], [8.6, 6.9], [30, 6.9], [30, 8.3]], 38, 57, "#2b3158", 11, "gate");
  for (const start of [39, 45, 51]) {
    // The column, leaning the same way, with a dark slot and a black cross piece on it.
    slabAlong([[8, 7], [9.5, -3], [11.5, -3], [10, 7]], start, start + 1.9, "#3f4c80", 10, "gate");
    // The wet inner edge of it, where the light from the hall runs down.
    slabAlong([[7.96, 7], [9.46, -3], [9.56, -3], [8.06, 7]], start + 1.78, start + 1.93, "#b9c6f2", 10, "gate");
    slabAlong([[8.07, 6], [9.03, -0.4], [9.2, -0.4], [8.24, 6]], start + 0.82, start + 1.06, "#07090f", 2, "gate");
    slabAlong([[8.28, 4.2], [8.54, 2.5], [8.8, 2.5], [8.54, 4.2]], start + 0.62, start + 1.26, "#05070c", 2, "gate");
  }
  // The wall behind the columns.
  slabAlong([[12.4, 7], [14, -4], [15, -4], [15, 7]], 38.8, 57, "#36437a", 12, "gate");
  // A broken figure stands between the first two columns.
  joiner.add("moss", roughen(loft(THREE, [[0, -0.4, 0, 1.1, 0.9], [0.1, 1, 0, 0.6, 0.6], [0, 2.4, 0, 0.95, 0.7], [-0.2, 3.3, 0, 0.7, 0.5], [-0.2, 3.9, 0, 0.3, 0.3]], { sides: joiner.steps(18, 8), smooth: joiner.steps(5, 2) }), 0.3, 1.5, 4), { matrix: place(THREE, [side * 11.3, 0, 43]), colour: "#4c5a34", scale: 2 });
}

// The gate at the entrance, the blocks that hang from the ceiling and the far walls.
function addShell(THREE, joiner, random) {
  for (const side of [-1, 1]) {
    addGate(THREE, joiner, side);
    // Hanging blocks, big and stepped, to the left and right of the light.
    for (const [x, y, z, size] of [[6.6, 18.6, -13, 1.15], [8.4, 22.6, 4, 1.4], [19, 21.4, -15, 1.3]]) {
      const shift = random() * 0.8;
      const hang = (width, height, depth, bottom, colour) => {
        joiner.add("slab", new THREE.BoxGeometry(width * size, height, depth * size), { matrix: place(THREE, [side * (x + shift), y + bottom + height / 2, z]), colour, scale: 4 });
      };
      hang(4.2, 16, 5, 3.2, "#4a5a62");
      hang(4.8, 1.5, 5.6, 1.9, "#39474d");
      hang(4.4, 1, 5.1, 1, "#56676f");
      hang(4.9, 0.6, 5.7, 0.5, "#2f3b41");
      hang(3.4, 0.7, 4, -0.1, "#242e33");
      // The upright strips on the side that faces the light.
      for (const [along, tall] of [[-1.5, 9], [0, 13], [1.5, 9]]) {
        joiner.add("slab", new THREE.BoxGeometry(0.3, tall, 0.5), { matrix: place(THREE, [side * (x + shift - 2.2 * size), y + 3 + tall / 2, z + along * size]), colour: "#a9bec6", scale: 3 });
      }
    }
    // The side walls: ribs from floor to ceiling with heavy bands across.
    // On the left the growths stand in their way, so there are only a few at the back.
    let firstRib = 0;
    let wallAt = 34.6;
    if (side < 0) {
      firstRib = 5;
      wallAt = 58;
    }
    for (let rib = firstRib; rib < 9; rib += 1) {
      const deep = 1.2 + random() * 2.6;
      joiner.add("far", new THREE.BoxGeometry(deep, 60, 3.6 + random() * 1.6), { matrix: place(THREE, [side * (34 - deep / 2), 8, 14 - rib * 6.6]), colour: "#5a6e77", scale: 8 });
    }
    joiner.add("far", new THREE.BoxGeometry(1, 60, 72), { matrix: place(THREE, [side * wallAt, 8, -18]), colour: "#44565e", scale: 9 });
    for (const level of [-5, 9, 21]) {
      joiner.add("far", new THREE.BoxGeometry(3.4, 1.5, 66), { matrix: place(THREE, [side * (wallAt - 1.6), level, -18]), colour: "#4d6069", scale: 7 });
    }
    // The back wall on both sides of the curtain, in stepped piers.
    for (const [x, z, width] of [[23.6, -31.6, 9], [31, -30.6, 7]]) {
      joiner.add("far", new THREE.BoxGeometry(width, 130, 3), { matrix: place(THREE, [side * x, 41, z]), colour: "#4a5d66", scale: 8 });
    }
    // Far floors with a doorway of light, seen between the triangles.
    joiner.add("far", new THREE.BoxGeometry(9, 1.6, 8), { matrix: place(THREE, [side * 27, 0.6, -24]), colour: "#5a6e77", scale: 5 });
    for (const shift of [-1.3, 1.3]) {
      joiner.add("far", taperedBlock(THREE, 1.4, 7, 1.6, 0.7), { matrix: place(THREE, [side * 27 + shift, 1.4, -25]), colour: "#7d929b", scale: 4 });
    }
    joiner.add("far", new THREE.BoxGeometry(2.8, 0.9, 1.6), { matrix: place(THREE, [side * 27, 8, -25]), colour: "#7d929b", scale: 4 });
  }
}

// Where the small white floor lamps stand: along the walkway, on the triangles, by the steps.
function findLampSpots() {
  const spots = [];
  for (const side of [-1, 1]) {
    for (const z of [9, 15.5, 22]) {
      spots.push([side * 5.4, 0.46, z]);
    }
    // Two on the columns of the gate, at different heights.
    spots.push([side * 8.75, 3.6 + side * 0.4, 47.05], [side * 9.1, 1.5 - side * 0.4, 41.05]);
    spots.push([side * 3.7, 4.1, TERRACE_FRONT - 0.4], [side * 8.3, 0.3, 5.9]);
  }
  TRIANGLE_CENTRES.forEach(([x, y, z], triangle) => {
    let mirror = 1;
    if (triangle % 2 === 1) {
      mirror = -1;
    }
    spots.push([x + mirror * 2.2, y + 0.3, z + 4.2], [x - mirror * 3.4, y + 0.3, z + 3.9]);
  });
  return spots;
}

/* The haze, shared by every shader written here and in macrocosm-scene-planets.js. */

const HAZE_DENSITY = 0.0185;
// hazeTint(way): what the haze looks like in a direction. The light falls down one shaft at
// the back, so the haze shines there and is nearly black at the sides and far below.
// addHaze(colour, seen, amount): the colour of something at `seen` (as the camera sees it).
export const HAZE_CODE = `
  uniform vec3 fogColour;
  uniform float hazeAmount;
  uniform float swell;
  uniform vec4 waves;
  // How strongly a wave of light falls on a spot (see setGlory): each is a ring that grows
  // over the floor round the plates and climbs whatever it meets.
  float waveLight(vec3 world) {
    float away = length(world.xz - vec2(0.0, -2.0)) + max(world.y, 0.0) * 0.8;
    vec2 miss = (vec2(away) - waves.xz) / vec2(1.0, 0.8);
    // A sharp front with a long soft tail behind it.
    vec2 rings = exp(-miss * miss / mix(vec2(16.0), vec2(1.6), step(vec2(0.0), miss)));
    return dot(rings, waves.yw);
  }
  vec3 hazeTint(vec3 way) {
    float ahead = max(-way.z, 0.03);
    float across = cameraPosition.x + way.x / ahead * (cameraPosition.z + 29.0) - 1.5;
    float shaft = exp(-across * across / (8.5 * 8.5)) * smoothstep(0.03, 0.4, -way.z);
    float wide = exp(-across * across / (30.0 * 30.0)) * smoothstep(-0.1, 0.5, -way.z);
    float height = mix(0.3, 1.0, smoothstep(-0.42, 0.1, way.y)) * mix(1.0, 1.25, smoothstep(0.1, 0.6, way.y) * shaft);
    return fogColour * (0.19 + 0.35 * wide + 0.7 * shaft) * height * (1.0 + swell * (0.35 + shaft * 0.7));
  }
  vec3 addHaze(vec3 colour, vec3 seen, float amount) {
    float share = 1.0 - exp(-pow(length(seen) * amount * hazeAmount * ${HAZE_DENSITY}, 2.0));
    vec3 way = seen * mat3(viewMatrix);
    // What is bright already gains little, or white things would lose their shape.
    float bright = max(colour.r, max(colour.g, colour.b));
    colour *= 1.0 + 1.6 * waveLight(cameraPosition + way) / (1.0 + 5.0 * bright);
    return mix(colour, hazeTint(normalize(way)), share);
  }
`;

// Gives one of Three.js' own materials the same haze as the shaders written here.
// `change` may alter the shader further; `key` then names that change, because Three.js
// shares one program between materials that look alike to it.
export function addHazeTo(material, uniforms, change = null, key = "") {
  material.fog = false;
  material.customProgramCacheKey = () => {
    return `macrocosm ${key}`;
  };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.fogColour = uniforms.fogColour;
    for (const name of ["hazeAmount", "swell", "waves"]) {
      shader.uniforms[name] = uniforms[name];
    }
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${HAZE_CODE}`)
      .replace("#include <tonemapping_fragment>", "gl_FragColor.rgb = addHaze(gl_FragColor.rgb, -vViewPosition, 1.0);\n#include <tonemapping_fragment>");
    if (change !== null) {
      change(shader);
    }
  };
  return material;
}

// The wet tops of the walkway and the floor. They mirror the curtain, the planets and
// the lamps: for each spot the shader works out where its reflection goes.
function makeWetFloor(THREE, uniforms, slabMap) {
  const pieces = [];
  // Adds one flat piece: its middle, size and height.
  function piece(x, z, width, depth, y) {
    const geometry = new THREE.PlaneGeometry(width, depth, 1, 1);
    geometry.rotateX(-Math.PI / 2);
    geometry.translate(x, y, z);
    pieces.push(geometry);
  }
  piece(0, (WALKWAY_START + WALKWAY_END) / 2, 10.6, WALKWAY_END - WALKWAY_START, 0.005);
  piece(0, (WALKWAY_START + FLOOR_BACK) / 2, 17.4, WALKWAY_START - FLOOR_BACK, 0);
  piece(0, -2.4, 13.8, 10.6, 0.305);
  const positions = [];
  for (const geometry of pieces) {
    const flat = geometry.toNonIndexed();
    positions.push(...flat.getAttribute("position").array);
    flat.dispose();
    geometry.dispose();
  }
  const joined = new THREE.BufferGeometry();
  joined.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  const material = new THREE.ShaderMaterial({
    uniforms: { ...uniforms, slabMap: { value: slabMap } },
    vertexShader: `
      varying vec3 world;
      varying vec3 seenAt;
      void main() {
        world = position;
        vec4 seen = viewMatrix * vec4(position, 1.0);
        seenAt = seen.xyz;
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `
      varying vec3 world;
      varying vec3 seenAt;
      uniform sampler2D noiseMap;
      uniform sampler2D foilMap;
      uniform sampler2D slabMap;
      uniform float seconds;
      uniform vec3 beamColour;
      uniform vec4 planetSpots[15];
      uniform vec3 planetTints[15];
      ${HAZE_CODE}
      uniform float curtainOpen;
      ${CURTAIN_CODE}
      ${curtainEdgeCode(CURTAIN)}
      void main() {
        // Bricks of fine ridges, as on the real walkway.
        vec3 stone = texture2D(slabMap, vec2(world.x, world.z) * 0.13).rgb;
        float ridges = texture2D(slabMap, vec2(world.x, world.z) * 0.47 + 0.3).g;
        // Water stands in the low places and leaves rough dry strips between them.
        float lowPlaces = texture2D(noiseMap, world.xz * vec2(0.03, 0.045) + 0.2).r * 0.62 + texture2D(noiseMap, world.xz * vec2(0.13, 0.05) + 0.6).r * 0.38;
        float puddle = smoothstep(0.47, 0.55, lowPlaces + (ridges - 0.42) * 0.12);
        // Planks across the walkway, about a metre and a half deep and no two alike, each cut
        // once or twice along its length.
        float isWalkway = step(${WALKWAY_START.toFixed(1)}, world.z);
        float plank = world.z / 1.5 + (texture2D(noiseMap, vec2(floor(world.z / 1.5) * 0.37, 0.5)).r - 0.5) * 0.3;
        float number = floor(plank);
        float ownTone = fract(sin(number * 12.9898) * 43758.5453);
        float cut = world.x + (ownTone - 0.5) * 6.0;
        // The joints are worn: they fade out where silt has filled them.
        float worn = 0.25 + 0.75 * smoothstep(0.42, 0.6, texture2D(noiseMap, world.xz * vec2(0.21, 0.11) + 0.7).r);
        float joint = max(smoothstep(0.03, 0.01, min(fract(plank), 1.0 - fract(plank))), smoothstep(0.04, 0.012, abs(cut)) * step(0.45, ownTone)) * isWalkway * worn;
        puddle *= 1.0 - joint * 0.9;
        // The skin of water: long broken ripples that lie across the way you look.
        vec2 wide = texture2D(foilMap, world.xz * vec2(0.07, 0.11) + vec2(seconds * 0.002, seconds * 0.004)).rg - 0.5;
        vec2 fine = texture2D(foilMap, world.xz * vec2(0.31, 0.4) - vec2(0.0, seconds * 0.006)).rg - 0.5;
        vec2 ripple = wide * mix(0.12, 0.04, puddle) + fine * mix(0.16, 0.018, puddle);
        ripple.y += (ridges - 0.42) * mix(0.2, 0.015, puddle) + (ownTone - 0.5) * 0.02 * isWalkway;
        // Leaning the slopes along the way you look draws the reflections out downwards.
        vec3 normal = normalize(vec3(ripple.x * 0.35, 1.0, ripple.y * 1.25));
        vec3 inward = normalize(world - cameraPosition);
        vec3 bounce = reflect(inward, normal);
        bounce.y = max(bounce.y, 0.015);
        vec3 mirrored = hazeTint(normalize(bounce)) * 0.75;
        if (bounce.z < 0.0) {
          float away = (${CURTAIN.z.toFixed(1)} - world.z) / bounce.z;
          vec3 hit = world + bounce * away;
          float inside = curtainPresence(hit.x) * step(hit.y, 42.0);
          vec3 cloth = curtainSheet(hit.xy, foilMap, noiseMap, seconds) + fogColour * 0.16;
          // Where the curtain is open, the pale stone of the door tower lies on the floor instead.
          float gap = curtainGap(hit.y, curtainOpen);
          float isGap = smoothstep(gap, gap - 0.6, abs(hit.x - ${CURTAIN.middle.toFixed(1)})) * step(0.05, gap);
          cloth = mix(cloth, vec3(0.12, 0.26, 0.29) * smoothstep(1.0, 1.4, abs(hit.x - ${CURTAIN.middle.toFixed(1)})), isGap);
          mirrored = mix(mirrored, cloth, inside);
          // The pale wall between the steps stands in front of the curtain.
          float near = (${TERRACE_FRONT.toFixed(1)} - world.z) / bounce.z;
          vec3 wall = world + bounce * near;
          float isWall = step(0.0, near) * smoothstep(4.5, 4.2, abs(wall.x)) * smoothstep(${TERRACE_HEIGHT.toFixed(1)}, ${TERRACE_HEIGHT.toFixed(1)} - 0.3, wall.y);
          mirrored = mix(mirrored, vec3(0.62, 0.82, 0.88) * (0.3 + 0.5 * exp(-wall.x * wall.x / (2.6 * 2.6))), isWall);
        }
        for (int index = 0; index < 15; index += 1) {
          vec3 offset = planetSpots[index].xyz - world;
          float along = dot(offset, bounce);
          float miss = length(offset - bounce * along);
          float radius = planetSpots[index].w;
          float cover = smoothstep(radius * 1.05, radius * 0.8, miss) * step(0.0, along);
          mirrored = mix(mirrored, planetTints[index] * 0.42 + mirrored * 0.2, cover);
        }
        float glance = pow(1.0 - clamp(dot(-inward, normal), 0.0, 1.0), 3.2);
        float shine = mix(0.12, 0.98, glance) * mix(0.3, 1.0, puddle);
        vec3 colour = stone * vec3(0.045, 0.07, 0.08) * mix(1.7, 0.5, puddle) * mix(1.0, 0.6 + ownTone * 0.8, isWalkway) + mirrored * shine;
        // The dry ridges catch thin broken lines of light.
        colour += fogColour * 0.34 * smoothstep(0.46, 0.66, ridges) * (1.0 - puddle) * glance * 2.0;
        colour *= 1.0 - joint * 0.65;
        // Strips of moss along both edges of the walkway, and the seams across it.
        float moss = smoothstep(0.2, 0.06, abs(abs(world.x) - 4.62)) * isWalkway * (0.4 + texture2D(noiseMap, world.xz * 0.6).g);
        colour = mix(colour, vec3(0.022, 0.027, 0.01), clamp(moss, 0.0, 0.85));
        float seam = smoothstep(0.1, 0.05, abs(fract(world.z / 9.0) - 0.5) * 9.0) * isWalkway;
        colour *= 1.0 - seam * 0.85;
        // The wave of light glitters on the ripples as it passes.
        colour += beamColour * waveLight(world) * (0.05 + 0.3 * smoothstep(0.3, 0.8, texture2D(foilMap, world.xz * vec2(0.16, 0.34)).b));
        gl_FragColor = vec4(addHaze(colour, seenAt, 1.0), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  return new THREE.Mesh(joined, material);
}

// The haze behind everything: lighter round the beam, dark at the bottom and the edges.
function makeBackdrop(THREE, uniforms) {
  const material = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 direction;
      void main() {
        direction = position;
        vec4 seen = viewMatrix * vec4(cameraPosition + position, 1.0);
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `
      varying vec3 direction;
      ${HAZE_CODE}
      void main() {
        gl_FragColor = vec4(hazeTint(normalize(direction)), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(150, 24, 16), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return mesh;
}

// The pale beam that falls from the ceiling at the back, as a few soft upright sheets.
// While the curtain opens it is dimmed, so that it doesn't lie like a veil over the opening.
function makeBeam(THREE, uniforms, { count, at, step, wide, tall, isFromBehind }) {
  let sideCode = "1.0";
  if (isFromBehind) {
    sideCode = "smoothstep(-4.0, -22.0, cameraPosition.z - number)";
  }
  const geometry = new THREE.PlaneGeometry(1, 1);
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 sheet;
      varying float number;
      void main() {
        sheet = uv;
        vec4 world = instanceMatrix * vec4(position, 1.0);
        number = instanceMatrix[3].z;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `
      varying vec2 sheet;
      varying float number;
      uniform sampler2D noiseMap;
      uniform vec3 beamColour;
      uniform float seconds;
      uniform float swell;
      uniform float curtainOpen;
      void main() {
        float sides = smoothstep(0.0, 0.32, sheet.x) * smoothstep(1.0, 0.68, sheet.x);
        float dust = 0.6 + texture2D(noiseMap, vec2(sheet.x * 0.8 + number * 0.13, sheet.y * 0.35 + seconds * 0.006)).r * 0.7;
        float strength = sides * dust * smoothstep(0.05, 0.62, sheet.y) * (0.034 + swell * 0.03);
        // Added to colours that are already ready for the screen, so it's kept as it is.
        strength *= (1.0 - curtainOpen * 0.95) * ${sideCode};
        gl_FragColor = vec4(beamColour * strength, 1.0);
      }`,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  for (let index = 0; index < count; index += 1) {
    mesh.setMatrixAt(index, place(THREE, at.map((value, axis) => { return value + step[axis] * index; }), [0, 0, -0.035 * index], [wide + index * 1.2, tall, 1]));
  }
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  return mesh;
}

/* Putting it together. */

// The haze and the lights at the entrance (violet) and in play (teal).
const MOODS = [
  { fog: "#a3a0c6", beam: "#d6d2f0", key: "#dcd6ff", keyPower: 2.2, sky: "#7a78b4", ground: "#0c0b18", fill: 0.42 },
  { fog: "#558f9b", beam: "#a9e2ee", key: "#dff4f8", keyPower: 3.6, sky: "#6fb0c0", ground: "#071014", fill: 0.62 },
];

// The arches' windows of light, brightest at the sill, as if a lamp stood behind it.
function makeNicheLights(THREE, niches, steps) {
  const nicheShape = new THREE.BoxGeometry(0.3, 1.26, 0.06, 1, steps, 1);
  const nicheTints = [];
  const nichePlaces = nicheShape.getAttribute("position");
  for (let index = 0; index < nichePlaces.count; index += 1) {
    const tone = mix(0.12, 0.85, Math.pow(0.5 - nichePlaces.getY(index) / 1.26, 1.9));
    nicheTints.push(tone * 0.82, tone, tone * 0.98);
  }
  nicheShape.setAttribute("color", new THREE.BufferAttribute(new Float32Array(nicheTints), 3));
  const nicheLight = new THREE.InstancedMesh(nicheShape, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }), niches.length);
  niches.forEach((niche, index) => {
    nicheLight.setMatrixAt(index, place(THREE, niche.position, [0, 0, 0], [niche.size, niche.size, niche.size]));
  });
  nicheLight.frustumCulled = false;
  return nicheLight;
}

// Builds the hall. With a `layout` from Explore only the light, the haze, the curtain and the
// tower behind it are made here, and `materials` holds what its own stone is made of.
export function createSurroundings(THREE, { scene, textures, quality, layout = GAME_LAYOUT }) {
  let detail = 1.2;
  if (quality === "medium") {
    detail = 0.9;
  }
  if (quality === "low") {
    detail = 0.42;
  }
  const random = seededRandom(2024);
  const joiner = createJoiner(THREE, detail);
  const group = new THREE.Group();
  const isOwnFloor = layout === GAME_LAYOUT;
  let niches = [];
  if (isOwnFloor) {
    addFloors(THREE, joiner, random);
    addTriangles(THREE, joiner, random);
    addOuterDecks(THREE, joiner, random);
    addBrokenCorner(THREE, joiner);
    addTerrace(THREE, joiner, random);
    niches = addStatues(THREE, joiner, random);
    addShell(THREE, joiner, random);
  }
  const uniforms = {
    fogColour: { value: new THREE.Color() },
    beamColour: { value: new THREE.Color() },
    hazeAmount: { value: 1 },
    swell: { value: 0 },
    waves: { value: [0, 0, 0, 0] },
    seconds: { value: 0 },
    noiseMap: { value: textures.noise },
    foilMap: { value: textures.foil },
    // How far the curtain is open, and how much of it there is to see (below 1 while it fades).
    curtainOpen: { value: 0 },
    curtainShown: { value: 1 },
    planetSpots: { value: new Float32Array(60) },
    planetTints: { value: Array.from({ length: 15 }, () => { return new THREE.Color(); }) },
  };
  const materials = {
    gate: new THREE.MeshStandardMaterial({ map: textures.gate, bumpMap: textures.gate, bumpScale: 1.4, vertexColors: true, roughness: 0.36, metalness: 0.3 }),
    slab: new THREE.MeshStandardMaterial({ map: textures.slab, bumpMap: textures.slab, bumpScale: 1.6, vertexColors: true, roughness: 0.46, metalness: 0.35 }),
    inlay: new THREE.MeshStandardMaterial({ map: textures.inlay, vertexColors: true, roughness: 0.42, metalness: 0.45 }),
    moss: new THREE.MeshStandardMaterial({ map: textures.slab, bumpMap: textures.noise, bumpScale: 4, vertexColors: true, roughness: 0.94 }),
    pale: new THREE.MeshStandardMaterial({ map: textures.grime, vertexColors: true, roughness: 0.34, metalness: 0.3, emissive: "#a5cfd9", emissiveMap: textures.grime, emissiveIntensity: 0.55 }),
    far: new THREE.MeshLambertMaterial({ map: textures.slab, vertexColors: true }),
  };
  for (const [name, material] of Object.entries(materials)) {
    addHazeTo(material, uniforms);
    if (!isOwnFloor) {
      continue;
    }
    const mesh = new THREE.Mesh(joiner.build(name), material);
    if (name !== "far" && name !== "gate") {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
    group.add(mesh);
  }

  const curtain = makeCurtain(THREE, uniforms, { quality, hazeCode: HAZE_CODE, layout: layout.curtain });
  const tower = makeDoorTower(THREE, uniforms, { slabMap: textures.slab, detail, hazeCode: HAZE_CODE, layout: layout.tower });
  // Nobody can see it while the curtain is shut.
  tower.visible = false;
  group.add(makeBackdrop(THREE, uniforms), curtain, tower, makeBeam(THREE, uniforms, layout.beams));
  let lampSpots = layout.lampSpots;
  if (isOwnFloor) {
    group.add(makeWetFloor(THREE, uniforms, textures.slab), makeGrowths(THREE, uniforms, detail, HAZE_CODE), makeNicheLights(THREE, niches, joiner.steps(6, 2)));
    lampSpots = findLampSpots();
  } else {
    materials.growth = makeGrowthMaterial(THREE, uniforms, HAZE_CODE);
  }
  const lamps = new THREE.InstancedMesh(new THREE.BoxGeometry(0.19, 0.27, 0.19), new THREE.MeshBasicMaterial({ color: "#eefcff", fog: false }), lampSpots.length);
  lampSpots.forEach((spot, index) => {
    lamps.setMatrixAt(index, place(THREE, spot));
  });
  lamps.frustumCulled = false;
  group.add(lamps);

  // The light falls from the back, over the terrace and towards the viewer.
  const key = new THREE.DirectionalLight("#ffffff", 1);
  key.position.set(...layout.key.from);
  key.target.position.set(...layout.key.to);
  if (quality !== "low") {
    key.castShadow = true;
    let mapSize = 1024;
    if (quality === "high") {
      mapSize = 2048;
    }
    key.shadow.mapSize.set(mapSize, mapSize);
    key.shadow.camera.left = -layout.key.half;
    key.shadow.camera.right = layout.key.half;
    key.shadow.camera.top = layout.key.half - 2;
    key.shadow.camera.bottom = 2 - layout.key.half;
    key.shadow.camera.near = layout.key.near;
    key.shadow.camera.far = layout.key.far;
    key.shadow.bias = -0.0008;
    key.shadow.normalBias = layout.key.normalBias;
  }
  // A weaker one from behind the viewer, so that fronts aren't pitch black.
  const front = new THREE.DirectionalLight("#9fd0de", 0.42);
  front.position.set(-9, 12, 30);
  const hemisphere = new THREE.HemisphereLight("#ffffff", "#444444", 1);
  group.add(key, key.target, front, hemisphere);
  scene.environment = textures.surroundings;
  scene.environmentIntensity = 0.8;
  scene.add(group);

  const first = new THREE.Color();
  const second = new THREE.Color();
  let keyPower = 1;

  // Sets the light: 0 the violet haze of the entrance, 1 the teal one of the encounter.
  function setMood(amount) {
    // Mixes one colour of the two moods into `target`.
    function blend(name, target) {
      first.set(MOODS[0][name]);
      second.set(MOODS[1][name]);
      target.copy(first).lerp(second, amount);
    }
    blend("fog", uniforms.fogColour.value);
    blend("beam", uniforms.beamColour.value);
    blend("key", key.color);
    blend("sky", hemisphere.color);
    blend("ground", hemisphere.groundColor);
    // The entrance is a long way back, so the haze is thinner there.
    uniforms.hazeAmount.value = mix(0.6, 1, amount);
    keyPower = mix(MOODS[0].keyPower, MOODS[1].keyPower, amount);
    hemisphere.intensity = mix(MOODS[0].fill, MOODS[1].fill, amount);
  }
  setMood(0);

  // The light for when the planets align: `swell` (0 or more) is how much brighter the whole
  // hall is, `waves` two rings of light, each { reach (metres from the plates), strength }.
  function setGlory(swell, [first, second]) {
    uniforms.swell.value = swell;
    uniforms.waves.value = [first.reach, first.strength, second.reach, second.strength];
    key.intensity = keyPower * layout.key.power * (1 + swell * 0.45);
  }

  // Opens the curtain: `open` from 0 (shut) to 1, and `shown` from 0 (not there) to 1.
  // `isBehind` says that somebody may see behind it, and so the tower when it is shut too.
  function setCurtain(open, shown = 1, isBehind = false) {
    uniforms.curtainOpen.value = open;
    uniforms.curtainShown.value = shown;
    curtain.material.transparent = shown < 1;
    tower.visible = open > 0 || shown < 1 || isBehind;
  }

  return {
    uniforms,
    materials,
    lampSpots,
    setMood,
    setGlory,
    setCurtain,
    update(seconds) {
      uniforms.seconds.value = seconds;
    },
  };
}

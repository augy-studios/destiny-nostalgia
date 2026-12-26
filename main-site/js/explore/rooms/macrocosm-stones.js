// Explore: what stands on the floors of Macrocosm's hall: the four triangles, which are deep
// dark trays with a broad steel rim, the huge plain platforms on both sides, the slab blocks
// with their pale narrow ends and panels of fish scales, the two smooth dark posts in the
// lane, and the mossy blocks round the plates with small jars at their feet.
import { seededRandom } from "../../play/macrocosm-scene-paint.js";
import { loft, place, roughen } from "../../play/macrocosm-scene-shapes.js";
import { GROUND } from "./macrocosm-ground.js";
import { CORNERS, LANE_HEIGHT, PLATFORM, TRIANGLE_GROW, TRIANGLES } from "./macrocosm-plan.js";

const FACE = "#2d3d44";
const END = "#a9c0ca";
const BLACK = "#141b1f";
const STEEL = "#5d676d";
const MOSS = ["#4a5630", "#56613a", "#414b2c"];

/* Slab blocks. */

// One slab block, `wide` metres across and about as tall as a house door is high twice over.
// It is two leaves side by side whose tops differ by a hand. Their broad sides are dark, each
// with a sunk panel that narrows upwards; their ends are pale.
export function addSlabBlock(kit, random, [x, y, z], turn, { wide = 5.4, tall = 4.8, thick = 1.8 } = {}) {
  const [cosine, sine] = [Math.cos(turn), Math.sin(turn)];
  const at = ([across, up, along]) => { return [x + across * cosine + along * sine, y + up, z - across * sine + along * cosine]; };
  const facing = ([across, up, along]) => { return [across * cosine + along * sine, up, along * cosine - across * sine]; };
  const face = (surface, corners, way, options) => { kit.quad(surface, corners.map(at), facing(way), options); };
  // The foot: thin slabs, each a little askew from the one below.
  for (const [grow, bottom, top, shift, colour] of [[0.62, 0, 0.2, 0.08, "#53666f"], [0.42, 0.2, 0.36, -0.1, "#33434a"], [0.2, 0.36, 0.52, 0.04, "#6a7f89"]]) {
    kit.turned("slab", at([shift, (bottom + top) / 2, shift * 0.6]), [wide + grow * 2, top - bottom, thick + grow * 1.7], [0, turn, 0], colour, 3);
  }
  const foot = 0.52;
  const lower = random() < 0.5;
  for (const side of [-1, 1]) {
    let height = tall;
    if ((side < 0) === lower) {
      height -= 0.16 + random() * 0.14;
    }
    // Everything leans in a little on the way up.
    const outerFoot = side * (wide / 2);
    const outerTop = side * (wide / 2 - 0.26);
    const inner = side * 0.05;
    const [deepFoot, deepTop] = [thick / 2, thick / 2 - 0.16];
    for (const front of [-1, 1]) {
      face("slab", [[inner, foot, front * deepFoot], [outerFoot, foot, front * deepFoot], [outerTop, height, front * deepTop], [inner, height, front * deepTop]], [0, 0.03, front], { colour: FACE, scale: 2.6 });
      // The panel, with a thin pale frame round it.
      const middle = side * wide * 0.25;
      const deepAt = (up) => { return deepFoot + ((deepTop - deepFoot) * (up - foot)) / (height - foot); };
      for (const [grow, out, surface, options] of [[0.05, 0.012, "slab", { colour: "#5b6f78", scale: 2 }], [0, 0.026, "ground", { kind: GROUND.scales }]]) {
        const [low, high] = [foot + 0.22 - grow, height - 0.3 + grow];
        const [halfFoot, halfTop] = [wide * 0.165 + grow, wide * 0.085 + grow];
        const corners = [[middle - halfFoot, low], [middle + halfFoot, low], [middle + halfTop, high], [middle - halfTop, high]];
        const own = { ...options };
        if (surface === "ground") {
          own.spots = corners.map(([across, up]) => { return [across - middle + x * 3, up + z * 2]; });
        }
        face(surface, corners.map(([across, up]) => { return [across, up, front * (deepAt(up) + out)]; }), [0, 0.03, front], own);
      }
    }
    face("slab", [[outerFoot, foot, -deepFoot], [outerFoot, foot, deepFoot], [outerTop, height, deepTop], [outerTop, height, -deepTop]], [side, 0.05, 0], { colour: END, scale: 1.7 });
    face("slab", [[inner, foot, -deepFoot], [inner, foot, deepFoot], [inner, height, deepTop], [inner, height, -deepTop]], [-side, 0, 0], { colour: "#0b1013", scale: 3 });
    face("slab", [[inner, height, -deepTop], [outerTop, height, -deepTop], [outerTop, height, deepTop], [inner, height, deepTop]], [0, 1, 0], { colour: "#7b919b", scale: 2 });
    // Fine cuts across the pale end.
    for (let cut = 0; cut < kit.steps(7, 0); cut += 1) {
      const up = foot + 0.4 + ((cut + random() * 0.7) / 7) * (height - foot - 0.6);
      const out = outerFoot + ((outerTop - outerFoot) * (up - foot)) / (height - foot);
      kit.turned("slab", at([out - side * 0.03, up, (random() - 0.5) * thick * 0.4]), [0.08, 0.03, thick * (0.3 + random() * 0.35)], [0, turn, 0], "#4c5f68", 2);
    }
  }
}

/* The triangles. */

// The outline of a triangle with round corners, `grow` times as wide as its planets stand.
function triangleOutline([x, , z], mirror, grow, parts) {
  const corners = CORNERS.map(([across, along]) => { return [across * mirror * grow, along * grow]; });
  const outline = [];
  corners.forEach((corner, index) => {
    const before = corners[(index + 2) % 3];
    const after = corners[(index + 1) % 3];
    const mix = (from, to, share) => { return [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share]; };
    const [first, last] = [mix(corner, before, 0.12), mix(corner, after, 0.12)];
    for (let part = 0; part <= parts; part += 1) {
      const share = part / parts;
      const point = mix(mix(first, corner, share), mix(corner, last, share), share);
      outline.push([x + point[0], z + point[1]]);
    }
  });
  return outline;
}

// A band between two outlines, each at its own height, that looks away from the middle, or
// towards it with isInward.
function addBand(kit, [x, , z], [first, firstY], [second, secondY], colour, isInward = false) {
  for (let index = 0; index < first.length; index += 1) {
    const next = (index + 1) % first.length;
    let way = 1;
    if (isInward) {
      way = -1;
    }
    const facing = [(first[index][0] + first[next][0] - 2 * x) * way, 0, (first[index][1] + first[next][1] - 2 * z) * way];
    kit.quad("slab", [[first[index][0], firstY, first[index][1]], [first[next][0], firstY, first[next][1]], [second[next][0], secondY, second[next][1]], [second[index][0], secondY, second[index][1]]], facing, { colour, scale: 4 });
  }
}

// One triangle: its tray, its sides, the arches below and the five blocks that stand on it.
function addTriangle(kit, random, middle, index) {
  const { THREE } = kit;
  const [x, y, z] = middle;
  const mirror = -Math.sign(x);
  const parts = kit.steps(6, 2);
  const outline = (grow) => { return triangleOutline(middle, mirror, grow, parts); };
  const [outer, inner] = [outline(TRIANGLE_GROW), outline(TRIANGLE_GROW - 0.16)];
  // The broad steel rim, and the floor sunk inside it.
  kit.floor(GROUND.tray, inner, y - 0.26);
  kit.floor(GROUND.plain, outer, y, { holes: [inner], surface: "slab", colour: STEEL });
  addBand(kit, middle, [inner, y], [inner, y - 0.26], "#8b989e", true);
  // A second thin edge on the rim, which catches the light.
  addBand(kit, middle, [outline(TRIANGLE_GROW - 0.02), y + 0.05], [outline(TRIANGLE_GROW - 0.02), y - 0.02], "#9fb0b7");
  addBand(kit, middle, [outline(TRIANGLE_GROW - 0.05), y + 0.05], [outline(TRIANGLE_GROW - 0.05), y - 0.02], "#4a555a", true);
  const [lipOut, lipIn] = [outline(TRIANGLE_GROW - 0.02), outline(TRIANGLE_GROW - 0.05)];
  lipOut.forEach((corner, at) => {
    const next = (at + 1) % lipOut.length;
    kit.quad("slab", [[corner[0], y + 0.05, corner[1]], [lipOut[next][0], y + 0.05, lipOut[next][1]], [lipIn[next][0], y + 0.05, lipIn[next][1]], [lipIn[at][0], y + 0.05, lipIn[at][1]]], [0, 1, 0], { colour: "#7f8f96", scale: 4 });
  });
  // The plain black sides with one long groove, and the belly that slopes in below them.
  const layers = [[TRIANGLE_GROW, 0, "#4b5a61"], [TRIANGLE_GROW, -0.42, "#1a2327"], [TRIANGLE_GROW - 0.05, -1.05, "#05080a"], [TRIANGLE_GROW - 0.075, -1.2, "#1f292e"], [TRIANGLE_GROW - 0.24, -2.9, "#10171a"], [0.42, -4.3, "#0c1114"]];
  for (let layer = 0; layer < layers.length - 1; layer += 1) {
    addBand(kit, middle, [outline(layers[layer][0]), y + layers[layer][1]], [outline(layers[layer + 1][0]), y + layers[layer + 1][1]], layers[layer][2]);
  }
  kit.floor(GROUND.plain, outline(0.42), y - 4.3, { isUnder: true, colour: BLACK });
  // Big shallow arches carry it from below.
  for (const shift of [-4.6, 0.4, 4.8]) {
    const arch = new THREE.Shape();
    arch.moveTo(-8, 0);
    arch.quadraticCurveTo(-5.4, -3.6, 0, -3.7);
    arch.quadraticCurveTo(5.4, -3.6, 8, 0);
    arch.lineTo(7, 0);
    arch.quadraticCurveTo(4.6, -2.7, 0, -2.8);
    arch.quadraticCurveTo(-4.6, -2.7, -7, 0);
    arch.closePath();
    const size = 1 - Math.abs(shift) * 0.05;
    kit.add("slab", new THREE.ExtrudeGeometry(arch, { depth: 0.9, bevelEnabled: false, curveSegments: kit.steps(10, 4) }), { matrix: place(THREE, [x, y - 2.3, z + shift - 0.45], [0, 0, 0], [size, 1, 1]), colour: "#28343a", scale: 4 });
  }
  // A slab block at each corner, under its planet, and one with a dark red cloth in the middle.
  CORNERS.forEach(([across, along], corner) => {
    addSlabBlock(kit, random, [x + across * mirror * 0.94, y - 0.26, z + along * 0.94], Math.atan2(across * mirror, along), { wide: [5.6, 4.7, 6.3][(corner + index) % 3], tall: [4.8, 4.5, 5][(corner + index) % 3] });
  });
  const block = [x, y - 0.26, z - 0.6];
  const sections = [[0, 0, 0, 2.1, 1.6], [0, 0.26, 0, 2.02, 1.5], [0, 0.3, 0, 1.72, 1.24], [0, 0.72, 0, 1.6, 1.16], [0, 3.3, 0, 1.42, 1.02], [0, 3.5, 0, 1.3, 0.92]];
  kit.add("slab", loft(THREE, sections, { sides: kit.steps(20, 12), square: 0.2 }), { matrix: place(THREE, block), colour: "#263137", scale: 2.4 });
  for (const front of [-1, 1]) {
    kit.quad("slab", [[x - 0.62, y + 3.26, z - 0.6 + front * 1.12], [x + 0.62, y + 3.26, z - 0.6 + front * 1.12], [x + 0.66, y + 0.5, z - 0.6 + front * 1.34], [x - 0.66, y + 0.5, z - 0.6 + front * 1.34]], [0, 0.1, front], { colour: "#4c1517", scale: 1.6 });
  }
  kit.block("slab", [x - 0.62, x + 0.62], [y + 3.22, y + 3.28], [z - 1.72, z + 0.52], "#4c1517", 1.6);
}

/* The rectangular platforms. */

// One platform with its slab blocks and the low brick wall at its back.
function addPlatform(kit, random, side) {
  const { fromX, toX, fromZ, toZ, y } = PLATFORM;
  const outline = (inset) => {
    return [[fromX + inset, toZ - inset], [toX, toZ - inset], [toX, fromZ + inset], [fromX + inset, fromZ + inset]].map(([x, z]) => { return [side * x, z]; });
  };
  kit.floor(GROUND.planks, outline(0), y);
  // Its edge, and the plain black underside that slopes in.
  const layers = [[0, 0, "#93a9b3"], [0, -0.32, "#26333a"], [0.3, -0.36, "#1b2529"], [0.3, -1.5, "#0a0f12"], [0.55, -1.6, "#1d282d"], [5.4, -6.2, "#0e1518"]];
  for (let layer = 0; layer < layers.length - 1; layer += 1) {
    const [first, second] = [outline(layers[layer][0]), outline(layers[layer + 1][0])];
    for (const [corner, next, facing] of [[0, 1, [0, 0, 1]], [2, 3, [0, 0, -1]], [3, 0, [-side, 0, 0]]]) {
      kit.quad("slab", [[first[corner][0], y + layers[layer][1], first[corner][1]], [first[next][0], y + layers[layer][1], first[next][1]], [second[next][0], y + layers[layer + 1][1], second[next][1]], [second[corner][0], y + layers[layer + 1][1], second[corner][1]]], facing, { colour: layers[layer][2], scale: 5 });
    }
  }
  kit.floor(GROUND.plain, outline(5.4), y - 6.2, { isUnder: true, colour: BLACK });
  // Worn pieces along the edge that looks at the floor.
  for (let z = fromZ + 0.6; z < toZ - 1;) {
    const piece = 0.7 + random() * 2;
    if (random() < 0.7) {
      kit.block("slab", [side * (fromX - 0.1 - random() * 0.24), side * (fromX + 0.3)], [y - 0.24, y - 0.06], [z, z + piece - 0.1], ["#869ca6", "#6b808a"][Math.floor(random() * 2)], 2);
    }
    z += piece;
  }
  const blocks = [[39.4, -9.6, 0.5, 5.2], [52.4, -10.6, -0.2, 6.2], [39, -28.2, 2.5, 5.6], [47.8, -21.4, 1.4, 6.4], [57, -28.6, 0.1, 5]];
  for (const [x, z, turn, wide] of blocks) {
    addSlabBlock(kit, random, [side * x, y, z], side * turn, { wide });
  }
  // A low wall of bricks runs along the back of it, by the hall's side.
  for (let brick = 0; brick < kit.steps(34, 14); brick += 1) {
    const z = fromZ + 1 + random() * (toZ - fromZ - 4);
    const up = random() * 1.6;
    kit.block("slab", [side * (toX - 0.9), side * (toX - 0.55 - random() * 0.3 - 0.4)], [y + up, y + up + 0.34], [z, z + 1 + random() * 1.8], ["#33464e", "#41565f", "#28373e"][Math.floor(random() * 3)], 2.4);
  }
  kit.block("slab", [side * (toX - 0.95), side * toX], [y, y + 2.1], [fromZ + 0.6, toZ - 0.6], "#24323a", 4);
}

/* Posts and mossy blocks. */

// The two smooth, nearly black posts that frame the dark wall: cut off on top with a small step.
function addPosts(kit) {
  for (const side of [-1, 1]) {
    const [x, z, y] = [side * 6.8, -28, LANE_HEIGHT];
    kit.block("slab", [x - 2.25, x + 2.25], [y, y + 0.22], [z - 1.95, z + 1.95], "#2c3a40", 3);
    kit.wedge("slab", [[x - 1.5, x + 1.5, z - 1.05, z + 1.05], y + 8.3], [[x - 2, x + 2, z - 1.6, z + 1.6], y + 0.2], "#1a2327", 6);
    // Thin leaves lie on its faces, so that its edges are cut in twice.
    kit.wedge("slab", [[x - 1.12, x + 1.12, z - 1.13, z + 1.13], y + 8.05], [[x - 1.56, x + 1.56, z - 1.69, z + 1.69], y + 0.5], "#141b1e", 6);
    kit.wedge("slab", [[x - 1.58, x + 1.58, z - 0.7, z + 0.7], y + 8.05], [[x - 2.09, x + 2.09, z - 1.14, z + 1.14], y + 0.5], "#141b1e", 6);
    kit.wedge("slab", [[x - 1.05, x + 1.05, z - 0.7, z + 0.7], y + 8.75], [[x - 1.12, x + 1.12, z - 0.78, z + 0.78], y + 8.28], "#2b383e", 3);
  }
}

// One mossy block: a black base in two steps, and on it an upright stone that has broken off
// aslant. With isFigure the stone still has something of a body on top.
function addMossyBlock(kit, random, { at: [x, z], base, wide, tall, turn, isFigure = false }) {
  const { THREE } = kit;
  const [baseWide, baseDeep, baseTall] = base;
  kit.turned("slab", [x, baseTall * 0.22, z], [baseWide, baseTall * 0.44, baseDeep], [0, turn, 0], "#1e272b", 2.6);
  kit.turned("slab", [x, baseTall * 0.7, z], [baseWide - 0.6, baseTall * 0.6, baseDeep - 0.6], [0, turn, 0], "#1a2226", 2.6);
  kit.turned("slab", [x, baseTall * 0.985, z], [baseWide - 0.5, 0.09, baseDeep - 0.5], [0, turn, 0], "#47575e", 2);
  // Fish scales on the long side of the wider bases.
  if (baseWide > 4) {
    for (const front of [-1, 1]) {
      const [cosine, sine] = [Math.cos(turn), Math.sin(turn)];
      const deep = front * (baseDeep / 2 - 0.28);
      const spots = [[-1.1, 0.06], [1.1, 0.06], [1.1, 0.42], [-1.1, 0.42]];
      kit.quad("ground", spots.map(([across, up]) => { return [x + across * cosine + deep * sine, baseTall * (0.44 + up), z - across * sine + deep * cosine]; }), [front * sine, 0, front * cosine], { kind: GROUND.scales, spots: spots.map(([across, up]) => { return [across, up * baseTall]; }) });
    }
  }
  const deep = wide * 0.82;
  const stone = new THREE.BoxGeometry(wide, tall, deep, kit.steps(4, 1), kit.steps(6, 2), kit.steps(3, 1));
  const positions = stone.getAttribute("position");
  const slant = 0.24 + random() * 0.3;
  for (let index = 0; index < positions.count; index += 1) {
    const share = positions.getY(index) / tall + 0.5;
    const lower = slant * (positions.getX(index) / wide + 0.5) * tall * 0.7;
    const y = share * (tall - lower);
    const lean = 1 - share * 0.1;
    positions.setXYZ(index, positions.getX(index) * lean, y, positions.getZ(index) * lean);
  }
  roughen(stone, 0.07, 2.2, x + z);
  const matrix = place(THREE, [x, baseTall, z], [0, turn, 0]);
  kit.add("moss", stone, { matrix, colour: "#39402c", scale: 2 });
  // Moss on top of it, and tongues of it down one side.
  const lump = (position, size, colour) => {
    const shape = roughen(new THREE.SphereGeometry(1, kit.steps(12, 6), kit.steps(8, 4)), 0.24, 2.3, position[0] * 5 + x);
    kit.add("moss", shape, { matrix: matrix.clone().multiply(place(THREE, position, [0, 0, -Math.atan(slant * tall * 0.7 / wide)], size)), colour, scale: 1.4 });
  };
  lump([-wide * 0.12, tall * (1 - slant * 0.3), 0], [wide * 0.52, 0.22, deep * 0.5], MOSS[1]);
  lump([wide * 0.28, tall * (0.94 - slant * 0.62), deep * 0.1], [wide * 0.3, 0.26, deep * 0.46], MOSS[0]);
  if (kit.isLow !== true) {
    lump([wide * 0.36, tall * 0.42, deep * 0.4], [wide * 0.2, tall * 0.26, 0.16], MOSS[2]);
    lump([-wide * 0.3, tall * 0.2, deep * 0.44], [wide * 0.3, tall * 0.14, 0.14], MOSS[0]);
  }
  if (isFigure) {
    const cuts = kit.steps(16, 7);
    const body = loft(THREE, [[0, 0, 0, 0.62, 0.5], [0.08, 0.6, 0, 0.44, 0.36], [0.14, 1.15, 0.04, 0.6, 0.42], [0.06, 1.5, 0.05, 0.34, 0.3], [-0.06, 1.75, 0.12, 0.24, 0.26], [-0.08, 2, 0.14, 0.17, 0.18]], { sides: cuts, square: 0.8, smooth: kit.steps(4, 1) });
    kit.add("moss", roughen(roughen(body, 0.16, 1.6, x), 0.06, 5, z), { matrix: matrix.clone().multiply(place(THREE, [-wide * 0.1, tall * 0.86, 0])), colour: MOSS[1], scale: 1.6 });
    kit.add("moss", roughen(loft(THREE, [[0, 0, 0, 0.2, 0.2], [0.03, 0.4, 0, 0.15, 0.15], [0, 0.7, 0, 0.06, 0.08]], { sides: Math.max(5, Math.round(cuts / 2)), smooth: 2 }), 0.07, 3, z), { matrix: matrix.clone().multiply(place(THREE, [wide * 0.12, tall * 0.86 + 1.2, 0.05], [0, 0, -1.2])), colour: MOSS[0], scale: 1.4 });
  }
}

// A black jar, knee high, with a broad shoulder and a lid.
function addJar(kit, [x, y, z], size) {
  const { THREE } = kit;
  const sections = [[0, 0, 0, 0.17, 0.17], [0, 0.1, 0, 0.23, 0.23], [0, 0.42, 0, 0.27, 0.27], [0, 0.55, 0, 0.2, 0.2], [0, 0.6, 0, 0.23, 0.23], [0, 0.68, 0, 0.21, 0.21]];
  kit.add("slab", loft(THREE, sections, { sides: kit.steps(12, 7) }), { matrix: place(THREE, [x, y, z], [0, x, 0], [size, size, size]), colour: "#2a3236", scale: 1 });
}

const MOSSY = [
  { at: [7.4, 3.2], base: [2.9, 2.7, 1.1], wide: 1.5, tall: 2.2, turn: 0.2, isFigure: true },
  { at: [-7.3, 3.4], base: [3, 2.8, 1.2], wide: 1.6, tall: 2.5, turn: -0.15, isFigure: true },
  { at: [12.8, -1.5], base: [5.2, 3.2, 1.35], wide: 2.6, tall: 2.9, turn: 0.42 },
  { at: [-12.4, -1.4], base: [4.6, 3.1, 1.3], wide: 2, tall: 3.5, turn: -0.4 },
  { at: [18.4, -15.2], base: [3.4, 3.1, 1.2], wide: 1.9, tall: 3.6, turn: 1.2 },
  { at: [-18.6, -14.6], base: [3.5, 3, 1.3], wide: 1.8, tall: 3.2, turn: -1.1 },
  { at: [18.6, -5.2], base: [2.9, 2.8, 1], wide: 1.7, tall: 3, turn: 0.9 },
  { at: [-18.8, -5.6], base: [3, 2.8, 1.1], wide: 1.9, tall: 3.9, turn: -0.8 },
];
const JARS = [[9.3, 1.9], [9.8, 2.5], [10.1, 1.7], [-9.2, 2.2], [-9.7, 1.6], [15.6, -3], [16.1, -2.3], [16.7, -12.6], [17.4, -12.2], [-15.6, -2.4], [-16.3, -2.9], [-16.8, -12.4], [-20, -16.4], [20.2, -17], [-5.4, 5.2], [5.3, 5.1]];

// Builds everything that stands on the floors.
export function buildStones(kit) {
  const random = seededRandom(97);
  TRIANGLES.forEach((middle, index) => {
    addTriangle(kit, random, middle, index);
  });
  for (const side of [-1, 1]) {
    addPlatform(kit, random, side);
  }
  addPosts(kit);
  for (const block of MOSSY) {
    addMossyBlock(kit, random, block);
  }
  JARS.forEach(([x, z], index) => {
    addJar(kit, [x, 0, z], 0.95 + (index % 3) * 0.14);
  });
  // Single slab blocks on the outer floor, near its point.
  for (const side of [-1, 1]) {
    addSlabBlock(kit, random, [side * 22, 0, -37], side * 1.35, { wide: 4.8 });
  }
}

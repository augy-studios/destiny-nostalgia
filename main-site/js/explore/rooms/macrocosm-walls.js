// Explore: the walls and the roof of Macrocosm's hall. In the raid the side walls
// are tall recesses between heavy piers, lit by a white strip at the top of each,
// and they go down into the haze as far as they go up. Square pillars hang from
// the roof on both sides of the light. On the side of the growths, large rings
// and a spiral are carved into the wall by the way in.
import { addRelief } from "./macrocosm-relief.js";
import { DOORWAY, GATE, HALL, LEDGE } from "./macrocosm-plan.js";
import { seededRandom } from "../../play/macrocosm-scene-paint.js";

const STRIP = [1.5, 2.1, 2.25];
const FALL = [0.34, 0.62, 0.7];
// Where one recess ends and the next begins, along the hall.
const BAYS = [[18, 37.4], [57.6, 77.4], [77.4, 97]];
const STRIP_HEIGHT = 15.4;
// The ribs of the game's own right wall stand this far apart.
const RIB = { first: 10.7, step: 6.6, count: 7 };
const SPIRAL_TURNS = 3.2;

const STONES = ["#3d4e56", "#5a6d76", "#74898f", "#2b383e"];

// One recess: a pier, a deep back wall with ribs, a frame that leans in, a lintel
// with the strip of light below it, and a stepped sill over the drop.
function addBay(kit, random, side, [from, to]) {
  const { block } = kit;
  const wall = HALL.right;
  const out = (depth) => { return side * (wall - depth); };
  // Pier at the far end, in three steps.
  for (const [half, depth, colour] of [[2.5, 1.6, "#3c4c54"], [1.9, 2.8, "#4b5d66"], [1, 3.6, "#5d727b"]]) {
    block("far", [out(0), out(depth)], [HALL.bottom - depth * 1.6 - random() * 2, HALL.top], [from - half, from + half], colour, 8);
  }
  block("far", [out(3.55), out(3.75)], [-12, 34], [from - 0.28, from + 0.28], "#1c272c", 5);
  const middle = (from + to) / 2;
  const half = (to - from) / 2 - 2.5;
  // The frame leans in as it rises.
  for (const end of [-1, 1]) {
    kit.slice("far", [[0, -7], [end * -2.6, -7], [end * -4.1, STRIP_HEIGHT + 2], [0, STRIP_HEIGHT + 2]], 1.5, [out(0.75) + 0.75, 0, middle + end * half], [0, -Math.PI / 2, 0], "#54676f", 6);
  }
  block("far", [out(0), out(2.6)], [STRIP_HEIGHT + 0.5, STRIP_HEIGHT + 3], [from, to], "#4a5c65", 6);
  block("far", [out(0), out(3.2)], [STRIP_HEIGHT + 3, STRIP_HEIGHT + 3.9], [from, to], "#6a7f88", 6);
  // The sill: terraces that step down and out, with stumps on them.
  for (const [depth, top, thick, colour] of [[3.4, -2.6, 1.1, "#71868f"], [4.2, -4.3, 1.5, "#4d5f68"], [3.7, -6, 3.4, "#28343a"]]) {
    block("far", [out(0), out(depth)], [top - thick, top], [from + 1, to - 1], colour, 6);
  }
  for (let stump = 0; stump < 4; stump += 1) {
    const z = from + 3.4 + ((stump + random() * 0.6) / 4) * (to - from - 6);
    const wide = 0.9 + random() * 0.8;
    block("far", [out(2.2), out(2.2 + wide)], [-2.6, -1.6 + random() * 2.6], [z, z + wide], "#5b6e77", 4);
  }
  // Narrow ribs up the back wall, over the frame and below it.
  const count = kit.steps(6, 3);
  for (let rib = 0; rib < count; rib += 1) {
    const z = middle + ((rib + 0.5) / count - 0.5) * half * 1.9;
    const wide = 0.35 + random() * 0.5;
    block("far", [out(0), out(0.7 + random() * 0.7)], [STRIP_HEIGHT + 4, HALL.top], [z - wide, z + wide], "#42535b", 7);
    block("far", [out(0), out(0.8 + random() * 1.4)], [HALL.bottom - random() * 4, -6], [z - wide * 1.6, z + wide * 1.6], "#3d4e56", 7);
  }
  addRelief(kit, random, { surface: "far", colours: STONES, from: [out(0), STRIP_HEIGHT + 4, from + 2], across: [0, 0, to - from - 4], up: 24, out: [-side, 0, 0], count: 44 });
  addRelief(kit, random, { surface: "far", colours: STONES, from: [out(0), -34, from + 2], across: [0, 0, to - from - 4], up: 26, out: [-side, 0, 0], count: 34 });
  addRelief(kit, random, { surface: "far", colours: STONES, from: [out(3.6), -20, from - 0.95], across: [0, 0, 1.9], up: 62, out: [-side, 0, 0], count: 26 });
  addStrip(kit, side, middle, half - 4.3, STRIP_HEIGHT + 0.35, wall - 0.4, 2);
}

// A strip of white light under a ledge, and the light that runs down from it.
function addStrip(kit, side, z, half, y, wall, depth) {
  const near = side * (wall - depth);
  const far = side * wall;
  kit.light([[near, y, z - half], [near, y, z + half], [near, y - 0.34, z + half], [near, y - 0.34, z - half]], STRIP);
  kit.light([[near, y - 0.34, z - half], [near, y - 0.34, z + half], [far, y - 0.34, z + half], [far, y - 0.34, z - half]], STRIP);
  const lit = side * (wall - 0.12);
  kit.fall([[lit, y - 0.4, z - half], [lit, y - 0.4, z + half], [lit, y - 17, z + half * 0.9], [lit, y - 17, z - half * 0.9]], FALL, 0.42);
}

// The plain wall behind everything, from the depth to the roof.
function addPlainWalls(kit) {
  const { block } = kit;
  const { right, left, leftFront, bend, back, front, top, bottom } = HALL;
  block("far", [right, right + 2], [bottom, top], [18, front + 2], "#33424a", 9);
  block("far", [leftFront - 2, leftFront], [bottom, top], [bend, front + 2], "#33424a", 9);
  block("far", [left - 2, left], [bottom, top], [back, bend + 2], "#2f3e46", 9);
  // Below and above what the game built of the walls by the water.
  block("far", [right + 1, right + 2.6], [bottom, -22], [back, 18], "#33424a", 9);
  block("far", [right + 1, right + 2.6], [38, top], [back, 18], "#33424a", 9);
  block("far", [left, right], [bottom, -24], [back - 1, back], "#2b3940", 9);
  block("far", [left, -34.5], [-24, top], [back - 1, back], "#2f3e46", 9);
  // The wall where the hall grows narrower on the left. The rings are on it.
  block("far", [left, leftFront], [bottom, top], [bend, bend + 2], "#394a52", 9);
}

// The ribs of the right wall by the water go on down, and light falls between them.
function addWaterSide(kit, random) {
  const { block } = kit;
  for (let gap = 0; gap < RIB.count; gap += 1) {
    const z = RIB.first - gap * RIB.step;
    addStrip(kit, 1, z, 0.95, 14.6 + (gap % 3) * 0.5, HALL.right, 1.2);
    block("far", [32.4, 34.4], [15, 16.6], [z - 1.4, z + 1.4], "#5d727b", 5);
    const deep = 1.4 + random() * 2;
    addRelief(kit, random, { surface: "far", colours: STONES, from: [34.1, -22, z - 1.2], across: [0, 0, 2.6], up: 58, out: [-1, 0, 0], count: 16 });
    block("far", [34.4 - deep, 34.4], [HALL.bottom - random() * 6, -22], [z + 1.3, z + 5.2], "#46575f", 8);
  }
  // The back wall beside the water.
  for (const side of [-1, 1]) {
    for (const [x, z, wide, count] of [[7.4, -29.38, 5, 34], [12.6, -31.48, 7, 34], [19.2, -32.88, 9, 34], [27.6, -31.88, 6.4, 24]]) {
      addRelief(kit, random, { surface: "far", colours: STONES, from: [side * x, -20, z], across: [side * wide, 0, 0], up: 62, out: [0, 0, 1], count });
    }
  }
  // Terraces at the wall's foot, in uneven steps.
  for (const [x, top, from, to, colour] of [[30.2, -4.6, -16, 15, "#586b74"], [29.7, -6.4, -13, 17, "#3b4a52"], [31, -2.6, -14, 4, "#71868f"], [31.8, -0.8, -10, 0, "#5a6d76"]]) {
    block("far", [x, 34.6], [top - 1.9, top], [from, to], colour, 6);
  }
  // The same behind the growths, where you only see them from close by.
  for (let pier = 0; pier < 6; pier += 1) {
    const z = 18 - pier * 9.6;
    const deep = 2.4 + random() * 2.4;
    block("far", [HALL.left, HALL.left + deep], [HALL.bottom - random() * 6, HALL.top], [z - 2, z + 2], "#465860", 8);
    addStrip(kit, -1, z - 4.8, 1.6, 17 + (pier % 2), -HALL.left, 1.2);
    block("far", [HALL.left, HALL.left + 2.2], [17.6, 19.4], [z - 7.4, z - 2.2], "#55686f", 6);
  }
}

// The rings and the spiral, cut into the wall that looks towards the water.
function addCarvings(kit) {
  const { THREE } = kit;
  const z = HALL.bend;
  const [middleX, middleY] = [-45.6, 9.5];
  for (const radius of [2.4, 3.6, 5.2, 6.6, 8.6, 10.6]) {
    kit.add("far", new THREE.TorusGeometry(radius, 0.17 + radius * 0.016, 4, kit.steps(44, 18)), { matrix: new THREE.Matrix4().makeTranslation(middleX, middleY, z - 0.06), colour: "#7f959e", scale: 5 });
  }
  const steps = kit.steps(66, 26);
  for (let step = 0; step < steps; step += 1) {
    const share = (step + 0.5) / steps;
    const angle = share * SPIRAL_TURNS * Math.PI * 2;
    const reach = 0.3 + share * 1.9;
    const long = (reach * SPIRAL_TURNS * Math.PI * 2.4) / steps + 0.12;
    kit.turned("far", [middleX + Math.cos(angle) * reach, middleY + Math.sin(angle) * reach, z - 0.1], [0.14, long, 0.3], [0, 0, angle], "#93a9b2");
  }
}

// A pillar that hangs from the roof: layered at its foot, with upright strips and
// a small lamp on the side that looks at the light.
function addHangingPillar(kit, [x, y, z], size) {
  const { block } = kit;
  const layer = (half, from, to, colour) => {
    block("slab", [x - half * size, x + half * size], [y + from, y + to], [z - half * size * 1.12, z + half * size * 1.12], colour, 4);
  };
  layer(1.7, -0.7, 0.2, "#242e33");
  layer(2.45, 0.2, 0.8, "#2f3b41");
  layer(2.2, 0.8, 1.8, "#56676f");
  layer(2.4, 1.8, 3.2, "#39474d");
  block("slab", [x - 2.1 * size, x + 2.1 * size], [y + 3.2, HALL.top], [z - 2.35 * size, z + 2.35 * size], "#4a5a62", 4);
  let inward = 1;
  if (x > 0) {
    inward = -1;
  }
  const face = x + inward * 2.1 * size;
  for (const [along, tall] of [[-1.4, 8], [0, 12], [1.4, 8]]) {
    block("slab", [face, face + inward * 0.26], [y + 3.2, y + 3.2 + tall], [z + (along - 0.2) * size, z + (along + 0.2) * size], "#a9bec6", 3);
  }
  const lamp = face + inward * 0.3;
  kit.light([[lamp, y + 5.4, z - 0.2], [lamp, y + 5.4, z + 0.2], [lamp, y + 4.8, z + 0.2], [lamp, y + 4.8, z - 0.2]], [2.6, 3.1, 3.2]);
}

function addRoof(kit) {
  const { block } = kit;
  const { right, left, leftFront, bend, back, front, top } = HALL;
  // A slot is left open over the water: that is where the light comes from.
  block("far", [left - 2, -8.4], [top, top + 2], [back, bend], "#1f2a30", 9);
  block("far", [8.4, right + 2], [top, top + 2], [back, bend], "#1f2a30", 9);
  block("far", [-8.4, 8.4], [top, top + 2], [-26, bend], "#1f2a30", 9);
  block("far", [leftFront - 2, right + 2], [top, top + 2], [bend, front + 2], "#1f2a30", 9);
  kit.light([[-8.4, top + 1, -26], [8.4, top + 1, -26], [8.4, top + 1, back], [-8.4, top + 1, back]], [2.2, 2.9, 3.1]);
  // Deep beams across, and one along each side.
  for (let z = -24; z < front; z += 12) {
    let from = leftFront;
    if (z < bend) {
      from = left;
    }
    block("far", [from, right], [top - 3.4, top], [z - 1.3, z + 1.3], "#34434a", 7);
    block("far", [from, right], [top - 4, top - 3.4], [z - 0.8, z + 0.8], "#48595f", 7);
  }
  for (const x of [-22, 22]) {
    block("far", [x - 1.6, x + 1.6], [top - 2.6, top], [-26, front], "#2e3c43", 7);
  }
  const pillars = [
    [-13.6, 25.4, -5.4, 1.05], [14.4, 24.6, -4.6, 1.15], [-7.6, 27.5, 13.4, 1.1], [8.2, 26.4, 14.6, 1],
    [22.4, 28.6, 5.4, 1.2], [-15.6, 29, 22, 1.2], [16.4, 30.5, 24.6, 1.1], [-21.5, 31, 5, 1],
  ];
  for (const [x, y, z, size] of pillars) {
    addHangingPillar(kit, [x, y, z], size);
  }
  // Over the way in they hang in pairs.
  for (const z of [64, 74, 85]) {
    for (const side of [-1, 1]) {
      addHangingPillar(kit, [side * (11.6 + (z % 3) * 1.4), 27 + (z % 4) * 1.5, z], 1.15);
    }
  }
}

// The platform on each side between the near and the far triangle: a pale plate
// with notches, corner blocks, dark layers below it and a block with a lit window.
function addLedges(kit, random) {
  const { block } = kit;
  for (const side of [-1, 1]) {
    const { y, z, wide, deep } = LEDGE;
    const x = side * LEDGE.x;
    for (const [grow, from, to, colour] of [[1, -0.24, 0, "#7e9199"], [1.05, -0.7, -0.24, "#4d5d64"], [0.98, -1.5, -0.7, "#2a353b"], [0.74, -2.9, -1.5, "#192226"], [0.4, -4.6, -2.9, "#12191d"]]) {
      block("slab", [x - (wide / 2) * grow, x + (wide / 2) * grow], [y + from, y + to], [z - (deep / 2) * grow, z + (deep / 2) * grow], colour, 4);
    }
    // Black and gold lines on the plate, like those on the triangles.
    block("slab", [x - 2.6, x + 2.6], [y, y + 0.03], [z - 2.2, z + 2.2], "#1a2125", 3);
    block("pale", [x - 2.2, x + 2.2], [y + 0.02, y + 0.05], [z - 1.86, z - 1.74], "#a8863f", 3);
    block("pale", [x - 2.2, x + 2.2], [y + 0.02, y + 0.05], [z + 1.74, z + 1.86], "#a8863f", 3);
    for (const [across, along, tall] of [[-0.42, -0.4, 2.4], [0.42, -0.4, 1.7], [0.42, 0.38, 2.7], [-0.42, 0.38, 0.7]]) {
      const [atX, atZ] = [x + across * wide, z + along * deep];
      kit.wedge("slab", [[atX - 0.5, atX + 0.5, atZ - 0.45, atZ + 0.45], y + tall], [[atX - 0.62, atX + 0.62, atZ - 0.55, atZ + 0.55], y], "#4e5f68", 2.4);
      block("slab", [atX - 0.54, atX + 0.54], [y + tall, y + tall + 0.1], [atZ - 0.48, atZ + 0.48], "#7c8f97", 2);
    }
    for (let notch = 0; notch < 7; notch += 1) {
      const atZ = z - deep / 2 + (notch + 0.5) * (deep / 7);
      const edge = x - side * (wide / 2);
      block("slab", [edge, edge - side * (0.2 + random() * 0.4)], [y - 0.5, y - 0.12], [atZ - 0.34, atZ + 0.34], "#6f828a", 2);
    }
    addWindowBlock(kit, [x - side * (wide / 2 - 0.7), y - 2.9, z], side);
  }
}

// A six sided block that hangs under a platform, with a square window in a
// stepped frame that looks towards the middle of the hall.
export function addWindowBlock(kit, [x, y, z], side) {
  const { block } = kit;
  const outline = [[-2, 0.9], [2, 0.9], [2.7, -0.2], [1.5, -1.9], [-1.5, -1.9], [-2.7, -0.2]];
  kit.slice("slab", outline, 1.7, [x + side * 0.85, y, z], [0, side * -Math.PI / 2, 0], "#5c6f78", 3);
  const face = x - side * 0.85;
  for (const [half, depth, colour] of [[1.15, 0.1, "#2b373d"], [0.85, 0.18, "#7f949c"], [0.56, 0.24, "#141b1f"]]) {
    block("slab", [face, face - side * depth], [y - 0.4 - half, y - 0.4 + half], [z - half, z + half], colour, 2);
  }
  const lit = face - side * 0.27;
  kit.light([[lit, y - 0.1, z - 0.3], [lit, y - 0.1, z + 0.3], [lit, y - 0.7, z + 0.3], [lit, y - 0.7, z - 0.3]], [3, 3.4, 3.3]);
}

// The wall at the walkway's start, with the lit doorway in it.
function addDoorway(kit, random) {
  const { block } = kit;
  const { z, foot, shoulder, shoulderHeight, height } = DOORWAY;
  const { leftFront, right, top, bottom, front } = HALL;
  for (const side of [-1, 1]) {
    let wall = right;
    if (side < 0) {
      wall = -leftFront;
    }
    kit.slice("far", [[side * foot, -2], [side * shoulder, shoulderHeight], [0, height], [0, top], [side * wall, top], [side * wall, -2]], front - z + 2, [0, 0, z], [0, 0, 0], "#3b4a52", 8);
    // The frame round it, in two steps.
    for (const [grow, depth, colour] of [[1.5, 0.7, "#5c7079"], [0.7, 1.2, "#93a8b1"]]) {
      kit.slice("far", [[side * foot, -2], [side * shoulder, shoulderHeight], [0, height], [0, height + grow * 1.2], [side * (shoulder + grow), shoulderHeight + grow * 0.4], [side * (foot + grow), -2]], depth, [0, 0, z - depth], [0, 0, 0], colour, 4);
    }
    for (const [x, wide, depth] of [[12, 1.6, 2.2], [19, 2.4, 3.2], [27, 1.8, 2.4]]) {
      block("far", [side * x, side * (x + wide)], [bottom - depth, top], [z - depth, z], "#4f626b", 8);
    }
  }
  for (const side of [-1, 1]) {
    addRelief(kit, random, { surface: "far", colours: STONES, from: [side * 7.4, -24, z], across: [side * 26, 0, 0], up: 66, out: [0, 0, -1], count: 110 });
  }
  block("far", [leftFront, right], [bottom, -2], [z, front + 2], "#33424a", 9);
  block("far", [leftFront, right], [22, 24], [z - 2.6, z], "#5a6e77", 7);
  // The light behind the opening: brightest at the top.
  const lit = front + 1.6;
  kit.glow([[-foot - 1, -2, lit], [foot + 1, -2, lit], [foot + 1, 7, lit], [-foot - 1, 7, lit]], [[0.16, 0.36, 0.4], [0.42, 0.78, 0.84]]);
  kit.glow([[-foot - 1, 7, lit], [foot + 1, 7, lit], [foot + 1, height + 1, lit], [-foot - 1, height + 1, lit]], [[0.42, 0.78, 0.84], [0.85, 1.25, 1.3]]);
  // It lies on the wet floor in front of it.
  kit.fall([[-foot, 0.06, z], [foot, 0.06, z], [foot * 1.5, 0.06, z - 13], [-foot * 1.5, 0.06, z - 13]], [0.42, 0.74, 0.8], 0.4);
}

export function buildWalls(kit) {
  const random = seededRandom(811);
  addPlainWalls(kit);
  for (const side of [-1, 1]) {
    BAYS.forEach((bay) => {
      if (side > 0 || bay[0] > GATE[0]) {
        addBay(kit, random, side, bay);
      }
    });
  }
  addWaterSide(kit, random);
  addCarvings(kit);
  addRoof(kit);
  addLedges(kit, random);
  addDoorway(kit, random);
}

// Explore: the walls and the roof of Macrocosm's hall. On the right heavy piers with
// round shoulders stand between tall recesses, and in two of these a stepped door tower
// is lit from above. The left wall is smooth and pale, with rings carved into it by the
// way in and two lit towers of its own. Square pillars hang down out of the dark; the
// raid never shows what they hang from, so all that is high up fades away here.
import { addRelief } from "./macrocosm-relief.js";
import { GROUND } from "./macrocosm-ground.js";
import { CURTAIN, DOORWAY, GATE, HALL, PLATFORM } from "./macrocosm-plan.js";
import { seededRandom } from "../../play/macrocosm-scene-paint.js";

const STONES = ["#2b383f", "#3d4e56", "#24313a", "#4a5d66"];
const LINE = [0.9, 1.35, 1.42];
const FALL = [0.2, 0.46, 0.5];
// The piers of the right wall: one every so many metres.
const PIER = { first: 58, step: 14, count: 9, deep: 4.2 };
// Where the lit towers stand along both walls.
const RIGHT_TOWERS = [-26, -12];
const LEFT_TOWERS = [13, -1];

// A pier from the depth to the dark, in three steps so that its shoulders look round.
function addPier(kit, side, z, half, deep) {
  const wall = wallOf(side);
  for (const [share, out, colour] of [[1, 0.55, "#26343b"], [0.86, 0.82, "#2e3e46"], [0.62, 1, "#384a53"]]) {
    // Each step hangs a little less deep than the one behind it.
    kit.block("far", [wall, wall - side * deep * out], [HALL.bottom + out, HALL.top], [z - half * share, z + half * share], colour, 8);
  }
}

// Where the side wall stands on a side (-1 left, 1 right).
function wallOf(side) {
  if (side > 0) {
    return HALL.right;
  }
  return HALL.left;
}

// A stepped door tower that leans in as it rises, set against a side wall: a blind opening
// with louvres over it, low bricks on its legs, a thin broken line of light on its top, and
// light from above that lies on the wall round it.
function addWallTower(kit, random, side, z, foot) {
  const wall = wallOf(side) - side * 0.4;
  const [half, tall] = [3.1, 11.6];
  // Its outline is drawn along the wall, and stands out from it.
  const layer = (outline, from, to, colour) => {
    const near = wall - side * to;
    const far = wall - side * from;
    kit.slice("far", outline, to - from, [Math.min(near, far), foot, z], [0, -Math.PI / 2, 0], colour, 3);
  };
  const shift = -side;
  const mirroredOutline = (points) => { return points.map(([along, up]) => { return [along * shift, up]; }); };
  layer(mirroredOutline([[-half - 1.3, 0], [half + 1.3, 0], [half + 0.7, tall * 0.8], [half - 0.1, tall * 0.8], [half - 0.2, tall], [-half + 0.2, tall], [-half + 0.1, tall * 0.8], [-half - 0.7, tall * 0.8]]), 0, 0.9, "#4b606a");
  for (const end of [-1, 1]) {
    layer(mirroredOutline([[end * 1.05, 0], [end * half, 0], [end * (half - 0.7), tall * 0.92], [end * 1.05, tall * 0.92]]), 0.9, 1.7, "#637b86");
    for (let brick = 0; brick < kit.steps(16, 4); brick += 1) {
      const up = 0.5 + random() * tall * 0.8;
      const along = end * (1.2 + random() * (half - 2 - (up / tall) * 0.7));
      kit.turned("far", [wall - side * 1.72, foot + up, z + along], [0.16, 0.12, 0.4 + random() * 0.4], [0, 0, 0], ["#7f98a3", "#4b606a"][brick % 2], 2);
    }
  }
  layer(mirroredOutline([[-1.05, tall * 0.7], [1.05, tall * 0.7], [1.05, tall * 0.92], [-1.05, tall * 0.92]]), 0.9, 1.66, "#6f8792");
  kit.block("far", [wall - side * 0.9, wall - side * 0.96], [foot, foot + tall * 0.7], [z - 1.05, z + 1.05], "#0c1519", 3);
  for (let louvre = 0; louvre < 4; louvre += 1) {
    kit.block("far", [wall - side * 0.96, wall - side * (1.3 - louvre * 0.06)], [foot + tall * 0.7 - 0.3 - louvre * 0.42, foot + tall * 0.7 - 0.12 - louvre * 0.42], [z - 1.04, z + 1.04], "#425660", 2);
  }
  // The line of light on its top is broken in places.
  const lit = wall - side * 1.72;
  for (const [from, to] of [[-2.2, -1.5], [-1.3, 0.1], [0.2, 0.9], [1.15, 2.2]]) {
    kit.light([[lit, foot + tall * 0.925, z + from], [lit, foot + tall * 0.925, z + to], [lit, foot + tall * 0.913, z + to], [lit, foot + tall * 0.913, z + from]], LINE);
  }
  const back = wall - side * 0.12;
  kit.fall([[back, foot + 24, z - 5.4], [back, foot + 24, z + 5.4], [back, foot - 2, z + 5.4], [back, foot - 2, z - 5.4]], FALL, 0.55);
  kit.fall([[lit - side * 0.1, foot + tall, z - 2.4], [lit - side * 0.1, foot + tall, z + 2.4], [lit - side * 0.1, foot, z + 3], [lit - side * 0.1, foot, z - 3]], FALL, 0.6);
}

// A band of small windows shaped like arrow heads, ten in a row and four rows, lit faintly.
function addWindows(kit, random, side, z, y) {
  const at = wallOf(side) - side * 0.66;
  const every = kit.isLow;
  for (let row = 0; row < 4; row += 1) {
    for (let column = 0; column < 10; column += 1) {
      if (every && (row + column) % 2 === 1) {
        continue;
      }
      const middle = z + (column - 4.5) * 0.72;
      const up = y + row * 0.95;
      const tone = 0.35 + random() * 0.65;
      const colour = [0.05 * tone, 0.17 * tone, 0.19 * tone];
      kit.light([[at, up + 0.5, middle], [at, up + 0.1, middle + 0.2], [at, up, middle], [at, up + 0.1, middle - 0.2]], colour);
    }
  }
  kit.block("far", [wallOf(side), at + side * 0.06], [y - 0.7, y + 4.4], [z - 4.2, z + 4.2], "#1a262c", 4);
}

// The right wall: heavy piers, dark recesses with low relief, and the two lit towers.
function addRightWall(kit, random) {
  const { block } = kit;
  const { right, back, front, top, bottom } = HALL;
  block("far", [right, right + 2], [bottom, top], [back, front + 2], "#1e2a30", 9);
  for (let pier = 0; pier < PIER.count; pier += 1) {
    const z = PIER.first - pier * PIER.step + 9;
    if (z > -60) {
      addPier(kit, 1, z, 3.1, PIER.deep);
    }
    if (pier < PIER.count - 1) {
      const middle = z - PIER.step / 2;
      const isLit = RIGHT_TOWERS.some((tower) => { return Math.abs(tower - middle) < 6; });
      addRelief(kit, random, { surface: "far", colours: STONES, from: [right, -34, middle - 3.4], across: [0, 0, 6.8], up: 36, out: [-1, 0, 0], count: 16 });
      if (!isLit) {
        addRelief(kit, random, { surface: "far", colours: STONES, from: [right, 3, middle - 3.4], across: [0, 0, 6.8], up: 34, out: [-1, 0, 0], count: 18 });
      }
    }
  }
  for (const z of RIGHT_TOWERS) {
    addWallTower(kit, random, 1, z, PLATFORM.y - 0.6);
  }
  addWindows(kit, random, 1, 22, 13);
  addWindows(kit, random, 1, -40, 15);
  addWindows(kit, random, 1, 50, 11);
}

// The pale left wall is one great carved face; the towers stand in frames against it.
function addLeftWall(kit, random) {
  const { block, THREE } = kit;
  const { left, back, front, top, bottom } = HALL;
  block("far", [left - 2, left - 0.05], [bottom, top], [back, front + 2], "#2f424a", 9);
  kit.quad("ground", [[left, bottom, back], [left, bottom, GATE[0]], [left, top, GATE[0]], [left, top, back]], [1, 0, 0], { kind: GROUND.carved });
  // The dark hollow in the middle of the spiral.
  const hollow = new THREE.CircleGeometry(0.34, kit.steps(20, 10));
  hollow.rotateY(Math.PI / 2);
  kit.add("far", hollow, { matrix: new THREE.Matrix4().makeTranslation(left + 0.04, 21, 37), colour: "#10191d", scale: 2 });
  for (const z of LEFT_TOWERS) {
    addWallTower(kit, random, -1, z, 6);
  }
  for (const z of [20.4, 6, -8.4, -30, -52]) {
    addPier(kit, -1, z, 1.9, 2.4);
  }
  addWindows(kit, random, -1, -19, 15);
}

// Behind and beside the curtain. On its right the wall is plain and nearly black, with a
// sharp upright edge; on its left it is lost in the haze.
function addBackWall(kit, random) {
  const { block } = kit;
  const { left, right, back, top, bottom } = HALL;
  const near = CURTAIN.z + 1.3;
  block("far", [CURTAIN.to - 0.2, right], [bottom, top], [near - 2, near], "#121b20", 9);
  for (const [x, half, deep] of [[27, 2.6, 2.2], [39, 1.7, 1.4], [50, 2.8, 2.6]]) {
    for (const [share, out, colour] of [[1, 0.5, "#141e23"], [0.84, 0.8, "#18242a"], [0.6, 1, "#1d2b32"]]) {
      block("far", [x - half * share, x + half * share], [bottom + out, top], [near - 0.5, near + deep * out], colour, 8);
    }
  }
  addRelief(kit, random, { surface: "far", colours: ["#18242a", "#121b20", "#1d2b32"], from: [CURTAIN.to + 3, -30, near], across: [44, 0, 0], up: 70, out: [0, 0, 1], count: 60 });
  block("far", [left, CURTAIN.from + 4], [bottom, top], [near - 2, near], "#2a3a42", 9);
  // The first pier stands where the sheet goes over into the haze, and hides its end.
  for (const [x, half, deep] of [[-29, 3, 2.4], [-42, 3, 2.6], [-55, 2.2, 1.8]]) {
    for (const [share, out, colour] of [[1, 0.5, "#2c3d45"], [0.84, 0.8, "#33464e"], [0.6, 1, "#3c525b"]]) {
      block("far", [x - half * share, x + half * share], [bottom + out, top], [near - 0.5, near + deep * out], colour, 8);
    }
  }
  addRelief(kit, random, { surface: "far", colours: STONES, from: [left, -30, near], across: [36, 0, 0], up: 74, out: [0, 0, 1], count: 40 });
  // What closes the hall behind the tower and its corridor.
  block("far", [left - 2, right + 2], [bottom, top], [back - 2, back], "#26343b", 9);
}

// A pillar that hangs from the roof: layered at its foot, with upright strips on the side that
// looks at the light.
function addHangingPillar(kit, [x, y, z], size) {
  const { block } = kit;
  const layer = (half, from, to, colour) => {
    block("far", [x - half * size, x + half * size], [y + from * size, y + to * size], [z - half * size * 1.12, z + half * size * 1.12], colour, 4);
  };
  layer(1.7, -0.7, 0.2, "#1b2529");
  layer(2.45, 0.2, 0.8, "#2f3b41");
  layer(2.2, 0.8, 1.8, "#4c5d66");
  layer(2.4, 1.8, 3.2, "#313f46");
  block("far", [x - 2.1 * size, x + 2.1 * size], [y + 3.2 * size, HALL.top], [z - 2.35 * size, z + 2.35 * size], "#394950", 5);
  let inward = 1;
  if (x > 0) {
    inward = -1;
  }
  const face = x + inward * 2.1 * size;
  for (const [along, tall] of [[-1.4, 11], [0, 16], [1.4, 11]]) {
    block("far", [face, face + inward * 0.3], [y + 3.2 * size, y + 3.2 * size + tall], [z + (along - 0.24) * size, z + (along + 0.24) * size], "#7f97a1", 3);
  }
}

// The roof, which nobody sees from the floor, and the pillars that hang out of the dark.
function addRoof(kit) {
  const { block } = kit;
  const { right, left, back, front, top } = HALL;
  block("far", [left - 2, right + 2], [top, top + 2], [back - 2, front + 2], "#141c20", 9);
  const pillars = [
    [-19, 33, 24, 1.7], [17, 34, 30, 1.8], [-28, 38, -8, 1.8], [24, 35, 8, 1.6], [38, 40, -30, 1.7], [-12, 40, -30, 1.5],
    [13.4, 39, -22, 1.5], [-40, 42, 40, 1.8], [40, 37, 44, 1.6],
  ];
  for (const [x, y, z, size] of pillars) {
    addHangingPillar(kit, [x, y, z], size);
  }
}

// A six sided block that hangs under a platform, with a square window in a stepped frame that
// looks towards the middle of the hall.
export function addWindowBlock(kit, [x, y, z], side, size = 1) {
  const { block } = kit;
  const outline = [[-2, 0.9], [2, 0.9], [2.7, -0.2], [1.5, -1.9], [-1.5, -1.9], [-2.7, -0.2]].map(([along, up]) => { return [along * size, up * size]; });
  kit.slice("slab", outline, 1.7 * size, [x + side * 0.85 * size, y, z], [0, side * -Math.PI / 2, 0], "#8199a3", 3);
  const face = x - side * 0.85 * size;
  for (const [half, depth, colour] of [[1.15, 0.1, "#2b373d"], [0.85, 0.18, "#9fb4bd"], [0.56, 0.24, "#141b1f"]]) {
    block("slab", [face, face - side * depth * size], [y + (-0.4 - half) * size, y + (-0.4 + half) * size], [z - half * size, z + half * size], colour, 2);
  }
  const lit = face - side * 0.27 * size;
  kit.light([[lit, y - 0.1 * size, z - 0.3 * size], [lit, y - 0.1 * size, z + 0.3 * size], [lit, y - 0.7 * size, z + 0.3 * size], [lit, y - 0.7 * size, z - 0.3 * size]], [3, 3.4, 3.3]);
}

// The wall at the walkway's start, with the lit doorway in it.
function addDoorway(kit, random) {
  const { block } = kit;
  const { z, foot, shoulder, shoulderHeight, height } = DOORWAY;
  const { left, right, top, bottom, front } = HALL;
  for (const side of [-1, 1]) {
    const wall = Math.abs(wallOf(side));
    kit.slice("far", [[side * foot, -2], [side * shoulder, shoulderHeight], [0, height], [0, top], [side * wall, top], [side * wall, -2]], front - z + 2, [0, 0, z], [0, 0, 0], "#3b4a52", 8);
    // The frame round it, in two steps.
    for (const [grow, depth, colour] of [[1.5, 0.7, "#5c7079"], [0.7, 1.2, "#93a8b1"]]) {
      kit.slice("far", [[side * foot, -2], [side * shoulder, shoulderHeight], [0, height], [0, height + grow * 1.2], [side * (shoulder + grow), shoulderHeight + grow * 0.4], [side * (foot + grow), -2]], depth, [0, 0, z - depth], [0, 0, 0], colour, 4);
    }
    for (const [x, wide, depth] of [[12, 1.6, 2.2], [24, 2.4, 3.2], [40, 1.8, 2.4]]) {
      block("far", [side * x, side * (x + wide)], [bottom - depth, top], [z - depth, z], "#4f626b", 8);
    }
    addRelief(kit, random, { surface: "far", colours: STONES, from: [side * 7.6, -24, z], across: [side * 50, 0, 0], up: 66, out: [0, 0, -1], count: 90 });
  }
  block("far", [left, right], [bottom, -2], [z, front + 2], "#33424a", 9);
  // The light behind the opening: brightest at the top.
  const lit = front + 1.6;
  kit.glow([[-foot - 1, -2, lit], [foot + 1, -2, lit], [foot + 1, 7, lit], [-foot - 1, 7, lit]], [[0.16, 0.36, 0.4], [0.42, 0.78, 0.84]]);
  kit.glow([[-foot - 1, 7, lit], [foot + 1, 7, lit], [foot + 1, height + 1, lit], [-foot - 1, height + 1, lit]], [[0.42, 0.78, 0.84], [0.85, 1.25, 1.3]]);
  // It lies on the floor in front of it.
  kit.fall([[-foot, 0.03, z], [foot, 0.03, z], [foot, 0.03, z - 13], [-foot, 0.03, z - 13]], [0.42, 0.74, 0.8], 0.4);
}

// Builds everything that closes the hall.
export function buildWalls(kit) {
  const random = seededRandom(811);
  addRightWall(kit, random);
  addLeftWall(kit, random);
  addBackWall(kit, random);
  addRoof(kit);
  addDoorway(kit, random);
}

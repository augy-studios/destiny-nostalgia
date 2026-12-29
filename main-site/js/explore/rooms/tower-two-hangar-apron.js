// Explore: what lies before the two great doors of the Hangar in the Tower of Destiny 2:
// aprons of diamond plate with low walls, a gap with a gate of green light, clusters of red
// lamps in the floor, safety nets over the drop, a dark hood full of pipes over each door,
// and a work platform on chains in the north-west.
import { HANGAR_APRONS, HANGAR_DOOR } from "./tower-two-plan.js";
import { add, chanceAt } from "./tower-two-welder.js";
import { PAINTS, barrel, crate, look, pipes, plane, slab } from "./tower-two-parts.js";
import { banner, doorBand, doorFace, doorLine, lowWall, onHangarLevel, outside, safetyNets } from "./tower-two-hangar-parts.js";

const OUT = 0.9;
const STEEL = look("steel", [0.42, 0.43, 0.46], OUT);
const DARK = look("steel", [0.2, 0.2, 0.23], OUT);
const GREEN = [0.3, 1, 0.6];
// The gap between the low walls.
const GAP = { left: 98.6, right: 107.4 };

// A small machine on a foot with a pale blue screen, which looks along `way` (z).
function machine(w, [x, z], way) {
  w.box([x, 0.55, z], [0.5, 1.1, 0.4], STEEL, "bottom");
  w.box([x, 1.36, z], [1.1, 0.7, 0.5], look("steel", [0.5, 0.52, 0.56], OUT));
  w.box([x - 0.16, 1.4, z + way * 0.26], [0.56, 0.5, 0.02], look("lamp", [0.5, 0.86, 1], 0.7));
  w.box([x + 0.36, 1.46, z + way * 0.26], [0.22, 0.1, 0.02], DARK);
  return [x - 0.16, 1.4, z + way * 0.5, 1.6, 0.5, 0.86, 1, 0.4];
}

// The gate of light across the gap: slanted green bars between two green lines.
function gate(w, z) {
  const shine = [];
  const light = look("lamp", GREEN, 0.42);
  const [from, to] = [GAP.left + 0.3, GAP.right - 0.3];
  for (const y of [0.86, 1.3]) {
    w.box([(from + to) / 2, y, z], [to - from, 0.05, 0.03], light);
  }
  const count = [16, 24, 34][w.detail];
  const each = (to - from) / count;
  for (let index = 0; index < count; index += 1) {
    const x = from + index * each;
    w.quad([x, 0.93, z], [x + each * 0.5, 0.93, z], [x + each, 1.24, z], [x + each * 0.5, 1.24, z], light);
  }
  for (const x of [from, (from + to) / 2, to]) {
    shine.push([x, 1.08, z, 2.4, ...GREEN, 0.26]);
  }
  return shine;
}

// The dark hood over a door: ribs, pipes and round tanks under a thick edge, and
// catwalks that hang from it.
function hood(w, z, out, line) {
  const upper = line.filter(([, y]) => {
    return y > 8.4;
  });
  const [near, far] = [z + out * 3, z + out * 10.4];
  const shell = look("panel", [0.2, 0.2, 0.23], 0.6);
  const higher = outside(upper, 0.5);
  doorBand(w, higher, near, far, shell);
  doorFace(w, higher, outside(upper, 2.6), far, look("concrete", [0.36, 0.37, 0.41], OUT));
  doorBand(w, outside(upper, 2.6), far, near, PAINTS.shade());
  doorFace(w, upper, higher, near, DARK);
  // Beams across, and pipes of all sizes between them.
  const beams = [6, 9, 12][w.detail];
  for (let index = 0; index < beams; index += 1) {
    const x = 92 + (30 * index) / (beams - 1);
    const y = HANGAR_DOOR.top + 0.1;
    w.box([x, y, (near + far) / 2], [0.36, 0.8, Math.abs(far - near)], [DARK, STEEL][index % 2], "top");
    if (index % 2 === 0) {
      w.turned([x + 1.6, y - 0.1, near + out * 0.4], [0, 0, out], [[0, 0.4], [0.2, 0.62], [3.4, 0.62], [3.7, 0.4], [6.4, 0.4]], [6, 9, 14][w.detail], [PAINTS.steel(0.5), PAINTS.white(0.4)][(index / 2) % 2]);
    }
    if (w.detail > 0) {
      pipes(w, [[x - 0.5, y, near], [x - 0.5, y - 0.3, near + out * 2.4], [x - 1.3, y - 0.3, near + out * 3.4], [x - 1.3, y, far]], 2, 0.13, PAINTS.steel(0.5), [1.4, 0, 0]);
    }
    // Round ends of tanks along the edge.
    const round = 0.3 + 0.8 * chanceAt(index, 1, 411);
    if (chanceAt(index, 2, 411) > 0.36) {
      w.turned([x + 2.4 * chanceAt(index, 3, 411), y + 0.1, far - out * (0.4 + 1.6 * chanceAt(index, 4, 411))], [0, 0, out], [[0, 0.02], [0.02, round], [1.2, round], [1.5, round * 0.4], [1.51, 0.02]], [6, 9, 14][w.detail], DARK);
    } else {
      w.box([x + 1.6, y + 0.1, far - out * 0.6], [1.5 + round, 0.7 + round, 1.4], shell);
    }
  }
  // Catwalks of thin steel under the edge.
  for (const [x, long] of [[88.4, 4.6], [116.4, 5.6]]) {
    const y = 14.2;
    w.box([x, y, far], [long, 0.1, 1.2], PAINTS.grate(OUT));
    w.railing([[x - long / 2, y, far - 0.6], [x + long / 2, y, far - 0.6]], DARK, { high: 0.9, step: 1.4 });
    w.railing([[x - long / 2, y, far + 0.6], [x + long / 2, y, far + 0.6]], DARK, { high: 0.9, step: 1.4 });
    for (const side of [-1, 1]) {
      w.bar([x + side * long * 0.4, y, far], [x + side * long * 0.4, y + 2.6, far], 0.12, 0.12, DARK);
    }
  }
  // Slanted ladders that stick out over the drop, with cables.
  for (const x of [85.6, 124]) {
    w.truss([x, 17.4, far - out * 1], [x + 1.6, 15.4, far + out * 6], { wide: 1.2, high: 0.3, bay: 1.2, thick: 0.1, strut: 0.06, look: STEEL, sides: "top bottom" });
  }
}

// One apron. `edge` is where its floor ends, `out` the way to the drop.
function apron(w, box, edge, out, isSouth) {
  const shine = [];
  const start = edge - out * (box.front - box.back);
  const [near, far] = [Math.min(start, edge), Math.max(start, edge)];
  // Worn plate in the middle, which the light falls on, and dark plate at both sides.
  const bright = look("tread", [0.58, 0.57, 0.55], OUT);
  const dull = look("tread", [0.3, 0.29, 0.29], OUT);
  slab(w, box.left, 96, near, far, 0, dull);
  slab(w, 96, 110, near, far, 0, bright);
  slab(w, 110, box.right, near, far, 0, dull);
  // A pale sill along the door, and the seam before it.
  const sill = [start + out * 3.1, start + out * 4.5];
  slab(w, box.left, box.right, Math.min(...sill), Math.max(...sill), 0.03, look("landing", [0.6, 0.62, 0.68], OUT));
  // The low walls and the plates of the ramp in the gap.
  const wall = edge - out * 1.7;
  lowWall(w, box.left + 2.4, GAP.left, wall, -out, OUT);
  lowWall(w, GAP.right, box.right - 9, wall, -out, OUT);
  const plates = look("landing", [0.62, 0.64, 0.7], OUT);
  for (let index = 0; index < 3; index += 1) {
    const x = GAP.left + 1.5 + index * 2.9;
    w.quad([x - 1.36, 0.05, wall - out * 3.4], [x + 1.36, 0.05, wall - out * 3.4], [x + 1.36, 0.3, wall - out * 0.9], [x - 1.36, 0.3, wall - out * 0.9], plates);
    w.quad([x - 1.36, 0.3, wall - out * 0.9], [x + 1.36, 0.3, wall - out * 0.9], [x + 1.36, 0.02, wall - out * 0.7], [x - 1.36, 0.02, wall - out * 0.7], DARK);
    w.box([x + 0.7, 0.2, wall - out * 1.9], [0.5, 0.14, 0.7], DARK, "bottom");
  }
  slab(w, box.left, box.right, Math.min(edge, edge - out * 0.5), Math.max(edge, edge - out * 0.5), 0.04, look("steel", [0.48, 0.44, 0.42], OUT));
  shine.push(...gate(w, wall));
  shine.push(machine(w, [GAP.right + 0.5, wall + out * 0.75], -out), machine(w, [GAP.left - 0.4, wall + out * 0.75], -out));
  // Bottles behind the walls: black ones on one side, red and white ones on the other.
  const black = look("steel", [0.2, 0.21, 0.25], OUT);
  const red = look("steel", [0.6, 0.12, 0.1], OUT);
  for (let index = 0; index < 5; index += 1) {
    w.turned([GAP.left - 1.6 - index * 0.8, 0, wall + out * 0.9], [0, 1, 0], [[0, 0.36], [1.36, 0.36], [1.62, 0.22], [1.64, 0.26], [1.8, 0.26], [1.82, 0.02]], [7, 10, 14][w.detail], black);
    barrel(w, [GAP.right + 1.9 + index * 0.72, 1.44, wall + out * 0.1], 0.26, 0.5, [red, PAINTS.white(OUT)][index % 2]);
  }
  crate(w, [GAP.right + 6.4, 0, wall + out * 0.95], [3.4, 1.7, 0.9], look("steel", [0.22, 0.23, 0.3], OUT), 0);
  w.box([GAP.right + 6.4, 2.2, wall + out * 0.95], [1.7, 1, 0.6], DARK, "bottom");
  // Red lamps in the floor, in rows of three.
  for (const from of [87.6, 111.6]) {
    for (let row = 0; row < 6; row += 1) {
      const z = start + out * (5.4 + (row % 3) * 1.2);
      const x = from + Math.floor(row / 3) * 4.4 + (row % 3) * 0.8;
      for (let index = 0; index < 3; index += 1) {
        w.turned([x + index * 0.62, 0, z], [0, 1, 0], [[0, 0.1], [0.04, 0.08], [0.06, 0.01]], 6, look("lamp", [1, 0.36, 0.26], 0.5));
      }
      shine.push([x + 0.6, 0.2, z, 0.9, 1, 0.24, 0.16, 0.26]);
    }
  }
  safetyNets(w, box.left, box.right, edge, out, OUT);
  // The underside, and braces to the great wall.
  w.box([(box.left + box.right) / 2, -0.75, (near + far) / 2], [box.right - box.left, 1.4, far - near - 0.02], look("concrete", [0.36, 0.36, 0.39]), "top");
  if (isSouth) {
    southEnd(w, box, edge);
  } else {
    shine.push(...northEnd(w, box, edge));
  }
  return shine;
}

// The dark steel block with a slanted frame at the west end of the south apron.
function southEnd(w, box, edge) {
  const block = look("panel", [0.27, 0.29, 0.29], OUT);
  const x = box.left + 0.4;
  w.skin([[edge - 10.6, 0], [edge + 0.6, 0]].map(([z]) => {
    return [[x + 3.4, 0, z], [x + 3.4, 1.3, z], [x + 2.7, 1.9, z], [x - 1.4, 1.9, z], [x - 1.4, -0.6, z]];
  }), block, { sharp: 0.9 });
  for (const z of [edge - 10.6, edge + 0.6]) {
    w.quad([x + 3.4, 0, z], [x + 3.4, 1.3, z], [x + 2.7, 1.9, z], [x + 2.7, 0, z], block);
    w.quad([x + 2.7, 0, z], [x + 2.7, 1.9, z], [x - 1.4, 1.9, z], [x - 1.4, -0.6, z], block);
  }
  const frame = look("steel", [0.5, 0.52, 0.56], OUT);
  for (const z of [edge - 3.6, edge - 1.6]) {
    w.bar([x + 2.4, 1.9, z], [x - 1, 5, z], 0.3, 0.36, frame);
  }
  w.bar([x + 2.4, 1.95, edge - 3.6], [x + 2.4, 1.95, edge - 1.6], 0.3, 0.2, frame);
  // Rust on the plate at the edge.
  for (const [at, wide] of [[111.4, 3.4], [116, 2.2], [120.6, 4]]) {
    slab(w, at, at + wide, edge - 3.6 + chanceAt(at, 1, 5), edge - 2.1, 0.02, look("tread", [0.44, 0.28, 0.16], OUT));
  }
}

// In the north-west a platform hangs on chains over a lower deck with a rail, and a long
// red banner hangs on the east side.
function northEnd(w, box, edge) {
  const shine = [];
  const on = plane([box.right - 2.6, 0, edge + 6], [0, 1]);
  banner(w, on, [2, 13], [2.6, 7.6], 0.1, OUT);
  w.box([box.right - 1.4, 7.4, edge + 8], [2.2, 14.8, 5.4], look("concrete", [0.46, 0.46, 0.5], OUT), "bottom");
  const x = 77;
  const grate = PAINTS.grate(OUT);
  // The upper deck, the chains, and the platform with a flight of steps.
  w.box([x, 14.6, edge], [8, 0.5, 5], DARK);
  w.box([x - 3.4, 11, edge + 1.4], [1.6, 7, 2.4], look("panel", [0.4, 0.4, 0.44], OUT));
  for (const [sideX, sideZ] of [[-2.8, -1.8], [2.8, -1.8], [2.8, 1.8], [0.6, -1.8]]) {
    w.bar([x + sideX, 14.4, edge + sideZ], [x + sideX, 5, edge + sideZ], 0.09, 0.09, DARK);
  }
  w.box([x, 5, edge], [6, 0.16, 4], grate);
  w.railing([[x + 3, 5, edge + 2], [x + 3, 5, edge - 2], [x - 3, 5, edge - 2]], STEEL, { high: 1.1, step: 1.5 });
  for (let index = 0; index < 8; index += 1) {
    w.box([x - 2.6 + index * 0.42, 9.2 - index * 0.5, edge + 1.2], [0.5, 0.08, 1.2], grate);
  }
  w.bar([x - 2.8, 9.4, edge + 0.6], [x + 0.8, 5.1, edge + 0.6], 0.1, 0.24, STEEL);
  w.box([x - 2.8, 9.3, edge + 1], [2.4, 0.12, 2.4], grate);
  // The lower deck on slanted arms, with a rail and nets of its own.
  w.box([72, -1.2, edge - 5], [15, 0.5, 8], look("concrete", [0.44, 0.45, 0.48], OUT));
  w.railing([[64.6, -0.95, edge - 9], [79.4, -0.95, edge - 9], [79.4, -0.95, edge - 1.2]], STEEL, { high: 1.1, step: 2, bars: 3 });
  w.box([70, 0.9, edge - 3], [9, 0.24, 4], look("panel", [0.4, 0.41, 0.45], OUT));
  for (const at of [66, 72, 78]) {
    w.bar([at, -1.4, edge - 8], [at, -8.6, edge + 8], 0.6, 0.8, DARK);
    w.bar([at - 1.6, 0.9, edge - 3], [at - 1.6, -1, edge - 3], 0.2, 0.2, STEEL);
  }
  const lamp = [1, 0.5, 0.2];
  w.box(add([x + 3, 6.2, edge - 2], [0, 0, 0]), [0.18, 0.18, 0.18], look("lamp", lamp, 0.9));
  shine.push([x + 3, 6.2, edge - 2, 1.6, ...lamp, 0.7]);
  return shine;
}

// Both aprons with their hoods.
export const buildAprons = onHangarLevel((w) => {
  const line = doorLine(w.detail);
  const [north, south] = HANGAR_APRONS;
  hood(w, north.front, -1, line);
  hood(w, south.back, 1, line);
  return [...apron(w, north, north.back, -1, false), ...apron(w, south, south.front, 1, true)];
});

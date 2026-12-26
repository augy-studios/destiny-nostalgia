// Explore: what stands behind the hut in the Selina Morass (see
// selina-morass-around.js): a flat building of two storeys under moss, with a lit
// room behind its rounded door, a path of old slabs that leads up to it, a round
// wall with a yellow sign of the Golden Age, and the vine-wrapped trunk between
// the two.

import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";
import { DRUM, MODULE, MODULE_ROOM, heightAt, moduleAt } from "./selina-morass-around-plan.js";
import { KIND } from "./selina-morass-around-look.js";
import { addRoot } from "./selina-morass-around-solid.js";
import { addStone } from "./selina-morass-around-rock.js";
import { addClumps, wrapRoot } from "./selina-morass-around-wood.js";

// Half the door's width, how high it is, and how round its corners are.
const DOOR = { half: 1.65, tall: 2.8, round: 0.42, sill: 0.1 };

// Adds a box in the module's own places: from one side to another, from one
// height to another, and from the back to the front.
function addBlock(heap, across, up, deep, kind, look = {}) {
  const middle = moduleAt((across[0] + across[1]) / 2, (up[0] + up[1]) / 2, (deep[0] + deep[1]) / 2);
  heap.box(middle, [across[1] - across[0], up[1] - up[0], deep[1] - deep[0]], MODULE.turn, kind, look);
}

/* ------------------------------------------------------------------ */
/* The building                                                         */
/* ------------------------------------------------------------------ */

// A wall of plates whose face is uneven under its moss.
function addPlatedWall(heap, across, up, before, rows, columns, look) {
  heap.grid(rows + 1, columns + 1, KIND.hull, function plateCorner(row, column) {
    const beside = across[0] + ((across[1] - across[0]) * column) / columns;
    const above = up[0] + ((up[1] - up[0]) * row) / rows;
    const swell = 0.16 * (fractalNoise(beside * 0.8 + 30, above * 0.9 + 30, 961, 3) - 0.5);
    return { point: moduleAt(beside, above, before + swell), across: beside + 40, along: above, tone: look.tone, moss: look.moss + 0.5 * (fractalNoise(beside * 0.35 + 12, above * 0.5 + 12, 967, 2) - 0.4), open: look.open };
  });
}

// The outside: a wall with the door in it, and above it ledges that step out and
// back again under a heavy slab.
function addShell(heap, random) {
  const { left, right, deep } = MODULE;
  const low = -left;
  const holeHalf = DOOR.half + 0.36;
  const holeTop = DOOR.tall + 0.5;
  addPlatedWall(heap, [low, -holeHalf], [-1.2, 4.1], 0.02, 7, 5, { tone: 1.05, moss: 0.95, open: 0.72 });
  addPlatedWall(heap, [holeHalf, right], [-1.2, 4.1], 0.02, 7, 10, { tone: 1.05, moss: 0.95, open: 0.72 });
  addPlatedWall(heap, [-holeHalf, holeHalf], [holeTop, 4.1], 0.02, 2, 5, { tone: 1, moss: 0.9, open: 0.6 });
  // The two ends, the back in two pieces (the far door stands open between them).
  addBlock(heap, [low - 0.3, low], [-1.2, 5.2], [-deep, 0.1], KIND.hull, { moss: 0.9 });
  addBlock(heap, [right, right + 0.3], [-1.2, 5.2], [-deep, 0.1], KIND.hull, { moss: 0.9 });
  addBlock(heap, [low, 0.7], [-1.2, 5.2], [-deep - 0.3, -deep], KIND.hull, { moss: 0.9 });
  addBlock(heap, [3.5, right], [-1.2, 5.2], [-deep - 0.3, -deep], KIND.hull, { moss: 0.9 });
  addBlock(heap, [0.7, 3.5], [2.9, 5.2], [-deep - 0.3, -deep], KIND.hull, { moss: 0.8 });
  // Ledges: a thin lip, a band set back, and the slab that hangs far over.
  addBlock(heap, [low - 0.5, right + 0.5], [4.1, 4.42], [-0.6, 0.72], KIND.hull, { moss: 1, tone: 1.1 });
  addBlock(heap, [low - 0.3, right + 0.3], [4.42, 5.3], [-deep, 0.24], KIND.hull, { moss: 0.7, tone: 0.8, open: 0.4 });
  addBlock(heap, [low - 0.7, right + 0.9], [5.3, 5.8], [-deep - 0.4, 1.46], KIND.hull, { moss: 1, tone: 1.1 });
  addBlock(heap, [low + 0.6, right - 0.4], [5.8, 7.1], [-deep + 0.6, -0.5], KIND.hull, { moss: 0.8, tone: 0.95, open: 0.7 });
  addBlock(heap, [low + 0.1, right + 0.2], [7.1, 7.5], [-deep + 0.2, 0.2], KIND.hull, { moss: 1, tone: 1.1 });
  // A sloping cheek that props the slab at the far end, and ribs along the band.
  const cheek = moduleAt(right - 0.9, 2.3, 0.86);
  heap.box(cheek, [2.1, 6.4, 0.5], MODULE.turn, KIND.hull, { moss: 0.95, tip: 0.2 });
  for (let rib = 0; rib < 9; rib += 1) {
    const beside = low + 0.5 + rib * 1.62;
    addBlock(heap, [beside, beside + 0.16], [4.42, 5.3], [0.2, 0.42], KIND.hull, { moss: 0.5, tone: 0.85, open: 0.5 });
  }
  // A pipe under the lip, and a few plates with bolts beside the door.
  const pipe = [];
  for (let step = 0; step <= 6; step += 1) {
    pipe.push([...moduleAt(low + ((right - low) * step) / 6, 3.86 + 0.05 * Math.sin(step * 2.3), 0.22), 0.11]);
  }
  addRoot(heap, pipe, { steps: 12, sides: 6, kind: KIND.hull, moss: 0.7, tone: 0.8 });
  for (const [beside, above] of [[-3.1, 1.9], [3.2, 2.5], [4.9, 1.2], [6.6, 2.3]]) {
    addBlock(heap, [beside - 0.62, beside + 0.62], [above - 0.5, above + 0.5], [0.02, 0.2], KIND.hull, { moss: 0.72 + 0.3 * random(), tone: 0.9 });
    for (const [x, y] of [[-0.52, -0.4], [0.52, -0.4], [-0.52, 0.4], [0.52, 0.4]]) {
      addBlock(heap, [beside + x - 0.05, beside + x + 0.05], [above + y - 0.05, above + y + 0.05], [0.18, 0.25], KIND.crate, { tone: 1.5 });
    }
  }
}

// A corner on the door's rounded outline, `share` of the way round it, `more`
// metres outside it.
function outlineAt(share, more) {
  const half = DOOR.half + more;
  const tall = DOOR.tall / 2 + more;
  const round = DOOR.round + more;
  const turn = share * Math.PI * 2;
  const wayX = Math.sin(turn);
  const wayY = -Math.cos(turn);
  // The place where a line from the middle meets the rounded box.
  let reach = Math.min(half / Math.max(0.0001, Math.abs(wayX)), tall / Math.max(0.0001, Math.abs(wayY)));
  const cornerX = half - round;
  const cornerY = tall - round;
  const hitX = Math.abs(wayX) * reach;
  const hitY = Math.abs(wayY) * reach;
  if (hitX > cornerX && hitY > cornerY) {
    const along = Math.abs(wayX) * cornerX + Math.abs(wayY) * cornerY;
    const square = along * along - (cornerX * cornerX + cornerY * cornerY - round * round);
    reach = along + Math.sqrt(Math.max(0, square));
  }
  return [wayX * reach, DOOR.sill + DOOR.tall / 2 + wayY * reach];
}

// The door: a dark frame sunk into the wall, a thin pale rim round the opening.
function addDoor(heap, steps) {
  const holeHalf = DOOR.half + 0.4;
  const holeTop = DOOR.tall + 0.54;
  // A corner on the edge of the hole in the wall, beside a corner of the outline.
  function holeAt(share) {
    const [x, y] = outlineAt(share, 0);
    const middle = DOOR.sill + DOOR.tall / 2;
    const grow = Math.min(holeHalf / Math.max(0.0001, Math.abs(x)), (holeTop - middle) / Math.max(0.0001, Math.abs(y - middle)));
    return [x * grow, middle + (y - middle) * grow];
  }
  // Adds one piece of a ring between two lines that go round the door.
  function ring(from, to, innerAt, outerAt, innerDeep, outerDeep, kind, tone, moss, open) {
    const corners = [[outerAt(from), outerDeep], [outerAt(to), outerDeep], [innerAt(to), innerDeep], [innerAt(from), innerDeep]];
    heap.flat(corners.map(([place, deep]) => { return moduleAt(place[0], place[1], deep); }), kind, tone, moss, open, 0.5, 0.4);
  }
  // Lines round the door that stand out from its outline.
  function lineAt(more) {
    return function placeOn(share) {
      return outlineAt(share, more);
    };
  }
  for (let step = 0; step < steps; step += 1) {
    const from = step / steps;
    const to = (step + 1) / steps;
    ring(from, to, lineAt(0.13), holeAt, -0.3, -0.3, KIND.hull, 0.5, 0.15, 0.4);
    ring(from, to, holeAt, holeAt, -0.32, 0.1, KIND.hull, 0.6, 0.4, 0.5);
    ring(from, to, lineAt(0.05), lineAt(0.13), -0.2, -0.24, KIND.slab, 1.9, 0, 0.9);
    ring(from, to, lineAt(0.13), lineAt(0.13), -0.24, -0.31, KIND.slab, 1.2, 0, 0.6);
    ring(from, to, lineAt(0), lineAt(0.05), -0.5, -0.2, KIND.slab, 1.5, 0, 0.8);
    // The dark sleeve that goes on into the room.
    ring(from, to, lineAt(0), lineAt(0), -0.9, -0.5, KIND.crate, 1.3, 0, 0.6);
  }
}

/* ------------------------------------------------------------------ */
/* The room                                                             */
/* ------------------------------------------------------------------ */

// Dark tiles with pale joints, orange slats on the far wall, a covered heap with
// a small device on it, and a second door to the forest.
function addRoom(heap, random) {
  const { left, right, back, top } = MODULE_ROOM;
  addBlock(heap, [left, right], [-0.12, 0.02], [-MODULE.deep, -0.9], KIND.slab, { tone: 0.95 });
  const across = 6;
  const along = 6;
  for (let column = 0; column < across; column += 1) {
    for (let row = 0; row < along; row += 1) {
      const wide = (right - left) / across;
      const deep = (-0.9 - back) / along;
      const from = left + column * wide;
      const near = back + row * deep;
      addBlock(heap, [from + 0.03, from + wide - 0.03], [0, 0.055], [near + 0.03, near + deep - 0.03], KIND.crate, { tone: 0.95 + 0.4 * random() });
    }
  }
  addBlock(heap, [left - 0.2, left], [0, top], [back, -0.3], KIND.crate, { tone: 1.2 });
  addBlock(heap, [right, right + 0.2], [0, top], [back, -0.3], KIND.crate, { tone: 1.2 });
  addBlock(heap, [left, right], [top, top + 0.2], [-MODULE.deep, -0.3], KIND.crate, { tone: 0.8 });
  // The front wall from inside, round the door.
  addBlock(heap, [left, -DOOR.half - 0.1], [0, top], [-0.9, -0.62], KIND.crate, { tone: 0.9 });
  addBlock(heap, [DOOR.half + 0.1, right], [0, top], [-0.9, -0.62], KIND.crate, { tone: 0.9 });
  addBlock(heap, [-DOOR.half - 0.1, DOOR.half + 0.1], [DOOR.tall + 0.2, top], [-0.9, -0.62], KIND.crate, { tone: 0.9 });
  // The far wall, with a way out on its right.
  addBlock(heap, [left, 0.7], [0, top], [back - 0.2, back], KIND.crate, { tone: 1 });
  addBlock(heap, [3.5, right], [0, top], [back - 0.2, back], KIND.crate, { tone: 1 });
  addBlock(heap, [0.7, 3.5], [2.7, top], [back - 0.2, back], KIND.crate, { tone: 1 });
  for (const [from, to] of [[left + 0.3, -1.4], [-1.2, 0.5], [3.7, right - 0.2]]) {
    addBlock(heap, [from, to], [0.75, 2.75], [back, back + 0.07], KIND.orange, { tone: 0.8 });
    for (let slat = 0; slat < 7; slat += 1) {
      const above = 0.86 + slat * 0.27;
      addBlock(heap, [from + 0.05, to - 0.05], [above, above + 0.17], [back + 0.05, back + 0.13], KIND.orange, { tone: 1.15 + 0.3 * random() });
    }
    for (const beside of [from, to - 0.09]) {
      addBlock(heap, [beside, beside + 0.09], [0.6, 2.9], [back + 0.04, back + 0.2], KIND.crate, { tone: 1.8 });
    }
  }
  // Lamps along the ceiling, half of them out.
  addBlock(heap, [-0.2, 1.9], [top - 0.1, top], [-3.6, -3.3], KIND.glow, { tone: 0.8, moss: 0.62 });
  addBlock(heap, [-0.35, 2.05], [top - 0.07, top + 0.02], [-3.74, -3.16], KIND.crate, { tone: 1.7 });
  // What lies there under its cover.
  addStone(heap, moduleAt(-1.5, 0.45, -4), [1.5, 1.05, 1.1], random, 7, 0);
  addStone(heap, moduleAt(-0.7, 0.3, -4.5), [1, 0.75, 0.9], random, 6, 0);
  addBlock(heap, [-1.55, -1.15], [1.18, 1.5], [-4.2, -3.9], KIND.crate, { tone: 1.9 });
  addBlock(heap, [-1.42, -1.28], [1.5, 1.86], [-4.1, -4], KIND.crate, { tone: 1.7 });
  for (const [beside, before, size] of [[-2.8, -2.3, 0.46], [-2.9, -2.9, 0.38], [2.9, -5.6, 0.5], [4.1, -2, 0.55]]) {
    heap.box(moduleAt(beside, size / 2 + 0.05, before), [size * 1.4, size, size], MODULE.turn + random(), KIND.orange, { tone: 1.7, moss: 1 });
  }
}

/* ------------------------------------------------------------------ */
/* Before it                                                            */
/* ------------------------------------------------------------------ */

// The path: worn slabs that lie a little apart and not quite level.
function addPath(heap, random) {
  for (let row = 0; row < 9; row += 1) {
    const before = 0.7 + row * 1.24;
    let from = -1.5 + 0.2 * Math.sin(row * 1.3) + row * row * 0.02;
    const end = from + 3 - 0.25 * random();
    while (from < end - 0.3) {
      const to = Math.min(end, from + 1.1 + random() * 1.5);
      const place = moduleAt((from + to) / 2, 0, before);
      const height = heightAt(place[0], place[2]);
      heap.box([place[0], Math.min(height - 0.02 + 0.03 * random(), MODULE.floor + 0.02), place[2]], [to - from - 0.05, 0.2, 1.19], MODULE.turn + (random() - 0.5) * 0.03, KIND.slab, { tone: 0.8 + 0.3 * random(), moss: 0.32, tip: (random() - 0.5) * 0.03, roll: (random() - 0.5) * 0.03 });
      from = to;
    }
  }
}

// The round wall with the sign, whose roof has caved in under a hoop of pipe.
function addDrum(heap, columns) {
  const foot = 0.4;
  const tall = 8.4;
  const rows = 11;
  // How far out the wall stands at a height.
  function radiusAt(above) {
    return DRUM.radius * (1 - 0.13 * smoothStep(5.4, tall, above) - 0.5 * smoothStep(tall - 1.2, tall + 0.6, above));
  }
  heap.grid(rows + 1, columns + 1, KIND.hull, function drumCorner(row, column) {
    const above = -1.4 + ((tall + 1.4) * row) / rows;
    const turn = (column / columns) * Math.PI * 2;
    const swell = 0.12 * (fractalNoise(Math.sin(turn) * 4 + 9, above * 0.8 + Math.cos(turn) * 4 + 9, 971, 2) - 0.5);
    const radius = radiusAt(above) + swell;
    // Thin round the sign, thick everywhere else.
    const bySign = Math.exp(-Math.pow((turn - DRUM.signTurn) / 0.42, 2) - Math.pow((above - 3) / 1.6, 2));
    return { point: [DRUM.x + Math.sin(turn) * radius, foot + above, DRUM.z + Math.cos(turn) * radius], across: turn * DRUM.radius, along: above + 20, tone: 1.15 + 0.35 * bySign, moss: 0.85 - 0.45 * bySign, open: 0.7 + 0.3 * smoothStep(0, 5, above) };
  }, { isRound: true });
  heap.grid(2, columns + 1, KIND.hull, function lidCorner(row, column) {
    const turn = (column / columns) * Math.PI * 2;
    const radius = radiusAt(tall) * (1 - row) + 0.01;
    return { point: [DRUM.x + Math.sin(turn) * radius, foot + tall + row * 0.5, DRUM.z + Math.cos(turn) * radius], across: Math.sin(turn) * radius, along: Math.cos(turn) * radius, tone: 1, moss: 1, open: 1 };
  }, { isRound: true });
  for (const [above, thick] of [[5.5, 0.17], [6.9, 0.1], [0.5, 0.14]]) {
    const line = [];
    for (let step = 0; step <= 12; step += 1) {
      const turn = (step / 12) * Math.PI * 2;
      const radius = radiusAt(above) + thick * 0.8;
      line.push([DRUM.x + Math.sin(turn) * radius, foot + above + 0.05 * Math.sin(step * 1.7), DRUM.z + Math.cos(turn) * radius, thick]);
    }
    addRoot(heap, line, { steps: 26, sides: 6, kind: KIND.hull, moss: 0.75, tone: 0.85 });
  }
  // The sign, bent round the wall: two metres long, on a thin plate.
  const half = 1 / DRUM.radius;
  heap.grid(2, 9, KIND.sign, function signCorner(row, column) {
    const share = column / 8;
    const turn = DRUM.signTurn - half + half * 2 * share;
    const above = 2.75 + 0.64 * row + 0.1 * (share - 0.5);
    const radius = radiusAt(above) + 0.13;
    return { point: [DRUM.x + Math.sin(turn) * radius, foot + above, DRUM.z + Math.cos(turn) * radius], across: share, along: row, tone: 1, moss: 0, open: 1 };
  });
}

// The trunk between sign and door with the vines wound round it, and its crown.
function addVineTrunk(wood, cards, random, fine) {
  const foot = moduleAt(-2.95, 0, 1.15);
  const ground = heightAt(foot[0], foot[2]);
  const line = [[0, -0.6, 0, 0.72], [0.05, 1.2, 0.02, 0.5], [0.2, 3.4, -0.1, 0.44], [0.1, 6, -0.1, 0.46], [-0.7, 9.4, 0.4, 0.48], [-1.5, 13, 0.2, 0.42], [-1.2, 17, -0.8, 0.26]].map(([x, y, z, radius]) => { return [foot[0] + x, ground + y, foot[2] + z, radius]; });
  addRoot(wood, line, { steps: fine.rootSteps + 6, sides: fine.rootSides + 4, ropes: 3, depth: 0.14, knots: 0.08, moss: 0.86, tone: 1.2, seed: 131 });
  wrapRoot(wood, line.slice(0, 5), fine, 5, 0.2, 1.05);
  // Broken stubs round its foot.
  for (let stub = 0; stub < 5; stub += 1) {
    const turn = stub * 1.25 + 0.4;
    const x = foot[0] + Math.sin(turn) * 0.9;
    const z = foot[2] + Math.cos(turn) * 0.9;
    addRoot(wood, [[foot[0] + Math.sin(turn) * 0.4, ground + 0.7, foot[2] + Math.cos(turn) * 0.4, 0.2], [x, ground + 0.1, z, 0.17], [x + Math.sin(turn) * 0.7, ground - 0.3, z + Math.cos(turn) * 0.7, 0.09]], { steps: 4, sides: 5, moss: 0.7, seed: stub + 140 });
  }
  const top = line[6];
  const clumps = [[top[0], top[1] + 0.6, top[2], 4.4], [top[0] + 2.6, top[1] - 1, top[2] + 2, 3.6], [top[0] - 2.8, top[1] - 0.6, top[2] - 1.8, 3.8]];
  for (const [x, y, z] of clumps.slice(1)) {
    addRoot(wood, [[line[5][0], line[5][1], line[5][2], 0.26], [(line[5][0] + x) / 2, (line[5][1] + y) / 2 + 0.5, (line[5][2] + z) / 2, 0.18], [x, y, z, 0.07]], { steps: 5, sides: 4, moss: 0.6, seed: 150 });
  }
  addClumps(cards, random, clumps, fine);
  return { roots: [line.slice(0, 3)], clumps };
}

// Adds all of it. Returns what throws shade.
export function addModule(heap, wood, cards, random, fine) {
  addShell(heap, random);
  addDoor(heap, Math.max(16, fine.arcSteps * 2));
  addRoom(heap, random);
  addPath(heap, random);
  addDrum(heap, fine.roomColumns);
  return addVineTrunk(wood, cards, random, fine);
}

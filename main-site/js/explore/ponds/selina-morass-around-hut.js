// Explore: what people have built in the Selina Morass (see
// selina-morass-around.js): the round metal hut under the roots with its porch,
// its window and the room inside, the cabin up in the trees behind it, the small
// hull under the root tree, the walk of planks and the crates of the Imperium.

import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";
import { HULL, HUT, LAMP, besideHut, heightAt, hutRadiusAt } from "./selina-morass-around-plan.js";
import { KIND } from "./selina-morass-around-look.js";
import { addRoot } from "./selina-morass-around-solid.js";

// Adds a bar between two places, `thick` through.
function addBar(heap, from, to, thick, kind, look = {}) {
  const way = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
  const level = Math.hypot(way[0], way[2]);
  const middle = from.map((value, part) => { return value + way[part] / 2; });
  heap.box(middle, [thick, thick, Math.hypot(level, way[1])], Math.atan2(way[0], way[2]), kind, { tip: -Math.atan2(way[1], level), ...look });
}

/* ------------------------------------------------------------------ */
/* The hut                                                              */
/* ------------------------------------------------------------------ */

// Turns a place given beside, above and before a wall of the hut into one in the
// world: `turn` round the hut, `away` from its middle.
function wallFrame(turn, away) {
  const [middleX, middleZ] = besideHut(turn, away);
  return function placeAt(beside, above, before) {
    return [middleX + Math.cos(turn) * beside + Math.sin(turn) * before, HUT.floor + above, middleZ - Math.sin(turn) * beside + Math.cos(turn) * before];
  };
}

// The skin: round bands of plate, each a little proud of the one above it.
function addSkin(heap, rows, columns) {
  heap.grid(rows + 1, columns + 1, KIND.hull, function skinCorner(row, column) {
    const share = row / rows;
    const above = HUT.top * (1 - Math.pow(1 - share, 1.35)) - 1.2 * (1 - share);
    const turn = (column / columns) * Math.PI * 2;
    const band = Math.max(0, above) / 1.72;
    const step = 0.1 * smoothStep(0.9, 1, band - Math.floor(band)) + 0.06 * (fractalNoise(Math.sin(turn) * 3 + 9, Math.cos(turn) * 3 + above * 0.3, 941, 2) - 0.5);
    const radius = Math.max(0.01, hutRadiusAt(above) - step);
    const [pointX, pointZ] = besideHut(turn, radius);
    // Moss lies thick on the shoulders and thin over the porch.
    const moss = 0.95 + 0.2 * smoothStep(4, 11, above) + 0.5 * (fractalNoise(Math.sin(turn) * 5 + 20, above * 0.5 + Math.cos(turn) * 5 + 20, 947, 2) - 0.45);
    return { point: [pointX, HUT.floor + above, pointZ], across: turn * HUT.radius, along: above, tone: 1.3, moss, open: 0.72 + 0.28 * smoothStep(0, 7, above) };
  }, { isRound: true });
  // Two hoops of pipe round the front.
  for (const [above, radius, from, to] of [[6.95, 0.14, -0.86, 1.3], [3.35, 0.07, -0.9, 0.7]]) {
    const line = [];
    for (let step = 0; step <= 7; step += 1) {
      const turn = from + ((to - from) * step) / 7;
      const [pointX, pointZ] = besideHut(turn, hutRadiusAt(above) + radius * 0.9);
      line.push([pointX, HUT.floor + above + 0.05 * Math.sin(step * 2), pointZ, radius]);
    }
    addRoot(heap, line, { steps: 16, sides: 6, kind: KIND.hull, moss: 0.72, tone: 0.9 });
  }
}

// The half-round window: a frame that stands out of the roof, dark glass, a
// lattice of thin bars with two that cross, and the round lamp before it.
function addWindow(heap, arcSteps) {
  const wide = 2.75;
  const tall = 3;
  const placeAt = wallFrame(HUT.windowTurn, hutRadiusAt(HUT.windowFoot) + 0.22);
  const foot = HUT.windowFoot;
  // A corner on the round edge, `share` of the way over it.
  function edgeAt(share, more, before) {
    const turn = Math.PI * share;
    return placeAt(-Math.cos(turn) * (wide + more), foot + Math.sin(turn) * (tall + more), before);
  }
  for (let step = 0; step < arcSteps; step += 1) {
    const from = step / arcSteps;
    const to = (step + 1) / arcSteps;
    // The hood runs back into the roof; the rim is a thick band.
    heap.flat([edgeAt(from, 0.24, 0.16), edgeAt(from, 0.24, -4.4), edgeAt(to, 0.24, -4.4), edgeAt(to, 0.24, 0.16)], KIND.hull, 1, 0.85, 0.95, 4.5, 0.8);
    heap.flat([edgeAt(to, 0.24, 0.16), edgeAt(to, -0.02, 0.16), edgeAt(from, -0.02, 0.16), edgeAt(from, 0.24, 0.16)], KIND.hull, 1.1, 0.5, 1, 0.6, 0.3);
    heap.flat([edgeAt(from, -0.02, 0.16), edgeAt(to, -0.02, 0.16), edgeAt(to, -0.02, -0.3), edgeAt(from, -0.02, -0.3)], KIND.hull, 0.6, 0.1, 0.5, 0.6, 0.5);
    // The glass, in wedges from the middle of the sill.
    heap.flat([placeAt(0, foot, -0.26), edgeAt(to, 0, -0.26), edgeAt((from + to) / 2, 0, -0.26), edgeAt(from, 0, -0.26)], KIND.glass, 1, 0, 0.7, 1, 1);
  }
  heap.box(placeAt(0, foot - 0.1, 0.05), [wide * 2 + 0.7, 0.26, 0.7], HUT.windowTurn, KIND.hull, { moss: 0.7 });
  const bars = [];
  for (const beside of [-1.85, -0.95, 0, 0.95, 1.85]) {
    const top = tall * Math.sqrt(Math.max(0, 1 - (beside / wide) * (beside / wide)));
    bars.push([[beside, 0], [beside, top], 0.07]);
  }
  for (const above of [0.95, 1.9]) {
    const half = wide * Math.sqrt(1 - (above / tall) * (above / tall));
    bars.push([[-half, above], [half, above], 0.07]);
  }
  bars.push([[-1.9, 0.05], [1.2, 2.5], 0.13], [[1.9, 0.05], [-1.2, 2.5], 0.13]);
  for (const [from, to, thick] of bars) {
    addBar(heap, placeAt(from[0], foot + from[1], -0.06 - thick * 0.6), placeAt(to[0], foot + to[1], -0.06 - thick * 0.6), thick, KIND.hull, { tone: 0.75, moss: 0.3 });
  }
  // The room's light shows low behind the glass.
  heap.flat([placeAt(-1.5, foot + 0.1, -0.24), placeAt(1.5, foot + 0.1, -0.24), placeAt(0.7, foot + 0.55, -0.24), placeAt(-0.7, foot + 0.55, -0.24)], KIND.glow, 0.022, 0.4, 1);
  // The lamp: a short barrel on an arm, bright at its end.
  const lampAt = [LAMP.x, LAMP.y, LAMP.z];
  addBar(heap, placeAt(-1.7, foot + 1.2, 0), [lampAt[0], lampAt[1] - 0.1, lampAt[2]], 0.09, KIND.crate);
  const outX = Math.sin(HUT.windowTurn);
  const outZ = Math.cos(HUT.windowTurn);
  addRoot(heap, [[lampAt[0] - outX * 0.55, lampAt[1], lampAt[2] - outZ * 0.55, 0.26], [lampAt[0], lampAt[1], lampAt[2], 0.31], [lampAt[0] + outX * 0.16, lampAt[1], lampAt[2] + outZ * 0.16, 0.33]], { steps: 4, sides: 12, kind: KIND.crate, moss: 0.2 });
  addRoot(heap, [[lampAt[0] + outX * 0.1, lampAt[1], lampAt[2] + outZ * 0.1, 0.27], [lampAt[0] + outX * 0.18, lampAt[1], lampAt[2] + outZ * 0.18, 0.22], [lampAt[0] + outX * 0.24, lampAt[1], lampAt[2] + outZ * 0.24, 0.02]], { steps: 3, sides: 12, kind: KIND.glow, moss: 1, tone: 1.9 });
}

// The crooked porch of planks with its oval door.
function addPorch(heap, random, arcSteps) {
  const placeAt = wallFrame(HUT.doorTurn, HUT.radius - 0.5);
  const deep = 2.5;
  const wide = 1.75;
  const tall = 3.7;
  const doorWide = 1.02;
  const doorTall = 1.36;
  const doorUp = 1.5;
  // A corner on the oval of the door.
  function ovalAt(share, more, before) {
    const turn = share * Math.PI * 2;
    return placeAt(Math.sin(turn) * (doorWide + more), doorUp - Math.cos(turn) * (doorTall + more), before);
  }
  // Planks of the front, cut away round the door: each is one or two pieces.
  const planks = 11;
  for (let plank = 0; plank < planks; plank += 1) {
    const from = -wide + (plank * wide * 2) / planks;
    const to = from + (wide * 2) / planks - 0.02;
    const middle = (from + to) / 2;
    const top = tall + 0.35 - Math.abs(middle) * 0.2 + (random() - 0.5) * 0.3;
    const inOval = Math.abs(middle) / (doorWide + 0.06);
    const pieces = [];
    if (inOval < 1) {
      const half = (doorTall + 0.05) * Math.sqrt(1 - inOval * inOval);
      pieces.push([-0.5, doorUp - half], [doorUp + half, top]);
    } else {
      pieces.push([-0.5, top]);
    }
    const proud = random() * 0.07;
    for (const [low, high] of pieces) {
      if (high - low < 0.04) {
        continue;
      }
      heap.box(placeAt(middle, (low + high) / 2, deep + proud), [to - from, high - low, 0.1], HUT.doorTurn, KIND.plank, { tone: 0.8 + 0.4 * random(), moss: 0.42, open: 0.75, roll: (random() - 0.5) * 0.012 });
    }
  }
  // The rim of the door, and the door itself a little way in, warm with light.
  for (let step = 0; step < arcSteps * 2; step += 1) {
    const from = step / (arcSteps * 2);
    const to = (step + 1) / (arcSteps * 2);
    heap.flat([ovalAt(from, 0.2, deep + 0.2), ovalAt(to, 0.2, deep + 0.2), ovalAt(to, 0, deep + 0.2), ovalAt(from, 0, deep + 0.2)], KIND.plank, 1.2, 0.3, 0.8, 0.6, 0.2);
    heap.flat([ovalAt(from, 0, deep + 0.2), ovalAt(to, 0, deep + 0.2), ovalAt(to, 0, deep - 0.4), ovalAt(from, 0, deep - 0.4)], KIND.plank, 1.1, 0, 0.6, 0.4, 0.6);
    heap.flat([ovalAt(to, 0.2, deep + 0.2), ovalAt(from, 0.2, deep + 0.2), ovalAt(from, 0.2, deep), ovalAt(to, 0.2, deep)], KIND.plank, 1, 0.4, 0.7, 0.6, 0.2);
  }
  const boards = 7;
  for (let board = 0; board < boards; board += 1) {
    const from = -doorWide + (board * doorWide * 2) / boards;
    const to = from + (doorWide * 2) / boards;
    const middle = (from + to) / 2;
    const half = doorTall * Math.sqrt(Math.max(0, 1 - Math.pow(middle / doorWide, 2)));
    heap.box(placeAt(middle, doorUp, deep - 0.42 + random() * 0.03), [to - from - 0.035, half * 2, 0.07], HUT.doorTurn, KIND.glow, { tone: 0.36 + 0.24 * random(), moss: 0.4 + 0.1 * random() });
  }
  for (const above of [0.85, 2.1]) {
    const half = doorWide * Math.sqrt(1 - Math.pow((above - doorUp) / doorTall, 2));
    heap.box(placeAt(0, above, deep - 0.35), [half * 2, 0.13, 0.05], HUT.doorTurn, KIND.crate, { tone: 1.3 });
  }
  // Light falls out through the gaps all round it.
  heap.box(placeAt(0, doorUp, deep - 0.5), [doorWide * 1.7, doorTall * 1.6, 0.02], HUT.doorTurn, KIND.glow, { tone: 0.6, moss: 0.8 });
  // Sides, and a roof of loose boards that sticks out.
  for (const side of [-1, 1]) {
    for (let plank = 0; plank < 6; plank += 1) {
      const before = 0.1 + plank * 0.42;
      const top = tall - 0.1 + (random() - 0.5) * 0.24;
      heap.box(placeAt(side * (wide - 0.04), top / 2 - 0.25, before), [0.1, top + 0.5, 0.4], HUT.doorTurn, KIND.plank, { tone: 0.7 + 0.4 * random(), moss: 0.5, open: 0.65 });
    }
    // A slit with light in it beside the door.
    heap.box(placeAt(side * (wide + 0.02), 1.7, 1.2), [0.06, 0.9, 0.16], HUT.doorTurn, KIND.glow, { tone: 0.8, moss: 0.5 });
  }
  for (let board = 0; board < 9; board += 1) {
    const beside = -wide - 0.35 + board * ((wide * 2 + 0.7) / 8);
    heap.box(placeAt(beside, tall + 0.42 - Math.abs(beside) * 0.21, 1.3 + random() * 0.24), [0.46, 0.09, 3.1 + random() * 0.6], HUT.doorTurn, KIND.plank, { tone: 0.75 + 0.45 * random(), moss: 0.85, tip: 0.1, roll: (random() - 0.5) * 0.1 });
  }
  // Two crooked posts, and the step.
  for (const side of [-1, 1]) {
    addBar(heap, placeAt(side * (wide + 0.16), -0.6, deep + 0.5), placeAt(side * (wide - 0.05), tall + 0.1, deep + 0.42), 0.17, KIND.plank, { moss: 0.5 });
  }
  heap.box(placeAt(0, -0.05, deep + 0.75), [3.4, 0.16, 1.5], HUT.doorTurn, KIND.plank, { moss: 0.4 });
  heap.box(placeAt(0.1, -0.24, deep + 1.75), [2.6, 0.14, 0.7], HUT.doorTurn, KIND.plank, { moss: 0.4, roll: 0.03 });
}

// Small things on the outside of the hut: the oval grille, the shelf with cables
// under the window, two ducts and an aerial.
function addFittings(heap, random) {
  const grille = wallFrame(-0.5, hutRadiusAt(4.3) + 0.05);
  for (let slat = 0; slat < 7; slat += 1) {
    const beside = -0.9 + slat * 0.3;
    heap.box(grille(beside, 4.35, 0.1), [0.09, 0.62 * Math.sqrt(1 - Math.pow(beside / 1.25, 2)), 0.12], -0.5, KIND.hull, { tone: 0.7, moss: 0.3 });
  }
  const ring = [];
  for (let step = 0; step <= 10; step += 1) {
    const turn = (step / 10) * Math.PI * 2;
    ring.push([...grille(Math.cos(turn) * 1.24, 4.35 + Math.sin(turn) * 0.42, 0.12), 0.09]);
  }
  addRoot(heap, ring, { steps: 20, sides: 5, kind: KIND.hull, moss: 0.6 });
  const shelf = wallFrame(-0.16, hutRadiusAt(3) + 0.25);
  heap.box(shelf(0, 2.96, 0.05), [4.6, 0.2, 0.7], -0.16, KIND.hull, { tone: 0.8, moss: 0.75 });
  for (let cable = 0; cable < 9; cable += 1) {
    const beside = -2 + cable * 0.5 + random() * 0.2;
    const long = 0.7 + 1.3 * random();
    addRoot(heap, [[...shelf(beside, 2.9, 0.28), 0.028], [...shelf(beside + 0.05, 2.9 - long * 0.6, 0.4), 0.026], [...shelf(beside + 0.2 * random(), 2.9 - long, 0.3), 0.012]], { steps: 4, sides: 4, moss: 0.5 });
  }
  // A square duct up the left of the porch, and a round one beside the window.
  const duct = wallFrame(0.6, hutRadiusAt(3) + 0.1);
  heap.box(duct(0, 2.4, 0), [0.6, 5, 0.6], 0.6, KIND.hull, { moss: 0.55, tone: 0.8 });
  heap.box(duct(0, 4.95, 0.1), [0.8, 0.24, 0.8], 0.6, KIND.hull, { moss: 0.8 });
  const [mastX, mastZ] = besideHut(0.9, 2.6);
  addBar(heap, [mastX, HUT.floor + 13.2, mastZ], [mastX + 0.25, HUT.floor + 18.4, mastZ], 0.07, KIND.crate);
  addBar(heap, [mastX - 0.5, HUT.floor + 17.1, mastZ], [mastX + 0.9, HUT.floor + 17.2, mastZ], 0.05, KIND.crate);
}

// The oval door as it looks from the room: boards in a frame of short planks.
function addInnerDoor(heap, random) {
  const placeAt = wallFrame(HUT.doorTurn, HUT.roomRadius - 0.72);
  const boards = 7;
  for (let board = 0; board < boards; board += 1) {
    const middle = -1.02 + ((board + 0.5) * 2.04) / boards;
    const half = 1.42 * Math.sqrt(1 - Math.pow(middle / 1.08, 2));
    heap.box(placeAt(middle, 1.5, 0.1), [0.27, half * 2, 0.08], HUT.doorTurn, KIND.plank, { tone: 1.2 + 0.5 * random() });
  }
  for (const above of [0.85, 2.15]) {
    heap.box(placeAt(0, above, 0.03), [1.8, 0.14, 0.06], HUT.doorTurn, KIND.crate, { tone: 1.5 });
  }
  const pieces = 22;
  for (let piece = 0; piece < pieces; piece += 1) {
    const turn = ((piece + 0.5) / pieces) * Math.PI * 2;
    const place = placeAt(Math.sin(turn) * 1.22, 1.5 - Math.cos(turn) * 1.56, 0.2);
    heap.box(place, [0.42, 0.34 + random() * 0.1, 0.62], HUT.doorTurn, KIND.plank, { tone: 0.9 + 0.5 * random(), roll: turn });
  }
}

// The room inside. No picture shows it, so it is kept plain: boards, a stove, a
// table, a bunk, shelves, and roots that have come through the roof.
function addRoom(heap, random, columns) {
  const radius = HUT.roomRadius;
  heap.grid(5, columns + 1, KIND.room, function roomCorner(row, column) {
    const share = row / 4;
    const turn = -(column / columns) * Math.PI * 2;
    const above = HUT.roomTop * share;
    const [pointX, pointZ] = besideHut(turn, radius * (1 - 0.2 * share * share));
    return { point: [pointX, HUT.floor + above, pointZ], across: turn * radius, along: above, tone: 0.8 + 0.3 * ((column * 0.618) % 1), moss: 0.1, open: 1 };
  }, { isRound: true });
  for (const [above, kind, side] of [[0.03, 0.55, 1], [HUT.roomTop, 0, -1]]) {
    let reach = radius;
    if (side < 0) {
      reach = radius * 0.8;
    }
    heap.grid(2, columns + 1, KIND.room, function flatCorner(row, column) {
      const turn = side * (column / columns) * Math.PI * 2;
      const [pointX, pointZ] = besideHut(turn, reach * (1 - row) + 0.01);
      return { point: [pointX, HUT.floor + above, pointZ], across: pointX, along: pointZ, tone: 0.75, moss: kind, open: 1 };
    }, { isRound: true });
  }
  // A place in the room: `turn` round it, `away` from its middle.
  function roomAt(turn, away, above) {
    const [pointX, pointZ] = besideHut(turn, away);
    return [pointX, HUT.floor + above, pointZ];
  }
  for (let beam = 0; beam < 6; beam += 1) {
    const turn = (beam / 6) * Math.PI * 2 + 0.2;
    addBar(heap, roomAt(turn, radius - 0.15, 0), roomAt(turn, radius * 0.8, HUT.roomTop), 0.24, KIND.room);
    addBar(heap, roomAt(turn, radius * 0.8, HUT.roomTop - 0.15), roomAt(turn, 0.2, HUT.roomTop - 0.15), 0.22, KIND.room);
  }
  // Table with a bench, under the hanging lamp.
  heap.box(roomAt(2.6, 0.8, 0.86), [2.1, 0.09, 1.1], 0.4, KIND.room, { moss: 0.6 });
  for (const [x, z] of [[-0.9, -0.42], [0.9, -0.42], [-0.9, 0.42], [0.9, 0.42]]) {
    const middle = roomAt(2.6, 0.8, 0.42);
    heap.box([middle[0] + x * Math.cos(0.4) + z * Math.sin(0.4), middle[1], middle[2] - x * Math.sin(0.4) + z * Math.cos(0.4)], [0.1, 0.84, 0.1], 0.4, KIND.room);
  }
  heap.box(roomAt(2.9, 2.1, 0.44), [1.8, 0.08, 0.36], 0.4, KIND.room, { moss: 0.4 });
  heap.box(roomAt(2.9, 2.1, 0.2), [1.5, 0.4, 0.2], 0.4, KIND.room);
  // The bunk, with a blanket.
  heap.box(roomAt(-1.5, 5, 0.42), [1.2, 0.5, 2.4], -1.5 + Math.PI / 2, KIND.room);
  heap.box(roomAt(-1.5, 5, 0.74), [1.1, 0.16, 2.2], -1.5 + Math.PI / 2, KIND.hull, { moss: 0.95, tone: 1.3 });
  // Shelves with jars that shine, and crates.
  for (const above of [1.2, 1.9, 2.6]) {
    heap.box(roomAt(-2.7, 5.5, above), [2.6, 0.07, 0.42], -2.7, KIND.room, { moss: 0.3 });
    for (let jar = 0; jar < 6; jar += 1) {
      const place = roomAt(-2.7 + (jar - 2.5) * 0.075, 5.45, above + 0.17);
      let kind = KIND.crate;
      if ((jar * 7 + Math.round(above * 10)) % 5 === 0) {
        kind = KIND.glow;
      }
      heap.box(place, [0.16 + random() * 0.12, 0.26, 0.18], -2.7 + random(), kind, { tone: 0.7, moss: 0.45 });
    }
  }
  heap.box(roomAt(2, 5.1, 0.42), [0.95, 0.8, 0.95], 2.2, KIND.crate, { tone: 1.6 });
  heap.box(roomAt(2.28, 5.3, 0.36), [0.7, 0.7, 0.7], 1.7, KIND.plank);
  heap.box(roomAt(2.02, 5.1, 1.1), [0.6, 0.55, 0.6], 2.5, KIND.plank, { tone: 1.2 });
  // The stove, and its pipe.
  addRoot(heap, [[...roomAt(-0.35, 5, 0.1), 0.5], [...roomAt(-0.35, 5, 0.6), 0.55], [...roomAt(-0.35, 5, 1.15), 0.42]], { steps: 4, sides: 10, kind: KIND.crate, moss: 0, tone: 1.4 });
  addRoot(heap, [[...roomAt(-0.35, 5, 1.1), 0.13], [...roomAt(-0.35, 5, 3), 0.13], [...roomAt(-0.35, 5, HUT.roomTop), 0.13]], { steps: 3, sides: 7, kind: KIND.crate, moss: 0, tone: 1.4 });
  heap.box(roomAt(-0.35, 4.47, 0.6), [0.42, 0.3, 0.08], -0.35, KIND.glow, { tone: 1.3, moss: 0.6 });
  // The lamp over the table.
  addBar(heap, roomAt(0, 0, HUT.roomTop), roomAt(0, 0.02, 3.72), 0.04, KIND.crate);
  heap.box(roomAt(0, 0, 3.62), [0.44, 0.1, 0.44], 0.4, KIND.crate, { tone: 1.4 });
  heap.box(roomAt(0, 0, 3.42), [0.24, 0.3, 0.24], 0.4, KIND.glow, { tone: 1.7, moss: 1 });
  addInnerDoor(heap, random);
  // Roots through the roof.
  for (const [turn, radiusHere] of [[0.42, 0.24], [1.75, 0.34], [3.35, 0.42], [3.7, 0.2], [-2.1, 0.3], [-0.9, 0.2]]) {
    addRoot(heap, [[...roomAt(turn, radius * 0.72, HUT.roomTop + 0.2), radiusHere], [...roomAt(turn + 0.07, radius * 0.84, 4), radiusHere * 0.9], [...roomAt(turn - 0.03, radius * 0.93, 2), radiusHere * 0.75], [...roomAt(turn + 0.05, radius * 0.9, -0.1), radiusHere * 0.7]], { steps: 9, sides: 7, moss: 0.2, tone: 1.4, seed: turn });
  }
}

// Adds the whole hut to `outside`, and its room to `inside`.
export function addHut(outside, inside, random, fine) {
  addSkin(outside, fine.skinRows, fine.skinColumns);
  addWindow(outside, fine.arcSteps);
  addPorch(outside, random, fine.arcSteps);
  addFittings(outside, random);
  addRoom(inside, random, fine.roomColumns);
  // The gate through the wall between porch and room.
  const gate = wallFrame(HUT.doorTurn, HUT.roomRadius);
  inside.box(gate(0, 1.5, -0.06), [2.2, 2.9, 0.08], HUT.doorTurn, KIND.glow, { tone: 0.12, moss: 0.4 });
  for (const side of [-1, 1]) {
    inside.box(gate(side * 1.16, 1.55, -0.12), [0.2, 3.2, 0.2], HUT.doorTurn, KIND.room);
  }
  inside.box(gate(0, 3.12, -0.12), [2.6, 0.2, 0.22], HUT.doorTurn, KIND.room);
}

/* ------------------------------------------------------------------ */
/* Round about                                                          */
/* ------------------------------------------------------------------ */

// The boxy green cabin that hangs among the trees behind the hut.
export const CABIN = { x: -25.5, y: 13.2, z: -47.5, turn: 0.46 };

function addCabin(heap) {
  const { x, y, z, turn } = CABIN;
  // A place given across, up and before the cabin's middle.
  function cabinAt(beside, above, before) {
    return [x + Math.cos(turn) * beside + Math.sin(turn) * before, y + above, z - Math.sin(turn) * beside + Math.cos(turn) * before];
  }
  heap.box(cabinAt(0, 0, 0), [7.4, 3.5, 4.6], turn, KIND.hull, { moss: 0.66, tone: 1.05 });
  heap.box(cabinAt(0, 1.9, 0), [8.1, 0.36, 5.3], turn, KIND.hull, { moss: 0.95 });
  heap.box(cabinAt(0, 2.2, 0), [6.8, 0.3, 4.1], turn, KIND.hull, { moss: 1 });
  heap.box(cabinAt(0, -1.9, 0), [8.2, 0.34, 5.8], turn, KIND.hull, { moss: 0.5, tone: 0.8 });
  for (const beside of [-2.5, 0, 2.5]) {
    heap.box(cabinAt(beside, 0.35, 2.31), [1.9, 1.35, 0.06], turn, KIND.glass);
    heap.box(cabinAt(beside, 0.35, 2.36), [0.1, 1.4, 0.08], turn, KIND.hull, { tone: 0.8 });
  }
  heap.box(cabinAt(-2.5, -0.1, 2.35), [1.7, 0.34, 0.04], turn, KIND.glow, { tone: 0.3, moss: 0.5 });
  for (const beside of [-3.6, -1.25, 1.25, 3.6]) {
    heap.box(cabinAt(beside, 0, 2.38), [0.22, 3.5, 0.22], turn, KIND.hull, { moss: 0.6 });
  }
  // Legs down to the ground, with braces.
  for (const [beside, before] of [[-3.4, 2.2], [3.4, 2.2], [-3.4, -2.2], [3.4, -2.2]]) {
    const top = cabinAt(beside, -2, before);
    const foot = cabinAt(beside * 1.25, -2, before * 1.25);
    addBar(heap, [foot[0], heightAt(foot[0], foot[2]) - 0.6, foot[2]], top, 0.42, KIND.hull, { moss: 0.6, tone: 0.8 });
  }
  addBar(heap, cabinAt(-4, -9.5, 2.6), cabinAt(3.6, -3.4, 2.3), 0.16, KIND.hull, { moss: 0.5, tone: 0.7 });
  addBar(heap, cabinAt(4, -9.5, 2.6), cabinAt(-3.6, -3.4, 2.3), 0.16, KIND.hull, { moss: 0.5, tone: 0.7 });
}

// The small mossy hull under the root tree, with a window of bars and warm light
// in it.
function addSmallHull(heap, columns) {
  const floor = 0.3;
  heap.grid(8, columns + 1, KIND.hull, function hullCorner(row, column) {
    const share = row / 7;
    const turn = (column / columns) * Math.PI * 2;
    const above = -1 + 5 * share;
    const radius = 3.7 * Math.sqrt(Math.max(0.0001, 1 - Math.pow(Math.max(0, above) / 4.02, 2.4)));
    return { point: [HULL.x + Math.sin(turn) * radius, floor + above, HULL.z + Math.cos(turn) * radius], across: turn * 3.7, along: above, tone: 0.9, moss: 0.75, open: 0.4 + 0.5 * share };
  }, { isRound: true });
  const turn = -0.62;
  // A place beside, above and before the window's wall.
  function windowAt(beside, above, before) {
    const away = 3.55 + before;
    return [HULL.x + Math.sin(turn) * away + Math.cos(turn) * beside, floor + above, HULL.z + Math.cos(turn) * away - Math.sin(turn) * beside];
  }
  heap.box(windowAt(0, 1.35, 0), [3.5, 2.3, 0.5], turn, KIND.hull, { moss: 0.5, tone: 0.8 });
  heap.box(windowAt(0, 1.3, 0.27), [2.9, 1.6, 0.04], turn, KIND.glow, { tone: 0.045, moss: 0.4 });
  for (let bar = 0; bar < 8; bar += 1) {
    addBar(heap, windowAt(-1.45 + bar * 0.415, 0.5, 0.33), windowAt(-1.45 + bar * 0.415, 2.1, 0.33), 0.07, KIND.crate);
  }
  for (const above of [0.9, 1.4, 1.9]) {
    addBar(heap, windowAt(-1.45, above, 0.34), windowAt(1.45, above, 0.34), 0.06, KIND.crate);
  }
  // The lid that has slipped off, as the picture has it.
  heap.box(windowAt(0.3, 2.75, 0.4), [4, 0.14, 1.5], turn, KIND.hull, { moss: 0.85, tip: 0.35 });
  heap.box(windowAt(-0.4, 0.12, 1.3), [4.2, 0.2, 1.3], turn, KIND.hull, { moss: 0.6, tip: -0.05, tone: 0.8 });
}

// The dark crates of the Imperium: place, turn and size.
const CRATES = [
  [-15.6, -0.5, 0.5, 1.7], [-17.4, 1.2, 0.2, 1.4], [-16.4, -0.1, 0.9, 1.1, 1.58], [-7.2, 1.6, 0.35, 1.5], [-20.2, -18.6, -0.3, 1.6], [13.6, 22.4, 0.7, 1.6], [12, 24.2, 0.3, 1.3], [-14.4, 21.5, 1.1, 1.6],
];

function addCrates(heap) {
  for (const [pointX, pointZ, turn, size, up = 0] of CRATES) {
    const foot = heightAt(pointX, pointZ) - 0.06 + up;
    const long = size * 1.3;
    const middle = [pointX, foot + size / 2, pointZ];
    heap.box(middle, [long * 0.96, size * 0.94, size * 0.94], turn, KIND.crate, { open: 0.85 });
    // Its frame stands out, and its sides have a sunk panel with ribs.
    for (const x of [-1, 1]) {
      for (const z of [-1, 1]) {
        const place = [middle[0] + (x * long * Math.cos(turn) + z * size * Math.sin(turn)) * 0.47, middle[1], middle[2] + (-x * long * Math.sin(turn) + z * size * Math.cos(turn)) * 0.47];
        heap.box(place, [0.16, size, 0.16], turn, KIND.crate, { tone: 1.7, moss: 0.2 });
      }
    }
    for (const above of [-0.47, 0.47]) {
      for (const z of [-1, 1]) {
        heap.box([middle[0] + z * size * 0.47 * Math.sin(turn), middle[1] + above * size, middle[2] + z * size * 0.47 * Math.cos(turn)], [long, 0.13, 0.13], turn, KIND.crate, { tone: 1.7, moss: 0.35 });
      }
      for (const x of [-1, 1]) {
        heap.box([middle[0] + x * long * 0.47 * Math.cos(turn), middle[1] + above * size, middle[2] - x * long * 0.47 * Math.sin(turn)], [0.13, 0.13, size], turn, KIND.crate, { tone: 1.7, moss: 0.35 });
      }
    }
    for (const x of [-0.22, 0, 0.22]) {
      for (const z of [-1, 1]) {
        heap.box([middle[0] + x * long * Math.cos(turn) + z * size * 0.475 * Math.sin(turn), middle[1], middle[2] - x * long * Math.sin(turn) + z * size * 0.475 * Math.cos(turn)], [0.12, size * 0.74, 0.05], turn, KIND.crate, { tone: 1.3 });
      }
    }
  }
}

// The walk of planks along the foot of the hut, from the porch to the west side.
function addWalk(heap, random) {
  for (let plank = 0; plank < 58; plank += 1) {
    const turn = 0.6 - plank * 0.048;
    const away = HUT.radius + 1.75 + Math.sin(plank * 0.21) * 0.35;
    const [pointX, pointZ] = besideHut(turn, away);
    heap.box([pointX, Math.max(0.42, heightAt(pointX, pointZ) + 0.14) + (random() - 0.5) * 0.05, pointZ], [0.4, 0.09, 2 + random() * 0.5], turn, KIND.plank, { tone: 0.75 + 0.5 * random(), moss: 0.35, open: 0.8, roll: (random() - 0.5) * 0.08, tip: (random() - 0.5) * 0.05 });
  }
}

// Adds everything built but the hut.
export function addOutbuildings(heap, random, fine) {
  addCabin(heap);
  addSmallHull(heap, fine.roomColumns);
  addCrates(heap);
  addWalk(heap, random);
}

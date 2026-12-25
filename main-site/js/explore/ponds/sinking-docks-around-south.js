// Explore: the open sea side of the Sinking Docks: the white dock on two pillars, the
// hose bridge that hangs from it, the little pump tower at its end, and the great pumps
// that ride on red floats.

import { hangingPath, widened } from "./midtown-around-shapes.js";
import { DOCK_DECK, HOME_DECK, PUMP_DECK, plainBox, roundedBox } from "./sinking-docks-around-plan.js";
import { BLACK_PAINT, HIGH_SIGNS, LOOKS, LOW_SIGNS, RED_PAINT, WHITE_PAINT, canister, clutter, crate, crates, house, ladder, mast, pipeRun, radome, rail, railRound, reel, ringOutline, sign, stairs, strip, terminal, tinted, truss, walkway, wallSign } from "./sinking-docks-around-kit.js";

const PILLARS = [[-14, 53], [12, 57]];
const TOWER = { x: -30, z: 146, half: 6.5 };

/* ------------------------------------------------------------------ */
/* The white dock                                                       */
/* ------------------------------------------------------------------ */

function buildPillars(rig) {
  const { yard } = rig;
  for (const [index, [x, z]] of PILLARS.entries()) {
    const tall = 47 - index * 4;
    const round = [14, 18, 22][rig.level];
    yard.turned([x, z], [[4.25, -14], [4.25, 4.6]], round, LOOKS.iron);
    yard.turned([x, z], [[4.2, 4.6], [4.2, tall], [3.9, tall + 0.7], [2.6, tall + 0.9], [0.01, tall + 1]], round, LOOKS.white);
    for (const height of [5, 13.4, 26, 34.6, tall - 1.2]) {
      yard.turned([x, z], [[4.2, height - 0.5], [4.62, height - 0.36], [4.62, height + 0.36], [4.2, height + 0.5]], round, LOOKS.dull);
    }
    // A dark collar with bolts, a hand under the top.
    yard.turned([x, z], [[4.24, tall - 5.4], [4.24, tall - 3.2]], round, LOOKS.iron);
    for (let bolt = 0; bolt < 10; bolt += 1) {
      const angle = bolt * Math.PI / 5;
      yard.box([x + Math.cos(angle) * 4.3, tall - 4.7, z + Math.sin(angle) * 4.3], 0.3, 0.8, 0.8, angle, LOOKS.steel, 0.05);
    }
    ladder(rig, x, z - 4.6, DOCK_DECK, tall + 1.4, [0, -1]);
    clutter(rig, [x - 2, z - 2, x + 2, z + 2], tall + 0.9, 5);
    mast(rig, x, z + 0.6, tall + 0.9, 7 + index * 3, 1.1, 4);
    rig.shade.push({ outline: ringOutline(x, z, 4.2, 12), top: tall });
    rig.legs.push({ x, z, radius: 4.3 });
  }
}

// The dock: a long white shell with a round back and hatches, like a boat upside down.
function buildDock(rig) {
  const { yard, cut } = rig;
  const deck = DOCK_DECK;
  const outline = roundedBox(-27, 44, 24, 66, 9, rig.level * 2 + 3);
  const rings = [[-7.4, deck - 6], [-3.6, deck - 5.6], [-1, deck - 4], [0, deck - 2], [-0.6, deck - 0.5], [-1.8, deck]];
  for (let index = 0; index < rings.length - 1; index += 1) {
    const [low, high] = [rings[index], rings[index + 1]];
    const [from, to] = [widened(outline, low[0]), widened(outline, high[0])];
    for (let corner = 0; corner < outline.length; corner += 1) {
      const next = (corner + 1) % outline.length;
      yard.face([[from[next][0], low[1], from[next][1]], [from[corner][0], low[1], from[corner][1]], [to[corner][0], high[1], to[corner][1]], [to[next][0], high[1], to[next][1]]], LOOKS.white);
    }
  }
  yard.level(widened(outline, -7.4), deck - 6, LOOKS.under, true);
  yard.level(widened(outline, -1.8), deck, tinted(LOOKS.deck, 1.24, 1.26, 1.24));
  // Seams across it, and the darker walk in its middle.
  for (let x = -20; x <= 18; x += 6.4) {
    yard.box([x, deck - 0.02, 55], 0.3, 0.1, 18, 0, LOOKS.iron);
    yard.bar([x, deck - 1.9, 65.9], [x, deck - 0.4, 65.5], 0.4, 0.2, LOOKS.steel);
    yard.bar([x, deck - 1.9, 44.1], [x, deck - 0.4, 44.5], 0.4, 0.2, LOOKS.steel);
  }
  yard.block(plainBox(-22, 58.4, 19, 63), deck, deck + 0.12, LOOKS.steel, LOOKS.floor);
  // Round hatches.
  for (const [x, z, radius] of [[-3, 50, 1.3], [5, 48.6, 0.8], [18, 49, 1.1], [-22, 49, 0.8]]) {
    yard.turned([x, z], [[radius + 0.24, deck], [radius + 0.24, deck + 0.14], [radius, deck + 0.16], [radius, deck + 0.08], [0.01, deck + 0.1]], 16, LOOKS.steel);
    yard.box([x, deck + 0.1, z], radius * 1.5, 0.1, 0.16, 0.6, LOOKS.iron);
    yard.box([x, deck + 0.1, z], radius * 1.5, 0.1, 0.16, 2.2, LOOKS.iron);
  }
  sign(rig, [-6, 65.96], [3, 65.96], deck - 3.4, deck - 2.1, HIGH_SIGNS.stormvogel, BLACK_PAINT, -0.35);
  railRound(rig, widened(outline, -1.8), deck, LOOKS.steel, (x, z) => { return (z < 48 && x > -2 && x < 12) || (z > 60 && x > -16 && x < -1); });
  // A cabin with a room in it, on the west end.
  const box = roundedBox(-24, 50.4, -18.4, 60, 0.7, rig.level + 1);
  house(rig, box, deck, deck + 4.4, 0.3, LOOKS.dull, {
    holes: [{ side: "e", from: 54, to: 56, bottom: deck, top: deck + 2.8 }, { side: "w", from: 52, to: 58.4, bottom: deck + 1.4, top: deck + 3.2 }],
    thick: 0.3, floor: LOOKS.floor, rim: LOOKS.steel,
  });
  strip(rig, [-21.2, deck + 3.9, 52.6], [-21.2, deck + 3.9, 57.8], LOOKS.lamp, 5);
  terminal(rig, -22.9, deck, 55.4, 0, 0.9);
  terminal(rig, -22.9, deck, 53.4, 0, 0.9);
  crate(rig, -20, deck, 58.6, 1.4, 1.1, 1, 0.2);
  clutter(rig, [-23, 52, -19.6, 58.6], deck + 4.4, 5);
  crates(rig, 1, deck, 53.4, 4, 2.4);
  crates(rig, 19, deck, 59, 5, 2.4);
  reel(rig, -9.4, deck, 47.6, 1.1, 0.9);
  canister(rig, 4.8, deck, 63.6, 0.5, 2.2, 0.2, LOOKS.yellow);
  // What it hangs on: collars round the pillars with thick arms.
  for (const [x, z] of PILLARS) {
    yard.turned([x, z], [[5, deck - 5.9], [5.2, deck - 5.4], [5.2, deck + 1], [4.3, deck + 1.8]], 20, LOOKS.dull);
    for (const side of [-1, 1]) {
      yard.bar([x + side * 4, deck - 11.5, z], [x + side * 8.6, deck - 5.4, z], 1, 1, LOOKS.iron, 0.1);
    }
  }
  truss(rig, [PILLARS[0][0] + 4, deck - 7.6, 54], [PILLARS[1][0] - 4, deck - 7.6, 56], 2.6, LOOKS.steel, 2.6);
  // Under it: a mesh gallery with lamps.
  walkway(rig, [-9.4, deck - 10.4, 54], [7.4, deck - 10.4, 56], 2.4, true);
  for (const x of [-6, 4]) {
    strip(rig, [x - 2, deck - 6.4, 51], [x + 2, deck - 6.4, 51], LOOKS.lamp, 7);
  }
  stairs(rig, [7, deck - 10.4, 58.4], [15.4, deck - 6.4, 64], 1.4);
  pipeRun(rig, [[-18, deck - 6.6, 48.4], [16, deck - 6.6, 48.4]], 0.5, LOOKS.rust);
  pipeRun(rig, [[-16, deck - 6.6, 62], [10, deck - 6.6, 62]], 0.34, LOOKS.steel);

  // The mesh bridge from the Stormvogel's stairs' head, one plate of it hanging loose.
  const [from, to] = [[7, HOME_DECK, 33.6], [5, deck + 0.15, 45.8]];
  walkway(rig, from, to, 3.2, true);
  cut.face([[8.8, 21.2, 38], [11.2, 19.4, 38.6], [11, 19.2, 41.6], [8.6, 21, 41]], LOOKS.grip);
  for (const side of [-2, 2]) {
    yard.pipe(hangingPath([7 + side, HOME_DECK - 1, 31], [5 + side, deck - 1.6, 45], 1.6, 8), 0.16, 6, LOOKS.iron);
  }
}

/* ------------------------------------------------------------------ */
/* The hose bridge                                                      */
/* ------------------------------------------------------------------ */

function buildHoseBridge(rig) {
  const { yard, cut } = rig;
  const from = [-8.4, DOCK_DECK - 0.4, 65.4];
  const to = [TOWER.x + 1.4, PUMP_DECK - 0.4, TOWER.z - TOWER.half - 1.2];
  const pieces = [18, 22, 26][rig.level];
  const middle = hangingPath(from, to, 5.6, pieces);
  const long = Math.hypot(to[0] - from[0], to[2] - from[2]);
  const side = [-(to[2] - from[2]) / long, (to[0] - from[0]) / long];
  // The line that runs beside the middle, `out` metres across and `up` over it.
  function beside(out, up) {
    return middle.map((place) => { return [place[0] + side[0] * out, place[1] + up, place[2] + side[1] * out]; });
  }
  const sides = [7, 10, 14][rig.level];
  const hose = tinted(LOOKS.cream, 1.04, 1.04, 1.02);
  for (const out of [-2.3, 2.3]) {
    yard.pipe(beside(out, -0.2), 0.84, sides, hose);
    // The dark cuffs it is held by, and a black pipe beside it.
    const line = beside(out, -0.2);
    for (let index = 1; index < pieces; index += 1) {
      const [place, next] = [line[index], line[index + 1]];
      const share = 0.55 / Math.hypot(next[0] - place[0], next[1] - place[1], next[2] - place[2]);
      const end = [0, 1, 2].map((axis) => { return place[axis] + (next[axis] - place[axis]) * share; });
      yard.pipe([place, end], 0.96, sides, LOOKS.iron, true);
    }
    yard.pipe(beside(out * 1.44, -0.5), 0.2, 6, LOOKS.iron);
  }
  // The walk between them: mesh with plates here and there.
  for (let index = 0; index < pieces; index += 1) {
    const [here, next] = [middle[index], middle[index + 1]];
    const places = [];
    for (const [end, out] of [[here, -1.6], [here, 1.6], [next, 1.6], [next, -1.6]]) {
      places.push([end[0] + side[0] * out, end[1] + 0.42, end[2] + side[1] * out]);
    }
    if (index % 5 === 3) {
      yard.face(places, LOOKS.floor);
      // The underside is a hand lower: both are drawn from both sides.
      yard.face(places.map(([x, y, z]) => { return [x, y - 0.06, z]; }).reverse(), LOOKS.iron);
    } else {
      cut.face(places, LOOKS.grip);
    }
    yard.bar([here[0] + side[0] * -1.9, here[1] + 0.26, here[2] + side[1] * -1.9], [here[0] + side[0] * 1.9, here[1] + 0.26, here[2] + side[1] * 1.9], 0.3, 0.24, LOOKS.steel, 0.04);
  }
  // Two white lines hang above it, and arms hold the walk to them.
  const start = [[-1.6, 27, 60], [-15.6, 27, 60]];
  const lines = [-1, 1].map((way, index) => {
    const end = [TOWER.x - side[0] * way * -6 * 1.05, 25.4, TOWER.z - TOWER.half];
    const line = hangingPath(start[index], [end[0], end[1], end[2]], 4.6, pieces);
    yard.pipe(line, 0.24, 7, hose);
    return line;
  });
  for (const x of [-1.6, -15.6]) {
    yard.bar([x, DOCK_DECK, 60], [x, 27.4, 60], 0.5, 0.5, LOOKS.steel, 0.06);
    yard.bar([x, 24, 60], [x, DOCK_DECK, 57], 0.3, 0.3, LOOKS.steel, 0.04);
  }
  for (let index = 3; index < pieces - 1; index += 4) {
    const here = middle[index];
    lines.forEach((line, which) => {
      let way = -1;
      if (which === 1) {
        way = 1;
      }
      const hold = [here[0] + side[0] * 2.5 * way, here[1] + 0.7, here[2] + side[1] * 2.5 * way];
      const top = line[index];
      // The bent plate at the walk's edge.
      const along = [(to[0] - from[0]) / long, (to[2] - from[2]) / long];
      const plate = [];
      for (const [run, up, out] of [[-1.5, 0.3, 1.5], [1.5, 0.3, 1.5], [1.2, 1.9, 2.3], [-1.2, 1.9, 2.3]]) {
        plate.push([here[0] + along[0] * run + side[0] * out * way, here[1] + up, here[2] + along[1] * run + side[1] * out * way]);
      }
      yard.face(plate, LOOKS.dull);
      const elbow = [0, 1, 2].map((axis) => { return hold[axis] + (top[axis] - hold[axis]) * 0.3; });
      yard.pipe([hold, elbow], 0.34, 8, LOOKS.steel, true);
      yard.pipe([elbow, top], 0.2, 7, LOOKS.dull, true);
      yard.box([hold[0], hold[1] - 0.4, hold[2]], 0.9, 0.8, 0.7, 0.4, LOOKS.iron, 0.08);
    });
  }
  // Loose black cables that droop from one of the lines.
  for (const index of [6, 9, 15]) {
    const top = lines[1][index];
    yard.pipe(hangingPath(top, lines[1][index + 2], 3.4, 7), 0.07, 5, LOOKS.iron);
  }
}

/* ------------------------------------------------------------------ */
/* Pump towers                                                          */
/* ------------------------------------------------------------------ */

// One tower: a square red column out of the sea, a white house with a room, dark broken
// platforms round its roof. `size` makes the second one smaller.
function buildPumpTower(rig, x, z, size, number) {
  const { yard, random } = rig;
  const deck = PUMP_DECK;
  const half = TOWER.half * size;
  const column = roundedBox(x - half * 0.6, z - half * 0.6, x + half * 0.6, z + half * 0.6, 0.6, 1);
  yard.sides(column, 4.6, deck - 5, LOOKS.redSteel);
  yard.sides(widened(column, 0.03), -14, 4.6, LOOKS.iron);
  rig.legs.push({ x, z, radius: half * 0.72 });
  // The checker marks by which one reads how high the sea stands.
  const face = half * 0.6 + 0.02;
  sign(rig, [x - 0.8, z - face], [x - 2.4, z - face], 2, 11, LOW_SIGNS.checker, WHITE_PAINT);
  sign(rig, [x + face, z + 2.2], [x + face, z + 0.6], 2, 11, LOW_SIGNS.checker, WHITE_PAINT);
  // The skirt under the deck.
  const box = roundedBox(x - half, z - half, x + half, z + half, 0.8, rig.level + 1);
  const skirt = widened(box, -0.8);
  yard.sides(skirt, deck - 5.4, deck - 0.5, LOOKS.white);
  yard.level(skirt, deck - 5.4, LOOKS.under, true);
  const floor = widened(box, 2.1);
  yard.block(floor, deck - 0.5, deck, LOOKS.iron, LOOKS.floor, true);
  railRound(rig, floor, deck, LOOKS.steel, (railX, railZ) => { return railZ < z - half && Math.abs(railX - x) < 4; });
  for (let turn = 0; turn < 8; turn += 1) {
    const angle = turn * Math.PI / 4 + 0.39;
    yard.bar([x + Math.cos(angle) * half * 0.96, deck - 4, z + Math.sin(angle) * half * 0.96], [x + Math.cos(angle) * (half + 1.8), deck - 0.6, z + Math.sin(angle) * (half + 1.8)], 0.3, 0.3, LOOKS.steel, 0.04);
  }
  const top = deck + 11 * size;
  house(rig, box, deck, top, 0.25, LOOKS.white, {
    holes: [
      { side: "n", from: x - 1.7, to: x + 1.7, bottom: deck, top: deck + 3.6 }, { side: "s", from: x - 1.2, to: x + 1.2, bottom: deck, top: deck + 3 },
      { side: "w", from: z - 3 * size, to: z + 3 * size, bottom: deck + 5.4 * size, top: deck + 7.4 * size }, { side: "e", from: z - 2, to: z + 2, bottom: deck + 1.3, top: deck + 3 },
    ],
    thick: 0.4, floor: LOOKS.floor, rim: LOOKS.dark,
  });
  // The lit pane over the door, with the number.
  yard.box([x, deck + 5.2 * size, z - half + 0.02], 3.2, 2.6 * size, 0.2, 0, tinted(LOOKS.lamp, 0.9, 1, 0.92));
  sign(rig, [x + 1.3, z - half - 0.1], [x - 1.3, z - half - 0.1], deck + 5.4 * size, deck + 7.4 * size, number, RED_PAINT);
  for (const side of [-0.55, 0.55]) {
    yard.bar([x + side, deck + 5.2 * size, z - half - 0.12], [x + side, deck + 7.8 * size, z - half - 0.12], 0.16, 0.1, LOOKS.iron);
  }
  wallSign(rig, { side: "s", at: z + half, foot: deck, top, lean: 0.25 }, x + 1.8, x + 4.8 * size, deck + 5, deck + 8.4 * size, number, RED_PAINT);
  // The room: an upper gallery, screens, crates.
  yard.block([[x - half + 0.5, z + 1], [x + half - 0.5, z + 1], [x + half - 0.5, z + half - 0.5], [x - half + 0.5, z + half - 0.5]], deck + 5 * size - 0.2, deck + 5 * size, LOOKS.floor, LOOKS.floor, true);
  rail(rig, [[x - half + 0.6, deck + 5 * size, z + 1.1], [x + half - 2, deck + 5 * size, z + 1.1]]);
  stairs(rig, [x + half - 1.4, deck, z - half + 1.4], [x + half - 1.4, deck + 5 * size, z + 1], 1.2);
  terminal(rig, x - half + 1.4, deck, z - 1.6, 0, 1);
  terminal(rig, x - half + 1.4, deck, z + 0.2, 0, 1);
  crates(rig, x - 1, deck, z + 3, 4, 1.8);
  strip(rig, [x - 3, top - 0.8, z], [x + 3, top - 0.8, z], LOOKS.lamp, half * 1.3);
  // Dark platforms round the roof, some plates of them gone or bent.
  const wide = half + 3.4;
  for (let turn = 0; turn < 4; turn += 1) {
    const angle = turn * Math.PI / 2;
    const [forward, across] = [[Math.cos(angle), Math.sin(angle)], [-Math.sin(angle), Math.cos(angle)]];
    for (let part = -2; part <= 2; part += 1) {
      if (random() < 0.16) {
        continue;
      }
      const droop = random() * random() * 1.3;
      // The place of one of the plate's corners.
      const at = (out, along, low) => {
        return [x + forward[0] * out + across[0] * along * wide / 2.5, top + 0.9 - low, z + forward[1] * out + across[1] * along * wide / 2.5];
      };
      const reach = wide + random() * 1.2;
      const plate = [at(half - 0.4, part + 0.48, 0), at(half - 0.4, part - 0.48, 0), at(reach, part - 0.48, droop), at(reach, part + 0.48, droop * 0.8)];
      yard.face(plate.map(([cornerX, y, cornerZ]) => { return [cornerX, y - 0.06, cornerZ]; }).reverse(), LOOKS.dark);
      yard.face(plate, LOOKS.iron);
      yard.bar(plate[1], plate[2], 0.24, 0.4, LOOKS.iron, 0.04);
      yard.bar(plate[2], plate[3], 0.2, 0.34, LOOKS.iron, 0.04);
    }
  }
  yard.block(widened(box, -1.6), top, top + 1.5, LOOKS.dark, LOOKS.dull);
  radome(rig, x - half * 0.34, top + 1.5, z, 1.7 * size);
  radome(rig, x + half * 0.34, top + 1.5, z + 0.8, 1.7 * size);
  mast(rig, x + half * 0.7, z - half * 0.5, top + 0.9, 7 * size, 0.9, 3);
  yard.bar([x - half * 0.8, top + 1, z + half * 0.5], [x - half * 0.8, top + 9, z + half * 0.5], 0.12, 0.12, LOOKS.steel);
  clutter(rig, [x - half * 0.7, z - half * 0.7, x + half * 0.7, z + half * 0.7], top + 1.5, 6);
  ladder(rig, x + half + 0.4, z - half * 0.5, deck, top + 1.6, [1, 0]);
  rig.lamps.push({ at: [x, deck + 9 * size, z - half - 0.6], colour: "#f4ffe4", size: 1.6, blink: 0 });
}

/* ------------------------------------------------------------------ */
/* Pumps                                                                */
/* ------------------------------------------------------------------ */

// One pump: a white pylon that leans back, a rocker of dark plates on it, and pistons
// that stand on red floats. `turn` is the way it leans, `arms` how many pistons it has.
function buildPump(rig, x, z, turn, arms, tall = 46) {
  const { yard } = rig;
  const forward = [Math.cos(turn), Math.sin(turn)];
  const across = [-forward[1], forward[0]];
  // The place `out` metres the way it leans, `beside` across and `up` high.
  function at(out, beside, up) {
    return [x + forward[0] * out + across[0] * beside, up, z + forward[1] * out + across[1] * beside];
  }
  const slope = 0.2;
  const seam = 7;
  // The pylon, in lengths with a gap between them.
  for (let part = 0; part < 6; part += 1) {
    const [low, high] = [-12 + part * (tall + 12) / 6, -12 + (part + 1) * (tall + 12) / 6 - 0.18];
    let look = LOOKS.white;
    if (high < seam) {
      look = LOOKS.iron;
    }
    yard.bar(at(slope * low, 0, low), at(slope * high, 0, high), 6 - part * 0.24, 3.4 - part * 0.16, look, 0.4);
  }
  for (const side of [-1, 1]) {
    yard.bar(at(slope * 8 - 1.7, side * 1.9, 8), at(slope * tall - 1.4, side * 1.9, tall - 1), 0.4, 0.4, LOOKS.iron, 0.06);
  }
  const hinge = 25;
  const middle = slope * hinge;
  for (const side of [-1, 1]) {
    const near = side * 3.4;
    // The dark plates on both of its flanks: a heavy triangle with round hinges.
    const shape = [[middle - 4.4, hinge - 3], [middle + 4.4, hinge - 3.4], [middle + 6.4, hinge], [middle + 2.6, hinge + 3.6], [middle - 3, hinge + 3.2], [middle - 6.4, hinge]];
    const front = shape.map((spot) => { return at(spot[0], near + side * 0.45, spot[1]); });
    const back = shape.map((spot) => { return at(spot[0], near - side * 0.45, spot[1]); });
    if (side < 0) {
      yard.face(front, LOOKS.iron);
      yard.face(back.slice().reverse(), LOOKS.iron);
    } else {
      yard.face(front.slice().reverse(), LOOKS.iron);
      yard.face(back, LOOKS.iron);
    }
    shape.forEach((spot, index) => {
      const next = (index + 1) % shape.length;
      yard.bar(at(spot[0], near, spot[1]), at(shape[next][0], near, shape[next][1]), 1, 0.4, LOOKS.steel, 0.05);
    });
    for (const [out, up, radius] of [[middle, hinge, 1.5], [middle - 5, hinge, 0.8], [middle + 5, hinge - 0.4, 0.8], [middle + 1.6, hinge + 2.6, 0.7]]) {
      yard.pipe([at(out, near - side * 0.6, up), at(out, near + side * 0.75, up)], radius, [8, 10, 12][rig.level], LOOKS.steel, true);
    }
  }
  for (let arm = 0; arm < arms; arm += 1) {
    let way = -1;
    if (arm === 1) {
      way = 1;
    }
    const reach = middle + way * 12;
    for (const side of [-1, 1]) {
      // A bent arm of two bars from the plates out to the piston's head.
      yard.bar(at(middle + way * 5, side * 3.2, hinge), at(reach - way * 1.4, side * 2.2, hinge + 6.2), 0.6, 1.1, LOOKS.iron, 0.1);
      yard.bar(at(reach - way * 1.4, side * 2.2, hinge + 6.2), at(reach, side * 1.2, hinge + 0.4), 0.6, 1.1, LOOKS.iron, 0.1);
      yard.bar(at(middle + way * 5.4, side * 3, hinge - 1.4), at(reach, side * 1.4, hinge + 0.2), 0.4, 0.7, LOOKS.steel, 0.06);
      yard.pipe([at(reach - way * 1.4, side * 1.7, hinge + 6.2), at(reach - way * 1.4, side * 2.7, hinge + 6.2)], 0.8, 10, LOOKS.steel, true);
    }
    yard.pipe([at(reach, -1.8, hinge + 0.3), at(reach, 1.8, hinge + 0.3)], 0.9, 12, LOOKS.steel, true);
    const [floatX, , floatZ] = at(reach, 0, 0);
    const round = [8, 10, 12][rig.level];
    yard.turned([floatX, floatZ], [[1.9, 15], [2.1, 15.4], [2.1, 24.4], [1.5, 25.2]], round, tinted(LOOKS.redSteel, 0.62, 0.7, 0.7));
    yard.level(ringOutline(floatX, floatZ, 1.9, 12), 15, LOOKS.iron, true);
    yard.turned([floatX, floatZ], [[0.95, 5], [0.95, 15.2]], round, LOOKS.dark);
    yard.turned([floatX, floatZ], [[0.96, 11.4], [1.2, 11.5], [1.2, 12], [0.96, 12.1]], round, LOOKS.steel);
    // The float: a red drum with a dome of ribs on top.
    yard.turned([floatX, floatZ], [[2, -5], [4.6, -4.2], [5.2, -3], [5.2, 1.9], [4.5, 3], [1.9, 3.9], [1.5, 5.4], [0.96, 5.8]], round + 6, LOOKS.redSteel);
    for (let rib = 0; rib < 9; rib += 1) {
      const angle = rib * 0.698;
      yard.bar([floatX + Math.cos(angle) * 4.6, 3.1, floatZ + Math.sin(angle) * 4.6], [floatX + Math.cos(angle) * 1.8, 4.1, floatZ + Math.sin(angle) * 1.8], 0.3, 0.3, LOOKS.steel, 0.04);
      yard.bar([floatX + Math.cos(angle) * 5.2, -2.6, floatZ + Math.sin(angle) * 5.2], [floatX + Math.cos(angle) * 5.2, 1.8, floatZ + Math.sin(angle) * 5.2], 0.3, 0.2, LOOKS.iron);
    }
    rig.legs.push({ x: floatX, z: floatZ, radius: 5 });
  }
  rig.shade.push({ outline: roundedBox(x - 3, z - 3, x + 3, z + 3, 1, 1), top: tall * 0.6 });
  rig.legs.push({ x: x + forward[0] * slope * -1, z: z + forward[1] * slope * -1, radius: 2.6 });
  rig.lamps.push({ at: at(slope * tall, 0, tall + 0.6), colour: "#ff3a20", size: 0.8, blink: 1.7 });
}

export async function buildSouth(rig, breathe) {
  const { yard } = rig;
  yard.shiftBy(0.33);
  buildPillars(rig);
  buildDock(rig);
  await breathe();
  buildHoseBridge(rig);
  await breathe();
  yard.shiftBy(0.58);
  buildPumpTower(rig, TOWER.x, TOWER.z, 1, LOW_SIGNS.two);
  yard.shiftBy(0.12);
  buildPumpTower(rig, -78, 186, 0.8, LOW_SIGNS.three);
  // Mesh and pipes from one tower to the next.
  const line = hangingPath([-37, PUMP_DECK, 151], [-72, PUMP_DECK, 181], 3, 10);
  for (let index = 0; index < line.length - 1; index += 1) {
    if (index === 5) {
      continue;
    }
    walkway(rig, line[index], line[index + 1], 2, false);
  }
  yard.pipe(line.map((place) => { return [place[0] + 1.6, place[1] - 0.6, place[2] + 1.6]; }), 0.5, 10, LOOKS.cream);
  await breathe();
  yard.shiftBy(0.91);
  // They stand in two rows out to sea and lean away from the tower.
  buildPump(rig, -66, 134, Math.PI, 2);
  buildPump(rig, 6, 142, 0, 2);
  if (rig.level > 0) {
    buildPump(rig, -112, 172, 2.8, 2, 44);
  }
  await breathe();
  buildPump(rig, -34, 196, 0.3, 2, 48);
  if (rig.level > 0) {
    buildPump(rig, 42, 176, 0.2, 2, 44);
    buildPump(rig, 74, 130, -0.2, 1, 46);
  }
  if (rig.level > 1) {
    buildPump(rig, -150, 140, 3, 1, 46);
  }
  yard.shiftBy(0);
  await breathe();
}

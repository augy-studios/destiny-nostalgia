// Explore: what people have left standing about in the Tower of the first Destiny:
// barrels, cables, consoles, work lamps and crates, on the plaza, in the Hall and in
// the Hangar.
import { LEVELS, PIT } from "./tower-one-plan.js";
import { PAINTS, crate, look, rack, signAt, slab, tube } from "./tower-one-parts.js";
import { add, chanceAt } from "./spacewalk-welder.js";

const RUST = [0.46, 0.25, 0.17];
const BLUE = [0.2, 0.25, 0.38];
const OLIVE = [0.3, 0.32, 0.24];

// A barrel with rolled edges.
function barrel(w, [x, y, z], colour, open) {
  const paint = look("steel", colour, open);
  let rings = [[0, 0.3], [0.88, 0.3], [0.88, 0.02]];
  if (w.detail > 0) {
    rings = [[0, 0.31], [0.05, 0.29], [0.28, 0.29], [0.31, 0.32], [0.34, 0.29], [0.57, 0.29], [0.6, 0.32], [0.63, 0.29], [0.84, 0.29], [0.88, 0.31], [0.88, 0.26], [0.84, 0.02]];
  }
  w.turned([x, y, z], [0, 1, 0], rings, [7, 10, 14][w.detail], paint);
}

// A cable that somebody has laid over the floor in loose bends, from place to place.
function cable(w, from, to, seed, colour, open) {
  const steps = [4, 8, 12][w.detail];
  const way = add(to, from, -1);
  const size = Math.max(Math.hypot(way[0], way[2]), 0.01);
  const side = [-way[2] / size, 0, way[0] / size];
  const places = [];
  for (let step = 0; step <= steps; step += 1) {
    const share = step / steps;
    const swing = (chanceAt(step, seed, 700) - 0.5) * 1.1 * Math.sin(share * Math.PI);
    places.push(add(add(from, way, share), side, swing));
  }
  w.pipe(places, 0.035, look("steel", colour, open), 4);
}

// A console with a slanted top and a bright picture on it. `way` is where it looks.
function desk(w, [x, y, z], way, name, open) {
  const angle = Math.atan2(way[0], way[1]);
  const dark = PAINTS.dark(open);
  w.within([x, y, z], [Math.cos(angle), 0, -Math.sin(angle)], [0, 1, 0], [Math.sin(angle), 0, Math.cos(angle)], () => {
    w.box([0, 0.42, -0.05], [0.9, 0.84, 0.5], dark, "bottom");
    w.quad([-0.5, 0.86, 0.34], [0.5, 0.86, 0.34], [0.5, 1.14, -0.3], [-0.5, 1.14, -0.3], PAINTS.grey(open));
    w.quad([0.5, 0.82, 0.34], [-0.5, 0.82, 0.34], [-0.5, 1.1, -0.3], [0.5, 1.1, -0.3], dark);
    w.bar([-0.4, 1.1, -0.28], [-0.4, 1.75, -0.32], 0.05, 0.05, dark);
    w.bar([0.4, 1.1, -0.28], [0.4, 1.75, -0.32], 0.05, 0.05, dark);
    signAt(w, [0, 1.52, -0.3], [0.0001, 1], 0.84, 0.5, name, [0.3, 0.4, 0.5], open);
  });
}

// A work lamp on three legs. Gives its shine for the flares.
function workLamp(w, [x, y, z], [towardsX, towardsZ], colour, open) {
  const black = PAINTS.black(open);
  const top = [x, y + 1.7, z];
  for (let leg = 0; leg < 3; leg += 1) {
    const angle = (leg / 3) * Math.PI * 2 + 0.4;
    w.bar([x + Math.cos(angle) * 0.5, y, z + Math.sin(angle) * 0.5], top, 0.045, 0.045, black);
  }
  const size = Math.max(Math.hypot(towardsX, towardsZ), 0.01);
  const way = [towardsX / size, -0.16, towardsZ / size];
  w.turned(top, way, [[-0.12, 0.02], [-0.12, 0.13], [0.1, 0.2], [0.14, 0.2]], 8, black);
  const front = add(top, way, 0.12);
  w.turned(front, way, [[0, 0.17], [0.01, 0.02]], 8, look("lamp", colour, 0.9));
  return [...add(top, way, 0.2), 1.6, ...colour, 0.36];
}

// Things in a loose group: rows [kind, x, z, size or colour, turn].
function group(w, y, rows, open) {
  for (const [kind, x, z, how, turn = 0] of rows) {
    if (kind === "barrel") {
      barrel(w, [x, y, z], how, open);
    } else if (kind === "wood") {
      crate(w, [x, y, z], [how * 1.4, how, how], PAINTS.wood(open), turn);
    } else {
      crate(w, [x, y, z], [how * 1.5, how * 0.9, how], look("steel", { grey: [0.44, 0.45, 0.5], blue: BLUE, rust: RUST }[kind], open), turn);
    }
  }
}

// The plaza: goods beside the stalls, and hatches with a red frame in its floor.
export function buildPlazaClutter(w) {
  const flares = [];
  group(w, 0, [
    ["grey", 7.6, -10.4, 1, 0.3], ["wood", 9.2, -11.2, 0.8, -0.4], ["barrel", 8.1, -11.9, RUST], ["barrel", 6.7, -11.6, BLUE],
    ["wood", 30.4, -9.4, 0.7, 0.5], ["barrel", 30.9, -10.6, OLIVE], ["barrel", 30.4, -11.3, RUST],
    ["grey", -30.6, -17.6, 1.1, 0.7], ["barrel", -29, -18.6, BLUE], ["barrel", -29.8, -19.2, OLIVE], ["wood", -36.6, -8.4, 1, 1.3], ["grey", -37.6, -6, 0.9, 1.5],
    ["grey", -33.6, 12.4, 1, 0.2], ["barrel", -35, 12.8, RUST], ["grey", 31.4, 13.8, 1, -0.3], ["barrel", 32.9, 13.2, OLIVE],
  ], 1);
  crate(w, [-30.4, 0.98, -17.6], [0.9, 0.6, 0.8], PAINTS.wood(), 0.2);
  desk(w, [18.9, 0, -12.8], [0.3, 1], "screen", 1);
  desk(w, [-31.4, 0, -13.4], [1, 0.5], "hologram", 1);
  flares.push(workLamp(w, [21.6, 0, -13], [0.4, 1], [1, 0.86, 0.62], 1));
  flares.push(workLamp(w, [31.4, 0, -8.7], [-0.5, 1], [1, 0.72, 0.46], 1));
  cable(w, [21.6, 0.03, -13], [27.4, 0.03, -14.6], 1, [0.13, 0.13, 0.15], 1);
  cable(w, [18.9, 0.03, -13.2], [15.6, 0.03, -9.6], 2, [0.13, 0.13, 0.15], 1);
  cable(w, [-31.4, 0.03, -13.6], [-24.6, 0.03, -20], 3, [0.13, 0.13, 0.15], 1);
  // The hatches: a worn red frame round a dark plate with a round sign.
  for (const [x, z] of [[4.9, 2.6], [15.8, -12.2], [25.6, -3], [-24.8, -8.4]]) {
    slab(w, x - 1.3, x + 1.3, z - 1.3, z + 1.3, 0.012, look("steel", [0.46, 0.2, 0.15]));
    slab(w, x - 1.1, x + 1.1, z - 1.1, z + 1.1, 0.02, look("steel", [0.27, 0.19, 0.18]));
    for (const [fromX, fromZ, toX, toZ] of [[-0.5, -0.3, 0.5, -0.3], [-0.5, 0, 0.5, 0], [-0.5, 0.3, 0.5, 0.3]]) {
      w.bar([x + fromX, 0.03, z + fromZ], [x + toX, 0.03, z + toZ], 0.09, 0.02, look("steel", [0.56, 0.45, 0.42]));
    }
  }
  return flares;
}

// The Hall: more desks, cables and crates along its walls.
export function buildHallClutter(w) {
  const flares = [];
  const y = LEVELS.gallery;
  const open = 0.1;
  for (const edge of [-1, 1]) {
    group(w, y, [["barrel", edge * 9.4, -50.4, RUST], ["barrel", edge * 10.1, -49.8, BLUE], ["rust", edge * 9.2, -61, 0.7, 0.4], ["grey", edge * 9.3, -73.4, 0.7, -0.3], ["wood", edge * 9.2, -85.6, 0.8, 0.3]], open);
    desk(w, [edge * 8.6, y, -56.6], [-edge, 0.0001], ["hologram", "screen"][(edge + 1) / 2], open);
    flares.push([edge * 8.4, y + 1.5, -56.6, 1.2, 0.5, 0.7, 1, 0.2]);
    cable(w, [edge * 8.8, y + 0.03, -56.8], [edge * 10.4, y + 0.03, -69], 5 + edge, [0.1, 0.1, 0.12], open);
    cable(w, [edge * 9.8, y + 0.03, -70], [edge * 9, y + 0.03, -86], 8 + edge, [0.2, 0.08, 0.07], open);
  }
  return flares;
}

// The Hangar: fuel, tools and cables round the pit.
export function buildHangarClutter(w) {
  const flares = [];
  const y = LEVELS.hangar;
  const open = 0.16;
  const purple = [0.24, 0.22, 0.32];
  group(w, y, [
    ["barrel", 63.2, -27.6, purple], ["barrel", 63.9, -28.2, RUST], ["barrel", 63.1, -28.6, purple], ["grey", 62.8, -24.6, 0.9, 1.4], ["blue", 64.8, -40.6, 1, 0.3],
    ["barrel", 70, -57.6, RUST], ["barrel", 69.4, -58.3, purple], ["grey", 88.4, -62.4, 0.9, 0.2], ["barrel", 90.4, -62.6, purple], ["blue", 107.6, -57.4, 1.1, 1.5],
    ["barrel", 107, -24, purple], ["barrel", 107.8, -23.6, RUST], ["grey", 109.4, -20.8, 1, 0.6], ["rust", 76.4, -21.8, 0.7, 0.2], ["barrel", 78.2, -21.4, purple],
  ], open);
  desk(w, [70.2, y, -35.6], [-1, 0.0001], "hologram", open);
  desk(w, [70.2, y, -49], [-1, 0.0001], "screen", open);
  desk(w, [90.8, y, -22.6], [0.0001, 1], "hologram", open);
  flares.push([69.8, y + 1.5, -35.6, 1.3, 0.3, 0.6, 1, 0.3], [69.8, y + 1.5, -49, 1.2, 1, 0.6, 0.3, 0.2]);
  flares.push(workLamp(w, [67.4, y, -58.6], [0.5, -1], [0.8, 0.84, 1], open));
  flares.push(workLamp(w, [105.8, y, -61.4], [-0.4, -1], [0.8, 0.84, 1], open));
  const black = [0.09, 0.09, 0.11];
  cable(w, [63, y + 0.03, -29], [70, y + 0.03, -36], 11, black, open);
  cable(w, [70, y + 0.03, -36], [68.4, y + 0.03, -58], 12, black, open);
  cable(w, [90.8, y + 0.03, -22.4], [106.8, y + 0.03, -23], 13, black, open);
  cable(w, [105.8, y + 0.03, -61.4], [91, y + 0.03, -63], 14, [0.3, 0.07, 0.07], open);
  // Pipes with red lamps along the pit's near edge.
  for (const x of [PIT.left + 6, PIT.left + 16, PIT.left + 26]) {
    flares.push(tube(w, [x - 0.3, y + 0.12, PIT.front + 0.5], [x + 0.3, y + 0.12, PIT.front + 0.5], [1, 0.16, 0.2], 0.7, 0.1));
  }
  return flares;
}

// What is being worked on in the Hangar: engines and a wing on stands, racks, a crane
// that spans the pit, screens and bright signs on the scaffold, and hanging cables.
export function buildWorkshop(w) {
  const flares = [];
  const y = LEVELS.hangar;
  const open = 0.14;
  const dark = look("steel", [0.2, 0.2, 0.25], open);
  const pale = look("steel", [0.58, 0.6, 0.66], open);
  const sides = [8, 12, 18][w.detail];
  // Two engines on stands, one of them open.
  for (const [x, z, turn, paint] of [[90.6, -65.6, 0.3, pale], [66.6, -49.6, 1.5, look("steel", [0.5, 0.28, 0.2], open)]]) {
    const way = [Math.cos(turn), 0, Math.sin(turn)];
    const at = [x, y + 1.35, z];
    w.turned(at, way, [[-1.7, 0.02], [-1.7, 0.5], [-1.2, 0.72], [0.4, 0.78], [0.5, 0.86], [0.9, 0.86], [1, 0.74], [1.8, 0.6], [1.8, 0.46], [1.3, 0.3], [1.3, 0.02]], sides, paint);
    for (const far of [-0.9, 0.8]) {
      const foot = add(at, way, far);
      w.bar([foot[0] - 0.6 * way[2], y, foot[2] + 0.6 * way[0]], [foot[0], y + 0.8, foot[2]], 0.12, 0.12, dark);
      w.bar([foot[0] + 0.6 * way[2], y, foot[2] - 0.6 * way[0]], [foot[0], y + 0.8, foot[2]], 0.12, 0.12, dark);
    }
  }
  // A wing on trestles, and a tail fin that leans on the wall.
  w.skin([[76.4, 0.9, 0.18], [79.4, 0.6, 0.12], [82.4, 0.26, 0.05]].map(([x, half, thick]) => {
    return [[x, y + 1.1, -21.6 - half], [x, y + 1.1 + thick, -21.6], [x, y + 1.1, -21.6 + half], [x, y + 1.1 - thick, -21.6]];
  }), look("steel", [0.6, 0.6, 0.66], open), { isRound: true });
  for (const x of [77.2, 81]) {
    for (const side of [-0.5, 0.5]) {
      w.bar([x, y, -21.6 + side], [x, y + 1, -21.6], 0.09, 0.09, dark, { up: [1, 0, 0] });
    }
  }
  w.quad([61.6, y, -43.4], [62.4, y, -39.8], [61.5, y + 3.4, -40.6], [61.4, y + 3, -42], look("steel", [0.24, 0.32, 0.5], open));
  // Racks along the left wall and behind the pit.
  rack(w, [62, y, -57.4], [1, 0.0001], [3.4, 3], 31, open);
  rack(w, [95, y, -63], [0.0001, 1], [3.6, 2.6], 32, open);
  // A crane spans the pit: two rails, a trolley, a part of a hull on its chains.
  const beam = look("steel", [0.52, 0.36, 0.08], open);
  for (const z of [-46.6, -44.8]) {
    w.bar([71, 5.6, z], [105, 5.6, z], 0.3, 0.6, dark, { hasEnds: true });
  }
  for (const x of [71, 105]) {
    w.bar([x, y, -47.6], [x, 5.6, -46.6], 0.34, 0.34, dark, { up: [1, 0, 0] });
    w.bar([x, y, -43.8], [x, 5.6, -44.8], 0.34, 0.34, dark, { up: [1, 0, 0] });
  }
  w.box([87, 5.9, -45.7], [2.4, 0.8, 2.8], beam);
  for (const [x, z] of [[86, -46.6], [88, -44.8]]) {
    w.bar([x, 1.6, z], [x, 5.4, z], 0.05, 0.05, dark);
  }
  w.skin([[84, 0.5], [85.4, 1.2], [88.6, 1.3], [90, 0.8]].map(([x, half]) => {
    return [[x, 0.5, -45.7 - half], [x, 1.6, -45.7 - half * 0.6], [x, 1.6, -45.7 + half * 0.6], [x, 0.5, -45.7 + half]];
  }), pale, { sharp: 0.6 });
  // Bright signs and screens on the scaffold and at its left.
  const signs = [
    [69.4, 5.4, -69.6, 0.5, 2.6, [1, 0.24, 0.12]], [69.4, 1.2, -69.6, 0.4, 2.2, [1, 0.34, 0.1]], [71.8, 7.6, -68.7, 1.3, 2, [0.5, 0.2, 1]], [77.4, 2.6, -68.7, 1.8, 0.9, [1, 0.62, 0.12]],
    [79.8, 2.7, -68.7, 0.9, 0.7, [0.2, 0.6, 1]], [83.6, 6.6, -68.7, 1.5, 0.5, [1, 0.2, 0.42]], [64.4, 3.4, -59.2, 0.5, 2.4, [1, 0.3, 0.1]], [66, 6.4, -59.2, 1.2, 1.7, [0.44, 0.2, 1]],
  ];
  for (const [x, level, z, wide, high, colour] of signs) {
    w.box([x, level, z - 0.06], [wide + 0.16, high + 0.16, 0.08], dark);
    w.box([x, level, z], [wide, high, 0.06], look("lamp", colour, 0.62), "back");
    flares.push([x, level, z + 0.2, Math.max(wide, high) * 1.3, ...colour, 0.24]);
  }
  desk(w, [73.6, y, -23.2], [0.3, 1], "screen", open);
  desk(w, [68.2, y, -55.4], [0.4, 1], "hologram", open);
  flares.push([73.6, y + 1.5, -22.8, 1.3, 1, 0.56, 0.2, 0.24], [68.2, y + 1.5, -55, 1.3, 0.3, 0.6, 1, 0.3]);
  // Cables hang in loops under the roof.
  for (let index = 0; index < 4 + 2 * w.detail; index += 1) {
    const [x, z] = [69 + 6 * chanceAt(index, 1, 710), -30 - index * 5.4];
    const low = 6.6 + 2 * chanceAt(index, 2, 710);
    w.pipe([[x, 11.4, z], [x + 1, low + 1, z - 0.8], [x + 2.4, low, z - 1.6], [x + 4, low + 1.4, z - 2.2], [x + 5, 11.4, z - 2.6]], 0.05, look("steel", [[0.12, 0.12, 0.15], [0.42, 0.1, 0.12]][index % 2], open), 3);
  }
  // Thin mist lies in the pit.
  for (const [x, z, size] of [[80, -34, 6], [90, -50, 7], [98, -36, 6]]) {
    flares.push([x, y - 5.4, z, size, 0.5, 0.5, 0.9, 10.05]);
  }
  return flares;
}

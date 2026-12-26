// Explore: the rooms beside the hall of the Morning Star, one storey up: red
// floors, white walls that lean over them with deep slots, white machines and
// crates, a window to the north and two airlocks in the outer wall. The northern
// one of the eastern room stands open: it is the way out of the station.
import { bentScanner, labBench, tallCase, wreck } from "./atraks-heaps.js";
import { PAINTS, paintOf } from "./atraks-paints.js";
import { REGIONS } from "./atraks-pictures.js";
import { buildLock } from "./atraks-locks.js";
import { UPPER, UPPER_LOCKS, WINDOW, WING } from "./atraks-plan.js";
import { INK, consoleDesk, floorMark, placed, softShadow, stripLamp, truss } from "./atraks-things.js";
import { buildWalk } from "./atraks-walk.js";

const PALE_LAMP = paintOf("#fff0ee", { glow: 2.2 });
const CONE = paintOf("#ffc648", { gloss: 0.1, kind: "glass", glow: 2 });
const TOP = UPPER + WING.ceiling;
// How high the lid of an airlock begins at its rim.
const LOCK_TOP = 6.1;
// Where the bays of the outer wall end, as a share of its height: any higher and
// their backs would come through the hull.
const BAY_HEAD = 0.76;

// How far the outer wall leans out from its foot at a height: low it leans out a
// little, from chest height on it leans in.
function leanAt(height) {
  const share = height / WING.ceiling;
  if (share < 0.24) {
    return 0.5 * (share / 0.24);
  }
  return 0.5 - (4 * (share - 0.24)) / 0.76;
}

// The leaning outer wall: plain pieces, bays with a deep dark slot, and room for
// the two airlocks.
function buildOuterWall(set) {
  const { solid } = set;
  const foot = WING.outer;
  function at(z, share, out = 0) {
    return [foot + leanAt(share * WING.ceiling) + out, UPPER + WING.ceiling * share, z];
  }
  function strip(fromZ, toZ, from, to, paint, out = 0) {
    solid.plate([at(fromZ, from, out), at(toZ, from, out), at(toZ, to, out), at(fromZ, to, out)], paint);
  }
  const doors = UPPER_LOCKS.map((z) => { return { z, half: 3.35, isDoor: true }; });
  const bays = [-24, -12.75, -1, 5, 10].map((z) => { return { z, half: 1.5, isDoor: false }; });
  let from = WING.north;
  for (const { z, half, isDoor } of [...doors, ...bays].sort((first, second) => { return first.z - second.z; })) {
    strip(from, z - half, 0, 0.24, PAINTS.whitePlain);
    strip(from, z - half, 0.24, 1, PAINTS.white);
    solid.bar(at(from, 0.24, -0.02), at(z - half, 0.24, -0.02), 0.1, PAINTS.greyPlain);
    from = z + half;
    if (isDoor) {
      strip(z - half, z + half, LOCK_TOP / WING.ceiling, 1, PAINTS.white);
      continue;
    }
    strip(z - half, z + half, 0, 0.24, PAINTS.whitePlain);
    solid.bar(at(z - half, 0.24, -0.02), at(z + half, 0.24, -0.02), 0.1, PAINTS.greyPlain);
    strip(z - half, z + half, 0.24, 0.3, PAINTS.white);
    strip(z - half, z + half, BAY_HEAD, 1, PAINTS.white);
    // The bay goes straight up behind the slope: a dark back, white cheeks.
    const low = at(z, 0.3);
    const high = at(z, BAY_HEAD);
    const deep = low[0] + 0.15;
    solid.plate([[deep, low[1], z - 1.5], [deep, low[1], z + 1.5], [deep, high[1], z + 1.5], [deep, high[1], z - 1.5]], PAINTS.machine);
    solid.plate([[low[0], low[1], z + 1.5], [deep, low[1], z + 1.5], [deep, low[1], z - 1.5], [low[0], low[1], z - 1.5]], PAINTS.whitePlain);
    solid.plate([[high[0], high[1], z - 1.5], [deep, high[1], z - 1.5], [deep, high[1], z + 1.5], [high[0], high[1], z + 1.5]], PAINTS.dark);
    solid.plate([[low[0], low[1], z - 1.5], [deep, low[1], z - 1.5], [deep, high[1], z - 1.5], [high[0], high[1], z - 1.5]], PAINTS.whitePlain);
    solid.plate([[deep, low[1], z + 1.5], [low[0], low[1], z + 1.5], [high[0], high[1], z + 1.5], [deep, high[1], z + 1.5]], PAINTS.whitePlain);
    solid.block([deep - 0.3, low[1] + 0.3, z - 0.9], [deep, high[1] - 0.6, z + 0.9], PAINTS.dark, { edge: 0.1, skip: "X" });
    solid.block([deep - 0.36, low[1] + 2.6, z - 0.7], [deep - 0.28, low[1] + 2.68, z + 0.7], PALE_LAMP);
  }
  strip(from, WING.south, 0, 0.24, PAINTS.whitePlain);
  strip(from, WING.south, 0.24, 1, PAINTS.white);
  // Tall thin slots on the pieces between.
  for (const z of [-14.8, -3.05]) {
    for (const aside of [-0.3, 0.3]) {
      solid.bar(at(z + aside, 0.42, -0.02), at(z + aside, 0.8, -0.02), 0.12, PAINTS.black);
    }
  }
}

// A tall frame of bent pipes between two dark posts, open like a gate.
function pipeGate(set, { x, north, south, tall, paint }) {
  const { solid } = set;
  const high = UPPER + tall;
  solid.block([x - 0.26, high - 0.3, north - 0.3], [x + 0.26, high, south + 0.3], PAINTS.darkPlain, { edge: 0.06 });
  for (const aside of [-0.14, 0.14]) {
    solid.pipe([[x + aside, UPPER + 1.2, north], [x + aside, high - 1.8, north], [x + aside, high - 1.4, north + 0.4], [x + aside, high - 1.4, north + 1.6], [x + aside, high - 1, north + 2], [x + aside, high - 0.7, north + 2.4], [x + aside, high - 0.7, south - 0.5], [x + aside, high - 1.1, south], [x + aside, UPPER + 1.2, south]], 0.1, 8, paint);
  }
  for (const z of [north, south]) {
    solid.block([x - 0.5, UPPER, z - 0.34], [x + 0.5, UPPER + 1.6, z + 0.34], PAINTS.dark, { edge: 0.1, skip: "y" });
    solid.block([x - 0.3, UPPER + 1.6, z - 0.3], [x + 0.3, high - 0.3, z - 0.14], PAINTS.darkPlain, { skip: "yY" });
    for (let height = UPPER + 2; height < high - 1; height += 0.9) {
      solid.block([x - 0.22, height, z - 0.1], [x + 0.22, height + 0.08, z + 0.1], PAINTS.darkPlain);
    }
  }
}

// A white rib with round edges that leans with the outer wall, and a tall red
// picture on it.
function buildRib(set, z) {
  const half = 0.9;
  const thick = 0.42;
  const line = [0, 0.12, 0.24, 0.5, 0.76, 0.96].map((share) => { return [WING.outer + leanAt(share * WING.ceiling), UPPER + WING.ceiling * share]; });
  const front = line.map(([x, y]) => { return [x - thick, y - 0.1]; });
  front[0][1] = UPPER;
  set.solid.prism([...line].reverse().concat(front), z - half + 0.12, z + half - 0.12, PAINTS.whitePlain);
  for (const edge of [-1, 1]) {
    set.solid.pipe(front.map(([x, y]) => { return [x + 0.13, y, z + edge * (half - 0.12)]; }), 0.15, 8, PAINTS.whitePlain);
  }
  const [low, high] = [front[2], front[5]];
  function onFront(aside, share) {
    return [low[0] + (high[0] - low[0]) * share - 0.03, low[1] + (high[1] - low[1]) * share - 0.02, z + aside];
  }
  set.marks.plate([onFront(-0.66, 0.1), onFront(0.66, 0.1), onFront(0.66, 0.72), onFront(-0.66, 0.72)], INK.red, { picture: REGIONS.skullMural });
}

// A dark rack of boards on a white plinth.
function boardRack(set, x, z, turn) {
  const { solid } = set;
  placed(set, { at: [x, UPPER, z], turn }, () => {
    softShadow(set, -0.8, -0.45, 0.8, 0.45, 0, 0.85);
    solid.block([-0.8, 0, -0.42], [0.8, 0.5, 0.42], PAINTS.whitePlain, { edge: 0.08, skip: "y" });
    solid.block([-0.7, 0.5, -0.16], [0.7, 2, 0.16], PAINTS.darkPlain, { edge: 0.04, skip: "y" });
    solid.picture([0, 1.25, 0.166], [0.6, 0, 0], [0, 0.64, 0], PAINTS.screen, REGIONS.circuits);
    solid.push({ turn: Math.PI });
    solid.picture([0, 1.25, 0.166], [0.6, 0, 0], [0, 0.64, 0], PAINTS.screen, REGIONS.cabinet);
    solid.pop();
    for (const side of [-1, 1]) {
      solid.pipe([[side * 0.66, 0.5, 0.3], [side * 0.74, 1.4, 0.2], [side * 0.72, 2.06, 0]], 0.03, 5, PAINTS.steel);
    }
  });
}

// The window at the north end, between a sill and the ceiling.
function buildEndWindow(set) {
  const { solid, marks } = set;
  const { inner, outer, north } = WING;
  const foot = UPPER + 1;
  solid.plate([[inner, UPPER, north], [outer + 0.5, UPPER, north], [outer + 0.5, foot, north], [inner, foot, north]], PAINTS.dark);
  solid.block([inner, foot - 0.3, north - 0.2], [outer + 0.5, foot, north + 0.3], PAINTS.darkPlain, { edge: 0.08, skip: "zxX" });
  const line = [[inner + 0.2, foot], [inner + 0.2, TOP - 0.2], [outer - 3.6, TOP - 0.2], [outer + 0.2, UPPER + 2.4], [outer + 0.2, foot]];
  for (let index = 0; index < line.length - 1; index += 1) {
    solid.bar([...line[index], north], [...line[index + 1], north], 0.42, PAINTS.dark);
  }
  solid.pipe([[inner, UPPER + 4.4, north], [20.6, UPPER + 4.4, north], [23, UPPER + 6.2, north], [27.4, UPPER + 6.2, north]], 0.1, 7, PAINTS.darkPlain);
  solid.pipe([[23, UPPER + 6.2, north], [23, TOP, north]], 0.08, 6, PAINTS.darkPlain);
  solid.pipe([[24.6, foot, north], [26.2, UPPER + 6.2, north]], 0.08, 6, PAINTS.darkPlain);
  truss(set, [19, foot, north - 0.8], [19, TOP, north - 0.8], 0.8, { paint: PAINTS.oldSteel, bay: 1.7 });
  marks.plate([[inner, foot, north - 0.04], [outer + 0.5, foot, north - 0.04], [outer + 0.5, TOP, north - 0.04], [inner, TOP, north - 0.04]], PAINTS.glass);
}

// A room as the eastern one lies.
function buildRoom(set, isWest) {
  const { solid } = set;
  const { inner, outer, north, south } = WING;
  solid.floor([[inner + 0.5, north], [outer, north], [outer, south], [inner + 0.5, south]], UPPER, PAINTS.redFloor);
  // Grey fields let into the red floor, as before the machines.
  solid.floor([[20, -5.6], [25.8, -5.6], [25.8, 1], [20, 1]], UPPER + 0.012, PAINTS.greyPlain);
  floorMark(set, "floorSweep", 23.6, -13, 13, 8.4, UPPER, INK.white, -Math.PI / 2);
  floorMark(set, "floorSweep", 23.6, 6, 11, 8, UPPER, INK.white, Math.PI / 2);
  floorMark(set, "logo", 21.6, -20.4, 3.4, 2.6, UPPER, INK.white, -0.4);
  floorMark(set, "star", 22.8, -2.4, 2.4, 2.4, UPPER + 0.012, INK.white);
  buildOuterWall(set);
  // The ceiling: white, with a dark groove full of light.
  // In pieces: a single plate of this length is drawn too coarsely from outside.
  for (let z = north; z < south; z += 8) {
    const end = Math.min(z + 8, south);
    solid.plate([[inner, TOP, z], [outer - 3.5, TOP, z], [outer - 3.5, TOP, end], [inner, TOP, end]], PAINTS.white);
  }
  for (const [x, fromZ, toZ] of [[24.4, -25, -20.6], [24.4, -18, -8], [24.4, -6, 3], [24.4, 5, 12]]) {
    solid.block([x - 0.8, TOP - 0.1, fromZ - 0.3], [x + 0.8, TOP, toZ + 0.3], PAINTS.dark, { edge: 0.05, skip: "Y" });
    stripLamp(set, [x, TOP - 0.18, fromZ], [x, TOP - 0.18, toZ], 0.46, PALE_LAMP, PAINTS.greyPlain);
  }
  solid.block([inner, TOP - 0.7, north], [inner + 0.6, TOP, south], PAINTS.whitePlain, { edge: 0.12, skip: "zZY" });
  solid.block([inner + 0.2, TOP - 0.78, north + 0.4], [inner + 0.34, TOP - 0.68, south - 0.4], PALE_LAMP);
  buildEndWindow(set);
  // The side of the hall between this room and the window.
  solid.plate([[inner, UPPER, WINDOW.z], [inner, UPPER, north], [inner, TOP, north], [inner, TOP, WINDOW.z]], PAINTS.white);
  UPPER_LOCKS.forEach((z, index) => {
    buildLock(set, { at: [outer, UPPER, z], turn: -Math.PI / 2, top: LOCK_TOP, lineAt(height) { return -leanAt(height); }, floor: PAINTS.redFloor, isOpen: index === 0 && !isWest });
  });
  buildWalk(set);

  // What stands here.
  bentScanner(set, { x: 28, y: UPPER, z: -1.2, turn: -Math.PI / 2 - 0.2, tall: 2.8, cone: CONE });
  bentScanner(set, { x: 27.9, y: UPPER, z: -13, turn: -Math.PI / 2 + 0.15, tall: 2.7, cone: CONE });
  bentScanner(set, { x: 27.4, y: UPPER, z: -24, turn: -Math.PI / 2 + 0.5, tall: 2.6, light: PAINTS.softLamp });
  // Tall red cases, two and two.
  for (const [x, z, turn] of [[21.6, -22.6, 0.4], [23.7, -23.2, 0.1], [19.6, -11.6, 1.5], [20, -9.4, 1.8], [25.6, 9.8, -0.5], [23.6, 10.6, -0.2]]) {
    tallCase(set, { x, y: UPPER, z, turn });
  }
  for (const [x, z, turn] of [[23.4, -16.4, 0.1], [21.2, 2, Math.PI / 2], [21.8, -4.8, Math.PI / 2 + 0.2], [27.2, 5.2, -Math.PI / 2]]) {
    boardRack(set, x, z, turn);
  }
  for (const [x, z, turn] of [[25.4, -10.6, -Math.PI / 2], [19.6, -19.8, 0.2], [28.2, 11, -Math.PI / 2], [19.4, 6.4, Math.PI / 2]]) {
    labBench(set, { x, y: UPPER, z, turn, long: 1.8, carry(top) { solid.block([-0.62, top, -0.42], [0.5, top + 0.62, 0.4], PAINTS.dark, { edge: 0.07, skip: "y" }); solid.block([-0.4, top + 0.12, 0.39], [0.3, top + 0.44, 0.42], PAINTS.machine, { skip: "z" }); } });
  }
  consoleDesk(set, { x: 24.4, y: UPPER, z: 3.4, turn: Math.PI / 2, isDark: true });
  for (const [x, z, turn, size] of [[22.6, -13.4, 0.6, 0.46], [25, 6.8, 2, 0.4], [20.8, -1.8, 1.2, 0.38]]) {
    wreck(set, { x, y: UPPER + 0.012, z, turn, size });
  }
  buildRib(set, 2);
  buildRib(set, 7.5);
  if (isWest) {
    // The great gate over the way on to the deck, and a lesser one north of it.
    pipeGate(set, { x: 16, north: -5.4, south: 4.4, tall: 6.8, paint: PAINTS.darkRed });
    pipeGate(set, { x: 18.2, north: -18.6, south: -13.8, tall: 4.8, paint: PAINTS.darkRed });
  }
  // Seams across the leaning ceiling edge and a groove in the floor.
  for (const z of [-20.4, -9.4, 1.6]) {
    solid.block([inner + 0.7, TOP - 0.05, z - 0.06], [outer - 3.6, TOP, z + 0.06], PAINTS.greyPlain, { skip: "Yx" });
  }
  for (const [x, width] of [[19.2, 0.09], [26.2, 0.09]]) {
    solid.block([x - width, UPPER - 0.02, -26], [x + width, UPPER + 0.008, 12], PAINTS.darkPlain, { skip: "yzZ" });
  }
}

export function buildWing(set, isWest) {
  placed(set, { isMirrored: isWest }, () => { buildRoom(set, isWest); });
}

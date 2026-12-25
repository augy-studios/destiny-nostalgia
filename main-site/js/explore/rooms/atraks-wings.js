// Explore: the rooms beside the hall of the Morning Star, one storey up: red
// floors, white walls that lean over them with deep slots, white machines and
// crates, a window to the north and two airlocks in the outer wall. The northern
// one of the eastern room stands open: it is the way out of the station.
import { PAINTS, paintOf } from "./atraks-paints.js";
import { buildLock } from "./atraks-locks.js";
import { UPPER, UPPER_LOCKS, WINDOW, WING } from "./atraks-plan.js";
import { INK, archedMachine, cabinet, capsuleCrate, consoleDesk, floorMark, placed, softShadow, stripLamp, truss } from "./atraks-things.js";
import { buildWalk } from "./atraks-walk.js";

const PALE_LAMP = paintOf("#fff0ee", { glow: 2.2 });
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
  for (const z of [-14.8, -3.05, 2, 7.5]) {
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

// A white machine bent like a C, with a dark head under its arm and a cylinder
// of glass in its mouth. Its mouth is open to the west.
function scanner(set, z) {
  const { solid } = set;
  placed(set, { at: [27.7, UPPER, z] }, () => {
    softShadow(set, -1.7, -0.9, 1.6, 0.9, 0, 0.8);
    const side = [[-1.8, 0], [1.4, 0], [1.62, 0.12], [1.7, 0.4], [1.7, 2.3], [1.5, 2.8], [1.1, 3], [-1.2, 3], [-1.6, 2.86], [-1.8, 2.5], [-1.76, 2.24], [-1.5, 2.12], [0.5, 2.12], [0.72, 2], [0.8, 1.8], [0.8, 0.62], [0.72, 0.44], [0.5, 0.36], [-1.8, 0.36]];
    solid.prism(side, -0.9, 0.9, PAINTS.white, { sides: PAINTS.whitePlain });
    solid.lathe(-0.7, 0, [[0.2, 1.72, PAINTS.black], [0.8, 1.76, PAINTS.black], [0.86, 1.9, PAINTS.darkPlain], [0.86, 2.13, null]], 22);
    solid.lathe(-0.7, 0, [[0.7, 0.36, PAINTS.dark], [0.66, 0.5, PAINTS.dark], [0.5, 0.54, PALE_LAMP], [0, 0.55, null]], 22);
    set.marks.lathe(-0.7, 0, [[0.56, 0.54, PAINTS.glass], [0.56, 1.74, null]], 18);
    for (const edge of [-0.96, 0.96]) {
      solid.pipe([[-1.3, 0.4, edge], [-1.3, 1.8, edge], [-1.1, 2.02, edge], [0.3, 2.02, edge], [0.5, 1.8, edge], [0.5, 0.7, edge], [0.3, 0.5, edge], [-1, 0.5, edge]], 0.045, 7, PAINTS.dark);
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
  floorMark(set, "floorSweep", 24, -12, 9, 4.6, UPPER, INK.white, -Math.PI / 2);
  floorMark(set, "floorSweep", 24, 5, 7, 3.6, UPPER, INK.white, Math.PI / 2);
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
  archedMachine(set, { x: 28, y: UPPER, z: -2, turn: -Math.PI / 2 });
  archedMachine(set, { x: 27.8, y: UPPER, z: -22.8, turn: -Math.PI / 2 + 0.3, light: PAINTS.softLamp });
  for (const [x, z, turn, isWhite] of [[27.8, 1.6, -Math.PI / 2, false], [27.8, 3.2, -Math.PI / 2, true], [19.4, -21.4, 0.2, true], [28.4, 10.8, -Math.PI / 2, false]]) {
    cabinet(set, { x, y: UPPER, z, turn, isWhite, tall: 1.4 });
  }
  consoleDesk(set, { x: 22.6, y: UPPER, z: -17.8, hasBoard: true });
  consoleDesk(set, { x: 20.6, y: UPPER, z: 1.6, turn: Math.PI / 2, isDark: true });
  capsuleCrate(set, { x: 24.6, y: UPPER, z: -11.8, turn: -Math.PI / 2, long: 2.6, wide: 2, tall: 2, paint: PAINTS.whitePlain, ends: PAINTS.red });
  capsuleCrate(set, { x: 24.8, y: UPPER, z: -15, turn: -Math.PI / 2 + 0.2, long: 2.2, wide: 1.8, tall: 1.8, paint: PAINTS.whitePlain });
  capsuleCrate(set, { x: 26.6, y: UPPER, z: 8, turn: 0.2, long: 2.6, wide: 2, tall: 2, paint: PAINTS.whitePlain, ends: PAINTS.red });
  capsuleCrate(set, { x: 20.2, y: UPPER, z: -9.2, turn: -0.3, long: 2.2, paint: PAINTS.darkRed });
  scanner(set, -12.8);
  scanner(set, 5.6);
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

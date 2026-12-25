// Explore: the rooms beside the hall of the Morning Star, one storey up: red
// floors, white walls that lean over them with deep slots, white machines and
// crates, and an airlock with a round white hatch at the south end.
import { PAINTS, paintOf } from "./atraks-paints.js";
import { AIRLOCK, UPPER, WINDOW, WING } from "./atraks-plan.js";
import { INK, archedMachine, cabinet, capsuleCrate, consoleDesk, floorMark, hatchWall, placed, railing, softShadow, stripLamp } from "./atraks-things.js";

const PALE_LAMP = paintOf("#fff0ee", { glow: 2.2 });
const TOP = UPPER + WING.ceiling;

// The leaning outer wall: plain pieces, and bays with a deep dark slot.
function buildOuterWall(set) {
  const { solid } = set;
  const foot = WING.outer;
  function at(z, share, out = 0) {
    // Low it leans out a little, from chest height on it leans in.
    if (share < 0.24) {
      return [foot + 0.5 * (share / 0.24) + out, UPPER + WING.ceiling * share, z];
    }
    const part = (share - 0.24) / 0.76;
    return [foot + 0.5 - 4 * part + out, UPPER + WING.ceiling * share, z];
  }
  function strip(fromZ, toZ, from, to, paint, out = 0) {
    solid.plate([at(fromZ, from, out), at(toZ, from, out), at(toZ, to, out), at(fromZ, to, out)], paint);
  }
  strip(WING.north, WING.south, 0, 0.24, PAINTS.whitePlain);
  const bays = [-16.6, -10.4, -4.2, 2, 8.2];
  let from = WING.north;
  for (const z of bays) {
    strip(from, z - 1.5, 0.24, 1, PAINTS.white);
    strip(z - 1.5, z + 1.5, 0.24, 0.3, PAINTS.white);
    strip(z - 1.5, z + 1.5, 0.82, 1, PAINTS.white);
    // The bay goes straight up behind the slope: a dark back, white cheeks.
    const low = at(z, 0.3);
    const high = at(z, 0.82);
    const deep = low[0] + 0.5;
    solid.plate([[deep, low[1], z - 1.5], [deep, low[1], z + 1.5], [deep, high[1], z + 1.5], [deep, high[1], z - 1.5]], PAINTS.machine);
    solid.plate([[low[0], low[1], z + 1.5], [deep, low[1], z + 1.5], [deep, low[1], z - 1.5], [low[0], low[1], z - 1.5]], PAINTS.whitePlain);
    solid.plate([[high[0], high[1], z - 1.5], [deep, high[1], z - 1.5], [deep, high[1], z + 1.5], [high[0], high[1], z + 1.5]], PAINTS.dark);
    solid.plate([[low[0], low[1], z - 1.5], [deep, low[1], z - 1.5], [deep, high[1], z - 1.5], [high[0], high[1], z - 1.5]], PAINTS.whitePlain);
    solid.plate([[deep, low[1], z + 1.5], [low[0], low[1], z + 1.5], [high[0], high[1], z + 1.5], [deep, high[1], z + 1.5]], PAINTS.whitePlain);
    solid.block([deep - 0.3, low[1] + 0.3, z - 0.9], [deep, high[1] - 0.6, z + 0.9], PAINTS.dark, { edge: 0.1, skip: "X" });
    solid.block([deep - 0.36, low[1] + 1.7, z - 0.7], [deep - 0.28, low[1] + 1.78, z + 0.7], PALE_LAMP);
    from = z + 1.5;
  }
  strip(from, WING.south, 0.24, 1, PAINTS.white);
  // Tall thin slots on the pieces between, and a seam along the foot.
  for (const z of [-13.5, -7.3, -1.1, 5.1]) {
    for (const aside of [-0.5, 0.5]) {
      solid.bar(at(z + aside, 0.42, -0.02), at(z + aside, 0.8, -0.02), 0.12, PAINTS.black);
    }
  }
  solid.bar(at(WING.north, 0.24, -0.02), at(WING.south, 0.24, -0.02), 0.1, PAINTS.greyPlain);
  return at;
}

// A frame of bent pipes, open like a gate, over the edge to the hall.
function pipeGate(set, x, z, wide, paint) {
  const { solid } = set;
  const high = UPPER + 3.4;
  for (const aside of [-0.16, 0.16]) {
    const half = wide / 2;
    solid.pipe([[x + aside, UPPER, z - half], [x + aside, high - 0.4, z - half], [x + aside, high, z - half + 0.4], [x + aside, high, z + half - 0.4], [x + aside, high - 0.4, z + half], [x + aside, UPPER, z + half]], 0.09, 8, paint);
  }
  for (const side of [-1, 1]) {
    solid.block([x - 0.4, UPPER, z + (side * wide) / 2 - 0.3], [x + 0.4, UPPER + 1, z + (side * wide) / 2 + 0.3], PAINTS.dark, { edge: 0.07, skip: "y" });
    for (let height = UPPER + 1.3; height < high - 0.4; height += 0.5) {
      solid.block([x - 0.2, height, z + (side * wide) / 2 - 0.05], [x + 0.2, height + 0.06, z + (side * wide) / 2 + 0.05], paint);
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

function buildEast(set) {
  const { solid } = set;
  const { inner, outer, north, south } = WING;
  solid.floor([[inner + 0.5, north], [outer, north], [outer, south], [inner + 0.5, south]], UPPER, PAINTS.redFloor);
  floorMark(set, "floorSweep", 24, -12, 9, 4.6, UPPER, INK.white, -Math.PI / 2);
  floorMark(set, "floorSweep", 24, 5, 7, 3.6, UPPER, INK.white, Math.PI / 2);
  floorMark(set, "star", 20.4, -2.6, 2, 2, UPPER, INK.white);
  buildOuterWall(set);
  // The ceiling: white, with a dark groove full of light.
  solid.plate([[inner, TOP, north], [outer - 3.5, TOP, north], [outer - 3.5, TOP, south], [inner, TOP, south]], PAINTS.white);
  for (const [x, fromZ, toZ] of [[24.4, -18, -8], [24.4, -6, 3], [24.4, 5, 12]]) {
    solid.block([x - 0.8, TOP - 0.1, fromZ - 0.3], [x + 0.8, TOP, toZ + 0.3], PAINTS.dark, { edge: 0.05, skip: "Y" });
    stripLamp(set, [x, TOP - 0.18, fromZ], [x, TOP - 0.18, toZ], 0.46, PALE_LAMP, PAINTS.greyPlain);
  }
  solid.block([inner, TOP - 0.7, north], [inner + 0.6, TOP, south], PAINTS.whitePlain, { edge: 0.12, skip: "zZY" });
  solid.block([inner + 0.2, TOP - 0.78, north + 0.4], [inner + 0.34, TOP - 0.68, south - 0.4], PALE_LAMP);
  // North: a white wall with a dark door, and a way on along the window.
  solid.plate([[inner, UPPER, north], [outer + 0.5, UPPER, north], [outer + 0.5, TOP, north], [inner, TOP, north]], PAINTS.white);
  solid.block([22, UPPER, north], [27, UPPER + 3.2, north + 0.3], PAINTS.dark, { edge: 0.2, skip: "yz" });
  solid.block([22.5, UPPER, north], [26.5, UPPER + 2.9, north + 0.4], PAINTS.machine, { edge: 0.14, skip: "yz" });
  stripLamp(set, [22.2, UPPER + 3.6, north + 0.4], [26.8, UPPER + 3.6, north + 0.4], 0.16, PALE_LAMP, PAINTS.dark);
  // The side of the hall between this room and the window.
  solid.plate([[inner, UPPER, WINDOW.z], [inner, UPPER, north], [inner, TOP, north], [inner, TOP, WINDOW.z]], PAINTS.white);
  // South: the wall round the airlock and the lock itself, narrowing to its hatch.
  const { middle, half, height, to } = AIRLOCK;
  const head = UPPER + height;
  solid.plate([[outer + 0.5, UPPER, south], [middle + half, UPPER, south], [middle + half - 0.6, TOP, south], [outer + 0.5, TOP, south]], PAINTS.white);
  solid.plate([[middle - half, UPPER, south], [inner, UPPER, south], [inner, TOP, south], [middle - half + 0.6, TOP, south]], PAINTS.white);
  solid.plate([[middle + half, head, south], [middle - half, head, south], [middle - half, TOP, south], [middle + half, TOP, south]], PAINTS.white);
  for (const side of [-1, 1]) {
    const wall = [[middle + side * half, UPPER, south], [middle + side * half, UPPER, to], [middle + side * (half - 0.7), head, to], [middle + side * (half - 0.7), head, south]];
    if (side < 0) {
      wall.reverse();
    }
    solid.plate(wall, PAINTS.white);
    solid.bar([middle + side * (half - 0.02), UPPER, south - 0.02], [middle + side * (half - 0.7), head, south - 0.02], 0.12, PALE_LAMP);
    solid.bar([middle + side * (half - 0.1), UPPER + 0.1, south + 3.4], [middle + side * (half - 0.78), head, south + 3.4], 0.2, PAINTS.greyPlain);
  }
  solid.plate([[middle - half, UPPER, to], [middle + half, UPPER, to], [middle + half, UPPER, south], [middle - half, UPPER, south]], PAINTS.redFloor);
  solid.plate([[middle - half, head, south], [middle + half, head, south], [middle + half, head, to], [middle - half, head, to]], PAINTS.white);
  hatchWall(set, { x: middle, y: UPPER, z: to, half, height, turn: Math.PI });
  solid.block([middle - 1.4, UPPER, to - 0.7], [middle + 1.4, UPPER + 0.05, to - 0.4], PALE_LAMP, { skip: "y" });

  // What stands here.
  archedMachine(set, { x: 27.4, y: UPPER, z: -3.4, turn: -Math.PI / 2 });
  archedMachine(set, { x: 27.2, y: UPPER, z: -13.6, turn: -Math.PI / 2 + 0.3, light: PAINTS.softLamp });
  for (const [x, z, turn, isWhite] of [[27.8, 1.6, -Math.PI / 2, false], [27.8, 3.2, -Math.PI / 2, true], [27.6, -7.6, -Math.PI / 2, false], [19, -17.6, 0.2, true], [18.8, 10.6, Math.PI, false]]) {
    cabinet(set, { x, y: UPPER, z, turn, isWhite, tall: 1.4 });
  }
  consoleDesk(set, { x: 22.6, y: UPPER, z: -17.8, hasBoard: true });
  consoleDesk(set, { x: 20.6, y: UPPER, z: 1.6, turn: Math.PI / 2, isDark: true });
  capsuleCrate(set, { x: 21, y: UPPER, z: 9.8, turn: 1.3, long: 2.4, paint: PAINTS.whitePlain });
  capsuleCrate(set, { x: 26.6, y: UPPER, z: 9.2, turn: 0.2, long: 2.6, paint: PAINTS.dark });
  capsuleCrate(set, { x: 20.2, y: UPPER, z: -9.2, turn: -0.3, long: 2.2, paint: PAINTS.darkRed });
  capsuleCrate(set, { x: 28, y: UPPER, z: 15.6 - 4.4, turn: 1.6, long: 1.8, wide: 1.1, tall: 1.1, paint: PAINTS.whitePlain });
  scanner(set, -10.8);
  scanner(set, 5.6);
  pipeGate(set, 17.8, -11.4, 4.6, PAINTS.darkRed);
  pipeGate(set, 17.8, -1.2, 3.6, PAINTS.darkPlain);
  for (const [from, to2] of [[-19.6, -14.2], [-8.6, -3.4], [1, 12.4]]) {
    railing(set, [[17.3, from], [17.3, to2]], UPPER, { paint: PAINTS.darkPlain, gap: 1.8 });
  }
}

export function buildWing(set, isWest) {
  placed(set, { isMirrored: isWest }, () => { buildEast(set); });
}

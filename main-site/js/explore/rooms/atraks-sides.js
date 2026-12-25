// Explore: the two rooms beside the hall of Clarity Control. They have one shape,
// the yellow one in the west being the mirror image of the red one in the east: a
// sunk floor with a white deck round it, and a shining coloured wall that bends
// over it. Each has its own things in it.
import { arc } from "./atraks-builder.js";
import { PAINTS, paintOf } from "./atraks-paints.js";
import { REGIONS } from "./atraks-pictures.js";
import { GATE, SIDE } from "./atraks-plan.js";
import {
  INK, archedMachine, cabinet, canister, capsuleCrate, consoleDesk, floorMark, hose, lampColumn, placed, railing, softShadow, stairs, stripLamp, tarpaulin, truss, wallMark,
} from "./atraks-things.js";

const PIT = SIDE.pit;
// The line where the coloured wall stands, and its shape: how far out, how high.
const WALL = 35.8;
const BULGE = [[0, 0], [0.42, 0.7], [0.72, 1.6], [0.82, 2.5], [0.7, 3.3], [0.3, 4.1], [-0.4, 4.9], [-1.35, 5.6], [-2.5, 6.15], [-3.5, 6.4]];
const NICHE_ROW = 4;
const NICHES = [[-22.4, -17.6], [-12.6, -7.8], [-3, 1.8]];
// The edge of the sunk floor, from beside the stairs round to their other side.
const EDGE = [[21, -20], [18, -20], ...arc(24.25, 0, 6.25, Math.PI, 0, 18), [30.5, -20], [27.5, -20]];

const LOOKS = {
  red: { wall: PAINTS.red, deck: PAINTS.dark, floor: PAINTS.maroon, front: PAINTS.darkRed, rim: PAINTS.red, stripe: PAINTS.redPlates, ink: INK.red, mural: "dialMural", lit: paintOf("#e8e6ff", { glow: 3.4 }) },
  yellow: { wall: PAINTS.yellow, deck: PAINTS.whiteFloor, floor: PAINTS.whiteFloor, front: PAINTS.grey, rim: PAINTS.yellow, stripe: PAINTS.yellowPlates, ink: INK.yellow, mural: "yellowMural", lit: paintOf("#f0f6ff", { glow: 3.4 }) },
};

// The coloured wall with its three white niches.
function buildColouredWall(set, look) {
  const { solid } = set;
  const whole = BULGE.map(([out, height], row) => { return [out, height, look.wall, 0.65 + 0.35 * Math.min(row / 3, 1)]; });
  const upper = whole.slice(NICHE_ROW);
  let from = SIDE.south;
  for (const [north, south] of [...NICHES].reverse()) {
    solid.sweep(whole, [[WALL, from], [WALL, south]], { isRound: true });
    solid.sweep(upper, [[WALL, south], [WALL, north]], { isRound: true });
    from = north;
  }
  solid.sweep(whole, [[WALL, from], [WALL, SIDE.north]], { isRound: true });
  for (const [north, south] of NICHES) {
    const high = BULGE[NICHE_ROW][1];
    const deep = WALL + 2.3;
    // Cheeks that lean together, a back full of machinery, two bright strips.
    for (const [edge, inner, isSouth] of [[south, south - 0.9, true], [north, north + 0.9, false]]) {
      const low = BULGE.slice(0, NICHE_ROW + 1);
      for (let row = 0; row < NICHE_ROW; row += 1) {
        const corners = [[WALL + low[row][0], low[row][1], edge], [deep, low[row][1], inner], [deep, low[row + 1][1], inner], [WALL + low[row + 1][0], low[row + 1][1], edge]];
        if (isSouth) {
          corners.reverse();
        }
        solid.plate(corners, PAINTS.whitePlain, { shades: [1, 0.55, 0.55, 1] });
      }
      // The raised coloured rim beside it.
      solid.pipe(low.map(([out, height]) => { return [WALL + out - 0.03, height, edge]; }), 0.07, 8, look.wall);
    }
    solid.plate([[deep, 0, north + 0.9], [deep, 0, south - 0.9], [deep, high, south - 0.9], [deep, high, north + 0.9]].reverse(), PAINTS.dark);
    solid.plate([[WALL + 0.7, high, north], [deep, high, north + 0.9], [deep, high, south - 0.9], [WALL + 0.7, high, south]], PAINTS.white);
    solid.plate([[WALL, 0.004, south], [deep, 0.004, south - 0.9], [deep, 0.004, north + 0.9], [WALL, 0.004, north]], PAINTS.whiteFloor);
    const middle = (north + south) / 2;
    solid.block([deep - 0.24, 0.2, middle - 1.15], [deep, 2.3, middle + 1.15], PAINTS.black, { edge: 0.18, skip: "X" });
    solid.block([deep - 0.34, 0.36, middle - 0.98], [deep - 0.2, 2.14, middle + 0.98], PAINTS.machine, { edge: 0.12, skip: "X" });
    for (const height of [2.62, 2.86]) {
      solid.block([deep - 0.3 - (height - 2.62), height, north + 1], [deep - 0.18 - (height - 2.62), height + 0.05, south - 1], look.lit);
    }
    for (const side of [-1, 1]) {
      solid.block([deep - 0.16, 0.3, middle + side * 1.42 - 0.08], [deep - 0.02, 2.2, middle + side * 1.42 + 0.08], PAINTS.steel, { edge: 0.03 });
    }
  }
  // Fins between the niches, and the line of light over the wall.
  for (const z of [-24.6, -15.1, -5.4, 4.2, 7]) {
    solid.prism([[WALL - 0.1, 0], [WALL + 0.5, 0], [WALL + 0.95, 2.4], [WALL + 0.5, 3.8], [WALL + 0.36, 3.7], [WALL + 0.52, 2.3]], z - 0.05, z + 0.05, look.wall);
  }
  const top = WALL + BULGE[BULGE.length - 1][0];
  solid.sweep([[0, 6.4, PAINTS.whitePlain], [-0.24, 6.42, PAINTS.whitePlain], [-0.3, 6.56, PAINTS.whitePlain], [-0.3, 7.1, PAINTS.whitePlain], [-0.12, 7.2, PAINTS.dark], [0.5, 7.3, PAINTS.dark], [0.5, SIDE.ceiling, null]], [[top, SIDE.south], [top, SIDE.north]]);
  solid.block([top - 0.2, 7.24, SIDE.north], [top - 0.08, 7.3, SIDE.south], look.lit, { skip: "zZ" });
}

// Floors, the deck's front, the plain walls and the ceiling.
function buildShell(set, look) {
  const { solid } = set;
  const { inner, outer, north, south, ceiling } = SIDE;
  const white = PAINTS.whiteFloor;
  solid.floor([[inner, north], [18, north], [18, south], [inner, south]], 0, look.deck);
  solid.floor([[18, north], [30.5, north], [30.5, -20], [18, -20]], 0, white);
  solid.floor([[30.5, north], [WALL, north], [WALL, south], [30.5, south]], 0, white);
  solid.floor([...arc(24.25, 0, 6.25, Math.PI, 0, 18), [30.5, south], [18, south]], 0, white);
  solid.floor([[18, -20], [30.5, -20], ...arc(24.25, 0, 6.25, 0, Math.PI, 18)], PIT, look.floor);
  // The front of the deck: dark, with a thick white lip that hangs over.
  solid.sweep([[-0.5, PIT, look.front, 0.5], [-0.06, PIT + 0.3, look.front, 0.8], [0.06, -0.62, PAINTS.dark], [0.06, -0.42, PAINTS.whitePlain], [-0.16, -0.34, PAINTS.whitePlain], [-0.16, -0.08, PAINTS.whitePlain], [-0.06, 0, PAINTS.whitePlain], [0.004, 0, null]], EDGE, { isRound: false });
  // A coloured line along the foot, and coloured rims round the hatches.
  solid.sweep([[-0.62, PIT + 0.02, look.rim], [-0.6, PIT + 0.13, look.rim], [-0.44, PIT + 0.14, null]], EDGE);
  for (const [fromZ, toZ] of [[-19, -14.6], [-13.2, -7.6], [-6.2, -0.6]]) {
    const x = 30.42;
    solid.block([x - 0.1, PIT + 0.34, fromZ], [x + 0.2, -0.66, toZ], look.rim, { edge: 0.09, skip: "X" });
    solid.block([x - 0.13, PIT + 0.5, fromZ + 0.17], [x + 0.2, -0.82, toZ - 0.17], PAINTS.machine, { edge: 0.04, skip: "X" });
    wallMark(set, "dial", [x - 0.2, -1.4, toZ + 0.7], 0.6, 0.6, INK.white, -Math.PI / 2);
  }
  stairs(set, { x: 24.25, half: 3.25, fromZ: -14.4, toZ: -20, fromY: PIT, toY: 0, steps: 12 });

  // North and south walls.
  solid.plate([[inner, 0, north], [outer, 0, north], [outer, ceiling, north], [inner, ceiling, north]], PAINTS.white);
  wallMark(set, look.mural, [26.6, 3.7, north + 0.02], 12.4, 7.2, look.ink);
  solid.block([14, 0, north - 0.05], [17.4, 3.4, north + 0.2], PAINTS.dark, { edge: 0.1, skip: "yz" });
  solid.block([14.3, 0, north], [17.1, 3.1, north + 0.26], PAINTS.machine, { edge: 0.06, skip: "yz" });
  solid.block([14.6, 4.2, north], [16.4, 5.7, north + 0.12], PAINTS.dark, { edge: 0.08, skip: "z" });
  solid.plate([[14.75, 4.35, north + 0.13], [16.25, 4.35, north + 0.13], [16.25, 5.55, north + 0.13], [14.75, 5.55, north + 0.13]], PAINTS.tealLamp);
  solid.plate([[outer, -0.2, south], [inner, -0.2, south], [inner, ceiling, south], [outer, ceiling, south]], PAINTS.grey);
  solid.block([20, 0, south - 0.3], [28.5, 4.4, south], PAINTS.dark, { edge: 0.2, skip: "yZ" });
  solid.block([21, 0, south - 0.42], [27.5, 3.6, south], PAINTS.slats, { edge: 0.1, skip: "yZ" });
  stripLamp(set, [21, 4.7, south - 0.5], [27.5, 4.7, south - 0.5], 0.2, PAINTS.softLamp, PAINTS.dark);

  // The wall to the hall with its wide opening, and the white slope above it.
  function toHall(fromZ, toZ, foot, head, paint) {
    solid.plate([[inner, foot, toZ], [inner, foot, fromZ], [inner, head, fromZ], [inner, head, toZ]], paint);
  }
  toHall(north, GATE.north, 0, 4.4, PAINTS.dark);
  toHall(GATE.south, south, 0, 4.4, PAINTS.dark);
  toHall(GATE.north, GATE.south, GATE.height, 4.4, PAINTS.dark);
  solid.block([inner, 0, GATE.north - 0.3], [inner + 0.16, GATE.height + 0.3, GATE.north], PAINTS.whitePlain, { edge: 0.06 });
  solid.block([inner, 0, GATE.south], [inner + 0.16, GATE.height + 0.3, GATE.south + 0.3], PAINTS.whitePlain, { edge: 0.06 });
  solid.sweep([[0, 4.4, PAINTS.whitePlain], [1.3, 4.5, PAINTS.white], [3.6, 6.7, look.stripe], [3.95, 7.03, PAINTS.white], [5.4, 8.4, PAINTS.dark], [5.6, ceiling, null]], [[inner, south], [inner, north]], { isFlipped: true });
  for (const z of [-23, -14, 5]) {
    solid.block([inner + 0.02, 0.3, z - 1.5], [inner + 0.3, 3.4, z + 1.5], PAINTS.machine, { edge: 0.08, skip: "x" });
    solid.block([inner + 0.02, 3.6, z - 1.2], [inner + 0.14, 4.1, z + 1.2], PAINTS.tealLamp, { edge: 0.03, skip: "x" });
  }

  // The ceiling: dark, with trusses, long lamps and a white beam in between.
  solid.floor([[inner, north], [outer, north], [outer, south], [inner, south]], ceiling, PAINTS.dark, { isCeiling: true });
  for (const x of [20.4, 23.2, 27.6]) {
    truss(set, [x, ceiling - 0.1, north], [x, ceiling - 0.1, south], 0.75, { paint: PAINTS.oldSteel, bay: 1.5 });
  }
  for (let z = -23; z < 8; z += 5) {
    truss(set, [18.4, ceiling - 0.12, z], [32.2, ceiling - 0.12, z], 0.6, { paint: PAINTS.oldSteel, bay: 1.5 });
    solid.block([18.2, ceiling - 0.24, z + 1.6], [32.2, ceiling, z + 2], PAINTS.dark, { edge: 0.05, skip: "Yx" });
  }
  for (const [x, fromZ, toZ, wide] of [[21.8, -24, -14.5, 0.24], [21.8, -13, -4, 0.24], [21.8, -2.6, 6.6, 0.24], [30, -24.5, -15, 0.7], [30, -13.4, -4, 0.7], [30, -2.4, 7, 0.7]]) {
    stripLamp(set, [x, ceiling - 0.95, fromZ], [x, ceiling - 0.95, toZ], wide, look.lit, PAINTS.whitePlain);
  }
  for (let z = -25; z < 8; z += 1.5) {
    solid.block([31.4, 7.2, z], [31.62, 7.95, z + 0.12], PAINTS.whitePlain);
  }
  solid.block([31.2, 7.9, north], [32.3, ceiling, south], PAINTS.white, { edge: 0.1, skip: "zY" });
}

// The striped barrier: a white screen, bent round the island of desks.
function buildBarrier(set) {
  const { solid } = set;
  const steps = solid.pieces(30, 12);
  const region = REGIONS.barrier;
  const line = arc(22.6, -1.6, 5.2, -0.72, 1.42, steps);
  function topAt(share) {
    return PIT + 1.05 + 0.75 * Math.min(1, share * 3.4) * Math.min(1, (1 - share) * 8 + 0.4);
  }
  for (let step = 0; step < steps; step += 1) {
    const [fromX, fromZ] = line[step];
    const [toX, toZ] = line[step + 1];
    const from = step / steps;
    const to = (step + 1) / steps;
    const outX = ((fromX - 22.6) / 5.2) * 0.09;
    const outZ = ((fromZ + 1.6) / 5.2) * 0.09;
    const across = region.right - region.left;
    const picture = { left: region.left + across * from, right: region.left + across * to, top: region.top, bottom: region.bottom };
    const outside = [[toX + outX, PIT + 0.06, toZ + outZ], [fromX + outX, PIT + 0.06, fromZ + outZ], [fromX + outX, topAt(from), fromZ + outZ], [toX + outX, topAt(to), toZ + outZ]];
    solid.plate(outside, PAINTS.whitePlain);
    set.marks.plate(outside.map(([x, y, z]) => { return [x + outX * 0.1, y, z + outZ * 0.1]; }), INK.black, { picture: { left: picture.right, right: picture.left, top: picture.top, bottom: picture.bottom } });
    const inside = [[fromX, PIT + 0.06, fromZ], [toX, PIT + 0.06, toZ], [toX, topAt(to), toZ], [fromX, topAt(from), fromZ]];
    solid.plate(inside, PAINTS.whitePlain);
    set.marks.plate(inside.map(([x, y, z]) => { return [x - outX * 0.1, y, z - outZ * 0.1]; }), INK.black, { picture });
    solid.plate([[fromX, topAt(from), fromZ], [toX, topAt(to), toZ], [toX + outX, topAt(to), toZ + outZ], [fromX + outX, topAt(from), fromZ + outZ]], PAINTS.dark);
  }
}

export function buildRed(set) {
  const look = LOOKS.red;
  buildShell(set, look);
  buildColouredWall(set, look);
  // The island of desks, back to back, and the barrier round it.
  consoleDesk(set, { x: 21.6, y: PIT, z: -4, turn: 0.2, hasBoard: true });
  consoleDesk(set, { x: 21.9, y: PIT, z: -5.9, turn: Math.PI + 0.2, isDark: true });
  consoleDesk(set, { x: 23.6, y: PIT, z: -4.9, turn: 1.7, isDark: true });
  consoleDesk(set, { x: 29.2, y: PIT, z: -11, turn: -Math.PI / 2 });
  buildBarrier(set);
  floorMark(set, "floorEmblem", 23.8, 2.7, 4.6, 4.6, PIT, INK.black, 0.3);
  for (const x of [23.6, 24.3, 25]) {
    set.solid.plate([[x, PIT + 0.012, -7.6], [x + 0.3, PIT + 0.012, -7.6], [x - 0.5, PIT + 0.012, -12], [x - 0.8, PIT + 0.012, -12]], PAINTS.softLamp);
  }
  // On the deck.
  archedMachine(set, { x: 33.6, z: -10.2, turn: -Math.PI / 2, hasPipe: 6.3 });
  tarpaulin(set, { x: 32.6, z: -6.2, wide: 1.9, deep: 2.6, tall: 1.6, seed: 1, turn: 0.1 });
  tarpaulin(set, { x: 33.4, z: 3.8, wide: 1.6, deep: 1.7, tall: 1.2, seed: 4, turn: 0.5 });
  tarpaulin(set, { x: 16.2, z: -14.8, wide: 2.2, deep: 2.2, tall: 1.9, seed: 7, turn: 0.2 });
  tarpaulin(set, { x: 20.8, z: 7.4, wide: 2.8, deep: 1.7, tall: 1.4, seed: 11 });
  capsuleCrate(set, { x: 14.6, z: 4.6, turn: 0.2, paint: PAINTS.dark });
  capsuleCrate(set, { x: 34, z: -18.6, turn: 0.1, long: 2.4, paint: PAINTS.dark });
  consoleDesk(set, { x: 20.2, z: -22.6, hasBoard: true });
  cabinet(set, { x: 18.6, z: -24.4, isWhite: true });
  cabinet(set, { x: 30.4, z: -24.6, wide: 1.6 });
  lampColumn(set, { x: 16.2, z: -12, foot: 0, head: SIDE.ceiling, body: PAINTS.maroon, lit: PAINTS.machine, wide: 1.2, deep: 1.2 });
  lampColumn(set, { x: 16.2, z: 3.2, foot: 0, head: SIDE.ceiling, body: PAINTS.maroon, lit: PAINTS.machine, wide: 1.2, deep: 1.2 });
  // A ribbed pipe up the wall behind the machine.
  set.solid.block([18.1, -0.34, -8.6], [18.3, -0.24, -8.2], PAINTS.redLamp);
  set.solid.block([18.1, -0.34, -1.2], [18.3, -0.24, -0.8], PAINTS.redLamp);
}

// The bridge over the sunk floor, on trusses, with hoses under it.
function buildBridge(set) {
  const { solid } = set;
  const { north, south, from, to } = { north: -8, south: -5.4, from: 12.8, to: 31 };
  solid.block([from, -0.1, north], [to, 0.05, south], PAINTS.darkPlain, { skip: "Y" });
  solid.plate([[from, 0.052, south], [to, 0.052, south], [to, 0.052, north], [from, 0.052, north]], PAINTS.grate);
  for (const z of [north + 0.08, south - 0.08]) {
    truss(set, [from, -0.12, z], [to, -0.12, z], 0.9, { paint: PAINTS.oldSteel, bay: 1.1, thick: 0.08 });
    railing(set, [[18.2, z], [30.4, z]], 0.05, { paint: PAINTS.steel });
  }
  for (let x = 19; x < 31; x += 2.2) {
    solid.bar([x, -1, north + 0.08], [x, -1, south - 0.08], 0.07, PAINTS.oldSteel);
  }
  for (const [z, low, seed] of [[-5, -1.75, 0], [-5.6, -1.55, 1], [-7.2, -1.35, 2]]) {
    hose(set, [[13.4, -0.8, z], [15, -0.7, z], [17, -0.9 + seed * 0.1, z], [18.8, low, z + 0.3], [20.6, low + 0.35, z + 0.1], [22.4, -0.62, z], [24.4, -0.82, z + 0.1], [26.4, -0.6, z]], 0.21, PAINTS.hoseDark);
  }
  solid.push({ at: [26.6, -0.7, -5.2], roll: Math.PI / 2 });
  solid.lathe(0, 0, [[0, 0, PAINTS.oldSteel], [0.42, 0, PAINTS.oldSteel], [0.42, 0.5, PAINTS.dark], [0.34, 0.55, PAINTS.dark], [0.34, 1.5, PAINTS.oldSteel], [0.44, 1.55, PAINTS.oldSteel], [0.44, 1.9, PAINTS.oldSteel], [0, 1.92, PAINTS.oldSteel]], 18);
  solid.pop();
}

export function buildYellow(set) {
  const look = LOOKS.yellow;
  const { solid } = set;
  placed(set, { isMirrored: true }, () => {
    buildShell(set, look);
    buildColouredWall(set, look);
    buildBridge(set);
    lampColumn(set, { x: 23.2, z: -9.6, foot: PIT, head: SIDE.ceiling, wide: 1.7 });
    lampColumn(set, { x: 22.4, z: -15.2, foot: PIT, head: SIDE.ceiling, wide: 1.7 });
    floorMark(set, "yellowEmblem", 23.6, 0.4, 5.6, 6.4, PIT, INK.grey, Math.PI);
    // A white slope under the deck, the machine before it, and its yellow mat.
    solid.plate([[29.2, PIT, 6], [29.2, PIT, -4.6], [30.4, -0.5, -4.6], [30.4, -0.5, 6]].reverse(), PAINTS.white);
    archedMachine(set, { x: 28.4, y: PIT, z: -1, turn: -Math.PI / 2 - 0.3, light: PAINTS.softLamp });
    const mat = [[25.4, 1.2], [27.9, 1.6], [28.2, -3.8], [25.8, -4.2]];
    mat.forEach(([x, z], index) => {
      const [nextX, nextZ] = mat[(index + 1) % 4];
      solid.bar([x, PIT + 0.012, z], [nextX, PIT + 0.012, nextZ], 0.1, PAINTS.yellow);
    });
    // Orange tables with canisters.
    for (const [x, z, turn] of [[24.2, 4.2, 0.5], [21, 2.6, -0.2], [20.4, -2.4, 0.1]]) {
      placed(set, { at: [x, PIT, z], turn }, () => {
        softShadow(set, -0.9, -0.55, 0.9, 0.55, 0, 0.8);
        solid.block([-0.9, 0.1, -0.55], [0.9, 0.86, 0.55], PAINTS.orange, { edge: 0.07, skip: "y" });
        solid.block([-0.8, 0, -0.45], [0.8, 0.12, 0.45], PAINTS.black, { skip: "yY" });
        for (const side of [-1, 1]) {
          solid.block([side * 0.45 - 0.3, 0.3, 0.54], [side * 0.45 + 0.3, 0.7, 0.57], PAINTS.dark);
        }
        canister(set, { x: -0.4, y: 0.86, z: 0.1, radius: 0.11, tall: 0.5 });
        canister(set, { x: 0.05, y: 0.86, z: -0.2, isLying: true, turn: 0.8 });
        canister(set, { x: 0.45, y: 0.86, z: 0.05, isLying: true, turn: 1.7, radius: 0.08, tall: 0.24, paint: PAINTS.whitePlain });
        canister(set, { x: 0.6, y: 0.86, z: -0.25, radius: 0.09, tall: 0.3 });
      });
    }
    // The tall dark case on the bridge, boxes and tarpaulins on the deck.
    const back = [[0, 0], [1.5, 0], [1.62, 1.4], [1.5, 2.6], [0.9, 2.9], [0.2, 2.8], [-0.1, 1.5]];
    solid.push({ at: [27.6, 0.05, -5.8] });
    solid.prism(back, -1.5, 0.1, PAINTS.dark, { sides: PAINTS.darkPlain });
    for (const share of [0.25, 0.75]) {
      solid.pipe([[0.4, 2.8, -1.5 + share * 1.6 - 0.2], [0.4, 3.02, -1.5 + share * 1.6 - 0.2], [1.2, 2.98, -1.5 + share * 1.6 - 0.2], [1.2, 2.7, -1.5 + share * 1.6 - 0.2]], 0.025, 5, PAINTS.steel);
    }
    solid.pop();
    for (const [x, z, tall] of [[32.4, -6.8, 0.5], [32.5, -5.9, 0.7], [33.2, -6.4, 0.45], [32.2, -8.4, 0.5], [33.1, -3.6, 0.6]]) {
      solid.block([x - 0.36, 0, z - 0.34], [x + 0.36, tall, z + 0.34], PAINTS.yellowPlates, { edge: 0.05, skip: "y" });
      solid.block([x - 0.4, tall - 0.12, z - 0.38], [x + 0.4, tall - 0.04, z + 0.38], PAINTS.darkPlain);
    }
    tarpaulin(set, { x: 33.6, z: -9.6, wide: 1.8, deep: 2.2, tall: 1.2, seed: 3, paint: PAINTS.yellowCloth });
    tarpaulin(set, { x: 15.6, z: 5.4, wide: 2.4, deep: 1.9, tall: 1.6, seed: 9 });
    capsuleCrate(set, { x: 34, z: 4.6, turn: 0.2, paint: PAINTS.grey });
    capsuleCrate(set, { x: 14.8, z: -13.4, turn: 0.1, long: 2.4, paint: PAINTS.whitePlain });
    consoleDesk(set, { x: 20.6, z: -22.4, hasBoard: true });
    consoleDesk(set, { x: 25, z: -23.6 });
    cabinet(set, { x: 29.8, z: -24.8, isWhite: true, wide: 1.5 });
    solid.block([28.9, -0.9, -25.9], [29.1, 0, -25.8], PAINTS.dark);
    // The bright window high in the north wall.
    solid.block([18.6, 3.4, SIDE.north], [20.2, 5, SIDE.north + 0.14], PAINTS.whitePlain, { edge: 0.06, skip: "z" });
    solid.plate([[18.76, 3.56, SIDE.north + 0.15], [20.04, 3.56, SIDE.north + 0.15], [20.04, 4.84, SIDE.north + 0.15], [18.76, 4.84, SIDE.north + 0.15]], PAINTS.lamp);
    solid.block([14.4, 6.6, -14.6], [15.8, 7.1, -13.2], PAINTS.lamp, { edge: 0.1 });
  });
}

export function buildSideMist() {
  const clouds = [
    { at: [29, 6.6, -9], size: 8, light: [0.16, 0.05, 0.043] }, { at: [27, 4, -20], size: 8, light: [0.11, 0.022, 0.018] },
    { at: [24, 1, -4], size: 6, light: [0.05, 0.007, 0.005] }, { at: [33.6, 1.5, -10.2], size: 2, light: [0.3, 0.13, 0.03], drift: 0.2 },
    { at: [-24, 3, -21], size: 9, light: [0.05, 0.115, 0.12] }, { at: [-22, 5, -13], size: 7, light: [0.028, 0.06, 0.062] },
    { at: [-15, 6.6, -14], size: 2.4, light: [0.22, 0.4, 0.42], drift: 0.2 }, { at: [-19.4, 4.2, -25.6], size: 2.4, light: [0.2, 0.36, 0.38], drift: 0.2 },
    { at: [-28.2, -0.8, -1], size: 2.2, light: [0.2, 0.15, 0.09], drift: 0.2 }, { at: [-24, -0.6, 1], size: 5, light: [0.012, 0.026, 0.027] },
  ];
  for (const x of [35.8 + 1.7, -(35.8 + 1.7)]) {
    for (const [north, south] of NICHES) {
      clouds.push({ at: [x, 2.6, (north + south) / 2], size: 1.9, light: [0.12, 0.12, 0.17], drift: 0.2 });
    }
  }
  return clouds;
}

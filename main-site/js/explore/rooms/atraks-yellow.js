// Explore: the yellow room of Clarity Control, where the fight starts: the grated
// bridge and the green catwalk to the laboratory, two columns of lamps, the lower
// floor with its benches and the scanner on its slope, the dark undercroft, and
// what lies about on the deck. Built as if it lay in the east, then mirrored.
import {
  bentScanner, cableCoil, clothHeap, drumStack, fallenPlate, labBench, looseCables, louvredCase, ribbedShells, rustyTank, stain, tanTank, whiteDrum, wreck,
} from "./atraks-heaps.js";
import { PAINTS, paintOf } from "./atraks-paints.js";
import { BRIDGE, SIDE, SUNK } from "./atraks-plan.js";
import { SHELL_COLUMN, WELL, buildSideShell, lampPanels } from "./atraks-sides.js";
import { INK, cabinet, capsuleCrate, consoleDesk, floorMark, hose, lampColumn, placed, railing, softShadow, stripLamp, truss } from "./atraks-things.js";

const PIT = SIDE.pit;
const LIT = paintOf("#f0f4ff", { glow: 3.4 });
const PANEL_LIGHT = paintOf("#ffeaf0", { glow: 2.4 });
const VIOLET = paintOf("#a79bc0", { gloss: 0.45 });
const NET = paintOf("#8d8352", { gloss: 0.1, kind: "cloth" });
const ROCK = paintOf("#5f5b46", { glow: 0.04, gloss: 0.25, kind: "cloth" });
const UNDER_FLOOR = paintOf("#6b675a", { gloss: 0.4, kind: "filth", glow: 0.04 });
const DARK_CLOTH = paintOf("#3c3431", { gloss: 0.12, kind: "cloth" });
const BLOOD = paintOf("#6a1c10", { gloss: 0.3 });
const OIL = paintOf("#17140f", { gloss: 0.4 });
const CONE = paintOf("#ffe2b8", { gloss: 0.1, kind: "glass", glow: 1.4 });
const FRAME = paintOf("#3f4448", { gloss: 0.4, kind: "plates" });

const SCUFFED = paintOf("#a7a8a6", { gloss: 0.46, kind: "scuffed" });

const LOOK = {
  wall: PAINTS.yellow, shadowWall: paintOf("#8a4a10", { gloss: 0.4, glow: 0.07 }), cheek: paintOf("#a49bb4", { gloss: 0.42 }), deck: SCUFFED, floor: PAINTS.whiteFloor,
  front: VIOLET, underLip: LIT, rim: PAINTS.yellow, rimPaint: PAINTS.whitePlain, stripe: PAINTS.orange, hasTwoStripes: false,
  hood: PAINTS.whitePlain, gallery: PAINTS.dark, pillar: PAINTS.greyPlain, ceiling: PAINTS.whitePlain, wellPaint: PAINTS.grey,
  column: SHELL_COLUMN, ring: PAINTS.yellow, hasCables: true, lit: LIT,
  northWall: PAINTS.grey, mural: "yellowMural", muralAt: { x: 27.6, y: 3.5, wide: 13, tall: 7 }, muralInk: paintOf("#a8a516", { gloss: 0.4 }),
};

// The bridge of grates on trusses, its arm to the north, and the catwalk.
function buildBridge(set) {
  const { solid } = set;
  const { west, east, north, south, arm, catwalk } = BRIDGE;
  function deck(fromX, fromZ, toX, toZ) {
    solid.block([fromX, -0.12, fromZ], [toX, 0.03, toZ], PAINTS.darkPlain, { skip: "Y" });
    solid.plate([[fromX, 0.05, toZ], [toX, 0.05, toZ], [toX, 0.05, fromZ], [fromX, 0.05, fromZ]], PAINTS.grate);
    for (const z of [fromZ, toZ]) {
      solid.block([fromX, -0.14, z - 0.04], [toX, 0.09, z + 0.04], PAINTS.oldSteel, { skip: "y" });
    }
  }
  deck(west, north, east, south);
  deck(arm.west, arm.north, arm.east, north - 0.04);
  for (const z of [north + 0.08, south - 0.08]) {
    truss(set, [west, -0.14, z], [east, -0.14, z], 0.95, { paint: PAINTS.oldSteel, bay: 1.2, thick: 0.09 });
  }
  for (const x of [arm.west + 0.08, arm.east - 0.08]) {
    truss(set, [x, -0.14, arm.north], [x, -0.14, north], 0.95, { paint: PAINTS.oldSteel, bay: 1.2, thick: 0.09 });
  }
  for (let x = west + 0.8; x < east; x += 2.4) {
    solid.bar([x, -1.05, north + 0.08], [x, -1.05, south - 0.08], 0.08, PAINTS.oldSteel);
  }
  const steel = { paint: PAINTS.steel };
  railing(set, [[west + 0.1, south - 0.05], [29.4, south - 0.05]], 0.05, steel);
  railing(set, [[arm.east, north], [30.4, north]], 0.05, steel);
  railing(set, [[arm.west, north], [arm.west, arm.north], [arm.east, arm.north], [arm.east, north]], 0.05, steel);
  railing(set, [[west, north], [arm.west, north]], 0.05, steel);
  railing(set, [[west, south - 0.05], [west, catwalk.south + 0.1]], 0.05, steel);
  // The catwalk: old hatch covers under moss between two edges of grate.
  const from = SIDE.inner;
  solid.block([from, -0.16, catwalk.north], [west, -0.02, catwalk.south], PAINTS.darkPlain, { skip: "YxX" });
  for (const z of [catwalk.north, catwalk.south - 0.42]) {
    solid.plate([[from, 0.012, z + 0.42], [west, 0.012, z + 0.42], [west, 0.012, z], [from, 0.012, z]], PAINTS.grate);
    solid.block([from, -0.16, z - 0.03], [west, 0.05, z + 0.03], PAINTS.steel, { skip: "xX" });
    solid.block([from, -0.02, z + 0.36], [west, 0.045, z + 0.46], PAINTS.oldSteel, { skip: "xXy" });
  }
  const long = (west - from) / 2;
  for (let plate = 0; plate < 2; plate += 1) {
    const x = from + plate * long;
    const height = 0.05 + plate * 0.02;
    solid.block([x + 0.03, -0.02, catwalk.north + 0.46], [x + long - 0.03, height, catwalk.south - 0.46], PAINTS.moss, { edge: 0.03, skip: "y" });
    solid.block([x + 0.7, height, catwalk.north + 0.66], [x + long - 0.7, height + 0.03, catwalk.south - 0.66], PAINTS.moss, { edge: 0.012, skip: "y" });
    for (const at of [x + 0.42, x + long - 0.42]) {
      solid.pipe([[at, height, catwalk.north + 1], [at, height + 0.09, catwalk.north + 1.05], [at, height + 0.09, catwalk.south - 1.05], [at, height, catwalk.south - 1]], 0.025, 5, PAINTS.steel);
    }
  }
  for (const z of [catwalk.north + 0.05, catwalk.south - 0.05]) {
    truss(set, [from, -0.16, z], [west, -0.16, z], 0.6, { paint: PAINTS.oldSteel, bay: 1.1, thick: 0.07 });
  }
  // What hangs under it: a long dark tank with holes, and hoses.
  solid.push({ at: [27.6, -0.86, 14.8], roll: Math.PI / 2 });
  solid.lathe(0, 0, [[0, 0, PAINTS.oldSteel], [0.48, 0.1, PAINTS.oldSteel], [0.52, 1.2, PAINTS.dark], [0.44, 1.26, PAINTS.dark], [0.44, 2.8, PAINTS.oldSteel], [0.54, 2.86, PAINTS.oldSteel], [0.54, 3.4, PAINTS.oldSteel], [0, 3.5, PAINTS.oldSteel]], 18);
  solid.pop();
  for (const [z, low, seed] of [[13.7, -1.05, 0], [14.1, -0.9, 1], [15, -0.95, 2]]) {
    hose(set, [[12.9, -0.6, z], [14.6, -0.5, z], [16.6, -0.66 + seed * 0.06, z], [18.6, low, z + 0.2], [20.8, low + 0.2, z + 0.1], [22.6, -0.6, z], [24.6, -0.76, z + 0.1]], 0.13, PAINTS.hoseDark);
  }
}

// Two posts of dark steel with rows of small lamps between them, and red cables up
// one side.
function buildLampColumns(set) {
  for (const [x, z] of [[22.1, 10.6], [25, 5.2]]) {
    lampColumn(set, { x, z, foot: PIT, head: WELL.top, wide: 1.8, deep: 0.9, body: FRAME });
    for (const side of [-1, 1]) {
      set.solid.block([x + side * 0.92 - 0.14, PIT, z - 0.6], [x + side * 0.92 + 0.14, WELL.top, z + 0.6], PAINTS.dark, { edge: 0.05, skip: "yY" });
    }
    for (let cable = 0; cable < 5; cable += 1) {
      const at = z - 0.36 + cable * 0.18;
      const way = x + 1.12;
      set.solid.pipe([[way, 0.1, at], [way, 3, at], [way + 0.05, 5.6, at + 0.06], [way - 0.3, WELL.top - 0.5, at + 0.3]], 0.04, 5, PAINTS.redBrown);
    }
  }
}

// The scanner on its slope behind a yellow line, the benches and the floor marks.
function buildLowerFloor(set) {
  const { solid } = set;
  floorMark(set, "yellowEmblem", 23.6, 7.4, 6, 7, PIT, INK.black, Math.PI);
  floorMark(set, "dial", 22, 17.4, 1.9, 1.9, PIT, INK.black);
  floorMark(set, "stripes", 25.4, 0, 2.4, 0.5, PIT, INK.black);
  // The slope runs up to the wall of the deck.
  const slope = [[26.9, PIT + 0.02], [30.42, PIT + 0.86]];
  const [fromZ, toZ] = [9.4, 15.6];
  solid.plate([[slope[0][0], slope[0][1], toZ], [slope[1][0], slope[1][1], toZ - 0.8], [slope[1][0], slope[1][1], fromZ], [slope[0][0], slope[0][1], fromZ]], VIOLET);
  solid.plate([[slope[0][0], PIT, toZ], [slope[1][0], PIT, toZ - 0.8], [slope[1][0], slope[1][1], toZ - 0.8], [slope[0][0], slope[0][1], toZ]], VIOLET);
  solid.plate([[slope[1][0], PIT, fromZ], [slope[0][0], PIT, fromZ], [slope[0][0], slope[0][1], fromZ], [slope[1][0], slope[1][1], fromZ]], VIOLET);
  bentScanner(set, { x: 28.9, y: PIT + 0.42, z: 12.4, turn: -Math.PI / 2, tall: 2.3, light: PANEL_LIGHT, cone: CONE });
  const line = [[26.6, 8.9], [24.9, 9.4], [24.7, 15.6], [26.6, 16.4], [28.4, 16]];
  for (let index = 0; index < line.length - 1; index += 1) {
    const [x, z] = line[index];
    const [nextX, nextZ] = line[index + 1];
    const wide = 0.1;
    const longWay = Math.max(Math.hypot(nextX - x, nextZ - z), 0.001);
    const aside = [((nextZ - z) / longWay) * wide, (-(nextX - x) / longWay) * wide];
    solid.floor([[x - aside[0], z - aside[1]], [nextX - aside[0], nextZ - aside[1]], [nextX + aside[0], nextZ + aside[1]], [x + aside[0], z + aside[1]]], PIT + 0.014 + index * 0.004, PAINTS.orangeCase);
  }
  // Long white benches with louvred cases and brass instruments.
  const orange = PAINTS.orangeCase;
  labBench(set, { x: 21, y: PIT, z: 17.6, turn: 0.5, long: 3, carry(top) { louvredCase(set, { x: 0.3, y: top, tall: 0.95, paint: orange }); } });
  labBench(set, { x: 17.6, y: PIT, z: 9.6, turn: 1.45, carry(top) { louvredCase(set, { x: -0.5, y: top }); louvredCase(set, { x: 1, y: top, wide: 0.8, tall: 0.7, paint: orange }); } });
  labBench(set, { x: 19.6, y: PIT, z: 2.6, turn: 0.06, carry(top) { louvredCase(set, { x: 0.4, y: top }); } });
  labBench(set, { x: 28.2, y: PIT, z: 3.4, turn: Math.PI / 2, long: 2.6, carry(top) { louvredCase(set, { x: 0, y: top, wide: 1.2, tall: 0.8, paint: orange }); } });
  for (const [x, z] of [[15.4, 16.2], [14.6, 15.7], [27.6, 0.4], [28.5, 0]]) {
    whiteDrum(set, { x, y: PIT, z });
  }
  capsuleCrate(set, { x: 14.9, y: PIT, z: 6.2, turn: 0.3, long: 2, wide: 1.2, tall: 1.1, paint: PAINTS.dark });
  cableCoil(set, { x: 23.4, y: PIT, z: 14.4, radius: 0.55, tail: [[-1.4, 1.2], [-2.2, 2.6]] });
  // Louvres with white lamps on the pit's northern walls beside the stairs.
  for (const x of [19.4, 29]) {
    solid.block([x - 1.1, PIT + 0.4, SUNK.north + 0.1], [x + 1.1, -0.8, SUNK.north + 0.6], PAINTS.slats, { edge: 0.05, skip: "z" });
    stripLamp(set, [x - 0.9, -0.76, SUNK.north + 0.7], [x + 0.9, -0.76, SUNK.north + 0.7], 0.12, LIT, PAINTS.dark);
  }
}

// The undercroft: rock, leaning plates that came down, and thick yellow hoses.
function buildUndercroft(set) {
  const { solid } = set;
  const { open, south, back } = SUNK.under;
  const { inner } = SIDE;
  solid.floor([[back, open], [inner, open], [inner, south], [back, south]], PIT, UNDER_FLOOR, { shade: 0.6 });
  solid.floor([[back, open], [inner, open], [inner, south], [back, south]], -0.3, PAINTS.darkPlain, { isCeiling: true });
  function wander(first, second) {
    return Math.sin(first * 2.3 + second) * 0.22 + Math.sin(first * 5.1 + second * 3.7) * 0.12 + Math.sin(second * 6.7 - first) * 0.1;
  }
  solid.skin(solid.pieces(34, 14), solid.pieces(9, 5), (across, along) => {
    const z = open + (1 - across) * (south - open);
    return [back + 0.75 + wander(z, along * 2.4) * (0.6 + along) - along * 0.3, PIT + along * 2.14, z];
  }, ROCK, { shadeAt(across, along) { return 0.35 + 0.3 * along; } });
  for (const [z, side] of [[open, 1], [south, -1]]) {
    const corners = [[back, PIT, z], [inner, PIT, z], [inner, -0.3, z], [back, -0.3, z]];
    if (side < 0) {
      corners.reverse();
    }
    solid.plate(corners, PAINTS.dark, { shades: [0.4, 0.6, 0.6, 0.4] });
  }
  for (const [z, lean, wide] of [[5, 0.36, 1.5], [7.4, -0.3, 1.2], [13.6, 0.42, 1.6]]) {
    solid.push({ at: [11.6, PIT, z], turn: Math.PI / 2 + lean * 0.4, tip: -0.22, roll: lean * 0.3 });
    solid.block([-wide / 2, 0, -0.1], [wide / 2, 2.24, 0.08], PAINTS.white, { edge: 0.05 });
    solid.pop();
  }
  for (const [z, sag] of [[6.2, 0.2], [9.6, 0.45], [11.4, 0.12]]) {
    hose(set, [[8.4, -0.7, z - 1.4], [10, -0.62 - sag, z - 0.6], [11.8, -0.62, z], [13.8, -0.66 - sag, z + 0.5], [15.6, -0.5, z + 1.8], [17.4, -0.62 - sag, z + 2.6]], 0.2, PAINTS.hoseYellow, 14);
  }
  for (const z of [4.4, 9.9, 16.6]) {
    solid.block([inner - 0.3, PIT, z - 0.24], [inner + 0.3, -0.42, z + 0.24], PAINTS.greyPlain, { edge: 0.08, skip: "yY" });
  }
}

// The well: pairs of lamp panels, brown-red pipes and a few beams.
function buildWell(set) {
  const { solid } = set;
  const { north, south, west, east, top } = WELL;
  lampPanels(set, 28.4, [[-11.8, -6.4], [-4.4, 1], [3, 8.4], [10, 14.6]], PANEL_LIGHT);
  for (let z = north + 3; z < south; z += 6.4) {
    solid.block([west, top - 0.3, z - 0.12], [east, top, z + 0.12], PAINTS.dark, { skip: "YxX" });
  }
  for (const [x, height, thick] of [[23, top - 0.5, 0.13], [23.5, top - 0.7, 0.09], [25.6, top - 0.55, 0.13]]) {
    solid.pipe([[x, height, north + 0.4], [x, height, -4], [x + 0.8, height, -3.2], [x + 0.8, height, 5], [x, height, 5.8], [x, height, south - 0.4]], thick, 8, PAINTS.redBrown);
  }
  for (const z of [-7.4, 0.6, 9.2]) {
    solid.pipe([[west + 0.2, top - 0.62, z], [23.4, top - 0.62, z], [24.2, top - 0.62, z + 0.8], [25.6, top - 0.62, z + 0.8]], 0.1, 7, PAINTS.redBrown);
  }
}

// What lies on the deck along the yellow wall, and on the bridge.
function strewDeck(set) {
  const { solid } = set;
  clothHeap(set, { x: 33.6, z: 12.2, wide: 2.7, deep: 5, tall: 1.8, seed: 2, hasPrint: true });
  clothHeap(set, { x: 33.9, z: -1.6, wide: 2.3, deep: 3.2, tall: 1.5, seed: 6, paint: DARK_CLOTH });
  rustyTank(set, { x: 33.9, z: 1.6, turn: -Math.PI / 2 });
  drumStack(set, { x: 34, z: 9.2, turn: -Math.PI / 2 });
  drumStack(set, { x: 33.8, z: -11.6, turn: -Math.PI / 2 - 0.1, columns: 3 });
  clothHeap(set, { x: 33.8, z: -14.2, wide: 2.4, deep: 2.6, tall: 1.3, seed: 9 });
  // Netting trodden flat on the floor.
  solid.skin(12, 14, (across, along) => {
    const edge = 1 + 0.12 * Math.sin(along * 9) + 0.08 * Math.sin(across * 11);
    return [31.5 + across * 2.1 * edge, 0.05 + 0.04 * Math.abs(Math.sin(across * 13 + along * 7)), 11.4 - along * 4.4 + Math.sin(across * 5) * 0.3];
  }, NET);
  cableCoil(set, { x: 33.4, z: 23, radius: 0.95, tail: [[-0.6, -2.6], [0.4, -4.4], [-0.3, -6.6], [0.6, -8.4]] });
  cableCoil(set, { x: 32.2, z: 21.2, radius: 0.6, rings: 2, tail: [[-1.2, -1.6], [-0.7, -3.2]] });
  cableCoil(set, { x: 15.8, z: 19.2, radius: 0.7, tail: [[1.2, 0.4], [2.6, 1.6], [4, 1.4]] });
  looseCables(set, [[31.4, -7], [31.8, -3], [31.2, 1.4], [31.7, 5.4]]);
  looseCables(set, [[33.4, 25], [31.6, 28.4], [30.8, 31.8]], { count: 2, thick: 0.05 });
  stain(set, 31.6, 13, 3.4, 3.8, 0);
  stain(set, 31.9, 5.2, 2.6, 3, 0, BLOOD, 0.8);
  stain(set, 27.6, 21.6, 3, 2.2, 0, undefined, 2);
  stain(set, 15.6, -3.4, 2.4, 2.8, 0, OIL, 1.2);
  stain(set, 20.4, 15, 2, 2, 0.05, BLOOD, 2.4);
  stain(set, 30.6, -11.4, 3.2, 3, 0, undefined, 0.4);
  for (const [x, z, turn, size] of [[29.4, 23.4, 0.6, 0.36], [31.5, 18, 2, 0.4], [20.8, -11, 1, 0.42], [27.4, -10.6, 3, 0.34], [16.2, 24.6, 0.4, 0.4]]) {
    wreck(set, { x, z, turn, size });
  }
  // On the bridge.
  const top = 0.05;
  ribbedShells(set, { x: 20.7, y: top, z: 15.9, turn: 0.1 + Math.PI });
  tanTank(set, { x: 25.6, y: top, z: 14.6, turn: 0.4 });
  for (const [x, z, tall] of [[27.4, 13, 0.5], [28.2, 13, 0.72], [29, 13.1, 0.5], [27.5, 16, 0.5], [28.4, 16.1, 0.62]]) {
    solid.block([x - 0.36, top, z - 0.32], [x + 0.36, top + tall, z + 0.32], PAINTS.yellowCase, { edge: 0.05, skip: "y" });
    solid.block([x - 0.39, top + tall - 0.14, z - 0.35], [x + 0.39, top + tall - 0.06, z + 0.35], PAINTS.darkPlain);
    solid.block([x - 0.18, top + 0.14, z + 0.31], [x + 0.18, top + tall - 0.2, z + 0.34], PAINTS.darkPlain, { skip: "z" });
  }
  // On the northern deck and the inner strip.
  consoleDesk(set, { x: 20, z: -14.6, hasBoard: true });
  consoleDesk(set, { x: 28.6, z: -15, turn: -0.2 });
  cabinet(set, { x: 30.8, z: -15.6, isWhite: true, wide: 1.5 });
  capsuleCrate(set, { x: 17, z: -11.6, turn: 0.4, long: 2, paint: PAINTS.whitePlain });
  placed(set, { at: [16.4, 0, 0.6] }, () => { louvredCase(set, { wide: 1.6, tall: 1, hasTools: false }); });
  solid.block([14, 0, 1], [17.8, 0.95, 1.24], PAINTS.dark, { edge: 0.05, skip: "y" });
}

// The console and the low orange cabinets against the round wall.
function buildSouthEnd(set) {
  const { solid } = set;
  const { round } = SIDE;
  consoleDesk(set, { x: 20.2, z: 34.6, turn: Math.PI - 0.38, screens: 2 });
  for (let index = 0; index < 5; index += 1) {
    const angle = 1.72 - index * 0.115;
    placed(set, { at: [round.x + Math.cos(angle) * 10.1, 0, round.z + Math.sin(angle) * 10.1], turn: -Math.PI / 2 - angle }, () => {
      softShadow(set, -0.55, -0.4, 0.55, 0.4, 0, 0.8);
      solid.block([-0.57, 0.08, -0.42], [0.57, 0.92, 0.42], PAINTS.orangeCase, { edge: 0.04, skip: "y" });
      solid.block([-0.46, 0.2, 0.41], [0.46, 0.8, 0.44], PAINTS.dark, { edge: 0.02, skip: "z" });
      solid.block([-0.5, 0, -0.36], [0.5, 0.1, 0.36], PAINTS.black, { skip: "yY" });
      solid.block([-0.57, 0.92, -0.42], [0.57, 0.97, 0.42], PAINTS.darkPlain);
    });
  }
  fallenPlate(set, { x: 28.4, y: 0.02, z: 31.6, turn: 0.7, tip: 0.03, wide: 1.3, deep: 0.8, paint: PAINTS.oldSteel });
}

// The whole yellow room, mirrored to the west.
export function buildYellow(set) {
  const { solid } = set;
  placed(set, { isMirrored: true }, () => {
    buildSideShell(set, LOOK, { hasUnder: true });
    buildBridge(set);
    buildLampColumns(set);
    buildLowerFloor(set);
    buildUndercroft(set);
    buildWell(set);
    strewDeck(set);
    buildSouthEnd(set);
    // The bright square window high in the north wall, and a lamp in the corner.
    const wall = SIDE.north;
    solid.block([19.2, 3.5, wall], [21, 5.2, wall + 0.14], PAINTS.whitePlain, { edge: 0.06, skip: "z" });
    solid.plate([[19.36, 3.66, wall + 0.15], [20.84, 3.66, wall + 0.15], [20.84, 5.04, wall + 0.15], [19.36, 5.04, wall + 0.15]], PAINTS.lamp);
    solid.block([19.6, 6.2, -12.4], [20.2, 7, -10.6], PAINTS.lamp, { edge: 0.1 });
  });
}

// The lit haze in the yellow room: thick and teal in the north, red at the columns.
export function buildYellowMist() {
  return [
    { at: [-24, 3.4, -13], size: 9, light: [0.1, 0.24, 0.245] }, { at: [-19, 5, -9], size: 7, light: [0.09, 0.22, 0.225] }, { at: [-20, 4.4, -16.4], size: 2.6, light: [0.24, 0.44, 0.46], drift: 0.2 },
    { at: [-19.8, 6.4, -11.5], size: 2.6, light: [0.22, 0.4, 0.42], drift: 0.2 }, { at: [-25.6, 2.4, 9.4], size: 5, light: [0.36, 0.085, 0.035] }, { at: [-23.6, 5.4, 8], size: 4, light: [0.22, 0.04, 0.02] },
    { at: [-28.4, -0.9, 12.4], size: 2.2, light: [0.18, 0.13, 0.12], drift: 0.2 }, { at: [-37.4, 2.6, -7.2], size: 1.9, light: [0.12, 0.12, 0.17], drift: 0.2 },
    { at: [-37.4, 2.6, 5.6], size: 1.9, light: [0.12, 0.12, 0.17], drift: 0.2 }, { at: [-37.4, 2.6, 18.4], size: 1.9, light: [0.12, 0.12, 0.17], drift: 0.2 },
  ];
}

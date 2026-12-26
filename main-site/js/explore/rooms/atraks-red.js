// Explore: the red room of Clarity Control: a deep crimson wall with a great mural
// of dark lines, rows of louvres overhead, heaps under brown cloth on the pale
// deck, and on the sunk floor six desks behind a striped screen.
import { arc } from "./atraks-builder.js";
import { bentScanner, clothHeap, fallenPlate, looseCables, slantShadow, stain, wreck } from "./atraks-heaps.js";
import { PAINTS, paintOf } from "./atraks-paints.js";
import { REGIONS } from "./atraks-pictures.js";
import { SIDE } from "./atraks-plan.js";
import { WELL, buildSideShell } from "./atraks-sides.js";
import { INK, archedMachine, cabinet, capsuleCrate, consoleDesk, floorMark, lampColumn, stripLamp, truss } from "./atraks-things.js";

const PIT = SIDE.pit;
const LIT = paintOf("#e8e6ff", { glow: 3 });
const WALL = paintOf("#9c1a14", { gloss: 0.4 });
const SOOT = paintOf("#1c0707", { gloss: 0.4 });
const DECK = paintOf("#b3a5a5", { gloss: 0.46, kind: "plates" });
const HOOD = paintOf("#cfc6c6", { gloss: 0.5 });
const BROWN_CLOTH = paintOf("#7a4f36", { gloss: 0.12, kind: "cloth" });
const DARK_CEILING = paintOf("#1d1213", { gloss: 0.4, kind: "plates" });
const SLOT_LIGHT = paintOf("#dfe4ff", { glow: 1.6 });
const TEAL_SCREEN = paintOf("#3fd6b4", { glow: 1.5, kind: "screen" });
const CONE = paintOf("#ffc070", { gloss: 0.1, kind: "glass", glow: 1.6 });

const LOOK = {
  wall: WALL, shadowWall: paintOf("#5a120d", { gloss: 0.4, glow: 0.04 }), cheek: paintOf("#a88f9c", { gloss: 0.42 }), deck: DECK, floor: PAINTS.maroon,
  front: PAINTS.darkRed, underLip: PAINTS.dark, rim: WALL, rimPaint: paintOf("#a82a1e", { gloss: 0.4 }), stripe: WALL, hasTwoStripes: true,
  hood: HOOD, gallery: PAINTS.darkPlain, pillar: paintOf("#8d8283", { gloss: 0.42 }), ceiling: DARK_CEILING, wellPaint: PAINTS.black,
  column: PAINTS.maroon, ring: WALL, hasCables: false, lit: LIT,
  northWall: paintOf("#a31a10", { gloss: 0.36 }), mural: "dialMural", muralAt: { x: 26.6, y: 3.5, wide: 17, tall: 7 }, muralInk: SOOT,
};

// The striped barrier: a white screen, bent round the island of desks.
function buildBarrier(set) {
  const { solid } = set;
  const steps = solid.pieces(30, 12);
  const region = REGIONS.barrier;
  const [middleX, middleZ, radius] = [22.6, 11.4, 5.2];
  const line = arc(middleX, middleZ, radius, -0.72, 1.42, steps);
  function topAt(share) {
    return PIT + 1.05 + 0.85 * Math.min(1, share * 3.4) * Math.min(1, (1 - share) * 8 + 0.4);
  }
  for (let step = 0; step < steps; step += 1) {
    const [fromX, fromZ] = line[step];
    const [toX, toZ] = line[step + 1];
    const from = step / steps;
    const to = (step + 1) / steps;
    const outX = ((fromX - middleX) / radius) * 0.09;
    const outZ = ((fromZ - middleZ) / radius) * 0.09;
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

// The dark well: rows of louvres with thin white slots, hung slanted, and low
// arched trusses across.
function buildWell(set) {
  const { solid } = set;
  const { north, south, west, east, top } = WELL;
  for (const x of [22.4, 25, 27.6, 30]) {
    for (let from = north + 1; from < south - 3; from += 4.8) {
      solid.push({ at: [x, top - 0.7, from], roll: 0.5 });
      solid.block([-0.42, 0, 0], [0.42, 0.12, 4], PAINTS.darkPlain, { skip: "Y" });
      const slots = solid.pieces(22, 12);
      for (let slot = 0; slot < slots; slot += 1) {
        if (slot % 6 !== 5) {
          const z = 0.2 + (slot / slots) * 3.7;
          solid.plate([[-0.3, -0.008, z], [-0.02, -0.008, z], [-0.02, -0.008, z + 0.07], [-0.3, -0.008, z + 0.07]], SLOT_LIGHT);
          solid.plate([[0.06, -0.008, z], [0.32, -0.008, z], [0.32, -0.008, z + 0.07], [0.06, -0.008, z + 0.07]], SLOT_LIGHT);
        }
      }
      solid.pop();
    }
  }
  for (let z = north + 3.2; z < south; z += 4.8) {
    truss(set, [west, top - 0.1, z], [east, top - 0.1, z], 0.5, { paint: PAINTS.darkRed, bay: 1.1, thick: 0.08 });
  }
  stripLamp(set, [31.9, SIDE.ceiling - 0.14, north + 2], [31.9, SIDE.ceiling - 0.14, south - 2], 0.16, LIT, PAINTS.dark);
}

// Six desks back to back on the sunk floor, and what is painted there.
function buildSunkFloor(set) {
  for (const [x, z, turn, isDark] of [[20.9, 8.2, -Math.PI / 2, true], [20.9, 10.8, -Math.PI / 2, false], [23.1, 8.2, Math.PI / 2, false], [23.1, 10.8, Math.PI / 2, true]]) {
    consoleDesk(set, { x, y: PIT, z, turn, isDark });
  }
  consoleDesk(set, { x: 22, y: PIT, z: 12.9, turn: 0, hasBoard: true });
  consoleDesk(set, { x: 22, y: PIT, z: 6.1, turn: Math.PI, isDark: true });
  buildBarrier(set);
  floorMark(set, "floorEmblem", 24.6, 2.2, 4.6, 4.6, PIT, INK.black, 0.3);
  for (const x of [24.6, 25.3, 26]) {
    set.solid.plate([[x, PIT + 0.012, 5.4], [x + 0.3, PIT + 0.012, 5.4], [x - 0.5, PIT + 0.012, 1], [x - 0.8, PIT + 0.012, 1]], PAINTS.softLamp);
  }
  consoleDesk(set, { x: 29.3, y: PIT, z: 2, turn: -Math.PI / 2 });
}

// What stands and lies on the deck.
function strewDeck(set) {
  const { solid } = set;
  archedMachine(set, { x: 33.8, z: 0.6, turn: -Math.PI / 2, hasPipe: 6.9 });
  clothHeap(set, { x: 33.2, z: -2.4, wide: 2.2, deep: 2.8, tall: 1.9, seed: 1, paint: BROWN_CLOTH });
  clothHeap(set, { x: 33.7, z: 11.6, wide: 2.2, deep: 3.6, tall: 1.6, seed: 4, paint: BROWN_CLOTH });
  clothHeap(set, { x: 16, z: 18.4, wide: 2.6, deep: 2.2, tall: 1.9, seed: 7, turn: 0.4, paint: BROWN_CLOTH });
  clothHeap(set, { x: 17.6, z: -14.6, wide: 2.2, deep: 2, tall: 1.7, seed: 11, paint: BROWN_CLOTH });
  bentScanner(set, { x: 33, z: 24.6, turn: -Math.PI / 2 - 0.5, tall: 2.5, cone: CONE });
  capsuleCrate(set, { x: 15, z: 3.6, turn: 0.1, paint: PAINTS.dark, long: 2.2 });
  capsuleCrate(set, { x: 34, z: -13.6, turn: 0.1, long: 2.4, paint: PAINTS.dark });
  consoleDesk(set, { x: 20.6, z: -14, turn: 0.2, hasBoard: true });
  consoleDesk(set, { x: 28.4, z: -14.4, turn: -0.2, isDark: true });
  cabinet(set, { x: 23.2, z: -15.4, wide: 1.5, tall: 2 });
  cabinet(set, { x: 30.6, z: -15.4, wide: 1.6 });
  for (const x of [15.4, 32]) {
    solid.block([x - 0.9, 0, -16.6], [x + 0.9, 1.1, -15.7], WALL, { edge: 0.06, skip: "y" });
    solid.block([x - 0.7, 0.2, -15.72], [x + 0.7, 0.9, -15.68], PAINTS.darkRed, { skip: "z" });
  }
  for (const z of [-4.4, 8.6]) {
    lampColumn(set, { x: 19.6, z, foot: PIT, head: WELL.top, body: PAINTS.maroon, wide: 1.4, deep: 1.1 });
  }
  // The teal screen high beside the way in from the hall.
  const wall = SIDE.north;
  solid.block([19.3, 3.9, wall], [21.7, 5.9, wall + 0.24], PAINTS.dark, { edge: 0.12, skip: "z" });
  solid.picture([20.5, 4.9, wall + 0.25], [1, 0, 0], [0, 0.8, 0], TEAL_SCREEN, REGIONS.consoleThree);
  for (const [x, z, turn, size] of [[15.4, -10.6, 0.3, 0.5], [20.4, -10.2, 1.4, 0.42], [28.6, -11, 2.2, 0.46], [32.4, 5, 0.8, 0.4], [26, 22.4, 3, 0.5], [16.4, 12.6, 1.9, 0.44]]) {
    wreck(set, { x, z, turn, size });
  }
  looseCables(set, [[31.6, -9], [32, -5.6], [31.3, -1]], { count: 2 });
  looseCables(set, [[17, 22], [19.4, 23.2], [22, 22.4]], { count: 2 });
  stain(set, 16, -5, 2.6, 2.6, 0, SOOT, 0.7);
  stain(set, 32, 14.4, 2.4, 3, 0, SOOT, 2);
  fallenPlate(set, { x: 30, y: 0.03, z: 23.6, turn: 0.5, tip: 0.04, wide: 1.4, deep: 0.9, paint: PAINTS.darkRed });
  slantShadow(set, [[13, 1.6], [18, 3.4], [18, 13.4], [13, 13.4]], 0.007, 0.75);
  slantShadow(set, [[13, 20], [24, 24], [31, 33], [16, 34]], 0.007, 0.6);
  consoleDesk(set, { x: 20.4, z: 34.4, turn: Math.PI - 0.36, isDark: true });
  consoleDesk(set, { x: 28, z: 34.5, turn: Math.PI + 0.36, isDark: true });
}

// The whole red room.
export function buildRed(set) {
  buildSideShell(set, LOOK);
  buildWell(set);
  buildSunkFloor(set);
  strewDeck(set);
}

// The lit haze in the red room.
export function buildRedMist() {
  return [
    { at: [28, 5.2, 0], size: 7, light: [0.09, 0.016, 0.012] }, { at: [27, 4, -12], size: 7, light: [0.07, 0.01, 0.008] }, { at: [33.8, 1.5, 0.6], size: 2, light: [0.3, 0.13, 0.03], drift: 0.2 },
    { at: [37.4, 2.6, -7.2], size: 1.9, light: [0.12, 0.11, 0.18], drift: 0.2 }, { at: [37.4, 2.6, 5.6], size: 1.9, light: [0.12, 0.11, 0.18], drift: 0.2 }, { at: [37.4, 2.6, 18.4], size: 1.9, light: [0.12, 0.11, 0.18], drift: 0.2 },
    { at: [20.5, 4.9, -16], size: 1.8, light: [0.02, 0.16, 0.12], drift: 0.2 },
  ];
}

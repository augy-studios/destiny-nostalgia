// Explore: the walkway round the exo in the laboratory of Clarity Control: a dirty
// deck at the height of the hall with a round hole for the tank, a grated strip
// round that, mossy plates that lie loose, and what was left standing on it.
import { arc, smoothLine } from "./atraks-builder.js";
import { cableCoil, clothHeap, fallenChair, fallenPlate, looseCables, slantShadow, stain, wreck } from "./atraks-heaps.js";
import { PAINTS, paintOf } from "./atraks-paints.js";
import { EXO, HALL, LAB, RING } from "./atraks-plan.js";
import { consoleDesk, hose, placed, softShadow, truss } from "./atraks-things.js";

const HALF_TURN = Math.PI;
const BLACK_CLOTH = paintOf("#2b2927", { gloss: 0.28, kind: "cloth" });
const SOOT = paintOf("#0f0d0a", { gloss: 0.4 });
const RUST_BROWN = paintOf("#5a3016", { gloss: 0.25 });
// How far round the ring the grate and the moss go, from the north-east corner of
// its mouth: a quarter turn is south.
const GRATE = [-0.76, HALF_TURN + 0.76];
const MOSS = [-0.7, HALF_TURN + 0.7];

// A place on the ring.
function spot(angle, radius) {
  return [EXO.x + Math.cos(angle) * radius, EXO.z + Math.sin(angle) * radius];
}

// The dirty deck, its front edges and what carries it.
function buildDeck(set) {
  const { solid } = set;
  const { hole, mouth, north, basin } = RING;
  const steps = solid.pieces(44, 22);
  const start = Math.atan2(mouth.south - EXO.z, mouth.inner);
  const rim = arc(EXO.x, EXO.z, hole, start, HALF_TURN - start, steps);
  const hallEdge = HALL.south - 0.58;
  const line = [[basin, hallEdge], [basin, north], [mouth.outer, north], ...rim, [-mouth.outer, north], [-basin, north], [-basin, hallEdge]];
  solid.floor([...line, [LAB.west, hallEdge], [LAB.west, LAB.south], [LAB.east, LAB.south], [LAB.east, hallEdge]], 0, PAINTS.filth);
  solid.sweep([[-0.2, -0.5, PAINTS.dark, 0.5], [0.02, -0.34, PAINTS.oldSteel, 0.7], [0.02, -0.02, PAINTS.oldSteel], [0, 0, null]], [...line].reverse(), { isFlipped: false });
  // Struts from the walls of the basin up to the rim, two of them torn.
  for (let index = 0; index < 11; index += 1) {
    const angle = -0.6 + (index / 10) * (HALF_TURN + 1.2);
    const [nearX, nearZ] = spot(angle, hole + 0.16);
    const [farX, farZ] = spot(angle, 6.9);
    const isTorn = index === 3 || index === 8;
    if (isTorn) {
      const [midX, midZ] = spot(angle + 0.1, 5.6);
      solid.bar([farX, LAB.floor + 0.2, farZ], [midX, -1.1, midZ], 0.14, PAINTS.oldSteel);
    } else {
      solid.bar([farX, LAB.floor + 0.2, farZ], [nearX, -0.3, nearZ], 0.14, PAINTS.oldSteel);
      solid.bar([nearX, LAB.floor, nearZ], [nearX, -0.2, nearZ], 0.16, PAINTS.oldSteel);
    }
  }
  truss(set, [-mouth.outer, -0.3, north + 0.1], [-basin, -0.3, north + 0.1], 0.7, { paint: PAINTS.oldSteel, bay: 0.8, thick: 0.08 });
  truss(set, [mouth.outer, -0.3, north + 0.1], [basin, -0.3, north + 0.1], 0.7, { paint: PAINTS.oldSteel, bay: 0.8, thick: 0.08 });
}

// The grated strip, a dark kerb, and the mossy plates.
function buildPlates(set) {
  const { solid } = set;
  const { hole, grate, moss } = RING;
  const { x, z } = EXO;
  const [from, to] = GRATE;
  solid.lathe(x, z, [[hole + 0.02, -0.02, PAINTS.steel], [hole + 0.02, 0.1, PAINTS.steel], [hole + 0.1, 0.12, null]].reverse(), 60, { from, to, isInside: true });
  solid.lathe(x, z, [[grate + 0.12, 0, PAINTS.darkPlain], [grate + 0.12, 0.09, PAINTS.darkPlain], [grate, 0.09, PAINTS.dark], [grate - 0.02, 0.055, PAINTS.grate], [hole + 0.1, 0.055, PAINTS.steel], [hole + 0.1, 0.12, PAINTS.steel], [hole + 0.02, 0.12, null]], 60, { from, to });
  // Bars across the grate, as wide as one frame of it.
  const bars = 26;
  for (let bar = 0; bar <= bars; bar += 1) {
    const angle = from + (bar / bars) * (to - from);
    const [nearX, nearZ] = spot(angle, hole + 0.1);
    const [farX, farZ] = spot(angle, grate);
    solid.bar([nearX, 0.055, nearZ], [farX, 0.055, farZ], 0.06, PAINTS.oldSteel);
  }
  // The plates lie at uneven heights, two are torn off and lie askew.
  const count = 9;
  for (let plate = 0; plate < count; plate += 1) {
    const share = (MOSS[1] - MOSS[0]) / count;
    const start = MOSS[0] + plate * share + 0.012;
    const end = start + share - 0.024;
    const height = 0.05 + (plate % 3) * 0.012;
    if (plate === 2 || plate === 6) {
      const [midX, midZ] = spot((start + end) / 2, 6.7);
      solid.push({ at: [midX, 0.1, midZ], turn: -(start + end) / 2 + 0.3, roll: 0.1 });
      solid.block([-0.8, 0, -1.2], [0.75, 0.05, 1.1], PAINTS.moss, { edge: 0.012 });
      solid.pop();
    } else {
      const outer = moss - 0.12 + (plate % 2) * 0.2;
      solid.lathe(x, z, [[outer, 0, PAINTS.oldSteel], [outer, height, PAINTS.moss], [grate + 0.16, height, null]], 64, { from: start, to: end });
    }
  }
}

// What stands and lies on the deck: a black heap under cloth, a vent box, chairs,
// a yellow machine on its side, plates, cables, dirt.
function strew(set) {
  const { solid } = set;
  clothHeap(set, { x: -7.2, z: 16.4, wide: 2.8, deep: 2.6, tall: 2.3, seed: 3, paint: BLACK_CLOTH });
  clothHeap(set, { x: 7.6, z: 17.9, wide: 2.8, deep: 2.4, tall: 1.9, seed: 8, paint: BLACK_CLOTH });
  for (const [x, z, turn] of [[-9.6, 8.2, 0.2], [9.8, 9.6, -0.3]]) {
    placed(set, { at: [x, 0, z], turn }, () => {
      softShadow(set, -0.7, -0.6, 0.7, 0.6, 0, 0.9);
      solid.block([-0.7, 0.12, -0.55], [0.7, 1.2, 0.55], PAINTS.grey, { edge: 0.08 });
      solid.block([-0.5, 0, -0.4], [0.5, 0.14, 0.4], PAINTS.black, { skip: "yY" });
      for (const side of [-1, 1]) {
        for (let slat = 0; slat < 6; slat += 1) {
          const face = side * 0.555;
          solid.block([-0.56, 0.26 + slat * 0.14, Math.min(face, face + side * 0.03)], [0.56, 0.32 + slat * 0.14, Math.max(face, face + side * 0.03)], PAINTS.darkPlain, { skip: "xX" });
        }
      }
    });
  }
  // A machine that fell over the grate: a dark hood with a white pipe round it.
  placed(set, { at: [-5.7, 0.06, 11.4], turn: 1.35 }, () => {
    softShadow(set, -1.1, -0.6, 1.1, 0.6, 0.02, 0.9);
    solid.block([-1.05, 0, -0.42], [1.05, 0.16, 0.42], PAINTS.grate, { edge: 0.03, skip: "y" });
    solid.push({ at: [0, 0.14, -0.3], tip: -0.3 });
    solid.block([-1, 0, -0.12], [1, 0.95, 0.06], PAINTS.darkPlain, { edge: 0.05 });
    solid.pipe([[-0.96, 0.98, 0], [0.86, 0.98, 0], [1.06, 0.86, 0], [1.1, 0.5, 0.08], [1.06, 0.1, 0.24], [0.9, 0.02, 0.4]], 0.075, 8, PAINTS.whitePlain);
    solid.pop();
  });
  fallenChair(set, { x: -8.6, z: 10.4, turn: 0.6 });
  fallenChair(set, { x: 8.6, z: 13.2, turn: 2.4, paint: PAINTS.dark });
  fallenChair(set, { x: 10.6, z: 6.8, turn: 1.1 });
  consoleDesk(set, { x: -3.6, z: 19.8, turn: 0, isDark: true });
  consoleDesk(set, { x: 4, z: 19.9, turn: 0.1 });
  for (const [x, z, turn, tip, paint] of [[-8.4, 13.6, 0.4, 0.05, PAINTS.oldSteel], [8.2, 16.2, 1.2, 0.06, PAINTS.grey], [6.2, 18.9, -0.4, 0.05, PAINTS.oldSteel], [-10.6, 12, 1.5, 0.08, PAINTS.darkPlain], [8.6, 7.9, 0.2, 0.07, PAINTS.oldSteel]]) {
    fallenPlate(set, { x, y: 0.06, z, turn, tip, paint });
  }
  for (const [x, z, turn] of [[-10.4, 6.2, 1], [10.6, 15.4, 2.2], [-6.2, 19.7, 0.2]]) {
    wreck(set, { x, z, turn, size: 0.44 });
  }
  looseCables(set, [[-11.3, 9.6], [-9.8, 12.2], [-9.9, 14.6], [-7.6, 17.6], [-5.6, 19.4]], { count: 4, thick: 0.05 });
  looseCables(set, [[11.2, 17.6], [9.4, 15], [9.9, 11.6], [8.2, 9.4], [6.4, 7.4]], { count: 4, thick: 0.05 });
  cableCoil(set, { x: 1.6, z: 19.4, radius: 0.62, tail: [[-1.4, -0.4], [-2.6, 0.2]] });
  for (const [x, z, wide, deep, ink, turn] of [[-9.6, 14.6, 4, 3.4, SOOT, 0.3], [-10, 9.4, 3, 3.4, RUST_BROWN, 1.2], [9.6, 14.4, 3.6, 3.8, SOOT, 2], [9.8, 8, 3, 2.8, RUST_BROWN, 0.6], [0.4, 19.8, 4, 1.9, SOOT, 0], [-6.4, 17.8, 2.6, 2.4, RUST_BROWN, 1.6], [7, 17, 2.4, 2.6, RUST_BROWN, 2.6]]) {
    stain(set, x, z, wide, deep, 0.068, ink, turn);
  }
  // Shadows of the pillars that lie across the deck.
  for (const side of [-1, 1]) {
    for (const [near, far] of [[7.2, 7.6], [9.2, 9.7], [11.4, 12.4], [16.4, 17.3]]) {
      const corners = [[side * 12, far], [side * 8, far + 2.2], [side * 8, near + 1.9], [side * 12, near]];
      if (side > 0) {
        corners.reverse();
      }
      slantShadow(set, corners, 0.006, 0.7);
    }
  }
  // What is left of the railing round the hole: bent posts and a torn rail.
  for (const [from, to, sag] of [[0.35, 0.95, 0.3], [2.1, 2.75, 0.45]]) {
    const line = [0, 0.25, 0.5, 0.75, 1].map((share) => {
      const [x, z] = spot(from + (to - from) * share, RING.hole + 0.24 + Math.sin(share * 5) * 0.1);
      return [x, 1 - sag * Math.sin(share * Math.PI) - share * 0.16, z];
    });
    solid.pipe(smoothLine(line, solid.pieces(4, 2)), 0.035, 6, PAINTS.steel);
    for (const [x, y, z] of [line[0], line[2], line[4]]) {
      solid.pipe([[x, 0.05, z], [x + 0.05, y * 0.5, z - 0.06], [x, y, z]], 0.03, 5, PAINTS.steel);
    }
  }
  // Loops of black cable that hang into the picture from above.
  for (const [x, z, to] of [[-7.8, 14.8, -4.4], [-8.4, 9.2, -5.4], [8, 11.2, 5], [7.4, 17.4, 3.6]]) {
    hose(set, [[x, LAB.ceiling, z], [x * 0.98, 5, z + 0.1], [x * 0.9, 3.4, z - 0.4], [(x + to) / 2, 2.6, z - 1], [to, 3.6, z - 1.2], [to * 0.8, 5.4, z - 1.4], [to * 0.7, LAB.ceiling, z - 1.4]], 0.09, PAINTS.cable, 10);
  }
}

// The whole walkway.
export function buildRing(set) {
  buildDeck(set);
  buildPlates(set);
  strew(set);
}

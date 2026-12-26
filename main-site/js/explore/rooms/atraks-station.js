// Explore: the hall of the Morning Star. A round dark deck far out in the middle
// (atraks-stage.js), a white floor deep under it with grey crates, red balconies
// along the side walls (atraks-balconies.js), the pods at the south end
// (atraks-lifts.js) and a wide window full of Europa.
import { buildBalconies, buildSide } from "./atraks-balconies.js";
import { buildLifts } from "./atraks-lifts.js";
import { PAINTS, paintOf } from "./atraks-paints.js";
import { FLOOR, ISLAND_HEIGHT, LANDING, LEDGE_SOUTH, SLOPE, UPPER, WINDOW, WING } from "./atraks-plan.js";
import { fallenPlate, looseCables, stain, tallCase, wreck } from "./atraks-heaps.js";
import { buildStage } from "./atraks-stage.js";
import { INK, capsuleCrate, floorMark, placed, softShadow, truss, wallMark } from "./atraks-things.js";

const PILLAR = paintOf("#39404f", { gloss: 0.5, kind: "plates" });
const MOUND = paintOf("#77788a", { gloss: 0.45, kind: "plates" });
const DECK_WHITE = paintOf("#8f93a0", { gloss: 0.5, kind: "plates" });
const CASE = paintOf("#30343e", { gloss: 0.5, kind: "plates" });
const CONE = paintOf("#4b4a50", { gloss: 0.45, kind: "plates" });
const COLUMN = paintOf("#3d404c", { gloss: 0.4, kind: "plates" });
const PIPE = paintOf("#5c5140", { gloss: 0.6, metal: 0.6 });
const ROOF_RED = paintOf("#5e221c", { gloss: 0.4, kind: "plates" });
const PALE_LAMP = paintOf("#eef0ff", { glow: 2.6 });

// The one round dark pillar that holds the roof, east of the deck, on a pale mound.
function buildPillar(set) {
  const { solid } = set;
  const x = 13.5;
  const z = -12;
  softShadow(set, x - 2.7, z - 2.7, x + 2.7, z + 2.7, 0, 0.7, 0.8);
  solid.lathe(x, z, [
    [3, 0, MOUND, 0.7], [2.92, 0.2, MOUND], [2.3, 0.5, MOUND], [1.7, 0.95, MOUND], [1.46, 1.1, PAINTS.dark], [1.46, 1.3, PILLAR], [1.3, 1.5, PILLAR], [1.2, 3, PILLAR], [1.12, 6, PILLAR], [1.12, 9, PAINTS.dark], [1.18, 9.02, PAINTS.dark], [1.18, 9.3, PILLAR],
    [1.14, 9.32, PILLAR], [1.2, 12, PILLAR], [1.4, 14.6, PILLAR], [1.9, 17, PILLAR], [2.8, 19, PILLAR], [4.2, 20.6, null],
  ], 32, { isRound: true });
  for (const [angle, foot, head] of [[0.4, 1.5, 9], [1.9, 1.5, 9], [3.4, 1.5, 9], [4.9, 1.5, 9], [1.1, 9.3, 14.4], [3.2, 9.3, 14.4], [5.3, 9.3, 14.4]]) {
    solid.pipe([[x + Math.cos(angle) * 1.24, foot, z + Math.sin(angle) * 1.24], [x + Math.cos(angle) * 1.16, (foot + head) / 2, z + Math.sin(angle) * 1.16], [x + Math.cos(angle) * 1.14, head, z + Math.sin(angle) * 1.14]], 0.03, 5, PAINTS.darkPlain);
  }
  wallMark(set, "logo", [x - 0.4, 3.4, z + 1.18], 1.3, 1, INK.grey, -0.2);
}

// The column where the eastern balcony bends, with upright pipes on its corner.
function buildColumn(set) {
  const { solid } = set;
  const top = UPPER + WING.ceiling;
  solid.block([14.7, 0, 11.7], [17, top, 15.6], COLUMN, { edge: 0.2, skip: "yYX" });
  for (const [x, z, radius, paint] of [[14.2, 12.3, 0.22, PIPE], [14.2, 13, 0.26, PAINTS.oldSteel], [14.35, 13.5, 0.15, PAINTS.steel]]) {
    const profile = [[radius, 0, paint]];
    for (let height = 2.2; height < top - 1; height += 2.6) {
      profile.push([radius, height, PAINTS.steel], [radius * 1.35, height + 0.05, PAINTS.steel], [radius * 1.35, height + 0.42, PAINTS.darkPlain], [radius, height + 0.48, paint]);
    }
    profile.push([radius, top, null]);
    solid.lathe(x, z, profile, 14);
  }
}

// The low dark island west of the stem: a leaning wall in soft bends, a white rim.
function buildIsland(set) {
  const { solid } = set;
  const line = [[-17, -3.8], [-12, -3.9], [-10.7, -3.4], [-10.1, -2.2], [-9.9, 1.4], [-10.3, 4.2], [-11.2, 6], [-12.6, 7.4], [-14.2, 8.4], [-15.6, 9.6], [-17, 11.2]];
  solid.sweep([[-1.5, 0, CONE, 0.6], [-0.3, 1.9, PAINTS.greyPlain], [-0.32, 2.1, PAINTS.greyPlain], [-0.12, ISLAND_HEIGHT - 0.04, PAINTS.greyPlain], [0.1, ISLAND_HEIGHT, null]], line);
  solid.floor(line, ISLAND_HEIGHT, PAINTS.greyPlain);
}

// A sunk hatch in the white floor, with an orange line round it.
function floorHatch(set, west, east, north, south) {
  const { solid } = set;
  solid.floor([[west, north], [east, north], [east, south], [west, south]], 0.012, PAINTS.grey);
  const line = [[west, north], [east, north], [east, south], [west, south]];
  line.forEach(([x, z], index) => {
    const [toX, toZ] = line[(index + 1) % 4];
    solid.block([Math.min(x, toX) - 0.12, 0, Math.min(z, toZ) - 0.12], [Math.max(x, toX) + 0.12, 0.1 + 0.006 * (index % 2), Math.max(z, toZ) + 0.12], PAINTS.orange, { skip: "y" });
  });
  const middle = (west + east) / 2;
  solid.block([middle - 0.05, 0, north + 0.2], [middle + 0.05, 0.085, south - 0.2], PAINTS.dark, { skip: "y" });
  for (const share of [0.33, 0.67]) {
    const z = north + (south - north) * share;
    solid.block([west + 0.2, 0, z - 0.05], [east - 0.2, 0.07, z + 0.05], PAINTS.dark, { skip: "y" });
  }
}

// Big dark cases, red print before the eastern bay, torn plates, cables, and broken
// struts that hang under the deck.
function buildRubble(set) {
  const { solid } = set;
  for (const [x, z, turn] of [[13.8, 0.6, 0.5], [6.4, -3.6, -0.4], [15, -20.6, 1.1], [-12.6, -8.8, 0.9], [4.6, 7.4, 2.2]]) {
    tallCase(set, { x, z, turn, tall: 2, wide: 2.1, deep: 2.7, paint: CASE, rim: PAINTS.grey });
  }
  floorMark(set, "floorSweep", 14, -5.6, 6, 4.4, 0, INK.red, Math.PI / 2);
  floorMark(set, "holes", 18.6, -7, 2.6, 1.2, 0, INK.grey, Math.PI / 2);
  for (const [x, z, turn, tip, wide] of [[8.8, -4.6, 0.6, 0.1, 1.8], [11.8, -15.4, 2, 0.14, 1.5], [9.6, 9.6, 1.1, 0.08, 2], [-5.4, 3.4, 0.3, 0.1, 1.6], [3.4, -18.4, 2.6, 0.12, 1.7]]) {
    fallenPlate(set, { x, y: 0.05, z, turn, tip, wide, deep: 1, paint: PAINTS.oldSteel });
  }
  for (const [x, z, turn, size] of [[11.6, -2.2, 0.4, 0.5], [7.6, -9.4, 1.4, 0.44], [16.2, -3.8, 2.6, 0.4], [-7.6, -2.8, 0.9, 0.5], [2, 9.4, 3, 0.42], [10.4, 13.6, 1.9, 0.5]]) {
    wreck(set, { x, z, turn, size });
  }
  looseCables(set, [[16, -10.4], [13.4, -8.4], [11.2, -8.8], [8.6, -7.4]], { count: 3 });
  looseCables(set, [[9.2, 2.4], [11.4, 3.6], [12.4, 6.4], [14.6, 8]], { count: 2 });
  for (const [x, z, wide, turn] of [[12.4, -4.6, 3.4, 0.4], [8.2, 11.6, 3.6, 1.2], [-6, -4.8, 3.6, 2]]) {
    stain(set, x, z, wide, wide * 0.8, 0.002, INK.black, turn);
  }
  // The struts: bent, with loose ends.
  for (const [fromX, fromZ, toX, toZ, low] of [[8.6, 3, 9.9, 1.6, 3.2], [7.4, -6.4, 8.8, -7.2, 3.8], [2.8, 9.2, 3.4, 10.8, 3.5], [-6.8, 7, -8, 8, 3.6]]) {
    solid.bar([fromX, UPPER - 0.7, fromZ], [toX, low, toZ], 0.16, PAINTS.oldSteel);
    solid.bar([fromX + 0.6, UPPER - 0.7, fromZ + 0.3], [(fromX + toX) / 2, (low + UPPER) / 2, (fromZ + toZ) / 2], 0.1, PAINTS.oldSteel);
  }
}

// The white floor deep below, and what stands on it.
function buildLowerFloor(set) {
  const { solid } = set;
  const { half, north, south } = FLOOR;
  solid.floor([[-half, north], [half, north], [half, south], [-half, south]], 0, DECK_WHITE);
  floorHatch(set, 5.9, 11.7, -17.6, -6.6);
  floorHatch(set, -11.2, -5.2, -17.6, -6.6);
  floorMark(set, "floorEmblem", 0, -20.6, 6, 5.6, 0, INK.red);
  for (const [x, z, size, turn] of [[-7.4, 10.6, 5.4, 0.3], [6.6, 16.4, 4.6, 0.8], [10.8, -1.2, 3.6, 0.2], [-1.4, -14.6, 5, 0.5]]) {
    floorMark(set, "star", x, z, size, size, 0, INK.black, turn);
  }
  floorMark(set, "logo", -4.8, 8.4, 2.6, 2, 0, INK.grey, 0.4);
  floorMark(set, "letters", 9.6, 9.8, 5, 0.6, 0, INK.grey, -0.2);
  floorMark(set, "letters", -6.6, 17.6, 4, 0.5, 0, INK.grey, 0.5);
  floorMark(set, "arrowSign", 6.2, 1.4, 3, 0.8, 0, INK.grey, -1.2);
  // Long seams, as between the big plates of the floor.
  for (const [fromX, fromZ, toX, toZ] of [[-3.2, 5.6, -3.2, 20], [4.8, 5.4, 6.8, 20], [-8, 5.4, 12, 7.4], [-3, 14.6, 9, 14.6]]) {
    solid.bar([fromX, 0.004, fromZ], [toX, 0.004, toZ], 0.05, PAINTS.greyPlain);
  }
  const crates = [
    [-9.6, 13, 0.36, 3.9, PAINTS.grey], [2.2, 12.5, 1.24, 4.2, PAINTS.grey], [9.7, 4, 0.12, 3.4, PAINTS.grey], [-13.2, -20.6, 1.4, 4, PAINTS.dark], [12.6, -21.4, 0.3, 3.4, PAINTS.whitePlain], [2.6, -13.6, -0.8, 2.6, PAINTS.grey],
  ];
  for (const [x, z, turn, long, paint] of crates) {
    capsuleCrate(set, { x, z, turn, long, wide: 2, tall: 2, paint });
  }
  buildRubble(set);
  // The low case with holes in its lid, and small ones.
  for (const [x, z, turn, wide, tall] of [[-0.6, 17, 0.5, 2.2, 1.3], [-12.8, 14.8, 0.2, 1.2, 0.8], [11.4, 17.6, 0.6, 1.3, 1], [13.4, 7, 0.2, 1.1, 0.9]]) {
    placed(set, { at: [x, 0, z], turn }, () => {
      softShadow(set, -wide / 2, -wide / 2, wide / 2, wide / 2, 0, 0.8);
      solid.block([-wide / 2, 0, -wide / 2], [wide / 2, tall, wide / 2], PAINTS.greyPlain, { edge: 0.14, skip: "y" });
      solid.block([-wide / 2 + 0.2, tall, -wide / 2 + 0.2], [wide / 2 - 0.2, tall + 0.03, wide / 2 - 0.2], PAINTS.grate, { skip: "y" });
    });
  }
  // Two leaning machines north of the stem.
  for (const [x, turn] of [[-2.2, 0.3], [2.8, -0.4]]) {
    placed(set, { at: [x, 0, -8.6], turn }, () => {
      softShadow(set, -0.8, -1.2, 0.8, 1.2, 0, 0.7);
      solid.bar([0, 0.1, 1.3], [0, 3, -0.8], 0.8, PAINTS.whitePlain);
      solid.block([-0.9, 0, 0.6], [0.9, 0.7, 1.7], PAINTS.dark, { edge: 0.12, skip: "y" });
      solid.block([-0.7, 1.4, -1], [0.7, 2.6, -0.2], PAINTS.machine, { edge: 0.12 });
    });
  }
  // Loose cables on the floor.
  solid.pipe([[-4.4, 0.1, 1.6], [-5.6, 0.06, 2.6], [-6.4, 0.06, 4.6], [-8.4, 0.06, 5.2], [-9.2, 0.06, 8]], 0.06, 6, PAINTS.cable);
  solid.pipe([[4.3, 0.1, 2], [6, 0.06, 2.2], [7.2, 0.06, 0.4], [9.4, 0.06, 0.2], [12.4, 0.1, -4]], 0.06, 6, PAINTS.cable);
}

// The north end: a dark wall, and over it the window with its bent frame.
function buildWindow(set) {
  const { solid, marks } = set;
  const { half, north } = FLOOR;
  const { z, foot, head } = WINDOW;
  const wide = WINDOW.half;
  solid.plate([[-half, 0, north], [half, 0, north], [half, foot, north], [-half, foot, north]], PAINTS.dark);
  for (const x of [-12.6, -4.2, 4.2, 12.6]) {
    solid.block([x - 3.4, 0.4, north], [x + 3.4, 4.6, north + 0.24], PAINTS.machine, { edge: 0.1, skip: "z" });
  }
  solid.block([-half, foot - 0.4, z], [half, foot, north + 0.3], PAINTS.dark, { edge: 0.1, skip: "xXz" });
  const [topX, topY] = SLOPE.top;
  const footY = SLOPE.foot[1];
  const line = [[-wide, foot], [-wide, footY - 0.2], [-topX, topY - 0.4], [topX, topY - 0.4], [wide, footY - 0.2], [wide, foot]];
  for (let index = 0; index < line.length - 1; index += 1) {
    solid.bar([...line[index], z], [...line[index + 1], z], 0.5, PAINTS.dark);
  }
  // Thin bars before the glass, bent at the corners.
  solid.pipe([[-wide, 14.6, z], [-8.4, 14.6, z], [-4.8, 17.8, z], [7.6, 18.2, z], [11, 14.9, z], [wide, 14.9, z]], 0.12, 8, PAINTS.darkPlain);
  for (const side of [-1, 1]) {
    solid.pipe([[side * topX, topY - 0.6, z], [side * 8.2, 14.7, z]], 0.1, 8, PAINTS.darkPlain);
    solid.pipe([[side * 13.4, 18.6, z], [side * 12.8, 14.8, z]], 0.09, 8, PAINTS.darkPlain);
    truss(set, [side * 14.4, foot, z - 0.7], [side * 14.4, footY, z - 0.7], 0.9, { paint: PAINTS.oldSteel, bay: 1.8 });
  }
  marks.plate([[-half, foot, z - 0.05], [half, foot, z - 0.05], [half, head + 0.8, z - 0.05], [-half, head + 0.8, z - 0.05]], PAINTS.glass);
}

// The red middle of the roof with half a ball of glass and light in it.
function buildRoof(set) {
  const { solid } = set;
  const [topX, topY] = SLOPE.top;
  const z = WINDOW.z;
  solid.plate([[-topX - 0.8, topY, z], [topX + 0.8, topY, z], [topX + 0.8, topY, LEDGE_SOUTH], [-topX - 0.8, topY, LEDGE_SOUTH]], ROOF_RED);
  for (const side of [-1, 1]) {
    solid.block([side * topX - 0.3, topY - 0.4, z], [side * topX + 0.3, topY + 0.1, LEDGE_SOUTH - 1.4], PAINTS.dark, { edge: 0.1, skip: "YzZ" });
    solid.block([side * 4.6 - 0.07, topY - 0.05, z], [side * 4.6 + 0.07, topY, LEDGE_SOUTH - 1.4], PAINTS.darkPlain, { skip: "YzZ" });
  }
  for (let at = -23; at < 36; at += 5.4) {
    solid.block([-topX, topY - 0.06, at - 0.06], [topX, topY, at + 0.06], PAINTS.darkPlain, { skip: "YxX" });
  }
  const at = -6;
  const ball = [];
  for (let step = 0; step <= 12; step += 1) {
    const angle = (step / 12) * Math.PI * 0.5;
    ball.push([Math.sin(angle) * 5.4, topY + 0.4 - Math.cos(angle) * 3, PAINTS.white]);
  }
  solid.lathe(0, at, ball, 56, { isRound: true });
  solid.lathe(0, at, [[5.4, topY - 0.3, PAINTS.dark], [6, topY - 0.26, PAINTS.dark], [6, topY, null]], 56);
  solid.lathe(0, at, [[0, topY - 2.64, PALE_LAMP], [2, topY - 2.44, PALE_LAMP], [2.14, topY - 2.2, null]], 32);
}

export function buildStation(set) {
  buildLowerFloor(set);
  buildStage(set);
  buildSide(set, true);
  placed(set, { isMirrored: true }, () => { buildSide(set, false); });
  buildBalconies(set);
  buildIsland(set);
  buildPillar(set);
  buildColumn(set);
  buildWindow(set);
  buildRoof(set);
  buildLifts(set);
}

export function buildStationMist() {
  const clouds = [
    { at: [0, 20, -6], size: 7, light: [0.03, 0.034, 0.055], drift: 0.2 }, { at: [0, 13, 8], size: 11, light: [0.007, 0.008, 0.015] }, { at: [0, 2.8, 0], size: 4.4, light: [0.05, 0.05, 0.075], drift: 0.2 },
    { at: [-3.4, LANDING.height + 1.3, 33.6], size: 2.4, light: [0.2, 0.13, 0.03], drift: 0.2 }, { at: [0, 15, -27], size: 13, light: [0.016, 0.018, 0.026] },
  ];
  for (const side of [-1, 1]) {
    clouds.push({ at: [side * 22, 3, -7], size: 3.2, light: [0.045, 0.036, 0.04], drift: 0.2 });
    clouds.push({ at: [side * 29, UPPER + 3, -7], size: 2.6, light: [0.08, 0.07, 0.075], drift: 0.2 }, { at: [side * 29, UPPER + 3, -18.5], size: 2.6, light: [0.08, 0.07, 0.075], drift: 0.2 });
    clouds.push({ at: [side * 23, UPPER + 5, -4], size: 8, light: [0.02, 0.013, 0.015] });
    clouds.push({ at: [side * 14, 18.6, -26], size: 4, light: [0.05, 0.052, 0.07], drift: 0.2 });
  }
  return clouds;
}

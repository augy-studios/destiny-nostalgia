// Explore: the Morning Star from outside. The hall and its rooms sit on the end of
// a long white hull with black bands; before the window turns a great ring with
// blue lamps, and wings of solar cells shine gold in the light of the sun.
import { PAINTS, paintOf } from "./atraks-paints.js";
import { REGIONS } from "./atraks-pictures.js";
import { INK, truss, wallMark } from "./atraks-things.js";

const CELLS = paintOf("#1b2440", { gloss: 0.85, kind: "slats", metal: 0.4 });
const GOLD = paintOf("#c9952e", { gloss: 0.6, metal: 0.6, kind: "plates" });
const HULL = paintOf("#cfd2d4", { gloss: 0.4, kind: "plates" });
const PLATE = paintOf("#3a4152", { gloss: 0.5, kind: "plates" });
const BAND = paintOf("#22252a", { gloss: 0.4, kind: "machine" });
const PORT = paintOf("#ffe2b0", { glow: 2.2 });

// One wing of solar cells: `long` metres out along x from `at`, tipped by `tip`.
function solarWing(set, { at, turn = 0, tip = 0, long, wide }) {
  const { solid } = set;
  solid.push({ at, turn, tip });
  const count = Math.round(long / 5);
  const step = long / count;
  solid.pipe([[0, 0, 0], [long, 0, 0]], 0.55, 10, HULL, { ribs: 0 });
  for (let index = 0; index < count; index += 1) {
    const from = index * step + 1;
    const to = from + step * 0.42;
    for (const side of [-1, 1]) {
      const near = side * 1.1;
      const far = side * (wide / 2);
      solid.block([from, -0.1, Math.min(near, far)], [to, 0.02, Math.max(near, far)], GOLD);
      const cells = 3;
      for (let cell = 0; cell < cells; cell += 1) {
        const low = near + ((far - near) * (cell + 0.06)) / cells;
        const high = near + ((far - near) * (cell + 0.94)) / cells;
        solid.plate([[from + 0.12, 0.06, Math.max(low, high)], [to - 0.12, 0.06, Math.max(low, high)], [to - 0.12, 0.06, Math.min(low, high)], [from + 0.12, 0.06, Math.min(low, high)]], CELLS);
      }
      solid.bar([from + 1, -0.06, side * 0.4], [from + 1, -0.06, near], 0.4, PAINTS.steel);
    }
  }
  solid.pop();
}

// The great ring: a deep band of machinery with lamps on its inner side.
function buildRing(set) {
  const { solid } = set;
  const radius = 44;
  solid.push({ at: [38, 27, -84], turn: 0.36, tip: Math.PI / 2 - 0.12 });
  solid.lathe(0, 0, [[radius, -13, BAND], [radius - 0.5, -8, PLATE], [radius - 0.8, -2.6, BAND], [radius - 0.8, 2.6, PLATE], [radius - 0.5, 8, BAND], [radius, 13, null]], 84, { isInside: true });
  solid.lathe(0, 0, [[radius, -13, HULL], [radius + 4, -12, HULL], [radius + 5, -4, BAND], [radius + 5, 4, HULL], [radius + 4, 12, HULL], [radius, 13, null]], 84);
  for (let index = 0; index < 48; index += 1) {
    const angle = (index / 48) * Math.PI * 2;
    solid.push({ turn: angle });
    for (const across of [-10.4, -5.2, 5, 10]) {
      solid.block([-0.2, across, radius - 1], [0.2, across + 0.4, radius - 0.4], PAINTS.blueLamp);
    }
    if (index % 4 === 0) {
      solid.block([-0.8, -12.6, radius - 1.2], [0.8, 12.6, radius], PAINTS.dark, { edge: 0.3 });
      solid.bar([0, -5, radius + 4], [0, -20, radius - 8], 0.6, PAINTS.oldSteel);
    }
    if (index % 16 === 8) {
      solid.bar([0, 0, 4], [0, 0, radius - 0.6], 1.1, PAINTS.oldSteel);
    }
    solid.pop();
  }
  solid.lathe(0, 0, [[0, -9, BAND], [4.4, -8.6, HULL], [5, -3, BAND], [5, 3, HULL], [4.4, 8.6, BAND], [0, 9, null]], 28);
  solid.pop();
}

// The outer skin of the hall and of the rooms beside it: seen only from outside,
// as every piece of it faces away from the rooms.
function buildSkin(set) {
  const { solid } = set;
  const back = -30;
  const front = 26.4;
  const near = -21;
  const far = 21.8;
  // Pieces between two places [x, y], from the south to the north.
  function cover(from, to, fromZ, toZ, paint) {
    solid.plate([[from[0], from[1], fromZ], [to[0], to[1], fromZ], [to[0], to[1], toZ], [from[0], from[1], toZ]], paint);
  }
  cover([-7.2, 16.4], [7.2, 16.4], front, back, HULL);
  for (const isMirrored of [false, true]) {
    solid.push({ isMirrored });
    cover([7.2, 16.4], [18.2, 12], front, back, HULL);
    cover([18.2, 12], [17.8, 11.4], front, back, BAND);
    cover([17.8, 11.4], [17.8, -0.8], near, back, HULL);
    cover([17.8, 11.4], [17.8, -0.8], front, far, HULL);
    cover([17.8, 11.4], [28.4, 11.4], far, near, HULL);
    cover([28.4, 11.4], [32.6, 7], far, near, HULL);
    cover([32.6, 7], [32.6, 4.2], far, near, BAND);
    // Both ends of the rooms at the side.
    solid.plate([[32.6, 4.2, near], [17.8, 4.2, near], [17.8, 11.4, near], [28.4, 11.4, near]], HULL);
    solid.plate([[32.6, 4.2, near], [28.4, 11.4, near], [32.6, 7, near], [32.6, 7, near]], HULL);
    solid.plate([[17.8, 4.2, far], [32.6, 4.2, far], [28.4, 11.4, far], [17.8, 11.4, far]], HULL);
    solid.plate([[32.6, 4.2, far], [32.6, 7, far], [28.4, 11.4, far], [28.4, 11.4, far]], HULL);
    // Ribs over the roof, a rail of machinery along its edge, lit ports.
    for (let z = -27; z < front; z += 6.6) {
      solid.bar([7.2, 16.5, z], [18.3, 12.1, z], 0.5, BAND);
      solid.bar([0, 16.5, z], [7.2, 16.5, z], 0.5, BAND);
    }
    for (let z = -18; z < far; z += 6.6) {
      solid.bar([18, 11.5, z], [28.4, 11.5, z], 0.4, BAND);
      solid.bar([28.4, 11.5, z], [32.7, 7, z], 0.4, BAND);
      solid.block([32.5, 5, z + 1.6], [32.72, 5.5, z + 3.2], PORT, { skip: "x" });
    }
    solid.block([6.4, 16.2, -29], [8, 17.3, 24], BAND, { edge: 0.4 });
    solid.block([12, 14.2, -20], [14.4, 15.4, -12], PLATE, { edge: 0.4 });
    solid.block([11.4, 14.4, 6], [14.6, 15.6, 11], BAND, { edge: 0.4 });
    solid.pop();
  }
  // South: a wall that closes the hall behind the pods.
  solid.plate([[-17.8, -0.8, front], [17.8, -0.8, front], [17.8, 11.4, front], [-17.8, 11.4, front]], HULL);
  solid.plate([[-17.8, 11.4, front], [17.8, 11.4, front], [7.2, 16.4, front], [-7.2, 16.4, front]], HULL);
}

export function buildHull(set) {
  const { solid } = set;
  buildSkin(set);
  // The long body behind the pods.
  solid.push({ at: [0, 8, 27], tip: Math.PI / 2 });
  const profile = [[0, 0, BAND], [15, 0, HULL]];
  let at = 4;
  for (let part = 0; part < 9; part += 1) {
    const radius = 17.5 - (part % 3) * 1.4;
    profile.push([radius, at, HULL], [radius, at + 9, BAND], [radius - 1.5, at + 9.6, BAND], [radius - 1.5, at + 11.6, HULL]);
    at += 12.2;
  }
  profile.push([12, at + 2, BAND], [6, at + 7, HULL], [5, at + 18, BAND], [0, at + 19, null]);
  solid.lathe(0, 0, profile, 52);
  for (let part = 0; part < 9; part += 1) {
    const radius = 17.5 - (part % 3) * 1.4;
    for (let index = 0; index < 22; index += 1) {
      if ((index * 5 + part * 3) % 7 < 4) {
        solid.push({ at: [0, 4 + part * 12.2 + 4.6, 0], turn: (index / 22) * Math.PI * 2 });
        solid.block([-0.7, -0.35, radius - 0.1], [0.7, 0.35, radius + 0.06], PORT, { skip: "z" });
        solid.pop();
      }
    }
  }
  solid.pop();
  wallMark(set, "logo", [15.2, 9.4, 54], 9, 6.6, INK.deepRed, Math.PI / 2 + 0.04);
  wallMark(set, "planetMural", [-16.2, 9.4, 78], 10, 7, INK.deepRed, -Math.PI / 2);
  // Wings of cells, two and two, with trusses to the body.
  for (const [z, side] of [[62, 1], [62, -1], [108, 1], [108, -1]]) {
    let turn = 0;
    if (side < 0) {
      turn = Math.PI;
    }
    truss(set, [side * 15, 8, z], [side * 26, 8, z], 2, { paint: PAINTS.oldSteel, bay: 2.4, thick: 0.4 });
    solarWing(set, { at: [side * 26, 8, z], turn, tip: side * 0.5, long: 72, wide: 26 });
  }
  // Those that are seen through the window, and the frame that carries them.
  solarWing(set, { at: [20, 5, -62], turn: 0.9, tip: 0.9, long: 45, wide: 18 });
  solarWing(set, { at: [30, 26, -78], turn: 0.5, tip: 1.1, long: 45, wide: 18 });
  buildRing(set);
  // Struts from the ring back under the hall, and what one sees below the rooms.
  for (const [x, y] of [[10, -3], [20, -4]]) {
    truss(set, [x, y, 20], [x + 22, y - 2, -84], 3, { paint: PAINTS.oldSteel, bay: 5, thick: 0.6 });
  }
  solid.block([-19, -3.4, -28], [19, -0.6, 26], BAND, { edge: 1.4 });
  solid.block([-13, -7, -18], [13, -3.4, 22], HULL, { edge: 1.6 });
  for (const side of [-1, 1]) {
    for (const [from, to] of [[-20, -11.4], [-2.6, 13]]) {
      solid.block([Math.min(side * 17.4, side * 31.5), 1.2, from], [Math.max(side * 17.4, side * 31.5), 4.4, to], HULL, { edge: 0.7 });
    }
    solid.block([Math.min(side * 28, side * 33), -2, -15], [Math.max(side * 28, side * 33), 1, 8], BAND, { edge: 0.8 });
    solid.pipe([[side * 31, 0, -18], [side * 34, -4, -10], [side * 34, -4, 12], [side * 20, -2, 30]], 0.9, 12, PAINTS.steel);
  }
  solid.push({ at: [-26, 16, 40], turn: 0.6, tip: -0.6 });
  solid.lathe(0, 0, [[0.5, 0, PAINTS.steel], [0.5, 2.6, HULL], [1.6, 2.7, HULL], [4.4, 3.7, HULL], [6, 5, null]], 32);
  solid.lathe(0, 0, [[0, 2.8, HULL], [1.6, 2.9, HULL], [4.4, 3.9, HULL], [6, 5, null]], 32, { isInside: true });
  solid.pop();
  // A picture that shines on the back of the hall, to find the way home by.
  solid.picture([0, 17.4, 26.8], [3, 0, 0], [0, 0.9, 0], PORT, REGIONS.letters);
}

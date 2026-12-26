// Explore: the Morning Star from outside. The hall and its rooms sit on the end of
// a long white hull with black bands; before the window turns a great ring with
// blue lamps, and wings of solar cells shine gold in the light of the sun.
import { PAINTS, paintOf } from "./atraks-paints.js";
import { REGIONS } from "./atraks-pictures.js";
import { EXIT, LOWER_LOCK } from "./atraks-plan.js";
import { INK, truss, wallMark } from "./atraks-things.js";

const CELLS = paintOf("#1b2440", { gloss: 0.85, kind: "slats", metal: 0.4 });
const GOLD = paintOf("#c9952e", { gloss: 0.6, metal: 0.6, kind: "plates" });
const HULL = paintOf("#cfd2d4", { gloss: 0.4, kind: "plates" });
const PLATE = paintOf("#3a4152", { gloss: 0.5, kind: "plates" });
const BAND = paintOf("#22252a", { gloss: 0.4, kind: "machine" });
// The ring before the window: dark, with a blue sheen.
const RING_DARK = paintOf("#161b2b", { gloss: 0.6, kind: "machine" });
const RING_BLUE = paintOf("#27304a", { gloss: 0.6, kind: "plates" });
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
      solid.block([from, -0.02, Math.min(near, far)], [to, 0.02, Math.max(near, far)], GOLD);
      const cells = 3;
      for (let cell = 0; cell < cells; cell += 1) {
        const low = near + ((far - near) * (cell + 0.06)) / cells;
        const high = near + ((far - near) * (cell + 0.94)) / cells;
        solid.plate([[from + 0.12, 0.06, Math.max(low, high)], [to - 0.12, 0.06, Math.max(low, high)], [to - 0.12, 0.06, Math.min(low, high)], [from + 0.12, 0.06, Math.min(low, high)]], CELLS);
        solid.plate([[from + 0.12, -0.06, Math.min(low, high)], [to - 0.12, -0.06, Math.min(low, high)], [to - 0.12, -0.06, Math.max(low, high)], [from + 0.12, -0.06, Math.max(low, high)]], CELLS);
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
  solid.lathe(0, 0, [[radius, -13, RING_DARK], [radius - 0.5, -8, RING_BLUE], [radius - 0.8, -2.6, RING_DARK], [radius - 0.8, 2.6, RING_BLUE], [radius - 0.5, 8, RING_DARK], [radius, 13, null]], 84, { isInside: true });
  solid.lathe(0, 0, [[radius, -13, RING_BLUE], [radius + 4, -12, RING_BLUE], [radius + 5, -4, RING_DARK], [radius + 5, 4, RING_BLUE], [radius + 4, 12, RING_BLUE], [radius, 13, null]], 84);
  for (let index = 0; index < 48; index += 1) {
    const angle = (index / 48) * Math.PI * 2;
    solid.push({ turn: angle });
    for (const across of [-10.4, -5.2, 5, 10]) {
      solid.block([-0.2, across, radius - 1], [0.36, across + 0.7, radius - 0.4], PAINTS.blueLamp);
    }
    if (index % 4 === 2) {
      solid.block([-1.6, -4.6, radius - 1.3], [1.6, 4.6, radius - 0.7], CELLS);
      solid.block([-1.8, -4.9, radius - 1.1], [1.8, 4.9, radius - 0.6], GOLD);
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
  const back = -28.6;
  const front = 41.4;
  const near = -27.3;
  const far = 13.8;
  const door = [EXIT.z - 3.2, EXIT.z + 3.2];
  // Pieces between two places [x, y], from the south to the north.
  function cover(from, to, fromZ, toZ, paint) {
    solid.plate([[from[0], from[1], fromZ], [to[0], to[1], fromZ], [to[0], to[1], toZ], [from[0], from[1], toZ]], paint);
  }
  cover([-9.8, 24], [9.8, 24], front, back, HULL);
  for (const isMirrored of [false, true]) {
    solid.push({ isMirrored });
    cover([9.8, 24], [18.2, 16.6], front, back, HULL);
    cover([18.2, 16.6], [17.8, 16], front, back, BAND);
    cover([17.8, 16], [17.8, -0.8], near, back, HULL);
    // Over the way to the pods.
    cover([17.8, 16], [17.8, 5.6], front, 38.4, HULL);
    cover([17.8, 5.6], [17.8, -0.8], front, far, HULL);
    cover([17.8, 16], [25.4, 15.6], 38.4, far, HULL);
    cover([25.4, 15.6], [25.4, 5.6], 38.4, far, HULL);
    cover([25.4, 5.6], [17.8, 5.6], 38.4, far, BAND);
    solid.plate([[17.8, 5.6, 38.4], [25.4, 5.6, 38.4], [25.4, 15.6, 38.4], [17.8, 16, 38.4]], HULL);
    // Under the rooms at the side, and round the low bay there.
    cover([32.6, 5.6], [17.8, 5.6], far, near, BAND);
    cover([17.8, 5.6], [17.8, -0.8], far, 8.2, HULL);
    cover([17.8, 5.6], [17.8, -0.8], -11.4, near, HULL);
    if (isMirrored) {
      cover([22.3, 5.6], [22.3, -0.8], 8.2, -11.4, HULL);
    } else {
      // The eastern low airlock is open: the skin leaves out the way through it. The
      // box round the airlock hides the hole from outside.
      const [north, south] = [LOWER_LOCK.z - 2.9, LOWER_LOCK.z + 2.9];
      cover([22.3, 5.6], [22.3, -0.8], 8.2, south, HULL);
      cover([22.3, 5.6], [22.3, -0.8], north, -11.4, HULL);
      cover([22.3, 5.6], [22.3, 4.7], south, north, HULL);
      cover([22.3, -0.1], [22.3, -0.8], south, north, HULL);
    }
    cover([22.3, -0.8], [17.8, -0.8], 8.2, -11.4, BAND);
    solid.plate([[17.8, -0.8, 8.2], [22.3, -0.8, 8.2], [22.3, 5.6, 8.2], [17.8, 5.6, 8.2]], HULL);
    solid.plate([[22.3, -0.8, -11.4], [17.8, -0.8, -11.4], [17.8, 5.6, -11.4], [22.3, 5.6, -11.4]], HULL);
    // Round the low airlock.
    solid.block([22, -0.5, -10.4], [33, 5.2, -3.6], HULL, { edge: 0.5, skip: "x" });
    solid.block([33, 0.2, -8.6], [33.3, 3.4, -5.4], BAND, { edge: 0.1, skip: "x" });
    cover([17.8, 16], [28.4, 16], far, near, HULL);
    // On the east side a corridor leads out through the wall.
    let pieces = [[far, near]];
    if (!isMirrored) {
      pieces = [[far, door[1]], [door[0], near]];
    }
    for (const [fromZ, toZ] of pieces) {
      cover([28.4, 16], [32.6, 9.6], fromZ, toZ, HULL);
      cover([32.6, 9.6], [32.6, 5.6], fromZ, toZ, BAND);
    }
    if (!isMirrored) {
      solid.block([28.4, 5.4, door[0]], [EXIT.to + 1.4, 16, door[1]], HULL, { edge: 0.5, skip: "x" });
      solid.block([EXIT.to - 3, 16, door[0] + 0.8], [EXIT.to + 0.4, 16.8, door[1] - 0.8], BAND, { edge: 0.2, skip: "y" });
    }
    // Both ends of the rooms at the side; the northern one has a window.
    solid.plate([[32.6, 5.6, near], [17.8, 5.6, near], [17.8, 7.6, near], [32.6, 7.6, near]], HULL);
    solid.plate([[25.4, 5.6, far], [32.6, 5.6, far], [28.4, 16, far], [25.4, 16, far]], HULL);
    solid.plate([[32.6, 5.6, far], [32.6, 9.6, far], [28.4, 16, far], [28.4, 16, far]], HULL);
    // Ribs over the roof, a rail of machinery along its edge, lit ports.
    for (let z = -26; z < front; z += 6.6) {
      solid.bar([9.8, 24.1, z], [18.3, 16.7, z], 0.5, BAND);
      solid.bar([0, 24.1, z], [9.8, 24.1, z], 0.5, BAND);
    }
    for (let z = -18; z < far; z += 6.6) {
      solid.bar([18, 16.1, z], [28.4, 16.1, z], 0.4, BAND);
      solid.bar([28.4, 16.1, z], [32.7, 9.6, z], 0.4, BAND);
      solid.block([32.5, 6.6, z + 1.6], [32.72, 7.2, z + 3.2], PORT, { skip: "x" });
    }
    // The way to the pods: ribs, a dark band with lit ports, a hatch at its end.
    for (let z = 17.4; z < 38; z += 6.6) {
      solid.bar([18, 16.1, z], [25.4, 15.7, z], 0.4, BAND);
      solid.bar([25.5, 15.6, z], [25.5, 9.4, z], 0.4, BAND);
      solid.block([25.5, 7, z + 1.8], [25.72, 7.6, z + 3.4], PORT, { skip: "x" });
    }
    solid.block([25.3, 5.7, 14.6], [25.6, 9.2, 38.2], BAND, { edge: 0.1, skip: "x" });
    solid.block([19.6, 6.6, 38.3], [23, 11, 38.7], BAND, { edge: 0.16, skip: "z" });
    solid.block([9, 23.8, -27.6], [10.6, 24.9, 38], BAND, { edge: 0.4 });
    solid.block([13, 19.8, -20], [15.4, 21.4, -12], PLATE, { edge: 0.4 });
    solid.block([12.4, 20.2, 6], [15.6, 21.8, 11], BAND, { edge: 0.4 });
    solid.block([13, 19.8, 24], [15.4, 21.4, 33], PLATE, { edge: 0.4 });
    solid.pop();
  }
  // South: a wall that closes the hall behind the pods.
  solid.plate([[-17.8, -0.8, front], [17.8, -0.8, front], [17.8, 16, front], [-17.8, 16, front]], HULL);
  solid.plate([[-17.8, 16, front], [17.8, 16, front], [9.8, 24, front], [-9.8, 24, front]], HULL);
}

export function buildHull(set) {
  const { solid } = set;
  buildSkin(set);
  // The long body behind the pods.
  solid.push({ at: [0, 10.4, 42], tip: Math.PI / 2 });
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
  wallMark(set, "logo", [15.2, 11.8, 69], 9, 6.6, INK.deepRed, Math.PI / 2 + 0.04);
  wallMark(set, "planetMural", [-16.2, 11.8, 93], 10, 7, INK.deepRed, -Math.PI / 2);
  // Wings of cells, two and two, with trusses to the body.
  for (const [z, side] of [[77, 1], [77, -1], [123, 1], [123, -1]]) {
    let turn = 0;
    if (side < 0) {
      turn = Math.PI;
    }
    truss(set, [side * 15, 10.4, z], [side * 26, 10.4, z], 2, { paint: PAINTS.oldSteel, bay: 2.4, thick: 0.4 });
    solarWing(set, { at: [side * 26, 10.4, z], turn, tip: side * 0.5, long: 72, wide: 26 });
  }
  // Those that are seen through the window, and the frame that carries them.
  solarWing(set, { at: [20, 5, -62], turn: 0.9, tip: 0.9, long: 45, wide: 18 });
  solarWing(set, { at: [30, 26, -78], turn: 0.5, tip: 1.1, long: 45, wide: 18 });
  buildRing(set);
  // Struts from the ring back under the hall, and what one sees below the rooms.
  for (const [x, y] of [[10, -3], [20, -4]]) {
    truss(set, [x, y, 20], [x + 22, y - 2, -84], 3, { paint: PAINTS.oldSteel, bay: 5, thick: 0.6 });
  }
  solid.block([-19, -3.4, -28], [19, -0.6, 41], BAND, { edge: 1.4 });
  solid.block([-13, -7, -18], [13, -3.4, 36], HULL, { edge: 1.6 });
  for (const side of [-1, 1]) {
    for (const [from, to] of [[-26, -11.8], [8, 13]]) {
      solid.block([Math.min(side * 17.4, side * 31.5), 1.2, from], [Math.max(side * 17.4, side * 31.5), 5.6, to], HULL, { edge: 0.7 });
    }
    solid.block([Math.min(side * 28, side * 33), -2, -15], [Math.max(side * 28, side * 33), -0.7, 8], BAND, { edge: 0.8 });
    solid.pipe([[side * 31, 0, -18], [side * 34, -4, -10], [side * 34, -4, 12], [side * 20, -2, 30]], 0.9, 12, PAINTS.steel);
  }
  solid.push({ at: [-27, 20, 56], turn: 0.6, tip: -0.6 });
  solid.lathe(0, 0, [[0.5, 0, PAINTS.steel], [0.5, 2.6, HULL], [1.6, 2.7, HULL], [4.4, 3.7, HULL], [6, 5, null]], 32);
  solid.lathe(0, 0, [[0, 2.8, HULL], [1.6, 2.9, HULL], [4.4, 3.9, HULL], [6, 5, null]], 32, { isInside: true });
  solid.pop();
  // A picture that shines on the back of the hall, to find the way home by.
  solid.picture([0, 25, 41.8], [3, 0, 0], [0, 0.9, 0], PORT, REGIONS.letters);
}

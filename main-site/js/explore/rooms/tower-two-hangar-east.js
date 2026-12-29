// Explore: the east side of the Hangar in the Tower of Destiny 2: the stair tower beside the
// leaf of the north door, narrow red towers with platforms, a crane on a slanted striped
// leg, racks of orange bottles and tyres, loads, a frame of old gold, and the red shrine.
import { HANGAR } from "./tower-two-plan.js";
import { chanceAt } from "./tower-two-welder.js";
import { PAINTS, crate, look, plane, sail, signOn, stairs } from "./tower-two-parts.js";
import { DARK, GREY, IN, RED, TEAL, YELLOW, heavyRack, onHangarLevel } from "./tower-two-hangar-parts.js";

const { right, front } = HANGAR;

// A narrow tower of red steel whose head opens into a platform with rails.
function redTower(w, [x, z], high) {
  const shine = [];
  for (const [sideX, sideZ] of [[-0.6, -0.6], [0.6, -0.6], [0.6, 0.6], [-0.6, 0.6]]) {
    w.bar([x + sideX, 0, z + sideZ], [x + sideX, high - 2, z + sideZ], 0.32, 0.32, RED);
    // Struts that reach out under the platform.
    w.bar([x + sideX, high - 3.4, z + sideZ], [x + sideX * 4.6, high - 0.4, z + sideZ * 2.4], 0.24, 0.3, RED);
  }
  const parts = [4, 6, 9][w.detail];
  for (let index = 0; index < parts; index += 1) {
    const y = 0.6 + ((high - 3) * index) / parts;
    const next = y + (high - 3) / parts;
    w.box([x, y, z], [1.3, 0.12, 1.3], RED);
    w.bar([x - 0.6, y, z - 0.6], [x + 0.6, next, z - 0.6], 0.1, 0.1, RED);
    w.bar([x + 0.6, y, z + 0.6], [x - 0.6, next, z + 0.6], 0.1, 0.1, RED);
    w.bar([x - 0.6, y, z + 0.6], [x - 0.6, next, z - 0.6], 0.1, 0.1, RED);
  }
  w.box([x, high - 1.2, z], [1.6, 2, 1.6], RED);
  w.box([x, high, z], [6.4, 0.3, 3.4], RED);
  w.box([x, high + 0.16, z], [6.2, 0.04, 3.2], PAINTS.grate(IN), "bottom");
  w.railing([[x - 3.1, high, z - 1.6], [x + 3.1, high, z - 1.6], [x + 3.1, high, z + 1.6], [x - 3.1, high, z + 1.6], [x - 3.1, high, z - 1.6]], RED, { high: 1.2, step: 1.5, bars: 2 });
  w.box([x + 1, high + 0.8, z], [1, 1.2, 0.9], GREY, "bottom");
  w.turned([x + 1, high + 1.4, z], [0, 1, 0], [[0, 0.3], [0.8, 0.3], [0.9, 0.5], [1.1, 0.5], [1.2, 0.02]], [6, 8, 12][w.detail], GREY);
  for (const side of [-3.1, 3.1]) {
    w.box([x + side, high + 0.1, z - 1.7], [0.2, 0.2, 0.2], look("lamp", [1, 0.24, 0.16], 1));
    shine.push([x + side, high + 0.1, z - 1.9, 1.8, 1, 0.24, 0.14, 0.7]);
  }
  w.box([x, 0.25, z], [2.4, 0.5, 2.4], PAINTS.dark(IN), "bottom");
  return shine;
}

// The crane: a leg that leans, white stripes on red, and a long arm with rails at its end.
function crane(w) {
  const shine = [];
  const [foot, head] = [[114.4, 0, -28.4], [111.4, 8.6, -28.4]];
  w.bar(foot, head, 1.3, 1.5, RED, { up: [0, 0, 1], hasEnds: true });
  const stripes = look("barrier", [0.7, 0.13, 0.13], IN);
  const long = Math.hypot(head[0] - foot[0], head[1]);
  for (const face of [-0.77, 0.77]) {
    const at = (share, aside) => {
      return [foot[0] + (head[0] - foot[0]) * share + aside, head[1] * share, foot[2] + face];
    };
    w.quad(at(0.08, -0.3), at(0.08, 0.42), at(0.94, 0.42), at(0.94, -0.3), stripes, [[0, 0], [0.72, 0], [0.72, long * 0.86], [0, long * 0.86]]);
  }
  for (const z of [-26.6, -30.2]) {
    w.bar([117.4, 0, z], [117.4, 9, z], 0.6, 0.6, RED);
    w.box([117.4, 0.2, z], [1.4, 0.4, 1.4], PAINTS.dark(IN), "bottom");
    w.bar([117.4, 5, z], [113, 4, -28.4], 0.3, 0.3, RED);
  }
  w.bar([117.4, 5, -30.2], [117.4, 9, -26.6], 0.2, 0.2, RED);
  // Two beams make the arm, which reaches over the pad.
  for (const z of [-27.4, -29.4]) {
    w.bar([119.4, 9.2, z], [100.4, 9.2, z], 0.5, 0.9, RED, { hasEnds: true });
    w.quad([119.4, 8.78, z - 0.27 * Math.sign(z + 28.4) * -1], [100.4, 8.78, z - 0.27 * Math.sign(z + 28.4) * -1], [100.4, 9.5, z - 0.27 * Math.sign(z + 28.4) * -1], [119.4, 9.5, z - 0.27 * Math.sign(z + 28.4) * -1], stripes);
  }
  w.box([102.6, 9.8, -28.4], [5.4, 0.14, 2.8], PAINTS.grate(IN));
  w.railing([[105.2, 9.86, -29.8], [99.9, 9.86, -29.8], [99.9, 9.86, -27], [105.2, 9.86, -27]], RED, { high: 1.1, step: 1.3, bars: 2 });
  w.box([100.2, 9, -28.4], [0.6, 0.8, 1.6], DARK);
  w.box([99.8, 8.8, -28.4], [0.1, 0.24, 0.5], look("lamp", [0.8, 0.88, 1], 0.9));
  shine.push([99.6, 8.8, -28.4, 2, 0.8, 0.88, 1, 0.6], [114, 1.2, -27.2, 1.6, 1, 0.4, 0.2, 0.4]);
  // Counterweights and a chain with a hook.
  w.box([118.8, 9.9, -28.4], [2.4, 1.6, 2.4], PAINTS.dark(IN));
  w.bar([104.6, 9, -28.4], [104.6, 6.2, -28.4], 0.08, 0.08, PAINTS.black(IN));
  w.box([104.6, 5.9, -28.4], [0.5, 0.6, 0.3], YELLOW);
  return shine;
}

// The grey stair tower inside the leaf of the north door.
function stairTower(w) {
  const shine = [];
  const [west, east, near, far] = [122.6, 129.4, -56, -50.6];
  const levels = [4.2, 7.6, 11];
  const pale = look("steel", [0.52, 0.54, 0.6], IN);
  for (const x of [west, east]) {
    for (const z of [near, far]) {
      w.bar([x, 0, z], [x, 14.2, z], 0.32, 0.32, pale);
    }
    w.bar([x, 4.2, near], [x, 7.6, far], 0.14, 0.14, YELLOW);
    w.bar([x, 11, near], [x, 7.6, far], 0.14, 0.14, YELLOW);
  }
  levels.forEach((y, index) => {
    w.box([(west + east) / 2, y, (near + far) / 2 + 1], [east - west, 0.14, far - near - 2], PAINTS.grate(IN));
    w.railing([[west, y, far], [east, y, far]], pale, { high: 1.1, step: 1.6, bars: 2 });
    w.railing([[west, y, far], [west, y, near + 2]], pale, { high: 1.1, step: 1.6, bars: 2 });
    const from = [west + 0.8, east - 0.8][index % 2];
    const to = [east - 0.8, west + 0.8][index % 2];
    let low = 0;
    if (index > 0) {
      low = levels[index - 1];
    }
    // Flights that go to and fro at the back.
    stairs(w, [from, low, near + 1], [to, y, near + 1], 1, 14, PAINTS.grate(IN));
    for (const side of [0.5, 1.5]) {
      w.bar([from, low + 1, near + side], [to, y + 1, near + side], 0.07, 0.07, pale);
    }
    for (const x of [west, east]) {
      w.box([x, y - 0.4, far + 0.2], [0.2, 0.2, 0.2], look("lamp", [0.6, 0.72, 1], 1));
      shine.push([x, y - 0.4, far + 0.4, 2, 0.6, 0.72, 1, 0.8]);
    }
  });
  return shine;
}

// The shrine on the east wall: red cloth over crates and up the wall, candles, a picture.
function shrine(w) {
  const shine = [];
  const cloth = look("cloth", [0.3, 0.07, 0.06], 0.03);
  const middle = -5;
  const place = (out, y, along) => {
    return [right - out, y, middle + along];
  };
  for (const [size, out] of [[[1.8, 0.9, 5], 0.9], [[1, 1.5, 3.4], 0.5], [[0.8, 2, 1.6], 0.4]]) {
    w.box(place(out, size[1] / 2, 0), size, cloth, "bottom");
  }
  sail(w, [place(0.2, 4.6, -3), place(0.2, 5, 3), place(0.36, 1.7, 2.8), place(0.36, 1.7, -2.8)], 0.16, cloth);
  signOn(w, plane([right, 0, middle - 2], [0, 1]), [1.55, 2.45, 2.06, 3], 1.1, "poster", [0.36, 0.34, 0.3], IN);
  for (let index = 0; index < 18; index += 1) {
    const [step, side] = [index % 3, chanceAt(index, 1, 361) - 0.5];
    const at = place([1.66, 0.95, 0.75][step], [0.9, 1.5, 2][step], side * [4.6, 3, 1.4][step]);
    const high = 0.14 + 0.3 * chanceAt(index, 2, 361);
    w.box([at[0], at[1] + high / 2, at[2]], [0.07, high, 0.07], look("stone", [0.72, 0.62, 0.4], 0.3), "bottom");
    if (index % 2 === 0) {
      shine.push([at[0] - 0.05, at[1] + high + 0.06, at[2], 0.5, 1, 0.6, 0.24, 0.6]);
    }
  }
  return shine;
}

// All of the east side.
export const buildHangarEast = onHangarLevel((w) => {
  const shine = [...redTower(w, [129.6, -39.6], 9.4), ...redTower(w, [129.4, 6.4], 9.4), ...crane(w), ...stairTower(w), ...shrine(w)];
  // Racks by the south door and along the wall.
  heavyRack(w, [126.4, front - 2.6], [0, -1], 7.6, 4, false);
  heavyRack(w, [right - 2.6, 13], [-1, 0], 5.6, 4, true);
  heavyRack(w, [right - 2.4, -52], [-1, 0], 5, 3, true);
  // Loads by the leaf of the north door: yellow bottles, white and blue cases, planks.
  const gold = look("steel", [0.66, 0.54, 0.16], 0.2);
  for (const [x, z] of [[118.8, -56.2], [119.8, -56.4], [119.3, -55.4]]) {
    w.turned([x, 0, z], [0, 1, 0], [[0, 0.46], [1.3, 0.46], [1.6, 0.3], [1.62, 0.02]], [8, 11, 16][w.detail], gold);
  }
  const white = look("steel", [0.68, 0.7, 0.75], 0.2);
  for (const [x, z, size, high, paint] of [[121.4, -57, 1.7, 1.5, white], [121.4, -54.4, 1.3, 1.1, TEAL], [125.6, -48.6, 1.9, 1.4, white], [127.6, -48.4, 1.7, 1.2, PAINTS.blue(IN)], [130, -47.8, 1.6, 1.4, GREY], [133, -30, 1.5, 1.3, PAINTS.blue(IN)], [133, -20.6, 1.6, 1.4, white], [132.6, -10.6, 1.5, 1.2, PAINTS.wood(IN)], [133, 2, 1.6, 1.3, PAINTS.blue(IN)], [124.4, 16.6, 1.4, 1.2, PAINTS.blue(IN)], [121, 18.6, 1.2, 1.1, GREY], [119.6, -8.6, 1.4, 1.2, PAINTS.dark(IN)], [94.2, -8, 1.1, 0.9, PAINTS.wood(IN)]]) {
    crate(w, [x, 0, z], [size, high, size], paint, 0.12 * Math.sin(x * 3));
  }
  for (let index = 0; index < 9; index += 1) {
    w.box([132.6 + 0.2 * chanceAt(index, 1, 450), 0.1 + index * 0.17, -44], [1.4, 0.13, 3.6], [PAINTS.wood(IN), look("wood", [0.46, 0.34, 0.24], IN)][index % 2]);
  }
  for (const y of [1.8, 2.24]) {
    w.turned([132.7, y, -45.4], [0, 0, 1], [[0, 0.02], [0.01, 0.22], [2.6, 0.22], [2.61, 0.02]], [6, 9, 12][w.detail], look("steel", [0.7, 0.7, 0.72], IN));
  }
  // A frame of dark gold beside Saint-14's ship.
  const old = look("brass", [0.4, 0.27, 0.1], IN);
  for (const z of [-25, -10.2]) {
    w.truss([110.4, 0, z], [110.4, 9.6, z], { wide: 0.9, high: 0.9, bay: [3, 1.8, 1.4][w.detail], thick: 0.16, strut: 0.1, look: old, up: [1, 0, 0] });
  }
  w.truss([110.4, 9.8, -25.6], [110.4, 9.8, -9.6], { wide: 0.9, high: 0.9, bay: [3, 2, 1.5][w.detail], thick: 0.16, strut: 0.1, look: old });
  // Lamps on three legs.
  const cold = [0.86, 0.92, 1];
  for (const [x, z] of [[121, -44.8], [120.8, 12.4], [90.6, 19]]) {
    for (let leg = 0; leg < 3; leg += 1) {
      const turn = leg * 2.09;
      w.bar([x + Math.cos(turn) * 0.5, 0, z + Math.sin(turn) * 0.5], [x, 1, z], 0.05, 0.05, YELLOW);
    }
    w.bar([x, 1, z], [x, 2.4, z], 0.06, 0.06, YELLOW);
    w.box([x, 2.6, z], [0.24, 0.44, 0.9], PAINTS.black(IN));
    w.box([x - 0.13, 2.6, z], [0.02, 0.34, 0.78], look("lamp", cold, 0.9));
    shine.push([x - 0.3, 2.6, z, 3, ...cold, 0.5]);
  }
  return shine;
});

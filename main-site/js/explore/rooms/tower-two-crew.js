// Explore: the corners of the Hangar's crew in the Tower of Destiny 2: the safety board
// by the white door, the red lit bench, the container full of teal light, the ship under
// a printed cloth, Saint-14's candles and screens, and the stand before the mountains.
import { HANGAR } from "./tower-two-plan.js";
import { signSheet } from "./tower-two-paint.js";
import { chanceAt } from "./spacewalk-welder.js";
import { PAINTS, crate, flatRing, look, lump, patch, plane, rack, signOn, slab, stairs, table } from "./tower-two-parts.js";

const ROUND = Math.PI * 2;
const { left, front } = HANGAR;
const DARK = PAINTS.dark(0.08);

// A soft hill: 1 in its middle, and nearly nothing from 2 on.
function bell(far) {
  return Math.exp(-(far * far));
}

// The west side, from the door in the south to the great door in the north.
export function buildCrewWest(w) {
  const shine = [];
  const west = plane([left, 0, front], [0, -1]);
  const white = look("steel", [0.74, 0.74, 0.78], 0.08);
  // A white double door with rays round a dark oval with a shield.
  lump(w, west, [29.9, 34.5, 0, 5.4], 0, 0.5, DARK);
  for (const [from, to] of [[30.3, 32.17], [32.23, 34.1]]) {
    lump(w, west, [from, to, 0.1, 5], 0.5, 0.62, white);
  }
  const steps = [14, 20, 30][w.detail];
  const oval = (radius, turn) => {
    return west(32.2 + Math.cos(turn) * radius * 0.72, 2.5 + Math.sin(turn) * radius, 0.635);
  };
  for (let index = 0; index < steps; index += 1) {
    const [one, two] = [(index * ROUND) / steps, ((index + 1) * ROUND) / steps];
    w.quad(west(32.2, 2.5, 0.635), oval(1, one), oval(1, two), west(32.2, 2.5, 0.635), look("steel", [0.2, 0.2, 0.21], 0.08));
    if (index % 2 === 0) {
      w.bar(oval(1.16, one), oval(1.9, one), 0.02, 0.02, look("steel", [0.4, 0.4, 0.42], 0.08));
    }
  }
  signOn(w, west, [31.6, 32.8, 1.9, 3.1], 0.65, "shield", [0.2, 0.2, 0.21], 0.1);
  shine.push([...west(32.2, 5.3, 1), 5, 0.76, 0.84, 1, 0.3]);
  // The board over white panels, and an air grille below.
  lump(w, west, [35.6, 43, 4.6, 7], 0, 0.44, look("steel", [0.14, 0.17, 0.17], 0.06));
  signOn(w, west, [35.8, 38.8, 4.3, 7.3], 0.46, "safety", [0.14, 0.17, 0.17], 0.2);
  for (const [from, to] of [[35.7, 39.2], [39.4, 42.9]]) {
    lump(w, west, [from, to, 1.2, 4.4], 0, 0.3, white);
    lump(w, west, [from, to, 0.1, 1], 0, 0.4, white);
  }
  for (let index = 0; index < 5; index += 1) {
    lump(w, west, [40.4, 42.4, 0.22 + index * 0.14, 0.3 + index * 0.14], 0.4, 0.46, DARK);
  }
  // Low steps with red rails lead up to the door.
  w.box([left + 1.7, 0.1, front - 32.2], [2.2, 0.2, 5.4], PAINTS.grate(0.08), "bottom");
  w.railing([[left + 0.7, 0.2, front - 29.5], [left + 2.8, 0.2, front - 29.5]], PAINTS.rail(0.1), { high: 1, step: 1, bars: 2 });
  w.railing([[left + 0.7, 0.2, front - 34.9], [left + 2.8, 0.2, front - 34.9]], PAINTS.rail(0.1), { high: 1, step: 1, bars: 2 });
  // The bench in front of a red panel full of light, beside a tall chest of drawers.
  lump(w, west, [55.4, 61.4, 0, 5.6], 0, 0.4, DARK);
  patch(w, west, [55.8, 61, 0.5, 5.2], look("lamp", [0.62, 0.035, 0.015], 0.26), 0.42);
  for (const u of [55.6, 58.4, 61.2]) {
    lump(w, west, [u - 0.16, u + 0.16, 0, 5.6], 0.4, 0.62, look("steel", [0.5, 0.06, 0.04], 0.08));
  }
  shine.push([...west(58.4, 2.6, 1.2), 8, 1, 0.14, 0.06, 0.16]);
  const brass = look("steel", [0.42, 0.37, 0.25], 0.08);
  lump(w, west, [59, 62.4, 0, 2.6], 1, 2.2, brass);
  for (let drawer = 0; drawer < 9; drawer += 1) {
    lump(w, west, [59.1, 62.3, 0.18 + drawer * 0.27, 0.25 + drawer * 0.27], 2.2, 2.26, DARK);
  }
  table(w, [left + 1.9, 0, front - 56.8], [1.1, 0.95, 3.2], DARK, 0);
  for (const [u, size] of [[55.6, 0.44], [56.4, 0.3], [57.8, 0.5]]) {
    lump(w, west, [u, u + size * 1.4, 0.98, 0.98 + size * 0.6], 1.6, 2.2, look("wood", [0.5, 0.22, 0.12], 0.08));
  }
  w.bar(west(57.2, 0.96, 1.7), west(57.2, 2.3, 1.7), 0.1, 0.1, DARK);
  lump(w, west, [56.9, 57.5, 2.1, 2.5], 1.6, 1.9, PAINTS.steel(0.1));
  shine.push([...west(58.2, 1.3, 2.4), 2.4, 1, 0.8, 0.4, 0.6]);
  // A container with its long side open: a bench in teal light, with a lamp along its top.
  const teal = look("lamp", [0.08, 0.36, 0.3], 0.34);
  const box = [66, 74];
  lump(w, west, [box[0], box[1], 0, 0.8], 0.4, 3, DARK);
  lump(w, west, [box[0], box[1], 2.7, 3.1], 0.4, 3, DARK);
  lump(w, west, [box[0], box[0] + 0.3, 0.8, 2.7], 0.4, 3, DARK);
  lump(w, west, [box[1] - 0.3, box[1], 0.8, 2.7], 0.4, 3, DARK);
  patch(w, west, [box[0] + 0.3, box[1] - 0.3, 0.8, 2.7], teal, 1.6);
  lump(w, west, [box[0] + 1, box[1] - 1, 2.5, 2.62], 2, 2.2, look("lamp", [0.8, 1, 0.95], 1));
  shine.push([...west(70, 2.5, 2.6), 6, 0.36, 1, 0.86, 0.5], [...west(70, 1.4, 3.6), 8, 0.2, 0.7, 0.6, 0.2]);
  for (let index = 0; index < 6; index += 1) {
    const u = box[0] + 0.8 + index * 1.14;
    lump(w, west, [u, u + 0.7, 0.24, 0.62], 3, 3.05, [PAINTS.steel(0.1), DARK][index % 2]);
    if (index % 2 === 0) {
      lump(w, west, [u, u + 0.6, 0.82, 1.1 + 0.4 * chanceAt(index, 1, 320)], 1.8, 2.4, [PAINTS.white(0.1), PAINTS.steel(0.1)][(index / 2) % 2]);
    }
  }
  return shine;
}

// The ship under its cloth, Saint-14's corner, and the stand at the edge of the apron.
export function buildCrewEast(w) {
  const shine = [];
  const detail = w.detail;
  // Cloth lies over a ship: a tall fin, a broad back, and folds down to the deck.
  const at = [128.6, 0, -33.4];
  const navy = look("cloth", [0.055, 0.065, 0.12], 0.1);
  const across = [10, 16, 24][detail];
  const along = [8, 12, 18][detail];
  const height = (x, z) => {
    const back = Math.max(0, 1 - (x / 4.4) ** 2) * Math.max(0, 1 - ((z + 0.4) / 5.6) ** 2);
    const fin = 2.6 * bell(Math.hypot(x / 0.9, (z + 1.8) / 1.7));
    const wings = 1.1 * bell((z + 0.6) / 1.8) * Math.max(0, 1 - Math.abs(x) / 5);
    return 0.05 + 1.9 * back ** 0.6 + fin + wings + 0.12 * Math.sin(x * 3.1 + z) * Math.sin(z * 2.3);
  };
  const place = (x, z, lift = 0) => {
    // The front looks to the west, to the middle of the Hangar.
    return [at[0] - z, height(x, z) + lift, at[2] + x];
  };
  const rows = [];
  for (let row = 0; row <= along; row += 1) {
    const z = -4.8 + (10 * row) / along;
    const list = [];
    for (let index = 0; index <= across; index += 1) {
      list.push(place(-4.6 + (9.2 * index) / across, z));
    }
    rows.push(list);
  }
  w.skin(rows, navy, { sharp: 0.2 });
  // The print follows the cloth, so it is laid on in small pieces.
  const parts = [5, 7, 9][detail];
  const corner = (index, row, lift) => {
    return place(-2.6 + (5.2 * index) / parts, 4.4 - (5.2 * row) / parts, lift);
  };
  printOn(w, parts, (index, row) => {
    return corner(index, row, 0.1);
  });
  // Saint-14's corner: a round rug, green cases with candles, and screens with an eye.
  const [x, z] = [111, -3.4];
  flatRing(w, [x, 0.03, z], 0.02, 1.5, 0, ROUND, [16, 24, 36][detail], look("cloth", [0.62, 0.4, 0.14], 0.1));
  flatRing(w, [x, 0.03, z], 1.5, 1.62, 0, ROUND, [16, 24, 36][detail], look("cloth", [0.16, 0.08, 0.05], 0.1));
  flatRing(w, [x, 0.03, z], 1.62, 2.3, 0, ROUND, [16, 24, 36][detail], look("cloth", [0.46, 0.25, 0.1], 0.1));
  const green = look("steel", [0.13, 0.2, 0.17], 0.1);
  const cases = [[109.2, -1, 1.5, 0.8, 0.1], [109, -1, 1.1, 1.5, -0.1], [110.8, -0.6, 1.3, 0.8, 0], [113.4, -1.2, 1.4, 1, -0.2]];
  for (const [boxX, boxZ, wide, high, turn] of cases) {
    crate(w, [boxX, 0, boxZ], [wide, high, 1], green, turn);
  }
  const wax = look("lamp", [0.95, 0.7, 0.36], 0.24);
  const candles = [6, 12, 18][detail];
  for (let index = 0; index < candles; index += 1) {
    const [boxX, boxZ, wide, high] = cases[index % 4];
    const spot = [boxX + (chanceAt(index, 1, 330) - 0.5) * wide * 0.7, high + 0.02, boxZ + (chanceAt(index, 2, 330) - 0.5) * 0.6];
    const tall = 0.16 + 0.34 * chanceAt(index, 3, 330);
    w.turned(spot, [0, 1, 0], [[0, 0.1], [0.04, 0.05], [tall, 0.045], [tall + 0.01, 0.01]], 6, wax);
    if (index < 12) {
      shine.push([spot[0], spot[1] + tall + 0.07, spot[2], 0.7, 1, 0.72, 0.3, 1]);
    }
  }
  shine.push([x, 1.7, z + 2, 5, 1, 0.62, 0.26, 0.24]);
  for (const [from, turn] of [[110.2, 0], [112.7, -0.12]]) {
    const on = (u, v, d = 0) => {
      return [from + u, 1.7 + v, -0.2 + u * turn - d];
    };
    lump(w, (u, v, d) => {
      return on(2 - u, v, d);
    }, [-0.05, 2.05, -0.05, 1.5], -0.1, 0, DARK);
    signOn(w, (u, v, d) => {
      return on(2 - u, v, d);
    }, [0, 2, -0.28, 1.72], 0.02, "eye", [0.2, 0.17, 0.1], 0.1);
    w.bar(on(1, -1.7), on(1, 0), 0.1, 0.1, DARK);
    shine.push([...on(1, 0.7, 0.3), 2.6, 1, 0.8, 0.46, 0.4]);
  }
  // A bronze cup, and a long banner of his on a post.
  w.turned([109.4, 0, -3.2], [0, 1, 0], [[0, 0.2], [0.05, 0.08], [0.3, 0.06], [0.42, 0.22], [0.76, 0.3], [0.77, 0.24], [0.5, 0.02]], [8, 12, 18][detail], look("brass", [0.7, 0.48, 0.2], 0.12));
  w.bar([114.6, 0, -1.6], [114.6, 7.4, -1.6], 0.12, 0.12, DARK);
  w.bar([113.6, 7.2, -1.6], [115.6, 7.2, -1.6], 0.1, 0.1, DARK);
  w.box([114.6, 5, -1.72], [1.7, 4.2, 0.03], look("cloth", [0.12, 0.1, 0.08], 0.1));
  signOn(w, (u, v, d) => {
    return [114.6 - u, 5.6 + v, -1.75 - d];
  }, [-0.8, 0.8, -0.8, 0.8], 0, "eye", [0.12, 0.1, 0.08], 0.1);
  // The dark stand at the edge of the apron, with yellow rails and steps on its side.
  const stand = { left: 92.4, right: 98.6, back: -66, front: -61.4, y: 2.4 };
  const yellow = PAINTS.yellow(0.7);
  slab(w, stand.left, stand.right, stand.back, stand.front, stand.y, PAINTS.grate(0.8));
  w.box([(stand.left + stand.right) / 2, stand.y - 0.16, (stand.back + stand.front) / 2], [stand.right - stand.left, 0.28, stand.front - stand.back], look("steel", [0.2, 0.2, 0.22], 0.7), "top");
  for (const postX of [stand.left + 0.2, stand.right - 0.2]) {
    for (const postZ of [stand.back + 0.2, stand.front - 0.2]) {
      w.box([postX, stand.y / 2, postZ], [0.24, stand.y, 0.24], look("steel", [0.2, 0.2, 0.22], 0.7), "bottom");
    }
  }
  w.railing([[stand.left, stand.y, stand.front], [stand.left, stand.y, stand.back], [stand.right, stand.y, stand.back], [stand.right, stand.y, stand.front - 1.8]], yellow, { high: 1.1, step: 1.8, bars: 2 });
  stairs(w, [94, stand.y, stand.front], [94, 0, stand.front + 3.6], 2.2, 10, PAINTS.grate(0.8), look("steel", [0.2, 0.2, 0.22], 0.7), 0);
  for (const side of [92.8, 95.2]) {
    w.railing([[side, stand.y, stand.front], [side, 0, stand.front + 3.6]], yellow, { high: 1, step: 2, bars: 2 });
  }
  // Shelves on a braced frame beside it, and small crates.
  rack(w, [99.6, 0, -57], [-1, 0], [3, 2.6], 41, 0.4);
  crate(w, [99.4, 0, -60.6], [1.2, 1.2, 1.2], PAINTS.blue(0.7), 0.1);
  crate(w, [97.4, stand.y, -65], [1, 0.8, 0.8], PAINTS.wood(0.8), 0.2);
  return shine;
}

// Lays the laurel sign over places on a grid of so many parts.
function printOn(w, parts, placeAt) {
  const [from, , to] = signSheet("laurel");
  const inSheet = (index, row) => {
    return [from[0] + ((to[0] - from[0]) * index) / parts, from[1] + ((to[1] - from[1]) * row) / parts];
  };
  for (let row = 0; row < parts; row += 1) {
    for (let index = 0; index < parts; index += 1) {
      w.quad(placeAt(index, row), placeAt(index + 1, row), placeAt(index + 1, row + 1), placeAt(index, row + 1), look("mark", [0.055, 0.065, 0.12], 0.1), [inSheet(index, row), inSheet(index + 1, row), inSheet(index + 1, row + 1), inSheet(index, row + 1)]);
    }
  }
}

// Explore: two corners of the crew on the east side of the Hangar in the Tower of Destiny
// 2: the ship under a printed cloth, and Saint-14's candles and screens beside his ship.
import { signSheet } from "./tower-two-paint.js";
import { chanceAt } from "./tower-two-welder.js";
import { PAINTS, crate, flatRing, look, lump, signOn } from "./tower-two-parts.js";
import { onHangarLevel } from "./tower-two-hangar-parts.js";

const ROUND = Math.PI * 2;
const DARK = PAINTS.dark(0.08);

// A soft hill: 1 in its middle, and nearly nothing from 2 on.
function bell(far) {
  return Math.exp(-(far * far));
}

// The ship under its cloth, and Saint-14's corner beside his ship.
export const buildCrewEast = onHangarLevel((w) => {
  const shine = [];
  const detail = w.detail;
  // Cloth lies over a ship: a tall fin, a broad back, and folds down to the deck.
  const at = [129.6, 0, -31.6];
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
  shine.push(...saintCorner(w, [2.6, 0, -8.2]));
  return shine;
});

// Saint-14's corner, moved by `shift` from where it is measured.
function saintCorner(w, shift) {
  const shine = [];
  w.within(shift, [1, 0, 0], [0, 1, 0], [0, 0, 1], () => {
    saintThings(w, shine);
  });
  return shine.map(([x, y, z, ...rest]) => {
    return [x + shift[0], y + shift[1], z + shift[2], ...rest];
  });
}

// What stands there, and its lamps into `shine`.
function saintThings(w, shine) {
  const detail = w.detail;
  // A round rug, green cases with candles, and screens with an eye.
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

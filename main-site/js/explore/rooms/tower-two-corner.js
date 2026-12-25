// Explore: the corner of the Courtyard in the Tower of Destiny 2 where the old tree
// stands: its bed, the round stone steps behind it, the lawn with slim trees that reaches
// out over the City, and the wall with ivy and a bust. Also the red tent under the
// gallery, and the broken old tower that leans over the Hangar.
import { CORNER, COURT, GALLERY, TIER, TREE, ZAVALA } from "./tower-two-plan.js";
import { add, chanceAt } from "./tower-two-welder.js";
import { PAINTS, barrel, crate, fern, flatRing, girder, ivy, lantern, look, lump, parapet, patch, plane, roundWall, sail, signOn } from "./tower-two-parts.js";
import { PINK_LEAVES, oldTree, shrub } from "./tower-two-tree.js";

const ROUND = Math.PI * 2;

// The tree, its bed in the floor, and the steps round it.
export function buildCorner(w) {
  const shine = [];
  const { x, z, radius } = TREE;
  const steps = [16, 26, 40][w.detail];
  const stone = look("stone", [0.45, 0.45, 0.46]);
  const { from, to, inner, deep, high, count, outer } = CORNER;
  // The bed with a low kerb, and the plate with a gilt rim before it.
  flatRing(w, [x, 0.05, z], 0.02, radius, 0, ROUND, steps, look("lawn", [0.17, 0.2, 0.11]));
  roundWall(w, [x, z], [[radius - 0.1, 0.04], [radius - 0.1, 0.22], [radius + 0.24, 0.22], [radius + 0.3, 0]], 0, ROUND, steps, stone, { sharp: 0.9 });
  const plate = [x - 3.4, z - 4.1];
  flatRing(w, [plate[0], 0.05, plate[1]], 0.02, 1.7, 0, ROUND, 8, look("relief", [0.5, 0.56, 0.52]));
  roundWall(w, plate, [[1.62, 0.04], [1.62, 0.12], [1.86, 0.12], [1.92, 0]], 0, ROUND, 8, look("brass", [0.62, 0.5, 0.26]), { sharp: 0.9 });
  // Its arch is open towards the middle of the Courtyard.
  w.within([x, 0.1, z], [-0.8, 0, 0.6], [0, 1, 0], [0.6, 0, 0.8], () => {
    oldTree(w, PINK_LEAVES);
  });
  // A stone trough with flowers between its two legs.
  const trough = [x - 0.75, z - 0.55];
  w.turned([trough[0], 0.05, trough[1]], [0, 1, 0], [[0, 0.9], [0.6, 1.15], [0.78, 1.15], [0.78, 1]], [8, 12, 18][w.detail], look("stone", [0.66, 0.67, 0.7]));
  flatRing(w, [trough[0], 0.74, trough[1]], 0.02, 1.05, 0, ROUND, 12, look("lawn", [0.3, 0.38, 0.14]));
  for (let index = 0; index < 9; index += 1) {
    const angle = index * 2.4;
    let colour = [0.34, 0.48, 0.18];
    if (index % 3 === 0) {
      colour = [0.46, 0.26, 0.68];
    }
    fern(w, [trough[0] + Math.cos(angle) * 0.6, 0.74, trough[1] + Math.sin(angle) * 0.6], 0.7 + 0.4 * chanceAt(index, 7, 61), look("leaf", colour), index + 160);
  }
  for (let index = 0; index < 26; index += 1) {
    const angle = chanceAt(index, 1, 61) * ROUND;
    const far = 2.4 + chanceAt(index, 2, 61) * (radius - 2.8);
    const isFlower = index % 4 === 0;
    let colour = [0.2 + 0.12 * chanceAt(index, 3, 61), 0.34, 0.15];
    if (isFlower) {
      colour = [0.42, 0.24, 0.6];
    }
    fern(w, [x + Math.cos(angle) * far, 0.06, z + Math.sin(angle) * far], 0.5 + 0.45 * chanceAt(index, 4, 61), look("leaf", colour), index + 60);
  }
  // Round steps to sit on, higher and higher.
  const profile = [[inner, 0]];
  for (let step = 0; step < count; step += 1) {
    profile.push([inner + step * deep, (step + 1) * high], [inner + (step + 1) * deep, (step + 1) * high]);
  }
  roundWall(w, [x, z], profile, from, to, steps, stone, { sharp: 0.9 });
  const lawnAt = inner + count * deep;
  const top = count * high;
  roundWall(w, [x, z], [[lawnAt, top], [lawnAt, top + 0.36], [lawnAt + 0.4, top + 0.36], [lawnAt + 0.4, top + 0.16], [outer - 0.5, top + 0.2]], from, to, steps, stone, { sharp: 0.9 });
  roundWall(w, [x, z], [[lawnAt + 0.42, top + 0.2], [outer - 0.42, top + 0.24]], from, to, steps, look("lawn", [0.27, 0.31, 0.15]));
  // Its outer wall over the City, round below, and its rail.
  roundWall(w, [x, z], [[outer - 0.44, top + 0.2], [outer - 0.44, top + 0.6], [outer, top + 0.6], [outer + 0.1, top - 0.5], [outer - 0.3, -2.4], [outer - 2, -4.6], [outer - 5, -6.4]], from, to, steps, PAINTS.concrete(), { sharp: 0.7 });
  roundWall(w, [x, z], [[outer + 0.24, top - 0.2], [outer + 0.24, top - 0.8], [outer + 0.02, top - 0.9]], from, to, steps, PAINTS.dark(), { sharp: 0.9 });
  const posts = [9, 14, 20][w.detail];
  const railAt = Array.from({ length: posts }, (empty, index) => {
    const angle = from + ((to - from) * index) / (posts - 1);
    return [x + Math.cos(angle) * (outer - 0.2), top + 0.6, z + Math.sin(angle) * (outer - 0.2)];
  });
  w.railing(railAt, PAINTS.dark(), { high: 0.8, step: 3, bars: 2 });
  // The open ends of the steps are closed by cheeks of the same stone.
  for (const angle of [from, to]) {
    const at = (far, y) => {
      return [x + Math.cos(angle) * far, y, z + Math.sin(angle) * far];
    };
    for (let step = 0; step < count; step += 1) {
      w.bar(at(inner + step * deep, ((step + 1) * high) / 2), at(outer, ((step + 1) * high) / 2), 0.5, (step + 1) * high + 0.06, stone, { hasEnds: true });
    }
  }
  // Slim trees in the lawn, bushes, lamps in the steps, and leaves that fell.
  for (let index = 0; index < 7; index += 1) {
    const angle = 0.36 + index * 0.21;
    const far = (lawnAt + outer) / 2 + 0.4 * (chanceAt(index, 1, 62) - 0.5);
    shrub(w, [x + Math.cos(angle) * far, top + 0.1, z + Math.sin(angle) * far], 4.2 + 1.8 * chanceAt(index, 2, 62), index + 70, { colours: [[0.26, 0.36, 0.17], [0.32, 0.42, 0.22], [0.2, 0.3, 0.15]] });
  }
  for (let index = 0; index < 5; index += 1) {
    const angle = from + 0.24 + index * 0.4;
    const at = [x + Math.cos(angle) * (inner - 0.04), high * 0.55, z + Math.sin(angle) * (inner - 0.04)];
    shine.push([...at, 1.1, 1, 0.86, 0.62, 0.5]);
    w.box(at, [0.2, 0.12, 0.2], look("lamp", [1, 0.9, 0.7], 0.8));
  }
  for (let index = 0; index < [30, 80, 150][w.detail]; index += 1) {
    const angle = Math.PI * 0.55 + chanceAt(index, 5, 9) * Math.PI;
    const far = radius + 0.6 + chanceAt(index, 6, 9) * 6;
    const at = [x + Math.cos(angle) * far, 0.026, z + Math.sin(angle) * far];
    if (at[2] < COURT.front - 0.4 && Math.hypot(at[0] - plate[0], at[2] - plate[1]) > 2) {
      const size = 0.05 + 0.05 * chanceAt(index, 7, 9);
      const turn = chanceAt(index, 8, 9) * 3;
      const [c, s] = [Math.cos(turn) * size, Math.sin(turn) * size];
      w.quad([at[0] - c, at[1], at[2] - s], [at[0] + s, at[1], at[2] - c], [at[0] + c, at[1], at[2] + s], [at[0] - s, at[1], at[2] + c], look("cloth", PINK_LEAVES[index % 4]));
    }
  }
  // The ivy wall behind the steps, with a bust on its foot and two bowls of stone.
  const wallX = TIER.left - 0.06;
  const wall = plane([wallX - 0.1, 0, 18.3], [0, 1]);
  lump(w, wall, [0, 16.4, 0, 4.5], -0.1, 0.12, PAINTS.shade());
  lump(w, wall, [-0.1, 16.4, 4.5, 4.66], -0.1, 0.2, PAINTS.cast());
  ivy(w, [wallX - 0.24, 4.66, 34.2], [wallX - 0.24, 4.66, 18.4], 3, [-1, 0, 0], PAINTS.leaf(), 63);
  const bust = [x + lawnAt - 0.5, top, z];
  w.box(add(bust, [0, 0.55, 0]), [0.56, 1.1, 0.56], look("stone", [0.72, 0.73, 0.75]), "bottom");
  w.turned(add(bust, [0, 1.1, 0]), [0, 1, 0], [[0, 0.16], [0.1, 0.14], [0.2, 0.3], [0.36, 0.31], [0.46, 0.13], [0.56, 0.12], [0.66, 0.18], [0.82, 0.19], [0.96, 0.12], [1, 0.02]], [7, 10, 14][w.detail], look("stone", [0.62, 0.63, 0.66]));
  shine.push([bust[0] - 0.4, bust[1] + 0.9, bust[2], 2, 0.9, 0.94, 1, 0.3]);
  for (const angle of [-0.42, 0.42]) {
    const at = [x + Math.cos(angle) * (lawnAt - 0.55), top, z + Math.sin(angle) * (lawnAt - 0.55)];
    w.turned(at, [0, 1, 0], [[0, 0.4], [0.2, 0.7], [0.5, 0.74], [0.54, 0.6], [0.4, 0.5]], [8, 12, 18][w.detail], look("stone", [0.6, 0.6, 0.6]));
    for (let index = 0; index < 5; index += 1) {
      fern(w, add(at, [(chanceAt(index, 1, 65) - 0.5) * 0.7, 0.36, (chanceAt(index, 2, 65) - 0.5) * 0.7]), 0.8, PAINTS.leaf(), index + 90);
    }
  }
  // The low walls that join it to Zavala's balcony and to the level above the bay.
  const end = [x + Math.cos(to) * outer, z + Math.sin(to) * outer];
  shine.push(...parapet(w, [[ZAVALA.right, 0, COURT.front], [end[0], 0, COURT.front]], PAINTS.cast(), { high: 0.9, thick: 0.4, lamps: 1 }));
  w.box([(ZAVALA.right + COURT.right) / 2, -0.4, COURT.front + 0.15], [COURT.right - ZAVALA.right, 0.8, 0.3], PAINTS.concrete());
  return shine;
}

// The crimson tent at the north end of the gallery, open to the Courtyard.
export function buildTent(w) {
  const shine = [];
  const [back, front] = [GALLERY.north + 0.4, 1.9];
  const inner = GALLERY.front - 1.3;
  const reach = GALLERY.front + 4.4;
  const red = look("cloth", [0.5, 0.025, 0.06], 0.8);
  const dark = look("cloth", [0.26, 0.012, 0.03], 0.4);
  sail(w, [[GALLERY.front + 0.5, 4.9, front + 0.7], [GALLERY.front + 0.5, 4.9, back - 0.9], [reach, 3.5, back - 1], [reach + 0.3, 3.4, front + 0.9]], 0.42, red);
  sail(w, [[GALLERY.front + 0.7, 5.2, front + 1.6], [GALLERY.front + 0.7, 5.2, back + 1], [reach - 1.6, 3.9, back + 1.6], [reach - 1.8, 3.8, front + 1.9]], 0.3, red);
  for (const z of [back - 0.9, front + 0.8]) {
    w.bar([reach + 0.1, 0, z], [reach, 3.5, z], 0.08, 0.08, PAINTS.dark());
    w.bar([reach + 1.3, 0, z], [reach, 3.5, z], 0.03, 0.03, PAINTS.black());
  }
  // Heavy curtains behind and at both sides.
  const behind = plane([inner, 0, front], [0, -1]);
  patch(w, behind, [0, front - back, 0, 4.5], dark, 0.02);
  for (const [z, way] of [[back, 1], [front, -1]]) {
    const folds = [6, 10, 16][w.detail];
    const rows = [0, 1.4, 4.4].map((y) => {
      return Array.from({ length: folds + 1 }, (empty, index) => {
        const share = index / folds;
        const drawn = 1 - 0.34 * Math.sin((y / 4.4) * Math.PI) * share;
        return [inner + 2.9 * share * drawn, y, z + way * 0.12 * Math.sin(index * 2.1)];
      });
    });
    w.skin(rows, red, { sharp: 0.2 });
  }
  signOn(w, behind, [2.2, 4, 1.7, 3.5], 0.06, "shield", [0.07, 0.09, 0.08], 0.5);
  // The round stage with a drum, a glowing stone and the tall green cabinet.
  const middle = [GALLERY.front + 1.2, (back + front) / 2];
  flatRing(w, [middle[0], 0.016, middle[1]], 0.02, 3, 0, ROUND, 30, look("rug", [0.26, 0.03, 0.04], 0.6));
  flatRing(w, [middle[0], 0.026, middle[1]], 2.6, 2.72, 0, ROUND, 30, look("steel", [0.5, 0.12, 0.1], 0.6));
  barrel(w, [GALLERY.front + 0.4, 0.6, front - 1.3], 0.42, 0.66, look("cloth", [0.6, 0.2, 0.12], 0.6));
  w.box([GALLERY.front + 0.4, 0.3, front - 1.3], [0.7, 0.6, 0.7], PAINTS.wood(0.6), "bottom");
  const cabinet = plane([GALLERY.front - 0.3, 0, back + 1.7], [0, -1]);
  w.box([GALLERY.front - 0.7, 1.25, back + 1.1], [0.8, 2.5, 1.2], look("steel", [0.12, 0.28, 0.22], 0.5), "bottom");
  for (let row = 0; row < 8; row += 1) {
    patch(w, cabinet, [0.14, 1.06, 0.4 + row * 0.25, 0.56 + row * 0.25], look("lamp", [0.3, 0.95, 0.72], 0.5 + 0.3 * chanceAt(row, 1, 66)), 0.02);
  }
  shine.push([GALLERY.front - 0.1, 1.4, back + 1.1, 2.4, 0.24, 0.9, 0.66, 0.35]);
  w.box([GALLERY.front + 0.1, 0.45, middle[1]], [0.9, 0.9, 0.9], PAINTS.dark(0.6), "bottom");
  w.box([GALLERY.front + 0.1, 1.2, middle[1]], [0.44, 0.5, 0.5], look("lamp", [0.4, 0.62, 1], 0.7), "bottom");
  shine.push([GALLERY.front + 0.4, 1.2, middle[1], 1.8, 0.36, 0.6, 1, 0.5]);
  crate(w, [GALLERY.front + 2.6, 0, back - 0.1], [0.9, 0.8, 0.9], PAINTS.blue(0.8), 0.3);
  for (const [x, y, z, tint] of [[reach - 0.2, 3.1, front + 0.3, [1, 0.5, 0.34]], [GALLERY.front + 1.8, 3.4, front - 0.8, [1, 0.86, 0.66]], [GALLERY.front + 1.5, 3.1, front - 1.5, [1, 0.8, 0.56]], [GALLERY.front + 2.1, 2.9, back + 1.1, [1, 0.44, 0.34]]]) {
    shine.push(lantern(w, [x, y, z], tint, { wide: 0.5, high: 0.72, strength: 0.6 }));
  }
  return shine;
}

// The broken old tower behind the Hangar: white and red, torn open at its top, held by
// yellow scaffolds, and leaning towards the Courtyard.
export function buildOldTower(w) {
  const shine = [];
  const pale = look("concrete", [0.64, 0.64, 0.65]);
  const red = look("concrete", [0.6, 0.17, 0.12]);
  const dark = PAINTS.shade(0.6);
  const lean = [-0.2, 0.97, 0.1];
  w.within([206, -14, -74], [0.98, 0.2, 0], lean, [-0.02, -0.1, 0.99], () => {
    const sides = 16;
    const ring = (y, half, tear = 0) => {
      return Array.from({ length: sides }, (empty, index) => {
        const angle = (index / sides) * ROUND + ROUND / 32;
        const box = 1 / Math.max(Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle)));
        const far = half * Math.min(box, 1.2);
        return [Math.cos(angle) * far, y - tear * chanceAt(index, 1, 67), Math.sin(angle) * far * 0.8];
      });
    };
    const levels = [[0, 24], [34, 22.6], [36, 23.4], [44, 23], [46, 21.6], [72, 19.6], [74, 20.6], [80, 20.2], [82, 18.8], [106, 17]];
    const paints = [pale, dark, red, dark, pale, dark, red, dark, pale];
    for (let index = 0; index < levels.length - 1; index += 1) {
      const [one, two] = [levels[index], levels[index + 1]];
      let tear = 0;
      if (index === levels.length - 2) {
        tear = 17;
      }
      w.skin([ring(...one), ring(two[0], two[1], tear)], paints[index], { isRound: true, sharp: 0.7 });
    }
    w.skin([ring(84, 16.4), ring(112, 13, 14), ring(118, 6, 20)], PAINTS.black(0.6), { isRound: true, sharp: 0.9 });
    // Ribs down its sides, rows of windows, and torn girders at the top.
    for (let index = 0; index < 4; index += 1) {
      for (const share of [-0.62, 0, 0.62]) {
        const turn = (index * ROUND) / 4;
        const at = (y, half) => {
          const [u, v] = [half * 1.02, half * share];
          return [Math.cos(turn) * u - Math.sin(turn) * v, y, (Math.sin(turn) * u + Math.cos(turn) * v) * 0.8];
        };
        w.bar(at(0, 24), at(96, 18), 1.4, 1.6, pale);
        if (w.detail > 0) {
          for (const y of [12, 24, 54, 64, 90]) {
            const half = 24 - y * 0.063;
            const [one, two] = [at(y, half), at(y, half * 1.012)];
            w.box([(one[0] + two[0]) / 2 + 3 * Math.abs(Math.sin(turn)), y, (one[2] + two[2]) / 2 + 3 * Math.abs(Math.cos(turn))], [2.6, 3, 2.6], PAINTS.black(0.6));
          }
        }
      }
    }
    for (let index = 0; index < [8, 16, 26][w.detail]; index += 1) {
      const angle = chanceAt(index, 2, 67) * ROUND;
      const far = 6 + 10 * chanceAt(index, 3, 67);
      const foot = [Math.cos(angle) * far, 88 + 14 * chanceAt(index, 4, 67), Math.sin(angle) * far * 0.8];
      w.bar(foot, add(foot, [(chanceAt(index, 5, 67) - 0.5) * 16, 6 + 16 * chanceAt(index, 6, 67), (chanceAt(index, 7, 67) - 0.5) * 14]), 0.8, 0.8, PAINTS.black(0.8));
    }
    // Slabs that hang loose, and the scaffolds on the side of the Courtyard.
    for (let index = 0; index < 7; index += 1) {
      const y = 50 + index * 7;
      w.box([-21 + index * 0.4 + 3 * (chanceAt(index, 8, 67) - 0.5), y, -9 + 18 * chanceAt(index, 9, 67)], [5, 3.6, 6], [pale, PAINTS.black(0.7), dark][index % 3]);
    }
    const yellow = PAINTS.yellow();
    for (const z of [-12, -2]) {
      w.truss([-26, 0, z], [-23, 58, z], { wide: 3, high: 3, bay: 5, thick: 0.4, strut: 0.24, look: yellow });
    }
    for (let y = 8; y < 58; y += 10) {
      w.box([-25.4, y, -7], [5, 0.5, 14], yellow);
    }
    girder(w, [-26, 58, -12], [-26, 58, 14], 1.6, yellow);
    w.truss([4, 104, 0], [9, 138, 0], { wide: 1.6, high: 1.6, bay: 3, thick: 0.3, strut: 0.18, look: PAINTS.redSteel() });
  });
  shine.push([171, 58, -72, 5, 1, 0.3, 0.16, -0.8], [178, 124, -62, 6, 1, 0.24, 0.14, -0.8]);
  return shine;
}

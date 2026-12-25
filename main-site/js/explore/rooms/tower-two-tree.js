// Explore: the trees of the Tower of Destiny 2: the old red one in the Courtyard, the
// green one in the inner yard, and small ones in tubs and on roofs.
import { chanceAt, add, unitOf } from "./tower-two-welder.js";
import { flatRing, look, roundWall, PAINTS } from "./tower-two-parts.js";

// A limb along places with a radius at each: a round skin with thick strands.
function limb(w, places, radii, sides, twist, paint) {
  let side = [1, 0, 0];
  const rows = places.map((place, index) => {
    const next = places[Math.min(index + 1, places.length - 1)];
    const before = places[Math.max(index - 1, 0)];
    const way = unitOf(add(next, before, -1));
    // Each ring takes the way across from the one before, so that the skin doesn't twist.
    if (Math.abs(way[0]) > 0.96 && index === 0) {
      side = [0, 0, 1];
    }
    side = unitOf(add(side, way, -(side[0] * way[0] + side[1] * way[1] + side[2] * way[2])));
    const other = unitOf([way[1] * side[2] - way[2] * side[1], way[2] * side[0] - way[0] * side[2], way[0] * side[1] - way[1] * side[0]]);
    const line = [];
    for (let step = 0; step < sides; step += 1) {
      const turn = (step / sides) * Math.PI * 2;
      const radius = radii[index] * (1 + 0.18 * Math.sin(turn * 3 + index * 0.3));
      line.push(add(add(place, side, Math.cos(turn + twist * index) * radius), other, Math.sin(turn + twist * index) * radius));
    }
    return line;
  });
  w.skin(rows, paint, { isRound: true, sharp: 0.2 });
}

// A flat cloud of leaf cards round a place.
function leaves(w, at, [wide, high], count, seed, colours, open) {
  for (let index = 0; index < count; index += 1) {
    const angle = chanceAt(index, seed, 1) * Math.PI * 2;
    const far = wide * Math.sqrt(chanceAt(index, seed, 3));
    const rise = (chanceAt(index, seed, 2) - 0.4) * high * (1.2 - far / wide);
    const middle = [at[0] + Math.cos(angle) * far, at[1] + rise, at[2] + Math.sin(angle) * far];
    const turn = chanceAt(index, seed, 4) * Math.PI * 2;
    const tilt = (chanceAt(index, seed, 5) - 0.5) * 1.5;
    const half = 0.4 + 0.42 * chanceAt(index, seed, 6);
    const side = [Math.cos(turn) * half, 0.15 * half, Math.sin(turn) * half];
    const up = [-Math.sin(turn) * half * Math.cos(tilt), Math.sin(tilt) * half, Math.cos(turn) * half * Math.cos(tilt)];
    const colour = colours[Math.floor(chanceAt(index, seed, 7) * colours.length * 0.999)];
    w.quad(add(add(middle, side, -1), up, -1), add(add(middle, side), up, -1), add(add(middle, side), up), add(add(middle, side, -1), up), look("leaf", colour, open * (0.8 + 0.2 * chanceAt(index, seed, 8))));
  }
}

// A tree with a winding trunk and flat clouds of leaves at the ends of its limbs.
export function tree(w, [x, y, z], tall, seed, { thick = tall * 0.07, wide = tall * 0.5, colours, open = 1, lean = 1, bark = look("bark", [0.44, 0.38, 0.34], open), hasRoots = false, share = 1 }) {
  const sides = [6, 8, 11][w.detail];
  const steps = [5, 7, 10][w.detail];
  const trunk = [];
  const radii = [];
  for (let step = 0; step <= steps; step += 1) {
    const part = step / steps;
    trunk.push([x + Math.sin(part * 3.6) * thick * 1.7 * lean, y - 0.2 + part * tall * 0.6, z + Math.sin(part * 5.2) * thick * 0.9]);
    radii.push(thick * (1.3 - 0.95 * part ** 0.7 + 0.4 * Math.exp(-part * 13)));
  }
  limb(w, trunk, radii, sides, 0.24, bark);
  if (hasRoots) {
    for (let root = 0; root < 8; root += 1) {
      const angle = (root / 8) * Math.PI * 2 + chanceAt(root, seed, 20) * 0.5;
      const reach = thick * (2 + 1.4 * chanceAt(root, seed, 21));
      const way = [Math.cos(angle), 0, Math.sin(angle)];
      limb(w, [[x, y + thick * 0.8, z], add([x, y + thick * 0.35, z], way, reach * 0.45), add([x, y - 0.15, z], way, reach)], [thick * 0.5, thick * 0.32, thick * 0.08], 6, 0, bark);
    }
  }
  const limbs = [6, 8, 10][w.detail];
  const cards = Math.round([16, 34, 62][w.detail] * share);
  for (let index = 0; index < limbs; index += 1) {
    const angle = (index / limbs) * Math.PI * 2 * 1.62 + chanceAt(index, seed, 8) * 0.7;
    const level = index / limbs;
    const start = trunk[Math.max(steps - 1 - (index % 4), 2)];
    const reach = wide * (0.5 + 0.5 * chanceAt(index, seed, 9)) * (1.1 - level * 0.5);
    const lift = tall * (0.05 + 0.32 * level);
    const at = (part, high, turn = 0) => {
      return [start[0] + Math.cos(angle + turn) * reach * part, start[1] + lift * high, start[2] + Math.sin(angle + turn) * reach * part];
    };
    const end = at(1, 1, 0.2);
    limb(w, [start, at(0.36, 0.55, -0.1), at(0.7, 0.72, 0.16), end], [thick * 0.36, thick * 0.26, thick * 0.16, thick * 0.05], Math.max(5, sides - 4), 0, bark);
    leaves(w, add(end, [0, 0.3, 0]), [wide * 0.4, tall * 0.13], cards, seed * 40 + index, colours, open);
    const fork = at(0.72, 1.15, -0.55);
    limb(w, [at(0.36, 0.55, -0.1), fork], [thick * 0.2, thick * 0.05], 5, 0, bark);
    leaves(w, add(fork, [0, 0.25, 0]), [wide * 0.34, tall * 0.11], Math.round(cards * 0.7), seed * 40 + index + 20, colours, open);
  }
}

// The old tree of the Courtyard: two legs like an arch with flowers between them, that
// grow together into one thick trunk, which leans far over to -x and splits into
// limbs with clouds of leaves. Its roots run over the bed and its kerb.
export function oldTree(w, colours) {
  const [x, y, z] = [0, 0, 0];
  const bark = look("bark", [0.6, 0.57, 0.58]);
  const sides = [9, 14, 20][w.detail];
  const place = (list) => {
    return list.map((one) => {
      return [x + one[0], y + one[1], z + one[2]];
    });
  };
  limb(w, place([[-2.3, -0.3, 0.3], [-2.1, 0.7, 0.2], [-1.8, 1.7, 0.1], [-1.2, 2.9, 0], [-1.3, 4.1, -0.2], [-2.4, 5.2, -0.5], [-3.5, 6.2, -0.6], [-4, 7.5, -0.3], [-3.5, 8.8, 0.2]]), [1.7, 1.1, 1.02, 1.35, 1.6, 1.3, 0.95, 0.6, 0.3], sides, 0.12, bark);
  limb(w, place([[3.1, -0.3, 0.4], [2.7, 0.8, 0.3], [2.1, 2, 0.2], [1, 3.1, 0.1], [-0.6, 4, -0.1]]), [1.5, 0.92, 0.95, 1.15, 1.2], sides, -0.14, bark);
  const roots = [[-3, 0.2, 6], [-2.1, 0.7, 4.8], [-1.6, 0.9, 5.4], [2.6, 0.4, 5.6], [1.9, 1, 5], [0.9, 1.2, 4.6], [0.1, 0.9, 5.4], [-0.7, 0.4, 5.2], [3.1, 0.7, 4.6]];
  for (const [index, [angle, high, far]] of roots.slice(0, [5, 7, 9][w.detail]).entries()) {
    let foot = -1.4;
    if (Math.cos(angle) > 0) {
      foot = 2;
    }
    const bend = (chanceAt(index, 3, 24) - 0.5) * 1.1;
    const at = (part, level) => {
      const turn = angle + bend * part;
      return [x + foot * (1 - part) + Math.cos(turn) * far * part, y + level, z + 0.5 * (1 - part) + Math.sin(turn) * far * part];
    };
    limb(w, [at(0, 0.9 + high), at(0.2, 0.5 + high * 0.55), at(0.42, 0.34 + high * 0.1), at(0.66, 0.2), at(0.85, 0.16), at(1, -0.08)], [0.72, 0.56, 0.38, 0.3, 0.2, 0.08], [5, 7, 9][w.detail], 0.2, bark);
  }
  // Limbs from the lean of the trunk, each with two clouds of leaves.
  const ends = [
    [[-2.6, 6, -0.8], [-5.4, 7.2, -2.4], [-7.4, 7.6, -3.2]], [[-3.2, 7.2, -0.6], [-5.8, 8.8, 0.6], [-8, 9.2, 1.6]], [[-3.3, 7.8, -0.3], [-4.6, 9.8, -2.6], [-5.4, 10.6, -4.4]],
    [[-2.9, 8.6, 0], [-3, 10.4, 1.6], [-3.6, 11.2, 3.4]], [[-2.2, 5.6, -0.7], [0.2, 7.4, -2], [2, 8.4, -3]], [[-2.8, 8.8, 0.1], [-0.6, 10.2, 0.6], [1.6, 10.6, 1.4]], [[-1.2, 4.5, -0.4], [1, 6.2, 1.4], [2.6, 7.2, 2.6]], [[-2.7, 9, 0.2], [-3.2, 10.8, -0.6], [-2.6, 12, -1]],
  ];
  const cards = [34, 72, 120][w.detail];
  for (const [index, list] of ends.entries()) {
    const [start, middle, end] = place(list);
    limb(w, [start, middle, end], [0.42, 0.24, 0.07], [5, 6, 8][w.detail], 0.1, bark);
    leaves(w, add(end, [0, 0.4, 0]), [2.5, 1.5], cards, 300 + index, colours, 1);
    leaves(w, add(middle, [0.3, 0.9, 0.2]), [1.9, 1.1], Math.round(cards * 0.55), 340 + index, colours, 1);
  }
}

export const RED_LEAVES = [[0.82, 0.2, 0.12], [0.7, 0.14, 0.1], [0.9, 0.3, 0.16], [0.55, 0.1, 0.1]];
export const PINK_LEAVES = [[0.62, 0.1, 0.2], [0.76, 0.17, 0.28], [0.5, 0.06, 0.15], [0.84, 0.28, 0.38]];
export const GREEN_LEAVES = [[0.42, 0.54, 0.2], [0.34, 0.46, 0.18], [0.5, 0.58, 0.24], [0.26, 0.38, 0.16]];

// A round bed with a kerb for a tree.
export function bed(w, [x, y, z], radius, open = 1, high = 0.45) {
  flatRing(w, [x, y + high - 0.1, z], 0.02, radius, 0, Math.PI * 2, 20, look("lawn", [0.3, 0.32, 0.16], open));
  roundWall(w, [x, z], [[radius, y + high - 0.14], [radius, y + high], [radius + 0.4, y + high], [radius + 0.5, y]], 0, Math.PI * 2, [14, 20, 28][w.detail], PAINTS.cast(open));
}

// A slim upright bush or small tree in a tub.
export function shrub(w, [x, y, z], tall, seed, { hasTub = false, colours = GREEN_LEAVES, open = 1 } = {}) {
  if (hasTub) {
    w.box([x, y + 0.3, z], [0.9, 0.6, 0.9], PAINTS.cast(open), "bottom");
  }
  w.bar([x, y, z], [x, y + tall * 0.7, z], 0.07, 0.07, look("bark", [0.4, 0.34, 0.3], open));
  const count = Math.round([9, 16, 26][w.detail] * (tall / 2.4));
  for (let index = 0; index < count; index += 1) {
    const level = chanceAt(index, seed, 1);
    leaves(w, [x, y + 0.5 + level * (tall - 0.5), z], [tall * 0.24 * (1.15 - level * 0.7), 0.3], 1, seed * 90 + index, colours, open);
  }
}

// Explore: the trees of the Tower of Destiny 2: the old red one in the Courtyard, the
// green one in the inner yard, and small ones in tubs and on roofs.
import { chanceAt, add, unitOf } from "./spacewalk-welder.js";
import { flatRing, look, roundWall, PAINTS } from "./tower-two-parts.js";

// A limb along places with a radius at each: a round skin with thick strands.
function limb(w, places, radii, sides, twist, paint) {
  const rows = places.map((place, index) => {
    const next = places[Math.min(index + 1, places.length - 1)];
    const before = places[Math.max(index - 1, 0)];
    const way = unitOf(add(next, before, -1));
    let side = unitOf([way[2] + 0.001, 0, -way[0]]);
    if (Math.abs(way[1]) > 0.97) {
      side = [1, 0, 0];
    }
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

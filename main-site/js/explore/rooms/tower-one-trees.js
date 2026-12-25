// Explore: the old twisted trees of the Tower of the first Destiny, with dark roots and
// red leaves, and the smaller ones on Traveler's Walk.
import { flatRing, look, roundWall, PAINTS, fern } from "./tower-one-parts.js";
import { add, chanceAt, unitOf } from "./spacewalk-welder.js";

const BARK = look("bark", [0.42, 0.36, 0.33]);
const RED = [0.64, 0.21, 0.1];
const DARK = [0.42, 0.11, 0.09];
const ORANGE = [0.7, 0.33, 0.12];

// A limb along places with a radius at each: a round skin with a slow twist.
function limb(w, places, radii, sides, twist) {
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
      const angle = (step / sides) * Math.PI * 2 + twist * index;
      // Thick strands run up the trunk.
      const radius = radii[index] * (1 + 0.2 * Math.sin(((step / sides) * Math.PI * 2) * 3 + index * 0.2));
      line.push(add(add(place, side, Math.cos(angle) * radius), other, Math.sin(angle) * radius));
    }
    return line;
  });
  w.skin(rows, BARK, { isRound: true, sharp: 0.2 });
}

// A cloud of leaf cards round a place.
function leaves(w, at, size, count, seed) {
  for (let index = 0; index < count; index += 1) {
    const angle = chanceAt(index, seed, 1) * Math.PI * 2;
    const rise = (chanceAt(index, seed, 2) - 0.35) * 1.3;
    const far = size * (0.25 + 0.75 * chanceAt(index, seed, 3));
    const middle = [at[0] + Math.cos(angle) * far, at[1] + rise * size * 0.55, at[2] + Math.sin(angle) * far];
    const turn = chanceAt(index, seed, 4) * Math.PI * 2;
    const tilt = (chanceAt(index, seed, 5) - 0.5) * 1.3;
    const half = 0.55 + 0.45 * chanceAt(index, seed, 6);
    const side = [Math.cos(turn) * half, 0.2 * half, Math.sin(turn) * half];
    const up = [-Math.sin(turn) * half * Math.cos(tilt), Math.sin(tilt) * half, Math.cos(turn) * half * Math.cos(tilt)];
    let colour = RED;
    if (chanceAt(index, seed, 7) > 0.6) {
      colour = DARK;
    } else if (chanceAt(index, seed, 7) < 0.16) {
      colour = ORANGE;
    }
    const paint = look("leaf", colour, 0.75 + 0.25 * Math.max(0, Math.min(1, rise)));
    w.quad(add(add(middle, side, -1), up, -1), add(add(middle, side), up, -1), add(add(middle, side), up), add(add(middle, side, -1), up), paint);
  }
}

// A tree. `lean` is which way its trunk winds; `isOld` gives it thick roots.
function tree(w, [x, y, z], tall, seed, { isOld = false, lean = 1 } = {}) {
  const sides = [6, 8, 12][w.detail];
  let thick = tall * 0.045;
  if (isOld) {
    thick = tall * 0.13;
  }
  const trunk = [];
  const radii = [];
  const steps = [5, 7, 9][w.detail];
  for (let step = 0; step <= steps; step += 1) {
    const share = step / steps;
    const bend = Math.sin(share * 3.4) * thick * 1.5 * lean;
    trunk.push([x + bend, y - 0.3 + share * tall * 0.62, z + Math.sin(share * 5) * thick * 0.7]);
    radii.push(thick * (1.35 - 1.2 * share ** 0.6 + 0.35 * Math.exp(-share * 14)));
  }
  limb(w, trunk, radii, sides, 0.3);
  if (isOld) {
    for (let root = 0; root < 9; root += 1) {
      const angle = (root / 9) * Math.PI * 2 + chanceAt(root, seed, 20) * 0.5;
      const reach = thick * (2 + 1.5 * chanceAt(root, seed, 21));
      const way = [Math.cos(angle), 0, Math.sin(angle)];
      limb(w, [[x, y + thick * 0.8, z], add([x, y + thick * 0.35, z], way, reach * 0.4), add([x, y + 0.08, z], way, reach * 0.75), add([x, y - 0.2, z], way, reach)], [thick * 0.5, thick * 0.34, thick * 0.2, thick * 0.08], 6, 0);
    }
  }
  const limbs = [5, 7, 8][w.detail];
  const cards = [12, 22, 36][w.detail];
  for (let index = 0; index < limbs; index += 1) {
    const angle = (index / limbs) * Math.PI * 2 + chanceAt(index, seed, 8) * 0.9;
    let reach = tall * (0.2 + 0.2 * chanceAt(index, seed, 9));
    let lift = tall * (0.14 + 0.3 * chanceAt(index, seed, 10));
    // The lower limbs leave the trunk below its top, and those of slim trees much lower.
    let start = trunk[Math.max(steps - 1 - (index % 3), 2)];
    if (!isOld) {
      reach *= 0.62;
      lift *= 0.9;
      start = trunk[Math.max(steps - (index % Math.max(steps - 2, 1)), 2)];
    }
    const knee = [start[0] + Math.cos(angle) * reach * 0.45, start[1] + lift * 0.4, start[2] + Math.sin(angle) * reach * 0.45];
    const end = [start[0] + Math.cos(angle + 0.25) * reach, start[1] + lift, start[2] + Math.sin(angle + 0.25) * reach];
    const width = thick * 0.3;
    limb(w, [start, knee, end], [width, width * 0.7, width * 0.2], Math.max(5, sides - 4), 0);
    leaves(w, end, tall * 0.15, cards, seed * 40 + index);
    leaves(w, add(knee, [0, tall * 0.1, 0]), tall * 0.12, Math.round(cards * 0.5), seed * 40 + index + 20);
    const fork = [knee[0] + Math.cos(angle - 0.9) * reach * 0.5, knee[1] + lift * 0.5, knee[2] + Math.sin(angle - 0.9) * reach * 0.5];
    limb(w, [knee, fork], [width * 0.6, width * 0.15], 5, 0);
    leaves(w, fork, tall * 0.13, Math.round(cards * 0.7), seed * 40 + index + 30);
  }
}

// A round island of grass with a kerb for a tree.
function island(w, [x, y, z], radius) {
  flatRing(w, [x, y + 0.34, z], 0.02, radius, 0, Math.PI * 2, 20, look("lawn", [0.35, 0.36, 0.16]));
  roundWall(w, [x, z], [[radius, y + 0.3], [radius, y + 0.42], [radius + 0.45, y + 0.42], [radius + 0.45, y]], 0, Math.PI * 2, 24, PAINTS.dim());
}

// The two old trees at the back corners of the plaza, and those on the Walk.
export function buildTrees(w) {
  for (const [x, z, lean, seed] of [[-19.4, -17, 1, 1], [16.4, -19.4, -1, 2]]) {
    island(w, [x, 0, z], 4.4);
    tree(w, [x, 0.4, z], 12.5, seed, { isOld: true, lean });
    for (let index = 0; index < 5; index += 1) {
      const angle = index * 1.3 + seed;
      fern(w, [x + Math.cos(angle) * 3.4, 0.4, z + Math.sin(angle) * 3.4], 0.9, look("leaf", [0.31, 0.37, 0.17]), index + seed * 9, 5 + w.detail);
    }
  }
}

export function buildWalkTrees(w) {
  for (const [x, z, seed] of [[-16.6, -78, 3], [16.6, -78, 4], [-17.4, -56, 5], [17.4, -56, 6]]) {
    island(w, [x, 1.2, z], 1.7);
    tree(w, [x, 1.6, z], 14, seed, { lean: Math.sign(x) });
  }
}

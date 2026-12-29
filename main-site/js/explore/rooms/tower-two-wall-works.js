// Explore: the building sites on the great wall beside the Tower of Destiny 2. The wall was
// broken there, and what holds it up now is a dark, ragged crust: plates of every size, no
// two as high, with scaffolds, white stairs, pipes, tanks and masts between them. One sees
// the western one from the big balcony, to the right of the Traveler.
import { LEVELS, WALL } from "./tower-two-plan.js";
import { add, chanceAt } from "./tower-two-welder.js";
import { PAINTS, look, lump } from "./tower-two-parts.js";

const TOP = LEVELS.wall;
const CRUST = [[0.2, 0.22, 0.28], [0.28, 0.31, 0.37], [0.15, 0.17, 0.22], [0.36, 0.38, 0.42], [0.23, 0.25, 0.29], [0.48, 0.49, 0.51]];

// The two sites: from where to where, how many plates each detail gets, and a seed.
const SITES = [
  { from: -506, to: -226, plates: [15, 26, 40], seed: 1 },
  { from: 222, to: 470, plates: [8, 14, 22], seed: 2 },
];

// The edge of the wall at a place along it, as in tower-two-wall.js.
function edgeAt(x) {
  const radius = WALL.radius - 34;
  return WALL.z - Math.sqrt(Math.max(radius * radius - x * x, 1));
}

// A scaffold: posts and boards before the plates, with a slanted strut in some of its cells.
function scaffold(w, on, [left, right, low, high], far, seed) {
  const paint = [PAINTS.steel(), PAINTS.orange(), PAINTS.shade()][seed % 3];
  const posts = [2, 3, 4][w.detail];
  const floors = [3, 5, 7][w.detail];
  const at = (post, floor) => {
    return on(left + ((right - left) * post) / posts, low + ((high - low) * floor) / floors, far);
  };
  for (let post = 0; post <= posts; post += 1) {
    w.bar(at(post, 0), add(at(post, floors), [0, 2 + 3 * chanceAt(post, seed, 611), 0]), 0.5, 0.5, paint);
  }
  for (let floor = 1; floor <= floors; floor += 1) {
    w.bar(at(0, floor), at(posts, floor), 0.4, 1.7, paint);
    const cell = Math.floor(chanceAt(floor, seed, 612) * posts);
    if (w.detail > 0) {
      w.bar(at(cell, floor - 1), at(cell + 1, floor), 0.3, 0.3, paint);
    }
  }
}

// Stairs that go up a white tower in a zigzag.
function whiteStairs(w, on, u, low, high, far) {
  const white = look("container", [0.8, 0.81, 0.82]);
  const flights = [5, 8, 10][w.detail];
  const each = (high - low) / flights;
  for (let flight = 0; flight < flights; flight += 1) {
    const way = 1 - 2 * (flight % 2);
    w.bar(on(u - 3.4 * way, low + each * flight, far), on(u + 3.4 * way, low + each * (flight + 1), far), 0.9, 2, white, { hasEnds: true });
    w.bar(on(u - 4.4, low + each * flight, far), on(u + 4.4, low + each * flight, far), 0.36, 2.4, white, { hasEnds: true });
  }
  for (const side of [-4.4, 4.4]) {
    w.bar(on(u + side, low - 6, far), on(u + side, high + 1.4, far), 0.5, 0.5, white);
  }
}

// What stands on top of a plate: a tank, a hut, a mast or a crane.
function onTop(w, [x, y, z], kind, seed) {
  if (kind === 0) {
    w.turned([x, y, z], [0, 1, 0], [[0, 2.4], [4.4, 2.4], [5, 1.4], [5.2, 0.1]], [7, 10, 16][w.detail], look("steel", [0.4, 0.42, 0.46]));
  } else if (kind === 1) {
    w.box([x, y + 1.7, z], [6, 3.4, 4.6], look("container", [0.36, 0.38, 0.42]), "bottom");
    w.box([x + 1, y + 2.1, z + 2.4], [2.4, 0.9, 0.1], look("lamp", [1, 0.78, 0.48], 0.7));
  } else {
    const high = 7 + 9 * chanceAt(seed, 3, 613);
    w.bar([x, y, z], [x, y + high, z], 0.34, 0.34, PAINTS.dark());
    w.bar([x - 1.6, y + high * 0.8, z], [x + 1.6, y + high * 0.8, z], 0.24, 0.24, PAINTS.dark());
    if (kind === 3) {
      w.bar([x - 3, y + high, z], [x + 9, y + high + 1.6, z + 3], 0.5, 0.6, PAINTS.orange(), { hasEnds: true });
      w.bar([x + 8, y + high + 1.4, z + 2.8], [x + 8, y + high - 6, z + 2.8], 0.14, 0.14, PAINTS.dark());
    }
  }
}

// One site: two layers of plates on the edge of the wall, and everything on them.
function buildSite(w, { from, to, plates, seed }) {
  const shine = [];
  const count = plates[w.detail];
  const each = (to - from) / count;
  // Out of the wall is towards the City. At both ends the crust lies close to the wall.
  const on = (u, v, d) => {
    return [u, v, edgeAt(u) + d + (26 * (TOP - v)) / 330];
  };
  for (let index = 0; index < count; index += 1) {
    const share = (index + 0.5) / count;
    const swell = Math.min(1, Math.min(share, 1 - share) * 5);
    const roll = (key) => {
      return chanceAt(index, seed, 620 + key);
    };
    const left = from + each * index + 0.3 * roll(1);
    const right = left + each * (0.94 + 0.3 * roll(2));
    const far = (28 + 26 * roll(3)) * swell + 1.5;
    const top = TOP - 5 + 19 * roll(4);
    const foot = -66 - 60 * roll(5);
    const paint = look("concrete", CRUST[Math.floor(roll(6) * CRUST.length)]);
    lump(w, on, [left, right, foot, top], -12, far, paint);
    // A second plate before it, narrower, that ends higher or lower.
    const inset = each * 0.2 * roll(7);
    const upper = top - 5 - 22 * roll(8);
    lump(w, on, [left + inset, left + inset + each * (0.36 + 0.4 * roll(9)), upper - 16 - 34 * roll(10), upper], far - 0.4, far + 1.4 + 3 * roll(11), look("container", CRUST[Math.floor(roll(12) * CRUST.length)]));
    if (w.detail > 0) {
      // Dark gaps and ledges, and small warm lamps under them.
      const ledge = top - 9 - 10 * roll(13);
      lump(w, on, [left, right, ledge, ledge + 0.7], far - 0.2, far + 2.2, PAINTS.dark());
      if (roll(14) > 0.4) {
        w.box(on((left + right) / 2, ledge - 0.6, far + 1.6), [1.2, 0.5, 0.5], look("lamp", [1, 0.74, 0.42], 0.9));
      }
    }
    if (index % 2 === 0) {
      const u = left + each * 0.2;
      w.pipe([on(u, foot - 6, far + 1), on(u, top - 12 * roll(15), far + 1), on(u + each * 0.3, top - 12 * roll(15) + 1.6, far - 1)], 0.6, PAINTS.steel(), [4, 6, 8][w.detail]);
    }
    if (roll(16) > 0.35) {
      onTop(w, add(on((left + right) / 2, top, far), [0, 0, -4]), Math.floor(roll(17) * 4), index + seed);
    }
    if (index % 4 === 1) {
      scaffold(w, on, [left - 1, left + Math.max(each * 1.4, 14), top - 40, top - 3], far + 4.6, index + seed);
    }
    if (index % 9 === 5) {
      whiteStairs(w, on, left + each / 2, top - 34, top + 3, far + 6);
    }
  }
  shine.push([...on((from + to) / 2, TOP + 12, 14), 7, 1, 0.24, 0.14, -0.8]);
  return shine;
}

// Both sites on the wall.
export function buildWorksOnWall(w) {
  return SITES.flatMap((site) => {
    return buildSite(w, site);
  });
}

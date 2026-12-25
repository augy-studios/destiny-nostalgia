// Explore: what stands along Midtown's canal: the wall with the two red banners, the
// arched bridge on both sides of it, the long wall with the ivy and the great closed
// arch, the twin bridge with the yellow trees, the curved white wall of the garden,
// the quays with their steps, and the boats.

import * as paint from "./midtown-around-paint.js";
import { ACROSS, BANNER_BRIDGE, BANNER_WALL, BED, BRANCH, DOCK_QUAY, FAR_BANK, LONG_WALL, MARINA_QUAY, QUAY, SHORE, SOUTH_WALL, STREET, TWIN_BRIDGE, WATER, inPicture, isInside, planPath, planPlace } from "./midtown-around-plan.js";
import { LOOKS, ivyOn, look, onSide } from "./midtown-around-houses.js";
import { hangingPath, ordered, sidesOf, widened } from "./midtown-around-shapes.js";

const PALE = look(paint.CONCRETE, "#f8f6f6", 7);
const BRIDGE = look(paint.CONCRETE, "#a4a8c2", 7);
const DARK_ARCH = look(paint.CONCRETE, "#8f92a8", 6);
const CAP = look(paint.CONCRETE, "#ffffff", 5);
const RUSTY = look(paint.RUSTY, "#ffffff", 1);

// One side made of two places, looking away from the middle line to the left of the way
// from the first to the second.
function sideFrom(from, to) {
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const along = [(from[0] - to[0]) / long, (from[1] - to[1]) / long];
  return { from: to, to: from, long, along, out: [along[1], -along[0]] };
}

/* ------------------------------------------------------------------ */
/* Bridges                                                              */
/* ------------------------------------------------------------------ */

// A bridge of round arches between two places [x, z]. `arches` are [middle, half as
// wide] in metres from the start; `topAt(along)` is the height of its road.
export function archBridge(town, { from, to, wide, arches, topAt, lines = [] }) {
  const { yard, level } = town;
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const way = [(to[0] - from[0]) / long, (to[1] - from[1]) / long];
  const across = [-way[1], way[0]];
  const half = wide / 2;
  const foot = BED + 0.6;
  const steps = 8 + level * 5;
  // A place on the bridge.
  function place(along, height, off) {
    return [from[0] + way[0] * along + across[0] * off, height, from[1] + way[1] * along + across[1] * off];
  }
  // How high the opening under the bridge is at a distance, or the bed's height.
  function openAt(along) {
    for (const [middle, reach] of arches) {
      const share = (along - middle) / reach;
      if (Math.abs(share) < 1) {
        return WATER - 0.5 + Math.sqrt(1 - share * share) * reach * 1.02;
      }
    }
    return foot;
  }
  // Where the faces change: at every step of every arch.
  const cuts = [0];
  for (const [middle, reach] of arches) {
    for (let step = 0; step <= steps; step += 1) {
      cuts.push(middle - reach * Math.cos((step / steps) * Math.PI));
    }
  }
  cuts.push(long);
  for (let index = 0; index < cuts.length - 1; index += 1) {
    const here = cuts[index];
    const next = cuts[index + 1];
    if (next - here < 0.001) {
      continue;
    }
    const inside = (here + next) / 2;
    let low = [foot, foot];
    if (openAt(inside) > foot) {
      low = [Math.max(foot, openAt(here + 0.0001)), Math.max(foot, openAt(next - 0.0001))];
      if (openAt(here + 0.0001) === foot) {
        low[0] = WATER - 0.5;
      }
      if (openAt(next - 0.0001) === foot) {
        low[1] = WATER - 0.5;
      }
      yard.face([place(here, low[0], -half), place(next, low[1], -half), place(next, low[1], half), place(here, low[0], half)].reverse(), DARK_ARCH);
    }
    const high = [topAt(here), topAt(next)];
    yard.face([place(here, low[0], half), place(next, low[1], half), place(next, high[1], half), place(here, high[0], half)], BRIDGE);
    yard.face([place(next, low[1], -half), place(here, low[0], -half), place(here, high[0], -half), place(next, high[1], -half)], BRIDGE);
    yard.face([place(here, high[0] - 0.9, half), place(next, high[1] - 0.9, half), place(next, high[1] - 0.9, -half), place(here, high[0] - 0.9, -half)], LOOKS.roofFloor);
    // The low walls along the road.
    for (const side of [half - 0.2, 0.2 - half]) {
      yard.bar(place(here, high[0] + 0.06, side), place(next, high[1] + 0.06, side), 0.62, 0.3, CAP, 0.05);
      const inner = side * (1 - 0.45 / half);
      const places = [place(next, high[1] - 0.9, inner), place(here, high[0] - 0.9, inner), place(here, high[0], inner), place(next, high[1], inner)];
      if (side < 0) {
        places.reverse();
      }
      yard.face(places, BRIDGE);
    }
  }
  // The rounded rims of the arches, two deep.
  for (const [middle, reach] of arches) {
    for (const [side, out] of [[half, 1], [-half, -1]]) {
      const outer = [];
      const inner = [];
      for (let step = 0; step <= steps; step += 1) {
        const angle = (step / steps) * Math.PI;
        outer.push(place(middle - Math.cos(angle) * (reach + 0.95), WATER - 0.4 + Math.sin(angle) * (reach + 0.95) * 1.02, side + 0.05 * out));
        inner.push(place(middle - Math.cos(angle) * (reach + 0.28), WATER - 0.4 + Math.sin(angle) * (reach + 0.28) * 1.02, side + 0.1 * out));
      }
      yard.pipe(outer, 0.2, 5, PALE);
      yard.pipe(inner, 0.34, 6, BRIDGE);
    }
  }
  // The arrow lines cut into the stone.
  if (level > 0) {
    for (const middle of lines) {
      for (const [side, out] of [[half, 1], [-half, -1]]) {
        for (let row = 0; row < 3; row += 1) {
          const height = topAt(middle) - 2.3 - row * 1.3;
          for (const step of [-1, 1]) {
            yard.bar(place(middle, height, side + 0.02 * out), place(middle + step * 3, height - 2.4, side + 0.02 * out), 0.1, 0.22, PALE);
          }
        }
      }
    }
  }
  // Ivy over both edges, thick in some places.
  const right = Object.assign(sideFrom([place(0, 0, half)[0], place(0, 0, half)[2]], [place(long, 0, half)[0], place(long, 0, half)[2]]));
  const left = Object.assign(sideFrom([place(long, 0, -half)[0], place(long, 0, -half)[2]], [place(0, 0, -half)[0], place(0, 0, -half)[2]]));
  return { place, long, sides: [right, left], half };
}

// A pier in front of a bridge with a yellow tree on it and a narrow banner behind.
function bannerPier(town, at, along, out, top) {
  const { yard } = town;
  const turn = Math.atan2(along[1], along[0]);
  const front = [at[0] + out[0] * 1.6, at[1] + out[1] * 1.6];
  yard.box([front[0], BED, front[1]], 3.1, 8 - BED, 3, turn, PALE, 0.09);
  yard.box([front[0], 7.9, front[1]], 3.4, 0.35, 3.3, turn, CAP, 0.06);
  yard.box([at[0], BED, at[1]], 3.6, top + 0.8 - BED, 1.2, turn, PALE, 0.08);
  yard.box([at[0], top + 0.8, at[1]], 3.9, 0.3, 1.5, turn, CAP, 0.06);
  town.trees.push({ x: front[0], y: 8.2, z: front[1], tall: 4.6, kind: "yellow" });
  const place = onSide({ to: [at[0] - along[0] * 1.8 + out[0] * 0.62, at[1] - along[1] * 1.8 + out[1] * 0.62], along: [-along[0], -along[1]], out });
  banner(town, place, 0.75, top + 0.5, 1.1, 5);
}

// A long cloth with the crest that hangs from a rod, with a pointed end.
function banner(town, place, middle, top, wide, long) {
  const { yard } = town;
  const cloth = look(paint.NEON, "#ffffff", 1, { glow: 0.02 });
  const area = paint.RIGHT_FOOT;
  const left = middle - wide / 2;
  const right = middle + wide / 2;
  const rows = [0, 0.3, 0.6, 0.88];
  for (let row = 0; row < rows.length - 1; row += 1) {
    // It hangs in soft waves.
    const outer = 0.16 + 0.07 * Math.sin(row * 2.1);
    const next = 0.16 + 0.07 * Math.sin((row + 1) * 2.1);
    const share = [rows[row], rows[row + 1]];
    for (const isBack of [false, true]) {
      const gap = 0.03;
      const away = [outer, next].map((value) => {
        if (isBack) {
          return value - gap;
        }
        return value;
      });
      const places = [place(left, top - share[1] * long, away[1]), place(right, top - share[1] * long, away[1]), place(right, top - share[0] * long, away[0]), place(left, top - share[0] * long, away[0])];
      yard.picture(places, cloth, [area[0], area[3] - share[1] * 0.49, area[2], area[3] - share[0] * 0.49]);
    }
  }
  const foot = top - 0.88 * long;
  const cloth2 = look(paint.PLASTER, "#8a1c36", 3);
  yard.face([place(left, foot, 0.2), place(middle, top - long, 0.16), place(right, foot, 0.2)], cloth2);
  yard.bar(place(left - 0.12, top, 0.18), place(right + 0.12, top, 0.18), 0.1, 0.1, LOOKS.darkMetal, 0.02);
  yard.bar(place(middle, top + 0.05, 0), place(middle, top + 0.05, 0.2), 0.08, 0.08, LOOKS.darkMetal);
}

/* ------------------------------------------------------------------ */
/* The wall with the banners                                            */
/* ------------------------------------------------------------------ */

// The pale block in the middle of the canal, its posts, the rust that runs down it, the
// two banners, and the green foot.
function buildBannerWall(town) {
  const { yard } = town;
  const { front, left, right, back, top } = BANNER_WALL;
  yard.shiftBy(0.4);
  const outline = [[left + 5.4, front], [right - 1.4, front], [right, front + 8], [right, back], [left, back], [left, front + 6]].map(([along, away]) => { return inPicture(along, away); });
  // It leans back a little: its foot is wider than its top.
  const wide = ordered(widened(outline, 0.9));
  const tight = ordered(outline);
  for (let index = 0; index < wide.length; index += 1) {
    const next = (index + 1) % wide.length;
    const long = Math.hypot(wide[next][0] - wide[index][0], wide[next][1] - wide[index][1]) / 12;
    yard.picture([[wide[next][0], BED, wide[next][1]], [wide[index][0], BED, wide[index][1]], [tight[index][0], top, tight[index][1]], [tight[next][0], top, tight[next][1]]], RUSTY, [index * 0.31, -0.15, index * 0.31 + long, 0.997]);
  }
  yard.level(outline, top - 0.5, LOOKS.roofFloor);
  for (const side of sidesOf(outline)) {
    const place = onSide(side);
    yard.bar(place(-0.2, top + 0.1, 0.1), place(side.long + 0.2, top + 0.1, 0.1), 0.7, 0.42, CAP, 0.08);
    yard.bar(place(-0.6, 1.5, 0.75), place(side.long + 0.6, 1.5, 0.75), 0.34, 0.26, PALE, 0.06);
    // Round pipes and square posts that stand out from it.
    const count = Math.max(1, Math.round(side.long / 9));
    for (let post = 0; post <= count; post += 1) {
      const along = (post / count) * side.long;
      yard.pipe([place(along - 0.22, BED, 1.1), place(along - 0.22, top - 0.2, 0.3), place(along - 0.22, top + 0.5, 0.25)], 0.24, 7, PALE, true);
      yard.pipe([place(along + 0.3, BED, 1.06), place(along + 0.3, top - 0.3, 0.26)], 0.13, 6, BRIDGE);
      yard.bar(place(along, BED, 0.95), place(along, 3, 0.75), 0.8, 1.3, PALE, 0.1);
    }
    if (side.out[1] > 0.8 && side.long > 18) {
      banner(town, onSide(Object.assign({}, side, { to: [side.to[0] + side.out[0] * 0.35, side.to[1] + side.out[1] * 0.35] })), side.long * 0.27, top - 0.4, 2, 7.6);
      banner(town, onSide(Object.assign({}, side, { to: [side.to[0] + side.out[0] * 0.35, side.to[1] + side.out[1] * 0.35] })), side.long * 0.74, top - 0.4, 2, 7.6);
    }
    if (side.out[1] > -0.5) {
      for (let along = 1; along < side.long; along += 1.3) {
        if (town.random() < 0.8) {
          town.ivy.push({ at: place(along, 1.5, 0.92), out: side.out, wide: 2.1 + town.random(), high: 0.9 + 0.5 * town.random(), kind: "bush" });
        }
      }
    }
  }
  town.shade.push({ outline, top });
  yard.shiftBy(0);
}

// The bridge on both sides of it: one arch on the left, two on the right.
function buildBannerBridge(town) {
  const { away } = BANNER_BRIDGE;
  const left = archBridge(town, {
    from: inPicture(BANNER_BRIDGE.left, away), to: inPicture(BANNER_WALL.left + 0.4, away), wide: 7, arches: [[8.6, 7]], lines: [],
    topAt() {
      return 11.9;
    },
  });
  ivyOn(town, left.sides[0], 3, 13, 11.9, 3.2);
  ivyOn(town, left.sides[0], 9, 14, 11.8, 5);
  ivyOn(town, left.sides[1], 0, 15, 11.9, 3);
  const right = archBridge(town, {
    from: inPicture(BANNER_WALL.right - 0.4, away), to: inPicture(BANNER_BRIDGE.right, away), wide: 7, arches: [[11.4, 8.2], [31.4, 8]], lines: [42.4],
    topAt(along) {
      return 11.6 - 2.4 * Math.pow(Math.max(0, along - 14) / 32, 1.4);
    },
  });
  ivyOn(town, right.sides[0], 0.5, 9, 11.5, 2.7);
  ivyOn(town, right.sides[0], 14.5, 18.6, 11.4, 3.6);
  ivyOn(town, right.sides[0], 24, 31, 11, 2.8);
  ivyOn(town, right.sides[1], 0, 43, 11.2, 3);
  const pier = right.place(21.4, 0, 3.5);
  bannerPier(town, [pier[0], pier[2]], ACROSS, [-ACROSS[1], ACROSS[0]], 11.4);
  town.shade.push({ outline: [inPicture(BANNER_BRIDGE.left, away - 3.5), inPicture(BANNER_BRIDGE.right, away - 3.5), inPicture(BANNER_BRIDGE.right, away + 3.5), inPicture(BANNER_BRIDGE.left, away + 3.5)], top: 11 });
}

// What shows through the two right arches: a low wall across the canal, a hedge on it,
// and a second wall a step behind.
function buildStepWall(town) {
  const { yard, random } = town;
  yard.within("banners");
  for (const [away, top, look] of [[98, 2.3, BRIDGE], [103, 5, PALE]]) {
    const outline = [inPicture(6, away), inPicture(64, away), inPicture(64, away + 5), inPicture(6, away + 5)];
    yard.block(ordered(outline), BED, top, look);
    const from = inPicture(6, away - 0.1);
    const to = inPicture(64, away - 0.1);
    yard.bar([from[0], top + 0.1, from[1]], [to[0], top + 0.1, to[1]], 0.7, 0.36, CAP, 0.06);
    for (let along = 10; along < 60; along += 8.3) {
      const at = inPicture(along, away - 0.2);
      yard.bar([at[0], BED, at[1]], [at[0], top + 0.4, at[1]], 0.6, 0.7, PALE, 0.08);
    }
  }
  yard.within(null);
  for (let along = 8; along < 60; along += 2.4) {
    const at = inPicture(along, 100.4 + random());
    town.bushes.push({ x: at[0], y: 2.1, z: at[1], size: 1.9 + random() * 1.1 });
    if (random() < 0.6) {
      const edge = inPicture(along, 97.6);
      town.ivy.push({ at: [edge[0], 2.4, edge[1]], out: [-ACROSS[1], ACROSS[0]], wide: 2.6, high: 1.4 + random(), kind: "hanging" });
    }
  }
}

// The twin bridge behind the market: three arches, two piers with yellow trees.
function buildTwinBridge(town) {
  const { from, to } = TWIN_BRIDGE;
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const bridge = archBridge(town, {
    from, to, wide: 7.4, arches: [[long * 0.2, 7], [long * 0.5, 8.1], [long * 0.8, 7]],
    topAt(along) {
      const share = (along - long / 2) / (long / 2);
      return 12.2 - 2.4 * share * share;
    },
  });
  const way = [(to[0] - from[0]) / long, (to[1] - from[1]) / long];
  for (const share of [0.345, 0.655]) {
    for (const [off, turned] of [[bridge.half, 1], [-bridge.half, -1]]) {
      const at = bridge.place(long * share, 0, off);
      bannerPier(town, [at[0], at[2]], [way[0] * turned, way[1] * turned], [-way[1] * turned, way[0] * turned], 12);
    }
  }
  for (const side of bridge.sides) {
    ivyOn(town, side, long * 0.4, long * 0.6, 12, 2.4);
    ivyOn(town, side, long * 0.08, long * 0.24, 10.6, 2);
    ivyOn(town, side, long * 0.72, long * 0.86, 11, 2);
  }
  const corner = 3.7;
  town.shade.push({ outline: [[from[0] - way[1] * corner, from[1] + way[0] * corner], [to[0] - way[1] * corner, to[1] + way[0] * corner], [to[0] + way[1] * corner, to[1] - way[0] * corner], [from[0] + way[1] * corner, from[1] - way[0] * corner]], top: 11.4 });
}

/* ------------------------------------------------------------------ */
/* The long walls                                                       */
/* ------------------------------------------------------------------ */

// A pale wall along the canal with round posts, a cap and ivy. `path` has the land on
// its right.
function longWall(town, path, amount) {
  const { yard, random } = town;
  for (let index = 0; index < path.length - 1; index += 1) {
    const side = sideFrom(path[index], path[index + 1]);
    const place = onSide(side);
    const isNear = Math.hypot((path[index][0] + path[index + 1][0]) / 2 + 20, (path[index][1] + path[index + 1][1]) / 2) < 150;
    yard.shiftBy(random());
    const step = 11;
    const count = Math.max(1, Math.round(side.long / step));
    for (let piece = 0; piece < count; piece += 1) {
      const from = (piece / count) * side.long;
      const to = ((piece + 1) / count) * side.long;
      if (path === LONG_WALL && (index === 1 || index === 2)) {
        // By the bridge with the banners rust runs down it, as on the banners' wall.
        yard.picture([place(from, BED), place(to, BED), place(to, FAR_BANK), place(from, FAR_BANK)], RUSTY, [piece * 0.83, -0.1, piece * 0.83 + (to - from) / 12, 0.997]);
      } else {
        yard.face([place(from, BED), place(to, BED), place(to, FAR_BANK), place(from, FAR_BANK)], PALE);
      }
      yard.bar(place(from, FAR_BANK + 0.1, 0), place(to, FAR_BANK + 0.1, 0), 1.1, 0.5, CAP, 0.1);
      yard.bar(place(from, 1, 0.1), place(to, 1, 0.1), 0.5, 0.4, PALE, 0.1);
      if (!isNear) {
        continue;
      }
      yard.pipe([place(from, BED, 0.5), place(from, FAR_BANK + 1, 0.12)], [0.62, 0.44], 8, PALE, true);
      yard.pipe([place(from + 0.85, BED, 0.2), place(from + 0.85, FAR_BANK - 0.2, 0.12)], 0.16, 5, BRIDGE);
      if (random() < 0.4) {
        // A small hatch with a frame.
        const middle = (from + to) / 2 + random() * 2;
        yard.bar(place(middle - 0.5, 4.2, 0.04), place(middle + 0.5, 4.2, 0.04), 0.16, 1.7, LOOKS.metal, 0.03);
      }
    }
    if (isNear) {
      for (let along = 1; along < side.long - 5; along += 5 + random() * 5) {
        if (random() < amount && (path !== LONG_WALL || index !== 2)) {
          ivyOn(town, side, along, along + 4 + random() * 6, FAR_BANK + 0.4, 3 + random() * 4, "hanging", 1.45);
        }
      }
    }
  }
}

// A round drain with bars, low on a wall.
function drain(town, side, along) {
  const { yard } = town;
  const place = onSide(side);
  const ring = [];
  for (let step = 0; step <= 16; step += 1) {
    const angle = (step / 16) * Math.PI * 2;
    ring.push(place(along + Math.cos(angle) * 1.15, 0.75 + Math.sin(angle) * 1.15, 0.12));
  }
  yard.pipe(ring, 0.2, 6, PALE);
  const hole = look(paint.METAL, "#15161c", 3);
  for (let step = 0; step < 16; step += 1) {
    yard.face([place(along, 0.75, 0.05), ring[step], ring[step + 1]].map((spot, index) => {
      if (index === 0) {
        return spot;
      }
      return [spot[0] - side.out[0] * 0.07, spot[1], spot[2] - side.out[1] * 0.07];
    }), hole);
  }
  for (let bar = -3; bar <= 3; bar += 1) {
    const reach = Math.sqrt(1.3 - bar * bar * 0.1);
    yard.bar(place(along - reach, 0.75 + bar * 0.32, 0.12), place(along + reach, 0.75 + bar * 0.32, 0.12), 0.06, 0.09, LOOKS.darkMetal);
  }
}

// The great arch in the long wall that was closed long ago: its deep dark back, a rim,
// and fallen ivy over it.
function closedArch(town, side, middle) {
  const { yard, level } = town;
  const place = onSide(side);
  const reach = 8.4;
  const steps = 12 + level * 6;
  const rim = [];
  const inner = [];
  for (let step = 0; step <= steps; step += 1) {
    const angle = (step / steps) * Math.PI;
    rim.push(place(middle - Math.cos(angle) * reach, WATER - 0.4 + Math.sin(angle) * reach * 1.02, 0.18));
    inner.push(place(middle - Math.cos(angle) * (reach - 0.8), WATER - 0.4 + Math.sin(angle) * (reach - 0.8) * 1.02, 0.1));
  }
  yard.pipe(rim, 0.42, 6, PALE);
  yard.pipe(inner, 0.26, 6, BRIDGE);
  const dark = look(paint.CONCRETE, "#4a4e66", 6);
  for (let step = 0; step < steps; step += 1) {
    yard.face([place(middle, WATER - 0.6, 0.06), inner[step + 1], inner[step]], dark, [0.5, 1, 1]);
  }
  for (const height of [2.4, 4.8]) {
    const half = Math.sqrt(Math.max(1, reach * reach - height * height)) - 0.8;
    yard.bar(place(middle - half, height, 0.1), place(middle + half, height, 0.1), 0.16, 0.14, DARK_ARCH);
  }
  ivyOn(town, side, middle - 9, middle + 9, FAR_BANK + 0.4, 4.6);
  ivyOn(town, side, middle + 1, middle + 7, FAR_BANK + 0.2, 7);
}

// White tents side by side on the bank over the long wall.
function tents(town) {
  const { yard } = town;
  const cloth = look(paint.PLASTER, "#f6f4f6", 6, { glow: 0.06 });
  for (let tent = 0; tent < 5; tent += 1) {
    const x = 76 + (tent % 2) * 2 - tent * 0.9;
    const z = 6 + tent * 6.4;
    const top = FAR_BANK + 5.6;
    const corners = [[x - 2.8, z - 2.9], [x - 2.8, z + 2.9], [x + 2.8, z + 2.9], [x + 2.8, z - 2.9]];
    for (let index = 0; index < 4; index += 1) {
      const first = corners[index];
      const second = corners[(index + 1) % 4];
      const low = FAR_BANK + 3;
      const middle = [(first[0] + second[0]) / 2 * 0.55 + x * 0.45, FAR_BANK + 3.9, (first[1] + second[1]) / 2 * 0.55 + z * 0.45];
      yard.face([[first[0], low, first[1]], [second[0], low, second[1]], middle], cloth);
      yard.face([[first[0], low, first[1]], middle, [x, top, z]], cloth);
      yard.face([middle, [second[0], low, second[1]], [x, top, z]], cloth);
      yard.pipe([[first[0], FAR_BANK, first[1]], [first[0], low, first[1]]], 0.06, 5, LOOKS.metal, true);
    }
  }
}

function buildLongWalls(town) {
  longWall(town, LONG_WALL, 0.85);
  longWall(town, SOUTH_WALL, 0.6);
  longWall(town, BRANCH.left, 0.4);
  longWall(town, BRANCH.right.slice().reverse(), 0.4);
  closedArch(town, sideFrom([71, -4], [70, 12]), 7.4);
  const main = sideFrom([70, 12], [63, 30]);
  drain(town, main, 4.4);
  drain(town, main, 12);
  drain(town, sideFrom([63, 30], [48, 46]), 9);
  tents(town);
}

/* ------------------------------------------------------------------ */
/* The garden's side                                                    */
/* ------------------------------------------------------------------ */

// The smooth line through the shore's places, near enough to a curve.
function smoothed(path, isRound) {
  const line = [];
  for (let index = 0; index < path.length - 1; index += 1) {
    const [first, second, third, fourth] = [path[Math.max(0, index - 1)], path[index], path[index + 1], path[Math.min(path.length - 1, index + 2)]];
    let count = 1;
    if (isRound(second) && isRound(third)) {
      count = 3;
    }
    for (let step = 0; step < count; step += 1) {
      const share = step / count;
      line.push([0, 1].map((part) => {
        return 0.5 * (2 * second[part] + (third[part] - first[part]) * share + (2 * first[part] - 5 * second[part] + 4 * third[part] - fourth[part]) * share * share + (3 * second[part] - first[part] - 3 * third[part] + fourth[part]) * share * share * share);
      }));
    }
  }
  line.push(path[path.length - 1]);
  return line;
}

// The wall round the island: under the garden it is white and curved with a thick round
// rim, elsewhere square with iron posts.
function buildShore(town) {
  const { yard, random } = town;
  const garden = planPath([[656, 166], [715, 180], [752, 178], [782, 163], [815, 128], [850, 100], [885, 86], [925, 82], [990, 90], [1060, 104]]);
  // Whether a place of the shore belongs to the curve round the garden.
  function isRound(spot) {
    return garden.some((place) => { return Math.hypot(place[0] - spot[0], place[1] - spot[1]) < 0.01; });
  }
  const line = smoothed(SHORE, isRound);
  town.shore = line;
  const quays = [DOCK_QUAY, MARINA_QUAY];
  let past = 0;
  for (let index = 0; index < line.length - 1; index += 1) {
    const side = sideFrom(line[index + 1], line[index]);
    // The water is on the other side of the way the shore is read.
    const place = onSide(side);
    const middle = [(line[index][0] + line[index + 1][0]) / 2, (line[index][1] + line[index + 1][1]) / 2];
    const isLow = quays.some((outline) => {
      return outline.some((place2, corner) => {
        const next = outline[(corner + 1) % outline.length];
        return Math.hypot(place2[0] - middle[0], place2[1] - middle[1]) + Math.hypot(next[0] - middle[0], next[1] - middle[1]) < Math.hypot(place2[0] - next[0], place2[1] - next[1]) + 0.4;
      });
    });
    const isCurved = middle[1] > -21 && middle[1] < 15 && middle[0] > -10;
    let top = STREET + 0.62;
    if (isLow) {
      top = QUAY + 0.05;
    }
    yard.face([place(0, BED), place(side.long, BED), place(side.long, top), place(0, top)], PALE);
    if (isLow) {
      yard.bar(place(-0.05, top, -0.3), place(side.long + 0.05, top, -0.3), 0.9, 0.34, CAP, 0.07);
      yard.bar(place(-0.05, top - 0.9, 0.06), place(side.long + 0.05, top - 0.9, 0.06), 0.3, 0.22, LOOKS.darkWood, 0.04);
    } else {
      // The rim is rounded on both sides, with a groove under it.
      yard.pipe([place(-0.06, top - 0.12, -0.28), place(side.long + 0.06, top - 0.12, -0.28)], 0.46, 9, CAP);
      yard.bar(place(-0.04, top - 0.86, 0.02), place(side.long + 0.04, top - 0.86, 0.02), 0.32, 0.26, PALE, 0.06);
      yard.bar(place(-0.04, top - 1.16, 0), place(side.long + 0.04, top - 1.16, 0), 0.12, 0.14, look(paint.METAL, "#2a2a30", 3));
      yard.face([place(side.long, STREET - 0.1, -0.56), place(0, STREET - 0.1, -0.56), place(0, top - 0.1, -0.7), place(side.long, top - 0.1, -0.7)], PALE);
    }
    past += side.long;
    if (past > 9 || (!isCurved && side.long > 7)) {
      past = 0;
      if (!isLow) {
        // An iron post held by a pointed foot, as along the garden.
        yard.bar(place(0, top - 2.6, 0.24), place(0, top + 0.5, 0.24), 0.2, 0.18, LOOKS.metal, 0.04);
        yard.bar(place(0, top + 0.41, 0.2), place(0, top + 0.41, -0.62), 0.16, 0.1, LOOKS.metal, 0.02);
        yard.face([place(-0.5, top - 2.4, 0.2), place(0, top - 3, 0.16), place(0, top - 1.7, 0.34)], LOOKS.darkMetal);
        yard.face([place(0, top - 3, 0.16), place(0.5, top - 2.4, 0.2), place(0, top - 1.7, 0.34)], LOOKS.darkMetal);
      }
    }
    if (!isCurved && !isLow && random() < 0.5 && middle[1] > 40) {
      ivyOn(town, side, 0.5, side.long * 0.7, top, 2);
    }
  }
}

// Stairs that go down from one place to another: `from` and `to` are the middles of its
// ends [x, height, z].
export function stairs(town, from, to, wide, side = LOOKS.stone) {
  const { yard } = town;
  const count = Math.max(2, Math.round(Math.abs(from[1] - to[1]) / 0.2));
  const way = [to[0] - from[0], to[2] - from[2]];
  const long = Math.hypot(way[0], way[1]);
  const across = [-way[1] / long * wide / 2, way[0] / long * wide / 2];
  for (let step = 0; step < count; step += 1) {
    const share = [step / count, (step + 1) / count];
    const height = from[1] + (to[1] - from[1]) * share[1];
    const here = [from[0] + way[0] * share[0], from[2] + way[1] * share[0]];
    const next = [from[0] + way[0] * share[1], from[2] + way[1] * share[1]];
    const low = Math.min(from[1], to[1]) - 0.05;
    yard.block([[here[0] - across[0], here[1] - across[1]], [here[0] + across[0], here[1] + across[1]], [next[0] + across[0], next[1] + across[1]], [next[0] - across[0], next[1] - across[1]]], low, height + 0.1, LOOKS.stone);
  }
  for (const way2 of [1, -1]) {
    const first = [from[0] + across[0] * way2 * 1.06, from[1] + 0.35, from[2] + across[1] * way2 * 1.06];
    const second = [to[0] + across[0] * way2 * 1.06, to[1] + 0.35, to[2] + across[1] * way2 * 1.06];
    yard.bar(first, second, 0.42, 0.9, side, 0.08);
  }
}

// The dock: the sunk platform with its rim, steps, bollards, lamps; and the marina.
function buildQuays(town) {
  const { yard } = town;
  for (const outline of [DOCK_QUAY, MARINA_QUAY]) {
    // Walls up to the street on the land's side.
    yard.sides(outline.slice().map((place) => { return place; }), QUAY - 1, QUAY - 0.9, PALE);
    yard.level(outline, QUAY, LOOKS.stone);
  }
  const top = planPlace(658, 184);
  const foot = planPlace(612, 172);
  stairs(town, [top[0], STREET, top[1]], [foot[0], QUAY, foot[1]], 3);
  const dockTop = planPlace(452, 300);
  const dockFoot = planPlace(430, 262);
  stairs(town, [dockTop[0], STREET, dockTop[1]], [dockFoot[0], QUAY, dockFoot[1]], 3.4);
  const marinaTop = planPlace(1250, 112);
  const marinaFoot = planPlace(1240, 84);
  stairs(town, [marinaTop[0], STREET, marinaTop[1]], [marinaFoot[0], QUAY, marinaFoot[1]], 3);
  // Posts to tie boats to, with rope between some.
  const posts = planPath([[402, 192], [430, 176], [462, 164], [500, 154], [545, 154], [590, 154], [1216, 40], [1262, 56], [1310, 70], [1360, 90], [1410, 110], [1110, 108], [1072, 112]]);
  posts.forEach((post, index) => {
    let ground = QUAY;
    if (index > 10) {
      ground = STREET;
    }
    yard.turned(post, [[0.2, ground], [0.18, ground + 0.5], [0.28, ground + 0.56], [0.28, ground + 0.68], [0.02, ground + 0.74]], 8, LOOKS.darkMetal);
    if (index % 6 !== 5 && index < 10) {
      const next = posts[index + 1];
      yard.pipe(hangingPath([post[0], ground + 0.45, post[1]], [next[0], ground + 0.45, next[1]], 0.3, 7), 0.045, 4, LOOKS.wood);
    }
  });
  for (const [across, down, ground] of [[400, 188, QUAY], [592, 152, QUAY], [1214, 34, QUAY], [1418, 108, QUAY], [1066, 110, STREET], [1130, 104, STREET]]) {
    lampPost(town, planPlace(across, down), ground, 3.2);
  }
  // Crates and a net by the dock house.
  for (const [across, down, wide] of [[470, 170, 1.1], [484, 168, 0.9], [476, 176, 0.8], [1330, 100, 1], [1342, 106, 0.8]]) {
    const at = planPlace(across, down);
    crate(town, [at[0], QUAY, at[1]], wide, across);
  }
}

// A small lamp on an iron post.
export function lampPost(town, at, ground, tall) {
  // None inside a house or in its wall.
  if (town.shade.some((thing) => { return isInside(thing.outline, at[0], at[1]); })) {
    return;
  }
  const { yard } = town;
  yard.turned(at, [[0.24, ground], [0.2, ground + 0.3], [0.08, ground + 0.45], [0.06, ground + tall - 0.4]], 7, LOOKS.darkMetal);
  yard.turned(at, [[0.05, ground + tall - 0.4], [0.17, ground + tall - 0.3], [0.17, ground + tall + 0.08], [0.02, ground + tall + 0.1]], 7, look(paint.PLASTER, "#ffb56a", 2, { glow: 1.5 }));
  yard.turned(at, [[0.27, ground + tall + 0.06], [0.03, ground + tall + 0.3]], 7, LOOKS.darkMetal);
}

// A wooden crate with corner boards.
export function crate(town, at, wide, turn) {
  const { yard } = town;
  yard.box(at, wide, wide * 0.8, wide, turn, LOOKS.wood, 0.04);
  for (const height of [0.08, wide * 0.66]) {
    yard.box([at[0], at[1] + height, at[2]], wide * 1.06, 0.12, wide * 1.06, turn, LOOKS.darkWood, 0.02);
  }
}

/* ------------------------------------------------------------------ */
/* Boats                                                                */
/* ------------------------------------------------------------------ */

// A boat with rounded sides: `at` is its middle, `turn` where it points (0 is +x).
function boat(town, at, turn, long, wide, hull, isCovered) {
  const { yard, level } = town;
  const cosine = Math.cos(turn);
  const sine = Math.sin(turn);
  // A place in the boat.
  function place(along, up, across) {
    return [at[0] + cosine * along - sine * across, WATER + up, at[1] + sine * along + cosine * across];
  }
  const count = 7 + level * 3;
  const rows = [];
  for (let step = 0; step <= count; step += 1) {
    const share = step / count;
    const along = (share - 0.5) * long;
    // Sharp at the bow, blunter at the stern, both ends lifted.
    const beam = wide / 2 * Math.pow(Math.max(0, Math.sin(Math.PI * Math.min(1, 0.12 + share * 0.9))), 0.55) * Math.min(1, (1 - share) * 4 + 0.05);
    const lift = 0.9 + 0.55 * Math.pow(Math.abs(share - 0.42) * 2, 2.4);
    rows.push({ along, beam: Math.max(0.05, beam), lift });
  }
  const inside = LOOKS.wood;
  for (let step = 0; step < count; step += 1) {
    const here = rows[step];
    const next = rows[step + 1];
    for (const way of [1, -1]) {
      // From the keel to the edge, and down again inside.
      const line = [[0.24, -0.5], [0.82, 0.1], [1, 1]];
      const order = [];
      for (let piece = 0; piece < line.length - 1; piece += 1) {
        const [first, second] = [line[piece], line[piece + 1]];
        order.push([place(here.along, first[1] * here.lift, first[0] * here.beam * way), place(next.along, first[1] * next.lift, first[0] * next.beam * way), place(next.along, second[1] * next.lift, second[0] * next.beam * way), place(here.along, second[1] * here.lift, second[0] * here.beam * way)]);
      }
      for (const places of order) {
        if (way > 0) {
          places.reverse();
        }
        yard.face(places, hull);
      }
      const inner = [place(here.along, here.lift, here.beam * 0.92 * way), place(next.along, next.lift, next.beam * 0.92 * way), place(next.along, 0.34, next.beam * 0.7 * way), place(here.along, 0.34, here.beam * 0.7 * way)];
      if (way > 0) {
        inner.reverse();
      }
      yard.face(inner, inside);
      yard.bar(place(here.along, here.lift + 0.03, here.beam * 0.98 * way), place(next.along, next.lift + 0.03, next.beam * 0.98 * way), 0.2, 0.13, LOOKS.darkWood, 0.03);
    }
    yard.face([place(here.along, 0.36, -here.beam * 0.72), place(here.along, 0.36, here.beam * 0.72), place(next.along, 0.36, next.beam * 0.72), place(next.along, 0.36, -next.beam * 0.72)], inside);
    if (isCovered && step > 0 && step < count - 1) {
      // A green cloth roof, round over hoops.
      const arcs = 6;
      for (let arc = 0; arc < arcs; arc += 1) {
        const spots = [];
        for (const [row, turnShare] of [[here, arc], [next, arc], [next, arc + 1], [here, arc + 1]]) {
          const angle = (turnShare / arcs) * Math.PI;
          spots.push(place(row.along, row.lift + 0.1 + Math.sin(angle) * 0.95, Math.cos(angle) * row.beam * 0.95));
        }
        yard.face(spots.reverse(), look(paint.PLASTER, "#4c6e60", 3));
      }
    }
  }
  if (isCovered) {
    for (const row of [rows[1], rows[Math.floor(count / 2)], rows[count - 1]]) {
      const hoop = [];
      for (let arc = 0; arc <= 8; arc += 1) {
        const angle = (arc / 8) * Math.PI;
        hoop.push(place(row.along, row.lift + 0.12 + Math.sin(angle) * 0.98, Math.cos(angle) * row.beam * 0.98));
      }
      yard.pipe(hoop, 0.06, 5, LOOKS.copper);
    }
  } else {
    // A small cabin with windows and a mast.
    yard.box(place(-long * 0.08, 0.3, 0), long * 0.3, 1.5, wide * 0.56, turn, LOOKS.white, 0.12);
    yard.box(place(-long * 0.08, 1.78, 0), long * 0.34, 0.12, wide * 0.68, turn, LOOKS.darkWood, 0.04);
    yard.box(place(-long * 0.08, 1.05, 0), long * 0.305, 0.4, wide * 0.5, turn, look(paint.GLASS, "#8fa0c0", 2), 0.03);
    yard.box(place(-long * 0.08, 1.05, 0), long * 0.24, 0.4, wide * 0.57, turn, look(paint.GLASS, "#8fa0c0", 2), 0.03);
    yard.pipe([place(long * 0.16, 0.3, 0), place(long * 0.16, 4.4, 0)], 0.06, 6, LOOKS.darkWood, true);
    for (const seat of [0.26, -0.34]) {
      yard.bar(place(long * seat, 0.72, -wide * 0.36), place(long * seat, 0.72, wide * 0.36), 0.4, 0.1, LOOKS.darkWood, 0.02);
    }
  }
}

// Builds all of the canal's sides.
export async function buildCanalSides(town, breathe) {
  for (const build of [buildBannerWall, buildBannerBridge, buildStepWall, buildTwinBridge, buildLongWalls, buildShore, buildQuays]) {
    build(town);
    await breathe();
  }
  const slip = planPlace(406, 288);
  boat(town, slip, 1.62, 7.6, 2.7, look(paint.PLASTER, "#d8dde4", 4), false);
  const covered = planPlace(1130, 66);
  boat(town, [covered[0] + 0.6, covered[1]], 1.44, 7.8, 3, look(paint.PLASTER, "#8c3a34", 4), true);
  await breathe();
}

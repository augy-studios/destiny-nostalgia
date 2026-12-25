// Explore: what makes the Bazaar in the Tower of Destiny 2 feel lived in: the green ends
// of its long street, the store with the fans under the raised tables, and the terrace
// with the sofas over the round arch.
import { ARCH, BAZAAR, LANE, LEVELS, STORE } from "./tower-two-plan.js";
import { add, chanceAt } from "./tower-two-welder.js";
import { PAINTS, barrel, ceilingLamp, crate, crossRail, fern, ivy, look, lump, patch, pipes, plane, signOn, slab, sofa, stairs, wallLamp } from "./tower-two-parts.js";
import { shrub } from "./tower-two-tree.js";

const STREET = LEVELS.bazaar;
const LOW = LEVELS.ikora;
const GALLERY_Y = 3.3;

// A long trough of pale stone along the street, with bushes, ferns and a round end.
function trough(w, [left, right], z, wide, seed) {
  const pale = PAINTS.pale();
  const middle = (left + right) / 2;
  w.box([middle, STREET + 0.46, z], [right - left, 0.92, wide], pale, "bottom");
  w.turned([left, STREET, z], [0, 1, 0], [[0, wide / 2], [0.92, wide / 2], [0.93, 0.02]], [10, 16, 22][w.detail], pale);
  w.box([middle, STREET + 0.935, z], [right - left - 0.1, 0.03, wide - 0.36], look("lawn", [0.12, 0.13, 0.06]), "bottom");
  const count = Math.round((right - left) / 1.7);
  for (let index = 0; index < count; index += 1) {
    const x = left + 0.7 + ((right - left - 1.4) * index) / (count - 1);
    if (index % 2 === 0) {
      shrub(w, [x, STREET + 0.9, z], 1.5 + 0.6 * chanceAt(index, seed, 301), seed + index);
    } else {
      fern(w, [x, STREET + 0.93, z], 1.1, PAINTS.leaf(), seed + index);
      fern(w, [x + 0.5, STREET + 0.93, z + 0.1], 1, look("leaf", [0.36, 0.22, 0.6]), seed + index + 30);
    }
  }
}

// Both sides of the street where it comes out of the tunnel.
export function buildStreetEnds(w) {
  const shine = [];
  const north = plane([LANE.left, 0, LANE.back], [1, 0]);
  const white = look("plaster", [0.66, 0.65, 0.67]);
  // White plaster over the stones, and slanted posts of cast stone before it.
  lump(w, north, [0.2, 8, STREET, 7.2], 0, 0.14, white);
  for (const u of [0.5, 4, 7.7]) {
    w.bar(north(u, STREET, 0.5), north(u, 7.6, 0.24), 0.7, 0.5, PAINTS.cast(), { up: [0, 0, 1], hasEnds: true });
  }
  trough(w, [LANE.left + 0.4, LANE.left + 8], LANE.back + 1.05, 1.3, 311);
  trough(w, [LANE.left + 0.4, LANE.left + 9.4], LANE.front - 0.85, 1.3, 322);
  const south = plane([LANE.left + 9.6, 0, LANE.front + 0.1], [-1, 0]);
  lump(w, south, [0, 9, STREET, 7.6], 0, 0.3, white);
  // Mats of ivy, one over the other, down to the bushes.
  for (const [level, long, seed] of [[7, 5, 313], [3.6, 4.4, 314], [1, 3.8, 316]]) {
    ivy(w, north(7.6, level, 0.6), north(0.4, level, 0.6), long, [0, 0, 1], PAINTS.leaf(), seed);
    ivy(w, south(9, level, 0.36), south(0.4, level, 0.36), long, [0, 0, -1], PAINTS.leaf(), seed + 20);
  }
  // A beam of cast stone over the way with strands that hang from it, and red girders.
  const beam = LANE.left + 8.6;
  w.bar([beam, 1.5, LANE.back], [beam, 1.5, LANE.front], 0.9, 0.7, PAINTS.cast());
  ivy(w, [beam - 0.5, 1.8, LANE.front], [beam - 0.5, 1.8, LANE.back], 1.9, [-1, 0, 0], PAINTS.leaf(), 315);
  for (const x of [LANE.left + 2.4, LANE.left + 5.6]) {
    w.bar([x, 6.4, LANE.back], [x, 6.4, LANE.front], 0.24, 0.4, PAINTS.redSteel());
  }
  // Pale lines run straight along the road up to the arch.
  for (const [from, to] of [[[-62, -21.4], [-79.6, -21.4]], [[-62, -18], [-97, -18]]]) {
    w.bar([from[0], STREET + 0.02, from[1]], [to[0], STREET + 0.02, to[1]], 0.24, 0.1, PAINTS.pale(), { hasEnds: true });
  }
  for (const [x, z, wide, deep] of [[-89.4, -21.3, 3.6, 2], [-98.6, -22.4, 3, 1.8]]) {
    w.box([x, STREET + 0.04, z], [wide, 0.03, deep], look("rug", [0.42, 0.07, 0.07]), "bottom");
  }
  // Grates, cables and leaves on the road.
  for (const [x, z] of [[-70, -19.8], [-84.4, -19.8]]) {
    slab(w, x - 0.9, x + 0.9, z - 0.5, z + 0.5, STREET + 0.02, PAINTS.grate());
  }
  pipes(w, [north(8.4, STREET + 4.2, 0.3), north(24, STREET + 4.2, 0.3)], 2, 0.12, PAINTS.steel(), [0, 0.3, 0]);
  shine.push(wallLamp(w, north, [8.4, STREET + 3], [1, 0.72, 0.4], { long: 0.7 }));
  return shine;
}

// A big fan in a round hole, with cold daylight behind its blades.
function fan(w, on, [u, v], radius) {
  const round = Math.PI * 2;
  const sides = [12, 18, 28][w.detail];
  const ring = (far, d) => {
    return Array.from({ length: sides + 1 }, (empty, index) => {
      const turn = (index / sides) * round;
      return on(u + Math.cos(turn) * far, v + Math.sin(turn) * far, d);
    });
  };
  w.skin([ring(radius + 0.16, 0.02), ring(radius + 0.16, 0.3), ring(radius, 0.3), ring(radius, 0.04)], PAINTS.dark(0.1), { sharp: 0.9 });
  w.skin([ring(radius, 0.05), ring(0.01, 0.05)], look("lamp", [0.8, 0.9, 1], 0.7), { sharp: 0.9 });
  for (let index = 0; index < 8; index += 1) {
    const turn = (index / 8) * round + 0.2;
    const [one, two, three, four] = [[0.14, turn - 0.6], [radius - 0.04, turn - 0.24], [radius - 0.04, turn + 0.14], [0.14, turn + 0.6]].map(([far, angle]) => {
      return [u + Math.cos(angle) * far, v + Math.sin(angle) * far];
    });
    w.quad(on(...one, 0.12), on(...two, 0.12), on(...three, 0.24), on(...four, 0.24), PAINTS.dark(0.1));
  }
  return [...on(u, v, 0.7), 2.6, 0.7, 0.86, 1, 0.55];
}

// The store under the raised tables: green steps down from the lower square, a dark
// room with fans, sacks and barrels, and one cold lamp.
export function buildStore(w) {
  const shine = [];
  const { left, right, back, front, floor, top, way } = STORE;
  const open = 0.06;
  const wall = look("plaster", [0.22, 0.31, 0.27], open);
  const dark = look("concrete", [0.15, 0.17, 0.17], open);
  // The steps, their slanted cheeks and a rail round the hole.
  stairs(w, [(way.left + way.right) / 2, LOW, way.front], [(way.left + way.right) / 2, floor, way.back], way.right - way.left - 0.5, 16, look("concrete", [0.2, 0.28, 0.25], 0.3), wall, floor);
  for (const [x, side] of [[way.left, 1], [way.right, -1]]) {
    let start = way.back;
    if (side > 0) {
      start = way.front;
    }
    const cheek = plane([x, 0, start], [0, -side]);
    patch(w, cheek, [0, way.front - way.back, floor, LOW], wall);
    w.bar([x + side * 0.13, LOW - 0.1, way.front], [x + side * 0.13, floor + 0.5, way.back], 0.26, 0.9, PAINTS.cast(0.3), { hasEnds: true });
    w.bar([x + side * 0.2, LOW + 0.9, way.front], [x + side * 0.2, floor + 1.5, way.back], 0.06, 0.06, PAINTS.black(0.3), { hasEnds: true });
    crossRail(w, [[x, LOW, way.front], [x, LOW, -5.3]], PAINTS.black());
    w.box([x, LOW + 0.05, (way.front - 5.2) / 2], [0.3, 0.12, way.front + 5.2], PAINTS.pale(), "bottom");
  }
  // Red pipes and one cold tube over the steps, where they go under the tables.
  slab(w, way.left, way.right, way.back, -5.24, LOW - 0.02, dark);
  pipes(w, [[way.left, LOW - 0.26, -5.6], [way.right, LOW - 0.26, -5.6]], 3, 0.1, PAINTS.redSteel(0.2), [0, 0, -0.3]);
  shine.push(ceilingLamp(w, [(way.left + way.right) / 2, LOW - 0.5, way.back + 0.1], [2, 0.16], [0.62, 1, 0.84], { size: 3 }));
  // The room.
  const wide = right - left;
  const deep = front - back;
  slab(w, left, right, back, front, floor, look("concrete", [0.25, 0.27, 0.27], open));
  slab(w, left, right, back, front, top, dark);
  const north = plane([left, 0, back], [1, 0]);
  const west = plane([left, 0, front], [0, -1]);
  const east = plane([right, 0, back], [0, 1]);
  patch(w, north, [0, wide, floor, top], dark);
  patch(w, west, [0, deep, floor, top], wall);
  patch(w, east, [0, deep, floor, top], dark);
  const south = plane([right, 0, front], [-1, 0]);
  patch(w, south, [0, right - way.right, floor, top], wall);
  patch(w, south, [right - way.left, wide, floor, top], wall);
  shine.push(fan(w, north, [3, floor + 2.2], 0.72), fan(w, north, [5.6, floor + 2.2], 0.72));
  for (const u of [0.4, 7.4, wide - 0.4]) {
    lump(w, north, [u - 0.2, u + 0.2, floor, top], 0, 0.4, PAINTS.dark(open));
  }
  for (const z of [back + 3, back + 7]) {
    w.box([(left + right) / 2, top - 0.2, z], [wide, 0.36, 0.3], PAINTS.dark(open));
  }
  pipes(w, [[left, top - 0.5, back + 0.7], [right - 1.4, top - 0.5, back + 0.7], [right - 0.6, top - 0.5, back + 1.8], [right - 0.6, top - 0.5, front]], 2, 0.2, PAINTS.steel(open), [0, -0.44, 0]);
  // Sacks on a blue sheet, barrels, cupboards, and crates against the walls.
  slab(w, left + 0.5, left + 4.6, back + 2, back + 5, floor + 0.02, look("cloth", [0.06, 0.1, 0.4], open));
  for (let index = 0; index < 12; index += 1) {
    const level = Math.floor(index / 3);
    w.box([left + 1 + (index % 3) * 0.86 + (level % 2) * 0.2, floor + 0.16 + level * 0.27, back + 1.3], [0.84, 0.27, 0.62], look("cloth", [0.62, 0.6, 0.55], open), "bottom");
  }
  for (const [x, z, paint] of [[left + 4.2, back + 1, PAINTS.steel(open)], [left + 5, back + 1.5, look("steel", [0.14, 0.3, 0.22], open)], [right - 0.8, front - 1.2, PAINTS.rail(open)], [right - 0.8, front - 2.2, PAINTS.steel(open)]]) {
    barrel(w, [x, floor, z], 0.42, 1.15, paint);
  }
  for (const [x, level, z, size, paint, turn] of [
    [left + 8.6, 0, back + 0.8, [1.5, 1.2, 0.8], PAINTS.steel(open), 0], [left + 8.4, 1.2, back + 0.8, [0.9, 0.5, 0.6], PAINTS.blue(open), 0.1],
    [right - 0.8, 0, back + 3.6, [1, 1.7, 1.2], PAINTS.dark(open), 0], [left + 0.8, 0, front - 2, [1, 0.8, 1.5], PAINTS.wood(open), 0.1], [left + 0.9, 0, front - 3.8, [1, 1.3, 1], PAINTS.wood(open), -0.1],
  ]) {
    crate(w, [x, floor + level, z], size, paint, turn);
  }
  shine.push([right - 1.4, floor + 1.4, front - 3.4, 1.4, 1, 0.5, 0.2, 0.3]);
  return shine;
}

// The terrace over the arch: white tables, grey sofas on a red rug, and crates.
export function buildTerrace(w) {
  const shine = [];
  const way = [ARCH.to[0] - ARCH.from[0], ARCH.to[1] - ARCH.from[1]];
  const on = plane([ARCH.from[0], 0, ARCH.from[1]], way);
  const long = Math.hypot(...way);
  const along = [way[0] / long, 0, way[1] / long];
  const inwards = add(on(0, 0, 0), on(0, 0, 1), -1);
  const seat = look("cloth", [0.34, 0.33, 0.33]);
  const white = PAINTS.white();
  const y = GALLERY_Y + 0.02;
  w.quad(on(5, y, -1), on(11, y, -1), on(11, y, -5), on(5, y, -5), look("rug", [0.5, 0.08, 0.08]), [[0, 0], [6, 0], [6, 4], [0, 4]]);
  sofa(w, on(8, GALLERY_Y, -5.4), [-inwards[0], -inwards[2]], 3, seat);
  sofa(w, on(4.4, GALLERY_Y, -3), [along[0], along[2]], 2.4, seat);
  for (const [u, d] of [[8, -2.8], [13.4, -1.8], [14.6, -4.4], [2.2, -1]]) {
    const at = on(u, GALLERY_Y, d);
    w.within(at, along, [0, 1, 0], inwards, () => {
      let [wide, high] = [1.9, 0.76];
      if (u === 8) {
        [wide, high] = [1.6, 0.42];
      }
      w.box([0, high, 0], [wide, 0.07, 0.95], white);
      for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        w.box([(x * (wide - 0.2)) / 2, high / 2, z * 0.38], [0.06, high, 0.06], PAINTS.steel(), "top bottom");
      }
      for (let index = 0; index < 4; index += 1) {
        w.turned([-0.6 + index * 0.4, high + 0.035, 0.3 * (chanceAt(index, u, 303) - 0.5)], [0, 1, 0], [[0, 0.05], [0.05, 0.12], [0.06, 0.02]], 7, look("mosaic", [0.62, 0.6, 0.56]));
      }
      if (high > 0.6) {
        for (const side of [-1, 1]) {
          for (const x of [-0.45, 0.45]) {
            w.box([x, 0.45, side * 0.85], [0.46, 0.05, 0.44], white);
            w.box([x, 0.72, side * 1.06], [0.46, 0.5, 0.04], white);
            w.box([x, 0.22, side * 0.85], [0.38, 0.44, 0.36], PAINTS.black(), "top bottom");
          }
        }
      }
    });
  }
  // Banners in red and white, a crate with pots, tubs, and a lamp on the wall.
  const rear = (u, v, d = 0) => {
    return on(u, v, d - 6.9);
  };
  for (const u of [6.2, 10.6]) {
    signOn(w, rear, [u - 0.6, u + 0.6, GALLERY_Y + 1, GALLERY_Y + 3.7], 0.5, "star", [0.6, 0.12, 0.12]);
  }
  crate(w, on(11.8, GALLERY_Y, -6.1), [1.4, 0.8, 0.9], PAINTS.rail(), -0.54);
  crate(w, on(1.2, GALLERY_Y, -5.8), [1.2, 1, 0.9], PAINTS.wood(), -0.54);
  for (const [u, d, seed] of [[16.4, -6, 331], [1, -4, 332]]) {
    shrub(w, on(u, GALLERY_Y, d), 2.2, seed, { hasTub: true });
  }
  shine.push(wallLamp(w, rear, [8.4, GALLERY_Y + 3], [1, 0.76, 0.44], { long: 0.5 }));
  return shine;
}

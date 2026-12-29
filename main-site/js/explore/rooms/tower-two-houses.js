// Explore: the houses round the Bazaar in the Tower of Destiny 2: the pale block with the
// ramen shop, the narrow house beside it, the roofs further back, and the red overhead
// rail with its white gondolas.
import { BAZAAR, LEVELS, SEATS } from "./tower-two-plan.js";
import { add, chanceAt, unitOf } from "./tower-two-welder.js";
import { PAINTS, airBox, barrel, crate, girder, holed, ivy, look, lump, pane, patch, pipes, plane, sail, signOn, slab, table } from "./tower-two-parts.js";
import { HUES, clothLine } from "./tower-two-bazaar-parts.js";
import { NORTH_LEG } from "./tower-two-annex-plan.js";
import { shutter } from "./tower-two-annex-parts.js";

const STREET = LEVELS.bazaar;

// The grey block of five storeys with the ramen shop on its ground floor.
export function buildBlock(w) {
  const shine = [];
  const [left, right, front] = [SEATS.right, SEATS.right + 15, BAZAAR.back + 0.1];
  const cast = look("lime", [0.66, 0.61, 0.56]);
  const on = plane([left, 0, front], [1, 0]);
  const wide = right - left;
  const floors = [0.6, 4, 7.4, 10.8];
  const top = 14.4;
  // The ground floor, with a door and the long window of the shop.
  const shop = [6, 13.4, STREET + 1.05, STREET + 2.75];
  holed(w, on, [0, wide, STREET, 0.6], [shop, [3.4, 4.7, STREET, STREET + 2.4]], look("stone", [0.72, 0.71, 0.72]), { deep: 0.4, side: PAINTS.dark(0.6) });
  lump(w, on, [0, wide, 0.3, 0.6], -0.2, 0.5, PAINTS.shade());
  // Inside: warm wood, shelves with bowls, bulbs over the counter.
  const inside = look("wood", [0.5, 0.36, 0.2], 0.3);
  w.quad(on(5, STREET, -3.4), on(14.4, STREET, -3.4), on(14.4, 0, -3.4), on(5, 0, -3.4), inside);
  for (const u of [5, 14.4]) {
    w.quad(on(u, STREET, 0), on(u, STREET, -3.4), on(u, 0, -3.4), on(u, 0, 0), inside);
  }
  w.quad(on(5, 0, 0), on(14.4, 0, 0), on(14.4, 0, -3.4), on(5, 0, -3.4), PAINTS.shade(0.2));
  for (const level of [0.9, 1.6, 2.2]) {
    lump(w, on, [5.4, 14, STREET + level, STREET + level + 0.06], -3.3, -2.9, PAINTS.black(0.4));
    for (let index = 0; index < 13; index += 1) {
      const at = on(5.8 + index * 0.64, STREET + level + 0.06, -3.1);
      w.turned(at, [0, 1, 0], [[0, 0.09], [0.1 + 0.16 * chanceAt(index, level, 1), 0.12], [0.24, 0.03]], 6, look("mosaic", [[0.6, 0.55, 0.5], [0.2, 0.36, 0.42], [0.5, 0.2, 0.14]][index % 3], 0.5));
    }
  }
  lump(w, on, [5.7, 13.7, STREET + 0.95, STREET + 1.05], -0.8, 0.5, PAINTS.steel());
  for (let index = 0; index < 5; index += 1) {
    const u = 6.8 + index * 1.45;
    const bulb = on(u, STREET + 2.44, -0.8);
    w.box(bulb, [0.14, 0.2, 0.14], look("lamp", [1, 0.82, 0.42], 0.95), "top");
    w.bar(bulb, add(bulb, [0, 0.8, 0]), 0.02, 0.02, PAINTS.black());
    shine.push([...bulb, 1.8, 1, 0.76, 0.36, 0.6]);
    // Round stools on one leg.
    const stool = on(u - 0.2, STREET, 1.15);
    w.turned(stool, [0, 1, 0], [[0, 0.2], [0.04, 0.05], [0.66, 0.05], [0.68, 0.24], [0.76, 0.24], [0.77, 0.01]], 10, PAINTS.steel());
  }
  // The blue awning with pale stripes and a scalloped edge.
  const awning = look("stripes", [0.13, 0.36, 0.62]);
  w.quad(on(4.6, STREET + 3, 2.4), on(14.8, STREET + 3, 2.4), on(14.8, STREET + 3.9, 0.1), on(4.6, STREET + 3.9, 0.1), awning);
  for (let index = 0; index < 17; index += 1) {
    const u = 4.6 + index * 0.6;
    const drop = 0.2 + 0.26 * chanceAt(index, 3, 92);
    w.quad(on(u, STREET + 3 - drop, 2.42), on(u + 0.56, STREET + 3 - drop * 0.7, 2.42), on(u + 0.6, STREET + 3, 2.4), on(u, STREET + 3, 2.4), look("cloth", [[0.13, 0.36, 0.62], [0.42, 0.56, 0.7]][index % 2]));
  }
  for (const u of [4.7, 14.7]) {
    w.bar(on(u, STREET, 2.36), on(u, STREET + 3, 2.36), 0.06, 0.06, PAINTS.black());
  }
  // Ivy hangs down over the plaster on both sides of the shop.
  ivy(w, on(4.5, 0.2, 0.16), on(0.1, 0.2, 0.16), 2.6, [0, 0, 0], PAINTS.leaf(), 215, 0.66);
  // Its neon sign, a bowl in a ring.
  const neon = [4.9, 6.1, STREET + 1.2, STREET + 2.4];
  signOn(w, on, neon, 0.12, "ramen", [0.05, 0.05, 0.08]);
  shine.push([...on(5.5, STREET + 1.8, 0.4), 2.6, 0.9, 0.36, 0.6, 0.5]);
  // The upper storeys: a deep panel with rows of small windows on the left between
  // bands of steel studs, and a tower of bay windows on the right.
  const tower = 9.4;
  patch(w, on, [0, wide, 0.6, top], cast);
  for (const [index, level] of floors.entries()) {
    lump(w, on, [0, tower, level - 0.1, level + 0.12], 0, 0.36, PAINTS.shade());
    if (index % 2 === 1) {
      lump(w, on, [0.3, tower - 0.5, level + 0.3, level + 0.98], 0, 0.5, look("studs", [0.62, 0.62, 0.66]));
    } else {
      lump(w, on, [0.3, tower - 0.5, level + 0.3, level + 0.94], 0, 0.22, PAINTS.cast());
    }
    for (let window = 0; window < 4; window += 1) {
      const u = 0.9 + window * 2;
      const isLit = chanceAt(window, index, 91) > 0.82;
      let glass = PAINTS.glass();
      if (isLit) {
        glass = look("panel", [0.4, 0.37, 0.28]);
      }
      pane(w, on, [u, u + 1.4, level + 1.3, level + 2.5], { glass, hasSill: false });
    }
    if (index > 0) {
      airBox(w, on, [2.4 + index * 1.5, level - 1.1]);
    }
    // The bay windows.
    lump(w, on, [tower + 0.7, wide - 0.6, level + 0.5, level + 2.9], 0, 1, look("lime", [0.74, 0.7, 0.67]));
    const bay = (u, v, d = 0) => {
      return on(u, v, d + 1);
    };
    pane(w, bay, [tower + 1.1, wide - 1, level + 0.96, level + 2.5], {});
    lump(w, on, [tower + 0.5, wide - 0.4, level + 2.9, level + 3.1], 0, 1.2, PAINTS.shade());
  }
  lump(w, on, [tower - 0.1, tower + 0.5, 0.6, top + 1.2], 0, 0.5, cast);
  // Blue frames on the front, and a red cloth from the first storey.
  for (const level of [floors[1], floors[3]]) {
    lump(w, on, [0.2, tower - 0.3, level + 0.98, level + 1.12], 0, 0.56, look("steel", [0.12, 0.24, 0.46]));
  }
  ivy(w, on(tower - 0.4, top + 0.6, 0.3), on(0.2, top + 0.6, 0.3), 3.4, [0, 0, 0], PAINTS.leaf(), 214, 1.2);
  lump(w, on, [wide - 0.5, wide, 0.6, top + 1.2], 0, 0.5, cast);
  // Its sides, its roof, and what stands on that.
  const deep = 11;
  for (const [u, way] of [[left, 1], [right, -1]]) {
    let start = front - deep;
    if (way < 0) {
      start = front;
    }
    const side = plane([u, 0, start], [0, way]);
    patch(w, side, [0, deep, STREET, top], cast);
    for (const level of floors) {
      pane(w, side, [2, 3.8, level + 1, level + 2.5]);
      pane(w, side, [6.4, 8.2, level + 1, level + 2.5]);
    }
    pipes(w, [side(5, STREET, 0.16), side(5, top, 0.16)], 2, 0.1, PAINTS.steel(), [0, 0, 1]);
    airBox(w, side, [9, 4.4]);
  }
  slab(w, left - 0.3, right + 0.3, front - deep, front + 0.5, top, PAINTS.shade());
  lump(w, on, [0, tower, top, top + 0.7], -0.4, 0.2, cast);
  lump(w, on, [tower, wide, top, top + 1.4], -5, 0.4, cast);
  crate(w, [left + 3, top, front - 2], [2.4, 1.6, 2], PAINTS.white(), 0);
  crate(w, [left + 6.4, top, front - 3], [2, 2.2, 2], PAINTS.steel(), 0);
  barrel(w, [right - 3, top + 1.4, front - 2.4], 1.1, 2.2, PAINTS.steel());
  return shine;
}

// The narrow house between the block and the great wall, and roofs further back.
export function buildHouses(w) {
  const front = BAZAAR.back + 0.1;
  const from = SEATS.right + 15;
  const east = plane([from, 0, front], [1, 0]);
  const long = BAZAAR.right + 1.4 - from;
  const top = 8.4;
  const paint = look("lime", [0.52, 0.46, 0.43]);
  holed(w, east, [0, long, STREET, top], [[1, 3.8, STREET, STREET + 2.7]], paint, { deep: 0.4, side: PAINTS.black(0.6) });
  shutter(w, (u, v, d = 0) => {
    return east(u, v, d - 0.36);
  }, [1, 3.8, STREET, STREET + 2.7], look("container", [0.36, 0.38, 0.42], 0.6), { isBoxed: false });
  lump(w, east, [0.2, long, STREET + 3.1, STREET + 3.3], 0, 1.1, PAINTS.grate());
  for (const level of [1.2, 4.6]) {
    pane(w, east, [1.4, 3.4, level, level + 1.8]);
  }
  w.railing([east(0.2, STREET + 3.3, 1), east(long, STREET + 3.3, 1)], PAINTS.black(), { high: 0.9, step: 1.4 });
  clothLine(w, east(0.3, 3.8, 0.7), east(long, 3.7, 0.7), 0.2, 901);
  ivy(w, east(long, top, 0.2), east(3.6, top, 0.2), 5, [0, 0, 1], HUES.ivy(), 902, 1);
  w.pipe([east(0.4, STREET, 0.2), east(0.4, top, 0.2)], 0.14, look("steel", [0.42, 0.26, 0.18]), [6, 9, 12][w.detail]);
  w.quad(east(0, top, 0.3), east(long, top, 0.3), east(long, top, -10), east(0, top, -10), PAINTS.shade());
  // The upper town behind: roofs, water tanks and covers, all over the yard's level.
  const town = { left: -127, right: SEATS.right + 0.2, back: -60, front: -42.6, y: 0.62 };
  slab(w, town.left, town.right, town.back, town.front, town.y, PAINTS.shade());
  // Its outer sides go down to the roofs of the Annex and the great wall.
  // The way down runs through under it, so the north side leaves that out.
  const north = plane([town.right, 0, town.back], [-1, 0]);
  patch(w, north, [0, town.right - NORTH_LEG.right - 0.7, LEVELS.wall, town.y], PAINTS.concrete());
  patch(w, north, [town.right - NORTH_LEG.left + 0.7, town.right - town.left, LEVELS.wall, town.y], PAINTS.concrete());
  patch(w, plane([town.left, 0, town.back], [0, 1]), [0, town.front - town.back, LEVELS.wall, town.y], PAINTS.concrete());
  patch(w, plane([town.right, 0, town.front], [0, -1]), [0, town.front - town.back, LEVELS.wall, town.y], PAINTS.concrete());
  const paints = [PAINTS.concrete(), look("lime", [0.6, 0.55, 0.5]), look("lime", [0.5, 0.42, 0.37]), PAINTS.cast()];
  const homes = [[-124, -31.6, 6, 8.4, 10.4], [-123.6, -41, 6.4, 9, 6.6], [-120, -50.6, 9, 7, 8], [-111, -48, 8.6, 8, 11], [-101.6, -44, 7.4, 12, 9], [-101.6, -34.6, 6.2, 6.6, 7.4], [-93, -46, 8, 8, 12.4], [-84, -42, 8.4, 9, 9.4], [-76, -39, 6, 10, 7], [-68, -37, 7.4, 8, 5.4], [-57.6, -36, 8, 9, 6.6]];
  homes.forEach(([x, z, wide, deep, tall], index) => {
    let foot = 0.66;
    if (x > -100) {
      foot = LEVELS.wall;
    } else if (index === 0) {
      // The small room beside the gatehouse lies under this one.
      foot = 1.5;
    }
    w.box([x, (tall + foot) / 2, z], [wide, tall - foot, deep], paints[index % 4]);
    const face = plane([x - wide / 2, 0, z + deep / 2], [1, 0]);
    for (const level of [tall - 2.4, tall - 5.4]) {
      if (level > 1 && index > 0) {
        pane(w, face, [0.8, 2.2, level, level + 1.3]);
        pane(w, face, [3, 4.6, level, level + 1.3]);
      }
    }
    lump(w, face, [-0.2, wide + 0.2, tall - 0.2, tall + 0.24], -0.4, 0.24, HUES.kerb());
    if (index % 3 === 0) {
      sail(w, [[x - 3, tall + 1.8, z - 2], [x + 3, tall + 2.2, z - 2], [x + 3, tall + 0.6, z + 3], [x - 3, tall + 0.4, z + 3]], 0.3, HUES.orange());
    } else if (index % 3 === 1) {
      barrel(w, [x, tall, z], 1.1, 2, PAINTS.steel());
    } else {
      crate(w, [x, tall, z], [2.4, 1.4, 2], PAINTS.white(), 0.1);
    }
  });
  // Loads for the shops in the street.
  for (const [x, z, colour, turn] of [[-82.6, -24.4, PAINTS.blue(), 0.1], [-98, -24.6, PAINTS.wood(), 0.2]]) {
    crate(w, [x, STREET, z], [1.1, 0.8, 1], colour, turn);
    crate(w, [x + 0.1, STREET + 0.8, z], [0.8, 0.5, 0.7], PAINTS.wood(), turn + 0.3);
  }
  table(w, [-80.6, STREET, -24.4], [1.4, 0.8, 1], PAINTS.wood(), 0.1);
  return [];
}

// The red rail over the roofs, which carries white gondolas.
export function buildRail(w) {
  const shine = [];
  const stops = [[-152, 10, -48], [-128, 12.4, -43.6], [-112, 15.4, -36], [-98, 17.8, -31], [-82, 18.6, -31], [-64, 16.4, -36], [-44, 14.4, -37], [-26, 13.6, -40]];
  const at = (share) => {
    const place = share * (stops.length - 1);
    const index = Math.min(Math.floor(place), stops.length - 2);
    const part = place - index;
    const [before, one, two, after] = [stops[Math.max(index - 1, 0)], stops[index], stops[index + 1], stops[Math.min(index + 2, stops.length - 1)]];
    return [0, 1, 2].map((axis) => {
      const [a, b, c, d] = [before[axis], one[axis], two[axis], after[axis]];
      return 0.5 * (2 * b + (c - a) * part + (2 * a - 5 * b + 4 * c - d) * part ** 2 + (3 * b - a - 3 * c + d) * part ** 3);
    });
  };
  const red = PAINTS.redSteel();
  const steps = [12, 30, 48][w.detail];
  const aside = (share) => {
    const way = unitOf(add(at(Math.min(share + 0.01, 1)), at(Math.max(share - 0.01, 0)), -1));
    return unitOf([-way[2], 0, way[0]]);
  };
  for (const side of [-2.3, 2.3]) {
    for (let index = 0; index < steps; index += 1) {
      const [from, to] = [index / steps, (index + 1) / steps];
      girder(w, add(at(from), aside(from), side), add(at(to), aside(to), side), 0.62, red);
    }
  }
  const frames = [5, 11, 13][w.detail];
  for (let index = 0; index <= frames; index += 1) {
    const share = index / frames;
    const middle = at(share);
    const way = aside(share);
    const [one, two] = [add(middle, way, -2.9), add(middle, way, 2.9)];
    girder(w, add(one, [0, 0.62, 0]), add(two, [0, 0.62, 0]), 0.56, red);
    girder(w, add(one, [0, -3, 0]), add(two, [0, -3, 0]), 0.4, red);
    for (const post of [one, two]) {
      // No post stands in the green yard, among the seats, or on the way down behind it.
      if (post[0] > -118.4 && post[0] < -98 && post[2] > -67) {
        continue;
      }
      w.bar([post[0], 1, post[2]], [post[0], post[1] + 0.6, post[2]], 0.5, 0.5, red);
    }
    w.bar(add(one, [0, -3, 0]), add(two, [0, 0.4, 0]), 0.16, 0.16, red);
    w.bar(add(two, [0, -3, 0]), add(one, [0, 0.4, 0]), 0.16, 0.16, red);
    if (index % 3 === 1) {
      shine.push([...add(middle, [0, 1.3, 0]), 1.8, 1, 0.24, 0.14, -0.7]);
    }
  }
  // The gondolas hang on arms under it.
  for (const share of [0.22, 0.43, 0.52, 0.72, 0.9]) {
    const top = at(share);
    const way = unitOf(add(at(Math.min(share + 0.02, 1)), top, -1));
    const hung = add(top, [0, -2.6, 0]);
    w.box(add(top, [0, 0.1, 0]), [1.2, 0.5, 1.2], PAINTS.dark());
    for (const side of [-1, 1]) {
      w.bar(add(top, way, side * 0.8), add(hung, way, side * 1.4), 0.07, 0.07, PAINTS.dark());
    }
    w.within(hung, [way[0], 0, way[2]], [0, 1, 0], [-way[2], 0, way[0]], () => {
      w.box([0, -0.8, 0], [4.6, 1.5, 2.2], PAINTS.white());
      w.box([0, -0.02, 0], [4.8, 0.14, 2.4], PAINTS.shade());
      w.box([0, -1.6, 0], [4.2, 0.14, 1.8], PAINTS.dark());
      w.box([0, -0.8, 1.12], [4, 0.16, 0.05], PAINTS.rail());
      w.box([0, -0.8, -1.12], [4, 0.16, 0.05], PAINTS.rail());
    });
  }
  return shine;
}

// Explore: what holds the Tower of Destiny 2 up: the near part of the great wall round
// the Last City with its ribs and guns, and the outer walls and roofs of the Annex,
// the forge, the passages and the Hangar.
import { ANNEX, ARCH, BAZAAR, FORGE, FOYER, HANGAR, HANGAR_DOOR, HANGAR_PIT, LANDING, LANE, LEVELS, LINK, MONARCHY, WALL, annexTop } from "./tower-two-plan.js";
import { NEAR_WALL } from "./tower-two-far.js";
import { doorTop } from "./tower-two-hangar.js";
import { add, chanceAt } from "./tower-two-welder.js";
import { PAINTS, airBox, barrel, crate, girder, holed, look, lump, pane, patch, pipes, plane } from "./tower-two-parts.js";

const TOP = LEVELS.wall;
const GROUND = LEVELS.ground;
const STONE = look("concrete", [0.5, 0.5, 0.51]);
const PALE = look("concrete", [0.6, 0.59, 0.58]);
const DARK = look("concrete", [0.34, 0.35, 0.38]);
// Here the wall steps back, so that the Annex can look out over the City.
const NOTCH = { left: -142, right: -90, z: 30.6, low: -64 };

// Where the upper edge of the wall is on the side of the City, and on the other side.
function frontAt(x) {
  const radius = WALL.radius - 34;
  return WALL.z - Math.sqrt(Math.max(radius * radius - x * x, 1));
}

function backAt(x) {
  const radius = WALL.radius + WALL.half;
  return WALL.z - Math.sqrt(Math.max(radius * radius - x * x, 1));
}

// How far the wall reaches out below its edge at this height.
function leanAt(y) {
  return (30 * (TOP - y)) / (TOP - GROUND);
}

// The wall itself, in pieces between ribs.
export function buildNearWall(w) {
  const shine = [];
  const reach = Math.sin(NEAR_WALL) * WALL.radius;
  const edges = [];
  for (let x = -reach; x < NOTCH.left - 20; x += (reach + NOTCH.left) / 11) {
    edges.push(x);
  }
  edges.push(NOTCH.left, NOTCH.right, -62, -34, -8, 18, 44, 74, 106, 137);
  for (let step = 1; step <= 11; step += 1) {
    edges.push(137 + ((reach - 137) * step) / 11);
  }
  for (let index = 0; index < edges.length - 1; index += 1) {
    const [from, to] = [edges[index], edges[index + 1]];
    const isNotch = from === NOTCH.left;
    // The Tower stands on the flat part; further on the top goes up and down.
    let top = TOP;
    if (from < -190 || to > 170) {
      top = TOP + 8 * chanceAt(index, 1, 231) + 1;
    }
    const front = (x, y) => {
      return [x, y, frontAt(x) + leanAt(y)];
    };
    let start = top;
    if (isNotch) {
      const back = NOTCH.z;
      w.quad([from, NOTCH.low, back], [to, NOTCH.low, back], [to, TOP, back], [from, TOP, back], STONE, [[from, NOTCH.low], [to, NOTCH.low], [to, TOP], [from, TOP]]);
      w.quad([from, NOTCH.low, back], [to, NOTCH.low, back], front(to, NOTCH.low), front(from, NOTCH.low), DARK);
      for (const x of [from, to]) {
        w.quad([x, NOTCH.low, back], front(x, NOTCH.low), front(x, TOP), [x, TOP, back], STONE);
      }
      w.quad([from, TOP, back], [to, TOP, back], [to, TOP, backAt(to)], [from, TOP, backAt(from)], DARK);
      start = NOTCH.low;
    } else {
      w.quad([from, top, frontAt(from)], [to, top, frontAt(to)], [to, top, backAt(to)], [from, top, backAt(from)], DARK, [[from, 0], [to, 0], [to, 80], [from, 80]]);
      if (top !== TOP) {
        for (const x of [from, to]) {
          w.quad([x, TOP - 1, frontAt(x)], [x, TOP - 1, backAt(x)], [x, top, backAt(x)], [x, top, frontAt(x)], STONE);
        }
      }
    }
    // Its face in bands: each a little further out, with dark strips between.
    const levels = [start, -58, -112, -178, -252, GROUND].filter((level, place) => {
      return place === 0 || level < start - 4;
    });
    for (let band = 0; band < levels.length - 1; band += 1) {
      const [high, low] = [levels[band], levels[band + 1]];
      w.quad(front(from, low), front(to, low), front(to, high), front(from, high), [STONE, PALE][(index + band) % 2], [[from, low], [to, low], [to, high], [from, high]]);
      const on = (u, v, d = 0) => {
        return add(front(u, v), [0, 0, 1], d);
      };
      const wide = to - from;
      // Slabs stand out from it, like scales, and a gallery with lamps runs below them.
      const slabs = [1, 2, 3][w.detail];
      for (let part = 0; part < slabs; part += 1) {
        const left = from + 3 + ((wide - 6) * part) / slabs;
        const right = left + ((wide - 6) / slabs) * (0.6 + 0.36 * chanceAt(index, part, band + 240));
        const head = high - 5 - 8 * chanceAt(index, part, band + 250);
        const foot = low + 7 + 10 * chanceAt(index, part, band + 260);
        lump(w, on, [left, right, foot, head], 0, 2 + 3 * chanceAt(index, part, band + 270), [PALE, STONE, DARK][(index + part + band) % 3]);
      }
      lump(w, on, [from, to, low + 1, low + 4], 0, 3.4, DARK);
      if (w.detail > 0) {
        for (let lamp = 0; lamp < 3; lamp += 1) {
          const u = from + (wide * (lamp + 0.5)) / 3;
          lump(w, on, [u - 1.6, u + 1.6, low + 2, low + 2.7], 3.4, 3.46, look("lamp", [1, 0.84, 0.6], 0.6));
        }
      }
    }
    // The rib between two pieces, as thick as a house, with a head over the edge.
    for (const x of [from]) {
      if (x > NOTCH.left - 1 && x < 140) {
        w.bar(front(x, start - 6), front(x, GROUND), 6, 12, PALE, { up: [0, 0, 1] });
        continue;
      }
      w.bar(add(front(x, top + 6), [0, 0, 1], 1), front(x, GROUND), 9, 18, PALE, { up: [0, 0, 1], hasEnds: true });
    }
    // The side of the mountains, straight and dark, with buttresses.
    const behind = (x, y) => {
      return [x, y, backAt(x) - (20 * (TOP - y)) / (TOP - GROUND)];
    };
    w.quad(behind(from, GROUND), behind(to, GROUND), behind(to, top), behind(from, top), STONE, [[from, GROUND], [to, GROUND], [to, top], [from, top]]);
    w.bar(add(behind(from, top - 3), [0, 0, 1], -1), behind(from, GROUND), 8, 14, DARK, { up: [0, 0, 1], hasEnds: true });
    const other = (u, v, d = 0) => {
      return add(behind(u, v), [0, 0, 1], -d);
    };
    if (w.detail > 0) {
      lump(w, other, [from + 6, to - 5, -150, -30], 0, 4, PALE);
      lump(w, other, [from + 4, to - 4, -230, -162], 0, 6, STONE);
    }
    if (from < -190 || to > 170) {
      // Houses, tanks and masts on the wall further on.
      const middle = (from + to) / 2;
      const z = (frontAt(middle) + backAt(middle)) / 2;
      const high = 6 + 16 * chanceAt(index, 4, 280);
      w.box([middle, top + high / 2, z], [18, high, 26], [STONE, PALE, DARK][index % 3], "bottom");
      w.box([middle + 11, top + 3, z - 14], [10, 6, 12], PALE, "bottom");
      if (index % 2 === 0) {
        w.truss([middle - 4, top + high, z], [middle - 4, top + high + 22, z], { wide: 1.6, high: 1.6, bay: [11, 3, 3][w.detail], thick: 0.24, strut: 0.12, look: PAINTS.dark() });
        shine.push([middle - 4, top + high + 23, z, 8, 1, 0.24, 0.14, -0.8]);
      }
    }
  }
  return shine;
}

// One gun of the wall: a round house with two long barrels that point away from the City.
function gun(w, [x, y, z], turn) {
  const round = [12, 18, 28][w.detail];
  w.turned([x, y, z], [0, 1, 0], [[0, 6], [4, 6], [4.4, 5.2], [9, 5], [10.4, 3.6], [10.8, 0.2]], round, PALE);
  w.within([x, y + 6.6, z], [Math.cos(turn), 0, Math.sin(turn)], [0, 1, 0], [-Math.sin(turn), 0, Math.cos(turn)], () => {
    w.box([0, 0, -5], [6.4, 4, 5], DARK);
    for (const side of [-1.8, 1.8]) {
      w.turned([side, 0.4, -7], [0, 0.12, -1], [[0, 0.9], [6, 0.8], [6.2, 0.54], [17, 0.44], [17.1, 0.7], [18.4, 0.7], [18.5, 0.1]], [8, 10, 14][w.detail], PAINTS.dark());
    }
    w.box([0, 2.4, -4], [2.4, 1.2, 5], PAINTS.rail());
  });
}

// The outer walls and roofs of what lies in the west: the Annex, the corridor, the
// forge, New Monarchy's side, and the walls under the Bazaar and the inner yard.
export function buildWestShells(w) {
  const shine = [];
  // The Annex: a low roof that slopes to the City, with its long window.
  const [left, right, back, front] = [ANNEX.left - 0.7, ANNEX.right + 0.7, BAZAAR.end + 0.32, 30.2];
  const roof = (z) => {
    return annexTop(z) + 0.7;
  };
  w.quad([left, roof(back), back], [right, roof(back), back], [right, roof(front), front], [left, roof(front), front], PAINTS.shade(), [[left, back], [right, back], [right, front], [left, front]]);
  for (const x of [left, right]) {
    w.quad([x, TOP, back], [x, TOP, front], [x, roof(front), front], [x, roof(back), back], PAINTS.concrete());
  }
  const south = plane([right, 0, front], [-1, 0]);
  holed(w, south, [0, right - left, LEVELS.annexPit, roof(front)], [[4.7, 15.7, LEVELS.annex + 1.2, LEVELS.annex + 5]], PAINTS.concrete());
  for (const u of [1, 18, 25, 32, 39]) {
    lump(w, south, [u, u + 1.4, LEVELS.annexPit, roof(front) + 0.4], 0, 0.7, PAINTS.cast());
  }
  for (let index = 0; index < 6; index += 1) {
    const x = left + 4 + index * 6.6;
    w.bar([x, roof(back) + 0.1, back], [x, roof(front) + 0.1, front], 0.5, 0.3, PAINTS.dark(), { hasEnds: true });
    if (index % 2 === 0) {
      crate(w, [x + 3, roof(14) - 0.2, 13], [2.6, 1.5, 2], PAINTS.white(), 0);
    } else {
      barrel(w, [x + 3, roof(19) - 0.2, 19], 0.9, 1.8, PAINTS.steel());
    }
  }
  pipes(w, [[left + 1, roof(back) + 0.4, back + 1], [left + 1, roof(front) + 0.4, front]], 3, 0.2, PAINTS.steel(), [0.6, 0, 0]);
  // The corridor behind the round arch, and the old houses over it.
  const low = LANDING.top + 0.7;
  const [outWest, outNorth, outEast] = [LANDING.left - 0.8, LANDING.back - 0.8, LANDING.right + 0.8];
  const slope = (ARCH.to[1] - ARCH.from[1]) / (ARCH.to[0] - ARCH.from[0]);
  const line = (x) => {
    return ARCH.from[1] + (x - ARCH.from[0]) * slope - 0.4;
  };
  w.quad([outWest, low, outNorth], [outEast, low, outNorth], [outEast, low, line(outEast)], [outWest, low, line(outWest)], PAINTS.shade());
  patch(w, plane([outEast, 0, outNorth], [-1, 0]), [0, outEast - outWest, TOP, low], PAINTS.brick());
  patch(w, plane([outEast, 0, line(outEast)], [0, -1]), [0, line(outEast) - outNorth, TOP, low], PAINTS.brick());
  const upper = [[-136.9, 2.8], [-136.9, -22.6], [-117.1, -34.5], [ARCH.to[0], ARCH.to[1]]];
  for (let index = 0; index < 3; index += 1) {
    const [from, to] = [upper[index], upper[index + 1]];
    const on = plane([from[0], 0, from[1]], [to[0] - from[0], to[1] - from[1]]);
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    if (index === 0) {
      // New Monarchy's room lies across its foot.
      patch(w, on, [0, 10.6, MONARCHY.top + 0.6, 9.2], PAINTS.brick());
      patch(w, on, [10.6, long, TOP, 9.2], PAINTS.brick());
    } else {
      // The square hall of the Annex lies under these two.
      patch(w, on, [0, long, low, 9.2], PAINTS.brick());
    }
    for (let u = 2.4; u < long - 2; u += 4.4) {
      pane(w, on, [u, u + 1.6, 5, 7.2]);
    }
    lump(w, on, [0, long, 8.7, 9.2], 0, 0.5, PAINTS.pale());
  }
  w.quad([-136.9, 9.2, -9.7], [-129.9, 9.2, -18.6], [-117.1, 9.2, -34.5], [-136.9, 9.2, -22.6], PAINTS.shade());
  // Ada-1's room: a block without windows, with ribs and pipes.
  const [forgeLeft, forgeRight, forgeBack, forgeFront] = [FORGE.left - 1, FORGE.right + 0.2, FORGE.back - 1, FORGE.front + 1];
  const forgeTop = FORGE.top + 0.8;
  const block = [[plane([forgeLeft, 0, forgeFront], [1, 0]), forgeRight - forgeLeft], [plane([forgeRight, 0, forgeBack], [-1, 0]), forgeRight - forgeLeft], [plane([forgeLeft, 0, forgeBack], [0, 1]), forgeFront - forgeBack], [plane([forgeRight, 0, forgeFront], [0, -1]), forgeFront - forgeBack]];
  for (const [on, long] of block) {
    if (on === block[3][0]) {
      // The corridor joins on this side.
      patch(w, on, [0, long, low, forgeTop], PAINTS.concrete());
      patch(w, on, [0, forgeFront - line(outWest), TOP, low], PAINTS.concrete());
      patch(w, on, [forgeFront - outNorth, long, TOP, low], PAINTS.concrete());
      continue;
    }
    patch(w, on, [0, long, TOP, forgeTop], PAINTS.concrete());
    const count = Math.round(long / 7);
    for (let index = 0; index <= count; index += 1) {
      const u = Math.min(Math.max((long * index) / count, 0.6), long - 0.6);
      lump(w, on, [u - 0.6, u + 0.6, TOP, forgeTop + 0.7], 0, 0.9, PAINTS.shade());
    }
    lump(w, on, [0, long, 3.4, 4.2], 0, 0.5, PAINTS.redSteel());
  }
  w.box([(forgeLeft + forgeRight) / 2, forgeTop - 0.2, (forgeBack + forgeFront) / 2], [forgeRight - forgeLeft, 0.5, forgeFront - forgeBack], PAINTS.shade(), "bottom");
  for (const [x, z] of [[-172, -38], [-164, -22], [-148, -34]]) {
    w.box([x, forgeTop + 1.2, z], [5, 2.4, 4], PAINTS.white(), "bottom");
    w.turned([x + 6, forgeTop, z], [0, 1, 0], [[0, 1], [2.4, 1], [2.6, 1.3], [3, 0.1]], 12, PAINTS.steel());
  }
  // What the street and the yard stand on.
  for (const [from, to, high] of [[[BAZAAR.right + 1.4, BAZAAR.end + 0.3], [FOYER.left, BAZAAR.end + 0.3], LEVELS.ikora], [[ANNEX.right, BAZAAR.end + 0.3], [BAZAAR.right + 1.4, BAZAAR.end + 0.3], LEVELS.ikora], [[FOYER.left, BAZAAR.end], [FOYER.left, FOYER.front], LEVELS.bazaar], [[FOYER.left, FOYER.front], [FOYER.right, FOYER.front], LEVELS.bazaar], [[FOYER.right, FOYER.front], [FOYER.right, LANE.back], LEVELS.bazaar], [[FOYER.right, LANE.back], [-117, LANE.back - 3.2], LEVELS.bazaar]]) {
    const on = plane([from[0], 0, from[1]], [to[0] - from[0], to[1] - from[1]]);
    patch(w, on, [0, Math.hypot(to[0] - from[0], to[1] - from[1]), TOP, high + 0.02], PAINTS.concrete(), -0.03);
  }
  for (const x of [-86, -76, -66, -56]) {
    let z = FOYER.front + 0.1;
    if (x < FOYER.left) {
      z = BAZAAR.end + 0.4;
    }
    girder(w, [x, LEVELS.bazaar - 2, z], [x, TOP, z + 3.4], 0.9, PAINTS.dark());
  }
  return shine;
}

// The outer walls and roofs in the east: over the passages and round the Hangar, with
// guns at its corners.
export function buildEastShells(w) {
  const shine = [];
  // The passages: a flat roof with boxes, tanks and pipes.
  const roof = LINK.top + 0.7;
  const north = plane([HANGAR.left - 1, 0, LINK.back - 0.6], [-1, 0]);
  const wide = HANGAR.left - 1 - LINK.left;
  patch(w, north, [0, wide, TOP, roof], PAINTS.concrete());
  w.quad([LINK.left, roof, LINK.back - 0.6], [HANGAR.left - 1, roof, LINK.back - 0.6], [HANGAR.left - 1, roof, LINK.front], [LINK.left, roof, LINK.front], PAINTS.shade(), [[0, 0], [44, 0], [44, 32], [0, 32]]);
  for (const u of [4, 11, 18, 25, 32, 39]) {
    lump(w, north, [u, u + 1, TOP, roof + 0.6], 0, 0.8, PAINTS.cast());
    pane(w, north, [u + 2.4, u + 5.4, 1.6, 3.6]);
  }
  for (const [x, z, sizeX, high, sizeZ, paint] of [[38, -28, 5, 2.4, 4, PAINTS.white()], [46, -20, 7, 3.2, 6, PAINTS.concrete()], [58, -30, 6, 2.2, 5, PAINTS.orange()], [66, -14, 6, 3.6, 8, PAINTS.shade()], [52, -10, 4, 1.8, 4, PAINTS.white()]]) {
    w.box([x, roof + high / 2, z], [sizeX, high, sizeZ], paint, "bottom");
    airBox(w, plane([x - sizeX / 2, 0, z + sizeZ / 2], [1, 0]), [1.4, roof + 1]);
  }
  pipes(w, [[LINK.left + 1, roof + 0.4, -34], [70, roof + 0.4, -34], [70, roof + 0.4, -6]], 3, 0.22, PAINTS.steel(), [0, 0, 0.7]);
  // The block between the level of the cabins and the Hangar.
  const [blockLeft, blockRight, blockBack, blockFront, blockTop] = [47, HANGAR.left - 1, LINK.front, 33.6, 7.6];
  const face = plane([blockLeft, 0, blockFront], [1, 0]);
  patch(w, face, [0, blockRight - blockLeft, TOP, blockTop], PAINTS.concrete());
  patch(w, plane([blockLeft, 0, blockBack], [0, 1]), [0, blockFront - blockBack, TOP, blockTop], PAINTS.concrete());
  patch(w, plane([blockRight, 0, blockFront], [0, -1]), [0, blockFront - blockBack, TOP, blockTop], PAINTS.concrete());
  w.quad([blockLeft, blockTop, blockBack], [blockRight, blockTop, blockBack], [blockRight, blockTop, blockFront], [blockLeft, blockTop, blockFront], PAINTS.shade(), [[0, 0], [27, 0], [27, 38], [0, 38]]);
  for (const u of [0.4, 7, 13.6, 20.2, 25.6]) {
    lump(w, face, [u, u + 1, TOP, blockTop + 0.7], 0, 0.9, PAINTS.cast());
  }
  for (const level of [-6, -1.4, 3.2]) {
    for (const u of [1.9, 8.5, 15.1, 21.6]) {
      pane(w, face, [u, u + 4, level, level + 2.4]);
    }
  }
  for (const [x, z, size, high] of [[54, 4, 7, 3.4], [66, 10, 6, 5], [56, 22, 8, 2.8], [67, 26, 5, 4]]) {
    w.box([x, blockTop + high / 2, z], [size, high, size], [PALE, DARK, STONE, PALE][Math.round(high) % 4], "bottom");
    barrel(w, [x + size * 0.8, blockTop, z - 1], 1, 2.4, PAINTS.steel());
  }
  w.truss([60, blockTop, 15], [60, blockTop + 18, 15], { wide: 1.2, high: 1.2, bay: [4, 2, 2][w.detail], thick: 0.16, strut: 0.08, look: PAINTS.redSteel() });
  shine.push([60, blockTop + 18.6, 15, 4, 1, 0.24, 0.14, -0.8]);
  // The Hangar: the same holes as in its inner walls.
  const [left, right, back, front, top] = [HANGAR.left - 1, HANGAR.right + 1.42, HANGAR.back - 3, HANGAR.front + 1.62, HANGAR.top + 1.4];
  const { left: doorLeft, right: doorRight } = HANGAR_DOOR;
  const mountain = plane([right, 0, back], [-1, 0]);
  patch(w, mountain, [0, right - doorRight, TOP, top], PAINTS.concrete());
  patch(w, mountain, [right - doorLeft, right - left, TOP, top], PAINTS.concrete());
  const steps = [20, 34, 52][w.detail];
  const places = [];
  for (let index = 0; index <= steps; index += 1) {
    places.push(doorLeft + (doorRight - doorLeft) * (1 - (1 - index / steps) ** 1.5));
  }
  for (let index = 0; index < steps; index += 1) {
    const [one, two] = [places[index], places[index + 1]];
    const [highOne, highTwo] = [doorTop(one + 0.001), doorTop(two - 0.001)];
    w.quad([one, highOne, back], [two, highTwo, back], [two, top, back], [one, top, back], PAINTS.concrete(), [[one, highOne], [two, highTwo], [two, top], [one, top]]);
    w.bar([one, highOne + 0.3, back - 0.4], [two, highTwo + 0.3, back - 0.4], 0.8, 0.7, PAINTS.redSteel(), { up: [0, 0, 1] });
  }
  const south = plane([left, 0, front], [1, 0]);
  const hole = [HANGAR_PIT.left + 1.4 - left, HANGAR_PIT.right - 1.4 - left, LEVELS.hangarPit + 1.4, 12.6];
  holed(w, south, [0, right - left, TOP, top], [hole], PAINTS.concrete());
  const east = plane([right, 0, front], [0, -1]);
  const long = front - back;
  const windows = [[40, 49], [24, 33], [8, 17]].map(([from, to]) => {
    return [front - (HANGAR.back + to), front - (HANGAR.back + from), 8.6, 14];
  });
  holed(w, east, [0, long, TOP, top], windows, PAINTS.concrete());
  const west = plane([left, 0, back], [0, 1]);
  patch(w, west, [0, long, roof, top], PAINTS.concrete());
  patch(w, west, [0, LINK.back - back, TOP, roof], PAINTS.concrete());
  for (const [on, reach, holes] of [[south, right - left, [hole]], [east, long, windows], [west, long, []]]) {
    const count = 8;
    for (let index = 0; index <= count; index += 1) {
      const u = 0.8 + ((reach - 1.6) * index) / count;
      const isFree = holes.every(([from, to]) => {
        return u < from - 0.9 || u > to + 0.9;
      });
      let foot = TOP;
      if (!isFree) {
        foot = 14.6;
      }
      lump(w, on, [u - 0.8, u + 0.8, foot, top + 0.8], 0, 1.2, PAINTS.shade());
    }
    lump(w, on, [0, reach, 16.4, 17.6], 0, 0.6, PAINTS.redSteel());
  }
  // The roof with ribs, vents, a dome, and masts.
  w.quad([left, top, back], [right, top, back], [right, top, front], [left, top, front], PAINTS.shade(), [[0, 0], [62, 0], [62, 83], [0, 83]]);
  for (let index = 0; index <= 8; index += 1) {
    const z = back + 1 + ((long - 2) * index) / 8;
    w.box([(left + right) / 2, top + 0.4, z], [right - left + 1, 0.8, 1.2], PAINTS.dark(), "bottom");
  }
  for (const [x, z, high] of [[84, -50, 3], [94, -34, 2.4], [122, -44, 4], [116, -24, 2.6], [86, -8, 3], [126, 6, 3.4]]) {
    w.box([x, top + high / 2, z], [6, high, 5], [PALE, PAINTS.white(), DARK][Math.round(high * 2) % 3], "bottom");
    w.turned([x + 6, top, z], [0, 1, 0], [[0, 1.2], [2, 1.2], [2.2, 1.7], [2.8, 1.5], [3, 0.1]], [8, 12, 18][w.detail], PAINTS.steel());
  }
  w.turned([106, top, -6], [0, 1, 0], [[0, 9], [1.6, 9], [1.8, 8.4], [4.4, 6.6], [6, 3.6], [6.6, 0.1]], [16, 26, 40][w.detail], PALE);
  for (const [x, z, high] of [[80, 14, 22], [130, -54, 26]]) {
    w.truss([x, top, z], [x, top + high, z], { wide: 1.4, high: 1.4, bay: [4.8, 2.4, 2.4][w.detail], thick: 0.18, strut: 0.09, look: PAINTS.redSteel() });
    shine.push([x, top + high + 0.6, z, 5, 1, 0.24, 0.14, -0.8]);
  }
  // Braces under the apron, and the guns.
  const apron = HANGAR.bay[2];
  w.box([(HANGAR.bay[0] + doorRight + 2) / 2, -1, (apron + back) / 2], [doorRight + 2 - HANGAR.bay[0], 1.9, back - apron], PAINTS.concrete(), "top");
  w.box([(left + right) / 2, -4.6, (back + 1 + backAt(105)) / 2 - 1], [right - left, 8.7, backAt(105) - back + 4], STONE, "top");
  for (let index = 0; index < 7; index += 1) {
    const x = 81 + index * 8;
    w.bar([x, -2, apron + 1], [x, -34, backAt(x) - 1.6], 1.6, 2.6, PAINTS.dark());
  }
  gun(w, [68, roof, -30], 0.1);
  gun(w, [142.6, TOP, -34], -0.1);
  gun(w, [152, TOP, 12], -0.5);
  gun(w, [-196, TOP + 0.02, -28], 0.12);
  // The rest of the flat top beside the Hangar: walls, boxes and lamps.
  for (const [x, z, sizeX, high, sizeZ] of [[158, -20, 16, 7, 22], [146, 26, 12, 5, 10], [-196, 6, 14, 9, 20], [-166, 14, 24, 5, 14], [-158, 0, 12, 7, 10]]) {
    w.box([x, TOP + high / 2, z], [sizeX, high, sizeZ], [STONE, PALE][Math.round(high) % 2], "bottom");
    const on = plane([x - sizeX / 2, 0, z + sizeZ / 2], [1, 0]);
    for (let u = 1.2; u < sizeX - 2; u += 3.4) {
      pane(w, on, [u, u + 1.8, TOP + 1.6, TOP + 3.4]);
    }
  }
  return shine;
}

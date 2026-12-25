// Explore: the funnel ship of the Forgotten Shore (see forgotten-shore-around.js),
// high and dry on the sand: a long low hull, stepped deckhouses with rounded
// ends, the broken dark funnel with its yellow square, a second long house with
// a torn tin roof, the tall mast, and the red tank beside it on the sand.

import { KIND, PAINT } from "./forgotten-shore-around-look.js";
import { addCable } from "./forgotten-shore-around-hull.js";

const DARK = { kind: KIND.metal, a: 0.9, c: PAINT.brown, tint: [0.44, 0.4, 0.4] };
const RUST = { kind: KIND.metal, a: 0.95, c: PAINT.none, tint: [1.1, 0.96, 0.88] };
const WALL = { kind: KIND.metal, a: 0.52, c: PAINT.cream, tint: [1.06, 0.88, 0.78] };
const BLACK = { kind: KIND.metal, a: 0.6, c: PAINT.brown, tint: [0.15, 0.13, 0.13] };
const FUNNEL = { kind: KIND.metal, a: 0.74, c: PAINT.brown, tint: [0.7, 0.62, 0.62] };
const YELLOW = { kind: KIND.metal, a: 0.36, c: PAINT.yellow, tint: [1.3, 1.25, 1] };

// [x, z, turn], and its half length and width.
export const SHIP = [5.5, -97.5, 0.09];
const HALF = [25, 5.8];
// The red tank: [x, z].
const TANK = [-9, -84.4];

// Whether a place is on the ship, or within `room` metres of it.
export function isOnShip(pointX, pointZ, room) {
  const offX = pointX - SHIP[0];
  const offZ = pointZ - SHIP[1];
  const along = offX * Math.cos(SHIP[2]) - offZ * Math.sin(SHIP[2]);
  const across = offX * Math.sin(SHIP[2]) + offZ * Math.cos(SHIP[2]);
  return (Math.abs(along) < HALF[0] + room && Math.abs(across) < HALF[1] + room) || Math.hypot(pointX - TANK[0], pointZ - TANK[1]) < 2 + room;
}

// An outline with a round end on the left and a square one on the right, as
// [x, z] corners. `turns` is how many corners the round end has.
function roundEnd(left, right, half, turns) {
  const outline = [[right, -half], [right, half]];
  for (let step = 0; step <= turns; step += 1) {
    const angle = Math.PI * step / turns;
    outline.push([left + half * 0.72 * (1 - Math.sin(angle)), half * Math.cos(angle)]);
  }
  return outline;
}

// One tier of the house: walls over an outline with doors and round ports in the
// long sides, a floor in it and a roof plate that stands out over the walls.
function addTier(yard, outline, low, high, look, options) {
  const count = outline.length;
  for (let index = 0; index < count; index += 1) {
    const from = outline[index];
    const to = outline[(index + 1) % count];
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const isLong = long > 5 && Math.abs(to[0] - from[0]) > long * 0.8;
    function at(along, level) {
      return [from[0] + (to[0] - from[0]) * along / long, level, from[1] + (to[1] - from[1]) * along / long];
    }
    function pane(left, right, bottom, top) {
      yard.face([at(left, bottom), at(right, bottom), at(right, top), at(left, top)], look, [[left + from[0], bottom], [right + from[0], bottom], [right + from[0], top], [left + from[0], top]]);
    }
    if (!isLong) {
      pane(0, long, low, high);
      continue;
    }
    const out = Math.sign(from[1]);
    // Doorways one can look and float through.
    let start = 0;
    for (const door of options.doors) {
      const left = door * long - 0.55;
      const top = low + Math.min(2.1, (high - low) * 0.86);
      pane(start, left, low, high);
      pane(left, left + 1.1, top, high);
      const [doorX, , doorZ] = at(left, 0);
      const [nextX] = at(left + 1.1, 0);
      yard.beam([doorX, low, doorZ + out * 0.04], [doorX, top, doorZ + out * 0.04], 0.14, DARK, 0.18);
      yard.beam([nextX, low, doorZ + out * 0.04], [nextX, top, doorZ + out * 0.04], 0.14, DARK, 0.18);
      yard.beam([doorX, top, doorZ + out * 0.04], [nextX, top, doorZ + out * 0.04], 0.14, DARK, 0.18);
      // The door itself hangs open.
      yard.face([[nextX, low + 0.1, doorZ], [nextX + 0.35, low + 0.1, doorZ + out], [nextX + 0.35, top - 0.08, doorZ + out], [nextX, top - 0.08, doorZ]], RUST);
      start = left + 1.1;
    }
    pane(start, long, low, high);
    for (const port of options.ports) {
      const [portX, , portZ] = at(port * long, 0);
      const level = low + (high - low) * 0.58;
      yard.pipe([portX, level, portZ - out * 0.05], [portX, level, portZ + out * 0.12], 0.36, 0.33, options.sides, DARK);
      yard.pipe([portX, level, portZ], [portX, level, portZ + out * 0.06], 0.27, 0.27, options.sides, BLACK, { endCap: true });
    }
  }
  yard.fan(outline.map(function lift(place) {
    return [place[0], low + 0.04, place[1]];
  }), RUST);
  const wide = outline.map(function spread(place) {
    return [place[0] + Math.sign(place[0] - options.middle) * options.eaves, place[1] * (1 + options.eaves / 3)];
  });
  // The deck above reaches out over the walls on a curved lip.
  const lip = [[1.15, 0], [0.62, 0.2], [0.26, 0.62], [0.05, 1]].map(function curve(row) {
    return outline.map(function spread(place) {
      return [place[0] + Math.sign(place[0] - options.middle) * options.eaves * row[1], high + 0.1 - row[0] * Math.min(1, options.eaves), place[1] * (1 + options.eaves * row[1] / 3)];
    });
  });
  yard.loft(lip, look);
  yard.prism(wide, high, high + 0.34, DARK, RUST);
}

// The rail along a deck's edge: posts and two bars, with pieces missing.
function addRail(yard, random, from, to, level, across) {
  const count = Math.max(1, Math.round(Math.abs(to - from) / 1.9));
  for (let post = 0; post <= count; post += 1) {
    if (random() < 0.24) {
      continue;
    }
    const along = from + (to - from) * post / count;
    yard.beam([along, level, across], [along + (random() - 0.5) * 0.16, level + 1, across + (random() - 0.5) * 0.14], 0.07, DARK);
    if (post < count && random() < 0.8) {
      const next = from + (to - from) * (post + 1) / count;
      yard.beam([along, level + 0.98, across], [next, level + 0.94 - random() * 0.2, across], 0.06, DARK);
      yard.beam([along, level + 0.52, across], [next, level + 0.5, across], 0.05, DARK);
    }
  }
}

// The hull: low, straight-sided, with a rounded stern and a raked bow.
function addLowHull(yard, stations) {
  const rings = [];
  for (let station = 0; station <= stations; station += 1) {
    const share = station / stations;
    const along = (share - 0.5) * HALF[0] * 2;
    const back = Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, 0.16 - share) / 0.16, 2)));
    const front = 1 - Math.pow(Math.max(0, share - 0.7) / 0.3, 2.2);
    const half = HALF[1] * Math.min(back, front);
    const high = 4.1 + 1.5 * Math.pow(Math.max(0, share - 0.62) / 0.38, 1.6);
    const ring = [];
    for (const [up, out] of [[1, -1], [0.62, -0.97], [0.3, -0.88], [0, -0.7], [0, 0.7], [0.3, 0.88], [0.62, 0.97], [1, 1]]) {
      ring.push([along + 1.7 * up * Math.max(0, share - 0.8) / 0.2, high * up, half * out]);
    }
    rings.push(ring);
  }
  const plates = { kind: KIND.metal, a: 0.72, c: PAINT.brown, tint: [1.16, 1.02, 0.98] };
  yard.loft(rings, plates, { isOpen: true, placeAt(place) {
    return [place[0], place[1]];
  } });
  // The deck and the welts along its edge.
  yard.loft(rings.map(function deck(ring) {
    return [[ring[0][0], ring[0][1] - 0.12, ring[0][2]], [ring[0][0], ring[0][1] + 0.02, 0], [ring[7][0], ring[7][1] - 0.12, ring[7][2]]];
  }), RUST, { isOpen: true });
  for (const [edge, lower] of [[0, 1], [7, 6]]) {
    const side = Math.sign(edge - 3.5);
    for (let station = 0; station < stations; station += 1) {
      const from = rings[station];
      const to = rings[station + 1];
      yard.beam([from[edge][0], from[edge][1], from[edge][2] + side * 0.05], [to[edge][0], to[edge][1], to[edge][2] + side * 0.12], 0.56, DARK, 0.62);
      yard.beam([from[lower][0], from[lower][1], from[lower][2] + side * 0.05], [to[lower][0], to[lower][1], to[lower][2] + side * 0.08], 0.24, DARK, 0.26);
    }
  }
  // Upright straps on the plates.
  for (let strap = 2; strap < stations - 2; strap += 3) {
    for (const [top, foot, side] of [[0, 2, -1], [7, 5, 1]]) {
      const ring = rings[strap];
      yard.beam([ring[top][0], ring[top][1], ring[top][2] + side * 0.06], [ring[foot][0], ring[foot][1], ring[foot][2] + side * 0.06], 0.3, DARK, 0.1);
    }
  }
}

// The funnel: an oval, leaning tube with a torn top, a skirt of plates round its
// foot and the yellow square with its mark on each side.
function addFunnel(yard, random, middle, foot, sides) {
  const rings = [];
  for (const [level, long, wide] of [[0, 3.9, 3], [0.22, 3.35, 2.6], [0.6, 2.8, 2.22], [1.2, 2.42, 1.92], [2.4, 2.05, 1.66], [4.6, 1.9, 1.54], [6.3, 1.86, 1.5]]) {
    const ring = [];
    for (let step = 0; step < sides; step += 1) {
      const angle = step / sides * Math.PI * 2;
      let torn = 0;
      if (level > 6) {
        torn = (random() - 0.62) * 1.7;
      }
      ring.push([middle + Math.cos(angle) * long - level * 0.06, foot + level + torn, Math.sin(angle) * wide]);
    }
    rings.push(ring);
  }
  yard.loft(rings, FUNNEL);
  yard.pipe([middle - 0.1, foot + 1, 0], [middle - 0.4, foot + 5.6, 0], 1.1, 1.1, 8, BLACK, { endCap: true });
  yard.pipe([middle - 1.2, foot + 5.2, 0.4], [middle - 1.4, foot + 8, 0.4], 0.18, 0.16, 6, DARK);
  yard.pipe([middle + 0.4, foot + 5.2, -0.4], [middle + 0.3, foot + 7.5, -0.4], 0.24, 0.22, 6, DARK);
  for (const band of [2.45, 5.4]) {
    const wide = 1.72 - band * 0.026;
    yard.loft([0, 0.24].map(function hoop(lift) {
      const ring = [];
      for (let step = 0; step < sides; step += 1) {
        const angle = step / sides * Math.PI * 2;
        ring.push([middle + Math.cos(angle) * wide * 1.27 - band * 0.06, foot + band + lift, Math.sin(angle) * wide * 1.03]);
      }
      return ring;
    }), DARK);
  }
  for (const side of [-1, 1]) {
    const face = side * 1.72;
    yard.face([[middle - 1.15, foot + 2.9, face], [middle + 0.85, foot + 2.9, face], [middle + 0.75, foot + 4.9, face], [middle - 1.2, foot + 4.9, face]], YELLOW);
    // The mark on it: three bars and an upright.
    for (const bar of [3.2, 3.85, 4.5]) {
      yard.beam([middle - 0.6, foot + bar, face + side * 0.02], [middle + 0.3, foot + bar, face + side * 0.02], 0.2, BLACK, 0.05);
    }
    yard.beam([middle + 0.3 * side, foot + 3.2, face + side * 0.02], [middle + 0.3 * side, foot + 4.5, face + side * 0.02], 0.2, BLACK, 0.05);
  }
}

// Puts down the ship and its tank.
export async function addShip(yard, random, quality, ground, floors, breathe) {
  let turns = 7;
  let stations = 26;
  let sides = 14;
  if (quality === "high") {
    turns = 12;
    stations = 40;
    sides = 24;
  }
  if (quality === "low") {
    turns = 4;
    stations = 12;
    sides = 8;
  }
  const foot = ground.heightAt(SHIP[0], SHIP[1]) - 0.7;
  yard.within([SHIP[0], foot, SHIP[1]], [SHIP[2], 0.02, -0.014], function ship() {
    addLowHull(yard, stations);
    addRail(yard, random, -21, 4, 4.1, 5.5);
    addRail(yard, random, -21, 4, 4.1, -5.5);
    // Three tiers under the funnel, each with a round end to the left (ref 05).
    addTier(yard, roundEnd(-19, 2.6, 4.3, turns), 4.1, 6.9, WALL, { doors: [0.2, 0.5, 0.78], ports: [0.08, 0.35, 0.64, 0.92], sides, middle: -8, eaves: 1.5 });
    addRail(yard, random, -18, 2, 7.1, 5);
    addRail(yard, random, -18, 2, 7.1, -5);
    addTier(yard, roundEnd(-15.4, -2.2, 3.2, turns), 7.1, 9.5, FUNNEL, { doors: [0.24, 0.6], ports: [0.42, 0.84], sides, middle: -8.6, eaves: 1.3 });
    addTier(yard, roundEnd(-12.6, -4.6, 2.5, turns), 9.7, 11.2, FUNNEL, { doors: [], ports: [0.3, 0.7], sides, middle: -8.6, eaves: 0.5 });
    addFunnel(yard, random, -8.4, 11.3, sides);

    // The second house, long and low, and its torn roof of thin sheets.
    addTier(yard, roundEnd(5.4, 20, 3.9, turns), 4.1, 6.7, WALL, { doors: [0.2, 0.62, 0.9], ports: [0.08, 0.4, 0.76], sides, middle: 13, eaves: 0.5 });
    const tin = { kind: KIND.metal, a: 0.56, c: PAINT.cream, tint: [1.1, 1.1, 1.14] };
    for (let sheet = 0; sheet < 15; sheet += 1) {
      if (sheet === 5 || sheet === 11) {
        continue;
      }
      const along = 5.6 + sheet;
      const curl = random() * random() * 1.1;
      yard.loft([[along, 0], [along + 0.96, random() * 0.12]].map(function edge(place) {
        return [[place[0], 6.95 + place[1], 4.6], [place[0], 7.5 + place[1], 2], [place[0], 7.75 + place[1], 0], [place[0], 7.5 + place[1], -2], [place[0], 6.95 + place[1] + curl, -4.6]];
      }), tin, { isOpen: true });
    }
    yard.box([3.2, 2, 3], [20.6, 4.2, 0], RUST);
    yard.box([1.2, 1.4, 1.2], [3.8, 4.2, 2], DARK, 0.3);
    // The tall mast with its cross piece and all its cables.
    yard.pipe([4, 4, 0], [4.2, 20.4, 0], 0.27, 0.14, 7, DARK);
    yard.beam([4.1, 17.6, -2], [4.1, 17.6, 2], 0.14, DARK);
    yard.beam([3, 15.8, 0], [5.4, 15.8, 0], 0.12, DARK);
    yard.beam([4.1, 13, 0], [7.4, 9.4, 0], 0.2, DARK);
    let pieces = 8;
    if (quality === "low") {
      pieces = 4;
    }
    for (const [to, sag] of [[[-9.4, 18, 0], 1.7], [[-9.4, 17.4, 0.6], 2.8], [[23.6, 6.4, 0], 3], [[17.6, 7.4, 2.6], 2.1], [[-18, 7.2, -4.4], 2.6]]) {
      addCable(yard, [4.15, 20, 0], to, sag, pieces, 0.045, BLACK);
    }
    // Deck gear: winches, ventilators, a bent crane post.
    for (const place of [[-22, 0.8], [1.6, -3.4], [22.4, 2.4], [-21, -2]]) {
      yard.pipe([place[0], 4, place[1]], [place[0], 5.3, place[1]], 0.3, 0.3, 7, DARK);
      yard.pipe([place[0], 5.2, place[1]], [place[0] + 0.5, 5.7, place[1]], 0.44, 0.5, 7, RUST, { endCap: true });
    }
    yard.pipe([21.6, 4.6, -2.6], [24.6, 10.6, -2.9], 0.2, 0.14, 6, DARK);
    yard.beam([24.6, 10.5, -2.9], [27.2, 9.2, -3], 0.18, DARK);
  });
  floors.push({ x: SHIP[0], z: SHIP[1], turn: SHIP[2], halfWide: 22, halfDeep: 5, top: foot + 4.2 });
  floors.push({ x: SHIP[0] - 8, z: SHIP[1] + 0.7, turn: SHIP[2], halfWide: 10, halfDeep: 4.6, top: foot + 7.1 });
  floors.push({ x: SHIP[0] - 8.6, z: SHIP[1] + 0.8, turn: SHIP[2], halfWide: 6.6, halfDeep: 3.2, top: foot + 9.7 });
  floors.push({ x: SHIP[0] + 13, z: SHIP[1] - 1.2, turn: SHIP[2], halfWide: 7.4, halfDeep: 3.8, top: foot + 7.7 });
  await breathe();

  // The red tank on the sand, with bands and a round end.
  const height = ground.heightAt(TANK[0], TANK[1]);
  const red = { kind: KIND.metal, a: 0.3, c: PAINT.red, tint: [1.5, 1.15, 1.05] };
  yard.within([TANK[0], height + 0.75, TANK[1]], [0.42, 0, 0.05], function tank() {
    const rings = [[-1.95, 0.3], [-1.75, 0.76], [-1.4, 0.95], [-0.5, 0.96], [0.5, 0.96], [1.4, 0.95], [1.75, 0.76], [1.95, 0.3]].map(function hoop(row) {
      const ring = [];
      for (let step = 0; step < sides; step += 1) {
        const angle = step / sides * Math.PI * 2;
        ring.push([row[0], Math.cos(angle) * row[1], Math.sin(angle) * row[1]]);
      }
      return ring;
    });
    yard.loft(rings, red, { startCap: true, endCap: true });
    for (const band of [-1.1, 1.1]) {
      yard.pipe([band - 0.07, 0, 0], [band + 0.07, 0, 0], 1.01, 1.01, sides, DARK);
    }
    yard.pipe([0.2, 0.9, 0], [0.2, 1.2, 0], 0.22, 0.22, 7, DARK, { endCap: true });
  });
}

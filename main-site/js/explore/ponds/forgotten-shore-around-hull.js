// Explore: the smaller wrecks of the Forgotten Shore (see
// forgotten-shore-around.js): the beached hull with its anchor, the barge, the
// two halves of the bow-up ship, and the tug by the pool.

import { KIND, PAINT } from "./forgotten-shore-around-look.js";
import { smoothStep } from "../../fishing/scene-terrain.js";

const DARK = { kind: KIND.metal, a: 0.9, c: PAINT.brown, tint: [0.42, 0.38, 0.38] };
const RUST = { kind: KIND.metal, a: 0.95, c: PAINT.none, tint: [0.95, 0.86, 0.8] };
const ORANGE = { kind: KIND.metal, a: 0.95, c: PAINT.yellow, tint: [1.45, 1.05, 0.72] };
const BLACK = { kind: KIND.metal, a: 0.7, c: PAINT.brown, tint: [0.16, 0.14, 0.14] };

// Where the wrecks lie: [x, y above the ground, z, turn, tilt along x, tilt along
// z, half length, half width].
export const HULLS = {
  beached: [23.6, -0.7, -48.4, -1.08, 0.05, 0.012, 16, 5.6],
  barge: [38, -0.8, -101, -0.55, -0.03, 0.04, 12, 4],
  cabin: [60, -0.7, -120, 0.35, 0.05, 0.3, 4.4, 4],
  bow: [79, -2.6, -127.5, 0.1, -0.12, 0.2, 13, 4.6],
  tug: [86, -0.7, -61, 2.5, 0.06, -0.04, 9, 3.6],
};

// Whether a place is on one of the wrecks, or within `room` metres of it.
export function isOnHull(pointX, pointZ, room) {
  return Object.values(HULLS).some(function covers(hull) {
    const offX = pointX - hull[0];
    const offZ = pointZ - hull[2];
    const along = offX * Math.cos(hull[3]) - offZ * Math.sin(hull[3]);
    const across = offX * Math.sin(hull[3]) + offZ * Math.cos(hull[3]);
    return Math.abs(along) < hull[6] + room && Math.abs(across) < hull[7] + room;
  });
}

/* ------------------------------------------------------------------ */
/* A hull                                                               */
/* ------------------------------------------------------------------ */

// The shape of a hull in its own frame: the bow is at +x, the keel at y = 0.
// `form`: { long, beam, high, rise (how much the rail climbs to the bow), rake,
// stern (0 to 1, how wide it is at the back) }. Returns railAt(share) and
// sideAt(share, up, side), where share runs from 0 (stern) to 1 (bow).
function shapeOf(form) {
  function widthAt(share) {
    const back = form.stern + (1 - form.stern) * smoothStep(-0.05, 0.36, share);
    const front = 1 - Math.pow(Math.max(0, (share - 0.5) / 0.5), 2.6);
    return form.beam / 2 * back * Math.max(0, front);
  }
  function railHeight(share) {
    return form.high + form.rise * Math.pow(Math.max(0, (share - 0.3) / 0.7), 1.8) + 0.4 * Math.pow(Math.max(0, 0.3 - share) / 0.3, 2);
  }
  function sideAt(share, up, side) {
    // Full below amidships, sharp at the bow.
    const sharp = 0.24 + 0.9 * smoothStep(0.55, 1, share) + 0.2 * smoothStep(0.25, 0, share);
    const wide = widthAt(share) * Math.pow(Math.max(0, up), sharp);
    const lean = form.rake * up * smoothStep(0.72, 1, share) + 0.5 * form.rake * (1 - up) * smoothStep(0.25, 0, share);
    return [(share - 0.5) * form.long + lean, up * railHeight(share), side * wide];
  }
  return { sideAt, railHeight, widthAt };
}

// Lays the skin of a hull. `options`: { stations, steps, look, holes(share, up,
// side) (true where the skin is gone), ribs (how many frames show inside) }.
function addSkin(yard, form, options) {
  const { stations, steps, look } = options;
  const shape = shapeOf(form);
  const rings = [];
  for (let station = 0; station <= stations; station += 1) {
    // Closer together towards the bow, where it bends.
    const share = Math.pow(station / stations, 0.86);
    const ring = [];
    for (let step = -steps; step <= steps; step += 1) {
      ring.push(shape.sideAt(share, Math.pow(Math.abs(step) / steps, 1.25), Math.sign(step)));
    }
    rings.push(ring);
  }
  function skips(ring, step) {
    if (options.holes === undefined) {
      return false;
    }
    let up = Math.abs(step + 0.5 - steps) / steps;
    let side = 1;
    if (step < steps) {
      side = -1;
    }
    up = Math.pow(up, 1.25);
    return options.holes(Math.pow((ring + 0.5) / stations, 0.86), up, side);
  }
  yard.loft(rings, look, { isOpen: true, skips, placeAt(place) {
    return [place[0], place[1]];
  } });
  // The flat back.
  yard.loft([rings[0], rings[0].map(function middle(place) {
    return [place[0] - 0.02, place[1], place[2] * 0.02];
  })], look, { isOpen: true, placeAt(place) {
    return [place[2], place[1]];
  } });
  for (let rib = 1; rib < options.ribs; rib += 1) {
    const share = rib / options.ribs * 0.94;
    for (const side of [-1, 1]) {
      let last = null;
      for (const up of [0.06, 0.4, 0.98]) {
        const place = shape.sideAt(share, up, side);
        place[2] -= side * 0.18;
        if (last !== null) {
          yard.beam(last, place, 0.16, DARK, 0.34);
        }
        last = place;
      }
    }
    if (rib % 3 === 1) {
      const left = shape.sideAt(share, 0.93, -1);
      const right = shape.sideAt(share, 0.93, 1);
      yard.beam(left, right, 0.24, DARK, 0.3);
    }
  }
  return shape;
}

// A strip along the rail, `high` metres tall: a bulwark. `gone(share, side)` says
// where it is broken away.
function addBulwark(yard, shape, stations, high, look, gone, from = 0, lift = 0) {
  for (const side of [-1, 1]) {
    const low = [];
    const top = [];
    const shares = [];
    for (let station = 0; station <= stations; station += 1) {
      const share = from + (1 - from) * station / stations;
      const place = shape.sideAt(share, 1, side);
      shares.push(share);
      low.push([place[0], place[1] + lift, place[2] + side * 0.05]);
      top.push([place[0] + 0.05 * high, place[1] + lift + high, place[2] + side * 0.12 * high]);
    }
    yard.loft([low, top], look, { isOpen: true, skips(ring, step) {
      return gone((shares[step] + shares[step + 1]) / 2, side);
    }, placeAt(place) {
      return [place[0], place[1]];
    } });
    // Its thick upper edge, and the welt it stands on.
    for (let station = 0; station < stations; station += 1) {
      if (!gone((shares[station] + shares[station + 1]) / 2, side)) {
        yard.beam(top[station], top[station + 1], 0.24, DARK, 0.14);
      }
      yard.beam(low[station], low[station + 1], 0.26, DARK, 0.2);
    }
  }
}

// A round port: a dark hole in a thick ring, on a side that faces `out` (+-1, z).
function addPort(yard, place, radius, out, sides) {
  yard.pipe([place[0], place[1], place[2] - out * 0.2], [place[0], place[1], place[2] + out * 0.14], radius * 1.3, radius * 1.22, sides, DARK);
  yard.pipe([place[0], place[1], place[2] + out * 0.02], [place[0], place[1], place[2] + out * 0.1], radius, radius, sides, BLACK, { endCap: true });
}

// A rope or cable that hangs between two places.
export function addCable(yard, from, to, sag, pieces, thick, look) {
  let last = from;
  for (let piece = 1; piece <= pieces; piece += 1) {
    const share = piece / pieces;
    const next = [0, 1, 2].map(function mix(axis) {
      return from[axis] + (to[axis] - from[axis]) * share;
    });
    next[1] -= sag * 4 * share * (1 - share);
    yard.pipe(last, next, thick, thick, 3, look);
    last = next;
  }
}

// A chain of fat links down through a list of places.
function addChain(yard, places, look, size) {
  for (let link = 0; link < places.length - 1; link += 1) {
    const from = places[link];
    const to = places[link + 1];
    // Every other link lies on its side.
    let across = [size * 0.42, 0];
    if (link % 2 === 1) {
      across = [0, size * 0.42];
    }
    for (const side of [-1, 1]) {
      yard.beam([from[0] + across[0] * side, from[1] + size * 0.12, from[2] + across[1] * side], [to[0] + across[0] * side, to[1] - size * 0.12, to[2] + across[1] * side], size * 0.26, look);
    }
    yard.beam([from[0] - across[0] * 1.2, from[1], from[2] - across[1] * 1.2], [from[0] + across[0] * 1.2, from[1], from[2] + across[1] * 1.2], size * 0.26, look);
  }
}

/* ------------------------------------------------------------------ */
/* The beached hull                                                     */
/* ------------------------------------------------------------------ */

// The great one with the rust runs, the round port and the anchor (ref 01, 13).
function addBeached(yard, random, quality) {
  const isLow = quality === "low";
  let stations = 26;
  let steps = 7;
  let sides = 14;
  if (quality === "high") {
    stations = 40;
    steps = 10;
    sides = 22;
  }
  if (isLow) {
    stations = 12;
    steps = 4;
    sides = 8;
  }
  const form = { long: 28.5, beam: 9.6, high: 7.6, rise: 1.15, rake: 2.6, stern: 0.72 };
  const hull = { kind: KIND.metal, a: 0.36, c: PAINT.blue, tint: [1.5, 1.44, 1.42] };
  // The side nobody sees from the beach has rotted through in places.
  const shape = addSkin(yard, form, { stations, steps, look: hull, ribs: 13, holes(share, up, side) {
    return side < 0 && ((share > 0.2 && share < 0.31 && up > 0.3 && up < 0.78) || (share > 0.52 && share < 0.6 && up > 0.24 && up < 0.6));
  } });
  const bulwark = { kind: KIND.metal, a: 0.9, c: PAINT.brown, tint: [0.92, 0.78, 0.74] };
  addBulwark(yard, shape, stations, 1.5, bulwark, function gone(share, side) {
    // One clean slot by the bow, short holes further back, and more of it gone
    // on the other side.
    return (share > 0.58 && share < 0.66 && side > 0) || (share > 0.42 && share < 0.46 && side > 0) || (share > 0.26 && share < 0.33 && side > 0) || (side < 0 && share > 0.1 && share < 0.36);
  }, 0.1);
  // The slot has a lip above it still.
  const slotFrom = shape.sideAt(0.57, 1, 1);
  const slotTo = shape.sideAt(0.67, 1, 1);
  yard.beam([slotFrom[0], slotFrom[1] + 1.38, slotFrom[2] + 0.16], [slotTo[0], slotTo[1] + 1.38, slotTo[2] + 0.16], 0.18, DARK, 0.34);
  yard.beam([slotFrom[0], slotFrom[1] + 0.28, slotFrom[2] + 0.08], [slotTo[0], slotTo[1] + 0.28, slotTo[2] + 0.08], 0.14, bulwark, 0.6);

  // The heavy stem, and a second welt under the rail.
  let last = null;
  for (let step = 0; step <= 6; step += 1) {
    const place = shape.sideAt(1, Math.max(0.03, step / 6), 1);
    if (last !== null) {
      yard.beam(last, place, 0.62, DARK, 0.5);
    }
    last = place;
  }
  yard.beam(last, [last[0] + 0.25, last[1] + 1.7, 0], 0.5, DARK, 0.44);
  for (const side of [-1, 1]) {
    for (let step = 0; step < 12; step += 1) {
      const from = shape.sideAt(0.08 + step * 0.075, 0.86, side);
      const to = shape.sideAt(0.155 + step * 0.075, 0.86, side);
      yard.beam([from[0], from[1], from[2] + side * 0.06], [to[0], to[1], to[2] + side * 0.06], 0.16, DARK, 0.12);
    }
  }
  // The one round port, and the hole the anchor hangs from.
  const port = shape.sideAt(0.27, 0.63, 1);
  addPort(yard, port, 0.42, 1, sides);
  const hawse = shape.sideAt(0.885, 0.7, 1);
  yard.within(hawse, [0.5, -0.2, 0], function hole() {
    addPort(yard, [0, 0, 0], 0.62, 1, sides);
  });
  const chain = [];
  const links = 9;
  for (let link = 0; link <= links; link += 1) {
    const share = link / links;
    chain.push([hawse[0] + 0.3 - share * 0.3, hawse[1] - share * (hawse[1] - 3.2), hawse[2] + 0.4 + 0.5 * share]);
  }
  addChain(yard, chain, ORANGE, 0.8);
  // The great anchor hangs at it, its flukes in the sand.
  yard.within([hawse[0] + 0.05, 1, hawse[2] + 0.95], [0.12, 0.05, 0.12], function anchor() {
    yard.beam([0, -0.4, 0], [0, 2.7, 0], 0.4, ORANGE, 0.34);
    yard.beam([-1.5, 0.35, 0], [0, -0.5, 0], 0.44, ORANGE, 0.4);
    yard.beam([1.5, 0.35, 0], [0, -0.5, 0], 0.44, ORANGE, 0.4);
    yard.beam([0, 2.3, -1.1], [0, 2.3, 1.1], 0.24, ORANGE);
    for (const side of [-1, 1]) {
      yard.face([[side * 1.5, 0.3, -0.5], [side * 1.5, 0.3, 0.5], [side * 1.75, 1.2, 0]], ORANGE);
    }
  });

  // The open cabin of orange plates over the stern, leaning back.
  yard.within([-9.4, 7.5, -0.2], [0.06, 0.05, 0.16], function cabin() {
    const plate = { kind: KIND.metal, a: 0.95, c: PAINT.none, tint: [1.45, 0.98, 0.72] };
    for (const side of [-1, 1]) {
      yard.face([[-2.4, 0, side * 2.6], [1.1, 0, side * 2.6], [0.7, 3, side * 2.4], [-2.1, 2.6, side * 2.4]], plate);
      yard.beam([1.8, 0, side * 2.5], [1.6, 3.1, side * 2.3], 0.18, RUST);
      yard.beam([1.8, 1.4, side * 2.5], [0.9, 1.3, side * 2.5], 0.14, RUST);
    }
    yard.face([[-2.4, 0, -2.6], [-2.4, 0, 2.6], [-2.1, 2.6, 2.4], [-2.1, 2.6, -2.4]], plate);
    yard.box([4.6, 0.16, 5.6], [-0.1, 2.9, 0], RUST, 0, 0.02, 0.08);
    yard.box([1.9, 0.12, 4.9], [2.6, 2.4, 0.2], plate, 0, 0, -0.5);
  });
  for (const place of [[-12.4, 2.9], [-12.9, -2.6], [-6.4, 3.8], [-4.6, 4]]) {
    yard.pipe([place[0], 7.2, place[1]], [place[0] - 0.4, 10.4 + random() * 0.8, place[1]], 0.13, 0.1, 5, DARK);
    yard.beam([place[0] - 0.4, 10.3, place[1]], [place[0] - 1, 10.6, place[1] * 1.1], 0.14, DARK);
  }
  // What is left of the deck: a strip fore and aft, and sand between.
  yard.loft([0, 0.2, 0.36].map(function strip(share) {
    const place = shape.sideAt(share, 0.9, 1);
    return [[place[0], place[1], -place[2]], [place[0], place[1] + 0.16, 0], [place[0], place[1], place[2]]];
  }), RUST, { isOpen: true });
  yard.loft([0.74, 0.86, 0.985].map(function strip(share) {
    const place = shape.sideAt(share, 0.92, 1);
    return [[place[0], place[1], -place[2]], [place[0], place[1] + 0.14, 0], [place[0], place[1], place[2]]];
  }), RUST, { isOpen: true });
  // The hold is half full of blown sand.
  yard.loft([0.02, 0.2, 0.4, 0.6, 0.8, 0.95].map(function heap(share, index) {
    const up = 0.3 + 0.1 * Math.sin(index * 1.7);
    const place = shape.sideAt(share, up, 1);
    return [[place[0], place[1], -place[2]], [place[0], place[1] + 0.5, -place[2] * 0.4], [place[0], place[1] + 0.35, place[2] * 0.4], [place[0], place[1] - 0.1, place[2]]];
  }), { kind: KIND.ground, a: 0.1, b: 0 }, { isOpen: true });

  // The mast amidships and the drooping cables.
  yard.pipe([2.4, 1, 0], [2.7, 14.6, 0.1], 0.24, 0.13, 7, DARK);
  yard.beam([1.7, 12.6, 0.1], [3.8, 12.5, 0.1], 0.13, DARK);
  yard.beam([2.6, 11, 0.1], [3.4, 12.5, 0.1], 0.1, DARK);
  let pieces = 9;
  if (isLow) {
    pieces = 4;
  }
  addCable(yard, [2.7, 14.4, 0.1], [-13.6, 9.2, 1.8], 2.4, pieces, 0.045, BLACK);
  addCable(yard, [2.7, 14.2, 0.1], [-10.2, 10.2, -1.8], 2, pieces, 0.045, BLACK);
  addCable(yard, [2.7, 14.3, 0.1], [17, 10.6, 0], 2.1, pieces, 0.045, BLACK);
  // The post at the bow.
  yard.pipe([15.4, 8.6, 0], [15.9, 12.2, 0], 0.11, 0.08, 5, DARK);
}

// White slats that stand beside it on the side of the land (03).
function addSlats(yard, random, ground) {
  const white = { kind: KIND.concrete, a: 0.5, tint: [1.5, 1.5, 1.46] };
  for (let slat = 0; slat < 22; slat += 1) {
    const pointX = 34.5 + slat * 0.52;
    const pointZ = -66 + slat * 0.27;
    const height = ground.heightAt(pointX, pointZ);
    if (slat % 7 !== 4) {
      yard.box([0.3, 1.5 + random() * 0.5, 0.08], [pointX, height - 0.2, pointZ], white, 0.48, (random() - 0.5) * 0.1, (random() - 0.5) * 0.12);
    }
  }
  yard.beam([34.3, ground.heightAt(34.3, -66) + 0.9, -65.9], [45.6, ground.heightAt(45.6, -60.4) + 0.9, -60.1], 0.08, DARK, 0.16);
}

/* ------------------------------------------------------------------ */
/* The others                                                           */
/* ------------------------------------------------------------------ */

// The long low barge with a grated, dirty white deck (03, by the funnel ship).
function addBarge(yard, random, quality) {
  let stations = 14;
  if (quality === "low") {
    stations = 7;
  }
  const form = { long: 23, beam: 6.6, high: 2.5, rise: 0.8, rake: 1.2, stern: 0.55 };
  const shape = addSkin(yard, form, { stations, steps: 4, look: { kind: KIND.metal, a: 0.6, c: PAINT.brown, tint: [0.9, 0.9, 0.95] }, ribs: 0 });
  addBulwark(yard, shape, stations, 0.5, DARK, function gone(share, side) {
    return side > 0 && share > 0.4 && share < 0.56;
  });
  // Rows of hatches with ribs of white paint left between them.
  for (let row = 0; row < 12; row += 1) {
    const share = 0.07 + row * 0.073;
    const place = shape.sideAt(share, 0.94, 1);
    const wide = place[2] * 0.8;
    yard.box([1.25, 0.14, wide * 2], [place[0], place[1], 0], { kind: KIND.metal, a: 0.36 + random() * 0.3, c: PAINT.cream, tint: [1.4, 1.42, 1.5] }, 0, (random() - 0.5) * 0.06, (random() - 0.5) * 0.08);
    yard.beam([place[0] + 0.78, place[1] + 0.12, -place[2]], [place[0] + 0.78, place[1] + 0.12, place[2]], 0.2, DARK, 0.3);
  }
}

// The ship that lies bow up, and its cabin on its side before it (new 08, 12).
function addBowShip(yard, random, quality) {
  let stations = 18;
  if (quality === "low") {
    stations = 8;
  }
  const form = { long: 24, beam: 7.6, high: 6.2, rise: 1.7, rake: 3, stern: 0.7 };
  const shape = addSkin(yard, form, { stations, steps: 6, look: { kind: KIND.metal, a: 0.62, c: PAINT.brown, tint: [1.1, 1.05, 1.1] }, ribs: 9, holes(share, up, side) {
    return side > 0 && share > 0.56 && share < 0.66 && up > 0.24 && up < 0.62;
  } });
  addBulwark(yard, shape, stations, 1.3, { kind: KIND.metal, a: 0.4, c: PAINT.cream, tint: [0.75, 0.95, 0.85] }, function gone(share) {
    return share > 0.2 && share < 0.3;
  }, 0.12);
  let last = null;
  for (let step = 0; step <= 5; step += 1) {
    const place = shape.sideAt(1, Math.max(0.03, step / 5), 1);
    if (last !== null) {
      yard.beam(last, place, 0.44, DARK, 0.4);
    }
    last = place;
  }
  yard.loft([0.05, 0.3, 0.6, 0.85, 0.98].map(function deck(share) {
    const place = shape.sideAt(share, 0.93, 1);
    return [[place[0], place[1], -place[2]], [place[0], place[1] + 0.12, 0], [place[0], place[1], place[2]]];
  }), RUST, { isOpen: true });
  // The mast is a lattice of angle iron that has come down with the ship.
  addLatticeMast(yard, [-1.6, 5.9, 0], [-5.4, 16.5, 0.6], 0.9);
  yard.pipe([-5.4, 16.4, 0.6], [-5.9, 19, 0.6], 0.09, 0.06, 4, DARK);
  addCable(yard, [-5.2, 16, 0.6], [11, 8.4, 0], 1.6, 6, 0.04, BLACK);
}

// A thin mast of four rails with crossed bars between them.
function addLatticeMast(yard, from, to, wide) {
  const look = { kind: KIND.lattice, a: wide / 25.5, b: 0.9, c: 0.4, tint: [0.7, 0.62, 0.6] };
  const long = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  const half = wide / 2;
  const corners = [[-half, -half], [half, -half], [half, half], [-half, half]];
  corners.forEach(function side(corner, index) {
    const next = corners[(index + 1) % 4];
    yard.face([[from[0] + corner[0], from[1], from[2] + corner[1]], [from[0] + next[0], from[1], from[2] + next[1]], [to[0] + next[0] * 0.6, to[1], to[2] + next[1] * 0.6], [to[0] + corner[0] * 0.6, to[1], to[2] + corner[1] * 0.6]], look, [[0, 0], [wide, 0], [wide, long], [0, long]]);
  });
}

// A deckhouse of plates with square windows: real holes in thick frames, with a
// floor and a roof. `size` is [long, high, wide].
export function addCabin(yard, size, look, windows) {
  const [long, high, wide] = size;
  const sill = high * 0.42;
  const head = high * 0.84;
  function wall(from, to, count) {
    const reach = Math.hypot(to[0] - from[0], to[1] - from[1]);
    function at(along, level) {
      const share = along / reach;
      return [from[0] + (to[0] - from[0]) * share, level, from[1] + (to[1] - from[1]) * share];
    }
    function pane(left, right, low, top) {
      yard.face([at(left, low), at(right, low), at(right, top), at(left, top)], look, [[left, low], [right, low], [right, top], [left, top]]);
    }
    pane(0, reach, 0, sill);
    pane(0, reach, head, high);
    const post = 0.5;
    const gap = (reach - post * (count + 1)) / count;
    for (let index = 0; index <= count; index += 1) {
      pane(index * (gap + post), index * (gap + post) + post, sill, head);
    }
    for (let index = 0; index < count; index += 1) {
      const left = index * (gap + post) + post;
      yard.beam(at(left, sill), at(left + gap, sill), 0.16, DARK, 0.1);
      yard.beam(at(left, head), at(left + gap, head), 0.16, DARK, 0.1);
      yard.beam(at(left, sill), at(left, head), 0.14, DARK, 0.1);
      yard.beam(at(left + gap, sill), at(left + gap, head), 0.14, DARK, 0.1);
    }
  }
  const x = long / 2;
  const z = wide / 2;
  wall([-x, z], [x, z], windows[0]);
  wall([x, z], [x, -z], windows[1]);
  wall([x, -z], [-x, -z], windows[0]);
  wall([-x, -z], [-x, z], windows[1]);
  yard.box([long + 0.7, 0.18, wide + 0.7], [0, high, 0], look);
  yard.box([long, 0.12, wide], [0, 0.02, 0], RUST);
}

// The tug with its red wheelhouse by the pool under the cliffs (ref 06, 10).
function addTug(yard, random, quality) {
  let stations = 14;
  if (quality === "low") {
    stations = 7;
  }
  const form = { long: 17, beam: 6.2, high: 3.8, rise: 1.7, rake: 1.6, stern: 0.8 };
  const shape = addSkin(yard, form, { stations, steps: 5, look: { kind: KIND.metal, a: 0.44, c: PAINT.cream, tint: [0.8, 0.74, 0.7] }, ribs: 0 });
  addBulwark(yard, shape, stations, 0.9, { kind: KIND.metal, a: 0.6, c: PAINT.brown, tint: [1.2, 1.1, 1.1] }, function gone(share, side) {
    return side > 0 && share > 0.36 && share < 0.48;
  });
  yard.loft([0.01, 0.3, 0.6, 0.85, 0.98].map(function deck(share) {
    const place = shape.sideAt(share, 0.92, 1);
    return [[place[0], place[1], -place[2]], [place[0], place[1] + 0.1, 0], [place[0], place[1], place[2]]];
  }), RUST, { isOpen: true });
  const red = { kind: KIND.metal, a: 0.52, c: PAINT.red, tint: [1.2, 1.05, 1] };
  yard.within([-2.6, 3.5, 0], [0, 0, 0], function house() {
    yard.box([7, 0.9, 4.4], [0, 0, 0], red);
    yard.within([0.3, 0.9, 0], [0, 0, 0], function wheel() {
      addCabin(yard, [4.8, 2.9, 3.8], red, [3, 2]);
    });
    yard.pipe([-1.8, 3.8, 0.4], [-2, 6.3, 0.4], 0.5, 0.46, 10, { kind: KIND.metal, a: 0.7, c: PAINT.brown, tint: [1, 0.9, 0.9] });
    yard.pipe([1.6, 3.9, -0.9], [1.5, 7.8, -0.9], 0.08, 0.05, 4, DARK);
  });
  addLatticeMast(yard, [4.6, 4, 0], [4.9, 11.4, 0.1], 0.7);
  addCable(yard, [4.9, 11.2, 0.1], [-4.4, 9.6, 0.4], 1, 5, 0.035, BLACK);
  addCable(yard, [4.9, 11.2, 0.1], [9.4, 6.4, 0], 0.7, 4, 0.035, BLACK);
}

// A small open boat, half under the sand.
function addBoat(yard, long) {
  addSkin(yard, { long, beam: long * 0.36, high: long * 0.17, rise: long * 0.06, rake: long * 0.1, stern: 0.6 }, { stations: 8, steps: 3, look: { kind: KIND.metal, a: 0.6, c: PAINT.brown, tint: [1.1, 1.1, 1.1] }, ribs: 6 });
}

// Puts down all of them.
export async function addHulls(yard, random, quality, ground, floors, breathe) {
  function lay(hull, draw) {
    yard.within([hull[0], ground.heightAt(hull[0], hull[2]) + hull[1], hull[2]], [hull[3], hull[4], hull[5]], draw);
  }
  lay(HULLS.beached, function draw() {
    addBeached(yard, random, quality);
  });
  const beached = HULLS.beached;
  floors.push({ x: beached[0], z: beached[2], turn: beached[3], halfWide: 12, halfDeep: 3.9, top: ground.heightAt(beached[0], beached[2]) + beached[1] + 7.3 });
  addSlats(yard, random, ground);
  await breathe();
  lay(HULLS.barge, function draw() {
    addBarge(yard, random, quality);
  });
  const barge = HULLS.barge;
  floors.push({ x: barge[0], z: barge[2], turn: barge[3], halfWide: 10, halfDeep: 2.7, top: ground.heightAt(barge[0], barge[2]) + barge[1] + 2.6 });
  lay(HULLS.bow, function draw() {
    addBowShip(yard, random, quality);
  });
  lay(HULLS.cabin, function draw() {
    addCabin(yard, [7.4, 4, 5.4], { kind: KIND.metal, a: 0.5, c: PAINT.red, tint: [0.9, 0.86, 0.86] }, [3, 2]);
    yard.pipe([2, 4, 1], [2.6, 7.4, 1.4], 0.1, 0.06, 5, DARK);
  });
  await breathe();
  lay(HULLS.tug, function draw() {
    addTug(yard, random, quality);
  });
  const tug = HULLS.tug;
  floors.push({ x: tug[0], z: tug[2], turn: tug[3], halfWide: 7, halfDeep: 2.6, top: ground.heightAt(tug[0], tug[2]) + tug[1] + 3.7 });
  for (const boat of [[50, -134, 0.9, 7], [46, -80, 2.2, 5], [104, -100, -0.6, 6]]) {
    yard.within([boat[0], ground.heightAt(boat[0], boat[1]) - 0.35, boat[1]], [boat[2], 0.16, 0.05], function draw() {
      addBoat(yard, boat[3]);
    });
  }
  await breathe();
}

// Explore: the wrecked airliners of the Mothyards (see mothyards-around.js):
// hulls that can be flown through, with ribs, stringers and hanging cables
// inside, wings that lie as ramps, holed fins and fallen engines.
//
// A plane's own frame: the hull runs along z, nose at 0 and tail at LONG.

import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";
import { KIND } from "./mothyards-around-look.js";

const SEED = 311;
// The hull's radius and the plane's length, in metres.
const ROUND = 2.6;
const LONG = 44;
const PAINT = { kind: KIND.metal, a: 0.36, c: 1, tint: [1.5, 1.34, 1.24] };
const RUST = { kind: KIND.metal, a: 0.52, tint: [1.42, 1.18, 1.06] };
const INSIDE = { kind: KIND.metal, a: 0.55, tint: [0.42, 0.42, 0.4] };
const SOOT = { kind: KIND.metal, a: 0.9, tint: [0.2, 0.18, 0.17] };
const LAMP = { kind: KIND.lamp, tint: [1.2, 0.92, 0.55] };

// The hull's middle and radius `along` metres from the nose: [height, radius].
function hullAt(along) {
  if (along < 6) {
    const share = Math.max(0, along / 6);
    const radius = ROUND * Math.max(0.06, Math.sqrt(1 - (1 - share) * (1 - share)));
    return [-(ROUND - radius) * 0.35, radius];
  }
  if (along > LONG - 15) {
    const share = (along - LONG + 15) / 15;
    const radius = ROUND * (1 - 0.82 * share * share);
    return [(ROUND - radius) * 0.78, radius];
  }
  return [0, ROUND];
}

// How fine a hull is, by quality.
function detailFor(quality) {
  if (quality === "low") {
    return { sides: 8, stride: 8, ribs: 0, wing: 1 };
  }
  if (quality === "medium") {
    return { sides: 13, stride: 3.6, ribs: 3.6, wing: 2 };
  }
  return { sides: 20, stride: 2, ribs: 2, wing: 6 };
}

// One piece of hull from `from` to `to` metres. `hull`: { from, to, isTornStart,
// isTornEnd, doors: [[along, side (-1 or 1)], ...], look }.
function addHull(yard, random, detail, hull) {
  const seed = random() * 50;
  // Rings along the hull; close together where the nose rounds off.
  const alongs = [];
  if (hull.from < 1) {
    alongs.push(0, 0.35, 1.2, 2.6, 4.2);
  }
  const start = Math.max(hull.from, 6 * Number(hull.from < 1));
  const stretch = Math.max(1, Math.round((hull.to - start) / detail.stride));
  for (let ring = 0; ring <= stretch; ring += 1) {
    alongs.push(start + (hull.to - start) * ring / stretch);
  }
  const count = alongs.length - 1;
  const outer = [];
  const inner = [];
  for (let ring = 0; ring <= count; ring += 1) {
    const along = alongs[ring];
    const [height, radius] = hullAt(along);
    const skin = [];
    const lining = [];
    for (let side = 0; side < detail.sides; side += 1) {
      const angle = (side / detail.sides) * Math.PI * 2;
      const dent = 1 - 0.07 * smoothStep(0.55, 0.85, fractalNoise(side * 0.5 + seed, along * 0.23 + seed, SEED, 2));
      let end = along;
      const isTorn = (ring === 0 && hull.isTornStart) || (ring === count && hull.isTornEnd);
      if (isTorn) {
        end += (fractalNoise(side * 1.3 + seed, 4, SEED + 2, 2) - 0.5) * 3.4;
      }
      // The first corner is at the foot, so that the picture's middle is on top.
      const across = -Math.sin(angle);
      const up = -Math.cos(angle);
      skin.push([across * radius * dent, height + up * radius * dent, end]);
      lining.push([across * radius * dent * 0.955, height + up * radius * dent * 0.955, end]);
    }
    outer.push(skin);
    inner.push(lining);
  }
  // Doors, and plates that have fallen out of the skin.
  const holes = new Set();
  function open(ring, side) {
    holes.add(ring + ":" + ((side + detail.sides) % detail.sides));
  }
  for (const door of hull.doors) {
    let ring = 0;
    while (ring < count - 1 && alongs[ring + 1] <= door[0]) {
      ring += 1;
    }
    let side = Math.round(detail.sides * 0.27);
    if (door[1] > 0) {
      side = detail.sides - side - 1;
    }
    open(ring, side);
    open(ring, side + 1);
  }
  const lost = Math.round((hull.to - hull.from) * 0.16);
  for (let index = 0; index < lost && detail.ribs > 0; index += 1) {
    open(2 + Math.floor(random() * (count - 2)), Math.floor(random() * detail.sides));
  }
  function skips(ring, step) {
    return holes.has(ring + ":" + step);
  }
  yard.loft(outer, hull.look, { skips, startCap: hull.from <= 0.01, endCap: hull.to >= LONG - 0.01 });
  if (!hull.isTornStart && !hull.isTornEnd && hull.doors.length === 0) {
    return;
  }
  yard.loft(inner, INSIDE, { skips });
  // The thickness of the skin round every hole.
  for (const hole of holes) {
    const [ring, step] = hole.split(":").map(Number);
    if (ring < 0 || ring >= count) {
      continue;
    }
    const next = (step + 1) % detail.sides;
    for (const edge of [[ring, step, ring, next], [ring + 1, step, ring + 1, next], [ring, step, ring + 1, step], [ring, next, ring + 1, next]]) {
      yard.face([outer[edge[0]][edge[1]], outer[edge[2]][edge[3]], inner[edge[2]][edge[3]], inner[edge[0]][edge[1]]], SOOT);
    }
  }
  if (detail.ribs === 0) {
    return;
  }
  // Ribs every few metres, long stringers, a lamp or two and torn cables.
  for (let along = Math.max(7, hull.from + 1.5); along < hull.to - 1; along += detail.ribs) {
    const [height, radius] = hullAt(along);
    if (radius < 1.2) {
      continue;
    }
    const rings = [];
    for (const row of [[0.95, 0], [0.87, 0.08], [0.95, 0.16]]) {
      const ring = [];
      for (let side = 0; side < detail.sides; side += 1) {
        const angle = (side / detail.sides) * Math.PI * 2;
        ring.push([-Math.sin(angle) * radius * row[0], height - Math.cos(angle) * radius * row[0], along + row[1]]);
      }
      rings.push(ring);
    }
    yard.loft(rings, { kind: KIND.metal, a: 0.4, tint: [0.62, 0.6, 0.56] });
  }
  for (const angle of [0.9, 1.5, 2.2, 2.8, -0.9, -1.6, -2.3]) {
    const near = Math.max(hull.from + 0.6, 6);
    const end = Math.min(hull.to - 0.6, LONG - 12);
    if (end - near > 3) {
      yard.beam([Math.sin(angle) * ROUND * 0.92, -Math.cos(angle) * ROUND * 0.92, near], [Math.sin(angle) * ROUND * 0.92, -Math.cos(angle) * ROUND * 0.92, end], 0.09, INSIDE);
    }
  }
  const middle = (hull.from + hull.to) / 2;
  yard.box([0.16, 0.08, 1.5], [0.7, hullAt(middle)[0] + ROUND * 0.83, middle], LAMP);
  for (let cable = 0; cable < 4; cable += 1) {
    let place = [(random() - 0.5) * 2.4, ROUND * 0.86, hull.from + 1 + random() * (hull.to - hull.from - 2)];
    for (let part = 0; part < 3; part += 1) {
      const next = [place[0] + (random() - 0.5) * 0.7, place[1] - 0.4 - random() * 0.5, place[2] + (random() - 0.5) * 1.1];
      yard.beam(place, next, 0.045, SOOT);
      place = next;
    }
  }
}

// The section of a wing, as [across the chord, up], both as shares.
const WING_SECTION = [[-0.5, 0], [-0.36, 0.5], [-0.05, 0.62], [0.3, 0.32], [0.5, 0], [0.26, -0.24], [-0.05, -0.36], [-0.38, -0.3]];

// A wing or fin from `root` to `tip` ([x, y, z] of its middle). `wing`: { root,
// tip, rootChord, tipChord, thick, look, holes, isFin, isTorn }.
function addWing(yard, random, detail, wing) {
  const rings = [];
  const seed = random() * 40;
  const count = detail.wing + 1;
  for (let ring = 0; ring <= count; ring += 1) {
    const share = ring / count;
    const chord = wing.rootChord + (wing.tipChord - wing.rootChord) * share;
    const thick = wing.thick * (1 - 0.72 * share);
    const middle = [0, 1, 2].map(function between(axis) {
      return wing.root[axis] + (wing.tip[axis] - wing.root[axis]) * share;
    });
    const sag = Math.sin(share * Math.PI) * -0.25 + (fractalNoise(share * 4 + seed, 2, SEED + 9, 2) - 0.5) * 0.7 * share;
    rings.push(WING_SECTION.map(function put(corner, index) {
      let reach = 0;
      if (ring === count && wing.isTorn) {
        reach = (fractalNoise(index * 1.7 + seed, 9, SEED + 3, 2) - 0.5) * 3;
      }
      if (wing.isFin) {
        return [middle[0] + corner[1] * thick + sag * 0.3, middle[1] + reach, middle[2] + corner[0] * chord];
      }
      let way = 1;
      if (wing.tip[0] < wing.root[0]) {
        way = -1;
      }
      return [middle[0] + reach * way, middle[1] + corner[1] * thick + sag, middle[2] + corner[0] * chord];
    }));
  }
  const look = Object.assign({}, wing.look, { b: wing.holes });
  yard.loft(rings, look, { endCap: true, startCap: true });
  if (wing.isFin && wing.holes > 0) {
    // The spars that show through the holes.
    for (const share of [-0.28, 0, 0.26]) {
      yard.beam([wing.root[0], wing.root[1], wing.root[2] + share * wing.rootChord], [wing.tip[0], wing.tip[1], wing.tip[2] + share * wing.tipChord], 0.14, SOOT);
    }
  }
}

// An engine that hangs or lies at a place: an open drum with its fan inside.
export function addEngine(yard, detail, place, turns, size = 1) {
  yard.within(place, turns, function build() {
    const rings = [[0.72, 0], [0.92, 0.35], [0.95, 1.4], [0.78, 2.9], [0.5, 3.7]].map(function ringAt(row) {
      const ring = [];
      for (let side = 0; side < Math.max(7, detail.sides - 4); side += 1) {
        const angle = (side / Math.max(7, detail.sides - 4)) * Math.PI * 2;
        ring.push([Math.cos(angle) * row[0] * size, Math.sin(angle) * row[0] * size, row[1] * size]);
      }
      return ring;
    });
    yard.loft(rings, RUST, { endCap: true });
    const mouth = rings[0].map(function back(corner) {
      return [corner[0] * 0.92, corner[1] * 0.92, 0.5 * size];
    });
    yard.loft([rings[0], mouth], SOOT);
    yard.fan(mouth, SOOT);
  });
}

// One wreck. `wreck`: { x, z, turn, tilt, roll, sink, pieces: [hull, ...], wings,
// fin, stabs, engines } as in WRECKS.
function addWreck(yard, random, detail, wreck, ground, floors, shadows) {
  const middle = (wreck.pieces[0].from + wreck.pieces[wreck.pieces.length - 1].to) / 2;
  let height = ground.heightAt(wreck.x, wreck.z) + ROUND * 0.93 - wreck.sink;
  if (wreck.level !== undefined) {
    height = wreck.level;
  }
  yard.within([wreck.x, height, wreck.z], [wreck.turn, wreck.tilt, wreck.roll], function build() {
    yard.within([0, 0, -middle], [0, 0, 0], function planes() {
      for (const piece of wreck.pieces) {
        addHull(yard, random, detail, piece);
        const start = yard.worldOf([0, 0, piece.from]);
        const end = yard.worldOf([0, 0, piece.to]);
        floors.push({ isHull: true, from: start, to: end, radius: ROUND });
        for (let along = piece.from; along <= piece.to; along += 4) {
          const spot = yard.worldOf([0, 0, along]);
          shadows.push([spot[0] - 1.6, spot[2] - 1.1, 4.4, 0.6]);
        }
      }
      if (wreck.fin !== null) {
        addWing(yard, random, detail, { root: [0, 2.2, LONG - 5.6], tip: [0, 2.2 + wreck.fin, LONG - 0.6], rootChord: 6.4, tipChord: 2.6, thick: 0.5, look: PAINT, holes: 0.44, isFin: true, isTorn: false });
        for (const side of wreck.stabs) {
          addWing(yard, random, detail, { root: [side * 0.6, 1.7, LONG - 3.6], tip: [side * 7.4, 2.3, LONG - 0.8], rootChord: 3.6, tipChord: 1.6, thick: 0.34, look: RUST, holes: 0, isFin: false, isTorn: true });
        }
      }
      for (const wing of wreck.wings) {
        const side = wing[0];
        const reach = wing[1];
      let rootHeight = -1.1;
      let rootAt = 1.7;
      if (wing.length > 3) {
        rootHeight = wing[3];
        rootAt = 2.75;
      }
        addWing(yard, random, detail, { root: [side * rootAt, rootHeight, 18.5], tip: [side * (1.7 + reach), wing[2], 18.5 + reach * 0.42], rootChord: 8.4, tipChord: 8.4 - reach * 0.29, thick: 1.15, look: RUST, holes: 0, isFin: false, isTorn: reach < 16 });
        for (let along = 3; along < reach; along += 4) {
          const spot = yard.worldOf([side * along, 0, 18.5 + along * 0.42]);
          shadows.push([spot[0] - 0.8, spot[2] - 0.6, 3.8, 0.42]);
        }
      }
      for (const engine of wreck.engines) {
        addEngine(yard, detail, [engine[0], engine[1], engine[2]], [engine[3], 0, 0]);
      }
    });
  });
}

// One whole hull, or the pieces that a hull broke into.
function piece(from, to, isTornStart, isTornEnd, doors = [], look = PAINT) {
  return { from, to, isTornStart, isTornEnd, doors, look };
}

// The wrecks: [picture] 02 the first four, 01 the one on the cliff, 02 inland the
// open one and the lone tail, 09 to 12 the rest.
const WRECKS = [
  // Nose to the water, holed fin to the left.
  { x: -26, z: -54, turn: -2.03, tilt: 0.02, roll: 0.05, sink: 0.7, pieces: [piece(0, LONG, false, false, [[9, 1], [27, 1], [27, -1]])], wings: [[1, 13, -0.9], [-1, 17, -0.6]], fin: 7.4, stabs: [-1, 1], engines: [[-8, -1.6, 17.4, 0.1]] },
  // The one behind it, broken in two, its fin over the lake.
  { x: -38, z: -84, turn: 1.25, tilt: 0.03, roll: -0.08, sink: 0.6, pieces: [piece(7, 24, true, true, [[13, -1]])], wings: [[-1, 14, -1]], fin: null, stabs: [], engines: [] },
  { x: -13, z: -79, turn: 1.52, tilt: -0.03, roll: 0.12, sink: 0.8, pieces: [piece(26, LONG, true, false, [])], wings: [], fin: 6.8, stabs: [1], engines: [] },
  // Open tubes on the left.
  { x: -72, z: -58, turn: -0.95, tilt: 0.02, roll: 0.3, sink: 0.6, pieces: [piece(8, 31, true, true, [[14, 1], [24, -1]])], wings: [[1, 20, -1.2]], fin: null, stabs: [], engines: [[9, -1.4, 21, -0.2]] },
  // On the edge of the cliff, open to the lake (picture 01).
  { x: -62, z: -113, turn: 0.28, tilt: 0.01, roll: -0.06, sink: 0.5, pieces: [piece(9, 27, true, true, [[20, 1]], PAINT)], wings: [[-1, 21, -1.4]], fin: null, stabs: [], engines: [] },
  { x: -36, z: -100, turn: 2.2, tilt: 0.04, roll: 0.02, sink: 0.9, pieces: [piece(30, LONG, true, false, [])], wings: [], fin: 7, stabs: [-1], engines: [] },
  // Inland: the open one with its wing as a ramp, and a tail by itself.
  { x: -59, z: 64, turn: 0.04, tilt: 0.0, roll: 0.05, sink: 0.55, pieces: [piece(16.5, 33, true, true, [], RUST)], wings: [[1, 23, -2.2, 0.9], [-1, 17, -1.9, 0.5]], fin: null, stabs: [], engines: [[7.4, -1.5, 15.4, 0.1], [12.4, -1.7, 17.4, 0.2], [-7.4, -1.5, 15.4, 0]] },
  { x: -27, z: 72, turn: -1.75, tilt: 0.09, roll: 0.1, sink: 0.9, pieces: [piece(29, LONG, true, false, [])], wings: [], fin: 8.6, stabs: [-1, 1], engines: [] },
  { x: -76, z: 16, turn: -1.25, tilt: 0.01, roll: -0.05, sink: 0.6, pieces: [piece(14, LONG, true, false, [[21, 1], [30, 1]])], wings: [[1, 11, -1]], fin: 7.8, stabs: [-1, 1], engines: [] },
  { x: -104, z: -14, turn: 0.55, tilt: -0.02, roll: 0.15, sink: 0.7, pieces: [piece(0, 14, false, true, [[8, -1]]), piece(17, 27, true, true, [])], wings: [[-1, 16, -1]], fin: null, stabs: [], engines: [[-9, -1.6, 14, 0.4]] },
  { x: 47, z: 122, turn: 1.9, tilt: 0.02, roll: 0.1, sink: 0.7, pieces: [piece(8, 26, true, true, [[17, 1]])], wings: [[1, 18, -1.3]], fin: null, stabs: [], engines: [] },
];

// The middle and the reach of every wreck, for what must not stand in it.
export function isOnWreck(pointX, pointZ, room) {
  for (const wreck of WRECKS) {
    const sine = Math.sin(wreck.turn);
    const cosine = Math.cos(wreck.turn);
    const offX = pointX - wreck.x;
    const offZ = pointZ - wreck.z;
    const across = offX * cosine - offZ * sine;
    const along = offX * sine + offZ * cosine;
    const half = (wreck.pieces[wreck.pieces.length - 1].to - wreck.pieces[0].from) / 2;
    if (Math.abs(across) < ROUND + 1 + room && Math.abs(along) < half + 1.5 + room) {
      return true;
    }
    for (const wing of wreck.wings) {
      const middle = (wreck.pieces[0].from + wreck.pieces[wreck.pieces.length - 1].to) / 2;
      if (across * wing[0] > 0 && across * wing[0] < wing[1] + 2 + room && Math.abs(along - (18.5 - middle) - across * wing[0] * 0.42) < 4.4 + room) {
        return true;
      }
    }
  }
  return false;
}

// Puts down every wreck, the tail that stands in the lake and what has come off.
export async function addWrecks(yard, random, quality, ground, floors, shadows, breathe) {
  const detail = detailFor(quality);
  for (const wreck of WRECKS) {
    addWreck(yard, random, detail, wreck, ground, floors, shadows);
    await breathe();
  }
  // Out in the lake: the end of a hull with two fins, drawn down at the front.
  yard.within([15, -1.4, -73], [-1.05, -0.2, 0.16], function sunken() {
    yard.within([0, 0, -36], [0, 0, 0], function tail() {
      addHull(yard, random, detail, piece(27, LONG, true, false, [], PAINT));
      addWing(yard, random, detail, { root: [-0.4, 1.8, LONG - 5], tip: [-3.4, 8.4, LONG - 0.4], rootChord: 5.6, tipChord: 2.4, thick: 0.45, look: PAINT, holes: 0.4, isFin: true, isTorn: false });
      addWing(yard, random, detail, { root: [0.6, 1.8, LONG - 4.6], tip: [6.2, 5.6, LONG - 0.8], rootChord: 4.8, tipChord: 2, thick: 0.4, look: PAINT, holes: 0.34, isFin: true, isTorn: true });
    });
  });
  // The wing that lies in the bowl as a ramp, split along its middle (picture 09).
  for (const strip of [0, 1]) {
    const height = ground.heightAt(-112, 96);
    yard.within([-112, height + 2.3, 96 + strip * 3.9], [0.35, 0, 0.27], function ramp() {
      addWing(yard, random, detail, { root: [-11, 0, 0], tip: [10, 0, 1.2], rootChord: 3.6, tipChord: 3, thick: 0.7, look: RUST, holes: 0, isFin: false, isTorn: true });
    });
  }
  for (const lone of [[-20, 66, 0.4], [-92, 60, 2.2], [-54, -70, 1.1], [-88, -42, 5], [-34, -36, 3.4], [30, 108, 0.9]]) {
    if (detail.ribs === 0 && lone[0] > -60) {
      continue;
    }
    addEngine(yard, detail, [lone[0], ground.heightAt(lone[0], lone[1]) + 0.55, lone[1]], [lone[2], 0.1, 0.2]);
    shadows.push([lone[0], lone[1], 2.4, 0.5]);
  }
}

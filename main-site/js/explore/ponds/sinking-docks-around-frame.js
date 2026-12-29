// Explore: what lets a rig of the Sinking Docks stand turned or tipped, and the shapes
// more than one of them needs: walls with a curved band of paint, floors with a round
// hole, hulls whose foot is not their deck, round doors, big containers.
//
// Every rig is built straight, round a middle of its own, and put in its place here.

import { ordered, sidesOf } from "./midtown-around-shapes.js";
import { LOOKS, MORE_SIGNS, sign } from "./sinking-docks-around-kit.js";

/* ------------------------------------------------------------------ */
/* Turned and tipped                                                    */
/* ------------------------------------------------------------------ */

// A yard whose places are all moved by `move(place)`. `turn` is how far round it goes and
// `isTipped` says whether what was level no longer is.
function movedYard(yard, move, turn, isTipped) {
  // An outline of [x, z] corners in its new place.
  function flat(outline) {
    return outline.map((corner) => {
      const place = move([corner[0], 0, corner[1]]);
      return [place[0], place[2]];
    });
  }
  const moved = {
    within: yard.within,
    shiftBy: yard.shiftBy,
    // A flat face.
    face(places, look, lights) {
      yard.face(places.map(move), look, lights);
    },
    // A part of a sheet.
    picture(places, look, area) {
      yard.picture(places.map(move), look, area);
    },
    // A level face; a tipped one has to have an outline without inward corners.
    level(outline, height, look, isUnder = false) {
      if (!isTipped) {
        yard.level(flat(outline), move([0, height, 0])[1], look, isUnder);
        return;
      }
      const places = ordered(outline).map((corner) => { return move([corner[0], height, corner[1]]); });
      if (!isUnder) {
        places.reverse();
      }
      yard.face(places, look);
    },
    // Upright sides.
    sides(outline, bottom, top, look, footLight = 1) {
      for (const side of sidesOf(outline)) {
        moved.face([[side.to[0], bottom, side.to[1]], [side.from[0], bottom, side.from[1]], [side.from[0], top, side.from[1]], [side.to[0], top, side.to[1]]], look, [footLight, footLight, 1, 1]);
      }
    },
    // A solid piece.
    block(outline, bottom, top, look, topLook = look, hasUnder = false) {
      moved.sides(outline, bottom, top, look);
      moved.level(outline, top, topLook);
      if (hasUnder) {
        moved.level(outline, bottom, look, true);
      }
    },
    // A bar.
    bar(from, to, wide, high, look, cut = 0) {
      yard.bar(move(from), move(to), wide, high, look, cut);
    },
    // A box that stands on a place.
    box(middle, wide, high, deep, turnBy, look, cut = 0) {
      const half = [Math.cos(turnBy) * wide / 2, Math.sin(turnBy) * wide / 2];
      const height = middle[1] + high / 2;
      moved.bar([middle[0] - half[0], height, middle[2] - half[1]], [middle[0] + half[0], height, middle[2] + half[1]], deep, high, look, cut);
    },
    // A round pipe.
    pipe(path, radii, sides, look, isEnded = false) {
      yard.pipe(path.map(move), radii, sides, look, isEnded);
    },
    // A round thing on an upright axle.
    turned(middle, profile, sides, look, startAngle = 0, turnBy = Math.PI * 2) {
      if (isTipped) {
        yard.pipe(profile.map((spot) => { return move([middle[0], spot[1], middle[1]]); }), profile.map((spot) => { return spot[0]; }), sides, look);
        return;
      }
      const lift = move([0, 0, 0])[1];
      yard.turned(flat([middle])[0], profile.map((spot) => { return [spot[0], spot[1] + lift]; }), sides, look, startAngle + turn, turnBy);
    },
  };
  return moved;
}

// The same rig, but everything built with it stands `turn` radians round (from +x toward
// +z) at a place, and tipped by `tilt` round `pivot` (its height), so that its +x end
// goes down.
export function placedRig(rig, { x, z, turn = 0, tilt = 0, pivot = 0 }) {
  const [cosTurn, sinTurn, cosTilt, sinTilt] = [Math.cos(turn), Math.sin(turn), Math.cos(tilt), Math.sin(tilt)];
  // Where a place of the straight rig ends up.
  function move(place) {
    const along = place[0] * cosTilt + (place[1] - pivot) * sinTilt;
    const up = pivot - place[0] * sinTilt + (place[1] - pivot) * cosTilt;
    return [x + along * cosTurn - place[2] * sinTurn, up, z + along * sinTurn + place[2] * cosTurn];
  }
  // A list that moves what is put into it, by `moveOne`.
  function movedList(list, moveOne) {
    return {
      push(...things) {
        list.push(...things.map(moveOne));
      },
    };
  }
  // A thing that knows its place by x and z.
  function moveSpot(thing) {
    const place = move([thing.x, 0, thing.z]);
    return Object.assign({}, thing, { x: place[0], z: place[2] });
  }
  return {
    yard: movedYard(rig.yard, move, turn, tilt !== 0),
    cut: movedYard(rig.cut, move, turn, tilt !== 0),
    random: rig.random,
    level: rig.level,
    move,
    shade: movedList(rig.shade, (thing) => {
      return Object.assign({}, thing, { outline: thing.outline.map((corner) => {
        const place = move([corner[0], thing.top, corner[1]]);
        return [place[0], place[2]];
      }) });
    }),
    pools: movedList(rig.pools, moveSpot),
    legs: movedList(rig.legs, moveSpot),
    lamps: movedList(rig.lamps, (lamp) => { return Object.assign({}, lamp, { at: move(lamp.at) }); }),
  };
}

/* ------------------------------------------------------------------ */
/* Walls and floors                                                     */
/* ------------------------------------------------------------------ */

// A wall in several paints, side by side, whose borders may bend. `placeAt(share, up)`
// gives a place of the wall, its left foot at 0, 0 and its right top at 1, 1, seen from
// outside. `borders` are functions of `up` that give the share where the next look begins,
// and there is one more of `looks` than of them.
export function paintedWall(rig, placeAt, borders, looks, rows) {
  const { yard } = rig;
  // The share at which look number `index` begins at a height.
  function startOf(index, up) {
    if (index === 0) {
      return 0;
    }
    if (index > borders.length) {
      return 1;
    }
    return Math.min(1, Math.max(0, borders[index - 1](up)));
  }
  for (let row = 0; row < rows; row += 1) {
    const [low, high] = [row / rows, (row + 1) / rows];
    for (let index = 0; index < looks.length; index += 1) {
      const corners = [startOf(index, low), startOf(index + 1, low), startOf(index + 1, high), startOf(index, high)];
      if (corners[1] - corners[0] < 0.0005 && corners[2] - corners[3] < 0.0005) {
        continue;
      }
      yard.face([placeAt(corners[0], low), placeAt(corners[1], low), placeAt(corners[2], high), placeAt(corners[3], high)], looks[index]);
    }
  }
}

// A level sheet with a round hole in it. `outline` goes all the way round the hole.
export function ringLevel(rig, outline, hole, height, look, isUnder, pieces) {
  const corners = ordered(outline);
  const angles = [];
  for (let step = 0; step < pieces; step += 1) {
    angles.push(step / pieces * Math.PI * 2);
  }
  for (const corner of corners) {
    const angle = Math.atan2(corner[1] - hole.z, corner[0] - hole.x);
    angles.push((angle + Math.PI * 2) % (Math.PI * 2));
  }
  angles.sort((first, second) => { return first - second; });
  // Where a line from the hole's middle meets the outline.
  function onOutline(angle) {
    const way = [Math.cos(angle), Math.sin(angle)];
    let nearest = Infinity;
    for (const side of sidesOf(corners)) {
      const across = way[0] * side.out[0] + way[1] * side.out[1];
      if (across > 0.0001) {
        nearest = Math.min(nearest, ((side.from[0] - hole.x) * side.out[0] + (side.from[1] - hole.z) * side.out[1]) / across);
      }
    }
    return [hole.x + way[0] * nearest, height, hole.z + way[1] * nearest];
  }
  for (let index = 0; index < angles.length; index += 1) {
    const from = angles[index];
    const to = angles[(index + 1) % angles.length];
    if (Math.abs(to - from) < 0.0001) {
      continue;
    }
    const face = [
      [hole.x + Math.cos(from) * hole.radius, height, hole.z + Math.sin(from) * hole.radius], onOutline(from),
      onOutline(to), [hole.x + Math.cos(to) * hole.radius, height, hole.z + Math.sin(to) * hole.radius],
    ];
    if (!isUnder) {
      face.reverse();
    }
    rig.yard.face(face, look);
  }
}

// A flat ring painted on a floor, or part of one.
export function ringMark(rig, x, z, inner, outer, height, look, from = 0, to = Math.PI * 2) {
  const pieces = Math.max(4, Math.round([14, 24, 32][rig.level] * (to - from) / 6.28));
  for (let piece = 0; piece < pieces; piece += 1) {
    const [start, end] = [from + (to - from) * piece / pieces, from + (to - from) * (piece + 1) / pieces];
    const at = (angle, radius) => { return [x + Math.cos(angle) * radius, height, z + Math.sin(angle) * radius]; };
    rig.yard.face([at(end, inner), at(end, outer), at(start, outer), at(start, inner)], look);
  }
}

// The upright inside of a round hole.
export function shaftWall(rig, x, z, radius, bottom, top, look, pieces) {
  for (let piece = 0; piece < pieces; piece += 1) {
    const [start, end] = [piece / pieces * Math.PI * 2, (piece + 1) / pieces * Math.PI * 2];
    const at = (angle, height) => { return [x + Math.cos(angle) * radius, height, z + Math.sin(angle) * radius]; };
    rig.yard.face([at(start, bottom), at(end, bottom), at(end, top), at(start, top)], look);
  }
}

/* ------------------------------------------------------------------ */
/* Doors and containers                                                 */
/* ------------------------------------------------------------------ */

// A round door in a square frame on an upright wall. `at` is its middle, `turn` the way it
// looks (0 is +x), `radius` its size, `look` its paint.
export function roundDoor(rig, at, turn, radius, look, hasFrame = true) {
  const { yard } = rig;
  const out = [Math.cos(turn), Math.sin(turn)];
  const side = [-out[1], out[0]];
  // The place `across` and `up` from the middle, `away` from the wall.
  function place(across, up, away) {
    return [at[0] + side[0] * across + out[0] * away, at[1] + up, at[2] + side[1] * across + out[1] * away];
  }
  const round = [12, 20, 28][rig.level];
  if (hasFrame) {
    const wide = radius * 1.22;
    // A plate with cut corners behind it.
    const plate = [[wide * 0.7, -wide], [wide, -wide * 0.7], [wide, wide * 0.7], [wide * 0.7, wide], [-wide * 0.7, wide], [-wide, wide * 0.7], [-wide, -wide * 0.7], [-wide * 0.7, -wide]];
    yard.face(plate.map(([across, up]) => { return place(-across, up, 0.1); }).reverse(), LOOKS.iron);
    plate.forEach((corner, index) => {
      const next = plate[(index + 1) % plate.length];
      yard.bar(place(corner[0], corner[1], 0.12), place(next[0], next[1], 0.12), 0.2, 0.24, LOOKS.steel, 0.04);
    });
  }
  yard.pipe([place(0, 0, 0.1), place(0, 0, 0.3)], radius, round, look, true);
  yard.pipe([place(0, 0, 0.24), place(0, 0, 0.42)], [radius * 1.04, radius * 1.04], round, LOOKS.steel);
  yard.pipe([place(0, 0, 0.42), place(0, 0, 0.3)], [radius * 1.04, radius * 0.9], round, LOOKS.steel);
  // The split down its middle, the hub, and bolts all round.
  yard.bar(place(0, -radius * 0.88, 0.32), place(0, radius * 0.88, 0.32), 0.1, 0.1, LOOKS.black);
  yard.pipe([place(0, 0, 0.3), place(0, 0, 0.5)], radius * 0.24, round, LOOKS.steel, true);
  yard.pipe([place(0, 0, 0.5), place(0, 0, 0.56)], radius * 0.13, round, look, true);
  if (rig.level > 0) {
    for (let bolt = 0; bolt < 12; bolt += 1) {
      const angle = (bolt + 0.5) * Math.PI / 6;
      const spot = place(Math.cos(angle) * radius * 0.76, Math.sin(angle) * radius * 0.76, 0.3);
      yard.pipe([spot, [spot[0] + out[0] * 0.09, spot[1], spot[2] + out[1] * 0.09]], radius * 0.05, 6, LOOKS.steel, true);
    }
    for (const way of [-1, 1]) {
      yard.bar(place(way * radius * 0.3, -radius * 0.42, 0.33), place(way * radius * 0.3, radius * 0.42, 0.33), 0.1, 0.08, LOOKS.black);
      yard.bar(place(way * radius * 0.3, 0, 0.33), place(way * radius * 0.62, 0, 0.33), 0.1, 0.08, LOOKS.black);
    }
  }
  return place;
}

// A big container with a thick lid, corner posts, ribs and two buffers at one end. `paint`
// is null or [sign area, colour] for its long sides; signs further on are up to the caller.
export function container(rig, x, y, z, long, high, wide, turn, look, paint = null) {
  const { yard } = rig;
  const way = [Math.cos(turn), Math.sin(turn)];
  // The place `along`, `up` and `across` from the middle of its floor.
  function place(along, up, across) {
    return [x + way[0] * along - way[1] * across, y + up, z + way[1] * along + way[0] * across];
  }
  const [halfLong, halfWide] = [long / 2, wide / 2];
  // Its four walls and the lid.
  const corners = [[-1, 1], [1, 1], [1, -1], [-1, -1]];
  corners.forEach((corner, index) => {
    const next = corners[(index + 1) % 4];
    yard.face([place(corner[0] * halfLong, 0.18, corner[1] * halfWide), place(next[0] * halfLong, 0.18, next[1] * halfWide), place(next[0] * halfLong, high, next[1] * halfWide), place(corner[0] * halfLong, high, corner[1] * halfWide)], look);
    yard.bar(place(corner[0] * halfLong, 0.02, corner[1] * halfWide), place(corner[0] * halfLong, high + 0.06, corner[1] * halfWide), 0.24, 0.24, look, 0.05);
    yard.bar(place(corner[0] * halfLong, high, corner[1] * halfWide), place(next[0] * halfLong, high, next[1] * halfWide), 0.3, 0.3, look, 0.06);
    yard.bar(place(corner[0] * halfLong, 0.2, corner[1] * halfWide), place(next[0] * halfLong, 0.2, next[1] * halfWide), 0.26, 0.26, LOOKS.iron, 0.04);
  });
  yard.face([place(-halfLong, high + 0.04, halfWide), place(halfLong, high + 0.04, halfWide), place(halfLong, high + 0.04, -halfWide), place(-halfLong, high + 0.04, -halfWide)], look);
  if (rig.level > 0 && long > 3) {
    // Upright seams and the two buffers near one end, on both long sides.
    for (const side of [-1, 1]) {
      const seams = Math.round(long / 2.4);
      for (let seam = 1; seam < seams; seam += 1) {
        const along = -halfLong + long * seam / seams;
        yard.bar(place(along, 0.34, side * (halfWide + 0.01)), place(along, high - 0.14, side * (halfWide + 0.01)), 0.07, 0.07, LOOKS.iron);
      }
      for (const along of [halfLong - 0.7, halfLong - 1.5]) {
        yard.pipe([place(along, high - 0.7, side * halfWide), place(along, high - 0.7, side * (halfWide + 0.13))], 0.3, 10, LOOKS.iron, true);
        yard.pipe([place(along, high - 0.7, side * (halfWide + 0.13)), place(along, high - 0.7, side * (halfWide + 0.17))], 0.17, 8, LOOKS.steel, true);
      }
    }
  }
  if (paint !== null) {
    for (const [area, colour, from, to, low, top] of paint) {
      // Both long sides, read from left to right.
      for (const side of [1, -1]) {
        const [left, right] = [place(from * side, 0, side * halfWide), place(to * side, 0, side * halfWide)];
        sign(rig, [left[0], left[2]], [right[0], right[2]], y + low, y + top, area, colour);
      }
    }
  }
  rig.shade.push({ outline: corners.map((corner) => {
    const spot = place(corner[0] * halfLong, 0, corner[1] * halfWide);
    return [spot[0], spot[2]];
  }), top: y + high });
  return place;
}

// A pale crate with the mark VA-40 on it.
export function markedCrate(rig, x, y, z, turn, size = 1, tint = [0.95, 0.94, 0.86]) {
  const place = container(rig, x, y, z, 2.2 * size, 1.15 * size, 1.4 * size, turn, { sheet: LOOKS.dull.sheet, tile: 3, colour: tint });
  for (const side of [1, -1]) {
    if (rig.level > 0) {
      // Two latches that hold its lid.
      for (const along of [-0.76, 0.76]) {
        const latch = place(along * size, 1.02 * size, side * 0.74 * size);
        rig.yard.box([latch[0], latch[1] - 0.2 * size, latch[2]], 0.16 * size, 0.26 * size, 0.1, turn, LOOKS.iron, 0.02);
      }
    }
    const [left, right] = [place(-0.5 * size * side, 0, side * 0.72 * size), place(0.5 * size * side, 0, side * 0.72 * size)];
    sign(rig, [left[0], left[2]], [right[0], right[2]], y + 0.46 * size, y + 0.76 * size, MORE_SIGNS.crate, [0.1, 0.11, 0.09]);
  }
}

// A heap of knobs of black growth round a place: many small round stones.
export function growthHeap(rig, spots, count, size) {
  const { yard, random } = rig;
  for (const [x, y, z, spread] of spots) {
    for (let knob = 0; knob < count; knob += 1) {
      const angle = random() * 6.28;
      const away = spread * Math.sqrt(random());
      const radius = size * (0.4 + random() * 0.8);
      const lift = Math.max(0, 1 - away / spread) * spread * 0.55 * random();
      const middle = [x + Math.cos(angle) * away, z + Math.sin(angle) * away];
      yard.turned(middle, [[0.02, y + lift - radius * 0.5], [radius, y + lift + radius * 0.1], [radius * 0.72, y + lift + radius * 0.7], [0.02, y + lift + radius]], 6, LOOKS.growth);
    }
  }
}

// A cargo net that hangs between two places, `drop` metres deep, sagging.
export function hangingNet(rig, from, to, drop, look = LOOKS.net) {
  const pieces = [2, 4, 5][rig.level];
  // The place at a share of the way, on the upper or the lower edge.
  function at(share, isLow) {
    const sag = 4 * share * (1 - share);
    let down = sag * 0.35;
    if (isLow) {
      down = drop * (0.82 + 0.18 * sag) + sag * 0.35;
    }
    return [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share - down, from[2] + (to[2] - from[2]) * share + 0.12 * Math.sin(share * 9)];
  }
  for (let piece = 0; piece < pieces; piece += 1) {
    const [start, end] = [piece / pieces, (piece + 1) / pieces];
    rig.cut.face([at(start, true), at(end, true), at(end, false), at(start, false)], look);
  }
}

/* ------------------------------------------------------------------ */
/* Ships' hulls                                                         */
/* ------------------------------------------------------------------ */

// What a hull does where nothing else is asked for: no gaps in its sides, a plain bottom.
function isNeverOpen() {
  return false;
}

function plainUnder() {
  return LOOKS.under;
}

// The plate that closes a hull at one of its ends, with a frame round it, ribs, a weld
// seam and rivets along it. `way` is 1 for the +x end and -1 for the other.
function hullEnd(rig, spot, way, look, edge) {
  const { yard } = rig;
  // The place `share` of the way from the near to the far side, `up` from foot to deck.
  function at(share, up, out) {
    const near = spot.footNear + (spot.near - spot.footNear) * up;
    const far = spot.footFar + (spot.far - spot.footFar) * up;
    return [spot.x + way * out, spot.foot + (spot.deck - spot.foot) * up, near + (far - near) * share];
  }
  const corners = [at(0, 0, 0), at(1, 0, 0), at(1, 1, 0), at(0, 1, 0)];
  if (way < 0) {
    corners.reverse();
  }
  yard.face(corners, look);
  yard.bar(at(0, 0, 0), at(1, 0, 0), 0.34, 0.34, look, 0.05);
  yard.bar(at(0, 1, 0.06), at(1, 1, 0.06), 0.36, 0.5, edge, 0.06);
  for (const share of [0, 1]) {
    yard.bar(at(share, 0, 0), at(share, 1, 0), 0.36, 0.36, look, 0.05);
  }
  const wide = Math.abs(spot.near - spot.far);
  const tall = spot.deck - spot.foot;
  const ribs = Math.round(wide / [7, 4, 2.8][rig.level]);
  for (let rib = 1; rib < ribs; rib += 1) {
    yard.bar(at(rib / ribs, 0, 0.02), at(rib / ribs, 1 - 0.3 / tall, 0.02), 0.3, 0.16, look, 0.03);
  }
  if (tall < 2) {
    return;
  }
  yard.bar(at(0.01, 0.52, 0.03), at(0.99, 0.52, 0.03), 0.16, 0.2, edge, 0.03);
  if (rig.level > 0) {
    const rivets = Math.round(wide / 0.9);
    for (let rivet = 0; rivet < rivets; rivet += 1) {
      const place = at((rivet + 0.5) / rivets, 0.9, 0.05);
      yard.box(place, 0.12, 0.15, 0.15, 0, LOOKS.steel);
    }
  }
}

// A hull along x whose shape is given station by station: { x, deck, near, far, foot,
// footNear, footFar }, where `near` is the z of its +z side and `far` of its -z side.
// `options`: `look`, `deckLook`, `isOpen(index, side)` (true where that piece of a side,
// "near" or "far", is left out), `underAt(index)` (the look of a piece of its bottom, or
// null for none). Both its ends are closed with a plate. Returns nearAt and farAt: the z of a side at an x and a height.
export function loftHull(rig, stations, options) {
  const { yard } = rig;
  const { look, deckLook = LOOKS.deck, edge = LOOKS.steel, isOpen = isNeverOpen, underAt = plainUnder } = options;
  for (let index = 0; index < stations.length - 1; index += 1) {
    const [here, next] = [stations[index], stations[index + 1]];
    if (!isOpen(index, "near")) {
      yard.face([[here.x, here.foot, here.footNear], [next.x, next.foot, next.footNear], [next.x, next.deck, next.near], [here.x, here.deck, here.near]], look);
    }
    if (!isOpen(index, "far")) {
      yard.face([[next.x, next.foot, next.footFar], [here.x, here.foot, here.footFar], [here.x, here.deck, here.far], [next.x, next.deck, next.far]], look);
    }
    if (deckLook !== null) {
      yard.face([[here.x, here.deck, here.near], [next.x, next.deck, next.near], [next.x, next.deck, next.far], [here.x, here.deck, here.far]], deckLook);
    }
    const under = underAt(index);
    if (under !== null) {
      yard.face([[here.x, here.foot, here.footFar], [next.x, next.foot, next.footFar], [next.x, next.foot, next.footNear], [here.x, here.foot, here.footNear]], under);
    }
    // The rim of the deck and the keel's edge, and ribs of plate between them.
    for (const [side, footSide, out] of [["near", "footNear", 0.08], ["far", "footFar", -0.08]]) {
      yard.bar([here.x, here.deck - 0.2, here[side] + out], [next.x, next.deck - 0.2, next[side] + out], 0.34, 0.56, edge, 0.06);
      yard.bar([here.x, here.foot, here[footSide]], [next.x, next.foot, next[footSide]], 0.3, 0.3, look, 0.05);
      if (isOpen(index, side)) {
        continue;
      }
      const ribs = Math.round((next.x - here.x) / [16, 7, 5.4][rig.level]);
      for (let rib = 0; rib < ribs; rib += 1) {
        const share = (rib + 0.5) / ribs;
        const mix = (name) => { return here[name] + (next[name] - here[name]) * share; };
        yard.bar([mix("x"), mix("foot"), mix(footSide)], [mix("x"), mix("deck") - 0.5, mix(side)], 0.36, 0.14, look, 0.03);
      }
    }
  }
  hullEnd(rig, stations[0], -1, look, edge);
  hullEnd(rig, stations[stations.length - 1], 1, look, edge);
  const outline = stations.map((spot) => { return [spot.x, spot.near]; }).concat(stations.slice().reverse().map((spot) => { return [spot.x, spot.far]; }));
  rig.shade.push({ outline, top: stations[Math.floor(stations.length / 2)].deck });

  // The z of a side at an x and a height.
  function sideAt(x, y, deckSide, footSide) {
    let index = 0;
    while (index < stations.length - 2 && stations[index + 1].x < x) {
      index += 1;
    }
    const [here, next] = [stations[index], stations[index + 1]];
    const share = (x - here.x) / (next.x - here.x);
    const mix = (name) => { return here[name] + (next[name] - here[name]) * share; };
    const up = (y - mix("foot")) / Math.max(0.01, mix("deck") - mix("foot"));
    return mix(footSide) + (mix(deckSide) - mix(footSide)) * up;
  }
  return {
    outline,
    nearAt(x, y) {
      return sideAt(x, y, "near", "footNear");
    },
    farAt(x, y) {
      return sideAt(x, y, "far", "footFar");
    },
  };
}

// A name on the near (+z) or far side of a hull made by loftHull, from its left to its
// right end as one reads it.
export function hullSign(rig, shape, side, from, to, bottom, top, area, tint) {
  let at = shape.nearAt;
  let way = 1;
  if (side === "far") {
    at = shape.farAt;
    way = -1;
  }
  const corners = [[from, bottom], [to, bottom], [to, top], [from, top]].map(([x, y]) => { return [x, y, at(x, y) + way * 0.16]; });
  rig.cut.picture(corners, { sheet: area.sheet, tile: 1, colour: tint }, area.box);
}

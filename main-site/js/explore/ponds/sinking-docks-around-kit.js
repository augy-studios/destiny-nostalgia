// Explore: what every rig of the Sinking Docks is put together from: hulls, legs,
// leaning houses with real rooms in them, trusses, rails, stairs, tanks, masts, dishes,
// crates and lamps.
//
// `rig` is the state all of it shares:
//   yard, cut     faces for solid sheets, and for sheets with holes in them
//   random, level 2 on fast devices, 1 on others, 0 on slow ones
//   shade         [{ outline, top }]: what throws a shadow and is a roof to what is under
//   pools         [{ x, z, size, light }]: pools of lamp light on covered floors
//   lamps         [{ at, colour, size, blink }]: bright points
//   legs          [{ x, z, radius }]: where the sea breaks into foam

import { ordered, sidesOf, widened } from "./midtown-around-shapes.js";
import { CARGO, CRIMSON, DARK, DECK, GRIP, INSIDE, LAMP, ORANGE, SCREEN, SIGNS_HIGH, SIGNS_LOW, SIGNS_MORE, STEEL, STUDS, TEAL, UNDER, WHITE } from "./sinking-docks-around-paint.js";

// The surfaces, by name.
export const LOOKS = {
  white: { sheet: WHITE, tile: 12, colour: [1, 1, 1] },
  dull: { sheet: WHITE, tile: 12, colour: [0.72, 0.76, 0.72] },
  crimson: { sheet: CRIMSON, tile: 12, colour: [1, 1, 1] },
  dark: { sheet: DARK, tile: 12, colour: [1, 1, 1] },
  orange: { sheet: ORANGE, tile: 12, colour: [1, 1, 1] },
  teal: { sheet: TEAL, tile: 12, colour: [1, 1, 1] },
  deck: { sheet: DECK, tile: 14, colour: [0.7, 0.74, 0.7] },
  floor: { sheet: DECK, tile: 9, colour: [0.62, 0.66, 0.64] },
  steel: { sheet: STEEL, tile: 3, colour: [0.52, 0.58, 0.54] },
  iron: { sheet: STEEL, tile: 3, colour: [0.17, 0.2, 0.18] },
  rust: { sheet: STEEL, tile: 3, colour: [0.27, 0.15, 0.1] },
  redSteel: { sheet: STEEL, tile: 9, colour: [0.54, 0.028, 0.085] },
  yellow: { sheet: STEEL, tile: 2, colour: [0.86, 0.66, 0.12] },
  cream: { sheet: STEEL, tile: 5, colour: [0.86, 0.88, 0.78] },
  cyanSteel: { sheet: STEEL, tile: 3, colour: [0.2, 0.55, 0.55] },
  inside: { sheet: INSIDE, tile: 8, colour: [1, 1, 1] },
  under: { sheet: UNDER, tile: 10, colour: [1, 1, 1] },
  lamp: { sheet: LAMP, tile: 1.4, colour: [1, 1, 0.94], glow: 2.6 },
  coldLamp: { sheet: LAMP, tile: 1.4, colour: [0.55, 0.95, 1], glow: 2.6 },
  redLamp: { sheet: LAMP, tile: 1.4, colour: [1, 0.12, 0.08], glow: 3 },
  screen: { sheet: SCREEN, tile: 1, colour: [1, 1, 1], glow: 1.1 },
  glass: { sheet: STEEL, tile: 6, colour: [0.05, 0.08, 0.075] },
  grip: { sheet: GRIP, tile: 2.4, colour: [0.62, 0.68, 0.62] },
  net: { sheet: GRIP, tile: 4.4, colour: [0.56, 0.58, 0.47] },
  cargo: { sheet: CARGO, tile: 1, colour: [1, 1, 1] },
  concrete: { sheet: WHITE, tile: 9, colour: [0.4, 0.42, 0.33] },
  skirt: { sheet: WHITE, tile: 12, colour: [0.2, 0.29, 0.22] },
  drum: { sheet: WHITE, tile: 9, colour: [1.35, 1.22, 0.8] },
  studs: { sheet: STUDS, tile: 3, colour: [0.46, 0.014, 0.065] },
  grating: { sheet: STUDS, tile: 3, colour: [0.25, 0.25, 0.25] },
  peeled: { sheet: STUDS + 1, tile: 7, colour: [1, 1, 1] },
  // What the sea has drowned over and over: brown weed on steel.
  drowned: { sheet: STEEL, tile: 5, colour: [0.13, 0.13, 0.075] },
  black: { sheet: STEEL, tile: 4, colour: [0.045, 0.05, 0.045] },
  tarpaulin: { sheet: STEEL, tile: 2.4, colour: [0.5, 0.45, 0.3] },
  growth: { sheet: STEEL, tile: 1.2, colour: [0.07, 0.068, 0.075] },
  ember: { sheet: LAMP, tile: 1.4, colour: [1, 0.36, 0.06], glow: 2.2 },
};

// A surface in another tint.
export function tinted(look, red, green, blue) {
  return Object.assign({}, look, { colour: [look.colour[0] * red, look.colour[1] * green, look.colour[2] * blue] });
}

// The same outline moved by a shift.
export function moved(outline, x, z) {
  return outline.map((corner) => { return [corner[0] + x, corner[1] + z]; });
}

/* ------------------------------------------------------------------ */
/* Walls and houses                                                     */
/* ------------------------------------------------------------------ */

// The name of the side of the sky a wall looks to.
function wayOf(side) {
  if (Math.abs(side.out[0]) > Math.abs(side.out[1])) {
    if (side.out[0] > 0) {
      return "e";
    }
    return "w";
  }
  if (side.out[1] > 0) {
    return "s";
  }
  return "n";
}

// The upright skin between a foot and a head outline with the same corners. `holes` are
// { side, from, to, bottom, top }: `from` and `to` count along x for walls that look
// north or south and along z for the others. With `thick` above 0 the wall gets an
// inner face and the holes get edges.
export function skin(rig, foot, head, bottom, top, look, options = {}) {
  const { yard } = rig;
  const { holes = [], thick = 0, innerLook = LOOKS.inside, isPlain = false } = options;
  const low = ordered(foot);
  let high = head;
  if (low[0] !== foot[0]) {
    high = head.slice().reverse();
  }
  const insideLow = widened(low, -Math.max(0.01, thick));
  const insideHigh = widened(high, -Math.max(0.01, thick));
  const sides = sidesOf(low);
  // Which of the sides with the same name is the longest: the holes are in that one.
  const longest = {};
  sides.forEach((side, index) => {
    const way = wayOf(side);
    if (longest[way] === undefined || sides[longest[way]].long < side.long) {
      longest[way] = index;
    }
  });

  sides.forEach((side, index) => {
    const next = (index + 1) % low.length;
    const way = wayOf(side);
    const mine = holes.filter((hole) => { return hole.side === way && longest[way] === index; });
    // The place at a share along the wall and a height, on its outer or inner face.
    function placeAt(share, height, isInner) {
      const up = (height - bottom) / (top - bottom);
      let feet = [low[index], low[next]];
      let heads = [high[index], high[next]];
      if (isInner) {
        feet = [insideLow[index], insideLow[next]];
        heads = [insideHigh[index], insideHigh[next]];
      }
      const x = (feet[0][0] + (feet[1][0] - feet[0][0]) * share) * (1 - up) + (heads[0][0] + (heads[1][0] - heads[0][0]) * share) * up;
      const z = (feet[0][1] + (feet[1][1] - feet[0][1]) * share) * (1 - up) + (heads[0][1] + (heads[1][1] - heads[0][1]) * share) * up;
      return [x, height, z];
    }
    let axis = 0;
    if (way === "e" || way === "w") {
      axis = 1;
    }
    const cuts = mine.map((hole) => {
      const first = (hole.from - side.from[axis]) / (side.to[axis] - side.from[axis]);
      const second = (hole.to - side.from[axis]) / (side.to[axis] - side.from[axis]);
      return { from: Math.max(0.01, Math.min(first, second)), to: Math.min(0.99, Math.max(first, second)), bottom: hole.bottom, top: hole.top };
    });
    const shares = [0, 1];
    const heights = [bottom, top];
    for (const cutOut of cuts) {
      shares.push(cutOut.from, cutOut.to);
      heights.push(Math.max(bottom, cutOut.bottom), Math.min(top, cutOut.top));
    }
    shares.sort((first, second) => { return first - second; });
    heights.sort((first, second) => { return first - second; });
    for (let across = 0; across < shares.length - 1; across += 1) {
      for (let up = 0; up < heights.length - 1; up += 1) {
        const [from, to, low2, high2] = [shares[across], shares[across + 1], heights[up], heights[up + 1]];
        if (to - from < 0.0001 || high2 - low2 < 0.001) {
          continue;
        }
        const middle = (from + to) / 2;
        const half = (low2 + high2) / 2;
        const isOpen = cuts.some((cutOut) => { return middle > cutOut.from && middle < cutOut.to && half > cutOut.bottom && half < cutOut.top; });
        if (isOpen) {
          continue;
        }
        yard.face([placeAt(to, low2, false), placeAt(from, low2, false), placeAt(from, high2, false), placeAt(to, high2, false)], look);
        if (thick > 0) {
          yard.face([placeAt(from, low2, true), placeAt(to, low2, true), placeAt(to, high2, true), placeAt(from, high2, true)], innerLook);
        }
      }
    }
    if (thick <= 0) {
      return;
    }
    // The edges of the holes, with a frame round them.
    for (const cutOut of cuts) {
      const corners = [[cutOut.from, cutOut.bottom], [cutOut.to, cutOut.bottom], [cutOut.to, cutOut.top], [cutOut.from, cutOut.top]];
      corners.forEach((corner, spot) => {
        const after = corners[(spot + 1) % 4];
        yard.face([placeAt(corner[0], corner[1], false), placeAt(after[0], after[1], false), placeAt(after[0], after[1], true), placeAt(corner[0], corner[1], true)], LOOKS.iron);
        if (!isPlain) {
          yard.bar(placeAt(corner[0], corner[1], false), placeAt(after[0], after[1], false), 0.36, 0.36, LOOKS.iron, 0.05);
        }
      });
    }
  });
}

// The head of a house whose foot is `low` and that leans in by `lean` metres. Where that is
// more than the bend of a corner the corner would turn inside out, so there it shrinks to a
// tiny bend where the two walls beside it meet.
function leanedIn(low, lean) {
  const head = widened(low, -lean);
  const count = low.length;
  const sides = sidesOf(low);
  const isTurned = sides.map((side, index) => {
    const next = (index + 1) % count;
    const [x, z] = [head[next][0] - head[index][0], head[next][1] - head[index][1]];
    return x * side.along[0] + z * side.along[1] <= 0;
  });
  if (!isTurned.includes(true) || !isTurned.includes(false)) {
    return head;
  }
  for (let start = 0; start < count; start += 1) {
    const before = (start + count - 1) % count;
    if (!isTurned[start] || isTurned[before]) {
      continue;
    }
    let long = 1;
    while (isTurned[(start + long) % count]) {
      long += 1;
    }
    const first = sides[before];
    const second = sides[(start + long) % count];
    const cross = first.along[0] * second.along[1] - first.along[1] * second.along[0];
    if (Math.abs(cross) < 0.05) {
      continue;
    }
    // Where the walls before and after the bend meet.
    const from = head[start];
    const to = head[(start + long) % count];
    const share = ((to[0] - from[0]) * second.along[1] - (to[1] - from[1]) * second.along[0]) / cross;
    const corner = [from[0] + first.along[0] * share, from[1] + first.along[1] * share];
    const feet = [];
    for (let step = 0; step <= long; step += 1) {
      feet.push(low[(start + step) % count]);
    }
    const middle = [0, 1].map((axis) => { return feet.reduce((sum, foot) => { return sum + foot[axis]; }, 0) / feet.length; });
    feet.forEach((foot, step) => {
      head[(start + step) % count] = [corner[0] + (foot[0] - middle[0]) * 0.04, corner[1] + (foot[1] - middle[1]) * 0.04];
    });
  }
  return head;
}

// A house that leans in by `lean` metres toward its top. Options: `holes`, `thick`,
// `innerLook`, `roof` (its look, null for none), `floor` (the look of an inner floor),
// `hasCeiling`, `rim` (the look of a lip round the roof). Returns the head's outline.
export function house(rig, outline, bottom, top, lean, look, options = {}) {
  const { yard } = rig;
  const low = ordered(outline);
  const head = leanedIn(low, lean);
  skin(rig, low, head, bottom, top, look, options);
  let roof = LOOKS.dull;
  if (options.roof !== undefined) {
    roof = options.roof;
  }
  if (roof !== null) {
    yard.level(head, top, roof);
    if (options.thick > 0) {
      yard.level(widened(head, -0.02), top - 0.35, LOOKS.under, true);
    }
  }
  if (options.floor !== undefined) {
    yard.level(low, bottom + 0.06, options.floor);
  }
  if (options.rim !== undefined) {
    const lip = widened(head, 0.22);
    for (const side of sidesOf(lip)) {
      yard.bar([side.from[0], top + 0.05, side.from[1]], [side.to[0], top + 0.05, side.to[1]], 0.5, 0.55, options.rim, 0.1);
    }
  }
  rig.shade.push({ outline: head, top });
  return head;
}

// A painted band round a house between two heights, a hand in front of its wall.
export function band(rig, outline, bottom, top, houseFrom, houseTo, lean, look, out = 0.05) {
  const low = ordered(outline);
  const from = leanedIn(low, lean * (bottom - houseFrom) / (houseTo - houseFrom) - out);
  const to = leanedIn(low, lean * (top - houseFrom) / (houseTo - houseFrom) - out);
  skin(rig, from, to, bottom, top, look);
}

// A sign: part `area` of a sheet of letters on a wall between two foot corners, leaning
// back by `lean` metres. `tint` colours it.
export function sign(rig, from, to, bottom, top, area, tint, lean = 0) {
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  // The wall's outside is to the right of the way from `from` to `to`, seen from above
  // with +z down: letters run from its left to its right.
  const out = [-(to[1] - from[1]) / long, (to[0] - from[0]) / long];
  // The place of a corner, a finger in front of the wall.
  function at(corner, height, back) {
    return [corner[0] + out[0] * (0.07 - back), height, corner[1] + out[1] * (0.07 - back)];
  }
  rig.cut.picture([at(from, bottom, 0), at(to, bottom, 0), at(to, top, lean), at(from, top, lean)], { sheet: area.sheet, tile: 1, colour: tint }, area.box);
}

// A sign on one wall of a leaning house. `wall` is { side: "n", "e", "s" or "w", at (its
// foot's x or z), foot, top, lean }; `from` and `to` run along it as one reads.
export function wallSign(rig, wall, from, to, bottom, top, area, tint) {
  const slope = wall.lean / (wall.top - wall.foot);
  const inward = slope * (bottom - wall.foot);
  let way = 1;
  if (wall.side === "s" || wall.side === "e") {
    way = -1;
  }
  const at = wall.at + way * inward;
  const back = slope * (top - bottom);
  if (wall.side === "n" || wall.side === "s") {
    sign(rig, [from, at], [to, at], bottom, top, area, tint, back);
  } else {
    sign(rig, [at, from], [at, to], bottom, top, area, tint, back);
  }
}


export const HIGH_SIGNS = SIGNS_HIGH;
export const LOW_SIGNS = SIGNS_LOW;
export const MORE_SIGNS = SIGNS_MORE;
export const BLACK_PAINT = [0.05, 0.06, 0.055];
export const WHITE_PAINT = [0.82, 0.85, 0.78];
export const RED_PAINT = [0.62, 0.06, 0.08];
export const SAND_PAINT = [0.74, 0.62, 0.34];

/* ------------------------------------------------------------------ */
/* Hulls and legs                                                       */
/* ------------------------------------------------------------------ */

// The hull a deck stands on: a slab with plates, a belt of trusses under it, and the
// hull's sides leaning in to a flat bottom. `options`: `depth` of the hull, `inset` at
// its foot, `look`, `belt` (metres of open truss, 0 for none), `ports` (whether it has a
// row of them), `deckLook`, `holes` (round shafts: { x, z, radius }).
export function hull(rig, outline, deck, options) {
  const { yard } = rig;
  const { depth, inset, look, belt = 0, deckLook = LOOKS.deck, edge = LOOKS.steel } = options;
  const corners = ordered(outline);
  yard.level(corners, deck, deckLook);
  yard.sides(corners, deck - 0.45, deck, edge);
  const top = deck - 0.45 - belt;
  if (belt > 0) {
    yard.level(corners, deck - 0.45, LOOKS.under, true);
    const inner = widened(corners, -1.1);
    yard.sides(inner, top, deck - 0.45, LOOKS.iron, 0.6);
    const ring = widened(corners, -0.25);
    for (const side of sidesOf(ring)) {
      truss(rig, [side.from[0], deck - 0.55, side.from[1]], [side.to[0], deck - 0.55, side.to[1]], belt, LOOKS.steel, 3.4);
    }
  }
  const foot = widened(corners, -inset);
  // The sides, foot first, so that they lean out toward the deck.
  skin(rig, foot, corners, top - depth, top, look);
  yard.level(corners, top, LOOKS.iron);
  yard.level(foot, top - depth, LOOKS.under, true);
  // Beams under the flat bottom.
  if (rig.level > 0) {
    let [left, right, near, far] = [Infinity, -Infinity, -Infinity, Infinity];
    for (const [x, z] of foot) {
      left = Math.min(left, x);
      right = Math.max(right, x);
      far = Math.min(far, z);
      near = Math.max(near, z);
    }
    for (let x = left + 6; x < right - 5; x += 9) {
      const reach = spanAt(foot, x, 0);
      if (reach !== null) {
        yard.bar([x, top - depth - 0.25, reach[0] + 0.6], [x, top - depth - 0.25, reach[1] - 0.6], 0.55, 0.6, LOOKS.iron, 0.06);
      }
    }
    for (let z = far + 6; z < near - 5; z += 11) {
      const reach = spanAt(foot, z, 1);
      if (reach !== null) {
        yard.bar([reach[0] + 0.6, top - depth - 0.2, z], [reach[1] - 0.6, top - depth - 0.2, z], 0.4, 0.45, LOOKS.rust, 0.05);
      }
    }
  }
  if (options.ports === true) {
    for (const side of sidesOf(corners)) {
      if (side.long < 14) {
        continue;
      }
      const height = top - depth * 0.3;
      const back = inset * 0.3 - 0.05;
      for (let along = 3; along < side.long - 3; along += 3.1) {
        const x = side.from[0] + side.along[0] * along - side.out[0] * back;
        const z = side.from[1] + side.along[1] * along - side.out[1] * back;
        yard.box([x, height - 0.35, z], 0.8, 0.7, 0.16, Math.atan2(side.along[1], side.along[0]), LOOKS.glass);
      }
    }
  }
  rig.shade.push({ outline: corners, top: deck });
}

// Where the line at `at` (x for `axis` 0, z for 1) runs through an outline: [from, to]
// on the other axis, or null.
export function spanAt(outline, at, axis) {
  let least = Infinity;
  let most = -Infinity;
  const other = 1 - axis;
  for (const side of sidesOf(outline)) {
    const [from, to] = [side.from, side.to];
    if ((from[axis] - at) * (to[axis] - at) <= 0 && from[axis] !== to[axis]) {
      const share = (at - from[axis]) / (to[axis] - from[axis]);
      const place = from[other] + (to[other] - from[other]) * share;
      least = Math.min(least, place);
      most = Math.max(most, place);
    }
  }
  if (least > most) {
    return null;
  }
  return [least, most];
}

// One round leg from under a hull down into the sea: a wide flare at the top, red
// paint, and black from where the waves reach.
export function leg(rig, x, z, top, radius, options = {}) {
  const { yard } = rig;
  const { black = 6.4, look = LOOKS.redSteel, flare = 2.1 } = options;
  const sides = [10, 16, 22][rig.level];
  const rings = [[radius, black]];
  // It opens into a round arch under the hull.
  const start = Math.max(black + 0.8, top - radius * 1.7);
  const steps = [3, 5, 7][rig.level];
  for (let step = 0; step <= steps; step += 1) {
    const share = step / steps;
    rings.push([radius * (1 + (flare - 1) * (1 - Math.sqrt(1 - share * share))), start + (top - start) * share]);
  }
  yard.turned([x, z], rings, sides, look);
  yard.turned([x, z], [[radius * 0.99, -16], [radius * 1.01, black]], sides, LOOKS.drowned);
  // Bands of welded plate.
  let bands = [black + 0.2, (black + start) * 0.55];
  if (rig.level === 0) {
    bands = [black + 0.2];
  }
  for (const height of bands) {
    yard.turned([x, z], [[radius, height - 0.22], [radius + 0.14, height - 0.16], [radius + 0.14, height + 0.16], [radius, height + 0.22]], sides, LOOKS.iron);
  }
  rig.legs.push({ x, z, radius });
}

// A round cross pipe between two legs, with a flare at each end and a mesh walkway along
// part of its top.
export function crossPipe(rig, from, to, height, radius, hasWalk) {
  const { yard } = rig;
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const way = [(to[0] - from[0]) / long, (to[1] - from[1]) / long];
  // The place `along` metres from the first leg's middle.
  function at(along, y = height) {
    return [from[0] + way[0] * along, y, from[1] + way[1] * along];
  }
  const sides = [8, 12, 16][rig.level];
  yard.pipe([at(2.2), at(3.4), at(4.4), at(long - 4.4), at(long - 3.4), at(long - 2.2)], [radius * 1.5, radius * 1.2, radius, radius, radius * 1.2, radius * 1.5], sides, LOOKS.redSteel);
  // The round knuckles it hangs by, and the rings where its lengths are welded.
  if (rig.level > 0) {
    for (const along of [2.8, long - 2.8]) {
      const [knuckleX, , knuckleZ] = at(along);
      const rings = [];
      for (let step = 0; step <= 6; step += 1) {
        const angle = (step / 6 - 0.5) * Math.PI;
        rings.push([Math.max(0.02, Math.cos(angle) * radius * 1.75), height + Math.sin(angle) * radius * 1.75]);
      }
      yard.turned([knuckleX, knuckleZ], rings, sides, LOOKS.redSteel);
    }
    const lengths = Math.max(2, Math.round((long - 9) / 5));
    for (let ring = 1; ring < lengths; ring += 1) {
      const along = 4.5 + (long - 9) * ring / lengths;
      yard.pipe([at(along - 0.12), at(along - 0.08), at(along + 0.08), at(along + 0.12)], [radius, radius * 1.07, radius * 1.07, radius], sides, LOOKS.rust);
    }
  }
  if (!hasWalk) {
    return;
  }
  const share = 0.16 + rig.random() * 0.16;
  const start = long * share;
  const end = start + 7.5;
  walkway(rig, at(start, height + radius + 0.22), at(end, height + radius + 0.12), 2.1, false);
  if (rig.level > 0 && long > 26) {
    walkway(rig, at(end + 0.6, height + radius + 0.34), at(end + 6.8, height + radius + 0.2), 2.3, false);
  }
}

/* ------------------------------------------------------------------ */
/* Steelwork                                                            */
/* ------------------------------------------------------------------ */

// A flat truss `deep` metres high under the line from one place to another.
export function truss(rig, from, to, deep, look, gap = 3) {
  const { yard } = rig;
  const long = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  const count = Math.max(1, Math.round(long / gap));
  // The place at a share of the way, `down` metres under it.
  function at(share, down) {
    return [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share - down, from[2] + (to[2] - from[2]) * share];
  }
  const thick = Math.max(0.1, Math.min(0.3, deep * 0.12));
  yard.bar(from, to, thick * 1.3, thick * 1.3, look);
  yard.bar(at(0, deep), at(1, deep), thick * 1.3, thick * 1.3, look);
  for (let index = 0; index < count; index += 1) {
    const [start, end] = [index / count, (index + 1) / count];
    yard.bar(at(start, 0), at(start, deep), thick, thick, look);
    if (rig.level > 0) {
      yard.bar(at(start, 0), at(end, deep), thick * 0.8, thick * 0.8, look);
      yard.bar(at(end, 0), at(start, deep), thick * 0.8, thick * 0.8, look);
    } else if (index % 2 === 0) {
      yard.bar(at(start, 0), at(end, deep), thick, thick, look);
    } else {
      yard.bar(at(end, 0), at(start, deep), thick, thick, look);
    }
  }
}

// A railing along a path of [x, y, z] places, with a gap here and there where it broke.
export function rail(rig, path, look = LOOKS.steel, high = 1.1, broken = 0.06) {
  const { yard, random } = rig;
  for (let index = 0; index < path.length - 1; index += 1) {
    const from = path[index];
    const to = path[index + 1];
    const long = Math.hypot(to[0] - from[0], to[2] - from[2]);
    const count = Math.max(1, Math.round(long / 2.3));
    // The place at a share of the way, `up` metres over it.
    const at = (share, up) => {
      return [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share + up, from[2] + (to[2] - from[2]) * share];
    };
    for (let post = 0; post <= count; post += 1) {
      const lean = (random() - 0.5) * 0.1;
      const top = at(post / count, high);
      yard.bar(at(post / count, 0), [top[0] + lean, top[1], top[2] - lean], 0.1, 0.1, look);
      if (post < count && random() > broken) {
        yard.bar(at(post / count, high), at((post + 1) / count, high), 0.1, 0.1, look);
        yard.bar(at(post / count, high * 0.52), at((post + 1) / count, high * 0.52), 0.06, 0.06, look);
      }
    }
  }
}

// A rail round an outline, a little inside its edge. `skip(x, z)` says where there is none.
export function railRound(rig, outline, height, look, skip) {
  for (const side of sidesOf(widened(outline, -0.2))) {
    const count = Math.max(1, Math.round(side.long / 7));
    for (let index = 0; index < count; index += 1) {
      const from = [side.from[0] + side.along[0] * side.long * index / count, height, side.from[1] + side.along[1] * side.long * index / count];
      const to = [side.from[0] + side.along[0] * side.long * (index + 1) / count, height, side.from[1] + side.along[1] * side.long * (index + 1) / count];
      if (skip !== undefined && skip((from[0] + to[0]) / 2, (from[2] + to[2]) / 2)) {
        continue;
      }
      rail(rig, [from, to], look);
    }
  }
}

// A mesh floor between two places, on two beams, with rails when wanted. All of it can
// be seen from below.
export function walkway(rig, from, to, wide, hasRails, look = LOOKS.grip) {
  const { yard, cut } = rig;
  const long = Math.hypot(to[0] - from[0], to[2] - from[2]);
  const side = [-(to[2] - from[2]) / long * wide / 2, (to[0] - from[0]) / long * wide / 2];
  // The place beside one of the ends.
  function beside(end, share, up = 0) {
    return [end[0] + side[0] * share, end[1] + up, end[2] + side[1] * share];
  }
  cut.face([beside(from, -1), beside(from, 1), beside(to, 1), beside(to, -1)], look);
  for (const share of [-1, 1]) {
    yard.bar(beside(from, share, -0.12), beside(to, share, -0.12), 0.16, 0.3, LOOKS.steel, 0.03);
    if (hasRails) {
      rail(rig, [beside(from, share), beside(to, share)]);
    }
  }
  const count = Math.round(long / 2.6);
  for (let index = 0; index <= count; index += 1) {
    const share = index / Math.max(1, count);
    const middle = [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share - 0.16, from[2] + (to[2] - from[2]) * share];
    yard.bar([middle[0] - side[0], middle[1], middle[2] - side[1]], [middle[0] + side[0], middle[1], middle[2] + side[1]], 0.12, 0.16, LOOKS.iron);
  }
}

// Stairs from a low place to a high one, `wide` metres wide: open steps between two
// beams, and rails.
export function stairs(rig, low, high, wide) {
  const { yard } = rig;
  const long = Math.hypot(high[0] - low[0], high[2] - low[2]);
  const way = [(high[0] - low[0]) / long, (high[2] - low[2]) / long];
  const count = Math.max(2, Math.round((high[1] - low[1]) / [0.55, 0.32, 0.32][rig.level]));
  const half = wide / 2;
  for (const share of [-1, 1]) {
    const across = [-way[1] * half * share, way[0] * half * share];
    yard.bar([low[0] + across[0], low[1] - 0.05, low[2] + across[1]], [high[0] + across[0], high[1] - 0.05, high[2] + across[1]], 0.12, 0.36, LOOKS.steel, 0.02);
    rail(rig, [[low[0] + across[0], low[1] + 0.1, low[2] + across[1]], [high[0] + across[0], high[1] + 0.1, high[2] + across[1]]], LOOKS.steel, 1, 0.02);
  }
  for (let step = 0; step < count; step += 1) {
    const share = (step + 0.5) / count;
    const middle = [low[0] + (high[0] - low[0]) * share, low[1] + (high[1] - low[1]) * (step + 1) / count, low[2] + (high[2] - low[2]) * share];
    yard.box([middle[0], middle[1] - 0.06, middle[2]], long / count * 0.92, 0.36, wide, Math.atan2(way[1], way[0]), LOOKS.steel);
  }
}

// A ladder up a wall, standing off it toward `out`.
export function ladder(rig, x, z, bottom, top, out) {
  const { yard } = rig;
  const side = [-out[1] * 0.28, out[0] * 0.28];
  for (const share of [-1, 1]) {
    yard.bar([x + side[0] * share, bottom, z + side[1] * share], [x + side[0] * share, top, z + side[1] * share], 0.08, 0.08, LOOKS.steel);
  }
  for (let height = bottom + 0.4; height < top; height += 0.45) {
    yard.bar([x - side[0], height, z - side[1]], [x + side[0], height, z + side[1]], 0.07, 0.07, LOOKS.steel);
  }
}

// An upright lattice mast with things hung on it and a blinking lamp on top.
export function mast(rig, x, z, bottom, tall, wide, things = 5) {
  const { yard, random } = rig;
  const steps = Math.max(3, Math.round(tall / (wide * 1.7)));
  // The corner of the mast at a step: it gets thinner upward.
  function at(corner, step) {
    const half = wide / 2 * (1 - 0.55 * step / steps);
    const angle = corner * Math.PI / 2 + Math.PI / 4;
    return [x + Math.cos(angle) * half * 1.41, bottom + tall * step / steps, z + Math.sin(angle) * half * 1.41];
  }
  for (let corner = 0; corner < 4; corner += 1) {
    yard.bar(at(corner, 0), at(corner, steps), 0.16, 0.16, LOOKS.steel);
    for (let step = 0; step < steps; step += 1) {
      yard.bar(at(corner, step), at((corner + 1) % 4, step + 1), 0.08, 0.08, LOOKS.steel);
      if (rig.level > 1) {
        yard.bar(at(corner, step + 1), at((corner + 1) % 4, step + 1), 0.07, 0.07, LOOKS.steel);
      }
    }
  }
  // The cable duct in its middle holds it together from far off.
  yard.bar([x, bottom, z], [x, bottom + tall, z], 0.36, 0.36, LOOKS.iron);
  for (let thing = 0; thing < things; thing += 1) {
    const height = bottom + tall * (0.35 + 0.6 * thing / things);
    const turn = random() * 6.3;
    const out = wide * 0.5 + 0.5 + random() * 0.7;
    const place = [x + Math.cos(turn) * out, height, z + Math.sin(turn) * out];
    yard.bar([x, height, z], place, 0.12, 0.35, LOOKS.steel);
    if (thing % 3 === 0) {
      dish(rig, place, 0.9 + random() * 0.5, turn, 0.1);
    } else if (thing % 3 === 1) {
      yard.box([place[0], height - 0.7, place[2]], 0.5, 1.6, 0.5, turn, LOOKS.cream, 0.05);
    } else {
      for (let rod = -2; rod <= 2; rod += 1) {
        yard.bar([place[0] - 1, height + rod * 0.3, place[2]], [place[0] + 1, height + rod * 0.3, place[2]], 0.06, 0.06, LOOKS.steel);
      }
    }
  }
  yard.bar([x, bottom + tall, z], [x, bottom + tall * 1.22, z], 0.07, 0.07, LOOKS.steel);
  rig.lamps.push({ at: [x, bottom + tall * 1.22, z], colour: "#ff3a20", size: 0.6, blink: 1.2 + random() * 0.6 });
}

// A round bowl that looks toward `turn` (0 is +x) and up by `tilt` (radians), with ribs
// behind it and a horn in front.
export function dish(rig, at, radius, turn, tilt) {
  const { yard } = rig;
  const way = [Math.cos(turn) * Math.cos(tilt), Math.sin(tilt), Math.sin(turn) * Math.cos(tilt)];
  // The place `out` metres in front of the bowl's middle.
  function along(out) {
    return [at[0] + way[0] * out, at[1] + way[1] * out, at[2] + way[2] * out];
  }
  let sides = [6, 9, 12][rig.level];
  let shares = [0.02, 0.6, 1];
  if (radius > 2) {
    sides = [12, 22, 26][rig.level];
    shares = [0.02, 0.35, 0.7, 1];
  }
  const deep = radius * 0.36;
  const path = [];
  const radii = [];
  for (const share of shares) {
    path.push(along(deep * share * share));
    radii.push(radius * share);
  }
  yard.pipe(path, radii, sides, LOOKS.cream);
  // The back of it, a hand behind.
  const back = [];
  const backRadii = [];
  for (const share of shares.slice().reverse()) {
    back.push(along(deep * share * share - radius * 0.05 * (1.3 - share)));
    backRadii.push(radius * share);
  }
  yard.pipe(back, backRadii, sides, LOOKS.steel);
  yard.pipe([along(0), along(radius * 0.8)], [radius * 0.05, radius * 0.03], 4, LOOKS.iron);
  if (radius > 2) {
    yard.pipe([along(-radius * 0.34), along(-0.05)], [radius * 0.12, radius * 0.24], 8, LOOKS.iron, true);
    for (let strut = 0; strut < 3; strut += 1) {
      const angle = strut * 2.094;
      const across = [-Math.sin(turn), 0, Math.cos(turn)];
      const up = [-Math.cos(turn) * Math.sin(tilt), Math.cos(tilt), -Math.sin(turn) * Math.sin(tilt)];
      const rim = along(deep);
      const foot = [0, 1, 2].map((axis) => { return rim[axis] + (across[axis] * Math.cos(angle) + up[axis] * Math.sin(angle)) * radius * 0.9; });
      yard.bar(foot, along(radius * 0.9), 0.12, 0.12, LOOKS.steel);
    }
    yard.pipe([along(radius * 0.82), along(radius * 1.02)], radius * 0.07, 6, LOOKS.iron, true);
  }
}

// A white ball over an aerial, on a drum.
export function radome(rig, x, y, z, radius) {
  const { yard } = rig;
  yard.turned([x, z], [[radius * 0.55, y], [radius * 0.55, y + radius * 0.5]], 10, LOOKS.steel);
  const rings = [];
  const steps = [5, 7, 8][rig.level];
  for (let step = 0; step <= steps; step += 1) {
    const angle = -1.1 + (step / steps) * (Math.PI / 2 + 1.1);
    rings.push([Math.max(0.01, Math.cos(angle) * radius), y + radius * 1.35 + Math.sin(angle) * radius]);
  }
  yard.turned([x, z], rings, [9, 13, 16][rig.level], LOOKS.cream);
}

// An upright tank with rims and a flat lid. `legs` metres of stilts under it.
export function tank(rig, x, z, bottom, top, radius, look, options = {}) {
  const { yard } = rig;
  const { foot = null, footShare = 0.35, legs = 0 } = options;
  const start = bottom + legs;
  const middle = start + (top - start) * footShare;
  let sides = [9, 14, 18][rig.level];
  if (radius > 5) {
    sides += 8;
  }
  let low = look;
  if (foot !== null) {
    low = foot;
  }
  yard.turned([x, z], [[radius, start], [radius, middle]], sides, low);
  yard.turned([x, z], [[radius, middle], [radius, top], [radius * 0.86, top + radius * 0.16], [0.01, top + radius * 0.24]], sides, look);
  for (const height of [start + 0.15, middle, top - 0.1]) {
    yard.turned([x, z], [[radius, height - 0.16], [radius + 0.2, height - 0.1], [radius + 0.2, height + 0.1], [radius, height + 0.16]], sides, LOOKS.steel);
  }
  if (legs > 0) {
    yard.level(ringOutline(x, z, radius, 10), start, LOOKS.under, true);
    for (let post = 0; post < 4; post += 1) {
      const angle = post * Math.PI / 2 + 0.6;
      yard.bar([x + Math.cos(angle) * radius * 0.8, bottom, z + Math.sin(angle) * radius * 0.8], [x + Math.cos(angle) * radius * 0.8, start, z + Math.sin(angle) * radius * 0.8], 0.35, 0.35, LOOKS.iron, 0.04);
    }
  }
  rig.shade.push({ outline: ringOutline(x, z, radius, 8), top });
}

// A round outline.
export function ringOutline(x, z, radius, sides) {
  const outline = [];
  for (let step = 0; step < sides; step += 1) {
    const angle = step / sides * Math.PI * 2;
    outline.push([x + Math.cos(angle) * radius, z + Math.sin(angle) * radius]);
  }
  return outline;
}

/* ------------------------------------------------------------------ */
/* What lies about                                                      */
/* ------------------------------------------------------------------ */

// A cargo crate standing on a floor, with a frame and a lid. `tint` colours it.
export function crate(rig, x, y, z, wide, high, deep, turn, tint = [1, 1, 1]) {
  const { yard } = rig;
  const look = { sheet: CARGO, tile: 1, colour: tint };
  const way = [Math.cos(turn), Math.sin(turn)];
  // The corner at two signs and a height.
  function at(across, back, height) {
    return [x + way[0] * across * wide / 2 - way[1] * back * deep / 2, height, z + way[1] * across * wide / 2 + way[0] * back * deep / 2];
  }
  const all = [0.01, 0.01, 0.99, 0.99];
  const [low, top] = [y, y + high];
  yard.picture([at(-1, 1, low), at(1, 1, low), at(1, 1, top), at(-1, 1, top)], look, all);
  yard.picture([at(1, -1, low), at(-1, -1, low), at(-1, -1, top), at(1, -1, top)], look, all);
  yard.picture([at(1, 1, low), at(1, -1, low), at(1, -1, top), at(1, 1, top)], look, all);
  yard.picture([at(-1, -1, low), at(-1, 1, low), at(-1, 1, top), at(-1, -1, top)], look, all);
  yard.picture([at(-1, 1, top), at(1, 1, top), at(1, -1, top), at(-1, -1, top)], look, [0.05, 0.52, 0.95, 0.97]);
  const thick = Math.min(0.14, high * 0.08);
  for (const across of [-1, 1]) {
    for (const back of [-1, 1]) {
      yard.bar(at(across, back, low), at(across, back, top), thick, thick, LOOKS.iron, thick * 0.2);
    }
    yard.bar(at(across, -1, top), at(across, 1, top), thick, thick, LOOKS.steel, thick * 0.2);
    yard.bar(at(-1, across, top), at(1, across, top), thick, thick, LOOKS.steel, thick * 0.2);
  }
}

// A handful of crates of all sizes round a place, some on top of each other.
export function crates(rig, x, y, z, count, spread) {
  const { random } = rig;
  const tints = [[1, 1, 1], [0.75, 1.05, 1], [1.1, 1.05, 0.9], [0.55, 0.75, 0.75], [1.1, 0.85, 0.6]];
  for (let index = 0; index < count; index += 1) {
    const angle = index * 2.4 + random();
    const away = spread * Math.sqrt(random());
    const wide = 1.1 + random() * 1.3;
    const high = 0.8 + random() * 0.9;
    const turn = Math.round(random() * 4) * 1.5708 + (random() - 0.5) * 0.3;
    const [atX, atZ] = [x + Math.cos(angle) * away, z + Math.sin(angle) * away];
    crate(rig, atX, y, atZ, wide, high, wide * (0.7 + random() * 0.4), turn, tints[Math.floor(random() * 5)]);
    if (random() < 0.35) {
      crate(rig, atX + 0.1, y + high, atZ, wide * 0.7, high * 0.7, wide * 0.6, turn + 0.3, tints[Math.floor(random() * 5)]);
    }
  }
}

// A cable reel lying on its side.
export function reel(rig, x, y, z, radius, turn) {
  const { yard } = rig;
  const way = [Math.cos(turn), Math.sin(turn)];
  const half = radius * 0.7;
  // The place `along` the axle.
  function at(along) {
    return [x + way[0] * along, y + radius, z + way[1] * along];
  }
  for (const end of [-half, half]) {
    yard.pipe([at(end - 0.06), at(end + 0.06)], radius, 14, LOOKS.steel, true);
  }
  yard.pipe([at(-half), at(half)], radius * 0.66, 12, LOOKS.iron);
}

// A canister on its side or upright.
export function canister(rig, x, y, z, radius, long, turn, look) {
  const { yard } = rig;
  const way = [Math.cos(turn) * long / 2, Math.sin(turn) * long / 2];
  yard.pipe([[x - way[0], y + radius, z - way[1]], [x + way[0], y + radius, z + way[1]]], radius, 10, look, true);
  for (const share of [-0.55, 0.55]) {
    yard.pipe([[x + way[0] * (share - 0.06), y + radius, z + way[1] * (share - 0.06)], [x + way[0] * (share + 0.06), y + radius, z + way[1] * (share + 0.06)]], radius * 1.07, 10, LOOKS.iron, true);
  }
}

// Boxes, pipes, vents and rods on a roof. `box` is [fromX, fromZ, toX, toZ].
export function clutter(rig, box, height, count) {
  const { yard, random } = rig;
  for (let index = 0; index < count; index += 1) {
    const x = box[0] + (box[2] - box[0]) * random();
    const z = box[1] + (box[3] - box[1]) * random();
    const kind = random();
    const size = 0.5 + random() * 1.3;
    if (kind < 0.4) {
      yard.box([x, height, z], size * 1.6, size, size * 1.1, Math.round(random() * 2) * 1.5708, LOOKS.dull, 0.08);
      yard.box([x, height + size, z], size * 1.2, 0.14, size * 0.8, 0, LOOKS.iron);
    } else if (kind < 0.62) {
      yard.pipe([[x, height, z], [x, height + size * 0.9, z], [x + 0.35, height + size * 1.15, z], [x + 0.75, height + size * 1.1, z]], 0.24, 8, LOOKS.steel, true);
    } else if (kind < 0.82) {
      yard.pipe([[x, height + 0.3, z], [x + 3 + random() * 4, height + 0.3, z]], 0.16, 6, LOOKS.steel);
      yard.box([x + 1, height, z], 0.2, 0.3, 0.5, 0, LOOKS.iron);
    } else {
      yard.bar([x, height, z], [x, height + 1.6 + random() * 3, z], 0.07, 0.07, LOOKS.steel);
    }
  }
}

// A lamp strip from one place to another, with its housing. It lights the floor under it
// when `pool` is above 0.
export function strip(rig, from, to, look = LOOKS.lamp, pool = 0) {
  const { yard } = rig;
  yard.bar(from, to, 0.24, 0.12, look);
  yard.bar([from[0], from[1] + 0.12, from[2]], [to[0], to[1] + 0.12, to[2]], 0.38, 0.14, LOOKS.iron, 0.03);
  if (pool > 0) {
    const count = Math.max(1, Math.round(Math.hypot(to[0] - from[0], to[2] - from[2]) / 5));
    for (let index = 0; index < count; index += 1) {
      const share = (index + 0.5) / count;
      rig.pools.push({ x: from[0] + (to[0] - from[0]) * share, z: from[2] + (to[2] - from[2]) * share, size: pool, light: 0.75 });
    }
  }
}

// A round pipe that runs along a list of places, held by clamps.
export function pipeRun(rig, path, radius, look = LOOKS.steel) {
  const { yard } = rig;
  let sides = [6, 8, 8][rig.level];
  if (radius > 0.6 && rig.level > 0) {
    sides = 14;
  }
  yard.pipe(path, radius, sides, look, true);
  for (let index = 0; index < path.length - 1; index += 1) {
    const [from, to] = [path[index], path[index + 1]];
    const long = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
    const count = Math.floor(long / [8, 4, 4][rig.level]);
    for (let clamp = 1; clamp <= count; clamp += 1) {
      const share = clamp / (count + 1);
      const share2 = share + 0.18 / long;
      // The places a clamp runs between.
      const at = (part) => {
        return [from[0] + (to[0] - from[0]) * part, from[1] + (to[1] - from[1]) * part, from[2] + (to[2] - from[2]) * part];
      };
      yard.pipe([at(share), at(share2)], radius * 1.12, sides, LOOKS.iron, true);
    }
  }
}

// A terminal with a lit screen, looking toward `turn`.
export function terminal(rig, x, y, z, turn, size = 1) {
  const { yard } = rig;
  const way = [Math.cos(turn), Math.sin(turn)];
  yard.box([x, y, z], 0.5 * size, 1.1 * size, 1.2 * size, turn, LOOKS.iron, 0.05);
  // A corner of the screen, tipped back.
  function at(side, up) {
    return [x + way[0] * (0.34 - up * 0.2) * size + way[1] * side * 0.5 * size, y + (1.12 + up * 0.7) * size, z + way[1] * (0.34 - up * 0.2) * size - way[0] * side * 0.5 * size];
  }
  yard.picture([at(-1, 0), at(1, 0), at(1, 1), at(-1, 1)], LOOKS.screen, [0.02, 0.02, 0.98, 0.98]);
  yard.box([x, y + 1.1 * size, z], 0.24 * size, 0.8 * size, 1.14 * size, turn, LOOKS.iron, 0.04);
}

// Explore: the front of the gallery in the west of the Courtyard in the Tower of
// Destiny 2: thick posts that spread out under its roof, the navy foot of the wall, and
// the gilt figure in its niche between two terminals.
import { GALLERY, LEVELS } from "./tower-two-plan.js";
import { DECK } from "./tower-two-court-plan.js";
import { add } from "./tower-two-welder.js";
import { PAINTS, archBand, archWall, crate, ivy, look, lump, patch, plane, signOn, slab } from "./tower-two-parts.js";
import { GILT } from "./tower-two-court-parts.js";

const TOP = LEVELS.roof - 0.7;
const STONE = look("facade", [0.5, 0.485, 0.48], 0.9);
const NAVY = look("facade", [0.2, 0.225, 0.42], 0.9);
const SOFFIT = look("facade", [0.46, 0.45, 0.45], 0.7);
// How high the navy reaches.
const LINE = 2.05;
// The solid part of the front, from z to z, and how deep it stands back.
export const FACADE = { back: 20.6, front: DECK.back, x: GALLERY.front - 0.7, inner: GALLERY.front - 2.5 };

// A post whose head bends outwards to the edge of the roof. `at` is the z of its middle.
function flaredPost(w, at, wide, x) {
  const half = wide / 2;
  const profile = [[0, 0], [0.02, LINE], [0.02, 3.1], [0.12, 3.7], [0.4, 4.3], [0.86, 4.7], [1.2, TOP]];
  const reach = GALLERY.front + 0.62 - x;
  const rows = profile.map(([out, y]) => {
    const front = x + 0.16 + Math.min(out, 1.2) * (reach / 1.2) * 0.92;
    const more = out * 0.28;
    return [[x - 0.5, y, at + half + more], [front, y, at + half + more], [front, y, at - half - more], [x - 0.5, y, at - half - more]];
  });
  w.skin(rows, STONE, { sharp: 0.7, lookAt: (row) => {
    if (row === 0) {
      return NAVY;
    }
    return STONE;
  } });
}

// A wide opening between two posts with round upper corners, on a plane.
function wideBay(w, on, wide, high, round) {
  const steps = [3, 5, 8][w.detail];
  for (const side of [0, 1]) {
    const line = [];
    for (let index = 0; index <= steps; index += 1) {
      const turn = (index / steps) * (Math.PI / 2);
      line.push([round * (1 - Math.cos(turn)), high - round + round * Math.sin(turn)]);
    }
    const spot = ([u, v], deep) => {
      if (side === 0) {
        return on(u, v, deep);
      }
      return on(wide - u, v, deep);
    };
    for (let index = 0; index < steps; index += 1) {
      const [one, two] = [line[index], line[index + 1]];
      w.quad(spot(one, 0), spot(two, 0), spot([two[0], high], 0), spot([one[0], high], 0), STONE, [one, two, [two[0], high], [one[0], high]]);
      w.quad(spot(one, 0), spot(two, 0), spot(two, -1), spot(one, -1), STONE);
    }
  }
}

// A slim terminal of steel with lit panels, and the bent lamp over it. Gives its shine.
function terminal(w, on, u) {
  const shine = [];
  const white = look("steel", [0.74, 0.76, 0.78]);
  const lamp = look("lamp", [0.94, 0.98, 1], 0.9);
  lump(w, on, [u - 0.4, u + 0.4, 0, 3.05], 0, 0.2, PAINTS.steel(0.8));
  for (const side of [-0.42, 0.34]) {
    lump(w, on, [u + side, u + side + 0.08, 0, 3.3], 0, 0.3, white);
  }
  lump(w, on, [u - 0.42, u + 0.42, 2.92, 3.06], 0, 0.42, white);
  patch(w, on, [u - 0.32, u + 0.32, 2.84, 2.9], lamp, 0.3);
  signOn(w, on, [u - 0.31, u + 0.31, 1.35, 2.78], 0.22, "console", [0.32, 0.35, 0.4]);
  lump(w, on, [u - 0.31, u + 0.31, 0.92, 1.24], 0.2, 0.36, look("lamp", [1, 0.62, 0.34], 0.62));
  lump(w, on, [u - 0.31, u + 0.31, 0, 0.82], 0.2, 0.44, white);
  // The bent arm of the lamp comes down from the roof.
  w.pipe([on(u, TOP - 0.05, 1.7), on(u, TOP - 0.36, 1.6), on(u, 4.2, 0.62), on(u, 3.9, 0.56)], 0.05, white, [5, 6, 8][w.detail]);
  w.turned(on(u, 3.92, 0.56), [0, -1, 0], [[0, 0.07], [0.1, 0.26], [0.16, 0.27], [0.17, 0.02]], [8, 12, 16][w.detail], white);
  w.turned(on(u, 3.745, 0.56), [0, -1, 0], [[0, 0.2], [0.02, 0.01]], [8, 12, 16][w.detail], lamp);
  shine.push([...on(u, 3.6, 0.6), 1.7, 0.96, 0.98, 1, 0.4], [...on(u, 1.1, 0.6), 0.9, 1, 0.62, 0.34, 0.3]);
  return shine;
}

// The gilt figure: a robed body with folded arms, a mask with rays and a round disc
// behind its head, on a foot with small bowls.
function figure(w, on, u) {
  const at = on(u, 0.7, -0.2);
  const out = add(on(u, 0, 1), on(u, 0, 0), -1);
  const sides = [8, 12, 18][w.detail];
  lump(w, on, [u - 0.56, u + 0.56, 0, 0.7], -0.7, 0.1, PAINTS.dark());
  lump(w, on, [u - 0.66, u + 0.66, 0.62, 0.74], -0.7, 0.18, GILT);
  w.turned(at, [0, 1, 0], [[0, 0.4], [0.1, 0.38], [0.7, 0.26], [1.05, 0.24], [1.35, 0.34], [1.52, 0.34], [1.62, 0.14], [1.72, 0.12]], sides, GILT);
  w.turned(add(at, [0, 1.7, 0]), [0, 1, 0], [[0, 0.1], [0.1, 0.17], [0.26, 0.17], [0.38, 0.1], [0.42, 0.01]], sides, GILT);
  const away = [-out[2], 0, out[0]];
  for (const side of [-1, 1]) {
    const shoulder = add(add(at, [0, 1.46, 0]), away, side * 0.33);
    const elbow = add(add(add(at, [0, 1.04, 0]), away, side * 0.46), out, 0.12);
    const hand = add(add(add(at, [0, 1.12, 0]), away, side * 0.1), out, 0.34);
    w.bar(shoulder, elbow, 0.15, 0.15, GILT, { hasEnds: true });
    w.bar(elbow, hand, 0.12, 0.12, GILT, { hasEnds: true });
    // Folds of the robe.
    w.bar(add(add(at, [0, 0.9, 0]), away, side * 0.12), add(add(add(at, [0, 0.02, 0]), away, side * 0.24), out, 0.26), 0.08, 0.08, GILT);
  }
  // The disc behind the head with a rim and rays.
  const hub = add(add(at, [0, 1.98, 0]), out, -0.2);
  w.turned(hub, out, [[0, 0.52], [0.05, 0.52], [0.08, 0.44], [0.04, 0.4], [0.04, 0.24], [0.08, 0.2]], [12, 20, 30][w.detail], GILT);
  for (let index = 0; index < [0, 8, 12][w.detail]; index += 1) {
    const turn = (index / [1, 8, 12][w.detail]) * Math.PI * 2;
    const ray = add([0, Math.sin(turn), 0], away, Math.cos(turn));
    w.bar(add(add(hub, ray, 0.24), out, 0.05), add(add(hub, ray, 0.42), out, 0.05), 0.05, 0.04, GILT);
  }
  w.box(add(add(at, [0, 1.12, 0]), out, 0.36), [0.16, 0.3, 0.16], GILT);
}

// The front of the gallery.
export function buildGalleryFront(w) {
  const shine = [];
  const { front, north } = GALLERY;
  // The wide openings in the north, from post to post.
  const places = [north + 0.6, 2.1, 7.2, 12.4, 20.6];
  for (let index = 0; index < places.length - 1; index += 1) {
    const [from, to] = [places[index], places[index + 1]];
    wideBay(w, plane([front, 0, to], [0, -1]), to - from, TOP, 1);
  }
  for (const z of places) {
    flaredPost(w, z, 1, front);
  }
  // The solid part in the south, with its short sides.
  const { back, front: end, x, inner } = FACADE;
  const on = plane([x, 0, end], [0, -1]);
  const long = end - back;
  const middle = long / 2 + 0.1;
  const shape = { at: middle, half: 0.86, spring: 3.1 };
  archWall(w, on, [0, long, 0, TOP], shape, STONE, { deep: 0.9, side: PAINTS.shade(0.8) });
  archBand(w, on, shape, 0.86, 1.06, 0.1, PAINTS.dark(), 0.14);
  patch(w, on, [middle - 0.9, middle + 0.9, 0, 4], look("plaster", [0.62, 0.62, 0.66]), -0.88);
  for (const [from, to] of [[0, middle - 1.06], [middle + 1.06, long]]) {
    patch(w, on, [from, to, 0.01, LINE], NAVY, 0.03);
  }
  for (const side of [-1.02, 0.86]) {
    lump(w, on, [middle + side, middle + side + 0.16, 0, 3.1], -0.05, 0.1, PAINTS.dark());
  }
  figure(w, on, middle);
  shine.push([...on(middle, 3.7, -0.1), 1.6, 0.9, 0.94, 1, 0.35]);
  // Lamps hidden in the niche light the figure from both sides.
  for (const side of [-0.76, 0.7]) {
    lump(w, on, [middle + side, middle + side + 0.06, 0.8, 3.1], -0.82, -0.76, look("lamp", [0.86, 0.92, 1], 0.7));
  }
  for (const u of [middle - 2.35, middle + 2.35]) {
    shine.push(...terminal(w, on, u));
  }
  const behind = plane([inner, 0, back], [0, 1]);
  patch(w, behind, [0, long, 0, TOP], PAINTS.shade(0.4));
  for (const [z, way] of [[back, -1], [end, 1]]) {
    let start = x;
    if (way > 0) {
      start = inner;
    }
    const side = plane([start, 0, z], [way, 0]);
    patch(w, side, [0, x - inner, 0, LINE], NAVY);
    patch(w, side, [0, x - inner, LINE, TOP], STONE);
  }
  for (const z of [back + 0.5, back + 2.35, end - 2.55, end - 0.5]) {
    flaredPost(w, z, 0.7, x);
  }
  // The ceiling between the wall and the edge of the roof.
  slab(w, inner, front, DECK.back - 0.001, DECK.back - 5, TOP - 0.02, SOFFIT);
  // Long strands of ivy hang from the edge all along it.
  const edge = GALLERY.front + 0.9;
  for (const [from, to, high, seed] of [[33.4, 27.6, 1.3, 271], [27.6, 21, 1.9, 272], [21, 14.6, 1.5, 273], [13, 5, 2, 274], [5, -3.4, 1.4, 275]]) {
    ivy(w, [edge, LEVELS.roof + 0.74, from], [edge, LEVELS.roof + 0.74, to], high, [1, 0, 0], look("leaf", [0.38, 0.5, 0.2]), seed);
  }
  // A counter with parcels in the dark behind the wide opening.
  crate(w, [front - 1.4, 0, 11.4], [1, 1, 1.3], PAINTS.blue(0.6), 0.1);
  crate(w, [front - 1.5, 1, 11.5], [0.7, 0.6, 0.8], PAINTS.orange(0.6), 0.4);
  crate(w, [front - 1.4, 0, 21.3], [1, 1.2, 0.9], PAINTS.white(0.6), 0);
  return shine;
}

// Explore: what people (or the Nine) built in the Valley, in Eternity: the white
// slab you start on, and across the lake the wreck of marble and dull gold: a round
// floor, the beam that reaches over the water, two great broken prows, blocks,
// gold balls, bronze posts, the low disc with its floating ball, and beside it the
// leaning grey tower. All of it is cut stone, worn and chipped, with every side.
//
// Places at the wreck are written [right, height, ahead], as somebody sees them who
// comes along the beam (wreckPlace in valley-eternity-around-plan.js).

import { countFor } from "../../fishing/scene-parts.js";
import { KINDS, addBall, addBar, addBlock, addRock, addShard } from "./valley-eternity-around-shapes.js";
import { BEAM, DISC, FLOOR, MIDDLE, SLAB, SLAB_TOP, wreckPlace } from "./valley-eternity-around-plan.js";

const GOLD = [0.55, 0.46, 0.29, 0];
const DARK_GOLD = [0.33, 0.30, 0.25, 0];
const BRONZE = [0.50, 0.47, 0.36, 0];
const OCHRE = [0.655, 0.64, 0.49, 0.88];
const ROSE = [0.90, 0.62, 0.80, 0.42];
const VIOLET = [0.60, 0.58, 0.88, 0.32];
const GREY = [0.35, 0.51, 0.70, 0.72];
const DARK_GREY = [0.27, 0.41, 0.58, 0.8];
const UNDER = [0.13, 0.19, 0.27, 0.86];
const DULL_GOLD = [0.40, 0.38, 0.33, 0];
const INNER_DARK = [0.10, 0.16, 0.26, 0.9];
const CABLE = [0.90, 0.58, 0.24, 0.25];
const CABLE_BRIGHT = [0.93, 0.68, 0.40, 0.9];

/* ------------------------------------------------------------------ */
/* Helpers                                                              */
/* ------------------------------------------------------------------ */

// How much larger what stands up at the wreck is than it was first measured, sideways
// and in height: from the slab it would look too small.
const SPREAD = 1.2;
// How far behind the middle of the floor the four posts stand.
const POSTS_AHEAD = 35.5;

// A place of the prows, posts, balls and what belongs to them.
function highPlace(right, height, ahead) {
  return wreckPlace(right * SPREAD, 1 + (height - 1) * SPREAD, ahead);
}

// Eight such corners, ready for addBlock().
function highPlacesOf(corners) {
  return corners.map((corner) => { return highPlace(corner[0], corner[1], corner[2]); });
}

// Eight corners at the wreck from [right, height, ahead], ready for addBlock().
function placesOf(corners) {
  return corners.map((corner) => { return wreckPlace(corner[0], corner[1], corner[2]); });
}

// A block between two rights, two heights and two aheads, with its corners pushed a
// little out of true by `skew`, so that no two edges run alike.
function blockOf(random, fromRight, toRight, bottom, top, fromAhead, toAhead, skew) {
  const push = () => { return (random() - 0.5) * 2 * skew; };
  const corners = [];
  for (const height of [bottom, top]) {
    for (const [right, ahead] of [[fromRight, fromAhead], [toRight, fromAhead], [toRight, toAhead], [fromRight, toAhead]]) {
      corners.push([right + push(), height + push() * 0.7, ahead + push()]);
    }
  }
  return placesOf(corners);
}

// Adds a flat plate with any outline: `outline` rows of [x, z], from `bottom` to
// `top`, its edge worn, its top cut into squares of about `cell`.
function addPlate(heap, outline, bottom, top, look) {
  const { kind = KINDS.marble, paint = null, sidePaint = paint, wear = 0.14 } = look;
  let middleX = 0;
  let middleZ = 0;
  for (const corner of outline) {
    middleX += corner[0] / outline.length;
    middleZ += corner[1] / outline.length;
  }
  heap.choose(middleX, middleZ);
  // Its edge in short pieces, so that it can be chipped.
  const edge = [];
  outline.forEach((from, index) => {
    const to = outline[(index + 1) % outline.length];
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const pieces = Math.max(1, Math.round(long / 1.3));
    for (let piece = 0; piece < pieces; piece += 1) {
      const share = piece / pieces;
      const isCorner = piece === 0;
      let chip = 0.05 + 0.1 * Math.abs(Math.sin(from[0] * 3.1 + piece * 2.3 + from[1]));
      if (!isCorner && Math.sin(piece * 5.7 + from[1] * 1.9) > 0.72) {
        chip = 0.42;
      }
      edge.push([from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share, chip, (to[1] - from[1]) / long, -(to[0] - from[0]) / long]);
    }
  });
  let side = 1;
  if ((edge[0][0] - middleX) * edge[0][3] + (edge[0][1] - middleZ) * edge[0][4] < 0) {
    side = -1;
  }
  const rings = [1, 0.965, 0.72, 0.42, 0];
  const tops = rings.map((share, ring) => {
    return edge.map((spot) => {
      let inward = 0;
      let lower = 0;
      let facing = [0, 1, 0];
      if (ring === 0) {
        inward = wear * 0.5 + spot[2] * 0.4;
        lower = wear * 0.6 + spot[2] * 0.5;
        facing = [spot[3] * side * 0.7, 0.7, spot[4] * side * 0.7];
      }
      return heap.add([middleX + (spot[0] - middleX) * share - spot[3] * side * inward, top - lower, middleZ + (spot[1] - middleZ) * share - spot[4] * side * inward], facing, paint, 1, kind, Number(ring === 0));
    });
  });
  for (let ring = 0; ring < rings.length - 1; ring += 1) {
    joinRings(heap, tops[ring], tops[ring + 1]);
  }
  const walls = [[top - wear * 1.6, 1], [(top + bottom) / 2, 0], [bottom, 0]].map(([height, isWorn]) => {
    return edge.map((spot) => { return heap.add([spot[0], height, spot[1]], [spot[3] * side, 0, spot[4] * side], sidePaint, 1, Math.min(kind, KINDS.gold), isWorn * 0.6); });
  });
  joinRings(heap, tops[0], walls[0]);
  joinRings(heap, walls[0], walls[1]);
  joinRings(heap, walls[1], walls[2]);
  const middle = heap.add([middleX, bottom, middleZ], [0, -1, 0], sidePaint, 0.4, KINDS.marble, 0);
  for (let index = 0; index < edge.length; index += 1) {
    heap.triangle(walls[2][index], walls[2][(index + 1) % edge.length], middle);
  }
}

// Joins two rings of corners that have equally many.
function joinRings(heap, outer, inner) {
  for (let index = 0; index < outer.length; index += 1) {
    const next = (index + 1) % outer.length;
    heap.triangle(outer[index], outer[next], inner[index]);
    heap.triangle(outer[next], inner[next], inner[index]);
  }
}

// The outline of a circle.
function circle(middleX, middleZ, radius, corners) {
  const outline = [];
  for (let step = 0; step < corners; step += 1) {
    const angle = (step / corners) * Math.PI * 2;
    outline.push([middleX + Math.cos(angle) * radius, middleZ + Math.sin(angle) * radius]);
  }
  return outline;
}

/* ------------------------------------------------------------------ */
/* The slab and the floor                                               */
/* ------------------------------------------------------------------ */

// The white slab: one long plate, with a few thinner ones broken off behind.
function addSlab(heap, random) {
  addPlate(heap, SLAB, -2.2, SLAB_TOP, { wear: 0.12 });
  for (const [x, z, long, deep, turn, lift, lean] of [[-6, 21.5, 5, 2.6, 0.2, 0.55, 0.12], [8, 23, 6, 3, -0.15, 0.7, -0.1], [24, 17, 4.6, 2.8, 0.5, 0.75, 0.16], [33, 11, 4, 2.6, 1.1, 0.8, -0.14], [-15.5, 9, 2.6, 2, 1.3, 0.3, 0.2], [35, 0, 3.4, 2.2, 1.5, 0.9, 0.1]]) {
    addTurnedBlock(heap, { at: [x, lift, z], half: [long, 0.42 + random() * 0.2, deep], turn, lean: [lean, lean * 0.6 - 0.05] }, { cell: 1.8, wear: 0.09, chips: 0.5 });
  }
}

// A block round a middle, turned about the upright and leaned.
function addTurnedBlock(heap, block, look) {
  const { at, half, turn, lean } = block;
  const corners = [];
  for (const up of [-1, 1]) {
    for (const [across, deep] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) {
      const flatX = across * half[0];
      const flatZ = deep * half[2];
      const height = up * half[1] + flatX * lean[0] + flatZ * lean[1];
      const leanX = flatX - up * half[1] * lean[0];
      const leanZ = flatZ - up * half[1] * lean[1];
      corners.push([at[0] + leanX * Math.cos(turn) + leanZ * Math.sin(turn), at[1] + height, at[2] - leanX * Math.sin(turn) + leanZ * Math.cos(turn)]);
    }
  }
  addBlock(heap, corners, look);
}

// The round ochre floor with its white ring, a step round it, and the long beam:
// its left half white marble, its right half worn ochre.
function addFloor(heap, random, quality) {
  const corners = countFor(quality, 64, 48, 28);
  addPlate(heap, circle(FLOOR.x, FLOOR.z, FLOOR.radius + 0.6, corners), 0.6, FLOOR.top - 0.2, { wear: 0.1 });
  addPlate(heap, circle(FLOOR.x, FLOOR.z, FLOOR.radius, corners), 0.9, FLOOR.top, { kind: KINDS.floor, sidePaint: null, wear: 0.08 });
  const { halfWide, bottom, top, from, to } = BEAM;
  // The beam: two halves side by side, each in one great length.
  for (const [fromRight, toRight, paint] of [[-halfWide, -0.012, null], [0.012, halfWide, OCHRE]]) {
    // Seen from the slab, its long side lies in deep shade.
    let sides = null;
    if (paint === OCHRE) {
      sides = [null, null, null, UNDER, null, null];
    }
    addBlock(heap, placesOf([[fromRight, bottom, from], [toRight, bottom, from], [toRight, bottom, to], [fromRight, bottom, to], [fromRight, top, from], [toRight, top, from], [toRight, top, to], [fromRight, top, to]]), { paint, paints: sides, wear: 0.03, chips: 0.16, cell: 1.9 });
  }
  // Blocks under it, down on the lake's bed.
  for (const ahead of [-49, -36, -23, -13]) {
    addBlock(heap, blockOf(random, -1.3, 1.3, -4.5, bottom + 0.25, ahead, ahead + 4.6, 0.25), { paint: GREY, cell: 2.4, wear: 0.12, chips: 0.5 });
  }
}

/* ------------------------------------------------------------------ */
/* The great prows and the blocks                                       */
/* ------------------------------------------------------------------ */

// The prow on the left: a long horn of marble that climbs from the heap of rubble on
// the left up to its tip on the right, with a strip of gold along it, and orange
// cables. The one on the right points back at it.
function addProws(heap, random) {
  // Its root is a broken heap of cut stone, every piece with slanting sides.
  addBlock(heap, highPlacesOf([[-13.6, 2.2, 11.6], [-4.4, 2.2, 10.6], [-3.4, 3, 16.5], [-13, 3, 16.5], [-11.8, 6.6, 13.4], [-5.6, 8.8, 12.6], [-3.6, 9, 16], [-11.4, 7, 16.4]]), { cell: 1.8, wear: 0.09, chips: 0.6 });
  addBlock(heap, highPlacesOf([[-11.8, 2, 8.4], [-6.2, 2, 7.8], [-5.4, 2, 12.2], [-11, 2, 12.8], [-15.4, 4.4, 8.8], [-7.4, 5.3, 8], [-6.4, 5.5, 11.8], [-14.4, 4.6, 12.8]]), { cell: 1.7, wear: 0.07, chips: 0.5, paints: [null, null, null, GREY, null, null] });
  addBlock(heap, highPlacesOf([[-7.6, 2, 8.6], [-4.6, 2, 7], [-3.4, 2, 10.6], [-6.6, 2, 12], [-6.8, 6.2, 11], [-5.2, 7.4, 10.4], [-4.6, 7.4, 11.4], [-6.4, 6.4, 12]]), { cell: 1.6, wear: 0.06, chips: 0.4 });
  // The horn: a broad white wedge that runs up to its tip, rose underneath, with a
  // strip of gold and orange along its upper edge.
  addBlock(heap, highPlacesOf([[-7.6, 7.2, 10.8], [-2.6, 6.6, 11.8], [-3, 6.6, 16.4], [-7.4, 7.2, 15.6], [3.7, 16.4, 21.2], [4.9, 16.3, 21.6], [4.8, 16.3, 22.6], [3.6, 16.5, 22.4]]), { cell: 1.7, wear: 0.06, chips: 0.35, paints: [null, ROSE, null, ROSE, null, null] });
  addBlock(heap, highPlacesOf([[-8, 7.3, 10.5], [-7.2, 7.3, 10.5], [-7.2, 7.3, 15.8], [-8, 7.3, 15.8], [3.45, 16.8, 20.95], [3.95, 16.75, 21], [3.95, 16.75, 22.7], [3.45, 16.8, 22.7]]), { kind: KINDS.gold, paint: GOLD, cell: 2, wear: 0.03, chips: 0.1 });
  addBlock(heap, highPlacesOf([[-6.7, 7.4, 10.55], [-6.45, 7.4, 10.55], [-6.45, 7.4, 11.4], [-6.7, 7.4, 11.4], [3.98, 16.2, 21], [4.12, 16.2, 21], [4.12, 16.2, 21.6], [3.98, 16.2, 21.6]]), { paint: CABLE_BRIGHT, cell: 2, wear: 0.01, chips: 0 });
  addBlock(heap, highPlacesOf([[3.2, 15.6, 20.9], [5, 15.2, 21.1], [5, 15.2, 22.8], [3.2, 15.6, 22.8], [3.3, 16, 20.9], [5.1, 15.6, 21.1], [5.1, 15.6, 22.8], [3.3, 16, 22.8]]), { kind: KINDS.gold, paint: DARK_GOLD, cell: 2, wear: 0.03, chips: 0.1 });
  // A faceted block that leans on its root.
  addBlock(heap, highPlacesOf([[-2.8, 2, 7.8], [1.4, 2, 7.2], [2.6, 2.2, 12.4], [-2.8, 2.2, 12.6], [-3.4, 4.6, 9.4], [1, 5.6, 10], [2.2, 5.9, 12], [-2.4, 7, 12.2]]), { cell: 1.7, wear: 0.09, chips: 0.5 });
  hangCable(heap, [-2.4, 11.6, 13.4], [2.2, 14.8, 19], 2.6);
  hangCable(heap, [0.4, 14, 17], [3.9, 15.4, 20.6], 3.4);
  hangCable(heap, [-0.6, 12.9, 15.4], [3.2, 15.8, 20.4], 1.7);
  hangCable(heap, [4.4, 15.4, 21.6], [6.6, 21, POSTS_AHEAD - 0.6], 4);
  hangCable(heap, [5.4, 10.4, 19], [9, 5.1, 33], 1.2);
  // The prow on the right, its point toward the left, rose underneath.
  addBlock(heap, highPlacesOf([[8.2, 5.8, 16.6], [11.6, 6.2, 16.6], [11.8, 6.2, 20.4], [8.4, 5.8, 20.4], [5.2, 10.2, 18.8], [5.9, 10.9, 18.8], [5.9, 10.9, 20], [5.2, 10.2, 20]]), { cell: 1.6, wear: 0.06, chips: 0.35, paints: [null, null, null, null, null, ROSE] });
  addBlock(heap, highPlacesOf([[11.5, 6.1, 16.4], [12, 6.4, 16.4], [12.1, 6.4, 20.6], [11.6, 6.1, 20.6], [5.8, 10.8, 18.6], [6, 11.1, 18.6], [6, 11.1, 20.2], [5.8, 10.8, 20.2]]), { kind: KINDS.gold, paint: GOLD, cell: 2, wear: 0.03, chips: 0.1 });
  addBlock(heap, highPlacesOf([[9.4, 3.5, 16.6], [15.9, 3.4, 16], [16.6, 3.4, 23], [9.8, 3.5, 23], [9.9, 6.2, 17], [16, 6.6, 16.6], [16.6, 6.4, 22.6], [10.2, 6.3, 22.6]]), { cell: 1.8, wear: 0.12, chips: 0.6, paints: [null, ROSE, null, null, null, null] });
  hangCable(heap, [6, 10.7, 18.5], [9, 8.3, 16.9], 0.9);
  hangCable(heap, [7.4, 9.6, 17.8], [11.6, 6.3, 16.2], 0.8);
  hangCable(heap, [6.2, 10.8, 19.2], [12.5, 15, POSTS_AHEAD - 0.6], 4.6);
  addBlock(heap, blockOf(random, 15.5, 20.5, 1.2, 4.2, 14, 20, 0.5), { cell: 2, wear: 0.12, chips: 0.6, paint: GREY });
}

// Hangs one orange cable between two places at the wreck, `sag` metres deep.
function hangCable(heap, from, to, sag) {
  const points = [];
  for (let part = 0; part <= 12; part += 1) {
    const share = part / 12;
    points.push(highPlace(from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share - sag * 4 * share * (1 - share), from[2] + (to[2] - from[2]) * share - 0.3 * Math.sin(share * Math.PI)));
  }
  addBar(heap, points, () => { return 0.085; }, 5, { paint: CABLE });
}

// The marble blocks that lie round the floor, and the shards between them.
function addBlocks(heap, random) {
  const plain = { cell: 1.7, wear: 0.09, chips: 0.5 };
  // Left of the way in: a front block and a higher one behind it.
  addBlock(heap, placesOf([[-9.4, 1.6, -9.6], [-3.4, 1.6, -9.2], [-3, 1.6, -4.4], [-8.8, 1.6, -4], [-10.8, 3.7, -9.4], [-4.8, 3.9, -9], [-4.5, 3.8, -4.6], [-10.4, 3.7, -4.2]]), plain);
  addBlock(heap, placesOf([[-11.4, 1.6, -2.6], [-6.8, 1.6, -2.2], [-6.2, 1.6, 3.4], [-11, 1.6, 3], [-12, 4.7, -2.4], [-8.4, 4.9, -2], [-7.8, 4.7, 3], [-11.6, 4.5, 2.8]]), plain);
  // Right of it: a long low one with a rose end, one behind it, a tall one further in.
  addBlock(heap, placesOf([[3.8, 1.5, -11.4], [10.8, 1.5, -10.6], [10.4, 1.5, -6.6], [3.6, 1.5, -7.2], [1.9, 4, -11.3], [8.9, 3.9, -10.4], [8.5, 3.9, -6.9], [1.8, 3.9, -7.4]]), { cell: 1.6, wear: 0.09, chips: 0.5, paints: [null, null, null, null, null, ROSE] });
  addBlock(heap, placesOf([[8.4, 1.5, -3.6], [13.6, 1.5, -2.4], [13, 1.5, 2.6], [8, 1.5, 1.6], [7.2, 5, -3.4], [11.8, 4.7, -2.4], [11.2, 4.7, 2.2], [6.8, 5, 1.4]]), { cell: 1.6, wear: 0.1, chips: 0.6, paints: [null, null, null, null, null, VIOLET] });
  addBlock(heap, placesOf([[4, 2, 7.8], [7.6, 2, 6.8], [8.8, 2.2, 11.6], [4.4, 2.2, 12], [2.6, 4.4, 8.6], [9.6, 5.4, 8.2], [9, 5.6, 11.2], [3.8, 6, 11.6]]), plain);
  // Shards that stand on end in the middle, like broken teeth.
  for (const [right, ahead, wide, tall, lean] of [[1.2, 7.4, 0.8, 3.6, 0.5], [2.4, 8.2, 0.7, 2.7, 0.7], [0.2, 8.8, 0.6, 2.2, -0.3], [-2.2, 9, 0.9, 2.9, -0.4]]) {
    addBlock(heap, placesOf([[right - wide, 2, ahead - 0.5], [right + wide, 2, ahead - 0.4], [right + wide, 2, ahead + 0.7], [right - wide, 2, ahead + 0.6], [right - wide * 0.4 + lean, 2 + tall, ahead - 0.2], [right + wide * 0.25 + lean, 2 + tall * 0.86, ahead - 0.2], [right + wide * 0.25 + lean, 2 + tall * 0.86, ahead + 0.4], [right - wide * 0.4 + lean, 2 + tall, ahead + 0.4]]), { cell: 1.1, wear: 0.05, chips: 0.25, paints: [null, null, null, ROSE, null, null] });
  }
  // Shards at the beam's lake end, and small broken ones all about.
  for (const [right, height, ahead, size] of [[-3.4, 0.1, -55, 0.9], [2.9, 0, -53, 0.8], [-3, 0.1, -46.5, 0.6], [3.3, 0.1, -33, 0.7], [-3.3, 0.2, -14, 0.9], [4.2, 1.9, -13.4, 0.8], [-6, 2, -11.8, 0.7], [-12.8, 2, -7, 1.1], [13, 2, -7.6, 1.1], [-13.6, 2, 5, 1.4], [15, 2, 5, 1.2], [1.6, 2.7, 4.4, 0.45], [-4.4, 2.7, 6, 0.5], [6, 2.7, 3.6, 0.4], [-16.5, 2, -1, 1.2], [17.4, 2, 10, 1.4], [-9.4, 3.6, 6.4, 1], [10.6, 2.6, 13, 1.2]]) {
    const at = wreckPlace(right, height, ahead);
    addTurnedBlock(heap, { at, half: [size * (0.8 + random()), size * (0.35 + random() * 0.4), size * (0.6 + random() * 0.5)], turn: random() * 3, lean: [random() * 0.7 - 0.35, random() * 0.7 - 0.35] }, { cell: 1.2, wear: 0.06, chips: 0.3 });
  }
}

/* ------------------------------------------------------------------ */
/* Gold and bronze                                                      */
/* ------------------------------------------------------------------ */

// The paint of the wreck's gold balls: a dark blue band round the middle.
function bandedGold(way) {
  if (Math.abs(way[1] - 0.05) < 0.24) {
    return [0.16, 0.24, 0.42, 0.9];
  }
  return GOLD;
}

// The dark gold bar on the left with the toothed wall under it, balls on both sides,
// four bronze posts far behind and the broken wheel between them.
function addGold(heap, random, quality) {
  const ball = countFor(quality, 3, 3, 2);
  const sides = countFor(quality, 16, 12, 8);
  addBlock(heap, highPlacesOf([[-22.4, 4.1, 11.4], [-12.4, 4.2, 11], [-12.4, 4.2, 12.4], [-22.4, 4.1, 12.8], [-22.2, 5.1, 11.5], [-12.6, 5.3, 11.1], [-12.6, 5.3, 12.3], [-22.2, 5.1, 12.7]]), { kind: KINDS.gold, paint: DARK_GOLD, cell: 2, wear: 0.05, chips: 0.25 });
  addBlock(heap, highPlacesOf([[-22, 0.9, 12], [-12.6, 0.9, 11.6], [-12.4, 0.9, 15.4], [-21.6, 0.9, 15.8], [-21.8, 4.15, 12.2], [-12.8, 4.2, 11.8], [-12.6, 6, 15.2], [-21.4, 5.6, 15.6]]), { cell: 1.6, wear: 0.1, chips: 0.6, paints: [null, null, ROSE, null, null, null] });
  // Its teeth: a row of upright stones with dark gaps.
  for (let tooth = 0; tooth < 8; tooth += 1) {
    const right = -21.6 + tooth * 1.15;
    addBlock(heap, highPlacesOf([[right, 0.9, 10.9], [right + 0.72, 0.9, 10.9], [right + 0.72, 0.9, 12.4], [right, 0.9, 12.4], [right + 0.04, 3.7 + random() * 0.35, 11.2], [right + 0.68, 3.7 + random() * 0.35, 11.2], [right + 0.68, 4, 12.4], [right + 0.04, 4, 12.4]]), { cell: 1.7, wear: 0.05, chips: 0.25, paint: ROSE });
  }
  for (const [right, height, ahead, radius] of [[-14.8, 7.9, 12.6, 0.62], [-13.3, 8, 12.4, 0.62], [-11.7, 8.2, 12.2, 0.62], [10.8, 7.7, 18.2, 0.56], [12.3, 8.9, 18.2, 0.56], [13.9, 7.2, 18.2, 0.56], [15.5, 7.1, 18.4, 0.56]]) {
    addBall(heap, highPlace(right, height, ahead), radius, ball, KINDS.gold, bandedGold);
  }
  // The posts: thick, a little bent, thinner toward the top, a collar here and there.
  for (const [right, top, foot, lean] of [[-9.9, 27.5, 1.05, -0.4], [-3.6, 25.4, 0.85, 0.35], [6.6, 27.8, 1.0, 0.5], [12.5, 24.6, 0.8, -0.3]]) {
    const points = [];
    for (let part = 0; part <= 9; part += 1) {
      const share = part / 9;
      points.push(highPlace(right + lean * share * share * 3 + Math.sin(share * 7 + right) * 0.1, 0.5 + (top - 0.5) * share, POSTS_AHEAD + Math.cos(share * 5 + right) * 0.12));
    }
    addBar(heap, points, (share) => { return foot * (1 - 0.5 * share) * (1 + 0.16 * Number(Math.sin(share * 21 + right) > 0.86)); }, sides, { paint: BRONZE });
    addBlock(heap, blockOf(random, right - 1.9, right + 1.9, 0.2, 2.7 + random(), POSTS_AHEAD - 1.8, POSTS_AHEAD + 1.8, 0.35), { cell: 1.8, wear: 0.12, chips: 0.5, paint: GREY });
  }
  addWheel(heap, random, sides);
}

// The dark wheel that hangs broken between the posts: a thick ring with a hub, spokes
// and a gap, held by two bent rods.
function addWheel(heap, random, sides) {
  const middle = [3, 13, POSTS_AHEAD];
  const points = [];
  for (let step = 0; step <= 26; step += 1) {
    const angle = 0.9 + (step / 26) * 5.3;
    points.push(highPlace(middle[0] + Math.cos(angle) * 2.8, middle[1] + Math.sin(angle) * 2.8, middle[2] + Math.sin(angle * 2) * 0.15));
  }
  addBar(heap, points, () => { return 0.42; }, Math.max(6, Math.round(sides * 0.6)), { paint: DARK_GOLD });
  addBar(heap, [highPlace(middle[0], middle[1], middle[2] - 0.6), highPlace(middle[0], middle[1], middle[2] + 0.6)], () => { return 1.05; }, sides, { paint: DARK_GOLD });
  for (const angle of [1.3, 2.5, 3.6, 4.8, 5.9]) {
    addBar(heap, [highPlace(middle[0], middle[1], middle[2]), highPlace(middle[0] + Math.cos(angle) * 2.8, middle[1] + Math.sin(angle) * 2.8, middle[2])], () => { return 0.2; }, 6, { paint: BRONZE });
  }
  addBar(heap, [highPlace(-3.4, 15.6, POSTS_AHEAD), highPlace(-0.6, 15, POSTS_AHEAD), highPlace(0.6, 14, POSTS_AHEAD)], () => { return 0.2; }, 6, { paint: BRONZE });
  addBar(heap, [highPlace(7, 12.6, POSTS_AHEAD), highPlace(6.4, 12.4 + random() * 0.2, POSTS_AHEAD), highPlace(5.6, 12.6, POSTS_AHEAD)], () => { return 0.2; }, 6, { paint: BRONZE });
}

/* ------------------------------------------------------------------ */
/* Behind the prows                                                     */
/* ------------------------------------------------------------------ */

// White platforms in steps, with square dark openings, broken stairs and a fan of
// white and ochre slabs, as seen from behind the wreck.
function addPlatforms(heap, random) {
  const look = { cell: 2, wear: 0.09, chips: 0.5 };
  for (const [fromRight, toRight, bottom, top, fromAhead, toAhead] of [[-12, -2.5, 0.6, 3.6, 20, 28], [3.4, 13.4, 0.6, 3.3, 25, 33], [-3, 4.4, 0.6, 2.3, 22, 36], [-13, -4.4, 0.6, 5.4, 29.4, 37.5], [7.4, 15.4, 0.6, 5, 34.6, 39.4]]) {
    addBlock(heap, blockOf(random, fromRight, toRight, bottom, top, fromAhead, toAhead, 0.28), look);
  }
  // The openings: frames of stone with a deep dark inside, on both long sides.
  for (const [right, height, ahead] of [[-10, 3.55, 24], [-5.2, 3.55, 24.6], [6, 3.25, 29], [10.6, 3.2, 29.4], [-8.8, 5.35, 33.2], [11.4, 4.95, 37]]) {
    addFrame(heap, right, height, ahead, 1.5, 1.6);
  }
  // Broken stairs up to the highest platform.
  for (let step = 0; step < 9; step += 1) {
    addBlock(heap, blockOf(random, -3.9 + step * 0.05, 0.9 - step * 0.22, 1, 2.6 + step * 0.4, 28.6 + step * 0.72, 29.5 + step * 0.72, 0.05), { cell: 1.6, wear: 0.05, chips: 0.35 });
  }
  // The fan: slabs that lean further and further over, white and ochre in turn.
  for (let blade = 0; blade < 9; blade += 1) {
    const lean = 0.5 + blade * 0.17;
    const right = 16 + blade * 0.42;
    const long = 7.6 - Math.abs(blade - 3) * 0.55;
    const endRight = right + Math.sin(lean) * long;
    const endUp = 1 + Math.cos(lean) * long;
    let paint = null;
    if (blade % 2 === 1) {
      paint = OCHRE;
    }
    addBlock(heap, placesOf([[right - 0.2, 1, 25], [right + 0.22, 0.9, 25], [right + 0.22, 0.9, 29.4], [right - 0.2, 1, 29.4], [endRight - 0.3, endUp + 0.2, 24.4], [endRight + 0.2, endUp - 0.1, 24.4], [endRight + 0.2, endUp - 0.1, 30], [endRight - 0.3, endUp + 0.2, 30]]), { cell: 1.9, wear: 0.05, chips: 0.35, paint });
  }
  // Tilted slabs along the edges, so that the platforms end in rubble.
  for (const [right, ahead, size] of [[-15, 24, 1.9], [-15.6, 31, 2.2], [15.6, 31, 1.8], [18, 37, 2.2], [0.4, 38.6, 1.7], [-1.4, 20.6, 1.3], [2.6, 23.4, 1.2], [-10.4, 40, 1.8], [10, 41.6, 1.7], [-17, 18, 1.8], [19.6, 21, 1.9]]) {
    addTurnedBlock(heap, { at: wreckPlace(right, 1.7, ahead), half: [size * 1.3, size * 0.42, size * 0.9], turn: random() * 3, lean: [random() * 0.7 - 0.35, random() * 0.6 - 0.3] }, { cell: 1.5, wear: 0.09, chips: 0.5 });
  }
}

// A square opening that stands on a platform: four bars of stone round a dark hollow.
function addFrame(heap, right, height, ahead, half, tall) {
  const look = { cell: 1.7, wear: 0.05, chips: 0.25 };
  const bar = (fromRight, toRight, bottom, top) => {
    addBlock(heap, placesOf([[fromRight, bottom, ahead - 0.9], [toRight, bottom, ahead - 0.9], [toRight, bottom, ahead + 0.9], [fromRight, bottom, ahead + 0.9], [fromRight, top, ahead - 0.9], [toRight, top, ahead - 0.9], [toRight, top, ahead + 0.9], [fromRight, top, ahead + 0.9]]), look);
  };
  bar(right - half, right - half + 0.5, height - 0.1, height + tall);
  bar(right + half - 0.5, right + half, height - 0.1, height + tall);
  bar(right - half - 0.08, right + half + 0.08, height + tall, height + tall + 0.46);
  addBlock(heap, placesOf([[right - half + 0.4, height, ahead - 0.35], [right + half - 0.4, height, ahead - 0.35], [right + half - 0.4, height, ahead + 0.35], [right - half + 0.4, height, ahead + 0.35], [right - half + 0.4, height + tall, ahead - 0.35], [right + half - 0.4, height + tall, ahead - 0.35], [right + half - 0.4, height + tall, ahead + 0.35], [right - half + 0.4, height + tall, ahead + 0.35]]), { cell: 2, wear: 0.01, chips: 0, paint: INNER_DARK });
}

/* ------------------------------------------------------------------ */
/* The tower and the tilted blocks                                      */
/* ------------------------------------------------------------------ */

// The grey tower on the left: it leans, has a square hood that juts out toward the
// lake, and stands on two spread legs with a narrow dark slot between them.
export function addTower(heap, random) {
  const middle = [-46.7, -107.3];
  // The way its face looks: toward the end of the beam.
  const aheadX = 0.41;
  const aheadZ = 0.912;
  const at = (acrossFull, heightFull, outFull) => {
    // It was drawn too large at first.
    const across = acrossFull * 0.72;
    const height = heightFull * 0.72;
    const out = outFull * 0.72;
    const lean = (height - 2) * 0.055;
    return [middle[0] + aheadZ * (across - lean) + aheadX * out, height, middle[1] - aheadX * (across - lean) + aheadZ * out];
  };
  const add = (corners, look) => {
    addBlock(heap, corners.map((corner) => { return at(corner[0], corner[1], corner[2]); }), Object.assign({ cell: 1.9, wear: 0.12, chips: 0.6, paint: GREY }, look));
  };
  // A plain pier on the left, and the back that all of it stands on.
  add([[-8.8, 0.5, 3.4], [-3.4, 0.5, 3], [-3.4, 0.5, -5], [-8.8, 0.5, -5], [-7.4, 29.6, 5.2], [-4.2, 29.6, 5.2], [-4.2, 29.4, -4.6], [-7.4, 29.4, -4.6]], { paint: DARK_GREY });
  add([[-3.6, 0.5, 0.2], [4.4, 0.5, 0.2], [4.4, 0.5, -5], [-3.6, 0.5, -5], [-4.3, 29, 0.6], [5.6, 29, 0.6], [5.6, 29, -4.6], [-4.3, 29, -4.6]], { paint: INNER_DARK });
  // Two tall plates that run down to points, with a slit between them that opens wide
  // half-way down.
  add([[-1.7, 0.6, 3.6], [-0.55, 0.6, 3.6], [-0.55, 0.6, 1.4], [-1.7, 0.6, 1.4], [-4.1, 16.4, 2.6], [-0.65, 16.4, 2.6], [-0.65, 16.4, 0.3], [-4.1, 16.4, 0.3]], { chips: 0.35 });
  add([[0.95, 0.6, 3.4], [2.4, 0.6, 3.4], [2.4, 0.6, 1.2], [0.95, 0.6, 1.2], [0.55, 16.4, 2.6], [4.6, 16.4, 2.6], [4.6, 16.4, 0.3], [0.55, 16.4, 0.3]], { chips: 0.35 });
  add([[-4.1, 16.3, 2.62], [-0.18, 16.3, 2.62], [-0.18, 16.3, 0.3], [-4.1, 16.3, 0.3], [-4.2, 28.8, 1.7], [-0.14, 28.8, 1.7], [-0.14, 28.8, 0.3], [-4.2, 28.8, 0.3]], { chips: 0.2, wear: 0.05 });
  add([[0.12, 16.3, 2.62], [4.6, 16.3, 2.62], [4.6, 16.3, 0.3], [0.12, 16.3, 0.3], [0.1, 28.8, 1.7], [5.5, 28.8, 1.7], [5.5, 28.8, 0.3], [0.1, 28.8, 0.3]], { chips: 0.2, wear: 0.05 });
  // The cheek on the right, deep at the top and nothing at the foot, and the roof.
  add([[2.5, 1, 2.6], [3.4, 1, 2.6], [4.4, 1, -4.8], [3.4, 1, -4.8], [5.4, 29.2, 5.8], [6.1, 29.2, 5.8], [6.1, 29.2, -4.6], [5.4, 29.2, -4.6]]);
  add([[-7.7, 29.2, 5.9], [6.3, 28.9, 6.2], [6.3, 28.7, -4.8], [-7.7, 29, -4.8], [-7.5, 31.4, 5.5], [6.1, 30.1, 6], [6.1, 29.9, -4.6], [-7.5, 31.2, -4.6]], { wear: 0.09 });
  for (const [across, out, size] of [[-9.4, 6.4, 1.8], [8.6, 7.6, 1.6], [2.2, 9.6, 1.3], [-4, 9.4, 1.5], [11.4, 3, 2]]) {
    const spot = at(across, 1.2, out);
    addTurnedBlock(heap, { at: spot, half: [size * 1.3, size * 0.6, size], turn: random() * 3, lean: [random() * 0.6 - 0.3, random() * 0.5 - 0.25] }, { cell: 1.5, wear: 0.1, chips: 0.5, paint: GREY });
  }
  // The flat grey wall beside it, with violet that ran down it.
  add([[-22, 0.5, -1.5], [-9.4, 0.5, -0.5], [-9.4, 0.5, -7], [-22, 0.5, -8], [-20.6, 17, -3], [-9.2, 20.4, -2], [-9.2, 20, -7], [-20.6, 16.4, -8]], { paints: [null, null, [0.42, 0.46, 0.86, 0.6], GREY, null, GREY] });
}

// The grey lid that lies across tall stones between the tower and the wreck, and more
// blocks up on the plain. `tops` is how high the cliffs reach (makeTops).
function addTilted({ built, loose }, random, quality, tops) {
  const lid = (across, height, out) => { return [-32.2 + 0.985 * across + 0.175 * out, height, -98.5 - 0.175 * across + 0.985 * out]; };
  addBlock(built, [lid(-3.4, 6.2, 3), lid(3, 5.8, 3.4), lid(3.4, 6, -3.4), lid(-3.2, 6.4, -3.4), lid(-3.9, 8.6, 3.4), lid(3.3, 10, 3.9), lid(3.9, 12, -3.4), lid(-2.6, 10.6, -3.4)], { cell: 1.8, wear: 0.08, chips: 0.35, paint: GREY });
  // Broad broken slabs of the plain itself, each a little askew.
  for (let slab = 0; slab < countFor(quality, 44, 36, 14); slab += 1) {
    const angle = slab * 2.39996 + random() * 0.6;
    const away = 112 + Math.sqrt(random()) * 118;
    const x = MIDDLE[0] + Math.sin(angle) * away;
    const z = MIDDLE[1] + Math.cos(angle) * away;
    const size = 5 + random() * 10;
    addShard(loose, random, { at: [x, tops.heightAt(x, z) - 0.5, z], size: [size, 1.6 + random() * 2.2, size * (0.5 + random() * 0.4)], turn: random() * 3, chips: 7, crooked: 0.6, parts: 2, lean: [random() * 0.24 - 0.12, random() * 0.24 - 0.12], cuts: [[random() * 0.4 - 0.2, 1, random() * 0.4 - 0.2, 0.7]] });
  }
  // Blocks that lie half sunk on the white plain, as far as the eye goes.
  for (const [x, z, size] of [[-104, -66, 5], [-118, 8, 6], [98, -88, 6], [116, -20, 5], [-44, -176, 5], [48, -176, 6], [36, 84, 5], [-78, 78, 5], [92, 40, 5]]) {
    addTurnedBlock(built, { at: [x, tops.heightAt(x, z) - size * 0.12, z], half: [size * 1.5, size * 0.5, size], turn: random() * 3, lean: [random() * 0.6 - 0.3, random() * 0.6 - 0.3] }, { cell: 2.4, wear: 0.2, chips: 1.1, paint: GREY });
  }
}

/* ------------------------------------------------------------------ */
/* The disc                                                             */
/* ------------------------------------------------------------------ */

// The low disc in the water beside the beam: steps of marble with rings of gold, and
// on it a bowl under the floating ball. The ball itself is moved by the main file.
function addDisc(heap, random, quality) {
  const corners = countFor(quality, 40, 30, 18);
  addPlate(heap, circle(DISC.x, DISC.z, DISC.radius, corners), -1.4, DISC.top, { kind: KINDS.gold, paint: DULL_GOLD, wear: 0.05 });
  addPlate(heap, circle(DISC.x, DISC.z, DISC.radius * 0.8, corners), 0, DISC.top + 0.13, { kind: KINDS.gold, paint: [0.46, 0.43, 0.35, 0], wear: 0.03 });
  addPlate(heap, circle(DISC.x, DISC.z, DISC.radius * 0.66, corners), 0, DISC.top + 0.26, { paint: GREY, wear: 0.04 });
  addPlate(heap, circle(DISC.x, DISC.z, DISC.radius * 0.36, corners), 0, DISC.top + 0.4, { kind: KINDS.gold, paint: DULL_GOLD, wear: 0.04 });
  // The rosy light in the bowl.
  addPlate(heap, circle(DISC.x, DISC.z, DISC.radius * 0.25, 16), 0.2, DISC.top + 0.43, { kind: KINDS.glow, paint: [1, 0.46, 0.88, 1], wear: 0.02 });
  for (let stone = 0; stone < 7; stone += 1) {
    const angle = stone * 0.9 + random();
    const away = DISC.radius + 0.5 + random() * 1.3;
    addRock(heap, random, { at: [DISC.x + Math.cos(angle) * away, -0.3, DISC.z + Math.sin(angle) * away], size: [0.4 + random() * 0.5, 0.25 + random() * 0.25, 0.3 + random() * 0.4], detail: countFor(quality, 2, 2, 1), turn: random() * 3, planes: 9 });
  }
}

// Adds everything built, except the tower, to the heap `built`; what the lake
// never shows, the platforms behind the prows and the slabs out on the plain, goes to
// `loose`.
export async function addWreck({ built, loose }, random, quality, tops, breathe) {
  addSlab(built, random);
  addFloor(built, random, quality);
  await breathe();
  addProws(built, random);
  addBlocks(built, random);
  await breathe();
  addGold(built, random, quality);
  // The lake never shows what lies low behind the prows.
  addPlatforms(loose, random);
  await breathe();
  addTilted({ built, loose }, random, quality, tops);
  addDisc(built, random, quality);
  await breathe();
}

// Warpriest: the shapes everything in his hall is built from (see warpriest-scene.js).
//   chisel()   a rock cut out by flat planes, with thin worn edges between its faces
//   loft()     a skin stretched over a row of outlines: helmets, boots, jaws, bodies
//   limb()     a round tube of changing thickness along a line: arms, legs, fingers, ribs
//   armour()   a plate of bone with a raised ridge, cut to any outline
//   cloth()    a sheet that hangs in folds and is torn at its foot
//   mantle()   the same, hung round a body: a cloak, a coat
//   ribbon()   a broad strip that hangs from a knot, folds and twists
//   block()    an upright block with rounded corners and a slightly domed top
//
// Each gives back a new geometry. Some carry userData.tones: how bright each of its points is next
// to the rest, which the batches in warpriest-scene-kit.js multiply into the colour.

import { smoothStep } from "./warpriest-scene-paint.js";

/* ------------------------------------------------------------------ */
/* Small sums with places                                               */
/* ------------------------------------------------------------------ */

function dot(first, second) {
  return first[0] * second[0] + first[1] * second[1] + first[2] * second[2];
}

function cross(first, second) {
  return [first[1] * second[2] - first[2] * second[1], first[2] * second[0] - first[0] * second[2], first[0] * second[1] - first[1] * second[0]];
}

function unit(place) {
  const length = Math.max(0.000001, Math.hypot(...place));
  return [place[0] / length, place[1] / length, place[2] / length];
}

// The place `share` of the way from one place to another.
export function between(first, second, share) {
  return [first[0] + (second[0] - first[0]) * share, first[1] + (second[1] - first[1]) * share, first[2] + (second[2] - first[2]) * share];
}

// Two directions that lie in the plane facing `facing`: one level, one up.
function sidesOf(facing) {
  let up = [0, 1, 0];
  if (Math.abs(facing[1]) > 0.9) {
    up = [0, 0, -1];
  }
  const across = unit(cross(up, facing));
  return [across, cross(facing, across)];
}

// Collects single triangles, each with its own flat facing.
function makeTriangles(THREE) {
  const places = [];
  const normals = [];
  const maps = [];
  const tones = [];
  // Adds one corner.
  function corner(place, facing, map, tone) {
    places.push(place[0], place[1], place[2]);
    normals.push(facing[0], facing[1], facing[2]);
    maps.push(map[0], map[1]);
    tones.push(tone);
  }
  // Adds a flat triangle that faces the way its corners turn.
  function triangle(first, second, third, tone) {
    const facing = cross([second[0] - first[0], second[1] - first[1], second[2] - first[2]], [third[0] - first[0], third[1] - first[1], third[2] - first[2]]);
    if (Math.hypot(...facing) < 0.0000001) {
      return;
    }
    const out = unit(facing);
    for (const place of [first, second, third]) {
      corner(place, out, [0, 0], tone);
    }
  }
  function finish() {
    const shape = new THREE.BufferGeometry();
    shape.setAttribute("position", new THREE.BufferAttribute(new Float32Array(places), 3));
    shape.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(normals), 3));
    shape.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(maps), 2));
    shape.userData.tones = tones;
    return shape;
  }
  return { corner, triangle, finish };
}

/* ------------------------------------------------------------------ */
/* Rock                                                                 */
/* ------------------------------------------------------------------ */

// A flat cut through a place, facing `out`. The rock is what lies behind all of its cuts.
export function cutThrough(place, out) {
  const facing = unit(out);
  return { facing, distance: dot(facing, place) };
}

// The outline of one cut's own face: what is left of its plane once all the others have been taken off.
// Returns { points, neighbours }: neighbours[index] is the cut on the other side of the edge that
// starts at points[index].
function faceOf(cuts, own) {
  const { facing, distance } = cuts[own];
  const [across, up] = sidesOf(facing);
  const reach = 90;
  let points = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([right, high]) => {
    return [0, 1, 2].map((axis) => {
      return facing[axis] * distance + across[axis] * right * reach + up[axis] * high * reach;
    });
  });
  let neighbours = [-1, -1, -1, -1];
  for (let index = 0; index < cuts.length; index += 1) {
    if (index === own) {
      continue;
    }
    const cut = cuts[index];
    const keptPoints = [];
    const keptNeighbours = [];
    for (let corner = 0; corner < points.length; corner += 1) {
      const start = points[corner];
      const end = points[(corner + 1) % points.length];
      const startOut = dot(cut.facing, start) - cut.distance;
      const endOut = dot(cut.facing, end) - cut.distance;
      if (startOut <= 0) {
        keptPoints.push(start);
        keptNeighbours.push(neighbours[corner]);
      }
      if ((startOut <= 0) !== (endOut <= 0)) {
        keptPoints.push(between(start, end, startOut / (startOut - endOut)));
        if (startOut <= 0) {
          keptNeighbours.push(index);
        } else {
          keptNeighbours.push(neighbours[corner]);
        }
      }
    }
    points = keptPoints;
    neighbours = keptNeighbours;
    if (points.length < 3) {
      return { points: [], neighbours: [] };
    }
  }
  return { points, neighbours };
}

// A rock with the given cuts. options: { bevel (metres, how wide its worn edges are), random, tile
// (metres one texture covers), edgeTone (how much brighter the worn edges are), soft (0 to 1: how far the
// light takes it for one round, melted form instead of flat faces; only for cuts that say what they are round) }.
export function chisel(THREE, cuts, options) {
  const { bevel, random, tile } = options;
  let edgeTone = 1.55;
  if (options.edgeTone !== undefined) {
    edgeTone = options.edgeTone;
  }
  let soft = 0;
  if (options.soft !== undefined && cuts.round !== undefined) {
    soft = options.soft;
  }
  // Which way the round form under the faces looks at a place.
  function roundFacing(place) {
    const { centre, reach } = cuts.round;
    return unit([0, 1, 2].map((axis) => {
      return (place[axis] - centre[axis]) / (reach[axis] * reach[axis]);
    }));
  }
  const all = cuts.slice();
  if (bevel > 0) {
    // One more cut along every edge that is sharp enough to have been worn or chipped.
    for (let index = 0; index < cuts.length; index += 1) {
      const { points, neighbours } = faceOf(cuts, index);
      neighbours.forEach((neighbour, corner) => {
        if (neighbour <= index) {
          return;
        }
        const first = cuts[index].facing;
        const second = cuts[neighbour].facing;
        const bend = dot(first, second);
        if (bend > 0.93) {
          return;
        }
        const middle = between(points[corner], points[(corner + 1) % points.length], 0.5);
        const lean = 0.3 + random() * 0.4;
        const facing = unit([0, 1, 2].map((axis) => {
          return first[axis] * lean + second[axis] * (1 - lean) + (random() - 0.5) * 0.12;
        }));
        all.push({ facing, distance: dot(facing, middle) - bevel * (0.25 + random() ** 2 * 1.1), isEdge: true });
      });
    }
  }
  const triangles = makeTriangles(THREE);
  all.forEach((cut, index) => {
    const { points } = faceOf(all, index);
    if (points.length < 3) {
      return;
    }
    const [across, up] = sidesOf(cut.facing);
    let tone = 0.86 + random() * 0.28;
    if (cut.isEdge === true) {
      tone = edgeTone;
    }
    const shift = [random() * 3, random() * 3];
    const middle = [0, 1, 2].map((axis) => {
      return points.reduce((sum, point) => {
        return sum + point[axis];
      }, 0) / points.length;
    });
    // The faces bend a very little towards their edges, so light slides over them instead of
    // filling them all at once.
    const corners = points.map((point) => {
      const away = [point[0] - middle[0], point[1] - middle[1], point[2] - middle[2]];
      const length = Math.max(0.01, Math.hypot(...away));
      const bend = 0.13 / length;
      let facing = unit([cut.facing[0] + away[0] * bend, cut.facing[1] + away[1] * bend, cut.facing[2] + away[2] * bend]);
      if (soft > 0) {
        facing = unit(between(facing, roundFacing(point), soft));
      }
      return {
        place: point,
        facing,
        map: [dot(point, across) / tile + shift[0], dot(point, up) / tile + shift[1]],
      };
    });
    for (let corner = 1; corner < corners.length - 1; corner += 1) {
      for (const one of [corners[0], corners[corner], corners[corner + 1]]) {
        triangles.corner(one.place, one.facing, one.map, tone);
      }
    }
  });
  return triangles.finish();
}

// The cuts of an upright splinter that stands on y 0: a few steep sides, a broken slanting top and
// a knocked-off corner or two.
export function splinterCuts(random, height, width, depth) {
  const cuts = [cutThrough([0, 0, 0], [0, -1, 0])];
  const sides = 5 + Math.floor(random() * 2);
  const start = random() * Math.PI;
  for (let index = 0; index < sides; index += 1) {
    const angle = start + ((index + (random() - 0.5) * 0.55) / sides) * Math.PI * 2;
    const taper = 0.03 + random() * 0.11;
    cuts.push(cutThrough([Math.cos(angle) * width, height * 0.35, Math.sin(angle) * depth], [Math.cos(angle), taper, Math.sin(angle)]));
  }
  const lean = random() * Math.PI * 2;
  cuts.push(cutThrough([0, height, 0], [Math.cos(lean) * 0.7, 0.55 + random() * 0.4, Math.sin(lean) * 0.7]));
  cuts.push(cutThrough([Math.cos(lean + 2.4) * width * 0.3, height * 0.97, Math.sin(lean + 2.4) * depth * 0.3], [Math.cos(lean + 2.4), 0.5 + random() * 0.4, Math.sin(lean + 2.4)]));
  cuts.push(cutThrough([Math.cos(lean + 4) * width * 0.6, height * (0.72 + random() * 0.2), Math.sin(lean + 4) * depth * 0.6], [Math.cos(lean + 4), 0.35 + random() * 0.3, Math.sin(lean + 4)]));
  return cuts;
}

// The cuts of a lump of rock round `centre`, worn into many small faces: `count` flat cuts that touch a rounded
// block with the half sizes `reach`. `square` is how blocky it is: 1 for a block, 2 for an egg.
export function lumpCuts(random, centre, reach, count, square) {
  const cuts = [];
  const turned = random() * Math.PI * 2;
  for (let index = 0; index < count; index += 1) {
    // Spread evenly over a ball and then shifted a little, so that no two faces are alike.
    const up = clampUnit(1 - ((index + 0.5) / count) * 2 + (random() - 0.5) * 0.24);
    const angle = turned + index * 2.39996 + (random() - 0.5) * 0.5;
    const level = Math.sqrt(1 - up * up);
    const out = [Math.cos(angle) * level, up, Math.sin(angle) * level];
    const away = [0, 1, 2].reduce((sum, axis) => {
      return sum + Math.abs(out[axis] * reach[axis]) ** square;
    }, 0) ** (1 / square) * (0.86 + random() * 0.14);
    cuts.push(cutThrough([centre[0] + out[0] * away, centre[1] + out[1] * away, centre[2] + out[2] * away], out));
  }
  cuts.round = { centre, reach };
  return cuts;
}

function clampUnit(value) {
  return Math.max(-1, Math.min(1, value));
}

// The cuts of one upright layer of split slate, from `low` to `high` (both [x, y, z]): straight sides that lean a
// hair, and a top snapped off aslant. `slope` is how much higher the top is on its right than on its left,
// for every metre across.
export function layerCuts(random, low, high, slope) {
  const middle = between(low, high, 0.5);
  function tilt(amount) {
    return (random() - 0.5) * amount;
  }
  const cuts = [
    cutThrough([low[0], middle[1], middle[2]], [-1, 0.008 + tilt(0.03), tilt(0.5)]), cutThrough([high[0], middle[1], middle[2]], [1, 0.008 + tilt(0.03), tilt(0.5)]),
    cutThrough([middle[0], middle[1], low[2]], [tilt(0.06), 0.006, -1]), cutThrough([middle[0], middle[1], high[2]], [tilt(0.06), 0.006, 1]),
    cutThrough([middle[0], low[1], middle[2]], [0, -1, 0]), cutThrough([middle[0], high[1], middle[2]], [-slope, 1, tilt(0.7)]),
  ];
  // One corner of the top has split away steeply, on the side it slopes to.
  let aside = -1;
  let corner = low[0];
  if (slope < 0) {
    aside = 1;
    corner = high[0];
  }
  const wide = high[0] - low[0];
  cuts.push(cutThrough([corner - aside * wide * 0.3, high[1] - wide * 0.45, middle[2]], [aside, 0.22 + random() * 0.3, tilt(0.5)]));
  return cuts;
}

// The cuts of a boulder that lies on y 0, broken all over into small faces.
export function boulderCuts(random, height, width, depth) {
  const cuts = lumpCuts(random, [0, height * 0.42, 0], [width, height * 0.58, depth], 12, 1.15);
  // Split flat on two sides, like everything that came off the slabs.
  const angle = random() * Math.PI * 2;
  cuts.push(cutThrough([Math.cos(angle) * width * 0.5, height * 0.4, Math.sin(angle) * depth * 0.5], [Math.cos(angle), 0.18, Math.sin(angle)]));
  cuts.push(cutThrough([0, height * 0.82, 0], [Math.cos(angle + 2) * 0.5, 1, Math.sin(angle + 2) * 0.5]));
  cuts.push(cutThrough([0, 0, 0], [0, -1, 0]));
  return cuts;
}

// The cuts of a box-like slab from one corner to the other, each side leaning a little.
export function slabCuts(random, low, high, lean) {
  const middle = between(low, high, 0.5);
  function tilt() {
    return (random() - 0.5) * lean;
  }
  return [
    cutThrough([low[0], middle[1], middle[2]], [-1, tilt(), tilt()]), cutThrough([high[0], middle[1], middle[2]], [1, tilt(), tilt()]),
    cutThrough([middle[0], low[1], middle[2]], [tilt() * 3, -1, tilt() * 3]), cutThrough([middle[0], high[1], middle[2]], [tilt() * 5, 1, tilt() * 5]),
    cutThrough([middle[0], middle[1], low[2]], [tilt(), tilt() * 0.5, -1]), cutThrough([middle[0], middle[1], high[2]], [tilt(), tilt() * 0.5, 1]),
  ];
}

/* ------------------------------------------------------------------ */
/* Skins and limbs                                                      */
/* ------------------------------------------------------------------ */

// A skin over `rings`, a list of outlines with the same number of places each, closed at both ends.
// options: { isFlat (every face sharp, for bone and armour), tones (one number a ring) }.
export function loft(THREE, rings, options = {}) {
  const count = rings[0].length;
  let tones = null;
  if (options.tones !== undefined) {
    tones = options.tones;
  }
  function toneOf(ring) {
    if (tones === null) {
      return 1;
    }
    return tones[ring];
  }
  const ends = [rings[0], rings[rings.length - 1]].map((ring) => {
    return [0, 1, 2].map((axis) => {
      return ring.reduce((sum, place) => {
        return sum + place[axis];
      }, 0) / count;
    });
  });
  if (options.isFlat === true) {
    const triangles = makeTriangles(THREE);
    for (let ring = 0; ring < rings.length - 1; ring += 1) {
      for (let index = 0; index < count; index += 1) {
        const next = (index + 1) % count;
        const tone = (toneOf(ring) + toneOf(ring + 1)) / 2;
        triangles.triangle(rings[ring][index], rings[ring][next], rings[ring + 1][index], tone);
        triangles.triangle(rings[ring][next], rings[ring + 1][next], rings[ring + 1][index], tone);
      }
    }
    for (let index = 0; index < count; index += 1) {
      const next = (index + 1) % count;
      triangles.triangle(ends[0], rings[0][next], rings[0][index], toneOf(0));
      triangles.triangle(ends[1], rings[rings.length - 1][index], rings[rings.length - 1][next], toneOf(rings.length - 1));
    }
    return triangles.finish();
  }
  const places = [];
  const indices = [];
  const pointTones = [];
  rings.forEach((ring, number) => {
    for (const place of ring) {
      places.push(...place);
      pointTones.push(toneOf(number));
    }
  });
  places.push(...ends[0], ...ends[1]);
  pointTones.push(toneOf(0), toneOf(rings.length - 1));
  for (let ring = 0; ring < rings.length - 1; ring += 1) {
    for (let index = 0; index < count; index += 1) {
      const next = (index + 1) % count;
      const low = ring * count;
      const high = low + count;
      indices.push(low + index, low + next, high + index, low + next, high + next, high + index);
    }
  }
  const last = (rings.length - 1) * count;
  for (let index = 0; index < count; index += 1) {
    const next = (index + 1) % count;
    indices.push(rings.length * count, next, index, rings.length * count + 1, last + index, last + next);
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute("position", new THREE.BufferAttribute(new Float32Array(places), 3));
  shape.setAttribute("uv", new THREE.BufferAttribute(new Float32Array((places.length / 3) * 2), 2));
  shape.setIndex(indices);
  shape.computeVertexNormals();
  shape.userData.tones = pointTones;
  return shape;
}

// An oval outline round `centre`, lying level: [half width, half depth]. `sides` places, counted so that a
// loft that climbs faces outwards.
export function oval(centre, halfWidth, halfDepth, sides) {
  const ring = [];
  for (let index = 0; index < sides; index += 1) {
    const angle = (index / sides) * -Math.PI * 2;
    ring.push([centre[0] + Math.cos(angle) * halfWidth, centre[1], centre[2] + Math.sin(angle) * halfDepth]);
  }
  return ring;
}

// A round limb through `points`, each [x, y, z, radius]. Its ends are rounded off.
export function limb(THREE, points, sides, options = {}) {
  const rings = [];
  const count = points.length;
  let across = null;
  points.forEach((point, index) => {
    const before = points[Math.max(0, index - 1)];
    const after = points[Math.min(count - 1, index + 1)];
    const along = unit([after[0] - before[0], after[1] - before[1], after[2] - before[2]]);
    if (across === null) {
      across = sidesOf(along)[0];
    } else {
      const slip = dot(across, along);
      across = unit([across[0] - along[0] * slip, across[1] - along[1] * slip, across[2] - along[2] * slip]);
    }
    const up = cross(along, across);
    function ringAt(shift, radius) {
      const ring = [];
      for (let side = 0; side < sides; side += 1) {
        const angle = (side / sides) * Math.PI * 2;
        const right = Math.cos(angle) * radius;
        const high = Math.sin(angle) * radius;
        ring.push([0, 1, 2].map((axis) => {
          return point[axis] + along[axis] * shift + across[axis] * right + up[axis] * high;
        }));
      }
      rings.push(ring);
    }
    if (index === 0 && options.isOpen !== true) {
      ringAt(-point[3] * 0.5, point[3] * 0.62);
    }
    ringAt(0, point[3]);
    if (index === count - 1 && options.isOpen !== true) {
      ringAt(point[3] * 0.5, point[3] * 0.62);
    }
  });
  return loft(THREE, rings, options);
}

/* ------------------------------------------------------------------ */
/* Armour and cloth                                                     */
/* ------------------------------------------------------------------ */

// A plate cut to `outline`, a list of [x, y] places counted against the clock when you look at its
// front (+z). options: { depth (how thick it is), ridge ([low y, high y, z] of the raised line down its
// middle, and its x if that isn't 0), curve (how far its sides bend back, per metre squared), inset,
// isPlain (true leaves out the swell of its face and its hollow back) }.
export function armour(THREE, outline, options) {
  const { depth, ridge } = options;
  let curve = 0;
  if (options.curve !== undefined) {
    curve = options.curve;
  }
  let inset = 0.86;
  if (options.inset !== undefined) {
    inset = options.inset;
  }
  let ridgeX = 0;
  if (ridge.length > 3) {
    ridgeX = ridge[3];
  }
  function bent(x, y, z) {
    return [x, y, z - curve * (x - ridgeX) * (x - ridgeX)];
  }
  const middle = [0, 1].map((axis) => {
    return outline.reduce((sum, place) => {
      return sum + place[axis];
    }, 0) / outline.length;
  });
  // Every edge gets a place half way, pushed out a little, so that no side is quite straight.
  const edge = [];
  outline.forEach((start, index) => {
    const end = outline[(index + 1) % outline.length];
    edge.push(start);
    if (options.isPlain === true) {
      return;
    }
    edge.push([(start[0] + end[0]) / 2 + (end[1] - start[1]) * 0.05, (start[1] + end[1]) / 2 - (end[0] - start[0]) * 0.05]);
  });
  const count = edge.length;
  // Four rows of places from the edge to the ridge. The face swells between its bevel and the ridge.
  const rows = [[], [], [], []];
  let lastRow = 3;
  if (options.isPlain === true) {
    lastRow = 2;
  }
  for (const place of edge) {
    const inner = [middle[0] + (place[0] - middle[0]) * inset, middle[1] + (place[1] - middle[1]) * inset];
    const top = [ridgeX, Math.max(ridge[0], Math.min(ridge[1], inner[1]))];
    rows[0].push(bent(place[0], place[1], 0));
    rows[1].push(bent(inner[0], inner[1], depth));
    if (options.isPlain === true) {
      rows[2].push(bent(top[0], top[1], ridge[2]));
      continue;
    }
    rows[2].push(bent((inner[0] + top[0]) / 2, (inner[1] + top[1]) / 2, depth + (ridge[2] - depth) * 0.68));
    rows[3].push(bent(top[0], top[1], ridge[2]));
  }
  // The face is shaded softly across: which way each of its places looks is the mean of what meets there.
  const looks = rows.map((row) => {
    return row.map(() => {
      return [0, 0, 0];
    });
  });
  function facesOf(row, index) {
    const next = (index + 1) % count;
    return [[[row, index], [row, next], [row + 1, index]], [[row, next], [row + 1, next], [row + 1, index]]];
  }
  for (let row = 1; row < lastRow; row += 1) {
    for (let index = 0; index < count; index += 1) {
      for (const face of facesOf(row, index)) {
        const [first, second, third] = face.map(([line, number]) => {
          return rows[line][number];
        });
        const facing = cross([second[0] - first[0], second[1] - first[1], second[2] - first[2]], [third[0] - first[0], third[1] - first[1], third[2] - first[2]]);
        for (const [line, number] of face) {
          for (let axis = 0; axis < 3; axis += 1) {
            looks[line][number][axis] += facing[axis];
          }
        }
      }
    }
  }
  const triangles = makeTriangles(THREE);
  for (let index = 0; index < count; index += 1) {
    const next = (index + 1) % count;
    const [start, end] = [edge[index], edge[next]];
    const back = [bent(start[0], start[1], -depth * 0.5), bent(end[0], end[1], -depth * 0.5)];
    // The side, the bright worn bevel, the face up to the ridge, and the hollow back.
    triangles.triangle(back[0], back[1], rows[0][index], 0.7);
    triangles.triangle(back[1], rows[0][next], rows[0][index], 0.7);
    triangles.triangle(rows[0][index], rows[0][next], rows[1][index], 1.4);
    triangles.triangle(rows[0][next], rows[1][next], rows[1][index], 1.4);
    for (let row = 1; row < lastRow; row += 1) {
      for (const face of facesOf(row, index)) {
        for (const [line, number] of face) {
          triangles.corner(rows[line][number], unit(looks[line][number]), [0, 0], 0.94 + (line - 1) * 0.08);
        }
      }
    }
    if (options.isPlain === true) {
      continue;
    }
    triangles.triangle(back[1], back[0], bent(middle[0], middle[1], depth * 0.3), 0.4);
  }
  return triangles.finish();
}

// A sheet of cloth that hangs from its top edge (y 0) in folds. options: { top, foot (its widths), height,
// folds (how many), depth (how deep they are at the foot), bow (how far its sides bend to -z or +z),
// tear (metres its foot is torn), flare (metres its foot swings out), columns, rows, random }.
export function cloth(THREE, options) {
  const { top, foot, height, folds, depth, bow, tear, columns, rows, random } = options;
  let flare = 0;
  if (options.flare !== undefined) {
    flare = options.flare;
  }
  const shape = new THREE.PlaneGeometry(1, 1, columns, rows);
  const place = shape.attributes.position;
  const start = random() * 6;
  const tones = [];
  const tears = [];
  for (let column = 0; column <= columns; column += 1) {
    tears.push(random() * tear);
  }
  for (let index = 0; index < place.count; index += 1) {
    const column = index % (columns + 1);
    const aside = place.getX(index) * 2;
    const down = Math.max(0, 0.5 - place.getY(index));
    const width = top + (foot - top) * down ** 0.8;
    const phase = aside * folds * Math.PI + start;
    // Folds gather at the top and open towards the foot; no two are alike.
    const fold = Math.sin(phase + Math.sin(aside * 3 + start) * 0.7) * (0.25 + 0.75 * down) + Math.sin(phase * 0.47 + 2) * 0.5 * down;
    const swing = smoothStep(0, 1, down) * flare;
    let y = -down * height;
    if (down > 0.99) {
      y += tears[column];
    }
    place.setXYZ(index, (aside * width) / 2 + Math.cos(phase) * depth * 0.4 * down, y, bow * aside * aside + fold * depth + swing);
    tones.push(0.78 + fold * 0.3);
  }
  shape.computeVertexNormals();
  shape.userData.tones = tones;
  return shape;
}

// Cloth that hangs round a body from a belt or a collar at y 0: cloaks, coats, rags. It goes round from the
// angle `from` to the angle `to` (0 is the front, a quarter turn the figure's left, half a turn its back).
// options: { from, to, top, foot (half width and half depth up there and down there), height, folds (how many),
// depth (how deep they are at the foot), tear, columns, rows, random }.
export function mantle(THREE, options) {
  const { from, to, top, foot, height, folds, depth, tear, columns, rows, random } = options;
  const shape = new THREE.PlaneGeometry(1, 1, columns, rows);
  const place = shape.attributes.position;
  const start = random() * 6;
  const tones = [];
  const tears = [];
  for (let column = 0; column <= columns; column += 1) {
    tears.push(random() ** 1.5 * tear);
  }
  for (let index = 0; index < place.count; index += 1) {
    const column = index % (columns + 1);
    const share = place.getX(index) + 0.5;
    const down = Math.max(0, 0.5 - place.getY(index));
    const angle = from + (to - from) * share;
    const phase = share * folds * Math.PI * 2 + start;
    const fold = (Math.sin(phase + Math.sin(share * 9 + start) * 0.9) + Math.sin(phase * 0.53 + 2) * 0.6) * (0.12 + 0.88 * down);
    // Cloth falls almost straight once it is over the hips.
    const spread = down ** 0.75;
    const wide = top[0] + (foot[0] - top[0]) * spread + fold * depth;
    const deep = top[1] + (foot[1] - top[1]) * spread + fold * depth;
    let y = -down * height;
    if (down > 0.99) {
      y += tears[column];
    } else if (down > 0.8) {
      y += tears[column] * 0.3;
    }
    place.setXYZ(index, Math.sin(angle) * wide, y, Math.cos(angle) * deep);
    tones.push(0.82 + fold * 0.26);
  }
  shape.computeVertexNormals();
  shape.userData.tones = tones;
  return shape;
}

// A broad strip of cloth that hangs from a knot at y 0 and swings clear of what it hangs from. options: { height, wide,
// twist (radians it turns on its way down), out and ahead (metres it swings to the side and forwards), columns, rows, random }.
export function ribbon(THREE, options) {
  const { height, wide, twist, out, ahead, columns, rows, random } = options;
  const shape = new THREE.PlaneGeometry(1, 1, columns, rows);
  const place = shape.attributes.position;
  const map = shape.attributes.uv;
  const start = random() * 6;
  const shift = random() * 0.6;
  const tones = [];
  for (let index = 0; index < place.count; index += 1) {
    const aside = place.getX(index) * 2;
    const down = Math.max(0, 0.5 - place.getY(index));
    // It is gathered at the knot, opens at once, and hangs in two or three long folds.
    const half = (wide / 2) * (0.35 + 0.65 * smoothStep(0, 0.22, down)) * (1 + 0.12 * Math.sin(down * 7 + start));
    const fold = Math.sin(aside * 4.2 + start + down * 2.4) * 0.6 + Math.sin(aside * 8.4 + start * 2 - down * 1.7) * 0.4;
    const deep = fold * wide * (0.2 - 0.09 * down);
    const angle = twist * smoothStep(0.05, 0.95, down) + Math.sin(down * 5 + start) * 0.25;
    const curve = Math.sin(Math.min(1, down * 1.25) * Math.PI * 0.62);
    place.setXYZ(
      index,
      Math.cos(angle) * aside * half - Math.sin(angle) * deep + out * curve + Math.sin(down * 6 + start) * 0.02,
      -down * height + Math.max(0, 0.06 - down) * 0.5 + Math.sin(aside * 3 + start) * 0.03 * down,
      Math.sin(angle) * aside * half + Math.cos(angle) * deep + ahead * curve,
    );
    // Its own strip of the picture, with the frayed foot.
    map.setX(index, shift + map.getX(index) * 0.32);
    tones.push(0.92 + fold * 0.36);
  }
  shape.computeVertexNormals();
  shape.userData.tones = tones;
  return shape;
}

/* ------------------------------------------------------------------ */
/* Blocks                                                               */
/* ------------------------------------------------------------------ */

// An upright square block with rounded corners, `half` wide from its middle, standing on y 0, its top
// a little domed. One texture covers `tile` metres.
export function block(THREE, half, height, corner, tile) {
  const outline = [];
  for (let quarter = 0; quarter < 4; quarter += 1) {
    for (let step = 0; step <= 4; step += 1) {
      const angle = (quarter + step / 4) * (Math.PI / 2);
      const turn = Math.floor(quarter) * (Math.PI / 2) + Math.PI / 4;
      const reach = (half - corner) * Math.SQRT2;
      outline.push([Math.cos(turn) * reach + Math.cos(angle) * corner, Math.sin(turn) * reach + Math.sin(angle) * corner]);
    }
  }
  outline.push(outline[0]);
  let length = 0;
  const lengths = outline.map((place, index) => {
    if (index > 0) {
      length += Math.hypot(place[0] - outline[index - 1][0], place[1] - outline[index - 1][1]);
    }
    return length;
  });
  const repeats = Math.max(1, Math.round(length / tile));
  // How far in and how high each row is: up the side, over the edge, and in to the middle of the top.
  const rows = [[1, 0], [1, 0.5], [1, height - 0.35], [0.985, height - 0.13], [0.94, height - 0.02], [0.6, height + 0.07], [0, height + 0.12]];
  const places = [];
  const maps = [];
  const indices = [];
  rows.forEach(([share, y]) => {
    // Over the top the picture runs back down again, so that the top looks like the upper part of the sides.
    const high = Math.min(y, height) - (1 - share) * half;
    outline.forEach((place, index) => {
      places.push(place[0] * share, y, place[1] * share);
      maps.push((lengths[index] / length) * repeats, high / tile);
    });
  });
  const count = outline.length;
  for (let row = 0; row < rows.length - 1; row += 1) {
    for (let index = 0; index < count - 1; index += 1) {
      const low = row * count + index;
      const high = low + count;
      indices.push(low, high, low + 1, low + 1, high, high + 1);
    }
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute("position", new THREE.BufferAttribute(new Float32Array(places), 3));
  shape.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(maps), 2));
  shape.setIndex(indices);
  shape.computeVertexNormals();
  return shape;
}

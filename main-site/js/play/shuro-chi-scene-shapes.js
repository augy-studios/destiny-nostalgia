// Shuro Chi: the shapes everything in her rooms is built from (see shuro-chi-scene.js).
//   turned()   a shape turned on a lathe: discs, rims, steps, domes, pillars, bowls
//   loft()     a skin stretched over a row of outlines: helmets, boots, jaws, bodies
//   limb()     a round tube of changing thickness along a line: arms, legs, fingers, ribs
//   armour()   a plate of bone with a raised ridge, cut to any outline
//   cloth()    a sheet that hangs in folds and is torn at its foot
//   mantle()   the same, hung round a body: a cloak, a coat
//   streamer() one long torn strip that hangs from a belt and is blown to one side
//
// Each gives back a new geometry. Some carry userData.tones: how bright each of its points is next
// to the rest, which the batches in shuro-chi-scene-kit.js multiply into the colour.

import { smoothStep } from "./shuro-chi-scene-paint.js";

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
// middle, and its x if that isn't 0), curve (how far its sides bend back, per metre squared), inset }.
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
    edge.push([(start[0] + end[0]) / 2 + (end[1] - start[1]) * 0.05, (start[1] + end[1]) / 2 - (end[0] - start[0]) * 0.05]);
  });
  const count = edge.length;
  // Four rows of places from the edge to the ridge. The face swells between its bevel and the ridge.
  const rows = [[], [], [], []];
  for (const place of edge) {
    const inner = [middle[0] + (place[0] - middle[0]) * inset, middle[1] + (place[1] - middle[1]) * inset];
    const top = [ridgeX, Math.max(ridge[0], Math.min(ridge[1], inner[1]))];
    rows[0].push(bent(place[0], place[1], 0));
    rows[1].push(bent(inner[0], inner[1], depth));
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
  for (let row = 1; row < 3; row += 1) {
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
    for (let row = 1; row < 3; row += 1) {
      for (const face of facesOf(row, index)) {
        for (const [line, number] of face) {
          triangles.corner(rows[line][number], unit(looks[line][number]), [0, 0], 0.94 + (line - 1) * 0.08);
        }
      }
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

// One long strip of torn cloth that hangs from a belt at y 0 and drifts as if under water. options: { angle (where on
// the belt, 0 is the front), belt ([half width, half depth]), top, foot (its widths), height, spread (metres its foot
// stands out), drift ([x, z]: metres its foot is blown aside), lift (0 to 1: how far that also raises it), folds, depth,
// tear (0 to 1: how much of its length is torn away at most), columns, rows, random }.
export function streamer(THREE, options) {
  const { angle, belt, top, foot, height, spread, drift, lift, folds, depth, tear, columns, rows, random } = options;
  const shape = new THREE.PlaneGeometry(1, 1, columns, rows);
  const place = shape.attributes.position;
  const start = random() * 6;
  const tones = [];
  const tears = [];
  for (let column = 0; column <= columns; column += 1) {
    tears.push(random() ** 1.3 * tear);
  }
  const outX = Math.sin(angle);
  const outZ = Math.cos(angle);
  for (let index = 0; index < place.count; index += 1) {
    const column = index % (columns + 1);
    const aside = place.getX(index) * 2;
    const down = Math.max(0, 0.5 - place.getY(index)) * (1 - tears[column]);
    // Bites out of its two edges, so that no side is a straight line.
    let bite = 1;
    if (Math.abs(aside) > 0.99) {
      bite = 1 - random() * 0.5 * down;
    }
    const width = (top + (foot - top) * down) * bite;
    const phase = aside * folds * Math.PI + start + down * 1.6;
    const fold = Math.sin(phase) * (0.3 + 0.7 * down);
    const out = spread * down ** 1.7 + fold * depth;
    const across = (aside * width) / 2;
    const wave = Math.sin(down * 5.2 + start) * 0.05 * down;
    place.setXYZ(
      index,
      outX * (belt[0] + out) + outZ * across + drift[0] * down ** 2.1 + wave,
      -down * height * (1 - lift * down * down),
      outZ * (belt[1] + out) - outX * across + drift[1] * down ** 2.1,
    );
    tones.push(0.8 + fold * 0.35);
  }
  shape.computeVertexNormals();
  shape.userData.tones = tones;
  return shape;
}

/* ------------------------------------------------------------------ */
/* Turned shapes                                                        */
/* ------------------------------------------------------------------ */

// A shape turned round the upright line through 0. `profile` is a list of [radius, y] places, followed from the
// inside of the floor outwards and up, or from the foot of a pillar upwards. options: { sides, from, to (angles, all
// the way round when left out), tile (metres one texture covers), isFlat (every step sharp-edged), strip ([low, high]:
// lay that part of a picture across the profile instead, `repeats` times round), lobes ([count, depth]: pushes the
// outline in and out, for fluted pillars) }.
export function turned(THREE, profile, options) {
  const settings = Object.assign({ sides: 48, from: 0, to: Math.PI * 2, tile: 2, isFlat: true, strip: null, repeats: 4, lobes: [0, 0] }, options);
  const places = [];
  const normals = [];
  const maps = [];
  const indices = [];
  let length = 0;
  const lengths = profile.map((place, index) => {
    if (index > 0) {
      length += Math.hypot(place[0] - profile[index - 1][0], place[1] - profile[index - 1][1]);
    }
    return length;
  });
  const widest = Math.max(...profile.map((place) => {
    return place[0];
  }));
  // One row of places round the shape, at a profile place, leaning the way of [outwards, up].
  function row(index, lean) {
    const [radius, y] = profile[index];
    for (let side = 0; side <= settings.sides; side += 1) {
      const share = side / settings.sides;
      const angle = settings.from + (settings.to - settings.from) * share;
      const reach = radius * (1 + settings.lobes[1] * Math.abs(Math.cos((angle * settings.lobes[0]) / 2)));
      places.push(Math.sin(angle) * reach, y, Math.cos(angle) * reach);
      normals.push(Math.sin(angle) * lean[0], lean[1], Math.cos(angle) * lean[0]);
      if (settings.strip === null) {
        maps.push((share * (settings.to - settings.from) * widest) / settings.tile, lengths[index] / settings.tile);
      } else {
        maps.push(share * settings.repeats, settings.strip[0] + (settings.strip[1] - settings.strip[0]) * (lengths[index] / Math.max(0.001, length)));
      }
    }
  }
  function leanOf(index) {
    const start = profile[index];
    const end = profile[index + 1];
    const long = Math.max(0.0001, Math.hypot(end[0] - start[0], end[1] - start[1]));
    return [(end[1] - start[1]) / long, -(end[0] - start[0]) / long];
  }
  const count = settings.sides + 1;
  for (let index = 0; index < profile.length - 1; index += 1) {
    let first = leanOf(index);
    let second = first;
    if (!settings.isFlat) {
      const before = leanOf(Math.max(0, index - 1));
      const after = leanOf(Math.min(profile.length - 2, index + 1));
      second = [first[0] + after[0], first[1] + after[1]];
      first = [first[0] + before[0], first[1] + before[1]];
    }
    const low = places.length / 3;
    for (const [step, lean] of [[index, first], [index + 1, second]]) {
      const long = Math.max(0.0001, Math.hypot(...lean));
      row(step, [lean[0] / long, lean[1] / long]);
    }
    for (let side = 0; side < settings.sides; side += 1) {
      const start = low + side;
      indices.push(start, start + 1, start + count, start + 1, start + count + 1, start + count);
    }
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute("position", new THREE.BufferAttribute(new Float32Array(places), 3));
  shape.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(normals), 3));
  shape.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(maps), 2));
  shape.setIndex(indices);
  if (settings.lobes[0] > 0) {
    shape.computeVertexNormals();
  }
  return shape;
}

// A flat ribbon of metal bent along an arc in the upright plane: `places` is a list of [across, up], `wide` how far
// it stands out on either side of that line, `deep` how thick it is from front to back.
export function bentBar(THREE, places, wide, deep) {
  const rings = places.map((place, index) => {
    const before = places[Math.max(0, index - 1)];
    const after = places[Math.min(places.length - 1, index + 1)];
    const long = Math.max(0.0001, Math.hypot(after[0] - before[0], after[1] - before[1]));
    const acrossX = -(after[1] - before[1]) / long;
    const acrossY = (after[0] - before[0]) / long;
    let half = wide;
    if (place.length > 2) {
      half = place[2];
    }
    return [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([side, front]) => {
      return [place[0] + acrossX * half * side, place[1] + acrossY * half * side, (front * deep) / 2];
    });
  });
  return loft(THREE, rings, { isFlat: true });
}

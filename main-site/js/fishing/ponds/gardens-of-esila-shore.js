// Fishing: the solid things near you in the Gardens of Esila (see ponds/gardens-of-esila.js):
// the paved bank with its low white kerb, the planter that runs out along the edge of the
// terrace, the vine-hung wall on the right, urns, mossy boulders, plants and lily pads.

import { cardGeometry } from "../scene-banks.js";
import { paintStone, rockGeometry } from "../scene-cave.js";
import { addBladeGrass } from "../scene-meadow.js";
import { makeShownMaterial, textureFrom } from "../scene-paintings.js";
import { countFor } from "../scene-parts.js";
import { joinGeometries } from "../scene-plants.js";
import { noiseAt } from "../scene-rock-paint.js";
import { WATER_LEVEL, smoothStep } from "../scene-terrain.js";
import { WALL_GLSL, wallUniforms } from "../scene-wall.js";
import { PAVING_ROWS, PLANTS, PLANT_KINDS, bedAt, mossAt, paintBranchShadows, paintMossMat, paintPaving, paintPlants, paintVineWall, paintWhiteStone } from "./gardens-of-esila-cards.js";

// How high the paving is, and the kerb round the water, and how wide the kerb is (metres).
const PAVING_TOP = 0.06;
const KERB_TOP = 0.15;
const KERB_WIDE = 0.34;
// How far to each side the bank is paved.
const PAVED_LEFT = -7.7;
const PAVED_RIGHT = 8.7;

// How many metres of paving one copy of its picture covers, and how deep one row of it is.
const PAVING_TILE = 4.2;
const PAVING_ROW = PAVING_TILE / PAVING_ROWS;

// The kerb on the left ([x, z] each): from beside the player out along the edge of the
// terrace to the rocks under the tree.
const LEFT_KERB = [[-7.5, 2], [-7.5, -1.5], [-7.7, -4.6], [-8.5, -8], [-8.6, -11.8], [-7.3, -16.5], [-6.4, -21], [-6.2, -25.5], [-5.2, -30], [-3.4, -34]];
// The white wall on the right.
const RIGHT_WALL = [[8.4, 2], [8.4, -1.5], [8.7, -4.6], [10, -8], [12.2, -11], [15.6, -13.6], [20, -15], [26, -15.6]];
const WALL_TOP = 0.74;

// How many times as far the stone's picture reaches along a wall as up it.
const STONE_LONG = 3.2;

// The way to the ring, for the light on solid things.
const SUN_WAY = [0.12, 0.62, -0.72];

// Colours as shares: white stone in full light, and what it has in the shade.
const STONE_LIT = [0.86, 0.76, 0.82];
const STONE_SHADED = [0.13, 0.085, 0.15];

// How far out (z) the paved bank goes at a place across: its edge is a little hollow.
function edgeAt(x) {
  return -4.62 + 0.011 * x * x;
}

// How high the bank is at a place.
export function bankHeightAt(x, z) {
  const edge = edgeAt(x);
  if (z < edge) {
    return -1;
  }
  if (z < edge + KERB_WIDE) {
    return KERB_TOP;
  }
  return PAVING_TOP;
}

// Where along a path the line at `z` crosses it (its x).
function pathAt(path, z) {
  for (let index = 1; index < path.length; index += 1) {
    if (z >= path[index][1]) {
      const share = (path[index - 1][1] - z) / (path[index - 1][1] - path[index][1]);
      return path[index - 1][0] + (path[index][0] - path[index - 1][0]) * Math.max(0, share);
    }
  }
  return path[path.length - 1][0];
}

// Whether a place is on solid ground of the garden's own.
export function isOnGround(x, z) {
  if (z < -34) {
    return true;
  }
  if (x < pathAt(LEFT_KERB, z) + 0.2 || x > pathAt(RIGHT_WALL, Math.max(z, -15.5)) - 0.2) {
    return true;
  }
  // The great boulder, and the shore under the bridge.
  return z < -26 || (x > 5.2 && z < -15.6 && z > -18.6);
}

// A smooth path through `corners` ([x, z] each), with the way to its left at each place.
function smoothPath(THREE, corners, count) {
  const curve = new THREE.CatmullRomCurve3(corners.map((corner) => {
    return new THREE.Vector3(corner[0], 0, corner[1]);
  }));
  const points = curve.getPoints(count);
  const path = [];
  let along = 0;
  for (let index = 0; index < points.length; index += 1) {
    const before = points[Math.max(0, index - 1)];
    const after = points[Math.min(points.length - 1, index + 1)];
    const long = Math.max(0.001, Math.hypot(after.x - before.x, after.z - before.z));
    if (index > 0) {
      along += Math.hypot(points[index].x - before.x, points[index].z - before.z);
    }
    path.push({ x: points[index].x, z: points[index].z, along, left: [(after.z - before.z) / long, -(after.x - before.x) / long] });
  }
  return path;
}

// A band of faces along a path. `profile` lists the corners of its cross-section, [how far to
// the left, how high] each, and every face between two of them is lit by how it faces the
// ring. `colours` holds [in the shade, in full light] as shares. The texture is `tile` metres
// to a side, or, for a `whole` face, is laid once over its length and height.
function bandGeometry(THREE, path, profile, colours, tile, whole) {
  const positions = [];
  const places = [];
  const shades = [];
  const indices = [];
  const total = path[path.length - 1].along;
  let over = 0;
  for (let face = 0; face + 1 < profile.length; face += 1) {
    const from = profile[face];
    const to = profile[face + 1];
    const deep = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const first = positions.length / 3;
    for (let index = 0; index < path.length; index += 1) {
      const spot = path[index];
      // The way this face looks: across the path and up.
      const aside = -(to[1] - from[1]) / deep;
      const up = Math.abs(to[0] - from[0]) / deep;
      let out = aside;
      if (to[1] > from[1]) {
        out = -Math.abs(aside);
      }
      const facing = Math.max(0, spot.left[0] * out * SUN_WAY[0] + up * SUN_WAY[1] + spot.left[1] * out * SUN_WAY[2]);
      const lit = Math.min(1, 0.08 + 1.36 * facing);
      for (const corner of [from, to]) {
        positions.push(spot.x + spot.left[0] * corner[0], corner[1], spot.z + spot.left[1] * corner[0]);
        // Darker toward the water.
        const sunk = 0.4 + 0.6 * smoothStep(WATER_LEVEL - 0.05, WATER_LEVEL + 0.28, corner[1]);
        for (let channel = 0; channel < 3; channel += 1) {
          shades.push((colours[0][channel] + (colours[1][channel] - colours[0][channel]) * lit) * sunk);
        }
      }
      if (whole === true) {
        places.push(spot.along / total, 0, spot.along / total, 1);
      } else {
        places.push(spot.along / (tile * STONE_LONG), over / tile, spot.along / (tile * STONE_LONG), (over + deep) / tile);
      }
      if (index > 0) {
        const corner = first + index * 2;
        indices.push(corner - 2, corner, corner + 1, corner - 2, corner + 1, corner - 1);
      }
    }
    over += deep;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(places), 2));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(shades), 3));
  geometry.setIndex(indices);
  return geometry;
}

/* ------------------------------------------------------------------ */
/* Stone                                                                */
/* ------------------------------------------------------------------ */

// The paving, flat, with soft shade under what stands at its sides.
function addPaving(THREE, context, day, tile) {
  const { group, settings, random, quality } = context;
  const columns = 60;
  const rows = 14;
  const positions = [];
  const places = [];
  const shades = [];
  const indices = [];
  for (let row = 0; row <= rows; row += 1) {
    for (let column = 0; column <= columns; column += 1) {
      const x = PAVED_LEFT + ((PAVED_RIGHT - PAVED_LEFT) * column) / columns;
      const z = 2 + (edgeAt(x) + 0.05 - 2) * (row / rows);
      positions.push(x, PAVING_TOP, z);
      places.push(x / PAVING_TILE, z / PAVING_TILE);
      const patch = noiseAt(tile, x * 8 + 40, z * 11 + 80);
      const sides = smoothStep(PAVED_LEFT + 0.1, PAVED_LEFT + 1.8, x) * smoothStep(PAVED_RIGHT - 0.1, PAVED_RIGHT - 2, x);
      // The shade of the kerb lies along its foot.
      const under = smoothStep(edgeAt(x) + KERB_WIDE, edgeAt(x) + KERB_WIDE + 0.24, z);
      const lit = (0.5 + 0.5 * smoothStep(0.28, 0.66, patch)) * (0.45 + 0.55 * sides) * (0.5 + 0.5 * under) * (0.34 + 0.66 * smoothStep(-1.9, -3.9, z));
      shades.push(0.62 * lit, 0.56 * lit, 0.58 * lit);
      if (row > 0 && column > 0) {
        const corner = row * (columns + 1) + column;
        const above = corner - columns - 1;
        indices.push(above - 1, above, corner, above - 1, corner, corner - 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(places), 2));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(shades), 3));
  geometry.setIndex(indices);
  const map = textureFrom(THREE, paintPaving(random, tile, countFor(quality, 1024, 608, 400)), true, countFor(quality, 8, 4, 2));
  const paving = new THREE.Mesh(geometry, makeShownMaterial(THREE, settings, day, 0, { map, vertexColors: true, side: THREE.DoubleSide }));
  paving.name = "paving";
  group.add(paving);
  // The moss that has crept over it.
  const near = 0;
  const far = edgeAt(0) + KERB_WIDE;
  const mat = new THREE.PlaneGeometry(PAVED_RIGHT - PAVED_LEFT, near - far, 40, 8);
  mat.rotateX(-Math.PI / 2);
  mat.translate((PAVED_LEFT + PAVED_RIGHT) / 2, PAVING_TOP + 0.008, (near + far) / 2);
  const spots = mat.getAttribute("position");
  const tones = new Float32Array(spots.count * 3);
  for (let index = 0; index < spots.count; index += 1) {
    tones.fill(0.5 + 0.5 * smoothStep(-1.9, -3.4, spots.getZ(index)), index * 3, index * 3 + 3);
  }
  mat.setAttribute("color", new THREE.BufferAttribute(tones, 3));
  const mossMap = textureFrom(THREE, paintMossMat(random, tile, { left: PAVED_LEFT, right: PAVED_RIGHT, far, near }, countFor(quality, 1400, 900, 560)), false, countFor(quality, 8, 4, 2));
  const moss = new THREE.Mesh(mat, makeShownMaterial(THREE, settings, day, 0, { map: mossMap, vertexColors: true, transparent: true, depthWrite: false }));
  moss.renderOrder = 0.2;
  moss.name = "moss";
  group.add(moss);
}

// An urn of white stone cut into large facets: rings of corners, each turned half a step
// from the last. `place` is its foot and `size` how tall it is.
function urnGeometry(THREE, place, size) {
  const rings = [[0.26, 0], [0.4, 0.1], [0.5, 0.46], [0.4, 0.8], [0.27, 0.92], [0.31, 1]];
  const sides = 7;
  const positions = [];
  const places = [];
  const shades = [];
  // A corner of one ring.
  function cornerOf(ring, side) {
    const turn = ((side + (ring % 2) * 0.5) / sides) * Math.PI * 2;
    return [Math.cos(turn) * rings[ring][0], rings[ring][1], Math.sin(turn) * rings[ring][0]];
  }
  for (let ring = 0; ring + 1 < rings.length; ring += 1) {
    for (let side = 0; side < sides; side += 1) {
      let faces = [[cornerOf(ring, side), cornerOf(ring + 1, side), cornerOf(ring, side + 1)], [cornerOf(ring, side + 1), cornerOf(ring + 1, side), cornerOf(ring + 1, side + 1)]];
      if (ring % 2 !== 0) {
        faces = [[cornerOf(ring, side), cornerOf(ring + 1, side), cornerOf(ring + 1, side + 1)], [cornerOf(ring, side), cornerOf(ring + 1, side + 1), cornerOf(ring, side + 1)]];
      }
      for (const face of faces) {
        const middle = [0, 1, 2].map((axis) => {
          return (face[0][axis] + face[1][axis] + face[2][axis]) / 3;
        });
        const long = Math.hypot(middle[0], middle[2]);
        // Which way the facet looks: outward, and up or down by how the urn swells there.
        const swell = (rings[ring][0] - rings[ring + 1][0]) / (rings[ring + 1][1] - rings[ring][1]);
        const steep = Math.hypot(1, swell);
        const facing = (middle[0] / long / steep) * 0.5 + (swell / steep) * 0.6 - (middle[2] / long / steep) * 0.3;
        const lit = Math.min(1, Math.max(0, 0.34 + 0.6 * facing + 0.1 * Math.sin(side * 5.1 + ring * 3)));
        for (const corner of face) {
          positions.push(place[0] + corner[0] * size, place[1] + corner[1] * size, place[2] + corner[2] * size);
          places.push(corner[0] * 0.7 + 0.5, corner[1] * 0.7);
          for (let channel = 0; channel < 3; channel += 1) {
            shades.push(STONE_SHADED[channel] + (STONE_LIT[channel] - STONE_SHADED[channel]) * lit);
          }
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(places), 2));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(shades), 3));
  return geometry;
}

// The tall white blade that a wall sweeps up into: a curved side, `thick` metres deep.
function bladeGeometry(THREE, place, size, thick) {
  const inner = [];
  for (let step = 0; step <= 16; step += 1) {
    const share = step / 16;
    inner.push([0.34 + 2.4 * Math.pow(1 - share, 3.4), 0.5 + 4 * share]);
  }
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.4);
  shape.lineTo(2.74, -0.4);
  for (const point of inner) {
    shape.lineTo(point[0], point[1]);
  }
  shape.lineTo(0.05, 4.8);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false });
  geometry.scale(size, size, 1);
  geometry.rotateY(0.34);
  geometry.translate(place[0], place[1], place[2]);
  const position = geometry.getAttribute("position");
  const normal = geometry.getAttribute("normal");
  const shades = new Float32Array(position.count * 3);
  const places = new Float32Array(position.count * 2);
  for (let index = 0; index < position.count; index += 1) {
    let lit = 0.3 + 0.12 * smoothStep(0, 4, position.getY(index));
    if (Math.abs(normal.getZ(index)) < 0.7) {
      lit = 0.82;
    }
    for (let channel = 0; channel < 3; channel += 1) {
      shades[index * 3 + channel] = STONE_SHADED[channel] + (STONE_LIT[channel] - STONE_SHADED[channel]) * lit;
    }
    places[index * 2] = (position.getX(index) - place[0]) / 9 + 0.2;
    // The plain upper half of the stone's picture.
    places[index * 2 + 1] = 0.56 + position.getY(index) / 10.5;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(shades, 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(places, 2));
  // Without an index, like the urns.
  if (geometry.index !== null) {
    return geometry.toNonIndexed();
  }
  return geometry;
}

// The grass and ferns over the left kerb as the water shows them: ragged spikes of uneven
// height, dark at their feet, that leave gaps between them.
function leavesInWater(THREE, random, path) {
  const positions = [];
  const shades = [];
  for (let index = 1; index < path.length; index += 1) {
    const spot = path[index];
    const before = path[index - 1];
    const stretch = 0.5 + 0.5 * Math.sin(spot.along * 1.9) * Math.sin(spot.along * 0.7 + 1);
    for (let spike = 0; spike < 18; spike += 1) {
      const share = random();
      const out = 0.1 + random() * 0.5;
      const x = before.x + (spot.x - before.x) * share + spot.left[0] * out;
      const z = before.z + (spot.z - before.z) * share + spot.left[1] * out;
      const wide = 0.012 + random() * random() * 0.07;
      const tall = 0.24 + (0.2 + 0.5 * stretch) * random() * random();
      const lean = (random() - 0.5) * 0.7;
      const tone = 0.4 + random() * 0.9;
      const low = [0.05 * tone, 0.036 * tone, 0.012 * tone];
      const left = [x - spot.left[1] * wide, 0.12, z + spot.left[0] * wide];
      const right = [x + spot.left[1] * wide, 0.12, z - spot.left[0] * wide];
      const tip = [x - spot.left[1] * lean, tall, z + spot.left[0] * lean];
      // The way round that the water shows from the player's side.
      positions.push(...right, ...left, ...tip);
      shades.push(...low, ...low, 0.13 * tone, 0.105 * tone, 0.034 * tone);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(shades), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array((positions.length / 3) * 2), 2));
  return geometry;
}

// Kerbs, walls, soil, urns and the blade. Returns the parts that the water mirrors.
function addStonework(THREE, context, day, tile) {
  const { group, settings, random, quality } = context;
  const count = countFor(quality, 90, 60, 36);
  const leftPath = smoothPath(THREE, LEFT_KERB, count);
  const rightPath = smoothPath(THREE, RIGHT_WALL, count);
  const frontCorners = [];
  for (let step = 0; step <= 8; step += 1) {
    const x = PAVED_LEFT + ((PAVED_RIGHT - PAVED_LEFT) * step) / 8;
    frontCorners.push([x, edgeAt(x)]);
  }
  const frontPath = smoothPath(THREE, frontCorners, 40);
  const stone = [STONE_SHADED, STONE_LIT];
  const shaded = [[0.1, 0.066, 0.1], [0.56, 0.48, 0.5]];
  const kerbs = [
    // The front one runs from left to right, so the water is on its left.
    bandGeometry(THREE, frontPath, [[0.02, -1], [0, KERB_TOP - 0.03], [-0.03, KERB_TOP], [-KERB_WIDE, KERB_TOP], [-KERB_WIDE - 0.02, PAVING_TOP - 0.02]], shaded, 3),
    bandGeometry(THREE, leftPath, [[-0.02, -1], [0, 0.17], [0.03, 0.2], [0.24, 0.2], [0.26, 0]], shaded, 3),
    bandGeometry(THREE, rightPath, [[0.06, WALL_TOP], [0.06, WALL_TOP + 0.07], [-0.26, WALL_TOP + 0.07], [-0.28, 0]], stone, 3),
  ];
  // Urns, and the blade that the wall on the left sweeps up into.
  const cut = [
    urnGeometry(THREE, [-9.9, 0.05, -9.4], 1.15), urnGeometry(THREE, [-7.9, 0.05, -22], 1.0), urnGeometry(THREE, [11.7, WALL_TOP - 0.1, -8.6], 1.1), bladeGeometry(THREE, [-10.95, 0.02, -10.9], 0.8, 0.3),
  ];
  const map = textureFrom(THREE, paintWhiteStone(tile, countFor(quality, 768, 512, 256)), true, countFor(quality, 8, 4, 2));
  const material = makeShownMaterial(THREE, settings, day, 0.04, { map, vertexColors: true, side: THREE.DoubleSide });
  const kerb = new THREE.Mesh(joinGeometries(THREE, kerbs.concat(cut)), material);
  kerb.name = "stonework";
  group.add(kerb);
  // The face of the wall with the vines over it.
  const wallMap = textureFrom(THREE, paintVineWall(random, tile, countFor(quality, 3072, 2048, 1024)), false, countFor(quality, 8, 4, 2));
  const face = bandGeometry(THREE, rightPath, [[0, -0.55], [0, WALL_TOP]], [[0.62, 0.58, 0.68], [1, 1, 1]], 1, true);
  const wall = new THREE.Mesh(face, makeShownMaterial(THREE, settings, day, 0.04, { map: wallMap, vertexColors: true, side: THREE.DoubleSide }));
  wall.name = "wall";
  group.add(wall);
  addSoil(THREE, context, day, tile, leftPath, rightPath);
  const side = bandGeometry(THREE, leftPath, [[-0.02, -1], [0, 0.18]], [[0.06, 0.045, 0.05], [0.3, 0.26, 0.24]], 1);
  return [side, leavesInWater(THREE, random, leftPath), face];
}

// The earth in the planters, mossy and lumpy.
function addSoil(THREE, context, day, tile, leftPath, rightPath) {
  const { group, settings, quality } = context;
  const earth = [[0.03, 0.02, 0.008], [0.42, 0.27, 0.07]];
  const beds = [
    bandGeometry(THREE, leftPath, [[0.2, 0.1], [0.9, 0.2], [2, 0.16], [3.2, 0.02], [3.4, -1]], earth, 1.7),
    bandGeometry(THREE, rightPath, [[-0.2, WALL_TOP - 0.1], [-1.4, WALL_TOP + 0.1], [-4, WALL_TOP + 0.3], [-9, WALL_TOP + 0.5], [-9.4, -1]], earth, 1.7),
  ];
  const map = textureFrom(THREE, paintStone(tile, countFor(quality, 512, 384, 256)), true, countFor(quality, 4, 2, 1));
  const soil = new THREE.Mesh(joinGeometries(THREE, beds), makeShownMaterial(THREE, settings, day, 0.04, { map, vertexColors: true, side: THREE.DoubleSide }));
  soil.name = "soil";
  group.add(soil);
}

// Widens a boulder's lower half a little, so that it sits in the ground.
function settle(geometry, place, size) {
  const spots = geometry.getAttribute("position");
  for (let index = 0; index < spots.count; index += 1) {
    const under = (place[1] - spots.getY(index)) / size[1];
    const wider = 1 + 0.22 * smoothStep(0.05, 0.4, under);
    spots.setX(index, place[0] + (spots.getX(index) - place[0]) * wider);
    spots.setZ(index, place[2] + (spots.getZ(index) - place[2]) * wider);
  }
  return geometry;
}

// Dresses a boulder: smooth, dark on the side toward the player, with gold-green moss on what
// faces up and a wet band at the water. The stone's picture is laid on each face from the side
// it looks to, so that it is never stretched.
function dressBoulder(THREE, tile, geometry, bright) {
  const spots = geometry.getAttribute("position");
  // Which way each corner looks: the middle of what the faces that meet there do.
  const ways = new Map();
  const faces = [];
  const names = [];
  for (let index = 0; index < spots.count; index += 1) {
    names.push(spots.getX(index).toFixed(3) + " " + spots.getY(index).toFixed(3) + " " + spots.getZ(index).toFixed(3));
  }
  for (let index = 0; index < spots.count; index += 3) {
    const from = [spots.getX(index), spots.getY(index), spots.getZ(index)];
    const one = [spots.getX(index + 1) - from[0], spots.getY(index + 1) - from[1], spots.getZ(index + 1) - from[2]];
    const two = [spots.getX(index + 2) - from[0], spots.getY(index + 2) - from[1], spots.getZ(index + 2) - from[2]];
    const way = [one[1] * two[2] - one[2] * two[1], one[2] * two[0] - one[0] * two[2], one[0] * two[1] - one[1] * two[0]];
    faces.push(way);
    for (let corner = 0; corner < 3; corner += 1) {
      const sum = ways.get(names[index + corner]);
      if (sum === undefined) {
        ways.set(names[index + corner], way.slice());
      } else {
        for (let axis = 0; axis < 3; axis += 1) {
          sum[axis] += way[axis];
        }
      }
    }
  }
  const shades = new Float32Array(spots.count * 3);
  const places = new Float32Array(spots.count * 2);
  for (let index = 0; index < spots.count; index += 1) {
    const sum = ways.get(names[index]);
    const long = Math.max(0.000001, Math.hypot(sum[0], sum[1], sum[2]));
    const way = [sum[0] / long, sum[1] / long, sum[2] / long];
    const x = spots.getX(index);
    const y = spots.getY(index);
    const z = spots.getZ(index);
    const facing = Math.max(0, way[0] * SUN_WAY[0] + way[1] * SUN_WAY[1] + way[2] * SUN_WAY[2]);
    const light = bright * (0.2 + 0.85 * facing);
    const patch = noiseAt(tile, x * 16 + y * 9, z * 16 + 40) - 0.5;
    const mossy = smoothStep(0.3, 0.56, way[1] + patch * 0.9);
    const wet = smoothStep(WATER_LEVEL + 0.2, WATER_LEVEL + 0.06, y);
    const stone = [0.3, 0.19, 0.2];
    const moss = [0.62, 0.42, 0.1];
    for (let channel = 0; channel < 3; channel += 1) {
      shades[index * 3 + channel] = (stone[channel] + (moss[channel] * (0.7 + patch) - stone[channel]) * mossy) * light * (1 - 0.7 * wet);
    }
    const face = faces[Math.floor(index / 3)].map(Math.abs);
    let across = x;
    let up = y;
    if (face[1] > face[0] && face[1] > face[2]) {
      up = -z;
    } else if (face[0] > face[2]) {
      across = z;
    }
    places[index * 2] = across / 1.5;
    places[index * 2 + 1] = up / 1.5;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(shades, 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(places, 2));
  return geometry;
}

// Mossy boulders: one at the right end of the kerb, more in the planters and at the foot of
// the left kerb.
function addBoulders(THREE, context, day, tile) {
  const { group, settings, random, quality } = context;
  const detail = countFor(quality, 9, 6, 3);
  const pieces = [];
  for (const [place, size] of [
    [[7.7, -0.75, -5.3], [2.6, 2.6, 1.9]], [[8.1, -0.55, -6.9], [1.9, 2.2, 1.7]], [[16.2, 0.9, -12.2], [3.4, 2.4, 2.4]], [[-9.6, 0.25, -6.2], [1.6, 1.1, 1.3]], [[-10.6, 0.3, -12.6], [2.4, 1.7, 1.8]], [[-8.9, 0.2, -18.6], [2.0, 1.2, 1.5]],
  ]) {
    pieces.push(dressBoulder(THREE, tile, settle(rockGeometry(THREE, random, tile, detail, place, size), place, size), 1.3));
  }
  // Small ones in the water along the kerb.
  const stones = countFor(quality, 66, 42, 24);
  for (let stone = 0; stone < stones; stone += 1) {
    let z = -14 - random() * 15;
    const size = 0.16 + random() * random() * 0.6;
    let x = pathAt(LEFT_KERB, z) + 0.2 + random() * random() * 1.5;
    // A third of them lie before the great boulder.
    if (stone % 3 === 0) {
      z = -16.2 - random() * 0.7;
      x = 5.6 + random() * 6;
    }
    pieces.push(dressBoulder(THREE, tile, rockGeometry(THREE, random, tile, countFor(quality, 2, 1, 1), [x, WATER_LEVEL + size * 0.1, z], [size * 1.4, size * 0.8, size]), 0.75));
  }
  const map = textureFrom(THREE, paintStone(tile, countFor(quality, 512, 384, 256)), true, countFor(quality, 8, 4, 2));
  const boulders = new THREE.Mesh(joinGeometries(THREE, pieces), makeShownMaterial(THREE, settings, day, 0.03, { map, vertexColors: true }));
  boulders.name = "boulders";
  group.add(boulders);
}

/* ------------------------------------------------------------------ */
/* Plants                                                               */
/* ------------------------------------------------------------------ */

// Ferns, grass and flowers in the planters, thick along the kerb.
function addPlants(THREE, context, day) {
  const { group, settings, random, quality } = context;
  const clumps = [];
  // Sets one plant down.
  function plant(kind, x, y, z, tall, wide, tone) {
    clumps.push({ kind, x, y: y - 0.05, z, tall, half: (tall * wide) / 2, tone });
  }
  // One of the three kinds of grass.
  function grassKind() {
    return [PLANTS.grass, PLANTS.reeds, PLANTS.sward][Math.floor(random() * 3)];
  }
  const many = countFor(quality, 700, 460, 230);
  for (let index = 0; index < many; index += 1) {
    const z = -1 - Math.pow(random(), 0.8) * 32;
    const out = 0.35 + random() * 2.3;
    const x = pathAt(LEFT_KERB, z) - out;
    const chance = random();
    const tone = (0.42 + random() * random() * 0.85) * (1 - 0.14 * out);
    // Each kind grows in stretches of its own.
    const stretch = Math.sin(z * 0.7) + Math.sin(z * 0.31 + 2);
    if (chance < 0.4) {
      plant(PLANTS.leaves, x, 0.14, z, 0.36 + random() * 0.3, 1.5, tone * 0.9);
    } else if (chance < 0.7 && stretch > -0.5) {
      plant(grassKind(), x, 0.14, z, 0.55 + random() * 0.6, 1.15, tone * 1.05);
    } else if (chance < 0.86) {
      plant(PLANTS.fern, x, 0.14, z, 0.75 + random() * 0.6, 1.4, tone);
    } else if (z < -16 && stretch < 0.4) {
      plant(PLANTS.purple, x, 0.16, z, 0.7 + random() * 0.4, 1, 1);
    } else if (z < -8 && z > -13 && chance > 0.95) {
      plant(PLANTS.pink, x, 0.16, z, 0.8 + random() * 0.4, 0.8, 1);
    }
  }
  const across = countFor(quality, 1050, 640, 300);
  for (let index = 0; index < across; index += 1) {
    // Half of them in the wide bed on the far right, which only a wide window sees.
    let z = 0 - random() * 14.5;
    let out = 0.35 + random() * random() * 5;
    if (index % 2 === 0) {
      z = -2 - random() * 12.5;
      out = 1 + random() * 14;
    }
    const x = pathAt(RIGHT_WALL, z) + out;
    const y = WALL_TOP + 0.05 * Math.min(10, out);
    const tone = 0.45 + random() * 0.6;
    const chance = random();
    if (chance < 0.42) {
      plant(PLANTS.leaves, x, y, z, 0.3 + random() * 0.36, 1.9, tone);
    } else if (chance < 0.6) {
      plant(PLANTS.sward, x, y, z, 0.45 + random() * 0.4, 1.6, tone);
    } else if (chance < 0.76) {
      plant(grassKind(), x, y, z, 0.45 + random() * random() * 0.9, 1.15, tone);
    } else if (chance < 0.93) {
      plant(PLANTS.fern, x, y, z, 0.5 + random() * 0.6, 1.4, tone);
    } else {
      plant(PLANTS.blossom, x, y, z, 0.3 + random() * 0.3, 1.2, tone + 0.2);
    }
  }
  // In the urns.
  for (const [x, y, z, kind] of [[-9.9, 1.15, -9.4, PLANTS.blossom], [-7.9, 1.0, -22, PLANTS.purple], [11.7, 1.7, -8.6, PLANTS.purple]]) {
    for (let copy = 0; copy < 3; copy += 1) {
      plant(kind, x + (copy - 1) * 0.12, y, z + copy * 0.08, 0.72, 1.1, 1);
    }
    plant(PLANTS.leaves, x, y - 0.05, z + 0.26, 0.4, 1.7, 0.8);
  }
  // Tufts at the ends of the kerb and by the boulder.
  for (const [x, z, tall] of [[-7.2, -4.2, 0.34], [-6.9, -4.3, 0.22], [6.8, -4.15, 0.3], [6.5, -3.95, 0.2], [8.3, -3.4, 0.4], [8.0, -2.6, 0.3], [-7.2, -2.8, 0.26], [-5.9, -4.05, 0.3], [-6.4, -3.5, 0.4], [-7, -3.3, 0.5], [6, -3.9, 0.24], [7.3, -3.7, 0.42], [7.6, -3, 0.5]]) {
    plant(PLANTS.grass, x, PAVING_TOP + 0.03, z, tall, 1.3, 0.85);
    plant(PLANTS.leaves, x + 0.2, PAVING_TOP + 0.03, z + 0.1, tall * 0.6, 1.8, 0.7);
    plant(PLANTS.fern, x - 0.25, PAVING_TOP + 0.03, z + 0.05, tall * 1.1, 1.5, 0.85);
  }
  const map = textureFrom(THREE, paintPlants(random, countFor(quality, 448, 320, 192)), false, countFor(quality, 4, 2, 1));
  const plants = new THREE.Mesh(cardGeometry(THREE, random, clumps, PLANT_KINDS), makeShownMaterial(THREE, settings, day, 0.05, { map, vertexColors: true, alphaTest: 0.34, side: THREE.DoubleSide }));
  plants.name = "plants";
  group.add(plants);
}

// How thick the lily pads lie at a place, 0 to 1: in drifts along the kerb, the far shore and
// the great boulder, never where people cast.
function padShareAt(tile, x, z) {
  const kerb = x - pathAt(LEFT_KERB, z);
  if (kerb < 0.15) {
    return 0;
  }
  const drift = smoothStep(0.34, 0.6, noiseAt(tile, x * 9 + 90, z * 9 + 40));
  const left = smoothStep(4.2, 1.4, kerb) * smoothStep(-4.9, -6.4, z) * 1.3;
  const far = smoothStep(-15, -22, z) * 0.9;
  const right = smoothStep(4.9, 6.4, x) * smoothStep(-5.2, -7, z);
  let share = Math.max(left, far, right) * drift;
  if (z > -20) {
    share *= smoothStep(4.4, 5.2, Math.abs(x + 0.1));
  }
  return share;
}

// The pads' material. They ride the waves that roll up to the kerb (scene-wall.js), which
// the water lends it as it does the mirror over it (scene-mirror.js).
function padMaterial(THREE, settings, day) {
  const material = makeShownMaterial(THREE, settings, day, 0.05, { vertexColors: true, side: THREE.DoubleSide });
  const showAsPainted = material.onBeforeCompile;
  material.uniforms = wallUniforms();
  material.onBeforeCompile = function rideWaves(shader) {
    showAsPainted(shader);
    Object.assign(shader.uniforms, material.uniforms);
    shader.vertexShader = WALL_GLSL + shader.vertexShader.replace("#include <begin_vertex>", [
      "#include <begin_vertex>",
      "float lifted;",
      "vec2 slope;",
      "float foam;",
      "waterWallWave(position.xz, lifted, slope, foam);",
      "transformed.y += lifted * 1.12;",
    ].join("\n"));
  };
  material.customProgramCacheKey = function cacheKey() {
    return "esila-pads-" + settings.exposure;
  };
  return material;
}

// Lily pads: round leaves with a notch, green gold where the light is on them, brown in
// the shade, and petals and specks floating between.
function addPads(THREE, context, day, tile) {
  const { group, settings, random, quality } = context;
  const positions = [];
  const shades = [];
  const sides = countFor(quality, 11, 8, 6);
  const tries = countFor(quality, 13000, 6200, 2500);
  const surface = WATER_LEVEL + 0.045;
  for (let index = 0; index < tries; index += 1) {
    const x = -8.6 + random() * 21;
    const z = -5 - random() * 22;
    if (random() > padShareAt(tile, x, z) || x > pathAt(RIGHT_WALL, z) - 0.3) {
      continue;
    }
    const size = 0.06 + random() * random() * 0.17;
    const turn = random() * Math.PI * 2;
    const height = surface + random() * 0.012;
    const light = 0.3 + random() * random() * 0.95;
    let tint = [0.3 * light, 0.24 * light, 0.04 * light];
    if (random() < 0.16) {
      tint = [0.3 * light, 0.16 * light, 0.05 * light];
    }
    const lean = (random() - 0.5) * 0.14;
    for (let side = 0; side < sides; side += 1) {
      const from = turn + 0.2 + (side / sides) * (Math.PI * 2 - 0.4);
      const to = turn + 0.2 + ((side + 1) / sides) * (Math.PI * 2 - 0.4);
      // Three corners, seen from above.
      positions.push(x, height, z);
      positions.push(x + Math.cos(to) * size, height + Math.cos(to) * size * lean + 0.004, z + Math.sin(to) * size);
      positions.push(x + Math.cos(from) * size, height + Math.cos(from) * size * lean + 0.004, z + Math.sin(from) * size);
      shades.push(tint[0] * 0.55, tint[1] * 0.55, tint[2] * 0.55, ...tint, ...tint);
    }
  }
  const specks = countFor(quality, 900, 520, 240);
  for (let index = 0; index < specks; index += 1) {
    const x = -8 + random() * 17;
    const z = -5 - random() * random() * 20;
    if (x < pathAt(LEFT_KERB, z) + 0.1 || x > pathAt(RIGHT_WALL, z) - 0.1) {
      continue;
    }
    const size = 0.008 + random() * random() * 0.026;
    const turn = random() * 6.3;
    let tint = [0.42, 0.34, 0.3];
    if (random() < 0.35) {
      tint = [0.4, 0.2, 0.06];
    }
    for (let corner = 0; corner < 3; corner += 1) {
      positions.push(x + Math.cos(turn - corner * 2.1) * size, surface, z + Math.sin(turn - corner * 2.1) * size);
      shades.push(...tint);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(shades), 3));
  const pads = new THREE.Mesh(geometry, padMaterial(THREE, settings, day));
  pads.name = "pads";
  group.add(pads);
  return pads;
}

// The shadows of the tree's branches on the water and the paving. Returns their material.
function addBranchShadows(THREE, context, day) {
  const { group, settings, random, quality } = context;
  const geometry = new THREE.PlaneGeometry(17, 23);
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(-1.2, WATER_LEVEL + 0.034, -17.5);
  const map = textureFrom(THREE, paintBranchShadows(random, countFor(quality, 1024, 768, 512)), false, countFor(quality, 8, 4, 2));
  const material = makeShownMaterial(THREE, settings, day, 0, { map, transparent: true, depthWrite: false });
  // The same again over the paving, a little above it.
  const nearer = new THREE.PlaneGeometry(16.2, 5.2);
  nearer.rotateX(-Math.PI / 2);
  nearer.translate(0.4, PAVING_TOP + 0.014, -1.72);
  const places = nearer.getAttribute("uv");
  for (let index = 0; index < places.count; index += 1) {
    // The right half of the picture.
    places.setX(index, 0.5 + places.getX(index) * 0.5);
  }
  const further = geometry.getAttribute("uv");
  for (let index = 0; index < further.count; index += 1) {
    further.setX(index, further.getX(index) * 0.5);
  }
  const shadows = new THREE.Mesh(joinGeometries(THREE, [geometry, nearer]), material);
  shadows.renderOrder = 0.93;
  shadows.name = "branch shadows";
  group.add(shadows);
  return material;
}

// Everything solid. Returns the parts the water mirrors (`mirrored`), the `pads` and the
// material of the `shadows` on the water.
export function addGarden(THREE, context, day, tile) {
  addPaving(THREE, context, day, tile);
  // Short gold grass where the paving's picture has moss, and along its joints.
  addBladeGrass(THREE, context, day, { top: PAVING_TOP, innerZ: 3, outerZ: -4.36, sideTop: PAVING_TOP, sideStartX: 30, endX: 40 }, {
    foot: [0.05, 0.032, 0.008], tip: [0.46, 0.28, 0.07], tufts: [12000, 3300, 1100],
    shareAt(x, z) {
      if (x < PAVED_LEFT + 0.3 || x > PAVED_RIGHT - 0.4 || z < edgeAt(x) + KERB_WIDE + 0.03) {
        return 0;
      }
      const joint = Math.abs(z / PAVING_ROW - Math.round(z / PAVING_ROW)) * PAVING_ROW;
      const moss = mossAt(tile, x / PAVING_TILE, 1 - z / PAVING_TILE);
      const sides = smoothStep(4.6, 7.4, Math.abs(x));
      // Thick on the beds, but thin where a landed fish lies.
      const bed = smoothStep(0.05, 0.5, bedAt(tile, x, z)) * (0.55 - 0.45 * smoothStep(-3.3, -3.6, z) * smoothStep(6, 5.4, Math.abs(x)));
      return Math.max(bed, smoothStep(0.05, 0.015, joint) * smoothStep(0.4, 0.6, moss) * 0.8, smoothStep(0.63, 0.7, moss) * smoothStep(-1.9, -2.7, z), sides * 0.5);
    },
  });
  const mirrored = addStonework(THREE, context, day, tile);
  addBoulders(THREE, context, day, tile);
  addPlants(THREE, context, day);
  return { mirrored, pads: addPads(THREE, context, day, tile), shadows: addBranchShadows(THREE, context, day) };
}

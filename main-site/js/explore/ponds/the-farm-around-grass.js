// Explore: the grass, clover and dandelions of the Farm, which cover the ground closely
// wherever nobody drives or walks.
//
// A meadow for the whole farm would be far too much to draw. So the thick grass goes along
// with you: the ground is divided into squares, each with tufts that always stand in the
// same places, and only the squares close to the camera and in front of it are filled.
// Tufts shrink into the ground toward the edge of that round, each at its own distance, so
// nothing pops up. Further off stand larger tufts that stay where they are, and the ground
// itself is painted as turf (the-farm-around-turf.js).

import { seededRandom } from "../../fishing/fish-models.js";
import { countFor } from "../../fishing/scene-parts.js";
import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";
import { distanceToPath, placeInSectors } from "./around-kit.js";
import { DITCH, DITCH_HALF, bareShare, cloverShare, insideCliff } from "./the-farm-around-land.js";
import { CELL } from "./the-farm-around-look.js";

const SEED = 341;
// The side of a square of the meadow (metres).
const SQUARE = 3;
// The meadow is filled again when the camera has moved this far (metres) or turned this
// much (radians).
const STEP = 1.2;
const TURN = 0.2;
// Squares that were worked out are kept, up to this many.
const MOST_SQUARES = 1600;
// The numbers kept for each tuft: x, y, z, turn, width, height, reach, kind, red, green, blue.
const TUFT_NUMBERS = 11;
// The kinds of tufts, by where they are on the picture of plants.
const KINDS = [CELL.grass, CELL.flowers, CELL.clover];

// A tuft, 1 high and 1 wide: `cards` cards that stand beside each other and lean outward
// all ways, so that it looks round from every side.
function tuftGeometry(THREE, cards) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const colours = [];
  const gives = [];
  const indices = [];
  const [left, foot, right, top] = KINDS[0];
  for (let card = 0; card < cards; card += 1) {
    const angle = (card / cards) * Math.PI * 2 + 0.3;
    const wayX = Math.cos(angle);
    const wayZ = Math.sin(angle);
    // Across the way that it leans to, a little askew.
    const sideX = -Math.sin(angle + 0.35) * 0.5;
    const sideZ = Math.cos(angle + 0.35) * 0.5;
    const first = positions.length / 3;
    for (const [side, up] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) {
      const out = 0.1 + 0.2 * up;
      positions.push(wayX * out + sideX * side, up, wayZ * out + sideZ * side);
      normals.push(wayX * 0.25, 1, wayZ * 0.25);
      colours.push(0.74 + 0.34 * up, 0.76 + 0.32 * up, 0.74 + 0.34 * up);
      gives.push(up * 0.05);
    }
    uvs.push(left, foot, right, foot, right, top, left, top);
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(normals), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
  geometry.setAttribute("give", new THREE.BufferAttribute(new Float32Array(gives), 1));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
}

// What grows at a place: { tall (metres), kind (a number of KINDS), light, dry }, or null
// where nothing does. `random` is the square's own.
function growthAt(random, pointX, pointZ, height, isBuiltOn) {
  const inside = insideCliff(pointX, pointZ);
  const bare = bareShare(pointX, pointZ);
  if (height === null || height < 0.12 || (inside > -0.7 && inside < 7) || random() < bare * 2.4 - 0.1 || isBuiltOn(pointX, pointZ)) {
    return null;
  }
  const clover = cloverShare(pointX, pointZ);
  const patch = fractalNoise(pointX * 0.22 + 11, pointZ * 0.22 + 4, SEED, 2);
  const byWater = smoothStep(DITCH_HALF + 2.8, DITCH_HALF + 1, distanceToPath(DITCH, pointX, pointZ));
  const long = smoothStep(0.55, 0.72, patch);
  // Short turf nearly everywhere, long pale grass in clumps, clover in patches.
  let tall = (0.1 + 0.11 * random() + (0.1 + 0.36 * random()) * long) * (1 + 1.1 * byWater);
  let kind = 0;
  let light = 0.7 + 0.26 * random();
  if (random() < clover * 0.85 - 0.08) {
    // Out of the same leaves as the ground below, so as light as that.
    light *= 1.3;
    kind = 2;
    tall = 0.08 + 0.09 * random();
  } else if (random() < 0.07 + 0.12 * smoothStep(0.5, 0.36, patch)) {
    kind = 1;
    tall = Math.min(tall, 0.2 + 0.12 * random());
  }
  return { tall: tall * (1 - 0.4 * bare), kind, light, dry: 0.4 + 0.6 * long };
}

// Works out the tufts of one square.
function fillSquare(column, row, density, heightAt, isBuiltOn) {
  const random = seededRandom((column + 4000) * 8191 + (row + 4000) * 127 + SEED);
  const tufts = [];
  const count = Math.round(density * SQUARE * SQUARE);
  for (let tuft = 0; tuft < count; tuft += 1) {
    const x = (column + random()) * SQUARE;
    const z = (row + random()) * SQUARE;
    const height = heightAt(x, z);
    const growth = growthAt(random, x, z, height, isBuiltOn);
    if (growth !== null) {
      let wide = 0.26 + growth.tall * 0.95;
      if (growth.kind === 2) {
        wide = 0.3 + growth.tall * 1.2;
      }
      const { light, dry } = growth;
      // The earlier ones of a square are seen from the furthest off.
      const reach = 0.5 + 0.5 * (1 - tuft / count);
      tufts.push(x, height - 0.02, z, random() * 6.283, wide, growth.tall, reach, growth.kind, light * (0.9 + 0.16 * dry), light, light * (0.8 + 0.1 * dry));
    }
  }
  return new Float32Array(tufts);
}

// The meadow that goes along with the camera. Returns { mesh, follow(camera), thinOut() }:
// call follow() for each picture.
export function makeMeadow(THREE, { quality, heightAt, isBuiltOn, material, reach }) {
  let density = countFor(quality, 11.5, 8.5, 5.6);
  const most = countFor(quality, 7500, 4200, 1500);
  const geometry = tuftGeometry(THREE, countFor(quality, 3, 3, 2));
  const kindPlaces = new THREE.InstancedBufferAttribute(new Float32Array(most * 3), 3);
  kindPlaces.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute("tuftKind", kindPlaces);
  const mesh = new THREE.InstancedMesh(geometry, material, most);
  mesh.name = "around-meadow";
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(most * 3), 3);
  mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  const squares = new Map();
  const seenFrom = { x: Infinity, y: 0, z: 0, heading: 0 };
  const way = new THREE.Vector3();

  // The tufts of a square, worked out the first time that they are wanted.
  function squareAt(column, row) {
    const key = column + "," + row;
    if (!squares.has(key)) {
      if (squares.size > MOST_SQUARES) {
        squares.clear();
      }
      squares.set(key, fillSquare(column, row, density, heightAt, isBuiltOn));
    }
    return squares.get(key);
  }

  // Writes one tuft into the lists that are drawn.
  function put(slot, tufts, from) {
    const turn = tufts[from + 3];
    const wide = tufts[from + 4];
    const matrix = mesh.instanceMatrix.array;
    const first = slot * 16;
    matrix.fill(0, first, first + 16);
    matrix[first] = Math.cos(turn) * wide;
    matrix[first + 2] = -Math.sin(turn) * wide;
    matrix[first + 5] = tufts[from + 5];
    matrix[first + 8] = Math.sin(turn) * wide;
    matrix[first + 10] = Math.cos(turn) * wide;
    matrix[first + 12] = tufts[from];
    matrix[first + 13] = tufts[from + 1];
    matrix[first + 14] = tufts[from + 2];
    matrix[first + 15] = 1;
    const kind = KINDS[tufts[from + 7]];
    kindPlaces.array[slot * 3] = kind[0] - KINDS[0][0];
    kindPlaces.array[slot * 3 + 1] = kind[1] - KINDS[0][1];
    kindPlaces.array[slot * 3 + 2] = tufts[from + 6] * reach;
    mesh.instanceColor.array.set(tufts.subarray(from + 8, from + TUFT_NUMBERS), slot * 3);
  }

  // Fills the squares round the camera again.
  function fill(eye) {
    let count = 0;
    const around = Math.ceil(reach / SQUARE);
    const middleColumn = Math.floor(eye.x / SQUARE);
    const middleRow = Math.floor(eye.z / SQUARE);
    const headX = Math.cos(seenFrom.heading);
    const headZ = Math.sin(seenFrom.heading);
    for (let row = middleRow - around; row <= middleRow + around; row += 1) {
      for (let column = middleColumn - around; column <= middleColumn + around; column += 1) {
        const offsetX = (column + 0.5) * SQUARE - eye.x;
        const offsetZ = (row + 0.5) * SQUARE - eye.z;
        const isBehind = offsetX * headX + offsetZ * headZ < -SQUARE * 1.6 - Math.max(0, eye.y - 4);
        if (!isBehind && Math.hypot(offsetX, offsetZ) < reach + SQUARE) {
          const tufts = squareAt(column, row);
          for (let from = 0; from < tufts.length && count < most; from += TUFT_NUMBERS) {
            const away = Math.hypot(tufts[from] - eye.x, tufts[from + 1] - eye.y, tufts[from + 2] - eye.z);
            if (away < tufts[from + 6] * reach + STEP) {
              put(count, tufts, from);
              count += 1;
            }
          }
        }
      }
    }
    mesh.count = count;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
    kindPlaces.needsUpdate = true;
  }

  return {
    mesh,
    follow(camera) {
      camera.getWorldDirection(way);
      const eye = camera.position;
      let heading = seenFrom.heading;
      if (Math.hypot(way.x, way.z) > 0.2) {
        heading = Math.atan2(way.z, way.x);
      }
      const turned = Math.abs(Math.atan2(Math.sin(heading - seenFrom.heading), Math.cos(heading - seenFrom.heading)));
      if (Math.hypot(eye.x - seenFrom.x, eye.y - seenFrom.y, eye.z - seenFrom.z) > STEP * 0.8 || turned > TURN) {
        Object.assign(seenFrom, { x: eye.x, y: eye.y, z: eye.z, heading });
        fill(eye);
      }
    },
    // Fewer tufts, for a device that turns out to be slow.
    thinOut() {
      density *= 0.5;
      squares.clear();
      seenFrom.x = Infinity;
    },
  };
}

// The larger tufts further off, which stay where they are. Returns their meshes.
export function addFarTufts(THREE, { group, quality, random, heightAt, isBuiltOn, material, centre }) {
  const tufts = [];
  const wanted = countFor(quality, 4000, 2000, 560);
  for (let attempt = 0; attempt < wanted * 6 && tufts.length < wanted; attempt += 1) {
    let x = -122 + random() * 130;
    let z = -36 + random() * 184;
    if (attempt % 3 === 0) {
      x = -72 + random() * 70;
      z = -10 + random() * 78;
    }
    if (attempt % 6 === 1) {
      x = -104 + random() * 76;
      z = 92 + random() * 46;
    }
    // Some of it grows right of the jetty and up in the wood on the cliff.
    if (attempt % 6 === 2) {
      x = 4 + random() * 98;
      z = -20 + random() * 122;
    }
    const inside = insideCliff(x, z);
    const height = heightAt(x, z);
    const patch = fractalNoise(x * 0.22 + 11, z * 0.22 + 4, SEED, 2);
    if (height > 0.12 && patch > 0.4 && (inside < -0.7 || inside > 10) && !isBuiltOn(x, z) && bareShare(x, z) < 0.3) {
      const byWater = smoothStep(DITCH_HALF + 2.6, DITCH_HALF + 1, distanceToPath(DITCH, x, z));
      const tall = (0.18 + 0.12 * random() + (0.14 + 0.3 * random()) * smoothStep(0.46, 0.66, patch)) * (1 + 1.3 * byWater);
      const tone = 0.58 + random() * 0.24;
      const wide = 0.44 + tall * 1.5;
      tufts.push({ x, y: height - 0.02, z, sx: wide, sy: tall, sz: wide, rotation: random() * 6.283, colour: new THREE.Color(tone * (0.94 + random() * 0.14), tone, tone * 0.86) });
    }
  }
  const meshes = placeInSectors(THREE, group, tuftGeometry(THREE, 2), material, tufts, countFor(quality, 4, 3, 2), centre);
  for (const mesh of meshes) {
    mesh.name = "around-grass";
  }
  return meshes;
}

// The made-up rock that is shown when the map of a real asteroid does not load
// (see shaped-rocks.js): lumpy, cratered and strewn with boulders, shaped on the
// processor.

import { seededRandom, valueNoise } from "./noise.js";

/* The shape of one rock. */

// Makes the recipe of a rock: its three axes, its craters and its boulders.
// The same seed always gives the same rock. `settings` (all optional):
//   lumpiness   how far it is from an egg, 0 to 1
//   craters     how many craters
//   boulders    how many boulders lie on it
//   stretch     the lengths of its three half axes, about 1 each
function createRecipe(seed, settings) {
  const random = seededRandom(seed);

  // A random direction.
  function randomDirection() {
    const height = random() * 2 - 1;
    const angle = random() * Math.PI * 2;
    const ring = Math.sqrt(1 - height * height);
    return [Math.cos(angle) * ring, height, Math.sin(angle) * ring];
  }

  const recipe = { lumpiness: 0.55, craterCount: 22, boulderCount: 26, stretch: null, shift: random() * 60, craters: [], boulders: [] };
  if (settings.lumpiness !== undefined) {
    recipe.lumpiness = settings.lumpiness;
  }
  if (settings.craters !== undefined) {
    recipe.craterCount = settings.craters;
  }
  if (settings.boulders !== undefined) {
    recipe.boulderCount = settings.boulders;
  }
  recipe.stretch = [1.12 + random() * 0.18, 0.74 + random() * 0.16, 0.82 + random() * 0.18];
  if (settings.stretch !== undefined) {
    recipe.stretch = settings.stretch;
  }
  for (let index = 0; index < recipe.craterCount; index += 1) {
    // Many small craters and a few large ones, as on real asteroids.
    const reach = 0.09 + 0.42 * Math.pow(random(), 3.2);
    recipe.craters.push({ direction: randomDirection(), reach, depth: reach * (0.22 + random() * 0.16) });
  }
  for (let index = 0; index < recipe.boulderCount; index += 1) {
    const reach = 0.025 + 0.06 * Math.pow(random(), 3);
    recipe.boulders.push({ direction: randomDirection(), reach, height: reach * (0.5 + random() * 0.5) });
  }
  return recipe;
}

// How far the rock's surface is from its middle in the direction (x, y, z),
// before its axes are stretched.
function radiusOf(recipe, x, y, z) {
  const shift = recipe.shift;
  let radius = 1;
  radius += recipe.lumpiness * 0.85 * (valueNoise(x * 1.15 + shift, y * 1.15, z * 1.15) - 0.5);
  radius += recipe.lumpiness * 0.34 * (valueNoise(x * 2.7 + shift, y * 2.7 + 9, z * 2.7) - 0.5);
  radius += recipe.lumpiness * 0.13 * (valueNoise(x * 6.5, y * 6.5 + shift, z * 6.5) - 0.5);
  radius += recipe.lumpiness * 0.05 * (valueNoise(x * 15, y * 15, z * 15 + shift) - 0.5);
  for (const crater of recipe.craters) {
    const facing = x * crater.direction[0] + y * crater.direction[1] + z * crater.direction[2];
    if (facing < 0.5) {
      continue;
    }
    const across = Math.acos(Math.min(1, facing)) / crater.reach;
    if (across < 1) {
      radius += crater.depth * (Math.max(across * across, 0.12) - 1) + crater.depth * 0.22;
    } else if (across < 1.7) {
      const fall = (1.7 - across) / 0.7;
      radius += crater.depth * 0.22 * fall * fall;
    }
  }
  for (const boulder of recipe.boulders) {
    const facing = x * boulder.direction[0] + y * boulder.direction[1] + z * boulder.direction[2];
    if (facing < 0.98) {
      continue;
    }
    const across = Math.acos(Math.min(1, facing)) / boulder.reach;
    if (across < 1) {
      radius += boulder.height * Math.sqrt(1 - across * across);
    }
  }
  return radius;
}

// Builds a rock as a geometry about 1 unit in radius. `detail` is how often
// each side of the 20 starting triangles is cut: the rock has 20 x (detail +
// 1)^2 faces (detail 4: 500, 9: 2,000, 16: 5,780, 30: 19,220). Normals are measured on
// the shape itself, not on its faces, so it never looks cut from flat pieces.
export function createRockGeometry(THREE, seed, detail, settings) {
  const recipe = createRecipe(seed, settings);
  const source = new THREE.IcosahedronGeometry(1, detail);
  const corners = source.attributes.position;
  const known = new Map();
  const positions = [];
  const normals = [];
  const indices = [];
  const step = 0.6 / (detail + 2);
  const point = new THREE.Vector3();
  const sideA = new THREE.Vector3();
  const sideB = new THREE.Vector3();
  const near = new THREE.Vector3();
  const slopeA = new THREE.Vector3();
  const slopeB = new THREE.Vector3();
  const middle = new THREE.Vector3();

  // The point of the rock's surface in a direction, written into `target`.
  function placeOnRock(direction, target) {
    const radius = radiusOf(recipe, direction.x, direction.y, direction.z);
    target.set(direction.x * radius * recipe.stretch[0], direction.y * radius * recipe.stretch[1], direction.z * radius * recipe.stretch[2]);
  }

  for (let index = 0; index < corners.count; index += 1) {
    point.fromBufferAttribute(corners, index).normalize();
    // Corners shared by several triangles are worked out once.
    const key = `${Math.round(point.x * 8192)},${Math.round(point.y * 8192)},${Math.round(point.z * 8192)}`;
    let place = known.get(key);
    if (place === undefined) {
      place = positions.length / 3;
      known.set(key, place);
      if (Math.abs(point.y) < 0.9) {
        sideA.set(0, 1, 0);
      } else {
        sideA.set(1, 0, 0);
      }
      sideA.cross(point).normalize();
      sideB.crossVectors(point, sideA);
      placeOnRock(point, middle);
      placeOnRock(near.copy(point).addScaledVector(sideA, step).normalize(), slopeA);
      placeOnRock(near.copy(point).addScaledVector(sideB, step).normalize(), slopeB);
      slopeA.sub(middle);
      slopeB.sub(middle);
      slopeA.cross(slopeB).normalize();
      positions.push(middle.x, middle.y, middle.z);
      normals.push(slopeA.x, slopeA.y, slopeA.z);
    }
    indices.push(place);
  }
  source.dispose();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(normals), 3));
  geometry.setIndex(indices);
  return geometry;
}

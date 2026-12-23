// Fishing: stones, ground and plants for the banks of the ponds whose far scenery
// is painted (see scene-paintings.js, whose makeShownMaterial() they are for).

import { joinGeometries } from "./scene-plants.js";
import { stepBetween } from "./scene-rock-paint.js";
import { smoothStep } from "./scene-terrain.js";

// Colours a shape by how it faces the sun: `stone` where it is bare, `moss` over
// `mossy` of what faces up, all `bright` times. Lays its texture by place, `tile`
// metres to a side. `sunWay` is the way to the sun.
export function dressStone(THREE, geometry, look) {
  const { stone, moss, mossy, bright, tile, sunWay } = look;
  const stoneColour = new THREE.Color(stone);
  const mossColour = new THREE.Color(moss);
  const position = geometry.getAttribute("position");
  const normal = geometry.getAttribute("normal");
  const colours = new Float32Array(position.count * 3);
  const places = new Float32Array(position.count * 2);
  for (let index = 0; index < position.count; index += 1) {
    const x = position.getX(index);
    const y = position.getY(index);
    const z = position.getZ(index);
    const up = normal.getY(index);
    const facing = normal.getX(index) * sunWay[0] + up * sunWay[1] + normal.getZ(index) * sunWay[2];
    const light = bright * (0.3 + 0.74 * Math.max(0, facing));
    const patch = 0.5 + 0.5 * Math.sin(x * 2.3 + Math.sin(z * 1.7) * 2) * Math.sin(z * 2.9 + y * 3.1 + 1);
    const green = smoothStep(1.05 - mossy, 1.35 - mossy, up * 0.6 + patch * 0.55);
    colours[index * 3] = (stoneColour.r + (mossColour.r - stoneColour.r) * green) * light;
    colours[index * 3 + 1] = (stoneColour.g + (mossColour.g - stoneColour.g) * green) * light;
    colours[index * 3 + 2] = (stoneColour.b + (mossColour.b - stoneColour.b) * green) * light;
    if (Math.abs(up) > 0.6) {
      places[index * 2] = x / tile;
      places[index * 2 + 1] = -z / tile;
    } else if (Math.abs(normal.getX(index)) > Math.abs(normal.getZ(index))) {
      places[index * 2] = -z / tile;
      places[index * 2 + 1] = y / tile;
    } else {
      places[index * 2] = x / tile;
      places[index * 2 + 1] = y / tile;
    }
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(places, 2));
  return geometry;
}

// A box between two corners.
export function boxBetween(THREE, from, to) {
  const geometry = new THREE.BoxGeometry(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  geometry.translate((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2);
  return geometry;
}

// A flat-topped stone with worn edges: `points` are [x, z] places round it, `top`
// how high it is and `thick` how deep it goes.
export function slabGeometry(THREE, points, top, thick) {
  const positions = [];
  let middleX = 0;
  let middleZ = 0;
  for (const point of points) {
    middleX += point[0] / points.length;
    middleZ += point[1] / points.length;
  }
  // Rings from the flat top, over the worn edge, down into the water.
  const rings = [[0.8, top], [0.97, top - Math.min(0.1, thick * 0.3)], [1.05, top - thick]];
  // The place of a point on one ring.
  function placeOn(ring, index) {
    const point = points[index % points.length];
    return [middleX + (point[0] - middleX) * rings[ring][0], rings[ring][1], middleZ + (point[1] - middleZ) * rings[ring][0]];
  }
  for (let index = 0; index < points.length; index += 1) {
    positions.push(middleX, top + 0.02, middleZ, ...placeOn(0, index), ...placeOn(0, index + 1));
    for (let ring = 0; ring < 2; ring += 1) {
      positions.push(...placeOn(ring, index), ...placeOn(ring + 1, index + 1), ...placeOn(ring, index + 1));
      positions.push(...placeOn(ring, index), ...placeOn(ring + 1, index), ...placeOn(ring + 1, index + 1));
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.computeVertexNormals();
  return geometry;
}

// Whether a place is inside an outline.
export function isInside(outline, across, down) {
  let isWithin = false;
  for (let index = 0; index < outline.length; index += 1) {
    const from = outline[index];
    const to = outline[(index + 1) % outline.length];
    if ((from[1] > down) !== (to[1] > down) && across < ((to[0] - from[0]) * (down - from[1])) / (to[1] - from[1]) + from[0]) {
      isWithin = !isWithin;
    }
  }
  return isWithin;
}

// Flat ground inside `outlines` drawn in a pond's drawing: groundAt(across, down,
// height) turns their places into [x, z], and `top` is how high the ground is.
export function groundGeometry(THREE, outlines, groundAt, top) {
  const grounds = [];
  for (const outline of outlines) {
    const shape = new THREE.Shape();
    for (let index = 0; index < outline.length; index += 1) {
      const place = groundAt(outline[index][0], outline[index][1], top);
      if (index === 0) {
        shape.moveTo(place[0], -place[1]);
      } else {
        shape.lineTo(place[0], -place[1]);
      }
    }
    const ground = new THREE.ExtrudeGeometry(shape, { depth: 0.3, bevelEnabled: false });
    ground.rotateX(-Math.PI / 2);
    ground.translate(0, top - 0.3, 0);
    const position = ground.getAttribute("position");
    const places = new Float32Array(position.count * 2);
    for (let index = 0; index < position.count; index += 1) {
      places[index * 2] = position.getX(index) / 3.5;
      places[index * 2 + 1] = position.getZ(index) / 3.5;
    }
    ground.setAttribute("uv", new THREE.BufferAttribute(places, 2));
    grounds.push(ground);
  }
  return joinGeometries(THREE, grounds);
}

// One bank drawn in a pond's drawing, from the water's edge `edge` (rows of [down,
// across]) outward to `far` (across). groundAt(across, down, height) turns a place
// in the drawing into [x, z]; heightAt(x, z, away, edge, down) gives how high the
// bank stands there, `away` from its edge; lightAt(across, down) how brightly it is
// lit; and its texture is `tile` metres to a side.
export function bankGeometry(THREE, look) {
  const { edge, far, groundAt, heightAt, lightAt, tile } = look;
  const rows = 26;
  const columns = 34;
  const positions = [];
  const places = [];
  const colours = [];
  const indices = [];
  const first = edge[0][0];
  const last = edge[edge.length - 1][0];
  for (let row = 0; row <= rows; row += 1) {
    const down = first + (last - first) * Math.pow(row / rows, 1.3);
    const start = stepBetween(edge, down) + 6 * Math.sin(down * 0.31) + 4 * Math.sin(down * 0.13);
    for (let column = 0; column <= columns; column += 1) {
      const across = start + (far - start) * Math.pow(column / columns, 2.2);
      const place = groundAt(across, down, 0);
      positions.push(place[0], heightAt(place[0], place[1], Math.abs(across - start), edge, down), place[1]);
      places.push(place[0] / tile, place[1] / tile);
      const light = lightAt(across, down);
      colours.push(light, light, light);
      if (row > 0 && column > 0) {
        const corner = row * (columns + 1) + column;
        const above = corner - columns - 1;
        indices.push(above - 1, corner - 1, corner, above - 1, corner, above);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(places), 2));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
  geometry.setIndex(indices);
  return geometry;
}

// Upright cards for clumps of plants, joined into one shape. Each clump has its
// foot (`x`, `y`, `z`), a `half` width and how `tall` it is (metres), a `tone` that
// lights or darkens it, and its `kind`: which of the `kinds` pictures that stand
// side by side in the texture it shows.
export function cardGeometry(THREE, random, clumps, kinds) {
  const positions = new Float32Array(clumps.length * 12);
  const places = new Float32Array(clumps.length * 8);
  const colours = new Float32Array(clumps.length * 12);
  const indices = [];
  for (let index = 0; index < clumps.length; index += 1) {
    const clump = clumps[index];
    const turn = (random() - 0.5) * 1.1;
    const left = (clump.kind + 0.02) / kinds;
    for (let corner = 0; corner < 4; corner += 1) {
      const side = (corner % 2) * 2 - 1;
      const up = Math.floor(corner / 2);
      positions[index * 12 + corner * 3] = clump.x + Math.cos(turn) * clump.half * side;
      positions[index * 12 + corner * 3 + 1] = clump.y + clump.tall * up;
      positions[index * 12 + corner * 3 + 2] = clump.z + Math.sin(turn) * clump.half * side;
      places[index * 8 + corner * 2] = left + ((side * 0.5 + 0.5) * 0.96) / kinds;
      places[index * 8 + corner * 2 + 1] = up;
      colours.fill(clump.tone, index * 12 + corner * 3, index * 12 + corner * 3 + 3);
    }
    indices.push(index * 4, index * 4 + 1, index * 4 + 3, index * 4, index * 4 + 3, index * 4 + 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(places, 2));
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  geometry.setIndex(indices);
  return geometry;
}

// A flat piece of stone through four corners given anticlockwise from the near left,
// with `lights` ([red, green, blue]) at its near and its far edge. Its texture covers
// `tile` metres to a side.
export function stonePiece(THREE, corners, lights, tile) {
  const positions = [];
  const places = [];
  const colours = [];
  for (let index = 0; index < 4; index += 1) {
    const corner = corners[index];
    positions.push(corner[0], corner[1], corner[2]);
    places.push((corner[0] + corner[1] * 0.3) / tile, (corner[1] - corner[2]) / tile);
    colours.push(...lights[Math.floor(index / 2)]);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(places), 2));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.computeVertexNormals();
  return geometry;
}

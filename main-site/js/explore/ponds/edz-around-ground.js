// Explore: the lie of the land round The Outskirts, past what Fishing drew: the
// town's slope behind the lake, the ledge with the hotel, the gorge under the
// dam, the cliff with the hanging forest, the rocky knob behind the church's
// hill, the wooded slope that falls into the mist in the west, and the snowy
// mountains all round.
//
// +x is right of the lake, +z behind the start. The gorge, the cliff and the
// knob are smaller than in the game, and nearer.

import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";
import { EDGE_DEPTH, distanceToPath, sinkAtEdge } from "./around-kit.js";
import { addAir } from "./edz-around-look.js";
import { ARCADE, SEED, SQUARE, arcadeShare, bankTop, insideWest, westHeight, westShare, westSink, westTint } from "./edz-around-plan.js";

export { SEED, SQUARE };

// The water under the dam, and the lake it holds back.
export const BASIN = { x: 164, z: 12, radiusX: 31, radiusZ: 47, height: 4.6 };
export const RESERVOIR = { height: 28.5 };
// The dam runs along z at this x; the round hall stands at its right end.
export const DAM = { x: 205, farZ: -66, nearZ: 62, crest: 32, hallZ: 36 };
// The knob behind the church's hill.
export const KNOB = { x: 86, z: -250, height: 74 };
// The earth track that leaves the square into the forest.
export const FOREST_TRACK = [[-53, 85], [-58, 98], [-68, 114]];
// The street from the lake up through the town, the one along the front of the
// hotel, the ways between the town and the square, and the forest track.
export const STREETS = [
  [[4, 9], [8, 22], [11, 40], [10, 62], [13, 84], [18, 106]],
  [[8, 22], [28, 21], [46, 14], [54, -4], [55, -26], [53, -52]],
  [[11, 60], [-4, 62], [-18, 61]],
  FOREST_TRACK,
  [[11, 62], [34, 66], [62, 65], [96, 58]],
];

// One hill's share at a place: 1 in the middle, 0 at `reach` times its radius.
function bump(pointX, pointZ, hill) {
  const across = (pointX - hill.x) / hill.radiusX;
  const back = (pointZ - hill.z) / hill.radiusZ;
  return Math.exp(-(across * across + back * back));
}

// How deep in the basin a place is: 0 at its middle, 1 at the water's edge.
export function basinShare(pointX, pointZ) {
  const wander = 0.86 + 0.3 * fractalNoise(pointX * 0.05 + 9, pointZ * 0.05 + 4, SEED + 61, 3);
  return Math.hypot((pointX - BASIN.x) / BASIN.radiusX, (pointZ - BASIN.z) / BASIN.radiusZ) / wander;
}

// The land behind the start: a grassy bank, then the town's ground, which
// climbs a little to the south, with the level square on the left.
export function landHeight(pointX, pointZ) {
  const rolling = 0.4 + 1.5 * fractalNoise(pointX * 0.021 + 11, pointZ * 0.021 + 5, SEED, 3) * smoothStep(6, 26, pointZ);
  let height = rolling + 4.4 * smoothStep(28, 96, pointZ);
  const fromSquare = Math.hypot(pointX - SQUARE.x, pointZ - SQUARE.z);
  height = height + (SQUARE.height - height) * (1 - smoothStep(SQUARE.radius + 5, SQUARE.radius + 17, fromSquare));
  // Streets are a little sunk and even.
  for (const street of STREETS) {
    const away = distanceToPath(street, pointX, pointZ);
    height = height - 0.18 * (1 - smoothStep(2.5, 5, away));
  }
  // The floor of the building with the arches is level with the square.
  height = height + (ARCADE.floor - 0.25 - height) * arcadeShare(pointX, pointZ);
  height = westHeight(pointX, pointZ, height);
  // The west has a finer mesh of its own; this one lies under it.
  return height - westSink(pointX, pointZ);
}

// The land further out, as it is meant to be before its rim sinks.
function outerWish(pointX, pointZ) {
  const broad = fractalNoise(pointX * 0.013 + 30, pointZ * 0.013 + 30, SEED + 3, 3);
  const rough = fractalNoise(pointX * 0.06 + 8, pointZ * 0.06 + 2, SEED + 7, 3) - 0.5;
  // West: the forest slope, down into the mist.
  const west = smoothStep(-118, -196, pointX);
  let height = 4.5 + broad * 7 + rough * 2.4;
  height = height + (-4.5 + broad * 9 - height) * west;
  // South: a wooded rise behind the last houses.
  height = height + 10 * smoothStep(104, 146, pointZ) * (0.5 + broad) * (1 - west);
  // East: the ledge the hotel stands on, up to the lip of the gorge.
  const east = smoothStep(86, 122, pointX);
  height = height + (8 + broad * 4 + rough * 2 - height) * east;
  // North of the dam the town climbs onto rock that the dam leans on.
  const north = smoothStep(118, 176, pointX) * smoothStep(-34, -76, pointZ);
  height = height + 21 * north * (0.8 + 0.4 * broad) + rough * 5 * north;
  // South of it stands the cliff with the hanging forest.
  const cliffLine = 74 + 13 * (fractalNoise(pointX * 0.04, 6, SEED + 67, 2) - 0.5);
  const cliff = smoothStep(cliffLine - 13, cliffLine + 15, pointZ) * smoothStep(116, 152, pointX);
  height = height + 32 * cliff * (0.86 + 0.32 * broad) + rough * 9 * cliff * (1 - smoothStep(cliffLine + 14, cliffLine + 40, pointZ));
  // Behind the dam lies its lake, between low shores.
  const behind = smoothStep(DAM.x + 3, DAM.x + 7, pointX);
  if (behind > 0) {
    const shore = smoothStep(40, 62, Math.abs(pointZ + 4) - broad * 22 + smoothStep(248, 272, pointX) * 60);
    const upper = RESERVOIR.height - 3.5 + (8 + broad * 9 + rough * 3) * shore;
    height = height + (Math.max(upper, height * shore) - height) * behind;
  }
  // The gorge.
  const inBasin = basinShare(pointX, pointZ);
  if (pointX < DAM.x + 3) {
    const bowl = BASIN.height - 2.6 + 3.4 * smoothStep(0.7, 1.1, inBasin) + rough * 1.6 * smoothStep(0.8, 1.2, inBasin);
    height = bowl + (height - bowl) * smoothStep(1.04, 1.42, inBasin);
  }
  // The knob: a rounded hill, and a rock standing on it.
  const flank = bump(pointX, pointZ, { x: KNOB.x, z: KNOB.z, radiusX: 40, radiusZ: 34 });
  const rock = bump(pointX, pointZ, { x: KNOB.x + 5, z: KNOB.z - 2, radiusX: 12, radiusZ: 13 }) + 0.42 * bump(pointX, pointZ, { x: KNOB.x - 14, z: KNOB.z + 8, radiusX: 9, radiusZ: 10 });
  const shoulder = bump(pointX, pointZ, { x: KNOB.x - 42, z: KNOB.z + 20, radiusX: 34, radiusZ: 24 });
  const saddle = bump(pointX, pointZ, { x: 44, z: -208, radiusX: 58, radiusZ: 26 });
  const gullies = Math.abs(fractalNoise(pointX * 0.05 + 70, pointZ * 0.05, SEED + 71, 3) - 0.5) * 2;
  height = height + (KNOB.height * 0.66 * flank + 24 * shoulder + 16 * saddle) * (0.84 + 0.36 * gullies) + KNOB.height * 0.14 * Math.pow(rock, 0.55) * (0.8 + 0.5 * gullies);
  return westHeight(pointX, pointZ, height) - westSink(pointX, pointZ);
}

// The top of Fishing's green hill behind the church, read off its mesh, so that
// a flyer glides over it and not into its hollow inside. Dulls its green too.
// Returns a function
// (x, z) that gives a height, or null beside the hill.
export function readHillTop(THREE, pond) {
  const cell = 1.5;
  const box = { left: -80, far: -202, columns: 100, rows: 56 };
  const tops = new Float32Array(box.columns * box.rows).fill(-Infinity);
  const corners = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];

  // Writes one triangle's height into every cell whose middle it covers.
  function lay(first, second, third) {
    const area = (second.x - first.x) * (third.z - first.z) - (third.x - first.x) * (second.z - first.z);
    if (Math.abs(area) < 0.0001) {
      return;
    }
    const fromColumn = Math.max(0, Math.ceil((Math.min(first.x, second.x, third.x) - box.left) / cell));
    const toColumn = Math.min(box.columns - 1, Math.floor((Math.max(first.x, second.x, third.x) - box.left) / cell));
    const fromRow = Math.max(0, Math.ceil((Math.min(first.z, second.z, third.z) - box.far) / cell));
    const toRow = Math.min(box.rows - 1, Math.floor((Math.max(first.z, second.z, third.z) - box.far) / cell));
    for (let row = fromRow; row <= toRow; row += 1) {
      for (let column = fromColumn; column <= toColumn; column += 1) {
        const pointX = box.left + column * cell;
        const pointZ = box.far + row * cell;
        const toSecond = ((pointX - first.x) * (third.z - first.z) - (third.x - first.x) * (pointZ - first.z)) / area;
        const toThird = ((second.x - first.x) * (pointZ - first.z) - (pointX - first.x) * (second.z - first.z)) / area;
        if (toSecond > -0.001 && toThird > -0.001 && toSecond + toThird < 1.001) {
          const index = row * box.columns + column;
          tops[index] = Math.max(tops[index], first.y + (second.y - first.y) * toSecond + (third.y - first.y) * toThird);
        }
      }
    }
  }

  // Under a flyer's eye its bright green was a lawn: moss and dry grass now.
  function dull(colours) {
    for (let index = 0; index < colours.count; index += 1) {
      const patch = 0.8 + 0.4 * fractalNoise(index * 0.37, 5, SEED + 35, 2);
      colours.setXYZ(index, colours.getX(index) * 0.78 * patch, colours.getY(index) * 0.6 * patch, colours.getZ(index) * 0.8 * patch);
    }
    colours.needsUpdate = true;
  }

  pond.group.traverse(function look(object) {
    if (object.isMesh !== true || object.isInstancedMesh === true || object.geometry.index === null) {
      return;
    }
    const size = new THREE.Box3().setFromObject(object);
    const isHill = Math.abs(size.min.x + 78) < 2 && Math.abs(size.max.x - 68) < 2 && size.max.z < -110 && size.max.y > 20;
    if (!isHill) {
      return;
    }
    const places = object.geometry.getAttribute("position");
    const index = object.geometry.index;
    if (object.geometry.getAttribute("color") !== undefined) {
      dull(object.geometry.getAttribute("color"));
    }
    for (let first = 0; first < index.count; first += 3) {
      for (let corner = 0; corner < 3; corner += 1) {
        corners[corner].fromBufferAttribute(places, index.getX(first + corner)).applyMatrix4(object.matrixWorld);
      }
      lay(corners[0], corners[1], corners[2]);
    }
  });

  return function hillTop(pointX, pointZ) {
    const across = (pointX - box.left) / cell;
    const back = (pointZ - box.far) / cell;
    if (!(across >= 0 && back >= 0 && across < box.columns - 1 && back < box.rows - 1)) {
      return null;
    }
    const first = Math.floor(back) * box.columns + Math.floor(across);
    const shareX = across % 1;
    const shareZ = back % 1;
    const near = tops[first] * (1 - shareX) + tops[first + 1] * shareX;
    const far = tops[first + box.columns] * (1 - shareX) + tops[first + box.columns + 1] * shareX;
    const height = near * (1 - shareZ) + far * shareZ;
    if (!Number.isFinite(height)) {
      return null;
    }
    return height;
  };
}

// 0 at the outer rim of all land and past it, 1 well inside.
function rimShare(pointX, pointZ) {
  // Behind the dam it stays whole, or its lake would run out into the mist.
  const wander = 1 - 0.2 * fractalNoise(pointX * 0.016 + 5, pointZ * 0.016 + 9, SEED + 73, 3) * (1 - 0.85 * smoothStep(190, 240, pointX));
  // It reaches further out in the west and south, round the stream's lake.
  let across = (pointX - 62) / 272;
  if (pointX < 62) {
    across = (pointX - 62) / 365;
  }
  let back = (pointZ + 62) / 268;
  if (pointZ > -62) {
    back = (pointZ + 62) / 365;
  }
  const out = Math.pow(Math.pow(Math.abs(across), 3) + Math.pow(Math.abs(back), 3), 1 / 3) / wander;
  return 1 - smoothStep(0.86, 1.02, out);
}

const OUTER = { left: -300, right: 334, far: -330, near: 292 };

// Builds the outer land as one grid with a hole where the old land lies whole.
// `inner` is the land behind the start (makeLand), `pond` the pond. Returns
// { mesh, heightAt(x, z) or null where there is none, darken(x, z, radius,
// strength), finish() }.
export async function makeOuterLand(THREE, { pond, inner, material, quality, breathe }) {
  let cell = 6.4;
  if (quality === "medium") {
    cell = 11;
  } else if (quality === "low") {
    cell = 18;
  }
  const columns = Math.round((OUTER.right - OUTER.left) / cell);
  const rows = Math.round((OUTER.near - OUTER.far) / cell);
  const heights = new Float32Array((columns + 1) * (rows + 1));
  const isShown = new Uint8Array(heights.length);
  // Where a column of the grid stands.
  function placeX(column) {
    return OUTER.left + (column / columns) * (OUTER.right - OUTER.left);
  }
  // Where a row of the grid stands.
  function placeZ(row) {
    return OUTER.far + (row / rows) * (OUTER.near - OUTER.far);
  }

  // The old land at a place: { own (as it was made), left (what is left of it
  // where its rim sinks) }, or null past it.
  function oldLand(pointX, pointZ) {
    if (inner.isInside(pointX, pointZ)) {
      return { own: landHeight(pointX, pointZ), left: inner.heightAt(pointX, pointZ) };
    }
    if (Math.abs(pointX) < 130 && pointZ < 3 && pointZ > -200) {
      const own = pond.heightAt(pointX, pointZ);
      return { own, left: sinkAtEdge(pointX, pointZ, own) };
    }
    return null;
  }

  for (let row = 0; row <= rows; row += 1) {
    for (let column = 0; column <= columns; column += 1) {
      const pointX = placeX(column);
      const pointZ = placeZ(row);
      const index = row * (columns + 1) + column;
      let height = EDGE_DEPTH - 1 + (outerWish(pointX, pointZ) - EDGE_DEPTH + 1) * rimShare(pointX, pointZ);
      const old = oldLand(pointX, pointZ);
      let share = 1;
      if (old !== null) {
        const whole = (old.left - EDGE_DEPTH) / Math.max(0.5, old.own - EDGE_DEPTH);
        share = Math.max(smoothStep(0.01, 0.14, 1 - whole), smoothStep(90, 112, Math.abs(pointX)), smoothStep(-168, -184, pointZ));
        // The banks of mist begin inside the old land's far corners.
        share = Math.max(share, smoothStep(58, 72, Math.abs(pointX)) * smoothStep(-126, -142, pointZ));
        if (pond.shoreDistance(pointX, pointZ) < 4) {
          share = 0;
        }
        const hidden = old.left - 0.7 - cell * 0.05;
        height = hidden + (height - hidden) * share;
        if (1 - whole > 0.004 && share > 0) {
          // Where the old land sinks this one takes its place at once, or the mist
          // would lie in the gap.
          height = Math.max(height, old.own - 0.3);
          share = 1;
        }
      }
      heights[index] = height;
      if (share > 0.001) {
        isShown[index] = 1;
      }
    }
    await breathe();
  }
  const positions = new Float32Array(heights.length * 3);
  const colours = new Float32Array(heights.length * 3);
  // How much light the trees leave at each corner: never less than a part.
  const lightLeft = new Float32Array(heights.length).fill(1);
  for (let index = 0; index < heights.length; index += 1) {
    const column = index % (columns + 1);
    const row = Math.floor(index / (columns + 1));
    positions.set([placeX(column), heights[index], placeZ(row)], index * 3);
    colours.set(outerTint(placeX(column), placeZ(row), heights[index]), index * 3);
  }
  await breathe();
  const indices = [];
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const first = row * (columns + 1) + column;
      const second = first + columns + 1;
      const isNeeded = isShown[first] + isShown[first + 1] + isShown[second] + isShown[second + 1] > 0;
      const isAbove = Math.max(heights[first], heights[first + 1], heights[second], heights[second + 1]) > EDGE_DEPTH - 0.6;
      if (isNeeded && isAbove) {
        indices.push(first, second, first + 1, first + 1, second, second + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  growOverRock(geometry);
  geometry.computeBoundingSphere();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = "around-outer-land";
  await breathe();

  // The height of the outer land at a place, or null beside it.
  function heightAt(pointX, pointZ) {
    const across = ((pointX - OUTER.left) / (OUTER.right - OUTER.left)) * columns;
    const back = ((pointZ - OUTER.far) / (OUTER.near - OUTER.far)) * rows;
    if (across < 0 || back < 0 || across >= columns || back >= rows) {
      return null;
    }
    const column = Math.floor(across);
    const row = Math.floor(back);
    const first = row * (columns + 1) + column;
    const second = first + columns + 1;
    const shareX = across - column;
    const shareZ = back - row;
    if (shareX + shareZ <= 1) {
      return heights[first] + (heights[first + 1] - heights[first]) * shareX + (heights[second] - heights[first]) * shareZ;
    }
    return heights[second + 1] + (heights[second] - heights[second + 1]) * (1 - shareX) + (heights[first + 1] - heights[second + 1]) * (1 - shareZ);
  }

  // The soft dark spot under a tree or a wall.
  function darken(pointX, pointZ, radius, strength) {
    const reach = Math.ceil((radius * 1.6) / cell);
    const column = Math.round(((pointX - OUTER.left) / (OUTER.right - OUTER.left)) * columns);
    const row = Math.round(((pointZ - OUTER.far) / (OUTER.near - OUTER.far)) * rows);
    for (let down = Math.max(0, row - reach); down <= Math.min(rows, row + reach); down += 1) {
      for (let right = Math.max(0, column - reach); right <= Math.min(columns, column + reach); right += 1) {
        const offset = Math.hypot(placeX(right) - pointX, placeZ(down) - pointZ);
        const corner = down * (columns + 1) + right;
        const left = Math.max(0.42, lightLeft[corner] * (1 - strength * Math.exp(-(offset * offset) / (radius * radius))));
        const shade = left / lightLeft[corner];
        lightLeft[corner] = left;
        const index = corner * 3;
        colours[index] = colours[index] * shade;
        colours[index + 1] = colours[index + 1] * shade;
        colours[index + 2] = colours[index + 2] * shade;
      }
    }
  }

  return {
    mesh,
    heightAt,
    darken,
    finish() {
      geometry.getAttribute("color").needsUpdate = true;
    },
  };
}

// The ground's material shows bare rock wherever a slope is steep. On the
// cliffs of the pictures rock only breaks through here and there, so most
// slopes are given out as gentler than they are: moss grows there.
export function growOverRock(geometry) {
  const places = geometry.getAttribute("position");
  const normals = geometry.getAttribute("normal");
  for (let index = 0; index < places.count; index += 1) {
    const patch = fractalNoise(places.getX(index) * 0.06 + 40, places.getZ(index) * 0.06 + 70, SEED + 91, 3);
    const bare = 0.42 + 0.58 * smoothStep(0.5, 0.66, patch);
    const across = normals.getX(index) * bare;
    const back = normals.getZ(index) * bare;
    const up = normals.getY(index);
    const length = Math.hypot(across, up, back);
    normals.setXYZ(index, across / length, up / length, back / length);
  }
}

// The ground's own material for the outer land, with rock that is laid on from
// the side: seen from above only, as Fishing needs it, its picture is drawn out
// into long smears on a cliff.
export function makeRockyMaterial(material) {
  const rocky = material.clone();
  if (material.defines !== undefined) {
    rocky.defines = Object.assign({}, material.defines);
  }
  rocky.onBeforeCompile = function addCliffs(shader, renderer) {
    material.onBeforeCompile.call(material, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace("vec3 landColour = mix(", [
      "// The two upright sides, blended by which way the slope looks.",
      "vec2 cliffSides = abs(normalize(groundNormal).xz) + 0.001;",
      "float cliffTurn = smoothstep(0.35, 0.65, cliffSides.x / (cliffSides.x + cliffSides.y));",
      "vec2 cliffDrift = macro.rg * 1.3;",
      "#ifdef CHEAP_GROUND",
      "  vec3 cliffColour = texture2D(dirtMap, mix(groundWorld.xy, groundWorld.zy, step(0.5, cliffTurn)) * vec2(0.16, 0.1) + cliffDrift).rgb;",
      "  cliffColour = mix(cliffColour, vec3(dot(cliffColour, vec3(0.33))), 0.6) * 1.15;",
      "#else",
      "  vec3 cliffColour = mix(texture2D(rockMap, groundWorld.xy * vec2(0.15, 0.085) + cliffDrift).rgb, texture2D(rockMap, groundWorld.zy * vec2(0.15, 0.085) + cliffDrift).rgb, cliffTurn);",
      "#endif",
      "float cliffMoss = smoothstep(0.42, 0.7, macro.g * 0.6 + macro.b * 0.4);",
      "rockColour = mix(cliffColour * vec3(0.62, 0.66, 0.62), cliffColour * vec3(0.42, 0.56, 0.24), cliffMoss * 0.8);",
      "vec3 landColour = mix(",
    ].join("\n"));
  };
  rocky.customProgramCacheKey = function cacheKey() {
    return "explore-edz-cliffs-" + material.customProgramCacheKey();
  };
  return rocky;
}

// Shares that turn grass into the floor of the forest and the town's yards:
// brown earth and needles, with grass left in patches.
export function floorTint(pointX, pointZ) {
  const patch = smoothStep(0.42, 0.62, fractalNoise(pointX * 0.052 + 21, pointZ * 0.052 + 77, SEED + 31, 3));
  const drift = 0.8 + 0.4 * fractalNoise(pointX * 0.2 + 5, pointZ * 0.2, SEED + 33, 2);
  return [(1.34 - 0.24 * patch) * drift, (0.86 + 0.08 * patch) * drift, (0.7 - 0.14 * patch) * drift];
}

// How the outer land is tinted: dark under the trees, bright on the open tops
// of the hills, pale shingle round the basin.
function outerTint(pointX, pointZ, height) {
  if (westShare(pointX, pointZ) > 0.5) {
    return westTint(pointX, pointZ);
  }
  const drift = 0.72 + 0.5 * fractalNoise(pointX * 0.045 + 50, pointZ * 0.045 + 50, SEED + 20, 3);
  const floor = floorTint(pointX, pointZ);
  const tint = [drift * 1.34 * floor[0], drift * 1.3 * floor[1], drift * 0.96 * floor[2]];
  const high = smoothStep(24, 44, height) * (0.6 + 0.5 * fractalNoise(pointX * 0.03, pointZ * 0.03, SEED + 27, 2));
  tint[0] = tint[0] * (1 - 0.24 * high);
  tint[1] = tint[1] * (1 + 0.1 * high);
  // The flanks of the knob are green, as in the pictures from the air.
  const green = bump(pointX, pointZ, { x: KNOB.x - 6, z: KNOB.z + 22, radiusX: 74, radiusZ: 60 }) * (1 - smoothStep(32, 50, height));
  tint[0] = tint[0] * (1 - 0.06 * green);
  tint[1] = tint[1] * (1 + 0.12 * green);
  tint[2] = tint[2] * (1 - 0.1 * green);
  // The cliff right of the dam is moss and bushes more than bare earth.
  const cliff = smoothStep(112, 140, pointX) * smoothStep(56, 72, pointZ);
  tint[0] = tint[0] * (1 + 0.3 * cliff);
  tint[1] = tint[1] * (1 + 0.3 * cliff);
  tint[2] = tint[2] * (1 - 0.12 * cliff);
  // Between the hotel and the water lies the rubble of the old bank.
  const bank = smoothStep(98, 112, pointX) * (1 - smoothStep(1.3, 2.3, basinShare(pointX, pointZ))) * smoothStep(-60, -40, pointZ);
  const gravel = bank * smoothStep(0.4, 0.56, fractalNoise(pointX * 0.07 + 15, pointZ * 0.07 + 3, SEED + 29, 3));
  for (let index = 0; index < 3; index += 1) {
    tint[index] = tint[index] + ([1.9, 1.42, 1.5][index] - tint[index]) * gravel * 0.8;
  }
  if (pointX < DAM.x + 4) {
    const shingle = (1 - smoothStep(1, 1.32, basinShare(pointX, pointZ))) * (1 - smoothStep(6, 9.5, height));
    for (let index = 0; index < 3; index += 1) {
      tint[index] = tint[index] + ([2.2, 1.9, 2.1][index] - tint[index]) * shingle * 0.85;
    }
  }
  return tint;
}

// The tint of the land behind the start: worn along the streets, drier by the
// houses. At its first row it is the old ground's own.
export function landTint(pointX, pointZ) {
  const western = westShare(pointX, pointZ);
  if (western > 0.99) {
    return westTint(pointX, pointZ);
  }
  const drift = 0.78 + 0.5 * fractalNoise(pointX * 0.045 + 50, pointZ * 0.045 + 50, SEED + 20, 3);
  const dry = fractalNoise(pointX * 0.03 + 90, pointZ * 0.03, SEED + 23, 2);
  const tint = [drift * (1.3 + dry * 0.7), drift * (0.95 + dry * 0.4), drift * 1.06];
  let away = Infinity;
  for (const street of STREETS) {
    away = Math.min(away, distanceToPath(street, pointX, pointZ));
  }
  const town = smoothStep(20, 34, pointZ) * smoothStep(-20, 0, pointX) * 0.6;
  const worn = Math.max((1 - smoothStep(2, 9, away)) * 0.8, town) * smoothStep(5, 14, pointZ);
  const floor = floorTint(pointX, pointZ);
  const share = 1 - smoothStep(0, 9, pointZ);
  for (let index = 0; index < 3; index += 1) {
    tint[index] = tint[index] * floor[index];
    tint[index] = tint[index] + ([1.34, 1.04, 1.06][index] - tint[index]) * worn;
    tint[index] = tint[index] + (1 - tint[index]) * share;
  }
  if (western > 0) {
    const other = westTint(pointX, pointZ);
    return tint.map(function blend(part, index) {
      return part + (other[index] - part) * western;
    });
  }
  return tint;
}

// A finer piece of land of its own, laid over the coarser ones in the ground's
// own material. `options`: { columns, rows, placeAt(column, row) -> [x, z],
// heightAt(x, z), tintAt(x, z), material, name, breathe }. Returns the mesh and
// darken(x, z, radius, strength).
export async function makeFineLand(THREE, options) {
  const { columns, rows, breathe } = options;
  const across = columns + 1;
  const positions = new Float32Array(across * (rows + 1) * 3);
  const colours = new Float32Array(positions.length);
  for (let row = 0; row <= rows; row += 1) {
    for (let column = 0; column <= columns; column += 1) {
      const [pointX, pointZ] = options.placeAt(column, row);
      const index = (row * across + column) * 3;
      positions.set([pointX, options.heightAt(pointX, pointZ), pointZ], index);
      colours.set(options.tintAt(pointX, pointZ), index);
    }
    if (row % 6 === 0) {
      await breathe();
    }
  }
  const indices = [];
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const first = row * across + column;
      indices.push(first, first + across, first + 1, first + 1, first + across, first + across + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  const mesh = new THREE.Mesh(geometry, options.material);
  mesh.name = options.name;
  mesh.receiveShadow = true;
  return {
    mesh,
    // The soft dark spot under a tree or a wall.
    darken(pointX, pointZ, radius, strength) {
      for (let index = 0; index < positions.length; index += 3) {
        const offX = positions[index] - pointX;
        const offZ = positions[index + 2] - pointZ;
        const away = offX * offX + offZ * offZ;
        if (away < radius * radius * 4) {
          const shade = 1 - strength * Math.exp(-away / (radius * radius));
          colours[index] = colours[index] * shade;
          colours[index + 1] = colours[index + 1] * shade;
          colours[index + 2] = colours[index + 2] * shade;
        }
      }
    },
  };
}

// How high the fine land of the west lies: as wished, but its rim dives under the
// coarser lands beside it.
export function fineWestHeight(pointX, pointZ) {
  let height = landHeight(pointX, pointZ);
  const further = smoothStep(-112, -128, pointX);
  if (further > 0) {
    height = height + (outerWish(pointX, pointZ) - height) * further;
  }
  height = height + westSink(pointX, pointZ);
  return height - 1.1 * (1 - smoothStep(0, 3.2, insideWest(pointX, pointZ)));
}

// The top of the bank over the halls as it is drawn and flown over, or null beside
// it. bankTop is its bare shape; here its foot runs out into the ground in a soft
// curve, where the two would otherwise meet in a line like a knife's edge.
export function bankSurface(pointX, pointZ) {
  const top = bankTop(pointX, pointZ);
  if (top === null) {
    return null;
  }
  const land = landHeight(pointX, pointZ) - 0.12;
  const over = top - land;
  const soft = 1.7;
  if (over >= soft) {
    return top;
  }
  if (over <= -soft) {
    // Well under the ground it goes deeper, out of sight.
    return land + (over + soft) * 0.5;
  }
  return land + (over + soft) * (over + soft) / (4 * soft);
}

/* ------------------------------------------------------------------ */
/* The snowy mountains                                                  */
/* ------------------------------------------------------------------ */

// How high the mountains stand in a direction (radians, 0 toward +x and on
// toward +z), before their crags. The biggest is behind the dam, broad-topped
// with lower peaks at each side of it; the north stays low, behind the Shard.
const PEAKS = [
  { angle: -0.06, width: 0.2, height: 300 }, { angle: 0.2, width: 0.12, height: 250 }, { angle: -0.4, width: 0.13, height: 210 },
  { angle: 0.7, width: 0.24, height: 150 }, { angle: 1.25, width: 0.22, height: 215 }, { angle: 1.72, width: 0.17, height: 260 },
  { angle: 2.3, width: 0.24, height: 200 }, { angle: 2.86, width: 0.17, height: 290 }, { angle: 3.2, width: 0.18, height: 240 },
  { angle: 3.78, width: 0.2, height: 190 }, { angle: 4.3, width: 0.2, height: 120 }, { angle: 5.0, width: 0.2, height: 110 }, { angle: 5.55, width: 0.18, height: 180 },
];

// How high the mountains reach in one direction.
function mountainHeight(angle) {
  let height = 86;
  for (const peak of PEAKS) {
    let away = Math.abs(angle - peak.angle) % (Math.PI * 2);
    away = Math.min(away, Math.PI * 2 - away);
    height = Math.max(height, 86 + (peak.height - 24) * Math.exp(-Math.pow(away / (peak.width * 1.3), 1.5)));
  }
  return height;
}

export const MOUNTAIN_REACH = 1480;

// What the mountains' shader adds to the corners' light: crags, gullies and
// patches of snow, finer than any corner. The light comes in as the red of the
// corner's colour.
const MOUNTAIN_PAINT = `
  float cragBroad = mountainRidges(vec2(mountainPlace.x * 0.016, mountainPlace.y * 0.011));
  float cragFine = mountainRidges(vec2(mountainPlace.x * 0.052 + 7.0, mountainPlace.y * 0.03 + cragBroad));
  float crag = cragBroad * 0.6 + cragFine * 0.4;
  float snowLine = mountainPlace.y + (cragBroad - 0.5) * 210.0 + (cragFine - 0.5) * 150.0;
  float snowShare = smoothstep(190.0, 330.0, snowLine) * smoothstep(0.42, 0.8, crag);
  float mountainLight = vColor.r * (0.72 + 0.5 * crag);
  vec3 rockColour = mix(vec3(0.13, 0.19, 0.27), vec3(0.12, 0.17, 0.27), smoothstep(20.0, 110.0, mountainPlace.y));
  diffuseColor.rgb = mix(rockColour * (0.55 + 0.85 * mountainLight), vec3(0.5, 0.58, 0.72) * (0.5 + 0.62 * mountainLight), snowShare);
  // The wooded hills before them carry a 0 in green and their haze in blue.
  float hillShade = 0.55 + 0.6 * cragFine + 0.35 * mountainNoise(vec2(mountainPlace.x * 0.3, mountainPlace.y * 0.09));
  diffuseColor.rgb = mix(vec3(0.075, 0.115, 0.1) * hillShade * (0.6 + 0.7 * vColor.r), diffuseColor.rgb, step(0.5, vColor.g));
`;
const MOUNTAIN_HEAD = `
  varying vec2 mountainPlace;
  uniform float airRain;
  float mountainHash(vec2 place) { return fract(sin(dot(place, vec2(127.1, 311.7))) * 43758.5453); }
  float mountainNoise(vec2 place) {
    vec2 cell = floor(place);
    vec2 blend = fract(place);
    blend = blend * blend * (3.0 - 2.0 * blend);
    return mix(mix(mountainHash(cell), mountainHash(cell + vec2(1.0, 0.0)), blend.x), mix(mountainHash(cell + vec2(0.0, 1.0)), mountainHash(cell + vec2(1.0, 1.0)), blend.x), blend.y);
  }
  float mountainRidges(vec2 place) {
    float total = 0.0;
    float share = 0.56;
    for (int octave = 0; octave < 4; octave += 1) {
      total += share * (1.0 - abs(mountainNoise(place) * 2.0 - 1.0));
      place = mat2(1.6, 1.2, -1.2, 1.6) * place + 3.1;
      share *= 0.5;
    }
    return total;
  }
`;

// How many steps the wooded hills have round the map.
function countForHills(quality) {
  if (quality === "high") {
    return 150;
  }
  if (quality === "medium") {
    return 60;
  }
  return 36;
}

// Two rings of low wooded hills that stand out of the mist before the
// mountains, one behind the other. They stay down where the Shard hangs.
// `lists` are the mountains' own lists of corners, which they join.
function addWoodedHills(lists, centre, spokes) {
  const rings = [{ away: 670, height: 76, haze: 0.7, seed: 47 }, { away: 470, height: 40, haze: 0.5, seed: 3 }];
  if (spokes < 50) {
    // One is enough for low.
    rings.pop();
  }
  for (const ring of rings) {
    const first = lists.positions.length / 3;
    const profile = [[-46, -12, 0.4], [-18, 0.62, 0.8], [8, 1, 1], [60, -12, 0.5]];
    for (const row of profile) {
      for (let spoke = 0; spoke <= spokes; spoke += 1) {
        const angle = ((spoke % spokes) / spokes) * Math.PI * 2;
        const circleX = Math.cos(angle) * 5;
        const circleZ = Math.sin(angle) * 5;
        const broad = fractalNoise(circleX + ring.seed, circleZ + ring.seed, SEED + 93, 3);
        const rough = fractalNoise(circleX * 9 + ring.seed, circleZ * 9, SEED + 95, 2) - 0.5;
        let fromShard = Math.abs(angle - Math.PI * 1.5);
        fromShard = Math.min(fromShard, Math.PI * 2 - fromShard);
        const open = 0.12 + 0.88 * smoothStep(0.55, 1, fromShard);
        let height = row[1];
        if (row[1] > 0) {
          height = -10 + (10 + ring.height * smoothStep(0.26, 0.66, broad) * 1.25 + rough * 16) * row[1] * open;
        }
        const away = ring.away + row[0] + 90 * (broad - 0.5);
        lists.positions.push(centre.x + Math.cos(angle) * away, height, centre.z + Math.sin(angle) * away);
        lists.colours.push(row[2] * (0.75 + 0.5 * Math.max(0, Math.cos(angle - 0.57))), 0, ring.haze);
        lists.drawing.push((spoke / spokes) * Math.PI * 2 * ring.away, height);
      }
    }
    for (let row = 0; row < profile.length - 1; row += 1) {
      for (let spoke = 0; spoke < spokes; spoke += 1) {
        const here = first + row * (spokes + 1) + spoke;
        lists.indices.push(here, here + spokes + 1, here + 1, here + 1, here + spokes + 1, here + spokes + 2);
      }
    }
  }
}

// The ring of mountains, a kilometre out. Their light is painted into the
// corners, rock and snow come from the shader, and the pond's own fog colour
// takes over at the foot.
export function makeMountains(THREE, quality, rain) {
  let spokes = 180;
  let rings = 8;
  if (quality === "medium") {
    spokes = 140;
    rings = 6;
  } else if (quality === "low") {
    spokes = 80;
    rings = 5;
  }
  const from = 820;
  const centre = { x: 40, z: -40 };
  const places = [];
  for (let ring = 0; ring <= rings; ring += 1) {
    const back = ring / rings;
    for (let spoke = 0; spoke < spokes; spoke += 1) {
      const angle = (spoke / spokes) * Math.PI * 2;
      const away = from + (MOUNTAIN_REACH - from) * back;
      const circleX = Math.cos(angle) * 7;
      const circleZ = Math.sin(angle) * 7;
      // Ridges run down toward us: the same noise read along the slope.
      const broad = 1 - Math.abs(fractalNoise(circleX * 1.3 + 20, circleZ * 1.3 + back * 0.9 + 20, SEED + 81, 3) - 0.5) * 2;
      const crag = 1 - Math.abs(fractalNoise(circleX * 4.2 + 40, circleZ * 4.2 + back * 2.2 + 40, SEED + 83, 3) - 0.5) * 2;
      const tooth = 1 - Math.abs(fractalNoise(circleX * 10 + 60, circleZ * 10 + back * 4 + 60, SEED + 85, 2) - 0.5) * 2;
      const rise = Math.pow(smoothStep(0, 0.86, back), 1.15) * (1 - smoothStep(0.88, 1.2, back) * 0.6);
      const foothill = 36 * smoothStep(0, 0.16, back) * fractalNoise(circleX * 1.1 + 5, circleZ * 1.1, SEED + 87, 2);
      const height = -12 + foothill + mountainHeight(angle) * rise * (0.26 + 0.4 * broad + 0.38 * crag + 0.12 * tooth);
      places.push([centre.x + Math.cos(angle) * away, height, centre.z + Math.sin(angle) * away]);
    }
  }
  const positions = [];
  const colours = [];
  const drawing = [];
  const indices = [];
  const sun = new THREE.Vector3(0.66, 0.55, 0.42).normalize();
  const first = new THREE.Vector3();
  const second = new THREE.Vector3();
  const facing = new THREE.Vector3();
  // A corner of the mountains, going round at the last spoke.
  function placeOf(ring, spoke) {
    return places[Math.min(rings, Math.max(0, ring)) * spokes + ((spoke + spokes) % spokes)];
  }
  // One spoke more than there are, so that the drawing doesn't fold back.
  for (let ring = 0; ring <= rings; ring += 1) {
    for (let spoke = 0; spoke <= spokes; spoke += 1) {
      const place = placeOf(ring, spoke);
      const ahead = placeOf(ring, spoke + 1);
      const behind = placeOf(ring, spoke - 1);
      const out = placeOf(ring + 1, spoke);
      const inward = placeOf(ring - 1, spoke);
      first.set(ahead[0] - behind[0], ahead[1] - behind[1], ahead[2] - behind[2]);
      second.set(out[0] - inward[0], out[1] - inward[1], out[2] - inward[2]);
      facing.copy(second).cross(first).normalize();
      if (facing.y < 0) {
        facing.negate();
      }
      const light = Math.max(0, facing.dot(sun));
      positions.push(place[0], place[1], place[2]);
      colours.push(light, 1, 0);
      drawing.push((spoke / spokes) * Math.PI * 2 * 1150 + ring * 13, place[1]);
      if (ring < rings && spoke < spokes) {
        const here = ring * (spokes + 1) + spoke;
        indices.push(here, here + spokes + 1, here + 1, here + 1, here + spokes + 1, here + spokes + 2);
      }
    }
  }
  addWoodedHills({ positions, colours, drawing, indices }, centre, countForHills(quality));
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
  geometry.setAttribute("drawing", new THREE.BufferAttribute(new Float32Array(drawing), 2));
  geometry.setIndex(indices);
  const material = new THREE.MeshBasicMaterial({ color: "#ffffff", vertexColors: true, side: THREE.DoubleSide });
  material.onBeforeCompile = function addMountainPaint(shader) {
    shader.uniforms.airRain = rain;
    shader.vertexShader = "attribute vec2 drawing;\nvarying vec2 mountainPlace;\n" + shader.vertexShader.replace("#include <fog_vertex>", "#include <fog_vertex>\nmountainPlace = drawing;");
    shader.fragmentShader = MOUNTAIN_HEAD + shader.fragmentShader.replace("#include <color_fragment>", MOUNTAIN_PAINT).replace("#include <fog_fragment>", [
      "#ifdef USE_FOG",
      "  float mountainAir = mix(0.985, 0.42, smoothstep(-6.0, 190.0, mountainPlace.y));",
      "  float hillAir = mix(0.97, vColor.b, smoothstep(-2.0, 34.0, mountainPlace.y));",
      "  // Mist that lies in the valleys, in long torn banks.",
      "  float bank = mountainNoise(vec2(mountainPlace.x * 0.0062, mountainPlace.y * 0.021 + 3.0)) * 0.65 + mountainNoise(vec2(mountainPlace.x * 0.019, mountainPlace.y * 0.06)) * 0.35;",
      "  float valley = smoothstep(0.42, 0.72, bank) * (1.0 - smoothstep(60.0, 170.0, mountainPlace.y)) * step(0.5, vColor.g);",
      "  mountainAir = mix(hillAir, mountainAir, step(0.5, vColor.g));",
      "  mountainAir = max(mountainAir, valley * 0.93);",
      "  vec3 blueAir = fogColor * mix(vec3(0.86, 0.97, 1.1), vec3(1.05), max(valley, airRain));",
      "  gl_FragColor.rgb = mix(gl_FragColor.rgb, blueAir, clamp(mountainAir + 0.42 * airRain, 0.0, 0.97));",
      "#endif",
    ].join("\n"));
  };
  material.customProgramCacheKey = function cacheKey() {
    return "explore-edz-mountains";
  };
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = "around-mountains";
  return mesh;
}

/* ------------------------------------------------------------------ */
/* Still water and falling water                                        */
/* ------------------------------------------------------------------ */

// The still water of the gorge, of the lake behind the dam and of the fountain:
// `pools` is a list of { x, z, height, radiusX, radiusZ, colour, steps }, or of
// { left, right, far, near, cell, height, colour, isWet(x, z) } for a stream. The
// shader draws slow ripples and lets the sky lie on it seen flat.
export function makePools(THREE, pools, time, rain) {
  const positions = [];
  const normals = [];
  const colours = [];
  const indices = [];
  // How many corners there are so far.
  function pointTotal() {
    return positions.length / 3;
  }
  // Fills the square cells of { left, right, far, near, cell } that `isWet(x, z)`
  // wants, for water that is no ellipse.
  function addWetCells(pool, lists, colour) {
    const columns = Math.round((pool.right - pool.left) / pool.cell);
    const rows = Math.round((pool.near - pool.far) / pool.cell);
    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        const pointX = pool.left + column * pool.cell;
        const pointZ = pool.far + row * pool.cell;
        if (!pool.isWet(pointX + pool.cell / 2, pointZ + pool.cell / 2)) {
          continue;
        }
        const first = pointTotal();
        for (const corner of [[0, 0], [0, 1], [1, 1], [1, 0]]) {
          lists.positions.push(pointX + corner[0] * pool.cell, pool.height, pointZ + corner[1] * pool.cell);
          lists.normals.push(0, 1, 0);
          lists.colours.push(colour.r, colour.g, colour.b);
        }
        indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
      }
    }
  }
  for (const pool of pools) {
    const colour = new THREE.Color(pool.colour);
    if (pool.isWet !== undefined) {
      addWetCells(pool, { positions, normals, colours }, colour);
      continue;
    }
    const first = pointTotal();
    positions.push(pool.x, pool.height, pool.z);
    for (let step = 0; step < pool.steps; step += 1) {
      const angle = (step / pool.steps) * Math.PI * 2;
      positions.push(pool.x + Math.cos(angle) * pool.radiusX, pool.height, pool.z + Math.sin(angle) * pool.radiusZ);
      indices.push(first, first + 1 + ((step + 1) % pool.steps), first + 1 + step);
    }
    for (let corner = 0; corner <= pool.steps; corner += 1) {
      normals.push(0, 1, 0);
      colours.push(colour.r, colour.g, colour.b);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(normals), 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
  geometry.setIndex(indices);
  const material = new THREE.MeshLambertMaterial({ color: "#ffffff", vertexColors: true, side: THREE.DoubleSide });
  material.onBeforeCompile = function addRipples(shader) {
    shader.uniforms.poolTime = time;
    shader.vertexShader = "varying vec3 poolPlace;\n" + shader.vertexShader.replace("#include <fog_vertex>", "#include <fog_vertex>\npoolPlace = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    shader.fragmentShader = [
      "varying vec3 poolPlace;",
      "uniform float poolTime;",
      "float poolHash(vec2 place) { return fract(sin(dot(place, vec2(127.1, 311.7))) * 43758.5453); }",
      "float poolNoise(vec2 place) {",
      "  vec2 cell = floor(place);",
      "  vec2 blend = fract(place);",
      "  blend = blend * blend * (3.0 - 2.0 * blend);",
      "  return mix(mix(poolHash(cell), poolHash(cell + vec2(1.0, 0.0)), blend.x), mix(poolHash(cell + vec2(0.0, 1.0)), poolHash(cell + vec2(1.0, 1.0)), blend.x), blend.y) * 2.0 - 1.0;",
      "}",
      "float poolWave(vec2 place) {",
      "  vec2 drift = vec2(poolTime * 0.31, -poolTime * 0.22);",
      "  return poolNoise(place * 0.42 + drift) * 0.55 + poolNoise(place * vec2(0.9, 1.3) - drift * 1.7) * 0.3 + poolNoise(place * 2.7 + drift * 3.0) * 0.15;",
      "}",
    ].join("\n") + "\n" + shader.fragmentShader.replace("#include <opaque_fragment>", [
      "vec3 toEye = normalize(cameraPosition - poolPlace);",
      "float farShare = smoothstep(150.0, 25.0, length(cameraPosition - poolPlace));",
      "vec2 slope = vec2(poolWave(poolPlace.xz + vec2(0.3, 0.0)) - poolWave(poolPlace.xz), poolWave(poolPlace.xz + vec2(0.0, 0.3)) - poolWave(poolPlace.xz)) * 0.3 * farShare;",
      "vec3 rippled = normalize(vec3(-slope.x, 1.0, -slope.y));",
      "float flatness = pow(max(1.0 - abs(dot(toEye, rippled)), 0.0), 4.0);",
      "// White water where the falls run in, drifting off and thinning out.",
      "float fromFalls = max(0.0, 184.0 - poolPlace.x) + 1.4 * max(0.0, abs(poolPlace.z + 24.0) - 23.0);",
      "float froth = poolNoise(poolPlace.xz * 0.55 + vec2(poolTime * 0.7, 0.0)) * 0.6 + poolNoise(poolPlace.xz * 1.9 + vec2(poolTime * 1.3, poolTime * 0.4)) * 0.4;",
      "float foamShare = step(poolPlace.x, 190.0) * step(poolPlace.y, 10.0) * step(3.0, poolPlace.y) * smoothstep(0.0, 0.5, froth * 0.6 + 0.75 - fromFalls * 0.075);",
      "outgoingLight = mix(outgoingLight, vec3(0.62, 0.72, 0.78), foamShare * 0.85);",
      "vec3 skyColour = vec3(0.5, 0.58, 0.64);",
      "#ifdef USE_FOG",
      "skyColour = fogColor;",
      "#endif",
      "outgoingLight = mix(outgoingLight * (0.92 + 0.7 * slope.x), skyColour, clamp(flatness * 0.5 + 0.03, 0.0, 0.55));",
      "#include <opaque_fragment>",
    ].join("\n"));
  };
  addAir(material, rain, "pools");
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = "around-pools";
  return mesh;
}

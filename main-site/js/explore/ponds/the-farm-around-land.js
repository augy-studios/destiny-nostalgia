// Explore: the lie of the land round the Farm: the shore with its headland, the
// yard, the block of rock with the wood on it, the ditch, the field and the
// valley behind that rolls away into the mist.
//
// It is one mesh, close-knit where the farm stands and wider and wider outside.

import { countFor } from "../../fishing/scene-parts.js";
import { WATER_LEVEL, fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";
import { distanceToPath, findGround } from "./around-kit.js";
import { addAir } from "./the-farm-around-look.js";

const SEED = 407;

// How far away (metres) the land and the lake end, behind the mountains' feet.
export const LAND_REACH = 1500;

// The shore: how far back (z) the water comes at each x. The headland with the
// tall pines sticks out at x -52, the jetty begins at x 0.
const SHORE = [
  [-1500, -170], [-600, -76], [-300, -28], [-190, -17], [-120, -14], [-92, -18], [-78, -26], [-67, -37], [-54, -42], [-44, -36], [-36, -23], [-28, -13], [-18, -7.5], [-11.5, -2.6], [7, -2.6],
  [10, -8], [14, -13], [24, -17], [40, -19], [70, -18], [96, -22], [122, 4], [142, 50], [172, 110], [250, 176], [500, 240], [1500, 520],
];

// The foot of the block of rock right of the yard, all the way round. The first
// ones are its bare face over the yard, then the back, then the side that falls
// into the lake.
export const CLIFF = [
  [-13, 66], [-11, 57], [-4, 50], [-3, 42], [1, 35], [3, 27], [9, 20], [12, 12], [19, 5], [28, 1], [40, -3], [54, -2], [70, -6], [88, -4], [100, 10], [106, 30], [116, 52], [108, 76], [90, 92], [66, 104], [40, 110], [18, 104], [2, 94], [-8, 80],
];
export const CLIFF_TOP = 15;

// The ditch between the yard and the field, its half width and its water.
export const DITCH = [[-10, 71], [-24, 73], [-36, 76.5], [-50, 78.5], [-64, 83], [-82, 84], [-104, 92], [-136, 88], [-190, 108], [-260, 104]];
export const DITCH_HALF = 2.7;
export const DITCH_WATER = 1.15;

// The football field: its middle and half sizes.
export const FIELD = { x: -66, z: 116, halfX: 33, halfZ: 19 };

// The rutted tracks: past the barn into the yard, and round over the bridge to
// the field.
const TRACKS = [
  [[-46, -6], [-49, 10], [-50, 24], [-51, 38], [-55, 52], [-62, 62], [-66, 72], [-66, 86], [-62, 97], [-46, 106], [-44, 118], [-52, 130], [-72, 135], [-98, 134], [-150, 150], [-240, 190]],
  [[-55, 52], [-72, 60], [-92, 62], [-112, 70], [-150, 72], [-220, 80]],
];
// Worn footpaths.
const PATHS = [
  [[-2, 2], [-5, 9], [-14, 15], [-30, 16], [-46, 18]],
  [[-46, 26], [-42, 40], [-43, 50], [-42, 60]],
  [[-49, 8], [-52, -8], [-52, -28]],
];
// Bare hollows with stones in them: [x, z, radius, depth].
const HOLLOWS = [[-92, 74, 7, 1.3], [-101, 58, 5, 0.9], [-46, 4, 3.8, 0.75], [-55, 11, 3.2, 0.6], [-39, 8, 3.2, 0.6], [-60, -1, 3.8, 0.7], [-46.6, 16, 2.8, 0.5], [-37, -4, 3, 0.5], [-61, 66, 4.4, 0.7]];

// Reads a list of [across, height] corners between its corners.
function readLine(line, across) {
  for (let index = 1; index < line.length; index += 1) {
    if (across <= line[index][0]) {
      const from = line[index - 1];
      const share = Math.min(1, Math.max(0, (across - from[0]) / (line[index][0] - from[0])));
      return from[1] + (line[index][1] - from[1]) * share;
    }
  }
  return line[line.length - 1][1];
}

// How far inside the foot of the cliff a place is (metres); below 0 is outside.
export function insideCliff(pointX, pointZ) {
  let isInside = false;
  let previous = CLIFF[CLIFF.length - 1];
  for (const corner of CLIFF) {
    if ((corner[1] > pointZ) !== (previous[1] > pointZ) && pointX < ((previous[0] - corner[0]) * (pointZ - corner[1])) / (previous[1] - corner[1]) + corner[0]) {
      isInside = !isInside;
    }
    previous = corner;
  }
  const away = distanceToPath(CLIFF.concat([CLIFF[0]]), pointX, pointZ);
  if (isInside) {
    return away;
  }
  return -away;
}

// How high the wood on the cliff stands at a place.
export function cliffTopAt(pointX, pointZ) {
  return CLIFF_TOP + 3.4 * (fractalNoise(pointX * 0.045 + 9, pointZ * 0.045 + 4, SEED + 5, 3) - 0.42) + 2.4 * smoothStep(0, 26, insideCliff(pointX, pointZ));
}

// How bare the ground is at a place, 0 to 1: tracks, paths, hollows and edges.
export function bareShare(pointX, pointZ) {
  let bare = 0;
  if (pointX > -270 && pointX < 30 && pointZ < 210) {
    const wander = 0.9 * (fractalNoise(pointX * 0.3, pointZ * 0.3, SEED + 40, 2) - 0.5);
    for (const track of TRACKS) {
      bare = Math.max(bare, smoothStep(2.7, 1.3, distanceToPath(track, pointX, pointZ) + wander));
    }
    for (const path of PATHS) {
      bare = Math.max(bare, 0.72 * smoothStep(1.8, 0.5, distanceToPath(path, pointX, pointZ) + wander));
    }
    for (const [middleX, middleZ, radius] of HOLLOWS) {
      bare = Math.max(bare, 0.95 * smoothStep(radius * 1.15, radius * 0.6, Math.hypot(pointX - middleX, pointZ - middleZ) + wander));
    }
    bare = Math.max(bare, 0.8 * smoothStep(DITCH_HALF + 1.6, DITCH_HALF + 0.3, distanceToPath(DITCH, pointX, pointZ) + wander));
  }
  return bare;
}

// The height of the land at a place, before the mesh rounds it off.
function wantedHeight(pointX, pointZ) {
  const inland = pointZ - readLine(SHORE, pointX);
  if (inland < 0) {
    return WATER_LEVEL - 0.05 - 3 * smoothStep(0, 14, -inland);
  }
  const fromHouse = Math.hypot(pointX + 45, pointZ - 45);
  // The shelf the farm stands on, a little higher on the headland.
  const headland = smoothStep(30, 12, Math.hypot(pointX + 55, (pointZ + 26) * 0.8));
  let plateau = 2.5 + 2.7 * headland + 0.9 * smoothStep(-72, -110, pointX) * smoothStep(20, -10, pointZ);
  plateau += (fractalNoise(pointX * 0.07, pointZ * 0.07, SEED, 3) - 0.5) * 1.1;
  // The valley: hills that swell and rise the further off they are.
  const away = smoothStep(95, 260, fromHouse);
  const rolling = fractalNoise(pointX * 0.0085 + 3, pointZ * 0.0085 + 8, SEED + 11, 3);
  const broad = fractalNoise(pointX * 0.0026 + 30, pointZ * 0.0026 + 60, SEED + 12, 2);
  const rise = Math.max(0, fromHouse - 180);
  let valley = 1.5 + (rolling - 0.36) * (16 + rise * 0.03) + (broad - 0.4) * rise * 0.17 + rise * 0.035;
  // Higher ground where the wind turbines stand.
  valley += 6 * smoothStep(70, 0, Math.hypot(pointX + 150, (pointZ - 130) * 0.8));
  valley = Math.max(valley, 0.7 + rolling);
  let height = plateau + (valley - plateau) * away;
  // The field is level.
  const field = Math.hypot((pointX - FIELD.x) / FIELD.halfX, (pointZ - FIELD.z) / FIELD.halfZ);
  height += (2.9 - height) * smoothStep(1.35, 1, field);
  // Up from the water: slowly at the jetty, steeply at the headland.
  let bank = 7;
  if (pointX > -16 && pointX < 9) {
    bank = 17;
  }
  bank = bank + (3.6 - bank) * headland;
  height = WATER_LEVEL + (height - WATER_LEVEL) * smoothStep(0, bank * (1 + 3 * smoothStep(300, 700, Math.abs(pointX))), inland);
  for (const [middleX, middleZ, radius, depth] of HOLLOWS) {
    height -= depth * smoothStep(radius, radius * 0.3, Math.hypot(pointX - middleX, pointZ - middleZ));
  }
  if (pointX < 0 && pointX > -270) {
    const ditch = distanceToPath(DITCH, pointX, pointZ);
    height += (DITCH_WATER - 0.7 - height) * smoothStep(DITCH_HALF + 1.7, DITCH_HALF - 0.5, ditch);
  }
  // Under the wood the land stands as high as the rock face round it.
  if (pointX > -22 && pointX < 130 && pointZ > -16 && pointZ < 122) {
    const inside = insideCliff(pointX, pointZ);
    if (inside > 0) {
      height += (cliffTopAt(pointX, pointZ) - height) * smoothStep(4, 6.4, inside);
    }
  }
  return height;
}

// Grid lines from `from` to `to`, `step` apart, and on to `least` and `most` with
// steps that grow by `growth` each.
function gridLines(least, from, to, second, most, step, growth) {
  const lines = [];
  for (let place = from; place <= to; place += step) {
    lines.push(place);
  }
  // Up to `second` the steps are twice as wide, then they grow.
  while (lines[lines.length - 1] < second) {
    lines.push(lines[lines.length - 1] + step * 1.8);
  }
  let wide = step * 1.8;
  while (lines[lines.length - 1] < most) {
    wide *= growth;
    lines.push(Math.min(most, lines[lines.length - 1] + wide));
  }
  wide = step;
  while (lines[0] > least) {
    wide *= growth;
    lines.unshift(Math.max(least, lines[0] - wide));
  }
  return new Float32Array(lines);
}

// The colour of the ground at a place, as shares, with how bare it is.
function tintAt(pointX, pointZ, height) {
  const bare = bareShare(pointX, pointZ);
  const patch = fractalNoise(pointX * 0.05 + 70, pointZ * 0.05 + 20, SEED + 21, 3);
  const small = fractalNoise(pointX * 0.21 + 7, pointZ * 0.21 + 2, SEED + 22, 2);
  const away = smoothStep(140, 420, Math.hypot(pointX + 45, pointZ - 45));
  const wood = smoothStep(0.5, 0.68, fractalNoise(pointX * 0.006 + 5, pointZ * 0.006 + 2, SEED + 31, 3));
  let light = 1.55 + 0.8 * (patch - 0.5) + 0.6 * (small - 0.5) + 0.1 * smoothStep(3, 14, height);
  light *= 1 - 0.42 * wood * away;
  // Grass is fresher here than on the bank the pond's own colours are for.
  const green = [0.74 + 0.26 * patch, 1.24, 1.12];
  const earth = [0.8, 0.78, 0.84];
  const grown = Math.max(bare, 0.9 * smoothStep(0.5, 0.64, small * 0.45 + patch * 0.55));
  const share = Math.max(grown, 0.9 * smoothStep(0.8, 0.15, height + small * 0.5));
  const tint = [];
  for (let channel = 0; channel < 3; channel += 1) {
    tint.push(light * (green[channel] + (earth[channel] - green[channel]) * share));
  }
  return { tint, bare: share };
}

// The pond's own ground shader, lent to a new material: grass, earth, mud and
// rock from the same pictures, with the air in front and bare earth where the
// tracks are.
function makeLandMaterial(THREE, pond, air, quality) {
  let source = null;
  pond.group.traverse(function look(object) {
    if (object.isMesh === true && object.name === "ground" && Array.isArray(object.material)) {
      source = object.material[0];
    }
  });
  if (source === null) {
    source = findGround(pond).material;
  }
  let material = new THREE.MeshLambertMaterial({ vertexColors: true });
  if (source.isMeshStandardMaterial === true) {
    material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0 });
  }
  material.defines = Object.assign({}, material.defines, source.defines);
  return addAir(material, air, "land-" + quality, function addGround(shader) {
    source.onBeforeCompile(shader);
    shader.vertexShader = "attribute float bareness;\nvarying float landBare;\n" + shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nlandBare = bareness;");
    shader.fragmentShader = "varying float landBare;\n" + shader.fragmentShader
      .replace("vec3 landColour = mix(", [
        "dirtWeight = clamp(max(dirtWeight * 0.25, landBare + (macro.g - 0.5) * 0.7 * smoothstep(0.0, 0.4, landBare)), 0.0, 1.0);",
        "rockWeight = smoothstep(0.2, 0.42, slope + macro.r * 0.08);",
        "vec3 landColour = mix(",
      ].join("\n"))
      // Far off the grass is read again much broader, or its tile would show.
      .replace("landColour *= mottle", [
        "float broadly = smoothstep(26.0, 90.0, length(cameraPosition - groundWorld));",
        "vec3 meadow = mix(texture2D(grassMap, groundPoint, 6.0).rgb, texture2D(dirtMap, groundPoint, 6.0).rgb, dirtWeight * 0.7);",
        "meadow *= 0.55 + 0.9 * texture2D(noiseMap, groundWorld.xz * 0.017).r * mix(0.7, 1.25, texture2D(noiseMap, groundWorld.zx * 0.0043).b);",
        "landColour = mix(landColour, meadow, broadly * (1.0 - shoreWeight) * (1.0 - 0.7 * rockWeight));",
        // The pond's own rock is blue; here it is as brown as the cliff.
        "landColour = mix(landColour, dot(landColour, vec3(0.333)) * vec3(1.62, 0.98, 0.62), rockWeight * 0.95);",
        "landColour *= mottle",
      ].join("\n"));
  });
}

// Builds the land. Returns { mesh, heightAt(x, z) (just what is drawn, or null
// past its edge), darken(x, z, radius, strength), finish() }.
export async function makeLand(THREE, { pond, quality, air, breathe }) {
  const step = countFor(quality, 1.9, 2.8, 5.4);
  const growth = countFor(quality, 1.17, 1.24, 1.42);
  const xs = gridLines(-LAND_REACH, -112, 26, 122, LAND_REACH, step, growth);
  const zs = gridLines(-190, -46, 136, 136, LAND_REACH, step, growth);
  const columns = xs.length;
  const count = columns * zs.length;
  const positions = new Float32Array(count * 3);
  const colours = new Float32Array(count * 3);
  const bareness = new Float32Array(count);
  for (let row = 0; row < zs.length; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const index = row * columns + column;
      const height = wantedHeight(xs[column], zs[row]);
      positions[index * 3] = xs[column];
      positions[index * 3 + 1] = height;
      positions[index * 3 + 2] = zs[row];
      const look = tintAt(xs[column], zs[row], height);
      colours.set(look.tint, index * 3);
      bareness[index] = look.bare;
    }
    await breathe();
  }
  const indices = [];
  for (let row = 0; row < zs.length - 1; row += 1) {
    for (let column = 0; column < columns - 1; column += 1) {
      const near = row * columns + column;
      const far = near + columns;
      const highest = Math.max(positions[near * 3 + 1], positions[near * 3 + 4], positions[far * 3 + 1], positions[far * 3 + 4]);
      // The bed of the deep lake is never seen, and the mountains stand in a ring.
      const outward = Math.hypot(xs[column], zs[row]);
      if (highest > -2 && outward < 1180) {
        indices.push(near, far, near + 1, near + 1, far, far + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  geometry.setAttribute("bareness", new THREE.BufferAttribute(bareness, 1));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  const mesh = new THREE.Mesh(geometry, makeLandMaterial(THREE, pond, air, quality));
  mesh.name = "around-land";
  mesh.receiveShadow = true;
  await breathe();

  // The last grid line at or before `value`.
  function cellAt(lines, value) {
    let low = 0;
    let high = lines.length - 2;
    while (low < high) {
      const middle = Math.ceil((low + high) / 2);
      if (lines[middle] <= value) {
        low = middle;
      } else {
        high = middle - 1;
      }
    }
    return low;
  }

  function heightAt(pointX, pointZ) {
    if (Math.abs(pointX) > LAND_REACH || pointZ < zs[0] || pointZ > LAND_REACH) {
      return null;
    }
    const column = cellAt(xs, pointX);
    const row = cellAt(zs, pointZ);
    const across = (pointX - xs[column]) / (xs[column + 1] - xs[column]);
    const back = (pointZ - zs[row]) / (zs[row + 1] - zs[row]);
    const first = row * columns + column;
    const nearRight = positions[(first + 1) * 3 + 1];
    const farLeft = positions[(first + columns) * 3 + 1];
    if (across + back <= 1) {
      const nearLeft = positions[first * 3 + 1];
      return nearLeft + (nearRight - nearLeft) * across + (farLeft - nearLeft) * back;
    }
    const farRight = positions[(first + columns + 1) * 3 + 1];
    return farRight + (farLeft - farRight) * (1 - across) + (nearRight - farRight) * (1 - back);
  }

  // The soft dark spot under a tree or a wall.
  function darken(pointX, pointZ, radius, strength) {
    const firstColumn = cellAt(xs, pointX - radius * 2);
    const lastColumn = Math.min(columns - 1, cellAt(xs, pointX + radius * 2) + 1);
    const firstRow = cellAt(zs, pointZ - radius * 2);
    const lastRow = Math.min(zs.length - 1, cellAt(zs, pointZ + radius * 2) + 1);
    for (let row = firstRow; row <= lastRow; row += 1) {
      for (let column = firstColumn; column <= lastColumn; column += 1) {
        const offset = Math.hypot(xs[column] - pointX, zs[row] - pointZ);
        const shade = 1 - strength * Math.exp(-(offset * offset) / (radius * radius));
        const index = (row * columns + column) * 3;
        colours[index] *= shade;
        colours[index + 1] *= shade;
        colours[index + 2] *= shade;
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

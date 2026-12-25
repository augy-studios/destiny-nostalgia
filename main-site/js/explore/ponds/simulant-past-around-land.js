// Explore: the ground of the Simulant Past, the painted map that says what lies and
// grows on it, its stones, the blue mountains far off, and the water of its ponds.

import { countFor } from "../../fishing/scene-parts.js";
import { smoothStep } from "../../fishing/scene-terrain.js";
import { MAP_LOW, MAP_TALL } from "./simulant-past-around-look.js";
import { pictureFromBytes } from "./simulant-past-around-paint.js";
import { CHANNEL_HALF, CYLINDERS, GREAT, LAND_REACH, MAP_HALF, MAP_MIDDLE, PONDS, WATER, awayFromChannel, earthAt, flowersAt, insideTerrace, landAt, noiseAt, roughAt, sandAt, shoreDistance, TERRACES } from "./simulant-past-around-plan.js";
import { addAirToWater } from "./simulant-past-around-sky.js";
import { ROCK } from "./simulant-past-around-yard.js";

// The ground's squares are smallest within this many metres of its middle.
const FINE_REACH = 130;
const GROUND_MIDDLE = [30, -20];
// Shade falls this many times its height away from the low sun.
const SHADE_LENGTH = 1.9;

/* ------------------------------------------------------------------ */
/* The ground                                                           */
/* ------------------------------------------------------------------ */

// The lines of the ground's net along one way, wider and wider apart far out.
function netLines(middle, cell) {
  const lines = [0];
  let place = 0;
  while (place < LAND_REACH + 60) {
    place += cell * Math.pow(Math.max(1, place / FINE_REACH), 1.55);
    lines.push(place);
  }
  const all = [];
  for (let index = lines.length - 1; index > 0; index -= 1) {
    all.push(middle - lines[index]);
  }
  for (const line of lines) {
    all.push(middle + line);
  }
  return new Float32Array(all);
}

// Which part of the net a place is in.
function cellOf(lines, place) {
  let low = 0;
  let high = lines.length - 2;
  while (low < high) {
    const middle = (low + high + 1) >> 1;
    if (lines[middle] <= place) {
      low = middle;
    } else {
      high = middle - 1;
    }
  }
  return low;
}

// Works out the ground. Returns { heightAt(x, z), addTo(THREE, group, material) }.
export async function makeGround(quality, breathe) {
  const cell = countFor(quality, 3.6, 5.1, 8.6);
  const xs = netLines(GROUND_MIDDLE[0], cell);
  const zs = netLines(GROUND_MIDDLE[1], cell);
  const wide = xs.length;
  const deep = zs.length;
  const heights = new Float32Array(wide * deep);
  for (let row = 0; row < deep; row += 1) {
    for (let column = 0; column < wide; column += 1) {
      heights[row * wide + column] = landAt(xs[column], zs[row]);
    }
    await breathe();
  }

  // The height of the drawn ground at a place.
  function heightAt(pointX, pointZ) {
    const column = cellOf(xs, pointX);
    const row = cellOf(zs, pointZ);
    const across = Math.min(1, Math.max(0, (pointX - xs[column]) / (xs[column + 1] - xs[column])));
    const along = Math.min(1, Math.max(0, (pointZ - zs[row]) / (zs[row + 1] - zs[row])));
    const here = row * wide + column;
    if (across + along <= 1) {
      return heights[here] + (heights[here + 1] - heights[here]) * across + (heights[here + wide] - heights[here]) * along;
    }
    const last = here + wide + 1;
    return heights[last] + (heights[here + wide] - heights[last]) * (1 - across) + (heights[here + 1] - heights[last]) * (1 - along);
  }

  // Makes its meshes, in pieces, so that what lies behind you isn't drawn.
  async function addTo(THREE, group, material) {
    const positions = new Float32Array(wide * deep * 3);
    const normals = new Float32Array(wide * deep * 3);
    const bare = new Float32Array(wide * deep * 2);
    for (let row = 0; row < deep; row += 1) {
      for (let column = 0; column < wide; column += 1) {
        const index = row * wide + column;
        const left = Math.max(0, column - 1);
        const right = Math.min(wide - 1, column + 1);
        const near = Math.max(0, row - 1);
        const far = Math.min(deep - 1, row + 1);
        const slopeX = (heights[row * wide + right] - heights[row * wide + left]) / (xs[right] - xs[left]);
        const slopeZ = (heights[far * wide + column] - heights[near * wide + column]) / (zs[far] - zs[near]);
        const long = Math.hypot(slopeX, 1, slopeZ);
        positions[index * 3] = xs[column];
        positions[index * 3 + 1] = heights[index];
        positions[index * 3 + 2] = zs[row];
        normals[index * 3] = -slopeX / long;
        normals[index * 3 + 1] = 1 / long;
        normals[index * 3 + 2] = -slopeZ / long;
        bare[index * 2] = smoothStep(0.3, 0.6, Math.hypot(slopeX, slopeZ)) * 0.8;
        bare[index * 2 + 1] = sandAt(xs[column], zs[row]);
        if (Math.abs(xs[column] - MAP_MIDDLE[0]) > MAP_HALF - 40 || Math.abs(zs[row] - MAP_MIDDLE[1]) > MAP_HALF - 40) {
          bare[index * 2] = Math.max(bare[index * 2], smoothStep(14, 32, heights[index]));
        }
      }
      await breathe();
    }
    const shared = { position: new THREE.BufferAttribute(positions, 3), normal: new THREE.BufferAttribute(normals, 3), bare: new THREE.BufferAttribute(bare, 2) };
    const parts = countFor(quality, 5, 4, 3);
    for (let partZ = 0; partZ < parts; partZ += 1) {
      for (let partX = 0; partX < parts; partX += 1) {
        const indices = [];
        const lowest = [Infinity, Infinity, Infinity];
        const highest = [-Infinity, -Infinity, -Infinity];
        for (let row = Math.floor((partZ * (deep - 1)) / parts); row < Math.floor(((partZ + 1) * (deep - 1)) / parts); row += 1) {
          for (let column = Math.floor((partX * (wide - 1)) / parts); column < Math.floor(((partX + 1) * (wide - 1)) / parts); column += 1) {
            const here = row * wide + column;
            indices.push(here, here + wide, here + 1, here + 1, here + wide, here + wide + 1);
            for (const corner of [here, here + wide + 1]) {
              for (let axis = 0; axis < 3; axis += 1) {
                lowest[axis] = Math.min(lowest[axis], positions[corner * 3 + axis]);
                highest[axis] = Math.max(highest[axis], positions[corner * 3 + axis]);
              }
            }
          }
        }
        const geometry = new THREE.BufferGeometry();
        for (const name of Object.keys(shared)) {
          geometry.setAttribute(name, shared[name]);
        }
        geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(indices), 1));
        // Only this piece's own corners count for where it is.
        geometry.boundingBox = new THREE.Box3(new THREE.Vector3(...lowest), new THREE.Vector3(...highest));
        geometry.computeBoundingSphere();
        const middle = geometry.boundingSphere.center;
        middle.set((lowest[0] + highest[0]) / 2, (lowest[1] + highest[1]) / 2, (lowest[2] + highest[2]) / 2);
        geometry.boundingSphere.radius = Math.hypot(highest[0] - lowest[0], highest[1] - lowest[1], highest[2] - lowest[2]) / 2 + 2;
        const mesh = new THREE.Mesh(geometry, material);
        mesh.name = "around-ground";
        mesh.receiveShadow = true;
        group.add(mesh);
      }
      await breathe();
    }
  }
  return { heightAt, addTo, cell };
}

/* ------------------------------------------------------------------ */
/* The painted map                                                      */
/* ------------------------------------------------------------------ */

// Draws the long shade of the trees and the stones that hang over the land. `shadows` is
// [x, z, half width, height of the crown].
function drawShade(shadows, size) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  pen.fillStyle = "#ffffff";
  pen.fillRect(0, 0, size, size);
  const scale = size / (MAP_HALF * 2);
  pen.setTransform(scale, 0, 0, scale, (MAP_HALF - MAP_MIDDLE[0]) * scale, (MAP_HALF - MAP_MIDDLE[1]) * scale);
  for (const [pointX, pointZ, half, tall] of shadows) {
    const long = tall * SHADE_LENGTH;
    // The trunk's streak.
    pen.strokeStyle = "rgba(0, 0, 0, 0.5)";
    pen.lineWidth = half * 0.16;
    pen.beginPath();
    pen.moveTo(pointX, pointZ);
    pen.lineTo(pointX + long * 0.06, pointZ + long);
    pen.stroke();
    // The crown's: lumps, with light between them.
    for (let lump = 0; lump < 26; lump += 1) {
      const around = lump * 2.4;
      const out = Math.sqrt((lump + 0.5) / 26) * half * 0.92;
      const reach = half * (0.2 + 0.14 * noiseAt(pointX + lump, pointZ));
      const middleX = pointX + long * 0.06 + Math.cos(around) * out;
      const middleZ = pointZ + long + Math.sin(around) * out * 1.5;
      const paint = pen.createRadialGradient(middleX, middleZ, 0, middleX, middleZ, reach);
      paint.addColorStop(0, "rgba(0, 0, 0, 0.5)");
      paint.addColorStop(0.6, "rgba(0, 0, 0, 0.34)");
      paint.addColorStop(1, "rgba(0, 0, 0, 0)");
      pen.fillStyle = paint;
      pen.fillRect(middleX - reach, middleZ - reach, reach * 2, reach * 2);
    }
    // Dark right at the foot.
    const foot = half * 0.42;
    const paint = pen.createRadialGradient(pointX, pointZ, 0, pointX, pointZ, foot);
    paint.addColorStop(0, "rgba(0, 0, 0, 0.6)");
    paint.addColorStop(1, "rgba(0, 0, 0, 0)");
    pen.fillStyle = paint;
    pen.fillRect(pointX - foot, pointZ - foot, foot * 2, foot * 2);
  }
  return pen.getImageData(0, 0, size, size).data;
}

// Whether a place lies under a built floor or a wall, where no grass comes up.
function isUnderStone(pointX, pointZ) {
  if (Math.hypot(pointX - GREAT.x, pointZ - GREAT.z) < GREAT.radius * 1.36) {
    return true;
  }
  const isUnderCylinder = CYLINDERS.some((cylinder) => {
    return cylinder.isNear === true && Math.hypot(pointX - cylinder.x, pointZ - cylinder.z) < cylinder.radius * 1.56;
  });
  return isUnderCylinder || TERRACES.some((terrace) => {
    const inside = insideTerrace(terrace, pointX, pointZ);
    return inside > -3 && inside < 6.6;
  });
}

// Makes the map of the land round here: `kinds` (red light, green earth, blue flowers, alpha
// sand) and `heights` (two bytes, and in blue how far the shore is). `size` is the side of both in pixels.
export async function paintMap(THREE, ground, shadows, quality, breathe) {
  const size = countFor(quality, 768, 512, 256);
  const step = (MAP_HALF * 2) / size;
  const shade = drawShade(shadows, size);
  await breathe();
  const kinds = new Uint8Array(size * size * 4);
  const heights = new Uint8Array(size * size * 4);
  const tall = new Float32Array(size * size);
  for (let row = 0; row < size; row += 1) {
    const pointZ = MAP_MIDDLE[1] - MAP_HALF + (row + 0.5) * step;
    for (let column = 0; column < size; column += 1) {
      tall[row * size + column] = ground.heightAt(MAP_MIDDLE[0] - MAP_HALF + (column + 0.5) * step, pointZ);
    }
    if (row % 8 === 0) {
      await breathe();
    }
  }
  for (let row = 0; row < size; row += 1) {
    const pointZ = MAP_MIDDLE[1] - MAP_HALF + (row + 0.5) * step;
    for (let column = 0; column < size; column += 1) {
      const pointX = MAP_MIDDLE[0] - MAP_HALF + (column + 0.5) * step;
      const index = row * size + column;
      const height = tall[index];
      const right = tall[row * size + Math.min(size - 1, column + 1)];
      const under = tall[Math.min(size - 1, row + 1) * size + column];
      const steep = Math.hypot(right - height, under - height) / step;
      // The far side of a dune lies in its own shade.
      let light = shade[index * 4] / 255;
      light *= 1 - 0.45 * smoothStep(0.12, 0.5, (height - under) / step);
      let earth = earthAt(pointX, pointZ, height, steep);
      if (awayFromChannel(pointX, pointZ) < CHANNEL_HALF + 7 || isUnderStone(pointX, pointZ)) {
        earth = 1;
      }
      kinds[index * 4] = light * 255;
      kinds[index * 4 + 1] = earth * 255;
      kinds[index * 4 + 2] = flowersAt(pointX, pointZ) * 255;
      kinds[index * 4 + 3] = sandAt(pointX, pointZ) * 255;
      const kept = Math.round(Math.min(1, Math.max(0, (height - MAP_LOW) / MAP_TALL)) * 65535);
      heights[index * 4] = kept >> 8;
      heights[index * 4 + 1] = kept & 255;
      heights[index * 4 + 2] = Math.min(255, Math.max(0, ((shoreDistance(pointX, pointZ) + 8) / 16) * 255));
      heights[index * 4 + 3] = 255;
    }
    if (row % 4 === 0) {
      await breathe();
    }
  }
  const heightPicture = pictureFromBytes(THREE, heights, size, size, false, false);
  heightPicture.generateMipmaps = false;
  heightPicture.minFilter = THREE.LinearFilter;
  return { kinds: pictureFromBytes(THREE, kinds, size, size, false, false), heights: heightPicture, size };
}

/* ------------------------------------------------------------------ */
/* Stones and mountains                                                 */
/* ------------------------------------------------------------------ */

// Single stones after the pictures: [x, z, half wide, half tall, half deep, turn].
const STONES = [
  // By the start and along the lake (pictures 02, 04).
  [-9.5, 4.6, 1.1, 0.6, 0.9, 0.3], [-13, 1.5, 1.7, 0.8, 1.2, 1.1], [12.6, 1.4, 1, 0.5, 0.8, 0.4], [-31, -44, 2.6, 1.1, 1.7, 0.7], [5, -24, 1.3, 0.6, 1, 2],
  // In the pond of picture 01, and the winding one of picture 03.
  [31, -83, 3.2, 0.9, 1.5, 0.25], [37, -80, 1.2, 0.5, 0.8, 1.2], [6, 113, 2.2, 1.2, 1.7, 0.4], [9, 115, 0.8, 0.5, 0.7, 2.1], [15, 101, 1.3, 0.6, 1, 1.4], [2, 93, 1.7, 0.7, 1.1, 0.8],
  // The one rock in the long pond (picture 07).
  [38, 52, 2.6, 1.7, 2, 0.9], [27, 45, 1.5, 0.8, 1.1, 0.2], [57, 58, 1.4, 0.7, 1, 2.6],
  // Round the fat tree's knoll, and the wall of boulders over the ponds (picture 04).
  [52, 34, 3.4, 1.8, 2.4, 0.4], [55, 20, 4.2, 2.2, 3, 1.3], [68, 32, 3.6, 1.7, 2.6, 2.1], [66, 19, 3, 1.6, 2.2, 0.9], [48, 27, 2.2, 1.2, 1.6, 0.1],
  [70, 3, 3, 1.7, 2.2, 0.3], [66, 6, 2.1, 1.3, 1.7, 1.1], [63, 9, 2.6, 1.6, 2, 2.2], [73, 1, 2, 1.2, 1.6, 0.8], [77, -1, 2.7, 1.4, 2, 1.9], [82, -1, 2.2, 1.2, 1.8, 0.5], [60, 13, 1.7, 1, 1.3, 2.7], [87, 3, 3, 1.7, 2.4, 1.4],
  // By the holed tree (picture 08), the great cylinder (09), the meadow (05).
  [84, 56, 2.6, 2.6, 2.4, 0.6], [87, 58.5, 1.2, 0.9, 1.1, 1.2], [-32, -84, 4.6, 2, 3, 0.4], [-39, -90, 3.4, 1.5, 2.6, 1.7], [18, -97, 3.4, 1.3, 2.3, 0.7], [-120, 64, 3.6, 1.7, 2.6, 0.5], [-104, 52, 1.9, 0.9, 1.4, 1.6],
];

// Whether a stone may lie at a place.
function isFreeForStone(pointX, pointZ) {
  return awayFromChannel(pointX, pointZ) > CHANNEL_HALF + 14 && insideTerrace(TERRACES[0], pointX, pointZ) < -6 && Math.hypot(pointX, pointZ - 2) > 13;
}

// Adds all stones, big and small. Puts the ones that hold an orb up on `floors`.
export async function addStones(yard, random, quality, ground, floors, breathe) {
  const detail = countFor(quality, 7, 6, 4);
  function addOne(pointX, pointZ, size, turn, rings) {
    const height = ground.heightAt(pointX, pointZ);
    yard.moveTo(pointX, pointZ);
    const at = [pointX, height + size[1] * 0.28, pointZ];
    const tone = 0.7 + 0.4 * random();
    let moss = 0;
    if (random() < 0.5) {
      moss = 0.8;
    }
    yard.addBoulder({ at, size, turn, colour: [tone * 0.86, tone * 0.8, tone * 0.86], kind: ROCK, detail: rings, moss });
    if (size[0] > 1.4) {
      floors.push({ x: pointX, z: pointZ, halfWide: size[0] * 0.86, halfDeep: size[2] * 0.86, turn, top: at[1] + size[1] * 0.8, isRound: true });
    }
  }
  for (const stone of STONES) {
    addOne(stone[0], stone[1], [stone[2], stone[3], stone[4]], stone[5], detail);
    // Smaller ones that broke off it.
    for (let bit = 0; bit < countFor(quality, 4, 2, 1); bit += 1) {
      const angle = random() * 6.283;
      const reach = stone[2] * (1.1 + random() * 0.8);
      const size = stone[2] * (0.14 + 0.2 * random());
      addOne(stone[0] + Math.cos(angle) * reach, stone[1] + Math.sin(angle) * reach, [size, size * 0.6, size * 0.8], random() * 3, Math.max(4, detail - 4));
    }
  }
  await breathe();
  // Strewn ones: more of them along the shores.
  const many = countFor(quality, 140, 62, 14);
  let placed = 0;
  for (let attempt = 0; attempt < many * 40 && placed < many; attempt += 1) {
    const pointX = MAP_MIDDLE[0] + (random() * 2 - 1) * (MAP_HALF - 10);
    const pointZ = MAP_MIDDLE[1] + (random() * 2 - 1) * (MAP_HALF - 10);
    const shore = shoreDistance(pointX, pointZ);
    const isByWater = shore > -1.5 && shore < 4;
    if (!isFreeForStone(pointX, pointZ) || shore < -1.5 || (!isByWater && random() < 0.93)) {
      continue;
    }
    placed += 1;
    let size = 0.25 + random() * random() * 1.9;
    if (!isByWater) {
      size *= 1.5;
    }
    addOne(pointX, pointZ, [size, size * (0.4 + 0.25 * random()), size * (0.6 + 0.3 * random())], random() * 3, Math.max(4, detail - 3));
  }
  await breathe();
}

// The blue mountains at the rim of the plain, all the way round but lowest toward the
// sun (pictures 05, 07 and 12).
export function addMountains(yard, quality) {
  for (const range of [{ out: 1560, tall: 120, foot: 520, seed: 3, spokes: countFor(quality, 260, 150, 84) }, { out: 2060, tall: 190, foot: 420, seed: 41, spokes: countFor(quality, 240, 132, 72) }]) {
    const slices = 6;
    const each = Math.round(range.spokes / slices);
    const rings = countFor(quality, 7, 6, 4);
    for (let slice = 0; slice < slices; slice += 1) {
      const middle = ((slice + 0.5) / slices) * Math.PI * 2 - Math.PI;
      yard.moveTo(Math.cos(middle) * range.out, Math.sin(middle) * range.out);
      yard.addSheet("solid", rings, each + 1, {
        placeAt(row, column) {
          const angle = ((slice + column / each) / slices) * Math.PI * 2 - Math.PI;
          const wayX = Math.cos(angle);
          const wayZ = Math.sin(angle);
          const across = (row / (rings - 1)) * 2 - 1;
          const crest = roughAt(wayX * 5.5 + range.seed, wayZ * 5.5 + 7, 5);
          const single = smoothStep(0.36, 0.72, crest);
          const out = range.out + across * range.foot * 0.5 + (noiseAt(wayX * 9 + range.seed, wayZ * 9) - 0.5) * 160;
          const rib = Math.abs(noiseAt(wayX * 46 + row * 0.6, wayZ * 46 + range.seed) - 0.5) * 2;
          const sunward = 1 - 0.62 * smoothStep(0.5, 0.96, -wayZ);
          const up = Math.pow(1 - Math.abs(across), 1.25) * (0.74 + 0.4 * rib);
          return [wayX * out, -14 + range.tall * (0.1 + 1.1 * single) * up * sunward, wayZ * out];
        },
        colourAt() {
          return [0.8, 0.76, 0.94];
        },
        extraAt() {
          return [0, 0, ROCK];
        },
        isTurned: false,
      });
    }
  }
}

/* ------------------------------------------------------------------ */
/* The water                                                            */
/* ------------------------------------------------------------------ */

// One sheet for all the ponds, in the pond's own material without its shore and with the
// air of this place. Returns { mesh, follow(scene) }; follow() keeps up with the pond's own.
export function makeWater(THREE, quality, ground, air, maps) {
  const cell = countFor(quality, 1.9, 2.7, 5);
  const positions = [];
  const indices = [];
  const corners = new Map();
  function cornerAt(column, row) {
    const key = column + ":" + row;
    if (!corners.has(key)) {
      corners.set(key, positions.length / 3);
      positions.push(column * cell, 0, row * cell);
    }
    return corners.get(key);
  }
  const taken = new Set();
  for (const pond of PONDS) {
    const most = Math.max(pond.wide, pond.deep) * 1.4 + 6;
    for (let row = Math.floor((pond.z - most) / cell); row <= Math.ceil((pond.z + most) / cell); row += 1) {
      for (let column = Math.floor((pond.x - most) / cell); column <= Math.ceil((pond.x + most) / cell); column += 1) {
        const key = column + ":" + row;
        if (taken.has(key) || awayFromChannel(column * cell, row * cell) < CHANNEL_HALF + 10) {
          continue;
        }
        let lowest = Infinity;
        for (const [across, along] of [[0, 0], [1, 0], [0, 1], [1, 1], [0.5, 0.5]]) {
          lowest = Math.min(lowest, ground.heightAt((column + across) * cell, (row + along) * cell));
        }
        if (lowest > WATER + 0.3) {
          continue;
        }
        taken.add(key);
        const here = cornerAt(column, row);
        const right = cornerAt(column + 1, row);
        const under = cornerAt(column, row + 1);
        indices.push(here, under, right, right, under, cornerAt(column + 1, row + 1));
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial());
  mesh.name = "around-water";
  mesh.frustumCulled = false;
  let source = null;

  // Turquoise from above and near by, milky pale only where it mirrors the low sun.
  function tintWater(fragment) {
    return fragment.replace("  vec3 colour = mix(body, skyColour, fresnel);", `
  vec3 turquoise = mix(vec3(0.03, 0.27, 0.36), vec3(0.07, 0.46, 0.5), smoothstep(0.3, 0.75, waterNoise(point * 0.13)));
  vec3 colour = mix(mix(body, turquoise, 0.62), mix(skyColour, skyColour * vec3(0.42, 1.05, 1.12), 0.75), min(fresnel, 0.62));
  colour *= 0.86 + 0.28 * waterNoise(point * vec2(0.5, 1.7) + uWaterTime * 0.12);
  float shoreAway = texture2D(mapOfHeights, (vWorld.xz - vec2(${MAP_MIDDLE[0].toFixed(1)}, ${MAP_MIDDLE[1].toFixed(1)})) / ${(MAP_HALF * 2).toFixed(1)} + 0.5).b * 16.0 - 8.0 + 0.9 * (waterNoise(point * 0.9) - 0.5);
  // Pale over the shallow sand, and clear at the very edge.
  colour = mix(colour, colour * 0.5 + vec3(0.2, 0.42, 0.36), 0.6 * smoothstep(-4.5, -1.0, shoreAway));`)
      .replace("float alpha = mix(1.0, cover, shore.w);", "float alpha = smoothstep(0.35, -1.5, shoreAway);")
      .replace("void main() {", "uniform sampler2D mapOfHeights;\nvoid main() {");
  }

  // Makes the material out of the pond's own, whose shore it leaves out.
  function takeMaterial(material) {
    const old = mesh.material;
    function openWater(shader) {
      return shader
        .replace(/float waterShoreDistance\(vec2 point\) \{/, "float waterShoreDistance(vec2 point) {\n  return 40.0;")
        .replace(/float waterNearShore\(vec2 point\) \{/, "float waterNearShore(vec2 point) {\n  return 0.0;");
    }
    mesh.material = new THREE.ShaderMaterial({
      uniforms: Object.assign({}, material.uniforms, air, { mapOfHeights: { value: maps.heights } }), vertexShader: openWater(material.vertexShader), fragmentShader: addAirToWater(tintWater(openWater(material.fragmentShader))),
      defines: Object.assign({}, material.defines), side: THREE.DoubleSide, transparent: true, depthWrite: false,
    });
    old.dispose();
  }

  // Finds the pond's water once it is there, puts it away, follows its quality.
  function follow(scene) {
    if (source === null && scene !== null) {
      scene.traverse(function look(object) {
        if (object !== mesh && object.isMesh === true && Array.isArray(object.material) && object.material[0].uniforms !== undefined && object.material[0].uniforms.uWaterTime !== undefined) {
          source = object;
        }
      });
      if (source !== null) {
        source.updateWorldMatrix(true, false);
        mesh.position.y = source.matrixWorld.elements[13];
        mesh.renderOrder = source.renderOrder;
      }
    }
    if (source === null) {
      return;
    }
    source.visible = false;
    const wanted = source.material[0];
    if (mesh.material.isShaderMaterial !== true || JSON.stringify(mesh.material.defines) !== JSON.stringify(wanted.defines)) {
      takeMaterial(wanted);
    }
  }
  return { mesh, follow };
}

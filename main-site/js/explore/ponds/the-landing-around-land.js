// Explore: the ground and the rock of the Landing (see the-landing-around.js):
// the garden's floor, the high mossy cliff at the back of the pond with its low
// cave, the cliffs that fall to the lagoon, and the boulders. The land's shape is
// the-landing-around-plan.js's; where it is steep, a face of rock covers it.

import { countFor } from "../../fishing/scene-parts.js";
import { BACK_CLIFF, CAVE, EAST_RIM, HOME_RIM, LAGOON, WALL, WATER, eastCliffAt, heightAt, onWall, rimAt } from "./the-landing-around-plan.js";
import { KIND, addBoulder, curve, fractalNoise, smoothStep } from "./the-landing-around-shapes.js";

const STONE = [158, 156, 140];
const DARK_STONE = [120, 124, 116];
// The green that grows on wet stone.
const FILM = [92, 112, 70];

/* ------------------------------------------------------------------ */
/* The ground                                                           */
/* ------------------------------------------------------------------ */

// Lines of a grid, close where one walks and wide apart far off.
function gridLines(from, to, nearFrom, nearTo, cell, wide) {
  const lines = [];
  let place = from;
  while (place < to) {
    lines.push(place);
    let step = cell;
    if (place < nearFrom) {
      step = Math.min(wide, Math.max(cell, (nearFrom - place) * 0.3));
    } else if (place > nearTo) {
      step = Math.min(wide, Math.max(cell, (place - nearTo) * 0.3));
    }
    place += step;
  }
  lines.push(to);
  return lines;
}

// The place on the rim of an island that is nearest to one just off it, or null
// where that is farther away than `most` metres.
function drawnToRim(pointX, pointZ, most) {
  for (const rim of [HOME_RIM, EAST_RIM]) {
    const off = rimAt(rim, pointX, pointZ);
    if (off > 0 || off < -most) {
      continue;
    }
    let placeX = pointX;
    let placeZ = pointZ;
    for (let step = 0; step < 4; step += 1) {
      const here = rimAt(rim, placeX, placeZ);
      const slopeX = (rimAt(rim, placeX + 0.4, placeZ) - here) / 0.4;
      const slopeZ = (rimAt(rim, placeX, placeZ + 0.4) - here) / 0.4;
      const steepness = Math.max(0.3, slopeX * slopeX + slopeZ * slopeZ);
      placeX += ((0.15 - here) * slopeX) / steepness;
      placeZ += ((0.15 - here) * slopeZ) / steepness;
    }
    if (rimAt(rim, placeX, placeZ) > 0 && Math.hypot(placeX - pointX, placeZ - pointZ) < most * 1.5) {
      return [placeX, placeZ];
    }
  }
  return null;
}

// Builds the ground as a geometry for the "land" material. Its mark is how bare
// the earth is.
export async function makeLand(THREE, quality, breathe) {
  const cell = countFor(quality, 1, 1.4, 2.3);
  const wide = countFor(quality, 2.4, 3.2, 5);
  const acrossLines = gridLines(-92, 138, -34, 30, cell, wide);
  const deepLines = gridLines(-134, 66, -78, 22, cell, wide);
  const positions = [];
  const indices = [];
  const marks = [];

  // Adds the land, or only what lies over the cave.
  async function addSheet(isRoof) {
    const first = positions.length / 3;
    for (const lineZ of deepLines) {
      for (let column = 0; column < acrossLines.length; column += 1) {
        let pointX = acrossLines[column];
        let pointZ = lineZ;
        let height = heightAt(pointX, pointZ, isRoof);
        if (height < LAGOON) {
          // Just off the land: the ground's edge follows the rim, not the grid.
          const drawn = drawnToRim(pointX, pointZ, wide * 1.3);
          if (drawn !== null) {
            [pointX, pointZ] = drawn;
            height = heightAt(pointX, pointZ, isRoof);
          }
        }
        positions.push(pointX, height, pointZ);
        const wood = smoothStep(9, 20, height) * fractalNoise(pointX * 0.2 + 5, pointZ * 0.2 + 5, 3, 2);
        marks.push(wood * 160, 0, 0, 0);
      }
      await breathe();
    }
    const columns = acrossLines.length;
    for (let row = 0; row < deepLines.length - 1; row += 1) {
      for (let column = 0; column < columns - 1; column += 1) {
        const middleX = (acrossLines[column] + acrossLines[column + 1]) / 2;
        const middleZ = (deepLines[row] + deepLines[row + 1]) / 2;
        const isOverCave = Math.abs(middleX - CAVE.x) < CAVE.halfWide + 5 && middleZ > 20 && middleZ < 46;
        if (isRoof && !isOverCave) {
          continue;
        }
        const here = first + row * columns + column;
        const corners = [here, here + 1, here + columns, here + columns + 1];
        const heights = corners.map((corner) => { return positions[corner * 3 + 1]; });
        const highest = Math.max(...heights);
        const lowest = Math.min(...heights);
        if (isRoof && lowest < 9) {
          continue;
        }
        if (highest < LAGOON) {
          continue;
        }
        // The rim, and wherever the land steps up a cliff, is rock with a mesh of
        // its own.
        if (lowest < LAGOON) {
          continue;
        }
        if (highest > 7 && highest - lowest > 2.8 * Math.max(1, cell / 1.4)) {
          continue;
        }
        indices.push(here, here + columns, here + 1, here + 1, here + columns, here + columns + 1);
      }
    }
  }
  await addSheet(false);
  await addSheet(true);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("mark", new THREE.BufferAttribute(new Uint8Array(marks), 4, true));
  geometry.setAttribute("tint", new THREE.BufferAttribute(new Uint8Array(positions.length).fill(255), 3, true));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array((positions.length / 3) * 2), 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return { geometry, positions, indices };
}

/* ------------------------------------------------------------------ */
/* Faces of rock                                                        */
/* ------------------------------------------------------------------ */

// The height a point of a line names, or 0.
function heightIn(point) {
  if (point.length > 2) {
    return point[2];
  }
  return 0;
}

// Points along a line about `cell` apart, each with the way out of the rock,
// which is on the left of whoever walks along the line.
function walkLine(points, cell) {
  const rows = [];
  for (let index = 1; index < points.length; index += 1) {
    const from = points[index - 1];
    const to = points[index];
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const count = Math.max(1, Math.round(long / cell));
    for (let step = 0; step < count; step += 1) {
      rows.push([0, 1, 2].map((part) => {
        if (from[part] === undefined) {
          return 0;
        }
        return from[part] + ((to[part] - from[part]) * step) / count;
      }));
    }
  }
  const last = points[points.length - 1];
  rows.push([last[0], last[1], heightIn(last)]);
  let gone = 0;
  return rows.map((row, index) => {
    const before = rows[Math.max(0, index - 1)];
    const after = rows[Math.min(rows.length - 1, index + 1)];
    const wayX = after[0] - before[0];
    const wayZ = after[1] - before[1];
    const long = Math.max(0.001, Math.hypot(wayX, wayZ));
    if (index > 0) {
      gone += Math.hypot(row[0] - rows[index - 1][0], row[1] - rows[index - 1][1]);
    }
    return { x: row[0], z: row[1], top: row[2], outX: wayZ / long, outZ: -wayX / long, gone };
  });
}

// Rounded blocks heaped on each other, 0 in the gaps between them to 1.
function pillowAt(across, up, seed) {
  const column = Math.floor(across);
  const row = Math.floor(up);
  let nearest = 9;
  let second = 9;
  for (let offUp = -1; offUp <= 1; offUp += 1) {
    for (let offAcross = -1; offAcross <= 1; offAcross += 1) {
      const spot = (column + offAcross) * 7.31 + (row + offUp) * 3.77 + seed;
      const wayX = across - column - offAcross - 0.5 - (fractalNoise(spot + 50, 3.5, 61, 1) - 0.5) * 1.1;
      const wayY = up - row - offUp - 0.5 - (fractalNoise(spot + 90, 9.5, 67, 1) - 0.5) * 1.1;
      const away = Math.hypot(wayX, wayY);
      if (away < nearest) {
        second = nearest;
        nearest = away;
      } else if (away < second) {
        second = away;
      }
    }
  }
  return Math.sqrt(Math.min(1, (second - nearest) * 2.2));
}

// How far a face of rock stands out at a place on it: great rounded blocks with
// ledges between them, upright ribs, and small bumps.
function reliefAt(gone, height, seed) {
  const shift = fractalNoise(gone * 0.05 + 30, height * 0.06 + 30, seed, 2) * 9;
  const block = pillowAt((gone + shift * 0.3) / 5.2 + 30, (height + shift * 0.4) / 4.1 + 30, seed);
  const broad = fractalNoise(gone * 0.09 + 40, height * 0.12 + 40, seed + 1, 2) - 0.5;
  const rib = fractalNoise(gone * 0.34 + 60, height * 0.05 + 60, seed + 2, 2) - 0.5;
  const bed = (height * 0.23 + shift * 0.4 + 40) % 1;
  const step = smoothStep(0, 0.22, bed) * smoothStep(1, 0.7, bed);
  const small = fractalNoise(gone * 0.75 + 90, height * 0.8 + 90, seed + 3, 2) - 0.5;
  return broad * 5 + (block - 0.6) * 2.9 + rib * 1.6 + step * 0.35 + small * 0.8;
}

// Adds a face of rock along a line. `options`: { baseAt, topAt (functions of a
// row of walkLine), rows, seed, outAt(row, share, height) (extra metres out),
// colour, moss, inset (how far its top goes back over the land) }.
function addFace(heap, line, options) {
  const { baseAt, topAt, rows, seed, outAt, colour, moss, inset = 3.4, film = 0, lowMoss = 0.5 } = options;
  const first = heap.count();
  const across = line.length;
  for (let step = 0; step <= rows + 2; step += 1) {
    for (const row of line) {
      const base = baseAt(row);
      const top = topAt(row);
      const share = Math.min(1, step / rows);
      let height = base + (top - base) * share;
      let out = 0;
      if (step <= rows) {
        const free = smoothStep(0, 0.12, share);
        out = reliefAt(row.gone, height, seed) * (0.35 + 0.65 * free) + outAt(row, share, height);
        if (step === rows) {
          out -= 1.1;
        }
      } else {
        // Over the top and into the ground behind.
        out = -inset * (step - rows) * 0.5 - 0.6;
        height = top + 0.35 - (step - rows) * 0.7;
      }
      const pointX = row.x + row.outX * out;
      const pointZ = row.z + row.outZ * out;
      const light = 0.84 + 0.34 * fractalNoise(row.gone * 0.2 + 4, height * 0.2 + 60, seed + 9, 2);
      // A thin green film on the stone, thicker in some places.
      const green = film * smoothStep(0.3, 0.58, fractalNoise(row.gone * 0.11 + 14, height * 0.16 + 30, seed + 12, 2));
      const stone = colour.map((part, index) => { return part + (FILM[index] - part) * green; });
      heap.corner(pointX, height, pointZ, { colour: stone, kind: KIND.rock, moss: moss * (lowMoss + (1 - lowMoss) * share), shade: light });
    }
  }
  for (let step = 0; step < rows + 2; step += 1) {
    for (let column = 0; column < across - 1; column += 1) {
      const here = first + step * across + column;
      heap.face(here, here + across, here + 1);
      heap.face(here + 1, here + across, here + across + 1);
    }
  }
}

// The high cliff round the back of the pond, with the low cave in it.
export function addBackCliff(heap, quality) {
  const cell = countFor(quality, 1.15, 1.85, 3);
  const line = walkLine(curve(BACK_CLIFF, 3).reverse(), cell);
  addFace(heap, line, {
    rows: countFor(quality, 22, 13, 9), seed: 51, colour: STONE, moss: 1, film: 0.92, lowMoss: 0.8,
    baseAt(row) {
      return Math.min(heightAt(row.x + row.outX * 2.5, row.z + row.outZ * 2.5), 6) - 1.6;
    },
    topAt(row) {
      return row.top + (1.2 + 3.4 * (fractalNoise(row.gone * 0.13 + 8, 5, 77, 2) - 0.5)) * smoothStep(0, 9, row.top);
    },
    outAt(row, share, height) {
      // It leans out over the pond.
      let out = 2.4 * smoothStep(0.25, 0.85, share) * smoothStep(12, 18, row.top) - 0.4;
      // The foot stays out of the water on the garden's side.
      out *= 0.7;
      const aside = Math.abs(row.x - CAVE.x) / CAVE.halfWide;
      if (row.z > 15 && aside < 1.35) {
        const arch = CAVE.tall * Math.sqrt(Math.max(0, 1 - Math.min(1, aside) * Math.min(1, aside) * 0.85)) * (0.8 + 0.4 * fractalNoise(row.x * 0.7 + 9, 4, 13, 2));
        const inside = smoothStep(arch + 0.5, arch - 0.3, height) * smoothStep(1.15, 0.9, aside);
        out -= 13 * inside;
      }
      return out;
    },
  });
}

// The rim of an island, moved to where its land really ends.
function rimLine(rim, cell) {
  const closed = rim.concat([rim[0]]);
  const line = walkLine(closed, cell);
  for (const row of line) {
    let out = -9;
    while (out < 9 && rimAt(rim, row.x + row.outX * out, row.z + row.outZ * out) > 0) {
      out += 0.6;
    }
    row.x += row.outX * out;
    row.z += row.outZ * out;
  }
  return line;
}

// The cliffs that fall from both islands to the lagoon.
export function addRims(home, east, quality) {
  const cell = countFor(quality, 2.6, 4, 6.4);
  for (const [heap, rim, seed] of [[home, HOME_RIM, 83], [east, EAST_RIM, 97]]) {
    addFace(heap, rimLine(rim, cell), {
      rows: countFor(quality, 16, 11, 7), seed, colour: DARK_STONE, moss: 0.78, film: 0.6, inset: 7,
      baseAt() {
        return LAGOON - 0.4;
      },
      topAt(row) {
        return Math.max(-1.4, heightAt(row.x - row.outX * 3.2, row.z - row.outZ * 3.2)) - 0.25;
      },
      outAt(row, share) {
        // Undercut below the edge, and wide again at its foot.
        return -3.6 * smoothStep(1, 0.7, share) + 7 * smoothStep(0.42, 0, share);
      },
    });
  }
}

// The high cliff across the gorge.
export function addEastCliff(heap, quality) {
  const points = [];
  for (let pointZ = -62; pointZ <= 38; pointZ += 5) {
    points.push([eastCliffAt(pointZ) + 0.5, pointZ, 0]);
  }
  addFace(heap, walkLine(points.reverse(), countFor(quality, 1.7, 2.5, 4)), {
    rows: countFor(quality, 20, 13, 8), seed: 111, colour: DARK_STONE, moss: 0.8, film: 0.6,
    baseAt() {
      return 2.6;
    },
    topAt(row) {
      return heightAt(row.x + 4, row.z) + 0.8;
    },
    outAt(row, share) {
      const ends = smoothStep(34, 22, row.z) * smoothStep(-60, -48, row.z);
      return 1.6 * smoothStep(0.3, 0.9, share) * ends;
    },
  });
}

// The cliff that goes on from the left end of the great wall, under the town.
export function addTownCliff(heap, quality) {
  const points = [];
  for (let along = WALL.left - 1; along >= WALL.left - 34; along -= 3) {
    points.push([WALL.x + along * Math.cos(WALL.turn) - 2.2 * Math.sin(WALL.turn), WALL.z - along * Math.sin(WALL.turn) - 2.2 * Math.cos(WALL.turn)]);
  }
  addFace(heap, walkLine(points, countFor(quality, 1.7, 2.4, 3.6)), {
    rows: countFor(quality, 12, 8, 6), seed: 131, colour: DARK_STONE, moss: 0.8,
    baseAt(row) {
      return Math.min(WALL.top - 4, heightAt(row.x + row.outX * 3, row.z + row.outZ * 3)) - 1.5;
    },
    topAt(row) {
      return heightAt(row.x - row.outX * 4, row.z - row.outZ * 4) + 0.6;
    },
    outAt() {
      return 0.4;
    },
  });
}

// The rock at the right end of the great wall, under the pink house, and the one
// at its left end.
export function addWallRocks(heap, quality) {
  const detail = countFor(quality, 22, 12, 7);
  const rows = [
    [WALL.right + 4, 2.4, -4, 6.4, 11.6, 6.8], [WALL.right + 11, 2.6, -7, 6, 9.4, 7], [WALL.right + 8, -1, -13, 8, 14.4, 8], [WALL.right + 16, 0, -10, 6.8, 11.5, 6.6], [WALL.right + 21, 0, -3, 5.4, 6.6, 5.6], [WALL.right + 6, 0.5, 2.4, 4.4, 3.8, 3.4],
    [WALL.left - 4, 5, -3, 5.6, 12.6, 5.4], [WALL.left - 10, 7, -5, 7, 14.4, 6],
  ];
  rows.forEach(([along, height, out, wide, tall, deep], index) => {
    const pointX = WALL.x + along * Math.cos(WALL.turn) + out * Math.sin(WALL.turn);
    const pointZ = WALL.z - along * Math.sin(WALL.turn) + out * Math.cos(WALL.turn);
    addBoulder(heap, [pointX, height, pointZ], [wide, tall, deep], detail, 200 + index * 7, { colour: DARK_STONE, kind: KIND.rock, moss: 0.66 }, WALL.turn + index * 0.4);
  });
}

// The great rounded blocks that lie on each other round the low cave and lean
// over it: [x, height, z, half its width, height and depth].
// `heaps` are the two they go to: one for each side, so that they needn't be
// drawn for whoever looks at the garden.
export function addBackBlocks(heaps, quality) {
  const detail = countFor(quality, 18, 11, 5);
  const rows = [
    [14.4, 2.2, 20.2, 3.3, 3.2, 2.6], [19.6, 3.4, 16.4, 3.5, 4.6, 3], [23.6, 3, 12.2, 3, 3.8, 3], [15.4, 7.9, 18.7, 3.2, 3.1, 3], [22.6, 9.4, 14.2, 3.1, 2.6, 3], [11.6, 9.3, 20, 1.9, 2.8, 2.6],
    [14.4, 13.4, 18.8, 4.4, 2.5, 3.2], [20, 12.8, 16.2, 2.7, 3.8, 3.2], [24.6, 13, 11, 3, 3, 3], [16, 17.2, 17.4, 3.8, 2.4, 3.2], [22, 18, 14.4, 3.2, 2.5, 3],
    [7.8, 6.6, 20.6, 4.6, 2, 2.9], [1.8, 7.4, 20.2, 2.3, 3.6, 2.4], [7.2, 11.2, 19.6, 3.4, 3.1, 3], [2.4, 14.2, 19.2, 3, 2.3, 2.8], [9, 16, 18.8, 4, 2.4, 3],
  ];
  rows.forEach(([pointX, height, pointZ, wide, tall, deep], index) => {
    const lit = 1 + ((index * 0.37) % 0.34);
    const colour = STONE.map((part, place) => { return (part + (FILM[place] - part) * (0.3 + ((index * 0.61) % 0.5))) * lit; });
    let heap = heaps[0];
    if (pointX < 12) {
      heap = heaps[1];
    }
    // Their fronts face the pond, each a little askew.
    const turn = 0.045 * (pointX - 7) + 0.5 * (((index * 0.41) % 1) - 0.5);
    addBoulder(heap, [pointX, height, pointZ], [wide, tall, deep], detail, 430 + index * 9, { colour, kind: KIND.rock, moss: 0.4 + ((index * 0.29) % 0.24) }, turn, 0.72);
  });
}

// Rocks that break ruled lines at the edges of the land: the lip the channel runs
// over, the foot of the cliff by the iron bridge, the ends of the far cliff.
export function addEdgeRocks(home, east, quality) {
  const detail = countFor(quality, 14, 9, 5);
  const rows = [
    // Along the lip, high at both banks and just awash between them.
    [home, 11.8, -1.4, -62.6, 3, 2.2, 2.2], [home, 14.4, -1.2, -60.6, 2.2, 1.7, 1.9], [home, 17, -2.3, -58.1, 2.5, 1.5, 1.5], [home, 19.8, -2.5, -55.3, 2.5, 1.5, 1.5], [home, 22.6, -2.4, -52.5, 2.5, 1.5, 1.5], [home, 25, -1.7, -50, 2.3, 1.7, 1.8], [home, 27.4, -0.8, -47.6, 2.4, 2.1, 2.2],
    [home, 34.4, 1.4, -24.4, 2.4, 2.6, 2.2], [home, 32.4, 2.6, -20.6, 2.6, 3.4, 2.4],
    [east, 99.4, 14, 35.4, 7, 19, 6], [east, 105, 9, 30.4, 6, 14, 6], [east, 93, 10, -57, 6, 17, 6],
  ];
  rows.forEach(([heap, pointX, height, pointZ, wide, tall, deep], index) => {
    addBoulder(heap, [pointX, height, pointZ], [wide, tall, deep], detail, 610 + index * 11, { colour: DARK_STONE, kind: KIND.rock, moss: 0.5 }, -0.78 + 0.16 * (index % 3), 0.6);
  });
}

// Single boulders: the tan one in the end of the pond, mossy ones along the
// cliff's foot and round the pillars, and small ones strewn over the banks.
export function addBoulders(heap, stones, random, quality) {
  const detail = countFor(quality, 20, 10, 6);
  const tan = [196, 172, 130];
  const rows = [
    // The tan boulder, and the flat ledge under the great roots.
    [13.6, 0.5, 11.8, 2.1, 1.35, 1.6, tan, 0], [17.8, 0.1, 8.6, 1.1, 0.8, 1, tan, 0],
    [-1.4, -0.2, 17.6, 3.4, 1.7, 2.6, STONE, 0.95], [-5.6, 0, 14.6, 3, 1.7, 2.2, STONE, 0.95], [1.5, 0.4, 21.2, 2.2, 2.2, 1.8, STONE, 0.8], [13.6, 0.6, 21.4, 2.6, 2.6, 2, STONE, 0.75],
    [18.4, 0.6, 17.6, 2.4, 2.8, 2.2, STONE, 0.7], [23.6, 0.8, 10.4, 2.6, 3.2, 2.8, STONE, 0.7], [25.6, 0.6, -1.5, 2.4, 2.8, 3.4, STONE, 0.8], [26, 0.8, -12, 2.4, 3, 3, STONE, 0.8],
    [-14.6, 1.2, 9.4, 2.6, 2.2, 2.4, STONE, 0.9], [-24.6, 2, -2.5, 2.8, 2.6, 2.4, STONE, 0.9], [-23.2, 2.2, -14.6, 2.2, 1.9, 2.4, STONE, 0.95],
    // Dark earth behind the turf that hangs over the pond's left bank.
    [-9.4, 1.5, -15.8, 2.6, 1, 0.8, [78, 60, 42], 0.3],
    // Under and between the pillars, up to the bridge.
    [7.1, 2.4, -24.9, 2.4, 5.4, 2.2, STONE, 1], [6.9, 1.4, -23.4, 1.7, 3, 1.4, STONE, 1], [8.8, 1.6, -29.6, 2.6, 3.4, 2.2, STONE, 1], [12.8, 1.4, -30.2, 2.6, 2.9, 2.2, STONE, 1], [14.4, 0.6, -25.4, 1.7, 1.9, 2, STONE, 0.95],
    [25.2, 1, -23.4, 2.2, 3, 2.4, STONE, 0.8], [26, 1.4, -30, 2.4, 3.2, 2.4, STONE, 0.8],
    // On the shelf across the gorge.
    [83, 5, -26, 3.4, 2.4, 2.6, DARK_STONE, 0.9], [88, 5, 6, 3, 2.6, 3.4, DARK_STONE, 0.9], [80, 4.6, 14, 2.4, 1.8, 2.8, DARK_STONE, 0.95],
    // Up in the upper town and round the fall's pool.
    [-14.6, 1.9, -83.4, 1.6, 1.2, 1.4, DARK_STONE, 0.8], [-20.6, 1.8, -80.4, 1.2, 0.9, 1.3, DARK_STONE, 0.8],
  ];
  rows.forEach(([pointX, height, pointZ, wide, tall, deep, colour, moss], index) => {
    addBoulder(heap, [pointX, height, pointZ], [wide, tall, deep], Math.max(countFor(quality, 8, 8, 6), Math.round(detail * Math.min(1, 0.48 + wide * 0.14))), 300 + index * 5, { colour, kind: KIND.rock, moss }, index * 1.7);
  });
  const count = countFor(quality, 150, 70, 14);
  for (let stone = 0; stone < count; stone += 1) {
    const heapAt = Math.floor(stone / 5);
    const pointX = -40 + ((heapAt * 37.7) % 78) + (random() - 0.5) * 4;
    const pointZ = 14 - ((heapAt * 23.3) % 92) + (random() - 0.5) * 4;
    const height = heightAt(pointX, pointZ);
    const [, out] = onWall(pointX, pointZ);
    if (height < WATER - 0.4 || height > 8 || out < 1) {
      continue;
    }
    const size = 0.1 + random() * random() * 0.5;
    addBoulder(stones, [pointX, height + size * 0.15, pointZ], [size * 1.4, size * 0.8, size], 5, 700 + stone, { colour: STONE, kind: KIND.rock, moss: 0.4 * random(), shade: 0.8 + 0.4 * random() }, random() * 6);
  }
}

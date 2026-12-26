// Explore: the ground and the rock of the Landing (see the-landing-around.js):
// the garden's floor, the high mossy cliff at the back of the pond, the walls of
// the valleys behind it, the two caves, the cliffs that fall to the lagoon, and
// the boulders. The land's shape is the-landing-around-plan.js's; where it is
// steep, a face of rock covers it.

import { countFor } from "../../fishing/scene-parts.js";
import { CAVE, CLIFF_FACES, FOUNTAIN, HOME_RIM, LAGOON, LAWN, RUNS, WALL, WATER, archAt, heightAt, onFall, onWall, rimAt, valleyAt } from "./the-landing-around-plan.js";
import { KIND, addBoulder, addGrid, curve, fractalNoise, smoothStep } from "./the-landing-around-shapes.js";

// How far behind the faces of rock the ground climbs its steps, in metres.
const SETBACK = 3.4;
const STONE = [158, 156, 140];
const DARK_STONE = [120, 124, 116];
// The green that grows on wet stone.
const FILM = [92, 112, 70];
// The warm rock of the sandy canyon and the cold one over the gorge.
const TAN_STONE = [176, 148, 104];
const BLUE_STONE = [92, 108, 118];
const CAVE_STONE = [74, 80, 70];
const TAN_FILM = [148, 134, 78];

// The parts of the valleys: which run, its rows (from, to), a name, the rock's
// colours, how mossy, and how sandy the ground is.
const AREAS = [
  { run: 0, from: 0, to: 20, name: "tunnel", colour: CAVE_STONE, film: FILM, moss: 0.5, sand: 0 },
  { run: 0, from: 20, to: 200, name: "meadow", colour: STONE, film: FILM, moss: 0.9, sand: 0 },
  { run: 1, from: 0, to: 18, name: "hollow", colour: [150, 146, 134], film: FILM, moss: 0.66, sand: 0.25 },
  { run: 1, from: 18, to: 36, name: "canyon", colour: TAN_STONE, film: TAN_FILM, moss: 0.3, sand: 0.85 },
  { run: 1, from: 36, to: 52, name: "grotto", colour: [128, 128, 118], film: FILM, moss: 0.3, sand: 0.8 },
  { run: 1, from: 52, to: 76, name: "grass", colour: STONE, film: FILM, moss: 0.95, sand: 0 },
  { run: 1, from: 76, to: 200, name: "pool", colour: DARK_STONE, film: FILM, moss: 0.95, sand: 0 },
];

// The part of the valleys that a row of a run belongs to.
export function areaAt(run, along) {
  return AREAS.find((area) => { return area.run === run && along >= area.from && along < area.to; });
}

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

// The place on the rim of the island that is nearest to one just off it, or null
// where that is farther away than `most` metres.
function drawnToRim(pointX, pointZ, most) {
  const off = rimAt(HOME_RIM, pointX, pointZ);
  if (off > 0 || off < -most) {
    return null;
  }
  let placeX = pointX;
  let placeZ = pointZ;
  for (let step = 0; step < 4; step += 1) {
    const here = rimAt(HOME_RIM, placeX, placeZ);
    const slopeX = (rimAt(HOME_RIM, placeX + 0.4, placeZ) - here) / 0.4;
    const slopeZ = (rimAt(HOME_RIM, placeX, placeZ + 0.4) - here) / 0.4;
    const steepness = Math.max(0.3, slopeX * slopeX + slopeZ * slopeZ);
    placeX += ((0.15 - here) * slopeX) / steepness;
    placeZ += ((0.15 - here) * slopeZ) / steepness;
  }
  if (rimAt(HOME_RIM, placeX, placeZ) > 0 && Math.hypot(placeX - pointX, placeZ - pointZ) < most * 1.5) {
    return [placeX, placeZ];
  }
  return null;
}

// What the ground is like at a place: [how bare, how sandy, 0, how dark].
function groundMarkAt(pointX, height, pointZ, isRoof) {
  const wood = smoothStep(9, 20, height) * fractalNoise(pointX * 0.2 + 5, pointZ * 0.2 + 5, 3, 2);
  const mark = [wood * 160, 0, 0, 0];
  const valley = valleyAt(pointX, pointZ);
  if (isRoof || valley.out > 2) {
    const [along, out] = onWall(pointX, pointZ);
    if (!isRoof && Math.abs(along) < 3.6 && out < 1 && out > -10) {
      // The porch is dark at its back.
      mark[3] = 200 * smoothStep(0.5, -4, out);
    }
    return mark;
  }
  const area = areaAt(valley.run, valley.along);
  if (area === undefined) {
    return mark;
  }
  mark[1] = area.sand * 255 * smoothStep(0.30, 0.56, fractalNoise(pointX * 0.16 + 12, pointZ * 0.16 + 12, 21, 2) + 0.14 * area.sand);
  if (area.name === "tunnel") {
    const row = valley.along / 20;
    mark[0] = 200;
    mark[3] = 235 * smoothStep(0.04, 0.3, row) * smoothStep(1, 0.86, row);
  } else if (area.name === "grotto") {
    const row = (valley.along - 36) / 16;
    mark[3] = 96 * smoothStep(0, 0.2, row) * smoothStep(1, 0.8, row);
  } else if (area.name === "meadow") {
    // A bare path runs through the meadow.
    mark[0] = 210 * smoothStep(2.4, 0.9, Math.abs(valley.out + valley.half + 1.4 * Math.sin(pointZ * 0.24)));
  } else if (area.name === "hollow") {
    mark[0] = 190;
  }
  return mark;
}

// Builds the ground for the "land" material as { positions, indices } for its
// shadow and `geometries`, one for each stretch of the island, so that what lies
// behind the eye isn't drawn.
export async function makeLand(THREE, quality, breathe) {
  const cell = countFor(quality, 1, 1.5, 2.3);
  const wide = countFor(quality, 2.6, 3.6, 5.4);
  const acrossLines = gridLines(-114, 58, -80, 34, cell, wide);
  const deepLines = gridLines(-134, 168, -80, 148, cell, wide);
  const positions = [];
  const indices = [];
  const marks = [];

  // Adds the land, or only what lies over the caves and the porch.
  async function addSheet(isRoof) {
    const first = positions.length / 3;
    for (const lineZ of deepLines) {
      for (let column = 0; column < acrossLines.length; column += 1) {
        let pointX = acrossLines[column];
        let pointZ = lineZ;
        let height = heightAt(pointX, pointZ, isRoof, SETBACK);
        if (height < LAGOON) {
          // Just off the land: the ground's edge follows the rim, not the grid.
          const drawn = drawnToRim(pointX, pointZ, wide * 1.3);
          if (drawn !== null) {
            [pointX, pointZ] = drawn;
            height = heightAt(pointX, pointZ, isRoof, SETBACK);
          }
        }
        positions.push(pointX, height, pointZ);
        marks.push(...groundMarkAt(pointX, height, pointZ, isRoof));
      }
      await breathe();
    }
    const columns = acrossLines.length;
    for (let row = 0; row < deepLines.length - 1; row += 1) {
      for (let column = 0; column < columns - 1; column += 1) {
        if (isRoof) {
          const middleX = (acrossLines[column] + acrossLines[column + 1]) / 2;
          const middleZ = (deepLines[row] + deepLines[row + 1]) / 2;
          const valley = valleyAt(middleX, middleZ);
          const [along, out] = onWall(middleX, middleZ);
          const isOverPorch = Math.abs(along) < 6 && out < -1 && out > -13;
          if (!isOverPorch && (valley.roof === 0 || valley.out > 8 + cell * 1.5)) {
            continue;
          }
        }
        const here = first + row * columns + column;
        const corners = [here, here + 1, here + columns, here + columns + 1];
        const heights = corners.map((corner) => { return positions[corner * 3 + 1]; });
        const highest = Math.max(...heights);
        const lowest = Math.min(...heights);
        const inside = valleyAt(acrossLines[column] + cell / 2, deepLines[row] + cell / 2);
        if (inside.roof > 0 && inside.out < 9) {
          // The roof of a cave lies over it, and its ground doesn't climb the walls.
          if (isRoof && lowest < inside.floor + inside.roof * smoothStep(1, -1, inside.out)) {
            continue;
          }
          if (!isRoof && highest - lowest > 1.4 && highest > inside.floor + 3) {
            continue;
          }
        }
        // Beyond the rim are cliffs with a mesh of their own. The steps under the
        // other faces of rock stay: they close the hill behind them.
        if (lowest < LAGOON) {
          continue;
        }
        indices.push(here, here + columns, here + 1, here + 1, here + columns, here + columns + 1);
      }
    }
  }
  await addSheet(false);
  await addSheet(true);
  const whole = new THREE.BufferGeometry();
  whole.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  whole.setIndex(indices);
  whole.computeVertexNormals();
  const normals = whole.getAttribute("normal").array;
  whole.dispose();
  const geometries = [];
  for (const [name, from, to] of [["town", -1000, -84], ["garden", -84, -16], ["pond", -16, 40], ["south", 40, 100], ["far", 100, 1000]]) {
    geometries.push({ name, geometry: cutOut(THREE, { positions, indices, marks, normals }, from, to) });
    await breathe();
  }
  return { geometries, positions, indices };
}

// The part of the ground whose triangles lie between two z.
function cutOut(THREE, whole, from, to) {
  const numbers = new Map();
  const positions = [];
  const normals = [];
  const marks = [];
  const indices = [];
  for (let index = 0; index < whole.indices.length; index += 3) {
    const middle = (whole.positions[whole.indices[index] * 3 + 2] + whole.positions[whole.indices[index + 1] * 3 + 2] + whole.positions[whole.indices[index + 2] * 3 + 2]) / 3;
    if (middle < from || middle >= to) {
      continue;
    }
    for (let corner = 0; corner < 3; corner += 1) {
      const old = whole.indices[index + corner];
      let number = numbers.get(old);
      if (number === undefined) {
        number = numbers.size;
        numbers.set(old, number);
        for (let axis = 0; axis < 3; axis += 1) {
          positions.push(whole.positions[old * 3 + axis]);
          normals.push(whole.normals[old * 3 + axis]);
        }
        for (let part = 0; part < 4; part += 1) {
          marks.push(whole.marks[old * 4 + part]);
        }
      }
      indices.push(number);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(normals), 3));
  geometry.setAttribute("mark", new THREE.BufferAttribute(new Uint8Array(marks), 4, true));
  geometry.setAttribute("tint", new THREE.BufferAttribute(new Uint8Array(positions.length).fill(255), 3, true));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array((positions.length / 3) * 2), 2));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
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
// which is on the left of whoever walks along the line. A point is [x, z, height,
// mark]; the last two may be left out.
function walkLine(points, cell) {
  const rows = [];
  for (let index = 1; index < points.length; index += 1) {
    const from = points[index - 1];
    const to = points[index];
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const count = Math.max(1, Math.round(long / cell));
    for (let step = 0; step < count; step += 1) {
      rows.push([0, 1, 2, 3].map((part) => {
        if (from[part] === undefined) {
          return 0;
        }
        return from[part] + ((to[part] - from[part]) * step) / count;
      }));
    }
  }
  const last = points[points.length - 1];
  let lastMark = 0;
  if (last.length > 3) {
    lastMark = last[3];
  }
  rows.push([last[0], last[1], heightIn(last), lastMark]);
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
    return { x: row[0], z: row[1], top: row[2], mark: row[3], outX: wayZ / long, outZ: -wayX / long, gone };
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
// ledges between them, upright ribs, and small bumps. `upright` is how much of it
// is tall ribs and folds instead of blocks, 0 to 1.
function reliefAt(gone, height, seed, upright) {
  const shift = fractalNoise(gone * 0.05 + 30, height * 0.06 + 30, seed, 2) * 9;
  const block = pillowAt((gone + shift * 0.3) / 5.2 + 30, (height + shift * 0.4) / 4.1 + 30, seed);
  const broad = fractalNoise(gone * 0.09 + 40, height * 0.12 + 40, seed + 1, 2) - 0.5;
  const rib = fractalNoise(gone * 0.34 + 60, height * 0.05 + 60, seed + 2, 2) - 0.5;
  const bed = (height * 0.23 + shift * 0.4 + 40) % 1;
  const step = smoothStep(0, 0.22, bed) * smoothStep(1, 0.7, bed);
  const small = fractalNoise(gone * 0.75 + 90, height * 0.8 + 90, seed + 3, 2) - 0.5;
  let ribs = 0;
  if (upright > 0) {
    const column = pillowAt((gone + shift * 0.35) / 3.4 + 60, (height + shift) / 15 + 60, seed + 5);
    ribs = (column - 0.6) * 3.4 + (fractalNoise(gone * 0.8 + 20, height * 0.07 + 20, seed + 7, 2) - 0.5) * 1.5;
  }
  return broad * 5 + (block - 0.6) * 2.9 * (1 - 0.72 * upright) + rib * 1.6 + step * 0.35 + small * 0.8 + ribs * upright;
}

// Adds a face of rock along a line. `options`: { baseAt, topAt (functions of a
// row of walkLine), rows, seed, outAt(row, share, height) (extra metres out),
// colour, moss, inset (how far its top goes back over the land), upright,
// green (the colour of the film on it), calmAt(row) (how much of its blocks and
// folds is left out there, 0 to 1) }.
function addFace(heap, line, options) {
  const { baseAt, topAt, rows, seed, outAt, colour, moss, inset = 3.4, film = 0, lowMoss = 0.5, upright = 0, green: filmTone = FILM, calmAt = null } = options;
  const first = heap.count();
  const across = line.length;
  for (let step = 0; step <= rows + 2; step += 1) {
    for (const row of line) {
      const base = baseAt(row);
      const top = topAt(row);
      const share = Math.min(1, step / rows);
      let height = base + (top - base) * share;
      let out = 0;
      let rough = 1;
      if (calmAt !== null) {
        rough = 1 - calmAt(row);
      }
      if (step <= rows) {
        const free = smoothStep(0, 0.12, share);
        out = reliefAt(row.gone, height, seed, upright) * (0.35 + 0.65 * free) * rough + outAt(row, share, height) * rough;
        if (step === rows) {
          out -= 1.1;
        }
      } else {
        // Over the top and into the ground behind, wherever that lies.
        out = -inset * (step - rows) * 0.5 - 0.6;
        const behind = heightAt(row.x + row.outX * out, row.z + row.outZ * out, true) + 1.15 - (step - rows) * 0.9;
        height = Math.max(top - 2.6, Math.min(top + 1.6, behind));
      }
      const pointX = row.x + row.outX * out;
      const pointZ = row.z + row.outZ * out;
      const light = 0.84 + 0.34 * fractalNoise(row.gone * 0.2 + 4, height * 0.2 + 60, seed + 9, 2);
      // A thin green film on the stone, thicker in some places.
      const green = film * smoothStep(0.3, 0.58, fractalNoise(row.gone * 0.11 + 14, height * 0.16 + 30, seed + 12, 2));
      const stone = colour.map((part, index) => { return part + (filmTone[index] - part) * green; });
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

// How calm the faces of rock are near the two thin spurs by the round pool: great
// folds would break through to their other sides.
function spurAt(row) {
  return 0.8 * smoothStep(15, 9, Math.min(Math.hypot(row.x + 62, row.z + 26), Math.hypot(row.x + 71, row.z + 49)));
}

// The high cliff round the back of the pond, with the low cave in it, and the one
// over the creek.
export function addBackCliff(heap, quality) {
  const cell = countFor(quality, 1.15, 1.85, 3);
  CLIFF_FACES.forEach((points, number) => {
    const line = walkLine(softLine(points).reverse(), cell);
    addFace(heap, line, {
      rows: countFor(quality, 22, 13, 9), seed: 51 + number * 6, colour: [104, 114, 122], moss: 0.62, film: 0.36, lowMoss: 0.86, upright: 1,
      baseAt(row) {
        const aside = Math.abs(row.x - CAVE.x) / CAVE.halfWide;
        if (number === 0 && row.z > 15 && aside < 1) {
          // Over the mouth of the cave.
          return WATER + archAt(CAVE.tall + 0.3, aside) - 0.2;
        }
        return Math.min(heightAt(row.x + row.outX * 2.5, row.z + row.outZ * 2.5), 6) - 1.6;
      },
      topAt(row) {
        return row.top + (1.2 + 3.4 * (fractalNoise(row.gone * 0.13 + 8, 5, 77, 2) - 0.5)) * smoothStep(0, 9, row.top);
      },
      outAt(row, share) {
        // It leans out over the pond, but its foot stays out of the water.
        return (2.6 * smoothStep(0.25, 0.85, share) * smoothStep(12, 18, row.top) - 0.4) * 0.7;
      },
      calmAt(row) {
        return spurAt(row);
      },
    });
  });
}

// A line with two more points between each two.
function softLine(points) {
  return curve(points, 3);
}

/* ------------------------------------------------------------------ */
/* The valleys and the caves                                            */
/* ------------------------------------------------------------------ */

// The way along a run at a row, made one long.
function wayAt(rows, index) {
  const before = rows[Math.max(0, index - 1)];
  const after = rows[Math.min(rows.length - 1, index + 1)];
  const long = Math.max(0.001, Math.hypot(after[0] - before[0], after[1] - before[1]));
  return [(after[0] - before[0]) / long, (after[1] - before[1]) / long];
}

// How far a wall that ends near the gorge has to go on along [wayX, wayZ] until it
// stands over the drop; 0 where there is none.
function toRim(pointX, pointZ, wayX, wayZ) {
  for (let onward = 0; onward < 7; onward += 0.5) {
    if (rimAt(HOME_RIM, pointX + wayX * onward, pointZ + wayZ * onward) < -0.4) {
      return onward;
    }
  }
  return 0;
}

// The corner by which an end of a wall goes back into the hill, so that nobody
// looks behind it: `end` is { point, left, way } as addValleyWalls gathers them,
// `ahead` 1 at the wall's end and -1 at its beginning.
function cornerOf(end, ahead) {
  const { point, left } = end;
  const wayX = end.way[0] * ahead;
  const wayZ = end.way[1] * ahead;
  // A thin spur of hill ends before the corner does.
  let reach = 9.6;
  while (reach > 2 && heightAt(point[0] + left[0] * reach, point[1] + left[1] * reach, true) < point[2] + 2.4) {
    reach -= 0.4;
  }
  const more = toRim(point[0] + left[0] * 2, point[1] + left[1] * 2, wayX, wayZ);
  return [[reach * 0.17, 1.5], [reach * 0.52, 2.1], [reach, 1.6]].map(([inward, onward]) => {
    return [point[0] + left[0] * inward + wayX * (onward + more), point[1] + left[1] * inward + wayZ * (onward + more), point[2], point[3]];
  });
}

// The walls of the valleys that are open to the sky. `solid(name)` gives the heap
// of a part.
export function addValleyWalls(solid, quality) {
  RUNS.forEach((rows, run) => {
    for (const side of [1, -1]) {
      let stretch = [];
      // Ends a stretch of wall and builds it.
      const finish = () => {
        if (stretch.length > 1) {
          const points = cornerOf(stretch[0], -1).reverse().concat(stretch.map((one) => { return one.point; }), cornerOf(stretch[stretch.length - 1], 1));
          if (side === 1) {
            points.reverse();
          }
          addValleyWall(solid, points, run, quality, run * 40 + side * 7);
        }
        stretch = [];
      };
      rows.forEach((row, index) => {
        const way = wayAt(rows, index);
        const left = [way[1] * side, -way[0] * side];
        let out = row[2] - 3;
        while (out < row[2] + 4 && valleyAt(row[0] + left[0] * out, row[1] + left[1] * out).out < 0) {
          out += 0.4;
        }
        const place = [row[0] + left[0] * out, row[1] + left[1] * out];
        const behind = Math.max(heightAt(place[0] + left[0] * 4.4, place[1] + left[1] * 4.4, true), heightAt(place[0] + left[0] * 2.6, place[1] + left[1] * 2.6, true));
        if (row[4] === 0 && behind > row[3] + 1.8 && rimAt(HOME_RIM, place[0], place[1]) > 0.4) {
          const last = stretch[stretch.length - 1];
          if (last !== undefined && Math.hypot(place[0] - last.point[0], place[1] - last.point[1]) < 1.9) {
            // On the inside of a bend the rows crowd together: there the wall would
            // fold back on itself.
            return;
          }
          stretch.push({ point: [place[0], place[1], row[3], index], left, way });
        } else {
          finish();
        }
      });
      finish();
    }
  });
}

// One stretch of a valley's wall: `points` are [x, z, floor, row of the run]. It is
// one line all the way, cut where another part of the valley begins, so that no
// gap opens between two kinds of rock.
function addValleyWall(solid, points, run, quality, seed) {
  const line = walkLine(points, countFor(quality, 1.4, 2.2, 3.6));
  let start = 0;
  for (let index = 1; index <= line.length; index += 1) {
    if (index < line.length && areaAt(run, line[index].mark) === areaAt(run, line[start].mark)) {
      continue;
    }
    addWallPart(solid, line.slice(start, Math.min(line.length, index + 1)), run, quality, seed);
    start = index;
  }
}

// The part of such a wall that lies in one area of the valley.
function addWallPart(solid, line, run, quality, seed) {
  const area = areaAt(run, line[0].mark);
  addFace(solid(area.name), line, {
    rows: countFor(quality, 15, 10, 7), seed: 140 + seed, colour: area.colour, moss: area.moss, film: 0.86, green: area.film, lowMoss: 0.7, upright: 0.75, inset: 4.4,
    baseAt(row) {
      return Math.max(row.top - 9, Math.min(row.top + 2, heightAt(row.x + row.outX * 2, row.z + row.outZ * 2))) - 1.8;
    },
    topAt(row) {
      return Math.max(row.top, heightAt(row.x - row.outX * 4.6, row.z - row.outZ * 4.6, true) + 0.7, heightAt(row.x - row.outX * 2.8, row.z - row.outZ * 2.8, true) + 0.2);
    },
    calmAt(row) {
      // Behind the great fall it lies back: the rock there has a shape of its own.
      const [inland, aside] = onFall(row.x, row.z);
      const fall = smoothStep(11, 7, Math.abs(aside)) * smoothStep(14, 9, Math.abs(inland));
      return Math.max(fall, spurAt(row));
    },
    outAt(row, share, height) {
      const mossy = -0.6 + 1.6 * smoothStep(0.3, 0.9, share);
      const sandy = run * smoothStep(17, 20, row.mark) * smoothStep(37, 34, row.mark);
      if (sandy === 0) {
        return mossy;
      }
      // In the canyon thin slabs lie one over the other and hang over.
      const bed = (height * 0.24 + 0.6 * fractalNoise(row.gone * 0.07 + 9, 3, 41, 2)) % 1;
      const slabs = -0.6 + 1.9 * smoothStep(0.55, 0.62, bed) * smoothStep(1, 0.94, bed) + 2.2 * smoothStep(0.4, 1, share);
      return mossy + (slabs - mossy) * sandy;
    },
  });
}

// The round inside of the two caves, and the rock over their mouths.
export function addCaves(solid, quality) {
  RUNS.forEach((rows, run) => {
    let from = -1;
    rows.forEach((row, index) => {
      if (row[4] > 0 && from < 0) {
        from = index;
      }
      const isLast = from >= 0 && row[4] > 0 && (index === rows.length - 1 || rows[index + 1][4] === 0);
      if (isLast) {
        const area = areaAt(run, from);
        addTube(solid(area.name), rows.slice(from, index + 1), area, quality, 240 + run * 9);
        addLintel(solid("over-" + area.name), rows, index, 1, area, quality);
        if (run === 1) {
          addLintel(solid("over-" + area.name), rows, from, -1, area, quality);
        }
        from = -1;
      }
    });
  });
}

// The inside of a cave along rows of a run.
function addTube(heap, rows, area, quality, seed) {
  const sides = countFor(quality, 26, 16, 10);
  const more = countFor(quality, 2, 1, 1);
  const count = (rows.length - 1) * more;
  addGrid(heap, sides, count, (across, along) => {
    const place = along * (rows.length - 1);
    const index = Math.min(rows.length - 2, Math.floor(place));
    const share = place - index;
    const row = rows[index].map((part, number) => { return part + (rows[index + 1][number] - part) * share; });
    const way = wayAt(rows, Math.round(place));
    // From the foot on one side over the top to the foot on the other.
    const angle = Math.PI + 0.12 - across * (Math.PI + 0.24);
    const cosine = Math.cos(angle);
    const aside = Math.sign(cosine) * Math.pow(Math.abs(cosine), 0.77);
    const up = Math.sin(angle);
    const wobble = (fractalNoise(across * 5 + 9, place * 0.5 + 9, seed, 3) - 0.5) * (0.5 + row[4] * 0.26) * smoothStep(0, 0.6, along * count) * smoothStep(0, 0.6, (1 - along) * count);
    const rib = (pillowAt(across * 9 + 20, place * 0.42 + 20, seed + 3) - 0.6) * (0.3 + row[4] * 0.13);
    const reach = row[2] * 1.12 + 0.5 - (wobble + rib) * Math.abs(cosine);
    let height = row[3] + row[4] * Math.max(0, up) * 1.04 - (wobble + rib) * Math.max(0, up);
    if (up < 0) {
      height = row[3] - 1.6;
    }
    return [row[0] + way[1] * aside * reach, height, row[1] - way[0] * aside * reach];
  }, (across, along) => {
    const light = 0.62 + 0.6 * fractalNoise(across * 7 + 4, along * rows.length * 0.6 + 4, seed + 7, 2);
    const green = smoothStep(0.4, 0.62, fractalNoise(across * 6 + 30, along * rows.length * 0.4 + 30, seed + 8, 2));
    const isEnd = smoothStep(0.16, 0, Math.min(along, 1 - along));
    const colour = area.colour.map((part, index) => { return part + (area.film[index] - part) * green * 0.8; });
    return { colour, kind: KIND.rock, moss: area.moss * (0.14 + 0.4 * green + 0.4 * isEnd), shade: light * (1 + 0.1 * isEnd + 0.3 * smoothStep(8, 11, rows[Math.round(along * (rows.length - 1))][4])) };
  });
}

// The rock over a cave's mouth, at a row of a run; `side` is 1 where the valley
// goes on in the open after it, -1 where it does before it.
function addLintel(heap, rows, index, side, area, quality) {
  const row = rows[index];
  const way = wayAt(rows, index);
  const left = [way[1] * side, -way[0] * side];
  const reach = row[2] + 5.5;
  const points = [];
  for (let step = 0; step <= 12; step += 1) {
    const across = (1 - step / 6) * reach;
    points.push([row[0] - left[0] * across + way[0] * side * 0.3, row[1] - left[1] * across + way[1] * side * 0.3, across / row[2]]);
  }
  const line = walkLine(points.reverse(), countFor(quality, 0.6, 0.9, 1.3));
  addFace(heap, line, {
    rows: countFor(quality, 16, 10, 7), seed: 310 + index, colour: area.colour, moss: area.moss, film: 0.8, green: area.film, upright: 0.5, inset: 5,
    baseAt(here) {
      if (Math.abs(here.top) < 1) {
        return row[3] + archAt(row[4] * 0.92, here.top);
      }
      return row[3] - 1.4;
    },
    topAt(here) {
      return heightAt(here.x - here.outX * 4.4, here.z - here.outZ * 4.4, true) + 0.7;
    },
    outAt(here, share) {
      return 0.9 - 0.8 * smoothStep(0.12, 0, share);
    },
  });
}

/* ------------------------------------------------------------------ */
/* Edges                                                                */
/* ------------------------------------------------------------------ */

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

// The cliffs that fall to the lagoon, each stretch in the heap of its side.
export function addRims(solid, quality) {
  const line = rimLine(HOME_RIM, countFor(quality, 2.6, 4, 6.4));
  // Which side of the island a place on its rim is.
  function sideOf(row) {
    if (row.z > 84 && row.x > -16) {
      return "gorge";
    }
    if (row.x < -42 || row.z > 100) {
      return "rim-west";
    }
    if (row.z > 20) {
      return "rim-south";
    }
    return "rim";
  }
  let start = 0;
  for (let index = 1; index <= line.length; index += 1) {
    if (index < line.length && sideOf(line[index]) === sideOf(line[start])) {
      continue;
    }
    const side = sideOf(line[start]);
    let colour = DARK_STONE;
    let film = 0.6;
    if (side === "gorge") {
      colour = BLUE_STONE;
      film = 0.4;
    }
    addFace(solid(side), line.slice(start, Math.min(line.length, index + 1)), {
      rows: countFor(quality, 18, 12, 8), seed: 83, colour, moss: 0.78, film, inset: 7, upright: 0.6,
      baseAt() {
        return LAGOON - 0.4;
      },
      topAt(row) {
        return Math.max(-1.4, heightAt(row.x - row.outX * 3.2, row.z - row.outZ * 3.2, true)) - 0.25;
      },
      outAt(row, share) {
        // Undercut below the edge, and wide again at its foot.
        return -3.6 * smoothStep(1, 0.7, share) + 7 * smoothStep(0.42, 0, share);
      },
    });
    start = index;
  }
}

// The rock at the right end of the great wall, under the pink house, and the one
// at its left end.
export function addWallRocks(heap, quality) {
  const detail = countFor(quality, 22, 12, 7);
  const rows = [
    [WALL.right + 4, 2.4, -4, 6.4, 14, 6.8], [WALL.right + 11, 2.6, -7, 6, 11.4, 7], [WALL.right + 8, -1, -13, 8, 17, 8], [WALL.right + 16, 0, -10, 6.8, 13, 6.6], [WALL.right + 21, -2, -5, 5.4, 8.6, 5.6], [WALL.right + 6, 0.5, 2.4, 4.4, 5, 3.4],
    [WALL.left - 3, 8, -2, 4.6, 12.6, 4.4],
  ];
  rows.forEach(([along, height, out, wide, tall, deep], index) => {
    const pointX = WALL.x + along * Math.cos(WALL.turn) + out * Math.sin(WALL.turn);
    const pointZ = WALL.z - along * Math.sin(WALL.turn) + out * Math.cos(WALL.turn);
    addBoulder(heap, [pointX, height, pointZ], [wide, tall, deep], detail, 200 + index * 7, { colour: DARK_STONE, kind: KIND.rock, moss: 0.66 }, WALL.turn + index * 0.4);
  });
}

// The great rounded blocks at the mouth of the low cave, up to five metres high:
// [x, height, z, half its width, height and depth].
export function addBackBlocks(heap, quality) {
  const detail = countFor(quality, 18, 11, 6);
  const rows = [
    [13.6, 1.6, 20.6, 2.3, 3.2, 2.2], [17.4, 2, 18, 2.4, 3.6, 2.4], [13, 5, 21.4, 2.2, 1.7, 2], [0.8, 1.6, 21, 2, 3, 2.2], [0.4, 5, 21.6, 2.3, 1.7, 2.2], [7, 5.8, 21.6, 4.2, 1.2, 2.2], [20.6, 1.4, 14.6, 2, 2.6, 2.2],
  ];
  rows.forEach(([pointX, height, pointZ, wide, tall, deep], index) => {
    const lit = 1 + ((index * 0.37) % 0.34);
    const colour = STONE.map((part, place) => { return (part + (FILM[place] - part) * (0.3 + ((index * 0.61) % 0.5))) * lit; });
    // Their fronts face the pond, each a little askew.
    const turn = 0.045 * (pointX - 7) + 0.5 * (((index * 0.41) % 1) - 0.5);
    addBoulder(heap, [pointX, height, pointZ], [wide, tall, deep], detail, 430 + index * 9, { colour, kind: KIND.rock, moss: 0.4 + ((index * 0.29) % 0.24) }, turn, 0.72);
  });
}

// Rocks that break ruled lines at the edges of the land: the lip the channel runs
// over, the drop beside the lawn.
export function addEdgeRocks(heap, quality) {
  const detail = countFor(quality, 14, 9, 5);
  const rows = [
    // Along the lip, high at both banks and just awash between them.
    [39.6, 0.6, -51.6, 2.6, 2.6, 2.6], [41, -1.6, -48.8, 2.2, 1.5, 1.7], [41.4, -1.75, -46.2, 2.2, 1.5, 1.5], [41.4, -1.7, -43.6, 2.2, 1.5, 1.6], [40.6, 0.2, -40.6, 2.6, 3, 2.4],
    // The steep bank between the lawn and the channel.
    [16.4, 1.2, -41.6, 1.6, 2.7, 2], [19.6, 1.4, -44.6, 2.2, 2.8, 1.8], [24, 1.4, -47.6, 2.4, 2.9, 1.6], [28.8, 1.2, -49, 2.6, 2.7, 1.6], [33.6, 1.4, -50, 2.4, 3, 1.7],
    [26.6, 1.6, -34.6, 1.8, 3.6, 2.4], [29.6, 1.8, -37, 2.4, 3.8, 1.8], [34.4, 2, -39.4, 2.6, 4.4, 1.8],
  ];
  rows.forEach(([pointX, height, pointZ, wide, tall, deep], index) => {
    addBoulder(heap, [pointX, height, pointZ], [wide, tall, deep], detail, 610 + index * 11, { colour: DARK_STONE, kind: KIND.rock, moss: 0.72 }, -0.2 + 0.16 * (index % 3), 0.6);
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
    [18.4, 0.6, 17.6, 2.4, 2.8, 2.2, STONE, 0.7], [23.6, 0.8, 10.4, 2.6, 3.2, 2.8, STONE, 0.7], [26.6, 0.4, -1.5, 1.6, 1.3, 2.4, STONE, 0.8], [27, 0.3, -9, 1.7, 1.2, 2, STONE, 0.8],
    [-14.6, 1.2, 9.4, 2.6, 2.2, 2.4, STONE, 0.9], [-24.6, 2, -2.5, 2.8, 2.6, 2.4, STONE, 0.9], [-23.2, 2.2, -14.6, 2.2, 1.9, 2.4, STONE, 0.95],
    // Dark earth behind the turf that hangs over the pond's left bank.
    [-9.4, 1.5, -15.8, 2.6, 1, 0.8, [78, 60, 42], 0.3],
    // Under and between the pillars, up to the bridge.
    [7.1, 2.4, -24.9, 2.4, 5.4, 2.2, STONE, 1], [6.9, 1.4, -23.4, 1.7, 3, 1.4, STONE, 1], [8.8, 1.6, -29.6, 2.6, 3.4, 2.2, STONE, 1], [12.8, 1.4, -30.2, 2.6, 2.9, 2.2, STONE, 1], [14.4, 0.6, -25.4, 1.7, 1.9, 2, STONE, 0.95],
    [27, 1, -21.4, 2.2, 3, 2.4, STONE, 0.8], [28.4, 1.4, -28.6, 2.4, 4.2, 2.4, STONE, 0.8],
    // Round the pool of the wall's fall.
    [-11.6, 1.8, -78.4, 1.6, 1.2, 1.4, DARK_STONE, 0.8], [-21.4, 1.8, -74.6, 1.2, 0.9, 1.3, DARK_STONE, 0.8],
  ];
  rows.forEach(([pointX, height, pointZ, wide, tall, deep, colour, moss], index) => {
    addBoulder(heap, [pointX, height, pointZ], [wide, tall, deep], Math.max(countFor(quality, 8, 8, 6), Math.round(detail * Math.min(1, 0.48 + wide * 0.14))), 300 + index * 5, { colour, kind: KIND.rock, moss }, index * 1.7);
  });
  const count = countFor(quality, 150, 70, 14);
  for (let stone = 0; stone < count; stone += 1) {
    const heapAt = Math.floor(stone / 5);
    const pointX = -48 + ((heapAt * 37.7) % 82) + (random() - 0.5) * 4;
    const pointZ = 14 - ((heapAt * 23.3) % 88) + (random() - 0.5) * 4;
    const height = heightAt(pointX, pointZ);
    const [, out] = onWall(pointX, pointZ);
    if (height < WATER - 0.4 || height > 8 || out < 1 || Math.hypot(pointX - FOUNTAIN.x, pointZ - FOUNTAIN.z) < 11 || Math.hypot(pointX - LAWN.x, pointZ - LAWN.z) < 6) {
      continue;
    }
    const size = 0.1 + random() * random() * 0.5;
    addBoulder(stones, [pointX, height + size * 0.15, pointZ], [size * 1.4, size * 0.8, size], 5, 700 + stone, { colour: STONE, kind: KIND.rock, moss: 0.4 * random(), shade: 0.8 + 0.4 * random() }, random() * 6);
  }
}

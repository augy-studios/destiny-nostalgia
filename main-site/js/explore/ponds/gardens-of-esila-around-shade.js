// Explore: the sun and shade of the Gardens of Esila (see
// gardens-of-esila-around.js), worked out once. Everything solid is read from
// straight above into a map of heights, and that becomes one picture that says,
// for every place, how high one has to be there to stand in the light of the
// ring. The same maps say what an orb comes to rest on.

import { FIELD, SUN_WAY } from "./gardens-of-esila-around-plan.js";

const WIDE = FIELD.right - FIELD.left;
const DEEP = FIELD.near - FIELD.far;
// What a place without anything counts as.
export const NOTHING = -60;

// A number as the 16 bits a graphics chip calls a half float.
const floatCell = new Float32Array(1);
const wordCell = new Uint32Array(floatCell.buffer);
function toHalf(value) {
  floatCell[0] = value;
  const word = wordCell[0];
  const sign = (word >>> 16) & 0x8000;
  const power = ((word >>> 23) & 0xff) - 112;
  if (power <= 0) {
    return sign;
  }
  return sign | (power << 10) | ((word >>> 13) & 0x3ff);
}

// Makes the shade. `size` is how many dots the maps have each way.
export function makeShade(THREE, size) {
  const cellWide = WIDE / size;
  const cellDeep = DEEP / size;
  // Everything that throws a shadow; what holds an orb up; what it may also pass
  // under, from its top and its underside; and the crowns of the trees.
  const maps = {};
  for (const name of ["tops", "rests", "decks", "crowns"]) {
    maps[name] = new Float32Array(size * size).fill(NOTHING);
  }

  // Writes one body's triangles into a map of heights.
  function read(target, positions, indices) {
    for (let index = 0; index < indices.length; index += 3) {
      const first = indices[index] * 3;
      const second = indices[index + 1] * 3;
      const third = indices[index + 2] * 3;
      const columnA = (positions[first] - FIELD.left) / cellWide - 0.5;
      const rowA = (positions[first + 2] - FIELD.far) / cellDeep - 0.5;
      const columnB = (positions[second] - FIELD.left) / cellWide - 0.5;
      const rowB = (positions[second + 2] - FIELD.far) / cellDeep - 0.5;
      const columnC = (positions[third] - FIELD.left) / cellWide - 0.5;
      const rowC = (positions[third + 2] - FIELD.far) / cellDeep - 0.5;
      const span = (rowB - rowC) * (columnA - columnC) + (columnC - columnB) * (rowA - rowC);
      if (Math.abs(span) < 0.0001) {
        continue;
      }
      const fromRow = Math.max(0, Math.ceil(Math.min(rowA, rowB, rowC)));
      const toRow = Math.min(size - 1, Math.floor(Math.max(rowA, rowB, rowC)));
      const fromColumn = Math.max(0, Math.ceil(Math.min(columnA, columnB, columnC)));
      const toColumn = Math.min(size - 1, Math.floor(Math.max(columnA, columnB, columnC)));
      for (let row = fromRow; row <= toRow; row += 1) {
        for (let column = fromColumn; column <= toColumn; column += 1) {
          const shareA = ((rowB - rowC) * (column - columnC) + (columnC - columnB) * (row - rowC)) / span;
          const shareB = ((rowC - rowA) * (column - columnC) + (columnA - columnC) * (row - rowC)) / span;
          const shareC = 1 - shareA - shareB;
          if (shareA < -0.001 || shareB < -0.001 || shareC < -0.001) {
            continue;
          }
          const height = shareA * positions[first + 1] + shareB * positions[second + 1] + shareC * positions[third + 1];
          const place = row * size + column;
          if (height > target[place]) {
            target[place] = height;
          }
        }
      }
    }
  }

  // Lets the heights throw their shadow away from the ring, which stands at +x
  // and -z: row by row from the far side to the near one.
  function cast(heights) {
    const shadow = new Float32Array(size * size).fill(NOTHING);
    const stepColumn = ((SUN_WAY[0] / -SUN_WAY[2]) * cellDeep) / cellWide;
    const drop = (SUN_WAY[1] / -SUN_WAY[2]) * cellDeep;
    for (let row = 1; row < size; row += 1) {
      for (let column = 0; column < size; column += 1) {
        const from = column + stepColumn;
        const low = Math.floor(from);
        const share = from - low;
        if (low >= size - 1) {
          continue;
        }
        const place = (row - 1) * size + low;
        const near = Math.max(heights[place], shadow[place]);
        const next = Math.max(heights[place + 1], shadow[place + 1]);
        shadow[row * size + column] = near * (1 - share) + next * share - drop;
      }
    }
    return shadow;
  }

  // The mean height round every place, for how open to the sky it is.
  function blur(heights, reach) {
    let source = heights;
    for (const step of [1, size]) {
      const target = new Float32Array(size * size);
      for (let line = 0; line < size; line += 1) {
        let start = line;
        if (step === 1) {
          start = line * size;
        }
        let total = 0;
        for (let place = -reach; place < size; place += 1) {
          if (place + reach < size) {
            total += Math.max(-4, source[start + (place + reach) * step]);
          }
          if (place - reach - 1 >= 0) {
            total -= Math.max(-4, source[start + (place - reach - 1) * step]);
          }
          if (place >= 0) {
            target[start + place * step] = total / (Math.min(size - 1, place + reach) - Math.max(0, place - reach) + 1);
          }
        }
      }
      source = target;
    }
    return source;
  }

  return {
    // Something solid. `use`: "floor" holds an orb up, "deck" lets it pass under
    // as well, "shadow" only throws a shadow.
    addSolid(body, use) {
      read(maps.tops, body[0], body[1]);
      if (use === "floor") {
        read(maps.rests, body[0], body[1]);
      }
      if (use === "deck") {
        read(maps.decks, body[0], body[1]);
      }
    },
    // A clump of leaves: a flat round heap.
    addCrown(pointX, top, pointZ, radius) {
      const middleColumn = (pointX - FIELD.left) / cellWide;
      const middleRow = (pointZ - FIELD.far) / cellDeep;
      const reachColumn = radius / cellWide;
      const reachRow = radius / cellDeep;
      for (let row = Math.max(0, Math.floor(middleRow - reachRow)); row <= Math.min(size - 1, middleRow + reachRow); row += 1) {
        for (let column = Math.max(0, Math.floor(middleColumn - reachColumn)); column <= Math.min(size - 1, middleColumn + reachColumn); column += 1) {
          const away = Math.hypot((column - middleColumn) / reachColumn, (row - middleRow) / reachRow);
          if (away < 1) {
            const place = row * size + column;
            maps.crowns[place] = Math.max(maps.crowns[place], top - radius * 0.3 * away * away);
          }
        }
      }
    },
    // The top of what holds an orb up at a place ("rests" or "decks"), or -60.
    topAt(pointX, pointZ, name) {
      const column = Math.floor((pointX - FIELD.left) / cellWide);
      const row = Math.floor((pointZ - FIELD.far) / cellDeep);
      if (column < 0 || row < 0 || column >= size || row >= size) {
        return NOTHING;
      }
      return maps[name][row * size + column];
    },
    // Paints the picture. Red: below this height the ring is hidden by something
    // solid. Green: by leaves. Blue: how high the things round about are.
    finish() {
      const solid = cast(maps.tops);
      const leafy = cast(maps.crowns);
      const around = blur(maps.tops, Math.max(2, Math.round(3.2 / cellWide)));
      const words = new Uint16Array(size * size * 4);
      for (let place = 0; place < size * size; place += 1) {
        words[place * 4] = toHalf(solid[place]);
        words[place * 4 + 1] = toHalf(leafy[place]);
        words[place * 4 + 2] = toHalf(around[place]);
        words[place * 4 + 3] = toHalf(1);
      }
      const texture = new THREE.CanvasTexture({ data: words, width: size, height: size });
      texture.isDataTexture = true;
      texture.type = THREE.HalfFloatType;
      texture.generateMipmaps = false;
      texture.flipY = false;
      texture.minFilter = THREE.LinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.needsUpdate = true;
      maps.tops = null;
      maps.crowns = null;
      return texture;
    },
  };
}

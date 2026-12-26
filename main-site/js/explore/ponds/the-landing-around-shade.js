// Explore: the sun and shade of the Landing (see the-landing-around.js), worked
// out once. Everything solid is read from straight above into a map of heights.
// From that comes one small picture that says, for every place on the map, how
// high one has to be there to stand in the sun. One look at it lights the
// ground, the walls and the leaves alike, and nothing has to be drawn twice.

import { SUN_WAY } from "./the-landing-around-plan.js";

// The part of the world it covers: its least x and z, and its size (metres).
export const SHADE_BOX = { left: -114, far: -138, wide: 174, deep: 306 };
// So deep a place without anything counts.
const NOTHING = -60;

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

// Makes the shade. `size` is how many dots the picture has each way.
export function makeShade(THREE, size) {
  const tops = new Float32Array(size * size).fill(NOTHING);
  const rests = new Float32Array(size * size).fill(NOTHING);
  const decks = new Float32Array(size * size).fill(NOTHING);
  const crowns = new Float32Array(size * size).fill(NOTHING);
  const cellWide = SHADE_BOX.wide / size;
  const cellDeep = SHADE_BOX.deep / size;

  // Writes one body's triangles into a map of heights.
  function read(target, positions, indices) {
    for (let index = 0; index < indices.length; index += 3) {
      const first = indices[index] * 3;
      const second = indices[index + 1] * 3;
      const third = indices[index + 2] * 3;
      const columnA = (positions[first] - SHADE_BOX.left) / cellWide - 0.5;
      const rowA = (positions[first + 2] - SHADE_BOX.far) / cellDeep - 0.5;
      const columnB = (positions[second] - SHADE_BOX.left) / cellWide - 0.5;
      const rowB = (positions[second + 2] - SHADE_BOX.far) / cellDeep - 0.5;
      const columnC = (positions[third] - SHADE_BOX.left) / cellWide - 0.5;
      const rowC = (positions[third + 2] - SHADE_BOX.far) / cellDeep - 0.5;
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

  // Lets the heights throw their shadow away from the sun. The sun stands at -x
  // and +z, so columns go from left to right and rows from near to far.
  function cast(heights) {
    const shadow = new Float32Array(size * size).fill(NOTHING);
    const flat = Math.hypot(SUN_WAY[0], SUN_WAY[2]);
    const stepRow = (-SUN_WAY[2] / SUN_WAY[0]) * (cellWide / cellDeep);
    const drop = (cellWide / (-SUN_WAY[0] / flat)) * (SUN_WAY[1] / flat);
    for (let column = 1; column < size; column += 1) {
      for (let row = 0; row < size; row += 1) {
        const from = row + stepRow;
        const low = Math.floor(from);
        const share = from - low;
        let height = NOTHING;
        if (low >= 0 && low < size - 1) {
          const place = low * size + column - 1;
          const near = Math.max(heights[place], shadow[place]);
          const next = Math.max(heights[place + size], shadow[place + size]);
          height = near * (1 - share) + next * share - drop;
        }
        shadow[row * size + column] = height;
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
            const count = Math.min(size - 1, place + reach) - Math.max(0, place - reach) + 1;
            target[start + place * step] = total / count;
          }
        }
      }
      source = target;
    }
    return source;
  }

  return {
    // Solid things that throw a shadow, as corners and faces.
    addSolid(positions, indices) {
      read(tops, positions, indices);
    },
    // What an orb rests on; a deck is one that it may also pass under.
    addFloor(positions, indices, isDeck) {
      if (isDeck) {
        read(decks, positions, indices);
      } else {
        read(rests, positions, indices);
      }
    },
    // The crown of a tree: a flat round heap of leaves.
    addCrown(pointX, top, pointZ, radius) {
      const middleColumn = (pointX - SHADE_BOX.left) / cellWide;
      const middleRow = (pointZ - SHADE_BOX.far) / cellDeep;
      const reachColumn = radius / cellWide;
      const reachRow = radius / cellDeep;
      for (let row = Math.max(0, Math.floor(middleRow - reachRow)); row <= Math.min(size - 1, middleRow + reachRow); row += 1) {
        for (let column = Math.max(0, Math.floor(middleColumn - reachColumn)); column <= Math.min(size - 1, middleColumn + reachColumn); column += 1) {
          const away = Math.hypot((column - middleColumn) / reachColumn, (row - middleRow) / reachRow);
          if (away < 1) {
            const place = row * size + column;
            crowns[place] = Math.max(crowns[place], top - radius * 0.4 * away * away);
          }
        }
      }
    },
    // The top of the solid things an orb rests on, or of the decks, or -60 where
    // there is none.
    restAt(pointX, pointZ, isDeck = false) {
      const column = Math.floor((pointX - SHADE_BOX.left) / cellWide);
      const row = Math.floor((pointZ - SHADE_BOX.far) / cellDeep);
      if (column < 0 || row < 0 || column >= size || row >= size) {
        return NOTHING;
      }
      if (isDeck) {
        return decks[row * size + column];
      }
      return rests[row * size + column];
    },
    // Paints the picture. Red: below this height the sun is hidden by something
    // solid. Green: by leaves. Blue: how high the things round about are.
    finish() {
      const solid = cast(tops);
      const leafy = cast(crowns);
      const round = blur(tops, Math.round(4.5 / cellWide));
      const words = new Uint16Array(size * size * 4);
      for (let place = 0; place < size * size; place += 1) {
        words[place * 4] = toHalf(solid[place]);
        words[place * 4 + 1] = toHalf(leafy[place]);
        words[place * 4 + 2] = toHalf(round[place]);
        words[place * 4 + 3] = toHalf(tops[place]);
      }
      const picture = new THREE.CanvasTexture({ data: words, width: size, height: size });
      picture.isDataTexture = true;
      picture.type = THREE.HalfFloatType;
      picture.flipY = false;
      picture.generateMipmaps = false;
      picture.minFilter = THREE.LinearFilter;
      picture.needsUpdate = true;
      return picture;
    },
  };
}

// Explore: the sun and shade of the Forgotten Shore (see
// forgotten-shore-around.js), worked out once. Everything solid is read from
// straight above into a map of heights. From that comes one small picture that
// says how high one has to be at a place to stand in the sun, how high the things
// round it are, and how deep the bed lies under the water there.

import { SUN_WAY } from "./forgotten-shore-around-plan.js";

// The part of the world it covers: its least x and z, and its size (metres).
export const SHADE_BOX = { left: -230, far: -250, wide: 420, deep: 400 };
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
  const cellWide = SHADE_BOX.wide / size;
  const cellDeep = SHADE_BOX.deep / size;

  // Lets the heights throw their shadow away from the sun, which stands at -x and
  // +z: columns go from left to right.
  function cast() {
    const shadow = new Float32Array(size * size).fill(NOTHING);
    const flat = Math.hypot(SUN_WAY[0], SUN_WAY[2]);
    const stepRow = (-SUN_WAY[2] / SUN_WAY[0]) * (cellWide / cellDeep);
    const drop = (cellWide / (-SUN_WAY[0] / flat)) * (SUN_WAY[1] / flat);
    for (let column = 1; column < size; column += 1) {
      for (let row = 0; row < size; row += 1) {
        const from = row + stepRow;
        const low = Math.floor(from);
        const share = from - low;
        if (low < 0 || low >= size - 1) {
          continue;
        }
        const place = low * size + column - 1;
        const near = Math.max(tops[place], shadow[place]);
        const next = Math.max(tops[place + size], shadow[place + size]);
        shadow[row * size + column] = near * (1 - share) + next * share - drop;
      }
    }
    return shadow;
  }

  // The mean height round every place, for how open to the sky it is.
  function blur(reach) {
    let source = tops;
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
            total += Math.max(-1, source[start + (place + reach) * step]);
          }
          if (place - reach - 1 >= 0) {
            total -= Math.max(-1, source[start + (place - reach - 1) * step]);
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
    // Reads the triangles of a drawn body: corners and faces.
    read(positions, indices) {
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
            if (height > tops[place]) {
              tops[place] = height;
            }
          }
        }
      }
    },
    // Paints the picture. Red: below this height the sun is hidden. Green: how high
    // the things round about are. Blue: how high the land itself is.
    finish(landHeightAt) {
      const shadow = cast();
      const round = blur(Math.round(5 / cellWide));
      const words = new Uint16Array(size * size * 4);
      for (let row = 0; row < size; row += 1) {
        for (let column = 0; column < size; column += 1) {
          const place = row * size + column;
          words[place * 4] = toHalf(shadow[place]);
          words[place * 4 + 1] = toHalf(round[place]);
          words[place * 4 + 2] = toHalf(Math.max(-9, landHeightAt(SHADE_BOX.left + (column + 0.5) * cellWide, SHADE_BOX.far + (row + 0.5) * cellDeep)));
          words[place * 4 + 3] = toHalf(1);
        }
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

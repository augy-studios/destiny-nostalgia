// A small QR encoder, so the party join code can be scanned with no network
// and no third party script. Byte mode, error correction level M, smallest
// version that fits the URL, which for our short links is version 2 to 4.
//
// This is a standard QR implementation: Reed-Solomon over GF(256), the
// fixed function patterns, then the eight masks scored by the penalty rules
// in the spec. It is here rather than from a CDN because the lobby shows the
// QR even while the rest of the app is offline.
//
// Exports: encodeQr(text) returns the module grid, qrToSvg(text, options)
// returns an SVG string ready to set as innerHTML.

// Lookup tables for arithmetic in GF(256), the number system that
// Reed-Solomon error correction works in. GALOIS_FIELD_EXPONENTS[power] is 2 to that power,
// GALOIS_FIELD_LOGARITHMS is the reverse lookup. GALOIS_FIELD_EXPONENTS is doubled in length so that two
// logs can be added together without wrapping round first.
const GALOIS_FIELD_EXPONENTS = new Uint8Array(512);
const GALOIS_FIELD_LOGARITHMS = new Uint8Array(256);

// Fills the two tables above once, when the file is first loaded.
(function buildTables() {
  let value = 1;
  for (let power = 0; power < 255; power += 1) {
    GALOIS_FIELD_EXPONENTS[power] = value;
    GALOIS_FIELD_LOGARITHMS[value] = power;
    value <<= 1;
    if (value & 0x100) {
      value ^= 0x11d;
    }
  }
  for (let power = 255; power < 512; power += 1) {
    GALOIS_FIELD_EXPONENTS[power] = GALOIS_FIELD_EXPONENTS[power - 255];
  }
})();

// Multiplies two numbers in GF(256) using the log tables.
function galoisMultiply(left, right) {
  if (left === 0 || right === 0) {
    return 0;
  }
  return GALOIS_FIELD_EXPONENTS[GALOIS_FIELD_LOGARITHMS[left] + GALOIS_FIELD_LOGARITHMS[right]];
}

// Builds the Reed-Solomon generator polynomial of the given degree: the
// product of (x - 2^0)(x - 2^1)... up to the degree. Returns its coefficients.
function reedSolomonGenerator(degree) {
  let polynomial = [1];
  for (let step = 0; step < degree; step += 1) {
    const nextPolynomial = new Array(polynomial.length + 1).fill(0);
    for (let position = 0; position < polynomial.length; position += 1) {
      nextPolynomial[position] ^= polynomial[position];
      nextPolynomial[position + 1] ^= galoisMultiply(polynomial[position], GALOIS_FIELD_EXPONENTS[step]);
    }
    polynomial = nextPolynomial;
  }
  return polynomial;
}

// Works out the error correction codewords for one block of data bytes by
// polynomial long division against the generator polynomial.
function reedSolomonEncode(data, errorCorrectionCount) {
  const generator = reedSolomonGenerator(errorCorrectionCount);
  const result = new Array(errorCorrectionCount).fill(0);

  for (const byte of data) {
    const factor = byte ^ result[0];
    result.shift();
    result.push(0);
    for (let index = 0; index < errorCorrectionCount; index += 1) {
      result[index] ^= galoisMultiply(generator[index + 1], factor);
    }
  }
  return result;
}

// Per version, error correction level M: total codewords, EC codewords per
// block, block counts. Versions 1 to 9, which holds 182 bytes at level M and
// is far more than a pairing URL needs. The ceiling is 9 rather than a
// rounder number because byte mode switches from an 8 bit character count to
// a 16 bit one at version 10, and buildBitStream below writes the 8 bit one.
// Keys of each entry: total = all codewords, errorCorrectionCodewords = error correction codewords
// per block, groups = list of [number of blocks, data codewords per block].
const VERSIONS = {
  1: { total: 26, errorCorrectionCodewords: 10, groups: [[1, 16]] },
  2: { total: 44, errorCorrectionCodewords: 16, groups: [[1, 28]] },
  3: { total: 70, errorCorrectionCodewords: 26, groups: [[1, 44]] },
  4: { total: 100, errorCorrectionCodewords: 18, groups: [[2, 32]] },
  5: { total: 134, errorCorrectionCodewords: 24, groups: [[2, 43]] },
  6: { total: 172, errorCorrectionCodewords: 16, groups: [[4, 27]] },
  7: { total: 196, errorCorrectionCodewords: 18, groups: [[4, 31]] },
  8: { total: 242, errorCorrectionCodewords: 22, groups: [[2, 38], [2, 39]] },
  9: { total: 292, errorCorrectionCodewords: 22, groups: [[3, 36], [2, 37]] },
};

const MAX_VERSION = 9;

// Row and column positions of the alignment pattern centres for each version.
const ALIGNMENT_CENTRES = {
  1: [],
  2: [6, 18],
  3: [6, 22],
  4: [6, 26],
  5: [6, 30],
  6: [6, 34],
  7: [6, 22, 38],
  8: [6, 24, 42],
  9: [6, 26, 46],
  10: [6, 28, 50],
};

// Format information for level M and each mask, already BCH-encoded and
// XOR-masked, which is the whole table rather than re-deriving it.
const FORMAT_BITS = [
  0x5412, 0x5125, 0x5e7c, 0x5b4b, 0x45f9, 0x40ce, 0x4f97, 0x4aa0,
];

// Version information, BCH(18,6). Only versions 7 and up carry it, in two
// 6x3 blocks beside the lower-left and upper-right finders. Leaving it out
// does not just omit a decoration: those cells are reserved, so data bits
// land in them and the whole symbol stops decoding.
const VERSION_BITS = {
  7: 0x07c94,
  8: 0x085bc,
  9: 0x09a99,
};

// Adds up the data codewords (not error correction ones) a version holds.
function countDataCodewords(versionInfo) {
  return versionInfo.groups.reduce((sum, group) => {
    const blockCount = group[0];
    const blockSize = group[1];
    return sum + blockCount * blockSize;
  }, 0);
}

// Picks the smallest version whose data capacity fits the given number of
// bytes. Returns null when even the largest supported version is too small.
function chooseVersion(byteLength) {
  for (let version = 1; version <= MAX_VERSION; version += 1) {
    const versionInfo = VERSIONS[version];
    const dataCodewords = countDataCodewords(versionInfo);
    // Mode indicator plus the character count indicator: 4 bits then 8,
    // which is a byte and a half, so two whole codewords of overhead.
    const needed = byteLength + 2;
    if (dataCodewords >= needed) {
      return version;
    }
  }
  return null;
}

// Turns the text bytes into the data codewords for the symbol: mode
// indicator, character count, the bytes themselves, a terminator, then the
// alternating pad bytes the spec requires until the capacity is filled.
function buildBitStream(bytes, version) {
  const versionInfo = VERSIONS[version];
  const dataCodewords = countDataCodewords(versionInfo);
  const bits = [];

  // Appends the lowest "length" bits of a value, most significant first.
  const pushBits = (value, length) => {
    for (let bitPosition = length - 1; bitPosition >= 0; bitPosition -= 1) {
      bits.push((value >> bitPosition) & 1);
    }
  };

  pushBits(0b0100, 4); // byte mode
  // Byte mode's character count is 8 bits up to version 9 and 16 from
  // version 10, which is why chooseVersion stops at MAX_VERSION.
  pushBits(bytes.length, 8);
  for (const byte of bytes) {
    pushBits(byte, 8);
  }

  // Terminator, then pad to a byte boundary.
  const capacity = dataCodewords * 8;
  for (let terminatorBit = 0; terminatorBit < 4 && bits.length < capacity; terminatorBit += 1) {
    bits.push(0);
  }
  while (bits.length % 8 !== 0) {
    bits.push(0);
  }

  const codewords = [];
  for (let start = 0; start < bits.length; start += 8) {
    let byte = 0;
    for (let offset = 0; offset < 8; offset += 1) {
      byte = (byte << 1) | bits[start + offset];
    }
    codewords.push(byte);
  }

  // The two alternating pad codewords the spec names.
  const PAD_CODEWORDS = [0xec, 0x11];
  let padIndex = 0;
  while (codewords.length < dataCodewords) {
    codewords.push(PAD_CODEWORDS[padIndex % 2]);
    padIndex += 1;
  }

  return codewords;
}

// Splits the data codewords into blocks, adds error correction to each
// block, then weaves the blocks together in the order the spec requires:
// first the data codewords of every block in turn, then the error
// correction codewords of every block in turn.
function interleave(codewords, version) {
  const versionInfo = VERSIONS[version];
  const blocks = [];
  let offset = 0;

  for (const group of versionInfo.groups) {
    const blockCount = group[0];
    const blockSize = group[1];
    for (let blockNumber = 0; blockNumber < blockCount; blockNumber += 1) {
      const data = codewords.slice(offset, offset + blockSize);
      offset += blockSize;
      blocks.push({ data, errorCorrection: reedSolomonEncode(data, versionInfo.errorCorrectionCodewords) });
    }
  }

  const result = [];
  const longestBlockLength = Math.max(...blocks.map((block) => {
    return block.data.length;
  }));
  for (let index = 0; index < longestBlockLength; index += 1) {
    for (const block of blocks) {
      if (index < block.data.length) {
        result.push(block.data[index]);
      }
    }
  }
  for (let index = 0; index < versionInfo.errorCorrectionCodewords; index += 1) {
    for (const block of blocks) {
      result.push(block.errorCorrection[index]);
    }
  }
  return result;
}

// Creates the empty symbol for a version and draws everything that is not
// data: finder squares, timing lines, alignment squares, version areas and
// the reserved format areas. Returns the module grid, a matching grid that
// marks which cells are reserved (not available for data) and the size.
function createMatrix(version) {
  const size = version * 4 + 17;
  const modules = Array.from({ length: size }, () => {
    return new Array(size).fill(null);
  });
  const reserved = Array.from({ length: size }, () => {
    return new Array(size).fill(false);
  });

  // Sets one module to a fixed value and marks it as not available for data.
  const setFixed = (row, column, value) => {
    modules[row][column] = value;
    reserved[row][column] = true;
  };

  // Finder patterns and their separators.
  const placeFinder = (top, left) => {
    for (let rowOffset = -1; rowOffset <= 7; rowOffset += 1) {
      for (let colOffset = -1; colOffset <= 7; colOffset += 1) {
        const row = top + rowOffset;
        const column = left + colOffset;
        if (row < 0 || row >= size || column < 0 || column >= size) {
          continue;
        }
        const isOnRing = (rowOffset >= 0 && rowOffset <= 6 && (colOffset === 0 || colOffset === 6)) ||
          (colOffset >= 0 && colOffset <= 6 && (rowOffset === 0 || rowOffset === 6));
        const isInCore = rowOffset >= 2 && rowOffset <= 4 && colOffset >= 2 && colOffset <= 4;
        let moduleValue = 0;
        if (isOnRing || isInCore) {
          moduleValue = 1;
        }
        setFixed(row, column, moduleValue);
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  // Timing patterns: alternating dark and light along row 6 and column 6.
  for (let position = 8; position < size - 8; position += 1) {
    let timingValue = 0;
    if (position % 2 === 0) {
      timingValue = 1;
    }
    setFixed(6, position, timingValue);
    setFixed(position, 6, timingValue);
  }

  // Alignment patterns, skipping the three that would sit on a finder.
  const centres = ALIGNMENT_CENTRES[version];
  for (const row of centres) {
    for (const column of centres) {
      const isOnFinder =
        (row <= 8 && column <= 8) ||
        (row <= 8 && column >= size - 9) ||
        (row >= size - 9 && column <= 8);
      if (isOnFinder) {
        continue;
      }
      for (let rowOffset = -2; rowOffset <= 2; rowOffset += 1) {
        for (let colOffset = -2; colOffset <= 2; colOffset += 1) {
          const ring = Math.max(Math.abs(rowOffset), Math.abs(colOffset));
          let alignmentValue = 1;
          if (ring === 1) {
            alignmentValue = 0;
          }
          setFixed(row + rowOffset, column + colOffset, alignmentValue);
        }
      }
    }
  }

  // Version information areas, reserved here and filled in writeVersion.
  if (version >= 7) {
    for (let bitIndex = 0; bitIndex < 18; bitIndex += 1) {
      const row = Math.floor(bitIndex / 3);
      const column = bitIndex % 3;
      setFixed(size - 11 + column, row, 0);
      setFixed(row, size - 11 + column, 0);
    }
  }

  // The dark module, and the format information areas held back.
  setFixed(size - 8, 8, 1);
  for (let index = 0; index < 9; index += 1) {
    if (modules[8][index] === null) {
      modules[8][index] = 0;
      reserved[8][index] = true;
    }
    if (modules[index][8] === null) {
      modules[index][8] = 0;
      reserved[index][8] = true;
    }
  }
  for (let index = 0; index < 8; index += 1) {
    if (modules[8][size - 1 - index] === null) {
      modules[8][size - 1 - index] = 0;
      reserved[8][size - 1 - index] = true;
    }
    if (modules[size - 1 - index][8] === null) {
      modules[size - 1 - index][8] = 0;
      reserved[size - 1 - index][8] = true;
    }
  }

  return { modules, reserved, size };
}

// Writes the codeword bits into every free module, following the spec's
// zigzag: two columns at a time, from the right edge to the left, going up
// then down alternately. Changes the matrix in place.
function placeData(matrix, codewords) {
  const { modules, reserved, size } = matrix;
  const bits = [];
  for (const byte of codewords) {
    for (let bitPosition = 7; bitPosition >= 0; bitPosition -= 1) {
      bits.push((byte >> bitPosition) & 1);
    }
  }

  let bitIndex = 0;
  let isGoingUpward = true;

  for (let rightColumn = size - 1; rightColumn > 0; rightColumn -= 2) {
    // Column 6 is the vertical timing pattern and is not part of the zigzag.
    if (rightColumn === 6) {
      rightColumn = 5;
    }

    for (let step = 0; step < size; step += 1) {
      let row = step;
      if (isGoingUpward) {
        row = size - 1 - step;
      }
      for (const column of [rightColumn, rightColumn - 1]) {
        if (reserved[row][column]) {
          continue;
        }
        let bitValue = 0;
        if (bitIndex < bits.length) {
          bitValue = bits[bitIndex];
          bitIndex += 1;
        }
        modules[row][column] = bitValue;
      }
    }
    isGoingUpward = !isGoingUpward;
  }
}

// Says whether the given mask pattern flips the module at this row and
// column. The eight formulas are the ones listed in the QR spec.
function maskBit(mask, row, column) {
  switch (mask) {
    case 0: return (row + column) % 2 === 0;
    case 1: return row % 2 === 0;
    case 2: return column % 3 === 0;
    case 3: return (row + column) % 3 === 0;
    case 4: return (Math.floor(row / 2) + Math.floor(column / 3)) % 2 === 0;
    case 5: return ((row * column) % 2) + ((row * column) % 3) === 0;
    case 6: return (((row * column) % 2) + ((row * column) % 3)) % 2 === 0;
    default: return (((row + column) % 2) + ((row * column) % 3)) % 2 === 0;
  }
}

// Returns a copy of the module grid with one mask applied to the data
// modules. Reserved (function pattern) modules are left alone.
function applyMask(matrix, mask) {
  const { modules, reserved, size } = matrix;
  const maskedGrid = modules.map((row) => {
    return row.slice();
  });
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      if (reserved[row][column]) {
        continue;
      }
      if (maskBit(mask, row, column)) {
        maskedGrid[row][column] ^= 1;
      }
    }
  }
  return maskedGrid;
}

// Writes the 18 version information bits (versions 7 and up only) into the
// two reserved areas. Changes the grid in place.
function writeVersion(grid, size, version) {
  if (version < 7) {
    return;
  }
  const versionBits = VERSION_BITS[version];

  // Least significant bit first, down the three columns beside the
  // lower-left finder and mirrored beside the upper-right one.
  for (let bitIndex = 0; bitIndex < 18; bitIndex += 1) {
    const bit = (versionBits >> bitIndex) & 1;
    const row = Math.floor(bitIndex / 3);
    const column = bitIndex % 3;
    grid[size - 11 + column][row] = bit;
    grid[row][size - 11 + column] = bit;
  }
}

// Writes the 15 format information bits (error correction level and mask
// number) in both places the spec puts them. Changes the grid in place.
function writeFormat(grid, size, mask) {
  const formatBits = FORMAT_BITS[mask];
  // The format word is placed most significant bit first: index 0 below is
  // bit 14 of the word, not bit 0. Indexing it the other way round produces
  // a symbol that looks perfectly well formed and decodes to nothing.
  const bitAt = (index) => {
    return (formatBits >> (14 - index)) & 1;
  };

  for (let index = 0; index <= 5; index += 1) {
    grid[8][index] = bitAt(index);
  }
  grid[8][7] = bitAt(6);
  grid[8][8] = bitAt(7);
  grid[7][8] = bitAt(8);
  for (let index = 9; index <= 14; index += 1) {
    grid[14 - index][8] = bitAt(index);
  }

  for (let index = 0; index <= 7; index += 1) {
    grid[size - 1 - index][8] = bitAt(index);
  }
  for (let index = 8; index <= 14; index += 1) {
    grid[8][size - 15 + index] = bitAt(index);
  }

  grid[size - 8][8] = 1;
}

// Scores a masked grid with the four penalty rules from the spec. A lower
// score means a symbol that is easier for scanners to read, and the encoder
// keeps the mask with the lowest score.
function penalty(grid, size) {
  let score = 0;

  // Rule 1: runs of five or more of the same colour.
  const runScore = (line) => {
    let total = 0;
    let run = 1;
    for (let index = 1; index < line.length; index += 1) {
      if (line[index] === line[index - 1]) {
        run += 1;
      } else {
        if (run >= 5) {
          total += 3 + (run - 5);
        }
        run = 1;
      }
    }
    if (run >= 5) {
      total += 3 + (run - 5);
    }
    return total;
  };

  for (let row = 0; row < size; row += 1) {
    score += runScore(grid[row]);
  }
  for (let column = 0; column < size; column += 1) {
    score += runScore(grid.map((gridRow) => {
      return gridRow[column];
    }));
  }

  // Rule 2: 2x2 blocks of one colour.
  for (let row = 0; row < size - 1; row += 1) {
    for (let column = 0; column < size - 1; column += 1) {
      const moduleValue = grid[row][column];
      if (moduleValue === grid[row][column + 1] && moduleValue === grid[row + 1][column] && moduleValue === grid[row + 1][column + 1]) {
        score += 3;
      }
    }
  }

  // Rule 3: the finder-like 1011101 pattern with four light modules beside it.
  const PATTERN = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0];
  const REVERSED = [...PATTERN].reverse();
  const hasAt = (line, start, pattern) => {
    return pattern.every((expectedValue, offset) => {
      return line[start + offset] === expectedValue;
    });
  };

  const patternScore = (line) => {
    let total = 0;
    for (let start = 0; start + PATTERN.length <= line.length; start += 1) {
      if (hasAt(line, start, PATTERN) || hasAt(line, start, REVERSED)) {
        total += 40;
      }
    }
    return total;
  };

  for (let row = 0; row < size; row += 1) {
    score += patternScore(grid[row]);
  }
  for (let column = 0; column < size; column += 1) {
    score += patternScore(grid.map((gridRow) => {
      return gridRow[column];
    }));
  }

  // Rule 4: deviation from an even split of dark and light.
  let darkCount = 0;
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      darkCount += grid[row][column];
    }
  }
  const darkPercentage = (darkCount * 100) / (size * size);
  score += Math.floor(Math.abs(darkPercentage - 50) / 5) * 10;

  return score;
}

// Encodes text as a QR symbol. Returns { size, modules } where modules is a
// size x size array of 0/1, or null if the text is too long for the largest
// supported version (9) at level M.
export function encodeQr(text) {
  const bytes = new TextEncoder().encode(text);
  const version = chooseVersion(bytes.length);
  if (!version) {
    return null;
  }

  const codewords = interleave(buildBitStream(bytes, version), version);
  const matrix = createMatrix(version);
  placeData(matrix, codewords);

  // Try all eight masks and keep the one with the lowest penalty score
  // (the first one wins a tie).
  let best = null;
  for (let mask = 0; mask < 8; mask += 1) {
    const grid = applyMask(matrix, mask);
    writeFormat(grid, matrix.size, mask);
    writeVersion(grid, matrix.size, version);
    const score = penalty(grid, matrix.size);
    if (!best || score < best.score) {
      best = { score, grid };
    }
  }

  return { size: matrix.size, modules: best.grid };
}

// Turns text into an SVG QR code, with "quiet" modules of empty border
// around it. Returns an empty string if the text cannot be encoded.
// One path for every dark module, which keeps the SVG small enough to set
// as innerHTML without a second thought.
export function qrToSvg(text, { quiet = 4 } = {}) {
  const code = encodeQr(text);
  if (!code) {
    return "";
  }

  const span = code.size + quiet * 2;
  let path = "";

  for (let row = 0; row < code.size; row += 1) {
    for (let column = 0; column < code.size; column += 1) {
      if (code.modules[row][column]) {
        path += `M${column + quiet} ${row + quiet}h1v1h-1z`;
      }
    }
  }

  return `<svg viewBox="0 0 ${span} ${span}" shape-rendering="crispEdges" role="img" aria-label="Remote control QR code">
    <rect class="qr-bg" width="${span}" height="${span}" rx="1"/>
    <path class="qr-fg" d="${path}"/>
  </svg>`;
}

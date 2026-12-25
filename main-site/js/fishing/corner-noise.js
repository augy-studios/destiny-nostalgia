// Soft random noise for shaders (clouds, haze), the same on every graphics
// chip.
//
// The noise is a grid of squares with a random number at each corner, blended
// in between. Four squares share a corner and must agree on its number. Worked
// out in the shader, some phones round the sum a little differently for each of
// the four, and the sum makes a tiny difference huge: clouds were cut along the
// squares' edges. So the numbers are worked out here once, and each square
// reads its four corners from a small picture in one go, which is quicker too.

// The picture is this many squares each way, and repeats after that.
const GRID_SIZE = 256;
const HALF_GRID = GRID_SIZE / 2;

// The noise for a shader. It needs the uniform `cornerNumbers`, from
// makeCornerNumbers().
export const CORNER_NOISE_GLSL = [
  "uniform sampler2D cornerNumbers;",
  "float noise(vec2 point) {",
  "  vec2 cell = floor(point);",
  "  vec2 blend = point - cell;",
  "  blend = blend * blend * (3.0 - 2.0 * blend);",
  "  vec4 corners = texelFetch(cornerNumbers, ivec2(cell) & " + (GRID_SIZE - 1) + ", 0);",
  "  vec2 sides = mix(corners.xz, corners.yw, blend.x);",
  "  return mix(sides.x, sides.y, blend.y);",
  "}",
].join("\n");

// The part of a number behind the point, rounded as a graphics chip would.
function fractionOf(value) {
  return Math.fround(value - Math.floor(value));
}

// The random number of a corner, from 0 to 1.
function numberAt(column, row) {
  const round = Math.fround;
  let first = fractionOf(round(column * round(123.34)));
  let second = fractionOf(round(row * round(456.21)));
  const shift = round(45.32);
  const added = round(round(first * round(first + shift)) + round(second * round(second + shift)));
  first = round(first + added);
  second = round(second + added);
  return fractionOf(round(first * second));
}

// The number of a corner on the grid as a byte. The second half of the grid
// stands for the corners below nought.
function byteAt(column, row) {
  const wrappedColumn = (column + HALF_GRID) % GRID_SIZE - HALF_GRID;
  const wrappedRow = (row + HALF_GRID) % GRID_SIZE - HALF_GRID;
  return Math.round(numberAt(wrappedColumn, wrappedRow) * 255);
}

let gridBytes = null;

// The picture's bytes, made once: for every square its own corner, the one to
// the right, the one above and the one across.
function readGridBytes() {
  if (gridBytes !== null) {
    return gridBytes;
  }
  const corners = new Uint8Array(GRID_SIZE * GRID_SIZE);
  for (let row = 0; row < GRID_SIZE; row += 1) {
    for (let column = 0; column < GRID_SIZE; column += 1) {
      corners[row * GRID_SIZE + column] = byteAt(column, row);
    }
  }
  gridBytes = new Uint8Array(GRID_SIZE * GRID_SIZE * 4);
  for (let row = 0; row < GRID_SIZE; row += 1) {
    const above = ((row + 1) % GRID_SIZE) * GRID_SIZE;
    for (let column = 0; column < GRID_SIZE; column += 1) {
      const right = (column + 1) % GRID_SIZE;
      const place = (row * GRID_SIZE + column) * 4;
      gridBytes[place] = corners[row * GRID_SIZE + column];
      gridBytes[place + 1] = corners[row * GRID_SIZE + right];
      gridBytes[place + 2] = corners[above + column];
      gridBytes[place + 3] = corners[above + right];
    }
  }
  return gridBytes;
}

// Makes the picture for a shader's `cornerNumbers`. Whoever makes it disposes
// of it, with the material that uses it.
export function makeCornerNumbers(THREE) {
  // The site's trimmed three.js has no DataTexture. This is what one is: a
  // texture whose picture is plain bytes, sent as they are.
  const picture = new THREE.CanvasTexture({ data: readGridBytes(), width: GRID_SIZE, height: GRID_SIZE });
  picture.isDataTexture = true;
  picture.flipY = false;
  picture.generateMipmaps = false;
  picture.minFilter = THREE.LinearFilter;
  picture.needsUpdate = true;
  return picture;
}

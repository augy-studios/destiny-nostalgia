// Fishing: the painted canvases, the stones and the trees of the Bay of
// Drowned Wishes (see drowned-wishes.js), all drawn here in code. Each stone
// and tree is drawn on a sheet, as lists of points in the units of that
// drawing: across to the right, down from the top, and how far a point stands
// out toward the player. A "frame" says where the drawing stands in the world
// and how many metres one unit is.

import { fractalNoise, smoothStep } from "../scene-terrain.js";
import { joinGeometries, taperedTube } from "../scene-plants.js";
import { seededRandom } from "../fish-models.js";

/* ------------------------------------------------------------------ */
/* Canvases                                                             */
/* ------------------------------------------------------------------ */

const TABLE_SIZE = 256;

// Makes a noise that repeats: returns noise(across, down, cells, octaves),
// about 0 to 1, where across and down run from 0 to 1 over the canvas and
// `cells` is how many lumps fit along it.
function makeRepeatingNoise(seed) {
  const random = seededRandom(seed);
  const table = new Float32Array(TABLE_SIZE * TABLE_SIZE);
  for (let index = 0; index < table.length; index += 1) {
    table[index] = random();
  }
  // One lump's height, the same again after `cells` of them.
  function lump(column, row, cells, layer) {
    return table[(((row % cells) + layer * 37) % TABLE_SIZE) * TABLE_SIZE + (((column % cells) + layer * 71) % TABLE_SIZE)];
  }
  return function repeatingNoise(across, down, cells, octaves) {
    let total = 0;
    let weight = 0;
    let strength = 1;
    let count = cells;
    for (let layer = 0; layer < octaves; layer += 1) {
      const x = (across - Math.floor(across)) * count;
      const y = (down - Math.floor(down)) * count;
      const column = Math.floor(x);
      const row = Math.floor(y);
      const right = smoothStep(0, 1, x - column);
      const below = smoothStep(0, 1, y - row);
      const top = lump(column, row, count, layer) * (1 - right) + lump(column + 1, row, count, layer) * right;
      const bottom = lump(column, row + 1, count, layer) * (1 - right) + lump(column + 1, row + 1, count, layer) * right;
      total += (top * (1 - below) + bottom * below) * strength;
      weight += strength;
      strength *= 0.55;
      count *= 2;
    }
    return total / weight;
  };
}

// A new canvas and its pen.
function makeCanvas(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return { canvas, pen: canvas.getContext("2d") };
}

// Fills a canvas point by point: `paint(across, down)` gives [red, green,
// blue] from 0 to 255.
function paintPoints(pen, size, paint) {
  const image = pen.createImageData(size, size);
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const colour = paint(column / size, row / size);
      const index = (row * size + column) * 4;
      image.data[index] = colour[0];
      image.data[index + 1] = colour[1];
      image.data[index + 2] = colour[2];
      image.data[index + 3] = 255;
    }
  }
  pen.putImageData(image, 0, 0);
}

// Turns a canvas into a texture that repeats both ways.
function makeRepeatingTexture(THREE, canvas, isColour) {
  const texture = new THREE.CanvasTexture(canvas);
  if (isColour) {
    texture.colorSpace = THREE.SRGBColorSpace;
  }
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

// Weathered stone: coarse sharp grain, chips, pale lichen and thin splits.
export function paintRockTexture(THREE, size) {
  const { canvas, pen } = makeCanvas(size, size);
  const noise = makeRepeatingNoise(733);
  paintPoints(pen, size, function rockAt(across, down) {
    const broad = noise(across, down, 5, 3) - 0.5;
    const bend = broad * 0.09;
    const fine = noise(across + 0.3, down, 34, 4) - 0.5;
    // Chips: noise cut into steps, so each has a sharp edge.
    const chipped = noise(across + bend, down + 0.4 - bend, 13, 3) * 9;
    const chip = chipped - Math.floor(chipped);
    const edge = (1 - smoothStep(0, 0.12, chip)) * 0.16;
    const vein = Math.abs(noise(across + bend, down + 0.7, 6, 4) - 0.5);
    const split = (1 - smoothStep(0.003, 0.016, vein)) * smoothStep(0.44, 0.56, noise(across + 0.6, down, 4, 2));
    const lichen = smoothStep(0.54, 0.66, noise(across, down + 0.2, 11, 4));
    const light = (0.56 + broad * 0.7 + fine * 0.8 - edge + chip * 0.1) * (1 - 0.7 * split) + 0.16 * lichen;
    return [
      Math.max(20, Math.min(255, 26 + light * 268)),
      Math.max(14, Math.min(255, 18 + light * 238)),
      Math.max(14, Math.min(255, 18 + light * 222)),
    ];
  });
  return makeRepeatingTexture(THREE, canvas, true);
}

// Torn mud seen from above: thin plates lying one over another. Red is how
// light a point is (a warm low sun from the right catches the torn edges and
// leaves the other sides dark), green is its height, blue a slow stain.
export function paintMudTexture(THREE, size) {
  const { canvas, pen } = makeCanvas(size, size);
  const noise = makeRepeatingNoise(977);
  // The height of the mud, 0 to 1.
  function heightAt(across, down) {
    const bend = (noise(across, down, 5, 3) - 0.5) * 0.16;
    const layers = noise(across + bend, down - bend, 5, 3) * 8 + (noise(across, down, 30, 4) - 0.5) * 1.1;
    const step = Math.floor(layers);
    const along = layers - step;
    return (step + smoothStep(0, 0.1, along) - 0.75 * along) / 8 + (noise(across, down, 48, 3) - 0.5) * 0.05;
  }
  const heights = new Float32Array(size * size);
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      heights[row * size + column] = heightAt(column / size, row / size);
    }
  }
  const reach = Math.max(1, Math.round(size / 340));
  paintPoints(pen, size, function mudAt(across, down) {
    const column = Math.round(across * size);
    const row = Math.round(down * size);
    const here = heights[row * size + column];
    const right = heights[row * size + ((column + reach) % size)];
    const left = heights[row * size + ((column - reach + size) % size)];
    const below = heights[((row + reach) % size) * size + column];
    const above = heights[((row - reach + size) % size) * size + column];
    const slope = (left - right) * 5 + (above - below) * 2;
    const light = 0.42 + Math.max(-0.34, Math.min(0.26, slope * 0.8)) + (here - 0.5) * 0.35 + (noise(across, down, 40, 3) - 0.5) * 0.35;
    return [Math.max(8, Math.min(255, light * 255)), Math.max(0, Math.min(255, here * 255)), noise(across, down, 4, 4) * 255];
  });
  return makeRepeatingTexture(THREE, canvas, false);
}

// How many broken plates of mud fit across and down the slab picture.
const SLAB_COLUMNS = 10;
const SLAB_ROWS = 13;

// Makes the plates of the slab picture: for each, where its middle lies (in
// cells), how high it stands (0 to 1), how it tips across and down, and how
// much of the space round it it takes.
function makeSlabPlates(random) {
  const plates = [];
  for (let row = 0; row < SLAB_ROWS; row += 1) {
    for (let column = 0; column < SLAB_COLUMNS; column += 1) {
      // One in four has broken away and leaves a gap.
      let height = 0.42 + 0.4 * random();
      if (random() < 0.27) {
        height = 0.08 + 0.14 * random();
      }
      plates.push({ across: column + 0.1 + 0.8 * random(), down: row + 0.1 + 0.8 * random(), height, tipAcross: (random() - 0.5) * 0.3, tipDown: (random() - 0.35) * 0.4, reach: 0.72 + 0.62 * random() });
    }
  }
  return plates;
}

// Torn slabs of wet mud seen from above: flat, slightly tipped plates with
// ragged broken edges, each at its own height, and gaps between. Green is the
// height, red and blue how it slopes across and away.
export function paintSlabTexture(THREE, size) {
  const { canvas, pen } = makeCanvas(size, size);
  const noise = makeRepeatingNoise(853);
  const plates = makeSlabPlates(seededRandom(859));
  // The height at a point of the picture, 0 to 1.
  function heightAt(across, down) {
    // Bent by noise, so that the breaks are ragged and not straight.
    const bendAcross = (noise(across, down, 9, 2) - 0.5) * 1.5 + (noise(across + 0.2, down, 31, 3) - 0.5) * 0.6;
    const bendDown = (noise(across + 0.6, down + 0.3, 9, 2) - 0.5) * 1.5 + (noise(across, down + 0.7, 31, 3) - 0.5) * 0.6;
    const x = across * SLAB_COLUMNS + bendAcross;
    const y = down * SLAB_ROWS + bendDown;
    const column = Math.floor(x);
    const row = Math.floor(y);
    let nearest = 100;
    let second = 100;
    let height = 0;
    let beside = 0;
    for (let rowStep = -1; rowStep <= 1; rowStep += 1) {
      for (let columnStep = -1; columnStep <= 1; columnStep += 1) {
        const plateColumn = (column + columnStep + SLAB_COLUMNS) % SLAB_COLUMNS;
        const plateRow = (row + rowStep + SLAB_ROWS) % SLAB_ROWS;
        const plate = plates[plateRow * SLAB_COLUMNS + plateColumn];
        const awayAcross = x - (column + columnStep + plate.across - plateColumn);
        const awayDown = y - (row + rowStep + plate.down - plateRow);
        const distance = Math.hypot(awayAcross, awayDown) / plate.reach;
        const stands = plate.height + awayAcross * plate.tipAcross + awayDown * plate.tipDown;
        if (distance < nearest) {
          second = nearest;
          beside = height;
          nearest = distance;
          height = stands;
        } else if (distance < second) {
          second = distance;
          beside = stands;
        }
      }
    }
    // A broken edge is steep but not sheer. Each plate sags toward its edges,
    // under a skin of lumps.
    const share = 0.5 + 0.5 * smoothStep(0, 0.11, second - nearest);
    return height * share + beside * (1 - share) + 0.1 - 0.26 * nearest * nearest + (noise(across, down + 0.3, 14, 5) - 0.5) * 0.46;
  }
  const heights = new Float32Array(size * size);
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      heights[row * size + column] = Math.max(0, Math.min(1, heightAt(column / size, row / size)));
    }
  }
  paintPoints(pen, size, function slabAt(across, down) {
    const column = Math.round(across * size);
    const row = Math.round(down * size);
    const right = heights[row * size + ((column + 1) % size)];
    const left = heights[row * size + ((column - 1 + size) % size)];
    const below = heights[((row + 1) % size) * size + column];
    const above = heights[((row - 1 + size) % size) * size + column];
    const steep = (size / 512) * 420;
    return [
      Math.max(0, Math.min(255, 128 + (left - right) * steep)),
      heights[row * size + column] * 255,
      Math.max(0, Math.min(255, 128 + (above - below) * steep)),
    ];
  });
  const texture = makeRepeatingTexture(THREE, canvas, false);
  // Down the canvas is toward the player.
  texture.flipY = false;
  return texture;
}

// Bark: long wavy ridges running the way the wood grows (down the canvas),
// pale on their backs, with near-black grooves and a few knots.
export function paintBarkTexture(THREE, size) {
  const { canvas, pen } = makeCanvas(size, size);
  const noise = makeRepeatingNoise(619);
  paintPoints(pen, size, function barkAt(across, down) {
    const sway = (noise(across, down, 3, 3) - 0.5) * 0.35;
    const ridge = Math.abs(noise(across * 1 + sway, down * 0.25, 12, 2) - 0.5) * 2;
    const fibre = noise(across + sway * 1.1, down * 0.125, 64, 2) - 0.5;
    const knot = smoothStep(0.68, 0.8, noise(across, down, 7, 2));
    const light = (0.4 + 0.62 * smoothStep(0.0, 0.5, ridge) + fibre * 0.6) * (1 - knot * 0.6);
    return [Math.max(12, Math.min(255, 14 + light * 205)), Math.max(8, Math.min(255, 9 + light * 176)), Math.max(8, Math.min(255, 9 + light * 150))];
  });
  return makeRepeatingTexture(THREE, canvas, true);
}

// A hex colour made lighter or darker by `share`, as a css colour.
function shadedColour(hex, share) {
  const number = parseInt(hex.slice(1), 16);
  const parts = [];
  for (const shift of [16, 8, 0]) {
    parts.push(Math.min(255, Math.round(((number >> shift) & 255) * share)));
  }
  return "rgb(" + parts.join(",") + ")";
}

// A spray of small pointed leaves in stars on thin stalks, clear between.
export function paintLeafSpray(THREE, colours, seed, size) {
  const { canvas, pen } = makeCanvas(size, size);
  const random = seededRandom(seed);
  const unit = size / 256;
  for (let stalk = 0; stalk < 13; stalk += 1) {
    const startX = size * (0.36 + random() * 0.28);
    const startY = size * (0.62 + random() * 0.16);
    const heading = -Math.PI / 2 + (stalk / 12 - 0.5) * 3.5;
    const reach = size * (0.2 + random() * 0.24);
    pen.strokeStyle = "#4a3524";
    pen.lineWidth = 2.4 * unit;
    pen.beginPath();
    pen.moveTo(startX, startY);
    pen.lineTo(startX + Math.cos(heading) * reach, startY + Math.sin(heading) * reach);
    pen.stroke();
    for (let star = 0; star < 5; star += 1) {
      const along = 0.35 + star * 0.17;
      const x = startX + Math.cos(heading) * reach * along + (random() - 0.5) * 20 * unit;
      const y = startY + Math.sin(heading) * reach * along + (random() - 0.5) * 16 * unit;
      const colour = colours[Math.floor(random() * colours.length)];
      const share = 0.5 + 0.7 * (1 - y / size) + random() * 0.25;
      const turn = random() * 6.3;
      for (let leaf = 0; leaf < 6; leaf += 1) {
        const length = (13 + random() * 8) * unit;
        pen.save();
        pen.translate(x, y);
        pen.rotate(turn + leaf * 1.05 + random() * 0.4);
        pen.fillStyle = shadedColour(colour, share * (0.8 + random() * 0.4));
        pen.beginPath();
        pen.moveTo(0, 0);
        pen.quadraticCurveTo(length * 0.5, -length * 0.3, length, 0);
        pen.quadraticCurveTo(length * 0.5, length * 0.3, 0, 0);
        pen.fill();
        pen.restore();
      }
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/* ------------------------------------------------------------------ */
/* Light and splits on the boulders                                     */
/* ------------------------------------------------------------------ */

// Side of the sheet all the boulders are painted on (its own units).
const SHEET_SIZE = 1024;

// Draws a jagged line or shape through `points` (drawing units), each side
// broken into short pieces that wander by up to `rough`.
function traceJagged(pen, points, rough, random, isClosed) {
  let count = points.length - 1;
  if (isClosed) {
    count = points.length;
  }
  pen.beginPath();
  pen.moveTo(points[0][0], points[0][1]);
  for (let index = 0; index < count; index += 1) {
    const from = points[index];
    const to = points[(index + 1) % points.length];
    const pieces = Math.max(1, Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / 9));
    for (let piece = 1; piece < pieces; piece += 1) {
      const along = piece / pieces;
      pen.lineTo(from[0] + (to[0] - from[0]) * along + (random() - 0.5) * rough, from[1] + (to[1] - from[1]) * along + (random() - 0.5) * rough);
    }
    pen.lineTo(to[0], to[1]);
  }
}

// Paints one boulder's light: middle grey leaves the stone as it is, darker
// is shade (in the colour `paint.shade`), lighter is a sunlit edge.
// `stone.paint` lists the marks (see the
// drawings in drowned-wishes-parts.js).
function paintStoneLight(pen, stone, random) {
  const { sheet, paint } = stone;
  pen.save();
  pen.beginPath();
  pen.rect(sheet.left, sheet.top, sheet.width, sheet.height);
  pen.clip();
  pen.translate(sheet.left, sheet.top);
  pen.scale(sheet.scale, sheet.scale);
  pen.translate(-sheet.across, -sheet.down);
  const wide = sheet.width / sheet.scale;
  const tall = sheet.height / sheet.scale;
  // A few short streaks the way the stone splits.
  const slope = [Math.cos(paint.slant), Math.sin(paint.slant)];
  for (let streak = 0; streak < paint.streaks; streak += 1) {
    const x = sheet.across + random() * wide;
    const y = sheet.down + random() * tall;
    const length = 8 + random() * random() * 60;
    pen.strokeStyle = "rgba(38, 24, 40, " + (0.1 + random() * 0.26) + ")";
    if (random() < 0.45) {
      pen.strokeStyle = "rgba(255, 236, 214, " + (0.06 + random() * 0.2) + ")";
    }
    pen.lineWidth = 0.7 + random() * random() * 3;
    traceJagged(pen, [[x, y], [x + slope[0] * length, y + slope[1] * length]], 5, random, false);
    pen.stroke();
  }
  // Pits and chips of all sizes, each with its lower right lip in the sun.
  for (let pit = 0; pit < paint.streaks * 5; pit += 1) {
    const x = sheet.across + random() * wide;
    const y = sheet.down + random() * tall;
    const reach = 0.7 + random() * random() * random() * 7;
    const turn = random() * 3;
    pen.fillStyle = "rgba(255, 234, 212, " + (0.1 + random() * 0.22) + ")";
    pen.beginPath();
    pen.ellipse(x + reach * 0.5, y + reach * 0.4, reach, reach * 0.7, turn, 0, Math.PI * 2);
    pen.fill();
    pen.fillStyle = "rgba(34, 20, 34, " + (0.14 + random() * 0.34) + ")";
    pen.beginPath();
    pen.ellipse(x, y, reach, reach * (0.45 + random() * 0.4), turn, 0, Math.PI * 2);
    pen.fill();
  }
  // Shapes: [darkness 0 to 1, or below 0 for light; how ragged; points].
  for (const shape of paint.shapes) {
    pen.fillStyle = "rgba(" + paint.shade + ", " + shape[0] + ")";
    if (shape[0] < 0) {
      pen.fillStyle = "rgba(255, 228, 200, " + -shape[0] + ")";
    }
    traceJagged(pen, shape[2], shape[1], random, true);
    pen.fill();
  }
  // Splits: [width, points], dark with a sunlit lip on the right.
  for (const split of paint.splits) {
    const lip = [];
    for (const point of split[1]) {
      lip.push([point[0] + split[0] * 1.1, point[1] - split[0] * 0.5]);
    }
    pen.strokeStyle = "rgba(255, 226, 198, 0.26)";
    pen.lineWidth = split[0] * 0.6;
    traceJagged(pen, lip, 3, random, false);
    pen.stroke();
    // Deep in places and shut in others.
    for (let part = 1; part < split[1].length; part += 1) {
      pen.strokeStyle = "rgba(14, 8, 26, " + (0.35 + random() * 0.55) + ")";
      pen.lineWidth = split[0] * (0.35 + random() * 0.95);
      traceJagged(pen, [split[1][part - 1], split[1][part]], 5, random, false);
      pen.stroke();
    }
  }
  // The shadow of leaves: [across, down, reach, how many] of dark spots.
  for (const dapple of paint.dapples) {
    for (let spot = 0; spot < dapple[3]; spot += 1) {
      const heading = random() * 6.3;
      const reach = Math.sqrt(random()) * dapple[2];
      pen.fillStyle = "rgba(40, 24, 48, " + (0.3 + random() * 0.4) + ")";
      pen.beginPath();
      pen.ellipse(dapple[0] + Math.cos(heading) * reach, dapple[1] + Math.sin(heading) * reach * 0.9, 2.5 + random() * 7, 1.5 + random() * 4, random() * 3, 0, Math.PI * 2);
      pen.fill();
    }
  }
  pen.restore();
}

// The sheet with every boulder's light on it. `size` is its real side.
export function paintStoneSheet(THREE, stones, size) {
  const { canvas, pen } = makeCanvas(size, size);
  pen.scale(size / SHEET_SIZE, size / SHEET_SIZE);
  pen.fillStyle = "#808080";
  pen.fillRect(0, 0, SHEET_SIZE, SHEET_SIZE);
  const random = seededRandom(417);
  for (const stone of stones) {
    paintStoneLight(pen, stone, random);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.flipY = false;
  texture.anisotropy = 4;
  return texture;
}

/* ------------------------------------------------------------------ */
/* Frames                                                               */
/* ------------------------------------------------------------------ */

// Where the player's eye is (metres): over x 0.
const EYE_HEIGHT = 1.7;
const EYE_Z = 0.2;

// Turns a drawn point [across, down, out] into metres in the world. `frame` is
// { x, y, z, across, down, size }: the drawn point (across, down) stands at
// (x, y, z), and a unit is `size` metres. A point that stands out from the
// sheet slides along the line from the player's eye, so the drawing keeps its
// outline when it is seen from there.
export function placeInFrame(THREE, frame, point) {
  let out = 0;
  if (point.length > 2) {
    out = point[2];
  }
  const z = frame.z + out * frame.size;
  const share = (z - EYE_Z) / (frame.z - EYE_Z);
  return new THREE.Vector3((frame.x + (point[0] - frame.across) * frame.size) * share, EYE_HEIGHT + (frame.y + (frame.down - point[1]) * frame.size - EYE_HEIGHT) * share, z);
}

// The other way round: which drawn point, [across, down], a place in the world
// is on.
function findInFrame(frame, place) {
  const share = (place.z - EYE_Z) / (frame.z - EYE_Z);
  return [frame.across + (place.x / share - frame.x) / frame.size, frame.down - (EYE_HEIGHT + (place.y - EYE_HEIGHT) / share - frame.y) / frame.size];
}

/* ------------------------------------------------------------------ */
/* Stones                                                               */
/* ------------------------------------------------------------------ */

// A stone's drawing is { points, faces, rim, back, sheet, paint }: its corners,
// the faces between them, which corners make its outline, the point behind it
// where the back closes, where its light is painted on the sheet
// { left, top, width, height, scale, across, down }, and that light (see
// paintStoneLight).

// The big boulder on the left: a hump under the tree, a ledge with grass on
// it, two slabs overlapping like tiles with a black hollow between, a small
// jagged knob in the hollow, and a long slope down to the right. Its left side
// drops sheer and then falls back, so the whole stone leans out over the mist.
export const LEFT_BOULDER = {
  points: [
    [286, 1200], [122, 868, 60], [27, 732], [128, 650], [258, 672], [330, 742], [386, 702], [472, 734], [560, 800], [650, 900], [765, 992], [960, 1200],
    [112, 792, 170], [262, 852, 215], [205, 715, 80], [316, 868, 110], [446, 790, 235], [502, 868, 280], [600, 968, 235], [745, 1065, 200],
    [840, 1200, 170], [500, 1200, 290], [330, 1200, 210], [196, 968, 185], [335, 985, 250], [392, 905, 170], [28, 796, 20], [594, 884, 150], [170, 990, 90],
  ],
  faces: [
    [2, 3, 14], [3, 4, 14], [2, 14, 12], [14, 13, 12], [14, 4, 13], [4, 5, 15], [4, 15, 13], [5, 6, 15], [6, 16, 15], [6, 7, 16], [7, 8, 27], [7, 27, 16], [16, 27, 17],
    [8, 9, 27], [27, 9, 18], [27, 18, 17], [9, 10, 18], [10, 19, 18], [10, 11, 19], [11, 20, 19], [13, 15, 25], [15, 16, 25], [16, 17, 25], [12, 13, 23], [13, 24, 23],
    [13, 25, 24], [25, 17, 24], [17, 18, 24], [18, 21, 24], [18, 19, 21], [19, 20, 21], [23, 24, 22], [24, 21, 22], [26, 2, 12], [1, 26, 12], [1, 12, 23], [1, 23, 28], [28, 23, 22], [28, 22, 0],
  ],
  rim: [0, 28, 1, 26, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
  back: [420, 1050, -260],
  sheet: { left: 0, top: 0, width: 1000, height: 512, scale: 0.9, across: -110, down: 636 },
  paint: {
    slant: 0.72, sunLean: 0.34, shade: "8, 7, 22",
    streaks: 170,
    shapes: [
      // The hump's shaded left side, and the shadow its trunk throws.
      [0.9, 6, [[14, 740], [60, 690], [118, 650], [148, 670], [178, 696], [186, 716], [180, 738], [204, 742], [212, 764], [196, 790], [112, 794], [14, 810]]],
      [0.75, 4, [[196, 704], [240, 706], [300, 724], [330, 744], [296, 740], [250, 726], [222, 722]]],
      // The lower slab's left face and everything under it, lost in shade.
      [0.92, 6, [[96, 786], [118, 790], [146, 812], [198, 852], [234, 886], [270, 912], [300, 902], [330, 914], [368, 900], [404, 908], [452, 902], [490, 884], [486, 932], [512, 956], [524, 982], [560, 1006], [600, 1040], [600, 1210], [90, 1210], [90, 860]]],
      // The upper slab's front, down to the ledge it throws shade on.
      [0.96, 4, [[384, 700], [430, 722], [468, 742], [498, 794], [524, 830], [560, 858], [598, 890], [540, 856], [498, 828], [446, 789], [410, 798], [384, 818], [362, 842], [326, 846], [296, 846], [272, 822], [268, 786], [290, 772], [346, 738]]],
      // The hollow under the lower slab's edge.
      [0.97, 4, [[384, 814], [408, 799], [440, 791], [462, 806], [482, 836], [500, 874], [490, 892], [448, 900], [404, 906], [366, 898], [336, 886], [306, 884], [298, 862], [326, 846], [362, 840]]],
      // Lit scraps: the knob's broken top, its chips, and torn ledges.
      [-0.42, 3, [[404, 858], [418, 842], [432, 845], [446, 849], [440, 858], [450, 868], [430, 862], [416, 868]]],
      [-0.26, 3, [[396, 872], [408, 868], [414, 880], [402, 888], [388, 884]]],
      [-0.4, 4, [[372, 892], [396, 888], [420, 892], [446, 886], [474, 880], [458, 896], [420, 902], [390, 902]]],
      [-0.42, 4, [[302, 896], [330, 886], [352, 884], [366, 898], [352, 922], [340, 916], [322, 920], [312, 906]]],
      [-0.3, 3, [[234, 900], [246, 908], [250, 936], [241, 930]]],
      [-0.34, 4, [[462, 976], [488, 984], [506, 996], [480, 996]]],
      [-0.3, 3, [[448, 950], [466, 942], [470, 950], [454, 960]]],
      // The slabs' sunny edges.
      [-0.3, 4, [[388, 702], [440, 718], [476, 738], [520, 774], [560, 812], [600, 866], [648, 904], [604, 888], [560, 852], [522, 818], [500, 786], [470, 744], [430, 722]]],
      [-0.3, 4, [[440, 790], [466, 792], [512, 824], [590, 884], [556, 870], [506, 838], [474, 814]]],
      [-0.24, 5, [[132, 652], [198, 660], [258, 676], [316, 720], [280, 712], [226, 692], [180, 688], [150, 668]]],
      [-0.24, 5, [[120, 791], [180, 789], [262, 800], [274, 832], [262, 862], [198, 840], [150, 810]]],
    ],
    splits: [
      // Where the upper slab lies on the lower one, and cracks down both.
      [5.5, [[498, 828], [530, 850], [560, 868], [598, 892], [640, 916], [676, 950], [700, 990]]],
      [4.2, [[520, 880], [534, 916], [528, 948], [556, 980], [590, 1000], [604, 1040]]],
      [3.4, [[560, 806], [574, 838], [600, 858]]], [3, [[626, 960], [648, 990], [690, 1016], [704, 1050]]],
      [3, [[150, 672], [196, 684], [226, 706]]], [3, [[150, 808], [186, 822], [222, 856], [262, 872]]], [2.4, [[214, 790], [230, 820], [262, 834]]],
    ],
    dapples: [[230, 826, 50, 34], [160, 690, 34, 10]],
  },
};

// The boulder right of the middle: a steep dark face to the left, a sharp
// upright edge, and a sunny slope of long slabs running down to the right.
export const MIDDLE_BOULDER = {
  points: [
    [1500, 1115], [1474, 1008], [1487, 938], [1512, 893], [1548, 868], [1640, 890], [1696, 936], [1736, 990], [1786, 1060], [1818, 1115],
    [1574, 903, 80], [1550, 992, 122], [1582, 1115, 150], [1642, 930, 70], [1684, 1000, 105], [1706, 1115, 120], [1518, 1000, 70],
  ],
  faces: [
    [2, 3, 16], [3, 10, 16], [3, 4, 10], [4, 5, 10], [5, 13, 10], [5, 6, 13], [6, 14, 13], [6, 7, 14], [7, 8, 14], [8, 15, 14], [8, 9, 15],
    [10, 13, 11], [13, 14, 11], [14, 15, 12], [14, 12, 11], [10, 11, 16], [11, 12, 16], [16, 12, 0], [16, 0, 1], [16, 1, 2],
  ],
  rim: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  back: [1640, 1040, -130],
  sheet: { left: 0, top: 520, width: 520, height: 400, scale: 1.42, across: 1465, down: 855 },
  paint: {
    slant: 0.98, sunLean: 0.12, shade: "34, 15, 26",
    streaks: 120,
    shapes: [
      [0.62, 4, [[1470, 920], [1512, 888], [1546, 866], [1576, 890], [1562, 914], [1572, 936], [1554, 962], [1562, 986], [1550, 1004], [1576, 1022], [1570, 1050], [1590, 1072], [1592, 1120], [1470, 1120]]],
      // Under the long slab that lies over the others.
      [0.72, 3, [[1636, 926], [1650, 940], [1662, 968], [1690, 1006], [1712, 1044], [1734, 1090], [1722, 1112], [1704, 1070], [1676, 1022], [1650, 984]]],
      [0.42, 5, [[1584, 1004], [1622, 1010], [1664, 1034], [1700, 1086], [1706, 1120], [1590, 1120]]],
      [-0.3, 3, [[1640, 924], [1662, 940], [1700, 992], [1738, 1052], [1752, 1096], [1738, 1086], [1700, 1016], [1664, 962]]],
      [-0.22, 4, [[1572, 902], [1630, 908], [1634, 922], [1580, 918]]],
    ],
    splits: [
      [3.6, [[1638, 918], [1650, 944], [1668, 958], [1676, 990], [1700, 1012], [1708, 1050], [1734, 1086]]],
      [2.6, [[1590, 940], [1606, 946], [1614, 972], [1636, 982], [1640, 1004]]], [2.2, [[1706, 964], [1716, 990], [1738, 1004]]],
    ],
    dapples: [[1730, 1020, 34, 46], [1762, 1072, 30, 34], [1700, 980, 22, 16]],
  },
};

// The dark boulder at the right edge, wide at the top and leaning out over
// its own narrow foot in one smooth curve.
export const RIGHT_BOULDER = {
  points: [
    [2500, 1048], [2440, 984], [2366, 902], [2319, 822], [2322, 786], [2356, 746], [2450, 756], [2540, 762], [2650, 770], [2748, 900], [2880, 1095],
    [2420, 800, 100], [2500, 910, 140], [2590, 1095, 110], [2636, 896, 120], [2742, 1095, 90],
    [2335, 763], [2335, 862], [2402, 942], [2474, 1021], [2440, 1097],
  ],
  faces: [
    [4, 16, 11], [16, 5, 11], [5, 6, 11], [3, 4, 11], [2, 17, 11], [17, 3, 11], [2, 11, 12], [1, 18, 12], [18, 2, 12], [0, 19, 12], [19, 1, 12], [20, 0, 13], [0, 12, 13], [6, 7, 11], [7, 14, 11], [11, 14, 12],
    [7, 8, 14], [8, 9, 14], [9, 10, 15], [9, 15, 14], [14, 15, 13], [14, 13, 12],
  ],
  rim: [20, 0, 19, 1, 18, 2, 17, 3, 4, 16, 5, 6, 7, 8, 9, 10],
  back: [2560, 920, -160],
  sheet: { left: 530, top: 520, width: 300, height: 240, scale: 0.5, across: 2296, down: 735 },
  paint: {
    slant: 1.1, sunLean: 0, shade: "18, 12, 14", streaks: 70, shapes: [[-0.4, 3, [[2336, 758], [2370, 748], [2440, 757], [2420, 764], [2360, 766]]], [0.86, 6, [[2310, 790], [2400, 772], [2560, 776], [2890, 800], [2890, 1100], [2440, 1100], [2310, 860]]]],
    splits: [], dapples: [],
  },
};

// The bare pyramid beside the middle boulder.
export const PYRAMID_ROCK = {
  points: [[1795, 1115], [1822, 1046], [1857, 975], [1905, 1016], [1998, 1115], [1876, 1115, 100], [1866, 1044, 48], [1844, 1004, 8], [1870, 989, 10], [1944, 1050, 24], [1812, 1078, 30]],
  faces: [[1, 7, 6], [7, 2, 6], [0, 10, 6], [10, 1, 6], [0, 6, 5], [2, 8, 6], [8, 3, 6], [3, 9, 6], [9, 4, 6], [6, 4, 5]],
  rim: [0, 10, 1, 7, 2, 8, 3, 9, 4],
  back: [1880, 1080, -90],
  sheet: { left: 530, top: 770, width: 300, height: 220, scale: 1.4, across: 1786, down: 965 },
  paint: {
    slant: 0.9, sunLean: 0, shade: "34, 15, 26", streaks: 26,
    shapes: [[0.55, 4, [[1790, 1120], [1832, 1030], [1857, 972], [1868, 1004], [1861, 1034], [1876, 1066], [1870, 1090], [1884, 1120]]], [-0.22, 3, [[1858, 978], [1904, 1014], [1950, 1066], [1936, 1062], [1890, 1016]]]],
    splits: [[2, [[1872, 1006], [1904, 1050], [1936, 1110]]], [1.6, [[1900, 1024], [1938, 1068], [1966, 1106]]]], dapples: [],
  },
};

// The low pale boulder at the foot of the big one.
export const PALE_ROCK = {
  points: [[660, 1120], [676, 1040], [752, 1000], [860, 982], [922, 1012], [988, 1120], [806, 1042, 90], [856, 1120, 140], [722, 1120, 90]],
  faces: [[1, 2, 6], [2, 3, 6], [3, 4, 6], [4, 5, 6], [5, 7, 6], [6, 7, 8], [1, 6, 8], [0, 1, 8]],
  rim: [0, 1, 2, 3, 4, 5],
  back: [820, 1080, -100],
  sheet: { left: 836, top: 520, width: 188, height: 100, scale: 0.55, across: 650, down: 970 },
  paint: {
    slant: 1.2, sunLean: 0.3, shade: "24, 12, 36", streaks: 60, shapes: [[0.4, 4, [[815, 1030], [840, 1050], [850, 1120], [806, 1120], [822, 1070]]]],
    splits: [[3, [[840, 1020], [822, 1060], [812, 1116]]], [2, [[740, 1010], [716, 1060], [724, 1110]]]], dapples: [],
  },
};

// Every stone with light painted on the sheet.
export const DRAWN_STONES = [LEFT_BOULDER, MIDDLE_BOULDER, RIGHT_BOULDER, PYRAMID_ROCK, PALE_ROCK];

// Gives each corner of a geometry a normal between that of its own face and
// the shared one, so edges show but nothing looks cut from glass, leaning to
// the sun by `sunLean` where the painted shade does the darkening. `known` maps
// a place to every point that lies on it.
function softenEdges(geometry, known, sunLean) {
  geometry.computeVertexNormals();
  const normal = geometry.getAttribute("normal");
  const own = normal.array.slice();
  for (const points of known.values()) {
    let x = 0;
    let y = 0;
    let z = 0;
    for (const point of points) {
      x += own[point * 3];
      y += own[point * 3 + 1];
      z += own[point * 3 + 2];
    }
    const length = Math.hypot(x, y, z) + 0.0001;
    for (const point of points) {
      const mixed = [own[point * 3] * 0.62 + (x / length) * 0.38 + sunLean, own[point * 3 + 1] * 0.62 + (y / length) * 0.38 + sunLean * 0.5, own[point * 3 + 2] * 0.62 + (z / length) * 0.38];
      const size = Math.hypot(mixed[0], mixed[1], mixed[2]) + 0.0001;
      normal.setXYZ(point, mixed[0] / size, mixed[1] / size, mixed[2] / size);
    }
  }
}

// Builds a stone from its drawing. Every drawn face is cut into `detail` by
// `detail` pieces, which rough noise then pushes in and out by up to `rough`
// metres. The colours carry the stains and the damp foot, the uv the place on
// the painted sheet. `seed` makes each stone its own. The geometry is in world
// metres.
export function makeDrawnStone(THREE, stone, frame, detail, rough, seed) {
  const corners = [];
  for (const point of stone.points) {
    corners.push(placeInFrame(THREE, frame, point));
  }
  const faces = stone.faces.slice();
  corners.push(placeInFrame(THREE, frame, stone.back));
  for (let index = 0; index < stone.rim.length; index += 1) {
    faces.push([stone.rim[index], stone.rim[(index + 1) % stone.rim.length], corners.length - 1]);
  }
  const middle = new THREE.Vector3();
  for (const index of stone.rim) {
    middle.addScaledVector(corners[index], 1 / stone.rim.length);
  }
  const positions = [];
  const indices = [];
  const known = new Map();
  // Adds a point and returns its number. Points in one place are listed
  // together, so the faces stay joined.
  function addPoint(place) {
    const key = Math.round(place.x * 500) + "," + Math.round(place.y * 500) + "," + Math.round(place.z * 500);
    if (!known.has(key)) {
      known.set(key, []);
    }
    const number = positions.length / 3;
    known.get(key).push(number);
    positions.push(place.x, place.y, place.z);
    return number;
  }
  const acrossSide = new THREE.Vector3();
  const downSide = new THREE.Vector3();
  const outward = new THREE.Vector3();
  const place = new THREE.Vector3();
  for (const face of faces) {
    const first = corners[face[0]];
    let second = corners[face[1]];
    let third = corners[face[2]];
    // Wound so that the drawn faces look at the player and the back away.
    const isBack = face[2] === corners.length - 1;
    outward.crossVectors(acrossSide.subVectors(second, first), downSide.subVectors(third, first));
    const isTurnedAway = outward.dot(place.set(0, EYE_HEIGHT, EYE_Z).sub(first)) < 0;
    if (isTurnedAway !== isBack) {
      second = corners[face[2]];
      third = corners[face[1]];
    }
    acrossSide.subVectors(second, first);
    downSide.subVectors(third, first);
    let steps = detail;
    if (isBack) {
      steps = Math.max(1, Math.round(detail / 4));
    }
    const rows = [];
    for (let row = 0; row <= steps; row += 1) {
      const numbers = [];
      for (let column = 0; column <= steps - row; column += 1) {
        place.copy(first).addScaledVector(acrossSide, column / steps).addScaledVector(downSide, row / steps);
        numbers.push(addPoint(place));
      }
      rows.push(numbers);
    }
    for (let row = 0; row < steps; row += 1) {
      for (let column = 0; column < steps - row; column += 1) {
        indices.push(rows[row][column], rows[row][column + 1], rows[row + 1][column]);
        if (column < steps - row - 1) {
          indices.push(rows[row][column + 1], rows[row + 1][column + 1], rows[row + 1][column]);
        }
      }
    }
  }
  const colours = new Float32Array(positions.length);
  const sheetPlaces = new Float32Array((positions.length / 3) * 2);
  for (let index = 0; index < positions.length; index += 3) {
    place.set(positions[index], positions[index + 1], positions[index + 2]);
    const drawn = findInFrame(frame, place);
    const { sheet } = stone;
    sheetPlaces[(index / 3) * 2] = (sheet.left + Math.max(1, Math.min(sheet.width - 1, (drawn[0] - sheet.across) * sheet.scale))) / SHEET_SIZE;
    sheetPlaces[(index / 3) * 2 + 1] = (sheet.top + Math.max(1, Math.min(sheet.height - 1, (drawn[1] - sheet.down) * sheet.scale))) / SHEET_SIZE;
    const slant = place.x + place.z * 0.6;
    const broad = fractalNoise(slant * 0.45 + 40, place.y * 0.5 + place.z * 0.3 + 40, seed, 3) - 0.5;
    const grain = fractalNoise(slant * 2.2 + 90, place.y * 2.4 + place.z * 1.1 + 90, seed + 5, 4) - 0.5;
    outward.subVectors(place, middle).normalize();
    const push = (broad * 1.3 + grain * 1.5) * rough;
    positions[index] += outward.x * push;
    positions[index + 1] += outward.y * push * 0.6;
    positions[index + 2] += outward.z * push;
    const stain = fractalNoise(slant * 1.5 + 11, place.y * 0.3 + 11, seed + 13, 3);
    const foot = smoothStep(-0.2, 1.3, place.y);
    const light = (0.78 + 0.5 * stain) * (0.6 + 0.4 * foot);
    colours[index] = light * (1 + 0.1 * broad);
    colours[index + 1] = light;
    colours[index + 2] = light * (1 - 0.16 * broad);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(sheetPlaces, 2));
  geometry.setIndex(indices);
  softenEdges(geometry, known, stone.paint.sunLean);
  return geometry;
}

// A torn slab of mud, about 1 metre across and lying flat: a ragged plate,
// high at one side and ragged at its rim, with dark undersides.
export function makeMudShard(THREE, random) {
  const count = 7;
  const top = [];
  const foot = [];
  const phase = random() * 6.3;
  for (let point = 0; point < count; point += 1) {
    const angle = ((point + (random() - 0.5) * 0.7) / count) * Math.PI * 2;
    const reach = 0.5 * (0.42 + 0.85 * random());
    const x = Math.cos(angle) * reach;
    const z = Math.sin(angle) * reach * 0.62;
    const lift = 0.3 + 0.42 * Math.cos(angle - phase) + random() * 0.55;
    top.push([x, Math.max(0.02, lift), z]);
    foot.push([x * 1.7, -0.6, z * 1.9]);
  }
  const centre = [(random() - 0.5) * 0.2, 0.5 + random() * 0.35, (random() - 0.5) * 0.14];
  const positions = [];
  const colours = [];
  // Adds a triangle all of one shade.
  function addTriangle(first, second, third, shade) {
    positions.push(...first, ...second, ...third);
    colours.push(shade, shade, shade, shade, shade, shade, shade, shade, shade);
  }
  for (let point = 0; point < count; point += 1) {
    const next = (point + 1) % count;
    addTriangle(centre, top[next], top[point], 0.95 + random() * 0.2);
    addTriangle(top[point], top[next], foot[next], 0.56);
    addTriangle(top[point], foot[next], foot[point], 0.46);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
  geometry.computeVertexNormals();
  return geometry;
}

/* ------------------------------------------------------------------ */
/* Trees                                                                */
/* ------------------------------------------------------------------ */

// Each tree's wood is a list of limbs { path, from, to, strands }: the drawn
// points it runs through, how thick it is at each end (drawing units) and how
// many thinner strands are wound about it. `moss` adds [across, down, reach]
// where it is green. Its leaves are pads [across, down, out, half width, half
// height, root across, root down, tint]: a clump, the place on a limb its twigs
// start from, and which of LEAF_TINTS it has.
const LEAF_TINTS = [[1.12, 0.86, 0.58], [0.92, 0.95, 0.66], [0.62, 0.76, 0.5], [0.42, 0.44, 0.38], [0.84, 1.02, 0.56], [1.3, 0.8, 0.5], [0.98, 0.78, 0.52]];

// The tree on the big boulder: two legs that cross over an open arch.
export const LEFT_TREE = {
  moss: [[322, 612, 42], [338, 646, 30], [366, 700, 26], [372, 726, 18]],
  limbs: [
    { path: [[352, 742, 24], [340, 698, 25], [322, 650, 25], [292, 606, 22], [246, 572, 16], [204, 538, 12], [172, 498, 5], [118, 450, 0], [66, 402, 0], [22, 352, 0], [-50, 306, 0], [-110, 290, 0], [-170, 300, 0]], from: 29, to: 5, strands: 3 },
    { path: [[104, 680, -26], [128, 634, -30], [166, 600, -30], [208, 578, -22], [244, 552, -8], [252, 522, 0], [246, 502, 0]], from: 34, to: 24, strands: 3 },
    { path: [[196, 540, 20], [212, 480, 30], [222, 445, 32], [250, 432, 30], [275, 455, 25], [310, 462, 20], [328, 440, 15], [300, 412, 10], [268, 408, 10], [262, 385, 5]], from: 17, to: 6, strands: 1 },
    { path: [[185, 505, 0], [250, 490, 0], [310, 478, 5], [360, 458, 0], [420, 462, 0], [470, 452, 0], [500, 440, 0]], from: 13, to: 2, strands: 1 },
    { path: [[165, 500, 0], [182, 440, -10], [172, 395, -15], [125, 382, -10], [90, 400, 0]], from: 13, to: 5, strands: 1 },
    { path: [[310, 462, 10], [345, 430, 0], [372, 398, -5], [410, 385, 0], [440, 370, 0]], from: 9, to: 3, strands: 0 },
    { path: [[190, 555, -5], [120, 545, 10], [50, 548, 20], [0, 525, 25], [-60, 512, 25]], from: 14, to: 5, strands: 1 },
    { path: [[165, 525, 10], [110, 520, 20], [60, 490, 25], [25, 465, 25], [40, 440, 20]], from: 12, to: 4, strands: 1 },
    { path: [[150, 480, 0], [118, 440, -20], [150, 420, -25], [175, 405, -20], [150, 372, -10]], from: 10, to: 4, strands: 0 },
    // The thin branch that reaches out over the drop on the left, and its fork.
    { path: [[116, 796, 165], [98, 762, 150], [58, 740, 130], [10, 734, 110], [-40, 716, 90], [-78, 690, 80]], from: 8, to: 2, strands: 0 },
    { path: [[84, 772, 145], [48, 756, 130], [4, 752, 115], [-52, 748, 100]], from: 5, to: 1.6, strands: 0 },
  ],
  pads: [
    // Far left, cut by the frame, and the dark clump behind.
    [-112, 316, 0, 46, 22, -120, 340, 1], [-34, 312, 0, 30, 17, -40, 350, 0], [14, 318, 0, 26, 19, 20, 370, 2], [56, 352, -14, 42, 21, 60, 400, 3],
    // The big puffy one left of the gap.
    [116, 324, 0, 36, 24, 118, 385, 0], [164, 330, 6, 38, 29, 160, 385, 0], [206, 344, 10, 29, 27, 190, 395, 4], [138, 362, 16, 40, 14, 150, 400, 2],
    // The one right of the gap, reddest at its top right.
    [304, 340, 0, 29, 29, 266, 388, 4], [340, 328, 6, 38, 29, 330, 410, 0], [386, 332, 10, 32, 26, 372, 398, 5], [346, 368, 18, 42, 15, 310, 408, 2],
    // The small gold ones stepping down to the tip.
    [434, 360, 4, 28, 20, 410, 388, 4], [470, 378, 6, 24, 17, 440, 390, 4], [500, 392, 0, 15, 13, 470, 404, 5], [446, 386, 12, 26, 8, 440, 396, 2],
    // Hanging below.
    [322, 488, 20, 38, 20, 310, 470, 4], [366, 474, 22, 36, 20, 350, 462, 1], [338, 508, 24, 38, 13, 310, 478, 2], [62, 484, 30, 44, 17, 60, 500, 3], [98, 502, 30, 30, 11, 80, 510, 2],
    // On the thin branch over the drop.
    [-104, 664, 80, 32, 9, -60, 704, 0], [-46, 652, 86, 26, 8, -30, 718, 1], [-70, 676, 80, 24, 6, -52, 708, 2], [-86, 742, 95, 18, 6, -52, 748, 2],
  ],
  // The long pale twigs under the crown, bare to the tip.
  whips: [
    [[340, 476], [384, 470], [424, 456], [448, 436], [472, 400]], [[384, 472], [404, 482], [440, 472], [476, 452], [496, 424], [502, 402]], [[400, 480], [464, 463], [496, 458], [532, 445]],
    [[432, 436], [460, 434], [480, 422], [532, 416]], [[304, 460], [340, 428], [384, 408], [424, 376]], [[320, 460], [360, 420], [400, 412], [436, 392]], [[352, 464], [376, 432], [416, 406], [444, 384]],
    [[280, 556], [304, 520], [320, 484], [352, 452]], [[276, 536], [296, 500], [332, 472]], [[290, 548], [326, 512], [362, 490], [388, 466]], [[366, 460], [408, 440], [436, 414], [466, 398]],
    [[52, 436], [80, 412], [112, 380], [138, 356]], [[60, 428], [88, 392], [96, 350]], [[72, 424], [120, 392], [168, 378], [196, 354]], [[20, 448], [52, 412], [68, 376]], [[250, 392], [262, 372], [290, 360], [312, 340]],
    [[230, 490], [240, 462], [252, 450]], [[410, 462], [446, 448], [470, 428], [492, 396]], [[330, 470], [372, 452], [412, 424], [438, 404], [470, 392]], [[186, 440], [170, 410], [178, 380], [204, 360]],
    [[40, 738], [26, 716], [12, 690]], [[26, 735], [30, 712], [44, 694]], [[-20, 724], [-44, 700], [-58, 676]], [[-10, 750], [-40, 762], [-66, 760]],
  ],
  bareTwigs: [
    [120, 400, 80, 370], [60, 500, 0, 490], [100, 545, 40, 575], [370, 400, 430, 432], [250, 490, 286, 536], [360, 458, 420, 398], [180, 430, 230, 392], [130, 440, 88, 392], [70, 400, 110, 372],
    [440, 456, 500, 372], [392, 460, 496, 424], [350, 434, 404, 392],
  ],
};

// The tree on the middle boulder: a tight curl at the root, then streaming
// away to the left.
export const MIDDLE_TREE = {
  moss: [[1562, 866, 16], [1590, 880, 14]],
  limbs: [
    { path: [[1580, 905, 40], [1598, 870, 40], [1600, 838, 30], [1580, 815, 20], [1552, 811, 10], [1538, 824, 10], [1552, 850, 25], [1580, 880, 40]], from: 17, to: 13, strands: 2 },
    { path: [[1578, 890, 45], [1562, 860, 40], [1530, 842, 25], [1490, 828, 10], [1440, 835, 0], [1395, 855, 0], [1350, 838, 0], [1300, 826, 0], [1250, 820, 0]], from: 20, to: 4, strands: 3 },
    { path: [[1500, 832, 10], [1465, 800, 5], [1432, 772, 0], [1410, 735, 0], [1402, 700, 0]], from: 10, to: 3, strands: 1 },
    { path: [[1480, 830, 0], [1430, 806, 15], [1380, 800, 20], [1330, 806, 20]], from: 8, to: 3, strands: 0 },
    { path: [[1530, 832, 0], [1520, 800, -10], [1490, 780, -10], [1470, 755, -5]], from: 8, to: 3, strands: 0 },
    { path: [[1540, 830, 0], [1542, 795, 0], [1530, 778, 0], [1505, 775, 0]], from: 5, to: 2, strands: 0 },
    { path: [[1510, 955, 60], [1492, 930, 60], [1465, 926, 60], [1440, 935, 60]], from: 6, to: 2, strands: 0 },
  ],
  pads: [
    [1362, 676, 0, 24, 9, 1402, 706, 0], [1412, 680, 0, 32, 12, 1402, 706, 0], [1420, 704, 0, 24, 14, 1408, 725, 1],
    [1468, 728, 0, 28, 16, 1470, 768, 0], [1500, 744, 0, 28, 16, 1470, 768, 0], [1440, 754, 10, 38, 15, 1440, 780, 1], [1496, 770, 6, 34, 10, 1500, 790, 2],
    [1386, 768, 10, 42, 13, 1420, 800, 0], [1336, 772, 0, 26, 11, 1370, 802, 0], [1420, 782, 14, 40, 10, 1430, 800, 1], [1362, 798, 20, 46, 13, 1400, 826, 2],
    [1294, 804, 0, 40, 14, 1350, 830, 4], [1266, 798, 0, 24, 9, 1300, 822, 4], [1458, 798, 15, 44, 13, 1470, 822, 2], [1312, 822, 6, 34, 9, 1330, 834, 2],
    [1440, 922, 60, 22, 11, 1465, 928, 3], [1472, 918, 60, 22, 10, 1470, 930, 3],
  ],
  bareTwigs: [
    [1300, 826, 1222, 818], [1310, 826, 1240, 836], [1350, 838, 1262, 840], [1330, 830, 1236, 806], [1395, 850, 1330, 852], [1440, 835, 1370, 825], [1480, 935, 1462, 1000], [1492, 940, 1476, 995], [1470, 930, 1450, 975],
    [1500, 830, 1450, 850], [1400, 720, 1345, 672], [1470, 826, 1420, 846], [1400, 850, 1352, 822], [1530, 836, 1492, 800],
  ],
};

// The tree on the dark boulder: lying along its top, with a second trunk
// standing up behind.
export const RIGHT_TREE = {
  moss: [],
  limbs: [
    { path: [[2588, 860, 10], [2618, 784, 16], [2598, 728, 28], [2530, 704, 25], [2470, 712, 20], [2420, 726, 20], [2370, 748, 25], [2310, 748, 20], [2260, 752, 10], [2200, 770, 0], [2130, 786, 0]], from: 32, to: 5, strands: 3 },
    // Roots that writhe over the rock and down its face.
    { path: [[2436, 716, 50], [2456, 714, 60], [2470, 732, 75], [2472, 760, 90], [2482, 800, 105]], from: 12, to: 5, strands: 2 },
    { path: [[2404, 728, 40], [2386, 742, 60], [2396, 760, 75], [2424, 762, 80], [2436, 780, 95]], from: 9, to: 4, strands: 1 },
    { path: [[2540, 706, 40], [2510, 730, 60], [2500, 762, 85], [2516, 790, 100]], from: 13, to: 6, strands: 1 },
    { path: [[2480, 780, 60], [2460, 745, 50], [2430, 712, 30], [2380, 698, 15], [2330, 690, 10], [2290, 665, 5]], from: 13, to: 4, strands: 1 },
    { path: [[2552, 706, 0], [2537, 690, 0], [2502, 664, 0], [2507, 620, 0], [2476, 576, 0]], from: 10, to: 3, strands: 1 },
    { path: [[2390, 735, 20], [2330, 728, 10], [2270, 715, 0], [2210, 690, 0], [2160, 690, 0]], from: 11, to: 3, strands: 0 },
    { path: [[2410, 768, 40], [2330, 779, 20], [2251, 790, 10], [2205, 795, 5], [2150, 808, 0], [2080, 826, 0]], from: 8, to: 2, strands: 0 },
    { path: [[2330, 728, 0], [2290, 690, 0], [2270, 650, 0], [2230, 620, 0]], from: 7, to: 2, strands: 0 },
  ],
  pads: [
    // The high crown.
    [2214, 594, 0, 36, 22, 2240, 650, 1], [2272, 590, 0, 40, 22, 2260, 640, 6], [2324, 604, 0, 28, 18, 2290, 650, 6], [2154, 630, 0, 28, 17, 2220, 660, 6], [2200, 640, 6, 38, 20, 2230, 670, 1], [2258, 640, 6, 40, 20, 2270, 680, 3], [2316, 644, 8, 34, 18, 2290, 680, 3],
    // The broad middle.
    [2106, 686, 0, 26, 16, 2160, 692, 6], [2156, 690, 0, 32, 17, 2190, 700, 6], [2206, 700, 8, 38, 19, 2250, 710, 1], [2112, 730, 4, 32, 15, 2160, 742, 3], [2160, 728, 8, 38, 17, 2210, 740, 3], [2214, 738, 10, 36, 15, 2250, 744, 3],
    [2300, 706, 14, 38, 24, 2310, 735, 3], [2346, 690, 14, 34, 20, 2350, 720, 3], [2324, 730, 20, 34, 16, 2330, 745, 3],
    // The long low arm.
    [2050, 796, 0, 28, 14, 2120, 788, 6], [2090, 782, 4, 32, 14, 2130, 786, 3], [2134, 772, 6, 36, 14, 2170, 776, 3], [2190, 764, 8, 38, 13, 2230, 760, 3], [2254, 770, 12, 34, 10, 2270, 760, 2],
    // The second trunk's.
    [2422, 572, 0, 28, 16, 2478, 590, 6], [2456, 560, 0, 24, 14, 2478, 580, 0], [2404, 606, 0, 24, 15, 2490, 624, 4], [2438, 602, 0, 32, 16, 2490, 620, 6], [2394, 632, 0, 20, 11, 2490, 640, 4], [2422, 642, 0, 32, 13, 2500, 650, 1],
  ],
  whips: [
    [[2170, 716], [2110, 712], [2050, 706], [1996, 722]], [[2150, 730], [2090, 722], [2040, 716], [2006, 724]], [[2150, 808], [2110, 812], [2076, 829]], [[2240, 792], [2180, 806], [2126, 818]], [[2505, 650], [2460, 636], [2420, 652], [2396, 662]],
    [[2500, 640], [2470, 618], [2430, 612]], [[2340, 779], [2300, 760], [2262, 764], [2220, 752]], [[2440, 985], [2452, 1016], [2450, 1048]], [[2450, 995], [2476, 1020], [2486, 1048]], [[2446, 990], [2434, 1010], [2440, 1034]],
  ],
  bareTwigs: [
    [2160, 690, 2080, 690], [2520, 610, 2440, 600], [2330, 770, 2190, 766], [2240, 700, 2130, 660], [2300, 772, 2230, 800], [2300, 720, 2240, 690],
  ],
};

// A far tree: flat pads one above another on a thin bent stem.
export const FAR_TREE = {
  moss: [],
  limbs: [
    { path: [[0, 0], [6, -40], [-6, -80], [6, -120], [2, -150]], from: 7, to: 3, strands: 0 },
    { path: [[-4, -70], [-30, -88], [-52, -92]], from: 4, to: 2, strands: 0 },
    { path: [[0, -100], [26, -112], [44, -112]], from: 4, to: 2, strands: 0 },
  ],
  pads: [
    [2, -158, 0, 34, 13, 2, -140, 1], [-46, -98, 0, 34, 13, -40, -90, 1], [42, -120, 0, 32, 13, 36, -112, 1], [-14, -128, 0, 32, 12, 0, -112, 2], [20, -86, 0, 32, 12, 0, -80, 2], [-26, -66, 0, 30, 13, -10, -66, 2], [30, -52, 0, 26, 12, 6, -50, 2],
  ],
  bareTwigs: [],
};

// A length of living wood along `curve` (metres): thick and thin by turns,
// with ridges that wind round it and knots where it swells. The uv runs round
// it and along it, so the painted bark twists too. The colours darken the grooves.
function makeWood(THREE, curve, segments, around, from, to, random) {
  const tube = new THREE.TubeGeometry(curve, segments, 1, around, false);
  const position = tube.getAttribute("position");
  const uv = tube.getAttribute("uv");
  const count = position.count;
  const colours = new Float32Array(count * 3);
  const centre = new THREE.Vector3();
  const length = curve.getLength();
  const start = random() * 50;
  const phase = random() * 6.3;
  const winding = 1.3 + random() * 0.8;
  const repeats = Math.max(1, Math.round((from * 6.3) / 1.6));
  for (let ring = 0; ring <= segments; ring += 1) {
    const along = ring / segments;
    curve.getPointAt(along, centre);
    const swell = 1 + 0.42 * (fractalNoise(along * length * 1.1 + start, 3, 83, 2) - 0.5);
    const radius = (from + (to - from) * Math.pow(along, 0.8)) * swell;
    for (let side = 0; side <= around; side += 1) {
      const index = ring * (around + 1) + side;
      const angle = ((side % around) / around) * Math.PI * 2;
      const turned = angle + along * winding * 2.6 + phase;
      const ridge = 0.5 + 0.3 * Math.sin(turned * 3) + 0.2 * Math.sin(turned * 5 + along * 9);
      let reach = radius;
      if (around > 5) {
        reach = radius * (0.74 + 0.42 * ridge);
      }
      position.setXYZ(index, centre.x + (position.getX(index) - centre.x) * reach, centre.y + (position.getY(index) - centre.y) * reach, centre.z + (position.getZ(index) - centre.z) * reach);
      uv.setXY(index, (side / around) * repeats + along * winding * 0.4 + start, (along * length) / 4.4 + start);
      const light = 0.4 + 0.78 * ridge;
      colours.fill(light, index * 3, index * 3 + 3);
    }
  }
  tube.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  tube.computeVertexNormals();
  return tube;
}

// One limb: a ridged stem, and thinner strands that wind about it.
function addLimb(THREE, parts, points, from, to, strands, counts, random) {
  const spine = new THREE.CatmullRomCurve3(points);
  let around = counts.around;
  if (strands === 0) {
    around = Math.max(4, Math.round(counts.around * 0.55));
  }
  const segments = Math.max(3, Math.round(points.length * counts.along));
  parts.push(makeWood(THREE, spine, segments, around, from, to, random));
  if (counts.around < 7) {
    return;
  }
  const centre = new THREE.Vector3();
  for (let strand = 0; strand < strands; strand += 1) {
    const rows = [];
    const steps = points.length * 2;
    const phase = (strand / strands) * Math.PI * 2 + random();
    const finish = 0.5 + random() * 0.5;
    for (let step = 0; step <= steps; step += 1) {
      const along = (step / steps) * finish;
      spine.getPointAt(along, centre);
      const turn = along * 5.4 + phase;
      const reach = (from + (to - from) * along) * (0.74 + 0.12 * Math.sin(along * 14 + strand * 2.1));
      rows.push(new THREE.Vector3(centre.x + Math.cos(turn) * reach, centre.y + Math.sin(turn) * reach * 0.8, centre.z + Math.sin(turn) * reach));
    }
    const share = 0.34 + random() * 0.18;
    parts.push(makeWood(THREE, new THREE.CatmullRomCurve3(rows), Math.round(segments * 0.72), Math.max(5, Math.round(around * 0.5)), from * share, (from + (to - from) * finish) * share * 0.6, random));
  }
}

// A thin crooked twig from one place to another.
function addTwig(THREE, parts, start, end, thickness, counts, random) {
  const length = start.distanceTo(end);
  const bend = length * 0.24;
  const points = [start];
  for (const share of [0.35, 0.7]) {
    points.push(new THREE.Vector3().lerpVectors(start, end, share).add(new THREE.Vector3((random() - 0.5) * bend, (random() - 0.5) * bend, (random() - 0.5) * bend)));
  }
  points.push(end);
  parts.push(paintTwig(THREE, taperedTube(THREE, new THREE.CatmullRomCurve3(points), counts.twigAlong, 3, thickness, thickness * 0.3)));
}

// Gives a twig one pale colour all over, and returns it.
function paintTwig(THREE, twig) {
  const colours = new Float32Array(twig.getAttribute("position").count * 3).fill(5.5);
  twig.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  // One pale spot of the bark for all of it.
  twig.setAttribute("uv", new THREE.BufferAttribute(new Float32Array((colours.length / 3) * 2).fill(0.21), 2));
  return twig;
}

// A long bare twig that curves through the drawn points `path`, with a small
// one forking off it here and there.
function addWhip(THREE, parts, path, frame, counts, random) {
  const points = [];
  const lean = (random() - 0.5) * 70;
  for (let index = 0; index < path.length; index += 1) {
    points.push(placeInFrame(THREE, frame, [path[index][0], path[index][1], lean * (index / path.length)]));
  }
  const curve = new THREE.CatmullRomCurve3(points);
  const thickness = 2.5 * frame.size;
  parts.push(paintTwig(THREE, taperedTube(THREE, curve, Math.round((path.length - 1) * counts.twigAlong * 0.9), 3, thickness, thickness * 0.4)));
  for (let fork = 0; fork < counts.forks; fork += 1) {
    const along = 0.4 + 0.45 * random();
    const start = curve.getPointAt(along);
    const ahead = curve.getPointAt(Math.min(1, along + 0.14));
    const end = ahead.clone().sub(start).multiplyScalar(1.7).add(start).add(new THREE.Vector3((random() - 0.5) * 16 * frame.size, (random() - 0.35) * 40 * frame.size, 0));
    addTwig(THREE, parts, start, end, 1.6 * frame.size, counts, random);
  }
}

// Leaf cards for one clump round `centre`, `halfWidth` by `halfHeight`
// metres: a few uneven domes, sunny on top and to the right, dark beneath.
function addLeafCards(THREE, cards, centre, halfWidth, halfHeight, tint, counts, random) {
  const domes = [];
  for (let dome = 0; dome < 4; dome += 1) {
    const across = (dome / 3) * 1.5 - 0.75 + (random() - 0.5) * 0.35;
    domes.push({ across, up: (random() - 0.42) * 1.1 * (1 - Math.abs(across) * 0.4), size: 0.2 + random() * 0.32 });
  }
  for (let card = 0; card < counts; card += 1) {
    const dome = domes[card % domes.length];
    const heading = random() * Math.PI * 2;
    const reach = Math.sqrt(random()) * dome.size;
    const across = dome.across + Math.cos(heading) * reach;
    const up = dome.up + Math.sin(heading) * reach * 1.5;
    const size = Math.max(halfHeight * 1.05, halfWidth * 0.36) * (0.55 + random() * 0.7) * Math.sqrt(120 / (counts + 26));
    const quad = new THREE.PlaneGeometry(size * 1.3, size);
    quad.rotateZ((random() - 0.5) * 1.6);
    quad.rotateX((random() - 0.5) * 1.1);
    quad.rotateY((random() - 0.5) * 1.5);
    quad.translate(centre.x + across * halfWidth, centre.y + up * halfHeight, centre.z + (random() - 0.5) * halfWidth * 0.9);
    const normals = quad.getAttribute("normal");
    const position = quad.getAttribute("position");
    const colours = new Float32Array(12);
    const own = random() * 0.3;
    for (let corner = 0; corner < 4; corner += 1) {
      normals.setXYZ(corner, 0.4 + Math.cos(heading) * reach * 1.3, 0.62 + Math.sin(heading) * reach, 0.4);
      const height = (position.getY(corner) - centre.y) / halfHeight - dome.up * 0.6;
      // Each dome is bright on top and on the side of the sun.
      const inDome = (Math.cos(heading) * 0.55 + Math.sin(heading)) * (reach / dome.size);
      const shade = 0.26 + 0.86 * smoothStep(-0.75, 0.85, height) + 0.3 * inDome + 0.12 * across + own;
      colours[corner * 3] = shade * tint[0];
      colours[corner * 3 + 1] = shade * tint[1];
      colours[corner * 3 + 2] = shade * tint[2];
    }
    quad.setAttribute("color", new THREE.BufferAttribute(colours, 3));
    cards.push(quad);
  }
}

// Builds a tree from its drawing, in world metres. `counts` is { along,
// around, twigAlong, twigs, forks, cards }: how finely to draw it. Returns
// { wood, crown }.
export function makeDrawnTree(THREE, tree, frame, counts, random) {
  const wood = [];
  const cards = [];
  for (const limb of tree.limbs) {
    const points = [];
    for (const point of limb.path) {
      points.push(placeInFrame(THREE, frame, point));
    }
    addLimb(THREE, wood, points, limb.from * frame.size, limb.to * frame.size, limb.strands, counts, random);
  }
  for (const pad of tree.pads) {
    const centre = placeInFrame(THREE, frame, [pad[0], pad[1], pad[2]]);
    for (let twig = 0; twig < counts.twigs; twig += 1) {
      const start = placeInFrame(THREE, frame, [pad[5] + (random() - 0.5) * 16, pad[6] + (random() - 0.5) * 8, pad[2] * 0.7]);
      const end = placeInFrame(THREE, frame, [pad[0] + (random() * 2 - 1) * pad[3] * 0.95, pad[1] + (random() - 0.3) * pad[4], pad[2] + (random() - 0.5) * pad[3]]);
      addTwig(THREE, wood, start, end, 1.9 * frame.size, counts, random);
    }
    addLeafCards(THREE, cards, centre, pad[3] * frame.size, pad[4] * frame.size, LEAF_TINTS[pad[7]], Math.round(counts.cards * (0.45 + pad[3] / 75)), random);
  }
  for (const twig of tree.bareTwigs) {
    const start = placeInFrame(THREE, frame, [twig[0], twig[1], 0]);
    const end = placeInFrame(THREE, frame, [twig[2], twig[3], (random() - 0.5) * 60]);
    addTwig(THREE, wood, start, end, 2.5 * frame.size, counts, random);
    // Each one forks.
    for (let fork = 0; fork < counts.forks; fork += 1) {
      const from = new THREE.Vector3().lerpVectors(start, end, 0.3 + fork * 0.18);
      const to = end.clone().add(new THREE.Vector3((random() - 0.5) * 50 * frame.size, (random() - 0.4) * 70 * frame.size, (random() - 0.5) * 40 * frame.size));
      addTwig(THREE, wood, from, to, 1.4 * frame.size, counts, random);
    }
  }
  if (tree.whips !== undefined) {
    for (const whip of tree.whips) {
      addWhip(THREE, wood, whip, frame, counts, random);
    }
  }
  const joinedWood = joinGeometries(THREE, wood);
  paintMoss(joinedWood, tree, frame);
  return { wood: joinedWood, crown: joinGeometries(THREE, cards) };
}

// Turns the wood green where the drawing has moss, and darkens its underside.
function paintMoss(geometry, tree, frame) {
  const position = geometry.getAttribute("position");
  const normal = geometry.getAttribute("normal");
  const colours = geometry.getAttribute("color");
  for (let index = 0; index < position.count; index += 1) {
    const light = colours.getX(index) * (0.74 + 0.26 * normal.getY(index));
    let green = 0;
    if (tree.moss.length > 0) {
      const place = { x: position.getX(index), y: position.getY(index), z: position.getZ(index) };
      const drawn = findInFrame(frame, place);
      for (const spot of tree.moss) {
        green = Math.max(green, 1 - smoothStep(0.55, 1.05, Math.hypot(drawn[0] - spot[0], drawn[1] - spot[1]) / spot[2] + fractalNoise(drawn[0] * 0.12, drawn[1] * 0.12, 61, 2) * 0.4));
      }
      green *= smoothStep(-0.5, 0.3, normal.getX(index) + normal.getY(index));
    }
    colours.setXYZ(index, light * (1 - 0.6 * green), light * (0.94 - 0.4 * green), light * (0.9 - 0.8 * green));
  }
}

/* ------------------------------------------------------------------ */
/* Painted for the water                                                */
/* ------------------------------------------------------------------ */

// How much of the view the mirror picture holds: this far to each side and up,
// as metres per metre away.
export const MIRROR_WIDTH = 1.3;
export const MIRROR_HEIGHT = 0.62;

// Paints what the still water mirrors, once: the boulders and trees as they
// look from under it, from where the player's eye would be if it were
// mirrored too. `scenery` is a list of { stone, tree, frame, dark }. The
// picture is dim and soft, and clear where there is only sky.
export function paintMirror(THREE, scenery, waterLevel, size) {
  const { canvas, pen } = makeCanvas(size, size / 2);
  const random = seededRandom(303);
  const wide = size;
  const tall = size / 2;
  // Where a drawn point falls on the picture.
  function findOnPicture(frame, point) {
    const place = placeInFrame(THREE, frame, point);
    const away = EYE_Z - place.z;
    return [(place.x / away / MIRROR_WIDTH * 0.5 + 0.5) * wide, ((place.y - waterLevel * 2 + EYE_HEIGHT) / away / MIRROR_HEIGHT) * tall];
  }
  for (const thing of scenery) {
    const { stone, tree, frame, dark } = thing;
    const unit = (frame.size / (EYE_Z - frame.z) / MIRROR_WIDTH) * 0.5 * wide;
    if (stone !== null) {
      for (const face of stone.faces) {
        // Faces turned to the right are a little warmer.
        const middle = (stone.points[face[0]][0] + stone.points[face[1]][0] + stone.points[face[2]][0]) / 3;
        const left = stone.sheet.across;
        const lean = smoothStep(0.55, 0.95, (middle - left) / (stone.sheet.width / stone.sheet.scale));
        const tone = 0.9 + random() * 0.2;
        pen.fillStyle = "rgb(" + [Math.round((70 + 46 * lean) * tone * dark), Math.round((53 + 29 * lean) * tone * dark), Math.round((58 + 12 * lean) * tone * dark)].join(",") + ")";
        pen.strokeStyle = pen.fillStyle;
        pen.lineWidth = 1.5;
        pen.beginPath();
        for (const corner of face) {
          const spot = findOnPicture(frame, stone.points[corner]);
          pen.lineTo(spot[0], spot[1]);
        }
        pen.closePath();
        pen.fill();
        pen.stroke();
        // Light and dark run down it, as they do in water that stirs.
        pen.save();
        pen.clip();
        for (let run = 0; run < 9; run += 1) {
          const spot = findOnPicture(frame, stone.points[face[run % 3]]);
          pen.fillStyle = "rgba(14, 11, 17, " + (0.2 + random() * 0.35) + ")";
          if (random() < 0.3 + 0.4 * lean) {
            pen.fillStyle = "rgba(190, 140, 104, " + (0.14 + random() * 0.26) + ")";
          }
          pen.fillRect(spot[0] + (random() - 0.5) * unit * 190, spot[1] - unit * 160 * random(), unit * (4 + random() * 20), unit * (60 + random() * 160));
        }
        pen.restore();
      }
    }
    if (tree === null) {
      continue;
    }
    pen.lineCap = "round";
    pen.strokeStyle = "rgb(" + [Math.round(66 * dark), Math.round(54 * dark), Math.round(56 * dark)].join(",") + ")";
    for (const limb of tree.limbs) {
      for (let index = 1; index < limb.path.length; index += 1) {
        const from = findOnPicture(frame, limb.path[index - 1]);
        const to = findOnPicture(frame, limb.path[index]);
        pen.lineWidth = Math.max(1.5, 2.2 * unit * (limb.from + (limb.to - limb.from) * (index / limb.path.length)));
        pen.beginPath();
        pen.moveTo(from[0], from[1]);
        pen.lineTo(to[0], to[1]);
        pen.stroke();
      }
    }
    for (const pad of tree.pads) {
      const centre = findOnPicture(frame, pad);
      for (let dab = 0; dab < 26; dab += 1) {
        const tone = (0.8 + random() * 0.45) * dark;
        pen.fillStyle = "rgba(" + [Math.round(86 * tone), Math.round(66 * tone), Math.round(44 * tone)].join(",") + ", 0.6)";
        pen.beginPath();
        pen.ellipse(centre[0] + (random() * 2 - 1) * pad[3] * unit, centre[1] + (random() * 2 - 1) * pad[4] * unit * 1.3, pad[3] * unit * 0.42, pad[4] * unit * 0.6, 0, 0, Math.PI * 2);
        pen.fill();
      }
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.flipY = false;
  return texture;
}

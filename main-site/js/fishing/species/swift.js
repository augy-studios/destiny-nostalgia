// Fishing: the quick open-water shapes and two small bottom fish: trout,
// herring, anchovy, tuna, swordfish, weever and goby. Each one is a real fish
// wearing the colours of the Destiny 2 weapon it is named after.
//
// Every fish here has its own family, made from a "design": a table with
//   profile     body rows [along, top, bottom, halfWidth], tail (0) to nose (1)
//   paintBody   the function that colours one point of the skin
//   gill, mouth lines of the head, drawn by paintHead()
//   ridges      back and belly fins      tail    the tail fin
//   pairs       fins that come in twos   domes   the eyes and their lids
//   tiles       how each fin, eye or lip is coloured, one function per tile
//   addExtras   anything the table can't say
// buildSwiftFish() turns a design into two meshes: the body, and everything
// painted from the tile sheet (fins, eyes and extras).
//
// All of them stand in the model's own space, so the whole fish can bend in
// one smooth curve when it flops (see makeBender).

/* ------------------------------------------------------------------ */
/* Sizes                                                                */
/* ------------------------------------------------------------------ */

const BODY_SEGMENTS = 40;
const HALF_RING_STEPS = 9;
const SKIN_WIDTH = 512;
const SKIN_HEIGHT = 128;
const TILE_SIZE = 64;
const TILES_ACROSS = 4;
const HALF_TURN = Math.PI;
const DEGREES = Math.PI / 180;

/* ------------------------------------------------------------------ */
/* Colour helpers. A colour here is [red, green, blue], 0 to 255.       */
/* ------------------------------------------------------------------ */

const readColours = new Map();

// Turns "#rrggbb" into [red, green, blue], remembering the answer.
function readColour(text) {
  let colour = readColours.get(text);
  if (colour === undefined) {
    const value = parseInt(text.slice(1), 16);
    colour = [(value >> 16) & 255, (value >> 8) & 255, value & 255];
    readColours.set(text, colour);
  }
  return colour;
}

// Keeps `value` between 0 and 1.
function clampUnit(value) {
  return Math.min(Math.max(value, 0), 1);
}

// 0 below `low`, 1 above `high`, a smooth curve between.
function smoothRise(low, high, value) {
  const unit = clampUnit((value - low) / (high - low));
  return unit * unit * (3 - 2 * unit);
}

// 1 within `halfWidth` of `centre`, falling to 0 over `softness` more.
function bandAround(value, centre, halfWidth, softness) {
  return 1 - smoothRise(halfWidth, halfWidth + softness, Math.abs(value - centre));
}

// Mixes the colour named by `text` into a painted point.
function tint(point, text, amount) {
  if (amount <= 0) {
    return;
  }
  const target = readColour(text);
  const share = Math.min(amount, 1);
  for (let channel = 0; channel < 3; channel += 1) {
    point.colour[channel] += (target[channel] - point.colour[channel]) * share;
  }
}

// Makes a painted point shine by itself in the colour named by `text`.
function lightUp(point, text, amount) {
  if (amount <= 0) {
    return;
  }
  const target = readColour(text);
  const share = Math.min(amount, 1);
  for (let channel = 0; channel < 3; channel += 1) {
    point.glow[channel] = Math.max(point.glow[channel], target[channel] * share);
  }
}

// Makes a painted point lighter (above 1) or darker (below 1).
function shade(point, factor) {
  for (let channel = 0; channel < 3; channel += 1) {
    point.colour[channel] = Math.min(point.colour[channel] * factor, 255);
  }
}

// How far [pointX, pointY] is from a line through the `path` points.
function distanceToPath(pointX, pointY, path) {
  let nearest = Infinity;
  for (let index = 0; index < path.length - 1; index += 1) {
    const start = path[index];
    const end = path[index + 1];
    const runX = end[0] - start[0];
    const runY = end[1] - start[1];
    const share = clampUnit(((pointX - start[0]) * runX + (pointY - start[1]) * runY) / (runX * runX + runY * runY));
    nearest = Math.min(nearest, Math.hypot(pointX - start[0] - runX * share, pointY - start[1] - runY * share));
  }
  return nearest;
}

/* ------------------------------------------------------------------ */
/* Patterns                                                             */
/* ------------------------------------------------------------------ */

// Overlapping fish scales. Returns 0 on the free edge of a scale rising to 1
// at its front, for scales `size` long.
function scalePattern(positionX, positionY, size) {
  const row = positionY / (size * 0.62);
  const rowIndex = Math.floor(row);
  const across = row - rowIndex - 0.5;
  const stagger = Math.abs(rowIndex % 2) * 0.5;
  const along = positionX / size + stagger - across * across * 1.8;
  return along - Math.floor(along);
}

// Scattered round spots, one or none in each square of a grid. Returns the
// distance to the spot's middle in spot radiuses (large when there is none).
// Only whole rows of squares from lowRow to highRow hold spots (row 0 stands
// on the middle of the flank), so no spot is ever cut in half.
function spotDistance(kit, positionX, positionY, size, chance, seed, lowRow, highRow) {
  let nearest = 99;
  const cellX = Math.floor(positionX / size);
  const cellY = Math.floor(positionY / size);
  if (cellY < lowRow || cellY > highRow) {
    return nearest;
  }
  if (kit.cellHash(cellX, cellY, seed) < chance) {
    const middleX = cellX + 0.32 + kit.cellHash(cellX, cellY, seed + 1) * 0.36;
    const middleY = cellY + 0.32 + kit.cellHash(cellX, cellY, seed + 2) * 0.36;
    const radius = 0.2 + kit.cellHash(cellX, cellY, seed + 3) * 0.12;
    nearest = Math.hypot(positionX / size - middleX, positionY / size - middleY) / radius;
  }
  return nearest;
}

// A lattice of triangles. Returns { edge: 0 on a triangle's side rising to 1
// in its middle, cell: a repeatable number from 0 to 1 for that triangle }.
function trianglePattern(kit, positionX, positionY, size, seed) {
  const first = positionY / size;
  const second = (positionX * 0.866 + positionY * 0.5) / size;
  const third = (positionX * 0.866 - positionY * 0.5) / size;
  let edge = 1;
  let name = 0;
  for (const value of [first, second, third]) {
    const cell = Math.floor(value);
    const fraction = value - cell;
    edge = Math.min(edge, fraction * 2, (1 - fraction) * 2);
    name = name * 31 + cell;
  }
  return { edge, cell: kit.cellHash(name, 7, seed) };
}

// The pale rays and darker skin of a fin: 1 on a ray, 0 between two.
function rayPattern(across, count) {
  const position = across * count;
  return Math.abs(position - Math.floor(position) - 0.5) * 2;
}

/* ------------------------------------------------------------------ */
/* Sketching geometry                                                   */
/* ------------------------------------------------------------------ */

// An empty list of corners and triangles to add shapes to.
function makeSketch() {
  return { positions: [], uvs: [], indices: [] };
}

// Adds a bent sheet of columns x rows squares. pointAt(columnShare, rowShare)
// gives each corner's place and uvAt the same for the picture. `outward` is
// the direction the middle of the sheet should face.
function addSheet(sketch, columns, rows, pointAt, uvAt, outward) {
  const first = sketch.positions.length / 3;
  for (let row = 0; row <= rows; row += 1) {
    for (let column = 0; column <= columns; column += 1) {
      const place = pointAt(column / columns, row / rows);
      const picture = uvAt(column / columns, row / rows);
      sketch.positions.push(place[0], place[1], place[2]);
      sketch.uvs.push(picture[0], picture[1]);
    }
  }
  const middle = pointAt(0.5, 0.5);
  const besides = pointAt(0.55, 0.5);
  const beyond = pointAt(0.5, 0.55);
  const facing = crossOf(minus(besides, middle), minus(beyond, middle));
  const isFacingOut = dotOf(facing, outward) > 0;
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const corner = first + row * (columns + 1) + column;
      const next = corner + 1;
      const above = corner + columns + 1;
      if (isFacingOut) {
        sketch.indices.push(corner, next, above, next, above + 1, above);
      } else {
        sketch.indices.push(corner, above, next, next, above, above + 1);
      }
    }
  }
}

// The finished geometry of a sketch.
function finishSketch(THREE, sketch) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(sketch.positions), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(sketch.uvs), 2));
  geometry.setIndex(sketch.indices);
  geometry.computeVertexNormals();
  return geometry;
}

// first - second, for two [x, y, z] arrows.
function minus(first, second) {
  return [first[0] - second[0], first[1] - second[1], first[2] - second[2]];
}

// The arrow at right angles to two others.
function crossOf(first, second) {
  return [first[1] * second[2] - first[2] * second[1], first[2] * second[0] - first[0] * second[2], first[0] * second[1] - first[1] * second[0]];
}

// How much two arrows point the same way.
function dotOf(first, second) {
  return first[0] * second[0] + first[1] * second[1] + first[2] * second[2];
}

// The same arrow, made one unit long.
function unitOf(arrow) {
  const length = Math.hypot(arrow[0], arrow[1], arrow[2]);
  return [arrow[0] / length, arrow[1] / length, arrow[2] / length];
}

// start + arrow * amount.
function movedBy(start, arrow, amount) {
  return [start[0] + arrow[0] * amount, start[1] + arrow[1] * amount, start[2] + arrow[2] * amount];
}

// Reads a table of [position, value, value, ...] rows with a smooth curve
// (or straight lines), values of either sign allowed.
function readCurve(rows, position, isStraight) {
  let segment = 0;
  while (segment < rows.length - 2 && position > rows[segment + 1][0]) {
    segment += 1;
  }
  const start = rows[segment];
  const end = rows[segment + 1];
  const before = rows[Math.max(segment - 1, 0)];
  const after = rows[Math.min(segment + 2, rows.length - 1)];
  const blend = clampUnit((position - start[0]) / (end[0] - start[0]));
  const values = [];
  for (let column = 1; column < start.length; column += 1) {
    if (isStraight) {
      values.push(start[column] + (end[column] - start[column]) * blend);
      continue;
    }
    const slopeStart = (end[column] - before[column]) * 0.5;
    const slopeEnd = (after[column] - start[column]) * 0.5;
    const squared = blend * blend;
    const cubed = squared * blend;
    values.push((2 * cubed - 3 * squared + 1) * start[column] + (cubed - 2 * squared + blend) * slopeStart
      + (3 * squared - 2 * cubed) * end[column] + (cubed - squared) * slopeEnd);
  }
  return values;
}

/* ------------------------------------------------------------------ */
/* The body                                                             */
/* ------------------------------------------------------------------ */

// The place on the skin at `along` (tail 0, nose 1) and `level` (radians up
// from the middle of the flank, -90 degrees belly to 90 back) on one side.
function bodyPoint(kit, design, along, level, side) {
  const rows = kit.sampleRows(design.profile, along);
  const sine = Math.sin(level);
  let height = rows[1];
  if (sine > 0) {
    height = rows[0];
  }
  return [along - 0.5, sine * height, side * Math.cos(level) * rows[2]];
}

// The way the skin faces at the same place.
function bodyFacing(kit, design, along, level, side) {
  const step = 0.01;
  const lengthwise = minus(bodyPoint(kit, design, along + step, level, side), bodyPoint(kit, design, along - step, level, side));
  const around = minus(bodyPoint(kit, design, along, level + step, side), bodyPoint(kit, design, along, level - step, side));
  const facing = unitOf(crossOf(lengthwise, around));
  if (facing[2] * side < 0) {
    return [-facing[0], -facing[1], -facing[2]];
  }
  return facing;
}

// The body as one closed skin. Both flanks share the same half of the
// picture, mirrored, so there is no seam and only half to paint.
function sketchBody(kit, design) {
  const sketch = makeSketch();
  const ringSize = HALF_RING_STEPS * 2;
  for (let segment = 0; segment <= BODY_SEGMENTS; segment += 1) {
    const share = segment / BODY_SEGMENTS;
    // The rings stand closer together towards the nose, where it curves most.
    const along = share * 0.62 + Math.sin(share * HALF_TURN * 0.5) * 0.38;
    for (let ring = 0; ring < ringSize; ring += 1) {
      let step = ring;
      let side = 1;
      if (ring > HALF_RING_STEPS) {
        step = ringSize - ring;
        side = -1;
      }
      const level = (step / HALF_RING_STEPS - 0.5) * HALF_TURN;
      const place = bodyPoint(kit, design, along, level, side);
      if (segment === 0 || segment === BODY_SEGMENTS) {
        // Both ends close to a point.
        place[1] = 0;
        place[2] = 0;
      }
      sketch.positions.push(place[0], place[1], place[2]);
      sketch.uvs.push(along, step / HALF_RING_STEPS);
    }
  }
  for (let segment = 0; segment < BODY_SEGMENTS; segment += 1) {
    for (let ring = 0; ring < ringSize; ring += 1) {
      const corner = segment * ringSize + ring;
      const next = segment * ringSize + ((ring + 1) % ringSize);
      sketch.indices.push(corner, corner + ringSize, next, next, corner + ringSize, next + ringSize);
    }
  }
  return sketch;
}

/* ------------------------------------------------------------------ */
/* Pictures                                                             */
/* ------------------------------------------------------------------ */

// Makes a canvas picture by asking paintAt(column, row, point) for every
// pixel, row 0 at the bottom. Returns { colour, glow } textures; glow is null
// when nothing shines.
function paintPicture(THREE, width, height, paintAt) {
  const pictures = [];
  for (let index = 0; index < 2; index += 1) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    pictures.push({ canvas, context, image: context.createImageData(width, height) });
  }
  let hasGlow = false;
  const point = { colour: [0, 0, 0], glow: [0, 0, 0] };
  for (let row = 0; row < height; row += 1) {
    for (let column = 0; column < width; column += 1) {
      point.colour[0] = 0;
      point.colour[1] = 0;
      point.colour[2] = 0;
      point.glow[0] = 0;
      point.glow[1] = 0;
      point.glow[2] = 0;
      paintAt(column, row, point);
      const base = ((height - 1 - row) * width + column) * 4;
      for (let channel = 0; channel < 3; channel += 1) {
        pictures[0].image.data[base + channel] = point.colour[channel];
        pictures[1].image.data[base + channel] = point.glow[channel];
        if (point.glow[channel] > 0) {
          hasGlow = true;
        }
      }
      pictures[0].image.data[base + 3] = 255;
      pictures[1].image.data[base + 3] = 255;
    }
  }
  const textures = [];
  for (const picture of pictures) {
    picture.context.putImageData(picture.image, 0, 0);
    const texture = new THREE.CanvasTexture(picture.canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    textures.push(texture);
  }
  if (!hasGlow) {
    textures[1].dispose();
    textures[1] = null;
  }
  return { colour: textures[0], glow: textures[1] };
}

// The material for a painted picture. The model's own dispose() frees `map`
// and the material; the glow picture is freed along with the material.
function makePaintedMaterial(THREE, pictures, roughness, metalness) {
  const material = new THREE.MeshStandardMaterial({ map: pictures.colour, roughness, metalness });
  if (pictures.glow !== null) {
    material.emissive = new THREE.Color("#ffffff");
    material.emissiveMap = pictures.glow;
    material.addEventListener("dispose", () => {
      pictures.glow.dispose();
    });
  }
  return material;
}

// Paints the skin of a fish. The design's paintBody gets a point with
// along (tail 0, nose 1), up (belly -1, back 1), height (in model units) and
// round (the distance round the body from the middle of the flank).
function paintSkin(THREE, kit, design, recipe, seed) {
  const heights = [];
  for (let column = 0; column < SKIN_WIDTH; column += 1) {
    heights.push(kit.sampleRows(design.profile, (column + 0.5) / SKIN_WIDTH));
  }
  return paintPicture(THREE, SKIN_WIDTH, SKIN_HEIGHT, (column, row, point) => {
    const level = ((row + 0.5) / SKIN_HEIGHT - 0.5) * HALF_TURN;
    const rows = heights[column];
    point.along = (column + 0.5) / SKIN_WIDTH;
    point.up = Math.sin(level);
    let reach = rows[1];
    if (point.up > 0) {
      reach = rows[0];
    }
    point.height = point.up * reach;
    point.round = level * (reach + rows[2]) * 0.5;
    point.seed = seed;
    design.paintBody(kit, point, recipe.colours);
    paintHead(point, design);
  });
}

// Draws the gill cover and the mouth, which make a head read as a head.
function paintHead(point, design) {
  const gill = design.gill;
  const middleX = gill.along + gill.radius;
  const reachX = point.along - middleX;
  const reachY = (point.height - gill.height) * gill.squash;
  if (reachX < gill.radius * 0.1) {
    const distance = Math.hypot(reachX, reachY) - gill.radius;
    const fade = 1 - smoothRise(-gill.radius * 0.5, gill.radius * 0.1, reachX);
    const strength = fade * smoothRise(-1, -0.75, point.up) * (1 - smoothRise(0.62, 0.9, point.up));
    if (distance < 0) {
      shade(point, 1 + bandAround(distance, -0.012, 0.003, 0.008) * 0.22 * strength);
    } else {
      shade(point, 1 - (1 - smoothRise(0, 0.03, distance)) * 0.4 * strength);
    }
    tint(point, "#12100e", bandAround(distance, 0, 0.0015, 0.0035) * 0.85 * strength);
    if (gill.glow !== undefined) {
      const ember = bandAround(distance, 0.004, 0.002, 0.006) * strength;
      tint(point, gill.glow, ember);
      lightUp(point, gill.glow, ember);
    }
  }
  const mouth = design.mouth;
  if (point.along > mouth.path[mouth.path.length - 1][0] - 0.05) {
    const distance = distanceToPath(point.along, point.height, mouth.path);
    tint(point, "#1a0e0c", bandAround(distance, 0, mouth.width, 0.004) * 0.9);
    tint(point, mouth.lip, bandAround(distance, mouth.width + 0.007, 0.002, 0.004) * 0.45);
  }
}

// Paints the sheet of small pictures for fins, eyes and lips, one tile for
// each entry of design.tiles. A tile's point has across and out: on a fin,
// across runs rear to front and out runs root to edge; on an eye, across goes
// once round and out runs from the middle to the rim.
function paintTiles(THREE, kit, design, recipe) {
  const painters = Object.values(design.tiles);
  const tilesDown = Math.ceil(painters.length / TILES_ACROSS);
  let sheetHeight = TILE_SIZE;
  while (sheetHeight < tilesDown * TILE_SIZE) {
    sheetHeight = sheetHeight * 2;
  }
  const pictures = paintPicture(THREE, TILE_SIZE * TILES_ACROSS, sheetHeight, (column, row, point) => {
    const painter = painters[Math.floor(row / TILE_SIZE) * TILES_ACROSS + Math.floor(column / TILE_SIZE)];
    if (painter === undefined) {
      return;
    }
    // The picture itself fills the tile but for a margin of two pixels.
    point.across = clampUnit(((column % TILE_SIZE) - 1.5) / (TILE_SIZE - 4));
    point.out = clampUnit(((row % TILE_SIZE) - 1.5) / (TILE_SIZE - 4));
    painter(point, recipe.colours, kit);
  });
  return { pictures, sheetHeight };
}

// Returns uvAt(across, out) for the tile called `name`.
function tilePlacer(design, name, sheetHeight) {
  const index = Object.keys(design.tiles).indexOf(name);
  if (index < 0) {
    throw new Error("No such tile: " + name);
  }
  const left = (index % TILES_ACROSS) * TILE_SIZE + 2;
  const bottom = Math.floor(index / TILES_ACROSS) * TILE_SIZE + 2;
  return function uvAt(across, out) {
    return [
      (left + across * (TILE_SIZE - 4)) / (TILE_SIZE * TILES_ACROSS),
      (bottom + out * (TILE_SIZE - 4)) / sheetHeight,
    ];
  };
}

/* ------------------------------------------------------------------ */
/* Fins, eyes and lumps                                                 */
/* ------------------------------------------------------------------ */

// Adds a fin as two sheets that part at the root and meet at the edge, so it
// has some body from every side. flatPoint(across, out) gives a place on the
// fin and `thickness` its half-width at the root, sideways along `sideways`.
function addFin(sketch, fin, flatPoint, sideways, uvAt) {
  for (const face of [1, -1]) {
    addSheet(sketch, fin.columns, fin.rows, (across, out) => {
      let roundness = Math.sqrt(Math.max(4 * across * (1 - across), 0));
      if (fin.isHalf === true) {
        // Half of a fin (a tail's lobe) is thickest where the halves meet.
        roundness = Math.sqrt(Math.max(1 - across * across, 0));
      }
      const swell = fin.thickness * (1 - out) * roundness;
      return movedBy(flatPoint(across, out), sideways, face * swell);
    }, uvAt, [sideways[0] * face, sideways[1] * face, sideways[2] * face]);
  }
}

// Adds a fin on the back or the belly. fin.shape rows are [across, height
// share]; `lean` is how far a full-height ray sweeps back, and `curl` above 1
// makes it sweep in a curve.
function addRidge(sketch, kit, design, fin, uvAt) {
  let sign = 1;
  if (fin.side === "bottom") {
    sign = -1;
  }
  const sideTable = { columns: fin.columns, rows: fin.rows, thickness: fin.thickness };
  addFin(sketch, sideTable, (across, out) => {
    const along = kit.lerp(fin.from, fin.to, across);
    const surface = Math.abs(bodyPoint(kit, design, along, sign * HALF_TURN * 0.5, 1)[1]);
    const share = readCurve(fin.shape, across, fin.isSpiny === true)[0];
    const root = Math.max(surface - 0.012, 0);
    return [
      along - 0.5 - fin.lean * share * Math.pow(out, fin.curl),
      sign * kit.lerp(root, surface + fin.height * share, out),
      0,
    ];
  }, [0, 0, 1], uvAt);
}

// Adds the tail: two mirrored lobes. tail.shape rows are [across, back, up]
// from the middle of the rear edge (0) to the lobe's tip (1).
function addTail(sketch, kit, design, uvAt) {
  const tail = design.tail;
  const sideTable = { columns: tail.columns, rows: tail.rows, thickness: tail.thickness, isHalf: true };
  for (const lobe of [1, -1]) {
    addFin(sketch, sideTable, (across, out) => {
      const edge = readCurve(tail.shape, across, false);
      return [
        -0.5 + 0.03 - (edge[0] + 0.03) * Math.pow(out, 1 + (tail.curl - 1) * across),
        lobe * kit.lerp(tail.root * across, edge[1], out),
        0,
      ];
    }, [0, 0, 1], uvAt);
  }
}

// Outlines for fins that come in twos: rows of [across, back, up], in
// shares of the fin's length and width.
const PAIRED_SHAPES = {
  leaf: [[0, 0.42, -0.5], [0.25, 0.8, -0.46], [0.5, 0.98, -0.18], [0.75, 0.98, 0.16], [1, 0.8, 0.4]],
  sickle: [[0, 0.22, -0.5], [0.3, 0.4, -0.36], [0.6, 0.66, -0.2], [0.85, 0.9, -0.12], [1, 1, -0.1]],
  fan: [[0, 0.5, -0.62], [0.2, 0.84, -0.52], [0.5, 1, 0], [0.8, 0.88, 0.5], [1, 0.55, 0.62]],
};

// Adds a fin on both flanks. `level` is where it grows (degrees up from the
// middle of the flank), `fold` how far it stands off the body and `droop` how
// far it hangs, both in degrees.
function addPair(sketch, kit, design, fin, uvAt) {
  const shape = PAIRED_SHAPES[fin.shape];
  for (const side of [1, -1]) {
    const facing = bodyFacing(kit, design, fin.along, fin.level * DEGREES, side);
    const root = movedBy(bodyPoint(kit, design, fin.along, fin.level * DEGREES, side), facing, -0.006);
    const fold = fin.fold * DEGREES;
    const droop = fin.droop * DEGREES;
    const back = [-Math.cos(fold) * Math.cos(droop), -Math.sin(droop), side * Math.sin(fold) * Math.cos(droop)];
    const above = unitOf(movedBy([0, 1, 0], back, -back[1]));
    const sideways = unitOf(crossOf(back, above));
    addFin(sketch, fin, (across, out) => {
      const edge = readCurve(shape, across, false);
      const reach = edge[0] * fin.length * out;
      const spread = kit.lerp((across - 0.5) * fin.width * 0.5, edge[1] * fin.width, Math.pow(out, 0.85));
      const place = movedBy(movedBy(root, back, reach), above, spread);
      // A slight cup, so the fin catches the light like a real one.
      return movedBy(place, sideways, side * -0.12 * fin.length * out * out);
    }, sideways, uvAt);
  }
}

// Adds a dome on both flanks, facing the way the skin does: an eye, or the
// ring of skin round one. `bulge` is how far it stands out, in radiuses.
function addDomes(sketch, kit, design, dome, uvAt) {
  for (const side of [1, -1]) {
    let facing = bodyFacing(kit, design, dome.along, dome.level * DEGREES, side);
    if (dome.turnUp !== undefined) {
      facing = unitOf([facing[0], facing[1] + dome.turnUp, facing[2]]);
    }
    const middle = movedBy(bodyPoint(kit, design, dome.along, dome.level * DEGREES, side), facing, -dome.sink * dome.radius);
    const forward = unitOf(movedBy([1, 0, 0], facing, -facing[0]));
    let upward = crossOf(facing, forward);
    if (upward[1] < 0) {
      upward = [-upward[0], -upward[1], -upward[2]];
    }
    addSheet(sketch, 14, dome.rings, (across, out) => {
      const turn = across * HALF_TURN * 2;
      const lean = out * HALF_TURN * 0.5;
      const spread = Math.sin(lean) * dome.radius;
      const place = movedBy(movedBy(middle, forward, Math.cos(turn) * spread), upward, Math.sin(turn) * spread);
      return movedBy(place, facing, Math.cos(lean) * dome.radius * dome.bulge);
    }, uvAt, domeOutward(facing));
  }
}

// The way the middle square of a dome's sheet faces (half-way round and
// half-way out: the rear side), near enough to turn its triangles outward.
function domeOutward(facing) {
  return movedBy([-0.3, 0, 0], facing, 1);
}

// Adds an egg-shaped lump (a lip, a keel) at `middle` with these half-sizes.
function addLump(sketch, middle, halfSizes, columns, rows, uvAt) {
  addSheet(sketch, columns, rows, (across, out) => {
    const turn = across * HALF_TURN * 2;
    const lean = out * HALF_TURN;
    return [
      middle[0] + Math.cos(lean) * halfSizes[0],
      middle[1] + Math.sin(lean) * Math.sin(turn) * halfSizes[1],
      middle[2] + Math.sin(lean) * Math.cos(turn) * halfSizes[2],
    ];
  }, uvAt, [0, 0, -1]);
}

/* ------------------------------------------------------------------ */
/* Bending                                                              */
/* ------------------------------------------------------------------ */

// Returns bend(amount): curls every mesh sideways in one smooth arc, the tail
// most and the head a little, by moving their corners. 0 is straight.
function makeBender(meshes) {
  const parts = [];
  for (const mesh of meshes) {
    const position = mesh.geometry.getAttribute("position");
    const normal = mesh.geometry.getAttribute("normal");
    parts.push({ position, normal, restPosition: position.array.slice(), restNormal: normal.array.slice() });
  }
  const pivot = 0.12;
  return function bend(amount) {
    for (const part of parts) {
      for (let index = 0; index < part.restPosition.length; index += 3) {
        const offset = part.restPosition[index] - pivot;
        const depth = part.restPosition[index + 2];
        let curve = amount * 1.25;
        if (offset > 0) {
          curve = amount * -0.6;
        }
        const angle = curve * offset;
        const sine = Math.sin(angle);
        const cosine = Math.cos(angle);
        let forward = offset;
        let sideways = 0;
        if (Math.abs(curve) > 0.0001) {
          forward = sine / curve;
          sideways = (1 - cosine) / curve;
        }
        part.position.array[index] = pivot + forward - depth * sine;
        part.position.array[index + 2] = sideways + depth * cosine;
        const normalX = part.restNormal[index];
        const normalZ = part.restNormal[index + 2];
        part.normal.array[index] = normalX * cosine - normalZ * sine;
        part.normal.array[index + 2] = normalX * sine + normalZ * cosine;
      }
      part.position.needsUpdate = true;
      part.normal.needsUpdate = true;
    }
  };
}

// Flops a fish of this file: a quick beat of the whole body, `amount` strong.
function flopSwiftFish(groups, seconds, amount) {
  groups.front.userData.bend(Math.sin(seconds * 15) * amount);
}

/* ------------------------------------------------------------------ */
/* Putting a fish together                                              */
/* ------------------------------------------------------------------ */

// Builds the whole animal of one design into the front group.
function buildSwiftFish(THREE, kit, parts, design) {
  const { recipe, groups, seed } = parts;
  const skin = paintSkin(THREE, kit, design, recipe, seed);
  const bodyMaterial = makePaintedMaterial(THREE, skin, design.roughness, design.metalness);
  const body = new THREE.Mesh(finishSketch(THREE, sketchBody(kit, design)), bodyMaterial);
  body.userData.hasRim = true;
  const { pictures, sheetHeight } = paintTiles(THREE, kit, design, recipe);
  const sketch = makeSketch();
  // Finds where the tile called `name` lies on the sheet.
  const placerFor = (name) => {
    return tilePlacer(design, name, sheetHeight);
  };
  for (const fin of design.ridges) {
    addRidge(sketch, kit, design, fin, placerFor(fin.tile));
  }
  for (const fin of design.pairs) {
    addPair(sketch, kit, design, fin, placerFor(fin.tile));
  }
  addTail(sketch, kit, design, placerFor("tail"));
  for (const dome of design.domes) {
    addDomes(sketch, kit, design, dome, placerFor(dome.tile));
  }
  if (design.addExtras !== undefined) {
    design.addExtras(kit, sketch, placerFor);
  }
  const details = new THREE.Mesh(finishSketch(THREE, sketch), makePaintedMaterial(THREE, pictures, 0.4, design.metalness));
  groups.front.add(body, details);
  groups.front.userData.bend = makeBender([body, details]);
}

// Makes the family of one design.
function makeFamily(design) {
  return {
    build(THREE, kit, parts) {
      buildSwiftFish(THREE, kit, parts, design);
    },
    flop: flopSwiftFish,
  };
}

/* ------------------------------------------------------------------ */
/* Tile painters shared by several fish                                 */
/* ------------------------------------------------------------------ */

// Returns a painter for a plain fin: one colour at the root, another at the
// edge, with `rays` rays.
function plainFin(rootColour, edgeColour, rays) {
  return function paintPlainFin(point) {
    tint(point, rootColour, 1);
    tint(point, edgeColour, smoothRise(0.3, 1, point.out));
    shade(point, 0.78 + 0.34 * rayPattern(point.across, rays) * (1 - point.out * 0.4));
  };
}

// Returns a painter for an eye with an iris, a bright ring round the pupil
// and a white glint.
function eyeTile(irisColour, ringColour, pupilSize) {
  return function paintEye(point) {
    const turn = point.across * HALF_TURN * 2;
    const height = Math.sin(turn) * point.out;
    const forward = Math.cos(turn) * point.out;
    tint(point, irisColour, 1);
    shade(point, 0.8 + 0.3 * smoothRise(-0.6, 0.8, -height));
    tint(point, ringColour, bandAround(point.out, pupilSize + 0.05, 0.02, 0.05) * 0.9);
    tint(point, "#050608", 1 - smoothRise(pupilSize - 0.04, pupilSize + 0.02, point.out));
    tint(point, "#0b0c0e", smoothRise(0.82, 0.92, point.out) * 0.9);
    tint(point, "#ffffff", 1 - smoothRise(0.1, 0.2, Math.hypot(forward - 0.24, height - 0.3)));
  };
}

const EDGE_SHAPES = {
  soft: [[0, 0.28], [0.3, 0.52], [0.65, 0.86], [0.88, 1], [1, 0.84]],
  low: [[0, 0.7], [0.3, 0.72], [0.7, 0.88], [0.92, 1], [1, 0.72]],
  adipose: [[0, 0.75], [0.4, 1], [0.75, 0.7], [1, 0.1]],
  sickle: [[0, 0.1], [0.3, 0.16], [0.6, 0.34], [0.82, 0.66], [1, 1]],
};

/* ------------------------------------------------------------------ */
/* Troutbadour: a brook trout in the Troubadour's peach and slate       */
/* ------------------------------------------------------------------ */

// Skin: slate back with pale worm tracks, yellow spots and blue-ringed red
// ones on the flank, and a peach belly.
function paintBrookTrout(kit, point, colours) {
  tint(point, colours.belly, 1);
  tint(point, colours.pattern, bandAround(point.up, -0.62, 0.12, 0.3) * 0.75);
  tint(point, colours.flank, smoothRise(-0.62, -0.2, point.up));
  tint(point, colours.back, smoothRise(0.1, 0.72, point.up));
  const tracks = kit.valueNoise(point.along * 58, point.round * 74 + 40, point.seed);
  const track = bandAround(tracks, 0.5, 0.045, 0.06) * smoothRise(0.3, 0.6, point.up);
  tint(point, colours.fin, track * 0.85 * (1 - smoothRise(0.86, 0.93, point.along)));
  if (point.up > -0.62 && point.along < 0.77) {
    tint(point, "#ecd98a", (1 - smoothRise(0.7, 1.1, spotDistance(kit, point.along, point.round, 0.034, 0.75, point.seed, -2, 1))) * 0.9);
  }
  if (point.along < 0.755 && point.along > 0.05) {
    const distance = spotDistance(kit, point.along + 0.012, point.round, 0.05, 0.62, point.seed + 40, -1, 0);
    tint(point, colours.flank, 1 - smoothRise(1.15, 1.35, distance));
    tint(point, "#6aa6e8", 1 - smoothRise(0.98, 1.15, distance));
    tint(point, "#ea3420", 1 - smoothRise(0.5, 0.68, distance));
  }
  // The rifle's peach plate, worn as a gill cover.
  tint(point, "#e79a78", smoothRise(0.78, 0.8, point.along) * (1 - smoothRise(0.86, 0.92, point.along)) * bandAround(point.up, -0.25, 0.4, 0.3) * 0.8);
}

// Lower fins: peach-red with a black line and the bright white front edge.
function paintBrookTroutLowerFin(point, colours) {
  tint(point, colours.pattern, 1);
  tint(point, "#f2a27e", smoothRise(0.3, 1, point.out) * 0.6);
  shade(point, 0.82 + 0.3 * rayPattern(point.across, 9));
  tint(point, "#14171a", smoothRise(0.76, 0.8, point.across));
  tint(point, "#ffffff", smoothRise(0.86, 0.89, point.across));
}

// Back fin: slate with wavy pale marks.
function paintBrookTroutBackFin(point, colours) {
  tint(point, colours.back, 1);
  shade(point, 0.95 + 0.4 * rayPattern(point.across, 10));
  tint(point, colours.fin, bandAround(Math.sin(point.out * 20 + Math.sin(point.across * 22) * 1.3), 1, 0.35, 0.35) * 0.8);
}

// Tail: slate with pale marks and a peach lower edge.
function paintBrookTroutTail(point, colours) {
  tint(point, colours.back, 1);
  tint(point, colours.flank, 0.6);
  tint(point, "#e79a78", smoothRise(0.1, 0.8, point.out) * 0.8);
  shade(point, 0.95 + 0.35 * rayPattern(point.across, 9));
  tint(point, "#1a2022", bandAround(Math.sin(point.out * 22 + Math.sin(point.across * 16)), 1, 0.3, 0.3) * 0.4);
}

const BROOK_TROUT = {
  profile: [[0, 0.046, 0.046, 0.014], [0.08, 0.047, 0.046, 0.024], [0.2, 0.066, 0.064, 0.038], [0.36, 0.1, 0.096, 0.058], [0.54, 0.122, 0.118, 0.07],
    [0.7, 0.118, 0.116, 0.072], [0.82, 0.096, 0.094, 0.064], [0.91, 0.066, 0.066, 0.048], [0.965, 0.038, 0.042, 0.032], [0.99, 0.018, 0.022, 0.018], [1, 0.004, 0.006, 0.006]],
  roughness: 0.36, metalness: 0.08,
  paintBody: paintBrookTrout,
  gill: { along: 0.765, height: -0.012, radius: 0.1, squash: 1 },
  mouth: { path: [[1, -0.004], [0.95, -0.02], [0.885, -0.04]], width: 0.0022, lip: "#f0c8a8" },
  ridges: [
    { side: "top", from: 0.46, to: 0.61, height: 0.1, lean: 0.045, curl: 1.2, shape: EDGE_SHAPES.soft, tile: "backFin", columns: 9, rows: 3, thickness: 0.009 },
    { side: "top", from: 0.165, to: 0.2, height: 0.036, lean: 0.04, curl: 1.3, shape: EDGE_SHAPES.adipose, tile: "adipose", columns: 5, rows: 2, thickness: 0.007 },
    { side: "bottom", from: 0.2, to: 0.31, height: 0.085, lean: 0.05, curl: 1.2, shape: EDGE_SHAPES.soft, tile: "lowerFin", columns: 9, rows: 3, thickness: 0.008 },
  ],
  pairs: [
    { along: 0.755, level: -48, length: 0.15, width: 0.07, fold: 30, droop: 32, shape: "leaf", tile: "lowerFin", columns: 8, rows: 3, thickness: 0.007 },
    { along: 0.46, level: -68, length: 0.12, width: 0.062, fold: 28, droop: 42, shape: "leaf", tile: "lowerFin", columns: 8, rows: 3, thickness: 0.007 },
  ],
  tail: { root: 0.044, columns: 7, rows: 4, thickness: 0.012, curl: 1.25, shape: [[0, 0.145, 0], [0.4, 0.148, 0.055], [0.8, 0.165, 0.11], [1, 0.165, 0.135]] },
  domes: [{ along: 0.9, level: 24, radius: 0.0225, bulge: 0.5, sink: 0.12, rings: 3, tile: "eye" }],
  tiles: {
    backFin: paintBrookTroutBackFin,
    adipose: plainFin("#46534e", "#e79a78", 3),
    lowerFin: paintBrookTroutLowerFin,
    tail: paintBrookTroutTail,
    eye: eyeTile("#8a6a34", "#f2cf7a", 0.5),
  },
};

/* ------------------------------------------------------------------ */
/* Troutbreak Perfected: a rainbow trout with Outbreak Perfected's SIVA */
/* ------------------------------------------------------------------ */

// Skin: the rainbow trout's blue-green back, silver side and rose band, with
// SIVA spreading back from the shoulder: black triangles, red-hot seams and
// circuit lines along the band. The trout's own black specks fill the rest.
function paintRainbowTrout(kit, point, colours) {
  tint(point, colours.belly, 1);
  tint(point, colours.flank, smoothRise(-0.75, -0.3, point.up));
  tint(point, colours.back, smoothRise(0.24, 0.6, point.up));
  const band = bandAround(point.up, 0.0, 0.13, 0.24) * smoothRise(0.0, 0.1, point.along) * (1 - smoothRise(0.91, 0.95, point.along));
  tint(point, colours.pattern, band * 0.92);
  const facets = trianglePattern(kit, point.along, point.round, 0.046, point.seed);
  const front = kit.valueNoise(point.along * 16, point.round * 26, point.seed + 2) * 0.24;
  const spread = smoothRise(0.4, 0.46, point.along + front - 0.12) * (1 - smoothRise(0.84, 0.88, point.along)) * smoothRise(0.33, 0.4, point.up);
  const isGrown = smoothRise(0.1, 0.16, facets.cell + spread - 0.6) * spread;
  if (point.up > -0.3 && point.along < 0.93 && isGrown < 0.5) {
    const isOnBack = smoothRise(-0.1, 0.3, point.up);
    tint(point, "#0f1214", (1 - smoothRise(0.7, 1, spotDistance(kit, point.along, point.round, 0.023, 0.42 + isOnBack * 0.3, point.seed + 9, -2, 9))) * 0.95);
  }
  if (isGrown > 0) {
    tint(point, "#101113", isGrown * 0.93);
    shade(point, 1 + facets.cell * 1.4 * isGrown);
    const seam = (1 - smoothRise(0.03, 0.12, facets.edge)) * isGrown;
    const heat = smoothRise(0.35, 0.65, kit.valueNoise(point.along * 30, point.round * 34, point.seed + 6));
    tint(point, "#8e1512", seam);
    tint(point, "#ff3a2c", seam * heat);
    lightUp(point, "#f0180f", seam * heat);
  }
  const isHot = smoothRise(0.3, 0.75, point.along);
  const circuit = bandAround(Math.sin((point.round - 0.002) * 420), 1, 0.12, 0.2) * smoothRise(0.7, 1, band) * isHot;
  tint(point, "#ff7464", circuit * 0.8);
  lightUp(point, "#ff2418", circuit * 0.6);
}

// Fins: smoky with rows of black specks and a red edge.
function paintRainbowTroutFin(point, colours, kit) {
  tint(point, colours.fin, 1);
  shade(point, 0.8 + 0.4 * rayPattern(point.across, 9));
  tint(point, "#0f1214", 1 - smoothRise(0.7, 1, spotDistance(kit, point.across * 0.9, point.out, 0.15, 0.8, 5, 0, 9)));
  const edge = smoothRise(0.88, 0.95, point.out);
  tint(point, "#ff3a30", edge);
  lightUp(point, "#d0140f", edge * 0.7);
}

// Its tail fin: the same, on a paler ground, so it stands out on a dark bank.
function paintRainbowTroutTail(point, colours, kit) {
  tint(point, "#a9a3a6", 1);
  shade(point, 0.85 + 0.35 * rayPattern(point.across, 9));
  tint(point, "#0f1214", 1 - smoothRise(0.7, 1, spotDistance(kit, point.across * 0.9, point.out, 0.15, 0.8, 5, 0, 9)));
  const edge = smoothRise(0.8, 0.92, point.out);
  tint(point, "#ff3a30", edge);
  lightUp(point, "#d0140f", edge * 0.7);
}

const RAINBOW_TROUT = {
  profile: [[0, 0.043, 0.043, 0.014], [0.08, 0.045, 0.044, 0.024], [0.2, 0.068, 0.066, 0.038], [0.36, 0.108, 0.106, 0.058], [0.54, 0.134, 0.132, 0.071],
    [0.7, 0.128, 0.126, 0.072], [0.82, 0.102, 0.098, 0.063], [0.91, 0.07, 0.066, 0.047], [0.965, 0.04, 0.04, 0.031], [0.99, 0.019, 0.02, 0.017], [1, 0.004, 0.005, 0.006]],
  roughness: 0.3, metalness: 0.2,
  paintBody: paintRainbowTrout,
  gill: { along: 0.775, height: -0.006, radius: 0.1, squash: 1 },
  mouth: { path: [[1, -0.002], [0.95, -0.016], [0.9, -0.032]], width: 0.002, lip: "#e8d8d4" },
  ridges: [
    { side: "top", from: 0.45, to: 0.6, height: 0.105, lean: 0.045, curl: 1.2, shape: EDGE_SHAPES.soft, tile: "darkFin", columns: 9, rows: 3, thickness: 0.009 },
    { side: "top", from: 0.165, to: 0.2, height: 0.036, lean: 0.04, curl: 1.3, shape: EDGE_SHAPES.adipose, tile: "darkFin", columns: 5, rows: 2, thickness: 0.007 },
    { side: "bottom", from: 0.2, to: 0.31, height: 0.085, lean: 0.05, curl: 1.2, shape: EDGE_SHAPES.soft, tile: "paleFin", columns: 9, rows: 3, thickness: 0.008 },
  ],
  pairs: [
    { along: 0.765, level: -48, length: 0.14, width: 0.064, fold: 30, droop: 30, shape: "leaf", tile: "paleFin", columns: 8, rows: 3, thickness: 0.007 },
    { along: 0.45, level: -68, length: 0.11, width: 0.056, fold: 28, droop: 42, shape: "leaf", tile: "paleFin", columns: 8, rows: 3, thickness: 0.007 },
  ],
  tail: { root: 0.041, columns: 8, rows: 4, thickness: 0.012, curl: 1.25, shape: [[0, 0.115, 0], [0.4, 0.13, 0.055], [0.8, 0.172, 0.125], [1, 0.19, 0.16]] },
  domes: [{ along: 0.9, level: 24, radius: 0.0225, bulge: 0.5, sink: 0.12, rings: 3, tile: "eye" }],
  tiles: {
    darkFin: paintRainbowTroutFin,
    paleFin: plainFin("#a9a3a6", "#c8474e", 8),
    tail: paintRainbowTroutTail,
    eye: eyeTile("#c23a30", "#ffd0c0", 0.5),
  },
};

/* ------------------------------------------------------------------ */
/* Herring Apparent: a herring in the Heir Apparent's hot gunmetal      */
/* ------------------------------------------------------------------ */

// Skin: big loose scales like steel plates, dark blue-green gunmetal above
// and bright silver below, with glowing vents behind the gills.
function paintHerring(kit, point, colours) {
  tint(point, colours.belly, 1);
  tint(point, colours.flank, smoothRise(-0.95, -0.5, point.up));
  tint(point, "#7fa3a6", bandAround(point.up, 0.34, 0.06, 0.16) * 0.8);
  tint(point, colours.back, smoothRise(0.3, 0.6, point.up));
  shade(point, 1 + bandAround(point.up, 0.12, 0.05, 0.2) * 0.12);
  const isBody = 1 - smoothRise(0.775, 0.785, point.along);
  const scale = scalePattern(point.along, point.round + 1, 0.036);
  shade(point, 1 + (scale - 0.45) * 0.3 * isBody);
  tint(point, "#20292c", (1 - smoothRise(0.03, 0.13, scale)) * 0.6 * isBody);
  // Three hot vents in the back plate, as along the gun's barrel.
  for (const vent of [0.735, 0.7, 0.665]) {
    const distance = distanceToPath(point.along, point.round, [[vent, 0.04], [vent - 0.016, 0.075]]);
    tint(point, "#0c0e10", bandAround(distance, 0, 0.0065, 0.004));
    const heat = bandAround(distance, 0, 0.0028, 0.004);
    tint(point, "#ffb04a", heat);
    lightUp(point, "#ff7a1c", heat);
  }
}

// Fins: gunmetal with a hot orange root.
function paintHerringFin(point, colours) {
  tint(point, colours.fin, 1);
  tint(point, "#9fb0b4", smoothRise(0.2, 0.7, point.out) * 0.55);
  shade(point, 0.75 + 0.4 * rayPattern(point.across, 9));
  tint(point, "#2c363b", smoothRise(0.86, 1, point.out) * 0.5);
}

const HERRING = {
  profile: [[0, 0.026, 0.026, 0.01], [0.07, 0.032, 0.032, 0.017], [0.2, 0.06, 0.064, 0.03], [0.36, 0.093, 0.108, 0.045], [0.54, 0.108, 0.13, 0.054],
    [0.7, 0.1, 0.122, 0.055], [0.82, 0.08, 0.094, 0.049], [0.91, 0.055, 0.062, 0.037], [0.965, 0.034, 0.036, 0.025], [0.99, 0.018, 0.017, 0.014], [1, 0.006, 0.003, 0.005]],
  roughness: 0.28, metalness: 0.25,
  paintBody: paintHerring,
  gill: { along: 0.78, height: -0.012, radius: 0.09, squash: 1, glow: "#ff8a2a" },
  mouth: { path: [[1, 0.008], [0.965, -0.006], [0.935, -0.026]], width: 0.002, lip: "#eef4f4" },
  ridges: [
    { side: "top", from: 0.42, to: 0.54, height: 0.095, lean: 0.045, curl: 1.2, shape: EDGE_SHAPES.soft, tile: "fin", columns: 9, rows: 3, thickness: 0.008 },
    { side: "bottom", from: 0.12, to: 0.26, height: 0.035, lean: 0.03, curl: 1.2, shape: EDGE_SHAPES.low, tile: "fin", columns: 9, rows: 2, thickness: 0.006 },
  ],
  pairs: [
    { along: 0.765, level: -58, length: 0.12, width: 0.045, fold: 24, droop: 24, shape: "leaf", tile: "fin", columns: 8, rows: 3, thickness: 0.006 },
    { along: 0.44, level: -74, length: 0.065, width: 0.034, fold: 22, droop: 34, shape: "leaf", tile: "fin", columns: 7, rows: 2, thickness: 0.005 },
  ],
  tail: { root: 0.024, columns: 9, rows: 4, thickness: 0.009, curl: 1.15, shape: [[0, 0.07, 0], [0.35, 0.105, 0.05], [0.75, 0.175, 0.13], [1, 0.215, 0.18]] },
  domes: [{ along: 0.905, level: 14, radius: 0.026, bulge: 0.45, sink: 0.12, rings: 3, tile: "eye" }],
  tiles: {
    fin: paintHerringFin,
    tail: paintHerringFin,
    eye: eyeTile("#dfe6e4", "#ffb765", 0.48),
  },
};

/* ------------------------------------------------------------------ */
/* Anarchovy: an anchovy in Anarchy's sand shell, crackling with Arc    */
/* ------------------------------------------------------------------ */

// A jagged lightning line: how far `height` is from it at `along`.
function boltDistance(kit, along, height, step, reach, seed) {
  const position = along / step;
  const index = Math.floor(position);
  const from = (kit.cellHash(index, 3, seed) - 0.5) * reach;
  const to = (kit.cellHash(index + 1, 3, seed) - 0.5) * reach;
  const slope = (to - from) / step;
  return Math.abs(height - from - (to - from) * (position - index)) / Math.sqrt(1 + slope * slope);
}

// Skin: a blue-green back with a sand-coloured shell along its ridge, the
// bright silver stripe with lightning in it, and a pale belly.
function paintAnchovy(kit, point, colours) {
  tint(point, colours.belly, 1);
  tint(point, colours.flank, smoothRise(-0.7, -0.35, point.up) * 0.8);
  tint(point, colours.pattern, smoothRise(0.3, 0.46, point.up));
  tint(point, colours.back, smoothRise(0.84, 0.9, point.up));
  const scale = scalePattern(point.along, point.round + 1, 0.03);
  const isBody = 1 - smoothRise(0.73, 0.75, point.along);
  shade(point, 1 + (scale - 0.5) * 0.16 * isBody);
  const stripe = bandAround(point.up, 0.12, 0.17, 0.1) * (1 - smoothRise(0.75, 0.79, point.along));
  tint(point, "#ffffff", stripe * 0.9);
  tint(point, "#1f4a55", bandAround(point.up, 0.37, 0.03, 0.06) * isBody * 0.6);
  if (point.along < 0.76) {
    const middle = point.round - 0.006;
    const main = boltDistance(kit, point.along, middle, 0.027, 0.034, point.seed);
    const branch = boltDistance(kit, point.along + 0.01, middle, 0.019, 0.06, point.seed + 5);
    const isBranching = smoothRise(0.45, 0.55, kit.valueNoise(point.along * 14, 2, point.seed));
    const spark = Math.max(bandAround(main, 0, 0.0018, 0.003), bandAround(branch, 0, 0.0008, 0.0025) * isBranching * 0.8);
    tint(point, "#7fd4ff", bandAround(main, 0, 0.001, 0.014) * 0.55);
    tint(point, "#2aa2ff", spark);
    lightUp(point, "#3fb4ff", spark);
    lightUp(point, "#1c5fb0", bandAround(main, 0, 0.001, 0.014) * 0.5);
  }
  // White Fallen paint on the gill cover.
  for (const mark of [[[0.85, 0.028], [0.83, 0.002]], [[0.866, 0.022], [0.85, -0.004]]]) {
    tint(point, "#fbfbf4", bandAround(distanceToPath(point.along, point.height, mark), 0, 0.003, 0.002) * 0.9);
  }
}

// Fins: clear sand-coloured with darker tips.
function paintAnchovyFin(point, colours) {
  tint(point, colours.fin, 1);
  shade(point, 0.78 + 0.4 * rayPattern(point.across, 9));
  tint(point, "#4a4436", smoothRise(0.7, 1, point.out) * 0.7);
}

// The long lower jaw, hinged far behind the eye and hanging a little open.
function addAnchovyJaw(kit, sketch, placerFor) {
  addSheet(sketch, 10, 6, (across, out) => {
    const turn = across * HALF_TURN * 2;
    const reach = kit.lerp(0.3, 0.462, out);
    const girth = Math.sqrt(Math.max(1 - out * out * out, 0));
    return [reach, -0.0395 + 0.006 * out + Math.sin(turn) * 0.009 * girth, Math.cos(turn) * kit.lerp(0.031, 0.017, out) * girth];
  }, placerFor("jaw"), [0, 0, -1]);
}

const ANCHOVY = {
  profile: [[0, 0.02, 0.02, 0.009], [0.07, 0.025, 0.025, 0.015], [0.22, 0.045, 0.047, 0.028], [0.4, 0.064, 0.069, 0.041], [0.58, 0.07, 0.076, 0.047],
    [0.74, 0.066, 0.066, 0.046], [0.82, 0.06, 0.046, 0.043], [0.91, 0.048, 0.031, 0.036], [0.96, 0.034, 0.021, 0.026], [0.988, 0.02, 0.013, 0.016], [1, 0.006, 0.005, 0.006]],
  roughness: 0.3, metalness: 0.15,
  paintBody: paintAnchovy,
  gill: { along: 0.765, height: 0, radius: 0.075, squash: 1 },
  mouth: { path: [[0.975, -0.017], [0.9, -0.0255], [0.815, -0.034]], width: 0.003, lip: "#f2ead8" },
  ridges: [
    { side: "top", from: 0.44, to: 0.55, height: 0.085, lean: 0.045, curl: 1.2, shape: EDGE_SHAPES.soft, tile: "fin", columns: 9, rows: 3, thickness: 0.007 },
    { side: "bottom", from: 0.19, to: 0.32, height: 0.05, lean: 0.03, curl: 1.2, shape: EDGE_SHAPES.soft, tile: "fin", columns: 9, rows: 2, thickness: 0.006 },
  ],
  pairs: [
    { along: 0.745, level: -52, length: 0.1, width: 0.036, fold: 24, droop: 24, shape: "leaf", tile: "fin", columns: 8, rows: 3, thickness: 0.005 },
    { along: 0.54, level: -72, length: 0.055, width: 0.03, fold: 22, droop: 34, shape: "leaf", tile: "fin", columns: 7, rows: 2, thickness: 0.005 },
  ],
  tail: { root: 0.018, columns: 9, rows: 4, thickness: 0.008, curl: 1.15, shape: [[0, 0.06, 0], [0.35, 0.09, 0.042], [0.75, 0.155, 0.11], [1, 0.19, 0.15]] },
  domes: [{ along: 0.93, level: 16, radius: 0.0255, bulge: 0.42, sink: 0.12, rings: 3, tile: "eye" }],
  addExtras: addAnchovyJaw,
  tiles: {
    fin: paintAnchovyFin,
    tail: paintAnchovyFin,
    jaw: plainFin("#e9e2cd", "#d6c8a4", 1),
    eye: eyeTile("#e4e8e2", "#7fd0ff", 0.52),
  },
};

/* ------------------------------------------------------------------ */
/* Tuna's Howl: a yellowfin tuna in Luna's Howl's teal and gold         */
/* ------------------------------------------------------------------ */

// 1 inside a crescent moon round [middleX, middleY], open towards the head.
function crescentShape(positionX, positionY, middleX, middleY, radius) {
  const outer = Math.hypot(positionX - middleX, positionY - middleY);
  const inner = Math.hypot(positionX - middleX - radius * 0.5, positionY - middleY - radius * 0.12);
  return (1 - smoothRise(radius - 0.003, radius + 0.001, outer)) * smoothRise(radius * 0.8 - 0.001, radius * 0.8 + 0.003, inner);
}

// Skin: deep teal back with the gun's gold tiger stripes, the yellowfin's
// gold band, a silver belly with broken pale bars, and a glowing moon on
// the dark shoulder.
function paintTuna(kit, point, colours) {
  tint(point, colours.belly, 1);
  tint(point, colours.flank, smoothRise(-0.75, -0.2, point.up));
  if (point.up < 0) {
    const bars = bandAround(Math.sin(point.along * 150), 1, 0.25, 0.4);
    const broken = smoothRise(0.35, 0.55, kit.valueNoise(point.along * 40, point.round * 70, point.seed));
    tint(point, "#ffffff", bars * broken * 0.65 * (1 - smoothRise(0.68, 0.74, point.along)));
  }
  const backEdge = 0.24 + 0.1 * smoothRise(0.6, 0.95, point.along);
  tint(point, colours.back, smoothRise(backEdge, backEdge + 0.14, point.up));
  tint(point, "#0f2f3a", smoothRise(0.65, 1, point.up) * 0.75);
  tint(point, "#2f8f96", bandAround(point.up, 0.5, 0.03, 0.12) * 0.55);
  const band = bandAround(point.up, 0.17, 0.09, 0.08) * smoothRise(0.03, 0.12, point.along) * (1 - smoothRise(0.84, 0.92, point.along));
  tint(point, colours.pattern, band);
  shade(point, 1 + bandAround(point.up, 0.19, 0.02, 0.05) * band * 0.2);
  // Tiger stripes, slanting up and back from the gold band.
  if (point.up > 0.2) {
    const slanted = (point.along + point.round * 0.75) / 0.062;
    const wobble = (kit.valueNoise(point.along * 30, point.round * 40, point.seed) - 0.5) * 0.35;
    const taper = 0.17 * (1 - smoothRise(0.3, 0.92, point.up)) + 0.02;
    const stripe = bandAround(slanted + wobble - Math.round(slanted + wobble), 0, taper, 0.07);
    const reach = smoothRise(0.1, 0.2, point.along) * (1 - smoothRise(0.61, 0.65, point.along)) * (1 - smoothRise(0.84, 0.95, point.up));
    tint(point, "#e9b64c", stripe * reach);
  }
  // The head: fluted silver, like the gun's cylinder.
  const cheek = smoothRise(0.755, 0.765, point.along) * (1 - smoothRise(0.86, 0.9, point.along)) * bandAround(point.up, -0.22, 0.3, 0.12);
  if (cheek > 0) {
    tint(point, "#cfd6da", cheek * 0.8);
    shade(point, 1 - bandAround(Math.sin(point.round * 170), 1, 0.2, 0.4) * cheek * 0.28);
  }
  const moon = crescentShape(point.along, point.round, 0.69, 0.078, 0.034);
  tint(point, "#fff3c4", moon);
  lightUp(point, "#ffe08a", moon * 0.85);
}

// The long yellow fins: gold, deeper at the root.
function paintTunaSickle(point, colours) {
  tint(point, "#f0ac18", 1);
  tint(point, colours.fin, smoothRise(0.05, 0.4, point.out));
  tint(point, "#fff09a", smoothRise(0.6, 1, point.out) * 0.6);
  shade(point, 0.92 + 0.14 * rayPattern(point.across, 6));
  lightUp(point, "#b07a00", smoothRise(0.1, 1, point.out) * 0.6);
}

// Finlets: yellow edged in black.
function paintTunaFinlet(point, colours) {
  tint(point, colours.fin, 1);
  tint(point, "#0c1214", Math.max(smoothRise(0.7, 0.8, point.out), 1 - smoothRise(0.1, 0.2, point.across)));
}

// Tail: teal at the root running to gold along the rear edge.
function paintTunaTail(point, colours) {
  tint(point, colours.back, 1);
  tint(point, "#ffd24a", smoothRise(0.35, 0.8, point.out) * (1 - point.across * 0.3));
  lightUp(point, "#8a5c00", smoothRise(0.5, 1, point.out) * 0.6);
  shade(point, 0.9 + 0.22 * rayPattern(point.across, 8));
}

// Adds the finlets behind both long fins and the keel on each side of the
// tail stalk.
function addTunaExtras(kit, sketch, placerFor) {
  for (const side of ["top", "bottom"]) {
    for (let index = 0; index < 7; index += 1) {
      const from = 0.075 + index * 0.042;
      const finlet = { side, from, to: from + 0.026, height: 0.026, lean: 0.03, curl: 1.3, shape: [[0, 0.35], [1, 1]], columns: 2, rows: 1, thickness: 0.004 };
      addRidge(sketch, kit, TUNA, finlet, placerFor("finlet"));
    }
  }
  for (const side of [1, -1]) {
    addLump(sketch, [-0.445, 0, side * 0.013], [0.05, 0.005, 0.014], 8, 5, placerFor("keel"));
  }
}

const TUNA = {
  profile: [[0, 0.016, 0.016, 0.01], [0.05, 0.017, 0.017, 0.012], [0.14, 0.036, 0.036, 0.024], [0.28, 0.084, 0.086, 0.055], [0.45, 0.132, 0.138, 0.088], [0.6, 0.148, 0.153, 0.102],
    [0.74, 0.137, 0.136, 0.1], [0.85, 0.105, 0.1, 0.081], [0.93, 0.066, 0.062, 0.053], [0.975, 0.034, 0.032, 0.029], [0.993, 0.015, 0.015, 0.014], [1, 0.004, 0.004, 0.005]],
  roughness: 0.24, metalness: 0.3,
  paintBody: paintTuna,
  gill: { along: 0.75, height: -0.012, radius: 0.115, squash: 1 },
  mouth: { path: [[1, -0.004], [0.955, -0.018], [0.915, -0.038]], width: 0.0024, lip: "#e6ecec" },
  ridges: [
    { side: "top", from: 0.53, to: 0.73, height: 0.085, lean: 0.075, curl: 1.25, shape: [[0, 0.12], [0.35, 0.3], [0.7, 0.62], [0.92, 1], [1, 0.9]], tile: "firstFin", columns: 9, rows: 3, thickness: 0.008 },
    { side: "top", from: 0.405, to: 0.49, height: 0.24, lean: 0.19, curl: 1.7, shape: EDGE_SHAPES.sickle, tile: "sickle", columns: 7, rows: 6, thickness: 0.01 },
    { side: "bottom", from: 0.385, to: 0.47, height: 0.24, lean: 0.19, curl: 1.7, shape: EDGE_SHAPES.sickle, tile: "sickle", columns: 7, rows: 6, thickness: 0.01 },
  ],
  pairs: [
    { along: 0.745, level: 2, length: 0.27, width: 0.055, fold: 18, droop: 3, shape: "sickle", tile: "firstFin", columns: 6, rows: 4, thickness: 0.009 },
    { along: 0.66, level: -72, length: 0.09, width: 0.04, fold: 24, droop: 30, shape: "leaf", tile: "sickle", columns: 5, rows: 2, thickness: 0.006 },
  ],
  tail: { root: 0.015, columns: 7, rows: 7, thickness: 0.012, curl: 1.75, shape: [[0, 0.05, 0], [0.3, 0.056, 0.045], [0.65, 0.09, 0.13], [1, 0.19, 0.245]] },
  domes: [{ along: 0.905, level: 14, radius: 0.023, bulge: 0.4, sink: 0.12, rings: 3, tile: "eye" }],
  addExtras: addTunaExtras,
  tiles: {
    firstFin: plainFin("#1d5560", "#3f8f92", 9),
    sickle: paintTunaSickle,
    finlet: paintTunaFinlet,
    tail: paintTunaTail,
    keel: plainFin("#15424c", "#1f5f68", 1),
    eye: eyeTile("#d9dcd2", "#ffd24a", 0.52),
  },
};

/* ------------------------------------------------------------------ */
/* The Last Swordfish: a swordfish in The Last Word's black and gold    */
/* ------------------------------------------------------------------ */

// Skin: black-bronze above with a gold strap along the ridge and engraving
// under it, silver-grey below, and a sword gilded on top.
function paintSwordfish(kit, point, colours) {
  tint(point, colours.belly, 1);
  tint(point, colours.flank, smoothRise(-0.72, -0.15, point.up));
  tint(point, colours.back, smoothRise(-0.12, 0.32, point.up));
  tint(point, "#6a5470", bandAround(point.up, 0.2, 0.05, 0.16) * 0.55);
  const bill = smoothRise(0.7, 0.74, point.along);
  tint(point, "#1a1718", bill * smoothRise(-0.5, 0, point.up));
  // The strap: gold from the sword's tip to the back fin, with dark slots.
  const strapEdge = 0.85 - bill * 0.4;
  const strap = smoothRise(strapEdge, strapEdge + 0.05, point.up) * smoothRise(0.6, 0.63, point.along);
  tint(point, colours.pattern, strap);
  lightUp(point, "#7a4a08", strap * 0.5);
  if (strap > 0 && point.along > 0.72) {
    const slot = point.along / 0.03;
    tint(point, "#1c1408", bandAround(slot - Math.round(slot), 0, 0.26, 0.06) * smoothRise(0.86, 0.94, point.up) * strap);
  }
  // Engraved scrolls on the shoulder, two rows of curling lines.
  const scrollArea = smoothRise(0.36, 0.42, point.up) * (1 - smoothRise(0.74, 0.8, point.up)) * smoothRise(0.2, 0.34, point.along) * (1 - smoothRise(0.56, 0.6, point.along));
  if (scrollArea > 0) {
    const wave = Math.sin(point.along * 105) * 0.012;
    const line = Math.min(Math.abs(point.round - 0.062 - wave), Math.abs(point.round - 0.062 + wave));
    const beads = Math.hypot(((point.along * 105) / HALF_TURN - Math.floor((point.along * 105) / HALF_TURN) - 0.5) * 0.03, point.round - 0.062);
    const engraving = Math.max(bandAround(line, 0, 0.0012, 0.0025), bandAround(beads, 0, 0.002, 0.002)) * scrollArea;
    tint(point, "#f0c050", engraving);
    lightUp(point, "#e09a20", engraving * 0.75);
  }
}

// The tall back fin: black with a gold front edge.
function paintSwordfishFin(point, colours) {
  tint(point, colours.fin, 1);
  tint(point, "#6a5470", smoothRise(0.3, 1, point.out) * 0.35);
  shade(point, 0.85 + 0.3 * rayPattern(point.across, 7));
  const edge = smoothRise(0.84, 0.88, point.across);
  tint(point, colours.pattern, edge);
  lightUp(point, "#b87814", edge * 0.5);
}

// Tail and side fins: the grip's walnut, with grain, gold in front.
function paintSwordfishWood(point, colours, kit) {
  tint(point, "#8f5a34", 1);
  const grain = kit.valueNoise(point.across * 16, point.out * 2.4, 12);
  shade(point, 0.7 + grain * 0.7);
  tint(point, "#1c1412", (1 - smoothRise(0.05, 0.4, point.out)) * 0.8);
  tint(point, colours.pattern, smoothRise(0.86, 0.9, point.across));
}

// Adds the short pointed lower jaw and the wide keel on each side of the tail.
function addSwordfishExtras(kit, sketch, placerFor) {
  addLump(sketch, [0.185, -0.0275, 0], [0.066, 0.0095, 0.02], 8, 5, placerFor("jaw"));
  for (const side of [1, -1]) {
    addLump(sketch, [-0.415, 0, side * 0.016], [0.085, 0.006, 0.021], 8, 5, placerFor("keel"));
  }
}

const SWORDFISH = {
  profile: [[0, 0.019, 0.019, 0.013], [0.06, 0.022, 0.022, 0.017], [0.16, 0.046, 0.046, 0.034], [0.3, 0.083, 0.083, 0.058], [0.44, 0.103, 0.103, 0.073], [0.54, 0.102, 0.101, 0.074],
    [0.62, 0.08, 0.08, 0.063], [0.68, 0.052, 0.055, 0.046], [0.725, 0.027, 0.024, 0.031], [0.765, 0.0145, 0.0095, 0.024], [0.84, 0.009, 0.007, 0.019], [0.92, 0.0065, 0.005, 0.0135], [0.98, 0.004, 0.0035, 0.007], [1, 0.002, 0.002, 0.002]],
  roughness: 0.26, metalness: 0.25,
  paintBody: paintSwordfish,
  gill: { along: 0.535, height: -0.006, radius: 0.085, squash: 1 },
  mouth: { path: [[0.75, -0.016], [0.7, -0.024], [0.655, -0.036]], width: 0.0025, lip: "#d8d2cc" },
  ridges: [
    { side: "top", from: 0.475, to: 0.6, height: 0.2, lean: 0.13, curl: 1.8, shape: [[0, 0.06], [0.3, 0.2], [0.6, 0.45], [0.85, 0.82], [1, 1]], tile: "backFin", columns: 8, rows: 6, thickness: 0.012 },
    { side: "top", from: 0.09, to: 0.125, height: 0.032, lean: 0.035, curl: 1.4, shape: EDGE_SHAPES.sickle, tile: "backFin", columns: 4, rows: 2, thickness: 0.006 },
    { side: "bottom", from: 0.22, to: 0.31, height: 0.1, lean: 0.08, curl: 1.6, shape: EDGE_SHAPES.sickle, tile: "backFin", columns: 6, rows: 4, thickness: 0.009 },
    { side: "bottom", from: 0.09, to: 0.125, height: 0.032, lean: 0.035, curl: 1.4, shape: EDGE_SHAPES.sickle, tile: "backFin", columns: 4, rows: 2, thickness: 0.006 },
  ],
  pairs: [
    { along: 0.53, level: -48, length: 0.2, width: 0.06, fold: 26, droop: 34, shape: "sickle", tile: "wood", columns: 6, rows: 4, thickness: 0.009 },
  ],
  tail: { root: 0.018, columns: 7, rows: 7, thickness: 0.013, curl: 1.8, shape: [[0, 0.055, 0], [0.3, 0.062, 0.045], [0.65, 0.1, 0.125], [1, 0.2, 0.235]] },
  domes: [{ along: 0.662, level: 12, radius: 0.0265, bulge: 0.42, sink: 0.12, rings: 3, tile: "eye" }],
  addExtras: addSwordfishExtras,
  tiles: {
    backFin: paintSwordfishFin,
    wood: paintSwordfishWood,
    tail: paintSwordfishWood,
    jaw: plainFin("#6f6a70", "#6f6a70", 1),
    keel: plainFin("#241d22", "#3a3036", 1),
    eye: eyeTile("#4f93cc", "#bfe2ff", 0.46),
  },
};

/* ------------------------------------------------------------------ */
/* Weever-C: a lesser weever in Weaver-C's cream, tan and orange        */
/* ------------------------------------------------------------------ */

// Skin: speckled sandy-brown back, cream lower flank with the launcher's
// thin panel lines, and its orange block behind the head.
function paintWeever(kit, point, colours) {
  tint(point, colours.belly, 1);
  tint(point, colours.flank, smoothRise(-0.35, 0.12, point.up) * 0.65);
  tint(point, colours.back, smoothRise(0.05, 0.5, point.up));
  tint(point, "#6d6147", smoothRise(0.6, 1, point.up) * 0.7);
  const speckles = spotDistance(kit, point.along, point.round, 0.0165, 0.62, point.seed, -9, 9);
  tint(point, "#4a3d28", (1 - smoothRise(0.6, 1.05, speckles)) * smoothRise(-0.12, 0.2, point.up) * 0.85);
  // Slanting rows down the flank, as weevers have.
  if (point.up < 0.2 && point.up > -0.85 && point.along < 0.74) {
    const slanted = (point.along - point.round * 0.8) / 0.06;
    tint(point, "#a3997f", bandAround(slanted - Math.round(slanted), 0, 0.018, 0.035) * 0.7);
  }
  const block = smoothRise(0.675, 0.68, point.along) * (1 - smoothRise(0.752, 0.758, point.along)) * smoothRise(0.1, 0.14, point.up) * (1 - smoothRise(0.72, 0.76, point.up));
  tint(point, colours.pattern, block);
  tint(point, "#5d5544", block * bandAround(point.up, 0.3, 0.008, 0.02) * 0.8);
  const cheek = smoothRise(0.79, 0.81, point.along) * bandAround(point.up, -0.1, 0.35, 0.2);
  tint(point, "#ece4cf", cheek * 0.5);
}

// The short first back fin: jet black with pale spine tips.
function paintWeeverSpines(point) {
  tint(point, "#0b0b0d", 1);
  tint(point, "#3a3a42", bandAround(rayPattern(point.across, 5), 1, 0.1, 0.12) * 0.7);
}

// Tail: sandy with a dark tip.
function paintWeeverTail(point, colours) {
  tint(point, colours.fin, 1);
  shade(point, 0.82 + 0.3 * rayPattern(point.across, 7));
  tint(point, "#1c1916", smoothRise(0.68, 0.8, point.out));
}

// The gill cover's venomous spine.
function addWeeverSpine(kit, sketch, placerFor) {
  for (const side of [1, -1]) {
    addLump(sketch, [0.272, 0.012, side * 0.0545], [0.026, 0.0032, 0.004], 6, 4, placerFor("spine"));
  }
}

const WEEVER_SPINES = [[0, 0.1], [0.1, 0.5], [0.2, 0.36], [0.3, 0.78], [0.4, 0.56], [0.5, 0.96], [0.6, 0.7], [0.7, 1], [0.8, 0.74], [0.9, 0.92], [1, 0.5]];

const WEEVER = {
  profile: [[0, 0.034, 0.034, 0.012], [0.08, 0.037, 0.038, 0.02], [0.24, 0.047, 0.056, 0.032], [0.42, 0.056, 0.076, 0.043], [0.6, 0.062, 0.094, 0.052],
    [0.76, 0.064, 0.1, 0.056], [0.87, 0.061, 0.084, 0.053], [0.94, 0.054, 0.056, 0.044], [0.978, 0.043, 0.03, 0.031], [0.994, 0.03, 0.012, 0.017], [1, 0.018, 0.001, 0.006]],
  roughness: 0.5, metalness: 0.03,
  paintBody: paintWeever,
  gill: { along: 0.765, height: -0.016, radius: 0.09, squash: 1 },
  mouth: { path: [[0.998, 0.024], [0.974, -0.006], [0.944, -0.036]], width: 0.003, lip: "#fff6e4" },
  ridges: [
    { side: "top", from: 0.71, to: 0.8, height: 0.078, lean: 0.02, curl: 1.2, shape: WEEVER_SPINES, isSpiny: true, tile: "spines", columns: 10, rows: 2, thickness: 0.008 },
    { side: "top", from: 0.09, to: 0.68, height: 0.044, lean: 0.03, curl: 1.2, shape: EDGE_SHAPES.low, tile: "longFin", columns: 16, rows: 2, thickness: 0.007 },
    { side: "bottom", from: 0.09, to: 0.64, height: 0.042, lean: 0.03, curl: 1.2, shape: EDGE_SHAPES.low, tile: "longFin", columns: 16, rows: 2, thickness: 0.007 },
  ],
  pairs: [
    { along: 0.755, level: -30, length: 0.14, width: 0.075, fold: 34, droop: 24, shape: "fan", tile: "sideFin", columns: 9, rows: 3, thickness: 0.007 },
    { along: 0.83, level: -76, length: 0.07, width: 0.034, fold: 24, droop: 40, shape: "leaf", tile: "sideFin", columns: 7, rows: 2, thickness: 0.006 },
  ],
  tail: { root: 0.031, columns: 7, rows: 4, thickness: 0.01, curl: 1.2, shape: [[0, 0.15, 0], [0.4, 0.155, 0.045], [0.8, 0.16, 0.088], [1, 0.15, 0.108]] },
  domes: [
    { along: 0.915, level: 52, turnUp: 0.1, radius: 0.0265, bulge: 0.75, sink: 0.25, rings: 3, tile: "lid" },
    { along: 0.919, level: 50, turnUp: 0.1, radius: 0.021, bulge: 0.75, sink: -0.2, rings: 3, tile: "eye" },
  ],
  addExtras: addWeeverSpine,
  tiles: {
    spines: paintWeeverSpines,
    longFin: plainFin("#b7a67c", "#e9dfc2", 24),
    sideFin: plainFin("#c7a672", "#f0e4c6", 9),
    tail: paintWeeverTail,
    spine: plainFin("#efe6cf", "#cdbd94", 1),
    lid: plainFin("#a08d62", "#a08d62", 1),
    eye: eyeTile("#5d7a5a", "#e8c25a", 0.45),
  },
};

/* ------------------------------------------------------------------ */
/* The Long Goby: a round goby in The Long Goodbye's green and walnut   */
/* ------------------------------------------------------------------ */

// Skin: dark green gunmetal, blotched and mottled, with three pale slits on
// the flank like the ones in the rifle's magazine.
function paintGoby(kit, point, colours) {
  tint(point, colours.belly, 1);
  tint(point, colours.flank, smoothRise(-0.85, -0.35, point.up));
  tint(point, colours.back, smoothRise(0, 0.75, point.up));
  const coarse = kit.valueNoise(point.along * 26, point.round * 30 + 9, point.seed);
  const fine = kit.valueNoise(point.along * 80, point.round * 90 + 9, point.seed + 3);
  tint(point, "#75806a", smoothRise(0.5, 0.8, fine) * 0.4 * smoothRise(-0.7, -0.2, point.up));
  tint(point, "#1a201b", smoothRise(0.52, 0.68, coarse) * 0.6 * smoothRise(-0.6, -0.1, point.up));
  // A row of dark blotches along the middle.
  const blotch = (point.along - 0.05) / 0.115;
  if (point.along < 0.7) {
    const distance = Math.hypot((blotch - Math.round(blotch)) * 0.115, (point.round - 0.004) * 0.9);
    tint(point, "#12170f", bandAround(distance, 0, 0.02, 0.02) * 0.85);
  }
  for (const slit of [0.71, 0.682, 0.654]) {
    const distance = distanceToPath(point.along, point.round, [[slit + 0.007, 0.062], [slit - 0.007, 0.032]]);
    tint(point, "#0e120f", bandAround(distance, 0, 0.0065, 0.003));
    tint(point, "#eef0e6", bandAround(distance, 0, 0.0035, 0.002));
  }
  // Walnut cheeks, like the rifle's stock.
  const cheek = smoothRise(0.77, 0.79, point.along) * (1 - smoothRise(0.9, 0.97, point.along)) * bandAround(point.up, -0.3, 0.34, 0.25);
  tint(point, "#6d4128", cheek * 0.6);
}

// First back fin: walnut bands with the round goby's black spot at the rear.
function paintGobyFirstFin(point) {
  tint(point, "#7c4c2e", 1);
  tint(point, "#c99a6a", bandAround(Math.sin(point.out * 13), 1, 0.3, 0.3) * 0.7);
  shade(point, 0.82 + 0.3 * rayPattern(point.across, 6));
  const distance = Math.hypot((point.across - 0.24) * 1.15, (point.out - 0.55) * 0.8);
  tint(point, "#e8dcae", bandAround(distance, 0, 0.2, 0.05));
  tint(point, "#050505", bandAround(distance, 0, 0.145, 0.04));
}

// Other fins: walnut with darker bands.
function paintGobyFin(point) {
  tint(point, "#7c4e31", 1);
  tint(point, "#c78f5e", smoothRise(0.2, 1, point.out) * 0.7);
  shade(point, 0.75 + 0.42 * rayPattern(point.across, 11));
  tint(point, "#24150d", bandAround(Math.sin(point.out * 20), 1, 0.3, 0.4) * 0.5);
}

// An eye like the rifle's scope: a steel ring round coated glass.
function paintGobyEye(point) {
  const paintGlass = eyeTile("#3f8f7c", "#b4f0dc", 0.4);
  paintGlass(point);
  tint(point, "#7a56c8", bandAround(point.out, 0.68, 0.04, 0.08) * 0.6);
  tint(point, "#6f7a72", smoothRise(0.78, 0.84, point.out));
  tint(point, "#20271f", smoothRise(0.92, 0.98, point.out));
}

// Adds the thick lips and the sucker disc under the belly.
function addGobyExtras(kit, sketch, placerFor) {
  addLump(sketch, [0.468, -0.002, 0], [0.036, 0.014, 0.05], 12, 6, placerFor("lip"));
  addLump(sketch, [0.46, -0.026, 0], [0.034, 0.013, 0.046], 12, 6, placerFor("lip"));
  const disc = { columns: 10, rows: 3, thickness: 0.006 };
  addFin(sketch, disc, (across, out) => {
    const turn = (across - 0.5) * HALF_TURN * 1.15;
    const reach = 0.105 * out;
    return [0.235 - Math.cos(turn) * reach, -0.083 - 0.026 * Math.sin(out * HALF_TURN * 0.5) + 0.03 * Math.sin(turn) * Math.sin(turn) * out, Math.sin(turn) * (0.02 + reach * 0.55)];
  }, [0, 1, 0], placerFor("sideFin"));
}

const GOBY_SPINES = [[0, 0.5], [0.12, 0.74], [0.3, 0.86], [0.55, 1], [0.8, 0.98], [1, 0.62]];

const GOBY = {
  profile: [[0, 0.036, 0.034, 0.016], [0.08, 0.04, 0.038, 0.026], [0.24, 0.058, 0.055, 0.042], [0.42, 0.078, 0.076, 0.06], [0.6, 0.096, 0.09, 0.08],
    [0.74, 0.106, 0.092, 0.098], [0.85, 0.102, 0.082, 0.1], [0.92, 0.078, 0.066, 0.085], [0.965, 0.046, 0.046, 0.062], [0.99, 0.022, 0.026, 0.036], [1, 0.006, 0.01, 0.012]],
  roughness: 0.42, metalness: 0.12,
  paintBody: paintGoby,
  gill: { along: 0.765, height: -0.012, radius: 0.1, squash: 1 },
  mouth: { path: [[1, -0.014], [0.95, -0.017], [0.915, -0.032]], width: 0.003, lip: "#a8946e" },
  ridges: [
    { side: "top", from: 0.58, to: 0.74, height: 0.095, lean: 0.045, curl: 1.2, shape: GOBY_SPINES, tile: "firstFin", columns: 9, rows: 3, thickness: 0.008 },
    { side: "top", from: 0.14, to: 0.56, height: 0.078, lean: 0.045, curl: 1.2, shape: EDGE_SHAPES.low, tile: "longFin", columns: 14, rows: 2, thickness: 0.008 },
    { side: "bottom", from: 0.14, to: 0.46, height: 0.06, lean: 0.04, curl: 1.2, shape: EDGE_SHAPES.low, tile: "longFin", columns: 12, rows: 2, thickness: 0.007 },
  ],
  pairs: [
    { along: 0.735, level: -14, length: 0.18, width: 0.11, fold: 42, droop: 14, shape: "fan", tile: "sideFin", columns: 11, rows: 4, thickness: 0.009 },
  ],
  tail: { root: 0.034, columns: 7, rows: 4, thickness: 0.012, curl: 1.1, shape: [[0, 0.19, 0], [0.35, 0.182, 0.045], [0.7, 0.15, 0.084], [1, 0.1, 0.1]] },
  domes: [
    { along: 0.885, level: 58, turnUp: 0.15, radius: 0.038, bulge: 1, sink: 0.3, rings: 4, tile: "lid" },
    { along: 0.89, level: 55, turnUp: 0.05, radius: 0.0285, bulge: 0.85, sink: -0.25, rings: 3, tile: "eye" },
  ],
  addExtras: addGobyExtras,
  tiles: {
    firstFin: paintGobyFirstFin,
    longFin: paintGobyFin,
    sideFin: paintGobyFin,
    tail: paintGobyFin,
    lip: plainFin("#7d6a4c", "#7d6a4c", 1),
    lid: plainFin("#66785f", "#54675a", 1),
    eye: paintGobyEye,
  },
};

/* ------------------------------------------------------------------ */
/* The tables fish-models.js reads                                      */
/* ------------------------------------------------------------------ */

export const families = {
  "swift-brook-trout": makeFamily(BROOK_TROUT),
  "swift-rainbow-trout": makeFamily(RAINBOW_TROUT),
  "swift-herring": makeFamily(HERRING),
  "swift-anchovy": makeFamily(ANCHOVY),
  "swift-tuna": makeFamily(TUNA),
  "swift-swordfish": makeFamily(SWORDFISH),
  "swift-weever": makeFamily(WEEVER),
  "swift-goby": makeFamily(GOBY),
};

export const recipes = {
  "troutbadour": {
    family: "swift-brook-trout",
    colours: { back: "#2e3b3c", flank: "#66705a", belly: "#f6d2b8", fin: "#d3d6a2", pattern: "#e2623c", eye: "#8a6a34" },
    patterns: [],
  },
  "troutbreak-perfected": {
    family: "swift-rainbow-trout",
    colours: { back: "#3c655c", flank: "#ccd6d8", belly: "#f3f3f0", fin: "#5b5f62", pattern: "#e2364e", eye: "#c23a30" },
    patterns: [],
  },
  "herring-apparent": {
    family: "swift-herring",
    colours: { back: "#203f4a", flank: "#d6e2e5", belly: "#f6f8f8", fin: "#78898e", pattern: "#ff8a2a", eye: "#dfe6e4" },
    patterns: [],
  },
  "anarchovy": {
    family: "swift-anchovy",
    colours: { back: "#bfa470", flank: "#dfe6e4", belly: "#f7f5ee", fin: "#cdb788", pattern: "#4a9296", eye: "#e4e8e2" },
    patterns: [],
  },
  "tuna-s-howl": {
    family: "swift-tuna",
    colours: { back: "#17535f", flank: "#c9d3d6", belly: "#eef1f0", fin: "#ffd92e", pattern: "#f0b92c", eye: "#d9dcd2" },
    patterns: [],
  },
  "the-last-swordfish": {
    family: "swift-swordfish",
    colours: { back: "#43343d", flank: "#b3afb5", belly: "#d9d8d6", fin: "#3b3037", pattern: "#e2b04a", eye: "#3f6f9a" },
    patterns: [],
  },
  "weever-c": {
    family: "swift-weever",
    colours: { back: "#a58e5c", flank: "#cdb988", belly: "#f3ecd9", fin: "#c9b588", pattern: "#ea7440", eye: "#5d7a5a" },
    patterns: [],
  },
  "the-long-goby": {
    family: "swift-goby",
    colours: { back: "#54695a", flank: "#93a285", belly: "#c3bb9c", fin: "#6d4128", pattern: "#eef0e6", eye: "#3f8f7c" },
    patterns: [],
  },
};

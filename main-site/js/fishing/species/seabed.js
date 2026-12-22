// Fishing: more of our own fish, the ones of the reef and the sea bed. Two
// sharks, a sculpin, a stargazer and a gurnard (round bodies), and two that
// lie flat: a plaice and an eagle ray. Each is a real fish wearing something
// of the Destiny 2 weapon it is named after:
//   Sea Scorpion-1sr   an orange-tan shell plate and teal-grey claws
//   Protostar CSu      a tiny display with cyan, red and blue lights, and the
//                      dot grille of the barrel as stars on its back
//   Requiem SI2        royal blue paint, chipped down to pale grey
//   Reginar-B          bright steel hoops and an orange-red scope lens
//   Hammerhead         charcoal steel, glowing red rails and red-tipped rounds
//   Bayesian MSu       chipped sandy plates with yellow edges, long slots
//   Piece of Mind      blue cloth with gold knots and tassels, red light
//
// Every fish is two meshes. The first is its body, painted with a
// skin of its own. The second holds the details (fins, eyes, spines), which
// take their colours from a sheet of small pictures ("tiles"), one tile for
// each kind of part. Everything stands in the model's own space, so a fish
// can bend in one smooth curve when it flops (see makeBender).
//
// See species/index.js for what a family is.

const HALF_TURN = Math.PI;
const FULL_TURN = Math.PI * 2;
const DEGREES = Math.PI / 180;
const SKIN_WIDTH = 512;
const SKIN_HEIGHT = 192;
const TILE_SIZE = 96;
const TILES_ACROSS = 4;
const TILES_DOWN = 3;
const BODY_SEGMENTS = 36;
const HALF_RING_STEPS = 10;

/* ------------------------------------------------------------------ */
/* Numbers and arrows                                                   */
/* ------------------------------------------------------------------ */

// Keeps `value` between 0 and 1.
function clampUnit(value) {
  return Math.min(Math.max(value, 0), 1);
}

// Straight-line mix of two numbers; `share` 0 is `from`, 1 is `to`.
function mix(from, to, share) {
  return from + (to - from) * share;
}

// 0 below `low`, 1 above `high`, a smooth curve between.
function smoothRise(low, high, value) {
  const share = clampUnit((value - low) / (high - low));
  return share * share * (3 - 2 * share);
}

// 1 within `halfWidth` of `centre`, falling to 0 over `softness` more.
function bandAround(value, centre, halfWidth, softness) {
  return 1 - smoothRise(halfWidth, halfWidth + softness, Math.abs(value - centre));
}

// first - second, for two [x, y, z] arrows.
function minus(first, second) {
  return [first[0] - second[0], first[1] - second[1], first[2] - second[2]];
}

// start + arrow * amount.
function movedBy(start, arrow, amount) {
  return [start[0] + arrow[0] * amount, start[1] + arrow[1] * amount, start[2] + arrow[2] * amount];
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
  let length = Math.hypot(arrow[0], arrow[1], arrow[2]);
  if (length === 0) {
    length = 1;
  }
  return [arrow[0] / length, arrow[1] / length, arrow[2] / length];
}

// Reads a table of [position, value, value, ...] rows. The values follow a
// smooth curve through the rows, or straight lines with isStraight.
function readRows(rows, position, isStraight) {
  const lastIndex = rows.length - 1;
  if (position <= rows[0][0]) {
    return rows[0].slice(1);
  }
  if (position >= rows[lastIndex][0]) {
    return rows[lastIndex].slice(1);
  }
  let segment = 0;
  while (position > rows[segment + 1][0]) {
    segment += 1;
  }
  const start = rows[segment];
  const end = rows[segment + 1];
  const before = rows[Math.max(segment - 1, 0)];
  const after = rows[Math.min(segment + 2, lastIndex)];
  const length = end[0] - start[0];
  const blend = (position - start[0]) / length;
  const squared = blend * blend;
  const cubed = squared * blend;
  const values = [];
  for (let column = 1; column < start.length; column += 1) {
    if (isStraight === true) {
      values.push(mix(start[column], end[column], blend));
      continue;
    }
    const slopeStart = ((end[column] - before[column]) / (end[0] - before[0])) * length;
    const slopeEnd = ((after[column] - start[column]) / (after[0] - start[0])) * length;
    values.push((2 * cubed - 3 * squared + 1) * start[column] + (cubed - 2 * squared + blend) * slopeStart
      + (3 * squared - 2 * cubed) * end[column] + (cubed - squared) * slopeEnd);
  }
  return values;
}

/* ------------------------------------------------------------------ */
/* Painting one point. Its colour and its own light ("glow") are        */
/* [red, green, blue], 0 to 255.                                        */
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

// Mixes the colour named by `text` into a painted point.
function tint(point, text, amount) {
  if (amount <= 0) {
    return;
  }
  const target = readColour(text);
  const share = Math.min(amount, 1);
  for (let channel = 0; channel < 3; channel += 1) {
    point.colour[channel] += (target[channel] - point.colour[channel]) * share;
    point.glow[channel] = point.glow[channel] * (1 - share);
  }
}

// Paints a point and makes it shine by itself in the same colour.
function lightUp(point, text, amount, strength) {
  if (amount <= 0) {
    return;
  }
  tint(point, text, amount);
  const target = readColour(text);
  const share = Math.min(amount, 1) * strength;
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

// How deep [pointX, pointY] lies inside a shape with these corners; below 0
// outside of it.
function depthInShape(pointX, pointY, corners) {
  let isInside = false;
  for (let index = 0; index < corners.length; index += 1) {
    const start = corners[index];
    const end = corners[(index + 1) % corners.length];
    const isCrossed = (start[1] > pointY) !== (end[1] > pointY);
    if (isCrossed && pointX < start[0] + ((pointY - start[1]) / (end[1] - start[1])) * (end[0] - start[0])) {
      isInside = !isInside;
    }
  }
  const distance = distanceToPath(pointX, pointY, [...corners, corners[0]]);
  if (isInside) {
    return distance;
  }
  return -distance;
}

// Scattered round spots, one or none in each square of a grid. Returns the
// distance to the nearest spot's middle in spot radiuses (large if none).
function spotDistance(kit, positionX, positionY, size, chance, seed) {
  const cellX = Math.floor(positionX / size);
  const cellY = Math.floor(positionY / size);
  if (kit.cellHash(cellX, cellY, seed) >= chance) {
    return 99;
  }
  const middleX = cellX + 0.34 + kit.cellHash(cellX, cellY, seed + 1) * 0.32;
  const middleY = cellY + 0.34 + kit.cellHash(cellX, cellY, seed + 2) * 0.32;
  const radius = 0.2 + kit.cellHash(cellX, cellY, seed + 3) * 0.12;
  return Math.hypot(positionX / size - middleX, positionY / size - middleY) / radius;
}

// The pale rays and darker skin of a fin: 1 on a ray, 0 between two.
function rayPattern(across, count) {
  const position = across * count;
  return Math.abs(position - Math.floor(position) - 0.5) * 2;
}

// Draws the rear edge of a gill cover: a dark curve with light skin before
// it and shadow behind. `gill` is { along, height, radius, squash }.
function drawGillCover(point, gill) {
  const reachX = point.along - gill.along - gill.radius;
  if (reachX > gill.radius * 0.1) {
    return;
  }
  const distance = Math.hypot(reachX, (point.height - gill.height) * gill.squash) - gill.radius;
  const fade = 1 - smoothRise(-gill.radius * 0.5, gill.radius * 0.1, reachX);
  const strength = fade * smoothRise(-1, -0.75, point.up) * (1 - smoothRise(0.62, 0.9, point.up));
  if (distance < 0) {
    shade(point, 1 + bandAround(distance, -0.012, 0.003, 0.008) * 0.22 * strength);
  } else {
    shade(point, 1 - (1 - smoothRise(0, 0.03, distance)) * 0.4 * strength);
  }
  tint(point, "#12100e", bandAround(distance, 0, 0.0018, 0.0035) * 0.85 * strength);
}

// Draws a mouth: a dark line with a paler lip beside it.
function drawMouth(point, path, width, lipColour) {
  const distance = distanceToPath(point.along, point.height, path);
  tint(point, lipColour, bandAround(distance, width + 0.006, 0.003, 0.004) * 0.6);
  tint(point, "#170b0a", bandAround(distance, 0, width, 0.003) * 0.95);
}

// Returns a painter for an eye with an iris, a bright ring round the pupil
// and a white glint. `slit` above 1 makes the pupil an upright slit.
function eyePainter(irisColour, ringColour, pupilSize, slit) {
  return function paintEye(point) {
    const turn = point.across * FULL_TURN;
    const height = Math.sin(turn) * point.out;
    const forward = Math.cos(turn) * point.out;
    const pupil = Math.hypot(forward * slit, height);
    tint(point, irisColour, 1);
    shade(point, 0.8 + 0.3 * smoothRise(-0.6, 0.8, -height));
    tint(point, ringColour, bandAround(pupil, pupilSize + 0.05, 0.02, 0.06) * 0.9);
    tint(point, "#050608", 1 - smoothRise(pupilSize - 0.04, pupilSize + 0.02, pupil));
    tint(point, "#0b0c0e", smoothRise(0.84, 0.94, point.out) * 0.9);
    tint(point, "#ffffff", 1 - smoothRise(0.12, 0.22, Math.hypot(forward - 0.24, height - 0.32)));
  };
}

// Returns a painter that fills a tile with one colour, turning to a second
// one towards its outer end.
function plainPainter(rootColour, endColour) {
  return function paintPlain(point) {
    tint(point, rootColour, 1);
    tint(point, endColour, smoothRise(0.25, 1, point.out));
  };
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
      point.colour.fill(0);
      point.glow.fill(0);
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
  for (const picture of pictures) {
    picture.context.putImageData(picture.image, 0, 0);
  }
  const textures = { colour: makeTexture(THREE, pictures[0].canvas), glow: null };
  if (hasGlow) {
    textures.glow = makeTexture(THREE, pictures[1].canvas);
  }
  return textures;
}

// Turns a canvas into a texture. The colours in it are ordinary web colours.
function makeTexture(THREE, canvas) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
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

// The sheet of tiles for one fish. add(painter, reaches) takes a new tile and
// returns uvAt(across, out), which finds a place on it. A painter's point has
//   across, out   on a fin, across runs rear to front and out root to edge;
//                 on an eye, across goes once round and out middle to rim
//   reach         how far from the root this place is, as a share of the
//                 longest ray (`reaches` rows are [across, length])
function makeTileSheet() {
  const tiles = [];
  return {
    tiles,
    add(painter, reaches) {
      const index = tiles.length;
      tiles.push({ painter, reaches });
      const left = (index % TILES_ACROSS) * TILE_SIZE + 2;
      const bottom = Math.floor(index / TILES_ACROSS) * TILE_SIZE + 2;
      return function uvAt(across, out) {
        return [
          (left + across * (TILE_SIZE - 4)) / (TILE_SIZE * TILES_ACROSS),
          (bottom + out * (TILE_SIZE - 4)) / (TILE_SIZE * TILES_DOWN),
        ];
      };
    },
  };
}

// Paints a finished tile sheet and returns its pictures.
function paintTileSheet(THREE, kit, sheet, colours) {
  if (sheet.tiles.length > TILES_ACROSS * TILES_DOWN) {
    throw new Error("Too many tiles");
  }
  return paintPicture(THREE, TILE_SIZE * TILES_ACROSS, TILE_SIZE * TILES_DOWN, (column, row, point) => {
    const tile = sheet.tiles[Math.floor(row / TILE_SIZE) * TILES_ACROSS + Math.floor(column / TILE_SIZE)];
    if (tile === undefined) {
      return;
    }
    // The picture itself fills the tile but for a margin of two pixels.
    point.across = clampUnit(((column % TILE_SIZE) - 1.5) / (TILE_SIZE - 4));
    point.out = clampUnit(((row % TILE_SIZE) - 1.5) / (TILE_SIZE - 4));
    point.reach = point.out;
    if (tile.reaches !== undefined) {
      point.reach = point.out * readRows(tile.reaches, point.across, true)[0];
    }
    tile.painter(point, colours, kit);
  });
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
      sketch.positions.push(...pointAt(column / columns, row / rows));
      sketch.uvs.push(...uvAt(column / columns, row / rows));
    }
  }
  const middle = pointAt(0.5, 0.5);
  const facing = crossOf(minus(pointAt(0.55, 0.5), middle), minus(pointAt(0.5, 0.55), middle));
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

// The finished geometry of a sketch. Corners that share a place share their
// normal too, so that no seam shows and the rarity's glow closes round.
function finishSketch(THREE, sketch, isWelded) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(sketch.positions), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(sketch.uvs), 2));
  geometry.setIndex(sketch.indices);
  geometry.computeVertexNormals();
  if (!isWelded) {
    return geometry;
  }
  const normals = geometry.getAttribute("normal").array;
  const sums = new Map();
  const names = [];
  for (let index = 0; index < sketch.positions.length; index += 3) {
    const name = [0, 1, 2].map((axis) => {
      return Math.round(sketch.positions[index + axis] * 100000);
    }).join(",");
    names.push(name);
    let sum = sums.get(name);
    if (sum === undefined) {
      sum = [0, 0, 0];
      sums.set(name, sum);
    }
    for (let axis = 0; axis < 3; axis += 1) {
      sum[axis] += normals[index + axis];
    }
  }
  names.forEach((name, corner) => {
    const facing = unitOf(sums.get(name));
    for (let axis = 0; axis < 3; axis += 1) {
      normals[corner * 3 + axis] = facing[axis];
    }
  });
  return geometry;
}

// Adds a fin as two sheets that part at the root and meet at the edge, so it
// has some body from every side. fin.placeAt(across, out) gives a place on it
// for the fish's left side; the fin has columns x rows squares, is `thickness`
// thick at its root (half-width) and with isPair stands on both sides. Its
// other face takes its colours from otherUvAt, if that is given.
function addFin(sketch, fin, uvAt, otherUvAt) {
  const middle = fin.placeAt(0.5, 0.5);
  const sideways = unitOf(crossOf(minus(fin.placeAt(0.6, 0.5), middle), minus(fin.placeAt(0.5, 0.6), middle)));
  let sides = [1];
  if (fin.isPair === true) {
    sides = [1, -1];
  }
  for (const side of sides) {
    for (const face of [1, -1]) {
      let faceUvAt = uvAt;
      if (face < 0 && otherUvAt !== undefined) {
        faceUvAt = otherUvAt;
      }
      addSheet(sketch, fin.columns, fin.rows, (across, out) => {
        let roundness = Math.sqrt(Math.max(4 * across * (1 - across), 0));
        if (fin.isHalf === true) {
          // Half of a fin (a tail's lobe) is thickest where the halves meet.
          roundness = Math.sqrt(Math.max(1 - across * across, 0));
        }
        const place = movedBy(fin.placeAt(across, out), sideways, face * fin.thickness * (1 - out) * roundness);
        return [place[0], place[1], place[2] * side];
      }, faceUvAt, [sideways[0] * face, sideways[1] * face, sideways[2] * face * side]);
    }
  }
}

// Adds a round-sectioned, tapering tube. `path` rows are [x, y, z, radius];
// uvAt gets how far round and how far along.
function addTube(sketch, path, segments, sides, uvAt) {
  const rows = path.map((row, index) => {
    return [index / (path.length - 1), ...row];
  });
  // The place and size of the tube at one share of its length.
  function pointOn(around, along) {
    const row = readRows(rows, along, false);
    const ahead = readRows(rows, Math.min(along + 0.02, 1), false);
    const behind = readRows(rows, Math.max(along - 0.02, 0), false);
    const tangent = unitOf(minus(ahead, behind));
    let reference = [0, 1, 0];
    if (Math.abs(tangent[1]) > 0.8) {
      reference = [1, 0, 0];
    }
    const sideways = unitOf(crossOf(tangent, reference));
    const over = crossOf(sideways, tangent);
    const radius = Math.max(row[3], 0);
    const turn = around * FULL_TURN;
    return movedBy(movedBy(row, sideways, Math.cos(turn) * radius), over, Math.sin(turn) * radius).slice(0, 3);
  }
  const centre = readRows(rows, 0.5, false);
  addSheet(sketch, sides, segments, pointOn, uvAt, minus(pointOn(0.5, 0.5), centre));
}

// Adds half a ball, `bulge` times as high as it is wide, sitting at `middle`
// and facing along `facing`. dome.stretch makes it longer from front to back.
function addDome(sketch, middle, facing, dome, uvAt) {
  const forward = unitOf(movedBy([1, 0, 0], facing, -facing[0]));
  let upward = crossOf(facing, forward);
  if (upward[1] < 0) {
    upward = [-upward[0], -upward[1], -upward[2]];
  }
  let stretch = 1;
  if (dome.stretch !== undefined) {
    stretch = dome.stretch;
  }
  addSheet(sketch, dome.sides, dome.rings, (across, out) => {
    const turn = across * FULL_TURN;
    const lean = out * HALF_TURN * 0.5;
    const spread = Math.sin(lean) * dome.radius;
    const place = movedBy(movedBy(middle, forward, Math.cos(turn) * spread * stretch), upward, Math.sin(turn) * spread);
    return movedBy(place, facing, Math.cos(lean) * dome.radius * dome.bulge);
  }, uvAt, movedBy(facing, forward, -0.3));
}

/* ------------------------------------------------------------------ */
/* Round bodies                                                         */
/* ------------------------------------------------------------------ */

// The size of a body at `along` (tail 0, nose 1): { top, bottom, halfWidth,
// widest (the height of its widest place), boxiness }. design.profile rows
// are [along, top, bottom, halfWidth, widest, boxiness]; over the last
// `nose` of the length the body rounds off to a point at noseHeight.
function bodySize(design, along) {
  const row = readRows(design.profile, along, false);
  const into = clampUnit((along - 1 + design.nose) / design.nose);
  const share = Math.sqrt(Math.max(1 - into * into, 0));
  return {
    top: mix(design.noseHeight, row[0], share),
    bottom: mix(design.noseHeight, row[1], share),
    halfWidth: Math.max(row[2], 0.002) * share,
    widest: mix(design.noseHeight, row[3], share),
    boxiness: row[4],
  };
}

// The place on the skin at `along` and `level` (radians up from the widest
// line, -90 degrees belly to 90 back) on one side.
function bodyPoint(design, along, level, side) {
  const size = bodySize(design, along);
  const power = 1 - 0.55 * size.boxiness;
  const sine = Math.sin(level);
  const rise = Math.pow(Math.abs(sine), power);
  let height = size.widest + rise * (size.top - size.widest);
  if (sine < 0) {
    height = size.widest - rise * (size.widest - size.bottom);
  }
  return [along - 0.5, height, side * Math.pow(Math.max(Math.cos(level), 0), power) * size.halfWidth];
}

// The way the skin faces at the same place.
function bodyFacing(design, along, level, side) {
  const step = 0.008;
  const lengthwise = minus(bodyPoint(design, along + step, level, side), bodyPoint(design, along - step, level, side));
  const around = minus(bodyPoint(design, along, level + step, side), bodyPoint(design, along, level - step, side));
  const facing = unitOf(crossOf(lengthwise, around));
  if (facing[2] * side < 0) {
    return [-facing[0], -facing[1], -facing[2]];
  }
  return facing;
}

// The body as one closed skin. Both flanks share the same half of the
// picture, mirrored, so there is no seam and only half to paint.
function sketchBody(design) {
  const sketch = makeSketch();
  const ringSize = HALF_RING_STEPS * 2;
  for (let segment = 0; segment <= BODY_SEGMENTS; segment += 1) {
    const share = segment / BODY_SEGMENTS;
    // The rings stand closer together towards the nose, where it curves most.
    const along = share * 0.3 + Math.sin(share * HALF_TURN * 0.5) * 0.7;
    for (let ring = 0; ring < ringSize; ring += 1) {
      let step = ring;
      let side = 1;
      if (ring > HALF_RING_STEPS) {
        step = ringSize - ring;
        side = -1;
      }
      const place = bodyPoint(design, along, (step / HALF_RING_STEPS - 0.5) * HALF_TURN, side);
      if (segment === 0) {
        // The tail end closes to a point, hidden in the tail fin.
        place[1] = bodySize(design, 0).widest;
        place[2] = 0;
      }
      sketch.positions.push(...place);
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

// Paints the skin of a round body. The design's paintBody gets a point with
// along (tail 0, nose 1), up (belly -1, back 1), height and depth (up from
// and out from the middle of the fish, in model units), round (the distance
// round the body from its widest line) and seed.
function paintSkin(THREE, kit, design, recipe, seed) {
  const sizes = [];
  for (let column = 0; column < SKIN_WIDTH; column += 1) {
    sizes.push(bodySize(design, (column + 0.5) / SKIN_WIDTH));
  }
  return paintPicture(THREE, SKIN_WIDTH, SKIN_HEIGHT, (column, row, point) => {
    const level = ((row + 0.5) / SKIN_HEIGHT - 0.5) * HALF_TURN;
    const size = sizes[column];
    const power = 1 - 0.55 * size.boxiness;
    point.along = (column + 0.5) / SKIN_WIDTH;
    point.up = Math.sin(level);
    let reach = size.widest - size.bottom;
    if (point.up > 0) {
      reach = size.top - size.widest;
    }
    point.height = size.widest + Math.sign(point.up) * Math.pow(Math.abs(point.up), power) * reach;
    point.depth = Math.pow(Math.cos(level), power) * size.halfWidth;
    point.round = level * (reach + size.halfWidth) * 0.5;
    point.seed = seed;
    design.paintBody(kit, point, recipe.colours);
  });
}

// Where the root of a fin runs on the body: along the back or the belly from
// one place to another ({ side, from, to }), or over a flank ({ flank: [rear
// [along, degrees up], front [along, degrees up]] }), a little under the skin.
function rootOnBody(design, fin, across) {
  if (fin.flank !== undefined) {
    const along = mix(fin.flank[0][0], fin.flank[1][0], across);
    const level = mix(fin.flank[0][1], fin.flank[1][1], across) * DEGREES;
    return movedBy(bodyPoint(design, along, level, 1), bodyFacing(design, along, level, 1), -0.01);
  }
  const along = mix(fin.from, fin.to, across);
  const size = bodySize(design, along);
  let height = size.top - 0.012;
  if (fin.side === "bottom") {
    height = size.bottom + 0.012;
  }
  return [along - 0.5, height, 0];
}

// Turns a fin of a design into one addFin() can draw. fin.tips rows are
// [across, x, y, z]: how far the end of each ray lies from its root, rear ray
// (0) to front ray (1). `curl` above 1 makes the rays sweep back in a curve;
// `cup` hollows the fin. fin.roots, rows of [across, x, y, z], takes the
// place of a root on the body.
function finOnBody(design, fin) {
  let curl = 1;
  if (fin.curl !== undefined) {
    curl = fin.curl;
  }
  let cup = [0, 0, 0];
  if (fin.cup !== undefined) {
    cup = fin.cup;
  }
  // One place on the fin.
  function placeAt(across, out) {
    let root = null;
    if (fin.roots !== undefined) {
      root = readRows(fin.roots, across, true);
    } else {
      root = rootOnBody(design, fin, across);
    }
    const tip = readRows(fin.tips, across, fin.isSpiny === true);
    const hollow = Math.sin(out * HALF_TURN) * Math.sin(across * HALF_TURN);
    return [
      root[0] + tip[0] * Math.pow(out, curl) + cup[0] * hollow,
      root[1] + tip[1] * out + cup[1] * hollow,
      root[2] + tip[2] * out + cup[2] * hollow,
    ];
  }
  return {
    placeAt, columns: fin.columns, rows: fin.rows, thickness: fin.thickness, isPair: fin.flank !== undefined, isHalf: fin.isHalf,
  };
}

// The length of each ray of a fin as a share of the longest, for its painter.
function reachesOf(tips) {
  const lengths = tips.map((row) => {
    return [row[0], Math.hypot(row[1], row[2], row[3])];
  });
  let longest = 0;
  for (const row of lengths) {
    longest = Math.max(longest, row[1]);
  }
  return lengths.map((row) => {
    return [row[0], row[1] / longest];
  });
}

// Adds a dome of a design (an eye, or the lid round it) on both flanks,
// facing the way the skin does, or more upwards with turnUp and more forwards
// with turnForward. `sink` is how deep its middle lies, in radiuses.
function addDomePair(sketch, design, dome, uvAt) {
  for (const side of [1, -1]) {
    let facing = bodyFacing(design, dome.along, dome.level * DEGREES, side);
    let turnForward = 0;
    if (dome.turnForward !== undefined) {
      turnForward = dome.turnForward;
    }
    let turnUp = 0;
    if (dome.turnUp !== undefined) {
      turnUp = dome.turnUp;
    }
    const place = movedBy(bodyPoint(design, dome.along, dome.level * DEGREES, side), facing, -dome.sink * dome.radius);
    facing = unitOf([facing[0] + turnForward, facing[1] + turnUp, facing[2]]);
    addDome(sketch, place, facing, { radius: dome.radius, bulge: dome.bulge, rings: dome.rings, sides: 12, stretch: dome.stretch }, uvAt);
  }
}

// Adds a spine: a thin cone from `base` to `tip`, on both sides of the fish.
function addSpinePair(sketch, base, tip, radius, uvAt) {
  for (const side of [1, -1]) {
    addTube(sketch, [[base[0], base[1], base[2] * side, radius], [tip[0], tip[1], tip[2] * side, 0.0004]], 2, 6, uvAt);
  }
}

/* ------------------------------------------------------------------ */
/* Bending                                                              */
/* ------------------------------------------------------------------ */

// Returns bend(amount, lift): curls every mesh sideways in one smooth arc,
// the tail most and the head a little, and raises whatever stands out from
// the body by `lift`. bend(0, 0) puts all back.
function makeBender(meshes) {
  const parts = [];
  for (const mesh of meshes) {
    const position = mesh.geometry.getAttribute("position");
    const normal = mesh.geometry.getAttribute("normal");
    parts.push({ position, normal, restPosition: position.array.slice(), restNormal: normal.array.slice() });
  }
  const pivot = 0.12;
  return function bend(amount, lift) {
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
        part.position.array[index + 1] = part.restPosition[index + 1] + lift * Math.max(Math.abs(depth) - 0.1, 0);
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

// Flops a round fish: a quick beat of the whole body, `amount` strong.
function flopRound(groups, seconds, amount) {
  groups.front.userData.bend(Math.sin(seconds * 15) * amount, 0);
}

// Flops the gurnard, whose wings beat as well.
function flopWinged(groups, seconds, amount) {
  groups.front.userData.bend(Math.sin(seconds * 15) * amount, Math.sin(seconds * 11) * amount * 0.4);
}

// Builds one round fish into the front group from its design: a table with
//   profile, nose, noseHeight   the body (see bodySize)
//   paintBody                   colours one point of the skin
//   fins                        see finOnBody; `paint` colours the fin, and
//                               `paintOther` its other face, if that differs
//   domes                       the eyes and their lids; `paint` as well
//   addExtras(kit, sketch, sheet)   anything the tables can't say
function buildRoundFish(THREE, kit, parts, design) {
  const { recipe, groups, seed } = parts;
  const body = new THREE.Mesh(finishSketch(THREE, sketchBody(design), true),
    makePaintedMaterial(THREE, paintSkin(THREE, kit, design, recipe, seed), design.roughness, design.metalness));
  body.userData.hasRim = true;
  const sheet = makeTileSheet();
  const sketch = makeSketch();
  for (const fin of design.fins) {
    const reaches = reachesOf(fin.tips);
    let otherTile = undefined;
    if (fin.paintOther !== undefined) {
      otherTile = sheet.add(fin.paintOther, reaches);
    }
    addFin(sketch, finOnBody(design, fin), sheet.add(fin.paint, reaches), otherTile);
  }
  for (const dome of design.domes) {
    addDomePair(sketch, design, dome, sheet.add(dome.paint));
  }
  if (design.addExtras !== undefined) {
    design.addExtras(kit, sketch, sheet);
  }
  const details = new THREE.Mesh(finishSketch(THREE, sketch, false),
    makePaintedMaterial(THREE, paintTileSheet(THREE, kit, sheet, recipe.colours), 0.42, design.metalness));
  groups.front.add(body, details);
  groups.front.userData.bend = makeBender([body, details]);
}

// Makes the family of one round fish. `rest` holds how it lies on the bank.
function roundFamily(design, rest) {
  return {
    build(THREE, kit, parts) {
      buildRoundFish(THREE, kit, parts, design);
    },
    flop: flopRound,
    ...rest,
  };
}

/* ------------------------------------------------------------------ */
/* Sea Sculpin-1sr: a shorthorn sculpin with the Sea Scorpion's shell    */
/* ------------------------------------------------------------------ */

// The orange shell plate over the gill cover, as [along, height] corners.
const SCULPIN_PLATE = [[0.86, 0.035], [0.83, 0.075], [0.73, 0.085], [0.672, 0.03], [0.665, -0.03], [0.72, -0.058], [0.81, -0.045], [0.85, -0.01]];

// Skin: mottled greenish brown with dark saddles and a cherry red belly with
// round white spots, as the males have it.
function paintSculpin(kit, point, colours) {
  const edge = point.up + (kit.valueNoise(point.along * 22, point.round * 26 + 30, point.seed) - 0.5) * 0.5;
  tint(point, colours.belly, 1);
  tint(point, "#f7ece0", (1 - smoothRise(0.8, 1.05, spotDistance(kit, point.along, point.round + 1, 0.042, 0.85, point.seed))) * 0.95);
  tint(point, colours.flank, smoothRise(-0.24, -0.08, edge));
  tint(point, colours.back, smoothRise(0.15, 0.75, edge));
  const isUpper = smoothRise(-0.24, -0.06, edge);
  const coarse = kit.valueNoise(point.along * 30, point.round * 34 + 9, point.seed + 5);
  const fine = kit.valueNoise(point.along * 85, point.round * 95 + 9, point.seed + 3);
  tint(point, "#d8cd98", smoothRise(0.58, 0.76, fine) * 0.6 * isUpper);
  tint(point, "#3a3c20", smoothRise(0.56, 0.72, coarse) * 0.6 * isUpper);
  for (const saddle of [[0.1, 0.022], [0.27, 0.034], [0.46, 0.042], [0.635, 0.034]]) {
    const wander = (kit.valueNoise(point.round * 30 + 5, saddle[0] * 90, point.seed) - 0.5) * 0.05;
    tint(point, "#23240f", bandAround(point.along + wander, saddle[0], saddle[1] * (0.6 + 0.4 * point.up), 0.012) * smoothRise(-0.2, 0.05, edge) * 0.8);
  }
  drawGillCover(point, { along: 0.655, height: -0.01, radius: 0.11, squash: 1 });
  const depth = depthInShape(point.along, point.height, SCULPIN_PLATE);
  tint(point, "#1d160d", smoothRise(-0.009, -0.004, depth) * 0.9);
  tint(point, colours.pattern, smoothRise(-0.002, 0.001, depth));
  if (depth > 0) {
    shade(point, 0.86 + 0.24 * smoothRise(-0.06, 0.08, point.height));
    tint(point, "#ffc98a", bandAround(depth, 0.005, 0.0015, 0.003) * 0.8);
    tint(point, "#8a4a1c", smoothRise(0.7, 0.8, fine) * 0.7);
    tint(point, "#6b3512", bandAround(distanceToPath(point.along, point.height, [[0.835, 0.03], [0.75, 0.035], [0.7, 0.0]]), 0, 0.002, 0.003) * 0.85);
  }
  drawMouth(point, [[1, -0.022], [0.965, -0.026], [0.9, -0.04], [0.862, -0.058]], 0.0045, "#cdb893");
}

// Fins: pale olive with rows of dark bars across the rays.
function paintSculpinFin(point) {
  tint(point, "#c6b974", 1);
  shade(point, 0.74 + 0.4 * rayPattern(point.across, 12));
  const bars = Math.sin(point.reach * 21 + Math.sin(point.across * 9) * 0.5);
  tint(point, "#3b3a1c", smoothRise(0.05, 0.5, bars) * 0.85);
  tint(point, "#d98a4a", smoothRise(0.9, 1, point.out) * 0.6);
}

// First back fin: dark skin between pale spines.
function paintSculpinSpines(point) {
  tint(point, "#4a4a26", 1);
  tint(point, "#23240f", bandAround(point.out, 0.45, 0.13, 0.12) * 0.8);
  tint(point, "#d6cb94", smoothRise(0.62, 0.85, rayPattern(point.across, 9)) * 0.85);
}

// Adds the thick lips and the teal-grey horns on the cheeks and head.
function addSculpinExtras(kit, sketch, sheet) {
  const lipTile = sheet.add(plainPainter("#8d8050", "#8d8050"));
  addTube(sketch, [[0.378, -0.056, 0.154, 0.004], [0.435, -0.034, 0.118, 0.0115], [0.482, -0.018, 0.058, 0.0125], [0.496, -0.015, 0, 0.0125],
    [0.482, -0.018, -0.058, 0.0125], [0.435, -0.034, -0.118, 0.0115], [0.378, -0.056, -0.154, 0.004]], 18, 7, lipTile);
  const hornTile = sheet.add(plainPainter("#5d7378", "#dbe6e4"));
  addSpinePair(sketch, [0.262, 0.0, 0.142], [0.145, 0.03, 0.212], 0.0145, hornTile);
  addSpinePair(sketch, [0.285, -0.028, 0.15], [0.195, -0.045, 0.21], 0.012, hornTile);
  addSpinePair(sketch, [0.285, 0.085, 0.075], [0.225, 0.133, 0.088], 0.01, hornTile);
  addSpinePair(sketch, [0.43, 0.052, 0.032], [0.415, 0.09, 0.036], 0.0075, hornTile);
}

const SCULPIN = {
  profile: [[0, 0.034, -0.034, 0.014, 0, 0], [0.1, 0.037, -0.037, 0.024, 0, 0], [0.28, 0.056, -0.058, 0.048, 0, 0], [0.48, 0.088, -0.09, 0.086, -0.005, 0.1],
    [0.64, 0.115, -0.108, 0.13, -0.012, 0.2], [0.76, 0.124, -0.107, 0.163, -0.018, 0.3], [0.86, 0.11, -0.1, 0.17, -0.024, 0.35], [0.94, 0.075, -0.088, 0.155, -0.026, 0.35], [1, 0.045, -0.075, 0.135, -0.026, 0.3]],
  nose: 0.11, noseHeight: -0.025,
  roughness: 0.55, metalness: 0.04,
  paintBody: paintSculpin,
  fins: [
    { side: "top", from: 0.45, to: 0.66, columns: 18, rows: 1, thickness: 0.008, isSpiny: true, paint: paintSculpinSpines,
      tips: [[0, -0.03, 0.03, 0], [0.111, -0.035, 0.068, 0], [0.222, -0.03, 0.05, 0], [0.333, -0.035, 0.092, 0], [0.444, -0.03, 0.07, 0], [0.555, -0.034, 0.106, 0],
        [0.666, -0.028, 0.08, 0], [0.777, -0.03, 0.106, 0], [0.888, -0.024, 0.076, 0], [1, -0.024, 0.088, 0]] },
    { side: "top", from: 0.14, to: 0.41, columns: 12, rows: 3, thickness: 0.008, paint: paintSculpinFin,
      tips: [[0, -0.05, 0.05, 0], [0.3, -0.05, 0.088, 0], [0.7, -0.044, 0.108, 0], [1, -0.034, 0.078, 0]] },
    { side: "bottom", from: 0.16, to: 0.42, columns: 10, rows: 2, thickness: 0.007, paint: paintSculpinFin,
      tips: [[0, -0.05, -0.045, 0], [0.4, -0.05, -0.075, 0], [0.8, -0.044, -0.082, 0], [1, -0.03, -0.06, 0]] },
    { flank: [[0.63, -58], [0.67, 8]], columns: 13, rows: 4, thickness: 0.009, cup: [0.02, 0.03, 0.0], paint: paintSculpinFin,
      tips: [[0, -0.05, -0.06, 0.08], [0.2, -0.125, -0.06, 0.135], [0.45, -0.17, -0.02, 0.18], [0.7, -0.155, 0.035, 0.19], [0.88, -0.11, 0.072, 0.17], [1, -0.06, 0.078, 0.135]] },
    { roots: [[0, -0.48, -0.03, 0], [1, -0.48, 0.03, 0]], columns: 11, rows: 3, thickness: 0.012, paint: paintSculpinFin,
      tips: [[0, -0.09, -0.06, 0], [0.2, -0.16, -0.062, 0], [0.5, -0.19, 0, 0], [0.8, -0.16, 0.062, 0], [1, -0.09, 0.06, 0]] },
  ],
  domes: [
    { along: 0.85, level: 52, turnUp: 0.25, radius: 0.042, bulge: 0.95, sink: 0.35, rings: 4, paint: plainPainter("#6f6a3e", "#4c4b28") },
    { along: 0.856, level: 50, turnUp: 0.05, turnForward: 0.1, radius: 0.031, bulge: 0.8, sink: -0.2, rings: 4, paint: eyePainter("#c98a34", "#ffd98a", 0.46, 1) },
  ],
  addExtras: addSculpinExtras,
};

/* ------------------------------------------------------------------ */
/* Protostargazer CSu: a stargazer with a tiny display by its eyes       */
/* ------------------------------------------------------------------ */

// The upright mouth, as [along, height] places on the skin.
const STARGAZER_MOUTH = [[0.966, 0.135], [0.966, 0.1], [0.955, 0.05], [0.935, -0.005], [0.925, -0.02]];

// Skin: a greyish, slightly pink tan with faded green patches, a sky of
// small pale stars and a yellowish white belly.
function paintStargazer(kit, point, colours) {
  const patches = kit.valueNoise(point.along * 9, point.round * 11 + 20, point.seed);
  const fine = kit.valueNoise(point.along * 70, point.round * 80 + 20, point.seed + 3);
  tint(point, colours.belly, 1);
  const chin = smoothRise(0.78, 0.92, point.along) * 0.55;
  tint(point, colours.flank, smoothRise(-0.55 - chin, -0.2 - chin, point.up + (patches - 0.5) * 0.3));
  tint(point, colours.back, smoothRise(0.05, 0.7, point.up));
  const isUpper = smoothRise(-0.45 - chin, -0.15 - chin, point.up);
  const isFace = smoothRise(0.9, 0.95, point.along);
  tint(point, "#77846a", smoothRise(0.52, 0.68, patches) * 0.6 * isUpper * (1 - isFace));
  shade(point, 0.9 + 0.2 * fine);
  const size = 0.036;
  const cellX = Math.floor(point.along / size);
  const cellY = Math.floor((point.round + 1) / size);
  const starX = point.along / size - cellX - 0.36 - kit.cellHash(cellX, cellY, point.seed) * 0.28;
  const starY = (point.round + 1) / size - cellY - 0.36 - kit.cellHash(cellX, cellY, point.seed + 1) * 0.28;
  if (kit.cellHash(cellX, cellY, point.seed + 2) < 0.8 && point.along < 0.93) {
    // Some spots have four short rays, like stars.
    let reach = Math.hypot(starX, starY);
    if (kit.cellHash(cellX, cellY, point.seed + 4) < 0.45) {
      reach = Math.min(reach * 1.25, Math.pow(Math.sqrt(Math.abs(starX)) + Math.sqrt(Math.abs(starY)), 2) * 0.46);
    }
    tint(point, "#fff6df", (1 - smoothRise(0.13, 0.2, reach)) * 0.95 * isUpper);
  }
  // The face is painted as seen from the front, with a crease under the lip.
  if (point.along > 0.93 && point.height < 0.09) {
    tint(point, "#b0906e", isFace * 0.75);
    tint(point, "#fff6df", (1 - smoothRise(0.6, 0.85, spotDistance(kit, point.depth + 0.018, point.height + 1, 0.036, 0.9, point.seed + 9))) * isFace * 0.9);
    tint(point, "#5c4836", bandAround(distanceToPath(point.depth, point.height, [[0, 0.082], [0.06, 0.07], [0.105, 0.03]]), 0, 0.003, 0.01) * 0.6 * isFace);
  }
  // The bony head: seams between its plates.
  if (point.along > 0.66) {
    for (const seam of [[[0.7, 0.2], [0.75, 0.075], [0.86, 0.05], [0.93, 0.07]], [[0.75, 0.075], [0.735, -0.02], [0.79, -0.09]], [[0.86, 0.05], [0.85, -0.05]]]) {
      const distance = distanceToPath(point.along, point.height, seam);
      tint(point, "#4c4136", bandAround(distance, 0, 0.0018, 0.004) * 0.75);
      tint(point, "#efe0c8", bandAround(distance, 0.0085, 0.001, 0.004) * 0.35);
    }
  }
  drawGillCover(point, { along: 0.66, height: -0.03, radius: 0.13, squash: 1 });
  // Inside the lips it is dark.
  tint(point, "#1c1010", bandAround(distanceToPath(point.along, point.height, STARGAZER_MOUTH), 0, 0.011, 0.006));
}

// Broad fins: tan with darker rows and a pale edge.
function paintStargazerFin(point) {
  tint(point, "#8f7c66", 1);
  shade(point, 0.76 + 0.4 * rayPattern(point.across, 12));
  tint(point, "#4c4136", bandAround(point.reach, 0.72, 0.14, 0.14) * 0.75);
  tint(point, "#f4e6cc", smoothRise(0.9, 0.96, point.out) * 0.95);
}

// The small first back fin is black.
function paintStargazerFlag(point) {
  tint(point, "#0c0c0e", 1);
  tint(point, "#4a4644", smoothRise(0.7, 0.95, rayPattern(point.across, 4)) * 0.6);
  tint(point, "#e9dcc6", 1 - smoothRise(0.05, 0.2, point.out));
}

// The display behind the eyes: a dark frame and three rows of lights.
function paintStargazerDisplay(point) {
  tint(point, "#c3b09a", 1);
  const depth = Math.min(point.across, 1 - point.across, point.out * 0.6, (1 - point.out) * 0.6);
  tint(point, "#0b0d12", smoothRise(0.08, 0.11, depth));
  if (point.across > 0.14 && point.across < 0.44) {
    lightUp(point, "#4fe6f2", bandAround(point.out, 0.5, 0.26, 0.04), 1);
    tint(point, "#0f3a44", bandAround(rayPattern(point.out, 5), 0, 0.12, 0.12) * bandAround(point.out, 0.5, 0.26, 0.04) * 0.7);
  }
  lightUp(point, "#ff4a3c", bandAround(Math.hypot((point.across - 0.6) * 1.7, point.out - 0.32), 0, 0.13, 0.04), 1);
  lightUp(point, "#4a78ff", bandAround(Math.hypot((point.across - 0.6) * 1.7, point.out - 0.68), 0, 0.13, 0.04), 1);
  lightUp(point, "#ff4a3c", bandAround(Math.hypot((point.across - 0.8) * 1.7, point.out - 0.68), 0, 0.13, 0.04), 1);
  lightUp(point, "#4a78ff", bandAround(Math.hypot((point.across - 0.8) * 1.7, point.out - 0.32), 0, 0.13, 0.04), 1);
}

// Adds the fringed lips, the spine behind each gill cover and the displays.
function addStargazerExtras(kit, sketch, sheet) {
  const lipTile = sheet.add(plainPainter("#b59c80", "#b59c80"));
  const fringeTile = sheet.add(plainPainter("#e2cfae", "#fff4da"));
  // Two lips: the upper one behind the slit and the lower one before it.
  const lips = [
    [[0.42, -0.024, 0.142, 0.005], [0.438, 0.03, 0.135, 0.01], [0.448, 0.085, 0.112, 0.011], [0.452, 0.125, 0.065, 0.011], [0.452, 0.134, 0, 0.011]],
    [[0.435, -0.03, 0.137, 0.005], [0.462, 0.028, 0.125, 0.013], [0.48, 0.075, 0.1, 0.014], [0.49, 0.108, 0.055, 0.014], [0.492, 0.116, 0, 0.014]],
  ];
  lips.forEach((half, index) => {
    const other = half.slice(0, -1).reverse().map((row) => {
      return [row[0], row[1], -row[2], row[3]];
    });
    const whole = [...half, ...other];
    addTube(sketch, whole, 16, 6, lipTile);
    // A comb of little fringes that closes over the slit.
    const rows = whole.map((row, place) => {
      return [place / (whole.length - 1), ...row];
    });
    for (let step = 0; step < 11; step += 1) {
      const row = readRows(rows, 0.16 + step * 0.068, false);
      let reach = 0.021;
      if (index === 1) {
        reach = -0.019;
      }
      const base = [row[0], row[1] + 0.005, row[2]];
      addTube(sketch, [[...base, 0.0042], [base[0] + reach, base[1] + 0.012, base[2] * 1.03, 0.0008]], 1, 4, fringeTile);
    }
  });
  addSpinePair(sketch, [0.2, 0.03, 0.146], [0.1, 0.068, 0.205], 0.0145, fringeTile);
  // A display on each side of the flat head, a little proud of the skin.
  const displayTile = sheet.add(paintStargazerDisplay);
  for (const side of [1, -1]) {
    addSheet(sketch, 1, 1, (across, out) => {
      const level = mix(47, 65, out);
      const along = mix(0.785, 0.715, across);
      const place = bodyPoint(STARGAZER, along, level * DEGREES, side);
      return movedBy(place, bodyFacing(STARGAZER, along, level * DEGREES, side), 0.004);
    }, displayTile, [0, 1, side]);
  }
}

const STARGAZER = {
  profile: [[0, 0.046, -0.046, 0.02, 0, 0.1], [0.12, 0.054, -0.05, 0.034, 0, 0.1], [0.3, 0.078, -0.076, 0.064, 0, 0.2], [0.5, 0.106, -0.108, 0.106, 0, 0.35],
    [0.68, 0.128, -0.128, 0.144, 0, 0.55], [0.82, 0.136, -0.132, 0.162, -0.005, 0.7], [0.92, 0.136, -0.12, 0.158, -0.01, 0.75], [1, 0.128, -0.095, 0.14, -0.01, 0.7]],
  nose: 0.075, noseHeight: 0.03,
  roughness: 0.55, metalness: 0.05,
  paintBody: paintStargazer,
  fins: [
    { side: "top", from: 0.51, to: 0.6, columns: 7, rows: 2, thickness: 0.007, paint: paintStargazerFlag,
      tips: [[0, -0.04, 0.03, 0], [0.4, -0.045, 0.062, 0], [0.8, -0.034, 0.078, 0], [1, -0.02, 0.066, 0]] },
    { side: "top", from: 0.14, to: 0.47, columns: 12, rows: 2, thickness: 0.008, paint: paintStargazerFin,
      tips: [[0, -0.055, 0.045, 0], [0.4, -0.055, 0.072, 0], [0.8, -0.05, 0.088, 0], [1, -0.035, 0.066, 0]] },
    { side: "bottom", from: 0.14, to: 0.44, columns: 10, rows: 2, thickness: 0.007, paint: paintStargazerFin,
      tips: [[0, -0.05, -0.045, 0], [0.4, -0.05, -0.062, 0], [0.8, -0.045, -0.066, 0], [1, -0.03, -0.045, 0]] },
    { flank: [[0.62, -52], [0.67, 12]], columns: 13, rows: 4, thickness: 0.01, cup: [0.015, 0.025, 0], paint: paintStargazerFin,
      tips: [[0, -0.055, -0.066, 0.075], [0.2, -0.13, -0.068, 0.125], [0.45, -0.18, -0.03, 0.155], [0.7, -0.17, 0.02, 0.16], [0.88, -0.125, 0.052, 0.145], [1, -0.07, 0.052, 0.11]] },
    { roots: [[0, -0.48, -0.04, 0], [1, -0.48, 0.04, 0]], columns: 11, rows: 3, thickness: 0.014, paint: paintStargazerFin,
      tips: [[0, -0.12, -0.045, 0], [0.2, -0.165, -0.04, 0], [0.5, -0.175, 0, 0], [0.8, -0.165, 0.04, 0], [1, -0.12, 0.045, 0]] },
  ],
  domes: [
    { along: 0.865, level: 72, turnUp: 0.8, radius: 0.034, bulge: 1, sink: 0.05, rings: 4, paint: plainPainter("#a18a70", "#7c6853") },
    { along: 0.868, level: 71, turnUp: 0.45, turnForward: 0.25, radius: 0.027, bulge: 0.85, sink: -0.55, rings: 4, paint: eyePainter("#d9b04e", "#fff0b8", 0.42, 1) },
  ],
  addExtras: addStargazerExtras,
};

/* ------------------------------------------------------------------ */
/* Requiem Shark SI2: a blacktip reef shark in chipped blue paint        */
/* ------------------------------------------------------------------ */

// Skin: greyish brown above and white below, a white band along the side,
// and the sidearm's royal blue paint on the back, worn off in flakes.
function paintBlacktip(kit, point, colours) {
  tint(point, colours.belly, 1);
  const edge = point.height + 0.006 * Math.sin(point.along * 30);
  tint(point, colours.flank, smoothRise(-0.022, -0.012, edge));
  tint(point, colours.back, smoothRise(0.01, 0.06, edge));
  // The white band rises from the belly to a point under the back fin.
  const band = distanceToPath(point.along, point.height, [[0.1, 0.004], [0.4, 0.006], [0.55, -0.02]]);
  tint(point, colours.belly, bandAround(band, 0, mix(0.006, 0.013, smoothRise(0.1, 0.45, point.along)), 0.005));
  const coarse = kit.valueNoise(point.along * 18, point.round * 40 + 11, point.seed);
  const fine = kit.valueNoise(point.along * 75, point.round * 120 + 11, point.seed + 3);
  const grain = kit.valueNoise(point.along * 170, point.round * 260 + 11, point.seed + 6);
  const reach = bandAround(point.along, 0.52, 0.16, 0.18) * smoothRise(0.014, 0.05, point.height);
  const paint = reach * 0.72 - (coarse * 0.5 + fine * 0.36 + grain * 0.14 - 0.5) * 1.5;
  tint(point, "#d5d9da", smoothRise(0.36, 0.4, paint) * smoothRise(0.1, 0.3, reach));
  tint(point, colours.pattern, smoothRise(0.54, 0.57, paint) * smoothRise(0.1, 0.3, reach));
  tint(point, "#4d86e6", smoothRise(0.54, 0.57, paint) * smoothRise(0.6, 0.75, grain) * smoothRise(0.1, 0.3, reach) * 0.5);
  // Five gill slits, longest in front.
  for (let slit = 0; slit < 5; slit += 1) {
    const along = 0.742 - slit * 0.019;
    const distance = distanceToPath(point.along, point.height, [[along + 0.003, 0.024 - slit * 0.002], [along - 0.0005, 0.008], [along - 0.0005, -0.01], [along + 0.003, -0.026 + slit * 0.002]]);
    tint(point, "#efeae2", bandAround(distance, 0.004, 0.001, 0.003) * 0.35);
    tint(point, "#1c1a19", bandAround(distance, 0, 0.0014, 0.0022) * 0.95);
  }
  // Two indicator lights in a small dark housing.
  const housing = depthInShape(point.along, point.height, [[0.652, 0.009], [0.645, 0.024], [0.588, 0.024], [0.582, 0.009]]);
  tint(point, "#1b1d21", smoothRise(-0.001, 0.0015, housing));
  lightUp(point, "#ff3b2e", bandAround(distanceToPath(point.along, point.height, [[0.638, 0.0165], [0.625, 0.0165]]), 0, 0.0035, 0.002), 1);
  lightUp(point, "#f4fbff", bandAround(distanceToPath(point.along, point.height, [[0.608, 0.0165], [0.595, 0.0165]]), 0, 0.0035, 0.002), 0.9);
  tint(point, "#2a1512", bandAround(distanceToPath(point.along, point.height, [[0.935, -0.047], [0.905, -0.039], [0.862, -0.032], [0.85, -0.036]]), 0, 0.0025, 0.0025));
  tint(point, "#3a3431", 1 - smoothRise(0.004, 0.0065, Math.hypot(point.along - 0.955, (point.height + 0.018) * 1.3)));
}

// Returns a painter for a shark's fin with a crisp black tip that begins at
// `start` of its longest ray, with a pale line before it.
function blacktipFin(start, rootColour) {
  return function paintBlacktipFin(point) {
    tint(point, rootColour, 1);
    tint(point, "#a8a098", smoothRise(0.1, 0.6, point.reach) * 0.6);
    tint(point, "#f6f4ee", bandAround(point.reach, start - 0.05, 0.04, 0.03) * 0.9);
    tint(point, "#0b0b0d", smoothRise(start - 0.012, start + 0.012, point.reach));
  };
}

const BLACKTIP = {
  profile: [[0, 0.02, -0.02, 0.012, 0, 0], [0.08, 0.023, -0.023, 0.018, 0, 0], [0.25, 0.048, -0.046, 0.038, 0, 0], [0.42, 0.079, -0.075, 0.064, 0, 0], [0.58, 0.099, -0.09, 0.082, -0.002, 0.05],
    [0.72, 0.094, -0.083, 0.082, -0.004, 0.1], [0.84, 0.072, -0.063, 0.072, -0.006, 0.12], [0.93, 0.048, -0.042, 0.061, -0.008, 0.1], [1, 0.03, -0.03, 0.05, -0.01, 0.1]],
  nose: 0.085, noseHeight: -0.008,
  roughness: 0.42, metalness: 0.1,
  paintBody: paintBlacktip,
  fins: [
    { side: "top", from: 0.5, to: 0.655, columns: 10, rows: 6, thickness: 0.013, curl: 1.35, paint: blacktipFin(0.62, "#8d857c"),
      tips: [[0, -0.045, 0.024, 0], [0.25, -0.026, 0.05, 0], [0.5, -0.05, 0.088, 0], [0.75, -0.095, 0.145, 0], [0.9, -0.12, 0.172, 0], [1, -0.115, 0.176, 0]] },
    { side: "top", from: 0.13, to: 0.2, columns: 6, rows: 3, thickness: 0.008, curl: 1.3, paint: blacktipFin(0.55, "#8d857c"),
      tips: [[0, -0.035, 0.012, 0], [0.4, -0.02, 0.028, 0], [0.8, -0.034, 0.05, 0], [1, -0.03, 0.054, 0]] },
    { side: "bottom", from: 0.13, to: 0.2, columns: 6, rows: 3, thickness: 0.008, curl: 1.3, paint: blacktipFin(0.55, "#cfc9bf"),
      tips: [[0, -0.035, -0.012, 0], [0.4, -0.02, -0.03, 0], [0.8, -0.036, -0.054, 0], [1, -0.032, -0.058, 0]] },
    { flank: [[0.62, -40], [0.715, -36]], columns: 9, rows: 6, thickness: 0.012, curl: 1.4, paint: blacktipFin(0.78, "#a39b91"),
      tips: [[0, -0.035, -0.022, 0.03], [0.25, -0.045, -0.04, 0.075], [0.5, -0.085, -0.062, 0.12], [0.75, -0.14, -0.088, 0.178], [0.9, -0.165, -0.1, 0.205], [1, -0.158, -0.1, 0.21]] },
    { flank: [[0.32, -58], [0.38, -52]], columns: 6, rows: 3, thickness: 0.008, curl: 1.2, paint: blacktipFin(0.72, "#cfc9bf"),
      tips: [[0, -0.05, -0.02, 0.016], [0.5, -0.05, -0.04, 0.042], [0.85, -0.05, -0.056, 0.062], [1, -0.036, -0.052, 0.06]] },
    { roots: [[0, -0.5, -0.004, 0], [1, -0.47, 0.018, 0]], columns: 9, rows: 6, thickness: 0.012, isHalf: true, curl: 1.15, paint: blacktipFin(0.82, "#8d857c"),
      tips: [[0, -0.055, -0.006, 0], [0.3, -0.086, 0.034, 0], [0.6, -0.135, 0.088, 0], [0.78, -0.172, 0.126, 0], [0.85, -0.206, 0.144, 0], [0.94, -0.224, 0.182, 0], [1, -0.214, 0.189, 0]] },
    { roots: [[0, -0.5, 0.004, 0], [1, -0.47, -0.018, 0]], columns: 8, rows: 5, thickness: 0.012, isHalf: true, curl: 1.15, paint: blacktipFin(0.55, "#8d857c"),
      tips: [[0, -0.052, -0.004, 0], [0.35, -0.056, -0.036, 0], [0.7, -0.082, -0.078, 0], [0.9, -0.106, -0.11, 0], [1, -0.102, -0.116, 0]] },
  ],
  domes: [{ along: 0.888, level: 12, radius: 0.0145, bulge: 0.45, sink: 0.02, stretch: 1.3, rings: 4, paint: eyePainter("#8f8a5c", "#d9d6a0", 0.42, 1.7) }],
};

/* ------------------------------------------------------------------ */
/* Hammerhead, Literally: a scalloped hammerhead of steel and red light  */
/* ------------------------------------------------------------------ */

const HAMMER_HALF_SPAN = 0.262;

// Skin: charcoal with a bronze sheen above and pale below, the gun's red
// rails down each flank, and its belt of rounds behind the gills.
function paintHammerhead(kit, point, colours) {
  const fine = kit.valueNoise(point.along * 60, point.round * 90 + 11, point.seed);
  tint(point, colours.belly, 1);
  tint(point, colours.flank, smoothRise(-0.03, -0.012, point.height));
  tint(point, colours.back, smoothRise(0.004, 0.05, point.height));
  shade(point, 0.94 + 0.12 * fine);
  // Silver along the top edge, where the steel is worn bright.
  tint(point, "#c9ced4", smoothRise(0.93, 0.99, point.up) * bandAround(point.along, 0.55, 0.36, 0.08) * 0.75);
  const rails = [
    { path: [[0.1, 0.006], [0.4, 0.014], [0.575, 0.016]], width: 0.0052 },
    { path: [[0.16, -0.012], [0.4, -0.017], [0.53, -0.019]], width: 0.0034 },
  ];
  for (const rail of rails) {
    const distance = distanceToPath(point.along, point.height, rail.path);
    tint(point, "#0c0c0f", bandAround(distance, 0, rail.width + 0.004, 0.002));
    lightUp(point, colours.pattern, bandAround(distance, 0, rail.width, 0.0018), 0.95);
    tint(point, "#0c0c0f", bandAround(rayPattern(point.along + 0.02, 7), 0, 0.03, 0.02) * bandAround(distance, 0, rail.width, 0.002));
  }
  // Five gill slits, then the rounds: steel cases with glowing red tips.
  for (let slit = 0; slit < 5; slit += 1) {
    const along = 0.765 - slit * 0.017;
    const distance = distanceToPath(point.along, point.height, [[along + 0.003, 0.022], [along - 0.0005, 0.007], [along - 0.0005, -0.009], [along + 0.003, -0.022]]);
    tint(point, "#050506", bandAround(distance, 0, 0.0016, 0.0022) * 0.95);
  }
  for (let round = 0; round < 5; round += 1) {
    const along = 0.672 - round * 0.0165;
    const lift = -round * 0.0025;
    const distance = distanceToPath(point.along, point.height, [[along + 0.002, lift - 0.012], [along - 0.001, lift + 0.017]]);
    tint(point, "#0c0c0f", bandAround(distance, 0, 0.0065, 0.002));
    tint(point, "#c6bfae", bandAround(distance, 0, 0.0042, 0.0014));
    if (point.height > lift + 0.0075) {
      lightUp(point, "#ff3a2a", bandAround(distance, 0, 0.0044, 0.0014), 1);
    }
  }
  tint(point, "#1a1010", bandAround(distanceToPath(point.along, point.height, [[0.9, -0.04], [0.86, -0.03], [0.84, -0.033]]), 0, 0.0024, 0.0024));
}

// Returns a painter for a fin of dark steel with a silver front edge. The
// colour named by `tipColour` fills its end from `start` of its length.
function hammerFin(tipColour, start) {
  return function paintHammerFin(point) {
    tint(point, "#66686f", 1);
    tint(point, "#8a8070", smoothRise(0.1, 0.6, point.reach) * 0.5);
    tint(point, tipColour, smoothRise(start - 0.02, start + 0.02, point.reach));
    tint(point, "#cfd4da", smoothRise(0.92, 0.95, point.across) * smoothRise(0.04, 0.2, point.out));
  };
}

// The first back fin: a red rail glows up its middle.
function paintHammerBackFin(point) {
  const paintFin = hammerFin("#1a1b1f", 0.8);
  paintFin(point);
  const distance = Math.abs(point.across - mix(0.62, 0.86, point.out));
  const length = smoothRise(0.16, 0.2, point.out) * (1 - smoothRise(0.74, 0.78, point.out));
  tint(point, "#0c0c0f", bandAround(distance, 0, 0.06, 0.02) * length);
  lightUp(point, "#ff2f22", bandAround(distance, 0, 0.032, 0.015) * length, 0.95);
}

// The top of the hammer: charcoal, a silver front edge and red strips that
// break at the notches.
function paintHammerTop(point, colours) {
  const beside = Math.abs(point.across - 0.5) * 2;
  tint(point, colours.back, 1);
  tint(point, "#8a7a62", bandAround(point.out, 0.4, 0.1, 0.25) * 0.6);
  tint(point, "#0c0c0f", bandAround(point.out, 0.66, 0.06, 0.02) * bandAround(beside, 0.5, 0.37, 0.02));
  lightUp(point, colours.pattern, bandAround(point.out, 0.66, 0.035, 0.02) * bandAround(beside, 0.5, 0.34, 0.02), 0.95);
  tint(point, "#b9bfc6", smoothRise(0.84, 0.92, point.out) * 0.8);
}

// The underside of the hammer: pale, with the curved mouth just behind it.
function paintHammerBelly(point, colours) {
  tint(point, colours.belly, 1);
  tint(point, colours.flank, smoothRise(0.82, 1, point.out));
}

// The front and rear edge of the hammer at `aside` from the middle, and how
// thick it is there.
function hammerEdges(aside) {
  const distance = Math.abs(aside);
  let front = 0.54 - 0.8 * distance * distance;
  front -= 0.013 * Math.exp(-Math.pow(distance / 0.017, 2));
  front -= 0.012 * Math.exp(-Math.pow((distance - 0.125) / 0.021, 2));
  const rear = 0.418 - 0.12 * distance;
  const into = clampUnit((distance - HAMMER_HALF_SPAN + 0.022) / 0.022);
  const rounding = Math.sqrt(Math.max(1 - into * into, 0));
  const middle = (front + rear) * 0.5;
  const thickness = (0.0165 + 0.012 * Math.exp(-Math.pow(distance / 0.05, 2)) + 0.006 * smoothRise(0.19, 0.245, distance)) * Math.max(rounding, 0.001);
  return { front: mix(middle, front, 0.35 + 0.65 * rounding), rear: mix(middle, rear, 0.35 + 0.65 * rounding), thickness };
}

// Adds the hammer and the eyes at its tips.
function addHammer(kit, sketch, sheet) {
  for (const face of [{ paint: paintHammerTop, sign: 1 }, { paint: paintHammerBelly, sign: -1 }]) {
    const tile = sheet.add(face.paint);
    addSheet(sketch, 30, 6, (across, out) => {
      const share = across * 2 - 1;
      const aside = HAMMER_HALF_SPAN * (share * 0.8 + 0.2 * Math.sin(share * HALF_TURN * 0.5));
      const edges = hammerEdges(aside);
      const chord = 0.5 - 0.5 * Math.cos(out * HALF_TURN);
      const bulge = Math.sqrt(Math.max(4 * chord * (1 - chord), 0));
      return [mix(edges.rear, edges.front, chord), -0.004 + 0.1 * aside * aside + face.sign * edges.thickness * bulge, aside];
    }, tile, [0, face.sign, 0]);
  }
  const eyeTile = sheet.add(eyePainter("#8a6426", "#ffd06a", 0.5, 1.4));
  for (const side of [1, -1]) {
    addDome(sketch, [0.439, 0.004, side * 0.253], unitOf([0.1, 0.12, side]), { radius: 0.0205, bulge: 0.7, rings: 4, sides: 12, stretch: 1.15 }, eyeTile);
  }
}

const HAMMERHEAD = {
  profile: [[0, 0.019, -0.019, 0.011, 0, 0], [0.08, 0.021, -0.021, 0.016, 0, 0], [0.25, 0.043, -0.041, 0.034, 0, 0], [0.42, 0.073, -0.066, 0.056, 0, 0], [0.57, 0.092, -0.078, 0.07, 0, 0.05],
    [0.7, 0.082, -0.072, 0.068, 0, 0.1], [0.82, 0.055, -0.05, 0.051, 0, 0.1], [0.91, 0.034, -0.032, 0.044, -0.002, 0.1], [1, 0.02, -0.02, 0.044, -0.004, 0.1]],
  nose: 0.05, noseHeight: -0.004,
  roughness: 0.36, metalness: 0.2,
  paintBody: paintHammerhead,
  fins: [
    { side: "top", from: 0.5, to: 0.63, columns: 8, rows: 6, thickness: 0.013, curl: 1.5, paint: paintHammerBackFin,
      tips: [[0, -0.04, 0.022, 0], [0.25, -0.022, 0.06, 0], [0.5, -0.045, 0.12, 0], [0.75, -0.09, 0.19, 0], [0.9, -0.122, 0.226, 0], [1, -0.118, 0.232, 0]] },
    { side: "top", from: 0.13, to: 0.18, columns: 6, rows: 3, thickness: 0.007, curl: 1.2, paint: hammerFin("#1a1b1f", 0.7),
      tips: [[0, -0.05, 0.008, 0], [0.4, -0.02, 0.018, 0], [0.8, -0.022, 0.032, 0], [1, -0.018, 0.035, 0]] },
    { side: "bottom", from: 0.12, to: 0.2, columns: 6, rows: 3, thickness: 0.007, curl: 1.2, paint: hammerFin("#1a1b1f", 0.7),
      tips: [[0, -0.05, -0.01, 0], [0.4, -0.022, -0.024, 0], [0.8, -0.034, -0.048, 0], [1, -0.03, -0.052, 0]] },
    { flank: [[0.61, -40], [0.69, -36]], columns: 8, rows: 5, thickness: 0.011, curl: 1.3, paint: hammerFin("#17181b", 0.8),
      tips: [[0, -0.03, -0.022, 0.03], [0.3, -0.04, -0.044, 0.07], [0.6, -0.068, -0.07, 0.112], [0.85, -0.098, -0.092, 0.148], [1, -0.094, -0.094, 0.154]] },
    { flank: [[0.31, -58], [0.37, -52]], columns: 6, rows: 3, thickness: 0.008, curl: 1.2, paint: hammerFin("#17181b", 0.85),
      tips: [[0, -0.05, -0.018, 0.014], [0.5, -0.045, -0.036, 0.036], [0.85, -0.045, -0.05, 0.054], [1, -0.032, -0.048, 0.052]] },
    { roots: [[0, -0.5, -0.004, 0], [1, -0.465, 0.017, 0]], columns: 9, rows: 5, thickness: 0.012, isHalf: true, curl: 1.1, paint: hammerFin("#1a1b1f", 0.84),
      tips: [[0, -0.05, -0.012, 0], [0.25, -0.088, 0.02, 0], [0.55, -0.15, 0.082, 0], [0.76, -0.204, 0.134, 0], [0.84, -0.238, 0.152, 0], [0.94, -0.262, 0.194, 0], [1, -0.25, 0.202, 0]] },
    { roots: [[0, -0.5, 0.004, 0], [1, -0.465, -0.017, 0]], columns: 8, rows: 4, thickness: 0.012, isHalf: true, curl: 1.1, paint: hammerFin("#1a1b1f", 0.7),
      tips: [[0, -0.04, -0.002, 0], [0.4, -0.046, -0.034, 0], [0.75, -0.068, -0.07, 0], [0.92, -0.084, -0.094, 0], [1, -0.08, -0.098, 0]] },
  ],
  domes: [],
  addExtras: addHammer,
};

/* ------------------------------------------------------------------ */
/* Regurnard-B: a tub gurnard with the launcher's steel hoops            */
/* ------------------------------------------------------------------ */

const GURNARD_HOOPS = [[0.18, 0.011], [0.4, 0.013], [0.615, 0.015]];

// Skin: brick red above, pinkish on the flank and pale below, darker beside
// the steel hoops, with a plated head.
function paintGurnard(kit, point, colours) {
  const coarse = kit.valueNoise(point.along * 20, point.round * 26 + 11, point.seed);
  const fine = kit.valueNoise(point.along * 80, point.round * 95 + 11, point.seed + 3);
  tint(point, colours.belly, 1);
  tint(point, colours.flank, smoothRise(-0.68, -0.25, point.up));
  tint(point, colours.back, smoothRise(0, 0.75, point.up));
  tint(point, "#7c3428", smoothRise(0.55, 0.75, coarse) * 0.5 * smoothRise(-0.3, 0.2, point.up));
  tint(point, "#f2b49c", smoothRise(0.68, 0.85, fine) * 0.35);
  // The lateral line: a row of small keeled scales.
  if (point.along < 0.72) {
    const scale = Math.abs(point.along * 42 - Math.round(point.along * 42));
    tint(point, "#ffd9c4", bandAround(point.height, 0.024, 0.0025, 0.003) * bandAround(scale, 0, 0.26, 0.1) * 0.8);
  }
  for (const hoop of GURNARD_HOOPS) {
    tint(point, "#331a17", bandAround(point.along, hoop[0], hoop[1] + 0.004, 0.008) * 0.8);
  }
  if (point.along > 0.7) {
    for (const seam of [[[0.72, 0.075], [0.8, 0.055], [0.86, 0.02], [0.965, -0.04]], [[0.8, 0.055], [0.775, 0.0], [0.79, -0.05]], [[0.86, 0.02], [0.85, -0.03], [0.9, -0.055]]]) {
      const distance = distanceToPath(point.along, point.height, seam);
      tint(point, "#6e2a20", bandAround(distance, 0, 0.0012, 0.0032) * 0.65);
      tint(point, "#ffc9b0", bandAround(distance, 0.0075, 0.001, 0.0035) * 0.4);
    }
  }
  drawGillCover(point, { along: 0.69, height: -0.015, radius: 0.1, squash: 1 });
  drawMouth(point, [[1, -0.066], [0.95, -0.071], [0.895, -0.079]], 0.003, "#f6cdb8");
}

// The inside of a wing: vivid blue with rows of brighter spots and a red
// edge, and one dark patch near the root.
function paintGurnardWing(point) {
  tint(point, "#1d3fc4", 1);
  tint(point, "#0b1a5e", bandAround(point.out, 0.3, 0.1, 0.2) * 0.75);
  tint(point, "#2f7df0", smoothRise(0.5, 0.85, point.out) * 0.75);
  shade(point, 0.78 + 0.36 * rayPattern(point.across, 11));
  const rows = [[0.36, 6], [0.52, 8], [0.67, 10], [0.8, 11]];
  rows.forEach((row, index) => {
    const step = (point.across + index * 0.03) * row[1];
    const beside = (step - Math.floor(step) - 0.5) / row[1];
    const distance = Math.hypot(beside * 1.5, point.out - row[0]);
    tint(point, "#7ff2e4", bandAround(distance, 0, 0.02, 0.014));
  });
  tint(point, "#e23a26", smoothRise(0.89, 0.93, point.out));
  tint(point, "#ff9a78", smoothRise(0.975, 1, point.out) * 0.8);
}

// The outside of a wing: red like the rest of the fish.
function paintGurnardWingOutside(point) {
  tint(point, "#c04a38", 1);
  tint(point, "#eb9a84", smoothRise(0.3, 0.9, point.out) * 0.6);
  shade(point, 0.78 + 0.34 * rayPattern(point.across, 11));
}

// Other fins: thin red skin with darker rays.
function paintGurnardFin(point) {
  tint(point, "#d2553f", 1);
  tint(point, "#f4a78e", smoothRise(0.35, 1, point.out) * 0.75);
  shade(point, 0.76 + 0.36 * rayPattern(point.across, 9));
}

// A steel hoop: bright bands with a groove and dark edges.
function paintGurnardHoop(point) {
  tint(point, "#aeb4ba", 1);
  tint(point, "#f4f7fa", smoothRise(0.45, 0.8, point.across));
  tint(point, "#5b6167", bandAround(point.out, 0.5, 0.05, 0.05));
  tint(point, "#3a3e43", 1 - smoothRise(0.06, 0.12, Math.min(point.out, 1 - point.out)));
}

// The scope lens of the launcher for an eye.
function paintGurnardEye(point) {
  const turn = point.across * FULL_TURN;
  tint(point, "#ff5a1e", 1);
  lightUp(point, "#ff5a1e", bandAround(point.out, 0.55, 0.12, 0.12), 0.7);
  tint(point, "#ffc06a", bandAround(point.out, 0.46, 0.02, 0.05) * 0.8);
  tint(point, "#0a0506", 1 - smoothRise(0.38, 0.44, point.out));
  tint(point, "#ffffff", 1 - smoothRise(0.12, 0.22, Math.hypot(Math.cos(turn) * point.out - 0.24, Math.sin(turn) * point.out - 0.3)));
  tint(point, "#c9ced4", smoothRise(0.78, 0.83, point.out));
  tint(point, "#3a3e43", smoothRise(0.93, 0.98, point.out));
}

// Adds the three walking feelers under each wing, the spines of the head and
// the steel hoops.
function addGurnardExtras(kit, sketch, sheet) {
  const feelerTile = sheet.add(plainPainter("#e2705a", "#ffd9c6"));
  for (const side of [1, -1]) {
    for (const feeler of [[0.262, 0.1, 0.05], [0.24, 0.045, 0.075], [0.218, -0.015, 0.08]]) {
      const reach = feeler[1];
      addTube(sketch, [[feeler[0], -0.062, side * 0.055, 0.0085], [feeler[0] + reach * 0.45, -0.1, side * (0.062 + feeler[2] * 0.6), 0.0075],
        [feeler[0] + reach * 0.85, -0.148, side * (0.062 + feeler[2] * 1.05), 0.006], [feeler[0] + reach, -0.192, side * (0.062 + feeler[2] * 1.15), 0.0035]], 6, 5, feelerTile);
    }
  }
  addSpinePair(sketch, [0.225, 0.045, 0.08], [0.13, 0.066, 0.108], 0.009, feelerTile);
  addSpinePair(sketch, [0.262, 0.088, 0.045], [0.2, 0.12, 0.056], 0.008, feelerTile);
  addSpinePair(sketch, [0.482, -0.052, 0.022], [0.53, -0.046, 0.03], 0.0085, feelerTile);
  const hoopTile = sheet.add(paintGurnardHoop);
  for (const hoop of GURNARD_HOOPS) {
    for (const side of [1, -1]) {
      addSheet(sketch, 10, 3, (across, out) => {
        const along = hoop[0] + (out - 0.5) * 2 * hoop[1];
        const level = (across - 0.5) * HALF_TURN;
        const place = bodyPoint(GURNARD, along, level, side);
        const lift = 0.007 * Math.sqrt(Math.max(1 - Math.pow(out * 2 - 1, 4), 0)) - 0.002;
        return movedBy(place, [0, Math.sin(level), side * Math.cos(level)], lift);
      }, hoopTile, [0, 0, side]);
    }
  }
}

const GURNARD = {
  profile: [[0, 0.02, -0.02, 0.012, 0, 0], [0.08, 0.025, -0.025, 0.019, 0, 0], [0.25, 0.046, -0.046, 0.038, 0, 0], [0.45, 0.074, -0.072, 0.062, 0, 0.05], [0.62, 0.1, -0.089, 0.081, 0, 0.15],
    [0.74, 0.116, -0.096, 0.093, -0.004, 0.35], [0.83, 0.104, -0.097, 0.095, -0.012, 0.5], [0.92, 0.045, -0.095, 0.078, -0.03, 0.45], [0.97, 0.002, -0.09, 0.062, -0.044, 0.35], [1, -0.024, -0.086, 0.05, -0.056, 0.3]],
  nose: 0.045, noseHeight: -0.062,
  roughness: 0.46, metalness: 0.12,
  paintBody: paintGurnard,
  fins: [
    { side: "top", from: 0.5, to: 0.665, columns: 14, rows: 2, thickness: 0.008, isSpiny: true, paint: paintGurnardFin,
      tips: [[0, -0.03, 0.02, 0], [0.143, -0.035, 0.058, 0], [0.286, -0.03, 0.05, 0], [0.429, -0.04, 0.098, 0], [0.571, -0.035, 0.084, 0], [0.714, -0.044, 0.132, 0], [0.857, -0.034, 0.112, 0], [1, -0.04, 0.138, 0]] },
    { side: "top", from: 0.09, to: 0.47, columns: 12, rows: 2, thickness: 0.007, paint: paintGurnardFin,
      tips: [[0, -0.045, 0.034, 0], [0.5, -0.045, 0.052, 0], [0.9, -0.04, 0.066, 0], [1, -0.03, 0.05, 0]] },
    { side: "bottom", from: 0.09, to: 0.47, columns: 12, rows: 2, thickness: 0.007, paint: paintGurnardFin,
      tips: [[0, -0.045, -0.032, 0], [0.5, -0.045, -0.048, 0], [0.9, -0.04, -0.056, 0], [1, -0.03, -0.04, 0]] },
    { flank: [[0.64, -22], [0.705, -8]], columns: 14, rows: 4, thickness: 0.009, cup: [-0.01, 0.03, 0], paint: paintGurnardWingOutside, paintOther: paintGurnardWing,
      tips: [[0, -0.13, 0.05, 0.055], [0.15, -0.225, 0.1, 0.115], [0.35, -0.27, 0.13, 0.2], [0.55, -0.24, 0.12, 0.27], [0.75, -0.155, 0.075, 0.31], [0.9, -0.075, 0.03, 0.3], [1, -0.02, 0.0, 0.245]] },
    { roots: [[0, -0.48, -0.018, 0], [1, -0.48, 0.018, 0]], columns: 12, rows: 3, thickness: 0.011, paint: paintGurnardFin,
      tips: [[0, -0.15, -0.105, 0], [0.12, -0.16, -0.092, 0], [0.5, -0.115, 0, 0], [0.88, -0.16, 0.092, 0], [1, -0.15, 0.105, 0]] },
  ],
  domes: [{ along: 0.845, level: 38, turnUp: 0.12, radius: 0.0285, bulge: 0.6, sink: 0.1, rings: 5, paint: paintGurnardEye }],
  addExtras: addGurnardExtras,
};

/* ------------------------------------------------------------------ */
/* Flat bodies: brushes for their skin, painted as seen from above in   */
/* model units, x to the right and z downwards                          */
/* ------------------------------------------------------------------ */

// The top of a flat fish takes this share of its skin picture; the plainer
// underside lies below it.
const TOP_SHARE = 0.75;

// Fills the whole painted area with one colour.
function fillAll(context, colour) {
  context.fillStyle = colour;
  context.fillRect(-2, -2, 4, 4);
}

// A soft-edged oval of colour. `softness` 1 fades all the way from the
// middle, 0 has a hard edge. The colour is six hex digits.
function dab(context, colour, centreX, centreZ, radiusX, radiusZ, strength, softness) {
  context.save();
  context.translate(centreX, centreZ);
  context.scale(radiusX, radiusZ);
  const gradient = context.createRadialGradient(0, 0, 0, 0, 0, 1);
  gradient.addColorStop(0, colour);
  gradient.addColorStop(Math.min(1 - softness, 0.96), colour);
  gradient.addColorStop(1, colour + "00");
  context.globalAlpha = strength;
  context.fillStyle = gradient;
  context.beginPath();
  context.arc(0, 0, 1, 0, FULL_TURN);
  context.fill();
  context.restore();
}

// Draws a path through the points: a line of this width, or with a width of
// 0 a filled shape.
function drawPath(context, colour, width, points, strength) {
  context.save();
  context.globalAlpha = strength;
  context.strokeStyle = colour;
  context.fillStyle = colour;
  context.lineWidth = width;
  context.beginPath();
  context.moveTo(points[0][0], points[0][1]);
  for (let index = 1; index < points.length; index += 1) {
    context.lineTo(points[index][0], points[index][1]);
  }
  if (width === 0) {
    context.closePath();
    context.fill();
  } else {
    context.stroke();
  }
  context.restore();
}

// Scatters soft dabs over an area; `area` is [lowX, highX, lowZ, highZ] and
// `sizes` the [smallest, largest] radius.
function scatter(context, random, colour, count, area, sizes, strength, softness) {
  for (let index = 0; index < count; index += 1) {
    const centreX = mix(area[0], area[1], random());
    const centreZ = mix(area[2], area[3], random());
    const radius = mix(sizes[0], sizes[1], random());
    dab(context, colour, centreX, centreZ, radius * (0.9 + random() * 0.5), radius * (0.8 + random() * 0.3), strength * (0.6 + 0.4 * random()), softness);
  }
}

// Paints the skin of a flat fish. plan.bounds holds the area it covers as
// { minimumX, maximumX, minimumZ, maximumZ } and plan.pictureSize the size of
// the picture. plan.paintTop, paintBelly and paintGlow (on black) each get
// (context, colours, random). Returns { colour, glow } textures.
function paintFlatSkin(THREE, kit, plan, colours, seed) {
  const { bounds, pictureSize } = plan;
  // One canvas with the painters set up to draw in model units.
  function paintCanvas(size, painters) {
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    const context = canvas.getContext("2d");
    const topHeight = size.height * TOP_SHARE;
    const regions = [[0, topHeight, painters[0]], [topHeight, size.height - topHeight, painters[1]]];
    for (const [top, height, paint] of regions) {
      context.save();
      context.beginPath();
      context.rect(0, top, size.width, height);
      context.clip();
      context.translate(0, top);
      context.scale(size.width / (bounds.maximumX - bounds.minimumX), height / (bounds.maximumZ - bounds.minimumZ));
      context.translate(-bounds.minimumX, -bounds.minimumZ);
      context.lineCap = "round";
      context.lineJoin = "round";
      paint(context, colours, kit.seededRandom(seed));
      context.restore();
    }
    return makeTexture(THREE, canvas);
  }
  const textures = { colour: paintCanvas(pictureSize, [plan.paintTop, plan.paintBelly]), glow: null };
  if (plan.paintGlow !== undefined) {
    // Black everywhere but for the lights.
    const paintDark = (context) => {
      fillAll(context, "#000000");
    };
    textures.glow = paintCanvas({ width: pictureSize.width / 2, height: pictureSize.height / 2 }, [(context, glowColours, random) => {
      paintDark(context);
      plan.paintGlow(context, glowColours, random);
    }, paintDark]);
  }
  return textures;
}

// Returns placeOnSkin(x, z, isTop): where a point of a flat body lies on its
// picture.
function skinPlacer(bounds) {
  return function placeOnSkin(positionX, positionZ, isTop) {
    const across = (positionZ - bounds.minimumZ) / (bounds.maximumZ - bounds.minimumZ);
    let down = across * TOP_SHARE;
    if (!isTop) {
      down = TOP_SHARE + 0.004 + across * (1 - TOP_SHARE - 0.004);
    }
    return [(positionX - bounds.minimumX) / (bounds.maximumX - bounds.minimumX), 1 - down];
  };
}

// Adds a flat shape with a domed top and a plainer underside that meet in a
// sharp edge. pointAt(columnShare, rowShare, isTop) gives its places; at the
// shares 0 and 1 the top and the underside have to agree.
function addSlab(sketch, sizes, pointAt, placeOnSkin) {
  for (const isTop of [true, false]) {
    let columns = sizes.columns;
    let facing = 1;
    if (!isTop) {
      columns = sizes.bottomColumns;
      facing = -1;
    }
    addSheet(sketch, columns, sizes.rows, (across, along) => {
      return pointAt(across, along, isTop);
    }, (across, along) => {
      const place = pointAt(across, along, isTop);
      return placeOnSkin(place[0], place[2], isTop);
    }, [0, facing, 0]);
  }
}

// Flops a flat fish: bends every point of it a little, since these bodies
// have no tail that could swing on a hinge. An `amount` of 0 puts all back.
function flopFlat(groups, seconds, amount) {
  const { parts, bendPoint } = groups.front.userData;
  const point = [0, 0, 0];
  for (const part of parts) {
    for (let index = 0; index < part.rest.length; index += 3) {
      point[0] = part.rest[index];
      point[1] = part.rest[index + 1];
      point[2] = part.rest[index + 2];
      if (amount !== 0) {
        bendPoint(point, seconds, amount);
      }
      part.position.setXYZ(index / 3, point[0], point[1], point[2]);
    }
    part.position.needsUpdate = true;
  }
}

// Makes the family of one flat fish from its plan: the skin (see
// paintFlatSkin), addBody(sketch, placeOnSkin) for the painted body,
// addDetails(kit, sketch, sheet) for the parts coloured from tiles, and
// bendPoint(point, seconds, amount), which moves one point when it flops.
function flatFamily(plan, rest) {
  return {
    build(THREE, kit, parts) {
      const { recipe, groups, seed } = parts;
      const bodySketch = makeSketch();
      plan.addBody(bodySketch, skinPlacer(plan.bounds));
      const body = new THREE.Mesh(finishSketch(THREE, bodySketch, true),
        makePaintedMaterial(THREE, paintFlatSkin(THREE, kit, plan, recipe.colours, seed), plan.roughness, plan.metalness));
      body.userData.hasRim = true;
      const sheet = makeTileSheet();
      const sketch = makeSketch();
      plan.addDetails(kit, sketch, sheet);
      const details = new THREE.Mesh(finishSketch(THREE, sketch, false),
        makePaintedMaterial(THREE, paintTileSheet(THREE, kit, sheet, recipe.colours), 0.42, plan.metalness));
      groups.front.add(body, details);
      groups.front.userData.bendPoint = plan.bendPoint;
      groups.front.userData.parts = [body, details].map((mesh) => {
        const position = mesh.geometry.getAttribute("position");
        return { position, rest: position.array.slice() };
      });
    },
    isFlat: true,
    flop: flopFlat,
    ...rest,
  };
}

// Adds an eye on the back of a flat fish: a fleshy lid and the eyeball.
function addTopEye(sketch, middle, facing, radius, lidTile, eyeTile) {
  addDome(sketch, movedBy(middle, facing, -radius * 0.5), facing, { radius: radius * 1.5, bulge: 0.95, rings: 4, sides: 12, stretch: 1.12 }, lidTile);
  addDome(sketch, movedBy(middle, facing, radius * 0.3), facing, { radius, bulge: 0.85, rings: 4, sides: 12 }, eyeTile);
}

/* ------------------------------------------------------------------ */
/* Plaice of Mind: a plaice wrapped in the rifle's blue cloth            */
/* ------------------------------------------------------------------ */

// The outline, seen from above. Rows are [x, back edge, belly edge, back edge
// of the thick body, belly edge of the thick body, height]. Between the thick
// body and the outer edge lies the fringe of fin. The back is towards -z.
const PLAICE_ROWS = [
  [-0.5, 0.086, 0.086, 0.046, 0.046, 0], [-0.485, 0.112, 0.112, 0.044, 0.044, 0.003], [-0.43, 0.098, 0.098, 0.036, 0.036, 0.007], [-0.37, 0.058, 0.058, 0.033, 0.033, 0.014],
  [-0.335, 0.038, 0.038, 0.032, 0.032, 0.019], [-0.305, 0.056, 0.056, 0.037, 0.037, 0.023], [-0.265, 0.12, 0.116, 0.054, 0.054, 0.03], [-0.17, 0.208, 0.204, 0.1, 0.098, 0.043],
  [-0.05, 0.276, 0.27, 0.146, 0.142, 0.055], [0.05, 0.29, 0.282, 0.168, 0.162, 0.06], [0.15, 0.264, 0.254, 0.165, 0.16, 0.06], [0.25, 0.204, 0.194, 0.142, 0.144, 0.054],
  [0.33, 0.146, 0.136, 0.112, 0.118, 0.046], [0.4, 0.09, 0.092, 0.081, 0.086, 0.036], [0.455, 0.053, 0.062, 0.05, 0.059, 0.024], [0.485, 0.028, 0.038, 0.026, 0.036, 0.013], [0.5, 0.008, 0.014, 0.007, 0.013, 0],
];
const PLAICE_STATIONS = 44;
// The glowing spots, as [x, z, radius].
const PLAICE_SPOTS = [
  [-0.235, -0.028, 0.013], [-0.17, 0.052, 0.015], [-0.15, -0.075, 0.015], [-0.085, -0.004, 0.016], [-0.065, 0.112, 0.017], [-0.045, -0.128, 0.017], [0.02, 0.05, 0.018], [0.03, -0.062, 0.018],
  [0.065, 0.142, 0.016], [0.085, -0.152, 0.016], [0.142, 0.092, 0.016], [0.16, -0.075, 0.015], [0.2, 0.128, 0.013], [0.232, -0.125, 0.012],
  [-0.2, -0.13, 0.011], [-0.1, -0.196, 0.012], [0.03, -0.236, 0.013], [0.155, -0.214, 0.011], [-0.19, 0.134, 0.011], [-0.085, 0.196, 0.012], [0.045, 0.228, 0.013], [0.165, 0.202, 0.011],
  [-0.43, -0.036, 0.01], [-0.445, 0.034, 0.01],
];

// The edges of the plaice at one side, belly (+1) or back (-1).
function plaiceEdges(along, side) {
  const row = readRows(PLAICE_ROWS, along, false);
  if (side < 0) {
    return { fringe: row[0], body: row[2], height: row[4] };
  }
  return { fringe: row[1], body: row[3], height: row[4] };
}

// The height of the plaice's upper side at one point of its thick body.
function plaiceSurface(along, aside) {
  const edges = plaiceEdges(along, Math.sign(aside));
  const share = Math.min(Math.abs(aside) / edges.body, 1);
  return 0.006 + Math.max(edges.height, 0) * Math.pow(1 - share * share, 0.6);
}

// Paints three nested crescents, like the pattern on the rifle's cloth.
function paintCrescents(context, middleX, middleZ, turn, size) {
  for (const [index, colour] of ["#e0ba62", "#2464ea", "#e0ba62"].entries()) {
    const points = [];
    for (let step = 0; step <= 10; step += 1) {
      const angle = turn - 0.85 + (step / 10) * 1.7;
      const radius = size * (0.55 + index * 0.42);
      points.push([middleX + Math.cos(angle) * radius, middleZ + Math.sin(angle) * radius]);
    }
    drawPath(context, colour, size * 0.27, points, 0.95);
  }
}

// The upper side: smooth brown, the fringe turning to blue cloth with gold
// rays, crescents, and the plaice's own orange-red spots, lit from within.
function paintPlaiceTop(context, colours, random) {
  // The thick body covers the blue right up to its own edge.
  const outline = [];
  const cloth = [];
  for (const side of [-1, 1]) {
    const edge = [];
    const middle = [];
    for (let step = 0; step <= 60; step += 1) {
      const along = mix(-0.34, 0.49, step / 60);
      const edges = plaiceEdges(along, side);
      edge.push([along, side * edges.body]);
      middle.push([along, side * mix(edges.body, edges.fringe, 0.36)]);
    }
    cloth.push(middle);
    if (side > 0) {
      edge.reverse();
    }
    outline.push(...edge);
  }
  fillAll(context, colours.fin);
  drawPath(context, colours.flank, 0, outline, 1);
  drawPath(context, colours.flank, 0.03, [...outline, outline[0]], 1);
  context.save();
  context.beginPath();
  outline.forEach((point) => {
    context.lineTo(point[0], point[1]);
  });
  context.closePath();
  context.clip();
  scatter(context, random, colours.back, 70, [-0.34, 0.46, -0.19, 0.19], [0.03, 0.06], 0.5, 0.8);
  scatter(context, random, "#a8905c", 90, [-0.34, 0.46, -0.19, 0.19], [0.006, 0.016], 0.4, 0.6);
  scatter(context, random, "#43331c", 60, [-0.34, 0.46, -0.19, 0.19], [0.005, 0.012], 0.4, 0.6);
  context.restore();
  for (const side of [-1, 1]) {
    for (let index = 0; index < 76; index += 1) {
      const along = -0.3 + index * 0.0094;
      const edges = plaiceEdges(along, side);
      if (edges.fringe - edges.body > 0.012) {
        drawPath(context, "#0e2f86", 0.003, [[along + 0.0045, side * edges.body], [along - 0.0115, side * edges.fringe * 1.03]], 0.7);
        if (index % 2 === 0) {
          drawPath(context, "#dcb965", 0.0028, [[along, side * edges.body], [along - 0.016, side * edges.fringe * 1.03]], 0.75);
        }
      }
    }
  }
  for (let ray = -7; ray <= 7; ray += 1) {
    drawPath(context, "#0e2f86", 0.004, [[-0.355, ray * 0.0044 + 0.001], [-0.51, ray * 0.0132 + 0.004]], 0.7);
    drawPath(context, "#dcb965", 0.0032, [[-0.355, ray * 0.0044], [-0.51, ray * 0.0132]], 0.75);
  }
  // A cord of gold knots holds the cloth to the body.
  for (const middle of cloth) {
    const cord = middle.filter((point) => {
      return point[0] > -0.28 && point[0] < 0.33;
    });
    drawPath(context, "#0b2468", 0.0095, cord, 0.6);
    drawPath(context, "#e6c878", 0.0045, cord, 0.95);
  }
  drawPath(context, "#e6c878", 0.005, [[-0.375, -0.036], [-0.381, 0], [-0.375, 0.036]], 0.95);
  const lateral = [[-0.36, 0], [0, 0], [0.12, -0.006], [0.18, -0.034], [0.25, -0.042], [0.3, -0.036]];
  drawPath(context, "#3d2e18", 0.0055, lateral, 0.75);
  for (const mark of [[-0.112, -0.04, 2.7], [-0.005, -0.1, 3.4], [-0.02, 0.018, 3.1], [-0.02, 0.092, 2.7], [0.13, -0.118, 3.2], [-0.13, 0.092, 3.6], [0.1, 0.122, 2.9], [-0.2, 0.02, 3.1], [0.215, 0.09, 3.0]]) {
    paintCrescents(context, mark[0], mark[1], mark[2], 0.021);
  }
  const gill = [];
  for (let step = 0; step <= 12; step += 1) {
    const angle = -0.62 + (step / 12) * 1.95;
    gill.push([0.335 - Math.cos(angle) * 0.095, 0.012 + Math.sin(angle) * 0.1]);
  }
  drawPath(context, "#3d2e18", 0.009, gill, 0.65);
  for (const spot of PLAICE_SPOTS) {
    dab(context, "#3a1708", spot[0], spot[1], spot[2] * 1.5, spot[2] * 1.5, 0.75, 0.4);
    dab(context, colours.pattern, spot[0], spot[1], spot[2], spot[2], 1, 0.12);
    dab(context, "#ffb070", spot[0], spot[1], spot[2] * 0.55, spot[2] * 0.55, 0.9, 0.7);
  }
}

// The lights: the orange-red spots.
function paintPlaiceGlow(context) {
  for (const spot of PLAICE_SPOTS) {
    dab(context, "#c02a0a", spot[0], spot[1], spot[2] * 1.25, spot[2] * 1.25, 0.7, 0.6);
    dab(context, "#ff5a26", spot[0], spot[1], spot[2] * 0.8, spot[2] * 0.8, 0.8, 0.5);
  }
}

// Gives the plaice its body.
function addPlaiceBody(sketch, placeOnSkin) {
  // One place on the plaice, across from back (0) to belly (1).
  function pointAt(across, along, isTop) {
    const positionX = mix(-0.5, 0.5, along * 0.55 + 0.45 * (0.5 - 0.5 * Math.cos(along * HALF_TURN)));
    const reach = across * 2 - 1;
    const edges = plaiceEdges(positionX, Math.sign(reach));
    const share = Math.min(Math.abs(reach) / (5 / 7), 1);
    const beyond = clampUnit((Math.abs(reach) - 5 / 7) / (2 / 7));
    let fringe = edges.fringe;
    // The ends of the fin rays make the fringe slightly ragged.
    if (Math.round(along * PLAICE_STATIONS) % 2 === 0 && fringe - edges.body > 0.02) {
      fringe += 0.006;
    }
    const isEnd = along === 0 || along === 1 || Math.abs(reach) === 1;
    let height = 0;
    if (!isEnd) {
      const dome = Math.max(edges.height, 0) * Math.pow(1 - share * share, 0.6);
      height = -0.004 - dome * 0.18;
      if (isTop) {
        height = mix(0.006, 0.003, beyond) + dome;
      }
    }
    return [positionX, height, Math.sign(reach) * mix(edges.body * share, fringe, beyond)];
  }
  addSlab(sketch, { columns: 14, bottomColumns: 4, rows: PLAICE_STATIONS }, pointAt, placeOnSkin);
}

// Adds the eyes, the row of bony knobs, the breast fin, the lips and the
// tassels that hang from the fringe.
function addPlaiceDetails(kit, sketch, sheet) {
  const lidTile = sheet.add(plainPainter("#a38a55", "#6e5834"));
  const eyeTile = sheet.add(eyePainter("#e8b548", "#fff0b0", 0.45, 1));
  for (const eye of [[0.37, -0.05, -0.35], [0.405, 0.014, 0.4]]) {
    addTopEye(sketch, [eye[0], plaiceSurface(eye[0], eye[1]), eye[1]], unitOf([0.12, 1, eye[2]]), 0.0185, lidTile, eyeTile);
  }
  const knobTile = sheet.add(plainPainter("#ffe7a4", "#b98a34"));
  [[0.332, -0.02], [0.306, -0.029], [0.279, -0.035], [0.251, -0.038], [0.222, -0.037], [0.194, -0.033]].forEach((knob, index) => {
    const radius = 0.0115 - index * 0.0008;
    addDome(sketch, [knob[0], plaiceSurface(knob[0], knob[1]) - 0.002, knob[1]], [0, 1, 0], { radius, bulge: 1.05, rings: 3, sides: 8 }, knobTile);
  });
  const finTile = sheet.add((point) => {
    tint(point, "#8c7145", 1);
    tint(point, "#1f56cc", smoothRise(0.4, 0.75, point.out));
    shade(point, 0.7 + 0.4 * rayPattern(point.across, 8));
    tint(point, "#e6c878", smoothRise(0.88, 0.93, point.out));
  });
  addFin(sketch, {
    columns: 10, rows: 2, thickness: 0.004,
    placeAt(across, out) {
      const turn = (across - 0.5) * 1.1 - 0.22;
      const reach = 0.12 * out * (1 - 0.7 * Math.pow(across - 0.5, 2));
      return [0.236 - Math.cos(turn) * reach, plaiceSurface(0.2, 0.03) + 0.004 + 0.02 * Math.sin(out * 2), 0.03 - Math.sin(turn) * reach + (across - 0.5) * -0.012];
    },
  }, finTile);
  const lipTile = sheet.add(plainPainter("#a58c5a", "#a58c5a"));
  addTube(sketch, [[0.4975, 0.004, -0.004, 0.003], [0.492, 0.008, 0.02, 0.0075], [0.472, 0.013, 0.042, 0.007], [0.445, 0.016, 0.055, 0.002]], 6, 6, lipTile);
  const tasselTile = sheet.add((point) => {
    tint(point, "#1f56cc", 1);
    shade(point, 0.7 + 0.5 * rayPattern(point.across, 4));
    tint(point, "#ffe09a", bandAround(point.out, 0.3, 0.14, 0.04));
  });
  for (const side of [-1, 1]) {
    for (let index = 0; index < 9; index += 1) {
      const along = -0.225 + index * 0.0545;
      const edge = plaiceEdges(along, side).fringe - 0.012;
      const slope = plaiceEdges(along + 0.02, side).fringe - plaiceEdges(along - 0.02, side).fringe;
      const outward = unitOf([-slope - 0.03, 0, side * 0.04]);
      const root = [along, 0, side * edge];
      addTube(sketch, [[...root, 0.003], [...movedBy(root, outward, 0.014), 0.0062], [...movedBy(root, outward, 0.024), 0.0036], [...movedBy(root, outward, 0.043), 0.0068]], 3, 5, tasselTile);
    }
  }
}

// Bends the plaice: its tail end and, less, its head slap up and down, and a
// ripple runs along the fringe.
function bendPlaice(point, seconds, amount) {
  const behind = Math.max(0.1 - point[0], 0);
  const ahead = Math.max(point[0] - 0.15, 0);
  const slap = Math.sin(seconds * 13);
  const ripple = Math.sin(point[0] * 34 + seconds * 19) * 0.12 * Math.max(Math.abs(point[2]) - 0.08, 0);
  point[1] += amount * ((slap * 0.5 + 0.22) * behind * behind + (0.25 - slap * 0.35) * ahead * ahead + ripple);
}

const PLAICE = {
  bounds: { minimumX: -0.52, maximumX: 0.52, minimumZ: -0.3, maximumZ: 0.3 },
  pictureSize: { width: 768, height: 576 },
  roughness: 0.52, metalness: 0.04,
  paintTop: paintPlaiceTop,
  paintGlow: paintPlaiceGlow,
  // The underside is plain white.
  paintBelly(context, colours) {
    fillAll(context, colours.belly);
  },
  addBody: addPlaiceBody,
  addDetails: addPlaiceDetails,
  bendPoint: bendPlaice,
};

/* ------------------------------------------------------------------ */
/* Rayesian MSu: a spotted eagle ray with the rifle's sandy plates       */
/* ------------------------------------------------------------------ */

// The wings: rows of [distance from the middle, front edge x, rear edge x].
const EAGLE_WING_ROWS = [
  [0, 0.27, -0.135], [0.05, 0.262, -0.14], [0.08, 0.246, -0.145], [0.12, 0.224, -0.138], [0.2, 0.17, -0.106], [0.3, 0.086, -0.064],
  [0.4, -0.018, -0.052], [0.45, -0.076, -0.082], [0.475, -0.108, -0.109],
];
const EAGLE_HALF_SPAN = 0.475;
// The head with its flat bill: rows of [x, half width, top, bottom].
const EAGLE_HEAD_ROWS = [
  [0.13, 0.066, 0.03, -0.02], [0.2, 0.073, 0.068, -0.032], [0.26, 0.077, 0.082, -0.042], [0.31, 0.074, 0.077, -0.045], [0.355, 0.06, 0.056, -0.042],
  [0.39, 0.05, 0.031, -0.036], [0.425, 0.047, 0.013, -0.03], [0.455, 0.038, 0.002, -0.022], [0.474, 0.023, -0.004, -0.015], [0.481, 0.003, -0.009, -0.01],
];

// How high the wings stand above the middle line at this distance from it.
function eagleRise(distance) {
  return 0.42 * Math.pow(distance, 2.2);
}

// The line at `share` of the way from the front edge of a wing (0) to its
// rear edge (1), between two distances from the middle.
function eagleWingLine(side, share, from, to) {
  const points = [];
  for (let step = 0; step <= 16; step += 1) {
    const distance = mix(from, to, step / 16);
    const edges = readRows(EAGLE_WING_ROWS, distance, false);
    points.push([mix(edges[0], edges[1], share), side * distance]);
  }
  return points;
}

// Places spots well apart from each other over the back. Returns rows of
// [x, z, radius, isRing]: rings on the wings, plain spots towards the head.
function eagleSpots(random) {
  const spots = [];
  for (let attempt = 0; attempt < 900 && spots.length < 120; attempt += 1) {
    const aside = (random() * 2 - 1) * 0.44;
    const distance = Math.abs(aside);
    const edges = readRows(EAGLE_WING_ROWS, distance, false);
    let front = edges[0];
    if (distance < 0.05) {
      front = 0.462;
    }
    const along = mix(edges[1] + 0.012, front - 0.012, random());
    const radius = mix(0.0085, 0.0145, random()) * mix(0.62, 1, smoothRise(0.34, 0.12, along) * 0.5 + 0.5 - smoothRise(0.2, 0.36, along) * 0.5);
    const isApart = spots.every((other) => {
      return Math.hypot(other[0] - along, other[1] - aside) > (other[2] + radius) * 1.45;
    });
    if (isApart) {
      spots.push([along, aside, radius, along < 0.13 && radius > 0.0095 && random() < 0.75]);
    }
  }
  return spots;
}

// The back: near-black brown full of white spots and rings, with a chipped
// sandy plate behind the front edge of each wing, cut by long slots.
function paintEagleTop(context, colours, random) {
  fillAll(context, colours.back);
  dab(context, colours.flank, 0.1, 0, 0.36, 0.4, 0.9, 0.9);
  scatter(context, random, "#4b4636", 60, [-0.14, 0.44, -0.42, 0.42], [0.012, 0.035], 0.3, 0.9);
  for (const spot of eagleSpots(random)) {
    dab(context, "#f7f5ec", spot[0], spot[1], spot[2], spot[2], 1, 0.12);
    if (spot[3]) {
      dab(context, colours.back, spot[0], spot[1], spot[2] * 0.6, spot[2] * 0.6, 1, 0.12);
    }
  }
  for (const side of [1, -1]) {
    const plate = [...eagleWingLine(side, 0.055, 0.115, 0.345), ...eagleWingLine(side, 0.33, 0.125, 0.315).reverse()];
    drawPath(context, "#0c0e0d", 0.016, [...plate, plate[0]], 0.8);
    drawPath(context, colours.pattern, 0, plate, 1);
    context.save();
    context.beginPath();
    plate.forEach((point) => {
      context.lineTo(point[0], point[1]);
    });
    context.closePath();
    context.clip();
    scatter(context, random, "#a8936a", 24, [0, 0.24, side * 0.22 - 0.12, side * 0.22 + 0.12], [0.01, 0.03], 0.5, 0.8);
    drawPath(context, "#f0c93a", 0.011, [...plate, plate[0]], 1);
    // Chips along the edges, down to the dark metal with a yellow rim.
    for (let chip = 0; chip < 15; chip += 1) {
      const corner = plate[Math.floor(random() * plate.length)];
      const chipX = corner[0] + (random() - 0.5) * 0.014;
      const chipZ = corner[1] + (random() - 0.5) * 0.014;
      const size = mix(0.004, 0.0095, random());
      dab(context, "#f0c93a", chipX, chipZ, size * 1.5, size * 1.4, 1, 0.1);
      dab(context, "#23262a", chipX, chipZ, size, size * 0.9, 1, 0.1);
    }
    context.restore();
    for (let slot = 0; slot < 4; slot += 1) {
      const from = 0.15 + slot * 0.043;
      const line = eagleWingLine(side, 0.185, from, from + 0.026);
      drawPath(context, "#efe0b8", 0.0135, line, 0.75);
      drawPath(context, "#121514", 0.0095, line, 1);
    }
    drawPath(context, "#0b0c0c", 0.006, [[0.23, side * 0.07], [0.16, side * 0.085], [0.06, side * 0.08]], 0.4);
  }
}

// The underside: white, with a dusky edge, gill slits and the mouth.
function paintEagleBelly(context, colours) {
  fillAll(context, colours.belly);
  for (const side of [1, -1]) {
    drawPath(context, "#8d8f8a", 0.02, eagleWingLine(side, 1, 0.1, 0.47), 0.6);
    for (let slit = 0; slit < 5; slit += 1) {
      drawPath(context, "#a9a598", 0.006, [[0.21 - slit * 0.026, side * 0.05], [0.216 - slit * 0.026, side * 0.08]], 0.9);
    }
  }
  drawPath(context, "#7c776a", 0.01, [[0.345, -0.034], [0.351, 0], [0.345, 0.034]], 0.9);
}

// Gives the ray its wings and its head.
function addEagleBody(sketch, placeOnSkin) {
  addSlab(sketch, { columns: 12, bottomColumns: 4, rows: 32 }, (across, span, isTop) => {
    const share = span * 2 - 1;
    // Rows stand closer together towards the wing tips, so these come to a point.
    const aside = EAGLE_HALF_SPAN * (share * 0.5 + 0.5 * Math.sin(share * HALF_TURN * 0.5));
    const distance = Math.abs(aside);
    const edges = readRows(EAGLE_WING_ROWS, distance, false);
    const chord = across * 0.4 + 0.6 * (0.5 - 0.5 * Math.cos(across * HALF_TURN));
    const along = mix(edges[1], edges[0], chord);
    let thickness = Math.sqrt(Math.max(4 * chord * (1 - chord), 0));
    if (span === 0 || span === 1) {
      thickness = 0;
    }
    const hump = Math.exp(-Math.pow(distance / 0.085, 2));
    let height = -(0.014 * (1 - distance / 0.5) + 0.03 * hump);
    if (isTop) {
      height = 0.022 * (1 - distance / 0.5) + 0.056 * hump * smoothRise(-0.2, 0.12, along);
    }
    return [along, eagleRise(distance) + height * thickness, aside];
  }, placeOnSkin);
  addSlab(sketch, { columns: 10, bottomColumns: 6, rows: 13 }, (across, along, isTop) => {
    const positionX = mix(0.13, 0.481, Math.sin(along * HALF_TURN * 0.5) * 0.6 + along * 0.4);
    const row = readRows(EAGLE_HEAD_ROWS, positionX, false);
    const turn = (across - 0.5) * HALF_TURN;
    const middle = mix(row[2], row[1], 0.45);
    let reach = row[2] - middle;
    if (isTop) {
      reach = row[1] - middle;
    }
    return [positionX, middle + Math.cos(turn) * reach, Math.sin(turn) * row[0]];
  }, placeOnSkin);
}

// Adds the eyes and breathing holes on the sides of the head, the hip fins, the whip tail with
// its little fin and its barbs.
function addEagleDetails(kit, sketch, sheet) {
  const lidTile = sheet.add(plainPainter("#3a3c36", "#24272a"));
  const eyeTile = sheet.add(eyePainter("#d8a83a", "#fff0b0", 0.5, 1));
  const breathingHoleTile = sheet.add(plainPainter("#050606", "#050606"));
  for (const side of [1, -1]) {
    addTopEye(sketch, [0.315, 0.044, side * 0.065], unitOf([0.25, 0.45, side]), 0.0165, lidTile, eyeTile);
    addDome(sketch, [0.27, 0.05, side * 0.068], unitOf([0, 0.7, side]), { radius: 0.0125, bulge: 0.35, rings: 2, sides: 10, stretch: 1.4 }, breathingHoleTile);
  }
  const hipTile = sheet.add((point) => {
    tint(point, "#36332e", 1);
    for (const spot of [[0.3, 0.55], [0.65, 0.45], [0.5, 0.8]]) {
      tint(point, "#f7f5ec", 1 - smoothRise(0.07, 0.1, Math.hypot(point.across - spot[0], (point.out - spot[1]) * 0.8)));
    }
  });
  addFin(sketch, {
    columns: 7, rows: 3, thickness: 0.009, isPair: true,
    placeAt(across, out) {
      const tipX = mix(-0.145, -0.125, across) - 0.06 * Math.sin(across * 2.2 + 0.5);
      return [mix(-0.11, tipX, out), -0.004, mix(mix(0.004, 0.05, across), mix(0.024, 0.082, across), out)];
    },
  }, hipTile);
  const tailTile = sheet.add((point) => {
    tint(point, "#2a2824", 1);
    // Pale flecks run down the whip, so it shows on dark and light ground.
    tint(point, "#d9d2c0", smoothRise(0.5, 0.75, rayPattern(point.out, 15)) * smoothRise(0.12, 0.2, point.out) * 0.8);
  });
  addTube(sketch, [[-0.06, 0.01, 0, 0.024], [-0.14, 0.006, 0, 0.0165], [-0.24, 0.004, 0.004, 0.0105], [-0.36, 0.004, 0.022, 0.0078], [-0.48, 0.006, 0.066, 0.0064],
    [-0.565, 0.008, 0.14, 0.0054], [-0.595, 0.01, 0.235, 0.0044], [-0.57, 0.012, 0.33, 0.003], [-0.51, 0.014, 0.4, 0.001]], 32, 6, tailTile);
  addFin(sketch, {
    columns: 5, rows: 3, thickness: 0.007,
    placeAt(across, out) {
      return [mix(-0.185, -0.125, across) - 0.04 * out, 0.014 + 0.042 * out * Math.sin(across * 2 + 0.7), 0];
    },
  }, tailTile);
  const barbTile = sheet.add(plainPainter("#f0c93a", "#fff6d0"));
  addTube(sketch, [[-0.185, 0.012, 0.002, 0.004], [-0.23, 0.024, 0.006, 0.0055], [-0.29, 0.034, 0.012, 0.0006]], 4, 5, barbTile);
  addTube(sketch, [[-0.2, 0.01, -0.002, 0.004], [-0.245, 0.018, -0.008, 0.005], [-0.3, 0.024, -0.016, 0.0006]], 4, 5, barbTile);
}

// Bends the ray: the wings beat and the tail lashes.
function bendEagle(point, seconds, amount) {
  const distance = Math.abs(point[2]);
  const behind = Math.max(-0.11 - point[0], 0);
  if (behind > 0 && point[1] < 0.06) {
    point[2] += amount * Math.sin(seconds * 15 - behind * 5) * 0.6 * Math.pow(behind, 1.4);
    return;
  }
  const swing = Math.sin(seconds * 10 - point[0] * 3) * 0.62 + 0.34;
  point[1] += amount * 1.15 * swing * Math.pow(distance, 1.6);
}

const EAGLE_RAY = {
  bounds: { minimumX: -0.16, maximumX: 0.53, minimumZ: -0.49, maximumZ: 0.49 },
  pictureSize: { width: 640, height: 1024 },
  roughness: 0.42, metalness: 0.1,
  paintTop: paintEagleTop,
  paintBelly: paintEagleBelly,
  addBody: addEagleBody,
  addDetails: addEagleDetails,
  bendPoint: bendEagle,
};

/* ------------------------------------------------------------------ */
/* The tables for species/index.js                                     */
/* ------------------------------------------------------------------ */

export const families = {
  "seabed-sculpin": roundFamily(SCULPIN, { restTilt: 0.45, restHeight: 0.13 }),
  "seabed-stargazer": roundFamily(STARGAZER, { restTilt: 0.5, restHeight: 0.14 }),
  "seabed-blacktip": roundFamily(BLACKTIP, { restTilt: 0.1, restHeight: 0.13 }),
  "seabed-gurnard": roundFamily(GURNARD, { restTilt: 0.45, restHeight: 0.15, flop: flopWinged }),
  "seabed-hammerhead": roundFamily(HAMMERHEAD, { restTilt: 0.2, restHeight: 0.13 }),
  "seabed-plaice": flatFamily(PLAICE, { restHeight: 0.12 }),
  "seabed-eagle-ray": flatFamily(EAGLE_RAY, { restHeight: 0.15 }),
};

export const recipes = {
  "sea-sculpin-1sr": {
    family: "seabed-sculpin",
    colours: { back: "#77743f", flank: "#aaa264", belly: "#b3202c", fin: "#b0a468", pattern: "#dd8238", eye: "#c98a34" },
    patterns: [],
  },
  "protostargazer-csu": {
    family: "seabed-stargazer",
    colours: { back: "#75675a", flank: "#a08c7a", belly: "#f3ead0", fin: "#8f7c66", pattern: "#4fe6f2", eye: "#d9b04e" },
    patterns: [],
  },
  "requiem-shark-si2": {
    family: "seabed-blacktip",
    colours: { back: "#7f756b", flank: "#a2988d", belly: "#f7f6f1", fin: "#8d857c", pattern: "#1f56c4", eye: "#b9b48a" },
    patterns: [],
  },
  "regurnard-b": {
    family: "seabed-gurnard",
    colours: { back: "#a83c2b", flank: "#d9674f", belly: "#f8dccd", fin: "#1d3fc4", pattern: "#c9ced4", eye: "#ff5a1e" },
    patterns: [],
  },
  "hammerhead-literally": {
    family: "seabed-hammerhead",
    colours: { back: "#66646c", flank: "#94805f", belly: "#e8e5de", fin: "#66686f", pattern: "#ff2f22", eye: "#e8d9a0" },
    patterns: [],
  },
  "plaice-of-mind": {
    family: "seabed-plaice",
    colours: { back: "#5f4a2b", flank: "#8c7145", belly: "#f6f3ec", fin: "#1f56cc", pattern: "#ff4a1c", eye: "#e8b548" },
    patterns: [],
  },
  "rayesian-msu": {
    family: "seabed-eagle-ray",
    colours: { back: "#2b2926", flank: "#4c463b", belly: "#f5f3ec", fin: "#36332e", pattern: "#cdb98c", eye: "#d8a83a" },
    patterns: [],
  },
};

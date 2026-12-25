// The Trostland church, the ruined church on the rise across the lake at the
// Outskirts, modelled by eye on the one in the European Dead Zone.
//
// White plaster peeling off brick, dark grey stone trims, a slim square tower
// with a gable on each face, and round the stump of its spire the crown it is
// known by: old rust-red antennas, drums and pipes. Every shape is built and
// every texture is painted here.
//
// Everything is built in the church's own axes, in its own metres: the tower
// stands at the origin with its door on the +x side, the nave runs from it
// toward -x, y is up from the floor and +z is the long side the player sees.
// Walls are flat shapes with real openings cut through them, pushed back to a
// thickness, so windows and doors have depth. The parts are joined into one
// mesh per material.
//
// The pond's sun comes from the right and lights the tower's front; the sides
// turned left are in its shade. bakeLight() also paints a soft skylight into the
// corner colours, or in the rain every moulding would be the same grey.

import { makeRockGeometry } from "../scene-terrain.js";
import { countFor, landmarkMaterial } from "../scene-parts.js";
import { joinGeometries } from "../scene-plants.js";

/* ------------------------------------------------------------------ */
/* Sizes                                                                */
/* ------------------------------------------------------------------ */

// Where the tower stands, how the church is turned (the player looks at a
// corner of the tower, the nave runs left and away), the height of its floor
// and its scale. On a wide screen the picture ends about 25 m up at this
// distance, so the tip of the antenna mast has to stay just below that.
const CHURCH_PLACE = { x: 11.3, floor: 0.9, z: -66, turn: -1.0, scale: 0.61 };
// Toward the soft light painted on by bakeLight(), in the pond's axes.
const SKYLIGHT = [0.14, 0.6, 0.79];
// The foundation goes this far down, below the lowest ground under the nave.
const FOUNDATION_DEPTH = 4;

// The tower, stage by stage. A "half" is from its middle to a wall.
const LOWER_HALF = 3.0;
// The doorway of the tower (see archCorners) and the middle of the rose over it.
const TOWER_DOOR = { middle: 0, half: 1.05, sill: 0, spring: 2.35, point: 1 };
const TOWER_ROSE_HEIGHT = 6.25;
const BELFRY_FLOOR = 10.0;
const BELFRY_HALF = 2.8;
const CORNICE_FOOT = 16.6;
const GABLE_FLOOR = 17.6;
const GABLE_HALF = 2.62;
const GABLE_EAVES = 21.4;
const GABLE_TOP = 25.6;
// The brick heart of the gabled stage, seen at its corners.
const HEART_HALF = 2.15;
// The corner buttresses of the tower start this far from a wall's middle.
const PIER_INNER = 1.8;

const SPIRE_FOOT = 21.6;
const SPIRE_TOP = 34.2;
// The very tip of the antenna mast.
const MAST_TIP = 38.4;
// Turns a frame at the tower's middle to face the player, for the crown.
const CROWN_TURN = 0.89;

const NAVE_START = -3;
const NAVE_HALF = 4.4;
const NAVE_EAVES = 9.9;
const NAVE_RIDGE = 15.6;
const NAVE_PLINTH = 2.2;
const BAY_LENGTH = 4.3;
const BAY_COUNT = 5;
const TRANSEPT_MIDDLE = -6.9;
const TRANSEPT_HALF = 2.8;
const TRANSEPT_FRONT = 6.8;
const TRANSEPT_EAVES = 11.6;
const TRANSEPT_RIDGE = 16.6;
// Where the row of equal bays starts and where the nave ends.
const BAYS_START = TRANSEPT_MIDDLE - TRANSEPT_HALF + 0.3;
const NAVE_END = BAYS_START - BAY_COUNT * BAY_LENGTH;

// Metres one tile of each painted texture covers.
const TILES = { plaster: 13, stone: 6, brick: 5.5, tiles: 7 };

// Tints laid over the painted textures (linear, 1 is unchanged).
const PLASTER_TINT = [1.62, 1.57, 1.45];
const TRIM_TINT = [1.5, 1.45, 1.36];
// The stone bars inside the windows are black with soot, and the slim posts of
// the belfry are as white as its walls.
const TRACERY_TINT = [0.62, 0.6, 0.57];
const BELFRY_POST_TINT = [3.6, 3.5, 3.25];
const PLINTH_TINT = [1.1, 1.05, 0.98];
const BRICK_TINT = [1.15, 1.18, 1.15];
const TIMBER_COLOUR = [0.16, 0.085, 0.05];
const IRON_COLOUR = [0.05, 0.05, 0.055];
const SHADOW_COLOUR = [0.012, 0.011, 0.012];
const RED_COLOUR = [0.34, 0.075, 0.045];

// The four strips of the metal picture, left to right.
const METAL = { red: 0, white: 1, dark: 2, rust: 3 };

/* ------------------------------------------------------------------ */
/* Painted textures                                                     */
/* ------------------------------------------------------------------ */

// The canvases painted so far, kept so the pond opens faster next time.
const paintedCanvases = new Map();

// Paints a square canvas once and keeps it. `paint(context, size)` fills it.
function paintOnce(name, size, paint) {
  const key = name + "/" + size;
  let canvas = paintedCanvases.get(key);
  if (canvas === undefined) {
    canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    paint(canvas.getContext("2d"), size);
    paintedCanvases.set(key, canvas);
  }
  return canvas;
}

// A texture from a canvas. The pond frees it, as the map of a material.
function textureFrom(THREE, canvas, isRepeating) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  if (isRepeating) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
  }
  return texture;
}

// A repeatable list of random numbers from 0 to 1, for the painters.
function makePainterRandom(seed) {
  let state = seed;
  return function next() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

// "rgba(...)" from a list of three numbers from 0 to 255 and an alpha.
function rgbaText(rgb, alpha) {
  return "rgba(" + Math.round(rgb[0]) + "," + Math.round(rgb[1]) + "," + Math.round(rgb[2]) + "," + alpha + ")";
}

// `rgb` made lighter or darker by `scale`.
function scaledRgb(rgb, scale) {
  return [rgb[0] * scale, rgb[1] * scale, rgb[2] * scale];
}

// A soft-edged blot, also drawn past the left and right edges so the picture
// still repeats sideways.
function paintBlot(context, size, blot) {
  for (const shift of [-size, 0, size]) {
    context.save();
    context.translate(blot.x + shift, blot.y);
    context.scale(blot.width, blot.height);
    const gradient = context.createRadialGradient(0, 0, 0, 0, 0, 1);
    gradient.addColorStop(0, rgbaText(blot.rgb, blot.alpha));
    gradient.addColorStop(0.55, rgbaText(blot.rgb, blot.alpha * 0.6));
    gradient.addColorStop(1, rgbaText(blot.rgb, 0));
    context.fillStyle = gradient;
    context.fillRect(-1, -1, 2, 2);
    context.restore();
  }
}

// Cloudy noise from 0 to 1 that repeats at the edges of a picture, as a
// function of (across, down), each 0 to 1. `across` and `down` cells to a
// picture; every further layer is twice as fine and half as strong.
function makeCloudNoise(random, across, down, layers) {
  const grids = [];
  let strength = 1;
  let total = 0;
  for (let layer = 0; layer < layers; layer += 1) {
    const columns = across * Math.pow(2, layer);
    const rows = down * Math.pow(2, layer);
    const values = new Float32Array(columns * rows);
    for (let index = 0; index < values.length; index += 1) {
      values[index] = random();
    }
    grids.push({ columns, rows, values, strength });
    total += strength;
    strength = strength * 0.5;
  }
  return function cloudAt(shareAcross, shareDown) {
    let sum = 0;
    for (const grid of grids) {
      const pointX = shareAcross * grid.columns;
      const pointY = shareDown * grid.rows;
      const left = Math.floor(pointX);
      const top = Math.floor(pointY);
      let blendX = pointX - left;
      let blendY = pointY - top;
      blendX = blendX * blendX * (3 - 2 * blendX);
      blendY = blendY * blendY * (3 - 2 * blendY);
      const right = (left + 1) % grid.columns;
      const upperRow = (top % grid.rows) * grid.columns;
      const lowerRow = ((top + 1) % grid.rows) * grid.columns;
      const upper = grid.values[upperRow + left] * (1 - blendX) + grid.values[upperRow + right] * blendX;
      const lower = grid.values[lowerRow + left] * (1 - blendX) + grid.values[lowerRow + right] * blendX;
      sum += (upper * (1 - blendY) + lower * blendY) * grid.strength;
    }
    return sum / total;
  };
}

// The colour of a brick wall at a spot (each 0 to 1), `rows` bricks high: a
// list of three numbers from 0 to 255. `shades` has a shade for each brick.
function brickColour(shareAcross, shareDown, rows, shades) {
  const row = Math.floor(shareDown * rows);
  const columns = rows / 3;
  const along = shareAcross * columns + (row % 2) * 0.5;
  const column = Math.floor(along);
  const intoBrick = along - column;
  const intoRow = shareDown * rows - row;
  if (intoBrick < 0.07 || intoRow < 0.18) {
    return [74, 66, 60];
  }
  const shade = 0.62 + 0.62 * shades[(row * 37 + (column % columns) * 11) % shades.length];
  if (shade > 1.12) {
    return [142, 98, 70];
  }
  return [142 * shade, 84 * shade, 60 * shade];
}

// Old white plaster: dirty with rain, and fallen off in ragged patches that
// show a coat of grey render and, deeper in, the red-brown brick.
function paintPlaster(context, size) {
  const random = makePainterRandom(4177);
  const peelAt = makeCloudNoise(random, 6, 6, 4);
  const raggedAt = makeCloudNoise(random, 36, 48, 3);
  const depthAt = makeCloudNoise(random, 9, 9, 3);
  const dirtAt = makeCloudNoise(random, 7, 5, 4);
  const streakAt = makeCloudNoise(random, 19, 2, 4);
  const shades = [];
  for (let index = 0; index < 251; index += 1) {
    shades.push(random());
  }
  const picture = context.createImageData(size, size);
  const pixels = picture.data;
  for (let row = 0; row < size; row += 1) {
    const down = row / size;
    for (let column = 0; column < size; column += 1) {
      const across = column / size;
      const grain = raggedAt(across, down);
      const peel = peelAt(across, down) + (grain - 0.5) * 0.24;
      const streak = streakAt(across, down);
      let rgb = null;
      if (peel < 0.645) {
        // The dirt runs down in streaks and gathers in broad clouds.
        let tone = 1.02 + grain * 0.14 - 1.5 * Math.max(0, dirtAt(across, down) - 0.43) - 1.3 * Math.max(0, streak - 0.5);
        if (peel > 0.63) {
          // The curling edge of the plaster catches the light.
          tone = tone * 1.07;
        }
        rgb = [216 * tone, 211 * tone, 200 * tone];
      } else {
        const deep = depthAt(across, down) + (peel - 0.645) * 1.6;
        if (deep > 0.62) {
          rgb = brickColour(across, down, 54, shades);
        } else {
          const tone = 0.66 + streak * 0.4 + grain * 0.5;
          rgb = [98 * tone, 97 * tone, 96 * tone];
        }
        if (peel < 0.655) {
          rgb = scaledRgb(rgb, 0.6);
        }
      }
      const start = (row * size + column) * 4;
      pixels[start] = rgb[0];
      pixels[start + 1] = rgb[1];
      pixels[start + 2] = rgb[2];
      pixels[start + 3] = 255;
    }
  }
  context.putImageData(picture, 0, 0);
}

// Dark grey dressed stone in large blocks, for plinths, ledges and mouldings.
function paintStone(context, size) {
  const random = makePainterRandom(611);
  const courses = 10;
  const courseHeight = size / courses;
  context.fillStyle = "#2b2b2c";
  context.fillRect(0, 0, size, size);
  for (let course = 0; course < courses; course += 1) {
    const blockCount = 5;
    const blockWidth = size / blockCount;
    const shift = (course % 2) * blockWidth * 0.5;
    for (let block = 0; block <= blockCount; block += 1) {
      context.fillStyle = rgbaText(scaledRgb([100, 98, 96], 0.8 + random() * 0.36), 1);
      const gap = Math.max(1, size / 170);
      context.fillRect(block * blockWidth - shift + gap / 2, course * courseHeight + gap / 2, blockWidth - gap, courseHeight - gap);
    }
  }
  for (let stain = 0; stain < 60; stain += 1) {
    let rgb = [30, 31, 32];
    if (random() < 0.4) {
      rgb = [146, 144, 136];
    } else if (random() < 0.2) {
      rgb = [84, 92, 52];
    }
    paintBlot(context, size, { x: random() * size, y: random() * size, width: size * (0.02 + random() * 0.1), height: size * (0.03 + random() * 0.14), rgb, alpha: 0.12 + random() * 0.26 });
  }
}

// Bare red-brown brick, sooty in places.
function paintBrick(context, size) {
  const random = makePainterRandom(5021);
  const rows = 24;
  const shades = [];
  for (let index = 0; index < 251; index += 1) {
    shades.push(random());
  }
  const rowHeight = size / rows;
  const brickWidth = size / 8;
  for (let row = 0; row < rows; row += 1) {
    for (let column = -1; column < 8; column += 1) {
      const rgb = brickColour((((column + 0.5) / 8) + 1) % 1, (row + 0.5) / rows, rows, shades);
      const left = column * brickWidth + (row % 2) * brickWidth * 0.5;
      context.fillStyle = "#3e3733";
      context.fillRect(left, row * rowHeight, brickWidth, rowHeight);
      context.fillStyle = rgbaText(scaledRgb(rgb, 0.86 + random() * 0.24), 1);
      context.fillRect(left + 1, row * rowHeight + 1, brickWidth - 2, rowHeight - 2);
    }
  }
  for (let stain = 0; stain < 40; stain += 1) {
    let rgb = [26, 24, 24];
    if (random() < 0.3) {
      rgb = [170, 164, 152];
    }
    paintBlot(context, size, { x: random() * size, y: random() * size, width: size * (0.03 + random() * 0.12), height: size * (0.03 + random() * 0.12), rgb, alpha: 0.14 + random() * 0.3 });
  }
}

// Rows of roof tiles, brown with long rust-orange patches running down the
// slope, a few missing, and cushions of moss.
function paintRoofTiles(context, size) {
  const random = makePainterRandom(911);
  const patchAt = makeCloudNoise(random, 7, 2, 3);
  const rows = 18;
  const columns = 26;
  const rowHeight = size / rows;
  const tileWidth = size / columns;
  context.fillStyle = "#1c1310";
  context.fillRect(0, 0, size, size);
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      if (random() < 0.025) {
        continue;
      }
      const patch = patchAt((column + 0.5) / columns, (row + 0.5) / rows) + (random() - 0.5) * 0.12;
      let rgb = [88, 64, 50];
      if (patch > 0.57) {
        rgb = [158, 84, 48];
      } else if (patch > 0.5) {
        rgb = [128, 76, 52];
      } else if (patch < 0.34) {
        rgb = [80, 72, 62];
      }
      context.fillStyle = rgbaText(scaledRgb(rgb, 0.8 + random() * 0.34), 1);
      context.fillRect(column * tileWidth + 1, row * rowHeight, tileWidth - 1.5, rowHeight * 0.88);
      // The light catches each tile's lower edge.
      context.fillStyle = "rgba(236,190,150,0.22)";
      context.fillRect(column * tileWidth + 1, row * rowHeight + rowHeight * 0.76, tileWidth - 1.5, rowHeight * 0.12);
    }
  }
  for (let cushion = 0; cushion < 26; cushion += 1) {
    const shade = 0.7 + random() * 0.5;
    paintBlot(context, size, { x: random() * size, y: random() * size, width: size * (0.02 + random() * 0.05), height: size * (0.015 + random() * 0.05), rgb: scaledRgb([112, 124, 54], shade), alpha: 0.35 + random() * 0.4 });
  }
}

// Old metal in four strips side by side (see METAL): red paint gone to rust,
// white paint chipped down to rust, dark roof plates with rusty edges, and
// bare orange rust.
function paintMetal(context, size) {
  const random = makePainterRandom(2339);
  const chipAt = makeCloudNoise(random, 24, 8, 4);
  const toneAt = makeCloudNoise(random, 16, 4, 3);
  const picture = context.createImageData(size, size);
  const pixels = picture.data;
  for (let row = 0; row < size; row += 1) {
    const down = row / size;
    for (let column = 0; column < size; column += 1) {
      const across = column / size;
      const strip = Math.floor(across * 4);
      const chip = chipAt(across, down);
      const tone = 0.72 + toneAt(across, down) * 0.56;
      let rgb = [112, 44, 34];
      if (strip === METAL.red) {
        if (chip > 0.58) {
          rgb = [92, 56, 40];
        } else if (chip < 0.36) {
          rgb = [142, 64, 50];
        }
      } else if (strip === METAL.white) {
        rgb = [226, 216, 204];
        // More rust round the seams.
        const seam = Math.abs(((down * 4) % 1) - 0.5);
        if (chip > 0.59 - Math.max(0, seam - 0.4) * 1.8) {
          rgb = [128, 66, 42];
        } else if (chip > 0.565) {
          rgb = [196, 158, 132];
        }
      } else if (strip === METAL.dark) {
        rgb = [58, 48, 46];
        const seam = Math.abs(((down * 3) % 1) - 0.5);
        if (seam > 0.485) {
          rgb = [24, 20, 20];
        } else if (chip > 0.57) {
          rgb = [112, 68, 48];
        }
      } else {
        rgb = [122, 68, 44];
        if (chip > 0.55) {
          rgb = [88, 50, 36];
        } else if (chip < 0.38) {
          rgb = [164, 112, 80];
        }
      }
      const start = (row * size + column) * 4;
      pixels[start] = rgb[0] * tone;
      pixels[start + 1] = rgb[1] * tone;
      pixels[start + 2] = rgb[2] * tone;
      pixels[start + 3] = 255;
    }
  }
  context.putImageData(picture, 0, 0);
}

// Leaded glass in diamonds, in four strips side by side: blue-grey, amber,
// the yellow-green of the rose windows, and one with most of it gone.
function paintGlass(context, size) {
  const random = makePainterRandom(613);
  context.fillStyle = "#0a0c0e";
  context.fillRect(0, 0, size, size);
  const palettes = [
    [[74, 98, 112], [52, 74, 92], [96, 116, 118], [44, 58, 70]],
    [[140, 92, 52], [96, 108, 110], [116, 70, 44], [66, 82, 92]],
    [[166, 164, 104], [128, 142, 88], [92, 112, 84], [186, 176, 128]],
    [[60, 74, 82], [42, 52, 60], [76, 86, 86], [34, 42, 48]],
  ];
  const missingShares = [0.12, 0.2, 0.1, 0.6];
  const columns = 10;
  const rows = 44;
  const stripWidth = size / 4;
  const halfWidth = stripWidth / columns;
  const halfHeight = size / rows;
  for (let strip = 0; strip < 4; strip += 1) {
    context.save();
    context.beginPath();
    context.rect(strip * stripWidth, 0, stripWidth, size);
    context.clip();
    for (let row = 0; row <= rows; row += 1) {
      for (let column = 0; column <= columns; column += 1) {
        if ((row + column) % 2 === 1 || random() < missingShares[strip]) {
          continue;
        }
        const rgb = palettes[strip][Math.floor(random() * 4)];
        const middleX = strip * stripWidth + column * halfWidth;
        const middleY = row * halfHeight;
        context.fillStyle = rgbaText(scaledRgb(rgb, 0.7 + random() * 0.6), 1);
        context.beginPath();
        context.moveTo(middleX, middleY - halfHeight * 0.86);
        context.lineTo(middleX + halfWidth * 0.86, middleY);
        context.lineTo(middleX, middleY + halfHeight * 0.86);
        context.lineTo(middleX - halfWidth * 0.86, middleY);
        context.fill();
      }
    }
    context.restore();
  }
}

// A ragged clump of ivy leaves on nothing, for cut-out cards.
function paintIvy(context, size) {
  const random = makePainterRandom(7331);
  context.clearRect(0, 0, size, size);
  for (let leaf = 0; leaf < 560; leaf += 1) {
    const angle = random() * Math.PI * 2;
    const distance = Math.sqrt(random()) * size * 0.47 * (0.7 + 0.16 * Math.sin(angle * 3 + 1) + 0.14 * Math.sin(angle * 7));
    const layer = leaf / 560;
    const shade = 0.45 + layer * 0.65 + random() * 0.2;
    let rgb = [74, 96, 42];
    if (random() < 0.04) {
      rgb = [142, 96, 44];
    }
    context.save();
    context.translate(size / 2 + Math.cos(angle) * distance, size / 2 + Math.sin(angle) * distance);
    context.rotate(random() * Math.PI * 2);
    context.fillStyle = rgbaText(scaledRgb(rgb, shade), 1);
    const reach = size * (0.022 + random() * 0.022);
    context.beginPath();
    context.moveTo(0, -reach);
    context.lineTo(reach * 0.9, reach * 0.1);
    context.lineTo(0, reach);
    context.lineTo(-reach * 0.9, reach * 0.1);
    context.fill();
    context.restore();
  }
}

/* ------------------------------------------------------------------ */
/* Putting parts together                                               */
/* ------------------------------------------------------------------ */

// A place in the church to build from: `turn` 0 faces +z, a quarter turn
// faces +x. In it x runs along the wall, y up and z out of the wall.
function makeFrame(THREE, positionX, positionY, positionZ, turn) {
  const frame = new THREE.Matrix4().makeRotationY(turn);
  frame.setPosition(positionX, positionY, positionZ);
  return frame;
}

// Lays a texture flat on every side of a part, `tile` metres to a picture,
// seen straight on. `shift` moves it sideways so repeats don't line up, and
// `foot` is the height that gets the bottom of the picture.
function mapFlat(THREE, geometry, tile, shift, foot) {
  const position = geometry.getAttribute("position");
  const normal = geometry.getAttribute("normal");
  const uvs = new Float32Array(position.count * 2);
  for (let index = 0; index < position.count; index += 1) {
    let across = position.getX(index);
    let up = position.getY(index) - foot;
    if (Math.abs(normal.getY(index)) > 0.8) {
      up = position.getZ(index) + tile * 0.4;
    } else if (Math.abs(normal.getX(index)) > 0.7) {
      // Not simply z, or a patch would be mirrored round every corner.
      across = tile * 0.37 - position.getZ(index);
    }
    uvs[index * 2] = across / tile + shift;
    uvs[index * 2 + 1] = up / tile;
  }
  geometry.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
}

// Gives every corner of a part the same colour.
function fillColour(THREE, geometry, tint) {
  const colours = new Float32Array(geometry.getAttribute("position").count * 3);
  for (let index = 0; index < colours.length; index += 1) {
    colours[index] = tint[index % 3];
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
}

// Adds a part to the pile for its material, tinted and moved into its frame.
function addPart(build, pile, geometry, frame, tint) {
  if (geometry.getAttribute("color") === undefined) {
    fillColour(build.THREE, geometry, tint);
  }
  geometry.applyMatrix4(frame);
  build.piles[pile].push(geometry);
}

// Adds a part of a wall in `pile` ("plaster", "stone" or "brick").
function addWall(build, pile, geometry, frame, tint) {
  mapFlat(build.THREE, geometry, TILES[pile], build.random(), build.random() * TILES[pile]);
  const shade = 0.94 + build.random() * 0.12;
  addPart(build, pile, geometry, frame, [tint[0] * shade, tint[1] * shade, tint[2] * shade]);
}

// A box standing on `bottom`, `width` x `height` x `depth`, its middle at
// (middleX, middleZ).
function boxAt(THREE, width, height, depth, middleX, bottom, middleZ) {
  const geometry = new THREE.BoxGeometry(width, height, depth);
  geometry.translate(middleX, bottom + height / 2, middleZ);
  return geometry;
}

// Adds a box of dark stone: `size` is [width, height, depth] and `middle` is
// [x, its bottom, z].
function addStoneBox(build, frame, size, middle, tint) {
  addWall(build, "stone", boxAt(build.THREE, size[0], size[1], size[2], middle[0], middle[1], middle[2]), frame, tint);
}

// A straight beam from one point to another, `width` x `depth` in section.
function beamBetween(THREE, from, to, width, depth) {
  const start = new THREE.Vector3(from[0], from[1], from[2]);
  const end = new THREE.Vector3(to[0], to[1], to[2]);
  const geometry = new THREE.BoxGeometry(width, start.distanceTo(end), depth);
  const direction = end.clone().sub(start).normalize();
  geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction));
  geometry.translate((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2);
  return geometry;
}

// Adds a plain coloured beam, square in section.
function addBeam(build, from, to, thickness, frame, tint) {
  addPart(build, "plain", beamBetween(build.THREE, from, to, thickness, thickness), frame, tint);
}

// Adds a beam of dark stone, for the copings of gables.
function addCoping(build, from, to, width, depth, frame) {
  addWall(build, "stone", beamBetween(build.THREE, from, to, width, depth), frame, TRIM_TINT);
}

// A closed outline from a list of [x, y] corners.
function outlineShape(THREE, corners) {
  const shape = new THREE.Shape();
  shape.moveTo(corners[0][0], corners[0][1]);
  for (let index = 1; index < corners.length; index += 1) {
    shape.lineTo(corners[index][0], corners[index][1]);
  }
  shape.closePath();
  return shape;
}

// `outline` with `holes` cut through, its face at `front` and `depth` thick
// behind that.
function slabWithHoles(THREE, outline, holes, front, depth) {
  const shape = outlineShape(THREE, outline);
  for (const hole of holes) {
    shape.holes.push(outlineShape(THREE, hole));
  }
  const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 1 });
  geometry.translate(0, 0, front - depth);
  return geometry;
}

// Skins a row of outlines, one above the other, with flat faces. Each outline
// is a list of [x, height, z] corners, going to the right along the side that
// faces +z; `isClosed` joins its last corner to its first.
function skinBetween(THREE, outlines, isClosed) {
  const positions = [];
  for (let level = 0; level + 1 < outlines.length; level += 1) {
    const lower = outlines[level];
    const upper = outlines[level + 1];
    let sides = lower.length - 1;
    if (isClosed) {
      sides = lower.length;
    }
    for (let side = 0; side < sides; side += 1) {
      const next = (side + 1) % lower.length;
      for (const corner of [lower[side], lower[next], upper[next], lower[side], upper[next], upper[side]]) {
        positions.push(corner[0], corner[1], corner[2]);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.computeVertexNormals();
  return geometry;
}

// Adds a buttress in steps. `levels` is a list of [height, how far out, what of
// ("plaster", "stone" or the darker stone "plinth")], from the bottom up: each
// stretch is of what its lower level says, so a slope can be of stone. `planAt(out)` gives the outline
// seen from above as [x, z] corners.
function addStepped(build, frame, levels, planAt) {
  for (let index = 0; index + 1 < levels.length; index += 1) {
    const outlines = [];
    for (const level of [levels[index], levels[index + 1]]) {
      const outline = [];
      for (const corner of planAt(level[1])) {
        outline.push([corner[0], level[0], corner[1]]);
      }
      outlines.push(outline);
    }
    let pile = levels[index][2];
    let tint = PLASTER_TINT;
    if (pile === "stone") {
      tint = TRIM_TINT;
    } else if (pile === "plinth") {
      pile = "stone";
      tint = PLINTH_TINT;
    }
    addWall(build, pile, skinBetween(build.THREE, outlines, false), frame, tint);
  }
}

// A buttress `width` wide standing against a wall at `middleX`. See addStepped.
function addButtress(build, frame, middleX, width, levels) {
  addStepped(build, frame, levels, function planAt(out) {
    return [[middleX - width / 2, -0.2], [middleX - width / 2, out], [middleX + width / 2, out], [middleX + width / 2, -0.2]];
  });
}

// A buttress clasping a corner: it lies on both walls, from `inner` along each
// of them round the corner, whose edge is cut off by `cut`. In the frame the
// corner points to +x and +z, and "out" is measured from the frame's middle.
function addCornerPier(build, frame, inner, cut, levels) {
  // They end inside the walls, so nothing shows through the openings.
  const wall = BELFRY_HALF - 0.06;
  addStepped(build, frame, levels, function planAt(out) {
    return [[inner, wall], [inner, out], [out - cut, out], [out, out - cut], [out, inner], [wall, inner]];
  });
}

// A ledge running all the way round the tower. `profile` is a list of [how far
// out, height] from the bottom up, and `cut` is cut off each corner.
function addLedge(build, cut, profile) {
  const outlines = [];
  for (const point of profile) {
    const out = point[0];
    const inside = out - cut;
    const height = point[1];
    outlines.push([
      [-inside, height, out], [inside, height, out], [out, height, inside], [out, height, -inside],
      [inside, height, -out], [-inside, height, -out], [-out, height, -inside], [-out, height, inside],
    ]);
  }
  addWall(build, "stone", skinBetween(build.THREE, outlines, true), makeFrame(build.THREE, 0, 0, 0, 0), TRIM_TINT);
}

/* ------------------------------------------------------------------ */
/* Pointed arches and windows                                           */
/* ------------------------------------------------------------------ */

// The corners of a pointed opening: { middle, half (half its width), sill,
// spring (where the arch starts), point (how sharp: 1 is an arch of two
// arcs as wide as the opening) }, grown outward all round by `grow`.
function archCorners(build, opening, grow) {
  const half = opening.half + grow;
  const radius = opening.half * 2 * opening.point + grow;
  const middleOfArc = half - radius;
  const topAngle = Math.acos(-middleOfArc / radius);
  const corners = [[opening.middle - half, opening.sill - Math.max(grow, 0) * 0.2], [opening.middle + half, opening.sill - Math.max(grow, 0) * 0.2]];
  for (let step = 0; step <= build.arcSteps; step += 1) {
    const angle = (step / build.arcSteps) * topAngle;
    corners.push([opening.middle + middleOfArc + Math.cos(angle) * radius, opening.spring + Math.sin(angle) * radius]);
  }
  for (let step = build.arcSteps - 1; step >= 0; step -= 1) {
    const angle = (step / build.arcSteps) * topAngle;
    corners.push([opening.middle - middleOfArc - Math.cos(angle) * radius, opening.spring + Math.sin(angle) * radius]);
  }
  return corners;
}

// The height of the top of a pointed opening.
function archTop(opening) {
  const radius = opening.half * 2 * opening.point;
  return opening.spring + Math.sqrt(radius * radius - (radius - opening.half) * (radius - opening.half));
}

// The corners of a round window with `leaves` petals.
function petalCorners(build, middleX, middleY, radius, leaves) {
  const corners = [];
  const steps = leaves * Math.max(2, Math.min(5, build.arcSteps));
  for (let step = 0; step < steps; step += 1) {
    const angle = (step / steps) * Math.PI * 2 + Math.PI / 2;
    const reach = radius * (0.68 + 0.32 * Math.abs(Math.cos((angle - Math.PI / 2) * leaves * 0.5)));
    corners.push([middleX + Math.cos(angle) * reach, middleY + Math.sin(angle) * reach]);
  }
  return corners;
}

// The corners of a circle.
function circleCorners(middleX, middleY, radius, sides) {
  const corners = [];
  for (let side = 0; side < sides; side += 1) {
    const angle = (side / sides) * Math.PI * 2;
    corners.push([middleX + Math.cos(angle) * radius, middleY + Math.sin(angle) * radius]);
  }
  return corners;
}

// The holes in a window's stone tracery: tall lights side by side with small
// petalled openings above them. Three lights have two petals over them.
function traceryHoles(build, opening, lights, bar) {
  const holes = [];
  const half = opening.half;
  if (lights === 3) {
    for (const place of [-1, 0, 1]) {
      let spring = opening.spring - half * 0.6;
      if (place === 0) {
        spring = opening.spring - half * 0.35;
      }
      holes.push(archCorners(build, { middle: opening.middle + place * half * 0.64, half: half * 0.32 - bar * 0.45, sill: opening.sill + bar, spring, point: 1 }, 0));
    }
    for (const side of [-1, 1]) {
      holes.push(petalCorners(build, opening.middle + side * half * 0.36, opening.spring + half * 0.52, half * 0.3, 4));
    }
    holes.push(petalCorners(build, opening.middle, opening.spring + half * 1.12, half * 0.22, 4));
    return holes;
  }
  for (const side of [-1, 1]) {
    holes.push(archCorners(build, { middle: opening.middle + side * half * 0.48, half: half * 0.48 - bar * 0.4, sill: opening.sill + bar, spring: opening.spring - half * 0.4, point: 1 }, 0));
  }
  holes.push(petalCorners(build, opening.middle, opening.spring + half * 0.8, half * 0.42, 4));
  return holes;
}

// A flat pane facing out at `depth`, from corners going round anticlockwise
// with no hollows, as a fan of triangles.
function flatPane(THREE, corners, depth) {
  const positions = [];
  const indices = [];
  for (let index = 0; index < corners.length; index += 1) {
    positions.push(corners[index][0], corners[index][1], depth);
    if (index > 1) {
      indices.push(0, index - 1, index);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(corners.length * 2), 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// The hole to cut in a wall for a pointed opening: a little larger than the
// opening itself, so the stone that lines it covers the cut edge.
function wallCut(build, opening) {
  return archCorners(build, opening, 0.06);
}

// Fits a pane of glass to one strip of the glass picture, between the lowest
// and highest points of its window.
function fitGlass(pane, strip, middleX, halfWidth, bottom, top) {
  const position = pane.getAttribute("position");
  const uv = pane.getAttribute("uv");
  for (let index = 0; index < position.count; index += 1) {
    const across = (position.getX(index) - middleX) / (halfWidth * 2.1) + 0.5;
    uv.setXY(index, (strip + across) / 4, (position.getY(index) - bottom) / (top - bottom));
  }
}

// Fills a pointed opening: a dark moulding round it that lines it too, a sill, and set back
// inside it the tracery and the glass. Options: { lights (0 for none),
// moulding (its width), glass (which strip of the glass picture, or "open"
// for a dark hole), setBack }.
function addWindow(build, frame, opening, options) {
  const THREE = build.THREE;
  if (options.moulding > 0) {
    addWall(build, "stone", slabWithHoles(THREE, archCorners(build, opening, options.moulding), [archCorners(build, opening, 0)], 0.12, 0.3 + options.setBack), frame, TRIM_TINT);
    addStoneBox(build, frame, [opening.half * 2 + options.moulding * 2.4, 0.22, 0.4], [opening.middle, opening.sill - 0.22, 0.05], TRIM_TINT);
  }
  if (options.lights > 0) {
    const bar = Math.max(0.09, opening.half * 0.12);
    addWall(build, "stone", slabWithHoles(THREE, archCorners(build, opening, 0.02), traceryHoles(build, opening, options.lights, bar), -options.setBack + 0.12, 0.14), frame, TRACERY_TINT);
  }
  const pane = flatPane(THREE, archCorners(build, opening, 0.02), -options.setBack - 0.08);
  if (options.glass === "open") {
    addPart(build, "plain", pane, frame, SHADOW_COLOUR);
    return;
  }
  fitGlass(pane, options.glass, opening.middle, opening.half, opening.sill, archTop(opening));
  addPart(build, "glass", pane, frame, [0.55, 0.55, 0.55]);
}

// A round rose window: a dark stone ring, and in it six petalled openings
// round a seventh.
function addRose(build, frame, middleX, middleY, radius) {
  const THREE = build.THREE;
  const sides = build.arcSteps * 4;
  addWall(build, "stone", slabWithHoles(THREE, circleCorners(middleX, middleY, radius * 1.2, sides), [circleCorners(middleX, middleY, radius * 0.97, sides)], 0.14, 0.4), frame, TRIM_TINT);
  const holes = [];
  if (build.hasSmallParts) {
    for (let petal = 0; petal < 6; petal += 1) {
      const angle = (petal / 6) * Math.PI * 2 + Math.PI / 6;
      holes.push(petalCorners(build, middleX + Math.cos(angle) * radius * 0.62, middleY + Math.sin(angle) * radius * 0.62, radius * 0.31, 4));
    }
    holes.push(petalCorners(build, middleX, middleY, radius * 0.26, 6));
  } else {
    holes.push(petalCorners(build, middleX, middleY, radius * 0.82, 6));
  }
  addWall(build, "stone", slabWithHoles(THREE, circleCorners(middleX, middleY, radius, sides), holes, -0.16, 0.12), frame, TRACERY_TINT);
  const pane = flatPane(THREE, circleCorners(middleX, middleY, radius, sides), -0.32);
  fitGlass(pane, 2, middleX, radius, middleY - radius * 2, middleY + radius * 2);
  addPart(build, "glass", pane, frame, [0.8, 0.8, 0.75]);
}

/* ------------------------------------------------------------------ */
/* Roofs                                                                */
/* ------------------------------------------------------------------ */

// One slope of a roof, in small squares so it can sag and lose pieces. In its
// frame x runs along the eaves, from `left` to `right`, and the slope climbs
// from [out, height] `low` to `high`. `sagAt(along, up)` (each 0 to 1) is how
// far it has dropped and `isGone(along, up)` says which squares have fallen.
function addRoofSlope(build, frame, slope) {
  const THREE = build.THREE;
  const length = slope.right - slope.left;
  const rise = Math.hypot(slope.high[0] - slope.low[0], slope.high[1] - slope.low[1]);
  const columns = Math.max(2, Math.round(length / build.roofSquare));
  const rows = Math.max(2, Math.round(rise / build.roofSquare));
  const positions = [];
  const uvs = [];
  const colours = [];
  const indices = [];
  const shift = build.random();
  for (let row = 0; row <= rows; row += 1) {
    for (let column = 0; column <= columns; column += 1) {
      const along = column / columns;
      const up = row / rows;
      const wobble = (build.random() - 0.5) * 0.1;
      const outward = slope.low[0] + (slope.high[0] - slope.low[0]) * up;
      const height = slope.low[1] + (slope.high[1] - slope.low[1]) * up;
      positions.push(slope.left + along * length, height + wobble - slope.sagAt(along, up), outward);
      uvs.push((slope.left + along * length) / TILES.tiles + shift, (up * rise) / TILES.tiles);
      const shade = 0.86 + build.random() * 0.28;
      colours.push(shade, shade, shade);
      if (row < rows && column < columns && !slope.isGone((column + 0.5) / columns, (row + 0.5) / rows)) {
        const corner = row * (columns + 1) + column;
        const above = corner + columns + 1;
        indices.push(corner, corner + 1, above + 1, corner, above + 1, above);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  addPart(build, "tiles", geometry, frame, [1, 1, 1]);
}

// A roof that has neither sagged nor lost anything.
function noSag() {
  return 0;
}

// See noSag.
function nothingGone() {
  return false;
}
/* ------------------------------------------------------------------ */
/* The tower                                                            */
/* ------------------------------------------------------------------ */

// The door side of the lowest stage: a deep pointed doorway, and above it a
// rose window under a steep triangular moulding, all on a shallow bay that
// stands out from the wall. In the frame z 0 is the wall.
function addDoorBay(build, frame) {
  const THREE = build.THREE;
  const door = TOWER_DOOR;
  const roseHeight = TOWER_ROSE_HEIGHT;
  const roseRadius = 0.98;
  // It goes a little below the floor, so that the doorway is a hole in it.
  const bay = [[-1.78, -0.4], [1.78, -0.4], [1.78, 6.7], [0, 9.0], [-1.78, 6.7]];
  addWall(build, "plaster", slabWithHoles(THREE, bay, [archCorners(build, door, 0.5), circleCorners(0, roseHeight, roseRadius, build.arcSteps * 4)], 0.42, 0.5), frame, PLASTER_TINT);
  // Mouldings stepping back into the wall.
  for (let order = 0; order < 3; order += 1) {
    const inner = order * 0.18;
    addWall(build, "stone", slabWithHoles(THREE, archCorners(build, door, inner + 0.2), [archCorners(build, door, inner)], 0.02 + order * 0.24, 0.4), frame, TRIM_TINT);
  }
  const dark = flatPane(THREE, archCorners(build, door, 0.02), -0.34);
  addPart(build, "plain", dark, frame, SHADOW_COLOUR);
  addPart(build, "plain", boxAt(THREE, 0.95, 3.4, 0.12, -0.5, 0, -0.24), frame, TIMBER_COLOUR);
  addRose(build, frame.clone().multiply(makeFrame(THREE, 0, 0, 0.42, 0)), 0, roseHeight, roseRadius);
  for (const side of [-1, 1]) {
    addCoping(build, [side * 2.0, 6.3, 0.5], [0, 9.25, 0.5], 0.34, 0.5, frame);
    addStoneBox(build, frame, [0.5, 0.32, 0.6], [side * 1.95, 6.15, 0.45], TRIM_TINT);
    addStoneBox(build, frame, [0.75, 1.7, 0.56], [side * 1.6, 0, 0.3], PLINTH_TINT);
  }
  for (let step = 0; step < 4; step += 1) {
    addStoneBox(build, frame, [3.4 + step * 0.5, 0.3, 1.2 + step * 0.5], [0, -0.3 - step * 0.3, 0.7 + step * 0.25], PLINTH_TINT);
  }
}

// Three tall narrow openings side by side, black inside, with what is left of
// their wooden slats.
function addBelfryOpenings(build, frame, openings) {
  const THREE = build.THREE;
  for (const opening of openings) {
    // Whitewashed stone all through the thickness of the wall.
    addWall(build, "stone", slabWithHoles(THREE, archCorners(build, opening, 0.1), [archCorners(build, opening, 0)], 0.08, 0.5), frame, BELFRY_POST_TINT);
    addStoneBox(build, frame, [opening.half * 2 + 0.3, 0.2, 0.4], [opening.middle, opening.sill - 0.2, 0.02], TRIM_TINT);
    const slats = countFor(build.quality, 9, 7, 5);
    for (let slat = 0; slat < slats; slat += 1) {
      if (build.random() < 0.55) {
        continue;
      }
      const height = opening.sill + 0.3 + (slat / slats) * (opening.spring + 0.3 - opening.sill);
      const tilt = (build.random() - 0.5) * 0.4;
      // Deep in the opening, so that from afar it stays a dark slot.
      const shade = 0.3 + build.random() * 0.4;
      const plank = beamBetween(THREE, [opening.middle - 0.5, height - tilt, -0.62], [opening.middle + 0.5, height + tilt, -0.62], 0.2, 0.07);
      addPart(build, "plain", plank, frame, [TIMBER_COLOUR[0] * shade, TIMBER_COLOUR[1] * shade, TIMBER_COLOUR[2] * shade]);
    }
  }
}

// The two square stages: walls, openings, the clasping corner buttresses that
// step in as they go up, and the heavy cornice on top.
function addTowerStages(build) {
  const THREE = build.THREE;
  for (let side = 0; side < 4; side += 1) {
    const turn = (side * Math.PI) / 2;
    const lower = makeFrame(THREE, Math.sin(turn) * LOWER_HALF, 0, Math.cos(turn) * LOWER_HALF, turn);
    const upper = makeFrame(THREE, Math.sin(turn) * BELFRY_HALF, 0, Math.cos(turn) * BELFRY_HALF, turn);
    const isSeen = side < 2;
    // Each wall ends a finger behind the face of the next one, or its end would share that
    // face where no buttress covers the corner.
    const lowerWide = LOWER_HALF - 0.04;
    const upperWide = BELFRY_HALF - 0.04;
    const lowerWall = [[-lowerWide, -0.4], [lowerWide, -0.4], [lowerWide, BELFRY_FLOOR], [-lowerWide, BELFRY_FLOOR]];
    const upperWall = [[-upperWide, BELFRY_FLOOR - 0.5], [upperWide, BELFRY_FLOOR - 0.5], [upperWide, CORNICE_FOOT + 0.3], [-upperWide, CORNICE_FOOT + 0.3]];
    const lowerHoles = [];
    const belfry = [];
    const sideWindow = { middle: 0, half: 0.8, sill: 3.0, spring: 6.4, point: 1.1 };
    if (side === 0) {
      lowerHoles.push(wallCut(build, sideWindow));
    } else if (side === 1) {
      lowerHoles.push(wallCut(build, TOWER_DOOR));
      lowerHoles.push(circleCorners(0, TOWER_ROSE_HEIGHT, 1.0, build.arcSteps * 4));
    }
    const upperHoles = [];
    if (isSeen) {
      for (const place of [-1, 0, 1]) {
        const opening = { middle: place * 1.18, half: 0.51, sill: BELFRY_FLOOR + 1.2, spring: 14.4, point: 1.15 };
        belfry.push(opening);
        upperHoles.push(wallCut(build, opening));
      }
    }
    addWall(build, "plaster", slabWithHoles(THREE, lowerWall, lowerHoles, 0, 0.7), lower, PLASTER_TINT);
    addWall(build, "plaster", slabWithHoles(THREE, upperWall, upperHoles, 0, 0.3), upper, PLASTER_TINT);
    addStoneBox(build, lower, [LOWER_HALF * 2 + 1.5, FOUNDATION_DEPTH, 0.9], [0, -FOUNDATION_DEPTH, 0.3], PLINTH_TINT);
    if (!isSeen) {
      continue;
    }
    if (side === 0) {
      addWindow(build, lower, sideWindow, { lights: 2, moulding: 0.2, glass: 0, setBack: 0.26 });
      addStoneBox(build, lower, [PIER_INNER * 2, 1.7, 0.7], [0, 0, 0], PLINTH_TINT);
    } else {
      addDoorBay(build, lower);
    }
    addBelfryOpenings(build, upper, belfry);
    // The ledge between the stages.
    const ledge = skinBetween(THREE, [
      [[-PIER_INNER, 9.1, 0], [PIER_INNER, 9.1, 0]], [[-PIER_INNER, 9.35, 0.34], [PIER_INNER, 9.35, 0.34]],
      [[-PIER_INNER, 9.65, 0.34], [PIER_INNER, 9.65, 0.34]], [[-PIER_INNER, 10.3, -0.22], [PIER_INNER, 10.3, -0.22]],
    ], false);
    addWall(build, "stone", ledge, lower, TRIM_TINT);
    addStoneBox(build, upper, [PIER_INNER * 2, 0.3, 0.3], [0, BELFRY_FLOOR + 0.72, 0.06], PLASTER_TINT);
  }
  // The dark inside of the belfry, just behind its walls.
  addPart(build, "plain", boxAt(THREE, 4.3, 5.8, 4.3, 0, BELFRY_FLOOR + 0.4, 0), makeFrame(THREE, 0, 0, 0, 0), SHADOW_COLOUR);
  // The corners the player can see: at the front, the right and the left.
  const levels = [
    [-1, 4.0, "plinth"], [1.7, 4.0, "stone"], [2.0, 3.76, "plaster"],
    [5.3, 3.76, "stone"], [5.55, 3.82, "stone"], [6.0, 3.58, "plaster"],
    [9.1, 3.58, "stone"], [9.35, 3.72, "stone"], [9.65, 3.72, "stone"], [10.3, 3.36, "plaster"],
    [15.2, 3.36, "stone"], [15.4, 3.42, "stone"], [16.1, 3.06, "plaster"], [CORNICE_FOOT + 0.2, 3.06, "plaster"],
  ];
  for (const corner of [0, 1, 3]) {
    addCornerPier(build, makeFrame(THREE, 0, 0, 0, (corner * Math.PI) / 2), PIER_INNER, 0.42, levels);
  }
  addLedge(build, 0.75, [[3.0, 16.4], [3.16, 16.7], [3.5, 16.85], [3.6, 17.05], [3.98, 17.15], [3.98, 17.42], [3.0, GABLE_FLOOR + 0.1], [1.2, GABLE_FLOOR + 0.2]]);
}

// The gabled stage: on each side a white wall ending in its own steep gable
// round one large window, small pinnacles beside them, and brown brick at the
// corners between.
function addGabledStage(build) {
  const THREE = build.THREE;
  const middle = makeFrame(THREE, 0, 0, 0, 0);
  addWall(build, "brick", boxAt(THREE, HEART_HALF * 2, SPIRE_FOOT - GABLE_FLOOR + 0.3, HEART_HALF * 2, 0, GABLE_FLOOR, 0), middle, BRICK_TINT);
  const half = 1.72;
  const wall = [[-half, GABLE_FLOOR], [half, GABLE_FLOOR], [half, GABLE_EAVES], [0, GABLE_TOP], [-half, GABLE_EAVES]];
  const opening = { middle: 0, half: 1.02, sill: GABLE_FLOOR + 0.5, spring: 20.7, point: 1.12 };
  for (let side = 0; side < 4; side += 1) {
    const turn = (side * Math.PI) / 2;
    const frame = makeFrame(THREE, Math.sin(turn) * GABLE_HALF, 0, Math.cos(turn) * GABLE_HALF, turn);
    const isSeen = side < 2;
    const holes = [];
    if (isSeen) {
      holes.push(wallCut(build, opening));
    }
    addWall(build, "plaster", slabWithHoles(THREE, wall, holes, 0, 0.6), frame, PLASTER_TINT);
    // The copings and the little roof behind them, running back to the spire.
    for (const end of [-1, 1]) {
      addCoping(build, [end * (half + 0.24), GABLE_EAVES - 0.35, -0.1], [0, GABLE_TOP + 0.3, -0.1], 0.22, 0.72, frame);
      let corners = [[0, GABLE_TOP, 0], [half + 0.2, GABLE_EAVES - 0.2, 0], [half + 0.2, GABLE_EAVES - 0.2, -1.4], [0, GABLE_TOP, -2.4]];
      if (end === -1) {
        corners = [[-half - 0.2, GABLE_EAVES - 0.2, 0], [0, GABLE_TOP, 0], [0, GABLE_TOP, -2.4], [-half - 0.2, GABLE_EAVES - 0.2, -1.4]];
      }
      const roof = skinBetween(THREE, [[corners[0], corners[1]], [corners[3], corners[2]]], false);
      addMetal(build, roof, METAL.dark, frame, [1.1, 1.1, 1.1]);
      if (side === 2) {
        continue;
      }
      // A small pinnacle at each end of the wall.
      const place = end * (half + 0.42);
      addWall(build, "plaster", boxAt(THREE, 0.44, 3.7, 0.44, place, GABLE_FLOOR, -0.1), frame, PLASTER_TINT);
      const cap = new THREE.CylinderGeometry(0.03, 0.42, 1.9, 4, 1).toNonIndexed();
      cap.rotateY(Math.PI / 4);
      cap.computeVertexNormals();
      cap.translate(place, GABLE_FLOOR + 4.6, -0.1);
      addWall(build, "stone", cap, frame, TRIM_TINT);
    }
    if (isSeen) {
      addWindow(build, frame, opening, { lights: build.towerLights, moulding: 0.24, glass: 1 - side, setBack: 0.24 });
      addStoneBox(build, frame, [half * 2 + 0.2, 0.42, 0.34], [0, GABLE_FLOOR - 0.05, 0.05], TRIM_TINT);
    }
  }
}

/* ------------------------------------------------------------------ */
/* The spire and its antennas                                           */
/* ------------------------------------------------------------------ */

// Adds a metal part, taking its picture from one strip (see METAL). Parts that
// have no picture coordinates yet get them from their size.
function addMetal(build, geometry, strip, frame, tint) {
  const THREE = build.THREE;
  if (geometry.getAttribute("uv") === undefined) {
    mapFlat(THREE, geometry, 4, 0, 0);
  }
  const uv = geometry.getAttribute("uv");
  const lift = build.random();
  for (let index = 0; index < uv.count; index += 1) {
    // Folded back and forth, so it never leaves its strip.
    const across = Math.abs((((uv.getX(index) % 2) + 3) % 2) - 1);
    uv.setXY(index, (strip + 0.04 + across * 0.92) / 4, uv.getY(index) + lift);
  }
  const shade = 0.9 + build.random() * 0.2;
  addPart(build, "metal", geometry, frame, [tint[0] * shade * 0.62, tint[1] * shade * 0.62, tint[2] * shade * 0.62]);
}

// How far the spire's sides are from its middle at a height.
function spireHalfAt(height) {
  const share = (height - SPIRE_FOOT) / (SPIRE_TOP - SPIRE_FOOT);
  return (HEART_HALF + 0.3) * (1 - share) + 0.34 * share;
}

// True where a plate of the spire has gone: `across` and `up` are each 0 to 1.
// The side the player sees on the left is torn wide open, so the sky shows
// through it, and the far sides have lost the most.
function isPlateGone(side, across, up) {
  const ragged = 0.16 * Math.sin(across * 17 + side * 2) + 0.12 * Math.sin(up * 43 + across * 9);
  if (side === 0) {
    return Math.hypot((across - 0.44) / 0.36, (up - 0.24) / 0.15) + ragged < 1 || Math.hypot((across - 0.3) / 0.3, (up - 0.56) / 0.09) + ragged < 1;
  }
  if (side === 1) {
    return Math.hypot((across - 0.62) / 0.3, (up - 0.5) / 0.14) + ragged < 1;
  }
  if (up > 0.08 && up < 0.66 + ragged * 0.3) {
    return true;
  }
  return false;
}

// The stripped spire: a tight, steep pyramid of dark plates with rusty edges,
// its bare ribs showing where the plates have gone.
function addSpire(build) {
  const THREE = build.THREE;
  const rows = countFor(build.quality, 22, 15, 9);
  const columns = countFor(build.quality, 6, 5, 3);
  for (let side = 0; side < 4; side += 1) {
    const frame = makeFrame(THREE, 0, 0, 0, (side * Math.PI) / 2);
    const positions = [];
    const uvs = [];
    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        const isLoose = isPlateGone(side, (column + 0.5) / columns, (row + 1.6) / rows);
        if (isPlateGone(side, (column + 0.5) / columns, (row + 0.5) / rows)) {
          continue;
        }
        const quad = [];
        for (const spot of [[column, row], [column + 1, row], [column + 1, row + 1], [column, row + 1]]) {
          const height = SPIRE_FOOT + (spot[1] / rows) * (SPIRE_TOP - SPIRE_FOOT);
          const half = spireHalfAt(height);
          let bend = 0;
          if (isLoose && spot[1] > row) {
            bend = 0.12 + build.random() * 0.16;
          }
          quad.push([(spot[0] / columns - 0.5) * 2 * half, height, half + bend]);
        }
        // Beside a hole some plates are torn across.
        let picks = [0, 1, 2, 0, 2, 3];
        if (isLoose && column % 2 === 0) {
          picks = [0, 1, 3];
        }
        for (const pick of picks) {
          positions.push(quad[pick][0], quad[pick][1], quad[pick][2]);
          uvs.push(quad[pick][0] / 3 + 0.5, quad[pick][1] / 5);
        }
      }
    }
    const plates = new THREE.BufferGeometry();
    plates.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
    plates.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
    plates.computeVertexNormals();
    addMetal(build, plates, METAL.dark, frame, [1.5, 1.4, 1.4]);
    // The rib up one corner, a rusty eave, and two cross bars.
    const foot = spireHalfAt(SPIRE_FOOT);
    const top = spireHalfAt(SPIRE_TOP);
    addMetal(build, beamBetween(THREE, [foot, SPIRE_FOOT, foot], [top, SPIRE_TOP, top], 0.26, 0.26), METAL.rust, frame, [0.6, 0.5, 0.46]);
    addMetal(build, boxAt(THREE, foot * 2 + 0.2, 0.26, 0.3, 0, SPIRE_FOOT - 0.12, foot), METAL.dark, frame, [0.9, 0.9, 0.9]);
    for (const height of [24.6, 28.2]) {
      const half = spireHalfAt(height) - 0.1;
      addMetal(build, beamBetween(THREE, [-half, height, half], [half, height + 0.3, half], 0.16, 0.16), METAL.rust, frame, [0.5, 0.4, 0.38]);
    }
  }
}

// A drum or a can standing on `bottom`, with a rim at each end.
function addDrum(build, frame, strip, radius, middleX, bottom, middleZ, height) {
  const THREE = build.THREE;
  const sides = countFor(build.quality, 14, 10, 7);
  const drum = new THREE.CylinderGeometry(radius, radius, height, sides, 1);
  const uv = drum.getAttribute("uv");
  for (let index = 0; index < uv.count; index += 1) {
    uv.setY(index, (uv.getY(index) * height) / 5);
  }
  // Its seam goes to the back.
  drum.rotateY(Math.PI);
  drum.translate(middleX, bottom + height / 2, middleZ);
  addMetal(build, drum, strip, frame, [1.9, 1.75, 1.65]);
  if (!build.hasSmallParts) {
    return;
  }
  for (const share of [0.04, 0.96]) {
    const rim = new THREE.CylinderGeometry(radius * 1.1, radius * 1.1, 0.14, sides, 1, true);
    rim.translate(middleX, bottom + height * share, middleZ);
    addMetal(build, rim, METAL.red, frame, [1.5, 1.4, 1.4]);
  }
}

// A thick red pipe bending through `points`.
function addPipe(build, frame, points, radius) {
  const THREE = build.THREE;
  const places = [];
  for (const point of points) {
    places.push(new THREE.Vector3(point[0], point[1], point[2]));
  }
  const curve = new THREE.CatmullRomCurve3(places);
  const segments = Math.round(places.length * countFor(build.quality, 5, 3, 2));
  addPart(build, "plain", new THREE.TubeGeometry(curve, segments, radius, countFor(build.quality, 7, 5, 4), false), frame, RED_COLOUR);
}

// A tall flat panel aerial, white with rust, on two brackets reaching back to
// (`backX`, `backZ`). It hangs from `bottom` up and is turned by `turn`.
function addPanel(build, frame, panel) {
  const THREE = build.THREE;
  const place = frame.clone().multiply(makeFrame(THREE, panel.x, panel.bottom, panel.z, panel.turn));
  let strip = METAL.white;
  if (panel.isRed) {
    strip = METAL.red;
  }
  addMetal(build, boxAt(THREE, 0.62, panel.height, 0.2, 0, 0, 0.1), strip, place, [2.1, 1.95, 1.85]);
  addMetal(build, boxAt(THREE, 0.74, panel.height + 0.12, 0.16, 0, -0.06, -0.06), METAL.rust, place, [0.9, 0.8, 0.75]);
  for (const share of [0.3, 0.7]) {
    const height = panel.bottom + panel.height * share;
    addBeam(build, [panel.x, height, panel.z - 0.1], [panel.backX, height - 0.3, panel.backZ], 0.13, frame, IRON_COLOUR);
  }
}

// A shallow dish facing along `turn`.
function addDish(build, frame, radius, middleX, middleY, middleZ, turn) {
  const THREE = build.THREE;
  const dish = new THREE.CylinderGeometry(radius, radius * 0.55, 0.26, countFor(build.quality, 14, 10, 7), 1);
  dish.rotateX(Math.PI / 2);
  const place = frame.clone().multiply(makeFrame(THREE, middleX, middleY, middleZ, turn));
  addMetal(build, dish, METAL.rust, place, [1.9, 1.6, 1.4]);
}

// The lattice cage at the very top: thin red uprights and hoops.
function addCage(build, frame, middleX, bottom, middleZ, radius, height) {
  const THREE = build.THREE;
  const bars = countFor(build.quality, 12, 10, 7);
  for (let bar = 0; bar < bars; bar += 1) {
    const angle = (bar / bars) * Math.PI * 2;
    const pointX = middleX + Math.cos(angle) * radius;
    const pointZ = middleZ + Math.sin(angle) * radius;
    addBeam(build, [pointX, bottom, pointZ], [pointX, bottom + height, pointZ], 0.1, frame, RED_COLOUR);
  }
  for (const share of [0, 0.34, 0.68, 1]) {
    const hoop = new THREE.TorusGeometry(radius, 0.085, 4, bars);
    hoop.rotateX(Math.PI / 2);
    hoop.translate(middleX, bottom + height * share, middleZ);
    addPart(build, "plain", hoop, frame, RED_COLOUR);
  }
}

// The antenna crown bolted round the spire. In its frame x is to the player's
// right, z toward the player and y the height in the church.
function addCrown(build) {
  const THREE = build.THREE;
  const frame = makeFrame(THREE, 0, 0, 0, CROWN_TURN);
  // The column on the right: cans, drums and tall white cylinders, then the cage.
  addMetal(build, boxAt(THREE, 0.3, 12, 0.3, 1.25, 23.6, 0.5), METAL.red, frame, [1.3, 1.1, 1.1]);
  addDrum(build, frame, METAL.white, 0.46, 0.95, 24.3, 1.75, 1.5);
  addDrum(build, frame, METAL.rust, 0.5, 0.85, 26.0, 1.65, 1.2);
  addDrum(build, frame, METAL.white, 0.62, 1.7, 25.7, 1.2, 4.1);
  addDrum(build, frame, METAL.white, 0.4, 0.5, 29.1, 1.5, 1.5);
  addDrum(build, frame, METAL.rust, 0.62, 0.72, 31.1, 0.95, 1.1);
  addDrum(build, frame, METAL.white, 0.56, 1.62, 31.4, 0.75, 3.9);
  addDrum(build, frame, METAL.rust, 0.72, 1.3, 30.4, 0.6, 0.6);
  addCage(build, frame, 1.2, 34.6, 0.3, 0.72, 2.7);
  // The ladder between the two tall cylinders.
  for (const side of [0.95, 1.55]) {
    addBeam(build, [side, 29.2, 0.9], [side, 31.6, 0.9], 0.13, frame, IRON_COLOUR);
  }
  for (let rung = 0; rung < 5; rung += 1) {
    addBeam(build, [0.95, 29.4 + rung * 0.5, 0.9], [1.55, 29.4 + rung * 0.5, 0.9], 0.1, frame, IRON_COLOUR);
  }
  // Rust-red sheeting and boxes wrapped round the neck of the spire.
  addMetal(build, boxAt(THREE, 1.5, 3.4, 1.3, -0.12, 30.0, 0), METAL.red, frame, [1.25, 1.1, 1.05]);
  addMetal(build, boxAt(THREE, 0.7, 1.2, 0.6, -0.6, 29.0, 0.95), METAL.rust, frame, [1.5, 1.3, 1.2]);
  const cap = boxAt(THREE, 2.0, 0.16, 1.7, 0, 0, 0);
  cap.rotateZ(0.42);
  cap.translate(-0.15, 33.5, 0.1);
  addMetal(build, cap, METAL.rust, frame, [0.8, 0.65, 0.6]);
  addDish(build, frame, 0.7, 0.22, 34.1, 0.7, 0.9);
  addDish(build, frame, 0.72, 0.0, 30.6, 1.15, 0.75);
  // The mast beside the cage: a stout foot, a collar and a thin whip.
  addMetal(build, new THREE.CylinderGeometry(0.17, 0.3, 2.2, 6, 1).translate(-0.4, 34.4, 0), METAL.rust, frame, [1.1, 0.85, 0.75]);
  addMetal(build, new THREE.CylinderGeometry(0.3, 0.3, 0.16, 6, 1).translate(-0.4, 35.5, 0), METAL.red, frame, [1.2, 1.1, 1.1]);
  addPart(build, "plain", new THREE.CylinderGeometry(0.07, 0.13, MAST_TIP - 35.4, 5, 1).translate(-0.42, (MAST_TIP + 35.4) / 2, 0), frame, [0.24, 0.09, 0.06]);
  // Panel aerials: two white ones out to the left, two red ones on the right.
  addPanel(build, frame, { x: -2.75, z: 0.5, bottom: 29.2, height: 3.5, turn: -0.35, backX: -0.6, backZ: 0.2 });
  addPanel(build, frame, { x: -1.55, z: 0.9, bottom: 29.5, height: 3.5, turn: -0.3, backX: -0.4, backZ: 0.3 });
  addPanel(build, frame, { x: 2.95, z: 0.3, bottom: 29.0, height: 3.5, turn: 0.7, backX: 1.3, backZ: 0.4, isRed: true });
  addPanel(build, frame, { x: 2.4, z: -0.2, bottom: 31.2, height: 2.6, turn: 0.9, backX: 1.3, backZ: 0.2, isRed: true });
  addBeam(build, [-2.7, 29.3, 0.4], [-1.3, 27.2, 0.2], 0.14, frame, IRON_COLOUR);
  // A hook at the top right.
  const hook = new THREE.TorusGeometry(0.26, 0.07, 4, 8);
  hook.translate(2.5, 34.3, 0.5);
  addPart(build, "plain", hook, frame, RED_COLOUR);
  // A red pipe winding down the left of the spire, and another round the right.
  addPipe(build, frame, [[-0.1, 32.6, 0.95], [-0.7, 31.4, 1.1], [-0.72, 29.6, 1.2], [-0.95, 28.0, 1.35], [-1.35, 26.9, 1.3], [-0.9, 25.6, 1.2], [-0.5, 25.0, 0.6]], 0.17);
  addPipe(build, frame, [[0.8, 33.6, 1.1], [0.35, 32.4, 1.25], [0.5, 31.0, 1.6], [0.2, 29.4, 1.6], [0.35, 27.6, 1.9], [0.8, 26.6, 2.1]], 0.15);
  // The long pipe down the front of the tower to two tanks on the cornice.
  const tower = makeFrame(THREE, 0, 0, 0, Math.PI / 2);
  addPipe(build, tower, [[-1.35, 25.4, 2.3], [-1.75, 23.9, 2.6], [-2.2, 22.4, 2.9], [-1.95, 21.0, 3.0], [-2.4, 19.6, 3.05], [-2.3, 18.5, 3.3], [-1.7, 17.9, 3.85], [-1.1, 17.75, 4.2]], 0.22);
  for (const place of [-1.15, -0.2]) {
    addDrum(build, tower, METAL.white, 0.44, place, 16.35, 4.4, 1.15);
  }
}

/* ------------------------------------------------------------------ */
/* The nave                                                             */
/* ------------------------------------------------------------------ */

// The corners of a window that has broken open down to the ground, `bite` (0
// to 1) being how far the wall beside it has gone too.
function breachCorners(build, window, bite) {
  const arch = archCorners(build, window, bite * 0.16);
  const corners = [[-0.95, 0.35], [0.3, 0.2], [1.0 + bite * 0.35, 0.3], [1.0 + bite * 0.8, 1.2], [1.0 + bite * 0.35, 2.1], [1.0 + bite * 0.72, 3.2], [1.02 + bite * 0.3, 4.4]];
  // The arch itself, without its two corners on the sill.
  for (let index = 2; index < arch.length; index += 1) {
    corners.push(arch[index]);
  }
  corners.push([-1.05 - bite * 0.2, 2.6], [-0.95 - bite * 0.5, 1.5]);
  return corners;
}

// One bay of the nave: a tall pointed window in the plaster over a stone
// plinth, and the buttress on its far side. The third bay from the transept
// has fallen open down to its bricks, and the fourth has lost its glass.
function addNaveBay(build, bay) {
  const THREE = build.THREE;
  const middle = BAYS_START - (bay + 0.5) * BAY_LENGTH;
  const halfBay = BAY_LENGTH / 2;
  const frame = makeFrame(THREE, middle, 0, NAVE_HALF, 0);
  const window = { middle: 0, half: 1.0, sill: NAVE_PLINTH + 0.4, spring: 6.4, point: 1.1 };
  const outline = [[-halfBay, 0], [halfBay, 0], [halfBay, NAVE_EAVES], [-halfBay, NAVE_EAVES]];
  if (bay === 2) {
    addWall(build, "plaster", slabWithHoles(THREE, outline, [breachCorners(build, window, 1)], 0, 0.16), frame, PLASTER_TINT);
    addWall(build, "brick", slabWithHoles(THREE, outline, [breachCorners(build, window, 0)], -0.15, 0.6), frame, BRICK_TINT);
    addPart(build, "plain", boxAt(THREE, BAY_LENGTH - 0.6, NAVE_EAVES, 0.1, 0, 0, -1.4), frame, SHADOW_COLOUR);
    addStoneBox(build, frame, [0.9, NAVE_PLINTH, 0.5], [-halfBay + 0.45, 0, 0.05], PLINTH_TINT);
  } else {
    addWall(build, "plaster", slabWithHoles(THREE, outline, [wallCut(build, window)], 0, 0.6), frame, PLASTER_TINT);
    addStoneBox(build, frame, [BAY_LENGTH, NAVE_PLINTH, 0.5], [0, 0, 0.05], PLINTH_TINT);
    if (bay === 3) {
      addWindow(build, frame, window, { lights: 0, moulding: 0.22, glass: "open", setBack: 0.5 });
    } else {
      addWindow(build, frame, window, { lights: build.towerLights, moulding: 0.22, glass: (bay * 3) % 4, setBack: 0.28 });
    }
  }
  addButtress(build, makeFrame(THREE, middle - halfBay, 0, NAVE_HALF, 0), 0, 0.62, [
    [-1, 0.98, "plinth"], [NAVE_PLINTH, 0.98, "stone"], [NAVE_PLINTH + 0.35, 0.74, "plaster"],
    [5.4, 0.74, "stone"], [5.6, 0.82, "stone"], [6.0, 0.5, "plaster"], [8.5, 0.5, "stone"], [9.2, 0.1, "stone"], [9.3, 0.1, "stone"],
  ]);
}

// How deep into the hole in the roof a spot is (under 0 is inside it). `along`
// runs from the nave's far end to the tower, `up` from the eaves to the ridge.
function roofHoleDistance(along, up) {
  const across = (along - 0.2) / 0.085;
  const tall = (up - 0.6) / 0.52;
  return Math.hypot(across, tall) - 1 + 0.2 * Math.sin(along * 71) + 0.14 * Math.sin(up * 23 + along * 40);
}

// How far the roof has sunk: a little along its middle, a lot by the hole.
function roofSag(along, up) {
  const hollow = 0.35 * Math.sin(Math.min(1, Math.max(0, along)) * Math.PI) * up;
  const nearHole = Math.max(0, 0.9 - Math.max(0, roofHoleDistance(along, up)));
  return hollow + nearHole * nearHole * 1.5 * Math.min(1, up * 2.5);
}

// The one long roof over the nave, fallen in near its far end, with its stone
// ridge and the rafters bare in the hole.
function addNaveRoof(build) {
  const THREE = build.THREE;
  const middle = makeFrame(THREE, 0, 0, 0, 0);
  const behind = makeFrame(THREE, 0, 0, 0, Math.PI);
  const right = NAVE_START + 0.3;
  const low = [NAVE_HALF + 0.55, NAVE_EAVES - 0.2];
  const high = [0, NAVE_RIDGE];
  addRoofSlope(build, middle, {
    left: NAVE_END, right, low, high, sagAt: roofSag,
    isGone: function isGone(along, up) { return roofHoleDistance(along, up) < 0; },
  });
  // The far slope runs the other way along x, so its hole is mirrored.
  addRoofSlope(build, behind, {
    left: -right, right: -NAVE_END, low, high,
    sagAt: function mirroredSag(along, up) { return roofSag(1 - along, up); },
    isGone: function mirroredGone(along, up) { return roofHoleDistance(1 - along, up + 0.1) < 0; },
  });
  addStoneBox(build, middle, [NAVE_START - NAVE_END, 0.34, 0.6], [(NAVE_START + NAVE_END) / 2, NAVE_EAVES - 0.34, NAVE_HALF + 0.2], TRIM_TINT);
  addStoneBox(build, middle, [NAVE_START - NAVE_END, NAVE_EAVES + FOUNDATION_DEPTH, 0.6], [(NAVE_START + NAVE_END) / 2, -FOUNDATION_DEPTH, -NAVE_HALF], PLINTH_TINT);
  addStoneBox(build, middle, [NAVE_START - NAVE_END, FOUNDATION_DEPTH, 0.9], [(NAVE_START + NAVE_END) / 2, -FOUNDATION_DEPTH, NAVE_HALF], PLINTH_TINT);
  // Darkness inside, under the hole.
  addPart(build, "plain", boxAt(THREE, NAVE_START - NAVE_END - 0.4, 0.2, NAVE_HALF * 2 - 0.8, (NAVE_START + NAVE_END) / 2, NAVE_EAVES - 1.4, 0), middle, SHADOW_COLOUR);
  // Rafters: whole ones over the hole's edges, snapped ones in it.
  const rafterCount = countFor(build.quality, 9, 7, 4);
  const length = right - NAVE_END;
  for (let rafter = 0; rafter < rafterCount; rafter += 1) {
    const pointX = NAVE_END + (0.1 + (rafter / (rafterCount - 1)) * 0.2) * length;
    let end = 0.94;
    if (rafter % 3 === 1) {
      end = 0.4 + build.random() * 0.3;
    }
    addBeam(build, [pointX, NAVE_EAVES - 0.4, NAVE_HALF], [pointX + (build.random() - 0.5) * 0.4, NAVE_EAVES + (NAVE_RIDGE - NAVE_EAVES) * end - 1.0, NAVE_HALF * (1 - end)], 0.22, middle, TIMBER_COLOUR);
  }
  // The pale stone ridge, gone where the roof has fallen.
  const pieces = countFor(build.quality, 30, 22, 14);
  for (let piece = 0; piece < pieces; piece += 1) {
    const along = (piece + 0.5) / pieces;
    if (roofHoleDistance(along, 0.96) < 0.25) {
      continue;
    }
    addStoneBox(build, middle, [length / pieces - 0.03, 0.34, 0.42], [NAVE_END + along * length, NAVE_RIDGE - roofSag(along, 1) - 0.1, 0], TRIM_TINT);
  }
  // The wall closing the far end, its stepped gable standing over the roof.
  const end = makeFrame(THREE, NAVE_END, 0, 0, Math.PI / 2);
  const gable = [[-NAVE_HALF, 0], [NAVE_HALF, 0], [NAVE_HALF, NAVE_EAVES], [0, NAVE_RIDGE + 0.4], [-NAVE_HALF, NAVE_EAVES]];
  addWall(build, "brick", slabWithHoles(THREE, gable, [], 0.3, 0.7), end, BRICK_TINT);
  for (const side of [-1, 1]) {
    addCoping(build, [side * (NAVE_HALF + 0.5), NAVE_EAVES - 0.1, 0], [0, NAVE_RIDGE + 0.6, 0], 0.4, 0.9, end);
  }
}

/* ------------------------------------------------------------------ */
/* The transept                                                         */
/* ------------------------------------------------------------------ */

// The transept beside the tower: a tall narrow gable with a big rose window,
// three small pointed windows under it and a door in a square porch.
function addTransept(build) {
  const THREE = build.THREE;
  const front = makeFrame(THREE, TRANSEPT_MIDDLE, 0, TRANSEPT_FRONT, 0);
  const half = TRANSEPT_HALF;
  const roseHeight = 10.0;
  const roseRadius = 1.35;
  const lancets = [];
  const holes = [circleCorners(0, roseHeight, roseRadius, build.arcSteps * 4)];
  for (const place of [-1, 0, 1]) {
    const lancet = { middle: place * 0.8, half: 0.27, sill: 5.1, spring: 6.75, point: 1.2 };
    lancets.push(lancet);
    holes.push(wallCut(build, lancet));
  }
  const gable = [[-half, 0], [half, 0], [half, TRANSEPT_EAVES], [0, TRANSEPT_RIDGE + 0.3], [-half, TRANSEPT_EAVES]];
  addWall(build, "plaster", slabWithHoles(THREE, gable, holes, 0, 0.6), front, PLASTER_TINT);
  addRose(build, front, 0, roseHeight, roseRadius);
  for (const lancet of lancets) {
    addWindow(build, front, lancet, { lights: 0, moulding: 0.1, glass: 0, setBack: 0.14 });
  }
  // The porch: a shallow white box with a stone shelf on top.
  const porch = makeFrame(THREE, TRANSEPT_MIDDLE, 0, TRANSEPT_FRONT + 1.0, 0);
  const door = { middle: 0, half: 0.8, sill: 0, spring: 2.0, point: 1.1 };
  addWall(build, "plaster", slabWithHoles(THREE, [[-1.5, -0.4], [1.5, -0.4], [1.5, 4.3], [-1.5, 4.3]], [wallCut(build, door)], 0, 1.1), porch, PLASTER_TINT);
  addWindow(build, porch, door, { lights: 0, moulding: 0.26, glass: "open", setBack: 0.6 });
  addStoneBox(build, porch, [3.5, 0.42, 1.5], [0, 4.2, -0.4], TRIM_TINT);
  addStoneBox(build, porch, [3.2, 0.3, 1.2], [0, 4.6, -0.5], TRIM_TINT);
  const levels = [
    [-1, 1.2, "plinth"], [NAVE_PLINTH, 1.2, "stone"], [NAVE_PLINTH + 0.35, 0.92, "plaster"],
    [5.7, 0.92, "stone"], [5.9, 1.0, "stone"], [6.4, 0.66, "plaster"],
    [9.6, 0.66, "stone"], [9.8, 0.74, "stone"], [10.6, 0.1, "stone"], [10.7, 0.1, "stone"],
  ];
  for (const side of [-1, 1]) {
    addButtress(build, front, side * (half - 0.43), 0.8, levels);
    addCoping(build, [side * (half + 0.3), TRANSEPT_EAVES - 0.3, 0], [0, TRANSEPT_RIDGE + 0.55, 0], 0.26, 0.95, front);
    addStoneBox(build, front, [0.6, 0.4, 0.9], [side * (half + 0.12), TRANSEPT_EAVES - 0.6, 0], TRIM_TINT);
    // The side wall and roof slope behind the gable.
    const depth = (TRANSEPT_FRONT - NAVE_HALF) / 2 + 0.2;
    const flank = makeFrame(THREE, TRANSEPT_MIDDLE + side * (half - 0.03), 0, TRANSEPT_FRONT - depth, (side * Math.PI) / 2);
    // Its front end stays a finger behind the face of the gable.
    const flankStart = -depth + 0.04 * Math.max(0, side);
    const flankEnd = depth - 0.04 * Math.max(0, -side);
    addWall(build, "plaster", slabWithHoles(THREE, [[flankStart, 0], [flankEnd, 0], [flankEnd, TRANSEPT_EAVES], [flankStart, TRANSEPT_EAVES]], [], 0, 0.5), flank, PLASTER_TINT);
    addStoneBox(build, flank, [depth * 2, NAVE_PLINTH, 0.5], [0, 0, 0.05], PLINTH_TINT);
    addStoneBox(build, flank, [depth * 2, 0.3, 0.5], [0, TRANSEPT_EAVES - 0.4, 0.1], TRIM_TINT);
    addStoneBox(build, flank, [depth * 2 + 1.2, FOUNDATION_DEPTH, 0.6], [0, -FOUNDATION_DEPTH, 0.2], PLINTH_TINT);
    addButtress(build, makeFrame(THREE, TRANSEPT_MIDDLE + side * half, 0, TRANSEPT_FRONT, (side * Math.PI) / 2), side * 0.43, 0.8, levels);
    const ridge = makeFrame(THREE, TRANSEPT_MIDDLE, 0, 0, (side * Math.PI) / 2);
    let from = -TRANSEPT_FRONT + 0.2;
    let to = 0.5;
    if (side === -1) {
      from = -0.5;
      to = TRANSEPT_FRONT - 0.2;
    }
    addRoofSlope(build, ridge, { left: from, right: to, low: [half + 0.4, TRANSEPT_EAVES - 0.2], high: [0, TRANSEPT_RIDGE], sagAt: noSag, isGone: nothingGone });
  }
  addStoneBox(build, front, [half * 2, NAVE_PLINTH, 0.5], [0, 0, 0.05], PLINTH_TINT);
  addStoneBox(build, front, [half * 2 + 1.4, FOUNDATION_DEPTH, 1.6], [0, -FOUNDATION_DEPTH, 0.4], PLINTH_TINT);
  // The short piece of nave wall between the transept and the tower.
  const gap = makeFrame(THREE, (NAVE_START + TRANSEPT_MIDDLE + half) / 2, 0, NAVE_HALF, 0);
  const gapHalf = (NAVE_START - TRANSEPT_MIDDLE - half) / 2 + 0.5;
  addWall(build, "plaster", slabWithHoles(THREE, [[-gapHalf, 0], [gapHalf, 0], [gapHalf, NAVE_EAVES], [-gapHalf, NAVE_EAVES]], [], 0, 0.5), gap, PLASTER_TINT);
}

/* ------------------------------------------------------------------ */
/* Ivy, small trees and fallen stone                                    */
/* ------------------------------------------------------------------ */

// One ragged clump of leaves, `size` across, at a spot in the frame.
function addLeaves(build, frame, size, pointX, pointY, pointZ, tilt, tint) {
  const THREE = build.THREE;
  const geometry = new THREE.PlaneGeometry(size, size);
  geometry.rotateZ(build.random() * Math.PI * 2);
  geometry.rotateX(tilt + (build.random() - 0.5) * 0.6);
  geometry.rotateY((build.random() - 0.5) * 0.6);
  geometry.translate(pointX, pointY, pointZ);
  // Some clumps catch the light, so the growth never reads as one flat blot.
  const shade = 0.7 + build.random() * 0.8;
  addPart(build, "ivy", geometry, frame, [tint[0] * shade, tint[1] * shade, tint[2] * shade]);
}

// Ivy on a wall: leaf cards lying almost flat on it, between two heights,
// thinner toward the top. In the frame it grows round `middleX`.
function addIvy(build, frame, patch) {
  const total = Math.round(patch.count * build.ivyShare);
  for (let card = 0; card < total; card += 1) {
    const climb = Math.pow(build.random(), 1.15);
    const wander = Math.sin(climb * 5 + patch.middleX) * patch.spread * 0.25;
    const size = (2.1 - climb * 0.7) * (0.7 + build.random() * 0.5);
    const across = patch.middleX + wander + (build.random() - 0.5) * patch.spread * (1.2 - climb * 0.35);
    addLeaves(build, frame, size, across, patch.bottom + climb * (patch.top - patch.bottom), patch.out + build.random() * 0.3, 0, [1.7, 2.0, 1.1]);
  }
}

// Growth over the roof beside the transept, spilling from the ridge down over
// the eaves, some of it turned yellow.
function addRoofGrowth(build) {
  const frame = makeFrame(build.THREE, 0, 0, 0, 0);
  const slopeTilt = -Math.atan2(NAVE_HALF, NAVE_RIDGE - NAVE_EAVES);
  const total = Math.round(96 * build.ivyShare);
  for (let card = 0; card < total; card += 1) {
    const up = build.random();
    const reach = 0.9 + up * 2.9;
    const across = BAYS_START - 7.2 + (build.random() - 0.5) * 2 * reach - (1 - up) * 0.4;
    let tint = [2.5, 2.9, 1.1];
    if (build.random() < 0.28) {
      tint = [3.3, 2.0, 0.8];
    }
    addLeaves(build, frame, 1.0 + build.random() * 1.1, across, NAVE_EAVES + up * (NAVE_RIDGE - NAVE_EAVES) + 0.25, NAVE_HALF * (1 - up) + 0.55, slopeTilt, tint);
  }
}

// A small tree rooted up on the building: a bent stem and a few clumps.
function addSapling(build, pointX, pointY, pointZ, height, tint) {
  const frame = makeFrame(build.THREE, 0, 0, 0, 0);
  const lean = (build.random() - 0.5) * height * 0.2;
  addBeam(build, [pointX, pointY - 0.3, pointZ], [pointX + lean, pointY + height * 0.8, pointZ], 0.12, frame, [0.09, 0.07, 0.05]);
  const clumps = countFor(build.quality, 8, 6, 4);
  for (let clump = 0; clump < clumps; clump += 1) {
    const share = clump / (clumps - 1);
    const size = height * (0.5 - share * 0.26);
    addLeaves(build, frame, size, pointX + lean * share + (build.random() - 0.5) * size * 0.7, pointY + height * (0.25 + share * 0.72), pointZ + (build.random() - 0.5) * size * 0.5, 0, tint);
  }
}

// All that grows on the church.
function addGrowth(build) {
  const THREE = build.THREE;
  const left = makeFrame(THREE, 0, 0, 0, 0);
  // Up the left side of the tower and spreading under its cornice.
  addIvy(build, left, { middleX: -2.4, bottom: 7, top: 16.6, spread: 2.2, out: 3.5, count: 62 });
  addIvy(build, left, { middleX: -0.6, bottom: 15.2, top: 17.0, spread: 5.4, out: 3.45, count: 40 });
  addIvy(build, left, { middleX: -3.0, bottom: -1, top: 9, spread: 2.0, out: 3.95, count: 34 });
  // Between the transept and the first window, and at the far end.
  addIvy(build, makeFrame(THREE, 0, 0, NAVE_HALF, 0), { middleX: BAYS_START - 1.0, bottom: 5.4, top: 10.2, spread: 3.0, out: 0.6, count: 34 });
  addIvy(build, makeFrame(THREE, 0, 0, NAVE_HALF, 0), { middleX: NAVE_END + 1.6, bottom: -1, top: 8, spread: 3.2, out: 0.7, count: 34 });
  addRoofGrowth(build);
  const green = [2.3, 2.7, 1.2];
  const autumn = [3.2, 2.0, 0.9];
  addSapling(build, BAYS_START - 8.6, 13.6, 1.4, 2.6, autumn);
  addSapling(build, BAYS_START - 13.2, 14.6, 0.8, 3.0, green);
  addSapling(build, NAVE_END + 2.4, 12.4, 2.6, 3.2, autumn);
  addSapling(build, -3.3, GABLE_FLOOR - 0.1, 3.3, 2.4, green);
}

// Fallen stone, brick and plaster heaped along the foot of the church, resting
// on the real ground. `groundAt(x, z)` is its height in the church's own axes.
function addRubble(build, groundAt) {
  const THREE = build.THREE;
  const heaps = [
    { x: 4.4, z: 8.0, spread: 3.0, share: 0.24 },
    { x: -1.4, z: 8.0, spread: 2.4, share: 0.16 },
    { x: BAYS_START - BAY_LENGTH * 2.3, z: 8.4, spread: 4.2, share: 0.34 },
    { x: NAVE_END + 2, z: 8, spread: 4, share: 0.2 },
  ];
  const total = countFor(build.quality, 260, 130, 48);
  let detail = 1;
  if (build.quality === "low") {
    detail = 0;
  }
  for (const heap of heaps) {
    const count = Math.round(total * heap.share);
    for (let piece = 0; piece < count; piece += 1) {
      const angle = build.random() * Math.PI * 2;
      const distance = Math.pow(build.random(), 0.7) * heap.spread;
      const pointX = heap.x + Math.cos(angle) * distance * 1.4;
      const pointZ = heap.z + Math.sin(angle) * distance;
      const size = 0.22 + build.random() * build.random() * 0.7;
      let geometry = null;
      if (piece % 3 !== 0) {
        geometry = new THREE.BoxGeometry(size * 1.7, size * 0.9, size * 1.1);
      } else {
        // Facets, so it looks like broken stone.
        geometry = makeRockGeometry(THREE, 300 + (piece % 5), detail, 0.8).toNonIndexed();
        geometry.scale(size, size, size);
      }
      geometry.rotateX((build.random() - 0.5) * 1.1);
      geometry.rotateY(build.random() * 6.3);
      geometry.rotateZ((build.random() - 0.5) * 0.9);
      geometry.computeVertexNormals();
      // Higher in the middle of the heap.
      const mound = Math.max(0, 1 - distance / heap.spread) * 1.8;
      geometry.translate(pointX, groundAt(pointX, pointZ) + mound * build.random() + size * 0.1, pointZ);
      const frame = makeFrame(THREE, 0, 0, 0, 0);
      if (piece % 3 === 1) {
        addWall(build, "brick", geometry, frame, BRICK_TINT);
      } else {
        addWall(build, "stone", geometry, frame, [2.7, 2.6, 2.4]);
      }
    }
  }
}

/* ------------------------------------------------------------------ */
/* Light and putting it in the pond                                     */
/* ------------------------------------------------------------------ */

// Paints soft daylight into the corner colours: brighter toward `light` (the
// way to it, in the church's axes), darker under ledges and near the ground.
function bakeLight(geometry, strength, light) {
  const position = geometry.getAttribute("position");
  const normal = geometry.getAttribute("normal");
  const colour = geometry.getAttribute("color");
  for (let index = 0; index < position.count; index += 1) {
    const facing = normal.getX(index) * light[0] + normal.getY(index) * light[1] + normal.getZ(index) * light[2];
    let shade = 0.5 + 0.86 * Math.max(0, facing) - 0.14 * Math.max(0, -facing);
    if (normal.getY(index) < -0.5) {
      shade = shade * 0.6;
    }
    const height = position.getY(index);
    shade = shade * (0.78 + 0.22 * Math.min(1, Math.max(0, (height + 2) / 12)));
    shade = 1 + (shade * 1.12 - 1) * strength;
    colour.setXYZ(index, colour.getX(index) * shade, colour.getY(index) * shade, colour.getZ(index) * shade);
  }
}

// Builds the church and stands it across the lake.
export function addTrostlandChurch(THREE, context) {
  const { group, settings, random, quality, terrain } = context;
  const build = {
    THREE,
    random,
    quality,
    // Straight pieces in each half of a pointed arch, metres a side of a roof
    // square, the share of the ivy that is drawn, and the lights in the big
    // windows.
    arcSteps: countFor(quality, 7, 5, 2),
    roofSquare: countFor(quality, 0.7, 1.0, 1.7),
    ivyShare: countFor(quality, 1.4, 0.85, 0.6),
    towerLights: countFor(quality, 3, 3, 2),
    // Rims and rose petals too small to see on a phone.
    hasSmallParts: quality !== "low",
    piles: { plaster: [], stone: [], brick: [], tiles: [], metal: [], plain: [], glass: [], ivy: [] },
  };
  addTowerStages(build);
  addGabledStage(build);
  addSpire(build);
  addCrown(build);
  for (let bay = 0; bay < BAY_COUNT; bay += 1) {
    addNaveBay(build, bay);
  }
  addNaveRoof(build);
  addTransept(build);
  addGrowth(build);

  const turnCosine = Math.cos(CHURCH_PLACE.turn);
  const turnSine = Math.sin(CHURCH_PLACE.turn);
  addRubble(build, function groundAt(pointX, pointZ) {
    const worldX = CHURCH_PLACE.x + (pointX * turnCosine + pointZ * turnSine) * CHURCH_PLACE.scale;
    const worldZ = CHURCH_PLACE.z + (pointZ * turnCosine - pointX * turnSine) * CHURCH_PLACE.scale;
    return (terrain.heightAt(worldX, worldZ) - CHURCH_PLACE.floor) / CHURCH_PLACE.scale;
  });

  let textureSize = 1024;
  if (quality === "low") {
    textureSize = 512;
  }
  const halfSize = textureSize / 2;
  // Nearer than most landmarks, so less of the haze is laid over it.
  const haze = settings.landmarkHaze * 0.5;
  const glassMap = textureFrom(THREE, paintOnce("glass", halfSize, paintGlass), false);
  const materials = {
    plaster: { map: textureFrom(THREE, paintOnce("plaster", textureSize, paintPlaster), true), vertexColors: true, roughness: 0.94 },
    stone: { map: textureFrom(THREE, paintOnce("stone", halfSize, paintStone), true), vertexColors: true, roughness: 0.9 },
    brick: { map: textureFrom(THREE, paintOnce("brick", halfSize, paintBrick), true), vertexColors: true, roughness: 0.95 },
    tiles: { map: textureFrom(THREE, paintOnce("tiles", halfSize, paintRoofTiles), true), vertexColors: true, roughness: 0.85, side: THREE.DoubleSide },
    metal: { map: textureFrom(THREE, paintOnce("metal", halfSize, paintMetal), true), vertexColors: true, roughness: 0.75, side: THREE.DoubleSide },
    plain: { vertexColors: true, roughness: 0.9 },
    // The sky behind the church shows a little through what glass is left.
    glass: { map: glassMap, emissiveMap: glassMap, emissive: "#ffffff", emissiveIntensity: 0.06, vertexColors: true, roughness: 0.4 },
    ivy: { map: textureFrom(THREE, paintOnce("ivy", halfSize / 2, paintIvy), false), vertexColors: true, roughness: 0.95, side: THREE.DoubleSide, alphaTest: 0.4 },
  };
  const lightStrengths = { plaster: 1, stone: 1, brick: 1, tiles: 0.8, metal: 0.9, plain: 0.7, glass: 0, ivy: 0.35 };
  // The way to the soft light, turned into the church's axes.
  const light = [SKYLIGHT[0] * turnCosine - SKYLIGHT[2] * turnSine, SKYLIGHT[1], SKYLIGHT[0] * turnSine + SKYLIGHT[2] * turnCosine];
  const church = new THREE.Group();
  church.name = "trostland-church";
  for (const pile of Object.keys(build.piles)) {
    const joined = joinGeometries(THREE, build.piles[pile]);
    for (const part of build.piles[pile]) {
      part.dispose();
    }
    bakeLight(joined, lightStrengths[pile], light);
    church.add(new THREE.Mesh(joined, landmarkMaterial(THREE, context, materials[pile], haze)));
  }
  church.position.set(CHURCH_PLACE.x, CHURCH_PLACE.floor, CHURCH_PLACE.z);
  church.rotation.y = CHURCH_PLACE.turn;
  church.scale.setScalar(CHURCH_PLACE.scale);
  group.add(church);
}

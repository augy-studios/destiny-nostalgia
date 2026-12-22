// The streets of the Trostland, across the lake at the Outskirts.
//
// Modelled by eye on the town in Destiny 2's European Dead Zone: tall rose-brown
// houses with faded blue upper floors and bays under rust-streaked grey mansards,
// a shell of one with a bare concrete frame standing over it, orange tanks on a
// flat roof, a slab of balcony flats behind the church, and ivy over everything.
// The church itself is in edz-church.js; the hill, the pylons and the Shard
// (edz-backdrop.js) show through the gap to the left of it.
//
// How it is put together. Every face goes into a "bucket", one per material,
// and each bucket becomes one mesh, so the whole town is nine draw calls. A
// house is a footprint (a list of corners seen from above) with walls raised
// on its edges. A wall is cut into cells, one for each window, and every cell
// has a real hole with sides that go back into the wall.
//
// A house's own axes: x along its front, y up from its doorstep, z toward the
// player. A wall's own axes: along it, up it, and out of it.

import { fractalNoise } from "../scene-terrain.js";
import { countFor, landmarkMaterial, shadeColour } from "../scene-parts.js";
import { placeMany } from "../scene-plants.js";

// How much haze may cover the town (0 to 1).
const TOWN_HAZE = 0.26;
// Where the player's eye is: walls that face away from it are left out.
const PLAYER_EYE = { x: 0, z: 0.2 };
// How far a wall goes on down below the doorstep, for sloping ground.
const FOUNDATION_DEPTH = 3.5;
// How far back the glass sits in a wall, in metres.
const REVEAL_DEPTH = 0.34;
// The window pictures, by their place in the window sheet (four across).
const PANE = { sash: 0, broken: 1, boarded: 2, pale: 3, empty: 4, shuttered: 5, room: 6, door: 7 };

// The colours of the walls and roofs.
const PLASTER = { grey: "#7f7b70", soot: "#5f5c56", rose: "#84706a", tan: "#b3a288", pale: "#c4bca9", blue: "#8098c4", brick: "#8f7d6e", concrete: "#70756f" };
const STONE_COLOUR = "#807d74";
const ROOF = { rust: "#8a6a58", lead: "#7b8890", clay: "#a0674f", tank: "#e08c48" };

/* ------------------------------------------------------------------ */
/* Painted textures                                                     */
/* ------------------------------------------------------------------ */

// The canvases painted so far, kept so the pond opens faster next time.
const paintedCanvases = new Map();

// Paints a canvas once and keeps it. `paint(drawing, size, random)` fills it.
function paintOnce(name, size, seed, paint) {
  let canvas = paintedCanvases.get(name);
  if (canvas === undefined) {
    canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    paint(canvas.getContext("2d"), size, makePainterRandom(seed));
    paintedCanvases.set(name, canvas);
  }
  return canvas;
}

// A repeatable list of random numbers from 0 to 1, for the painters.
function makePainterRandom(seed) {
  let state = seed;
  return function next() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

// A texture from a canvas. The pond frees it with the material that shows it.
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

// Draws the same thing at all nine places round the canvas, so that what goes
// over one edge comes back in at the other.
function drawWrapped(drawing, size, draw) {
  for (let across = -1; across <= 1; across += 1) {
    for (let down = -1; down <= 1; down += 1) {
      drawing.save();
      drawing.translate(across * size, down * size);
      draw();
      drawing.restore();
    }
  }
}

// Soft round stains, `count` of them, in `colour` ("r,g,b").
function paintStains(drawing, size, random, count, colour, largest, strength) {
  for (let index = 0; index < count; index += 1) {
    const centreX = random() * size;
    const centreY = random() * size;
    const radius = size * largest * (0.3 + random() * 0.7);
    const alpha = strength * (0.4 + random() * 0.6);
    drawWrapped(drawing, size, function drawStain() {
      const fade = drawing.createRadialGradient(centreX, centreY, 0, centreX, centreY, radius);
      fade.addColorStop(0, "rgba(" + colour + "," + alpha + ")");
      fade.addColorStop(1, "rgba(" + colour + ",0)");
      drawing.fillStyle = fade;
      drawing.fillRect(centreX - radius, centreY - radius, radius * 2, radius * 2);
    });
  }
}

// Traces a ragged blob round a point.
function traceBlob(drawing, points) {
  drawing.beginPath();
  for (const point of points) {
    drawing.lineTo(point[0], point[1]);
  }
  drawing.closePath();
}

// The corners of a ragged blob.
function blobPoints(random, centreX, centreY, radiusX, radiusY, count) {
  const points = [];
  for (let index = 0; index < count; index += 1) {
    const angle = (index / count) * Math.PI * 2;
    const reach = 0.6 + random() * 0.5;
    points.push([centreX + Math.cos(angle) * radiusX * reach, centreY + Math.sin(angle) * radiusY * reach]);
  }
  return points;
}

// Rows of bricks over the whole canvas. `rows` must be even to repeat.
function paintBrickRows(drawing, size, random, rows, columns, mortar) {
  drawing.fillStyle = mortar;
  drawing.fillRect(0, 0, size, size);
  const rowHeight = size / rows;
  const brickWidth = size / columns;
  for (let row = 0; row < rows; row += 1) {
    const shift = (row % 2) * brickWidth * 0.5;
    for (let column = 0; column < columns; column += 1) {
      const light = 150 + random() * 75;
      drawing.fillStyle = "rgb(" + Math.round(light) + "," + Math.round(light * 0.86) + "," + Math.round(light * 0.78) + ")";
      const left = column * brickWidth + shift;
      drawing.fillRect(left + 1, row * rowHeight + 1, brickWidth - 2, rowHeight - 2);
      drawing.fillRect(left + 1 - size, row * rowHeight + 1, brickWidth - 2, rowHeight - 2);
    }
  }
}

// Old plaster: pale (the house's colour goes over it), streaked by rain,
// cracked, and fallen off in places so that the bricks show. 7 m a tile.
function paintPlaster(drawing, size, random) {
  const bricks = document.createElement("canvas");
  bricks.width = size;
  bricks.height = size;
  paintBrickRows(bricks.getContext("2d"), size, random, 56, 24, "#8d8478");
  drawing.fillStyle = "#e6e2da";
  drawing.fillRect(0, 0, size, size);
  paintStains(drawing, size, random, 60, "110,104,92", 0.16, 0.3);
  paintStains(drawing, size, random, 40, "255,252,244", 0.14, 0.4);
  // Streaks the rain left, each running down from somewhere.
  for (let index = 0; index < 110; index += 1) {
    const left = random() * size;
    const top = random() * size;
    const length = size * (0.08 + random() * 0.3);
    const width = 1 + random() * 5;
    const alpha = 0.06 + random() * 0.16;
    drawWrapped(drawing, size, function drawStreak() {
      const fade = drawing.createLinearGradient(0, top, 0, top + length);
      fade.addColorStop(0, "rgba(70,66,56," + alpha + ")");
      fade.addColorStop(1, "rgba(70,66,56,0)");
      drawing.fillStyle = fade;
      drawing.fillRect(left, top, width, length);
    });
  }
  // Where the plaster fell: a pale broken rim round the bricks.
  for (let index = 0; index < 13; index += 1) {
    const radius = size * (0.02 + random() * random() * 0.1);
    const points = blobPoints(random, random() * size, random() * size, radius * 1.2, radius, 15);
    drawWrapped(drawing, size, function drawFallenPatch() {
      drawing.save();
      traceBlob(drawing, points);
      drawing.lineWidth = 5;
      drawing.strokeStyle = "rgba(250,246,236,0.8)";
      drawing.stroke();
      drawing.clip();
      drawing.filter = "none";
      drawing.drawImage(bricks, 0, 0);
      drawing.fillStyle = "rgba(70,44,32,0.34)";
      drawing.fillRect(-size, -size, size * 3, size * 3);
      drawing.restore();
    });
  }
  // Cracks.
  drawing.lineWidth = 1.4;
  drawing.strokeStyle = "rgba(60,54,46,0.55)";
  for (let index = 0; index < 16; index += 1) {
    let pointX = random() * size;
    let pointY = random() * size;
    const points = [];
    for (let step = 0; step < 9; step += 1) {
      points.push([pointX, pointY]);
      pointX = pointX + (random() - 0.5) * 26;
      pointY = pointY + random() * 22;
    }
    drawWrapped(drawing, size, function drawCrack() {
      drawing.beginPath();
      for (const point of points) {
        drawing.lineTo(point[0], point[1]);
      }
      drawing.stroke();
    });
  }
}

// Bare brickwork, sooty in places. 3 m a tile.
function paintBrick(drawing, size, random) {
  paintBrickRows(drawing, size, random, 32, 12, "#7e766a");
  paintStains(drawing, size, random, 34, "44,36,30", 0.2, 0.36);
  paintStains(drawing, size, random, 16, "226,216,196", 0.12, 0.3);
}

// Weathered stone and concrete. 4 m a tile.
function paintStone(drawing, size, random) {
  drawing.fillStyle = "#d2cec4";
  drawing.fillRect(0, 0, size, size);
  // Fine grit all over it.
  for (let speck = 0; speck < 2600; speck += 1) {
    const grey = Math.round(110 + random() * 140);
    drawing.fillStyle = "rgba(" + grey + "," + grey + "," + (grey - 8) + ",0.22)";
    drawing.fillRect(random() * size, random() * size, 1 + random() * 3, 1 + random() * 2);
  }
  // Soot and moss washed down it in long streaks.
  for (let streak = 0; streak < 90; streak += 1) {
    let colour = "74,72,64";
    if (random() < 0.25) {
      colour = "88,98,60";
    }
    const left = random() * size;
    const top = random() * size;
    const width = 2 + random() * 9;
    const length = size * (0.15 + random() * 0.5);
    const strength = 0.06 + random() * 0.14;
    drawWrapped(drawing, size, function drawWash() {
      const fade = drawing.createLinearGradient(0, top, 0, top + length);
      fade.addColorStop(0, "rgba(" + colour + "," + strength + ")");
      fade.addColorStop(1, "rgba(" + colour + ",0)");
      drawing.fillStyle = fade;
      drawing.fillRect(left, top, width, length);
    });
  }
  paintStains(drawing, size, random, 10, "80,78,68", 0.34, 0.22);
}

// Slates or clay tiles in overlapping rows (pale: the roof's colour goes over
// it), some slipped or missing. 4 m a tile.
function paintTiles(drawing, size, random) {
  drawing.fillStyle = "#3c3a38";
  drawing.fillRect(0, 0, size, size);
  const rows = 14;
  const columns = 16;
  const rowHeight = size / rows;
  const tileWidth = size / columns;
  for (let row = 0; row < rows; row += 1) {
    const shift = (row % 2) * tileWidth * 0.5;
    for (let column = 0; column < columns; column += 1) {
      const isMissing = random() < 0.035;
      if (isMissing) {
        continue;
      }
      const light = 165 + random() * 80;
      const slip = random() * 2;
      const left = column * tileWidth + shift;
      const top = row * rowHeight + slip;
      for (const offset of [0, -size]) {
        const fade = drawing.createLinearGradient(0, top, 0, top + rowHeight);
        fade.addColorStop(0, "rgb(" + Math.round(light * 0.62) + "," + Math.round(light * 0.62) + "," + Math.round(light * 0.6) + ")");
        fade.addColorStop(1, "rgb(" + Math.round(light) + "," + Math.round(light * 0.98) + "," + Math.round(light * 0.94) + ")");
        drawing.fillStyle = fade;
        drawing.fillRect(left + offset + 0.7, top, tileWidth - 1.4, rowHeight - 1.6);
      }
    }
  }
  paintStains(drawing, size, random, 26, "86,98,52", 0.12, 0.5);
  paintStains(drawing, size, random, 20, "40,36,34", 0.14, 0.4);
}

// Sheet metal with standing seams, rusting from the seams down. 4 m a tile.
function paintMetal(drawing, size, random) {
  drawing.fillStyle = "#cdd0d0";
  drawing.fillRect(0, 0, size, size);
  paintStains(drawing, size, random, 26, "150,74,34", 0.2, 0.62);
  paintStains(drawing, size, random, 30, "70,54,48", 0.12, 0.4);
  paintStains(drawing, size, random, 30, "214,214,206", 0.1, 0.5);
  const seams = 8;
  for (let seam = 0; seam < seams; seam += 1) {
    const left = (seam / seams) * size;
    drawing.fillStyle = "rgba(40,28,24,0.75)";
    drawing.fillRect(left, 0, 4, size);
    drawing.fillStyle = "rgba(255,240,220,0.55)";
    drawing.fillRect(left + 4, 0, 3, size);
    for (let streak = 0; streak < 5; streak += 1) {
      drawing.fillStyle = "rgba(120,58,28," + (0.12 + random() * 0.2) + ")";
      drawing.fillRect(left + random() * (size / seams), random() * size, 2 + random() * 5, size * (0.1 + random() * 0.3));
    }
  }
}

// One window picture, drawn from (0, 0) to (width, height).
function paintPane(drawing, kind, width, height, random) {
  const depthFade = drawing.createLinearGradient(0, 0, 0, height);
  depthFade.addColorStop(0, "#0d0f12");
  depthFade.addColorStop(1, "#23262a");
  drawing.fillStyle = depthFade;
  drawing.fillRect(0, 0, width, height);
  if (kind === PANE.empty) {
    // The far side of an empty room: a doorway and a strip of daylight.
    drawing.fillStyle = "#30302e";
    drawing.fillRect(width * 0.12, height * 0.3, width * 0.76, height * 0.7);
    drawing.fillStyle = "#0b0c0e";
    drawing.fillRect(width * 0.52, height * 0.45, width * 0.22, height * 0.55);
    return;
  }
  if (kind === PANE.room) {
    // A room laid open: papered wall, a broken floor and what hangs from it.
    drawing.fillStyle = "#26262a";
    drawing.fillRect(0, 0, width, height);
    drawing.fillStyle = "#343c3c";
    drawing.fillRect(0, height * 0.55, width * 0.6, height * 0.45);
    drawing.fillStyle = "#17171a";
    drawing.fillRect(0, height * 0.42, width, height * 0.1);
    for (let index = 0; index < 8; index += 1) {
      drawing.fillRect(random() * width, height * 0.5, 3, height * (0.08 + random() * 0.24));
    }
    const shade = drawing.createLinearGradient(0, 0, 0, height * 0.42);
    shade.addColorStop(0, "rgba(8,8,10,0.9)");
    shade.addColorStop(1, "rgba(8,8,10,0.25)");
    drawing.fillStyle = shade;
    drawing.fillRect(0, 0, width, height * 0.42);
    return;
  }
  if (kind === PANE.boarded) {
    for (let index = 0; index < 6; index += 1) {
      const light = 78 + random() * 50;
      drawing.save();
      drawing.translate(width / 2, (index + 0.5) * (height / 6));
      drawing.rotate((random() - 0.5) * 0.14);
      drawing.fillStyle = "rgb(" + Math.round(light) + "," + Math.round(light * 0.84) + "," + Math.round(light * 0.66) + ")";
      drawing.fillRect(-width * 0.62, -height * 0.07, width * 1.24, height * (0.11 + random() * 0.03));
      drawing.restore();
    }
    return;
  }
  if (kind === PANE.shuttered || kind === PANE.door) {
    drawing.fillStyle = "#4c5a54";
    if (kind === PANE.door) {
      drawing.fillStyle = "#4a3a2e";
    }
    drawing.fillRect(0, 0, width, height);
    drawing.fillStyle = "rgba(10,12,12,0.55)";
    if (kind === PANE.shuttered) {
      for (let row = 1; row < 18; row += 1) {
        drawing.fillRect(width * 0.07, (row / 18) * height, width * 0.38, 3);
        drawing.fillRect(width * 0.55, (row / 18) * height, width * 0.38, 3);
      }
    } else {
      drawing.fillRect(width * 0.1, height * 0.34, width * 0.34, height * 0.26);
      drawing.fillRect(width * 0.56, height * 0.34, width * 0.34, height * 0.26);
      drawing.fillRect(0, height * 0.22, width, 4);
    }
    drawing.fillRect(width * 0.485, 0, width * 0.03, height);
    return;
  }
  // Glass in a wooden sash: two casements with a light over them.
  let glassTop = "#39424a";
  let glassBottom = "#171b20";
  if (kind === PANE.pale) {
    glassTop = "#8b9ba6";
    glassBottom = "#3f4a52";
  }
  const columns = 2;
  const rows = 3;
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const isGone = kind === PANE.broken && random() < 0.6;
      if (isGone) {
        continue;
      }
      const glass = drawing.createLinearGradient(0, 0, width, height);
      glass.addColorStop(0, glassTop);
      glass.addColorStop(1, glassBottom);
      drawing.fillStyle = glass;
      drawing.fillRect((column / columns) * width, (row / rows) * height, width / columns, height / rows);
    }
  }
  drawing.fillStyle = "#a39d8f";
  drawing.fillRect(0, 0, width * 0.08, height);
  drawing.fillRect(width * 0.92, 0, width * 0.08, height);
  drawing.fillRect(width * 0.46, 0, width * 0.08, height);
  drawing.fillRect(0, height * 0.31, width, height * 0.05);
  drawing.fillRect(0, height * 0.66, width, height * 0.03);
  drawing.fillRect(0, height * 0.95, width, height * 0.05);
}

// The window sheet: eight pictures, four across and two down.
function paintPanes(drawing, size, random) {
  for (let kind = 0; kind < 8; kind += 1) {
    drawing.save();
    drawing.translate((kind % 4) * (size / 4), Math.floor(kind / 4) * (size / 2));
    drawing.beginPath();
    drawing.rect(0, 0, size / 4, size / 2);
    drawing.clip();
    paintPane(drawing, kind, size / 4, size / 2, random);
    drawing.restore();
  }
}

// A ragged clump of ivy on nothing, for cut-out cards.
function paintIvy(drawing, size, random) {
  drawing.clearRect(0, 0, size, size);
  for (let index = 0; index < 330; index += 1) {
    const angle = random() * Math.PI * 2;
    const reach = Math.sqrt(random()) * size * 0.43;
    const pointX = size / 2 + Math.cos(angle) * reach;
    const pointY = size / 2 + Math.sin(angle) * reach;
    const light = 0.45 + (index / 330) * 0.55 + random() * 0.15;
    const leaf = size * (0.03 + random() * 0.03);
    drawing.fillStyle = "rgb(" + Math.round(140 * light) + "," + Math.round(146 * light) + "," + Math.round(78 * light) + ")";
    drawing.save();
    drawing.translate(pointX, pointY);
    drawing.rotate(random() * Math.PI * 2);
    drawing.beginPath();
    drawing.moveTo(0, -leaf);
    drawing.lineTo(leaf * 0.9, -leaf * 0.1);
    drawing.lineTo(leaf * 0.4, leaf * 0.9);
    drawing.lineTo(-leaf * 0.4, leaf * 0.9);
    drawing.lineTo(-leaf * 0.9, -leaf * 0.1);
    drawing.closePath();
    drawing.fill();
    drawing.restore();
  }
}

/* ------------------------------------------------------------------ */
/* Buckets: faces gathered per material                                 */
/* ------------------------------------------------------------------ */

// An empty bucket. `tileSize` is how many metres its texture covers.
function makeBucket(tileSize) {
  return { positions: [], normals: [], colours: [], uvs: [], indices: [], tileSize };
}

// Turns a point in a house's own axes into the pond's.
function toWorld(frame, point) {
  return [
    frame.x + (point[0] * frame.cosine + point[2] * frame.sine) * frame.scale,
    frame.y + point[1] * frame.scale,
    frame.z + (point[2] * frame.cosine - point[0] * frame.sine) * frame.scale,
  ];
}

// A frame: where a house stands, which way it is turned (radians) and its
// scale. The church is built small to fit the picture, so what stands near it
// is small too.
function makeFrame(pointX, pointY, pointZ, rotation, scale) {
  return { x: pointX, y: pointY, z: pointZ, cosine: Math.cos(rotation), sine: Math.sin(rotation), scale };
}

// How light a face is painted from the way it faces: what the sky gives it on
// top of the pond's own lights. It keeps ledges and undersides apart in the
// rain, when the sun is gone.
function paintedLight(normal) {
  return 0.94 + normal[0] * 0.1 + normal[1] * 0.16;
}

// Adds a flat face with any number of corners, given counter-clockwise as
// seen from in front, in the frame's axes. `uvs` has two numbers a corner and
// `shades` one brightness a corner; `colour` is a THREE.Color.
function addFace(bucket, frame, corners, uvs, colour, shades) {
  const points = [];
  for (const corner of corners) {
    points.push(toWorld(frame, corner));
  }
  const first = points[0];
  let normal = [0, 1, 0];
  // The first three corners may stand in line: look on until they do not.
  for (let index = 1; index + 1 < points.length; index += 1) {
    const second = points[index];
    const third = points[index + 1];
    const sideX = second[0] - first[0];
    const sideY = second[1] - first[1];
    const sideZ = second[2] - first[2];
    const otherX = third[0] - first[0];
    const otherY = third[1] - first[1];
    const otherZ = third[2] - first[2];
    const normalX = sideY * otherZ - sideZ * otherY;
    const normalY = sideZ * otherX - sideX * otherZ;
    const normalZ = sideX * otherY - sideY * otherX;
    const length = Math.hypot(normalX, normalY, normalZ);
    if (length > 0.00001) {
      normal = [normalX / length, normalY / length, normalZ / length];
      break;
    }
  }
  const light = paintedLight(normal);
  const start = bucket.positions.length / 3;
  for (let index = 0; index < points.length; index += 1) {
    const point = points[index];
    const shade = light * shades[index];
    bucket.positions.push(point[0], point[1], point[2]);
    bucket.normals.push(normal[0], normal[1], normal[2]);
    bucket.colours.push(colour.r * shade, colour.g * shade, colour.b * shade);
    bucket.uvs.push(uvs[index * 2], uvs[index * 2 + 1]);
  }
  for (let index = 1; index + 1 < points.length; index += 1) {
    bucket.indices.push(start, start + index, start + index + 1);
  }
}

// A face with four corners whose texture runs along its first side.
function addQuad(bucket, frame, corners, colour, shade) {
  const across = distanceBetween(corners[0], corners[1]) / bucket.tileSize;
  const up = distanceBetween(corners[1], corners[2]) / bucket.tileSize;
  const start = (corners[0][0] * 0.37 + corners[0][1] * 0.19) / bucket.tileSize;
  addFace(bucket, frame, corners, [start, 0, start + across, 0, start + across, up, start, up], colour, [shade, shade, shade, shade]);
}

// The distance between two points, in metres.
function distanceBetween(from, to) {
  return Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
}

// A box standing on its middle bottom point, `width` by `height` by `depth`.
// Its back and underside are left out unless `isWhole`.
function addBox(bucket, frame, base, width, height, depth, colour, isWhole) {
  const left = base[0] - width / 2;
  const right = base[0] + width / 2;
  const bottom = base[1];
  const top = base[1] + height;
  const back = base[2] - depth / 2;
  const front = base[2] + depth / 2;
  addQuad(bucket, frame, [[left, bottom, front], [right, bottom, front], [right, top, front], [left, top, front]], colour, 1);
  addQuad(bucket, frame, [[right, bottom, front], [right, bottom, back], [right, top, back], [right, top, front]], colour, 1);
  addQuad(bucket, frame, [[left, bottom, back], [left, bottom, front], [left, top, front], [left, top, back]], colour, 1);
  addQuad(bucket, frame, [[left, top, front], [right, top, front], [right, top, back], [left, top, back]], colour, 1);
  if (isWhole) {
    addQuad(bucket, frame, [[right, bottom, back], [left, bottom, back], [left, top, back], [right, top, back]], colour, 1);
    addQuad(bucket, frame, [[left, bottom, back], [right, bottom, back], [right, bottom, front], [left, bottom, front]], colour, 1);
  }
}

// A square beam from one point to another, `thickness` across: four sides.
function addBeam(bucket, frame, from, to, thickness, colour) {
  const length = distanceBetween(from, to);
  const forward = [(to[0] - from[0]) / length, (to[1] - from[1]) / length, (to[2] - from[2]) / length];
  let helper = [0, 1, 0];
  if (Math.abs(forward[1]) > 0.9) {
    helper = [1, 0, 0];
  }
  const side = crossOf(forward, helper);
  const sideLength = Math.hypot(side[0], side[1], side[2]);
  const half = thickness / 2;
  const sideStep = [(side[0] / sideLength) * half, (side[1] / sideLength) * half, (side[2] / sideLength) * half];
  const lift = crossOf(sideStep, forward);
  const ring = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (let index = 0; index < 4; index += 1) {
    const here = ring[index];
    const next = ring[(index + 1) % 4];
    addQuad(bucket, frame, [
      ringPoint(from, sideStep, lift, here), ringPoint(from, sideStep, lift, next),
      ringPoint(to, sideStep, lift, next), ringPoint(to, sideStep, lift, here),
    ], colour, 1);
  }
}

// One corner of a beam's end.
function ringPoint(centre, side, lift, place) {
  return [
    centre[0] + side[0] * place[0] + lift[0] * place[1],
    centre[1] + side[1] * place[0] + lift[1] * place[1],
    centre[2] + side[2] * place[0] + lift[2] * place[1],
  ];
}

// The cross product of two directions.
function crossOf(first, second) {
  return [
    first[1] * second[2] - first[2] * second[1],
    first[2] * second[0] - first[0] * second[2],
    first[0] * second[1] - first[1] * second[0],
  ];
}

// A round thing turned on a lathe: `profile` lists [radius, height] from the
// bottom up, round `centre` ([x, z] in the frame).
function addTurned(bucket, frame, centre, profile, segments, colour) {
  for (let step = 0; step + 1 < profile.length; step += 1) {
    const low = profile[step];
    const high = profile[step + 1];
    for (let segment = 0; segment < segments; segment += 1) {
      const from = (segment / segments) * Math.PI * 2;
      const to = ((segment + 1) / segments) * Math.PI * 2;
      addQuad(bucket, frame, [
        [centre[0] + Math.sin(from) * low[0], low[1], centre[1] + Math.cos(from) * low[0]],
        [centre[0] + Math.sin(to) * low[0], low[1], centre[1] + Math.cos(to) * low[0]],
        [centre[0] + Math.sin(to) * high[0], high[1], centre[1] + Math.cos(to) * high[0]],
        [centre[0] + Math.sin(from) * high[0], high[1], centre[1] + Math.cos(from) * high[0]],
      ], colour, 1);
    }
  }
}

// Makes a bucket's mesh and adds it to the pond.
function addBucketMesh(THREE, group, bucket, material) {
  if (bucket.indices.length === 0) {
    material.dispose();
    return;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(bucket.positions), 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(bucket.normals), 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(bucket.colours), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(bucket.uvs), 2));
  geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(bucket.indices), 1));
  geometry.computeBoundingSphere();
  group.add(new THREE.Mesh(geometry, material));
}

/* ------------------------------------------------------------------ */
/* Walls and windows                                                    */
/* ------------------------------------------------------------------ */

// The wall over one side of a footprint, from corner to corner ([x, z] each).
// Its outside is on the right hand of someone walking from `from` to `to`,
// seen from above with the player at the bottom of the page.
function makeWall(frame, from, to) {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const along = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
  return { frame, from, along, outward: [-along[1], along[0]], length };
}

// A point on a wall, in its house's axes.
function onWall(wall, along, up, out) {
  return [
    wall.from[0] + wall.along[0] * along + wall.outward[0] * out,
    up,
    wall.from[1] + wall.along[1] * along + wall.outward[1] * out,
  ];
}

// True when a wall shows its outside to the player.
function isFacingPlayer(wall) {
  const middle = toWorld(wall.frame, onWall(wall, wall.length / 2, 0, 0));
  const outside = toWorld(wall.frame, onWall(wall, wall.length / 2, 0, 1));
  const facingX = outside[0] - middle[0];
  const facingZ = outside[2] - middle[2];
  return facingX * (PLAYER_EYE.x - middle[0]) + facingZ * (PLAYER_EYE.z - middle[2]) > 0;
}

// Adds a flat piece of wall. `points` are [along, up] pairs. The grime is in
// the shades: darker at the foot and just under the eaves.
function addWallPiece(town, house, wall, bucket, colour, points, out) {
  const corners = [];
  const uvs = [];
  const shades = [];
  for (const point of points) {
    corners.push(onWall(wall, point[0], point[1], out));
    uvs.push((point[0] + house.textureShift + wall.from[0]) / bucket.tileSize, (point[1] + house.textureShift * 1.7) / bucket.tileSize);
    const fromFoot = Math.min(1, Math.max(0, point[1] / 4));
    const fromTop = Math.min(1, Math.max(0, (house.wallTop - point[1]) / 1.6));
    shades.push((0.58 + 0.42 * fromFoot) * (0.68 + 0.32 * fromTop));
  }
  addFace(bucket, wall.frame, corners, uvs, colour, shades);
}

// Which side of a cell a point on its rim lies on: 0 right, 1 top, 2 left and
// 3 bottom, with where that is.
function castToRim(cell, centre, point) {
  const offsetX = point[0] - centre[0];
  const offsetY = point[1] - centre[1];
  let reachX = Infinity;
  let reachY = Infinity;
  if (offsetX > 0.0001) {
    reachX = (cell.right - centre[0]) / offsetX;
  } else if (offsetX < -0.0001) {
    reachX = (cell.left - centre[0]) / offsetX;
  }
  if (offsetY > 0.0001) {
    reachY = (cell.top - centre[1]) / offsetY;
  } else if (offsetY < -0.0001) {
    reachY = (cell.bottom - centre[1]) / offsetY;
  }
  if (reachX < reachY) {
    let side = 2;
    if (offsetX > 0) {
      side = 0;
    }
    return { side, point: [centre[0] + offsetX * reachX, centre[1] + offsetY * reachX] };
  }
  let side = 3;
  if (offsetY > 0) {
    side = 1;
  }
  return { side, point: [centre[0] + offsetX * reachY, centre[1] + offsetY * reachY] };
}

// Fills a cell of wall round a hole. `hole` lists [along, up] pairs counter-
// clockwise; every one must be in sight of the hole's middle.
function addWallAroundHole(town, house, wall, bucket, colour, cell, hole) {
  const centre = middleOf(hole);
  // The cell's corner at the end of each side, going round.
  const corners = [[cell.right, cell.top], [cell.left, cell.top], [cell.left, cell.bottom], [cell.right, cell.bottom]];
  for (let index = 0; index < hole.length; index += 1) {
    const here = hole[index];
    const next = hole[(index + 1) % hole.length];
    const rimHere = castToRim(cell, centre, here);
    const rimNext = castToRim(cell, centre, next);
    const points = [here, rimHere.point];
    let side = rimHere.side;
    while (side !== rimNext.side) {
      points.push(corners[side]);
      side = (side + 1) % 4;
    }
    points.push(rimNext.point, next);
    addWallPiece(town, house, wall, bucket, colour, points, 0);
  }
}

// The middle of a hole's outer limits.
function middleOf(hole) {
  const limits = limitsOf(hole);
  return [(limits.left + limits.right) / 2, (limits.bottom + limits.top) / 2];
}

// The outer limits of a list of [along, up] pairs.
function limitsOf(points) {
  const limits = { left: Infinity, right: -Infinity, bottom: Infinity, top: -Infinity };
  for (const point of points) {
    limits.left = Math.min(limits.left, point[0]);
    limits.right = Math.max(limits.right, point[0]);
    limits.bottom = Math.min(limits.bottom, point[1]);
    limits.top = Math.max(limits.top, point[1]);
  }
  return limits;
}

// The four corners of a window, or of an arched one with `arcSteps` steps
// round its head.
function windowHole(centre, bottom, width, height, isArched, arcSteps) {
  const half = width / 2;
  const hole = [[centre - half, bottom], [centre + half, bottom]];
  if (!isArched) {
    hole.push([centre + half, bottom + height], [centre - half, bottom + height]);
    return hole;
  }
  const springing = bottom + height - half;
  for (let step = 0; step <= arcSteps; step += 1) {
    const angle = (step / arcSteps) * Math.PI;
    hole.push([centre + Math.cos(angle) * half, springing + Math.sin(angle) * half]);
  }
  return hole;
}

// The sides of a hole, going back into the wall from `front` to `back`.
function addReveal(wall, bucket, colour, hole, front, back) {
  for (let index = 0; index < hole.length; index += 1) {
    const here = hole[index];
    const next = hole[(index + 1) % hole.length];
    addQuad(bucket, wall.frame, [
      onWall(wall, here[0], here[1], front), onWall(wall, next[0], next[1], front),
      onWall(wall, next[0], next[1], back), onWall(wall, here[0], here[1], back),
    ], colour, 0.78);
  }
}

// The window picture at the back of a hole.
function addPane(town, wall, hole, kind, out) {
  const limits = limitsOf(hole);
  const corners = [];
  const uvs = [];
  const shades = [];
  const column = kind % 4;
  const row = Math.floor(kind / 4);
  for (const point of hole) {
    corners.push(onWall(wall, point[0], point[1], out));
    const across = 0.02 + 0.96 * ((point[0] - limits.left) / (limits.right - limits.left));
    const up = 0.02 + 0.96 * ((point[1] - limits.bottom) / (limits.top - limits.bottom));
    uvs.push((column + across) / 4, 1 - (row + 1 - up) / 2);
    shades.push(1);
  }
  addFace(town.buckets.pane, wall.frame, corners, uvs, town.white, shades);
}

// A stone surround standing out round a window, with a sill, and a ledge over
// it when `hasLedge`.
function addSurround(town, wall, hole, width, out, hasLedge) {
  const { buckets, stoneColour } = town;
  const limits = limitsOf(hole);
  const centre = middleOf(hole);
  const stretchX = ((limits.right - limits.left) / 2 + width) / ((limits.right - limits.left) / 2);
  const stretchY = ((limits.top - limits.bottom) / 2 + width) / ((limits.top - limits.bottom) / 2);
  const outer = [];
  for (const point of hole) {
    outer.push([centre[0] + (point[0] - centre[0]) * stretchX, centre[1] + (point[1] - centre[1]) * stretchY]);
  }
  for (let index = 0; index < hole.length; index += 1) {
    const next = (index + 1) % hole.length;
    addQuad(buckets.stone, wall.frame, [
      onWall(wall, outer[index][0], outer[index][1], out), onWall(wall, outer[next][0], outer[next][1], out),
      onWall(wall, hole[next][0], hole[next][1], out), onWall(wall, hole[index][0], hole[index][1], out),
    ], stoneColour, 1);
    if (town.isHigh) {
      addQuad(buckets.stone, wall.frame, [
        onWall(wall, outer[next][0], outer[next][1], out), onWall(wall, outer[index][0], outer[index][1], out),
        onWall(wall, outer[index][0], outer[index][1], 0), onWall(wall, outer[next][0], outer[next][1], 0),
      ], stoneColour, 0.85);
    }
  }
  addLedge(town, wall, limits.left - width * 1.5, limits.right + width * 1.5, limits.bottom - width, 0.16, out + 0.16);
  if (hasLedge) {
    addLedge(town, wall, limits.left - width * 1.8, limits.right + width * 1.8, limits.top + width, 0.2, out + 0.24);
  }
}

// A straight stone ledge on a wall: its face, its lit top and the shadow it
// throws on the wall below.
function addLedge(town, wall, from, to, bottom, height, out) {
  const { buckets, stoneColour } = town;
  const top = bottom + height;
  addQuad(buckets.stone, wall.frame, [onWall(wall, from, bottom, out), onWall(wall, to, bottom, out), onWall(wall, to, top, out), onWall(wall, from, top, out)], stoneColour, 1.08);
  addQuad(buckets.stone, wall.frame, [onWall(wall, from, top, out), onWall(wall, to, top, out), onWall(wall, to, top, 0), onWall(wall, from, top, 0)], stoneColour, 1.12);
  if (!town.isLow) {
    addQuad(buckets.stone, wall.frame, [onWall(wall, from, bottom, 0), onWall(wall, to, bottom, 0), onWall(wall, to, bottom, out), onWall(wall, from, bottom, out)], stoneColour, 0.4);
  }
}

// A moulding along a whole wall: `profile` lists [out, up] from bottom to
// top. Ends are mitred by letting the pieces of neighbouring walls overlap.
function addMoulding(town, wall, base, profile, bucket, colour) {
  for (let step = 0; step + 1 < profile.length; step += 1) {
    const low = profile[step];
    const high = profile[step + 1];
    let shade = 1.05;
    if (high[0] > low[0] + 0.05) {
      // It leans out over the wall, so it is in its own shadow.
      shade = 0.62;
    }
    addQuad(bucket, wall.frame, [
      onWall(wall, -low[0] * 0.8, base + low[1], low[0]), onWall(wall, wall.length + low[0] * 0.8, base + low[1], low[0]),
      onWall(wall, wall.length + high[0] * 0.8, base + high[1], high[0]), onWall(wall, -high[0] * 0.8, base + high[1], high[0]),
    ], colour, shade);
  }
}

// A picture for a window, by chance and by how badly off the house is.
function pickPane(random, ruin) {
  const chance = random();
  if (chance < 0.16 + ruin * 0.2) {
    return PANE.boarded;
  }
  if (chance < 0.4 + ruin * 0.25) {
    return PANE.broken;
  }
  if (chance < 0.55 + ruin * 0.25) {
    return PANE.empty;
  }
  if (chance < 0.68 + ruin * 0.12) {
    return PANE.shuttered;
  }
  if (chance < 0.84) {
    return PANE.pale;
  }
  return PANE.sash;
}

// A hole blown in a wall: bare brick round a ragged edge, and the room behind.
function addBlownHole(town, house, wall, cell) {
  const { random, buckets } = town;
  const centreX = (cell.left + cell.right) / 2;
  const centreY = (cell.bottom + cell.top) / 2;
  const reachX = (cell.right - cell.left) * 0.42;
  const reachY = (cell.top - cell.bottom) * 0.42;
  const hole = [];
  const brickEdge = [];
  const count = 11;
  for (let index = 0; index < count; index += 1) {
    const angle = (index / count) * Math.PI * 2 + 0.2;
    const reach = 0.68 + random() * 0.32;
    const wide = Math.min(1.14, reach + 0.1 + random() * 0.14);
    hole.push([centreX + Math.cos(angle) * reachX * reach, centreY + Math.sin(angle) * reachY * reach]);
    brickEdge.push([centreX + Math.cos(angle) * reachX * wide, centreY + Math.sin(angle) * reachY * wide]);
  }
  addWallAroundHole(town, house, wall, house.bucket, house.colour, cell, brickEdge);
  for (let index = 0; index < count; index += 1) {
    const next = (index + 1) % count;
    addWallPiece(town, house, wall, buckets.brick, town.brickColour, [hole[index], brickEdge[index], brickEdge[next], hole[next]], -0.05);
  }
  addReveal(wall, buckets.brick, town.brickColour, hole, -0.05, -0.6);
  addPane(town, wall, brickEdge, PANE.room, -0.6);
}

// One storey of a wall, cut into cells with a window in each. `storey` is
// { bottom, height, windowWidth, windowHeight, sill, isArched, spacing,
// isShop, hasLedges }.
function addStorey(town, house, wall, storey) {
  const { random, buckets } = town;
  const top = storey.bottom + storey.height;
  let count = Math.floor(wall.length / storey.spacing);
  if (wall.length < storey.windowWidth + 0.5) {
    count = 0;
  } else if (count < 1) {
    count = 1;
  }
  if (count === 0) {
    addWallPiece(town, house, wall, house.bucket, house.colour, [[0, storey.bottom], [wall.length, storey.bottom], [wall.length, top], [0, top]], 0);
    return;
  }
  const cellWidth = wall.length / count;
  let arcSteps = 6;
  if (!town.isHigh) {
    arcSteps = 4;
  }
  for (let index = 0; index < count; index += 1) {
    const cell = { left: index * cellWidth, right: (index + 1) * cellWidth, bottom: storey.bottom, top };
    if (cellWidth > 2 && random() < house.ruin * 0.13) {
      addBlownHole(town, house, wall, cell);
      continue;
    }
    const centre = (cell.left + cell.right) / 2;
    let width = storey.windowWidth;
    let sill = storey.sill;
    let height = storey.windowHeight;
    let kind = pickPane(random, house.ruin);
    if (storey.isShop && index === Math.floor(count / 2)) {
      // The front door.
      width = Math.min(1.5, cellWidth - 0.4);
      height = height + sill - 0.1;
      sill = 0.1;
      kind = PANE.door;
    }
    const hole = windowHole(centre, storey.bottom + sill, width, height, storey.isArched, arcSteps);
    addWallAroundHole(town, house, wall, house.bucket, house.colour, cell, hole);
    let front = 0;
    if (!town.isLow) {
      front = 0.1;
      addSurround(town, wall, hole, 0.17, front, storey.hasLedges);
    } else {
      addLedge(town, wall, centre - width * 0.62, centre + width * 0.62, storey.bottom + sill - 0.16, 0.16, 0.16);
    }
    addReveal(wall, buckets.stone, town.stoneColour, hole, front, -REVEAL_DEPTH);
    const isOpenToSky = house.isShell && random() < 0.75;
    if (!isOpenToSky) {
      addPane(town, wall, hole, kind, -REVEAL_DEPTH);
    }
    if (town.isHigh && kind === PANE.pale && !storey.isArched && !storey.isShop && cellWidth > width + 1) {
      addOpenShutters(town, wall, centre, storey.bottom + sill, width, height);
    }
  }
}

// A pair of shutters folded back against the wall, one of them hanging askew.
function addOpenShutters(town, wall, centre, bottom, width, height) {
  const leafWidth = width * 0.46;
  for (const side of [-1, 1]) {
    const drop = town.random() * 0.22;
    const middle = centre + side * (width / 2 + 0.2 + leafWidth / 2);
    addQuad(town.buckets.plain, wall.frame, [
      onWall(wall, middle - leafWidth / 2, bottom - drop, 0.16), onWall(wall, middle + leafWidth / 2, bottom, 0.16),
      onWall(wall, middle + leafWidth / 2, bottom + height, 0.16), onWall(wall, middle - leafWidth / 2, bottom + height - drop, 0.16),
    ], town.shutterColour, 1);
  }
}

// The broken top of a wall: columns of brick of ragged height, with a lit top
// and a thickness. `reach` is how high they go at most.
function addBrokenTop(town, house, wall, bottom, reach, isInside) {
  const { buckets, brickColour, random } = town;
  let step = 0.75;
  if (!town.isHigh) {
    step = 1.3;
  }
  const count = Math.max(2, Math.round(wall.length / step));
  const shift = random() * 90;
  const heights = [];
  for (let index = 0; index <= count; index += 1) {
    const noise = fractalNoise(index * 0.42 + shift, shift * 0.3, 5, 2);
    heights.push(Math.max(0.12, (noise - 0.28) * 1.9 * reach + random() * 0.35));
  }
  const thickness = 0.55;
  let front = 0;
  let back = -thickness;
  if (isInside) {
    front = thickness * 0.5;
    back = -thickness * 0.5;
  }
  for (let index = 0; index < count; index += 1) {
    const from = (index / count) * wall.length;
    const to = ((index + 1) / count) * wall.length;
    const low = bottom + heights[index];
    const high = bottom + heights[index + 1];
    addWallPiece(town, house, wall, house.bucket, house.colour, [[from, bottom], [to, bottom], [to, high], [from, low]], front);
    // Bricks showing along the break.
    const bare = 0.3 + random() * 0.3;
    addWallPiece(town, house, wall, buckets.brick, brickColour, [[from, Math.max(bottom, low - bare)], [to, Math.max(bottom, high - bare)], [to, high], [from, low]], front + 0.03);
    addQuad(buckets.brick, wall.frame, [onWall(wall, from, low, front + 0.03), onWall(wall, to, high, front + 0.03), onWall(wall, to, high, back), onWall(wall, from, low, back)], brickColour, 1.15);
  }
}

/* ------------------------------------------------------------------ */
/* Roofs                                                                */
/* ------------------------------------------------------------------ */

// A sloping piece of roof between its bottom and top edges, all in the
// house's axes, cut into small panels. `decay` (0 to 1) is how much of it has
// fallen in; rafters show where it has.
function addRoofPiece(town, house, corners, bucket, colour, decay) {
  const [bottomLeft, bottomRight, topRight, topLeft] = corners;
  const { random, buckets, timberColour } = town;
  const width = Math.max(distanceBetween(bottomLeft, bottomRight), 0.01);
  const slope = Math.max(distanceBetween(bottomLeft, topLeft), distanceBetween(bottomRight, topRight));
  let columns = 1;
  let rows = 1;
  if (decay > 0) {
    columns = Math.max(1, Math.round(width / town.roofPanel));
    rows = Math.max(1, Math.round(slope / town.roofPanel));
  }
  const shift = random() * 60;
  // A point on the slope, sagging a little in the middle.
  function slopePoint(across, up) {
    const low = mixPoints(bottomLeft, bottomRight, across);
    const high = mixPoints(topLeft, topRight, across);
    const point = mixPoints(low, high, up);
    point[1] = point[1] - Math.sin(across * Math.PI) * Math.sin(up * Math.PI) * decay * 0.5;
    return point;
  }
  for (let column = 0; column < columns; column += 1) {
    let hasGap = false;
    for (let row = 0; row < rows; row += 1) {
      const isGone = decay > 0 && fractalNoise(column * 0.36 + shift, row * 0.45 + shift, 3, 2) < 0.24 + decay * 0.3;
      if (isGone) {
        hasGap = true;
        continue;
      }
      const left = column / columns;
      const right = (column + 1) / columns;
      const low = row / rows;
      const high = (row + 1) / rows;
      const points = [slopePoint(left, low), slopePoint(right, low), slopePoint(right, high), slopePoint(left, high)];
      const shade = 0.84 + random() * 0.24;
      addFace(bucket, house.frame, points, [
        (left * width) / bucket.tileSize + shift, (low * slope) / bucket.tileSize,
        (right * width) / bucket.tileSize + shift, (low * slope) / bucket.tileSize,
        (right * width) / bucket.tileSize + shift, (high * slope) / bucket.tileSize,
        (left * width) / bucket.tileSize + shift, (high * slope) / bucket.tileSize,
      ], colour, [shade, shade, shade, shade]);
    }
    if (hasGap && !town.isLow) {
      const across = (column + 0.5) / columns;
      const low = slopePoint(across, 0);
      const high = slopePoint(across, 0.72 + random() * 0.28);
      low[1] = low[1] - 0.1;
      high[1] = high[1] - 0.1;
      addBeam(buckets.plain, house.frame, low, high, 0.17, timberColour);
    }
  }
}

// The point `share` of the way from one point to another.
function mixPoints(from, to, share) {
  return [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share, from[2] + (to[2] - from[2]) * share];
}

// Draws a footprint corner in toward the middle of the house by `inset`
// metres (out when it is negative), at `height`.
function insetCorner(house, corner, insetX, insetZ, height) {
  return [
    (corner[0] * (house.halfWidth - insetX)) / house.halfWidth,
    height,
    (corner[1] * (house.halfDepth - insetZ)) / house.halfDepth,
  ];
}

// A roof that rises from every side in one or more slopes. `levels` lists
// [insetX, insetZ, height above the eaves, bucket, colour] from the eaves up;
// each slope takes the bucket and colour of the level at its top.
function addSlopedRoof(town, house, levels, decay) {
  const footprint = house.footprint;
  for (let step = 0; step + 1 < levels.length; step += 1) {
    const low = levels[step];
    const high = levels[step + 1];
    for (let index = 0; index < footprint.length; index += 1) {
      const here = footprint[index];
      const next = footprint[(index + 1) % footprint.length];
      addRoofPiece(town, house, [
        insetCorner(house, here, low[0], low[1], house.wallTop + low[2]),
        insetCorner(house, next, low[0], low[1], house.wallTop + low[2]),
        insetCorner(house, next, high[0], high[1], house.wallTop + high[2]),
        insetCorner(house, here, high[0], high[1], house.wallTop + high[2]),
      ], high[3], high[4], decay);
    }
  }
}

// A dormer window standing on a roof: a small gabled box with a window.
function addDormer(town, house, centreX, bottom, front, roofBucket, roofColour) {
  const { buckets, stoneColour } = town;
  const half = 0.72;
  const wallHeight = 1.35;
  const peak = bottom + wallHeight + 0.62;
  const eaves = bottom + wallHeight;
  const back = front - 2.1;
  const wall = makeWall(house.frame, [centreX - half, front], [centreX + half, front]);
  const hole = windowHole(half, bottom + 0.2, 0.86, 1.05, false, 0);
  addWallAroundHole(town, house, wall, buckets.stone, stoneColour, { left: 0, right: half * 2, bottom, top: eaves }, hole);
  addReveal(wall, buckets.stone, stoneColour, hole, 0, -0.2);
  addPane(town, wall, hole, pickPane(town.random, house.ruin), -0.2);
  addFace(buckets.stone, house.frame, [[centreX - half, eaves, front], [centreX + half, eaves, front], [centreX, peak, front]], [0, 0, 0.4, 0, 0.2, 0.2], stoneColour, [0.9, 0.9, 1]);
  addQuad(buckets.stone, house.frame, [[centreX - half, bottom, back], [centreX - half, bottom, front], [centreX - half, eaves, front], [centreX - half, eaves, back]], stoneColour, 0.8);
  addQuad(buckets.stone, house.frame, [[centreX + half, bottom, front], [centreX + half, bottom, back], [centreX + half, eaves, back], [centreX + half, eaves, front]], stoneColour, 0.8);
  const lip = 0.18;
  addQuad(roofBucket, house.frame, [[centreX - half - lip, eaves - 0.14, back], [centreX - half - lip, eaves - 0.14, front + lip], [centreX, peak + 0.06, front + lip], [centreX, peak + 0.06, back]], roofColour, 1);
  addQuad(roofBucket, house.frame, [[centreX + half + lip, eaves - 0.14, front + lip], [centreX + half + lip, eaves - 0.14, back], [centreX, peak + 0.06, back], [centreX, peak + 0.06, front + lip]], roofColour, 1);
}

// A chimney: a plastered stack with a stone cap and clay pots.
function addChimney(town, house, centreX, centreZ, bottom, height, width) {
  const { buckets, stoneColour, potColour } = town;
  addBox(house.bucket, house.frame, [centreX, bottom, centreZ], width, height, 0.8, house.colour, false);
  addBox(buckets.stone, house.frame, [centreX, bottom + height, centreZ], width + 0.28, 0.2, 1.08, stoneColour, !town.isLow);
  if (town.isLow) {
    return;
  }
  const pots = Math.max(1, Math.floor(width / 0.6));
  for (let index = 0; index < pots; index += 1) {
    const isFallen = town.random() < 0.25;
    if (isFallen) {
      continue;
    }
    const potX = centreX + (index - (pots - 1) / 2) * 0.58;
    const base = bottom + height + 0.2;
    addTurned(buckets.plain, house.frame, [potX, centreZ], [[0.2, base], [0.15, base + 0.62], [0.2, base + 0.7]], 6, potColour);
  }
}

// A roof with a ridge running back from a gabled front, and the gable itself.
function addGabledRoof(town, house, rise, bucket, colour, decay) {
  const { buckets, stoneColour } = town;
  const half = house.halfWidth;
  const front = house.halfDepth;
  const base = house.wallTop;
  const peak = base + rise;
  const lip = 0.35;
  const drop = (lip / half) * rise;
  const roofFront = front + lip;
  addRoofPiece(town, house, [[half + lip, base - drop, roofFront], [half + lip, base - drop, -front], [0, peak, -front], [0, peak, roofFront]], bucket, colour, decay);
  addRoofPiece(town, house, [[-half - lip, base - drop, -front], [-half - lip, base - drop, roofFront], [0, peak, roofFront], [0, peak, -front]], bucket, colour, decay);
  addBeam(buckets.plain, house.frame, [0, peak + 0.02, roofFront], [0, peak + 0.02, -front], 0.24, town.timberColour);
  // The gable: a window in the middle and plain wall round it.
  const wall = makeWall(house.frame, [-half, front], [half, front]);
  const middle = half;
  const reach = Math.min(1.15, half * 0.4);
  const shoulder = base + rise * (1 - reach / half);
  const cell = { left: middle - reach, right: middle + reach, bottom: base, top: shoulder };
  const hole = windowHole(middle, base + 0.5, 0.95, Math.min(1.7, shoulder - base - 0.8), true, 6);
  addWallAroundHole(town, house, wall, house.bucket, house.colour, cell, hole);
  addReveal(wall, buckets.stone, stoneColour, hole, 0, -REVEAL_DEPTH);
  addPane(town, wall, hole, PANE.empty, -REVEAL_DEPTH);
  addWallPiece(town, house, wall, house.bucket, house.colour, [[0, base], [cell.left, base], [cell.left, shoulder]], 0);
  addWallPiece(town, house, wall, house.bucket, house.colour, [[cell.right, base], [wall.length, base], [cell.right, shoulder]], 0);
  addWallPiece(town, house, wall, house.bucket, house.colour, [[cell.left, shoulder], [cell.right, shoulder], [middle, peak]], 0);
}

/* ------------------------------------------------------------------ */
/* Ivy                                                                  */
/* ------------------------------------------------------------------ */

// Ivy pouring down a wall from `top`: cut-out cards in long tongues, thickest
// at the top. `from` and `to` are how far along the wall it goes.
function addIvy(town, wall, from, to, top, length, density) {
  const count = Math.round((to - from) * length * density * town.ivyShare);
  const { random, buckets } = town;
  const shift = random() * 80;
  for (let index = 0; index < count; index += 1) {
    const along = from + random() * (to - from);
    // Each stretch of wall has its own tongue of a different length.
    const reach = Math.max(0.06, (fractalNoise(along * 1.15 + shift, shift, 9, 3) - 0.24) * 2.1);
    // The patch thins out toward both of its ends.
    const share = (along - from) / (to - from);
    const taper = Math.min(1, Math.min(share, 1 - share) * 5 + 0.25);
    const tongue = length * reach * taper;
    const down = Math.pow(random(), 1.4) * tongue;
    const size = (0.3 + random() * 0.42) * (1.2 - 0.5 * (down / (length * 1.3)));
    const out = 0.14 + random() * 0.22;
    const turn = random() * Math.PI * 2;
    const lean = (random() - 0.5) * 0.5;
    const centreUp = top - down;
    const corners = [];
    for (let corner = 0; corner < 4; corner += 1) {
      const angle = turn + (corner / 4) * Math.PI * 2;
      const up = Math.sin(angle) * size;
      corners.push(onWall(wall, along + Math.cos(angle) * size, centreUp + up, out + lean * up));
    }
    const shade = 0.62 + random() * 0.6 - (down / (length * 1.3)) * 0.2;
    addFace(buckets.ivy, wall.frame, corners, [0, 0, 1, 0, 1, 1, 0, 1], town.ivyColour, [shade, shade, shade, shade]);
  }
}

// A bush of the same leaves on the ground, `size` metres high and half as
// wide again: brambles at the foot of walls and over the rubble.
function addBush(town, pointX, pointZ, size, colour) {
  const { random, buckets, terrain } = town;
  const frame = makeFrame(pointX, terrain.heightAt(pointX, pointZ), pointZ, 0, 1);
  const count = Math.round(5 + size * 7 * town.ivyShare);
  for (let index = 0; index < count; index += 1) {
    const heading = random() * Math.PI * 2;
    const reach = Math.sqrt(random()) * size * 0.9;
    const centreX = Math.cos(heading) * reach;
    const centreZ = Math.sin(heading) * reach * 0.6;
    const centreY = random() * size * 0.75 * (1.1 - reach / size);
    const half = size * (0.26 + random() * 0.2);
    const turn = random() * Math.PI * 2;
    const face = (random() - 0.5) * 1.4;
    const corners = [];
    for (let corner = 0; corner < 4; corner += 1) {
      const angle = turn + (corner / 4) * Math.PI * 2;
      const across = Math.cos(angle) * half;
      corners.push([centreX + across * Math.cos(face), centreY + Math.sin(angle) * half, centreZ + across * Math.sin(face)]);
    }
    const shade = 0.5 + (centreY / size) * 0.45 + random() * 0.3;
    addFace(buckets.ivy, frame, corners, [0, 0, 1, 0, 1, 1, 0, 1], colour, [shade, shade, shade, shade]);
  }
}

// Brambles along the ground between two points, one in three turned amber.
function addBushes(town, from, to, count, largest) {
  const { random } = town;
  for (let index = 0; index < Math.round(count * town.ivyShare); index += 1) {
    const share = random();
    const size = largest * (0.4 + random() * 0.6);
    let colour = town.bushColour;
    if (random() < 0.34) {
      colour = town.amberColour;
    }
    addBush(town, from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share + random() * 1.6, size, colour);
  }
}

/* ------------------------------------------------------------------ */
/* Houses                                                               */
/* ------------------------------------------------------------------ */

// A house's footprint, starting at the front left corner.
function rectangleFootprint(width, depth) {
  const half = width / 2;
  const front = depth / 2;
  return [[-half, front], [half, front], [half, -front], [-half, -front]];
}

// Raises a house's walls: every storey, the courses between them, the plinth
// at the foot and the cornice at the top. `plan` is one entry of HOUSES (its
// comment says what is in it). Returns the house, for its roof and extras.
function raiseHouse(town, plan) {
  const { terrain, random, buckets } = town;
  const frame = makeFrame(plan.x, groundUnder(terrain, plan), plan.z, plan.rotation, plan.scale);
  const footprint = rectangleFootprint(plan.width, plan.depth);
  let wallTop = plan.groundHeight + plan.storeys * plan.storeyHeight;
  const house = {
    frame, footprint, bucket: buckets.plaster, wallTop, halfWidth: plan.width / 2, halfDepth: plan.depth / 2,
    colour: town.colourOf(plan.colour), ruin: plan.ruin, isShell: plan.roof === "none",
    textureShift: random() * 20, walls: [],
  };
  if (house.isShell) {
    // The top storey of a shell is broken off.
    wallTop = wallTop - plan.storeyHeight;
    house.wallTop = wallTop + 2.5;
  }
  let count = plan.storeys;
  if (house.isShell) {
    count = count - 1;
  }
  for (let index = 0; index < footprint.length; index += 1) {
    const here = footprint[index];
    const next = footprint[(index + 1) % footprint.length];
    let wall = makeWall(frame, here, next);
    const isShown = isFacingPlayer(wall);
    if (!isShown) {
      if (!house.isShell) {
        continue;
      }
      // Through a shell's empty windows the inside of its far walls shows.
      wall = makeWall(frame, next, here);
    }
    addWallStoreys(town, house, plan, wall, count);
    if (house.isShell) {
      addBrokenTop(town, house, wall, wallTop, 3.4, !isShown);
    }
    if (isShown) {
      house.walls.push(wall);
      addWallTrim(town, house, plan, wall, wallTop);
    }
  }
  return house;
}

// The height a house stands at: the lowest ground along its front.
function groundUnder(terrain, plan) {
  const cosine = Math.cos(plan.rotation);
  const sine = Math.sin(plan.rotation);
  let lowest = Infinity;
  for (const share of [-0.5, 0, 0.5]) {
    const along = share * plan.width * plan.scale;
    const out = (plan.depth / 2) * plan.scale;
    const frontX = plan.x + along * cosine + out * sine;
    const frontZ = plan.z - along * sine + out * cosine;
    lowest = Math.min(lowest, terrain.heightAt(frontX, frontZ));
  }
  return lowest + 0.15;
}

// All the storeys of one wall, and the foundation under them.
function addWallStoreys(town, house, plan, wall, count) {
  addWallPiece(town, house, wall, town.buckets.stone, town.stoneColour, [[0, -FOUNDATION_DEPTH], [wall.length, -FOUNDATION_DEPTH], [wall.length, 0], [0, 0]], 0);
  addStorey(town, house, wall, {
    bottom: 0, height: plan.groundHeight, spacing: plan.spacing, windowWidth: plan.shopWidth, windowHeight: plan.groundHeight - 1.45,
    sill: 0.7, isArched: plan.hasArches, isShop: true, hasLedges: false,
  });
  for (let storey = 0; storey < count; storey += 1) {
    addStorey(town, paintedStorey(town, house, plan, storey), wall, {
      bottom: plan.groundHeight + storey * plan.storeyHeight, height: plan.storeyHeight, spacing: plan.spacing,
      windowWidth: plan.windowWidth, windowHeight: plan.storeyHeight - 1.45, sill: 0.8,
      isArched: false, isShop: false, hasLedges: storey === 0 && town.isHigh,
    });
  }
}

// The house as one of its storeys is painted: blue from storey `blueFrom` up.
function paintedStorey(town, house, plan, storey) {
  if (storey < plan.blueFrom) {
    return house;
  }
  return Object.assign({}, house, { colour: town.colourOf(PLASTER.blue) });
}

// The stone that runs round a house: plinth, courses, corner stones, cornice.
function addWallTrim(town, house, plan, wall, wallTop) {
  const { buckets, stoneColour } = town;
  addMoulding(town, wall, 0, [[0.14, -0.6], [0.14, 0.5], [0, 0.62]], buckets.stone, stoneColour);
  addMoulding(town, wall, plan.groundHeight - 0.16, [[0, 0], [0.2, 0.08], [0.2, 0.28], [0, 0.36]], buckets.stone, stoneColour);
  if (!town.isLow) {
    for (let storey = 1; storey < plan.storeys; storey += 1) {
      const height = plan.groundHeight + storey * plan.storeyHeight;
      if (height < wallTop - 0.5) {
        addMoulding(town, wall, height - 0.08, [[0, 0], [0.11, 0.03], [0.11, 0.17], [0, 0.22]], buckets.stone, stoneColour);
      }
    }
  }
  if (!house.isShell) {
    addMoulding(town, wall, wallTop - 0.55, [[0, 0], [0.12, 0.1], [0.12, 0.26], [0.42, 0.4], [0.46, 0.62], [0.2, 0.7]], buckets.stone, stoneColour);
  }
  if (town.isHigh && wall.length > 4) {
    addCornerStones(town, wall, wallTop - 0.6);
  }
}

// Corner stones up both ends of a wall, long and short in turn.
function addCornerStones(town, wall, top) {
  const { buckets, stoneColour, random } = town;
  let height = 0.6;
  let isLong = true;
  while (height < top) {
    let width = 0.42;
    if (isLong) {
      width = 0.7;
    }
    for (const start of [0, wall.length - width]) {
      const shade = 0.88 + random() * 0.2;
      addQuad(buckets.stone, wall.frame, [
        onWall(wall, start, height, 0.05), onWall(wall, start + width, height, 0.05),
        onWall(wall, start + width, height + 0.5, 0.05), onWall(wall, start, height + 0.5, 0.05),
      ], stoneColour, shade);
    }
    isLong = !isLong;
    height = height + 0.62;
  }
}

// Puts a house's roof on, by its plan.
function addRoof(town, house, plan) {
  const { buckets, random } = town;
  const colour = town.colourOf(ROOF[plan.roofColour]);
  const { halfWidth, halfDepth, wallTop } = house;
  if (plan.roof === "mansard") {
    const bucket = buckets.metal;
    addSlopedRoof(town, house, [
      [-0.45, -0.45, 0.05, bucket, colour],
      [0.9, 0.9, 2.7, bucket, colour],
      [0.75, 0.75, 2.86, buckets.stone, town.stoneColour],
      [halfWidth * 0.5, halfDepth * 0.9, 4.3, bucket, colour],
    ], plan.ruin);
    const dormers = Math.max(1, Math.floor((plan.width - 2) / 3.2));
    for (let index = 0; index < dormers; index += 1) {
      const centreX = (index - (dormers - 1) / 2) * 3.2;
      const isUnderBay = plan.bay !== 0 && centreX * plan.bay > halfWidth - 3.4;
      if (!isUnderBay) {
        addDormer(town, house, centreX, wallTop + 0.5, halfDepth - 0.05, bucket, colour);
      }
    }
  } else if (plan.roof === "gable") {
    addGabledRoof(town, house, halfWidth * 0.75, buckets.tile, colour, plan.ruin);
  }
  let chimneyBase = wallTop + 1.2;
  let chimneyTop = 4.6;
  if (plan.roof === "gable") {
    chimneyBase = wallTop + 0.4;
    chimneyTop = halfWidth * 0.75 + 0.9;
  }
  for (const side of plan.chimneys) {
    addChimney(town, house, side * (halfWidth - 1), -halfDepth * 0.25, chimneyBase, chimneyTop + random() * 0.7, 1.3 + random() * 1.1);
  }
}

// The eight-sided bay on a house's front corner: hung on a stone corbel over
// the ground floor, blue plaster on top, with the house's cornice and a piece
// of its metal roof carried round it. `plan.bay` is -1 for the left corner, 1
// for the right.
function addBay(town, house, plan) {
  const { buckets, stoneColour } = town;
  const centre = [plan.bay * (house.halfWidth - 0.7), house.halfDepth - 0.7];
  const radius = 2.5;
  const sides = 8;
  const bottom = plan.groundHeight + 0.2;
  const top = house.wallTop;
  addTurned(buckets.stone, house.frame, centre, [[0.8, bottom - 1.5], [1.9, bottom - 0.7], [2.1, bottom - 0.45], [2.7, bottom - 0.2], [2.7, bottom]], sides, stoneColour);
  for (let index = 0; index < sides; index += 1) {
    const from = ((index - 0.5) / sides) * Math.PI * 2;
    const to = ((index + 0.5) / sides) * Math.PI * 2;
    const wall = makeWall(house.frame, [centre[0] + Math.sin(from) * radius, centre[1] + Math.cos(from) * radius], [centre[0] + Math.sin(to) * radius, centre[1] + Math.cos(to) * radius]);
    if (!isFacingPlayer(wall)) {
      continue;
    }
    for (let storey = 0; storey < plan.storeys; storey += 1) {
      const floor = plan.groundHeight + storey * plan.storeyHeight;
      addStorey(town, paintedStorey(town, house, plan, storey), wall, { bottom: floor, height: plan.storeyHeight, spacing: 1.9, windowWidth: 1, windowHeight: plan.storeyHeight - 1.35, sill: 0.75, isArched: false, isShop: false, hasLedges: false });
      addMoulding(town, wall, floor - 0.05, [[0, 0], [0.14, 0.05], [0.14, 0.22], [0, 0.28]], buckets.stone, stoneColour);
    }
    addMoulding(town, wall, top - 0.5, [[0, 0], [0.12, 0.1], [0.12, 0.26], [0.42, 0.4], [0.46, 0.62], [0.1, 0.7]], buckets.stone, stoneColour);
  }
  addTurned(buckets.metal, house.frame, centre, [[2.85, top + 0.15], [2.1, top + 2.75], [1.9, top + 2.9], [0.1, top + 3.3]], sides, town.colourOf(ROOF[plan.roofColour]));
}

// The bare concrete frame that stands over a shell: a tall post at its left
// end with rusty iron hanging off it, one further right, and a beam across
// them with grass and ivy along the top.
function addConcreteFrame(town, house) {
  const { buckets, random } = town;
  const colour = town.colourOf(PLASTER.concrete);
  const front = house.halfDepth + 0.35;
  const left = -house.halfWidth + 0.2;
  const right = house.halfWidth * 0.52;
  const beamHeight = house.wallTop + 2.4;
  addBox(buckets.stone, house.frame, [left, -1, front], 1.3, beamHeight + 3.4, 1.3, colour, false);
  addBox(buckets.stone, house.frame, [right, -1, front], 1.3, beamHeight + 3, 1.3, colour, false);
  addBox(buckets.stone, house.frame, [(left + right) / 2, beamHeight, front], right - left - 1.28, 1.15, 0.9, colour, true);
  addBox(buckets.stone, house.frame, [right + 1.9, beamHeight + 0.1, front], 2.5, 0.9, 0.9, colour, true);
  // A sill of concrete lower down, also overgrown.
  addBox(buckets.stone, house.frame, [(left + right) / 2, 3.5, front], right - left - 1.28, 0.7, 0.8, colour, true);
  for (let step = 0; step < 12; step += 1) {
    const height = 1 + (step / 12) * (beamHeight + 0.6);
    addBeam(buckets.plain, house.frame, [left + 0.7, height, front + 0.72], [left + 1.1 + random() * 0.5, height + 0.6 + random() * 0.7, front + 0.75], 0.2, town.rustColour);
  }
  addBeam(buckets.plain, house.frame, [left + 0.95, 0, front + 0.72], [left + 0.95, beamHeight + 2.2, front + 0.72], 0.26, town.rustColour);
  const beam = makeWall(house.frame, [left + 0.6, front + 0.4], [right + 3, front + 0.4]);
  addIvy(town, beam, 0, beam.length, beamHeight + 1.45, 1.5, 6);
  addIvy(town, beam, 0, right - left, 4.4, 1.6, 5);
}

// Floors left hanging inside a shell, and the beams that held the others.
function addShellInside(town, house, plan) {
  const { buckets, timberColour, random } = town;
  const halfWidth = house.halfWidth - 0.5;
  const halfDepth = house.halfDepth - 0.5;
  for (let storey = 0; storey < plan.storeys; storey += 1) {
    const height = plan.groundHeight + storey * plan.storeyHeight;
    const reach = halfWidth * (0.5 + random() * 0.8);
    addQuad(buckets.stone, house.frame, [[-halfWidth, height, 0], [-halfWidth + reach, height, 0], [-halfWidth + reach * 0.8, height, -halfDepth], [-halfWidth, height, -halfDepth]], town.stoneColour, 0.6);
    addBox(buckets.stone, house.frame, [-halfWidth + reach / 2, height - 0.3, 0], reach, 0.3, 0.4, town.stoneColour, true);
    for (let beam = 0; beam < 4; beam += 1) {
      const beamX = -halfWidth + reach + (beam + 0.5) * ((halfWidth * 2 - reach) / 4);
      const isLeft = random() < 0.7;
      if (isLeft) {
        addBeam(buckets.plain, house.frame, [beamX, height - 0.1, halfDepth], [beamX, height - 0.1 - random() * 0.8, -halfDepth], 0.24, timberColour);
      }
    }
  }
}

// The two big orange tanks, side by side on a flat roof, and their pipe.
function addRoofTanks(town, house) {
  const { buckets, ironColour } = town;
  const base = house.wallTop + 0.1;
  const colour = town.colourOf(ROOF.tank);
  let segments = 12;
  if (town.isLow) {
    segments = 7;
  }
  for (const tank of [[-1.6, 0.6, 5.4], [1.5, -0.4, 4.4]]) {
    const centre = [tank[0], tank[1]];
    addTurned(buckets.metal, house.frame, centre, [[1.35, base], [1.35, base + tank[2]], [1.45, base + tank[2] + 0.1], [0.9, base + tank[2] + 0.6], [0, base + tank[2] + 0.7]], segments, colour);
    for (const band of [0.33, 0.66]) {
      addTurned(buckets.plain, house.frame, centre, [[1.4, base + tank[2] * band], [1.4, base + tank[2] * band + 0.14]], segments, ironColour);
    }
  }
}

// A slab of flats behind the church: storey on storey of deep balconies with
// pale parapets, between plain strips of wall with a window on every floor.
// `plan` is { x, z, rotation, width, floors, bitten }: `bitten` storeys are gone
// from the top right corner.
function addFlats(town, plan) {
  const { buckets, terrain, ironColour } = town;
  const frame = makeFrame(plan.x, terrain.heightAt(plan.x, plan.z) - 1.5, plan.z, plan.rotation, 1);
  const wallColour = town.colourOf("#88949c");
  const parapetColour = town.colourOf("#c3c7c6");
  const floorHeight = 2.15;
  const depth = 8;
  const top = 1.5 + plan.floors * floorHeight;
  const wall = makeWall(frame, [-plan.width / 2, depth / 2], [plan.width / 2, depth / 2]);
  const columns = Math.max(2, Math.round(plan.width / 2.6));
  const columnWidth = plan.width / columns;
  let topColumns = columns;
  let lowTop = top + 0.7;
  if (plan.bitten > 0) {
    topColumns = columns - 1;
    lowTop = 1.5 + (plan.floors - plan.bitten) * floorHeight;
    // The storeys left standing over the bite, and what sticks out of the break.
    const topWidth = topColumns * columnWidth;
    addBox(buckets.stone, frame, [(topWidth - plan.width) / 2, lowTop, 0], topWidth, top + 0.7 - lowTop, depth, wallColour, false);
    const edge = topWidth - plan.width / 2;
    for (let floor = 0; floor < plan.bitten; floor += 1) {
      const height = lowTop + floor * floorHeight;
      const reach = columnWidth * (0.75 - floor * 0.35);
      addBox(buckets.stone, frame, [edge + reach / 2, height, 0.6 + floor], reach, 0.3, depth - 2.4 - floor, wallColour, true);
      addBox(buckets.stone, frame, [edge + reach * 0.4, height + 0.3, depth / 2 - 1.4], 0.35, 0.8 + floor * 0.5, 0.35, wallColour, false);
      addBeam(buckets.plain, frame, [edge, height + 1.2, depth / 2 - 0.6], [edge + reach + 0.5, height + 0.5, depth / 2 - 0.3], 0.1, ironColour);
    }
  }
  addBox(buckets.stone, frame, [0, 0, 0], plan.width, lowTop, depth, wallColour, false);
  for (let floor = 0; floor < plan.floors; floor += 1) {
    const bottom = 1.5 + floor * floorHeight;
    for (let column = 0; column < columns; column += 1) {
      const centre = (column + 0.5) * columnWidth;
      if (column >= topColumns && floor >= plan.floors - plan.bitten) {
        continue;
      }
      if (column % 3 === 2) {
        addPane(town, wall, windowHole(centre, bottom + 0.75, 1, 0.95, false, 0), PANE.sash, 0.04);
        continue;
      }
      // The flat behind the balcony is dark from wall to wall.
      addPane(town, wall, windowHole(centre, bottom + 0.1, columnWidth - 0.24, floorHeight - 0.3, false, 0), PANE.empty, 0.04);
      const balconyX = centre - plan.width / 2;
      addBox(buckets.stone, frame, [balconyX, bottom - 0.16, depth / 2 + 0.55], columnWidth - 0.1, 0.16, 1.1, wallColour, true);
      addBox(buckets.stone, frame, [balconyX, bottom, depth / 2 + 1.05], columnWidth - 0.1, 0.85, 0.12, parapetColour, false);
    }
  }
  // A rail along the roof.
  addBeam(buckets.plain, frame, [-plan.width / 2, top + 1.4, depth / 2 - 0.2], [topColumns * columnWidth - plan.width / 2, top + 1.4, depth / 2 - 0.2], 0.1, ironColour);
  for (let post = 0; post <= topColumns; post += 1) {
    const postX = post * columnWidth - plan.width / 2;
    addBeam(buckets.plain, frame, [postX, top + 0.6, depth / 2 - 0.2], [postX, top + 1.4, depth / 2 - 0.2], 0.1, ironColour);
  }
}

/* ------------------------------------------------------------------ */
/* Streets: low walls, rubble, a car, lamps and cables                  */
/* ------------------------------------------------------------------ */

// A low broken wall between two points on the ground, in short pieces that
// follow it, with stone caps where they have not fallen off.
function addLowWall(town, from, to, height) {
  const { buckets, brickColour, stoneColour, terrain, random } = town;
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const rotation = Math.atan2(-(to[1] - from[1]), to[0] - from[0]);
  const count = Math.round(length / 1.6);
  const shift = random() * 50;
  for (let index = 0; index < count; index += 1) {
    const share = (index + 0.5) / count;
    const pointX = from[0] + (to[0] - from[0]) * share;
    const pointZ = from[1] + (to[1] - from[1]) * share;
    const standing = fractalNoise(index * 0.4 + shift, shift, 6, 2);
    if (standing < 0.32) {
      continue;
    }
    const pieceHeight = height * Math.min(1, 0.3 + (standing - 0.32) * 3);
    const frame = makeFrame(pointX, terrain.heightAt(pointX, pointZ) - 0.5, pointZ, rotation, 1);
    addBox(buckets.brick, frame, [0, 0, 0], length / count + 0.02, pieceHeight + 0.5, 0.42, brickColour, false);
    if (pieceHeight > height * 0.7) {
      addBox(buckets.stone, frame, [0, pieceHeight + 0.5, 0], length / count - 0.03, 0.2, 0.64, stoneColour, false);
    }
  }
}

// A burnt-out car on flat tyres, `rotation` radians about.
function addCar(town, pointX, pointZ, rotation, scale, colour) {
  const { buckets, terrain } = town;
  const frame = makeFrame(pointX, terrain.heightAt(pointX, pointZ) - 0.05, pointZ, rotation, scale);
  // Its outline from the side, and how far in each point leans.
  const outline = [[-2.1, 0.32, 0], [2.05, 0.32, 0], [2.12, 0.78, 0], [1.05, 0.98, 0], [0.45, 1.48, 0.2], [-0.95, 1.5, 0.2], [-1.6, 1.02, 0], [-2.15, 0.92, 0]];
  const half = 0.84;
  const near = [];
  const uvs = [];
  const shades = [];
  for (const point of outline) {
    near.push([point[0], point[1], half - point[2]]);
    uvs.push(point[0] / 4, point[1] / 4);
    shades.push(1);
  }
  addFace(buckets.metal, frame, near, uvs, colour, shades);
  for (let index = 0; index < outline.length; index += 1) {
    const here = outline[index];
    const next = outline[(index + 1) % outline.length];
    addQuad(buckets.metal, frame, [[next[0], next[1], half - next[2]], [here[0], here[1], half - here[2]], [here[0], here[1], here[2] - half], [next[0], next[1], next[2] - half]], colour, 1);
  }
  // Empty windows.
  addQuad(buckets.plain, frame, [[-1.25, 1.02, half + 0.01], [-0.32, 1.02, half + 0.01], [-0.32, 1.4, half - 0.15], [-0.85, 1.4, half - 0.15]], town.darkColour, 1);
  addQuad(buckets.plain, frame, [[-0.2, 1.02, half + 0.01], [0.82, 1.02, half + 0.01], [0.36, 1.4, half - 0.15], [-0.2, 1.4, half - 0.15]], town.darkColour, 1);
  for (const wheelX of [-1.35, 1.3]) {
    const tyre = [];
    const tyreUvs = [];
    const tyreShades = [];
    for (let index = 0; index < 9; index += 1) {
      const angle = (index / 9) * Math.PI * 2;
      tyre.push([wheelX + Math.cos(angle) * 0.33, 0.3 + Math.sin(angle) * 0.32, half + 0.04]);
      tyreUvs.push(0, 0);
      tyreShades.push(1);
    }
    addFace(buckets.plain, frame, tyre, tyreUvs, town.darkColour, tyreShades);
  }
}

// A street lamp with a curled arm and a lantern, leaning by `tilt`.
function addLamp(town, pointX, pointZ, tilt, scale) {
  const { buckets, terrain, ironColour, random } = town;
  const ground = terrain.heightAt(pointX, pointZ);
  const frame = makeFrame(pointX, ground, pointZ, random() * 0.6 - 0.3, scale);
  const top = [tilt * 6.2, 6.2, 0];
  addBeam(buckets.plain, frame, [0, -0.3, 0], [tilt * 1.1, 1.1, 0], 0.3, ironColour);
  addBeam(buckets.plain, frame, [tilt * 1.1, 1.1, 0], top, 0.14, ironColour);
  let last = top;
  for (let step = 1; step <= 4; step += 1) {
    const angle = (step / 4) * Math.PI * 0.8;
    const next = [top[0] + (1 - Math.cos(angle)) * 0.65, top[1] + Math.sin(angle) * 0.5, 0];
    addBeam(buckets.plain, frame, last, next, 0.1, ironColour);
    last = next;
  }
  addTurned(buckets.plain, frame, [last[0], 0], [[0.12, last[1] - 0.72], [0.3, last[1] - 0.2], [0.06, last[1]]], 6, town.lanternColour);
}

// A slack cable between two points of the pond, as a thin upright strip.
function addCable(town, from, to, sag) {
  const frame = makeFrame(0, 0, 0, 0, 1);
  const pieces = 9;
  let last = from;
  for (let step = 1; step <= pieces; step += 1) {
    const share = step / pieces;
    const next = mixPoints(from, to, share);
    next[1] = next[1] - Math.sin(share * Math.PI) * sag;
    addQuad(town.buckets.plain, frame, [[last[0], last[1] - 0.035, last[2]], [next[0], next[1] - 0.035, next[2]], [next[0], next[1] + 0.035, next[2]], [last[0], last[1] + 0.035, last[2]]], town.darkColour, 1);
    last = next;
  }
}

// A broken block of masonry about a metre across: a box with every corner
// knocked about, so no two of its sides are square.
function makeMasonryGeometry(THREE, random) {
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const position = geometry.getAttribute("position");
  const moves = [];
  for (let index = 0; index < 8; index += 1) {
    moves.push([0.62 + random() * 0.5, 0.62 + random() * 0.5, 0.62 + random() * 0.5]);
  }
  for (let index = 0; index < position.count; index += 1) {
    // The three faces that meet at a corner each have a point there: which
    // corner it is comes from the signs, so that all three move together.
    let corner = 0;
    if (position.getX(index) > 0) {
      corner = corner + 1;
    }
    if (position.getY(index) > 0) {
      corner = corner + 2;
    }
    if (position.getZ(index) > 0) {
      corner = corner + 4;
    }
    const move = moves[corner];
    position.setXYZ(index, position.getX(index) * move[0], position.getY(index) * move[1], position.getZ(index) * move[2]);
  }
  geometry.computeVertexNormals();
  return geometry;
}

// The colour of one fallen block: stone, or now and then brick.
function pickRubbleColour(THREE, random) {
  const light = 0.62 + random() * 0.45;
  if (random() < 0.35) {
    return new THREE.Color(light * 0.82, light * 0.55, light * 0.44);
  }
  return shadeColour(THREE, light);
}

// Heaps of fallen stone, as [x, z, reach in metres].
const RUBBLE_HEAPS = [
  [-37, -72, 3.6], [-25, -70, 2.6], [-13, -62, 2.4], [-5, -54, 2.2], [3.5, -57, 2.6], [15.5, -58, 2.4], [22, -62, 2.4], [-46, -72, 3],
];
// Big broken slabs of concrete among them: [x, z, width, height, turn, lean].
const FALLEN_SLABS = [
  [-7.5, -51, 6.4, 1.2, 0.12, -0.05], [-3.4, -52.5, 1.6, 1.7, 0.5, 0.4], [2, -54, 4.2, 0.9, -0.3, 0.1], [14.6, -55, 1.5, 1.8, 0.4, 0.3],
  [18, -53.5, 4, 0.9, -0.25, -0.12], [-18, -58, 2.6, 1.3, 0.4, 0.3], [-29, -66, 1.5, 2.9, 0.2, 0.06], [27, -57, 3.4, 1, 0.3, 0.1], [-24, -57, 3.2, 0.8, -0.2, 0.08],
];

// Heaps of fallen stones at the foot of the ruins, and slabs of concrete.
function addRubble(THREE, town, context) {
  const { random, terrain } = town;
  const geometry = makeMasonryGeometry(THREE, random);
  const stones = [];
  const each = countFor(context.quality, 64, 38, 20);
  for (const heap of RUBBLE_HEAPS) {
    for (let index = 0; index < each; index += 1) {
      const angle = random() * Math.PI * 2;
      const reach = Math.sqrt(random());
      const pointX = heap[0] + Math.cos(angle) * reach * heap[2] * 1.25;
      const pointZ = heap[1] + Math.sin(angle) * reach * heap[2] * 0.7;
      const size = 0.14 + random() * random() * 0.5;
      const lift = (1 - reach) * heap[2] * 0.36;
      stones.push({ x: pointX, y: terrain.heightAt(pointX, pointZ) + lift, z: pointZ, sx: size * (1 + random() * 0.9), sy: size * (0.6 + random() * 0.5), sz: size, rotation: random() * 6.3, tiltX: random() * 1.4 - 0.7, tiltZ: random() * 1.4 - 0.7, colour: pickRubbleColour(THREE, random) });
    }
  }
  for (const slab of FALLEN_SLABS) {
    stones.push({ x: slab[0], y: terrain.heightAt(slab[0], slab[1]) + slab[3] * 0.3, z: slab[1], sx: slab[2], sy: slab[3], sz: 0.9, rotation: slab[4], tiltX: -0.12, tiltZ: slab[5], colour: new THREE.Color(0.48, 0.54, 0.5) });
  }
  const texture = textureFrom(THREE, paintOnce("stone", 256, 77, paintStone), true);
  const material = landmarkMaterial(THREE, context, { map: texture, color: "#c9c2b2", roughness: 0.95 }, TOWN_HAZE);
  placeMany(THREE, context.group, geometry, material, stones);
}

/* ------------------------------------------------------------------ */
/* The town plan                                                        */
/* ------------------------------------------------------------------ */

// Every house: where its middle stands (x, z), how it is turned, its scale,
// its width and depth in its own metres, the storeys over the ground floor,
// its colour and from which storey it is painted blue (99: nowhere), its roof
// ("mansard", "gable", "flat", or "none" for a roofless shell), how ruined it
// is (0 to 1), whether a bay hangs on a corner (-1 left, 1 right), its
// chimneys (-1 left, 1 right) and what grows on it. `ivy` lists [wall, from,
// to, length], the first three being which of its walls in sight and which
// share of it. `extra` is "frame" or "tanks" for what is on that house alone.
// `isOnLow` says whether it is there on low quality.
function makeHousePlans() {
  const usual = {
    scale: 0.75, spacing: 2.5, windowWidth: 1.15, shopWidth: 1.6, groundHeight: 3.7, storeyHeight: 3.1, hasArches: false,
    blueFrom: 99, bay: 0, chimneys: [], ivy: [], extra: "none", isOnLow: true,
  };
  const plans = [
    // The corner house nearest the church, its wall one sheet of ivy.
    { x: -20.5, z: -83, rotation: 0.3, width: 15, depth: 10, storeys: 2, colour: PLASTER.rose, blueFrom: 0, bay: 1, roof: "mansard", roofColour: "lead", ruin: 0.12, chimneys: [0.1], ivy: [[0, 0, 0.7, 7.5], [0, 0, 0.55, 8.5]] },
    // The shell with the concrete frame.
    { x: -34, z: -85, rotation: 0.24, scale: 0.8, width: 13, depth: 9, storeys: 3, colour: PLASTER.grey, roof: "none", roofColour: "rust", ruin: 0.75, extra: "frame", ivy: [[0, 0.6, 1, 6]] },
    // The blue corner house left of it.
    { x: -49, z: -86, rotation: 0.42, scale: 0.8, width: 14, depth: 10, storeys: 2, colour: PLASTER.soot, blueFrom: 0, bay: -1, roof: "mansard", roofColour: "lead", ruin: 0.55, ivy: [[0, 0.3, 1, 6]] },
    // The long arcaded house, with tall chimneys on its mansard.
    { x: -68, z: -88, rotation: 0.6, scale: 0.85, width: 24, depth: 10, storeys: 2, colour: PLASTER.rose, roof: "mansard", roofColour: "lead", ruin: 0.3, hasArches: true, spacing: 2.9, chimneys: [-0.9, 0.1, 0.8], ivy: [[0, 0, 0.3, 8], [0, 0.6, 0.8, 7]] },
    { x: -88, z: -84, rotation: 0.8, scale: 0.9, width: 14, depth: 10, storeys: 3, colour: PLASTER.soot, roof: "mansard", roofColour: "rust", ruin: 0.5, chimneys: [1], ivy: [[0, 0, 0.6, 9]], isOnLow: false },
    // The yard behind: the tanks, and low red roofs.
    { x: -11.5, z: -106, rotation: 0.2, scale: 0.72, width: 8, depth: 7, storeys: 1, colour: PLASTER.tan, roof: "flat", ruin: 0.3, extra: "tanks" },
    { x: -4.5, z: -104, rotation: -0.4, scale: 0.7, width: 9, depth: 8, storeys: 0, colour: PLASTER.brick, roof: "gable", roofColour: "clay", ruin: 0.3, isOnLow: false },
    { x: -20, z: -108, rotation: 0.5, scale: 0.8, width: 9, depth: 9, storeys: 1, colour: PLASTER.tan, roof: "gable", roofColour: "clay", ruin: 0.2, isOnLow: false },
    // Right of the church.
    { x: 31, z: -96, rotation: 0.12, scale: 0.75, width: 12, depth: 8, storeys: 1, colour: PLASTER.pale, roof: "gable", roofColour: "clay", ruin: 0.35, ivy: [[0, 0.5, 1, 5]] },
    { x: 53, z: -84, rotation: -0.16, scale: 0.82, width: 13, depth: 10, storeys: 3, colour: PLASTER.tan, roof: "mansard", roofColour: "rust", ruin: 0.5, hasArches: true, chimneys: [1], ivy: [[0, 0.7, 1, 6]] },
    { x: 70, z: -86, rotation: -0.62, scale: 0.85, width: 18, depth: 10, storeys: 2, colour: PLASTER.grey, roof: "mansard", roofColour: "lead", ruin: 0.35, chimneys: [-0.6, 0.5], ivy: [[0, 0.1, 0.6, 7]] },
    { x: 88, z: -82, rotation: -0.8, scale: 0.9, width: 13, depth: 10, storeys: 3, colour: PLASTER.soot, roof: "none", ruin: 0.75, ivy: [[0, 0, 0.6, 8]], isOnLow: false },
  ];
  const whole = [];
  for (const plan of plans) {
    whole.push(Object.assign({}, usual, plan));
  }
  return whole;
}

// The balcony flats that rise behind the church's right shoulder.
const FLATS = [{ x: 27, z: -110, rotation: 0.14, width: 10.4, floors: 6, bitten: 2 }, { x: 38.5, z: -113, rotation: 0.02, width: 10.4, floors: 5, bitten: 0 }];

// Builds one house from its plan: walls, roof, bay, inside and ivy.
function buildHouse(town, plan) {
  const house = raiseHouse(town, plan);
  if (house.isShell) {
    addShellInside(town, house, plan);
  } else {
    addRoof(town, house, plan);
  }
  if (plan.bay !== 0) {
    addBay(town, house, plan);
  }
  if (plan.extra === "frame") {
    addConcreteFrame(town, house);
  } else if (plan.extra === "tanks") {
    addRoofTanks(town, house);
  }
  for (const patch of plan.ivy) {
    const wall = house.walls[Math.min(patch[0], house.walls.length - 1)];
    let top = house.wallTop + 0.4;
    if (house.isShell) {
      top = house.wallTop - 2.1;
    }
    addIvy(town, wall, patch[1] * wall.length, patch[2] * wall.length, top, patch[3] * 1.3, 3.4);
  }
}

// What every part of the town is built with: its buckets, colours and how
// much detail the quality allows.
function makeTown(THREE, context) {
  const isLow = context.quality === "low";
  let roofPanel = 1.1;
  if (context.quality === "medium") {
    roofPanel = 1.6;
  } else if (isLow) {
    roofPanel = 2.6;
  }
  // A THREE.Color from hex text.
  function colourOf(hexText) {
    return new THREE.Color(hexText);
  }
  return {
    random: context.random, terrain: context.terrain, isHigh: context.quality === "high", isLow, roofPanel, colourOf,
    ivyShare: countFor(context.quality, 1, 0.6, 0.34),
    buckets: {
      plaster: makeBucket(7), brick: makeBucket(3), stone: makeBucket(4), tile: makeBucket(4), metal: makeBucket(4),
      pane: makeBucket(1), plain: makeBucket(1), ivy: makeBucket(1),
    },
    white: colourOf("#ffffff"), bushColour: colourOf("#7f9068"), amberColour: colourOf("#d08a48"), ivyColour: colourOf("#8a9f74"), stoneColour: colourOf(STONE_COLOUR), brickColour: colourOf(PLASTER.brick), timberColour: colourOf("#3d3027"),
    ironColour: colourOf("#3a3634"), rustColour: colourOf("#6b3423"), darkColour: colourOf("#17181a"), potColour: colourOf("#a8674a"), lanternColour: colourOf("#d8dcd2"), shutterColour: colourOf("#5e7068"),
  };
}

// Turns the town's buckets into meshes, one for each material.
function addTownMeshes(THREE, town, context) {
  const { group } = context;
  const { buckets } = town;
  // A material with a painted canvas that hazes over like every landmark.
  function painted(name, size, seed, paint, isRepeating, options) {
    const map = textureFrom(THREE, paintOnce(name, size, seed, paint), isRepeating);
    return landmarkMaterial(THREE, context, Object.assign({ map, vertexColors: true, roughness: 0.92 }, options), TOWN_HAZE);
  }
  addBucketMesh(THREE, group, buckets.plaster, painted("plaster", 512, 31, paintPlaster, true, {}));
  addBucketMesh(THREE, group, buckets.brick, painted("brick", 256, 57, paintBrick, true, {}));
  addBucketMesh(THREE, group, buckets.stone, painted("stone", 256, 77, paintStone, true, { side: THREE.DoubleSide }));
  addBucketMesh(THREE, group, buckets.tile, painted("tile", 256, 91, paintTiles, true, { side: THREE.DoubleSide, roughness: 0.75 }));
  addBucketMesh(THREE, group, buckets.metal, painted("metal", 256, 13, paintMetal, true, { side: THREE.DoubleSide, roughness: 0.7 }));
  addBucketMesh(THREE, group, buckets.pane, painted("pane", 512, 67, paintPanes, false, { roughness: 0.5 }));
  addBucketMesh(THREE, group, buckets.ivy, painted("ivy", 256, 23, paintIvy, false, { side: THREE.DoubleSide, alphaTest: 0.45 }));
  addBucketMesh(THREE, group, buckets.plain, landmarkMaterial(THREE, context, { vertexColors: true, side: THREE.DoubleSide, roughness: 0.85 }, TOWN_HAZE));
}

// Adds the whole town to the Outskirts. `context` is scene-parts.js's.
export function addTrostlandTown(THREE, context) {
  const town = makeTown(THREE, context);
  for (const plan of makeHousePlans()) {
    if (plan.isOnLow || !town.isLow) {
      buildHouse(town, plan);
    }
  }
  for (const plan of FLATS) {
    addFlats(town, plan);
  }
  addLowWall(town, [-34, -64], [-19, -61], 1.1);
  addLowWall(town, [-13, -57], [-3, -56], 0.8);
  addLowWall(town, [17, -57], [30, -60], 0.9);
  addLowWall(town, [36, -62], [56, -64], 1.3);
  addLowWall(town, [-60, -66], [-40, -66], 1.3);
  addBushes(town, [-62, -70], [-40, -72], 16, 1.7);
  addBushes(town, [-40, -74], [-14, -70], 20, 1.5);
  addBushes(town, [-12, -60], [2, -58], 9, 0.9);
  addBushes(town, [17, -60], [32, -64], 12, 1.2);
  addBushes(town, [34, -68], [66, -72], 24, 1.7);
  addCar(town, -16, -63, 0.4, 0.7, town.colourOf("#8f5a44"));
  addCar(town, 24, -64, -0.7, 0.7, town.colourOf("#8c9a94"));
  addLamp(town, -10.5, -64, 0.02, 0.55);
  addLamp(town, 2.4, -62, -0.03, 0.55);
  addLamp(town, 19, -61, 0.04, 0.55);
  // Cables slung from the corner house to the end of the nave.
  addCable(town, [-15.2, 6.4, -79.5], [3.6, 5.2, -77.5], 1.2);
  addCable(town, [-15.4, 5.6, -79.5], [4.4, 4.4, -76], 1.6);
  addTownMeshes(THREE, town, context);
  addRubble(THREE, town, context);
}

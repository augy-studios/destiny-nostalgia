// Fishing: the Well of Infinitude, Europa. Deep under the ice, a wide lake
// of Vex milk glows in an amber cavern, and out of it rises a colossal prow
// of stacked bronze slabs with a crown of blocky arms fanning out behind it. The
// player stands on a floor of bronze-brown Vex plates, with brown blocks to each side.
//
// The sky dome is hidden: the cavern's own walls and roof stand in for it.
// Everything far off is veiled by the cavern's haze (addCavernHaze), pale
// green just over the lake and amber to dark brown higher up. The Vex
// crown is one mesh of boxes (makeBoxWriter); the prow's two faces are a few big
// slabs each, with their grooves and glowing seams painted on. In a storm the seams flare and crackle, and a strike is an
// arc between the arms, not a bolt from the sky.

import { WATER_LEVEL, fractalNoise, makeMesaGeometry, makeRockGeometry, makeStoneMaterial, smoothStep } from "../scene-terrain.js";
import { placeMany } from "../scene-plants.js";
import { addMist, countFor } from "../scene-parts.js";
import { addSparks, makeGlowMaterial, makeGlowWriter, pointOnFace } from "../scene-sparks.js";

// The structure is laid out in the player's own view, in the pixels of a
// picture 1280 wide and 720 tall: VIEW_FOCAL pixels for a metre across at a metre's
// distance, the middle VIEW_MIDDLE across and eye level VIEW_LEVEL down. The
// prow's middle stands PROW_DEPTH metres out.
const VIEW_FOCAL = 599;
const VIEW_MIDDLE = 640;
const VIEW_LEVEL = 363;
const EYE_HEIGHT = 1.7;
const PROW_DEPTH = 46;
const PROW_HEIGHT = 23.3;
// Metres of Vex panelling one copy of the painted texture covers.
const PANEL_METRES = 24;
// The most the haze may hide of the structure on a clear day, the amber the
// haze turns higher up, and the browner amber it has low down on the right, as
// shares of the fog's own pale green.
const STRUCTURE_CAP = 0.88;
const AMBER_TINT = [0.5, 0.29, 0.2];
const RIGHT_TINT = [0.42, 0.225, 0.125];
// How bright the prow's long lit edges, fine lines and wide slits are.
const SEAM_BRIGHT = [2.2, 2.0, 2.6];
// Where the player's floor ends over the milk, in front of the player.
const FLOOR_EDGE = -5.2;

/* ------------------------------------------------------------------ */
/* Painted textures                                                     */
/* ------------------------------------------------------------------ */

// The painted canvases, kept so coming back to the pond paints nothing twice.
const paintedCanvases = new Map();

// The canvas painted by `paint(context)` for `name`, painted once.
function canvasFor(name, width, height, paint) {
  if (!paintedCanvases.has(name)) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    paint(canvas.getContext("2d"));
    paintedCanvases.set(name, canvas);
  }
  return paintedCanvases.get(name);
}

// A canvas as a colour texture that repeats both ways. The material it is
// the `map` of frees it with the pond (disposeObjectTree).
function tilingTexture(THREE, canvas) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

// A small repeatable random source for the painters (0 to 1).
function painterRandom(seed) {
  let state = seed;
  return function next() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

// Splits a rectangle again and again into unequal ones, calling
// `visit(left, top, width, height)` for each piece that is small enough.
function splitRectangle(random, left, top, width, height, smallest, visit) {
  const canSplitAcross = width > smallest * 2;
  const canSplitDown = height > smallest * 2;
  const isSmall = width < smallest * 7 && height < smallest * 7;
  if ((!canSplitAcross && !canSplitDown) || (isSmall && random() < 0.34)) {
    visit(left, top, width, height);
    return;
  }
  let shouldSplitAcross = canSplitAcross;
  if (canSplitAcross && canSplitDown) {
    shouldSplitAcross = random() * (width + height) < width;
  }
  const share = 0.2 + random() * 0.6;
  if (shouldSplitAcross) {
    const first = Math.min(width - smallest, Math.max(smallest, width * share));
    splitRectangle(random, left, top, first, height, smallest, visit);
    splitRectangle(random, left + first, top, width - first, height, smallest, visit);
  } else {
    const first = Math.min(height - smallest, Math.max(smallest, height * share));
    splitRectangle(random, left, top, width, first, smallest, visit);
    splitRectangle(random, left, top + first, width, height - first, smallest, visit);
  }
}

// Lays soft round blotches over a square canvas, wrapped so it still tiles.
// `tints` are "red,green,blue" strings, picked at random.
function paintBlotches(context, random, count, tints, largest, strongest) {
  const size = context.canvas.width;
  for (let blotch = 0; blotch < count; blotch += 1) {
    const centreX = random() * size;
    const centreY = random() * size;
    const radius = largest * (0.25 + random() * 0.75);
    const tint = tints[Math.floor(random() * tints.length)];
    const strength = strongest * (0.4 + random() * 0.6);
    for (const offsetX of [-size, 0, size]) {
      for (const offsetY of [-size, 0, size]) {
        const gradient = context.createRadialGradient(centreX + offsetX, centreY + offsetY, 0, centreX + offsetX, centreY + offsetY, radius);
        gradient.addColorStop(0, "rgba(" + tint + "," + strength + ")");
        gradient.addColorStop(1, "rgba(" + tint + ",0)");
        context.fillStyle = gradient;
        context.fillRect(centreX + offsetX - radius, centreY + offsetY - radius, radius * 2, radius * 2);
      }
    }
  }
}

// A groove cut in square steps across a plate, with a worn, lit lower lip.
function paintSteppedGroove(context, random, left, top, width, height) {
  const points = [[left, top + height * (0.15 + random() * 0.7)]];
  const steps = 2 + Math.floor(random() * 3);
  for (let step = 1; step <= steps; step += 1) {
    const before = points[points.length - 1];
    const nextX = left + (width * step) / steps;
    points.push([nextX, before[1]]);
    if (step < steps) {
      points.push([nextX, Math.min(top + height - 4, Math.max(top + 4, before[1] + (random() - 0.5) * height * 0.7))]);
    }
  }
  for (const line of [[2.5, "rgba(255,238,206,0.5)", 2], [0, "rgba(16,9,6,0.92)", 4.5]]) {
    context.strokeStyle = line[1];
    context.lineWidth = line[2];
    context.beginPath();
    context.moveTo(points[0][0] + line[0], points[0][1] + line[0]);
    for (const point of points) {
      context.lineTo(point[0] + line[0], point[1] + line[0]);
    }
    context.stroke();
  }
}

// Vex panelling, 1024 pixels square: wide plates in near the same shade, thin
// dark grooves round them and stepping across them, fine slots and sockets,
// then the dirt: rust, soot, pale mineral stains and runs down the face.
function paintPanels(context) {
  const random = painterRandom(8021);
  const size = 1024;
  context.fillStyle = "#4a382a";
  context.fillRect(0, 0, size, size);
  splitRectangle(random, 0, 0, size, size, 62, function paintPlate(left, top, width, height) {
    const shade = 150 + random() * 34;
    context.fillStyle = "rgb(" + Math.round(shade) + "," + Math.round(shade * 0.87) + "," + Math.round(shade * (0.66 + random() * 0.1)) + ")";
    context.fillRect(left + 1.5, top + 1.5, width - 3, height - 3);
    context.fillStyle = "rgba(255,236,206,0.42)";
    context.fillRect(left + 2, top + 2, width - 4, 2);
    context.fillRect(left + 2, top + 2, 2, height - 4);
    context.fillStyle = "rgba(20,12,8,0.4)";
    context.fillRect(left + 2, top + height - 6, width - 4, 4);
    const kind = random();
    if (kind < 0.55) {
      paintSteppedGroove(context, random, left, top, width, height);
    } else if (kind < 0.72) {
      const inset = 9 + random() * 14;
      context.strokeStyle = "rgba(26,16,10,0.7)";
      context.lineWidth = 2.5;
      context.strokeRect(left + inset, top + inset, width - inset * 2, height - inset * 2);
    } else if (kind < 0.86) {
      // Fine upright slots.
      context.fillStyle = "rgba(24,15,10,0.6)";
      for (let slot = left + 10; slot < left + width * 0.6; slot += 9) {
        context.fillRect(slot, top + height * 0.15, 3, height * (0.4 + random() * 0.35));
      }
    }
    for (let socket = 0; socket < 3; socket += 1) {
      context.fillStyle = "rgba(12,7,5,0.8)";
      context.fillRect(left + 8 + random() * (width - 24), top + 8 + random() * (height - 20), 3 + random() * 12, 3 + random() * 4);
    }
  });
  paintBlotches(context, random, 120, ["52,24,12", "24,14,9", "240,218,176", "96,44,20"], 130, 0.2);
  addWear(context, 0.4);
  paintRuns(context, random, 170, ["26,15,9", "236,220,184", "80,36,16"], 0.22);
  paintGrit(context, random, 24);
}

// Thin stains running down a square canvas, wrapped so it still tiles.
function paintRuns(context, random, count, tints, strongest) {
  const size = context.canvas.width;
  for (let run = 0; run < count; run += 1) {
    const left = random() * size;
    const top = random() * size;
    const long = size * (0.04 + random() * random() * 0.3);
    const tint = tints[Math.floor(random() * tints.length)];
    const strength = strongest * (0.3 + random() * 0.7);
    for (const offsetY of [-size, 0]) {
      const gradient = context.createLinearGradient(0, top + offsetY, 0, top + offsetY + long);
      gradient.addColorStop(0, "rgba(" + tint + "," + strength + ")");
      gradient.addColorStop(1, "rgba(" + tint + ",0)");
      context.fillStyle = gradient;
      context.fillRect(left, top + offsetY, 1 + random() * 7, long);
    }
  }
}

// Fine speckle over a whole canvas: every pixel up to `most` lighter or darker.
function paintGrit(context, random, most) {
  const { width, height } = context.canvas;
  const image = context.getImageData(0, 0, width, height);
  for (let index = 0; index < image.data.length; index += 4) {
    const push = (random() - 0.5) * most;
    image.data[index] += push;
    image.data[index + 1] += push;
    image.data[index + 2] += push;
  }
  context.putImageData(image, 0, 0);
}

// The cavern's rock, 512 pixels square: broad, faint folds with a fine pale
// crest here and there, all wavering together. Drawn wrapped, so it tiles.
function paintFolds(context) {
  const random = painterRandom(515);
  const size = 512;
  context.fillStyle = "#8a7a66";
  context.fillRect(0, 0, size, size);
  paintBlotches(context, random, 70, ["52,38,26", "150,134,108"], 120, 0.4);
  for (let fold = 0; fold < 130; fold += 1) {
    const startX = random() * size;
    const startY = random() * size;
    const length = 110 + random() * 220;
    const isFine = random() < 0.45;
    let colour = "rgba(44,30,20,";
    let wide = 5 + random() * 16;
    if (isFine) {
      colour = "rgba(226,212,180,";
      wide = 0.8 + random() * 1.6;
    }
    context.strokeStyle = colour + (0.1 + random() * 0.34).toFixed(2) + ")";
    context.lineWidth = wide;
    for (const offsetX of [-size, 0, size]) {
      for (const offsetY of [-size, 0, size]) {
        context.beginPath();
        for (let point = 0; point <= 12; point += 1) {
          // Every fold bends with its neighbours, so none of them cross.
          const along = startX + (point / 12) * length;
          const turn = (along / size) * Math.PI * 2;
          const pointY = startY + offsetY + Math.sin(turn) * 40 + Math.sin(turn * 3 + startY * 0.02) * 9;
          if (point === 0) {
            context.moveTo(along + offsetX, pointY);
          } else {
            context.lineTo(along + offsetX, pointY);
          }
        }
        context.stroke();
      }
    }
  }
}

// A repeatable number from 0 to 1 for one corner of the noise's grid.
function latticeNumber(column, row, seed) {
  let hash = Math.imul(column + 1, 374761393) + Math.imul(row + 1, 668265263) + Math.imul(seed, 974634777);
  hash = Math.imul(hash ^ (hash >>> 13), 1274126177);
  return ((hash ^ (hash >>> 16)) >>> 0) / 4294967295;
}

// Smooth noise (0 to 1) that repeats every `period` cells each way, so the
// texture painted from it tiles.
function wrappedNoise(pointX, pointY, period, seed) {
  const left = Math.floor(pointX);
  const top = Math.floor(pointY);
  let blendX = pointX - left;
  let blendY = pointY - top;
  blendX = blendX * blendX * (3 - 2 * blendX);
  blendY = blendY * blendY * (3 - 2 * blendY);
  const upperLeft = latticeNumber(left % period, top % period, seed);
  const upperRight = latticeNumber((left + 1) % period, top % period, seed);
  const lowerLeft = latticeNumber(left % period, (top + 1) % period, seed);
  const lowerRight = latticeNumber((left + 1) % period, (top + 1) % period, seed);
  const upper = upperLeft + (upperRight - upperLeft) * blendX;
  const lower = lowerLeft + (lowerRight - lowerLeft) * blendX;
  return upper + (lower - upper) * blendY;
}

// The dirt all the Vex metal here shares, 512 pixels square and mostly clear:
// ragged dark grime and pale worn patches, broken up finely at their edges.
function paintWear(context) {
  const size = 512;
  const image = context.createImageData(size, size);
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const across = column / size;
      const down = row / size;
      const ragged = (wrappedNoise(across * 31, down * 31, 31, 3) - 0.5) * 0.24 + (wrappedNoise(across * 97, down * 97, 97, 4) - 0.5) * 0.24;
      const grime = wrappedNoise(across * 5, down * 5, 5, 1) * 0.65 + wrappedNoise(across * 13, down * 13, 13, 5) * 0.35 + ragged;
      const worn = wrappedNoise(across * 7, down * 7, 7, 2) * 0.6 + wrappedNoise(across * 19, down * 19, 19, 6) * 0.4 + ragged * 1.3;
      const index = (row * size + column) * 4;
      let tint = [30, 14, 9];
      let strength = smoothStep(0.5, 0.78, grime) * 0.6;
      const pale = smoothStep(0.6, 0.84, worn) * 0.55;
      if (pale > strength) {
        tint = [232, 206, 170];
        strength = pale;
      }
      image.data[index] = tint[0];
      image.data[index + 1] = tint[1];
      image.data[index + 2] = tint[2];
      image.data[index + 3] = strength * 255;
    }
  }
  context.putImageData(image, 0, 0);
}

// Lays the shared dirt over a square canvas, `strength` (0 to 1) thick.
function addWear(context, strength) {
  const size = context.canvas.width;
  context.globalAlpha = strength;
  context.drawImage(canvasFor("wear", 512, 512, paintWear), 0, 0, size, size);
  context.globalAlpha = 1;
}

// Smooth bare metal, 512 pixels square: clouded, streaked and scratched.
function paintBareMetal(context) {
  const random = painterRandom(99);
  context.fillStyle = "#b09c80";
  context.fillRect(0, 0, 512, 512);
  paintBlotches(context, random, 90, ["42,26,14", "24,14,12", "236,206,176", "104,68,38"], 110, 0.16);
  addWear(context, 0.3);
  paintRuns(context, random, 150, ["28,14,10", "236,206,176", "62,38,20"], 0.4);
  // The joints between its sheets, of uneven width, with a worn edge beside each.
  for (const joint of [22, 131, 236, 377]) {
    context.fillStyle = "rgba(20,8,6,0.85)";
    context.fillRect(joint, 0, 3, 512);
    context.fillStyle = "rgba(255,214,180,0.35)";
    context.fillRect(joint + 3, 0, 1.5, 512);
  }
  for (let level = 34; level < 512; level += 85) {
    context.fillStyle = "rgba(20,8,6,0.7)";
    context.fillRect(0, level, 512, 2.5);
    context.fillStyle = "rgba(255,214,180,0.3)";
    context.fillRect(0, level + 2.5, 512, 1.2);
  }
  paintGrit(context, random, 26);
}

// A slot cut into a plate: dark inside, darker under its near lip, with a worn,
// lit rim.
function paintSlot(context, left, top, width, height) {
  context.fillStyle = "rgba(255,218,186,0.42)";
  context.fillRect(left - 1, top - 1, width + 3.5, height + 3.5);
  context.fillStyle = "#2a1510";
  context.fillRect(left, top, width, height);
  context.fillStyle = "#0e0605";
  context.fillRect(left, top, width * 0.45, height);
}

// The floor's metal, 1024 pixels square: bronze-brown plates scored with long thin
// lines and little sockets, scuffed pale along their edges, and dirty.
function paintFloor(context) {
  const random = painterRandom(4242);
  const size = 1024;
  context.fillStyle = "#a0835f";
  context.fillRect(0, 0, size, size);
  splitRectangle(random, 0, 0, size, size, 150, function paintPlate(left, top, width, height) {
    const shade = 150 + random() * 34;
    context.fillStyle = "rgb(" + Math.round(shade) + "," + Math.round(shade * 0.87) + "," + Math.round(shade * 0.7) + ")";
    context.fillRect(left, top, width, height);
    context.fillStyle = "rgba(26,12,8,0.5)";
    context.fillRect(left, top, width, 2);
    context.fillRect(left, top, 2, height);
    context.fillStyle = "rgba(255,226,196,0.28)";
    context.fillRect(left + 2, top + 2, width - 4, 2);
    // Grooves side by side, all running toward the milk, and a deep slot.
    let grooves = 0;
    if (random() < 0.3) {
      grooves = 2 + Math.floor(random() * 4);
    }
    const pitch = 8 + random() * 12;
    const groovesLeft = left + width * (0.1 + random() * 0.4);
    const groovesTop = top + height * (0.08 + random() * 0.2);
    for (let groove = 0; groove < grooves; groove += 1) {
      const long = height * (0.12 + random() * 0.5);
      paintSlot(context, groovesLeft + groove * pitch, groovesTop + random() * height * 0.08, 2 + random() * 1.5, long);
    }
    if (random() < 0.16) {
      paintSlot(context, left + width * (0.7 + random() * 0.18), top + height * 0.14, 8 + random() * 8, height * (0.3 + random() * 0.4));
    }
    if (random() < 0.2) {
      paintSlot(context, left + width * 0.12, top + height * (0.8 + random() * 0.1), width * (0.2 + random() * 0.4), 6);
    }
  });
  paintBlotches(context, random, 170, ["36,16,10", "20,12,10", "226,196,166", "226,196,166", "96,62,34"], 140, 0.1);
  addWear(context, 0.1);
  // Scuffs, mostly one way.
  for (let scuff = 0; scuff < 420; scuff += 1) {
    let colour = "rgba(248,220,190,";
    if (random() < 0.5) {
      colour = "rgba(24,12,9,";
    }
    context.strokeStyle = colour + (0.06 + random() * 0.22).toFixed(2) + ")";
    context.lineWidth = 0.7 + random() * 1.5;
    const startX = random() * size;
    const startY = random() * size;
    context.beginPath();
    context.moveTo(startX, startY);
    context.lineTo(startX + (random() - 0.3) * 90, startY + (random() - 0.5) * 34);
    context.stroke();
  }
  paintGrit(context, random, 30);
}

// Milk running down off the structure, on black for adding to the picture:
// long soft streaks. It tiles down.
function paintCurtain(context) {
  const random = painterRandom(77);
  const size = 256;
  context.fillStyle = "#000000";
  context.fillRect(0, 0, size, size);
  for (let streak = 0; streak < 60; streak += 1) {
    const across = (random() + random() + random()) / 3;
    const pointX = 8 + across * 236;
    const startY = random() * size;
    const length = 60 + random() * 150;
    const width = 2 + random() * 10;
    for (const offsetY of [-size, 0]) {
      const gradient = context.createLinearGradient(0, startY + offsetY, 0, startY + offsetY + length);
      gradient.addColorStop(0, "rgba(220,246,230,0)");
      gradient.addColorStop(0.4, "rgba(220,246,230,0.34)");
      gradient.addColorStop(1, "rgba(220,246,230,0)");
      context.fillStyle = gradient;
      context.fillRect(pointX, startY + offsetY, width, length);
    }
  }
}

// A small bright light as the eye sees it, on black for adding: a white
// core, a soft halo and a tall thin flare.
function paintFlare(context) {
  context.fillStyle = "#000000";
  context.fillRect(0, 0, 128, 128);
  context.globalCompositeOperation = "lighter";
  const halo = context.createRadialGradient(64, 64, 0, 64, 64, 40);
  halo.addColorStop(0, "rgba(190,255,246,0.55)");
  halo.addColorStop(0.25, "rgba(110,214,206,0.2)");
  halo.addColorStop(1, "rgba(60,150,150,0)");
  context.fillStyle = halo;
  context.fillRect(0, 0, 128, 128);
  for (let row = 0; row < 128; row += 1) {
    const away = Math.abs(row - 63.5) / 64;
    context.fillStyle = "rgba(150,240,232," + (0.5 * Math.pow(1 - away, 3)).toFixed(3) + ")";
    context.fillRect(63, row, 2, 1);
  }
  const core = context.createRadialGradient(64, 64, 0, 64, 64, 8);
  core.addColorStop(0, "rgba(255,255,255,1)");
  core.addColorStop(0.5, "rgba(230,255,252,0.8)");
  core.addColorStop(1, "rgba(150,240,235,0)");
  context.fillStyle = core;
  context.fillRect(0, 0, 128, 128);
  context.globalCompositeOperation = "source-over";
}

/* ------------------------------------------------------------------ */
/* The prow's own paint                                                 */
/* ------------------------------------------------------------------ */

// How far the prow's courses drop away from its front edge, as a share of
// their height: it makes the slabs' edges run down to each side, as they do
// when something this big is looked up at from close by.
const COURSE_SLANT = 0.34;

// The slabs of the prow's two faces: { left, right (shares across the face),
// bottom, top (courses, about shares of its height), thick (metres) }. The front
// edge is at 1 across the left face and at 0 across the right one.
const LEFT_SLABS = [
  { left: 0.4, right: 1, bottom: 0, top: 0.398, thick: 0.3 },
  { left: 0.0, right: 0.2, bottom: 0, top: 0.42, thick: 0.35 },
  { left: 0.2, right: 0.4, bottom: 0, top: 0.4, thick: 0.05 },
  { left: 0.22, right: 0.34, bottom: 0.035, top: 0.45, thick: 1.7 },
  { left: 0.2, right: 1, bottom: 0.401, top: 0.558, thick: 0.34 },
  { left: 0.06, right: 1.0, bottom: 0.561, top: 0.63, thick: 0.75 },
  { left: -0.05, right: 0.2, bottom: 0.45, top: 0.72, thick: 1.5 },
  { left: 0.2, right: 1, bottom: 0.632, top: 0.8, thick: 0.34 },
  { left: 0.02, right: 0.6, bottom: 0.8, top: 0.93, thick: 1.2 },
  { left: 0.3, right: 1, bottom: 0.802, top: 1.5, thick: 0.34 },
];
const RIGHT_SLABS = [
  { left: 0, right: 0.4, bottom: 0, top: 0.438, thick: 0.3 },
  { left: 0.4, right: 0.65, bottom: 0, top: 0.53, thick: 0.18 },
  { left: 0.65, right: 1, bottom: 0, top: 0.47, thick: 0.26 },
  { left: 0, right: 0.46, bottom: 0.44, top: 0.52, thick: 0.55 },
  { left: 0.1, right: 0.98, bottom: 0.535, top: 0.63, thick: 0.6 },
  { left: 0, right: 0.8, bottom: 0.632, top: 0.82, thick: 0.34 },
  { left: 0.76, right: 1.06, bottom: 0.72, top: 0.98, thick: 1.3 },
  { left: 0, right: 0.9, bottom: 0.822, top: 1.5, thick: 0.34 },
];

// How high up a face (0 to 1) the course `course` lies, `away` (0 to 1) of the
// face's width from the prow's front edge.
function courseHeight(course, away) {
  return Math.min(1, course * (1 - COURSE_SLANT * Math.max(0, away)));
}

// A pen that draws on a prow face's canvas in shares across and courses up.
function facePen(context, isLeft) {
  const { width, height } = context.canvas;

  // Where a place on the face falls on the canvas.
  function spot(across, course) {
    let away = across;
    if (isLeft) {
      away = 1 - across;
    }
    return [across * width, (1 - courseHeight(course, away)) * height];
  }

  // Draws a line through [across, course] places.
  function line(places, colour, thick) {
    context.strokeStyle = colour;
    context.lineWidth = thick;
    context.beginPath();
    for (let index = 0; index < places.length; index += 1) {
      const at = spot(places[index][0], places[index][1]);
      if (index === 0) {
        context.moveTo(at[0], at[1]);
      } else {
        context.lineTo(at[0], at[1]);
      }
    }
    context.stroke();
  }

  // Fills the outline through [across, course] places.
  function fill(places, colour) {
    context.fillStyle = colour;
    context.beginPath();
    for (const place of places) {
      const at = spot(place[0], place[1]);
      context.lineTo(at[0], at[1]);
    }
    context.fill();
  }

  return { line, fill };
}

// The corners of an upright piece of a face, in turn.
function pieceCorners(left, bottom, right, top) {
  return [[left, bottom], [right, bottom], [right, top], [left, top]];
}

// One prow face, 1024 pixels square: each slab in near the same shade, split by
// hair-thin joints, and over it fine right-angle grooves.
function paintProwFace(context, isLeft) {
  let seed = 311;
  let slabs = RIGHT_SLABS;
  if (isLeft) {
    seed = 97;
    slabs = LEFT_SLABS;
  }
  const random = painterRandom(seed);
  const pen = facePen(context, isLeft);
  context.lineJoin = "miter";
  context.fillStyle = "#6e6156";
  context.fillRect(0, 0, 1024, 1024);
  for (const slab of slabs) {
    const left = Math.max(0, slab.left);
    const right = Math.min(1, slab.right);
    const top = Math.min(1.45, slab.top);
    // The shade it throws on what lies under and beside it.
    pen.fill(pieceCorners(left - 0.012 - slab.thick * 0.02, slab.bottom - 0.008 - slab.thick * 0.012, right + 0.012, top + 0.006), "rgba(24,13,8,0.5)");
    pen.fill(pieceCorners(left, slab.bottom, right, top), "#bdb0a0");
    splitRectangle(random, 0, 0, (right - left) * 1000, (top - slab.bottom) * 1000, 34, function paintJoint(across, up, width, height) {
      const plate = pieceCorners(left + across / 1000, slab.bottom + up / 1000, left + (across + width) / 1000, slab.bottom + (up + height) / 1000);
      const shade = Math.round(150 + random() * 56);
      pen.fill(plate, "rgb(" + shade + "," + Math.round(shade * 0.93) + "," + Math.round(shade * 0.85) + ")");
      pen.line(plate.concat([plate[0]]), "rgba(38,22,13,0.66)", 3);
      pen.line([plate[3], plate[2]], "rgba(255,240,214,0.5)", 3);
      paintPlateGrooves(pen, random, plate);
    });
    pen.line([[left, top], [right, top]], "rgba(255,240,214,0.6)", 4);
  }
  if (isLeft) {
    // Long thin lines side by side, down the face's outer edge and beside the
    // great pale slab.
    for (const cluster of [[0.015, 0.15, 13], [0.36, 0.395, 5]]) {
      for (let line = 0; line < cluster[2]; line += 1) {
        const across = cluster[0] + ((cluster[1] - cluster[0]) * line) / cluster[2];
        pen.line([[across, 0], [across, 0.4]], "rgba(34,20,12,0.6)", 4);
        pen.line([[across + 0.005, 0], [across + 0.005, 0.4]], "rgba(255,236,206,0.3)", 2);
      }
    }
  }
  paintBlotches(context, random, 60, ["60,34,20", "250,236,206"], 90, 0.26);
  addWear(context, 0.3);
  paintRuns(context, random, 130, ["40,22,12", "244,230,200", "70,36,18"], 0.16);
  paintGrit(context, random, 20);
}

// The grooves on one plate of the prow: hooks and nested right angles, or a few
// short lines side by side.
function paintPlateGrooves(pen, random, plate) {
  const left = plate[0][0];
  const bottom = plate[0][1];
  const wide = plate[1][0] - left;
  const tall = plate[2][1] - bottom;
  const kind = random();
  const count = 1 + Math.floor(random() * 3);
  for (let groove = 0; groove < count; groove += 1) {
    const inset = 0.16 + groove * 0.14;
    let places = [[left + wide * inset, bottom + tall * 0.1], [left + wide * inset, bottom + tall * (1 - inset)], [left + wide * (0.55 + random() * 0.35), bottom + tall * (1 - inset)]];
    if (kind > 0.72) {
      places = [[left + wide * inset, bottom + tall * 0.12], [left + wide * inset, bottom + tall * (0.4 + random() * 0.45)]];
    } else if (kind > 0.4) {
      const knee = bottom + tall * (0.3 + groove * 0.12);
      places = [[left, knee], [left + wide * (0.4 + inset * 0.5), knee], [left + wide * (0.4 + inset * 0.5), bottom + tall * (0.75 + random() * 0.2)]];
    }
    pen.line(places, "rgba(255,238,208,0.5)", 7);
    pen.line(places, "rgba(26,14,8,0.88)", 4.6);
  }
}

// A bundle of glowing lines side by side that turn every corner together, one
// inside the next. `places`: the first line's [across, course] corners, each
// piece running along the face or up it by turns.
function paintBundle(pen, random, colour, places, count, pitch) {
  for (let line = 0; line < count; line += 1) {
    if (random() < 0.12) {
      continue;
    }
    const shift = line * pitch;
    const moved = places.map(function movePlace(place) {
      return [place[0] + shift, place[1] + shift * 0.8];
    });
    moved[0][1] += (random() - 0.5) * 0.05;
    moved[moved.length - 1][1] = Math.max(0.005, places[places.length - 1][1] + random() * 0.05);
    let thick = 2.6;
    if (random() < 0.2) {
      thick = 5;
    }
    pen.line(moved, colour, thick);
  }
}

// A wide lit slit whose sides are broken and stepped. `slit`: [across, bottom,
// top, half its width].
function paintRaggedSlit(pen, random, colour, slit) {
  const rightSide = [];
  const leftSide = [];
  let course = slit[1];
  while (course < slit[2]) {
    const next = Math.min(slit[2], course + 0.004 + random() * 0.02);
    const toLeft = slit[0] - slit[3] * (0.25 + random() * 0.95);
    const toRight = slit[0] + slit[3] * (0.25 + random() * 0.95);
    leftSide.unshift([toLeft, course]);
    rightSide.push([toRight, course]);
    if (random() < 0.45) {
      // A square step; the rest are slanting breaks.
      leftSide.unshift([toLeft, next]);
      rightSide.push([toRight, next]);
    }
    course = next;
  }
  pen.fill(rightSide.concat(leftSide), colour);
}

// What glows on a prow face, on black. The three colours are three groups that
// flicker apart in a storm: red the long edges, green the fields of fine lines,
// blue the wide slits.
function paintFaceSeams(context, isLeft) {
  context.fillStyle = "#000000";
  context.fillRect(0, 0, 1024, 1024);
  context.globalCompositeOperation = "lighter";
  const pen = facePen(context, isLeft);
  const random = painterRandom(5150);
  const edge = "rgb(255,0,0)";
  const dimEdge = "rgb(130,0,0)";
  const field = "rgb(0,225,0)";
  const slitColour = "rgb(0,0,255)";
  if (isLeft) {
    pen.line([[0.97, 0.39], [0.415, 0.39], [0.405, 0.36], [0.405, 0.27]], edge, 4);
    pen.line([[0.98, 0.549], [0.24, 0.549]], edge, 4);
    for (const hanging of [[0.94, 0.52], [0.9, 0.535], [0.69, 0.47], [0.66, 0.5], [0.62, 0.45], [0.58, 0.49], [0.45, 0.5], [0.42, 0.52]]) {
      pen.line([[hanging[0], 0.549], [hanging[0], hanging[1]]], dimEdge, 6);
    }
    for (const thin of [[0.985, 0.27, 0.41], [0.44, 0.24, 0.37], [0.47, 0.27, 0.37], [0.6, 0.06, 0.3], [0.86, 0.68, 0.8], [0.62, 0.69, 0.76]]) {
      pen.line([[thin[0], thin[1]], [thin[0], thin[2]]], dimEdge, 7);
    }
    paintRaggedSlit(pen, random, slitColour, [0.71, 0.03, 0.27, 0.007]);
    paintRaggedSlit(pen, random, slitColour, [0.585, 0.12, 0.2, 0.005]);
    pen.line([[0.74, 0.86], [0.74, 1.08], [0.95, 1.08], [0.95, 0.88]], dimEdge, 12);
    pen.line([[0.84, 0.9], [0.84, 1.06]], dimEdge, 12);
  } else {
    // The window near the peak, and the line that wanders down from it.
    pen.line([[0.08, 0.96], [0.08, 1.16], [0.62, 1.16]], edge, 7);
    for (const hanging of [0.16, 0.24, 0.33, 0.4, 0.5]) {
      pen.line([[hanging, 1.15], [hanging, 1.0 + random() * 0.09]], dimEdge, 9);
    }
    pen.line([[0.3, 1.0], [0.3, 0.92], [0.5, 0.92], [0.5, 0.85]], edge, 6);
    pen.line([[0.12, 0.645], [0.5, 0.645]], edge, 4);
    pen.line([[0.16, 0.64], [0.16, 0.6], [0.34, 0.6]], dimEdge, 5);
    pen.line([[0.55, 0.66], [0.8, 0.66]], dimEdge, 4);
    pen.line([[0.1, 0.437], [0.38, 0.437], [0.38, 0.36], [0.42, 0.33]], edge, 4);
    paintRaggedSlit(pen, random, slitColour, [0.44, 0.78, 0.84, 0.02]);
    paintRaggedSlit(pen, random, slitColour, [0.135, 0.13, 0.35, 0.006]);
    // The broken cluster in the middle: many small lit pieces.
    paintRaggedSlit(pen, random, slitColour, [0.265, 0.1, 0.36, 0.008]);
    for (let piece = 0; piece < 26; piece += 1) {
      const across = 0.22 + random() * 0.12;
      const course = 0.1 + random() * 0.27;
      pen.fill(pieceCorners(across, course, across + 0.003 + random() * 0.012, course + 0.003 + random() * 0.012), slitColour);
    }
    for (const thin of [[0.03, 0.05, 0.16], [0.03, 0.2, 0.4], [0.2, 0.24, 0.4], [0.33, 0.13, 0.33]]) {
      pen.line([[thin[0], thin[1]], [thin[0], thin[2]]], dimEdge, 6);
    }
    // Two dense fields of nested right angles.
    paintBundle(pen, random, field, [[0.4, 0.5], [0.4, 0.3], [0.47, 0.3], [0.47, 0.02]], 15, 0.0088);
    paintBundle(pen, random, field, [[0.4, 0.2], [0.4, 0.09], [0.45, 0.09], [0.45, 0.01]], 9, 0.0072);
    paintBundle(pen, random, field, [[0.64, 0.4], [0.76, 0.4], [0.76, 0.24], [0.86, 0.24], [0.86, 0.02]], 13, 0.0088);
    paintBundle(pen, random, field, [[0.68, 0.27], [0.68, 0.14], [0.77, 0.14], [0.77, 0.01]], 11, 0.0076);
    // Breaks in them, as if parts of the lines were out.
    for (let gap = 0; gap < 34; gap += 1) {
      const across = 0.4 + random() * 0.56;
      const course = random() * 0.42;
      context.globalCompositeOperation = "source-over";
      pen.fill(pieceCorners(across, course, across + 0.02 + random() * 0.04, course + 0.008 + random() * 0.03), "#000000");
      context.globalCompositeOperation = "lighter";
    }
  }
  context.globalCompositeOperation = "source-over";
}

// The curtains of thin circuit threads that hang into the milk, on black for
// adding: a wide one, a narrower one and a single strand, side by side.
function paintThreads(context) {
  const random = painterRandom(2718);
  const { width, height } = context.canvas;
  context.fillStyle = "#000000";
  context.fillRect(0, 0, width, height);
  context.globalCompositeOperation = "lighter";
  for (const curtain of THREAD_CURTAINS) {
    const wide = (curtain.right - curtain.left) * width;
    const middle = ((curtain.left + curtain.right) / 2) * width;
    for (let thread = 0; thread < curtain.count; thread += 1) {
      const away = (random() + random() - 1) * 0.86;
      let across = middle + (away * wide) / 2;
      let down = height * (Math.abs(away) * 0.45 + random() * random() * 0.62);
      const strength = 0.3 + random() * 0.7;
      const thick = 1.6 + random() * random() * 3;
      while (down < height) {
        const next = Math.min(height, down + 8 + random() * 62);
        // Brighter the nearer it hangs to the milk.
        const bright = strength * (0.4 + 0.6 * (next / height));
        context.fillStyle = "rgba(214,255,238," + bright.toFixed(2) + ")";
        context.fillRect(across, down, thick, next - down);
        const turn = random();
        if (turn < 0.42) {
          const aside = Math.min(middle + wide * 0.47, Math.max(middle - wide * 0.47, across + (random() - 0.5) * wide * 0.24));
          context.fillRect(Math.min(across, aside), next - thick, Math.abs(aside - across) + thick, thick);
          across = aside;
          down = next;
        } else if (turn < 0.62) {
          // A short link that goes nowhere.
          context.fillRect(across - random() * 14, next - thick, 8 + random() * 22, thick);
          down = next + 3 + random() * 8;
        } else {
          down = next + 3 + random() * 14;
        }
      }
      context.fillStyle = "rgba(240,255,246,0.9)";
      context.fillRect(across - 1, height * (0.9 + random() * 0.08), thick + 2, height * 0.05);
    }
  }
  context.globalCompositeOperation = "source-over";
}

// Where each curtain is on its canvas (shares across it), how many threads it
// has, where it hangs in the player's view, and how far out (metres).
const THREAD_CURTAINS = [
  { left: 0, right: 0.5, count: 34, view: [392, 196, 480, 398], depth: 50 },
  { left: 0.5, right: 0.88, count: 22, view: [858, 246, 934, 396], depth: 55 },
  { left: 0.9, right: 1, count: 4, view: [1000, 252, 1021, 388], depth: 58 },
];

// Spray thrown up where the milk meets the prow, white and mostly clear: ragged
// tongues of unlike height, thick at their feet.
function paintSpray(context) {
  const { width, height } = context.canvas;
  const image = context.createImageData(width, height);
  for (let column = 0; column < width; column += 1) {
    const across = column / width;
    const broad = wrappedNoise(across * 23, 0.5, 23, 61);
    const fine = wrappedNoise(across * 90, 0.5, 90, 62);
    const reach = 0.1 + broad * broad * 0.75 + (fine - 0.5) * 0.28;
    for (let row = 0; row < height; row += 1) {
      const up = 1 - row / height;
      const grain = wrappedNoise(across * 150, up * 14, 150, 63);
      let strength = (1 - smoothStep(0.15, 1, up / Math.max(0.04, reach))) * (0.35 + grain * 0.75);
      strength = Math.max(strength, 1 - smoothStep(0.02, 0.13, up));
      const index = (row * width + column) * 4;
      image.data[index] = 236;
      image.data[index + 1] = 246;
      image.data[index + 2] = 218;
      image.data[index + 3] = Math.min(1, strength) * 235;
    }
  }
  context.putImageData(image, 0, 0);
}

// The milk's skin, 384 pixels square and mostly clear: small creamy ripples
// that curl into one another, each with a thin bright crest.
function paintCurls(context) {
  const size = 384;
  const image = context.createImageData(size, size);
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const across = column / size;
      const down = row / size;
      const bendX = (wrappedNoise(across * 5, down * 5, 5, 41) - 0.5) * 2.2 + (wrappedNoise(across * 13, down * 13, 13, 43) - 0.5) * 0.7;
      const bendY = (wrappedNoise(across * 5, down * 5, 5, 42) - 0.5) * 2.2 + (wrappedNoise(across * 13, down * 13, 13, 44) - 0.5) * 0.7;
      const field = wrappedNoise(across * 9 + bendX + 18, down * 9 + bendY + 18, 9, 45);
      // Each ripple is sharp on one side and slopes away softly on the other.
      let crest = Math.exp((0.5 - field) * 9);
      if (field < 0.5) {
        crest = Math.exp((field - 0.5) * 45);
      }
      const patch = smoothStep(0.25, 0.7, wrappedNoise(across * 4, down * 4, 4, 46));
      const strength = Math.min(1, crest * (0.2 + patch * 0.75));
      const index = (row * size + column) * 4;
      image.data[index] = 255;
      image.data[index + 1] = 255;
      image.data[index + 2] = 244;
      image.data[index + 3] = strength * 255;
    }
  }
  context.putImageData(image, 0, 0);
}

/* ------------------------------------------------------------------ */
/* The cavern's haze                                                    */
/* ------------------------------------------------------------------ */

// Gives a material the cavern's haze in place of the scene's plain fog: the
// fog's own pale green low down on the left and
// brown on the right, turning amber and then dark brown the higher the eye
// looks, and thickest just over the lake. `cap` (0 to 1) is
// the most it may hide, the same in all weathers, or null for the structure's
// own, which drops in the rain so it still stands there as a silhouette
// (a storm's haze is twice as thick). `low` is how much of the thick band
// over the lake it takes. A strike lights the haze itself (cavern.hazeFlash).
// Wraps any onBeforeCompile the material already has.
function addCavernHaze(cavern, material, cap, low) {
  const earlier = material.onBeforeCompile;
  let earlierKey = "plain";
  if (Object.prototype.hasOwnProperty.call(material, "customProgramCacheKey")) {
    earlierKey = material.customProgramCacheKey();
  }
  let capUniform = { value: cap };
  if (cap === null) {
    capUniform = cavern.structureCap;
  }
  const lowUniform = { value: low };
  material.onBeforeCompile = function addHaze(shader, renderer) {
    earlier.call(material, shader, renderer);
    shader.uniforms.hazeCap = capUniform;
    shader.uniforms.hazeLow = lowUniform;
    shader.uniforms.hazeAmber = cavern.hazeAmber;
    shader.uniforms.hazeDark = cavern.hazeDark;
    shader.uniforms.hazeRight = cavern.hazeRight;
    shader.uniforms.hazeFlash = cavern.hazeFlash;
    shader.vertexShader = "varying vec3 hazeWorld;\n" + shader.vertexShader.replace(
      "#include <fog_vertex>",
      [
        "#include <fog_vertex>",
        "vec4 hazePoint = vec4(transformed, 1.0);",
        "#ifdef USE_INSTANCING",
        "  hazePoint = instanceMatrix * hazePoint;",
        "#endif",
        "hazeWorld = (modelMatrix * hazePoint).xyz;",
      ].join("\n"),
    );
    shader.fragmentShader = [
      "varying vec3 hazeWorld;",
      "uniform float hazeCap;",
      "uniform float hazeLow;",
      "uniform vec3 hazeAmber;",
      "uniform vec3 hazeDark;",
      "uniform vec3 hazeRight;",
      "uniform float hazeFlash;",
    ].join("\n") + "\n" + shader.fragmentShader.replace(
      "#include <fog_fragment>",
      [
        "#ifdef USE_FOG",
        "  float hazeThickness = fogDensity * fogDensity * vFogDepth * vFogDepth;",
        "  float hazeAmount = min(1.0 - exp(-hazeThickness), hazeCap);",
        "  float hazeClimb = (hazeWorld.y - 1.0) / max(length(hazeWorld.xz - cameraPosition.xz), 1.0);",
        "  float hazeBand = exp(-max(hazeWorld.y, 0.0) / max(5.0, vFogDepth * 0.16)) * hazeLow * (1.0 - exp(-hazeThickness * 1.6));",
        "  hazeAmount = 1.0 - (1.0 - hazeAmount) * (1.0 - hazeBand);",
        // The tints are shares of the fog's colour, in whichever colour space
        // this frame is drawn in.
        // Low down it glows on the left, and is a dull brown to the right.
        "  float hazeSide = smoothstep(-0.12, 0.3, hazeWorld.x / max(length(hazeWorld.xz - cameraPosition.xz), 1.0));",
        "  vec3 hazeFoot = mix(vec3(1.3), linearToOutputTexel(vec4(hazeRight, 1.0)).rgb, hazeSide * smoothstep(-0.03, 0.07, hazeClimb));",
        "  vec3 hazeTint = mix(hazeFoot, linearToOutputTexel(vec4(hazeAmber, 1.0)).rgb, smoothstep(0.02, 0.27, hazeClimb));",
        "  hazeTint = mix(hazeTint, linearToOutputTexel(vec4(hazeDark, 1.0)).rgb, smoothstep(0.24, 0.72, hazeClimb));",
        "  vec3 hazeColour = fogColor * (hazeTint + vec3(0.42, 0.62, 0.66) * hazeFlash * (1.0 - 0.5 * smoothstep(0.0, 0.4, hazeClimb)));",
        "  gl_FragColor.rgb = mix(gl_FragColor.rgb, hazeColour, hazeAmount);",
        "#endif",
      ].join("\n"),
    );
  };
  material.customProgramCacheKey = function cacheKey() {
    return "fishing-cavern-" + earlierKey;
  };
  return material;
}

/* ------------------------------------------------------------------ */
/* Building with boxes                                                  */
/* ------------------------------------------------------------------ */

// The six sides of a box: which way each faces and the two ways across it
// (as signs along the box's right, up and out).
const BOX_SIDES = [
  { facing: [0, 0, 1], across: [1, 0, 0], upward: [0, 1, 0] },
  { facing: [1, 0, 0], across: [0, 0, -1], upward: [0, 1, 0] },
  { facing: [-1, 0, 0], across: [0, 0, 1], upward: [0, 1, 0] },
  { facing: [0, 1, 0], across: [1, 0, 0], upward: [0, 0, -1] },
  { facing: [0, -1, 0], across: [1, 0, 0], upward: [0, 0, 1] },
  { facing: [0, 0, -1], across: [-1, 0, 0], upward: [0, 1, 0] },
];

// A shade as [red, green, blue]: a grey when it is only a number.
function tintOf(shade) {
  if (typeof shade === "number") {
    return [shade, shade, shade];
  }
  return shade;
}

// A shade made lighter or darker.
function scaledTint(shade, amount) {
  return tintOf(shade).map(function scalePart(part) {
    return part * amount;
  });
}

// Collects boxes into one geometry. A `frame` is three unit vectors
// { right, up, out }. pushBox() adds a box of `size` [across, tall, thick]
// round `centre`, its texture laid at `metres` a tile from a random corner,
// tinted `shade` (a grey, 1 is plain, or [red, green, blue]) and darker where it meets what is
// behind it. isFlat leaves the side nobody sees out. pushQuad() adds one
// four-cornered piece: its corners in turn, a normal for each, and the place in
// the texture and the tint of each.
function makeBoxWriter(THREE, random) {
  const positions = [];
  const normals = [];
  const colours = [];
  const uvs = [];
  const indices = [];

  function pushBox(centre, frame, size, metres, shade, isFlat) {
    const halfSize = [size[0] / 2, size[1] / 2, size[2] / 2];
    const cornerU = Math.floor(random() * 16) / 16;
    const cornerV = Math.floor(random() * 16) / 16;
    const tint = tintOf(shade);
    let sideCount = 6;
    if (isFlat) {
      sideCount = 5;
    }
    for (let sideIndex = 0; sideIndex < sideCount; sideIndex += 1) {
      const side = BOX_SIDES[sideIndex];
      const first = positions.length / 3;
      const reachAcross = Math.abs(side.across[0]) * halfSize[0] + Math.abs(side.across[2]) * halfSize[2];
      const reachUpward = Math.abs(side.upward[1]) * halfSize[1] + Math.abs(side.upward[2]) * halfSize[2];
      for (const corner of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const alongRight = (side.facing[0] + side.across[0] * corner[0]) * halfSize[0];
        const alongUp = (side.facing[1] + side.upward[1] * corner[1]) * halfSize[1];
        const alongOut = (side.facing[2] + side.across[2] * corner[0] + side.upward[2] * corner[1]) * halfSize[2];
        positions.push(
          centre.x + frame.right.x * alongRight + frame.up.x * alongUp + frame.out.x * alongOut,
          centre.y + frame.right.y * alongRight + frame.up.y * alongUp + frame.out.y * alongOut,
          centre.z + frame.right.z * alongRight + frame.up.z * alongUp + frame.out.z * alongOut,
        );
        normals.push(
          frame.right.x * side.facing[0] + frame.up.x * side.facing[1] + frame.out.x * side.facing[2],
          frame.right.y * side.facing[0] + frame.up.y * side.facing[1] + frame.out.y * side.facing[2],
          frame.right.z * side.facing[0] + frame.up.z * side.facing[1] + frame.out.z * side.facing[2],
        );
        let light = 1;
        if (isFlat && alongOut < 0) {
          light = 0.5;
        }
        colours.push(tint[0] * light, tint[1] * light, tint[2] * light);
        uvs.push(cornerU + (corner[0] * reachAcross) / metres, cornerV + (corner[1] * reachUpward) / metres);
      }
      indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
    }
  }

  // Adds one four-cornered piece.
  function pushQuad(corners, cornerNormals, cornerUvs, cornerTints) {
    const first = positions.length / 3;
    for (let corner = 0; corner < 4; corner += 1) {
      positions.push(corners[corner].x, corners[corner].y, corners[corner].z);
      normals.push(cornerNormals[corner].x, cornerNormals[corner].y, cornerNormals[corner].z);
      uvs.push(cornerUvs[corner][0], cornerUvs[corner][1]);
      colours.push(cornerTints[corner][0], cornerTints[corner][1], cornerTints[corner][2]);
    }
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }

  // The finished geometry.
  function finish() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
    geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(normals), 3));
    geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
    geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
    geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(indices), 1));
    geometry.computeBoundingSphere();
    return geometry;
  }

  return { pushBox, pushQuad, finish };
}

// The place in the world that shows at (viewX, viewY) of the player's view,
// `depth` metres out.
function pointInView(THREE, viewX, viewY, depth) {
  return new THREE.Vector3(((viewX - VIEW_MIDDLE) * depth) / VIEW_FOCAL, EYE_HEIGHT + ((VIEW_LEVEL - viewY) * depth) / VIEW_FOCAL, 0.2 - depth);
}

// Covers a flat face with slabs of unequal size, some standing well proud of
// it. `face`: { origin (its middle, bottom), frame, width, height, topShare
// (how wide its top is against its bottom), lean (how far its top is shifted
// along it, metres) }. `options`: { smallest, proud (how far the proudest
// stand out), proudShare, metres, shade, gap (metres between slabs) }.
function coverWithSlabs(THREE, writer, random, face, options) {
  const { frame } = face;
  splitRectangle(random, 0, 0, face.width, face.height, options.smallest, function placeSlab(left, bottom, width, height) {
    const middle = (bottom + height / 2) / face.height;
    const taper = 1 + (face.topShare - 1) * middle;
    let thickness = options.proud * (0.06 + random() * 0.16);
    if (random() < options.proudShare) {
      thickness = options.proud * (0.45 + random() * 0.55);
    }
    let across = (left + width / 2 - face.width / 2) * taper + face.lean * middle;
    let slabWidth = width * taper;
    // At the face's own corners a slab reaches out to meet its neighbour
    // round the corner. Its back can show there, so it keeps it.
    const isAtCorner = left < 0.01 || left + width > face.width - 0.01;
    if (left < 0.01) {
      slabWidth = slabWidth + thickness;
      across = across - thickness / 2;
    }
    if (left + width > face.width - 0.01) {
      slabWidth = slabWidth + thickness;
      across = across + thickness / 2;
    }
    const centre = new THREE.Vector3().copy(face.origin)
      .addScaledVector(frame.right, across)
      .addScaledVector(frame.up, bottom + height / 2)
      .addScaledVector(frame.out, thickness / 2);
    const size = [slabWidth - options.gap, height - options.gap, thickness];
    writer.pushBox(centre, frame, size, options.metres, scaledTint(options.shade, 0.86 + random() * 0.24), !isAtCorner);
  });
}

/* ------------------------------------------------------------------ */
/* The Vex structure                                                    */
/* ------------------------------------------------------------------ */

// The arms, in the player's view (see pointInView): from, to, how thick, how
// much further out than the prow's middle they stand (metres), how far they
// are rolled about their own length (radians), and how much of the lamplight
// reaches them (shade).
const ARMS = [
  // The left of the crown.
  { from: [534, 124], to: [368, 6], thick: 27, behind: 14, roll: 0.35, shade: 0.4 },
  { from: [462, 186], to: [336, 92], thick: 13, behind: 24, roll: 0.6, shade: 0.4 },
  { from: [628, 214], to: [520, 112], thick: 40, behind: 7, roll: 0.5, shade: 0.5 },
  { from: [566, 146], to: [446, 236], thick: 27, behind: 13, roll: -0.4, shade: 0.42 },
  { from: [448, 142], to: [346, 262], thick: 84, behind: 5, roll: -0.12, shade: 0.7 },
  { from: [330, 324], to: [128, 196], thick: 31, behind: 11, roll: 0.5, shade: 0.42 },
  { from: [336, 240], to: [166, 352], thick: 19, behind: 16, roll: -0.35, shade: 0.85 },
  { from: [58, 226], to: [286, 368], thick: 19, behind: 20, roll: 0.4, shade: 0.85 },
  { from: [598, 154], to: [484, 268], thick: 38, behind: -1, roll: -0.5, shade: 0.8 },
  { from: [566, 256], to: [410, 350], thick: 13, behind: 17, roll: -0.3, shade: 0.5 },
  // Slim ones behind the peak, all but melted into the haze.
  { from: [610, 116], to: [728, 14], thick: 15, behind: 27, roll: -0.4, shade: 0.5 },
  { from: [660, 142], to: [716, 82], thick: 24, behind: 30, roll: -0.4, shade: 0.5 },
  { from: [614, 44], to: [616, 150], thick: 25, behind: 32, roll: 0.5, shade: 0.5 },
  // The right of the crown.
  { from: [690, 286], to: [912, 122], thick: 60, behind: 6, roll: -0.5, shade: 0.3 },
  { from: [716, 84], to: [1008, 356], thick: 30, behind: 12, roll: 0.5, shade: 0.36 },
  { from: [706, 128], to: [812, 40], thick: 12, behind: 20, roll: -0.4, shade: 0.42 },
  { from: [856, 226], to: [1078, 122], thick: 29, behind: 11, roll: -0.4, shade: 0.42 },
  { from: [764, 306], to: [866, 232], thick: 22, behind: 21, roll: -0.4, shade: 0.8 },
  { from: [902, 226], to: [1016, 380], thick: 18, behind: 21, roll: 0.4, shade: 0.5 },
];
// Single great blocks where arms cross, and at their ends.
const BLOCKS = [
  { at: [532, 112], size: [60, 58], behind: 8, roll: 0.5, lean: -0.7, shade: 0.5 },
  { at: [557, 102], size: [38, 27], behind: 5, roll: 0.5, lean: -0.7, shade: 1.0 },
  { at: [580, 166], size: [44, 32], behind: 3, roll: 0.5, lean: -0.7, shade: 0.95 },
  { at: [438, 160], size: [56, 46], behind: 1, roll: -0.15, lean: 0.75, shade: 0.98 },
  { at: [352, 178], size: [52, 44], behind: 8, roll: -0.5, lean: 0.75, shade: 0.5 },
  { at: [162, 212], size: [54, 40], behind: 10, roll: 0.5, lean: -0.56, shade: 0.42 },
  { at: [366, 312], size: [66, 50], behind: 9, roll: 0.5, lean: -0.6, shade: 0.42 },
  { at: [250, 338], size: [42, 28], behind: 17, roll: 0.5, lean: -0.55, shade: 0.9 },
  { at: [514, 236], size: [48, 44], behind: -3, roll: -0.5, lean: 0.75, shade: 0.4 },
  { at: [506, 262], size: [40, 26], behind: -4, roll: 0.5, lean: -0.6, shade: 0.75 },
  { at: [800, 46], size: [50, 48], behind: 18, roll: -0.5, lean: 0.7, shade: 0.42 },
  { at: [850, 72], size: [62, 54], behind: 12, roll: -0.5, lean: 0.7, shade: 0.34 },
  { at: [862, 118], size: [84, 60], behind: 9, roll: -0.5, lean: 0.65, shade: 0.3 },
  { at: [736, 100], size: [40, 27], behind: 7, roll: 0.5, lean: -0.72, shade: 1.0 },
  { at: [768, 224], size: [62, 56], behind: 4, roll: -0.5, lean: 0.6, shade: 0.34 },
  { at: [930, 146], size: [54, 44], behind: 12, roll: -0.5, lean: -0.7, shade: 0.38 },
  { at: [988, 326], size: [40, 34], behind: 14, roll: 0.5, lean: -0.75, shade: 0.42 },
];

// How much further out than the prow a part of the crown stands (metres): the
// furthest are pushed back more than the numbers above say, so the haze
// swallows them.
function spreadDepth(behind) {
  return behind + Math.min(5, Math.max(0, behind - 2)) + Math.max(0, behind - 9) * 1.7;
}

// The three unit vectors of an arm along `direction`, rolled by `roll` about
// it, with `out` toward the player.
function frameAlong(THREE, direction, roll) {
  const right = direction.clone().normalize();
  const out = new THREE.Vector3(0, 0, 1);
  out.addScaledVector(right, -out.dot(right)).normalize();
  const up = new THREE.Vector3().crossVectors(out, right).normalize();
  const turn = new THREE.Quaternion().setFromAxisAngle(right, roll);
  up.applyQuaternion(turn);
  out.applyQuaternion(turn);
  return { right, up, out };
}

// The rust of an arm: the darker it is, the redder.
function armTint(shade) {
  const red = Math.min(1, Math.max(0, 1.1 - shade));
  const dark = shade * (0.4 + shade * 0.6);
  return [dark * (1 + red * 0.12), dark * (0.84 - red * 0.12), dark * (0.78 - red * 0.2)];
}

// One arm or block: a dark core, broad flat slabs over the three sides that
// can be seen, ends that step down in size, and small stones that break its
// outline.
function addArm(THREE, writer, context, middle, frame, length, thick, options) {
  const { random } = context;
  const shade = armTint(options.shade);
  const deep = thick * (0.75 + random() * 0.25);
  writer.pushBox(middle, frame, [length, thick, deep], PANEL_METRES, scaledTint(shade, 0.4), false);
  const smallest = Math.max(options.smallest, thick * 0.42);
  const cover = { smallest, proud: Math.min(0.32, thick * 0.07), proudShare: 0.16, metres: PANEL_METRES, shade, gap: 0.03 };
  const front = new THREE.Vector3().copy(middle).addScaledVector(frame.up, -thick / 2).addScaledVector(frame.out, deep / 2);
  coverWithSlabs(THREE, writer, random, { origin: front, frame, width: length, height: thick, topShare: 1, lean: 0 }, cover);
  // The upper and lower sides: the same slabs, turned a quarter.
  for (const sign of [1, -1]) {
    const sideFrame = { right: frame.right.clone().multiplyScalar(sign), up: frame.out.clone().multiplyScalar(-1), out: frame.up.clone().multiplyScalar(sign) };
    const origin = new THREE.Vector3().copy(middle).addScaledVector(frame.up, (sign * thick) / 2).addScaledVector(frame.out, deep / 2);
    coverWithSlabs(THREE, writer, random, { origin, frame: sideFrame, width: length, height: deep, topShare: 1, lean: 0 }, cover);
  }
  // Each end steps down in size.
  for (const end of [-1, 1]) {
    let reach = length / 2;
    let size = thick;
    for (let step = 0; step < 2; step += 1) {
      const long = thick * (0.1 + random() * 0.22);
      size = size * (0.62 + random() * 0.25);
      const centre = new THREE.Vector3().copy(middle).addScaledVector(frame.right, end * (reach + long / 2)).addScaledVector(frame.up, (random() - 0.5) * (thick - size));
      writer.pushBox(centre, frame, [long, size, size * 0.9], PANEL_METRES, scaledTint(shade, 0.7 + random() * 0.4), false);
      reach = reach + long;
    }
  }
  // Small stones and ledges along its upper and lower edges.
  const stones = Math.round(Math.min(9, (length / thick) * 1.6) * options.stoneShare);
  for (let stone = 0; stone < stones; stone += 1) {
    const long = thick * (0.15 + random() * 0.7);
    const tall = Math.min(0.9, thick * (0.08 + random() * 0.14));
    const sign = Math.sign(random() - 0.5);
    const centre = new THREE.Vector3().copy(middle)
      .addScaledVector(frame.right, (random() - 0.5) * (length - long))
      .addScaledVector(frame.up, sign * (thick / 2 + tall * 0.4))
      .addScaledVector(frame.out, (random() - 0.3) * deep * 0.5);
    writer.pushBox(centre, frame, [long, tall, deep * (0.3 + random() * 0.4)], PANEL_METRES, scaledTint(shade, 0.6 + random() * 0.5), false);
  }
}

// The two faces of the prow the player sees, the right one first, as
// pointOnFace() wants them. It stands corner on to the player, its peak
// leaning away.
function prowFaces(THREE, height, halfDiagonal, topShare) {
  const centre = new THREE.Vector3(0, WATER_LEVEL - 1, -PROW_DEPTH - 4);
  const peak = new THREE.Vector3(0.3, height, -PROW_DEPTH + 1);
  const near = new THREE.Vector3(0, 0, 1);
  const pairs = [[near, new THREE.Vector3(1, 0, 0)], [new THREE.Vector3(-1, 0, 0), near]];
  const faces = [];
  for (const pair of pairs) {
    const right = new THREE.Vector3().subVectors(pair[1], pair[0]).normalize();
    const between = new THREE.Vector3().addVectors(pair[0], pair[1]);
    const bottomMiddle = between.clone().multiplyScalar(halfDiagonal / 2).add(centre);
    const topMiddle = between.clone().multiplyScalar((halfDiagonal * topShare) / 2).add(peak);
    const slope = new THREE.Vector3().subVectors(topMiddle, bottomMiddle);
    const lean = slope.dot(right);
    const up = slope.clone().addScaledVector(right, -lean);
    const faceHeight = up.length();
    up.normalize();
    const out = new THREE.Vector3().crossVectors(right, up).normalize();
    faces.push({ origin: bottomMiddle, frame: { right, up, out }, width: halfDiagonal * Math.SQRT2, height: faceHeight, topShare, lean });
  }
  return faces;
}

// One slab lying on a prow face: its sides follow the face's own edges and its
// top and bottom the slanting courses. It takes the face's own painting, in
// small enough pieces that the painting stays straight on a face that narrows
// upward. `slab` as in LEFT_SLABS, `tintAt(tall)` its colour at a height.
function pushSlab(THREE, writer, face, slab, isLeft, tintAt) {
  const reach = slab.thick / face.width;
  let left = slab.left;
  let right = slab.right;
  // Where the two faces meet, a slab reaches out to its neighbour round the corner.
  if (isLeft && right > 0.999) {
    right = 1 + reach;
  }
  if (!isLeft && left < 0.001) {
    left = -reach;
  }
  const columns = Math.max(1, Math.ceil((right - left) * 7));
  const rows = Math.max(2, Math.ceil((slab.top - slab.bottom) * 14));
  const { up, out } = face.frame;
  const sideways = face.frame.right;

  // A corner of the slab: its place, `lift` off the face, its place in the painting and its tint.
  function cornerAt(column, row, lift, light) {
    const across = left + ((right - left) * column) / columns;
    let away = across;
    if (isLeft) {
      away = 1 - across;
    }
    const tall = courseHeight(slab.bottom + ((slab.top - slab.bottom) * row) / rows, away);
    return { point: pointOnFace(THREE, face, across, tall, lift), uv: [Math.min(0.999, Math.max(0.001, across)), tall], tint: scaledTint(tintAt(tall), light) };
  }

  // Adds the piece between four corners.
  function pushPiece(corners, normal) {
    writer.pushQuad(corners.map(function pointOf(corner) {
      return corner.point;
    }), [normal, normal, normal, normal], corners.map(function placeOf(corner) {
      return corner.uv;
    }), corners.map(function tintOfCorner(corner) {
      return corner.tint;
    }));
  }

  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      pushPiece([cornerAt(column, row, slab.thick, 1), cornerAt(column + 1, row, slab.thick, 1), cornerAt(column + 1, row + 1, slab.thick, 1), cornerAt(column, row + 1, slab.thick, 1)], out);
    }
    pushPiece([cornerAt(columns, row, slab.thick, 0.9), cornerAt(columns, row, 0, 0.5), cornerAt(columns, row + 1, 0, 0.5), cornerAt(columns, row + 1, slab.thick, 0.9)], sideways);
    pushPiece([cornerAt(0, row, 0, 0.5), cornerAt(0, row, slab.thick, 0.9), cornerAt(0, row + 1, slab.thick, 0.9), cornerAt(0, row + 1, 0, 0.5)], sideways.clone().negate());
  }
  for (let column = 0; column < columns; column += 1) {
    pushPiece([cornerAt(column, rows, slab.thick, 0.9), cornerAt(column + 1, rows, slab.thick, 0.9), cornerAt(column + 1, rows, 0, 0.6), cornerAt(column, rows, 0, 0.6)], up);
    pushPiece([cornerAt(column, 0, 0, 0.35), cornerAt(column + 1, 0, 0, 0.35), cornerAt(column + 1, 0, slab.thick, 0.6), cornerAt(column, 0, slab.thick, 0.6)], up.clone().negate());
  }
}

// The prow: two great smooth faces of a few big slabs each, meeting in one
// edge, a broken peak, and all its glowing seams painted on. One mesh a face.
function addProw(THREE, context, cavern) {
  const { group, random } = context;
  const faces = prowFaces(THREE, PROW_HEIGHT, 16, 0.09);
  const looks = [
    {
      name: "right", face: faces[0], slabs: RIGHT_SLABS, isLeft: false, uplight: 0.12, low: 0.04, cap: 0.13,
      tintAt(tall) {
        const high = smoothStep(0.05, 0.7, tall);
        return [0.36 - high * 0.04, 0.17 - high * 0.03, 0.115 - high * 0.025];
      },
    },
    {
      name: "left", face: faces[1], slabs: LEFT_SLABS, isLeft: true, uplight: 1, low: 0.2, cap: 0.3,
      tintAt(tall) {
        // Pale gold at the foot, rust higher up.
        const rust = smoothStep(0.04, 0.48, tall);
        const high = smoothStep(0.42, 0.9, tall);
        return [2.5 - rust * 1.87 + high * 0.08, 3.8 - rust * 3.41 + high * 0.01, 6.3 - rust * 6.05];
      },
    },
  ];
  const platesEach = countFor(context.quality, 7, 5, 3);
  for (const look of looks) {
    const writer = makeBoxWriter(THREE, random);
    const wall = { left: 0, right: 1, bottom: 0, top: 1.52, thick: 0 };
    pushSlab(THREE, writer, look.face, wall, look.isLeft, function wallTint(tall) {
      return scaledTint(look.tintAt(tall), 0.55);
    });
    for (const slab of look.slabs) {
      pushSlab(THREE, writer, look.face, slab, look.isLeft, look.tintAt);
      // Lower plates of its own, standing a hand's width off it.
      for (let plate = 0; plate < platesEach; plate += 1) {
        const wide = (slab.right - slab.left) * (0.12 + random() * 0.3);
        const tall = (slab.top - slab.bottom) * (0.14 + random() * 0.4);
        const left = slab.left + 0.03 + random() * (slab.right - slab.left - wide - 0.06);
        const bottom = slab.bottom + random() * (slab.top - slab.bottom - tall);
        pushSlab(THREE, writer, look.face, { left, right: left + wide, bottom, top: bottom + tall, thick: slab.thick + 0.08 + random() * 0.2 }, look.isLeft, look.tintAt);
      }
    }
    if (look.isLeft) {
      // The broken peak.
      for (const stone of [[0.25, -0.3, 1.7, 1.8], [-0.7, -1.3, 1.1, 2.6], [1.0, -1.4, 1.2, 1.9]]) {
        const centre = new THREE.Vector3(stone[0], PROW_HEIGHT + stone[1], -PROW_DEPTH + 0.4 - random());
        writer.pushBox(centre, look.face.frame, [stone[2], stone[3], stone[2]], 60, [0.6, 0.36, 0.2], false);
      }
    }
    const map = tilingTexture(THREE, canvasFor("prow-" + look.name, 1024, 1024, function paintFace(canvasContext) {
      paintProwFace(canvasContext, look.isLeft);
    }));
    const seams = tilingTexture(THREE, canvasFor("seams-" + look.name, 1024, 1024, function paintSeams(canvasContext) {
      paintFaceSeams(canvasContext, look.isLeft);
    }));
    map.anisotropy = countFor(context.quality, 8, 4, 2);
    seams.anisotropy = map.anisotropy;
    const material = bronzeMaterial(THREE, withMap(cavern, map), "#c99b70", look.cap, 1.5, { seams, uplight: look.uplight, low: look.low });
    group.add(new THREE.Mesh(writer.finish(), material));
  }
}

// The crown: every arm and block, with tiny lights scattered along them.
function addCrown(THREE, context, writer, glow) {
  const { random, quality } = context;
  const smallest = countFor(quality, 0.6, 0.8, 1.2);
  const stoneShare = countFor(quality, 1, 0.7, 0.4);
  const lampsEach = countFor(quality, 4, 3, 1);
  for (const arm of ARMS) {
    const depth = PROW_DEPTH + spreadDepth(arm.behind);
    const from = pointInView(THREE, arm.from[0], arm.from[1], depth + 1.5);
    const to = pointInView(THREE, arm.to[0], arm.to[1], depth - 1.5);
    const direction = new THREE.Vector3().subVectors(to, from);
    const middle = new THREE.Vector3().addVectors(from, to).multiplyScalar(0.5);
    const frame = frameAlong(THREE, direction, arm.roll);
    const thick = (arm.thick * depth) / VIEW_FOCAL;
    addArm(THREE, writer, context, middle, frame, direction.length(), thick, { smallest, stoneShare, shade: arm.shade });
    for (let lamp = 0; lamp < lampsEach; lamp += 1) {
      const start = new THREE.Vector3().copy(middle)
        .addScaledVector(frame.right, (random() - 0.5) * direction.length() * 0.9)
        .addScaledVector(frame.up, (random() - 0.5) * thick * 0.8)
        .addScaledVector(frame.out, thick * 0.62);
      const end = new THREE.Vector3().copy(start).addScaledVector(frame.right, 0.08 + random() * random() * 0.3);
      glow.pushStrip(start, end, frame.up, 0.06, 0.5 + random() * 0.8, random() * 30, Math.floor(random() * 97));
    }
  }
  for (const block of BLOCKS) {
    const depth = PROW_DEPTH + spreadDepth(block.behind);
    const middle = pointInView(THREE, block.at[0], block.at[1], depth);
    const frame = frameAlong(THREE, new THREE.Vector3(Math.cos(block.lean), Math.sin(block.lean), 0.12), block.roll);
    addArm(THREE, writer, context, middle, frame, (block.size[0] * depth) / VIEW_FOCAL, (block.size[1] * depth) / VIEW_FOCAL, { smallest, stoneShare, shade: block.shade });
  }
}

// Smooth noise over a plane, for the ragged edge of the milk's stain.
const STAIN_NOISE_GLSL = [
  "float stainHash(vec2 cell) {",
  "  return fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453);",
  "}",
  "float stainNoise(vec2 point) {",
  "  vec2 cell = floor(point);",
  "  vec2 blend = fract(point);",
  "  blend = blend * blend * (3.0 - 2.0 * blend);",
  "  float bottom = mix(stainHash(cell), stainHash(cell + vec2(1.0, 0.0)), blend.x);",
  "  float top = mix(stainHash(cell + vec2(0.0, 1.0)), stainHash(cell + vec2(1.0, 1.0)), blend.x);",
  "  return mix(bottom, top, blend.y);",
  "}",
].join("\n");

// Large uneven dirt for metal people walk past, laid by its place in the world
// so it never repeats: dark stains metres wide, edges and patches worn pale,
// and dried splashes of milk, most of them near the floor's lip.
function grimeGlsl(grime) {
  return [
    "vec2 grimePlace = stainPoint.xz + vec2(stainPoint.y * 0.35, stainPoint.y * 0.25);",
    "float grimeFine = stainNoise(grimePlace * 11.0);",
    "float grimeLarge = stainNoise(grimePlace * 0.42 + 3.7) * 0.5 + stainNoise(grimePlace * 1.3 + 9.1) * 0.3 + grimeFine * 0.2;",
    "float grimeDirt = smoothstep(0.42, 0.68, grimeLarge);",
    "float grimeWorn = smoothstep(0.46, 0.82, stainNoise(grimePlace * 0.7 + 31.0) * 0.45 + stainNoise(grimePlace * 4.3 + 5.0) * 0.3 + stainNoise(grimePlace * 37.0) * 0.25);",
    "float grimeLip = exp(-abs(stainPoint.z - (" + FLOOR_EDGE.toFixed(1) + ")) * 1.6) * 0.16;",
    "float grimeSplash = smoothstep(0.7, 0.86, stainNoise(grimePlace * 1.4 + 57.0) * 0.36 + stainNoise(grimePlace * 7.0 + 13.0) * 0.4 + stainNoise(grimePlace * 19.0) * 0.24 + grimeLip);",
    "diffuseColor.rgb *= 1.0 - grimeDirt * " + (0.36 * grime).toFixed(2) + ";",
    "diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.4, 0.29, 0.19), grimeWorn * " + (0.2 * grime).toFixed(2) + ");",
    "diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.5, 0.5, 0.42), grimeSplash * " + (0.2 * grime).toFixed(2) + ");",
  ].join("\n");
}

// The bronze the whole structure is made of, veiled by the cavern's haze.
// `stain` is about how far up (metres) the lake has whitened it. `options`:
// { uplight (how much of the lake's glow reaches it, 0 to 1), low (how much of
// the thick haze over the lake it takes), seams (what glows on it: a texture as
// paintFaceSeams paints it), grime (0 to 1: how thick large stains, worn
// patches and dried splashes of milk lie on it), foot (how high it stands
// above the lake, when it is not in the lake itself) }.
function bronzeMaterial(THREE, cavern, colour, cap, stain, options) {
  const material = new THREE.MeshStandardMaterial({ map: cavern.panelMap, color: colour, vertexColors: true, roughness: 0.62, metalness: 0.1 });
  const hasSeams = options.seams !== undefined;
  if (hasSeams) {
    material.emissiveMap = options.seams;
    material.emissive.set("#ffffff");
    // Leaving the pond frees a material's `map` with it, but not this one.
    material.addEventListener("dispose", function freeSeams() {
      options.seams.dispose();
    });
  }
  let grime = 0;
  if (options.grime !== undefined) {
    grime = options.grime;
  }
  let footHeight = WATER_LEVEL;
  let stainBreaks = "";
  if (options.foot !== undefined) {
    // Out of the lake it is only splashed: broken patches, not a whole line.
    stainBreaks = "stained *= 0.6 * smoothstep(0.42, 0.75, stainNoise(stainPoint.xz * 2.7) * 0.6 + stainNoise(stainPoint.xz * 9.0) * 0.4);";
    footHeight = WATER_LEVEL + options.foot;
  }
  let grimeLines = "";
  let roughLines = "";
  if (grime > 0) {
    grimeLines = grimeGlsl(grime);
    roughLines = "\nroughnessFactor = clamp(roughnessFactor + grimeDirt * 0.3 - grimeWorn * 0.16 - grimeSplash * 0.2, 0.3, 1.0);";
  }
  // Dried milk: a pale, ragged stain where anything stands in the lake. And
  // the lake's own glow, which lights the lowest metres from below.
  material.onBeforeCompile = function addStain(shader) {
    shader.uniforms.seamPower = cavern.seamPower;
    shader.uniforms.arcFlash = cavern.flash;
    shader.vertexShader = "varying vec3 stainPoint;\n" + shader.vertexShader.replace(
      "#include <fog_vertex>",
      "#include <fog_vertex>\nstainPoint = (modelMatrix * vec4(transformed, 1.0)).xyz;",
    );
    let glowLines = "#include <emissivemap_fragment>";
    if (hasSeams) {
      glowLines = "vec3 seamLight = texture2D(emissiveMap, vEmissiveMapUv).rgb;\ntotalEmissiveRadiance = vec3(0.92, 1.0, 0.93) * dot(seamLight * seamLight, seamPower);";
    }
    shader.fragmentShader = "varying vec3 stainPoint;\nuniform vec3 seamPower;\nuniform float arcFlash;\nvec3 stainUplight;\n" + STAIN_NOISE_GLSL + "\n" + shader.fragmentShader.replace(
      "#include <color_fragment>",
      [
        "float stainHeight = stainPoint.y - (" + footHeight.toFixed(2) + ");",
        "vec2 stainPlace = vec2(stainPoint.x - stainPoint.z * 0.8, stainPoint.y * 0.5);",
        "float stainRagged = stainNoise(stainPlace * 0.7) * 0.55 + stainNoise(stainPlace * 2.3) * 0.33 + stainNoise(stainPlace * 7.0) * 0.12;",
        "float stainEdge = " + Math.min(0.04, stain * 0.3).toFixed(3) + " + stainRagged * stainRagged * " + (stain * 2.6).toFixed(2) + ";",
        "#include <color_fragment>",
        grimeLines,
        "stainUplight = diffuseColor.rgb * vec3(0.85, 0.8, 0.5) * exp(-max(stainHeight, 0.0) / " + (stain * 1.6).toFixed(2) + ");",
        "float stained = 0.85 * (1.0 - smoothstep(stainEdge * 0.35, stainEdge, stainHeight));",
        stainBreaks,
        "diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.7, 0.53), stained);",
        "stainUplight *= " + options.uplight.toFixed(2) + ";",
        "stainUplight += vec3(0.4, 0.44, 0.33) * stained;",
        // An arc lights whatever is near it, for as long as it lasts.
        "stainUplight += diffuseColor.rgb * vec3(1.1, 1.9, 2.1) * arcFlash * exp(-distance(stainPoint, vec3(0.0, 13.0, " + (11 - PROW_DEPTH).toFixed(1) + ")) / 13.0);",
      ].join("\n"),
    ).replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>" + roughLines).replace("#include <emissivemap_fragment>", glowLines + "\ntotalEmissiveRadiance += stainUplight * 0.55;");
  };
  material.customProgramCacheKey = function cacheKey() {
    return "fishing-bronze-" + stain.toFixed(2) + "-" + options.uplight.toFixed(2) + "-" + hasSeams + "-" + grime.toFixed(2) + "-" + footHeight.toFixed(2);
  };
  return addCavernHaze(cavern, material, cap, options.low);
}

// The great pipe that comes steeply out of the right of the crown, runs nearly
// straight down and only bends near its foot, with a faint ring at each joint.
function addPipe(THREE, context, material) {
  const { group, quality } = context;
  const segments = countFor(quality, 90, 48, 24);
  const points = [[786, 218, 12], [799, 250, 6], [813, 282, 0], [829, 314, -2], [840, 340, -2], [844, 364, -2], [838, 387, -2], [828, 408, -2]].map(function placePoint(point) {
    return pointInView(THREE, point[0], point[1], PROW_DEPTH + point[2]);
  });
  const around = countFor(quality, 14, 10, 7);
  const geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), segments, 0.66, around, false);
  const count = geometry.getAttribute("position").count;
  const colours = new Float32Array(count * 3);
  for (let index = 0; index < count; index += 1) {
    const ring = Math.floor(index / (around + 1));
    const down = ring / segments;
    let light = 0.09 + down * 0.13;
    if (ring % Math.round(segments / 11) === 0) {
      light = light * 0.45;
    }
    colours[index * 3] = light;
    colours[index * 3 + 1] = light * 0.62;
    colours[index * 3 + 2] = light * 0.36;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  group.add(new THREE.Mesh(geometry, material));
}

// Builds the whole Vex structure: prow, crown, pipe and small lights.
function addStructure(THREE, context, cavern) {
  const { group, random } = context;
  const writer = makeBoxWriter(THREE, random);
  const glow = makeGlowWriter(THREE);
  addProw(THREE, context, cavern);
  addCrown(THREE, context, writer, glow);
  const bronze = bronzeMaterial(THREE, cavern, "#c99b70", null, 1.5, { uplight: 0.5, low: 0.35 });
  group.add(new THREE.Mesh(writer.finish(), bronze));
  addPipe(THREE, context, bronze);
  group.add(new THREE.Mesh(glow.finish(), addCavernHaze(cavern, makeGlowMaterial(THREE, cavern), 0.3, 0)));
}

/* ------------------------------------------------------------------ */
/* The cavern                                                           */
/* ------------------------------------------------------------------ */

// A sheet of points `columns` by `rows` as a geometry. `place(across, up,
// target)` puts the point for two shares (0 to 1) into `target`; the
// texture repeats `repeatAcross` by `repeatUp` times over it.
function sheetGeometry(THREE, columns, rows, repeatAcross, repeatUp, place) {
  const positions = new Float32Array((columns + 1) * (rows + 1) * 3);
  const uvs = new Float32Array((columns + 1) * (rows + 1) * 2);
  const indices = [];
  const target = new THREE.Vector3();
  let point = 0;
  for (let row = 0; row <= rows; row += 1) {
    for (let column = 0; column <= columns; column += 1) {
      place(column / columns, row / rows, target);
      positions[point * 3] = target.x;
      positions[point * 3 + 1] = target.y;
      positions[point * 3 + 2] = target.z;
      uvs[point * 2] = (column / columns) * repeatAcross;
      uvs[point * 2 + 1] = (row / rows) * repeatUp;
      if (column < columns && row < rows) {
        const above = point + columns + 1;
        indices.push(point, point + 1, above + 1, point, above + 1, above);
      }
      point = point + 1;
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// How far a fold of the rock stands out (0 to 1): broad ridges that lean
// over as they climb, with smaller ones on them.
function foldAt(along, up, seed) {
  const swept = along + up * 0.9 + (fractalNoise(along * 0.7, up * 1.3, seed + 4, 2) - 0.5) * 1.6;
  const broad = 1 - Math.abs(fractalNoise(swept * 1.1, up * 0.7, seed, 3) * 2 - 1);
  const small = 1 - Math.abs(fractalNoise(swept * 4.2, up * 1.7, seed + 9, 2) * 2 - 1);
  return broad * 0.75 + small * 0.25;
}

// The cavern: one sheet of wavy folded rock that curls over into the roof. It
// stands far off ahead and closer to each side, so the haze lets go of it
// little by little and no edge shows.
function addCavern(THREE, context, cavern) {
  const { group, settings, quality } = context;
  const folds = tilingTexture(THREE, canvasFor("folds", 512, 512, paintFolds));
  const material = addCavernHaze(cavern, new THREE.MeshLambertMaterial({ map: folds, color: "#573a2b", side: THREE.DoubleSide }), 0.93, 0.8);
  const columns = countFor(quality, 170, 100, 60);
  const rows = countFor(quality, 60, 36, 24);
  const geometry = sheetGeometry(THREE, columns, rows, 6, 2.2, function place(across, up, target) {
    const angle = (across - 0.5) * 3.7;
    const climb = up * 1.45;
    const fold = foldAt(across * 13, up * 3, settings.seed + 20);
    const reach = Math.pow(Math.cos(climb), 0.45) * (1 - fold * 0.13);
    target.set(Math.sin(angle) * 58 * reach, -4 + Math.sin(climb) * 84 * (1 - fold * 0.08), -30 - Math.cos(angle) * 150 * reach);
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = -6;
  group.add(mesh);
}

// Low dark shoals of rock lying in the milk near the prow and the pillars, and
// the block of pale ice, with a smaller piece beside it, by the left pillar, lit from below by the lake.
function addShoals(THREE, context, cavern) {
  const { group, random, settings, quality } = context;
  const isLow = quality === "low";
  const shoalStone = makeStoneMaterial(THREE, { map: context.textures.rock, mossMap: context.textures.moss, mossAmount: 0, mossStart: 1, scale: 0.16, strata: 0.2, wetBand: 1, colour: "#5e5440", roughness: 0.85, isLow }, context.wetness);
  addCavernHaze(cavern, shoalStone.material, 0.5, 0.2);
  const shoals = [];
  for (const spot of [[-30, -52, 5.2, 0.8], [16.6, -40, 2.6, 0.62], [21.5, -36, 3.6, 0.7], [31, -47, 6, 0.95]]) {
    shoals.push({ x: spot[0], y: WATER_LEVEL - 0.08, z: spot[1], sx: spot[2], sy: spot[3], sz: spot[2] * (0.4 + random() * 0.3), rotation: (random() - 0.5) * 0.8 });
  }
  placeMany(THREE, group, makeMesaGeometry(THREE, settings.seed + 21, countFor(quality, 4, 3, 2)), shoalStone.material, shoals);
  const iceStone = makeStoneMaterial(THREE, { map: context.textures.rock, mossMap: context.textures.moss, mossAmount: 0, mossStart: 1, scale: 0.1, strata: 0.1, wetBand: 0, colour: "#e4f0e0", roughness: 0.6, isLow }, context.wetness);
  iceStone.material.emissive.set("#5d7462");
  addCavernHaze(cavern, iceStone.material, 0.6, 0.3);
  const ice = [];
  for (const spot of [[-21.8, 1.15, 3.4, 0.4], [-20.9, 0.7, 1.5, 2.1]]) {
    ice.push({ x: spot[0], y: WATER_LEVEL - 0.3, z: -50, sx: spot[1], sy: spot[2], sz: spot[1], rotation: spot[3] });
  }
  placeMany(THREE, group, makeRockGeometry(THREE, settings.seed + 33, countFor(quality, 5, 4, 3), 0.9), iceStone.material, ice);
}

// The milk's skin: two sheets of creamy ripples that drift over one another
// just above the lake, fading out with distance.
function addMilkSkin(THREE, context, cavern) {
  const { group, quality } = context;
  const canvas = canvasFor("curls", 384, 384, paintCurls);
  const sheets = [{ metres: 2.5, height: 0.035, far: -44, strength: 0.72, drift: [0.012, 0.02] }, { metres: 1.5, height: 0.045, far: -26, strength: 0.42, drift: [-0.02, 0.012] }];
  cavern.skins = [];
  for (const sheet of sheets) {
    const near = FLOOR_EDGE + 1;
    const long = near - sheet.far;
    const wide = 110;
    const geometry = new THREE.PlaneGeometry(wide, long, 1, 16);
    const positions = geometry.getAttribute("position");
    const uvs = geometry.getAttribute("uv");
    const colours = new Float32Array(positions.count * 4);
    for (let index = 0; index < positions.count; index += 1) {
      const out = (long / 2 + positions.getY(index)) / long;
      colours[index * 4] = 1;
      colours[index * 4 + 1] = 1;
      colours[index * 4 + 2] = 1;
      colours[index * 4 + 3] = 1 - smoothStep(0.08, 0.9, out);
      uvs.setXY(index, positions.getX(index) / (sheet.metres * 1.5), positions.getY(index) / sheet.metres);
    }
    geometry.setAttribute("color", new THREE.BufferAttribute(colours, 4));
    const map = tilingTexture(THREE, canvas);
    map.anisotropy = countFor(quality, 8, 4, 2);
    const material = new THREE.MeshBasicMaterial({ map, vertexColors: true, transparent: true, opacity: sheet.strength, depthWrite: false, fog: false });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(0, WATER_LEVEL + sheet.height, (near + sheet.far) / 2);
    mesh.renderOrder = 1;
    group.add(mesh);
    cavern.skins.push({ map, drift: sheet.drift });
  }
}

/* ------------------------------------------------------------------ */
/* Lights, falling milk and mist                                        */
/* ------------------------------------------------------------------ */

// Upright squares facing the player, joined into one geometry. Each is
// { point, width, height, colour [red, green, blue], alpha, uv [left,
// bottom, right, top] }.
function facingQuads(THREE, quads) {
  const positions = [];
  const colours = [];
  const uvs = [];
  const indices = [];
  for (const quad of quads) {
    const first = positions.length / 3;
    for (const corner of [[-1, -1, 0, 1], [1, -1, 2, 1], [1, 1, 2, 3], [-1, 1, 0, 3]]) {
      positions.push(quad.point.x + (corner[0] * quad.width) / 2, quad.point.y + (corner[1] * quad.height) / 2, quad.point.z);
      colours.push(quad.colour[0], quad.colour[1], quad.colour[2], quad.alpha);
      uvs.push(quad.uv[corner[2]], quad.uv[corner[3]]);
    }
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 4));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
}

const WHOLE_TEXTURE = [0, 0, 1, 1];

// The bright white-cyan lights on the arms (in the player's view: across,
// down, size in metres, how bright, how much further out than the prow's
// middle), and the one big lamp low on the left that lights the haze round it.
function addLamps(THREE, context, cavern) {
  const { group } = context;
  const texture = new THREE.CanvasTexture(canvasFor("flare", 128, 128, paintFlare));
  texture.colorSpace = THREE.SRGBColorSpace;
  const lamps = [
    [200, 236, 2.4, 0.8, 6], [508, 254, 5.2, 1.5, -9], [578, 150, 2.4, 0.8, -1], [402, 262, 1.3, 0.6, 0], [686, 142, 1.8, 0.6, -6],
    [740, 240, 3.0, 1.1, -3], [818, 190, 2.2, 0.8, 1], [872, 164, 2.6, 0.9, 2], [877, 182, 1.8, 0.8, 2],
  ];
  const quads = [];
  for (const lamp of lamps) {
    const bright = lamp[3];
    quads.push({ point: pointInView(THREE, lamp[0], lamp[1], PROW_DEPTH + lamp[4]), width: lamp[2], height: lamp[2] * 1.25, colour: [bright, bright, bright], alpha: 1, uv: WHOLE_TEXTURE });
  }
  const material = new THREE.MeshBasicMaterial({ map: texture, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const mesh = new THREE.Mesh(facingQuads(THREE, quads), material);
  mesh.renderOrder = 3;
  group.add(mesh);
  cavern.lampMaterial = material;
}

// What hangs from the arms into the lake: the curtains of circuit threads, on
// pictures of their own, and a few faint streams of milk.
function addCurtains(THREE, context, cavern) {
  const { group, random } = context;
  const texture = tilingTexture(THREE, canvasFor("curtain", 256, 256, paintCurtain));
  const quads = [];
  // Streams: [across, top, foot, width in metres, bright, behind].
  for (const stream of [[330, 338, 392, 0.8, 0.22, 8], [436, 262, 394, 3.6, 0.12, 4], [900, 296, 394, 3.6, 0.1, 8], [1000, 340, 390, 0.9, 0.2, 12]]) {
    const depth = PROW_DEPTH + stream[5];
    const top = pointInView(THREE, stream[0], stream[1], depth);
    const foot = pointInView(THREE, stream[0], stream[2], depth);
    const height = top.y - foot.y;
    const start = random();
    quads.push({ point: top.add(foot).multiplyScalar(0.5), width: stream[3], height, colour: [stream[4], stream[4], stream[4]], alpha: 1, uv: [0, start, 1, start + height / 14] });
  }
  const material = new THREE.MeshBasicMaterial({ map: texture, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const mesh = new THREE.Mesh(facingQuads(THREE, quads), material);
  mesh.renderOrder = 2;
  group.add(mesh);
  cavern.fallMaterial = material;
  cavern.fallTexture = texture;
  const threads = [];
  for (const curtain of THREAD_CURTAINS) {
    const top = pointInView(THREE, curtain.view[0], curtain.view[1], curtain.depth);
    const foot = pointInView(THREE, curtain.view[2], curtain.view[3], curtain.depth);
    threads.push({ point: new THREE.Vector3().addVectors(top, foot).multiplyScalar(0.5), width: foot.x - top.x, height: top.y - foot.y, colour: [1, 1, 1], alpha: 1, uv: [curtain.left, 0, curtain.right, 1] });
  }
  const threadTexture = new THREE.CanvasTexture(canvasFor("threads", 1024, 512, paintThreads));
  threadTexture.colorSpace = THREE.SRGBColorSpace;
  const threadMaterial = new THREE.MeshBasicMaterial({ map: threadTexture, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const threadMesh = new THREE.Mesh(facingQuads(THREE, threads), threadMaterial);
  threadMesh.renderOrder = 2;
  group.add(threadMesh);
  cavern.threadMaterial = threadMaterial;
}

// The ragged spray along the foot of the prow's two faces.
function addSpray(THREE, group, cavern) {
  const positions = [];
  const foot = WATER_LEVEL - 0.05;
  const middle = [0, -PROW_DEPTH + 12.9];
  for (const side of [-1, 1]) {
    const end = [side * 16.6, -PROW_DEPTH - 3.6];
    let ends = [end, middle];
    if (side > 0) {
      ends = [middle, end];
    }
    positions.push(ends[0][0], foot, ends[0][1], ends[1][0], foot, ends[1][1], ends[1][0], foot + 1.9, ends[1][1], ends[0][0], foot + 1.9, ends[0][1]);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array([0, 0, 0.5, 0, 0.5, 1, 0, 1, 0.5, 0, 1, 0, 1, 1, 0.5, 1]), 2));
  geometry.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  const texture = new THREE.CanvasTexture(canvasFor("spray", 1024, 64, paintSpray));
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, fog: false });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = 2;
  group.add(mesh);
  cavern.sprayMaterial = material;
}

// Soft light and vapour: the pale green glow in the haze behind the left
// arms, and the milk's breath curling round the prow's foot.
function addVapour(THREE, context, cavern) {
  const { group, kit } = context;
  const quads = [];
  const green = [0.62, 0.8, 0.58];
  quads.push({ point: new THREE.Vector3(-30, 3, -104), width: 84, height: 44, colour: green, alpha: 0.7, uv: WHOLE_TEXTURE });
  // The big lamp's light falling through the haze.
  quads.push({ point: pointInView(THREE, 494, 292, PROW_DEPTH - 8.5), width: 6.5, height: 9, colour: [0.42, 0.72, 0.6], alpha: 0.4, uv: WHOLE_TEXTURE });
  quads.push({ point: pointInView(THREE, 508, 256, PROW_DEPTH - 9), width: 5, height: 5, colour: [0.4, 0.8, 0.7], alpha: 0.4, uv: WHOLE_TEXTURE });
  const material = new THREE.MeshBasicMaterial({ map: kit.puff(12), vertexColors: true, transparent: true, depthWrite: false, fog: false });
  const mesh = new THREE.Mesh(facingQuads(THREE, quads), material);
  mesh.renderOrder = 1;
  group.add(mesh);
  cavern.vapourMaterial = material;
  addSpray(THREE, group, cavern);
  context.extras.mist = addMist(THREE, context, [
    { colour: "#dcebcf", opacity: 0.12, height: 0.35, nearZ: -20, farZ: -84, width: 150, speed: 0.8 },
    { colour: "#c2d4b0", opacity: 0.08, height: 3.2, nearZ: -40, farZ: -130, width: 220, speed: 1.3 },
  ]);
}

/* ------------------------------------------------------------------ */
/* Electricity                                                          */
/* ------------------------------------------------------------------ */

// The arcs, end to end in the player's view, with how far they
// sag or bow. The first three are strikes; the rest small crackles.
const ARCS = [
  { from: [372, 30], to: [800, 50], bow: 60, width: 0.5 },
  { from: [180, 216], to: [642, 80], bow: -60, width: 0.5 },
  { from: [642, 80], to: [1060, 134], bow: 70, width: 0.5 },
  { from: [508, 254], to: [420, 380], bow: 20, width: 0.2 },
  { from: [740, 240], to: [872, 164], bow: 30, width: 0.2 },
  { from: [578, 150], to: [640, 210], bow: -20, width: 0.2 },
  { from: [986, 330], to: [905, 385], bow: 16, width: 0.2 },
];
const STRIKE_COUNT = 3;

// The same arcs as places in the world, all just in front of the structure
// (addSparks in scene-sparks.js draws them).
function arcPlaces(THREE) {
  const depth = PROW_DEPTH - 11;
  return ARCS.map(function placeArc(arc) {
    return {
      start: pointInView(THREE, arc.from[0], arc.from[1], depth),
      middle: pointInView(THREE, (arc.from[0] + arc.to[0]) / 2, (arc.from[1] + arc.to[1]) / 2 + arc.bow, depth),
      end: pointInView(THREE, arc.to[0], arc.to[1], depth),
      width: arc.width,
    };
  });
}

/* ------------------------------------------------------------------ */
/* The floor and what stands round it                                   */
/* ------------------------------------------------------------------ */

const UPRIGHT = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

// An upright frame turned `turn` radians about its middle.
function uprightFrame(THREE, turn) {
  const axes = UPRIGHT.map(function turnAxis(axis) {
    return new THREE.Vector3(axis[0], axis[1], axis[2]).applyAxisAngle(new THREE.Vector3(0, 1, 0), turn);
  });
  return { right: axes[0], up: axes[1], out: axes[2] };
}

// The cavern's shared look with another texture in place of the panelling.
function withMap(cavern, map) {
  return { panelMap: map, hazeAmber: cavern.hazeAmber, hazeDark: cavern.hazeDark, hazeRight: cavern.hazeRight, hazeFlash: cavern.hazeFlash, flash: cavern.flash, structureCap: cavern.structureCap, seamPower: cavern.seamPower };
}

// A lone pillar standing in the milk: a few stones, one on another, hardly
// askew, their upright corners cut off so it reads as round-cornered.
// `pillar`: [x, z, across, tall, turn, stones].
function addPillar(THREE, writer, random, pillar) {
  let bottom = WATER_LEVEL - 0.5;
  for (let stone = 0; stone < pillar[5]; stone += 1) {
    const tall = (pillar[3] / pillar[5]) * (0.8 + random() * 0.4);
    const wide = pillar[2] * (0.94 + random() * 0.1);
    const middle = new THREE.Vector3(pillar[0] + stone * 0.06, bottom + tall / 2, pillar[1]);
    const shade = 0.85 + random() * 0.3;
    // The same stone turned three ways leaves twelve narrow corners.
    for (const turn of [0, Math.PI / 6, Math.PI / 3]) {
      const frame = uprightFrame(THREE, pillar[4] + turn);
      writer.pushBox(middle, frame, [wide * 0.86, tall + 0.1 - turn * 0.03, wide * 0.86], 7, scaledTint([0.6, 0.43, 0.28], shade), false);
    }
    // A few plates that stand off it.
    for (let plate = 0; plate < 2; plate += 1) {
      const frame = uprightFrame(THREE, pillar[4] + (plate - 1) * 0.52);
      const size = [wide * (0.16 + random() * 0.2), tall * (0.25 + random() * 0.4), 0.16];
      const centre = new THREE.Vector3().copy(middle).addScaledVector(frame.out, wide * 0.44).addScaledVector(frame.up, (random() - 0.5) * tall * 0.5);
      writer.pushBox(centre, frame, size, 7, scaledTint([0.62, 0.45, 0.3], shade), false);
    }
    bottom = bottom + tall;
  }
}

// A smooth base whose sides sweep out into a curved foot, `size` [across,
// tall, thick] at its top. Its foot reaches `flare` metres further.
function addCurvedBase(THREE, writer, middle, frame, size, flare, tint) {
  const rows = 12;
  const sides = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  for (let row = 0; row < rows; row += 1) {
    const heights = [];
    for (const share of [row / rows, (row + 1) / rows]) {
      // A quarter circle at the foot, straight above it.
      const rise = Math.min(1, share / 0.8);
      const reach = flare * (1 - Math.sqrt(Math.max(0, 1 - (1 - rise) * (1 - rise))));
      heights.push({ tall: share * size[1], reach, facing: Math.pow(1 - rise, 1.3) });
    }
    for (const side of sides) {
      const outward = new THREE.Vector3().addScaledVector(frame.right, side[0]).addScaledVector(frame.out, side[1]);
      const along = new THREE.Vector3().crossVectors(frame.up, outward);
      const halfDeep = (Math.abs(side[0]) * size[0] + Math.abs(side[1]) * size[2]) / 2;
      const halfWide = (Math.abs(side[1]) * size[0] + Math.abs(side[0]) * size[2]) / 2;
      const corners = [];
      const normals = [];
      const uvs = [];
      const tints = [];
      for (const corner of [[0, -1], [0, 1], [1, 1], [1, -1]]) {
        const level = heights[corner[0]];
        corners.push(new THREE.Vector3().copy(middle).addScaledVector(frame.up, level.tall).addScaledVector(outward, halfDeep + level.reach).addScaledVector(along, corner[1] * (halfWide + level.reach)));
        normals.push(new THREE.Vector3().copy(outward).multiplyScalar(1 - level.facing * 0.8).addScaledVector(frame.up, level.facing).normalize());
        uvs.push([(corner[1] * (halfWide + level.reach)) / 6 + side[1] * 0.3, level.tall / 6]);
        tints.push(scaledTint(tint, 0.85 + level.facing * 0.25));
      }
      writer.pushQuad(corners, normals, uvs, tints);
    }
  }
  const top = new THREE.Vector3().copy(middle).addScaledVector(frame.up, size[1] - 0.05);
  writer.pushBox(top, frame, [size[0] + 0.05, 0.12, size[2] + 0.05], 9, scaledTint(tint, 0.95), false);
}

// A solid block with every edge cut off at an angle, `size` [across, tall,
// thick] round `middle`. Each corner is cut back by its own amount, up to
// `cut` metres, and now and then one is broken off three times as deep. The
// cut edges are worn pale; the foot is dark with the dirt in the joint.
function pushWornBlock(THREE, writer, random, middle, frame, size, cut, shade) {
  const axes = [frame.right, frame.up, frame.out];
  const cuts = [];
  for (let corner = 0; corner < 8; corner += 1) {
    let depth = cut * (0.5 + random() * 0.5);
    if (random() < 0.22) {
      depth = cut * (2 + random() * 1.4);
    }
    cuts.push(Math.min(depth, size[0] * 0.3, size[1] * 0.3, size[2] * 0.3));
  }
  const shift = [random(), random()];
  // A corner is three signs. The point on the face across `axis` beside it.
  const pointAt = function pointAt(signs, axis) {
    const depth = cuts[(signs[0] + 1) / 2 + (signs[1] + 1) + (signs[2] + 1) * 2];
    const point = new THREE.Vector3().copy(middle);
    for (let way = 0; way < 3; way += 1) {
      let reach = size[way] / 2;
      if (way !== axis) {
        reach = reach - depth;
      }
      point.addScaledVector(axes[way], signs[way] * reach);
    }
    return point;
  };
  // Adds a piece facing `outward`, its corners given as [signs, axis], turned
  // so it can be seen from outside.
  const pushPiece = function pushPiece(places, outward, light) {
    let points = places.map(function placePoint(place) {
      return { point: pointAt(place[0], place[1]), isLow: place[0][1] < 0 };
    });
    const first = new THREE.Vector3().subVectors(points[1].point, points[0].point);
    const second = new THREE.Vector3().subVectors(points[2].point, points[0].point);
    if (first.cross(second).dot(outward) < 0) {
      points = points.reverse();
    }
    const normal = outward.clone().normalize();
    writer.pushQuad(points.map(function pointOf(item) {
      return item.point;
    }), [normal, normal, normal, normal], points.map(function placeOf(item) {
      const from = new THREE.Vector3().subVectors(item.point, middle);
      return [(from.dot(frame.right) + from.dot(frame.out)) / 5.5 + shift[0], (from.dot(frame.up) - from.dot(frame.out) * Math.abs(normal.y)) / 5.5 + shift[1]];
    }), points.map(function tintOfPoint(item) {
      let dirt = 1;
      if (item.isLow) {
        dirt = 0.5;
      }
      return scaledTint(shade, light * dirt);
    }));
  };
  for (let axis = 0; axis < 3; axis += 1) {
    const nextAxis = (axis + 1) % 3;
    const lastAxis = (axis + 2) % 3;
    for (const sign of [-1, 1]) {
      // The face.
      pushPiece([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(function placeCorner(pair) {
        const signs = [];
        signs[axis] = sign;
        signs[nextAxis] = pair[0];
        signs[lastAxis] = pair[1];
        return [signs, axis];
      }), axes[axis].clone().multiplyScalar(sign), 1);
      // The cut edges between this face and the next one round.
      for (const nextSign of [-1, 1]) {
        const start = [];
        start[axis] = sign;
        start[nextAxis] = nextSign;
        start[lastAxis] = -1;
        const end = start.slice();
        end[lastAxis] = 1;
        const outward = axes[axis].clone().multiplyScalar(sign).addScaledVector(axes[nextAxis], nextSign);
        pushPiece([[start, axis], [end, axis], [end, nextAxis], [start, nextAxis]], outward, 1.45);
      }
    }
  }
  // What is left at each corner.
  for (let corner = 0; corner < 8; corner += 1) {
    const signs = [(corner % 2) * 2 - 1, (Math.floor(corner / 2) % 2) * 2 - 1, Math.floor(corner / 4) * 2 - 1];
    const outward = new THREE.Vector3().addScaledVector(axes[0], signs[0]).addScaledVector(axes[1], signs[1]).addScaledVector(axes[2], signs[2]);
    pushPiece([[signs, 0], [signs, 1], [signs, 2], [signs, 2]], outward, 1.25);
  }
}

// The two groups of dark brown Vex blocks on the player's floor, one to each side
// and no two alike. `blocks`: a few large ones each, as [middle (a share of
// the group's width), how wide (a share), how tall, how far out from the
// group's middle (metres), how thick (metres)].
const BLOCK_GROUPS = [
  {
    at: [-8.5, -7.4], across: 4.6, deep: 2.3, base: 0.85, turn: 0.1, lights: 8, light: 1.15,
    blocks: [[0.27, 0.52, 1.72, 0, 2.2], [0.72, 0.36, 1.22, -0.05, 2.1], [0.945, 0.09, 0.74, 0.1, 1.5], [0.66, 0.2, 1.66, -0.5, 0.9]],
  },
  {
    at: [9.5, -8.2], across: 5.0, deep: 2.4, base: 0.78, turn: -0.12, lights: 7, light: 0.95,
    blocks: [[0.13, 0.22, 0.86, 0.1, 1.9], [0.47, 0.44, 1.4, 0, 2.2], [0.85, 0.3, 1.1, -0.05, 2.1], [0.2, 0.14, 1.24, -0.6, 0.8]],
  },
];

// The two pillars out in the lake, whitened a long way up by the milk.
function addPillars(THREE, context, cavern) {
  const { group, random } = context;
  const writer = makeBoxWriter(THREE, random);
  addPillar(THREE, writer, random, [-26.5, -50, 2.3, 7.2, 0.4, 3]);
  addPillar(THREE, writer, random, [23.4, -46, 3.2, 5.4, -0.3, 2]);
  group.add(new THREE.Mesh(writer.finish(), bronzeMaterial(THREE, cavern, "#c99b70", null, 2.1, { uplight: 0.8, low: 0.4 })));
}

// The dark brown blocks: a smooth jointed base that sweeps out into the floor,
// a few heavy carved blocks with dark joints between them, a notched top and
// small cyan lights.
function addSideBlocks(THREE, context, cavern) {
  const { group, random } = context;
  const writer = makeBoxWriter(THREE, random);
  const baseWriter = makeBoxWriter(THREE, random);
  const glow = makeGlowWriter(THREE);
  const brown = [0.66, 0.5, 0.33];
  for (const stand of BLOCK_GROUPS) {
    const frame = uprightFrame(THREE, stand.turn);
    const foot = new THREE.Vector3(stand.at[0], 0, stand.at[1]);
    addCurvedBase(THREE, baseWriter, foot, frame, [stand.across, stand.base, stand.deep], 0.5, brown);

    // A place on the group: a share across it, metres above its base and out from its middle.
    const placeOn = function placeOn(share, tall, out) {
      return new THREE.Vector3().copy(foot).addScaledVector(frame.right, (share - 0.5) * stand.across).addScaledVector(frame.up, stand.base + tall).addScaledVector(frame.out, out);
    };

    for (const block of stand.blocks) {
      const wide = block[1] * stand.across - 0.06;
      const shade = scaledTint(brown, stand.light * (1.35 + random() * 0.35));
      pushWornBlock(THREE, writer, random, placeOn(block[0], block[2] / 2, block[3]), frame, [wide, block[2], block[4]], 0.05, shade);
      // Two or three broad plates stand a little off the front, and one off
      // each side.
      let along = -wide / 2 + 0.1;
      while (along < wide / 2 - 0.35) {
        const plateWide = Math.min(wide / 2 - 0.08 - along, 0.5 + random() * 0.7);
        const plateTall = block[2] * (0.45 + random() * 0.4);
        const middle = placeOn(block[0] + (along + plateWide / 2) / stand.across, block[2] * 0.5 + (random() - 0.5) * (block[2] - plateTall) * 0.8, block[3] + block[4] / 2);
        pushWornBlock(THREE, writer, random, middle, frame, [plateWide, plateTall, 0.12 + random() * 0.12], 0.025, scaledTint(shade, 0.9 + random() * 0.25));
        along = along + plateWide + 0.07 + random() * 0.2;
      }
      for (const sign of [-1, 1]) {
        const middle = placeOn(block[0] + (sign * wide) / 2 / stand.across, block[2] * (0.42 + random() * 0.16), block[3] + (random() - 0.5) * block[4] * 0.3);
        pushWornBlock(THREE, writer, random, middle, frame, [0.14, block[2] * (0.5 + random() * 0.25), block[4] * (0.4 + random() * 0.25)], 0.025, scaledTint(shade, 0.9 + random() * 0.2));
      }
      // A low step or two on top.
      const steps = 1 + Math.floor(wide / 1.1);
      for (let step = 0; step < steps; step += 1) {
        const size = [wide * (0.2 + random() * 0.22), 0.12 + random() * 0.2, block[4] * (0.3 + random() * 0.4)];
        const share = block[0] + ((step + 0.2 + random() * 0.6) / steps - 0.5) * (wide - size[0]) / stand.across;
        pushWornBlock(THREE, writer, random, placeOn(share, block[2] + size[1] * 0.4, block[3] + (random() - 0.5) * block[4] * 0.4), frame, size, 0.03, shade);
      }
    }
    // Small cyan lights, upright or lying, on the side toward the player.
    for (let light = 0; light < stand.lights; light += 1) {
      const start = placeOn(0.06 + random() * 0.88, 0.1 + random() * 0.75, stand.deep * 0.47 + 0.17);
      let end = new THREE.Vector3().copy(start).addScaledVector(frame.right, 0.04 + random() * 0.05);
      let sideways = frame.up;
      if (random() < 0.5) {
        end = new THREE.Vector3().copy(start).addScaledVector(frame.up, 0.04 + random() * 0.06);
        sideways = frame.right;
      }
      glow.pushStrip(start, end, sideways, 0.024, 0.75, 0, Math.floor(random() * 97));
    }
  }
  const mesh = new THREE.Mesh(writer.finish(), bronzeMaterial(THREE, cavern, "#c7cc96", 0.6, 0.05, { uplight: 0.3, low: 0.1, grime: 0.8 }));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  const baseMap = tilingTexture(THREE, canvasFor("bare-metal", 512, 512, paintBareMetal));
  const baseMaterial = bronzeMaterial(THREE, withMap(cavern, baseMap), "#c7cc96", 0.6, 0.018, { uplight: 0.3, low: 0.1, grime: 0.8, foot: 0.2 });
  baseMaterial.roughness = 0.68;
  const baseMesh = new THREE.Mesh(baseWriter.finish(), baseMaterial);
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;
  group.add(baseMesh);
  const glowMesh = new THREE.Mesh(glow.finish(), addCavernHaze(cavern, makeGlowMaterial(THREE, cavern), 0.3, 0));
  glowMesh.material.color.set("#7fe6dc");
  group.add(glowMesh);
}

// The outline of the floor over the milk, from left to right: it runs level in
// front of the player, turns a corner to each side and goes on out under the
// brown blocks. [x, z].
const FLOOR_OUTLINE = [[-17, -9.6], [-5.0, -9.6], [-5.0, FLOOR_EDGE], [5.7, FLOOR_EDGE], [5.7, -10.2], [17, -10.2]];

// Adds a flat slab with four corners [x, z] (far left, far right, near right,
// near left), its top at `top` and `drop` metres thick. Its texture lies at 5
// metres a tile, wherever it is.
function pushFloorSlab(THREE, writer, corners, top, drop, tint) {
  const up = new THREE.Vector3(0, 1, 0);
  const upper = corners.map(function placeCorner(corner) {
    return new THREE.Vector3(corner[0], top, corner[1]);
  });
  // Seen from above, near left first.
  const turn = [3, 2, 1, 0];
  writer.pushQuad(turn.map(function pointOf(index) {
    return upper[index];
  }), [up, up, up, up], turn.map(function placeOf(index) {
    return [corners[index][0] / 5, -corners[index][1] / 5];
  }), [tint, tint, tint, tint]);
  for (let side = 0; side < 4; side += 1) {
    const from = upper[side];
    const to = upper[(side + 1) % 4];
    const run = new THREE.Vector3().subVectors(to, from);
    const outward = new THREE.Vector3(run.z, 0, -run.x).normalize();
    const dark = scaledTint(tint, 0.45);
    const lowerFrom = new THREE.Vector3(from.x, top - drop, from.z);
    const lowerTo = new THREE.Vector3(to.x, top - drop, to.z);
    const long = run.length() / 5;
    writer.pushQuad([lowerTo, lowerFrom, from, to], [outward, outward, outward, outward], [[long, 0], [0, 0], [0, drop / 5], [long, drop / 5]], [dark, dark, tint, tint]);
  }
}

// Where the player stands: flat bronze-brown Vex plates with open slots between
// them and clusters of ribs that run toward the milk, ending in a stepped lip
// that turns a corner to each side. Returns its material, for the weather.
function addFloor(THREE, context, cavern) {
  const { group, random, quality } = context;
  const map = tilingTexture(THREE, canvasFor("floor", 1024, 1024, paintFloor));
  map.anisotropy = countFor(quality, 8, 4, 1);
  const material = bronzeMaterial(THREE, withMap(cavern, map), "#c3c592", 0.6, 0.02, { uplight: 0.6, low: 0.1, grime: 1 });
  material.roughness = 0.6;
  const writer = makeBoxWriter(THREE, random);
  const frame = uprightFrame(THREE, 0);
  const nearZ = 2.2;
  // The lower step of the lip, which also shows in the slots between the plates.
  // It goes on down well under the milk so the waves never uncover its foot.
  for (const step of [[0.12, -0.09, 0.6, [0.48, 0.37, 0.26]]]) {
    for (let corner = 0; corner + 1 < FLOOR_OUTLINE.length; corner += 1) {
      const from = FLOOR_OUTLINE[corner];
      const to = FLOOR_OUTLINE[corner + 1];
      if (Math.abs(to[0] - from[0]) > 0.01) {
        pushFloorSlab(THREE, writer, [[from[0], from[1] - step[0]], [to[0], to[1] - step[0]], [to[0], nearZ], [from[0], nearZ]], step[1], step[2], step[3]);
      } else {
        // A side that runs straight out: its steps lie beside it.
        const outward = Math.sign(-from[0]) * step[0];
        pushFloorSlab(THREE, writer, [[Math.min(from[0], from[0] + outward), Math.min(from[1], to[1])], [Math.max(from[0], from[0] + outward) + 0.01, Math.min(from[1], to[1])], [Math.max(from[0], from[0] + outward) + 0.01, nearZ], [Math.min(from[0], from[0] + outward), nearZ]], step[1], step[2], step[3]);
      }
    }
  }
  const tintNow = function tintNow() {
    return scaledTint([0.88, 0.86, 0.68], 0.84 + random() * 0.32);
  };
  // The plates, field by field: the middle, then what runs out to each side.
  const gap = 0.022;
  for (const field of [
    { left: -17, right: 17, far: FLOOR_EDGE, near: nearZ, smallest: 1.15 },
    { left: -17, right: -5.0, far: -9.6, near: FLOOR_EDGE, smallest: 1.0 },
    { left: 5.7, right: 17, far: -10.2, near: FLOOR_EDGE, smallest: 1.0 },
  ]) {
    splitRectangle(random, 0, 0, field.right - field.left, field.near - field.far, field.smallest, function placePlate(across, back, width, height) {
      const left = field.left + across;
      const near = field.near - back;
      let trim = 0;
      if (near - height < field.far + 0.01) {
        trim = Math.floor(random() * 3) * 0.06;
      }
      // All level where fish land; a finger's width up or down elsewhere.
      let rise = 0;
      if (Math.abs(left + width / 2) > 6) {
        rise = (random() - 0.5) * 0.04;
      }
      const far = near - height + trim;
      pushFloorSlab(THREE, writer, [[left + gap, far + gap], [left + width - gap, far + gap], [left + width - gap, near - gap], [left + gap, near - gap]], rise, 0.12, tintNow());
    });
  }
  // Clusters of ribs side by side, running toward the milk, and low flat strips
  // near the edge: [x, z, how many ribs, how
  // long, how far apart].
  for (const cluster of [[2.9, -4.35, 4, 1.1, 0.13], [-4.6, -3.7, 3, 1.7, 0.19], [-7.4, -5.6, 5, 1.3, 0.11]]) {
    for (let rib = 0; rib < cluster[2]; rib += 1) {
      const long = cluster[3] * (0.45 + random() * 0.55);
      writer.pushBox(new THREE.Vector3(cluster[0] + rib * cluster[4], 0.01, cluster[1]), frame, [0.055, 0.05, long], 5, [0.5, 0.4, 0.29], false);
    }
  }
  for (const strip of [[-0.6, -5.02, 1.5, 0.12], [-3.4, -5.05, 0.8, 0.14], [3.6, -5.0, 1.1, 0.16]]) {
    writer.pushBox(new THREE.Vector3(strip[0], 0.012, strip[1]), frame, [strip[2], 0.045, strip[3]], 5, [0.58, 0.46, 0.33], false);
  }
  const mesh = new THREE.Mesh(writer.finish(), material);
  mesh.receiveShadow = true;
  group.add(mesh);
  addWetBand(THREE, group, cavern);
  return material;
}

// The soft pale band where the milk laps the floor's lip: strongest at the
// metal and gone within half a metre.
function addWetBand(THREE, group, cavern) {
  const positions = [];
  const colours = [];
  const indices = [];
  const level = WATER_LEVEL + 0.055;
  for (let corner = 0; corner + 1 < FLOOR_OUTLINE.length; corner += 1) {
    const from = FLOOR_OUTLINE[corner];
    const to = FLOOR_OUTLINE[corner + 1];
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const outward = [(to[1] - from[1]) / long, -(to[0] - from[0]) / long];
    const steps = Math.ceil(long / 0.4);
    for (let step = 0; step < steps; step += 1) {
      const first = positions.length / 3;
      for (const place of [[step, 0], [step + 1, 0], [step + 1, 1], [step, 1]]) {
        const share = place[0] / steps;
        const reach = 0.1 + place[1] * (0.42 + 0.14 * Math.sin(place[0] * 1.7 + corner) + 0.08 * Math.sin(place[0] * 4.1));
        positions.push(from[0] + (to[0] - from[0]) * share + outward[0] * reach, level, from[1] + (to[1] - from[1]) * share + outward[1] * reach);
        colours.push(1, 1, 0.95, 0.6 * (1 - place[1]));
      }
      indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 4));
  geometry.setIndex(indices);
  const material = new THREE.MeshBasicMaterial({ color: "#e4efe0", vertexColors: true, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = 1;
  group.add(mesh);
  cavern.wetMaterial = material;
}

/* ------------------------------------------------------------------ */
/* The pond                                                             */
/* ------------------------------------------------------------------ */

// How bright the painted seams and the hanging threads are now: a slow pulse
// on a calm day, a stutter for each group in its own time in a storm, and all
// of them at once in a strike.
function pulseSeams(cavern, clockSeconds) {
  const powers = [];
  for (let part = 0; part < 4; part += 1) {
    const tick = Math.floor(clockSeconds * (7 + part * 1.7));
    const noise = Math.sin(tick * 12.9898 + part * 78.233) * 43758.5453;
    let spark = 0;
    if (noise - Math.floor(noise) > 0.6) {
      spark = 1.4;
    }
    powers.push(1 + 0.14 * Math.sin(clockSeconds * 1.1 + part * 2.1) + cavern.charge.value * (0.1 + spark) + cavern.flash.value * 2);
  }
  cavern.seamPower.value.set(powers[0] * SEAM_BRIGHT[0], powers[1] * SEAM_BRIGHT[1], powers[2] * SEAM_BRIGHT[2]);
  cavern.threadMaterial.color.setScalar(powers[3] * cavern.threadStrength);
}

// Builds the Well of Infinitude into `context.group`.
export function build(THREE, context) {
  context.sky.mesh.visible = false;
  // What every material here shares: the haze's tints (shares of the fog's
  // colour), the clock (the small lights twinkle by it, see scene-sparks.js), how
  // charged a storm has the seams, and a strike.
  const cavern = {
    hazeAmber: { value: new THREE.Vector3(AMBER_TINT[0], AMBER_TINT[1], AMBER_TINT[2]) },
    hazeDark: { value: new THREE.Vector3(0.3, 0.15, 0.085) },
    hazeRight: { value: new THREE.Vector3(RIGHT_TINT[0], RIGHT_TINT[1], RIGHT_TINT[2]) },
    hazeFlash: { value: 0 },
    seamPower: { value: new THREE.Vector3(1, 1, 1) },
    time: { value: 0 },
    charge: { value: 0 },
    flash: { value: 0 },
    structureCap: { value: STRUCTURE_CAP },
    panelMap: tilingTexture(THREE, canvasFor("panels", 1024, 1024, paintPanels)),
  };
  cavern.panelMap.anisotropy = countFor(context.quality, 4, 2, 1);
  addCavern(THREE, context, cavern);
  addStructure(THREE, context, cavern);
  addShoals(THREE, context, cavern);
  addMilkSkin(THREE, context, cavern);
  addVapour(THREE, context, cavern);
  addCurtains(THREE, context, cavern);
  addLamps(THREE, context, cavern);
  addSideBlocks(THREE, context, cavern);
  addPillars(THREE, context, cavern);
  const floor = addFloor(THREE, context, cavern);
  const floorColour = floor.color.clone();
  const sparks = addSparks(THREE, context, arcPlaces(THREE), { random: context.random, strikeCount: STRIKE_COUNT });
  // The milk is a lamp of its own: it lights the floor and
  // whatever is reeled in. (Low does without: every light costs each pixel.)
  const milkLight = new THREE.PointLight("#cdf0d6", 0, 18, 1.2);
  milkLight.position.set(0, 2.4, -9);
  if (context.quality !== "low") {
    context.group.add(milkLight);
  }
  // Without tone mapping at the end, added light is a good deal harsher.
  let fallStrength = 1;
  if (!context.isToneMappedLater) {
    fallStrength = 0.5;
  }
  cavern.threadStrength = 1.1 * fallStrength;

  // Runs the milk down, pulses the seams and picks the storm's small arcs.
  context.extras.animate = function animate(clockSeconds) {
    cavern.time.value = clockSeconds;
    cavern.fallTexture.offset.y = (clockSeconds * 0.22) % 1;
    for (const skin of cavern.skins) {
      skin.map.offset.set((clockSeconds * skin.drift[0]) % 1, (clockSeconds * skin.drift[1]) % 1);
    }
    pulseSeams(cavern, clockSeconds);
    sparks.animate(clockSeconds);
  };

  // Charges the structure in a storm, and turns a strike into an arc
  // between its arms: a new one each time, stuttering as it fades.
  context.extras.setWeather = function setWeather(look) {
    sparks.setWeather(look);
    const glow = Math.min(1.4, look.lightningGlow);
    cavern.charge.value = look.storminess * 0.8 + look.wetness * 0.1;
    cavern.flash.value = glow;
    cavern.hazeFlash.value = glow * 0.55;
    // The rain's haze is paler behind the structure and thinner over it.
    const pale = 1 + 0.6 * look.cloudiness;
    cavern.hazeAmber.value.set(AMBER_TINT[0] * pale, AMBER_TINT[1] * pale, AMBER_TINT[2] * pale);
    cavern.structureCap.value = STRUCTURE_CAP - 0.22 * look.cloudiness;
    // The lake lights the floor from below whatever the haze does, so the wet
    // plates never sink into black.
    floor.color.copy(floorColour).multiplyScalar(1 + 0.9 * look.cloudiness);
    // Nearly out in the wet, where it would shine off the floor like a torch.
    // A strike lights the lake, and the lake the floor.
    milkLight.intensity = 4.5 * (1 - 0.93 * look.wetness) + 5 * glow;
    cavern.lampMaterial.opacity = Math.min(1, 0.85 + 0.15 * look.storminess);
    // More milk comes down when it rains here.
    const bright = (0.75 + 0.25 * look.wetness + 0.5 * glow) * fallStrength;
    cavern.fallMaterial.color.setRGB(bright, bright, bright);
    const dim = 1 - 0.35 * look.cloudiness;
    cavern.vapourMaterial.color.setRGB(dim, dim, dim);
    cavern.sprayMaterial.color.setRGB(dim, dim, dim);
    cavern.wetMaterial.opacity = dim;
  };
}

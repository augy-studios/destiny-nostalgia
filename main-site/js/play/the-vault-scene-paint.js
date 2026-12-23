// The painted surfaces of The Vault's room, made in the browser: soft noise that every stone
// and metal is worn with, the lace of shadow on the floor, the pale curls of the black growth on the walls, leaves and grass,
// and the round windows of the lock with their three glasses.

import { drawSymbol } from "./the-vault-art.js";

// A random number maker that always gives the same numbers for the same seed.
export function seededRandom(seed) {
  let state = seed % 4294967296;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

// Smooth noise from a grid of values that repeats every `period` cells, from 0 to 1.
function gridNoise(grid, period, x, y) {
  const left = Math.floor(x);
  const top = Math.floor(y);
  const across = x - left;
  const down = y - top;
  const easeAcross = across * across * (3 - 2 * across);
  const easeDown = down * down * (3 - 2 * down);
  const column = left % period;
  const row = (top % period) * period;
  const nextColumn = (column + 1) % period;
  const nextRow = ((top + 1) % period) * period;
  const upper = grid[row + column] * (1 - easeAcross) + grid[row + nextColumn] * easeAcross;
  const lower = grid[nextRow + column] * (1 - easeAcross) + grid[nextRow + nextColumn] * easeAcross;
  return upper * (1 - easeDown) + lower * easeDown;
}

// Layers of finer and finer noise, stretched to use the whole range from 0 to 1. The picture
// repeats at its edges.
function layeredNoise(random, size, startPeriod, layers) {
  const picture = new Float32Array(size * size);
  let share = 1;
  for (let layer = 0; layer < layers; layer += 1) {
    const period = startPeriod * 2 ** layer;
    const grid = Float32Array.from({ length: period * period }, () => { return random(); });
    const step = period / size;
    for (let row = 0; row < size; row += 1) {
      for (let column = 0; column < size; column += 1) {
        picture[row * size + column] += gridNoise(grid, period, column * step, row * step) * share;
      }
    }
    share *= 0.55;
  }
  let least = Infinity;
  let most = -Infinity;
  for (const value of picture) {
    least = Math.min(least, value);
    most = Math.max(most, value);
  }
  return picture.map((value) => { return (value - least) / (most - least); });
}

function makeCanvas(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

// Three different noises in the parts of one picture: red is broad clouds, green finer
// ones, blue grit.
function noiseData(size) {
  const random = seededRandom(4021);
  const parts = [layeredNoise(random, size, 4, 6), layeredNoise(random, size, 7, 6), layeredNoise(random, size, 32, 4)];
  const canvas = makeCanvas(size, size);
  const pen = canvas.getContext("2d");
  const image = pen.createImageData(size, size);
  for (let index = 0; index < size * size; index += 1) {
    parts.forEach((part, channel) => {
      image.data[index * 4 + channel] = part[index] * 255;
    });
    image.data[index * 4 + 3] = 255;
  }
  pen.putImageData(image, 0, 0);
  return canvas;
}

// The black growth: a tangle of thin curls, pale where they catch the light, on a clear sheet.
function growthPicture(size) {
  const random = seededRandom(977);
  const canvas = makeCanvas(size, size);
  const pen = canvas.getContext("2d");
  pen.lineCap = "round";
  // One curl that winds in on itself.
  function curl(width, colour) {
    const middle = size / 2;
    const angle = random() * Math.PI * 2;
    const reach = Math.sqrt(random()) * size * 0.36;
    let x = middle + Math.cos(angle) * reach;
    let y = middle + Math.sin(angle) * reach;
    let heading = random() * Math.PI * 2;
    let bend = (random() - 0.5) * 0.12;
    const growing = (random() - 0.5) * 0.012;
    pen.strokeStyle = colour;
    pen.lineWidth = width;
    pen.beginPath();
    pen.moveTo(x, y);
    for (let step = 0; step < 34; step += 1) {
      x += Math.cos(heading) * size * 0.012;
      y += Math.sin(heading) * size * 0.012;
      if (Math.hypot(x - middle, y - middle) > size * 0.47) {
        break;
      }
      heading += bend;
      bend += growing;
      pen.lineTo(x, y);
    }
    pen.stroke();
  }
  for (let index = 0; index < 130; index += 1) {
    curl(size * (0.008 + random() * 0.02), "#0d0d0b");
  }
  for (let index = 0; index < 85; index += 1) {
    curl(size * (0.002 + random() * 0.004), ["#8b8b80", "#5d5c52", "#c9c9bd"][index % 3]);
  }
  return canvas;
}

// Fans of thin needles (left half) and a tuft of grass (right half), white to be tinted.
function leafPicture(size) {
  const random = seededRandom(31);
  const canvas = makeCanvas(size * 2, size);
  const pen = canvas.getContext("2d");
  pen.lineCap = "round";
  for (let fan = 0; fan < 46; fan += 1) {
    const angle = random() * Math.PI * 2;
    const reach = Math.sqrt(random()) * size * 0.36;
    const x = size / 2 + Math.cos(angle) * reach;
    const y = size / 2 + Math.sin(angle) * reach;
    const middle = angle + (random() - 0.5) * 1.6;
    for (let needle = 0; needle < 13; needle += 1) {
      const heading = middle + (needle - 6) * 0.17;
      const long = size * (0.07 + random() * 0.05);
      const shade = 90 + random() * 165;
      pen.strokeStyle = `rgb(${shade}, ${shade}, ${shade})`;
      pen.lineWidth = size * 0.006;
      pen.beginPath();
      pen.moveTo(x, y);
      pen.lineTo(x + Math.cos(heading) * long, y + Math.sin(heading) * long);
      pen.stroke();
    }
  }
  for (let index = 0; index < 46; index += 1) {
    const foot = size * (1.3 + random() * 0.4);
    const lean = (random() - 0.5) * size * 0.6;
    const tall = size * (0.35 + random() * 0.55);
    const shade = 80 + random() * 175;
    pen.fillStyle = `rgb(${shade}, ${shade}, ${shade})`;
    pen.beginPath();
    pen.moveTo(foot - size * 0.012, size);
    pen.quadraticCurveTo(foot, size - tall * 0.6, foot + lean, size - tall);
    pen.quadraticCurveTo(foot + size * 0.02, size - tall * 0.5, foot + size * 0.012, size);
    pen.fill();
  }
  return canvas;
}

/* ---- The lace of shadow on the floor ---- */

// How far from the middle of the room the painted shadow reaches, in metres.
export const LACE_REACH = 18;

// The shadow of the cage on the floor, seen from above: black where the cage is in the way of
// the globe. Places and sizes are measured from a picture of the real floor, in metres, and
// angles run like those of the plates (0 is Stairs, 60 is between Stairs and Rocks).
function lacePicture(size) {
  const canvas = makeCanvas(size, size);
  const pen = canvas.getContext("2d");
  const scale = size / (LACE_REACH * 2);
  const dark = "#000000";
  const clear = "#ffffff";
  pen.fillStyle = clear;
  pen.fillRect(0, 0, size, size);

  // Turns the paper so that up (the second number of a place) is outwards at `degrees`.
  function face(degrees) {
    const angle = (degrees * Math.PI) / 180;
    pen.setTransform(Math.cos(angle) * scale, -Math.sin(angle) * scale, Math.sin(angle) * scale, Math.cos(angle) * scale, size / 2, size / 2);
  }
  function disc(across, out, radius, colour) {
    pen.fillStyle = colour;
    pen.beginPath();
    pen.arc(across, out, radius, 0, Math.PI * 2);
    pen.fill();
  }
  function ring(across, out, radius, wide) {
    pen.strokeStyle = dark;
    pen.lineWidth = wide;
    pen.beginPath();
    pen.arc(across, out, radius, 0, Math.PI * 2);
    pen.stroke();
  }
  // A bar that can narrow towards its end.
  function bar([fromAcross, fromOut], [toAcross, toOut], fromWide, toWide) {
    const long = Math.hypot(toAcross - fromAcross, toOut - fromOut);
    const sideAcross = (toOut - fromOut) / long / 2;
    const sideOut = (fromAcross - toAcross) / long / 2;
    pen.fillStyle = dark;
    pen.beginPath();
    pen.moveTo(fromAcross + sideAcross * fromWide, fromOut + sideOut * fromWide);
    pen.lineTo(toAcross + sideAcross * toWide, toOut + sideOut * toWide);
    pen.lineTo(toAcross - sideAcross * toWide, toOut - sideOut * toWide);
    pen.lineTo(fromAcross - sideAcross * fromWide, fromOut - sideOut * fromWide);
    pen.fill();
  }

  // One great pane between two plates: lobes edged by a thick line that ends in sharp points
  // wherever two of them meet.
  function pane() {
    const lobes = [[-1.8, 6.4, 1.62], [1.8, 6.4, 1.62], [0, 6.75, 1.5]];
    for (const [across, out, radius] of lobes) {
      disc(across, out, radius + 0.42, dark);
    }
    for (const side of [-1, 1]) {
      disc(side * 1.05, 8.05, 0.38, dark);
    }
    for (const [across, out, radius] of lobes) {
      disc(across, out, radius, clear);
    }
    for (const side of [-1, 1]) {
      bar([side * 3.5, 6.75], [side * 2.95, 6.6], 0.42, 0.02);
      bar([side * 2.55, 7.95], [side * 2.35, 7.45], 0.34, 0.02);
      disc(side * 1.12, 8.2, 0.09, clear);
    }
    bar([0, 5.2], [0.04, 6.42], 0.42, 0.03);
  }

  // The smaller ring beside a plate, with leaves of shadow in it.
  function rosette(kind) {
    const [middle, radius] = [7.15, 1.2];
    ring(0, middle, radius, 0.3);
    const points = 3 + (kind % 2);
    for (let point = 0; point < points; point += 1) {
      const angle = (point / points) * Math.PI * 2 + kind;
      const at = (turn, reach) => { return [Math.cos(angle + turn) * reach, middle + Math.sin(angle + turn) * reach]; };
      // A leaf that bends to one side and ends in a point.
      pen.fillStyle = dark;
      pen.beginPath();
      pen.moveTo(...at(-0.42, radius));
      pen.quadraticCurveTo(...at(-0.1, radius * 0.7), ...at(0.75, radius * 0.34));
      pen.quadraticCurveTo(...at(0.42, radius * 0.8), ...at(0.5, radius));
      pen.fill();
    }
    if (kind % 3 === 0) {
      ring(0.1, middle - 0.1, 0.72, 0.09);
    }
  }

  for (const [index, degrees] of [0, 120, 240].entries()) {
    for (const side of [-1, 1]) {
      face(degrees + side * 23.5);
      rosette(index * 2 + Number(side === 1));
      // Two bars run from the drum to the plate.
      face(degrees);
      bar([side * 0.5, 5], [side * 0.5, 7.2], 0.24, 0.2);
    }
  }
  for (const degrees of [60, 180, 300]) {
    face(degrees);
    pane();
  }
  // The great level ring: a thin rail and a thick one, and its bowls.
  face(0);
  ring(0, 0, 8.84, 0.4);
  ring(0, 0, 10.05, 0.95);
  face(15);
  disc(0, 10.3, 1.05, dark);
  face(166);
  disc(0, 10.7, 0.75, dark);
  ring(0, 10.3, 1.6, 0.34);
  // Three long bars out over the room, and a thin one through the pane that faces the disc.
  for (const degrees of [47, 139, 306]) {
    face(degrees);
    bar([0, 8.7], [0, 18], 0.46, 0.66);
  }
  face(180);
  bar([0, 5], [0, 10.4], 0.22, 0.36);
  // Under the drum it's all dark, with a scalloped edge.
  face(0);
  pen.fillStyle = dark;
  pen.beginPath();
  for (let step = 0; step <= 360; step += 1) {
    const angle = (step * Math.PI) / 180;
    const radius = 5.32 - 0.2 * Math.cos(angle * 3) + 0.14 * Math.abs(Math.sin(angle * 7.5));
    pen.lineTo(Math.sin(angle) * radius, Math.cos(angle) * radius);
  }
  pen.fill();
  return canvas;
}

/* ---- The lock ---- */

// Where the three glasses lie on the window, as shares of its radius (1.5 metres).
const GLASS_SPREAD = 0.62;
const GLASS_SIZE = 0.47;
const GLASS_DROP = 0.06;

// Paints one window of the lock into `canvas`: red is how much the spot glows, green whether
// the glow is the warmer middle glass, blue the dull shine of the mesh. `lock` is null while
// its symbols can't be read.
function paintWindow(canvas, lock) {
  const size = canvas.width;
  const pen = canvas.getContext("2d");
  const half = size / 2;
  pen.fillStyle = "#000014";
  pen.fillRect(0, 0, size, size);
  // The mesh: rows of small holes.
  const gap = size / 74;
  for (let row = 0; row < 86; row += 1) {
    for (let column = 0; column < 75; column += 1) {
      pen.fillStyle = "#000046";
      pen.beginPath();
      pen.arc((column + (row % 2) / 2) * gap, row * gap * 0.866, gap * 0.31, 0, Math.PI * 2);
      pen.fill();
    }
  }
  // Fine rings drawn round the middle glass.
  const drop = half + half * GLASS_DROP;
  pen.lineWidth = size * 0.0022;
  for (const [radius, start, end] of [[0.42, 0, 2], [0.56, 0.1, 0.93], [0.7, 0, 2], [0.79, 0.12, 0.9]]) {
    pen.strokeStyle = "#260050";
    pen.beginPath();
    pen.arc(half, drop, half * radius, Math.PI * start, Math.PI * end);
    pen.stroke();
  }
  const side = half * GLASS_SPREAD;
  const wide = half * GLASS_SIZE;
  for (const offset of [-1, 0, 1]) {
    pen.fillStyle = "#000000";
    pen.beginPath();
    pen.arc(half + offset * side, drop, wide * 0.55, 0, Math.PI * 2);
    pen.fill();
    pen.strokeStyle = "#000060";
    pen.lineWidth = size * 0.005;
    pen.stroke();
  }
  // The rays of the sun round the middle one.
  pen.strokeStyle = "#0c0048";
  if (lock !== null) {
    pen.strokeStyle = "#b41e40";
  }
  for (let ray = 0; ray < 60; ray += 1) {
    const angle = (ray / 60) * Math.PI * 2;
    let reach = 0.635;
    if (ray % 5 === 0) {
      reach = 0.68;
    }
    pen.lineWidth = size * 0.003;
    pen.beginPath();
    pen.moveTo(half + Math.cos(angle) * wide * 0.595, drop + Math.sin(angle) * wide * 0.595);
    pen.lineTo(half + Math.cos(angle) * wide * reach, drop + Math.sin(angle) * wide * reach);
    pen.stroke();
  }
  if (lock === null) {
    return;
  }
  drawSymbol(pen, lock.left, half - side, drop, wide, "#080000", "#ff0000");
  drawSymbol(pen, lock.right, half + side, drop, wide, "#080000", "#ff0000");
  drawSymbol(pen, lock.middle, half, drop, wide, "#080800", "#ffff00");
}

// Makes the textures. `detail` is 1, or less for a slower device.
export function createPictures(THREE, { detail }) {
  function texture(canvas, isRepeating) {
    const made = new THREE.CanvasTexture(canvas);
    if (isRepeating) {
      made.wrapS = THREE.RepeatWrapping;
      made.wrapT = THREE.RepeatWrapping;
    }
    made.anisotropy = 8;
    return made;
  }
  const noise = texture(noiseData(512), true);
  const growth = texture(growthPicture(512), false);
  const leaves = texture(leafPicture(256), false);
  const lace = texture(lacePicture(Math.round(2048 * detail)), false);
  const windowSize = Math.round(1024 * detail);
  const windows = [0, 1, 2].map(() => {
    const canvas = makeCanvas(windowSize, windowSize);
    paintWindow(canvas, null);
    return { canvas, picture: texture(canvas, false), key: "" };
  });
  return {
    noise,
    lace,
    growth,
    leaves,
    windows: windows.map((one) => { return one.picture; }),
    // Shows a lock on one window, or clears it with null.
    showLock(place, lock) {
      let key = "";
      if (lock !== null) {
        key = `${lock.left},${lock.middle},${lock.right}`;
      }
      const wanted = windows[place];
      if (wanted.key !== key) {
        wanted.key = key;
        paintWindow(wanted.canvas, lock);
        wanted.picture.needsUpdate = true;
      }
    },
    dispose() {
      noise.dispose();
      lace.dispose();
      growth.dispose();
      leaves.dispose();
      for (const one of windows) {
        one.picture.dispose();
      }
    },
  };
}

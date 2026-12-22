// Fishing: the realistic ponds' textures, painted from code into canvases.
//
// Nothing is downloaded. Ground, mud, rock and moss are tileable value-noise
// patterns run through each pond's colour ramp; tree branches, leaf clumps,
// hanging moss and building fronts are drawn with the canvas 2D API and
// carry an alpha channel for cut-out cards. Painted canvases are kept in a
// small module-level cache, so going back to a pond doesn't paint them
// again; the Three.js textures made from them belong to one pond's kit and
// are freed with it (kit.dispose()).
//
// Sizes: 512 px squares on high and medium quality, 256 px on low (the
// ground shader samples each texture at two scales, so repeats don't show).
// The tiling ground textures also get anisotropic filtering, so they stay
// sharp where they're seen at a slant.

const CACHE_LIMIT = 28;
// The most anisotropy each tier asks for (the renderer may allow less).
const GROUND_ANISOTROPY = { high: 8, medium: 4, low: 2 };
const canvasCache = new Map();
const fieldCache = new Map();

/* ------------------------------------------------------------------ */
/* Noise                                                                */
/* ------------------------------------------------------------------ */

// A repeatable pseudo-random number from 0 to 1 for a lattice point.
function latticeValue(column, row, seed) {
  let hash = Math.imul(column, 374761393) + Math.imul(row, 668265263) + Math.imul(seed, 2147483647);
  hash = Math.imul(hash ^ (hash >>> 13), 1274126177);
  hash = hash ^ (hash >>> 16);
  return (hash >>> 0) / 4294967295;
}

// Smooth value noise that repeats every `period` lattice cells, so the
// texture it paints tiles without seams. `pointX` and `pointY` are in cells.
function tileableNoise(pointX, pointY, period, seed) {
  const cellX = Math.floor(pointX);
  const cellY = Math.floor(pointY);
  let blendX = pointX - cellX;
  let blendY = pointY - cellY;
  blendX = blendX * blendX * (3 - 2 * blendX);
  blendY = blendY * blendY * (3 - 2 * blendY);
  const left = ((cellX % period) + period) % period;
  const top = ((cellY % period) + period) % period;
  const right = (left + 1) % period;
  const bottom = (top + 1) % period;
  const topRow = latticeValue(left, top, seed) + (latticeValue(right, top, seed) - latticeValue(left, top, seed)) * blendX;
  const bottomRow = latticeValue(left, bottom, seed) + (latticeValue(right, bottom, seed) - latticeValue(left, bottom, seed)) * blendX;
  return topRow + (bottomRow - topRow) * blendY;
}

// A square field of tileable fractal noise (values 0 to 1), `size` pixels
// across, starting at `basePeriod` cells and doubling for each octave.
// `isRidged` folds each octave (1 - |2n - 1|) for cracked, rocky shapes.
// Fields are cached, since several textures share one.
function noiseField(size, basePeriod, octaves, seed, isRidged) {
  const key = size + "/" + basePeriod + "/" + octaves + "/" + seed + "/" + isRidged;
  if (fieldCache.has(key)) {
    return fieldCache.get(key);
  }
  const field = new Float32Array(size * size);
  let amplitude = 0.5;
  let period = basePeriod;
  let total = 0;
  for (let octave = 0; octave < octaves; octave += 1) {
    const cellsPerPixel = period / size;
    const octaveSeed = seed + octave * 101;
    for (let row = 0; row < size; row += 1) {
      for (let column = 0; column < size; column += 1) {
        let value = tileableNoise(column * cellsPerPixel, row * cellsPerPixel, period, octaveSeed);
        if (isRidged) {
          value = 1 - Math.abs(2 * value - 1);
        }
        field[row * size + column] = field[row * size + column] + value * amplitude;
      }
    }
    total = total + amplitude;
    amplitude = amplitude * 0.5;
    period = period * 2;
  }
  // Stretch to 0..1 around the middle so the colour ramps use their range.
  let lowest = 1;
  let highest = 0;
  for (let index = 0; index < field.length; index += 1) {
    field[index] = field[index] / total;
    if (field[index] < lowest) {
      lowest = field[index];
    }
    if (field[index] > highest) {
      highest = field[index];
    }
  }
  const range = Math.max(highest - lowest, 0.0001);
  for (let index = 0; index < field.length; index += 1) {
    field[index] = (field[index] - lowest) / range;
  }
  fieldCache.set(key, field);
  if (fieldCache.size > CACHE_LIMIT) {
    fieldCache.delete(fieldCache.keys().next().value);
  }
  return field;
}

/* ------------------------------------------------------------------ */
/* Small helpers                                                        */
/* ------------------------------------------------------------------ */

// Reads "#rrggbb" into [red, green, blue] numbers from 0 to 255.
function hexToRgb(hexText) {
  const value = parseInt(hexText.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

// A colour text for canvas drawing, with an alpha from 0 to 1.
function rgbaText(rgb, alpha) {
  return "rgba(" + Math.round(rgb[0]) + "," + Math.round(rgb[1]) + "," + Math.round(rgb[2]) + "," + alpha + ")";
}

// Mixes two [r, g, b] colours; `blend` 0 is `from`, 1 is `to`.
function mixRgb(from, to, blend) {
  return [from[0] + (to[0] - from[0]) * blend, from[1] + (to[1] - from[1]) * blend, from[2] + (to[2] - from[2]) * blend];
}

// A small repeatable random number maker (0 to 1), separate from the scene's.
function painterRandom(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

// A fresh canvas of the given size.
function newCanvas(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

// Paints a canvas once per key and keeps it for the session (oldest dropped
// first when the cache is full).
function cachedCanvas(key, paint) {
  if (canvasCache.has(key)) {
    const found = canvasCache.get(key);
    canvasCache.delete(key);
    canvasCache.set(key, found);
    return found;
  }
  const canvas = paint();
  canvasCache.set(key, canvas);
  if (canvasCache.size > CACHE_LIMIT) {
    canvasCache.delete(canvasCache.keys().next().value);
  }
  return canvas;
}

// Fills a canvas from a noise field through a two-colour ramp, with a
// little extra contrast (`contrast` 1 is plain).
function paintRamp(canvas, field, lowHex, highHex, contrast) {
  const size = canvas.width;
  const context = canvas.getContext("2d");
  const image = context.createImageData(size, size);
  const low = hexToRgb(lowHex);
  const high = hexToRgb(highHex);
  for (let index = 0; index < size * size; index += 1) {
    let value = (field[index] - 0.5) * contrast + 0.5;
    if (value < 0) {
      value = 0;
    }
    if (value > 1) {
      value = 1;
    }
    image.data[index * 4] = low[0] + (high[0] - low[0]) * value;
    image.data[index * 4 + 1] = low[1] + (high[1] - low[1]) * value;
    image.data[index * 4 + 2] = low[2] + (high[2] - low[2]) * value;
    image.data[index * 4 + 3] = 255;
  }
  context.putImageData(image, 0, 0);
  return context;
}

// Draws `paint(context, offsetX, offsetY)` nine times, shifted by the canvas
// size each way, so marks that cross an edge come back on the other side.
function paintWrapped(canvas, paint) {
  const context = canvas.getContext("2d");
  for (const offsetX of [-canvas.width, 0, canvas.width]) {
    for (const offsetY of [-canvas.height, 0, canvas.height]) {
      paint(context, offsetX, offsetY);
    }
  }
}

/* ------------------------------------------------------------------ */
/* Ground, mud and rock                                                 */
/* ------------------------------------------------------------------ */

// `colour` made darker or lighter by `scale`.
function scaleRgb(colour, scale) {
  return [colour[0] * scale, colour[1] * scale, colour[2] * scale];
}

// Keeps a share between 0 and 1.
function clampShare(value) {
  return Math.min(1, Math.max(0, value));
}

// Grass seen from above: a mottled ramp under a thick coat of blade strokes,
// the dark ones first and the lit ones over them, and a few dry flecks.
function paintGrass(size, palette, seed) {
  const canvas = newCanvas(size, size);
  const field = noiseField(size, 8, 5, seed, false);
  paintRamp(canvas, field, palette.grassLow, palette.grassHigh, 1.25);
  const random = painterRandom(seed * 7 + 3);
  const dark = hexToRgb(palette.grassLow);
  const light = hexToRgb(palette.grassHigh);
  const dry = hexToRgb(palette.grassDry);
  const strokes = Math.round((9000 * size * size) / (512 * 512));
  const blades = [];
  for (let index = 0; index < strokes; index += 1) {
    const angle = -Math.PI / 2 + (random() - 0.5) * 2.2;
    const length = (9 + random() * 13) * (size / 512);
    const layer = index / strokes;
    let colour = mixRgb(scaleRgb(dark, 0.7 + 0.4 * layer), light, clampShare(layer * 0.9 + (random() - 0.5) * 0.7));
    if (random() < 0.025) {
      colour = dry;
    }
    blades.push({ x: random() * size, y: random() * size, angle, length, colour, alpha: 0.35 + random() * 0.4 });
  }
  paintWrapped(canvas, function drawBlades(context, offsetX, offsetY) {
    context.lineWidth = Math.max(1, (1.6 * size) / 512);
    for (const blade of blades) {
      context.strokeStyle = rgbaText(blade.colour, blade.alpha);
      context.beginPath();
      context.moveTo(blade.x + offsetX, blade.y + offsetY);
      context.lineTo(blade.x + offsetX + Math.cos(blade.angle) * blade.length, blade.y + offsetY + Math.sin(blade.angle) * blade.length);
      context.stroke();
    }
  });
  return canvas;
}

// Bare earth: a ramp with small pebbles (light top, dark lower edge) and,
// when the pond has litter colours, small leaves.
function paintDirt(size, palette, seed) {
  const canvas = newCanvas(size, size);
  const field = noiseField(size, 6, 5, seed + 11, false);
  paintRamp(canvas, field, palette.dirtLow, palette.dirtHigh, 1.15);
  const random = painterRandom(seed * 13 + 5);
  const pebbleColour = mixRgb(hexToRgb(palette.dirtHigh), [255, 255, 255], 0.25);
  const pebbles = [];
  const pebbleCount = Math.round((900 * size * size) / (512 * 512));
  for (let index = 0; index < pebbleCount; index += 1) {
    pebbles.push({ x: random() * size, y: random() * size, radius: (1 + random() * 2.2) * (size / 512) + 0.4, shade: 0.75 + random() * 0.35 });
  }
  const leaves = [];
  if (palette.litter !== undefined) {
    for (let index = 0; index < Math.round((400 * size * size) / (512 * 512)); index += 1) {
      leaves.push({ x: random() * size, y: random() * size, length: (3 + random() * 4) * (size / 512) + 0.6, angle: random() * Math.PI, colour: hexToRgb(palette.litter[Math.floor(random() * palette.litter.length)]) });
    }
  }
  paintWrapped(canvas, function drawStones(context, offsetX, offsetY) {
    for (const pebble of pebbles) {
      context.fillStyle = "rgba(0,0,0,0.35)";
      context.beginPath();
      context.arc(pebble.x + offsetX, pebble.y + offsetY + pebble.radius * 0.4, pebble.radius, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = rgbaText(mixRgb([0, 0, 0], pebbleColour, pebble.shade), 0.9);
      context.beginPath();
      context.arc(pebble.x + offsetX, pebble.y + offsetY, pebble.radius, 0, Math.PI * 2);
      context.fill();
    }
    for (const leaf of leaves) {
      context.fillStyle = rgbaText(leaf.colour, 0.85);
      context.beginPath();
      context.ellipse(leaf.x + offsetX, leaf.y + offsetY, leaf.length, leaf.length * 0.45, leaf.angle, 0, Math.PI * 2);
      context.fill();
    }
  });
  return canvas;
}

// Mud: a darker, smoother ramp with a few bright specks (wet glints).
function paintMud(size, palette, seed) {
  const canvas = newCanvas(size, size);
  const field = noiseField(size, 5, 4, seed + 23, false);
  paintRamp(canvas, field, palette.mudLow, palette.mudHigh, 1.1);
  const random = painterRandom(seed * 17 + 9);
  const specks = [];
  for (let index = 0; index < Math.round((260 * size * size) / (512 * 512)); index += 1) {
    specks.push({ x: random() * size, y: random() * size, radius: (0.6 + random() * 1.2) * (size / 512) + 0.3 });
  }
  paintWrapped(canvas, function drawSpecks(context, offsetX, offsetY) {
    context.fillStyle = "rgba(255,255,255,0.18)";
    for (const speck of specks) {
      context.beginPath();
      context.arc(speck.x + offsetX, speck.y + offsetY, speck.radius, 0, Math.PI * 2);
      context.fill();
    }
  });
  return canvas;
}

// Rock: ridged noise through the rock ramp, with thin dark cracks.
function paintRock(size, palette, seed) {
  const canvas = newCanvas(size, size);
  const field = noiseField(size, 5, 5, seed + 37, true);
  paintRamp(canvas, field, palette.rockLow, palette.rockHigh, 1.35);
  const random = painterRandom(seed * 19 + 1);
  const cracks = [];
  for (let crack = 0; crack < 6; crack += 1) {
    const points = [];
    let pointX = random() * size;
    let pointY = random() * size;
    let heading = random() * Math.PI * 2;
    for (let step = 0; step < 18; step += 1) {
      points.push([pointX, pointY]);
      heading = heading + (random() - 0.5) * 0.9;
      pointX = pointX + Math.cos(heading) * size * 0.025;
      pointY = pointY + Math.sin(heading) * size * 0.025;
    }
    cracks.push(points);
  }
  paintWrapped(canvas, function drawCracks(context, offsetX, offsetY) {
    context.strokeStyle = "rgba(0,0,0,0.38)";
    context.lineWidth = Math.max(1, size / 340);
    for (const points of cracks) {
      context.beginPath();
      context.moveTo(points[0][0] + offsetX, points[0][1] + offsetY);
      for (const point of points) {
        context.lineTo(point[0] + offsetX, point[1] + offsetY);
      }
      context.stroke();
    }
  });
  return canvas;
}

// Moss: a soft, clumpy ramp from a dark to a light shade of the moss colour.
function paintMoss(size, palette, seed) {
  const canvas = newCanvas(size, size);
  const field = noiseField(size, 10, 4, seed + 51, false);
  const base = hexToRgb(palette.moss);
  const dark = "#" + base.map(function darker(channel) { return Math.round(channel * 0.55).toString(16).padStart(2, "0"); }).join("");
  const light = "#" + base.map(function lighter(channel) { return Math.round(Math.min(255, channel * 1.3 + 12)).toString(16).padStart(2, "0"); }).join("");
  paintRamp(canvas, field, dark, light, 1.5);
  return canvas;
}

/* ------------------------------------------------------------------ */
/* Cut-out cards                                                        */
/* ------------------------------------------------------------------ */

// A spruce branch for card trees: a twig along the card's length (left is
// the trunk end) with drooping needles on both sides, darker near the twig.
function paintNeedleCard(colours, seed) {
  const width = 256;
  const height = 128;
  const canvas = newCanvas(width, height);
  const context = canvas.getContext("2d");
  const random = painterRandom(seed);
  const dark = hexToRgb(colours[0]);
  const light = hexToRgb(colours[1]);
  const middle = height * 0.42;
  context.lineCap = "round";
  // Side twigs, each fanned with needles.
  for (let twig = 0; twig < 9; twig += 1) {
    const startX = 12 + twig * 25 + random() * 8;
    let side = 1;
    if (twig % 2 === 0) {
      side = -1;
    }
    const reach = (1 - startX / width) * 52 + 14;
    const endX = startX + reach * 0.75;
    const endY = middle + side * reach * 0.55 + reach * 0.25;
    for (let needle = 0; needle < 26; needle += 1) {
      const along = needle / 26;
      const baseX = startX + (endX - startX) * along;
      const baseY = middle + (endY - middle) * along;
      const length = 7 + random() * 7;
      const angle = Math.PI / 2 + (random() - 0.5) * 1.5;
      const shade = mixRgb(dark, light, 0.25 + along * 0.6 + random() * 0.2);
      context.strokeStyle = rgbaText(shade, 0.95);
      context.lineWidth = 1.6;
      context.beginPath();
      context.moveTo(baseX, baseY);
      context.lineTo(baseX + Math.cos(angle) * length * 0.6, baseY + Math.sin(angle) * length);
      context.stroke();
    }
  }
  // Needles straight off the main twig.
  for (let needle = 0; needle < 120; needle += 1) {
    const along = random();
    const baseX = 4 + along * (width - 12);
    const spread = (1 - along) * 26 + 10;
    const angle = Math.PI / 2 + (random() - 0.5) * 2.6;
    const shade = mixRgb(dark, light, 0.15 + along * 0.7 + random() * 0.2);
    context.strokeStyle = rgbaText(shade, 1);
    context.lineWidth = 1.8;
    context.beginPath();
    context.moveTo(baseX, middle);
    context.lineTo(baseX + Math.cos(angle) * spread * 0.5, middle + Math.sin(angle) * spread * 0.8);
    context.stroke();
  }
  context.strokeStyle = "rgba(58,44,32,1)";
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(0, middle);
  context.quadraticCurveTo(width * 0.5, middle + 4, width - 6, middle + 12);
  context.stroke();
  return canvas;
}

// A clump of overlapping leaves (for broadleaf canopies and shrubs), in the
// given colours. The clump fills a round area, softer at its edge.
function paintFoliageCard(colours, seed) {
  const size = 256;
  const canvas = newCanvas(size, size);
  const context = canvas.getContext("2d");
  const random = painterRandom(seed);
  const rgbs = colours.map(hexToRgb);
  for (let leaf = 0; leaf < 150; leaf += 1) {
    const angle = random() * Math.PI * 2;
    const radius = Math.sqrt(random()) * size * 0.42;
    const pointX = size / 2 + Math.cos(angle) * radius;
    const pointY = size / 2 + Math.sin(angle) * radius;
    const length = 10 + random() * 14;
    const colour = rgbs[Math.floor(random() * rgbs.length)];
    // Leaves deeper in the clump are darker, as they are shaded.
    const shade = 0.55 + 0.45 * (radius / (size * 0.42)) * random() + 0.2 * (1 - pointY / size);
    context.fillStyle = rgbaText(mixRgb([0, 0, 0], colour, Math.min(1.15, shade)), 1);
    context.beginPath();
    context.ellipse(pointX, pointY, length, length * 0.42, random() * Math.PI, 0, Math.PI * 2);
    context.fill();
  }
  return canvas;
}

// Hanging moss or roots: wavy strands down the card, thinning and fading
// toward the bottom.
function paintHangingMoss(colourHex, seed) {
  const width = 64;
  const height = 256;
  const canvas = newCanvas(width, height);
  const context = canvas.getContext("2d");
  const random = painterRandom(seed);
  const colour = hexToRgb(colourHex);
  for (let strand = 0; strand < 16; strand += 1) {
    const startX = 4 + random() * (width - 8);
    const length = height * (0.45 + random() * 0.55);
    const wave = 2 + random() * 4;
    const shade = mixRgb([0, 0, 0], colour, 0.7 + random() * 0.5);
    for (let step = 0; step < 24; step += 1) {
      const from = (step / 24) * length;
      const to = ((step + 1) / 24) * length;
      context.strokeStyle = rgbaText(shade, 1 - step / 26);
      context.lineWidth = 3.2 * (1 - step / 30);
      context.beginPath();
      context.moveTo(startX + Math.sin(from * 0.05 + strand) * wave, from);
      context.lineTo(startX + Math.sin(to * 0.05 + strand) * wave, to);
      context.stroke();
    }
  }
  return canvas;
}

// A far spruce seen side on: a narrow jagged cone, dark at the bottom and a
// little lighter at the top, for the crossed-quad trees in the distance.
function paintSpruceSilhouette(colours, seed) {
  const width = 128;
  const height = 256;
  const canvas = newCanvas(width, height);
  const context = canvas.getContext("2d");
  const random = painterRandom(seed);
  const gradient = context.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, colours[1]);
  gradient.addColorStop(1, colours[0]);
  context.fillStyle = gradient;
  context.beginPath();
  context.moveTo(width / 2, 2);
  const tiers = 14;
  for (let tier = 1; tier <= tiers; tier += 1) {
    const along = tier / tiers;
    const halfWidth = along * width * 0.46 * (0.85 + random() * 0.3);
    const tierY = along * (height - 26);
    context.lineTo(width / 2 + halfWidth, tierY + 6);
    context.lineTo(width / 2 + halfWidth * 0.45, tierY);
  }
  for (let tier = tiers; tier >= 1; tier -= 1) {
    const along = tier / tiers;
    const halfWidth = along * width * 0.46 * (0.85 + random() * 0.3);
    const tierY = along * (height - 26);
    context.lineTo(width / 2 - halfWidth * 0.45, tierY);
    context.lineTo(width / 2 - halfWidth, tierY + 6);
  }
  context.closePath();
  context.fill();
  context.fillStyle = "rgba(48,36,28,1)";
  context.fillRect(width / 2 - 3, height - 30, 6, 30);
  return canvas;
}

/* ------------------------------------------------------------------ */
/* Building fronts                                                      */
/* ------------------------------------------------------------------ */

// Pale stone wall with grey rain stains and dark pointed-arch windows
// (the EDZ church), 256 x 512.
function paintChurchFront(seed) {
  const canvas = newCanvas(256, 512);
  const context = canvas.getContext("2d");
  const field = noiseField(256, 6, 4, seed, false);
  const image = context.createImageData(256, 512);
  const stone = hexToRgb("#a8a69a");
  for (let row = 0; row < 512; row += 1) {
    for (let column = 0; column < 256; column += 1) {
      const noise = field[(row % 256) * 256 + column];
      const stain = 0.78 + noise * 0.3 - (row / 512) * 0.12;
      const index = (row * 256 + column) * 4;
      image.data[index] = stone[0] * stain;
      image.data[index + 1] = stone[1] * stain;
      image.data[index + 2] = stone[2] * stain;
      image.data[index + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  context.fillStyle = "rgba(20,22,24,0.92)";
  for (const level of [90, 300]) {
    for (const column of [54, 128, 202]) {
      context.beginPath();
      context.moveTo(column - 18, level + 120);
      context.lineTo(column - 18, level + 30);
      context.quadraticCurveTo(column - 18, level, column, level - 12);
      context.quadraticCurveTo(column + 18, level, column + 18, level + 30);
      context.lineTo(column + 18, level + 120);
      context.closePath();
      context.fill();
    }
  }
  context.strokeStyle = "rgba(60,58,52,0.6)";
  context.lineWidth = 3;
  for (const line of [70, 270, 470]) {
    context.beginPath();
    context.moveTo(0, line);
    context.lineTo(256, line);
    context.stroke();
  }
  return canvas;
}

// A ruined apartment block's front: blue paint peeling to brick, four
// floors of black window holes, 256 x 256.
function paintApartmentFront(seed) {
  const canvas = newCanvas(256, 256);
  const context = canvas.getContext("2d");
  const field = noiseField(256, 7, 4, seed, false);
  const image = context.createImageData(256, 256);
  const paint = hexToRgb("#6a8fb0");
  const brick = hexToRgb("#7a4a3a");
  for (let index = 0; index < 256 * 256; index += 1) {
    const peel = field[index];
    let colour = paint;
    if (peel > 0.62) {
      colour = brick;
    }
    const shade = 0.78 + field[(index * 7) % (256 * 256)] * 0.3;
    image.data[index * 4] = colour[0] * shade;
    image.data[index * 4 + 1] = colour[1] * shade;
    image.data[index * 4 + 2] = colour[2] * shade;
    image.data[index * 4 + 3] = 255;
  }
  context.putImageData(image, 0, 0);
  const random = painterRandom(seed + 4);
  for (let floor = 0; floor < 4; floor += 1) {
    for (let column = 0; column < 5; column += 1) {
      const left = 14 + column * 48;
      const top = 18 + floor * 62;
      context.fillStyle = "rgba(14,16,18,0.95)";
      context.fillRect(left, top, 28, 36);
      if (random() < 0.3) {
        context.fillStyle = "rgba(170,190,200,0.5)";
        context.fillRect(left + 2, top + 2, 12, 14);
      }
      context.fillStyle = "rgba(255,255,255,0.12)";
      context.fillRect(left - 3, top + 36, 34, 3);
    }
  }
  return canvas;
}

// Pale Vex stone with a faint circuit grid of panel lines and dark water
// stains running down, 256 x 256.
function paintVexPanels(seed) {
  const canvas = newCanvas(256, 256);
  const context = canvas.getContext("2d");
  const field = noiseField(256, 6, 4, seed, false);
  paintRamp(canvas, field, "#b8c4ba", "#e6ece3", 0.8);
  const random = painterRandom(seed + 2);
  context.strokeStyle = "rgba(110,124,116,0.75)";
  context.lineWidth = 2;
  for (let line = 0; line < 14; line += 1) {
    const isAcross = random() < 0.5;
    const position = Math.floor(random() * 8) * 32 + 16;
    const start = Math.floor(random() * 6) * 32;
    const length = 48 + Math.floor(random() * 4) * 32;
    context.beginPath();
    if (isAcross) {
      context.moveTo(start, position);
      context.lineTo(start + length, position);
    } else {
      context.moveTo(position, start);
      context.lineTo(position, start + length);
    }
    context.stroke();
  }
  for (let streak = 0; streak < 26; streak += 1) {
    const left = random() * 256;
    const gradient = context.createLinearGradient(0, 0, 0, 256);
    gradient.addColorStop(0, "rgba(60,72,66,0.32)");
    gradient.addColorStop(1, "rgba(60,72,66,0)");
    context.fillStyle = gradient;
    context.fillRect(left, 0, 2 + random() * 6, 80 + random() * 176);
  }
  return canvas;
}

// The Hive cathedral's pale wall with thin dark Gothic arches, 256 x 256.
function paintHiveFront(seed) {
  const canvas = newCanvas(256, 256);
  const context = canvas.getContext("2d");
  const field = noiseField(256, 5, 4, seed, false);
  paintRamp(canvas, field, "#c8d2bc", "#eef3e6", 0.7);
  context.strokeStyle = "rgba(70,84,66,0.65)";
  context.lineWidth = 2;
  for (let column = 0; column < 8; column += 1) {
    const left = column * 32 + 6;
    context.beginPath();
    context.moveTo(left, 256);
    context.lineTo(left, 120);
    context.quadraticCurveTo(left, 92, left + 10, 78);
    context.quadraticCurveTo(left + 20, 92, left + 20, 120);
    context.lineTo(left + 20, 256);
    context.stroke();
    context.fillStyle = "rgba(40,52,40,0.5)";
    context.fillRect(left + 7, 140, 6, 90);
  }
  context.fillStyle = "rgba(70,84,66,0.4)";
  context.fillRect(0, 40, 256, 4);
  return canvas;
}

// The ground's packed variation map (linear, tiling, 128 px): red is very
// broad patches (where bare dirt shows), green medium patches (the shore
// band's ragged edge) and blue the finer light-and-dark mottling that hides
// the tiling of the ground textures. One sample gives all three.
function paintGroundMacro(seed) {
  const size = 128;
  const canvas = newCanvas(size, size);
  const context = canvas.getContext("2d");
  const broad = noiseField(size, 2, 3, seed + 11, false);
  const medium = noiseField(size, 4, 3, seed + 23, false);
  const fine = noiseField(size, 10, 3, seed + 37, false);
  const image = context.createImageData(size, size);
  for (let index = 0; index < size * size; index += 1) {
    image.data[index * 4] = Math.round(broad[index] * 255);
    image.data[index * 4 + 1] = Math.round(medium[index] * 255);
    image.data[index * 4 + 2] = Math.round(fine[index] * 255);
    image.data[index * 4 + 3] = 255;
  }
  context.putImageData(image, 0, 0);
  return canvas;
}

// A soft cloud-like texture for mist and haze (60 soft blobs, wrapping).
function paintMist(seed) {
  const canvas = newCanvas(256, 256);
  const context = canvas.getContext("2d");
  const random = painterRandom(seed);
  for (let blob = 0; blob < 60; blob += 1) {
    const centreX = random() * 256;
    const centreY = random() * 256;
    const radius = 22 + random() * 46;
    for (const shiftX of [-256, 0, 256]) {
      for (const shiftY of [-256, 0, 256]) {
        const gradient = context.createRadialGradient(centreX + shiftX, centreY + shiftY, 0, centreX + shiftX, centreY + shiftY, radius);
        gradient.addColorStop(0, "rgba(255,255,255,0.22)");
        gradient.addColorStop(1, "rgba(255,255,255,0)");
        context.fillStyle = gradient;
        context.fillRect(0, 0, 256, 256);
      }
    }
  }
  return canvas;
}

// A flat-bottomed cumulus cloud for sprites (a cloud sea), from stack-game's
// clouds.js idea: overlapping soft puffs, lit on top.
function paintCloud(seed) {
  const canvas = newCanvas(256, 128);
  const context = canvas.getContext("2d");
  const random = painterRandom(seed);
  for (let puff = 0; puff < 26; puff += 1) {
    const centreX = 30 + random() * 196;
    const centreY = 58 + random() * 40 - Math.sin(((centreX - 30) / 196) * Math.PI) * 26;
    const radius = 18 + random() * 26;
    const gradient = context.createRadialGradient(centreX, centreY - radius * 0.3, 0, centreX, centreY, radius);
    gradient.addColorStop(0, "rgba(255,255,255,0.75)");
    gradient.addColorStop(0.6, "rgba(232,240,240,0.45)");
    gradient.addColorStop(1, "rgba(220,230,232,0)");
    context.fillStyle = gradient;
    context.beginPath();
    context.arc(centreX, centreY, radius, 0, Math.PI * 2);
    context.fill();
  }
  // Flatten the underside.
  context.globalCompositeOperation = "destination-out";
  const bottom = context.createLinearGradient(0, 96, 0, 120);
  bottom.addColorStop(0, "rgba(0,0,0,0)");
  bottom.addColorStop(1, "rgba(0,0,0,1)");
  context.fillStyle = bottom;
  context.fillRect(0, 96, 256, 32);
  context.globalCompositeOperation = "source-over";
  return canvas;
}

// A soft round puff of spray for sprites: a few overlapping blobs inside a
// radial fade, so its edges are always clear (unlike the tiling mist).
function paintPuff(seed) {
  const canvas = newCanvas(128, 128);
  const context = canvas.getContext("2d");
  const random = painterRandom(seed);
  for (let blob = 0; blob < 7; blob += 1) {
    const centreX = 64 + (random() - 0.5) * 34;
    const centreY = 64 + (random() - 0.5) * 26;
    const radius = 26 + random() * 18;
    const gradient = context.createRadialGradient(centreX, centreY, 0, centreX, centreY, radius);
    gradient.addColorStop(0, "rgba(255,255,255,0.5)");
    gradient.addColorStop(0.55, "rgba(255,255,255,0.22)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    context.fillStyle = gradient;
    context.beginPath();
    context.arc(centreX, centreY, radius, 0, Math.PI * 2);
    context.fill();
  }
  // Fade the whole puff out well before the edge of the square.
  context.globalCompositeOperation = "destination-in";
  const edge = context.createRadialGradient(64, 64, 20, 64, 64, 62);
  edge.addColorStop(0, "rgba(0,0,0,1)");
  edge.addColorStop(1, "rgba(0,0,0,0)");
  context.fillStyle = edge;
  context.fillRect(0, 0, 128, 128);
  context.globalCompositeOperation = "source-over";
  return canvas;
}

// A light shaft: a soft vertical beam, bright in the middle, fading out at
// the sides and toward the bottom.
function paintLightShaft() {
  const canvas = newCanvas(64, 256);
  const context = canvas.getContext("2d");
  const across = context.createLinearGradient(0, 0, 64, 0);
  across.addColorStop(0, "rgba(255,255,255,0)");
  across.addColorStop(0.5, "rgba(255,255,255,1)");
  across.addColorStop(1, "rgba(255,255,255,0)");
  context.fillStyle = across;
  context.fillRect(0, 0, 64, 256);
  context.globalCompositeOperation = "destination-in";
  const down = context.createLinearGradient(0, 0, 0, 256);
  down.addColorStop(0, "rgba(0,0,0,1)");
  down.addColorStop(1, "rgba(0,0,0,0)");
  context.fillStyle = down;
  context.fillRect(0, 0, 64, 256);
  context.globalCompositeOperation = "source-over";
  return canvas;
}

/* ------------------------------------------------------------------ */
/* The kit                                                              */
/* ------------------------------------------------------------------ */

// Makes one pond's texture kit. Every method returns a Three.js texture
// (sRGB, mipmapped) and remembers it, so kit.dispose() frees them all when
// the pond goes. `quality` picks the painted size of the tiling textures.
// `maximumAnisotropy` is the renderer's limit; only the ground textures use
// anisotropic filtering.
export function createTextureKit(THREE, quality, maximumAnisotropy) {
  // 1024 px on high was measured too slow to paint (about 1.4 s a pond).
  let size = 512;
  if (quality === "low") {
    size = 256;
  }
  let groundAnisotropy = GROUND_ANISOTROPY[quality];
  if (maximumAnisotropy !== undefined) {
    groundAnisotropy = Math.min(groundAnisotropy, maximumAnisotropy);
  }
  const made = [];

  // Wraps a canvas as a texture; tiling ones repeat.
  function wrap(canvas, isTiling) {
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    // No anisotropic filtering here; ground() turns it on for its own.
    texture.anisotropy = 1;
    if (isTiling) {
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.RepeatWrapping;
    } else {
      texture.wrapS = THREE.ClampToEdgeWrapping;
      texture.wrapT = THREE.ClampToEdgeWrapping;
    }
    made.push(texture);
    return texture;
  }

  // A tiling ground texture: wrapped, with the tier's anisotropy.
  function wrapGround(canvas) {
    const texture = wrap(canvas, true);
    texture.anisotropy = groundAnisotropy;
    return texture;
  }

  return {
    size,
    // Grass, bare dirt, mud and rock for the ground and rocks, in the
    // pond's palette (see POND_SETTINGS in scene-ponds.js).
    ground(palette, seed) {
      const key = palette.grassLow + palette.dirtLow + palette.mudLow + palette.rockLow + "/" + size + "/" + seed;
      return {
        grass: wrapGround(cachedCanvas("grass/" + key, function paint() { return paintGrass(size, palette, seed); })),
        dirt: wrapGround(cachedCanvas("dirt/" + key, function paint() { return paintDirt(size, palette, seed); })),
        mud: wrapGround(cachedCanvas("mud/" + key, function paint() { return paintMud(size, palette, seed); })),
        rock: wrapGround(cachedCanvas("rock/" + key, function paint() { return paintRock(size, palette, seed); })),
        moss: wrapGround(cachedCanvas("moss/" + palette.moss + "/" + size + "/" + seed, function paint() { return paintMoss(size, palette, seed); })),
        macro: this.groundMacro(seed),
      };
    },
    // A spruce branch card (alpha), from two greens.
    needleCard(colours, seed) {
      return wrap(cachedCanvas("needles/" + colours.join() + "/" + seed, function paint() { return paintNeedleCard(colours, seed); }), false);
    },
    // A leafy clump card (alpha) in the given colours.
    foliageCard(colours, seed) {
      return wrap(cachedCanvas("foliage/" + colours.join() + "/" + seed, function paint() { return paintFoliageCard(colours, seed); }), false);
    },
    // Hanging moss strands (alpha) in one colour.
    hangingMoss(colour, seed) {
      return wrap(cachedCanvas("moss-strands/" + colour + "/" + seed, function paint() { return paintHangingMoss(colour, seed); }), false);
    },
    // A far spruce silhouette (alpha) from a dark and a light green.
    spruceSilhouette(colours, seed) {
      return wrap(cachedCanvas("spruce-far/" + colours.join() + "/" + seed, function paint() { return paintSpruceSilhouette(colours, seed); }), false);
    },
    // A building front: "church", "apartment", "vex" or "hive".
    facade(kind, seed) {
      let painter = paintHiveFront;
      if (kind === "church") {
        painter = paintChurchFront;
      } else if (kind === "apartment") {
        painter = paintApartmentFront;
      } else if (kind === "vex") {
        painter = paintVexPanels;
      }
      return wrap(cachedCanvas("facade/" + kind + "/" + seed, function paint() { return painter(seed); }), true);
    },
    // The ground's packed variation map (linear; see paintGroundMacro).
    groundMacro(seed) {
      const texture = wrap(cachedCanvas("ground-macro/" + seed, function paint() { return paintGroundMacro(seed); }), true);
      texture.colorSpace = "";
      return texture;
    },
    // Soft mist for haze planes (white, tiling; tint with the material colour).
    mist(seed) {
      const texture = wrap(cachedCanvas("mist/" + seed, function paint() { return paintMist(seed); }), true);
      texture.colorSpace = "";
      return texture;
    },
    // A soft round puff of spray for sprites (white; fades out at its edges).
    puff(seed) {
      return wrap(cachedCanvas("puff/" + seed, function paint() { return paintPuff(seed); }), false);
    },
    // A cumulus sprite (white; tint with the material colour).
    cloud(seed) {
      return wrap(cachedCanvas("cloud/" + seed, function paint() { return paintCloud(seed); }), false);
    },
    // A soft beam of light (white; tint with the material colour).
    lightShaft() {
      return wrap(cachedCanvas("shaft", paintLightShaft), false);
    },
    // Frees every texture this kit made (the painted canvases stay cached).
    dispose() {
      for (const texture of made) {
        texture.dispose();
      }
      made.length = 0;
    },
  };
}

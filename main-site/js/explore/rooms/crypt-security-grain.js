// Explore, Restricted: the grain of the ice and the snow, worked out once while
// loading and kept in three small textures that repeat without a seam. Each
// holds the slope of its little hills in red and green, their height in blue
// and something of its own in alpha:
//   ice     flat chips, fine drawn-out lines; alpha: white cracks
//   strands the snow the wind has combed up the roof; alpha: broad patches
//   drifts  crusts and small crests on the open snow; alpha: broken crumbs
const SIZES = { low: 256, medium: 512, high: 1024 };

// One fixed number from 0 to 1 for a whole-numbered place and a seed.
function hashAt(x, y, seed) {
  let mixed = Math.imul(x + 17, 374761393) + Math.imul(y + 31, 668265263) + Math.imul(seed + 7, 974634777);
  mixed = Math.imul(mixed ^ (mixed >>> 13), 1274126177);
  mixed = Math.imul(mixed ^ (mixed >>> 16), 1911520717);
  return ((mixed ^ (mixed >>> 15)) >>> 0) / 4294967296;
}

// A whole number brought back between 0 and `count`.
function wrapped(value, count) {
  return ((value % count) + count) % count;
}

// Smooth hills from 0 to 1 that repeat after `wide` and `tall` steps.
function noiseAt(x, y, wide, tall, seed) {
  const cellX = Math.floor(x);
  const cellY = Math.floor(y);
  const partX = x - cellX;
  const partY = y - cellY;
  const easeX = partX * partX * (3 - 2 * partX);
  const easeY = partY * partY * (3 - 2 * partY);
  const left = wrapped(cellX, wide);
  const right = wrapped(cellX + 1, wide);
  const low = wrapped(cellY, tall);
  const high = wrapped(cellY + 1, tall);
  const first = hashAt(left, low, seed) * (1 - easeX) + hashAt(right, low, seed) * easeX;
  const second = hashAt(left, high, seed) * (1 - easeX) + hashAt(right, high, seed) * easeX;
  return first * (1 - easeY) + second * easeY;
}

// Hills with sharp crests from 0 to 1.
function crestAt(x, y, wide, tall, seed) {
  return 1 - Math.abs(noiseAt(x, y, wide, tall, seed) * 2 - 1);
}

// Flat chips: which one a place lies on, as its height, and how near it is to
// the crack between two of them. `count` chips lie along each side.
function chipAt(x, y, count, seed, answer) {
  const placeX = x * count;
  const placeY = y * count;
  const cellX = Math.floor(placeX);
  const cellY = Math.floor(placeY);
  let nearest = 9;
  let second = 9;
  let owner = 0;
  let other = 0;
  for (let stepY = -1; stepY <= 1; stepY += 1) {
    for (let stepX = -1; stepX <= 1; stepX += 1) {
      const seedX = wrapped(cellX + stepX, count);
      const seedY = wrapped(cellY + stepY, count);
      const awayX = cellX + stepX + hashAt(seedX, seedY, seed) - placeX;
      const awayY = cellY + stepY + hashAt(seedX, seedY, seed + 1) - placeY;
      const away = Math.hypot(awayX, awayY);
      if (away < nearest) {
        second = nearest;
        other = owner;
        nearest = away;
        owner = hashAt(seedX, seedY, seed + 2);
        const tiltX = hashAt(seedX, seedY, seed + 3) - 0.5;
        const tiltY = hashAt(seedX, seedY, seed + 4) - 0.5;
        answer.height = (awayX * tiltX + awayY * tiltY) / count + (owner - 0.5) * 0.004;
      } else if (away < second) {
        second = away;
        other = hashAt(seedX, seedY, seed + 2);
      }
    }
  }
  answer.owner = owner;
  answer.gap = second - nearest;
  // Only some of the borders have cracked open.
  answer.isOpen = (owner * 7.3 + other * 7.3) % 1 > 0.70;
}

// One chip's answer is used again and again, so that nothing new is made.
const CHIP = { height: 0, owner: 0, gap: 0, isOpen: false };

// The ice at a place from 0 to 1: [height in tiles, tone, white cracks].
function iceAt(x, y, sums) {
  const bendX = x + (noiseAt(x * 5, y * 5, 5, 5, 40) - 0.5) * 0.05;
  const bendY = y + (noiseAt(x * 5, y * 5, 5, 5, 41) - 0.5) * 0.05;
  chipAt(bendX, bendY, 3, 50, CHIP);
  let height = CHIP.height * 0.36;
  let tone = 0.5 + (CHIP.owner - 0.5) * 0.30;
  const isBroken = noiseAt(x * 18, y * 18, 18, 18, 44);
  let crack = 0;
  if (CHIP.isOpen) {
    crack = Math.max(0, 1 - CHIP.gap / 0.022) * (0.35 + isBroken);
  }
  // Smaller chips, only in some parts.
  chipAt(bendX + 0.13, bendY + 0.27, 9, 60, CHIP);
  const chipped = Math.min(1, Math.max(0, (noiseAt(x * 3, y * 3, 3, 3, 45) - 0.52) * 5));
  height += CHIP.height * 0.5 * chipped;
  tone += (CHIP.owner - 0.5) * 0.24 * chipped;
  if (CHIP.isOpen) {
    crack = Math.max(crack, Math.max(0, 1 - CHIP.gap / 0.05) * chipped * isBroken);
  }
  // Fine lines, all drawn the same way, and a little roughness.
  const line = noiseAt((x + y) * 96, y * 6, 96, 6, 46);
  const line2 = noiseAt((x + y) * 40, y * 4, 40, 4, 47);
  const rough = noiseAt(x * 64, y * 64, 64, 64, 48);
  height += (line * 0.4 + line2) * 0.0024 + rough * 0.0011;
  tone += (line - 0.5) * 0.10 + (line2 - 0.5) * 0.16 + (noiseAt(x * 7, y * 7, 7, 7, 49) - 0.5) * 0.34 + (rough - 0.5) * 0.10;
  // Creases drawn out across it, white where they catch the light.
  const creased = crestAt((bendX + bendY) * 11, bendY * 3 + 0.3, 11, 3, 70);
  const crease = Math.max(0, creased - 0.90) * 9 * noiseAt(x * 6, y * 6, 6, 6, 71);
  height += crease * 0.006;
  tone += crease * 0.40;
  sums[0] = height;
  sums[1] = tone;
  sums[2] = Math.min(1, Math.max(crack, crease * 0.42));
}

// Snow combed upwards: strands that curl like flames.
function strandsAt(x, y, sums) {
  const bend = (noiseAt(x * 4, y * 3, 4, 3, 1) - 0.5) * 0.30 + (noiseAt(x * 9, y * 6, 9, 6, 2) - 0.5) * 0.10;
  const lift = (noiseAt(x * 6, y * 5, 6, 5, 3) - 0.5) * 0.16;
  const across = x + bend;
  const up = y + lift;
  const broad = crestAt(across * 9, up * 4, 9, 4, 4);
  const thin = crestAt(across * 22 + 0.5, up * 8, 22, 8, 5);
  const hair = crestAt(across * 52, up * 14, 52, 14, 6);
  sums[0] = broad * broad * 0.016 + thin * 0.0060 + hair * 0.0016;
  sums[1] = broad * broad * 0.62 + thin * 0.28 + hair * 0.10;
  sums[2] = noiseAt(x * 5, y * 5, 5, 5, 7) * 0.65 + noiseAt(x * 13, y * 13, 13, 13, 8) * 0.35;
}

// Open snow: soft hollows between crests, finer crust on them, a few crumbs.
function driftsAt(x, y, sums) {
  const bendX = (noiseAt(x * 5, y * 5, 5, 5, 20) - 0.5) * 0.16;
  const bendY = (noiseAt(x * 5, y * 5, 5, 5, 21) - 0.5) * 0.16;
  const broad = crestAt((x + bendX) * 5, (y + bendY) * 9, 5, 9, 22);
  const small = crestAt((x + bendX) * 13, (y + bendY) * 22, 13, 22, 23);
  const fine = noiseAt(x * 60, y * 60, 60, 60, 24);
  const place = noiseAt(x * 3, y * 3, 3, 3, 25);
  const crumbs = Math.max(0, noiseAt(x * 90, y * 90, 90, 90, 26) - 0.72) * 3.5 * Math.max(0, place * 2 - 0.9);
  sums[0] = broad ** 2 * 0.0105 + small * small * 0.0034 * (0.3 + place) + fine * 0.0006 + crumbs * 0.0014;
  sums[1] = broad * broad * 0.7 + small * 0.3;
  sums[2] = Math.min(1, crumbs);
}

// One texture out of a function that fills in [height, tone, extra]. `steepness`
// says how strongly its slopes count, `most` the steepest it may get.
function makeTexture(THREE, size, readAt, steepness, most) {
  const heights = new Float32Array(size * size);
  // Kept as plain picture data, which a canvas would spoil: its alpha isn't one.
  const picture = new ImageData(size, size);
  const { data } = picture;
  const sums = [0, 0, 0];
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const index = row * size + column;
      readAt(column / size, row / size, sums);
      heights[index] = sums[0];
      data[index * 4 + 2] = Math.min(255, Math.max(0, sums[1] * 255));
      data[index * 4 + 3] = Math.min(255, sums[2] * 255);
    }
  }
  // A slope that is no step: where two chips meet there is an edge, not a line.
  function limited(slope) {
    return Math.min(most, Math.max(-most, slope));
  }
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const index = row * size + column;
      const across = heights[row * size + ((column + 1) % size)] - heights[row * size + ((column + size - 1) % size)];
      const up = heights[((row + 1) % size) * size + column] - heights[((row + size - 1) % size) * size + column];
      data[index * 4] = Math.min(255, Math.max(0, 128 - limited(across * size * 0.5 * steepness) * 127));
      data[index * 4 + 1] = Math.min(255, Math.max(0, 128 - limited(up * size * 0.5 * steepness) * 127));
    }
  }
  const texture = new THREE.CanvasTexture(picture);
  texture.flipY = false;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

// The three textures; `rest` lets the page breathe between them.
export async function createGrain(THREE, quality, rest) {
  const size = SIZES[quality];
  const ice = makeTexture(THREE, size, iceAt, 1.6, 0.42);
  await rest();
  const strands = makeTexture(THREE, size, strandsAt, 1.1, 0.9);
  await rest();
  const drifts = makeTexture(THREE, size, driftsAt, 1.6, 0.8);
  await rest();
  return { ice, strands, drifts };
}

// The painted surfaces of Hexahedron's room, made in the browser: the worn plaster every
// block is covered with, and the fine circle-and-line carvings on some of their ends.

// A random number maker that always gives the same numbers for the same seed.
export function seededRandom(seed) {
  let state = seed % 4294967296;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

// One value per corner of a grid that repeats every `period` cells.
function makeLattice(random, period) {
  return Float32Array.from({ length: period * period }, () => {
    return random();
  });
}

// Smooth noise from a lattice, from 0 to 1. x and y count cells.
function latticeNoise(lattice, period, x, y) {
  const left = Math.floor(x);
  const top = Math.floor(y);
  const across = x - left;
  const down = y - top;
  const easeAcross = across * across * (3 - 2 * across);
  const easeDown = down * down * (3 - 2 * down);
  const column = left % period;
  const row = top % period;
  const nextColumn = (column + 1) % period;
  const nextRow = (row + 1) % period;
  const upper = lattice[row * period + column] * (1 - easeAcross) + lattice[row * period + nextColumn] * easeAcross;
  const lower = lattice[nextRow * period + column] * (1 - easeAcross) + lattice[nextRow * period + nextColumn] * easeAcross;
  return upper * (1 - easeDown) + lower * easeDown;
}

// Layers of finer and finer noise in one picture that repeats at its edges.
function layeredPicture(random, size, startPeriod, layers) {
  const picture = new Float32Array(size * size);
  let share = 0.5;
  let total = 0;
  for (let layer = 0; layer < layers; layer += 1) {
    const period = startPeriod * 2 ** layer;
    const lattice = makeLattice(random, period);
    const step = period / size;
    for (let row = 0; row < size; row += 1) {
      for (let column = 0; column < size; column += 1) {
        picture[row * size + column] += latticeNoise(lattice, period, column * step, row * step) * share;
      }
    }
    total += share;
    share *= 0.55;
  }
  for (let index = 0; index < picture.length; index += 1) {
    picture[index] /= total;
  }
  return picture;
}

function clamp(value) {
  return Math.min(Math.max(value, 0), 1);
}

// The plaster, as data in the colours of one picture: red is how pale it is, green its
// height (for the light), blue where it has flaked off, all from 0 to 1.
function paintPlaster(size) {
  const random = seededRandom(7411);
  const broad = layeredPicture(random, size, 3, 5);
  const fine = layeredPicture(random, size, 24, 4);
  const cracks = layeredPicture(random, size, 5, 5);
  const flakes = layeredPicture(random, size, 6, 6);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  const image = context.createImageData(size, size);
  for (let index = 0; index < size * size; index += 1) {
    // A crack runs wherever one of the pictures crosses its middle value.
    const crack = clamp(1 - Math.abs(cracks[index] - 0.5) * 130) * clamp((broad[index] - 0.53) * 9);
    const flake = clamp((flakes[index] - 0.66) * 26);
    const pale = 0.62 + (broad[index] - 0.5) * 0.75 + (fine[index] - 0.5) * 0.34 - crack * 0.35 - flake * 0.2;
    const height = 0.55 + (broad[index] - 0.5) * 0.5 + (fine[index] - 0.5) * 0.5 - crack * 0.35 - flake * 0.45;
    image.data[index * 4] = clamp(pale) * 255;
    image.data[index * 4 + 1] = clamp(height) * 255;
    image.data[index * 4 + 2] = flake * 255;
    image.data[index * 4 + 3] = 255;
  }
  context.putImageData(image, 0, 0);
  // Pits and scratches.
  context.globalCompositeOperation = "multiply";
  for (let index = 0; index < 900; index += 1) {
    const radius = 0.4 + random() ** 3 * 2.6;
    context.fillStyle = "rgba(150, 90, 255, 0.55)";
    context.beginPath();
    context.ellipse(random() * size, random() * size, radius, radius * (0.5 + random()), random() * 3, 0, Math.PI * 2);
    context.fill();
  }
  return canvas;
}

// The carvings: thin rings, chords and spokes as on a star chart. Red is the cut lines.
function paintCarving(size) {
  const random = seededRandom(90210);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  context.fillStyle = "#000";
  context.fillRect(0, 0, size, size);
  context.strokeStyle = "#f00";
  context.lineCap = "round";
  // One ring with a few more inside, some of them only part of the way round.
  function ringsAt(x, y, radius, count) {
    for (let ring = 0; ring < count; ring += 1) {
      const start = random() * Math.PI * 2;
      const length = Math.PI * (0.7 + random() * 1.6);
      context.lineWidth = size * (0.0022 + random() * 0.003);
      context.beginPath();
      context.arc(x, y, radius * (1 - ring / (count + 0.6)), start, start + length);
      context.stroke();
    }
  }
  context.lineWidth = size * 0.006;
  context.strokeRect(size * 0.05, size * 0.05, size * 0.9, size * 0.9);
  ringsAt(size * 0.42, size * 0.46, size * 0.33, 5);
  ringsAt(size * 0.74, size * 0.72, size * 0.19, 4);
  ringsAt(size * 0.72, size * 0.22, size * 0.13, 3);
  ringsAt(size * 0.2, size * 0.82, size * 0.1, 3);
  for (let line = 0; line < 13; line += 1) {
    const angle = random() * Math.PI * 2;
    context.lineWidth = size * (0.002 + random() * 0.002);
    context.beginPath();
    context.moveTo(size * 0.42 + Math.cos(angle) * size * 0.06, size * 0.46 + Math.sin(angle) * size * 0.06);
    context.lineTo(size * 0.42 + Math.cos(angle) * size * (0.3 + random() * 0.3), size * 0.46 + Math.sin(angle) * size * (0.3 + random() * 0.3));
    context.stroke();
  }
  return canvas;
}

// Makes the textures. `detail` is 1, or less for a slower device.
export function createPictures(THREE, { detail }) {
  const plaster = new THREE.CanvasTexture(paintPlaster(Math.round(1024 * detail)));
  plaster.wrapS = THREE.RepeatWrapping;
  plaster.wrapT = THREE.RepeatWrapping;
  plaster.anisotropy = 8;
  const carving = new THREE.CanvasTexture(paintCarving(Math.round(512 * detail)));
  carving.anisotropy = 4;
  return {
    plaster,
    carving,
    dispose() {
      plaster.dispose();
      carving.dispose();
    },
  };
}

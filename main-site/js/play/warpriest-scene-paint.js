// Warpriest: small tools for all its files (see warpriest-scene.js): numbers, noise, the marks on the monoliths and a soft
// round dot. The surfaces themselves are painted in warpriest-scene-surfaces.js.

// How many random numbers wide and high the table behind the noise is.
export const NOISE_SIZE = 256;

// A small random number maker that always gives the same numbers for a seed.
export function makeRandom(seed) {
  let state = seed;
  return function nextNumber() {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

// The least and most a value may be.
export function clamp(value, lowest, highest) {
  return Math.max(lowest, Math.min(highest, value));
}

// Goes softly from 0 to 1 while value goes from start to end.
export function smoothStep(start, end, value) {
  const share = clamp((value - start) / (end - start), 0, 1);
  return share * share * (3 - 2 * share);
}

// Makes the noise every surface is dirtied with. Returns { at, cloud, table }, where table is the numbers it is made of. at(x, y, wide, high) and
// cloud(...) give 0 to 1 and repeat after `wide` and `high` units (whole powers of two, up to 256), so
// painted tiles join up without a seam.
export function makeNoise(seed) {
  const random = makeRandom(seed);
  const table = new Float32Array(NOISE_SIZE * NOISE_SIZE);
  for (let index = 0; index < table.length; index += 1) {
    table[index] = random();
  }

  // Smooth noise with one bump per unit.
  function at(x, y, wide = NOISE_SIZE, high = NOISE_SIZE) {
    const left = Math.floor(x);
    const top = Math.floor(y);
    let across = x - left;
    let down = y - top;
    across = across * across * (3 - 2 * across);
    down = down * down * (3 - 2 * down);
    const firstRow = (top & (high - 1)) * NOISE_SIZE;
    const secondRow = ((top + 1) & (high - 1)) * NOISE_SIZE;
    const firstColumn = left & (wide - 1);
    const secondColumn = (left + 1) & (wide - 1);
    const upper = table[firstRow + firstColumn] * (1 - across) + table[firstRow + secondColumn] * across;
    const lower = table[secondRow + firstColumn] * (1 - across) + table[secondRow + secondColumn] * across;
    return upper * (1 - down) + lower * down;
  }

  // Four sizes of noise on top of each other. The finest stops at the table's own size.
  function cloud(x, y, wide = NOISE_SIZE / 8, high = NOISE_SIZE / 8) {
    return at(x, y, wide, high) * 0.5 + at(x * 2 + 17, y * 2 + 31, wide * 2, high * 2) * 0.26 + at(x * 4 + 53, y * 4 + 7, wide * 4, high * 4) * 0.15 + at(x * 8 + 5, y * 8 + 71, wide * 8, high * 8) * 0.09;
  }

  return { at, cloud, table };
}

function newCanvas(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

// The marks on the front of a monolith, white on nothing: a circle split at its sides with a
// wedge through it, and three columns of signs below. The picture is 1 wide and 2.6 high.
export function paintMarks(width) {
  const canvas = newCanvas(width, Math.round(width * 2.6));
  const pen = canvas.getContext("2d");
  pen.scale(width / 100, width / 100);
  pen.strokeStyle = "#ffffff";
  pen.fillStyle = "#ffffff";
  pen.lineCap = "round";

  // A stroke that is thick at one end and runs out to a point at the other, along `places`.
  function stroke(places, thickness) {
    pen.beginPath();
    places.forEach(([x, y], index) => {
      const share = index / (places.length - 1);
      const half = thickness * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, share + 0.25)));
      if (index === 0) {
        pen.moveTo(x, y - half);
      } else {
        pen.lineTo(x, y - half);
      }
    });
    for (let index = places.length - 1; index >= 0; index -= 1) {
      const share = index / (places.length - 1);
      const half = thickness * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, share + 0.25)));
      pen.lineTo(places[index][0], places[index][1] + half);
    }
    pen.fill();
  }
  // Two shallow bows, one over the other, and a wedge between them that starts at the left.
  for (const side of [-1, 1]) {
    const bow = [];
    for (let step = 0; step <= 16; step += 1) {
      const angle = (0.12 + (step / 16) * 0.76) * Math.PI;
      bow.push([50 - Math.cos(angle) * 27, 34 + side * (Math.sin(angle) * 23)]);
    }
    stroke(bow, 1.9);
  }
  pen.beginPath();
  pen.moveTo(27, 33.5);
  pen.lineTo(70, 29);
  pen.lineTo(28, 40);
  pen.fill();

  // One sign: a crossbar, a stem in two halves, and whiskers above and below it.
  function sign(x, y, hasTop, hasBottom) {
    pen.lineWidth = 2.1;
    pen.beginPath();
    pen.moveTo(x - 9, y);
    pen.lineTo(x + 9, y);
    pen.moveTo(x - 2, y - 7);
    pen.lineTo(x - 2, y + 6);
    pen.moveTo(x + 2, y - 7);
    pen.lineTo(x + 2, y + 6);
    if (hasTop) {
      pen.moveTo(x - 8, y - 8);
      pen.lineTo(x - 4, y - 3);
      pen.moveTo(x + 8, y - 8);
      pen.lineTo(x + 4, y - 3);
    } else {
      pen.moveTo(x - 7, y - 4);
      pen.lineTo(x + 7, y - 4);
    }
    if (hasBottom) {
      pen.moveTo(x - 4, y + 3);
      pen.lineTo(x - 9, y + 9);
      pen.moveTo(x + 4, y + 3);
      pen.lineTo(x + 9, y + 9);
    } else {
      pen.moveTo(x - 7, y + 5);
      pen.lineTo(x + 7, y + 5);
    }
    pen.stroke();
  }
  sign(20, 92, false, false);
  sign(20, 121, true, true);
  sign(50, 121, false, true);
  sign(50, 150, true, true);
  sign(50, 179, true, true);
  sign(80, 92, false, true);
  sign(80, 121, true, true);
  sign(80, 150, true, true);
  return canvas;
}

// A soft white dot for glows, sparks and the shadows under feet.
export function paintDot(size) {
  const canvas = newCanvas(size, size);
  const pen = canvas.getContext("2d");
  const half = size / 2;
  const shade = pen.createRadialGradient(half, half, 0, half, half, half);
  shade.addColorStop(0, "rgba(255, 255, 255, 1)");
  shade.addColorStop(0.25, "rgba(255, 255, 255, 0.55)");
  shade.addColorStop(0.6, "rgba(255, 255, 255, 0.13)");
  shade.addColorStop(1, "rgba(255, 255, 255, 0)");
  pen.fillStyle = shade;
  pen.fillRect(0, 0, size, size);
  return canvas;
}

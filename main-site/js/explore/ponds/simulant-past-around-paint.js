// Explore: the painted pictures of the Simulant Past: Vex stone with its thin broken
// lines of light, black rock, brown earth, ribbed red bark, gold grass, sand, fallen
// blossom, the two kinds of cylinder, and the cut-out leaves, flowers and vines.
//
// They are made as plain bytes, so that a see-through pixel keeps its colour: a canvas
// turns those black, and far trees would then be black stripes on small screens. Where
// a picture has light in it, its alpha says how much.

import { seededRandom } from "../../fishing/fish-models.js";
import { countFor } from "../../fishing/scene-parts.js";
import { smoothStep } from "../../fishing/scene-terrain.js";

/* ------------------------------------------------------------------ */
/* Helpers                                                              */
/* ------------------------------------------------------------------ */

// Turns bytes (red, green, blue, alpha) into a picture for the graphics chip.
export function pictureFromBytes(THREE, bytes, width, height, isTiling, isColour = true) {
  const picture = new THREE.CanvasTexture({ data: bytes, width, height });
  picture.isDataTexture = true;
  picture.flipY = false;
  picture.anisotropy = 4;
  if (isColour) {
    picture.colorSpace = THREE.SRGBColorSpace;
  }
  if (isTiling) {
    picture.wrapS = THREE.RepeatWrapping;
    picture.wrapT = THREE.RepeatWrapping;
  }
  picture.needsUpdate = true;
  return picture;
}

// Noise that comes round again after `period` units, for pictures that tile.
function makeLoopNoise(seed) {
  const random = seededRandom(seed);
  const numbers = new Float32Array(4096);
  for (let index = 0; index < numbers.length; index += 1) {
    numbers[index] = random();
  }
  function numberAt(column, row, period) {
    const across = ((column % period) + period) % period;
    const down = ((row % period) + period) % period;
    return numbers[(across * 71 + down * 1301 + period * 17) & 4095];
  }
  function single(across, down, period) {
    const column = Math.floor(across);
    const row = Math.floor(down);
    let shareX = across - column;
    let shareY = down - row;
    shareX = shareX * shareX * (3 - 2 * shareX);
    shareY = shareY * shareY * (3 - 2 * shareY);
    const top = numberAt(column, row, period) * (1 - shareX) + numberAt(column + 1, row, period) * shareX;
    const bottom = numberAt(column, row + 1, period) * (1 - shareX) + numberAt(column + 1, row + 1, period) * shareX;
    return top + (bottom - top) * shareY;
  }
  // `across` and `down` run from 0 to 1 over the picture.
  return function loopNoise(across, down, period, layers) {
    let total = 0;
    let weight = 0;
    let share = 1;
    let size = period;
    for (let layer = 0; layer < layers; layer += 1) {
      total += single(across * size, down * size, size) * share;
      weight += share;
      share *= 0.55;
      size *= 2;
    }
    return total / weight;
  };
}

// Fills bytes from `colourAt(across, down, colour)`, which writes red, green, blue (0 to
// 255) and alpha (0 to 1) into `colour`. Shares run from 0 to 1.
async function fillBytes(width, height, breathe, colourAt) {
  const bytes = new Uint8Array(width * height * 4);
  const colour = [0, 0, 0, 1];
  for (let row = 0; row < height; row += 1) {
    for (let column = 0; column < width; column += 1) {
      colour[3] = 1;
      colourAt((column + 0.5) / width, (row + 0.5) / height, colour);
      const place = (row * width + column) * 4;
      bytes[place] = Math.min(255, Math.max(0, colour[0]));
      bytes[place + 1] = Math.min(255, Math.max(0, colour[1]));
      bytes[place + 2] = Math.min(255, Math.max(0, colour[2]));
      bytes[place + 3] = Math.min(255, Math.max(0, colour[3] * 255));
    }
    if (row % 16 === 0) {
      await breathe();
    }
  }
  return bytes;
}

// Opens a canvas to draw on.
function openCanvas(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  pen.lineCap = "round";
  return { canvas, pen };
}

// Runs from 0 to 1 and back again, so that a drawn-out stain has no seam where it tiles.
function thereAndBack(share) {
  return 1 - Math.abs(share * 2 - 1);
}

// Mixes a colour toward another.
function blendInto(colour, red, green, blue, share) {
  colour[0] += (red - colour[0]) * share;
  colour[1] += (green - colour[1]) * share;
  colour[2] += (blue - colour[2]) * share;
}

/* ------------------------------------------------------------------ */
/* Stone, rock, earth, bark                                             */
/* ------------------------------------------------------------------ */

// Thin light on Vex stone: broken grids, small crosses and lines with a corner. Drawn in
// white on black; `size` is the picture's side and `many` how much there is.
function drawCircuits(pen, random, size, many) {
  const step = size / 64;
  for (let patch = 0; patch < many; patch += 1) {
    const left = Math.floor(random() * 64) * step;
    const top = Math.floor(random() * 64) * step;
    const wide = 3 + Math.floor(random() * 6);
    const tall = 3 + Math.floor(random() * 7);
    pen.strokeStyle = "rgba(255, 255, 255, " + (0.16 + random() * 0.3).toFixed(2) + ")";
    pen.lineWidth = Math.max(0.6, size / 900);
    for (let line = 0; line < (wide + tall) * 1.4; line += 1) {
      const column = Math.floor(random() * wide) * step;
      const row = Math.floor(random() * tall) * step;
      const long = (1 + Math.floor(random() * 3)) * step;
      pen.beginPath();
      pen.moveTo(left + column, top + row);
      if (random() < 0.5) {
        pen.lineTo(left + column + long, top + row);
      } else {
        pen.lineTo(left + column, top + row + long);
      }
      pen.stroke();
    }
  }
}

// One bright line with a corner in it, or a cross.
function drawSign(pen, random, size) {
  const step = size / 64;
  const left = Math.floor(6 + random() * 50) * step;
  const top = Math.floor(6 + random() * 50) * step;
  pen.lineWidth = Math.max(1, size / 340);
  pen.strokeStyle = "rgba(255, 255, 255, 0.95)";
  pen.beginPath();
  if (random() < 0.5) {
    pen.moveTo(left - 2 * step, top);
    pen.lineTo(left + 2 * step, top);
    pen.moveTo(left, top - 2 * step);
    pen.lineTo(left, top + 2 * step);
  } else {
    pen.moveTo(left, top + (2 + random() * 5) * step);
    pen.lineTo(left, top);
    pen.lineTo(left + (3 + random() * 6) * step, top);
    pen.lineTo(left + (3 + random() * 6) * step, top);
  }
  pen.stroke();
}

// Vex stone, 9 m a side: large smooth grey-tan slabs, a little stained by rain.
async function paintStone(THREE, size, breathe) {
  const random = seededRandom(311);
  const noise = makeLoopNoise(312);
  const lights = openCanvas(size, size);
  lights.pen.fillStyle = "#000000";
  lights.pen.fillRect(0, 0, size, size);
  drawCircuits(lights.pen, random, size, 7);
  for (let sign = 0; sign < 5; sign += 1) {
    drawSign(lights.pen, random, size);
  }
  const glow = lights.pen.getImageData(0, 0, size, size).data;
  // Rows of slabs, each cut in its own places.
  const rows = [0, 0.27, 0.41, 0.72, 1];
  const cuts = rows.map(() => {
    const places = [];
    let place = random() * 0.2;
    while (place < 1) {
      places.push(place);
      place += 0.26 + random() * 0.4;
    }
    return places;
  });
  const bytes = await fillBytes(size, size, breathe, (across, down, colour) => {
    const warpX = across + (noise(across, down, 9, 2) - 0.5) * 0.012;
    const warpY = down + (noise(across, down, 11, 2) - 0.5) * 0.012;
    let row = 0;
    while (row < rows.length - 2 && warpY > rows[row + 1]) {
      row += 1;
    }
    let joint = Math.min(Math.abs(warpY - rows[row]), Math.abs(warpY - rows[row + 1]));
    let slab = row * 7;
    for (const cut of cuts[row]) {
      joint = Math.min(joint, Math.abs(warpX - cut));
      if (warpX > cut) {
        slab += 1;
      }
    }
    const tone = 0.9 + 0.17 * noise((slab % 13) / 13, (slab % 7) / 7, 13, 1);
    const broad = noise(across, down, 4, 4);
    const grain = noise(across, down, 48, 3);
    // Rain has run down it.
    const streak = noise(across, thereAndBack(down) * 0.3, 22, 2) * (0.35 + 0.65 * noise(across, down, 5, 2));
    const light = tone * (0.8 + 0.3 * broad + 0.2 * (grain - 0.5) - 0.13 * smoothStep(0.42, 0.66, streak));
    colour[0] = 178 * light;
    colour[1] = 167 * light;
    colour[2] = 158 * light;
    // Dark, worn joints; here and there the edge has broken off.
    const chip = 0.0022 + 0.009 * smoothStep(0.66, 0.8, noise(across, down, 20, 2));
    blendInto(colour, 86, 76, 74, 0.62 * smoothStep(chip, chip * 0.3, joint));
    const moss = smoothStep(0.6, 0.74, noise(across + 0.31, down + 0.17, 6, 4)) * smoothStep(0.07, 0.0, joint - 0.02);
    blendInto(colour, 128, 102, 72, 0.34 * moss);
    const spot = (Math.min(size - 1, Math.floor(down * size)) * size + Math.min(size - 1, Math.floor(across * size))) * 4;
    colour[3] = glow[spot] / 255;
  });
  return pictureFromBytes(THREE, bytes, size, size, true);
}

// Black rock, 6 m a side: plum and grey, cracked, a little paler on its edges.
async function paintRock(THREE, size, breathe) {
  const noise = makeLoopNoise(411);
  const bytes = await fillBytes(size, size, breathe, (across, down, colour) => {
    const bed = noise(across * 1, down, 5, 5);
    const fold = Math.abs(noise(across + bed * 0.06, down + bed * 0.09, 7, 4) - 0.5) * 2;
    const fine = Math.abs(noise(across, down, 19, 3) - 0.5) * 2;
    const grain = noise(across, down, 64, 2);
    const light = 0.5 + 0.7 * bed + 0.34 * smoothStep(0, 0.4, fold) + 0.2 * (grain - 0.5);
    colour[0] = 78 * light;
    colour[1] = 68 * light;
    colour[2] = 74 * light;
    blendInto(colour, 24, 19, 26, 0.75 * smoothStep(0.075, 0.0, fold) + 0.35 * smoothStep(0.06, 0, fine));
    blendInto(colour, 142, 122, 112, 0.34 * smoothStep(0.62, 0.86, noise(across + 0.4, down, 11, 3)));
  });
  return pictureFromBytes(THREE, bytes, size, size, true);
}

// Brown earth, 5 m a side: worn soil with stones, roots and dry threads.
async function paintEarth(THREE, size, breathe) {
  const random = seededRandom(511);
  const noise = makeLoopNoise(512);
  const roots = openCanvas(size, size);
  const { pen } = roots;
  for (let root = 0; root < 46; root += 1) {
    let across = random() * size;
    let down = random() * size;
    let heading = random() * 6.283;
    pen.strokeStyle = "rgba(255, 255, 255, " + (0.4 + random() * 0.6).toFixed(2) + ")";
    pen.lineWidth = (0.0016 + random() * 0.0042) * size;
    for (let step = 0; step < 26; step += 1) {
      const nextX = across + Math.cos(heading) * size * 0.018;
      const nextY = down + Math.sin(heading) * size * 0.018;
      for (const aside of [-size, 0, size]) {
        for (const under of [-size, 0, size]) {
          pen.beginPath();
          pen.moveTo(across + aside, down + under);
          pen.lineTo(nextX + aside, nextY + under);
          pen.stroke();
        }
      }
      across = nextX;
      down = nextY;
      heading += (random() - 0.5) * 0.9;
    }
  }
  await breathe();
  const threads = pen.getImageData(0, 0, size, size).data;
  const bytes = await fillBytes(size, size, breathe, (across, down, colour) => {
    const broad = noise(across, down, 5, 5);
    const lumps = noise(across, down, 18, 3);
    const grain = noise(across, down, 70, 2);
    const crack = Math.abs(noise(across + lumps * 0.03, down, 9, 3) - 0.5) * 2;
    const light = 0.42 + 0.72 * broad + 0.44 * (lumps - 0.5) + 0.34 * (grain - 0.5);
    colour[0] = 128 * light;
    colour[1] = 92 * light;
    colour[2] = 74 * light;
    blendInto(colour, 40, 27, 28, 0.6 * smoothStep(0.06, 0, crack));
    const stone = smoothStep(0.74, 0.84, noise(across + 0.2, down + 0.6, 47, 2));
    blendInto(colour, 150 * light + 20, 130 * light + 18, 122 * light + 18, 0.5 * stone);
    const spot = (Math.min(size - 1, Math.floor(down * size)) * size + Math.min(size - 1, Math.floor(across * size))) * 4;
    const thread = threads[spot + 3] / 255;
    blendInto(colour, 132, 78, 62, 0.75 * thread);
    colour[3] = 0;
  });
  return pictureFromBytes(THREE, bytes, size, size, true);
}

// The trees' bark, 3 m a side: dark red ribs that run round the limb, with deep folds
// along it (pictures 06 and 07 of js/fishing's pond).
async function paintBark(THREE, size, breathe) {
  const noise = makeLoopNoise(611);
  const bytes = await fillBytes(size, size, breathe, (across, down, colour) => {
    const warp = noise(across, down, 6, 3);
    const rib = 0.5 + 0.5 * Math.sin((down * 11 + warp * 2.2) * Math.PI * 2);
    const fold = Math.abs(noise(across + warp * 0.05, thereAndBack(down) * 0.2, 12, 2) - 0.5) * 2;
    const grain = noise(across, down, 60, 2);
    const light = 0.62 + 0.16 * rib * (0.5 + warp) + 0.44 * smoothStep(0, 0.5, fold) + 0.24 * (grain - 0.5);
    colour[0] = 158 * light;
    colour[1] = 118 * light;
    colour[2] = 124 * light;
    blendInto(colour, 44, 16, 26, 0.6 * smoothStep(0.12, 0, fold));
    colour[3] = 0;
  });
  return pictureFromBytes(THREE, bytes, size, size, true);
}

/* ------------------------------------------------------------------ */
/* The ground                                                           */
/* ------------------------------------------------------------------ */

// Gold grass from above, 3.4 m a side: a thicket of fine blades, dark between them.
async function paintGrass(THREE, size, breathe) {
  const random = seededRandom(711);
  const { pen } = openCanvas(size, size);
  pen.fillStyle = "#7c4a17";
  pen.fillRect(0, 0, size, size);
  const many = Math.round(size * 9);
  for (let blade = 0; blade < many; blade += 1) {
    const across = random() * size;
    const down = random() * size;
    const heading = random() * 6.283;
    const long = size * (0.02 + random() * 0.05);
    const share = blade / many;
    const tone = 0.42 + 0.44 * share + 0.3 * random();
    pen.strokeStyle = "rgb(" + Math.round(242 * tone) + ", " + Math.round((156 + 26 * random()) * tone) + ", " + Math.round(46 * tone) + ")";
    pen.lineWidth = size * (0.0013 + random() * 0.0018);
    for (const aside of [-size, 0, size]) {
      for (const under of [-size, 0, size]) {
        const fromX = across + aside;
        const fromY = down + under;
        if (fromX < -long || fromX > size + long || fromY < -long || fromY > size + long) {
          continue;
        }
        pen.beginPath();
        pen.moveTo(fromX, fromY);
        pen.quadraticCurveTo(fromX + Math.cos(heading) * long * 0.5, fromY + Math.sin(heading) * long * 0.5, fromX + Math.cos(heading + 0.5) * long, fromY + Math.sin(heading + 0.5) * long);
        pen.stroke();
      }
    }
    if (blade % 400 === 0) {
      await breathe();
    }
  }
  const bytes = new Uint8Array(pen.getImageData(0, 0, size, size).data);
  return pictureFromBytes(THREE, bytes, size, size, true);
}

// Orange sand, 7 m a side: soft ripples and a few dark crumbs.
async function paintSand(THREE, size, breathe) {
  const noise = makeLoopNoise(811);
  const bytes = await fillBytes(size, size, breathe, (across, down, colour) => {
    const broad = noise(across, down, 4, 4);
    const ripple = 0.5 + 0.5 * Math.sin((down * 15 + broad * 4.4 + across) * Math.PI * 2);
    const grain = noise(across, down, 90, 2);
    const light = 0.78 + 0.2 * broad + 0.11 * ripple * smoothStep(0.35, 0.7, noise(across, down, 5, 2)) + 0.14 * (grain - 0.5);
    colour[0] = 222 * light;
    colour[1] = 158 * light;
    colour[2] = 102 * light;
    blendInto(colour, 92, 58, 48, 0.8 * smoothStep(0.79, 0.86, noise(across, down, 44, 1)));
  });
  return pictureFromBytes(THREE, bytes, size, size, true);
}

// Pink flowers seen from above, 4 m a side, over dry grass.
async function paintBlossom(THREE, size, breathe) {
  const random = seededRandom(911);
  const { pen } = openCanvas(size, size);
  pen.fillStyle = "#8a4a34";
  pen.fillRect(0, 0, size, size);
  const many = Math.round(size * 7);
  for (let petal = 0; petal < many; petal += 1) {
    const across = random() * size;
    const down = random() * size;
    const long = size * (0.004 + random() * 0.009);
    const tone = 0.5 + 0.5 * (petal / many) * (0.7 + 0.5 * random());
    let ink = [226, 92, 138];
    if (random() < 0.3) {
      ink = [238, 158, 176];
    } else if (random() < 0.25) {
      ink = [222, 158, 62];
    }
    pen.fillStyle = "rgb(" + Math.round(ink[0] * tone) + ", " + Math.round(ink[1] * tone) + ", " + Math.round(ink[2] * tone) + ")";
    pen.beginPath();
    pen.ellipse(across, down, long, long * 0.42, random() * 3.14, 0, 6.283);
    pen.fill();
    if (petal % 500 === 0) {
      await breathe();
    }
  }
  const bytes = new Uint8Array(pen.getImageData(0, 0, size, size).data);
  return pictureFromBytes(THREE, bytes, size, size, true);
}

/* ------------------------------------------------------------------ */
/* The cylinders                                                        */
/* ------------------------------------------------------------------ */

// Draws the light of the great cylinder on black: `down` 0 is its top. Rings that break
// off, long upright lines, grids that hang from the rings, and small bright windows.
function drawGreatLight(pen, random, size) {
  pen.fillStyle = "#000000";
  pen.fillRect(0, 0, size, size);
  const step = size / 128;
  function line(fromX, fromY, toX, toY, wide, strength) {
    pen.strokeStyle = "rgba(255, 255, 255, " + strength + ")";
    pen.lineWidth = wide;
    for (const aside of [-size, 0, size]) {
      pen.beginPath();
      pen.moveTo(fromX + aside, fromY);
      pen.lineTo(toX + aside, toY);
      pen.stroke();
    }
  }
  const fine = Math.max(0.7, size / 1100);
  for (let patch = 0; patch < 62; patch += 1) {
    const left = Math.floor(random() * 128) * step;
    const band = random();
    let top = 0.06 + random() * 0.86;
    if (band < 0.4) {
      top = 0.67 + random() * 0.24;
    } else if (band < 0.62) {
      top = 0.43 + random() * 0.14;
    }
    top = Math.floor(top * 128) * step;
    const wide = 3 + Math.floor(random() * 8);
    const tall = 4 + Math.floor(random() * 10);
    for (let one = 0; one < wide * tall * 0.55; one += 1) {
      const column = left + Math.floor(random() * wide) * step;
      const row = top + Math.floor(random() * tall) * step;
      const strength = (0.14 + random() * 0.3).toFixed(2);
      if (random() < 0.5) {
        line(column, row, column + step * (1 + Math.floor(random() * 2)), row, fine, strength);
      } else {
        line(column, row, column, row + step * (1 + Math.floor(random() * 3)), fine, strength);
      }
    }
  }
  for (let upright = 0; upright < 30; upright += 1) {
    const across = Math.floor(random() * 128) * step;
    const rings = [0.435, 0.67, 0.78, 0.985];
    const foot = rings[Math.floor(random() * rings.length)] * size;
    const tall = (4 + random() * 22) * step;
    line(across, foot, across, foot - tall, size / 420, (0.55 + random() * 0.45).toFixed(2));
    if (random() < 0.5) {
      line(across, foot - tall, across + step * (2 + Math.floor(random() * 5)), foot - tall, size / 420, "0.9");
    }
  }
  for (let window = 0; window < 60; window += 1) {
    const across = Math.floor(random() * 128) * step;
    const down = Math.floor((0.07 + random() * 0.6) * 128) * step;
    pen.fillStyle = "rgba(255, 255, 255, " + (0.3 + random() * 0.7).toFixed(2) + ")";
    pen.fillRect(across, down, step * (0.5 + random() * 1.4), step * (0.4 + random() * 0.8));
  }
  // The rings: the lowest is whole and blazes, the others break off.
  pen.fillStyle = "#ffffff";
  pen.fillRect(0, size * 0.978, size, size * 0.022);
  for (const ring of [{ down: 0.78, tall: 0.0085, gap: 0.05 }, { down: 0.67, tall: 0.0085, gap: 0.12 }, { down: 0.435, tall: 0.007, gap: 0.3 }, { down: 0.462, tall: 0.004, gap: 0.6 }, { down: 0.705, tall: 0.004, gap: 0.62 }, { down: 0.185, tall: 0.004, gap: 0.55 }]) {
    let across = 0;
    while (across < size) {
      const long = size * (0.05 + random() * 0.2);
      if (random() > ring.gap) {
        pen.fillRect(across, size * (ring.down - ring.tall / 2), long, size * ring.tall);
      }
      across += long;
    }
  }
}

// The great cylinder: it goes twice round it, and once from its top to its lowest ring.
async function paintGreat(THREE, size, breathe) {
  const random = seededRandom(1011);
  const noise = makeLoopNoise(1012);
  const { pen } = openCanvas(size, size);
  drawGreatLight(pen, random, size);
  await breathe();
  const glow = pen.getImageData(0, 0, size, size).data;
  const seams = [0.075, 0.098, 0.15, 0.205, 0.235, 0.3, 0.435, 0.56, 0.67, 0.78, 0.9, 0.965];
  const bytes = await fillBytes(size, size, breathe, (across, down, colour) => {
    const broad = noise(across, down, 6, 4);
    const grain = noise(across, down, 72, 2);
    const streak = noise(across, down * 0.3, 40, 2);
    let seam = 1;
    for (const place of seams) {
      seam = Math.min(seam, Math.abs(down - place));
    }
    const plate = noise(Math.floor(across * 32) / 32, Math.floor(down * 24) / 24, 32, 1);
    const light = 0.76 + 0.3 * broad + 0.2 * (plate - 0.5) + 0.16 * (grain - 0.5) - 0.1 * smoothStep(0.5, 0.72, streak);
    colour[0] = 164 * light;
    colour[1] = 152 * light;
    colour[2] = 148 * light;
    // A band of old blue-green glass near the top (picture 09).
    if (down > 0.152 && down < 0.203) {
      blendInto(colour, 74 * light, 116 * light, 122 * light, 0.75);
    }
    if (down > 0.205 && down < 0.214) {
      blendInto(colour, 122, 52, 44, 0.6);
    }
    blendInto(colour, 52, 45, 50, 0.8 * smoothStep(0.0036, 0.0012, seam));
    const fine = Math.min(Math.abs((across * 16) % 1 - 0.5), 0.5) * 2;
    blendInto(colour, 76, 66, 68, 0.4 * smoothStep(0.985, 0.998, fine) * smoothStep(0.4, 0.55, noise(across, down, 9, 2)));
    const spot = (Math.min(size - 1, Math.floor(down * size)) * size + Math.min(size - 1, Math.floor(across * size))) * 4;
    colour[3] = glow[spot] / 255;
  });
  return pictureFromBytes(THREE, bytes, size, size, true);
}

// The smaller cylinders: smooth pale stone, two rings of light, a dark band of broken
// pattern near the foot (pictures 01, 09 and 14).
async function paintSmall(THREE, size, breathe) {
  const random = seededRandom(1111);
  const noise = makeLoopNoise(1112);
  const { pen } = openCanvas(size, size);
  pen.fillStyle = "#000000";
  pen.fillRect(0, 0, size, size);
  const step = size / 64;
  pen.fillStyle = "#ffffff";
  for (const ring of [[0.21, 0.013, 0.02], [0.6, 0.013, 0.02], [0.985, 0.016, 0], [0.345, 0.004, 0.7]]) {
    for (let part = 0; part < 16; part += 1) {
      if (random() >= ring[2]) {
        pen.fillRect((part / 16) * size, (ring[0] - ring[1] / 2) * size, size / 16 + 1, ring[1] * size);
      }
    }
  }
  pen.lineWidth = size / 300;
  for (let upright = 0; upright < 14; upright += 1) {
    const across = Math.floor(random() * 64) * step;
    let foot = 0.6 * size;
    if (random() < 0.5) {
      foot = 0.21 * size;
    }
    pen.strokeStyle = "rgba(255, 255, 255, " + (0.4 + random() * 0.6).toFixed(2) + ")";
    pen.beginPath();
    pen.moveTo(across, foot + step * random() * 5);
    pen.lineTo(across, foot - step * (2 + random() * 9));
    pen.stroke();
  }
  for (let patch = 0; patch < 12; patch += 1) {
    drawCircuits(pen, random, size, 1);
  }
  pen.fillStyle = "rgba(255, 255, 255, 0.5)";
  for (let mark = 0; mark < 44; mark += 1) {
    pen.fillRect(Math.floor(random() * 64) * step, (0.865 + Math.floor(random() * 3) * 0.011) * size, step * (0.5 + random() * 2), size * 0.004);
  }
  const glow = pen.getImageData(0, 0, size, size).data;
  const bytes = await fillBytes(size, size, breathe, (across, down, colour) => {
    const broad = noise(across, down, 5, 4);
    const grain = noise(across, down, 64, 2);
    const streak = noise(across, down * 0.35, 28, 2);
    let seam = 1;
    for (const place of [0.045, 0.075, 0.105, 0.3, 0.45, 0.74, 0.85, 0.905, 0.95]) {
      seam = Math.min(seam, Math.abs(down - place));
    }
    const light = 0.8 + 0.28 * broad + 0.14 * (grain - 0.5) - 0.1 * smoothStep(0.52, 0.74, streak);
    colour[0] = 172 * light;
    colour[1] = 157 * light;
    colour[2] = 146 * light;
    if (down > 0.852 && down < 0.903) {
      blendInto(colour, 66, 58, 62, 0.62 + 0.3 * noise(across, down, 32, 1));
    }
    blendInto(colour, 66, 57, 58, 0.72 * smoothStep(0.0052, 0.002, seam));
    const spot = (Math.min(size - 1, Math.floor(down * size)) * size + Math.min(size - 1, Math.floor(across * size))) * 4;
    colour[3] = glow[spot] / 255;
  });
  return pictureFromBytes(THREE, bytes, size, size, true);
}

/* ------------------------------------------------------------------ */
/* Cut-out leaves, flowers and vines                                    */
/* ------------------------------------------------------------------ */

// Where each cut-out lies on its picture: [left, top, right, bottom] in shares.
export const CARDS = {
  web: [0, 0, 0.5, 0.5],
  top: [0.5, 0, 1, 0.5],
  tuft: [0, 0.5, 0.5, 0.75],
  vine: [0.5, 0.5, 0.75, 0.75],
  spike: [0.75, 0.5, 1, 0.75],
  stalk: [0, 0.75, 0.25, 1],
  reed: [0.25, 0.75, 0.5, 1],
  star: [0.5, 0.75, 0.75, 1],
  root: [0.75, 0.75, 1, 1],
};

// The middles of the holes in a crown, closer together toward its rim.
function makeHoles(random) {
  const middles = [];
  for (let index = 0; index < 210; index += 1) {
    const out = 0.05 + 0.98 * Math.pow(random(), 0.62);
    const around = random() * Math.PI * 2;
    middles.push({ x: Math.cos(around) * out, y: Math.sin(around) * out, isOpen: random() < 0.72 });
  }
  return middles;
}

// Paints a crown from below (`web`) and from above (`top`): a net of ribs with holes, dark
// red under, pink on top. The same holes are in both, smaller from above.
async function paintCrown(bytes, size, breathe) {
  const random = seededRandom(1211);
  const noise = makeLoopNoise(1212);
  const middles = makeHoles(random);
  const half = size / 2;
  for (let row = 0; row < half; row += 1) {
    for (let column = 0; column < half; column += 1) {
      const across = ((column + 0.5) / half) * 2 - 1;
      const down = ((row + 0.5) / half) * 2 - 1;
      const out = Math.hypot(across, down);
      const warp = noise(column / half, row / half, 9, 2) - 0.5;
      let first = 9;
      let second = 9;
      let isOpen = false;
      for (const middle of middles) {
        const sideX = across - middle.x;
        const sideY = down - middle.y;
        if (Math.abs(sideX) > 0.45 || Math.abs(sideY) > 0.45) {
          continue;
        }
        const away = Math.hypot(sideX, sideY);
        if (away < first) {
          second = first;
          first = away;
          isOpen = middle.isOpen;
        } else if (away < second) {
          second = away;
        }
      }
      const inside = second - first + warp * 0.02;
      let hole = 0;
      if (isOpen) {
        hole = smoothStep(0.036, 0.05, inside) * smoothStep(0.26, 0.36, out);
      }
      const holeTop = smoothStep(0.05, 0.068, inside) * hole;
      const rib = 0.5 + 0.5 * Math.sin((out * 18 + warp * 2 + noise(column / half, row / half, 5, 1) * 3) * Math.PI * 2);
      const edge = smoothStep(0.0, 0.05, inside) * smoothStep(0.07, 0.04, inside);
      const light = 0.42 + 0.42 * rib * (0.5 + 0.5 * out) + 0.36 * edge + 0.24 * (noise(column / half, row / half, 50, 2) - 0.5);
      let place = (row * size + column) * 4;
      bytes[place] = Math.min(255, 168 * light);
      bytes[place + 1] = Math.min(255, 34 * light);
      bytes[place + 2] = Math.min(255, 58 * light);
      bytes[place + 3] = 255 * (1 - hole);
      const fuzz = noise(column / half, row / half, 64, 2);
      const bloom = noise(column / half, row / half, 12, 3);
      place = (row * size + column + half) * 4;
      const glow = 0.5 + 0.5 * fuzz + 0.4 * (bloom - 0.4);
      bytes[place] = Math.min(255, 236 * glow);
      bytes[place + 1] = Math.min(255, 84 * glow + 26 * fuzz);
      bytes[place + 2] = Math.min(255, 142 * glow + 22 * fuzz);
      bytes[place + 3] = 255 * (1 - holeTop);
    }
    if (row % 6 === 0) {
      await breathe();
    }
  }
}

// Draws the small plants into their squares. Everything is drawn twice as fine shapes: in
// colour, and the picture's own alpha is the cut.
function drawPlants(pen, random, size) {
  const quarter = size / 4;
  function area(name, draw) {
    const box = CARDS[name];
    pen.save();
    pen.beginPath();
    pen.rect(box[0] * size, box[1] * size, (box[2] - box[0]) * size, (box[3] - box[1]) * size);
    pen.clip();
    pen.translate(box[0] * size, box[3] * size);
    pen.scale(quarter / 100, quarter / 100);
    draw();
    pen.restore();
  }
  function stroke(fromX, fromY, bendX, bendY, toX, toY, wide, ink) {
    pen.strokeStyle = ink;
    pen.lineWidth = wide;
    pen.beginPath();
    pen.moveTo(fromX, fromY);
    pen.quadraticCurveTo(bendX, bendY, toX, toY);
    pen.stroke();
  }
  function ink(red, green, blue, tone) {
    return "rgb(" + Math.round(red * tone) + ", " + Math.round(green * tone) + ", " + Math.round(blue * tone) + ")";
  }
  // The pink growth on a crown's edge: a fringe of soft spines.
  area("tuft", () => {
    for (let spine = 0; spine < 420; spine += 1) {
      const across = 4 + random() * 192;
      const ends = Math.min(1, Math.min(across, 200 - across) / 34);
      const tall = (24 + 64 * random() * random()) * (0.35 + 0.65 * ends);
      const lean = (random() - 0.5) * 34;
      stroke(across, 2, across + lean * 0.2, -tall * 0.6, across + lean, -tall, 1.5 + random() * 1.5, ink(236 + random() * 19, 84 + random() * 62, 138 + random() * 44, 0.5 + 0.5 * random()));
    }
  });
  // Vines that hang from it: thin threads with small dark leaves.
  area("vine", () => {
    for (let vine = 0; vine < 9; vine += 1) {
      const across = 8 + vine * 10.5 + (random() - 0.5) * 6;
      const long = 34 + random() * 64;
      stroke(across, -100, across + (random() - 0.5) * 6, -100 + long * 0.5, across + (random() - 0.5) * 5, -100 + long, 1.3, "rgb(70, 26, 34)");
      for (let leaf = 0; leaf < long * 0.62; leaf += 1) {
        pen.fillStyle = ink(140, 44 + random() * 26, 60, 0.45 + random() * 0.55);
        pen.beginPath();
        pen.ellipse(across + (random() - 0.5) * 5.4, -100 + random() * long, 1.4 + random() * 1.6, 2 + random() * 2.2, random() * 3, 0, 6.283);
        pen.fill();
      }
    }
  });
  // Magenta flower spikes on thin stems.
  area("spike", () => {
    for (let one = 0; one < 6; one += 1) {
      const foot = 14 + one * 14.4 + (random() - 0.5) * 8;
      const tall = 58 + random() * 38;
      const lean = (random() - 0.5) * 18;
      stroke(foot, 0, foot + lean * 0.3, -tall * 0.5, foot + lean, -tall, 1.2, "rgb(118, 78, 52)");
      const from = 0.34 + random() * 0.12;
      const dark = 0.58 + random() * 0.42;
      for (let petal = 0; petal < 130; petal += 1) {
        const up = petal / 130;
        const high = from + (1 - from) * up;
        const across = foot + lean * high * high + (random() - 0.5) * 10 * (1 - up * 0.86);
        const share = random();
        pen.fillStyle = ink(228 - 20 * share, 58 + 78 * share, 134 + 40 * share, dark * (0.62 + 0.4 * random()));
        pen.beginPath();
        pen.ellipse(across, -tall * high, 1 + random() * 0.8, 2.2 + random() * 1.4, (across - foot - lean * high * high) * 0.12, 0, 6.283);
        pen.fill();
      }
    }
  });
  // Dry stalks with round seed heads.
  area("stalk", () => {
    for (let one = 0; one < 5; one += 1) {
      const foot = 24 + one * 11 + (random() - 0.5) * 5;
      const tall = 38 + random() * 54;
      const lean = (random() - 0.5) * 44;
      stroke(foot, 0, foot + lean * 0.1, -tall * 0.6, foot + lean, -tall, 1.5, ink(116, 82, 48, 0.55 + random() * 0.4));
      const tone = 0.66 + random() * 0.3;
      for (const ring of [[3.5, 0.55], [2.8, 0.8], [1.5, 1.05]]) {
        pen.fillStyle = ink(190, 148, 92, tone * ring[1]);
        pen.beginPath();
        pen.arc(foot + lean - (3.5 - ring[0]) * 0.34, -tall - (3.5 - ring[0]) * 0.4, ring[0], 0, 6.283);
        pen.fill();
      }
    }
  });
  // Stiff red-bronze reeds that all lean one way.
  area("reed", () => {
    for (let reed = 0; reed < 40; reed += 1) {
      const foot = 4 + random() * 58;
      const tall = 42 + random() * 54;
      const lean = 12 + random() * 26;
      stroke(foot, 0, foot + lean * 0.35, -tall * 0.55, foot + lean, -tall, 0.9 + random() * 1.1, ink(150 + random() * 50, 76 + random() * 50, 50 + random() * 30, 0.42 + random() * 0.5));
    }
  });
  // Pale branches that end in red stars of leaves.
  area("star", () => {
    for (let branch = 0; branch < 6; branch += 1) {
      const lean = (branch - 2.5) * 15 + (random() - 0.5) * 8;
      const tall = 46 + random() * 40;
      stroke(50, 0, 50 + lean * 0.9, -tall * 0.3, 50 + lean, -tall, 2.5, ink(156, 116, 96, 0.7 + random() * 0.3));
      for (let leaf = 0; leaf < 9; leaf += 1) {
        // Upward and to the sides only, each of its own length.
        const turn = -0.5 + (leaf / 8) * 4.1 + (random() - 0.5) * 0.4;
        const long = 0.7 + 0.7 * random();
        stroke(50 + lean, -tall, 50 + lean + Math.cos(turn) * 4, -tall - Math.sin(turn) * 4, 50 + lean + Math.cos(turn) * 9 * long, -tall - Math.sin(turn) * 9 * long - 1, 1.8, ink(176, 58, 72, 0.4 + random() * 0.5));
      }
    }
  });
  // Roots and moss under the floating stones.
  area("root", () => {
    for (let root = 0; root < 24; root += 1) {
      const across = 4 + random() * 92;
      const long = 16 + random() * random() * 82;
      stroke(across, -100, across + (random() - 0.5) * 9, -100 + long * 0.5, across + (random() - 0.5) * 12, -100 + long, 0.9 + random() * 1.6, ink(112, 76, 66, 0.4 + random() * 0.5));
      for (let leaf = 0; leaf < long * 0.3; leaf += 1) {
        pen.fillStyle = ink(122, 74, 62, 0.4 + random() * 0.6);
        pen.beginPath();
        pen.ellipse(across + (random() - 0.5) * 7, -100 + random() * long, 1.2 + random() * 1.4, 1.8 + random() * 2, random() * 3, 0, 6.283);
        pen.fill();
      }
    }
  });
}

// What a see-through pixel's colour is, for each square: that of the plant itself.
const UNDER = { tuft: [214, 92, 138], vine: [96, 34, 46], spike: [206, 76, 136], stalk: [112, 82, 50], reed: [128, 70, 46], star: [140, 58, 64], root: [84, 56, 50] };

// The picture of all cut-outs.
async function paintCards(THREE, size, breathe) {
  const { pen } = openCanvas(size, size);
  drawPlants(pen, seededRandom(1311), size);
  await breathe();
  const bytes = new Uint8Array(pen.getImageData(0, 0, size, size).data);
  for (const name of Object.keys(UNDER)) {
    const box = CARDS[name];
    const under = UNDER[name];
    for (let row = Math.round(box[1] * size); row < box[3] * size; row += 1) {
      for (let column = Math.round(box[0] * size); column < box[2] * size; column += 1) {
        const place = (row * size + column) * 4;
        // A canvas' faint pixels have lost most of their colour.
        const kept = smoothStep(30, 160, bytes[place + 3]);
        for (let part = 0; part < 3; part += 1) {
          bytes[place + part] = under[part] + (bytes[place + part] - under[part]) * kept;
        }
      }
    }
  }
  await breathe();
  await paintCrown(bytes, size, breathe);
  return pictureFromBytes(THREE, bytes, size, size, false);
}

// The picture of a tuft of tall gold grass, seen from the side: fine blades, dark at the
// foot. Three times as wide as it is high.
async function paintBlades(THREE, size, breathe) {
  const random = seededRandom(1411);
  const width = size;
  const height = size / 2;
  const { pen } = openCanvas(width, height);
  const many = 190;
  for (let blade = 0; blade < many; blade += 1) {
    const share = blade / many;
    const foot = width * (0.1 + 0.8 * random());
    const middle = 1 - Math.abs(foot / width - 0.5) * 1.3;
    const tall = height * (0.36 + 0.6 * random()) * (0.62 + 0.38 * middle);
    const lean = (random() - 0.42) * width * 0.2;
    const tone = 0.62 + 0.3 * share + 0.2 * random();
    const paint = pen.createLinearGradient(0, height, 0, height - tall);
    paint.addColorStop(0, "rgb(" + Math.round(136 * tone) + ", " + Math.round(72 * tone) + ", " + Math.round(16 * tone) + ")");
    paint.addColorStop(0.5, "rgb(" + Math.round(236 * tone) + ", " + Math.round(148 * tone) + ", " + Math.round(34 * tone) + ")");
    paint.addColorStop(1, "rgb(" + Math.round(255 * tone) + ", " + Math.round(206 * tone) + ", " + Math.round(92 * tone) + ")");
    pen.fillStyle = paint;
    const wide = width * (0.0034 + random() * 0.0034);
    const bend = lean * 0.28;
    pen.beginPath();
    pen.moveTo(foot - wide, height);
    pen.quadraticCurveTo(foot + bend - wide * 0.8, height - tall * 0.6, foot + lean, height - tall);
    pen.quadraticCurveTo(foot + bend + wide * 0.8, height - tall * 0.6, foot + wide, height);
    pen.fill();
  }
  const bytes = new Uint8Array(pen.getImageData(0, 0, width, height).data);
  for (let row = 0; row < height; row += 1) {
    const up = 1 - row / height;
    for (let column = 0; column < width; column += 1) {
      const place = (row * width + column) * 4;
      const kept = smoothStep(30, 160, bytes[place + 3]);
      const under = [150 + 84 * up, 86 + 74 * up, 20 + 40 * up];
      for (let part = 0; part < 3; part += 1) {
        bytes[place + part] = under[part] + (bytes[place + part] - under[part]) * kept;
      }
    }
  }
  await breathe();
  return pictureFromBytes(THREE, bytes, width, height, false);
}

// Paints them all. Returns them by name.
export async function paintPictures(THREE, quality, breathe) {
  const plain = countFor(quality, 1024, 512, 256);
  const fine = countFor(quality, 2048, 1024, 512);
  return {
    stone: await paintStone(THREE, plain, breathe),
    rock: await paintRock(THREE, countFor(quality, 512, 512, 256), breathe),
    earth: await paintEarth(THREE, plain, breathe),
    bark: await paintBark(THREE, countFor(quality, 512, 512, 256), breathe),
    grass: await paintGrass(THREE, plain, breathe),
    sand: await paintSand(THREE, countFor(quality, 512, 512, 256), breathe),
    blossom: await paintBlossom(THREE, countFor(quality, 512, 512, 256), breathe),
    great: await paintGreat(THREE, fine, breathe),
    small: await paintSmall(THREE, countFor(quality, 1024, 512, 512), breathe),
    cards: await paintCards(THREE, fine, breathe),
    blades: await paintBlades(THREE, countFor(quality, 1024, 512, 512), breathe),
  };
}

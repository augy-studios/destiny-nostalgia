// The paints of Reestablish Power's town, all made in code after pictures of the real place:
// dented yellow panels, stained brown walls, dark braced panels, concrete, steel, layered red
// rock, and one sheet of small things (crates, screens, node plates, arrow boxes). Dark lines in a
// paint also count as deep: the surface shader reads its dents and seams from how dark it is.

const FULL_TURN = Math.PI * 2;

// Where each small thing is on the sheet, four by four.
export const CELLS = {
  foil: 0, braced: 1, node: 2, arrow: 3,
  monitor: 4, keys: 5, tankEnd: 6, console: 7,
  screens: 8, vent: 9, greenFoil: 10, sheet: 11,
  fan: 12, plate: 13, lockers: 14, machine: 15,
};

// The same "random" numbers every time, so that the town always looks the same.
export function createRandom(seed) {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

// A square of soft noise that repeats without a seam: red coarse, green finer, blue finest.
function noiseCanvas(size) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  const picture = context.createImageData(size, size);
  const random = createRandom(77);
  [[4, 5], [16, 4], [64, 2]].forEach(([firstCells, octaves], channel) => {
    const total = new Float32Array(size * size);
    let weight = 1;
    for (let octave = 0; octave < octaves; octave += 1) {
      const cells = Math.min(size, firstCells * 2 ** octave);
      const lattice = Float32Array.from({ length: cells * cells }, random);
      const scale = cells / size;
      for (let y = 0; y < size; y += 1) {
        const row = Math.floor(y * scale);
        let down = y * scale - row;
        down = down * down * (3 - 2 * down);
        const nextRow = (row + 1) % cells;
        for (let x = 0; x < size; x += 1) {
          const column = Math.floor(x * scale);
          let across = x * scale - column;
          across = across * across * (3 - 2 * across);
          const nextColumn = (column + 1) % cells;
          const top = lattice[row * cells + column] * (1 - across) + lattice[row * cells + nextColumn] * across;
          const bottom = lattice[nextRow * cells + column] * (1 - across) + lattice[nextRow * cells + nextColumn] * across;
          total[y * size + x] += (top * (1 - down) + bottom * down) * weight;
        }
      }
      weight *= 0.55;
    }
    let least = Infinity;
    let most = -Infinity;
    for (const value of total) {
      least = Math.min(least, value);
      most = Math.max(most, value);
    }
    for (let index = 0; index < total.length; index += 1) {
      picture.data[index * 4 + channel] = ((total[index] - least) / (most - least)) * 255;
      picture.data[index * 4 + 3] = 255;
    }
  });
  context.putImageData(picture, 0, 0);
  return canvas;
}

// One channel of the noise as a grey picture, to lay over the paints.
function greyNoise(source, channel) {
  const canvas = document.createElement("canvas");
  canvas.width = source.width;
  canvas.height = source.height;
  const context = canvas.getContext("2d");
  const picture = source.getContext("2d").getImageData(0, 0, source.width, source.height);
  for (let index = 0; index < picture.data.length; index += 4) {
    const value = picture.data[index + channel];
    picture.data[index] = value;
    picture.data[index + 1] = value;
    picture.data[index + 2] = value;
  }
  context.putImageData(picture, 0, 0);
  return canvas;
}

// A canvas whose drawing units are metres: `width` by `height` of them.
function createSheet(pixelsWide, pixelsHigh, width, height, background) {
  const canvas = document.createElement("canvas");
  canvas.width = pixelsWide;
  canvas.height = pixelsHigh;
  const context = canvas.getContext("2d");
  context.scale(pixelsWide / width, pixelsHigh / height);
  context.fillStyle = background;
  context.fillRect(0, 0, width, height);
  return { canvas, context, width, height };
}

// Lays noise over a sheet: `mode` is how it blends, `strength` from 0 to 1.
// It's laid `times` times across and up, or `across` times across when the sheet is much wider than high.
function roughen(sheet, noise, mode, strength, times = 1, across = times) {
  const { context, width, height } = sheet;
  context.save();
  context.globalCompositeOperation = mode;
  context.globalAlpha = strength;
  for (let row = 0; row < times; row += 1) {
    for (let column = 0; column < across; column += 1) {
      context.drawImage(noise, (column * width) / across, (row * height) / times, width / across, height / times);
    }
  }
  context.restore();
}

function line(context, points, width, colour) {
  context.strokeStyle = colour;
  context.lineWidth = width;
  context.beginPath();
  points.forEach(([x, y], index) => {
    if (index === 0) {
      context.moveTo(x, y);
    } else {
      context.lineTo(x, y);
    }
  });
  context.stroke();
}

// A groove with a lit lower edge.
function seam(context, points, width, isUpright) {
  line(context, points, width, "rgba(20, 12, 8, 0.75)");
  const shifted = points.map(([x, y]) => {
    if (isUpright) {
      return [x + width, y];
    }
    return [x, y + width];
  });
  line(context, shifted, width * 0.6, "rgba(255, 235, 200, 0.22)");
}

function dot(context, x, y, radius, colour) {
  context.fillStyle = colour;
  context.beginPath();
  context.arc(x, y, radius, 0, FULL_TURN);
  context.fill();
}

// A ragged stain: many small see-through blots round one place.
function stain(context, random, x, y, size, colour, count = 26) {
  context.fillStyle = colour;
  for (let index = 0; index < count; index += 1) {
    const angle = random() * FULL_TURN;
    const far = random() * random() * size;
    context.beginPath();
    context.ellipse(x + Math.cos(angle) * far, y + Math.sin(angle) * far, size * (0.05 + random() * 0.18), size * (0.05 + random() * 0.18), random() * 3, 0, FULL_TURN);
    context.fill();
  }
}

// Rust running down from a place.
function runs(context, random, x, y, long, colour) {
  for (let index = 0; index < 7; index += 1) {
    const left = x + (random() - 0.5) * 0.3;
    const length = long * (0.3 + random() * 0.7);
    const fade = context.createLinearGradient(0, y, 0, y + length);
    fade.addColorStop(0, colour);
    fade.addColorStop(1, "rgba(60, 30, 10, 0)");
    context.fillStyle = fade;
    context.fillRect(left, y, 0.02 + random() * 0.06, length);
  }
}

// Crumpled foil or cloth: folds as bright and dark slivers.
function crumple(context, random, [left, top, width, height], colours, count) {
  context.save();
  context.beginPath();
  context.rect(left, top, width, height);
  context.clip();
  context.fillStyle = colours[0];
  context.fillRect(left, top, width, height);
  for (let index = 0; index < count; index += 1) {
    const x = left + random() * width;
    const y = top + random() * height;
    const long = (0.05 + random() * 0.24) * width;
    const angle = random() * FULL_TURN;
    const bend = angle + 1.2 + random() * 1.2;
    const wide = long * (0.15 + random() * 0.5);
    const shade = context.createLinearGradient(x, y, x + Math.cos(bend) * wide, y + Math.sin(bend) * wide);
    shade.addColorStop(0, colours[1 + Math.floor(random() * (colours.length - 1))]);
    shade.addColorStop(1, "rgba(0, 0, 0, 0)");
    context.globalAlpha = 0.35 + random() * 0.6;
    context.fillStyle = shade;
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x + Math.cos(angle) * long, y + Math.sin(angle) * long);
    context.lineTo(x + Math.cos(angle) * long * 0.6 + Math.cos(bend) * wide, y + Math.sin(angle) * long * 0.6 + Math.sin(bend) * wide);
    context.lineTo(x + Math.cos(bend) * wide * 0.7, y + Math.sin(bend) * wide * 0.7);
    context.fill();
  }
  context.restore();
}

/* The paints that repeat. Each gives a canvas; how many metres it covers is in PAINT_SIZES. */

// How many metres each paint covers before it repeats: [across, up].
export const PAINT_SIZES = {
  yellow: [18, 3], brown: [8, 5], dark: [9, 4.4], slab: [12, 12], steel: [3, 3], rock: [26, 26],
  inner: [8, 5], floor: [4, 4], spire: [30, 40], pressed: [4.8, 0.8],
};

function paintYellow(size, noise) {
  const sheet = createSheet(size * 2, size / 2, 18, 3, "#c9a561");
  const { context } = sheet;
  const random = createRandom(5);
  // Panels of slightly different paint, some dirtier than others.
  const seams = [0, 4.4, 9.3, 13.4];
  seams.forEach((left, index) => {
    const right = [4.4, 9.3, 13.4, 18][index];
    context.fillStyle = ["#ccab68", "#c29c58", "#d3b473", "#c7a35f"][index];
    context.fillRect(left, 0, right - left, 3);
    // Dents: a dark side and a bright side.
    for (let count = 0; count < 34; count += 1) {
      const x = left + 0.3 + random() * (right - left - 0.6);
      const y = 0.3 + random() * 2.4;
      const radius = 0.05 + random() * random() * 0.34;
      const dent = context.createRadialGradient(x - radius * 0.3, y - radius * 0.4, radius * 0.1, x, y, radius);
      dent.addColorStop(0, "rgba(70, 38, 10, 0.4)");
      dent.addColorStop(0.7, "rgba(255, 225, 150, 0.2)");
      dent.addColorStop(1, "rgba(255, 225, 150, 0)");
      context.fillStyle = dent;
      context.beginPath();
      context.ellipse(x, y, radius, radius * 0.7, 0, 0, FULL_TURN);
      context.fill();
    }
  });
  roughen(sheet, noise.coarse, "overlay", 0.24, 1, 5);
  roughen(sheet, noise.fine, "multiply", 0.14, 2, 12);
  // Broad washed-out stripes from the rain of sand (07).
  for (let count = 0; count < 46; count += 1) {
    context.fillStyle = ["rgba(96, 60, 24, 0.1)", "rgba(255, 228, 160, 0.1)"][count % 2];
    context.fillRect(random() * 18, 0, 0.1 + random() * 0.6, 3);
  }
  for (const x of seams) {
    for (const shift of [0, 18]) {
      runs(context, random, x + shift, 0.1, 2.6, "rgba(66, 30, 10, 0.2)");
      stain(context, random, x + shift, 0.4 + random(), 0.2, "rgba(38, 20, 12, 0.28)", 30);
      stain(context, random, x + shift, 2.2, 0.2, "rgba(38, 20, 12, 0.25)", 26);
    }
    seam(context, [[x, 0], [x, 3]], 0.045, true);
  }
  for (let count = 0; count < 24; count += 1) {
    stain(context, random, random() * 18, random() * 3, 0.06 + random() * random() * 0.3, "rgba(74, 36, 16, 0.2)", 16);
    runs(context, random, random() * 18, random() * 1.6, 1.6, "rgba(96, 58, 24, 0.14)");
  }
  // Scratches and rivets.
  for (let count = 0; count < 16; count += 1) {
    const x = random() * 18;
    const y = random() * 3;
    line(context, [[x, y], [x + random() * 0.5, y + (random() - 0.5) * 0.1]], 0.012, "rgba(60, 34, 16, 0.5)");
  }
  for (let x = 0.5; x < 18; x += 1.13) {
    dot(context, x, 2.86, 0.016, "rgba(50, 28, 12, 0.6)");
    dot(context, x, 0.14, 0.016, "rgba(50, 28, 12, 0.5)");
  }
  return sheet.canvas;
}

function paintBrown(size, noise) {
  const sheet = createSheet(size, Math.round(size * 0.625), 8, 5, "#876745");
  const { context } = sheet;
  const random = createRandom(9);
  // Two large plain panels, as on the block under the tanks (08).
  [[0, 4, "#8c6c49"], [4, 8, "#846543"]].forEach(([left, right, colour]) => {
    context.fillStyle = colour;
    context.fillRect(left, 0, right - left, 5);
  });
  roughen(sheet, noise.coarse, "overlay", 0.22);
  roughen(sheet, noise.fine, "multiply", 0.1, 2);
  // A few long stains where water ran down from the edge.
  for (const [x, wide, long] of [[1.5, 0.3, 2.9], [3.2, 0.12, 1.8], [5.4, 0.2, 3.6], [6.9, 0.34, 2.2]]) {
    const fade = context.createLinearGradient(0, 0, 0, long);
    fade.addColorStop(0, "rgba(38, 23, 14, 0.2)");
    fade.addColorStop(0.7, "rgba(38, 23, 14, 0.14)");
    fade.addColorStop(1, "rgba(38, 23, 14, 0)");
    context.fillStyle = fade;
    for (let run = 0; run < 9; run += 1) {
      context.fillRect(x + (random() + random() - 1) * wide, 0, wide * (0.2 + random() * 0.6), long * (0.6 + random() * 0.4));
    }
  }
  for (const x of [0, 4, 8]) {
    seam(context, [[x, 0], [x, 5]], 0.04, true);
    for (let y = 0.2; y < 5; y += 0.45) {
      dot(context, x - 0.12, y, 0.022, "rgba(35, 20, 10, 0.7)");
      dot(context, x + 0.14, y, 0.022, "rgba(35, 20, 10, 0.7)");
    }
  }
  const foot = context.createLinearGradient(0, 3.8, 0, 5);
  foot.addColorStop(0, "rgba(40, 24, 14, 0)");
  foot.addColorStop(1, "rgba(40, 24, 14, 0.6)");
  context.fillStyle = foot;
  context.fillRect(0, 3.8, 8, 1.2);
  return sheet.canvas;
}

// The ground floors: dark panels with X braces and vents between lighter posts.
function paintDark(size, noise) {
  const sheet = createSheet(size, Math.round(size / 2), 9, 4.4, "#403a37");
  const { context } = sheet;
  const random = createRandom(21);
  [0, 3, 6].forEach((left, index) => {
    const face = context.createLinearGradient(left, 0, left + 3, 4.4);
    face.addColorStop(0, "#4a4441");
    face.addColorStop(1, "#34302e");
    context.fillStyle = face;
    context.fillRect(left + 0.2, 0.2, 2.6, 4);
    if (index !== 1) {
      for (const points of [[[left + 0.3, 0.3], [left + 2.7, 4.1]], [[left + 2.7, 0.3], [left + 0.3, 4.1]]]) {
        line(context, points, 0.2, "rgba(14, 11, 10, 0.8)");
        line(context, points, 0.12, "#857a70");
      }
      dot(context, left + 1.5, 2.2, 0.24, "#6d635b");
    } else {
      seam(context, [[left + 1.5, 0.2], [left + 1.5, 4.2]], 0.035, true);
      seam(context, [[left + 0.2, 1.5], [left + 2.8, 1.5]], 0.035, false);
    }
    // A vent near the ground.
    context.fillStyle = "#a59884";
    context.fillRect(left + 0.9, 3.5, 0.9, 0.42);
    for (let bar = 0; bar < 9; bar += 1) {
      context.fillStyle = "#171312";
      context.fillRect(left + 0.96 + bar * 0.09, 3.56, 0.05, 0.3);
    }
    line(context, [[left + 0.2, 0.2], [left + 2.8, 0.2], [left + 2.8, 4.2], [left + 0.2, 4.2], [left + 0.2, 0.2]], 0.07, "#15110f");
    context.fillStyle = "#6b5b48";
    context.fillRect(left, 0, 0.17, 4.4);
    line(context, [[left + 0.17, 0], [left + 0.17, 4.4]], 0.05, "#120e0c");
  });
  roughen(sheet, noise.coarse, "overlay", 0.35);
  roughen(sheet, noise.fine, "multiply", 0.2, 3);
  for (let count = 0; count < 22; count += 1) {
    stain(context, random, random() * 9, random() * 4.4, 0.4, "rgba(110, 66, 34, 0.25)", 16);
  }
  return sheet.canvas;
}

// Big pale concrete slabs with rows of holes along some joints.
function paintSlab(size, noise) {
  const sheet = createSheet(size, size, 12, 12, "#cfc0a3");
  const { context } = sheet;
  const random = createRandom(31);
  const across = [0, 3.7, 7.6, 12];
  const down = [0, 2.8, 6.4, 9.1, 12];
  for (let row = 0; row < 4; row += 1) {
    for (let column = 0; column < 3; column += 1) {
      context.fillStyle = ["#d2c3a6", "#c9b999", "#dacbad", "#c5b496"][Math.floor(random() * 4)];
      context.fillRect(across[column], down[row], across[column + 1] - across[column], down[row + 1] - down[row]);
    }
  }
  roughen(sheet, noise.coarse, "overlay", 0.24);
  roughen(sheet, noise.middle, "overlay", 0.2, 2);
  roughen(sheet, noise.fine, "multiply", 0.12, 5);
  for (let count = 0; count < 60; count += 1) {
    stain(context, random, random() * 12, random() * 12, 0.2 + random() * 0.8, "rgba(66, 50, 38, 0.06)", 14);
    const x = random() * 12;
    const y = random() * 12;
    line(context, [[x, y], [x + (random() - 0.5) * 1.8, y + (random() - 0.5) * 1.8]], 0.012, "rgba(70, 52, 40, 0.5)");
  }
  for (const x of across) {
    seam(context, [[x, 0], [x, 12]], 0.045, true);
  }
  down.forEach((y, index) => {
    seam(context, [[0, y], [12, y]], 0.045, false);
    if (index % 2 === 1) {
      context.fillStyle = "rgba(84, 72, 58, 0.55)";
      context.fillRect(0, y - 0.34, 12, 0.26);
      for (let x = 0.12; x < 12; x += 0.2) {
        dot(context, x, y - 0.21, 0.045, "rgba(28, 20, 15, 0.85)");
      }
    }
  });
  return sheet.canvas;
}

function paintSteel(size, noise) {
  const sheet = createSheet(size / 2, size / 2, 3, 3, "#8a8782");
  const { context } = sheet;
  const random = createRandom(41);
  roughen(sheet, noise.coarse, "overlay", 0.5);
  roughen(sheet, noise.fine, "overlay", 0.4, 2);
  for (const place of [0, 1.5]) {
    seam(context, [[place, 0], [place, 3]], 0.02, true);
    seam(context, [[0, place], [3, place]], 0.02, false);
    for (let step = 0.14; step < 3; step += 0.34) {
      dot(context, place + 0.07, step, 0.014, "rgba(26, 24, 22, 0.8)");
      dot(context, step, place + 0.07, 0.014, "rgba(26, 24, 22, 0.8)");
    }
  }
  for (let count = 0; count < 50; count += 1) {
    const x = random() * 3;
    const y = random() * 3;
    line(context, [[x, y], [x + (random() - 0.5) * 0.7, y + (random() - 0.5) * 0.25]], 0.006, "rgba(225, 218, 205, 0.45)");
    stain(context, random, x, y, 0.12 + random() * 0.2, "rgba(76, 44, 24, 0.13)", 10);
  }
  return sheet.canvas;
}

// Red rock: worn blocks in rough layers, each lit along its top, with dark gaps between them.
function paintRock(size, noise) {
  const sheet = createSheet(size, size, 26, 26, "#84452e");
  const { context } = sheet;
  const random = createRandom(51);
  const tones = ["#b0633f", "#a05135", "#bd7550", "#944831", "#ab5e40", "#c4835d"];
  // The gaps between the blocks: every layer's lower edge is the next one's upper edge.
  const edges = [0];
  while (edges[edges.length - 1] < 24.4) {
    edges.push(edges[edges.length - 1] + 0.7 + random() * random() * 3.4);
  }
  edges[edges.length - 1] = 26;
  const waves = edges.map((unused, index) => {
    if (index === 0 || index === edges.length - 1) {
      return 0;
    }
    return random() * FULL_TURN;
  });
  function edgeAt(index, x) {
    const share = (x / 26) * FULL_TURN;
    return edges[index] + 0.22 * Math.sin(share * 2 + waves[index]) + 0.13 * Math.sin(share * 5 + waves[index] * 3);
  }
  for (let layer = 0; layer < edges.length - 1; layer += 1) {
    const stops = [0];
    while (stops[stops.length - 1] < 23.6) {
      stops.push(stops[stops.length - 1] + 1.4 + random() * random() * 7);
    }
    stops[stops.length - 1] = 26;
    for (let part = 0; part < stops.length - 1; part += 1) {
      const [left, right] = [stops[part] + 0.05, stops[part + 1] - 0.05];
      const [slantLeft, slantRight] = [(random() - 0.5) * 0.4, (random() - 0.5) * 0.4];
      const points = [];
      for (let step = 0; step <= 6; step += 1) {
        const x = left + ((right - left) * step) / 6;
        const corner = Math.max(0, Math.abs(step - 3) - 2) * 0.2;
        points.push([x, edgeAt(layer, x) + 0.05 + corner + random() * 0.09]);
      }
      const last = points[6];
      points.push([last[0] + slantRight * 0.4, (last[1] + edgeAt(layer + 1, right)) / 2]);
      for (let step = 6; step >= 0; step -= 1) {
        const x = left + ((right - left) * step) / 6;
        const corner = Math.max(0, Math.abs(step - 3) - 2) * 0.2;
        points.push([x, edgeAt(layer + 1, x) - 0.05 - corner - random() * 0.09]);
      }
      points.push([left + slantLeft * 0.4, (points[0][1] + edgeAt(layer + 1, left)) / 2]);
      const [top, foot] = [edges[layer], edges[layer + 1]];
      const light = context.createLinearGradient(0, top, 0, foot);
      const tone = tones[Math.floor(random() * tones.length)];
      light.addColorStop(0, tone);
      light.addColorStop(0.7, tone);
      light.addColorStop(1, "#8a4731");
      context.fillStyle = light;
      context.beginPath();
      points.forEach(([x, y]) => { context.lineTo(x, y); });
      context.fill();
      line(context, points.slice(0, 7).map(([x, y]) => { return [x, y + 0.07]; }), 0.07, "rgba(246, 190, 150, 0.2)");
      // Chips and cracks of its own.
      for (let count = 0; count < 9; count += 1) {
        const x = left + random() * (right - left);
        const y = top + random() * (foot - top);
        const long = 0.2 + random() * 0.8;
        line(context, [[x, y], [x + (random() - 0.5) * long, y + long * 0.5], [x + (random() - 0.5) * long * 1.4, y + long]], 0.02 + random() * 0.05, "rgba(52, 20, 14, 0.5)");
        line(context, [[x - long * 0.5, y], [x + long * 0.4, y + (random() - 0.5) * 0.12]], 0.03, "rgba(236, 164, 118, 0.26)");
      }
    }
  }
  roughen(sheet, noise.coarse, "overlay", 0.6);
  roughen(sheet, noise.middle, "overlay", 0.6, 2);
  roughen(sheet, noise.fine, "overlay", 0.6, 3);
  return sheet.canvas;
}

// The rooms' grey-brown walls with bolted seams.
function paintInner(size, noise) {
  const sheet = createSheet(size, Math.round(size * 0.625), 8, 5, "#8d8274");
  const { context } = sheet;
  const random = createRandom(61);
  roughen(sheet, noise.coarse, "overlay", 0.24);
  roughen(sheet, noise.fine, "multiply", 0.16, 2);
  // Old water has run down it: long darker and paler streaks (4-3).
  for (let count = 0; count < 9; count += 1) {
    const x = random() * 8;
    const wide = 0.1 + random() * 0.42;
    const top = random() * 2;
    const low = 1.4 + random() * 1.6;
    const fade = context.createLinearGradient(0, top, 0, top + low);
    const tone = ["60, 48, 40", "214, 196, 166"][count % 2];
    fade.addColorStop(0, `rgba(${tone}, 0)`);
    fade.addColorStop(0.35, `rgba(${tone}, 0.055)`);
    fade.addColorStop(1, `rgba(${tone}, 0)`);
    context.fillStyle = fade;
    // Many thin ones on top of each other, so that no streak has a hard edge.
    for (let run = 0; run < 26; run += 1) {
      context.fillRect(x + (random() + random() - 1) * wide, 0, 0.05 + random() * wide, 5);
    }
  }
  for (let count = 0; count < 12; count += 1) {
    const x = random() * 8;
    for (let step = 0; step < 14; step += 1) {
      stain(context, random, x + (random() - 0.5) * 0.24, step * 0.2 + random(), 0.2, "rgba(206, 186, 156, 0.08)", 7);
    }
    stain(context, random, random() * 8, random() * 5, 0.9, "rgba(50, 36, 28, 0.025)", 26);
  }
  for (const x of [0, 2, 2.35, 5, 6.7]) {
    seam(context, [[x, 0], [x, 5]], 0.03, true);
    for (let y = 0.16; y < 5; y += 0.6) {
      dot(context, x + 0.1, y, 0.028, "rgba(30, 24, 20, 0.85)");
      dot(context, x + 0.1, y + 0.13, 0.028, "rgba(30, 24, 20, 0.85)");
    }
  }
  seam(context, [[0, 1.9], [8, 1.9]], 0.025, false);
  seam(context, [[0, 4.4], [8, 4.4]], 0.05, false);
  return sheet.canvas;
}

// Floor plates: a raised diamond pattern in frames, and smooth ones between them.
function paintFloor(size, noise) {
  const sheet = createSheet(size, size, 4, 4, "#6f7069");
  const { context } = sheet;
  context.fillStyle = "#66675f";
  context.fillRect(2, 0, 2, 4);
  context.strokeStyle = "rgba(26, 28, 26, 0.8)";
  context.lineWidth = 0.016;
  for (let place = -4; place < 4; place += 0.125) {
    context.beginPath();
    context.moveTo(place, 0);
    context.lineTo(place + 4, 4);
    context.moveTo(place + 4, 0);
    context.lineTo(place, 4);
    context.save();
    context.beginPath();
    context.rect(0.1, 0.1, 1.8, 1.8);
    context.rect(2.1, 2.1, 1.8, 1.8);
    context.clip();
    context.beginPath();
    context.moveTo(place, 0);
    context.lineTo(place + 4, 4);
    context.moveTo(place + 4, 0);
    context.lineTo(place, 4);
    context.stroke();
    context.restore();
  }
  for (const place of [0, 2]) {
    seam(context, [[place, 0], [place, 4]], 0.05, true);
    seam(context, [[0, place], [4, place]], 0.05, false);
  }
  roughen(sheet, noise.coarse, "overlay", 0.6);
  roughen(sheet, noise.fine, "multiply", 0.35, 2);
  return sheet.canvas;
}

function paintSpire(size, noise) {
  const sheet = createSheet(size, size, 30, 40, "#bdac90");
  const { context } = sheet;
  const random = createRandom(71);
  for (let y = 0; y < 40; y += 5) {
    for (let x = 0; x < 30; x += 5) {
      const light = random();
      context.fillStyle = `rgba(${90 + light * 130}, ${74 + light * 122}, ${56 + light * 104}, 0.12)`;
      context.fillRect(x, y, 5, 5);
    }
  }
  roughen(sheet, noise.coarse, "overlay", 0.4);
  for (let count = 0; count < 60; count += 1) {
    runs(context, random, random() * 30, random() * 30, 14, "rgba(92, 62, 36, 0.16)");
  }
  for (let x = 0; x <= 30; x += 5) {
    line(context, [[x, 0], [x, 40]], 0.16, "rgba(60, 42, 28, 0.55)");
  }
  for (let y = 0; y <= 40; y += 5) {
    line(context, [[0, y], [30, y]], 0.13, "rgba(60, 42, 28, 0.5)");
  }
  return sheet.canvas;
}

// The low brown edge of the roofs, pressed into triangles.
function paintPressed(size, noise) {
  const sheet = createSheet(size, Math.round(size / 4), 4.8, 0.8, "#7c5136");
  const { context } = sheet;
  for (let index = 0; index < 8; index += 1) {
    const left = index * 0.6;
    let foot = 0.68;
    let tip = 0.14;
    if (index % 2 === 1) {
      foot = 0.14;
      tip = 0.68;
    }
    context.fillStyle = "#4a2c1d";
    context.beginPath();
    context.moveTo(left - 0.18, foot);
    context.lineTo(left + 0.78, foot);
    context.lineTo(left + 0.3, tip);
    context.fill();
    line(context, [[left - 0.18, foot], [left + 0.78, foot], [left + 0.3, tip], [left - 0.18, foot]], 0.03, "#a5714c");
  }
  line(context, [[0, 0.03], [4.8, 0.03]], 0.07, "#94643f");
  line(context, [[0, 0.77], [4.8, 0.77]], 0.07, "#5a3a26");
  roughen(sheet, noise.coarse, "overlay", 0.5);
  roughen(sheet, noise.fine, "multiply", 0.3, 2);
  return sheet.canvas;
}

/* The hatch: four steel leaves with the worn white mark of nested chevrons (picture 02). */

function paintHatch(size, noise) {
  const sheet = createSheet(size, size, 11, 11, "#625a50");
  const { context } = sheet;
  const random = createRandom(81);
  for (let leaf = 0; leaf < 4; leaf += 1) {
    context.fillStyle = ["#665d52", "#5b534a", "#6b6257", "#5f574c"][leaf];
    context.fillRect(leaf * 2.75, 0, 2.75, 11);
  }
  // The mark lies across all the leaves: a diamond in the middle and bent bars round it.
  context.strokeStyle = "rgba(226, 214, 190, 0.85)";
  context.fillStyle = "rgba(226, 214, 190, 0.85)";
  context.lineJoin = "miter";
  context.lineWidth = 0.78;
  // A small diamond, a ring round it, and a wide chevron above and below.
  for (const [half, high, isFull] of [[0.95, 0.8, true], [2.7, 2.15, false]]) {
    context.beginPath();
    context.moveTo(5.5 - half, 5.5);
    context.lineTo(5.5, 5.5 - high);
    context.lineTo(5.5 + half, 5.5);
    context.lineTo(5.5, 5.5 + high);
    context.closePath();
    if (isFull) {
      context.fill();
    } else {
      context.stroke();
    }
  }
  for (const side of [-1, 1]) {
    context.beginPath();
    context.moveTo(0.9, 5.5 + side * 0.75);
    context.lineTo(3.1, 5.5 + side * 1.6);
    context.lineTo(5.5, 5.5 + side * 3.6);
    context.lineTo(7.9, 5.5 + side * 1.6);
    context.lineTo(10.1, 5.5 + side * 0.75);
    context.stroke();
  }
  // Boots and sand have taken most of it off again.
  for (let count = 0; count < 150; count += 1) {
    stain(context, random, random() * 11, random() * 11, 0.1 + random() * 0.4, "rgba(92, 82, 70, 0.5)", 9);
  }
  roughen(sheet, noise.coarse, "overlay", 0.5);
  roughen(sheet, noise.fine, "multiply", 0.35, 4);
  for (let leaf = 0; leaf <= 4; leaf += 1) {
    const x = Math.min(10.94, leaf * 2.75 + 0.03);
    line(context, [[x, 0], [x, 11]], 0.16, "#2a2520");
    line(context, [[x + 0.12, 0], [x + 0.12, 11]], 0.05, "#8d8271");
    if (leaf < 4) {
      line(context, [[x + 0.2, 0.3], [x + 2.5, 5.5], [x + 0.2, 10.7]], 0.05, "rgba(30, 25, 20, 0.5)");
    }
  }
  line(context, [[0, 0.06], [11, 0.06]], 0.14, "#2a2520");
  line(context, [[0, 10.94], [11, 10.94]], 0.14, "#2a2520");
  return sheet.canvas;
}

/* The sheet of small things. Each is drawn in a square of one by one. */

function frameOn(context, colour, thick) {
  context.strokeStyle = colour;
  context.lineWidth = thick;
  context.strokeRect(thick / 2, thick / 2, 1 - thick, 1 - thick);
}

function braceOn(context, colour, thick) {
  for (const [first, second] of [[[0.05, 0.5], [0.5, 0.05]], [[0.5, 0.05], [0.95, 0.5]], [[0.95, 0.5], [0.5, 0.95]], [[0.5, 0.95], [0.05, 0.5]]]) {
    line(context, [first, second], thick * 1.7, "rgba(10, 8, 7, 0.8)");
    line(context, [first, second], thick, colour);
  }
}

const CELL_PAINTERS = {
  // A crate's side: gold foil behind a black frame, a grey plate in the middle (13).
  foil(context, random) {
    crumple(context, random, [0, 0, 1, 1], ["#5e3a17", "#2a1708", "#c8913d", "#f0c56a", "#8a5320", "#3a200c"], 420);
    braceOn(context, "#544c45", 0.035);
    for (const [size, colour] of [[0.2, "#1b1715"], [0.17, "#7d766c"], [0.09, "#3a3531"], [0.065, "#9b9387"]]) {
      context.fillStyle = colour;
      context.beginPath();
      context.moveTo(0.5, 0.5 - size);
      context.lineTo(0.5 + size, 0.5);
      context.lineTo(0.5, 0.5 + size);
      context.lineTo(0.5 - size, 0.5);
      context.fill();
    }
    frameOn(context, "#1c1917", 0.085);
    frameOn(context, "#4b453f", 0.03);
  },
  // Its other sides: plain dark panels with the same brace.
  braced(context) {
    context.fillStyle = "#4b4741";
    context.fillRect(0, 0, 1, 1);
    braceOn(context, "#6f675d", 0.05);
    dot(context, 0.5, 0.5, 0.09, "#5c554d");
    frameOn(context, "#1e1a18", 0.1);
    frameOn(context, "#5a534b", 0.035);
  },
  // A quarter of a node: a steel plate with white dots. Its tip is at the top.
  node(context) {
    context.fillStyle = "#8c898f";
    context.fillRect(0, 0, 1, 1);
    const shade = context.createLinearGradient(0, 0, 0, 1);
    shade.addColorStop(0, "rgba(255, 255, 255, 0.2)");
    shade.addColorStop(1, "rgba(10, 10, 20, 0.35)");
    context.fillStyle = shade;
    context.fillRect(0, 0, 1, 1);
    line(context, [[0.5, 0], [0.5, 0.46]], 0.012, "rgba(20, 18, 22, 0.6)");
    line(context, [[0.27, 0.62], [0.73, 0.62]], 0.012, "rgba(20, 18, 22, 0.6)");
    line(context, [[0.5, 0.04], [0.02, 0.98], [0.98, 0.98], [0.5, 0.04]], 0.05, "rgba(26, 22, 24, 0.9)");
    line(context, [[0.5, 0.09], [0.07, 0.93], [0.93, 0.93], [0.5, 0.09]], 0.014, "rgba(226, 214, 190, 0.6)");
    for (const [x, y] of [[0.5, 0.36], [0.36, 0.66], [0.64, 0.66], [0.5, 0.82]]) {
      dot(context, x, y, 0.03, "rgba(16, 15, 20, 0.7)");
      dot(context, x, y, 0.018, "#ffffff");
    }
  },
  // An arrow box: one white chevron pointing up (17).
  arrow(context) {
    context.fillStyle = "#a89b8b";
    context.fillRect(0, 0, 1, 1);
    frameOn(context, "#5d544b", 0.06);
    line(context, [[0.06, 0.12], [0.94, 0.12]], 0.02, "rgba(50, 42, 36, 0.7)");
    line(context, [[0.32, 0.6], [0.5, 0.42], [0.68, 0.6]], 0.1, "rgba(40, 32, 28, 0.6)");
    line(context, [[0.32, 0.59], [0.5, 0.41], [0.68, 0.59]], 0.07, "#fffdf4");
    for (const [x, y] of [[0.1, 0.06], [0.9, 0.06], [0.1, 0.92], [0.9, 0.92]]) {
      dot(context, x, y, 0.018, "#2c2622");
    }
  },
  // The front of an old monitor (12, 2-3).
  monitor(context) {
    context.fillStyle = "#8d8a80";
    context.fillRect(0, 0, 1, 1);
    frameOn(context, "#4f4c46", 0.05);
    context.fillStyle = "#26251f";
    context.fillRect(0.1, 0.1, 0.8, 0.68);
    const glass = context.createLinearGradient(0.1, 0.1, 0.9, 0.78);
    glass.addColorStop(0, "#39423f");
    glass.addColorStop(0.45, "#151a1a");
    glass.addColorStop(1, "#20282a");
    context.fillStyle = glass;
    context.fillRect(0.14, 0.14, 0.72, 0.6);
    for (let x = 0.62; x < 0.88; x += 0.08) {
      dot(context, x, 0.87, 0.02, "#2b2925");
    }
  },
  // A console's desk: dark, with blocks of lit keys (12).
  keys(context, random) {
    context.fillStyle = "#4a4a45";
    context.fillRect(0, 0, 1, 1);
    frameOn(context, "#2a2926", 0.04);
    for (const [left, top, columns, rows] of [[0.08, 0.14, 4, 3], [0.4, 0.14, 5, 2], [0.4, 0.5, 5, 3], [0.74, 0.16, 3, 5]]) {
      context.fillStyle = "#1d1c1a";
      context.fillRect(left - 0.02, top - 0.03, columns * 0.062 + 0.02, rows * 0.1 + 0.03);
      for (let row = 0; row < rows; row += 1) {
        for (let column = 0; column < columns; column += 1) {
          context.fillStyle = "#5c5a50";
          if (random() < 0.42) {
            context.fillStyle = "#fff6cf";
          }
          context.fillRect(left + column * 0.062, top + row * 0.1, 0.044, 0.062);
        }
      }
    }
    context.fillStyle = "#33322e";
    context.fillRect(0.07, 0.62, 0.26, 0.26);
  },
  // The round end of a big tank: ribs like the spokes of a wheel (3-2, 09).
  tankEnd(context) {
    context.fillStyle = "#6e645a";
    context.fillRect(0, 0, 1, 1);
    for (const [radius, colour] of [[0.5, "#5a5048"], [0.45, "#7e7367"], [0.4, "#4d443d"], [0.385, "#74695e"], [0.24, "#483f38"], [0.225, "#7f7468"], [0.12, "#3f3731"], [0.1, "#8d8171"]]) {
      dot(context, 0.5, 0.5, radius, colour);
    }
    for (let index = 0; index < 48; index += 1) {
      const angle = (index / 48) * FULL_TURN;
      line(context, [[0.5 + Math.cos(angle) * 0.26, 0.5 + Math.sin(angle) * 0.26], [0.5 + Math.cos(angle) * 0.37, 0.5 + Math.sin(angle) * 0.37]], 0.014, "rgba(38, 31, 27, 0.85)");
    }
    for (let index = 0; index < 12; index += 1) {
      const angle = (index / 12) * FULL_TURN;
      dot(context, 0.5 + Math.cos(angle) * 0.17, 0.5 + Math.sin(angle) * 0.17, 0.012, "#2c2521");
    }
  },
  // The side of a console: a screwed plate with a sunken panel (05).
  console(context) {
    context.fillStyle = "#8f8d84";
    context.fillRect(0, 0, 1, 1);
    context.fillStyle = "#7f7d74";
    context.fillRect(0.12, 0.14, 0.76, 0.72);
    line(context, [[0.12, 0.86], [0.12, 0.14], [0.88, 0.14]], 0.02, "#45433d");
    line(context, [[0.88, 0.14], [0.88, 0.86], [0.12, 0.86]], 0.02, "#b3b0a4");
    frameOn(context, "#3f3d38", 0.03);
    for (const x of [0.06, 0.35, 0.65, 0.94]) {
      dot(context, x, 0.07, 0.018, "#2c2a26");
      dot(context, x, 0.93, 0.018, "#2c2a26");
    }
    context.fillStyle = "#2c2a26";
    for (let bar = 0; bar < 5; bar += 1) {
      context.fillRect(0.62, 0.5 + bar * 0.05, 0.18, 0.024);
    }
  },
  // A tall black cabinet with six little screens and a bigger one (4-3).
  screens(context) {
    context.fillStyle = "#2a2826";
    context.fillRect(0, 0, 1, 1);
    frameOn(context, "#4a4642", 0.04);
    for (let row = 0; row < 3; row += 1) {
      for (let column = 0; column < 2; column += 1) {
        context.fillStyle = "#8a8579";
        context.fillRect(0.14 + column * 0.37, 0.07 + row * 0.18, 0.34, 0.16);
        context.fillStyle = "#1a201f";
        context.fillRect(0.18 + column * 0.37, 0.095 + row * 0.18, 0.26, 0.11);
      }
    }
    context.fillStyle = "#6d695f";
    context.fillRect(0.2, 0.68, 0.6, 0.2);
    context.fillStyle = "#dfe9dd";
    context.fillRect(0.27, 0.71, 0.4, 0.13);
    context.fillStyle = "#51625e";
    context.fillRect(0.3, 0.73, 0.2, 0.05);
  },
  vent(context) {
    context.fillStyle = "#3a3633";
    context.fillRect(0, 0, 1, 1);
    for (let y = 0.08; y < 0.95; y += 0.085) {
      line(context, [[0.06, y], [0.94, y]], 0.045, "#141110");
      line(context, [[0.06, y + 0.035], [0.94, y + 0.035]], 0.016, "#7a7269");
    }
    frameOn(context, "#55504a", 0.05);
  },
  // Yellow-green foil on the wall behind the monitors (2-3).
  greenFoil(context, random) {
    crumple(context, random, [0, 0, 1, 1], ["#6c7420", "#39400e", "#aeb440", "#dfe07a", "#4a5215", "#8b9330"], 380);
    for (const y of [0.24, 0.5, 0.76]) {
      line(context, [[0, y], [1, y]], 0.02, "#3a3f12");
    }
    frameOn(context, "#2c2f1c", 0.05);
  },
  // Crumpled blue sheets round the doorways (2-2, 4-4).
  sheet(context, random) {
    crumple(context, random, [0, 0, 1, 1], ["#5b6d92", "#2b3a5c", "#91a6cc", "#b9cbe6", "#3c4d74", "#1f2b48"], 360);
  },
  fan(context) {
    context.fillStyle = "#3b3a38";
    context.fillRect(0, 0, 1, 1);
    for (let radius = 0.48; radius > 0.05; radius -= 0.06) {
      dot(context, 0.5, 0.5, radius, "#141312");
      dot(context, 0.5, 0.5, radius - 0.026, "#54504b");
    }
  },
  // A loose steel plate, pressed like an envelope (02, 03).
  plate(context, random) {
    context.fillStyle = "#91826d";
    context.fillRect(0, 0, 1, 1);
    for (const points of [[[0.04, 0.04], [0.4, 0.44]], [[0.96, 0.04], [0.6, 0.44]], [[0.04, 0.96], [0.4, 0.56]], [[0.96, 0.96], [0.6, 0.56]]]) {
      line(context, points, 0.05, "rgba(52, 42, 34, 0.7)");
      line(context, points, 0.025, "#a8977f");
    }
    line(context, [[0.4, 0.44], [0.6, 0.44], [0.6, 0.56], [0.4, 0.56], [0.4, 0.44]], 0.025, "rgba(52, 42, 34, 0.7)");
    frameOn(context, "#3c332b", 0.04);
    for (let count = 0; count < 14; count += 1) {
      stain(context, random, random(), random(), 0.14, "rgba(150, 92, 52, 0.4)", 12);
    }
  },
  lockers(context) {
    context.fillStyle = "#4f5450";
    context.fillRect(0, 0, 1, 1);
    for (let column = 0; column < 3; column += 1) {
      const left = 0.03 + column * 0.32;
      context.fillStyle = "#636964";
      context.fillRect(left, 0.04, 0.29, 0.92);
      for (let bar = 0; bar < 5; bar += 1) {
        context.fillStyle = "#262a28";
        context.fillRect(left + 0.05, 0.12 + bar * 0.03, 0.19, 0.014);
      }
      context.fillStyle = "#23211e";
      context.fillRect(left + 0.23, 0.48, 0.03, 0.09);
    }
    frameOn(context, "#2b2e2c", 0.03);
  },
  // A black machine's face: ribs, a panel and two orange lamps (06, 09).
  machine(context) {
    context.fillStyle = "#3b3836";
    context.fillRect(0, 0, 1, 1);
    for (let x = 0.08; x < 0.5; x += 0.07) {
      line(context, [[x, 0.12], [x, 0.9]], 0.034, "#1b1918");
      line(context, [[x + 0.026, 0.12], [x + 0.026, 0.9]], 0.01, "#6b655f");
    }
    context.fillStyle = "#4b4743";
    context.fillRect(0.56, 0.12, 0.36, 0.44);
    line(context, [[0.56, 0.56], [0.56, 0.12], [0.92, 0.12]], 0.016, "#1c1a19");
    for (const y of [0.2, 0.3, 0.4]) {
      line(context, [[0.62, y], [0.86, y]], 0.02, "#24211f");
    }
    context.fillStyle = "#ffc27a";
    context.fillRect(0.6, 0.68, 0.12, 0.045);
    context.fillRect(0.78, 0.68, 0.12, 0.045);
    frameOn(context, "#191716", 0.05);
  },
};

function paintCells(size, noise) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  const cell = size / 4;
  for (const [name, index] of Object.entries(CELLS)) {
    context.save();
    context.translate((index % 4) * cell, Math.floor(index / 4) * cell);
    context.scale(cell, cell);
    context.beginPath();
    context.rect(0, 0, 1, 1);
    context.clip();
    CELL_PAINTERS[name](context, createRandom(100 + index * 7));
    context.globalCompositeOperation = "overlay";
    context.globalAlpha = 0.35;
    context.drawImage(noise.coarse, 0, 0, 1, 1);
    context.globalCompositeOperation = "multiply";
    context.globalAlpha = 0.2;
    context.drawImage(noise.fine, 0, 0, 1, 1);
    context.restore();
  }
  return canvas;
}

/* Dry bushes and straw grass, cut out: four pictures side by side. */

function paintPlants(size) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size / 4;
  const context = canvas.getContext("2d");
  const random = createRandom(91);
  context.scale(size / 4, size / 4);
  function twig(x, y, angle, long, thick, depth, colours) {
    if (depth === 0 || long < 0.015 || Math.abs((x % 1) - 0.5) > 0.4 || y < 0.08) {
      return;
    }
    const endX = x + Math.sin(angle) * long;
    const endY = y - Math.cos(angle) * long;
    line(context, [[x, y], [endX, endY]], thick, colours[Math.floor(random() * colours.length)]);
    const count = 2 + Math.floor(random() * 2);
    for (let index = 0; index < count; index += 1) {
      twig(endX, endY, angle + (random() - 0.5) * 1.5, long * (0.55 + random() * 0.3), thick * 0.72, depth - 1, colours);
    }
  }
  context.lineCap = "round";
  for (const left of [0, 1]) {
    context.save();
    context.beginPath();
    context.rect(left + 0.01, 0, 0.98, 1);
    context.clip();
    for (let index = 0; index < 8; index += 1) {
      twig(left + 0.5 + (random() - 0.5) * 0.1, 1, (random() - 0.5) * 1.5, 0.17 + random() * 0.09, 0.016, 6, [["#5d2f22", "#7a3d29", "#96553a", "#4a251c"], ["#7a4a2c", "#a56a3e", "#5a3422", "#c08a55"]][left]);
    }
    context.restore();
  }
  for (const left of [2, 3]) {
    for (let index = 0; index < 90; index += 1) {
      const x = left + 0.5 + (random() - 0.5) * 0.5;
      const lean = (random() - 0.5) * 0.4 + (x - left - 0.5) * 0.7;
      const high = 0.3 + random() * 0.6;
      context.strokeStyle = ["#c79a5c", "#a4733f", "#e0b777", "#805430"][Math.floor(random() * 4)];
      context.lineWidth = 0.007 + random() * 0.007;
      context.beginPath();
      context.moveTo(x, 1);
      context.quadraticCurveTo(x + lean * 0.2, 1 - high * 0.6, Math.min(left + 0.98, Math.max(left + 0.02, x + lean)), 1 - high);
      context.stroke();
    }
  }
  return canvas;
}

// Paints everything. Returns { textures, noise, dispose() }; `textures` has one for every name
// in PAINT_SIZES, and cells, hatch and plants. `rest()` is waited for between two paints, so that
// the page stays quick while they are made.
export async function paintTown(THREE, { quality, anisotropy, rest }) {
  const size = { high: 2048, medium: 1024, low: 512 }[quality];
  const noisePicture = noiseCanvas(256);
  const noise = { coarse: greyNoise(noisePicture, 0), middle: greyNoise(noisePicture, 1), fine: greyNoise(noisePicture, 2) };
  const textures = {};
  function keep(name, canvas, isRepeating) {
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = anisotropy;
    if (isRepeating) {
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.RepeatWrapping;
    }
    textures[name] = texture;
  }
  const painters = { yellow: paintYellow, brown: paintBrown, dark: paintDark, slab: paintSlab, steel: paintSteel, rock: paintRock, inner: paintInner, floor: paintFloor, spire: paintSpire, pressed: paintPressed };
  const smaller = { inner: 1, floor: 2, spire: 2, pressed: 2, brown: 1 };
  for (const [name, paint] of Object.entries(painters)) {
    let pixels = size;
    if (smaller[name] !== undefined) {
      pixels = Math.min(1024, size) / smaller[name];
    }
    keep(name, paint(pixels, noise), true);
    await rest();
  }
  keep("hatch", paintHatch(Math.min(1024, size), noise), false);
  await rest();
  keep("cells", paintCells(size, noise), false);
  await rest();
  keep("plants", paintPlants(Math.min(2048, size * 2)), false);
  const noiseTexture = new THREE.CanvasTexture(noisePicture);
  noiseTexture.wrapS = THREE.RepeatWrapping;
  noiseTexture.wrapT = THREE.RepeatWrapping;
  return {
    textures,
    noise: noiseTexture,
    dispose() {
      noiseTexture.dispose();
      for (const texture of Object.values(textures)) {
        texture.dispose();
      }
    },
  };
}

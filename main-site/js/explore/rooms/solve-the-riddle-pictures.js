// Explore: the painted surfaces of the flooded rooms, made in the browser.
//   pale    worn light stone with fine cracks
//   dark    stone cut full of small lines and blocks
//   moss    lumps of moss, earth and roots
//   woven   panels plaited like baskets
//   leaves  what floats on the water: round leaves in every size
//   cards   hanging moss (left half) and twigs with small leaves (right half)
//   noise   soft clouds, for dirt, haze and the wind
// In the first four red is how pale a spot is, green its height and blue how
// much it shines. The next two are colours; their fourth part is what shows
// first (leaves) or at all (cards).

const SIZES = { high: 1024, medium: 1024, low: 512 };

function clamp(value) {
  return Math.min(1, Math.max(0, value));
}

// Layers of finer and finer smooth noise that repeats at its edges, 0 to 1.
function clouds(random, size, firstPeriod, layers) {
  const picture = new Float32Array(size * size);
  let share = 0.5;
  let total = 0;
  for (let layer = 0; layer < layers; layer += 1) {
    const period = firstPeriod * 2 ** layer;
    const corners = Float32Array.from({ length: period * period }, () => { return random(); });
    const columns = Array.from({ length: size }, (unused, column) => {
      const at = (column * period) / size;
      const left = Math.floor(at);
      const across = at - left;
      return [left, (left + 1) % period, across * across * (3 - 2 * across)];
    });
    for (let row = 0; row < size; row += 1) {
      const at = (row * period) / size;
      const top = Math.floor(at);
      const down = (at - top) * (at - top) * (3 - 2 * (at - top));
      const upper = top * period;
      const lower = ((top + 1) % period) * period;
      for (let column = 0; column < size; column += 1) {
        const [left, right, ease] = columns[column];
        const above = corners[upper + left] * (1 - ease) + corners[upper + right] * ease;
        const below = corners[lower + left] * (1 - ease) + corners[lower + right] * ease;
        picture[row * size + column] += (above * (1 - down) + below * down) * share;
      }
    }
    total += share;
    share *= 0.5;
  }
  return picture.map((value) => { return value / total; });
}

function newCanvas(size) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  return canvas;
}

// Draws `paint(place, put)` for a piece that may lie over the picture's edge:
// again on the other side, so that the picture can be laid end to end.
function overEdges(size, x, y, reach, paint) {
  for (const moveX of [0, -size, size]) {
    for (const moveY of [0, -size, size]) {
      const isSeen = x + moveX + reach > 0 && x + moveX - reach < size && y + moveY + reach > 0 && y + moveY - reach < size;
      if (isSeen) {
        paint(x + moveX, y + moveY);
      }
    }
  }
}

// Turns a grey drawing of heights into a data picture. toneOf(height, cloud,
// fine) gives [pale, height, shine].
function asData(canvas, cloud, fine, toneOf) {
  const pen = canvas.getContext("2d");
  const drawing = pen.getImageData(0, 0, canvas.width, canvas.height);
  const { data } = drawing;
  for (let index = 0; index < cloud.length; index += 1) {
    const [pale, height, shine] = toneOf(data[index * 4] / 255, cloud[index], fine[index]);
    data[index * 4] = clamp(pale) * 255;
    data[index * 4 + 1] = clamp(height) * 255;
    data[index * 4 + 2] = clamp(shine) * 255;
    data[index * 4 + 3] = 255;
  }
  pen.putImageData(drawing, 0, 0);
  return canvas;
}

function grey(level) {
  const value = Math.round(clamp(level) * 255);
  return `rgb(${value},${value},${value})`;
}

// Light plaster-like stone: broad soft scuffs that cross each other, a few long
// hair cracks and small chips.
function paintPale(size, random, cloud, fine) {
  const canvas = newCanvas(size);
  const pen = canvas.getContext("2d");
  const unit = size / 1024;
  pen.fillStyle = grey(0.6);
  pen.fillRect(0, 0, size, size);
  pen.lineCap = "round";
  for (let number = 0; number < 900; number += 1) {
    const reach = (20 + random() * 120) * unit;
    const angle = random() * Math.PI;
    const bow = (random() - 0.5) * reach * 0.5;
    const level = 0.4 + random() * 0.4;
    const wide = (2 + random() ** 2 * 22) * unit;
    overEdges(size, random() * size, random() * size, reach * 1.3, (x, y) => {
      pen.globalAlpha = 0.08;
      pen.strokeStyle = grey(level);
      pen.lineWidth = wide;
      pen.beginPath();
      pen.moveTo(x - Math.cos(angle) * reach, y - Math.sin(angle) * reach);
      pen.quadraticCurveTo(x - Math.sin(angle) * bow, y + Math.cos(angle) * bow, x + Math.cos(angle) * reach, y + Math.sin(angle) * reach);
      pen.stroke();
    });
  }
  for (let number = 0; number < 9; number += 1) {
    const heading = random() * Math.PI * 2;
    const steps = Array.from({ length: 16 }, () => { return [heading + (random() - 0.5) * 1.1, (12 + random() * 26) * unit]; });
    overEdges(size, random() * size, random() * size, 420 * unit, (x, y) => {
      pen.globalAlpha = 0.4;
      pen.strokeStyle = grey(0.3);
      pen.lineWidth = 1.1 * unit;
      pen.beginPath();
      pen.moveTo(x, y);
      let atX = x;
      let atY = y;
      for (const [way, long] of steps) {
        atX += Math.cos(way) * long;
        atY += Math.sin(way) * long;
        pen.lineTo(atX, atY);
      }
      pen.stroke();
    });
  }
  for (let number = 0; number < 130; number += 1) {
    const reach = (1 + random() ** 3 * 9) * unit;
    const level = 0.36 + random() * 0.16;
    overEdges(size, random() * size, random() * size, reach, (x, y) => {
      pen.globalAlpha = 0.6;
      pen.fillStyle = grey(level);
      pen.beginPath();
      pen.arc(x, y, reach, 0, Math.PI * 2);
      pen.fill();
    });
  }
  pen.globalAlpha = 1;
  return asData(canvas, cloud, fine, (height, broad, small) => {
    return [0.1 + height * 0.62 + (broad - 0.5) * 0.5 + (small - 0.5) * 0.22, height * 0.8 + small * 0.3 + broad * 0.1, 0.25 + broad * 0.4];
  });
}

// Dark stone, cut in rows: long thin lines, short bars and blocks at several
// depths, with some rows left smooth.
function paintDark(size, random, cloud, fine) {
  const canvas = newCanvas(size);
  const pen = canvas.getContext("2d");
  const unit = size / 1024;
  pen.fillStyle = grey(0.5);
  pen.fillRect(0, 0, size, size);
  let row = 0;
  while (row < size) {
    const high = Math.max(3 * unit, (random() ** 2 * 62 + 6) * unit);
    const isBusy = random() < 0.62;
    pen.fillStyle = grey(0.44 + random() * 0.14);
    pen.fillRect(0, row, size, high);
    pen.fillStyle = grey(0.16);
    pen.fillRect(0, row, size, 1.6 * unit);
    if (isBusy) {
      let column = random() * 40 * unit;
      while (column < size - 8 * unit) {
        const wide = (8 + random() ** 2 * 150) * unit;
        if (random() < 0.55 && column + wide < size) {
          pen.fillStyle = grey(0.22 + random() * 0.6);
          pen.fillRect(column, row + high * random() * 0.4 + 2 * unit, wide, Math.max(2 * unit, high * (0.2 + random() * 0.5)));
        }
        column += wide + random() * 46 * unit;
      }
    }
    row += high;
  }
  for (let number = 0; number < 190; number += 1) {
    const wide = (20 + random() ** 2 * 420) * unit;
    pen.fillStyle = grey(0.12 + random() * 0.16);
    const x = random() * (size - wide);
    pen.fillRect(x, random() * size, wide, (1 + random() * 2.4) * unit);
  }
  for (let number = 0; number < 26; number += 1) {
    pen.fillStyle = grey(0.14 + random() * 0.1);
    pen.fillRect(random() * size, random() * size * 0.8, (1.5 + random() * 2) * unit, (60 + random() * 200) * unit);
  }
  return asData(canvas, cloud, fine, (height, broad, small) => {
    return [height * 0.62 + (broad - 0.5) * 0.55 + (small - 0.5) * 0.3 + 0.05, height + (small - 0.5) * 0.16, 0.3 + height * 0.4 + (broad - 0.5)];
  });
}

// Moss: thousands of small lumps, lighter at their tops, with roots through it.
function paintMoss(size, random, cloud, fine) {
  const canvas = newCanvas(size);
  const pen = canvas.getContext("2d");
  const unit = size / 1024;
  pen.fillStyle = grey(0.24);
  pen.fillRect(0, 0, size, size);
  for (let number = 0; number < 5200; number += 1) {
    const reach = (3 + random() ** 2 * 17) * unit;
    const level = 0.22 + random() * 0.55;
    overEdges(size, random() * size, random() * size, reach, (x, y) => {
      pen.fillStyle = grey(level);
      pen.globalAlpha = 0.55;
      pen.beginPath();
      pen.arc(x, y, reach, 0, Math.PI * 2);
      pen.fill();
      pen.globalAlpha = 0.6;
      pen.fillStyle = grey(level + 0.16);
      pen.beginPath();
      pen.arc(x - reach * 0.2, y - reach * 0.2, reach * 0.55, 0, Math.PI * 2);
      pen.fill();
    });
  }
  pen.globalAlpha = 1;
  return asData(canvas, cloud, fine, (height, broad, small) => {
    return [height * 0.75 + (broad - 0.5) * 0.9 + 0.12, height + small * 0.2, 0.15 + (1 - height) * 0.3];
  });
}

// Panels plaited in blocks of short bars, as the gold and rust ones are.
function paintWoven(size, random, cloud, fine) {
  const canvas = newCanvas(size);
  const pen = canvas.getContext("2d");
  const cells = 12;
  const cell = size / cells;
  pen.fillStyle = grey(0.18);
  pen.fillRect(0, 0, size, size);
  for (let row = 0; row < cells; row += 1) {
    for (let column = 0; column < cells; column += 1) {
      const isLying = random() < 0.6;
      const bars = 4 + Math.floor(random() * 3);
      for (let bar = 0; bar < bars; bar += 1) {
        const along = (bar / bars) * cell;
        const thick = (cell / bars) * (0.62 + random() * 0.2);
        const short = cell * random() * 0.14;
        pen.fillStyle = grey(0.42 + random() * 0.45);
        if (isLying) {
          pen.fillRect(column * cell + short, row * cell + along, cell - short, thick);
        } else {
          pen.fillRect(column * cell + along, row * cell + short, thick, cell - short);
        }
      }
    }
  }
  return asData(canvas, cloud, fine, (height, broad, small) => {
    return [height * 0.8 + (broad - 0.5) * 0.6, height + small * 0.12, 0.3 + height * 0.3];
  });
}

const PADS = [[112, 120, 66], [118, 124, 70], [104, 114, 62], [114, 112, 62], [98, 106, 58], [116, 100, 58]];

// Round leaves lying flat beside and over each other, the small ones first. The
// fourth part is how early a leaf shows when the skin of leaves gets thicker.
function paintLeaves(size, random, cloud) {
  const canvas = newCanvas(size);
  const pen = canvas.getContext("2d");
  const cover = newCanvas(size);
  const coverPen = cover.getContext("2d");
  const unit = size / 1024;
  coverPen.fillStyle = grey(0);
  coverPen.fillRect(0, 0, size, size);
  pen.fillStyle = "rgb(56,60,28)";
  pen.fillRect(0, 0, size, size);
  const most = 1250;
  for (let number = 0; number < most; number += 1) {
    const share = number / most;
    const reach = (9 + share ** 2.2 * 30 + random() * 9) * unit;
    const squash = 0.82 + random() * 0.18;
    const turn = random() * Math.PI;
    const notch = random() * Math.PI * 2;
    const colour = PADS[Math.floor(random() ** 1.3 * PADS.length)];
    const level = 0.76 + random() * 0.26;
    const early = 0.12 + random() * 0.6 + share * 0.28;
    overEdges(size, random() * size, random() * size, reach * 1.1, (x, y) => {
      const tone = (part) => { return `rgb(${colour.map((value) => { return Math.round(value * level * part); }).join(",")})`; };
      // Its shadow on the leaves below, then the leaf and a thin light rim.
      pen.globalAlpha = 0.35;
      pen.fillStyle = "rgb(22,26,12)";
      pen.beginPath();
      pen.ellipse(x + 2.5 * unit, y + 3 * unit, reach, reach * squash, turn, 0, Math.PI * 2);
      pen.fill();
      pen.globalAlpha = 1;
      for (const [target, style] of [[pen, tone(1)], [coverPen, grey(early)]]) {
        target.fillStyle = style;
        target.beginPath();
        target.moveTo(x, y);
        target.ellipse(x, y, reach, reach * squash, turn, notch + 0.09, notch + Math.PI * 2 - 0.09);
        target.fill();
      }
      pen.strokeStyle = tone(1.07);
      pen.lineWidth = 1.3 * unit;
      pen.beginPath();
      pen.ellipse(x, y, reach * 0.96, reach * squash * 0.96, turn, notch + 0.12, notch + Math.PI * 2 - 0.12);
      pen.stroke();
      // Weak veins from the middle.
      pen.globalAlpha = 0.3;
      pen.strokeStyle = tone(0.8);
      pen.beginPath();
      for (let vein = 0; vein < 6; vein += 1) {
        const way = notch + (vein + 0.5) * 1.047;
        pen.moveTo(x, y);
        pen.lineTo(x + Math.cos(way) * reach * 0.8 * squash, y + Math.sin(way) * reach * 0.8 * squash);
      }
      pen.stroke();
      pen.globalAlpha = 1;
    });
  }
  return joinCover(canvas, cover, cloud);
}

// Puts a grey picture into the fourth part of a coloured one. Returns the
// numbers themselves, because a canvas would lose the colours where it is 0.
function joinCover(canvas, cover, cloud) {
  const { data } = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height);
  const covers = cover.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data;
  for (let index = 0; index < cloud.length; index += 1) {
    const shade = 0.7 + cloud[index] * 0.6;
    for (let part = 0; part < 3; part += 1) {
      data[index * 4 + part] = Math.min(255, data[index * 4 + part] * shade);
    }
    data[index * 4 + 3] = covers[index * 4];
  }
  return new ImageData(data, canvas.width, canvas.height);
}

// Hanging moss on the left, twigs with leaves on the right.
function paintCards(size, random, cloud) {
  const canvas = newCanvas(size);
  const pen = canvas.getContext("2d");
  const cover = newCanvas(size);
  const coverPen = cover.getContext("2d");
  const half = size / 2;
  const unit = size / 1024;
  pen.fillStyle = "rgb(78,82,38)";
  pen.fillRect(0, 0, size, size);
  coverPen.fillStyle = grey(0);
  coverPen.fillRect(0, 0, size, size);
  function both(paint, style) {
    for (const [target, colour] of [[pen, style], [coverPen, grey(1)]]) {
      target.fillStyle = colour;
      target.strokeStyle = colour;
      paint(target);
    }
  }
  // Four strips of moss under each other, so that a strand is fine from close by.
  for (let strand = 0; strand < 760; strand += 1) {
    const top = (strand % 4) * 0.25 * size;
    const share = random();
    const x = (10 + share * 492) * unit;
    const clump = 0.5 + 0.5 * Math.sin(share * 19 + 1 + top) * Math.sin(share * 7.3 + 2);
    const long = (0.02 + (0.05 + clump * 0.17) * (0.35 + random() * 0.65)) * size;
    const level = 0.45 + random() * 0.85;
    const style = `rgb(${Math.round(112 * level)},${Math.round(114 * level)},${Math.round(56 * level)})`;
    let drift = 0;
    for (let down = 0; down < long; down += 5 * unit) {
      drift += (random() - 0.5) * 2.4 * unit;
      const wide = (1.6 + random() * 3.4) * unit * (1 - (down / long) * 0.6);
      const tilt = random() * 2 - 1;
      const atX = Math.min(half - 8 * unit, Math.max(8 * unit, x + drift));
      both((target) => {
        target.beginPath();
        target.ellipse(atX, top + down, wide, wide * 1.7, tilt, 0, Math.PI * 2);
        target.fill();
      }, style);
    }
  }
  function twig(x, y, angle, long, thick) {
    const endX = x + Math.cos(angle) * long;
    const endY = y + Math.sin(angle) * long;
    both((target) => {
      target.lineWidth = thick;
      target.beginPath();
      target.moveTo(x, y);
      target.lineTo(endX, endY);
      target.stroke();
    }, "rgb(46,38,24)");
    for (let leaf = 0; leaf < 7; leaf += 1) {
      const share = 0.3 + random() * 0.75;
      const way = angle + (random() - 0.5) * 2.4;
      const reach = (5 + random() * 6) * unit;
      const level = 0.5 + random() * 0.9;
      const leafX = Math.min(size - 16 * unit, Math.max(half + 16 * unit, x + (endX - x) * share + Math.cos(way) * reach));
      const leafY = Math.min(size - 16 * unit, Math.max(16 * unit, y + (endY - y) * share + Math.sin(way) * reach));
      both((target) => {
        target.beginPath();
        target.ellipse(leafX, leafY, reach, reach * 0.34, way, 0, Math.PI * 2);
        target.fill();
      }, `rgb(${Math.round(84 * level)},${Math.round(98 * level)},${Math.round(44 * level)})`);
    }
    if (long > 34 * unit) {
      for (let branch = 0; branch < 3; branch += 1) {
        const share = 0.45 + branch * 0.27;
        twig(x + (endX - x) * share, y + (endY - y) * share, angle + (random() - 0.5) * 1.9, long * (0.55 + random() * 0.2), thick * 0.65);
      }
    }
  }
  for (const angle of [-0.75, -1.2, -1.6, -2, -2.45]) {
    twig(half * 1.5, size * 0.96, angle, (210 + random() * 60) * unit, 9 * unit);
  }
  return joinCover(canvas, cover, cloud);
}

// Paints them all, with a pause after each. Returns { pale, dark, moss, woven,
// leaves, cards, noise, dispose() }: textures of Three.js.
export async function paintPictures(THREE, { quality, random, renderer, breathe }) {
  const size = SIZES[quality];
  const cloud = clouds(random, size, 4, 6);
  await breathe();
  const fine = clouds(random, size, 32, 4);
  await breathe();
  const made = {};
  const painters = { pale: paintPale, dark: paintDark, moss: paintMoss, woven: paintWoven, leaves: paintLeaves, cards: paintCards };
  for (const [name, paint] of Object.entries(painters)) {
    made[name] = new THREE.CanvasTexture(paint(size, random, cloud, fine));
    await breathe();
  }
  const soft = clouds(random, 256, 4, 5);
  const small = clouds(random, 256, 16, 4);
  const noise = newCanvas(256);
  made.noise = new THREE.CanvasTexture(asData(noise, soft, small, (unused, broad, rough) => {
    return [(broad - 0.5) * 1.7 + 0.5, (rough - 0.5) * 1.7 + 0.5, broad];
  }));
  const sharpness = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  for (const texture of Object.values(made)) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = sharpness;
  }
  made.cards.wrapS = THREE.ClampToEdgeWrapping;
  made.cards.wrapT = THREE.ClampToEdgeWrapping;
  // The fourth part of these is no transparency to multiply with.
  made.leaves.premultiplyAlpha = false;
  made.cards.premultiplyAlpha = false;
  // Everything is handed to the graphics card now, behind the loading screen.
  for (const texture of Object.values(made)) {
    renderer.initTexture(texture);
    await breathe();
  }
  const textures = Object.values(made);
  return {
    ...made,
    dispose() {
      for (const texture of textures) {
        texture.dispose();
      }
    },
  };
}

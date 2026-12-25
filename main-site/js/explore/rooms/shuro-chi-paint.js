// Explore: the painted pictures of the First Spire (see shuro-chi.js): the stone,
// the inlaid lines of the floors, the round pictures, the panels, the great door
// and the leaves. All of them are painted here, in the browser, once.

import { DRUM, PERGOLAS, PLATFORMS } from "./shuro-chi-plan.js";
import { createRandom } from "./shuro-chi-shapes.js";
import { LEAF_COLUMNS, LEAF_ROWS, LEAVES } from "../ponds/gardens-of-esila-around-look.js";

const FULL = Math.PI * 2;
// The picture of a floor covers this much to every side of the middle, in metres.
export const PLAN_HALF = 46;

// A canvas and its pen.
function makeCanvas(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return { canvas, pen: canvas.getContext("2d") };
}

// Soft noise that repeats after `period` squares.
function createTileNoise(seed) {
  const random = createRandom(seed);
  const numbers = new Float32Array(4096);
  for (let index = 0; index < numbers.length; index += 1) {
    numbers[index] = random();
  }
  return function noise(x, y, period) {
    const column = Math.floor(x);
    const row = Math.floor(y);
    let acrossX = x - column;
    let acrossY = y - row;
    acrossX = acrossX * acrossX * (3 - 2 * acrossX);
    acrossY = acrossY * acrossY * (3 - 2 * acrossY);
    const left = ((column % period) + period) % period;
    const right = (left + 1) % period;
    const low = ((row % period) + period) % period;
    const high = (low + 1) % period;
    const top = numbers[(low * 61 + left) % 4096] * (1 - acrossX) + numbers[(low * 61 + right) % 4096] * acrossX;
    const foot = numbers[(high * 61 + left) % 4096] * (1 - acrossX) + numbers[(high * 61 + right) % 4096] * acrossX;
    return top * (1 - acrossY) + foot * acrossY;
  };
}

// The stone: red is the clouds in marble, green the cracks and layers of rock,
// blue a fine grain. It repeats at its edges. The second picture is how it leans.
function paintStone(THREE, size) {
  const { canvas, pen } = makeCanvas(size, size);
  const image = pen.createImageData(size, size);
  const noise = createTileNoise(97);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const u = x / size;
      const v = y / size;
      const bendX = noise(u * 4, v * 4 + 3, 4) + 0.5 * noise(u * 9 + 5, v * 9, 9);
      const bendY = noise(u * 4 + 7, v * 4, 4) + 0.5 * noise(u * 9, v * 9 + 2, 9);
      const cloudX = u * 8 + bendX * 2.6;
      const cloudY = v * 8 + bendY * 2.6;
      const swirl = noise(cloudX, cloudY, 8) * 0.55 + noise(cloudX * 2, cloudY * 2, 16) * 0.3 + noise(cloudX * 4, cloudY * 4, 32) * 0.15;
      const vein = Math.pow(1 - Math.abs(2 * noise(cloudX * 1 + 3, cloudY * 1 + 9, 8) - 1), 7);
      const rough = noise(u * 9 + bendX * 0.6, v * 5, 45) * 0.3 + noise(u * 26 + bendX, v * 9, 234) * 0.28 + noise(u * 58 + bendX, v * 21, 1218) * 0.24 + noise(u * 120, v * 64, 1920) * 0.18;
      const crack = Math.pow(1 - Math.abs(2 * noise(u * 13 + bendX * 0.8, v * 5 + bendY * 0.8, 65) - 1), 9);
      const grain = noise(u * 64, v * 64, 64) * 0.5 + noise(u * 128, v * 128, 128) * 0.5;
      const cell = (y * size + x) * 4;
      image.data[cell] = 255 * Math.min(1, Math.max(0, swirl * 1.25 - 0.18 + vein * 0.35));
      image.data[cell + 1] = 255 * Math.min(1, Math.max(0, rough * 1.7 - 0.34 - crack * 0.24));
      image.data[cell + 2] = 255 * grain;
      image.data[cell + 3] = 255;
    }
  }
  pen.putImageData(image, 0, 0);
  // How the rock leans at each dot, from how rough it is beside it.
  const other = makeCanvas(size, size);
  const lean = other.pen.createImageData(size, size);
  // The rough part of a dot, over the edges too.
  function roughAt(x, y) {
    return image.data[(((y + size) % size) * size + ((x + size) % size)) * 4 + 1];
  }
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const cell = (y * size + x) * 4;
      lean.data[cell] = Math.max(0, Math.min(255, 128 + (roughAt(x + 1, y) - roughAt(x - 1, y)) * 1.6 * (size / 512)));
      lean.data[cell + 1] = Math.max(0, Math.min(255, 128 + (roughAt(x, y - 1) - roughAt(x, y + 1)) * 1.6 * (size / 512)));
      lean.data[cell + 2] = 0;
      lean.data[cell + 3] = 255;
    }
  }
  other.pen.putImageData(lean, 0, 0);
  return [canvas, other.canvas].map((picture) => {
    const texture = new THREE.CanvasTexture(picture);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 8;
    return texture;
  });
}

// A round line.
function ring(pen, x, y, radius, width, colour) {
  pen.strokeStyle = colour;
  pen.lineWidth = width;
  pen.beginPath();
  pen.arc(x, y, radius, 0, FULL);
  pen.stroke();
}

// The floor of the tower from above: pale stone, darker cloud shapes laid into
// it, thin curved lines, and round pictures here and there.
function paintPlan(THREE, size) {
  const { canvas, pen } = makeCanvas(size, size);
  const random = createRandom(5113);
  const scale = size / (PLAN_HALF * 2);
  pen.fillStyle = "rgb(178, 168, 148)";
  pen.fillRect(0, 0, size, size);
  pen.scale(scale, scale);
  pen.translate(PLAN_HALF, PLAN_HALF);
  // Big flags of slightly different stone.
  for (let index = 0; index < 90; index += 1) {
    const angle = random() * FULL;
    const reach = Math.sqrt(random()) * 42;
    const x = Math.cos(angle) * reach;
    const z = Math.sin(angle) * reach;
    const wide = 2 + random() * 6;
    const tone = Math.round(146 + random() * 46);
    pen.fillStyle = `rgba(${tone}, ${tone - 9}, ${tone - 30}, 0.5)`;
    pen.beginPath();
    for (let corner = 0; corner < 7; corner += 1) {
      const turn = (corner / 7) * FULL;
      const far = wide * (0.6 + 0.6 * random());
      pen.lineTo(x + Math.cos(turn) * far, z + Math.sin(turn) * far);
    }
    pen.fill();
  }
  // Clouds of grey-green marble with a bronze edge.
  for (let index = 0; index < 26; index += 1) {
    const angle = random() * FULL;
    const reach = 6 + random() * 34;
    const x = Math.cos(angle) * reach;
    const z = Math.sin(angle) * reach;
    pen.beginPath();
    const puffs = 5 + Math.floor(random() * 4);
    for (let puff = 0; puff < puffs; puff += 1) {
      const away = (puff - puffs / 2) * 1.5;
      const radius = 0.8 + random() * 1.7;
      const puffX = x - Math.sin(angle) * away;
      const puffZ = z + Math.cos(angle) * away;
      pen.moveTo(puffX + radius, puffZ);
      pen.arc(puffX, puffZ, radius, 0, FULL);
    }
    pen.fillStyle = "rgba(108, 118, 106, 0.55)";
    pen.fill();
  }
  // Long thin orbits over the whole floor.
  for (let index = 0; index < 34; index += 1) {
    pen.strokeStyle = `rgba(74, 58, 40, ${0.25 + random() * 0.35})`;
    pen.lineWidth = 0.03 + random() * 0.04;
    pen.beginPath();
    pen.ellipse((random() - 0.5) * 24, (random() - 0.5) * 24, 9 + random() * 34, 8 + random() * 30, random() * 3, 0, FULL);
    pen.stroke();
  }
  // Round pictures in the floor.
  const rounds = [[-19.5, -5.5, 7.4], [6.7, -31.9, 8.4], [-9, 23, 5], [22, -36, 3], [-34, -8, 3.6], [36, -4, 3], [5, 34, 3.4], [-12, 3, 4.4], [12, -8, 4], [-24, 31, 3], [0, -14, 3.4]];
  for (const [x, z, radius] of rounds) {
    pen.fillStyle = "rgba(104, 98, 96, 0.8)";
    pen.beginPath();
    pen.arc(x, z, radius, 0, FULL);
    pen.fill();
    [1, 0.94, 0.7, 0.66, 0.36].forEach((share) => {
      ring(pen, x, z, radius * share, 0.07, "rgba(222, 190, 134, 0.85)");
    });
    for (let ray = 0; ray < 24; ray += 1) {
      const angle = (ray / 24) * FULL;
      pen.beginPath();
      pen.moveTo(x + Math.cos(angle) * radius * 0.7, z + Math.sin(angle) * radius * 0.7);
      pen.lineTo(x + Math.cos(angle) * radius * 0.94, z + Math.sin(angle) * radius * 0.94);
      pen.lineWidth = 0.05;
      pen.stroke();
    }
    ring(pen, x + radius * 0.51, z, radius * 0.13, 0.05, "rgba(84, 66, 44, 0.85)");
  }
  for (const pergola of Object.values(PERGOLAS)) {
    ring(pen, pergola.x, pergola.z, 9.1, 0.1, "rgba(84, 66, 44, 0.9)");
    ring(pen, pergola.x, pergola.z, 6.5, 0.12, "rgba(84, 66, 44, 0.9)");
    ring(pen, pergola.x, pergola.z, 7.9, 0.05, "rgba(84, 66, 44, 0.8)");
  }
  for (const [x, z, reach] of PLATFORMS) {
    ring(pen, x, z, reach * 0.9, 0.08, "rgba(84, 66, 44, 0.8)");
    ring(pen, x, z, reach * 0.55, 0.06, "rgba(84, 66, 44, 0.7)");
  }
  // The floor of the halls: darker, with leaves cut into its edge.
  pen.fillStyle = "rgba(120, 112, 104, 0.9)";
  pen.beginPath();
  pen.arc(DRUM.x, DRUM.z, DRUM.inner + 0.4, 0, FULL);
  pen.fill();
  pen.fillStyle = "rgba(176, 166, 146, 0.95)";
  pen.beginPath();
  pen.arc(DRUM.x, DRUM.z, 11.6, 0, FULL);
  pen.fill();
  for (let leaf = 0; leaf < 220; leaf += 1) {
    const angle = random() * FULL;
    const reach = 11.8 + random() * 4.4;
    pen.fillStyle = "rgba(58, 50, 48, 0.55)";
    pen.beginPath();
    pen.ellipse(DRUM.x + Math.cos(angle) * reach, DRUM.z + Math.sin(angle) * reach, 0.34, 0.12, random() * 3, 0, FULL);
    pen.fill();
  }
  [16.6, 11.6, 11.2, 8.6, 2].forEach((radius) => {
    ring(pen, DRUM.x, DRUM.z, radius, 0.1, "rgba(150, 122, 78, 0.95)");
  });
  // Dust and shade along the foot of the drum's wall.
  [0.7, 1.4, 2.4].forEach((wide) => {
    ring(pen, DRUM.x, DRUM.z, DRUM.outer + wide / 2, wide, "rgba(40, 34, 30, 0.14)");
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// The round floor picture of a pergola: three rings of cloud-shaped inlay about a
// carved bowl.
function paintDais(pen, size) {
  const random = createRandom(881);
  const middle = size / 2;
  const unit = size / 2;
  pen.fillStyle = "rgb(58, 56, 78)";
  pen.fillRect(0, 0, size, size);
  for (let index = 0; index < 90; index += 1) {
    const angle = random() * FULL;
    const reach = (0.34 + 0.6 * random()) * unit;
    pen.fillStyle = ["rgba(34, 34, 56, 0.55)", "rgba(92, 82, 104, 0.4)", "rgba(120, 112, 124, 0.3)"][index % 3];
    pen.beginPath();
    for (let puff = 0; puff < 4; puff += 1) {
      const turn = angle + (puff - 1.5) * 0.09;
      const x = middle + Math.cos(turn) * reach;
      const y = middle + Math.sin(turn) * reach;
      const radius = (0.03 + 0.05 * random()) * unit;
      pen.moveTo(x + radius, y);
      pen.arc(x, y, radius, 0, FULL);
    }
    pen.fill();
  }
  [[0.985, 9], [0.95, 3], [0.72, 6], [0.69, 2], [0.5, 2], [0.42, 6]].forEach(([share, width]) => {
    ring(pen, middle, middle, unit * share, (width * size) / 1024, "rgb(176, 136, 84)");
  });
  for (let line = 0; line < 9; line += 1) {
    pen.strokeStyle = "rgba(226, 226, 240, 0.7)";
    pen.lineWidth = size / 700;
    pen.beginPath();
    pen.ellipse(middle, middle, unit * (0.5 + 0.045 * line), unit * (0.46 + 0.05 * line), line * 0.7, line, line + 3.4);
    pen.stroke();
  }
  // The bowl in the middle, with leaves round its rim.
  pen.fillStyle = "rgb(44, 40, 52)";
  pen.beginPath();
  pen.arc(middle, middle, unit * 0.4, 0, FULL);
  pen.fill();
  for (let leaf = 0; leaf < 30; leaf += 1) {
    const angle = (leaf / 30) * FULL;
    pen.fillStyle = ["rgb(104, 88, 84)", "rgb(70, 62, 72)"][leaf % 2];
    pen.beginPath();
    pen.moveTo(middle + Math.cos(angle) * unit * 0.4, middle + Math.sin(angle) * unit * 0.4);
    pen.lineTo(middle + Math.cos(angle + 0.12) * unit * 0.28, middle + Math.sin(angle + 0.12) * unit * 0.28);
    pen.lineTo(middle + Math.cos(angle - 0.12) * unit * 0.28, middle + Math.sin(angle - 0.12) * unit * 0.28);
    pen.fill();
  }
  const bowl = pen.createRadialGradient(middle - unit * 0.06, middle - unit * 0.08, 0, middle, middle, unit * 0.27);
  bowl.addColorStop(0, "rgb(108, 98, 108)");
  bowl.addColorStop(1, "rgb(40, 38, 54)");
  pen.fillStyle = bowl;
  pen.beginPath();
  pen.arc(middle, middle, unit * 0.27, 0, FULL);
  pen.fill();
}

// The painted night sky in a dome: stars, thin constellations, a violet comet.
function paintStars(pen, size) {
  const random = createRandom(1207);
  const middle = size / 2;
  const glow = pen.createRadialGradient(middle, middle, 0, middle, middle, middle);
  glow.addColorStop(0, "rgb(74, 58, 74)");
  glow.addColorStop(0.6, "rgb(42, 36, 56)");
  glow.addColorStop(1, "rgb(26, 24, 40)");
  pen.fillStyle = glow;
  pen.fillRect(0, 0, size, size);
  for (let index = 0; index < 240; index += 1) {
    const x = random() * size;
    const y = random() * size;
    const cloud = pen.createRadialGradient(x, y, 0, x, y, size * 0.09);
    cloud.addColorStop(0, ["rgba(214, 150, 150, 0.2)", "rgba(96, 104, 190, 0.2)"][index % 2]);
    cloud.addColorStop(1, "rgba(80, 80, 120, 0)");
    pen.fillStyle = cloud;
    pen.fillRect(0, 0, size, size);
    if (index > 60) {
      break;
    }
  }
  for (let star = 0; star < 1300; star += 1) {
    const bright = random();
    pen.fillStyle = `rgba(255, ${225 + Math.round(random() * 30)}, 230, ${0.25 + 0.7 * bright * bright})`;
    pen.beginPath();
    pen.arc(random() * size, random() * size, (size / 1024) * (0.7 + 2.2 * bright * bright * bright), 0, FULL);
    pen.fill();
  }
  for (let line = 0; line < 5; line += 1) {
    const x = size * (0.28 + 0.11 * line);
    const y = size * (0.62 - 0.05 * line);
    const streak = pen.createLinearGradient(x, y, x + size * 0.11, y - size * 0.15);
    streak.addColorStop(0, "rgba(150, 110, 255, 0)");
    streak.addColorStop(0.85, "rgba(190, 160, 255, 0.95)");
    streak.addColorStop(1, "rgba(255, 245, 255, 1)");
    pen.strokeStyle = streak;
    pen.lineWidth = size / 240;
    pen.beginPath();
    pen.moveTo(x, y);
    pen.lineTo(x + size * 0.11, y - size * 0.15);
    pen.stroke();
  }
  [0.97, 0.8, 0.44].forEach((share) => {
    ring(pen, middle, middle, middle * share, size / 420, "rgba(222, 180, 130, 0.75)");
  });
}

// A tall pale panel: two arches over each other with circles on a thin line.
function paintPanel(pen, width, height, isWindow) {
  const face = pen.createLinearGradient(0, 0, 0, height);
  if (isWindow) {
    face.addColorStop(0, "rgb(112, 112, 128)");
    face.addColorStop(1, "rgb(84, 84, 98)");
  } else {
    face.addColorStop(0, "rgb(232, 224, 200)");
    face.addColorStop(1, "rgb(206, 196, 172)");
  }
  pen.fillStyle = face;
  pen.fillRect(0, 0, width, height);
  const random = createRandom(31);
  if (isWindow) {
    // Smooth plaster with clouds in it.
    for (let index = 0; index < 60; index += 1) {
      const x = random() * width;
      const y = random() * height;
      const cloud = pen.createRadialGradient(x, y, 0, x, y, width * 0.4);
      cloud.addColorStop(0, ["rgba(170, 166, 176, 0.16)", "rgba(74, 72, 88, 0.16)"][index % 2]);
      cloud.addColorStop(1, "rgba(120, 120, 130, 0)");
      pen.fillStyle = cloud;
      pen.fillRect(0, 0, width, height);
    }
    return;
  }
  const dark = "rgba(104, 92, 70, 0.9)";
  // One arch: its foot is at `low` (from the top of the canvas).
  function arch(low, tall, inset, thick) {
    const radius = width / 2 - inset;
    pen.strokeStyle = dark;
    pen.lineWidth = thick;
    pen.beginPath();
    pen.moveTo(inset, low);
    pen.lineTo(inset, low - tall + radius);
    pen.arc(width / 2, low - tall + radius, radius, Math.PI, FULL);
    pen.lineTo(width - inset, low);
    pen.stroke();
  }
  [[height, height * 0.495], [height * 0.5, height * 0.49]].forEach(([low, tall]) => {
    arch(low, tall, width * 0.06, width / 60);
    arch(low, tall, width * 0.11, width / 34);
    arch(low, tall, width * 0.2, width / 110);
    arch(low, tall * 0.42, width * 0.2, width / 80);
    const line = width / 90;
    pen.lineWidth = line;
    pen.beginPath();
    pen.moveTo(width / 2, low - tall * 0.42);
    pen.lineTo(width / 2, low - tall * 0.9);
    pen.stroke();
    ring(pen, width / 2, low - tall * 0.76, width * 0.17, width / 46, dark);
    ring(pen, width / 2, low - tall * 0.76, width * 0.14, line, dark);
    ring(pen, width / 2, low - tall * 0.55, width * 0.09, width / 60, dark);
  });
  pen.fillStyle = "rgba(96, 88, 70, 0.5)";
  pen.fillRect(0, height * 0.5, width, height / 90);
}

// The great door: pale bronze, with stacked circles and lines cut into it.
function paintGate(pen, width, height) {
  const face = pen.createLinearGradient(0, 0, 0, height);
  face.addColorStop(0, "rgb(146, 156, 146)");
  face.addColorStop(1, "rgb(104, 112, 108)");
  pen.fillStyle = face;
  pen.fillRect(0, 0, width, height);
  const dark = "rgba(38, 44, 46, 0.85)";
  const pale = "rgba(206, 208, 180, 0.8)";
  pen.strokeStyle = dark;
  [0.07, 0.12, 0.2].forEach((inset, index) => {
    const radius = width * (0.5 - inset);
    pen.lineWidth = width / [40, 90, 60][index];
    pen.beginPath();
    pen.moveTo(width * inset, height);
    pen.lineTo(width * inset, height * 0.02 + radius);
    pen.arc(width / 2, height * 0.03 + radius, radius, Math.PI, FULL);
    pen.lineTo(width * (1 - inset), height);
    pen.stroke();
  });
  [[0.52, 0.27], [0.52, 0.2], [0.52, 0.1], [0.78, 0.22], [0.78, 0.13], [0.24, 0.15]].forEach(([down, share]) => {
    ring(pen, width / 2, height * down, width * share, width / 44, dark);
    ring(pen, width / 2, height * down, width * share - width / 40, width / 110, pale);
  });
  for (let ray = 0; ray < 36; ray += 1) {
    const angle = (ray / 36) * FULL;
    pen.strokeStyle = dark;
    pen.lineWidth = width / 130;
    pen.beginPath();
    pen.moveTo(width / 2 + Math.cos(angle) * width * 0.2, height * 0.52 + Math.sin(angle) * width * 0.2);
    pen.lineTo(width / 2 + Math.cos(angle) * width * 0.26, height * 0.52 + Math.sin(angle) * width * 0.26);
    pen.stroke();
  }
  pen.fillStyle = dark;
  pen.fillRect(width * 0.488, height * 0.04, width * 0.024, height * 0.96);
  for (const down of [0.36, 0.665, 0.92]) {
    pen.fillRect(width * 0.2, height * down, width * 0.6, height * 0.006);
    pen.fillRect(width * 0.24, height * down + height * 0.012, width * 0.52, height * 0.003);
  }
  for (const across of [0.36, 0.64]) {
    pen.fillRect(width * across, height * 0.2, width * 0.03, height * 0.15);
  }
}

// A disc of thin green rings on black.
function paintRingDisc(pen, size) {
  pen.fillStyle = "rgb(4, 14, 13)";
  pen.fillRect(0, 0, size, size);
  const random = createRandom(77);
  for (let line = 0; line < 15; line += 1) {
    const from = random() * FULL;
    pen.strokeStyle = `rgba(110, 255, 205, ${0.55 + random() * 0.45})`;
    pen.lineWidth = (size / 512) * (2 + 4 * random());
    pen.beginPath();
    pen.arc(size / 2, size / 2, (size / 2) * (0.07 + line * 0.062), from, from + 3.6 + random() * 2.6);
    pen.stroke();
  }
}

// A plate on the floor of a hall: a small pale green light, and thin rings with
// marks on them round it.
function paintPlate(pen, size) {
  const middle = size / 2;
  const light = pen.createRadialGradient(middle, middle, 0, middle, middle, middle);
  light.addColorStop(0, "rgb(226, 255, 240)");
  light.addColorStop(0.16, "rgb(150, 236, 204)");
  light.addColorStop(0.38, "rgb(38, 92, 84)");
  light.addColorStop(1, "rgb(12, 24, 26)");
  pen.fillStyle = light;
  pen.fillRect(0, 0, size, size);
  [[0.92, 13], [0.76, 4], [0.5, 4], [0.36, 8]].forEach(([share, width]) => {
    ring(pen, middle, middle, middle * share, (width * size) / 512, "rgb(190, 255, 236)");
  });
  pen.strokeStyle = "rgba(180, 250, 230, 0.85)";
  pen.lineWidth = size / 170;
  for (let mark = 0; mark < 48; mark += 1) {
    const angle = (mark / 48) * FULL;
    pen.beginPath();
    pen.moveTo(middle + Math.cos(angle) * middle * 0.76, middle + Math.sin(angle) * middle * 0.76);
    pen.lineTo(middle + Math.cos(angle) * middle * 0.86, middle + Math.sin(angle) * middle * 0.86);
    pen.stroke();
  }
}

// The ceiling of the highest hall: thin pale orbits on dark blue.
function paintOrbits(pen, size) {
  pen.fillStyle = "rgb(26, 28, 40)";
  pen.fillRect(0, 0, size, size);
  const random = createRandom(19);
  for (let line = 0; line < 16; line += 1) {
    pen.strokeStyle = `rgba(190, 180, 220, ${0.2 + random() * 0.4})`;
    pen.lineWidth = size / 300;
    pen.beginPath();
    pen.ellipse(size / 2 + (random() - 0.5) * size * 0.2, size / 2 + (random() - 0.5) * size * 0.2, size * (0.1 + 0.4 * random()), size * (0.1 + 0.36 * random()), random() * 3, 0, FULL);
    pen.stroke();
  }
}

// The sheet with all round and upright pictures (see RECTS in the tower's file).
function paintSheet(THREE, size) {
  const { canvas, pen } = makeCanvas(size, size);
  // Paints one picture into its place, given as shares from the top left.
  function put(left, top, width, height, paint) {
    pen.save();
    pen.beginPath();
    pen.rect(left * size, top * size, width * size, height * size);
    pen.clip();
    pen.translate(left * size, top * size);
    paint(width * size, height * size);
    pen.restore();
  }
  put(0, 0, 0.5, 0.5, (width) => { paintDais(pen, width); });
  put(0.5, 0, 0.5, 0.5, (width) => { paintStars(pen, width); });
  put(0, 0.5, 0.16, 0.5, (width, height) => { paintPanel(pen, width, height, false); });
  put(0.166, 0.5, 0.16, 0.5, (width, height) => { paintPanel(pen, width, height, true); });
  put(0.332, 0.5, 0.16, 0.5, (width, height) => { paintGate(pen, width, height); });
  put(0.5, 0.5, 0.25, 0.25, (width) => { paintRingDisc(pen, width); });
  put(0.75, 0.5, 0.25, 0.25, (width) => { paintPlate(pen, width); });
  put(0.5, 0.75, 0.25, 0.25, (width) => { paintOrbits(pen, width); });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/* The leaves. */

// Dabs of leaf along a twig or in a cloud. `inks`: colours from dark to light.
function dab(pen, x, y, size, turn, colour) {
  pen.fillStyle = colour;
  pen.beginPath();
  pen.ellipse(x, y, size, size * 0.42, turn, 0, FULL);
  pen.fill();
}

// Mixes two colours and writes it for the pen.
function mixInk(dark, light, share, alpha = 1) {
  const parts = dark.map((part, index) => {
    return Math.round(part + (light[index] - part) * share);
  });
  return `rgba(${parts.join(", ")}, ${alpha})`;
}

const OLIVE = [[34, 32, 18], [112, 98, 54]];
const RUST = [[52, 36, 22], [128, 92, 54]];
const GOLD = [[66, 56, 28], [146, 124, 68]];

// The sheet of leaves, in the squares that the plants of the Gardens of Esila
// use. Clear dots keep a leaf's colour, so that no far crown gets a dark rim.
function paintLeafSheet(THREE, size) {
  const { canvas, pen } = makeCanvas(size * LEAF_COLUMNS, size * LEAF_ROWS);
  const random = createRandom(3301);
  // Paints one square; the pen counts from 0 to 100 in it.
  function square(kind, ground, paint) {
    pen.save();
    pen.beginPath();
    pen.rect((kind % LEAF_COLUMNS) * size, Math.floor(kind / LEAF_COLUMNS) * size, size, size);
    pen.clip();
    pen.translate((kind % LEAF_COLUMNS) * size, Math.floor(kind / LEAF_COLUMNS) * size);
    pen.scale(size / 100, size / 100);
    pen.fillStyle = mixInk(ground[0], ground[1], 0.4, 0.012);
    pen.fillRect(0, 0, 100, 100);
    paint();
    pen.restore();
  }
  // A flat spray of a crown.
  function spray(inks, count) {
    for (let leaf = 0; leaf < count; leaf += 1) {
      const angle = random() * FULL;
      const reach = Math.sqrt(random()) * (36 + 9 * Math.sin(angle * 5 + inks[0][0]));
      dab(pen, 50 + Math.cos(angle) * reach, 50 + Math.sin(angle) * reach * 0.94, 2.1 + random() * 1.9, random() * 3.1, mixInk(inks[0], inks[1], Math.min(1, (leaf / count) * 0.75 + random() * 0.3)));
    }
  }
  // A pad seen from the side: flat below, a low hill above.
  function pad(inks, count) {
    for (let leaf = 0; leaf < count; leaf += 1) {
      const across = (random() - 0.5) * 2;
      const tall = 34 * Math.sqrt(Math.max(0, 1 - across * across)) * (0.7 + 0.3 * Math.sin(across * 9 + inks[0][0]));
      const up = Math.pow(random(), 0.8);
      dab(pen, 50 + across * 46, 72 - up * tall + random() * 5, 1.9 + random() * 1.7, (random() - 0.5) * 1.6, mixInk(inks[0], inks[1], Math.min(1, up * 0.85 + random() * 0.22)));
    }
  }
  // Strings of leaves that hang from the top.
  function curtain(inks, strings, small) {
    for (let string = 0; string < strings; string += 1) {
      const x = 5 + (90 * (string + random() * 0.8)) / strings;
      const long = 34 + random() * 62;
      for (let down = 0; down < long; down += 1.5) {
        const wide = small * (1.15 - 0.55 * (down / long));
        dab(pen, x + Math.sin(down * 0.13 + string) * 2 + (random() - 0.5) * wide * 2.4, down, wide * (0.8 + 0.5 * random()), 1.2 + random() * 0.8, mixInk(inks[0], inks[1], 0.2 + random() * 0.75));
      }
    }
  }
  // Blades that stand up from the foot.
  function blades(inks, count, tallest, wide) {
    for (let blade = 0; blade < count; blade += 1) {
      const x = 12 + random() * 76;
      const tall = tallest * (0.45 + 0.55 * random());
      const lean = (random() - 0.5) * 34;
      pen.strokeStyle = mixInk(inks[0], inks[1], 0.15 + (blade / count) * 0.8);
      pen.lineWidth = wide * (0.7 + 0.6 * random());
      pen.beginPath();
      pen.moveTo(x, 100);
      pen.quadraticCurveTo(x + lean * 0.2, 100 - tall * 0.6, x + lean, 100 - tall);
      pen.stroke();
    }
  }
  // Bare twigs that fork.
  function twigs(x, y, turn, long, depth) {
    const endX = x + Math.cos(turn) * long;
    const endY = y + Math.sin(turn) * long;
    pen.strokeStyle = "rgb(66, 48, 38)";
    pen.lineWidth = 0.7 + depth * 0.65;
    pen.beginPath();
    pen.moveTo(x, y);
    pen.quadraticCurveTo((x + endX) / 2 + (random() - 0.5) * 6, (y + endY) / 2, endX, endY);
    pen.stroke();
    if (depth > 0) {
      twigs(endX, endY, turn - 0.2 - random() * 0.5, long * (0.45 + random() * 0.5), depth - 1);
      twigs(endX, endY, turn + 0.2 + random() * 0.5, long * (0.45 + random() * 0.5), depth - 1);
    }
  }
  square(LEAVES.crown, OLIVE, () => { spray(OLIVE, 520); });
  square(LEAVES.crownOld, RUST, () => { spray(RUST, 520); });
  square(LEAVES.crownThin, OLIVE, () => { spray(OLIVE, 300); });
  square(LEAVES.pad, OLIVE, () => { pad(OLIVE, 760); });
  square(LEAVES.padOld, RUST, () => { pad(RUST, 760); });
  square(LEAVES.curtain, OLIVE, () => { curtain(OLIVE, 13, 2.9); });
  square(LEAVES.vine, OLIVE, () => { curtain(OLIVE, 5, 2.7); });
  square(LEAVES.ivy, OLIVE, () => { pad(OLIVE, 420); curtain(OLIVE, 9, 2.6); });
  square(LEAVES.grass, GOLD, () => { blades(GOLD, 70, 88, 1.1); });
  square(LEAVES.sward, GOLD, () => { blades(GOLD, 130, 52, 1.2); });
  square(LEAVES.fern, OLIVE, () => { blades(OLIVE, 26, 90, 2.4); });
  square(LEAVES.spray, RUST, () => { blades(RUST, 34, 80, 1); spray(RUST, 150); });
  square(LEAVES.twigs, [[66, 48, 38], [90, 70, 56]], () => {
    twigs(50, 99, -Math.PI / 2 - 0.12, 26, 5);
    twigs(52, 99, -Math.PI / 2 + 0.3, 17, 4);
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

const SIZES = {
  low: { stone: 256, plan: 1024, sheet: 1024, leaf: 128 },
  medium: { stone: 512, plan: 2048, sheet: 2048, leaf: 192 },
  high: { stone: 512, plan: 3072, sheet: 2048, leaf: 256 },
};

// Paints everything, with a rest between two pictures.
export async function paintPictures(THREE, quality, rest) {
  const sizes = SIZES[quality] || SIZES.medium;
  const [stone, lean] = paintStone(THREE, sizes.stone);
  await rest();
  const plan = paintPlan(THREE, sizes.plan);
  await rest();
  const sheet = paintSheet(THREE, sizes.sheet);
  await rest();
  const leaves = paintLeafSheet(THREE, sizes.leaf);
  await rest();
  return {
    stone,
    lean,
    plan,
    sheet,
    leaves,
    dispose() {
      for (const texture of [stone, lean, plan, sheet, leaves]) {
        texture.dispose();
      }
    },
  };
}

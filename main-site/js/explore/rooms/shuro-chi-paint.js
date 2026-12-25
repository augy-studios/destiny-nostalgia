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

// The round pools of marble in a floor: [x, z, reach].
const POOLS = [[-17, -4, 9.6], [6.7, -29.5, 8.6], [-9.5, 25.5, 7.2], [21, -33, 5], [-33.5, -4, 4.4], [35, 2, 4.6], [6, 34.6, 3], [-4, -16.5, 6.2], [-20, 33, 4]];

// The floor of the tower from above: plain pale stone, and round pools of marble
// with thin bronze lines round them. What is painted bluer than it is red
// becomes marble (see the floor in the look's file).
function paintPlan(THREE, size) {
  const { canvas, pen } = makeCanvas(size, size);
  const random = createRandom(5113);
  const scale = size / (PLAN_HALF * 2);
  pen.fillStyle = "rgb(212, 203, 180)";
  pen.fillRect(0, 0, size, size);
  pen.scale(scale, scale);
  pen.translate(PLAN_HALF, PLAN_HALF);
  // Soft wear, a little darker.
  for (let index = 0; index < 60; index += 1) {
    const angle = random() * FULL;
    const reach = Math.sqrt(random()) * 42;
    const wide = 3 + random() * 7;
    const x = Math.cos(angle) * reach;
    const z = Math.sin(angle) * reach;
    const stain = pen.createRadialGradient(x, z, 0, x, z, wide);
    stain.addColorStop(0, "rgba(150, 134, 104, 0.22)");
    stain.addColorStop(1, "rgba(150, 134, 104, 0)");
    pen.fillStyle = stain;
    pen.fillRect(x - wide, z - wide, wide * 2, wide * 2);
  }
  const bronze = "rgb(96, 82, 62)";
  const dark = "rgb(74, 60, 44)";
  for (const [x, z, radius] of POOLS) {
    pen.fillStyle = "rgb(212, 203, 180)";
    pen.beginPath();
    pen.arc(x, z, radius + 0.5, 0, FULL);
    pen.fill();
    pen.fillStyle = "rgb(96, 140, 152)";
    pen.beginPath();
    pen.arc(x, z, radius, 0, FULL);
    pen.fill();
    ring(pen, x, z, radius + 0.42, 0.09, dark);
    ring(pen, x, z, radius, 0.14, bronze);
    ring(pen, x, z, radius - 0.55, 0.05, bronze);
    // A smaller round inside, touching the rim on one side.
    const turn = x + z;
    ring(pen, x + Math.cos(turn) * radius * 0.4, z + Math.sin(turn) * radius * 0.4, radius * 0.56, 0.1, bronze);
    ring(pen, x + Math.cos(turn) * radius * 0.4, z + Math.sin(turn) * radius * 0.4, radius * 0.5, 0.04, bronze);
  }
  for (const pergola of Object.values(PERGOLAS)) {
    for (const wide of [10.2, 9.1, 6.5]) {
      ring(pen, pergola.x, pergola.z, wide, 0.09, bronze);
    }
  }
  for (const [x, z, reach] of PLATFORMS) {
    ring(pen, x, z, reach * 0.9, 0.08, bronze);
  }
  // The floor of the halls: plain and greyer, with a few thin rings.
  pen.fillStyle = "rgb(158, 152, 152)";
  pen.beginPath();
  pen.arc(DRUM.x, DRUM.z, DRUM.outer + 0.2, 0, FULL);
  pen.fill();
  for (const [radius, wide] of [[15.6, 0.12], [15.1, 0.05], [10.6, 0.1], [2.6, 0.06]]) {
    ring(pen, DRUM.x, DRUM.z, radius, wide, "rgb(96, 78, 64)");
  }
  // Dust and shade along the foot of the drum's wall.
  [0.7, 1.4, 2.4].forEach((wide) => {
    ring(pen, DRUM.x, DRUM.z, DRUM.outer + wide / 2, wide, "rgba(40, 34, 30, 0.2)");
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// The round floor of a pergola: dark teal marble with a map of the sky on it, drawn
// in thin pale orbits with small dots.
function paintDais(pen, size) {
  const random = createRandom(881);
  const middle = size / 2;
  const unit = size / 2;
  pen.fillStyle = "rgb(16, 34, 42)";
  pen.fillRect(0, 0, size, size);
  for (let index = 0; index < 70; index += 1) {
    const x = random() * size;
    const y = random() * size;
    const wide = size * (0.05 + 0.12 * random());
    const cloud = pen.createRadialGradient(x, y, 0, x, y, wide);
    cloud.addColorStop(0, ["rgba(38, 78, 88, 0.4)", "rgba(6, 14, 22, 0.5)", "rgba(64, 104, 112, 0.22)"][index % 3]);
    cloud.addColorStop(1, "rgba(16, 34, 42, 0)");
    pen.fillStyle = cloud;
    pen.fillRect(x - wide, y - wide, wide * 2, wide * 2);
  }
  // Orbits that share no middle, and the small worlds on them.
  for (let line = 0; line < 13; line += 1) {
    const turn = random() * FULL;
    const away = random() * 0.2;
    const x = middle + Math.cos(turn) * away * unit;
    const y = middle + Math.sin(turn) * away * unit;
    const reach = unit * (0.12 + 0.052 * line);
    const from = random() * FULL;
    pen.strokeStyle = `rgba(150, 214, 218, ${0.4 + 0.45 * random()})`;
    pen.lineWidth = (size / 1024) * (1.6 + 2.6 * random());
    pen.beginPath();
    pen.arc(x, y, reach, from, from + 2.4 + random() * 3.8);
    pen.stroke();
    pen.fillStyle = "rgba(196, 238, 236, 0.9)";
    pen.beginPath();
    pen.arc(x + Math.cos(from) * reach, y + Math.sin(from) * reach, (size / 1024) * (4 + 6 * random()), 0, FULL);
    pen.fill();
  }
  [[0.985, 12, "rgb(188, 172, 138)"], [0.945, 3, "rgb(150, 120, 78)"], [0.9, 2, "rgba(150, 214, 218, 0.7)"]].forEach(([share, width, colour]) => {
    ring(pen, middle, middle, unit * share, (width * size) / 1024, colour);
  });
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

// The blind door in the plaster of an arch: like a keyhole, dark, with rings in it.
// It fills the lower part of the picture.
function paintKeyhole(pen, width, height) {
  const middle = width / 2;
  const top = height * 0.42;
  for (const [half, lift, colour] of [[0.2, 0, "rgb(38, 38, 48)"], [0.185, 0.008, "rgb(150, 132, 104)"], [0.17, 0.014, "rgb(48, 47, 58)"], [0.12, 0.05, "rgb(104, 96, 88)"], [0.108, 0.056, "rgb(62, 60, 72)"]]) {
    const from = top + height * lift;
    pen.fillStyle = colour;
    pen.beginPath();
    pen.moveTo(middle - width * half, height);
    pen.lineTo(middle - width * half, from + height * 0.12);
    pen.bezierCurveTo(middle - width * half, from - height * 0.012, middle + width * half, from - height * 0.012, middle + width * half, from + height * 0.12);
    pen.lineTo(middle + width * half, height);
    pen.fill();
  }
  pen.save();
  pen.translate(middle, top + height * 0.17);
  // The picture is stretched when it hangs on the wall, so its rings are too.
  pen.scale(1, 2.5);
  for (const share of [0.095, 0.08, 0.03]) {
    ring(pen, 0, 0, width * share, width * 0.008, "rgb(158, 146, 124)");
  }
  pen.restore();
}

// A tall pale panel: two arches over each other with circles on a thin line.
function paintPanel(pen, width, height, isWindow) {
  const face = pen.createLinearGradient(0, 0, 0, height);
  if (isWindow) {
    face.addColorStop(0, "rgb(158, 152, 158)");
    face.addColorStop(1, "rgb(130, 124, 130)");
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
      cloud.addColorStop(0, ["rgba(204, 196, 198, 0.16)", "rgba(92, 86, 96, 0.16)"][index % 2]);
      cloud.addColorStop(1, "rgba(120, 120, 130, 0)");
      pen.fillStyle = cloud;
      pen.fillRect(0, 0, width, height);
    }
    paintKeyhole(pen, width, height);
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

// The great door: pale stone carved all over. A half round at the top, a great
// wheel in the middle, and a panel that is narrow at its waist under it.
function paintGate(pen, width, height) {
  const random = createRandom(613);
  pen.fillStyle = "rgb(142, 134, 110)";
  pen.fillRect(0, 0, width, height);
  // Worn places, and the small marks of the carving.
  for (let index = 0; index < 90; index += 1) {
    const x = random() * width;
    const y = random() * height;
    const wide = width * (0.08 + 0.25 * random());
    const worn = pen.createRadialGradient(x, y, 0, x, y, wide);
    worn.addColorStop(0, ["rgba(210, 198, 158, 0.3)", "rgba(116, 100, 70, 0.28)"][index % 2]);
    worn.addColorStop(1, "rgba(170, 156, 116, 0)");
    pen.fillStyle = worn;
    pen.fillRect(x - wide, y - wide, wide * 2, wide * 2);
  }
  const dark = "rgba(70, 57, 36, 0.88)";
  const pale = "rgba(232, 222, 184, 0.75)";
  // A cut line with light on its edge.
  function cut(thick, draw) {
    for (const [colour, shift] of [[pale, thick * 0.7], [dark, 0]]) {
      pen.save();
      pen.translate(shift, shift);
      pen.strokeStyle = colour;
      pen.lineWidth = thick;
      pen.beginPath();
      draw();
      pen.stroke();
      pen.restore();
    }
  }
  const middle = width / 2;
  for (let mark = 0; mark < 420; mark += 1) {
    const x = width * (0.14 + 0.72 * random());
    const y = height * (0.16 + 0.82 * random());
    pen.fillStyle = [dark, pale][mark % 2];
    pen.globalAlpha = 0.35;
    pen.fillRect(x, y, width * (0.008 + 0.03 * random()), height * 0.0022);
    pen.globalAlpha = 1;
  }
  // The frame.
  for (const [inset, thick] of [[0.05, 0.016], [0.1, 0.008]]) {
    const radius = width * (0.5 - inset);
    cut(width * thick, () => {
      pen.moveTo(width * inset, height);
      pen.lineTo(width * inset, height * 0.012 + width * 0.5);
      pen.arc(middle, height * 0.012 + width * 0.5, radius, Math.PI, FULL);
      pen.lineTo(width * (1 - inset), height);
    });
  }
  // The half round, and the panel with slanting shoulders under it.
  const line = height * 0.205;
  cut(width * 0.012, () => {
    pen.moveTo(width * 0.1, line);
    pen.lineTo(width * 0.9, line);
    pen.moveTo(width * 0.1, line + height * 0.012);
    pen.lineTo(width * 0.9, line + height * 0.012);
    pen.moveTo(width * 0.14, line + height * 0.03);
    pen.lineTo(width * 0.4, line + height * 0.055);
    pen.lineTo(width * 0.4, height * 0.36);
    pen.moveTo(width * 0.86, line + height * 0.03);
    pen.lineTo(width * 0.6, line + height * 0.055);
    pen.lineTo(width * 0.6, height * 0.36);
  });
  for (const share of [0.32, 0.25]) {
    cut(width * 0.01, () => {
      pen.arc(middle, line - height * 0.012, width * share, Math.PI, FULL);
      pen.closePath();
    });
  }
  // The wheel.
  const hub = height * 0.51;
  pen.fillStyle = "rgba(196, 183, 142, 0.75)";
  pen.beginPath();
  pen.arc(middle, hub, width * 0.4, 0, FULL);
  pen.fill();
  for (const [share, thick] of [[0.4, 0.022], [0.36, 0.008], [0.27, 0.012], [0.24, 0.006], [0.12, 0.012]]) {
    cut(width * thick, () => {
      pen.arc(middle, hub, width * share, 0, FULL);
    });
  }
  for (let ray = 0; ray < 48; ray += 1) {
    const angle = (ray / 48) * FULL;
    let inner = 0.3;
    if (ray % 4 === 0) {
      inner = 0.275;
    }
    pen.strokeStyle = dark;
    pen.lineWidth = width * 0.009;
    pen.beginPath();
    pen.moveTo(middle + Math.cos(angle) * width * inner, hub + Math.sin(angle) * width * inner);
    pen.lineTo(middle + Math.cos(angle) * width * 0.345, hub + Math.sin(angle) * width * 0.345);
    pen.stroke();
  }
  cut(width * 0.012, () => {
    pen.moveTo(middle - width * 0.28, hub + width * 0.28);
    pen.lineTo(middle + width * 0.28, hub - width * 0.28);
  });
  pen.fillStyle = dark;
  pen.beginPath();
  pen.arc(middle, hub, width * 0.115, 0.8, 0.8 + Math.PI);
  pen.fill();
  // The lower panel: wide at the top and the foot, narrow between.
  for (const inset of [0, 0.045]) {
    cut(width * 0.012, () => {
      for (const side of [-1, 1]) {
        pen.moveTo(middle + side * width * (0.36 - inset), height * (0.665 + inset * 0.2));
        pen.lineTo(middle + side * width * (0.16 - inset), height * 0.745);
        pen.lineTo(middle + side * width * (0.16 - inset), height * 0.9);
        pen.lineTo(middle + side * width * (0.36 - inset), height * 0.965);
      }
    });
  }
  pen.fillStyle = "rgba(44, 36, 24, 0.9)";
  pen.fillRect(width * 0.496, height * 0.035, width * 0.008, height);
}

// The round light on the wall of a hall: blazing pale green, with a dark beast in
// it and two bright rims. `isFish` chooses which one.
function paintBeast(pen, size, isFish) {
  const middle = size / 2;
  const random = createRandom(77);
  pen.fillStyle = "rgb(2, 14, 14)";
  pen.fillRect(0, 0, size, size);
  const light = pen.createRadialGradient(middle, middle, 0, middle, middle, middle * 0.84);
  light.addColorStop(0, "rgb(206, 255, 238)");
  light.addColorStop(0.7, "rgb(132, 240, 212)");
  light.addColorStop(1, "rgb(62, 190, 164)");
  pen.fillStyle = light;
  pen.beginPath();
  pen.arc(middle, middle, middle * 0.82, 0, FULL);
  pen.fill();
  // Thin rings show through it on one side.
  for (let line = 0; line < 9; line += 1) {
    ring(pen, middle * 1.3, middle * 0.75, middle * (0.06 + line * 0.055), size / 260, "rgba(20, 110, 98, 0.6)");
  }
  const ink = "rgb(3, 26, 27)";
  pen.lineCap = "round";
  // The body is a row of dots along a bent line, thick in its middle.
  const dots = 90;
  for (let dot = 0; dot <= dots; dot += 1) {
    const share = dot / dots;
    let angle = 2.6 + share * 4.9;
    let reach = 0.5;
    let thick = 0.03 + 0.17 * Math.sin(Math.PI * Math.pow(share, 0.62));
    if (!isFish) {
      // The serpent winds once round, and its neck comes back through the middle.
      angle = 0.5 + share * 5.4;
      reach = 0.62 - 0.72 * Math.pow(share, 3.2);
      thick = 0.02 + 0.1 * Math.sin(Math.PI * Math.pow(share, 0.75));
    }
    const x = middle + Math.cos(angle) * reach * middle;
    const y = middle + Math.sin(angle) * reach * middle;
    pen.fillStyle = ink;
    pen.beginPath();
    pen.arc(x, y, thick * middle, 0, FULL);
    pen.fill();
    // Spines on its back.
    if (dot % 7 === 3 && share > 0.1 && share < 0.85) {
      pen.strokeStyle = ink;
      pen.lineWidth = size / 90;
      pen.beginPath();
      pen.moveTo(x, y);
      pen.lineTo(middle + Math.cos(angle - 0.16) * (reach + thick + 0.12) * middle, middle + Math.sin(angle - 0.16) * (reach + thick + 0.12) * middle);
      pen.stroke();
    }
    if (dot === dots) {
      // The head, with an eye of light.
      pen.beginPath();
      pen.arc(x, y, middle * 0.13, 0, FULL);
      pen.fill();
      pen.fillStyle = "rgb(190, 255, 236)";
      pen.beginPath();
      pen.arc(x + size * 0.014, y - size * 0.012, middle * 0.028, 0, FULL);
      pen.fill();
    }
  }
  if (isFish) {
    // Its tail.
    const x = middle + Math.cos(2.6) * 0.5 * middle;
    const y = middle + Math.sin(2.6) * 0.5 * middle;
    pen.fillStyle = ink;
    pen.beginPath();
    pen.moveTo(x + size * 0.02, y);
    pen.lineTo(x - size * 0.09, y + size * 0.12);
    pen.lineTo(x + size * 0.02, y + size * 0.07);
    pen.lineTo(x + size * 0.1, y + size * 0.13);
    pen.fill();
  }
  // Pale scales.
  for (let scale = 0; scale < 26; scale += 1) {
    const angle = 3.6 + random() * 2.6;
    const x = middle + Math.cos(angle) * middle * (0.42 + 0.14 * random());
    const y = middle + Math.sin(angle) * middle * (0.42 + 0.14 * random());
    if (isFish) {
      pen.strokeStyle = "rgba(120, 230, 205, 0.55)";
      pen.lineWidth = size / 300;
      pen.beginPath();
      pen.arc(x, y, middle * 0.04, angle, angle + 2);
      pen.stroke();
    }
  }
  ring(pen, middle, middle, middle * 0.82, size / 60, "rgb(3, 26, 27)");
  ring(pen, middle, middle, middle * 0.9, size / 26, "rgb(184, 255, 234)");
}

// A plate on the floor of a hall: black, with a few bright arcs, a soft pale green
// wheel in the middle and a thin bright rim.
function paintPlate(pen, size) {
  const middle = size / 2;
  const random = createRandom(209);
  const light = pen.createRadialGradient(middle, middle, 0, middle, middle, middle);
  light.addColorStop(0, "rgb(120, 214, 192)");
  light.addColorStop(0.34, "rgb(58, 146, 134)");
  light.addColorStop(0.56, "rgb(12, 34, 38)");
  light.addColorStop(1, "rgb(5, 14, 18)");
  pen.fillStyle = light;
  pen.fillRect(0, 0, size, size);
  for (let line = 0; line < 9; line += 1) {
    const from = random() * FULL;
    pen.strokeStyle = `rgba(214, 255, 244, ${0.5 + 0.5 * random()})`;
    pen.lineWidth = (size / 512) * (3 + 5 * random());
    pen.beginPath();
    pen.arc(middle, middle, middle * (0.1 + 0.085 * line), from, from + 1.2 + random() * 3);
    pen.stroke();
  }
  ring(pen, middle, middle, middle * 0.95, size / 34, "rgb(190, 255, 238)");
  pen.fillStyle = "rgb(232, 224, 255)";
  for (let light = 0; light < 4; light += 1) {
    const angle = 0.5 + (light / 4) * FULL;
    pen.beginPath();
    pen.arc(middle + Math.cos(angle) * middle * 0.88, middle + Math.sin(angle) * middle * 0.88, size / 46, 0, FULL);
    pen.fill();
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
  put(0.5, 0.5, 0.25, 0.25, (width) => { paintBeast(pen, width, false); });
  put(0.75, 0.75, 0.25, 0.25, (width) => { paintBeast(pen, width, true); });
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

const OLIVE = [[32, 30, 18], [110, 98, 56]];
const RUST = [[50, 36, 24], [114, 90, 60]];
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

// Explore: the pictures the Landing's surroundings are covered with (see
// the-landing-around.js): stone, tiles and woodwork, leaves, and the map of the
// garden's paths. All of them are painted here once, when the place is built.

import { seededRandom } from "../../fishing/fish-models.js";
import { addSquareTile, addStarTile } from "../../fishing/ponds/the-landing-brush.js";
import { DRUM, MOUND, PATHS } from "./the-landing-around-plan.js";

/* ------------------------------------------------------------------ */
/* Where things are on the pictures                                     */
/* ------------------------------------------------------------------ */

// The place of a square on a picture of 4 by 4, a little inside its edges.
function cellOf(number) {
  const left = (number % 4) / 4;
  const top = 1 - Math.floor(number / 4) / 4;
  const inset = 0.004;
  // [left, top, right, bottom], with the top higher, as three.js counts.
  return [left + inset, top - inset, left + 0.25 - inset, top - 0.25 + inset];
}

export const TILES = {
  star: cellOf(0), diamonds: cellOf(1), mosaic: cellOf(2), band: cellOf(3),
  banner: cellOf(4), lattice: cellOf(5), arched: cellOf(6), window: cellOf(7),
  railing: cellOf(8), door: cellOf(9), cloth: cellOf(10), neon: cellOf(11),
  shop: cellOf(12), pierced: cellOf(13), zigzag: cellOf(14), border: cellOf(15),
};

export const LEAVES = {
  ivy: cellOf(0), clump: cellOf(1), pine: cellOf(2), pink: cellOf(3),
  orange: cellOf(4), fern: cellOf(5), blue: cellOf(6), lilac: cellOf(7),
  grass: cellOf(8), teal: cellOf(9), broad: cellOf(10), wall: cellOf(11),
  pinetop: cellOf(12), needles: cellOf(13), daisies: cellOf(14), roots: cellOf(15),
};

/* ------------------------------------------------------------------ */
/* Help                                                                 */
/* ------------------------------------------------------------------ */

function inkOf(colour, cover = 1) {
  return "rgba(" + Math.round(colour[0]) + "," + Math.round(colour[1]) + "," + Math.round(colour[2]) + "," + cover + ")";
}

// A colour out of a row of them, from dark to light, by a share of 0 to 1.
function toneOf(tones, share) {
  const place = Math.max(0, Math.min(0.999, share)) * (tones.length - 1);
  const from = Math.floor(place);
  return tones[from].map((part, index) => { return part + (tones[from + 1][index] - part) * (place - from); });
}

function makeCanvas(wide, tall) {
  const canvas = document.createElement("canvas");
  canvas.width = wide;
  canvas.height = tall;
  return canvas;
}

// Wraps a canvas as a texture that three.js can use.
function wrap(THREE, canvas, isColour, isRepeating) {
  const texture = new THREE.CanvasTexture(canvas);
  if (isColour) {
    texture.colorSpace = THREE.SRGBColorSpace;
  }
  if (isRepeating) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
  }
  texture.anisotropy = 4;
  return texture;
}

// Makes soft noise that repeats over a whole picture and nowhere within it.
// noise(across, down, cellsAcross, cellsDown) takes shares of the picture (0 to 1)
// and how many lumps there are each way; it gives 0 to 1.
function makeNoise(random) {
  const size = 512;
  const numbers = new Float32Array(size * size);
  for (let place = 0; place < numbers.length; place += 1) {
    numbers[place] = random();
  }
  return function noise(across, down, cellsAcross, cellsDown) {
    const placeX = (across + 1) * cellsAcross;
    const placeY = (down + 1) * cellsDown;
    const column = Math.floor(placeX);
    const row = Math.floor(placeY);
    let shareX = placeX - column;
    let shareY = placeY - row;
    shareX *= shareX * (3 - 2 * shareX);
    shareY *= shareY * (3 - 2 * shareY);
    const left = (column % cellsAcross) + cellsAcross * 3;
    const right = ((column + 1) % cellsAcross) + cellsAcross * 3;
    const top = (((row % cellsDown) + cellsDown * 5) % size) * size;
    const foot = ((((row + 1) % cellsDown) + cellsDown * 5) % size) * size;
    const upper = numbers[top + (left % size)] * (1 - shareX) + numbers[top + (right % size)] * shareX;
    const lower = numbers[foot + (left % size)] * (1 - shareX) + numbers[foot + (right % size)] * shareX;
    return upper * (1 - shareY) + lower * shareY;
  };
}

// Three sizes of that noise on each other.
function heapedNoise(noise, across, down, cellsAcross, cellsDown) {
  return noise(across, down, cellsAcross, cellsDown) * 0.55 + noise(across, down, cellsAcross * 2 + 1, cellsDown * 2 + 1) * 0.29 + noise(across, down, cellsAcross * 5, cellsDown * 5) * 0.16;
}

// Gives the clear dots of each square the colour of its leaves, or small copies
// of the picture mix black in and far trees turn into black stripes.
function fillClear(pen, size, grounds) {
  const cell = size / 4;
  const image = pen.getImageData(0, 0, size, size);
  const dots = image.data;
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const place = (row * size + column) * 4;
      const cover = dots[place + 3] / 255;
      if (cover < 1) {
        const ground = grounds[Math.floor(row / cell) * 4 + Math.floor(column / cell)];
        for (let part = 0; part < 3; part += 1) {
          dots[place + part] = dots[place + part] * cover + ground[part] * (1 - cover);
        }
        // Never quite clear, or the canvas forgets the colour.
        dots[place + 3] = Math.max(4, dots[place + 3]);
      }
    }
  }
  pen.putImageData(image, 0, 0);
}

/* ------------------------------------------------------------------ */
/* Stone, plaster and bark                                              */
/* ------------------------------------------------------------------ */

// One tile of three greys. Red: broken rock, with beds, cracks and grit. Green:
// cast concrete, pitted and streaked. Blue: bark and old wood, its grain upright.
export async function paintGrain(THREE, size, breathe) {
  const random = seededRandom(7411);
  const noise = makeNoise(random);
  const cells = [];
  const across = 7;
  for (let index = 0; index < across * across; index += 1) {
    cells.push([random(), random(), 0.25 + 0.6 * random(), random() - 0.5, random() - 0.5]);
  }
  const canvas = makeCanvas(size, size);
  const pen = canvas.getContext("2d");
  const image = pen.createImageData(size, size);
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const placeX = column / size;
      const placeY = row / size;
      const broad = heapedNoise(noise, placeX, placeY, 4, 4);
      const middle = heapedNoise(noise, placeX, placeY, 13, 13);
      const fine = heapedNoise(noise, placeX, placeY, 47, 47);
      // Worn faces, each at its own slant.
      const bentX = placeX * across + (middle - 0.5) * 0.5 + (broad - 0.5) * 1.3;
      const bentY = placeY * across + (heapedNoise(noise, placeX, placeY, 11, 14) - 0.5) * 0.6 + (fine - 0.5) * 0.08;
      const cellX = Math.floor(bentX);
      const cellY = Math.floor(bentY);
      let near = 9;
      let second = 9;
      let light = 0;
      for (let offY = -1; offY <= 1; offY += 1) {
        for (let offX = -1; offX <= 1; offX += 1) {
          const cell = cells[((cellY + offY + across * 2) % across) * across + ((cellX + offX + across * 2) % across)];
          const wayX = bentX - cellX - offX - cell[0];
          const wayY = bentY - cellY - offY - cell[1];
          const away = Math.hypot(wayX, wayY * 1.25);
          if (away < near) {
            second = near;
            near = away;
            light = cell[2] + wayX * cell[3] * 0.9 - wayY * 0.35;
          } else if (away < second) {
            second = away;
          }
        }
      }
      const gap = Math.max(0, 1 - (second - near) / (0.04 + 0.12 * broad));
      const rock = 0.17 + light * 0.4 + (middle - 0.5) * 0.52 + (broad - 0.5) * 0.3 + (fine - 0.5) * 0.4 - gap * 0.3 * Math.max(0, Math.min(1, (middle - 0.36) * 4)) + (random() - 0.5) * 0.05;
      const streak = heapedNoise(noise, placeX, placeY, 34, 3);
      const pit = Math.max(0, noise(placeX, placeY, 83, 83) - 0.86) * 1.5 * Math.max(0, broad - 0.35);
      const concrete = 0.62 + (broad - 0.5) * 0.44 + (streak - 0.5) * 0.36 + (middle - 0.5) * 0.24 + (fine - 0.5) * 0.18 - pit + (random() - 0.5) * 0.05;
      const wave = (broad - 0.5) * 0.1;
      const grain = heapedNoise(noise, placeX + wave + 1, placeY, 58, 5) * 0.55 + heapedNoise(noise, placeX + wave * 1.6 + 1, placeY, 130, 9) * 0.45;
      const furrow = Math.max(0, 0.44 - heapedNoise(noise, placeX + wave + 1, placeY, 21, 4)) * 2.6;
      const bark = 0.12 + grain * 0.95 - furrow + (random() - 0.5) * 0.06;
      const place = (row * size + column) * 4;
      image.data[place] = Math.max(0, Math.min(255, rock * 255));
      image.data[place + 1] = Math.max(0, Math.min(255, concrete * 255));
      image.data[place + 2] = Math.max(0, Math.min(255, bark * 255));
      image.data[place + 3] = 255;
    }
    if (row % 16 === 0) {
      await breathe();
    }
  }
  pen.putImageData(image, 0, 0);
  return wrap(THREE, canvas, false, true);
}

/* ------------------------------------------------------------------ */
/* Tiles, cloth and woodwork                                            */
/* ------------------------------------------------------------------ */

// Draws a frame that turns the pen's own places in a square into 0 to 100.
function inCell(pen, number, size, draw) {
  const cell = size / 4;
  pen.save();
  pen.beginPath();
  pen.rect((number % 4) * cell, Math.floor(number / 4) * cell, cell, cell);
  pen.clip();
  pen.translate((number % 4) * cell, Math.floor(number / 4) * cell);
  pen.scale(cell / 100, cell / 100);
  draw(pen);
  pen.restore();
}

function box(pen, left, top, wide, tall, colour) {
  pen.fillStyle = colour;
  pen.fillRect(left, top, wide, tall);
}

function line(pen, points, wide, colour) {
  pen.strokeStyle = colour;
  pen.lineWidth = wide;
  pen.beginPath();
  for (const point of points) {
    pen.lineTo(point[0], point[1]);
  }
  pen.stroke();
}

// A round arch from its foot up, for windows and doors.
function archPath(pen, left, right, top, bottom) {
  const half = (right - left) / 2;
  pen.beginPath();
  pen.moveTo(left, bottom);
  pen.lineTo(left, top + half);
  pen.arc((left + right) / 2, top + half, half, Math.PI, 0);
  pen.lineTo(right, bottom);
  pen.closePath();
}

function paintStarPanel(pen, random) {
  box(pen, 0, 0, 100, 100, "#22405c");
  for (const [across, down] of [[25, 25], [75, 25], [25, 75], [75, 75]]) {
    addStarTile(pen, random, across, down, 22.6);
  }
  for (const [across, down] of [[50, 50], [0, 0], [100, 0], [0, 100], [100, 100], [50, 0], [50, 100], [0, 50], [100, 50]]) {
    addSquareTile(pen, across, down, 12);
  }
}

function paintDiamonds(pen, random) {
  box(pen, 0, 0, 100, 100, "#4a3c34");
  const count = 20;
  const step = 100 / count;
  for (let row = 0; row < count; row += 1) {
    for (let column = 0; column < count; column += 1) {
      const away = Math.abs(((column + 0.5) % 10) - 5) + Math.abs(((row + 0.5) % 10) - 5);
      let colour = [212, 204, 188];
      if (away < 2) {
        colour = [168, 58, 52];
      } else if (away < 3.2) {
        colour = [224, 214, 196];
      } else if (away < 4.2) {
        colour = [120, 44, 44];
      } else if (away > 5.2 && away < 6.4) {
        colour = [42, 40, 66];
      } else if (away > 7.4) {
        colour = [46, 44, 72];
      }
      const light = 0.72 + random() * 0.42;
      box(pen, column * step + 0.35, row * step + 0.35, step - 0.7, step - 0.7, inkOf(colour.map((part) => { return Math.min(255, part * light); })));
    }
  }
}

// The paths: cream and blue lines on grey-blue stone, and star tiles let in.
function paintMosaic(pen, random) {
  box(pen, 0, 0, 100, 100, "#7f9298");
  for (let row = 0; row < 25; row += 1) {
    for (let column = 0; column < 25; column += 1) {
      const light = 0.66 + random() * 0.46;
      box(pen, column * 4 + 0.25, row * 4 + 0.25, 3.5, 3.5, inkOf([148 * light, 164 * light, 166 * light]));
    }
  }
  for (const [middleX, middleY] of [[50, 50], [0, 0], [100, 0], [0, 100], [100, 100]]) {
    for (const [reach, wide, colour] of [[46, 2.6, "#4d7288"], [41, 1.4, "#a89a5c"], [33, 2.2, "#6d929c"], [25, 1.6, "#b5a566"], [17, 2.6, "#4b6a80"], [8, 3, "#bdbaa8"]]) {
      pen.strokeStyle = colour;
      pen.lineWidth = wide;
      pen.beginPath();
      for (let corner = 0; corner <= 8; corner += 1) {
        const angle = ((corner + 0.5) / 8) * Math.PI * 2;
        const stretch = 1 + 0.16 * (corner % 2);
        pen.lineTo(middleX + Math.cos(angle) * reach * stretch, middleY + Math.sin(angle) * reach * stretch);
      }
      pen.stroke();
    }
  }
}

function paintBand(pen, random) {
  box(pen, 0, 0, 100, 100, "#b0a68e");
  for (let part = 0; part < 4; part += 1) {
    for (const shift of [0, 1]) {
      pen.strokeStyle = ["#6e6450", "#d8cfb6"][shift];
      pen.lineWidth = 3;
      for (let ring = 0; ring < 2; ring += 1) {
        pen.beginPath();
        pen.ellipse(part * 25 + 12.5 - shift, 50 - shift, 11 - ring * 5, 27 - ring * 12, 0, 0, Math.PI * 2);
        pen.stroke();
      }
      line(pen, [[part * 25 - shift, 22 - shift], [part * 25 + 25 - shift, 78 - shift]], 2.2, ["#6e6450", "#cfc6ac"][shift]);
      line(pen, [[part * 25 - shift, 78 - shift], [part * 25 + 25 - shift, 22 - shift]], 2.2, ["#6e6450", "#cfc6ac"][shift]);
    }
  }
  box(pen, 0, 0, 100, 10, "#c8bea4");
  box(pen, 0, 90, 100, 10, "#887e68");
  box(pen, 0, 10, 100, 2, "#5c5342");
  box(pen, 0, 87, 100, 2, "#5c5342");
  for (let spot = 0; spot < 60; spot += 1) {
    box(pen, random() * 100, random() * 100, 1 + random() * 4, 1 + random() * 3, "rgba(60,58,44,0.16)");
  }
}

// The long orange banner with the wreath: white pointed end, clear beside it.
function paintBanner(pen, random) {
  const outline = [[14, 1], [86, 1], [85, 84], [50, 99], [15, 84]];
  pen.save();
  pen.beginPath();
  for (const point of outline) {
    pen.lineTo(point[0], point[1]);
  }
  pen.closePath();
  pen.clip();
  const cloth = pen.createLinearGradient(14, 0, 86, 0);
  for (const [at, colour] of [[0, "#a83a26"], [0.2, "#dc5a3c"], [0.42, "#c04630"], [0.62, "#e06444"], [0.84, "#b8422c"], [1, "#94341f"]]) {
    cloth.addColorStop(at, colour);
  }
  pen.fillStyle = cloth;
  pen.fillRect(0, 0, 100, 100);
  box(pen, 0, 80, 100, 20, "#e0d4c6");
  box(pen, 0, 78, 100, 2, "#c89a84");
  pen.strokeStyle = "#eadfd2";
  pen.lineWidth = 2.2;
  pen.beginPath();
  pen.ellipse(50, 35, 14, 6.6, 0, 0, Math.PI * 2);
  pen.stroke();
  for (let leaf = 0; leaf < 22; leaf += 1) {
    const angle = (leaf / 22) * Math.PI * 2;
    pen.fillStyle = "#eadfd2";
    pen.beginPath();
    pen.ellipse(50 + Math.cos(angle) * 23, 35 + Math.sin(angle) * 10.6, 5, 1.5, angle + 1, 0, Math.PI * 2);
    pen.fill();
  }
  for (const [across, down] of [[44, 34], [56, 34], [50, 38]]) {
    pen.beginPath();
    pen.ellipse(across, down, 3.4, 1.7, 0, 0, Math.PI * 2);
    pen.fill();
  }
  box(pen, 30, 52, 40, 1.4, "#e6d8c8");
  for (let stain = 0; stain < 40; stain += 1) {
    box(pen, random() * 100, random() * 90, 0.8 + random() * 2, 4 + random() * 16, "rgba(70,30,20,0.13)");
  }
  pen.restore();
}

// Wooden screens: slats crosswise with holes between them.
function paintLattice(pen, random) {
  const wood = ["#6b4a30", "#7d5838", "#5c3f2a"];
  for (let slat = -10; slat <= 20; slat += 1) {
    line(pen, [[slat * 10 - 50, -5], [slat * 10 + 60, 105]], 3, wood[Math.floor(random() * 3)]);
    line(pen, [[slat * 10 + 50, -5], [slat * 10 - 60, 105]], 3, wood[Math.floor(random() * 3)]);
  }
  for (const edge of [0, 47, 94]) {
    box(pen, edge, 0, 6, 100, "#5e412a");
    box(pen, 0, edge, 100, 6, "#664730");
    box(pen, 0, edge, 100, 1.2, "#94704c");
    box(pen, edge, 0, 1.2, 100, "#8c6846");
  }
}

function paintArchedWindow(pen, random) {
  box(pen, 0, 0, 100, 100, "#9ea49e");
  archPath(pen, 14, 86, 4, 98);
  pen.fillStyle = "#6e553c";
  pen.fill();
  archPath(pen, 20, 80, 10, 98);
  const glass = pen.createLinearGradient(0, 10, 0, 98);
  glass.addColorStop(0, "#1b2a34");
  glass.addColorStop(0.5, "#35505c");
  glass.addColorStop(1, "#121b20");
  pen.fillStyle = glass;
  pen.fill();
  for (const across of [35, 50, 65]) {
    box(pen, across - 1.1, 12, 2.2, 88, "#5a4530");
  }
  for (const down of [40, 58, 76]) {
    box(pen, 20, down, 60, 2.2, "#5a4530");
  }
  for (let glint = 0; glint < 5; glint += 1) {
    box(pen, 22 + random() * 50, 42 + random() * 50, 6, 5, "rgba(150,180,190,0.22)");
  }
  box(pen, 8, 94, 84, 6, "#c4c4b8");
}

function paintWindow(pen, random) {
  box(pen, 0, 0, 100, 100, "#8d8f86");
  box(pen, 12, 6, 76, 88, "#59442f");
  box(pen, 18, 12, 64, 78, "#17212a");
  const sky = pen.createLinearGradient(18, 12, 82, 90);
  sky.addColorStop(0, "rgba(120,150,170,0.5)");
  sky.addColorStop(0.5, "rgba(30,44,54,0.2)");
  sky.addColorStop(1, "rgba(80,110,130,0.35)");
  pen.fillStyle = sky;
  pen.fillRect(18, 12, 64, 78);
  box(pen, 48.5, 12, 3, 78, "#64503a");
  box(pen, 18, 36, 64, 2.6, "#64503a");
  // One shutter hangs open, the other is gone.
  for (let slat = 0; slat < 14; slat += 1) {
    box(pen, 2, 8 + slat * 6, 14, 4.4, ["#4f7270", "#5f8682", "#446260"][Math.floor(random() * 3)]);
  }
  box(pen, 6, 92, 88, 6, "#b9b8aa");
}

// An iron railing: uprights, rings between them and two rails.
function paintRailing(pen) {
  const iron = "#3a4648";
  const light = "#6d7f80";
  for (let post = 0; post < 5; post += 1) {
    box(pen, post * 25 - 1.6, 6, 3.2, 94, iron);
    box(pen, post * 25 - 1.6, 6, 1, 94, light);
    pen.lineWidth = 2.6;
    for (const [down, reach] of [[34, 8.4], [66, 8.4]]) {
      pen.strokeStyle = iron;
      pen.beginPath();
      pen.arc(post * 25 + 12.5, down, reach, 0, Math.PI * 2);
      pen.stroke();
    }
    line(pen, [[post * 25, 50], [post * 25 + 12.5, 42], [post * 25 + 25, 50], [post * 25 + 12.5, 58], [post * 25, 50]], 2.2, iron);
  }
  for (const [top, tall] of [[4, 9], [84, 5]]) {
    box(pen, 0, top, 100, tall, iron);
    box(pen, 0, top, 100, 1.6, light);
  }
}

// A carved wooden door: two leaves with panels, a lattice in their upper halves.
function paintDoor(pen, random) {
  box(pen, 0, 0, 100, 100, "#6b4328");
  for (let grain = 0; grain < 90; grain += 1) {
    box(pen, random() * 100, random() * 90, 0.5 + random() * 0.8, 10 + random() * 40, ["rgba(40,20,10,0.22)", "rgba(190,130,80,0.16)"][grain % 2]);
  }
  for (const left of [3, 52]) {
    box(pen, left, 3, 45, 94, "#7d5031");
    box(pen, left + 3, 6, 39, 88, "#432716");
    // The lattice above.
    box(pen, left + 5, 8, 35, 44, "#20140e");
    for (let bar = 0; bar < 7; bar += 1) {
      line(pen, [[left + 5, 8 + bar * 7.3], [left + 5 + 35, 8 + bar * 7.3]], 1, "#8c5a36");
      line(pen, [[left + 5 + bar * 5.8, 8], [left + 5 + bar * 5.8, 52]], 1, "#8c5a36");
    }
    for (let row = 0; row < 6; row += 1) {
      for (let column = 0; column < 6; column += 1) {
        pen.strokeStyle = "#a06c42";
        pen.lineWidth = 0.9;
        pen.beginPath();
        pen.arc(left + 7.9 + column * 5.8, 11.7 + row * 7.3, 2.3, 0, Math.PI * 2);
        pen.stroke();
      }
    }
    // Two raised panels below.
    for (const [top, tall] of [[57, 12], [73, 19]]) {
      box(pen, left + 5, top, 35, tall, "#8a5a37");
      box(pen, left + 5, top, 35, 1.2, "#b07c4e");
      box(pen, left + 7.5, top + 2.4, 30, tall - 4.8, "#5e3a22");
      box(pen, left + 9.5, top + 4, 26, tall - 8, "#80522f");
    }
  }
  box(pen, 49, 0, 2, 100, "#241309");
}

// Faded orange awnings with thin checks.
function paintCloth(pen, random) {
  box(pen, 0, 0, 100, 100, "#c0674a");
  for (let fold = 0; fold < 14; fold += 1) {
    const at = random() * 100;
    const shade = pen.createLinearGradient(at, 0, at + 12, 0);
    shade.addColorStop(0, "rgba(90,30,20,0)");
    shade.addColorStop(0.5, "rgba(90,30,20,0.3)");
    shade.addColorStop(1, "rgba(250,190,150,0.16)");
    pen.fillStyle = shade;
    pen.fillRect(at, 0, 12, 100);
  }
  for (const at of [12, 37, 62, 87]) {
    box(pen, at, 0, 1.2, 100, "rgba(238,200,168,0.6)");
    box(pen, 0, at, 100, 1.2, "rgba(238,200,168,0.55)");
    box(pen, at + 4, 0, 0.7, 100, "rgba(120,50,40,0.55)");
  }
  for (const [across, down, reach] of [[8, 96, 9], [54, 99, 7], [90, 94, 10], [31, 97, 5]]) {
    pen.globalCompositeOperation = "destination-out";
    pen.beginPath();
    pen.ellipse(across, down, reach, reach * 0.8, 0, 0, Math.PI * 2);
    pen.fill();
    pen.globalCompositeOperation = "source-over";
  }
}

// A ring-shaped sign in red neon.
function paintNeon(pen) {
  pen.lineCap = "round";
  for (const [wide, colour] of [[9, "rgba(190,30,50,0.55)"], [4.4, "#ff5468"], [1.8, "#ffd8d8"]]) {
    pen.strokeStyle = colour;
    pen.lineWidth = wide;
    pen.beginPath();
    pen.ellipse(50, 50, 33, 43, 0, 0, Math.PI * 2);
    pen.stroke();
    pen.beginPath();
    // A snake that winds down through the ring.
    pen.moveTo(40, 22);
    pen.bezierCurveTo(60, 14, 74, 30, 56, 40);
    pen.bezierCurveTo(34, 50, 30, 54, 46, 60);
    pen.bezierCurveTo(66, 66, 62, 82, 42, 80);
    pen.moveTo(60, 38);
    pen.lineTo(70, 46);
    pen.moveTo(38, 56);
    pen.lineTo(28, 64);
    pen.stroke();
  }
}

// The front of a small round-roofed stall, its light still on.
function paintShop(pen, random) {
  box(pen, 0, 0, 100, 100, "#3b302b");
  box(pen, 6, 22, 88, 40, "#4a1512");
  const glow = pen.createRadialGradient(50, 40, 4, 50, 40, 46);
  glow.addColorStop(0, "#ff8a5c");
  glow.addColorStop(0.5, "#c43a26");
  glow.addColorStop(1, "rgba(80,16,12,0)");
  pen.fillStyle = glow;
  pen.fillRect(6, 22, 88, 40);
  for (let shelf = 0; shelf < 3; shelf += 1) {
    box(pen, 6, 33 + shelf * 11, 88, 1.8, "#2b1a14");
    for (let jar = 0; jar < 9; jar += 1) {
      const tall = 3 + random() * 5;
      box(pen, 9 + jar * 9.4, 33 + shelf * 11 - tall, 5, tall, ["#6e2c1c", "#8c5a34", "#40312a"][Math.floor(random() * 3)]);
    }
  }
  for (let slat = 0; slat < 7; slat += 1) {
    box(pen, 4, 66 + slat * 5, 92, 4, ["#6e523a", "#5c4430", "#7c6046"][Math.floor(random() * 3)]);
  }
  box(pen, 0, 0, 100, 20, "#4c4e4a");
  box(pen, 0, 18, 100, 2.4, "#8c8a7c");
  box(pen, 0, 0, 5, 100, "#57493c");
  box(pen, 95, 0, 5, 100, "#57493c");
}

// Green pierced metal: a net of six-sided stars with the dark behind it.
function paintPierced(pen) {
  box(pen, 0, 0, 100, 100, "#0c1616");
  const size = 100 / 4;
  for (const [ink, wide, shift] of [["#1d3436", 4.6, 0.7], ["#4f8074", 3, 0], ["#8db3a0", 0.9, -0.7]]) {
    pen.strokeStyle = ink;
    pen.lineWidth = wide;
    for (let row = -1; row < 6; row += 1) {
      for (let column = -1; column < 5; column += 1) {
        const across = (column + 0.5 * (Math.abs(row) % 2)) * size + shift;
        const down = row * 25 + shift;
        pen.beginPath();
        for (let corner = 0; corner <= 6; corner += 1) {
          const angle = (corner * Math.PI) / 3 + Math.PI / 6;
          pen.lineTo(across + Math.cos(angle) * 14.4, down + Math.sin(angle) * 16.6);
        }
        pen.stroke();
        for (let spoke = 0; spoke < 3; spoke += 1) {
          const angle = (spoke * Math.PI) / 3;
          pen.beginPath();
          pen.moveTo(across - Math.cos(angle) * 14.4, down - Math.sin(angle) * 14.4);
          pen.lineTo(across + Math.cos(angle) * 14.4, down + Math.sin(angle) * 14.4);
          pen.stroke();
        }
      }
    }
  }
  pen.strokeStyle = "#5f8f84";
  pen.lineWidth = 5;
  pen.strokeRect(2.5, 2.5, 95, 95);
}

// The mosaic on the pillars of the porch: stepped zigzags in red, black and white,
// laid in small square stones.
function paintZigzag(pen, random) {
  const stones = 20;
  const wide = 100 / stones;
  box(pen, 0, 0, 100, 100, "#4a463e");
  for (let row = 0; row < stones; row += 1) {
    for (let column = 0; column < stones; column += 1) {
      // The way from the nearest of the two zigzags.
      const lean = Math.abs((row % 10) - 5);
      const place = (column + lean + 20) % 10;
      let colour = [206, 200, 186];
      if (place < 2) {
        colour = [150, 40, 38];
      } else if (place < 3 || place === 5) {
        colour = [30, 34, 48];
      } else if (place > 8) {
        colour = [92, 82, 70];
      }
      const light = 0.78 + random() * 0.4;
      if (random() < 0.05) {
        colour = [84, 78, 66];
      }
      box(pen, column * wide + 0.35, row * wide + 0.35, wide - 0.7, wide - 0.7, inkOf(colour.map((part) => { return Math.min(255, part * light); })));
    }
  }
}

// The border of the fountain's pool: white tiles with diamonds in navy, orange and
// purple between two dark lines.
function paintBorder(pen, random) {
  box(pen, 0, 0, 100, 100, "#cfccc0");
  for (let row = 0; row < 25; row += 1) {
    for (let column = 0; column < 25; column += 1) {
      const across = column - 12;
      const down = row - 12;
      const diamond = Math.abs(across) + Math.abs(down);
      const corner = Math.min(Math.abs(Math.abs(across) - 12) + Math.abs(down), Math.abs(across) + Math.abs(Math.abs(down) - 12));
      let colour = [214, 210, 198];
      if (diamond < 2 || diamond === 6) {
        colour = [198, 92, 56];
      } else if (diamond < 5) {
        colour = [44, 50, 84];
      } else if (corner < 2) {
        colour = [106, 60, 104];
      } else if (corner === 3) {
        colour = [44, 50, 84];
      }
      const light = 0.84 + random() * 0.28;
      box(pen, column * 4 + 0.25, row * 4 + 0.25, 3.5, 3.5, inkOf(colour.map((part) => { return Math.min(255, part * light); })));
    }
  }
  for (const edge of [0, 96.6]) {
    box(pen, 0, edge, 100, 3.4, "#3a4250");
  }
}

// Wears the pictures that aren't cloth or light: dirt, chips and runs.
function wearCells(pen, random, noise, size, numbers) {
  const cell = size / 4;
  for (const number of numbers) {
    const left = (number % 4) * cell;
    const top = Math.floor(number / 4) * cell;
    const image = pen.getImageData(left, top, cell, cell);
    for (let row = 0; row < cell; row += 1) {
      for (let column = 0; column < cell; column += 1) {
        const place = (row * cell + column) * 4;
        const across = column / cell + number * 0.137;
        const down = row / cell + number * 0.271;
        const dirt = heapedNoise(noise, across, down, 5, 4) * 0.6 + heapedNoise(noise, across, down, 17, 6) * 0.4;
        const chip = heapedNoise(noise, across, down, 19, 19);
        const light = (0.72 + 0.5 * dirt) * (0.94 + 0.12 * random());
        const bare = Math.max(0, Math.min(1, (chip + dirt * 0.5 - 1.0) * 9));
        for (let part = 0; part < 3; part += 1) {
          image.data[place + part] = Math.min(255, image.data[place + part] * light) * (1 - bare) + [92, 88, 78][part] * bare;
        }
      }
    }
    pen.putImageData(image, left, top);
  }
}

// Paints the picture of all tiles, screens and cloths.
export async function paintTiles(THREE, size, breathe) {
  const random = seededRandom(9127);
  const canvas = makeCanvas(size, size);
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  const painters = [paintStarPanel, paintDiamonds, paintMosaic, paintBand, paintBanner, paintLattice, paintArchedWindow, paintWindow, paintRailing, paintDoor, paintCloth, paintNeon, paintShop, paintPierced, paintZigzag, paintBorder];
  for (const [number, paint] of painters.entries()) {
    inCell(pen, number, size, (cellPen) => { paint(cellPen, random); });
    await breathe();
  }
  wearCells(pen, random, makeNoise(random), size, [0, 1, 2, 3, 6, 7, 9, 13, 14, 15]);
  await breathe();
  fillClear(pen, size, [[70, 90, 110], [90, 80, 80], [130, 145, 150], [150, 140, 120], [190, 80, 54], [92, 66, 44], [60, 70, 74], [60, 66, 66], [58, 70, 72], [90, 50, 52], [180, 96, 70], [200, 40, 60], [60, 40, 34], [74, 104, 128], [120, 100, 90], [150, 146, 140]]);
  return wrap(THREE, canvas, true, false);
}

/* ------------------------------------------------------------------ */
/* Leaves                                                               */
/* ------------------------------------------------------------------ */

const TONES = {
  ivy: [[20, 36, 18], [40, 66, 28], [70, 104, 40], [106, 138, 58], [146, 168, 86]],
  shade: [[14, 32, 24], [26, 54, 36], [44, 82, 50], [66, 108, 64]],
  pine: [[14, 30, 20], [24, 48, 28], [40, 72, 38], [66, 102, 52], [104, 138, 76]],
  pink: [[112, 54, 62], [166, 84, 92], [206, 122, 126], [232, 162, 162], [246, 196, 192]],
  orange: [[104, 58, 38], [150, 88, 58], [190, 124, 86], [216, 156, 116], [236, 190, 154]],
  blue: [[14, 40, 50], [24, 70, 86], [40, 102, 118], [82, 140, 146]],
  teal: [[18, 70, 60], [34, 112, 92], [60, 156, 126], [112, 200, 168], [166, 226, 198]],
  fern: [[22, 48, 18], [44, 78, 28], [74, 112, 42], [112, 146, 70]],
  grass: [[32, 50, 18], [56, 80, 28], [86, 110, 42], [132, 146, 76]],
};

// One leaf with a rib, `long` from its stalk to its tip.
function drawLeaf(pen, across, down, long, angle, broad, colour) {
  pen.save();
  pen.translate(across, down);
  pen.rotate(angle);
  pen.fillStyle = inkOf(colour);
  pen.beginPath();
  pen.moveTo(0, 0);
  pen.quadraticCurveTo(long * 0.35, -long * broad, long, 0);
  pen.quadraticCurveTo(long * 0.35, long * broad, 0, 0);
  pen.fill();
  pen.fillStyle = "rgba(10,20,8,0.22)";
  pen.beginPath();
  pen.moveTo(0, 0);
  pen.quadraticCurveTo(long * 0.35, long * broad, long, 0);
  pen.fill();
  pen.restore();
}

// Strands of ivy that hang from the top edge, longer and shorter.
function paintIvy(pen, random) {
  for (let strand = 0; strand < 26; strand += 1) {
    const root = 4 + (strand / 26) * 92 + (random() - 0.5) * 5;
    const long = 34 + 62 * Math.pow(random(), 0.8);
    let across = root;
    const shade = random();
    for (let down = 0; down < long; down += 1.7) {
      across += (random() - 0.5) * 1.5;
      across = Math.max(4, Math.min(96, across));
      const light = 0.12 + 0.36 * shade + 0.4 * random();
      drawLeaf(pen, across, down, 3.4 + 2.6 * random(), Math.PI * (0.2 + random() * 0.6) + (random() - 0.5), 0.42, toneOf(TONES.ivy, light));
    }
  }
  for (let leaf = 0; leaf < 260; leaf += 1) {
    drawLeaf(pen, 3 + random() * 94, random() * 16, 4 + random() * 3, random() * 6.3, 0.45, toneOf(TONES.ivy, 0.3 + 0.6 * random()));
  }
}

// A round heap of leaves, darker inside, that fills its square loosely.
function paintClump(pen, random, tones, count, long, broad, reach = 44) {
  for (let leaf = 0; leaf < count; leaf += 1) {
    const share = leaf / count;
    const angle = random() * Math.PI * 2;
    const away = Math.sqrt(random()) * reach * (1 - 0.25 * share);
    const across = 50 + Math.cos(angle) * away;
    const down = 50 + Math.sin(angle) * away * 0.94;
    const light = 0.08 + 0.55 * share + 0.25 * random() + (50 - down) * 0.004;
    drawLeaf(pen, across, down, long * (0.6 + 0.8 * random()), angle + (random() - 0.5) * 1.8, broad, toneOf(tones, light));
  }
}

// A fan of soft needles on a few forked twigs.
function paintPine(pen, random, isTop) {
  const twigs = [];
  for (let twig = 0; twig < 15; twig += 1) {
    const angle = -Math.PI / 2 + (twig / 14 - 0.5) * 2.9;
    let long = 40 + 14 * random();
    let foot = [50, 88];
    if (isTop) {
      foot = [50, 50];
      long = 30 + 16 * random();
      twigs.push([foot[0], foot[1], (twig / 15) * Math.PI * 2, long]);
      continue;
    }
    twigs.push([foot[0], foot[1], angle, long * (0.7 + 0.4 * Math.cos((twig / 14 - 0.5) * 2))]);
  }
  for (const [footX, footY, angle, long] of twigs) {
    const bow = (random() - 0.5) * 0.7;
    line(pen, [[footX, footY], [footX + Math.cos(angle) * long * 0.8, footY + Math.sin(angle) * long * 0.8]], 1.1, "#4a3826");
    for (let needle = 0; needle < 105; needle += 1) {
      const share = 0.16 + 0.84 * random();
      const turn = angle + bow * share;
      const across = footX + Math.cos(turn) * long * share;
      const down = footY + Math.sin(turn) * long * share;
      let side = 0.75;
      if (random() < 0.5) {
        side = -0.75;
      }
      const way = turn + side * (0.5 + 0.7 * random());
      const reach = 3.5 + 4 * random();
      const light = 0.1 + 0.5 * share + 0.35 * random();
      line(pen, [[across, down], [across + Math.cos(way) * reach, down + Math.sin(way) * reach]], 0.9 + random() * 0.5, inkOf(toneOf(TONES.pine, light)));
    }
  }
}

// A light spray of small leaves on forked twigs, for blossom trees.
function paintSpray(pen, random, tones) {
  function fork(across, down, angle, long, wide, depth) {
    const endX = across + Math.cos(angle) * long;
    const endY = down + Math.sin(angle) * long;
    line(pen, [[across, down], [endX, endY]], wide, "#5a4034");
    if (depth > 0) {
      for (const side of [-0.6, 0.1, 0.65]) {
        fork(endX, endY, angle + side + (random() - 0.5) * 0.4, long * 0.72, wide * 0.6, depth - 1);
      }
    }
    if (depth < 3) {
      for (let leaf = 0; leaf < 14; leaf += 1) {
        const share = random();
        const leafX = across + (endX - across) * share + (random() - 0.5) * 11;
        const leafY = down + (endY - down) * share + (random() - 0.5) * 11;
        if (leafX > 3 && leafX < 97 && leafY > 3 && leafY < 97) {
          drawLeaf(pen, leafX, leafY, 3 + 2.6 * random(), random() * 6.3, 0.4, toneOf(tones, 0.1 + 0.9 * random()));
        }
      }
    }
  }
  fork(50, 97, -Math.PI / 2, 27, 2.2, 3);
}

function paintFern(pen, random) {
  for (let frond = 0; frond < 9; frond += 1) {
    const angle = -Math.PI / 2 + (frond / 8 - 0.5) * 2.5;
    const long = 58 + 26 * random();
    let across = 50;
    let down = 96;
    let way = angle * 0.5 - Math.PI / 4;
    const shade = 0.25 + 0.5 * random();
    for (let step = 0; step < 34; step += 1) {
      const share = step / 34;
      way += (angle + (angle + Math.PI / 2) * share * 0.9 - way) * 0.12;
      across += (Math.cos(way) * long) / 34;
      down += (Math.sin(way) * long) / 34;
      const wide = 11 * Math.sin(Math.PI * Math.min(1, share * 0.9 + 0.12));
      for (const side of [-1, 1]) {
        drawLeaf(pen, across, down, wide, way + side * 1.15, 0.16, toneOf(TONES.fern, shade + 0.4 * random()));
      }
    }
  }
}

// Long pointed leaves that stand out round a stem.
function paintTeal(pen, random) {
  line(pen, [[50, 100], [50, 40]], 2.4, "#c09a48");
  for (let leaf = 0; leaf < 34; leaf += 1) {
    const share = leaf / 34;
    const side = (leaf % 2) * 2 - 1;
    const down = 90 - share * 56;
    const angle = -Math.PI / 2 + side * (1.35 - share * 1.15 + (random() - 0.5) * 0.3);
    drawLeaf(pen, 50, down, 38 - 10 * share + random() * 8, angle, 0.13, toneOf(TONES.teal, 0.15 + 0.5 * share + 0.4 * random()));
  }
}

function paintGrass(pen, random) {
  for (let blade = 0; blade < 90; blade += 1) {
    const root = 50 + (random() + random() - 1) * 44;
    const tall = 30 + 66 * random() * (1 - Math.abs(root - 50) / 80);
    const lean = (root - 50) * 0.35 + (random() - 0.5) * 24;
    pen.fillStyle = inkOf(toneOf(TONES.grass, 0.1 + 0.85 * random()));
    pen.beginPath();
    pen.moveTo(root - 1.1, 100);
    pen.quadraticCurveTo(root + lean * 0.2 - 0.9, 100 - tall * 0.7, root + lean, 100 - tall);
    pen.quadraticCurveTo(root + lean * 0.2 + 1.1, 100 - tall * 0.6, root + 1.1, 100);
    pen.fill();
  }
}

// Small flowers strewn over a square, on whatever is there.
function strewFlowers(pen, random, count, colours, size, reach) {
  for (let flower = 0; flower < count; flower += 1) {
    const angle = random() * Math.PI * 2;
    const away = Math.sqrt(random()) * reach;
    const across = 50 + Math.cos(angle) * away;
    const down = 50 + Math.sin(angle) * away;
    const colour = colours[Math.floor(random() * colours.length)];
    for (let petal = 0; petal < 5; petal += 1) {
      const turn = (petal / 5) * Math.PI * 2 + flower;
      pen.fillStyle = colour;
      pen.beginPath();
      pen.ellipse(across + Math.cos(turn) * size * 0.6, down + Math.sin(turn) * size * 0.6, size * 0.6, size * 0.44, turn, 0, Math.PI * 2);
      pen.fill();
    }
    pen.fillStyle = "#e8d28a";
    pen.fillRect(across - size * 0.2, down - size * 0.2, size * 0.4, size * 0.4);
  }
}

// Leaves all over, for walls that are grown over: hardly a hole in it.
function paintLeafWall(pen, random) {
  for (let leaf = 0; leaf < 1500; leaf += 1) {
    const share = leaf / 1500;
    const down = random() * 100;
    // Its edges are ragged.
    const across = 50 + (random() - 0.5) * (100 - 9 * random());
    if (down > 86 + 14 * random() || down < 10 * random()) {
      continue;
    }
    drawLeaf(pen, across, down, 3.4 + 3.4 * random(), Math.PI * (0.15 + 0.7 * random()), 0.42, toneOf(TONES.shade, 0.05 + 0.5 * share + 0.4 * random()));
  }
}

// Bare roots and dry strands that hang down.
function paintRoots(pen, random) {
  for (let strand = 0; strand < 30; strand += 1) {
    const root = 5 + random() * 90;
    const long = 30 + random() * 68;
    line(pen, [[root, 0], [root + (random() - 0.5) * 8, long * 0.4], [root + (random() - 0.5) * 14, long]], 0.7 + random() * 1.4, ["#4c3c2c", "#6a543c", "#3c4a2c", "#5a6a38"][Math.floor(random() * 4)]);
  }
}

// Paints the picture of all leaves.
export async function paintLeaves(THREE, size, breathe) {
  const random = seededRandom(6421);
  const canvas = makeCanvas(size, size);
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  const painters = [
    paintIvy,
    (cell) => { paintClump(cell, random, TONES.ivy, 620, 8, 0.44); },
    (cell) => { paintPine(cell, random, false); },
    (cell) => { paintSpray(cell, random, TONES.pink); },
    (cell) => { paintSpray(cell, random, TONES.orange); },
    paintFern,
    (cell) => { paintClump(cell, random, TONES.blue, 460, 11, 0.34); },
    (cell) => { paintClump(cell, random, TONES.shade, 620, 8, 0.4); strewFlowers(cell, random, 34, ["#c9b2de", "#dccbe8", "#b69ad2"], 2.6, 40); },
    paintGrass,
    paintTeal,
    (cell) => { paintClump(cell, random, TONES.fern, 230, 19, 0.3); },
    paintLeafWall,
    (cell) => { paintPine(cell, random, true); },
    (cell) => { paintClump(cell, random, TONES.pine, 900, 9, 0.13); },
    (cell) => { strewFlowers(cell, random, 26, ["#eef0e6", "#e6e2c8"], 2.4, 44); },
    paintRoots,
  ];
  for (const [number, paint] of painters.entries()) {
    inCell(pen, number, size, (cellPen) => { paint(cellPen, random); });
    await breathe();
  }
  fillClear(pen, size, [[64, 94, 38], [60, 90, 36], [40, 72, 38], [204, 122, 126], [200, 126, 80], [66, 102, 38], [34, 92, 106], [48, 84, 52], [76, 100, 38], [58, 150, 122], [70, 108, 40], [40, 76, 46], [42, 74, 38], [38, 70, 36], [226, 226, 208], [80, 72, 50]]);
  return wrap(THREE, canvas, true, false);
}

/* ------------------------------------------------------------------ */
/* The garden's paths                                                   */
/* ------------------------------------------------------------------ */

// The part of the garden the map of the paths covers, in metres.
export const PATH_MAP = { left: -62, far: -96, size: 100 };

// Paints where the paths are. Red: mosaic. Green: cream stone, on the kerbs and
// round the squares. Blue: earth that shows through the grass.
export async function paintPaths(THREE, size, breathe) {
  const canvas = makeCanvas(size, size);
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  const random = seededRandom(3307);
  const noise = makeNoise(random);
  pen.fillStyle = "#000";
  pen.fillRect(0, 0, size, size);
  pen.scale(size / PATH_MAP.size, size / PATH_MAP.size);
  pen.translate(-PATH_MAP.left, -PATH_MAP.far);
  pen.lineCap = "round";
  pen.lineJoin = "round";
  // Additive, so that the parts don't wipe each other out.
  const passes = [[1.4, "rgb(0,0,150)"], [0.5, "rgb(0,255,60)"], [0, "rgb(255,0,0)"]];
  for (const [more, colour] of passes) {
    pen.strokeStyle = colour;
    pen.fillStyle = colour;
    for (const path of PATHS) {
      pen.lineWidth = path.wide + more * 2 - 0.5;
      pen.beginPath();
      for (const point of path.line) {
        pen.lineTo(point[0], point[1]);
      }
      pen.stroke();
    }
    // The floor at the foot of the stairs.
    pen.beginPath();
    pen.arc(-29.4, -58.6, 4.6 + more, 0, Math.PI * 2);
    pen.fill();
  }
  // The mound is green.
  pen.fillStyle = "rgb(0,0,40)";
  pen.beginPath();
  pen.arc(MOUND.x, MOUND.z, MOUND.radius - 2.6, 0, Math.PI * 2);
  pen.arc(DRUM.x, DRUM.z, 0.1, 0, Math.PI * 2);
  pen.fill();
  await breathe();
  // Grass and earth have grown over parts of it.
  const image = pen.getImageData(0, 0, size, size);
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const place = (row * size + column) * 4;
      const patch = heapedNoise(noise, column / size, row / size, 21, 21) * 0.7 + noise(column / size, row / size, 130, 130) * 0.3;
      const kept = Math.max(0, Math.min(1, (0.72 - patch) * 7));
      image.data[place] *= kept;
      image.data[place + 1] *= Math.min(1, kept * 1.2);
      image.data[place + 2] = Math.min(255, image.data[place + 2] + 190 * Math.max(0, patch - 0.56) * 3);
    }
  }
  pen.putImageData(image, 0, 0);
  await breathe();
  const texture = wrap(THREE, canvas, false, false);
  texture.flipY = false;
  return texture;
}

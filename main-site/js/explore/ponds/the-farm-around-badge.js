// The badge on the great blue banner of the barn at the Farm: a disc cut in three
// with the signs of the Titan, the Hunter and the Warlock, two thin rings, the motto
// and a laurel on both sides. The three signs are traced from Bungie's own pictures.

import { countFor } from "../../fishing/scene-parts.js";

const WHITE = "rgb(236, 238, 244)";

// The disc's radius, as a share of the picture. All other measures are in radii.
const DISC = 0.3;

const MOTTO = "post proelia praemia";

// The signs, each as shapes of [across, down] on a picture of 80 by 80 points.
const TITAN = [
  [[23, 29], [39.6, 19.1], [56.2, 29], [39.6, 38.9]],
  [[57.9, 30.6], [57.9, 49.4], [42, 40]],
  [[21.3, 30.6], [37.2, 40], [21.3, 49.4]],
  [[23, 51], [39.6, 41.1], [56.2, 51], [39.6, 60.9]],
];
const HUNTER = [
  [[32.1, 20.5], [40, 20.5], [31.5, 34], [23.6, 34]],
  [[47.9, 20.5], [40, 20.5], [48.5, 34], [56.4, 34]],
  [[32.1, 33], [40, 33], [31.5, 46.7], [23.6, 46.7]],
  [[47.9, 33], [40, 33], [48.5, 46.7], [56.4, 46.7]],
  [[32.1, 45.8], [40, 45.8], [31.7, 59.2], [23.8, 59.2]],
  [[47.9, 45.8], [40, 45.8], [48.3, 59.2], [56.2, 59.2]],
];
const WARLOCK = [
  [[27.5, 21.5], [33.1, 30.8], [17.8, 55], [5.8, 55]],
  [[33.6, 31.7], [39.3, 40.6], [30.4, 55], [18.8, 55]],
  [[40, 21.4], [46, 30.7], [40, 39.6], [34, 30.7]],
  [[40, 41.5], [48.4, 55], [31.6, 55]],
  [[46.4, 31.7], [61.2, 55], [49.6, 55], [40.7, 40.6]],
  [[52.5, 21.5], [74.2, 55], [62.2, 55], [46.9, 30.8]],
];

// Cuts one sign out of the disc. `middle` is where the middle of the 80 points comes
// to stand and `tall` how high they all are, both in radii.
function cutSign(pen, shapes, middle, tall) {
  for (const shape of shapes) {
    pen.beginPath();
    for (const [across, down] of shape) {
      pen.lineTo(middle[0] + (across / 80 - 0.5) * tall, middle[1] + (down / 80 - 0.5) * tall);
    }
    pen.closePath();
    pen.fill();
  }
}

// The disc with its three cuts, which widen where they meet, and the signs.
function drawDisc(pen) {
  pen.beginPath();
  pen.arc(0, 0, 1, 0, Math.PI * 2);
  pen.fill();
  // What is drawn now takes the white away, so that the cloth shows.
  pen.globalCompositeOperation = "destination-out";
  pen.lineWidth = 0.04;
  pen.beginPath();
  for (let cut = 0; cut < 3; cut += 1) {
    const angle = Math.PI / 6 + (cut / 3) * Math.PI * 2;
    pen.moveTo(0, 0);
    pen.lineTo(Math.cos(angle) * 1.02, Math.sin(angle) * 1.02);
  }
  pen.stroke();
  pen.beginPath();
  for (let cut = 0; cut <= 3; cut += 1) {
    const angle = Math.PI / 6 + (cut / 3) * Math.PI * 2;
    pen.quadraticCurveTo(Math.cos(angle - Math.PI / 3) * 0.03, Math.sin(angle - Math.PI / 3) * 0.03, Math.cos(angle) * 0.13, Math.sin(angle) * 0.13);
  }
  pen.fill();
  cutSign(pen, TITAN, [-0.46, -0.24], 0.98);
  cutSign(pen, HUNTER, [0.46, -0.26], 1.04);
  cutSign(pen, WARLOCK, [0, 0.54], 0.88);
  pen.globalCompositeOperation = "source-over";
}

// One leaf from [across, down] to its point, the way `angle` goes.
function drawLeaf(pen, across, down, angle, long, wide) {
  pen.save();
  pen.translate(across, down);
  pen.rotate(angle);
  pen.beginPath();
  pen.moveTo(0, 0);
  pen.quadraticCurveTo(long * 0.36, -wide, long, 0);
  pen.quadraticCurveTo(long * 0.36, wide, 0, 0);
  pen.fill();
  pen.restore();
}

// The laurel: a stem up each side with leaves in pairs. The last ones, by the motto,
// are long and narrow.
function drawLaurel(pen) {
  const pairs = 18;
  const reach = 1.43;
  for (const side of [-1, 1]) {
    pen.lineWidth = 0.022;
    pen.beginPath();
    pen.arc(0, 0, reach, Math.PI / 2 - side * 0.1, Math.PI / 2 - side * 2.6, side > 0);
    pen.stroke();
    for (let pair = 0; pair < pairs; pair += 1) {
      const angle = Math.PI / 2 - side * (0.16 + (pair / (pairs - 1)) * 2.36);
      const growth = angle - side * (Math.PI / 2);
      const long = 0.31 - 0.003 * pair;
      for (const lean of [-1, 1]) {
        drawLeaf(pen, Math.cos(angle) * reach, Math.sin(angle) * reach, growth + lean * 0.68, long, 0.115);
      }
    }
    for (const [turn, lean, long] of [[2.56, 0.1, 0.42], [2.62, -0.16, 0.4]]) {
      const angle = Math.PI / 2 - side * turn;
      drawLeaf(pen, Math.cos(angle) * reach, Math.sin(angle) * reach, angle - side * (Math.PI / 2 + lean), long, 0.09);
    }
  }
}

// The motto along the top, letter by letter round the rings.
function drawMotto(pen) {
  pen.textAlign = "center";
  const step = 0.041;
  for (let place = 0; place < MOTTO.length; place += 1) {
    pen.save();
    pen.rotate((place - (MOTTO.length - 1) / 2) * step);
    pen.translate(0, -1.27);
    // Letters are drawn large and made small, as some browsers have a least size.
    pen.scale(0.002, 0.002);
    pen.font = "italic 700 46px Georgia, serif";
    pen.fillText(MOTTO[place], 0, 0);
    pen.restore();
  }
}

// The whole badge as a picture with nothing behind it.
export function paintBadge(THREE, quality) {
  const size = countFor(quality, 1024, 1024, 512);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  pen.translate(size / 2, size / 2);
  pen.scale(size * DISC, size * DISC);
  pen.fillStyle = WHITE;
  pen.strokeStyle = WHITE;
  drawDisc(pen);
  pen.lineWidth = 0.024;
  for (const ring of [1.1, 1.19]) {
    pen.beginPath();
    pen.arc(0, 0, ring, 0, Math.PI * 2);
    pen.stroke();
  }
  drawLaurel(pen);
  drawMotto(pen);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = countFor(quality, 8, 4, 2);
  return texture;
}

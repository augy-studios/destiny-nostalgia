// Explore: the two pictures that the ground of the Farm is painted with close by, both
// seen from straight above and tiling: turf, thousands of short blades lying every way
// over each other, and clover, a carpet of small leaves in threes. The land's material
// (the-farm-around-land.js) lays them over the pond's own grass.

import { countFor } from "../../fishing/scene-parts.js";

// A colour between two, as light as `light` says.
function inkBetween(dark, pale, share, light) {
  const parts = [];
  for (let channel = 0; channel < 3; channel += 1) {
    parts.push(Math.min(255, Math.round((dark[channel] + (pale[channel] - dark[channel]) * share) * light)));
  }
  return "rgb(" + parts.join(", ") + ")";
}

// Draws a shape at (x, y), and again on the other side where it crosses an edge, so that
// the picture tiles. `reach` is how far the shape goes from its place.
function drawTiled(pen, size, x, y, reach, draw) {
  for (const across of [-size, 0, size]) {
    for (const down of [-size, 0, size]) {
      const isSeen = x + across > -reach && x + across < size + reach && y + down > -reach && y + down < size + reach;
      if (isSeen) {
        draw(x + across, y + down);
      }
    }
  }
}

// Blades of grass, dark ones at the bottom, with dry ones and fallen yellow leaves.
function drawTurf(pen, size, random) {
  pen.fillStyle = "rgb(58, 66, 32)";
  pen.fillRect(0, 0, size, size);
  pen.lineCap = "round";
  const blades = 5200;
  for (let blade = 0; blade < blades; blade += 1) {
    const depth = blade / blades;
    const x = random() * size;
    const y = random() * size;
    const turn = random() * 6.283;
    const long = size * (0.018 + random() * 0.04);
    const bend = (random() - 0.5) * long * 0.7;
    let ink = inkBetween([66, 78, 36], [134, 150, 70], depth * 0.75 + random() * 0.25, 0.82 + random() * 0.3);
    if (random() < 0.17) {
      ink = inkBetween([112, 104, 62], [190, 180, 116], depth, 0.86 + random() * 0.2);
    }
    const thick = size * (0.0022 + random() * 0.0026);
    drawTiled(pen, size, x, y, long * 1.5, function drawBlade(footX, footY) {
      pen.strokeStyle = ink;
      pen.lineWidth = thick;
      pen.beginPath();
      pen.moveTo(footX, footY);
      pen.quadraticCurveTo(footX + Math.cos(turn) * long * 0.5 - Math.sin(turn) * bend, footY + Math.sin(turn) * long * 0.5 + Math.cos(turn) * bend, footX + Math.cos(turn) * long, footY + Math.sin(turn) * long);
      pen.stroke();
    });
  }
  for (let leaf = 0; leaf < 34; leaf += 1) {
    const x = random() * size;
    const y = random() * size;
    const turn = random() * 3.14;
    const ink = inkBetween([150, 122, 50], [214, 190, 84], random(), 1);
    drawTiled(pen, size, x, y, size * 0.01, function drawLeaf(middleX, middleY) {
      pen.fillStyle = ink;
      pen.beginPath();
      pen.ellipse(middleX, middleY, size * 0.0085, size * 0.0048, turn, 0, 6.283);
      pen.fill();
    });
  }
}

// Clover from above: round leaves in threes with a pale mark, dark gaps between them.
function drawClover(pen, size, random) {
  pen.fillStyle = "rgb(40, 52, 24)";
  pen.fillRect(0, 0, size, size);
  const plants = 1500;
  for (let plant = 0; plant < plants; plant += 1) {
    const depth = plant / plants;
    const x = random() * size;
    const y = random() * size;
    const turn = random() * 6.283;
    const large = size * (0.0085 + random() * 0.0075);
    const ink = inkBetween([66, 78, 36], [156, 168, 82], depth * 0.8 + random() * 0.2, 0.86 + random() * 0.24);
    const mark = inkBetween([80, 100, 48], [176, 194, 112], depth, 1);
    drawTiled(pen, size, x, y, large * 2.2, function drawPlant(stemX, stemY) {
      for (let part = 0; part < 3; part += 1) {
        const heading = turn + part * 2.094;
        const middleX = stemX + Math.cos(heading) * large;
        const middleY = stemY + Math.sin(heading) * large;
        pen.fillStyle = ink;
        pen.beginPath();
        pen.ellipse(middleX, middleY, large, large * 0.86, heading, 0, 6.283);
        pen.fill();
        pen.strokeStyle = mark;
        pen.lineWidth = large * 0.17;
        pen.beginPath();
        pen.moveTo(stemX, stemY);
        pen.lineTo(middleX + Math.cos(heading) * large * 0.7, middleY + Math.sin(heading) * large * 0.7);
        pen.stroke();
      }
    });
  }
}

// Paints both. Resolves to { turf, clover, dispose() }.
export async function paintTurf(THREE, quality, random, breathe) {
  const size = countFor(quality, 1024, 512, 512);
  const textures = [];
  for (const draw of [drawTurf, drawClover]) {
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    draw(canvas.getContext("2d"), size, random);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = countFor(quality, 8, 4, 2);
    textures.push(texture);
    await breathe();
  }
  return {
    turf: textures[0],
    clover: textures[1],
    dispose() {
      for (const texture of textures) {
        texture.dispose();
      }
    },
  };
}

// Fishing: the leaves, petals and hanging strands of the Pouka Pond, painted together on
// one canvas (see ponds/neomuna-pouka-pond-plants.js, which cuts them out and bends them).

import { drawLine } from "../scene-paintings.js";
import { noiseAt } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";
import { blend, dimmed, inkOf } from "./neomuna-pouka-pond-shapes.js";

// Where each kind is on the canvas, in points of 1024: [left, top, right, bottom]. Leaves
// stand on their stalks, with the tip up.
const LEAF_BOXES = {
  bronze: [0, 0, 256, 512], bronzeFrilled: [256, 0, 512, 512],
  fern: [512, 0, 640, 512], spike: [640, 0, 704, 256], petal: [704, 0, 832, 256],
  wisteria: [832, 0, 928, 512], wisteriaThin: [928, 0, 1024, 512],
  padFresh: [0, 512, 256, 768], padOld: [256, 512, 512, 768], litter: [512, 512, 1024, 768],
  threads: [640, 256, 832, 512], bark: [0, 768, 256, 1024], broad: [256, 768, 448, 1024],
};

// The place in the texture of a share `across` and `up` one kind's box.
export function leafSpot(kind, across, up) {
  const box = LEAF_BOXES[kind];
  const inset = 2;
  return [(box[0] + inset + (box[2] - box[0] - inset * 2) * across) / 1024, 1 - (box[3] - inset - (box[3] - box[1] - inset * 2) * up) / 1024];
}

// Paints a leaf point by point. halfAt(up, side) is half its width there (0 to 1) on one
// `side` (-1 or 1), and colourAt(aside, up) its colour: `aside` runs from -1 to 1.
function paintBlade(pen, box, scale, halfAt, colourAt) {
  const wide = Math.round((box[2] - box[0]) * scale);
  const tall = Math.round((box[3] - box[1]) * scale);
  const image = pen.createImageData(wide, tall);
  for (let row = 0; row < tall; row += 1) {
    const up = 1 - (row + 0.5) / tall;
    for (let column = 0; column < wide; column += 1) {
      const across = ((column + 0.5) / wide) * 2 - 1;
      const half = halfAt(up, Math.sign(across));
      const aside = across / Math.max(0.0001, half);
      const spot = (row * wide + column) * 4;
      const colour = colourAt(Math.max(-1, Math.min(1, aside)), up);
      image.data[spot] = colour[0];
      image.data[spot + 1] = colour[1];
      image.data[spot + 2] = colour[2];
      // Past its rim the colour goes on nearly clear, so no dark line shows round it.
      image.data[spot + 3] = Math.max(8, 255 * smoothStep(1.03, 0.97, Math.abs(aside)));
    }
  }
  pen.putImageData(image, Math.round(box[0] * scale), Math.round(box[1] * scale));
}

// A big bronze leaf: orange brown down its middle, green and then blue at its torn, frilled
// rim, with deep folds between its veins.
function paintBronze(pen, tile, box, scale, offset, frill) {
  function halfAt(up, side) {
    // Widest above its middle, like a spoon, and drawn out to a thin tip.
    const body = Math.pow(Math.sin(Math.PI * Math.min(1, 0.07 + 0.93 * Math.pow(up, 1.25))), 0.6) * (0.9 - 0.26 * up);
    const torn = (noiseAt(tile, up * 150 + offset, 40 + side * 30) - 0.5) * frill + (noiseAt(tile, up * 420 + offset, 90 + side * 30) - 0.5) * frill * 0.5;
    return Math.max(0.02, body + torn * smoothStep(0.05, 0.3, up));
  }
  paintBlade(pen, box, scale, halfAt, (aside, up) => {
    const beside = Math.abs(aside);
    const vein = Math.abs(((up * 8 - beside * 2.8 + 20) % 1) - 0.5) * 2;
    const mottle = noiseAt(tile, aside * 13 + offset + 60, up * 34);
    const fine = noiseAt(tile, aside * 90 + offset, up * 230);
    let colour = blend([112, 62, 40], [204, 118, 62], smoothStep(0.15, 0.8, mottle * 0.6 + up * 0.4));
    colour = blend(colour, [70, 40, 34], 0.55 * smoothStep(0.5, 0.0, up) * beside);
    colour = blend(colour, [92, 128, 92], 0.9 * smoothStep(0.24, 0.8, beside + (mottle - 0.5) * 0.7 + smoothStep(0.72, 1, up) * 0.6));
    colour = blend(colour, [78, 186, 172], smoothStep(0.7, 1.0, beside * 0.8 + (mottle - 0.4) * 0.8 + (fine - 0.5) * 0.4 + smoothStep(0.72, 1, up) * 0.6));
    let light = 0.8 + 0.1 * vein + (fine - 0.5) * 0.2 + 0.34 * smoothStep(0.62, 0.8, mottle) - 0.2 * smoothStep(0.5, 0.2, mottle);
    // The rib shines down the middle.
    light += 0.2 * smoothStep(0.07, 0.02, beside) - 0.16 * smoothStep(0.2, 0.08, beside) * smoothStep(0.04, 0.08, beside);
    return dimmed(colour, Math.max(0.2, light));
  });
}

// A curled fern leaf: a rib with fine teal feathers slanting off it.
function paintFern(pen, tile, box, scale) {
  function halfAt(up, side) {
    const teeth = Math.abs(((up * 46 + side * 0.2) % 1) - 0.5) * 0.5;
    return Math.max(0.05, (0.96 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.14 + up * 0.86)), 0.55) - teeth * 0.4) * (0.7 + 0.3 * smoothStep(0, 0.4, up)));
  }
  paintBlade(pen, box, scale, halfAt, (aside, up) => {
    const beside = Math.abs(aside);
    const feather = Math.abs(((up * 46 - beside * 3 + 9) % 1) - 0.5) * 2;
    const mottle = noiseAt(tile, aside * 20 + 30, up * 80 + 60);
    let colour = blend([40, 112, 118], [88, 188, 178], feather * 0.8 + (mottle - 0.5) * 0.6);
    colour = blend(colour, [120, 206, 140], 0.5 * smoothStep(0.6, 1, beside) * mottle);
    if (beside < 0.07) {
      colour = [140, 214, 176];
    }
    return dimmed(colour, 0.55 + 0.5 * feather);
  });
}

// A round lily pad seen from above, with a notch, veins from its middle and worn spots.
function paintPad(pen, tile, random, box, scale, isOld) {
  const middle = [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2];
  const radius = 122;
  pen.save();
  pen.setTransform(scale, 0, 0, scale, 0, 0);
  let base = [226, 232, 128];
  let rim = [176, 178, 88];
  if (isOld) {
    base = [214, 206, 124];
    rim = [150, 112, 72];
  }
  pen.beginPath();
  for (let step = 0; step <= 90; step += 1) {
    const turn = 0.12 + (step / 90) * (Math.PI * 2 - 0.24) + Math.PI / 2;
    let reach = radius * (0.95 + 0.05 * Math.sin(turn * 5 + box[0]) - 0.05 * noiseAt(tile, step * 3, box[0] + 20));
    if (isOld && noiseAt(tile, step * 9, 170) > 0.66) {
      reach *= 0.9;
    }
    pen.lineTo(middle[0] + Math.cos(turn) * reach, middle[1] + Math.sin(turn) * reach);
  }
  pen.lineTo(middle[0], middle[1]);
  pen.closePath();
  const shade = pen.createRadialGradient(middle[0], middle[1], 6, middle[0], middle[1], radius);
  shade.addColorStop(0, inkOf(dimmed(base, 1.08)));
  shade.addColorStop(0.7, inkOf(base));
  shade.addColorStop(1, inkOf(rim));
  pen.fillStyle = shade;
  pen.fill();
  pen.clip();
  for (let vein = 0; vein < 17; vein += 1) {
    const turn = (vein / 17) * Math.PI * 2 + 0.3;
    const bend = (random() - 0.5) * 0.3;
    const points = [middle, [middle[0] + Math.cos(turn) * radius * 0.5, middle[1] + Math.sin(turn) * radius * 0.5], [middle[0] + Math.cos(turn + bend) * radius, middle[1] + Math.sin(turn + bend) * radius]];
    drawLine(pen, points, 4.4, inkOf([112, 124, 50], 0.3));
    drawLine(pen, points, 1.6, inkOf([250, 246, 180], 0.5));
  }
  let blots = 26;
  if (isOld) {
    blots = 80;
  }
  for (let blot = 0; blot < blots; blot += 1) {
    const turn = random() * 6.3;
    const out = Math.sqrt(random()) * radius;
    pen.fillStyle = inkOf([120, 74, 44], 0.1 + random() * 0.3);
    pen.beginPath();
    pen.ellipse(middle[0] + Math.cos(turn) * out, middle[1] + Math.sin(turn) * out, 2 + random() * 11, 2 + random() * 6, random() * 3, 0, 6.3);
    pen.fill();
  }
  pen.restore();
}

// A hanging bunch of tiny flowers, thick at the top: magenta above, violet at its tip.
function paintWisteria(pen, random, box, scale, count, spread) {
  pen.save();
  pen.setTransform(scale, 0, 0, scale, 0, 0);
  const middle = (box[0] + box[2]) / 2;
  drawLine(pen, [[middle, box[1] + 2], [middle, box[1] + 380]], 2, "rgb(120, 60, 110)");
  for (let flower = 0; flower < count; flower += 1) {
    const low = Math.pow(random(), 0.85);
    const wide = spread * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, 0.2 + low * 0.8))) * (1 - low * 0.5);
    const across = middle + (random() + random() - 1) * wide;
    const down = box[1] + 8 + low * (box[3] - box[1] - 18);
    const colour = blend([232, 84, 190], [176, 84, 236], smoothStep(0.1, 0.75, low + (random() - 0.5) * 0.4));
    pen.fillStyle = inkOf(dimmed(colour, 0.55 + random() * 0.6));
    pen.beginPath();
    pen.ellipse(across, down, 2.2 + random() * 3.6, 2 + random() * 2.6, random() * 3, 0, 6.3);
    pen.fill();
  }
  pen.restore();
}

// Paints them all on a canvas `size` points wide and tall.
export function paintLeaves(random, tile, size) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  const scale = size / 1024;
  paintBronze(pen, tile, LEAF_BOXES.bronze, scale, 11, 0.24);
  paintBronze(pen, tile, LEAF_BOXES.bronzeFrilled, scale, 131, 0.42);
  paintFern(pen, tile, LEAF_BOXES.fern, scale);
  // Petals and spikes are pale, to be coloured as they are placed: deep at the foot, with
  // fine lines up them.
  paintBlade(pen, LEAF_BOXES.petal, scale, (up) => {
    return Math.max(0.02, Math.pow(Math.sin(Math.PI * Math.min(1, 0.16 + up * 0.84)), 0.8) * 0.9);
  }, (aside, up) => {
    const line = 0.86 + 0.14 * Math.sin(aside * 17) - 0.2 * smoothStep(0.12, 0.02, Math.abs(aside));
    return dimmed([255, 246, 250], line * (0.55 + 0.45 * smoothStep(0, 0.5, up)));
  });
  paintBlade(pen, LEAF_BOXES.spike, scale, (up) => {
    return Math.max(0.03, Math.pow(1 - up, 0.7) * 0.86 * smoothStep(-0.1, 0.16, up));
  }, (aside, up) => {
    return dimmed([255, 240, 252], 0.62 + 0.38 * up - 0.18 * Math.abs(aside));
  });
  // A broad dark leaf with pale veins, from the undergrowth.
  paintBlade(pen, LEAF_BOXES.broad, scale, (up) => {
    return Math.max(0.03, Math.pow(Math.sin(Math.PI * Math.min(1, 0.08 + up * 0.92)), 0.6) * 0.92);
  }, (aside, up) => {
    const vein = Math.abs(((up * 9 - Math.abs(aside) * 1.6 + 9) % 1) - 0.5) * 2;
    return dimmed([112, 178, 128], 0.5 + 0.4 * vein + 0.4 * smoothStep(0.08, 0.02, Math.abs(aside)));
  });
  paintPad(pen, tile, random, LEAF_BOXES.padFresh, scale, false);
  paintPad(pen, tile, random, LEAF_BOXES.padOld, scale, true);
  paintWisteria(pen, random, LEAF_BOXES.wisteria, scale, 620, 44);
  paintWisteria(pen, random, LEAF_BOXES.wisteriaThin, scale, 300, 26);
  pen.save();
  pen.setTransform(scale, 0, 0, scale, 0, 0);
  // Bare hanging threads.
  for (let thread = 0; thread < 15; thread += 1) {
    const across = 650 + random() * 172;
    const long = 90 + random() * 160;
    const sway = (random() - 0.5) * 24;
    const points = [];
    for (let step = 0; step <= 8; step += 1) {
      points.push([across + sway * Math.sin((step / 8) * 2.6), 258 + (step / 8) * long]);
    }
    drawLine(pen, points, 1.5 + random() * 1.4, inkOf(blend([240, 110, 200], [176, 150, 120], random()), 0.95));
  }
  // Rotting dark leaves that float along the edges.
  for (let leaf = 0; leaf < 380; leaf += 1) {
    const across = 768 + (random() + random() - 1) * 236;
    const down = 640 + (random() + random() - 1) * 112;
    const colour = blend([88, 68, 46], [146, 128, 70], random() * random());
    pen.fillStyle = inkOf(dimmed(colour, 0.5 + random() * 0.6));
    pen.beginPath();
    pen.ellipse(across, down, 5 + random() * 15, 3 + random() * 8, random() * 3.1, 0, 6.3);
    pen.fill();
  }
  // Bark: twisted ropes of pale wood with dark cracks.
  pen.fillStyle = "rgb(196, 172, 148)";
  pen.fillRect(0, 768, 256, 256);
  for (let crack = 0; crack < 150; crack += 1) {
    const across = random() * 256;
    const down = 768 + random() * 236;
    const long = 20 + random() * 90;
    const dark = random() < 0.6;
    let ink = "rgba(255, 238, 212, 0.4)";
    if (dark) {
      ink = "rgba(74, 52, 44, " + (0.2 + random() * 0.5) + ")";
    }
    drawLine(pen, [[across, down], [Math.min(254, across + long * 0.2), Math.min(1022, down + long * 0.5)], [Math.min(254, across + long * 0.32), Math.min(1022, down + long)]], 1 + random() * 3, ink);
  }
  // What is clear takes the colour of its neighbours, so no dark line shows round a leaf.
  pen.globalCompositeOperation = "destination-over";
  for (const veil of [["padFresh", "190, 190, 100"], ["padOld", "170, 150, 90"], ["wisteria", "190, 80, 200"], ["wisteriaThin", "190, 80, 200"], ["litter", "84, 66, 44"], ["threads", "200, 130, 140"]]) {
    const box = LEAF_BOXES[veil[0]];
    pen.fillStyle = "rgba(" + veil[1] + ", 0.06)";
    pen.fillRect(box[0], box[1], box[2] - box[0], box[3] - box[1]);
  }
  pen.restore();
  return canvas;
}

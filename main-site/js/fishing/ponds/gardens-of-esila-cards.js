// Fishing: pictures of what grows and lies near you in the Gardens of Esila (see
// ponds/gardens-of-esila-shore.js): ferns, grass, flowers, paving, white stone and vines.
// Colours are as they should look on the screen (scene-paintings.js).

import { blend, inkOf } from "../scene-cave.js";
import { drawLine } from "../scene-paintings.js";
import { noiseAt } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";
import { addGrassTuft, addLeaf, addStrand, shadeAt, shadesOf } from "./gardens-of-esila-plants.js";

// Which picture on the sheet of plants is which.
export const PLANTS = { fern: 0, grass: 1, leaves: 2, purple: 3, pink: 4, blossom: 5, reeds: 6, sward: 7 };
export const PLANT_KINDS = 8;

const FERN = { shade: [52, 44, 18], light: [196, 148, 70] };
const GRASS = { shade: [58, 44, 16], light: [214, 160, 74] };

// An empty canvas so many pixels wide and high.
function makeCanvas(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

// One frond of a fern: a bent rib with narrow leaves down both sides, in a square 100 wide.
function addFrond(pen, random, from, lean, tall, inks) {
  const steps = 26;
  let before = from;
  const tone = 0.7 + random() * 0.4;
  for (let step = 1; step <= steps; step += 1) {
    const share = step / steps;
    const here = [from[0] + lean * Math.pow(share, 1.4), from[1] - tall * (share - 0.5 * share * share * share * Math.min(1, Math.abs(lean) / 26))];
    drawLine(pen, [before, here], 0.7 * (1.2 - share), shadeAt(inks, 0.3 * tone));
    const long = 11 * Math.sin(Math.min(1, share * 1.12 + 0.1) * Math.PI) * (0.85 + random() * 0.3);
    const way = Math.atan2(here[1] - before[1], here[0] - before[0]);
    if (step > 3) {
      for (const side of [-1, 1]) {
        const turn = way + side * (1.02 + random() * 0.16);
        const lit = (0.42 + 0.3 * share + side * Math.sign(lean) * -0.12 + (random() - 0.5) * 0.3) * tone;
        const middle = [here[0] + Math.cos(turn) * long * 0.5, here[1] + Math.sin(turn) * long * 0.5];
        drawLine(pen, [here, middle], 1.5, shadeAt(inks, lit));
        drawLine(pen, [middle, [here[0] + Math.cos(turn) * long, here[1] + Math.sin(turn) * long + 0.7]], 0.8, shadeAt(inks, lit + 0.12));
      }
    }
    before = here;
  }
}

// The fern's square.
function paintFern(pen, random) {
  const inks = shadesOf(FERN.shade, FERN.light, 1);
  for (let frond = 0; frond < 13; frond += 1) {
    // Those at the sides lean out furthest; none stands straight up.
    let side = (frond / 12) * 2 - 1;
    if (Math.abs(side) < 0.4) {
      side = Math.sign(side + 0.01) * (0.4 + random() * 0.3);
    }
    addFrond(pen, random, [50 + side * 5, 99], side * 38 + (random() - 0.5) * 12, 80 - Math.abs(side) * 34 + (random() - 0.5) * 18, inks);
  }
}

// Low round leaves, green gone gold, with a few turned red.
function paintGroundLeaves(pen, random) {
  const green = shadesOf([48, 38, 14], [188, 146, 62], 1);
  const red = shadesOf([90, 34, 18], [212, 106, 46], 1);
  for (let leaf = 0; leaf < 420; leaf += 1) {
    const side = random() * 2 - 1;
    const high = random() * (1 - side * side) * 52;
    const across = 50 + side * 44;
    let inks = green;
    if (random() < 0.17) {
      inks = red;
    }
    pen.fillStyle = shadeAt(inks, 0.14 + (high / 52) * 0.5 + random() * 0.4);
    pen.beginPath();
    pen.ellipse(across, 97 - high, 1.6 + random() * 2.6, 1 + random() * 1.6, random() * 3, 0, Math.PI * 2);
    pen.fill();
  }
}

// Purple flower spikes over dark leaves.
function paintPurple(pen, random) {
  const inks = shadesOf([42, 34, 16], [150, 124, 54], 1);
  for (let blade = 0; blade < 60; blade += 1) {
    const side = random() * 2 - 1;
    drawLine(pen, [[50 + side * 18, 99], [50 + side * 30, 78 - random() * 14], [50 + side * 44, 74 + random() * 16]], 1.5, shadeAt(inks, random()));
  }
  for (let spike = 0; spike < 7; spike += 1) {
    const across = 14 + spike * 11 + (random() - 0.5) * 6;
    const top = 8 + random() * 30;
    const foot = 50 + (across - 50) * 0.5;
    drawLine(pen, [[foot, 98], [across, 60], [across, top]], 0.9, "rgb(74, 54, 38)");
    for (let bud = 0; bud < 26; bud += 1) {
      const share = bud / 26;
      const colour = blend([96, 34, 122], [214, 122, 226], random());
      pen.fillStyle = inkOf(colour, 1);
      pen.beginPath();
      pen.ellipse(across + (random() - 0.5) * 6 * (0.5 + share), top + share * 28, 1.2 + random(), 0.9 + random() * 0.7, random() * 3, 0, Math.PI * 2);
      pen.fill();
    }
  }
}

// Tall thin stalks, each with a pink star of a flower.
function paintPink(pen, random) {
  for (let stalk = 0; stalk < 12; stalk += 1) {
    const top = [14 + stalk * 6.6 + random() * 6, 7 + random() * 34];
    drawLine(pen, [[44 + stalk, 99], [42 + stalk * 1.6 + (random() - 0.5) * 8, 60], top], 0.9, inkOf(blend([150, 74, 84], [236, 140, 156], random()), 1));
    for (let petal = 0; petal < 6; petal += 1) {
      const turn = (petal / 6) * Math.PI * 2 + stalk;
      pen.fillStyle = inkOf(blend([238, 126, 156], [255, 206, 212], random()), 1);
      pen.beginPath();
      pen.ellipse(top[0] + Math.cos(turn) * 2.5, top[1] + Math.sin(turn) * 2.1, 2.3, 1.05, turn, 0, Math.PI * 2);
      pen.fill();
    }
    pen.fillStyle = "rgb(255, 234, 200)";
    pen.fillRect(top[0] - 0.7, top[1] - 0.7, 1.4, 1.4);
  }
}

// A round bush of red-pink blossom, for the urns.
function paintBlossom(pen, random) {
  const inks = shadesOf([44, 36, 18], [172, 140, 62], 1);
  const pinks = shadesOf([110, 34, 48], [246, 138, 140], 1);
  for (let leaf = 0; leaf < 900; leaf += 1) {
    const side = random() * 2 - 1;
    const high = random() * Math.sqrt(1 - side * side) * 64;
    let kind = inks;
    if (random() < 0.42 && high > 14) {
      kind = pinks;
    }
    addLeaf(pen, random, 50 + side * 45, 98 - high, 2 + random() * 1.6, shadeAt(kind, 0.1 + (high / 64) * 0.5 + random() * 0.44));
  }
}

// Tall, thin blades that lean apart, a few of them bent over.
function paintReeds(pen, random) {
  const inks = shadesOf(GRASS.shade, GRASS.light, 1);
  for (let blade = 0; blade < 44; blade += 1) {
    const side = random() * 2 - 1;
    const foot = 50 + side * 13;
    const top = [50 + side * 38 + (random() - 0.5) * 16, 8 + random() * 54];
    const bend = [foot + (top[0] - foot) * 0.28, 99 - (99 - top[1]) * 0.66];
    const lit = random();
    drawLine(pen, [[foot, 99], bend], 1.3, shadeAt(inks, lit * 0.5));
    drawLine(pen, [bend, top, [top[0] + side * 9, top[1] + 4 + random() * 12]], 0.8, shadeAt(inks, 0.25 + lit * 0.75));
  }
}

// Short, thick grass with small leaves in it, wider than it is tall.
function paintSward(pen, random) {
  const inks = shadesOf([50, 38, 14], [196, 152, 68], 1);
  for (let blade = 0; blade < 260; blade += 1) {
    const side = random() * 2 - 1;
    const foot = 50 + side * 44;
    const long = (14 + random() * 34) * (1.05 - side * side * 0.7);
    const lit = random();
    drawLine(pen, [[foot, 99], [foot + (random() - 0.5) * 12, 99 - long * 0.7], [foot + (random() - 0.5) * 26, 99 - long]], 0.9, shadeAt(inks, 0.12 + lit * 0.7 + long * 0.004));
  }
  for (let leaf = 0; leaf < 80; leaf += 1) {
    addLeaf(pen, random, 8 + random() * 84, 72 + random() * 26, 2 + random() * 2, shadeAt(inks, random() * 0.8));
  }
}

// The sheet of plants: PLANT_KINDS squares side by side, each `size` canvas points wide.
export function paintPlants(random, size) {
  const canvas = makeCanvas(size * PLANT_KINDS, size);
  const pen = canvas.getContext("2d");
  pen.lineCap = "round";
  pen.lineJoin = "round";
  const painters = [paintFern, (grassPen, grassRandom) => {
    addGrassTuft(grassPen, grassRandom, 50, 99, 70, GRASS, 74, 0.55);
  }, paintGroundLeaves, paintPurple, paintPink, paintBlossom, paintReeds, paintSward];
  for (let kind = 0; kind < PLANT_KINDS; kind += 1) {
    pen.setTransform(size / 100, 0, 0, size / 100, size * kind, 0);
    pen.save();
    pen.beginPath();
    pen.rect(1, 0, 98, 100);
    pen.clip();
    painters[kind](pen, random);
    pen.restore();
  }
  return canvas;
}

// Fills a canvas point by point: colourAt(across, down) takes shares from 0 to 1.
function fillCanvas(canvas, colourAt) {
  const pen = canvas.getContext("2d");
  const image = pen.createImageData(canvas.width, canvas.height);
  for (let row = 0; row < canvas.height; row += 1) {
    for (let column = 0; column < canvas.width; column += 1) {
      const colour = colourAt(column / canvas.width, row / canvas.height);
      const spot = (row * canvas.width + column) * 4;
      image.data[spot] = colour[0];
      image.data[spot + 1] = colour[1];
      image.data[spot + 2] = colour[2];
      image.data[spot + 3] = 255;
    }
  }
  pen.putImageData(image, 0, 0);
  return pen;
}

// How many rows of slabs the paving's picture holds.
export const PAVING_ROWS = 5;

// How much moss there is at a place in the paving's picture (shares of its width and height).
export function mossAt(tile, across, down) {
  return noiseAt(tile, across * 256 * 2 + 200, down * 256 * 2 + 150) + 0.3 * (noiseAt(tile, across * 256 * 8, down * 256 * 8 + 60) - 0.5);
}

// Rows of pale paving that tile: slabs of uneven length, worn, stained, chipped at their
// corners, with moss and gold grass in the joints.
export function paintPaving(random, tile, size) {
  const canvas = makeCanvas(size, size);
  const rows = PAVING_ROWS;
  const joints = [];
  const tones = [];
  for (let row = 0; row < rows; row += 1) {
    const places = [];
    let across = random() * 0.2;
    while (across < 1) {
      places.push(across);
      across += 0.22 + random() * 0.2;
    }
    joints.push(places);
    tones.push(places.map(() => {
      return random();
    }));
  }
  const pen = fillCanvas(canvas, (across, down) => {
    const bend = (noiseAt(tile, across * 256 * 5, down * 256 * 5) - 0.5) * 0.007;
    const place = (down + bend + 1) % 1 * rows;
    const row = Math.floor(place);
    const start = (across + bend + 1) % 1;
    const places = joints[row];
    let slab = places.length - 1;
    let gap = 1;
    for (let index = 0; index < places.length; index += 1) {
      if (start > places[index]) {
        slab = index;
      }
      const away = Math.abs(start - places[index]);
      gap = Math.min(gap, away, 1 - away);
    }
    if (start < places[0]) {
      slab = places.length - 1;
    }
    gap = Math.min(gap, Math.min(place - row, row + 1 - place) / rows);
    const chip = noiseAt(tile, across * 256 * 3 + 40, down * 256 * 3) * 0.006;
    const joint = smoothStep(0.0036 + chip * 0.7, 0.001 + chip * 0.5, gap);
    const cloud = noiseAt(tile, across * 256, down * 256 + 70) - 0.5;
    const grain = noiseAt(tile, across * 256 * 6 + 30, down * 256 * 6) - 0.5;
    const dirt = smoothStep(0.52, 0.8, noiseAt(tile, across * 256 * 2 + 90, down * 256 * 2 + 40));
    const lit = 0.78 + 0.16 * (tones[row][slab] - 0.5) + 0.3 * cloud + 0.2 * grain - 0.12 * smoothStep(0.016, 0.004, gap);
    let colour = blend([88, 72, 78], [216, 200, 200], Math.min(1, Math.max(0, lit)));
    colour = blend(colour, [128, 104, 78], 0.55 * dirt);
    const moss = blend([48, 32, 14], [152, 112, 46], noiseAt(tile, across * 256 * 9, down * 256 * 9 + 12));
    // Moss creeps out of the joints, and lies over whole stretches here and there.
    const patch = mossAt(tile, across, down);
    const creeping = Math.max(smoothStep(0.03, 0.004, gap) * smoothStep(0.44, 0.62, patch), smoothStep(0.62, 0.7, patch));
    return blend(colour, moss, Math.max(joint * 0.94, creeping * 0.9));
  });
  // Fallen leaves, and hair cracks.
  pen.setTransform(size / 100, 0, 0, size / 100, 0, 0);
  const inks = shadesOf([92, 46, 24], [214, 152, 74], 1);
  for (let leaf = 0; leaf < 330; leaf += 1) {
    addLeaf(pen, random, 1 + random() * 98, 1 + random() * 98, 0.3 + random() * 0.6, shadeAt(inks, random()));
  }
  for (let crack = 0; crack < 16; crack += 1) {
    const from = [5 + random() * 85, 5 + random() * 85];
    const turn = random() * 6;
    const points = [from];
    for (let step = 1; step < 6; step += 1) {
      points.push([from[0] + Math.cos(turn) * step * 1.3 + (random() - 0.5), from[1] + Math.sin(turn) * step * 1.3 + (random() - 0.5)]);
    }
    drawLine(pen, points, 0.12, "rgba(70, 54, 66, 0.7)");
  }
  return canvas;
}

// Smooth white stone in light grey, three times as long as it looks here, with seams, streaks,
// and moss on its lower half. The blade shows the plain upper half.
export function paintWhiteStone(tile, size) {
  const canvas = makeCanvas(size, size);
  fillCanvas(canvas, (across, down) => {
    const cloud = noiseAt(tile, across * 256 * 5, down * 256 + 30);
    const streak = noiseAt(tile, across * 256 * 12, down * 256 + 80);
    const grain = noiseAt(tile, across * 256 * 16, down * 256 * 6 + 10);
    const seam = Math.min(Math.abs(across - 0.5), Math.min(across, 1 - across));
    // Rain has run down it in long streaks.
    const run = noiseAt(tile, across * 256 * 19 + 40, down * 120 + 10);
    let lit = 0.62 + 0.4 * (cloud - 0.5) + 0.14 * (grain - 0.5) - (0.1 + 0.2 * smoothStep(0.44, 0.56, 1 - down)) * smoothStep(0.54, 0.82, streak) - 0.14 * smoothStep(0.56, 0.7, run) * smoothStep(0.44, 0.56, 1 - down);
    lit -= 0.5 * smoothStep(0.004, 0.001, seam);
    // Bites out of the edge of the kerbs, which lies this far up the picture.
    const up = 1 - down;
    const bite = smoothStep(0.03, 0.012, Math.abs(up - 0.392)) * smoothStep(0.6, 0.7, noiseAt(tile, across * 256 * 7 + 11, 200) + 0.3 * (grain - 0.5));
    lit -= 0.42 * bite;
    const colour = blend([84, 70, 72], [255, 252, 255], Math.min(1, Math.max(0, lit)));
    // Moss on the lower half, for the kerbs and walls. Two sizes of patch together, so that no
    // stain comes back.
    const patch = 0.6 * noiseAt(tile, across * 256 * 3 + 90, down * 256 * 2 + 140) + 0.52 * noiseAt(tile, across * 256 * 8 + 33, down * 256 * 3 + 50) + 0.3 * (grain - 0.5);
    return blend(colour, [96, 74, 38], 0.8 * smoothStep(0.58, 0.7, patch) * smoothStep(0.54, 0.5, up));
  });
  // Hairline cracks up the plain half.
  const pen = canvas.getContext("2d");
  pen.setTransform(size / 100, 0, 0, size / 100, 0, 0);
  for (const crack of [[[21, 2], [23, 16], [21.5, 27], [24, 44]], [[33, 48], [31, 36], [33.5, 28]], [[74, 6], [71, 21], [73, 34]]]) {
    drawLine(pen, crack, 0.18, "rgba(70, 54, 66, 0.75)");
  }
  return canvas;
}

// The long face of the white wall on the right: stained stone with vines that trail over it
// from the planter behind. Its top is the canvas's top.
export function paintVineWall(random, tile, width) {
  const height = Math.round(width / 12);
  const canvas = makeCanvas(width, height);
  const pen = fillCanvas(canvas, (across, down) => {
    const cloud = noiseAt(tile, across * 1500, down * 130 + 30);
    const streak = noiseAt(tile, across * 5200, down * 60 + 80);
    const panel = across * 13 - Math.floor(across * 13);
    let lit = 0.72 + 0.34 * (cloud - 0.5) - 0.36 * smoothStep(0.52, 0.8, streak) * (0.4 + 0.6 * down);
    lit -= 0.4 * smoothStep(0.012, 0.004, Math.min(panel, 1 - panel));
    const colour = blend([72, 54, 74], [214, 196, 210], Math.min(1, Math.max(0, lit)));
    return blend(colour, [70, 56, 26], 0.8 * smoothStep(0.72, 1, down + (cloud - 0.5) * 0.7));
  });
  const inks = shadesOf([44, 32, 16], [196, 156, 70], 1);
  const strands = width * 0.42;
  for (let strand = 0; strand < strands; strand += 1) {
    const across = random() * width;
    const bunch = smoothStep(0.36, 0.72, noiseAt(tile, (across / width) * 900, 60));
    const long = height * (0.08 + bunch * (0.2 + random() * 0.75));
    const lit = 0.2 + random() * 0.44;
    addStrand(pen, random, across, -2, long, height * 0.034, inks, (share) => {
      return lit + 0.14 * share;
    });
  }
  return canvas;
}

// The shadows of the tree's branches, in two pictures side by side: on the left those on the
// water, which start at the far side and spread toward the player, and on the right the thin
// ends of them on the paving.
export function paintBranchShadows(random, size) {
  const canvas = makeCanvas(size * 2, size);
  const pen = canvas.getContext("2d");
  pen.lineCap = "round";
  // One branch and the ones it splits into. `covers` holds how wide each layer of it is, and
  // how dark; it ends when its branches are shorter than `least`.
  function growShadow(from, turn, long, wide, covers, least) {
    const middle = [from[0] + Math.cos(turn) * long * 0.5 + (random() - 0.5) * 3, from[1] + Math.sin(turn) * long * 0.5];
    const to = [from[0] + Math.cos(turn) * long, from[1] + Math.sin(turn) * long];
    for (const [share, cover] of covers) {
      pen.lineWidth = wide * share;
      pen.strokeStyle = "rgba(10, 8, 8, " + cover + ")";
      pen.beginPath();
      pen.moveTo(from[0], from[1]);
      pen.quadraticCurveTo(middle[0], middle[1], to[0], to[1]);
      pen.stroke();
    }
    if (long < least) {
      return;
    }
    const count = 2 + Math.floor(random() * 2);
    for (let branch = 0; branch < count; branch += 1) {
      growShadow(to, turn + (random() - 0.5) * 0.95, long * (0.62 + random() * 0.24), wide * 0.72, covers, least);
    }
  }
  pen.setTransform(size / 100, 0, 0, size / 100, size, 0);
  pen.save();
  pen.beginPath();
  pen.rect(0.5, 0, 99, 100);
  pen.clip();
  const thin = [[1.9, 0.07], [1.4, 0.09], [1, 0.12], [0.6, 0.12]];
  growShadow([30, -6], 1.9, 26, 1.1, thin, 9);
  growShadow([58, -6], 1.3, 30, 1.2, thin, 9);
  growShadow([82, -4], 1.75, 22, 0.9, thin, 9);
  // Scattered leaves of it.
  for (let leaf = 0; leaf < 260; leaf += 1) {
    pen.fillStyle = "rgba(10, 8, 8, " + (0.1 + random() * 0.14) + ")";
    pen.beginPath();
    const middle = [[24, 34], [66, 40], [80, 24]][leaf % 3];
    pen.ellipse(middle[0] + (random() + random() - 1) * 26, middle[1] + (random() + random() - 1) * 32, 0.5 + random() * 0.8, 0.5 + random() * 1.1, random() * 3, 0, Math.PI * 2);
    pen.fill();
  }
  pen.restore();
  pen.setTransform(size / 100, 0, 0, size / 100, 0, 0);
  pen.beginPath();
  pen.rect(0, 0, 100, 100);
  pen.clip();
  const soft = [[2.6, 0.04], [2.2, 0.05], [1.85, 0.07], [1.5, 0.09], [1.15, 0.11], [0.8, 0.13], [0.5, 0.13]];
  growShadow([62, 2], 1.9, 30, 2.6, soft, 11);
  growShadow([64, 2], 1.45, 34, 2.8, soft, 11);
  growShadow([68, 3], 1.1, 28, 2.4, soft, 11);
  growShadow([58, 6], 2.35, 26, 2, soft, 11);
  // They fade out before the sheet ends.
  pen.globalCompositeOperation = "destination-out";
  const fade = pen.createLinearGradient(0, 70, 0, 99);
  fade.addColorStop(0, "rgba(0, 0, 0, 0)");
  fade.addColorStop(1, "rgba(0, 0, 0, 1)");
  pen.fillStyle = fade;
  pen.fillRect(0, 70, 100, 30);
  pen.globalCompositeOperation = "destination-over";
  pen.fillStyle = "rgba(10, 8, 8, 0.08)";
  pen.fillRect(0, 0, 100, 100);
  return canvas;
}

// The beds of moss that have crept over the paving in curves, each an oval: its middle
// ([x, z]) and how far it reaches both ways (metres).
const MOSS_BEDS = [
  { middle: [-6.1, -2.2], reach: [4.7, 2.5] },
  { middle: [6.8, -2.0], reach: [5.1, 2.4] },
  { middle: [0.3, -1.1], reach: [4.2, 1.75] },
];

// How far inside a bed of moss a place on the paving is: under 0 outside, 1 well within, with
// tattered edges.
export function bedAt(tile, x, z) {
  let inside = -9;
  for (const bed of MOSS_BEDS) {
    const away = Math.hypot((x - bed.middle[0]) / bed.reach[0], (z - bed.middle[1]) / bed.reach[1]);
    inside = Math.max(inside, (1 - away) * Math.min(bed.reach[0], bed.reach[1]));
  }
  return inside + (noiseAt(tile, x * 24 + 60, z * 24 + 20) - 0.5) * 0.7 + (noiseAt(tile, x * 110, z * 110 + 90) - 0.5) * 0.34;
}

// The moss that lies over the paving, laid once over all of it: `area` holds its `left`,
// `right`, `far` and `near` ends (metres). Clear where there is none.
export function paintMossMat(random, tile, area, width) {
  const height = Math.round((width * (area.near - area.far)) / (area.right - area.left));
  const canvas = makeCanvas(width, height);
  const pen = canvas.getContext("2d");
  const image = pen.createImageData(width, height);
  const share = (area.right - area.left) / width;
  for (let row = 0; row < height; row += 1) {
    const z = area.far + (row + 0.5) * share;
    for (let column = 0; column < width; column += 1) {
      const x = area.left + (column + 0.5) * share;
      const inside = bedAt(tile, x, z);
      if (inside < -0.3) {
        continue;
      }
      const clump = noiseAt(tile, x * 55 + 40, z * 66);
      const fine = noiseAt(tile, x * 240, z * 260 + 30);
      const broad = noiseAt(tile, x * 17 + 120, z * 21 + 60);
      const lit = 0.22 + 0.8 * (clump - 0.3) + 0.8 * (fine - 0.3) + 1.3 * (broad - 0.5);
      const colour = blend([40, 26, 13], [180, 140, 58], Math.min(1, Math.max(0, lit)));
      const spot = (row * width + column) * 4;
      image.data[spot] = colour[0];
      image.data[spot + 1] = colour[1];
      image.data[spot + 2] = colour[2];
      // Thin at its edge, so that the stone shows between its tufts.
      image.data[spot + 3] = 250 * smoothStep(-0.12, 0.16, inside + (fine - 0.5) * 0.5);
    }
  }
  pen.putImageData(image, 0, 0);
  // Drawn twice as large, so that the leaves on it are crisp.
  const large = makeCanvas(width * 2, height * 2);
  const largePen = large.getContext("2d");
  largePen.imageSmoothingEnabled = true;
  largePen.scale(2, 2);
  largePen.drawImage(canvas, 0, 0);
  // Small leaves and blades on it, more toward the edges.
  const inks = shadesOf([52, 34, 14], [208, 168, 76], 1);
  const rusts = shadesOf([86, 40, 20], [190, 112, 56], 1);
  const leaves = width * 17;
  for (let leaf = 0; leaf < leaves; leaf += 1) {
    const column = random() * width;
    const row = random() * height;
    const inside = bedAt(tile, area.left + column * share, area.far + row * share);
    if (inside < -0.14 || (inside > 0.7 && random() < 0.5)) {
      continue;
    }
    let kind = inks;
    if (random() < 0.12) {
      kind = rusts;
    }
    addLeaf(largePen, random, column, row, (0.012 + random() * random() * 0.04) / share, shadeAt(kind, 0.06 + random() * 0.7));
  }
  return large;
}

// Fishing: the blossom trees of the Boundless Horizon (see
// ponds/boundless-horizon.js), painted with a pen in the places of the drawing in
// boundless-horizon-parts.js: dark red twisted limbs, fine twigs, and sprays of
// near-white petals that show the twigs between them.

import { drawLine } from "../scene-paintings.js";
import { curveThrough } from "../scene-rock-paint.js";

// A colour of the pen, `tone` times as bright.
function toned(colour, tone) {
  return "rgb(" + Math.round(colour[0] * tone) + ", " + Math.round(colour[1] * tone) + ", " + Math.round(colour[2] * tone) + ")";
}

// One crooked twig from a place, along a turn, with a fork or two.
function paintTwig(pen, random, across, down, turn, long, light) {
  let way = turn;
  const points = [[across, down]];
  for (let step = 0; step < 4; step += 1) {
    way += (random() - 0.5) * 0.9;
    across += (Math.cos(way) * long) / 4;
    down += (Math.sin(way) * long) / 4;
    points.push([across, down]);
    if (random() < 0.4) {
      const fork = way + (random() - 0.5) * 2;
      drawLine(pen, [[across, down], [across + Math.cos(fork) * long * 0.3, down + Math.sin(fork) * long * 0.3]], 0.7, toned([104, 44, 40], light));
    }
  }
  drawLine(pen, points, 0.8 + random() * 1.1, toned([112, 48, 42], light * (0.7 + random() * 0.4)));
}

// One puff of blossom, [across, down, half width, half height]: sprays of slim petals
// that point outward, bright toward the sun at the upper right and shaded below, with
// gaps where dark red twigs show.
export function paintPuff(pen, random, puff, light) {
  const [middle, level, wide, high] = puff;
  // The puff is a few uneven bunches, not one round ball.
  const bunches = [];
  const count = 4 + Math.floor(Math.sqrt(wide * high) / 5);
  for (let bunch = 0; bunch < count; bunch += 1) {
    const turn = random() * 6.3;
    const away = Math.sqrt(random()) * 0.9;
    bunches.push([middle + Math.cos(turn) * away * wide, level + Math.sin(turn) * away * high, (0.2 + random() * 0.26) * wide, (0.2 + random() * 0.24) * high]);
  }
  bunches.sort((first, second) => {
    return first[1] - second[1];
  });
  pen.lineCap = "round";
  for (const bunch of bunches) {
    paintTwig(pen, random, middle, level + high * 0.3, Math.atan2(bunch[1] - level - high * 0.3, bunch[0] - middle), Math.hypot(bunch[0] - middle, bunch[1] - level) * 1.25, light);
  }
  for (const bunch of bunches) {
    const sprays = Math.round((bunch[2] * bunch[3]) / 7.5) + 5;
    const own = 0.86 + random() * 0.2;
    for (let spray = 0; spray < sprays; spray += 1) {
      const turn = random() * 6.3;
      const away = Math.pow(random(), 0.6);
      const across = bunch[0] + Math.cos(turn) * away * bunch[2];
      const down = bunch[1] + Math.sin(turn) * away * bunch[3];
      const sunny = 0.5 * Math.cos(turn) * away - 0.8 * Math.sin(turn) * away;
      const tone = light * own * (0.6 + 0.3 * sunny + random() * 0.34);
      // Petals fan out from the end of the spray, mostly outward and up.
      const lean = Math.atan2(down - bunch[1] - bunch[3] * 0.5, across - bunch[0]) + (random() - 0.5);
      for (let petal = 0; petal < 5; petal += 1) {
        const way = lean + (petal - 2) * 0.5 + (random() - 0.5) * 0.4;
        const long = 1.5 + random() * 2.1;
        const shade = tone * (0.74 + random() * 0.4);
        // Shaded petals turn a little violet.
        pen.fillStyle = toned([198 + 26 * shade, 184 + 34 * shade, 176 + 34 * shade], shade);
        pen.beginPath();
        pen.ellipse(across + Math.cos(way) * long, down + Math.sin(way) * long, long, 0.55 + random() * 0.55, way, 0, Math.PI * 2);
        pen.fill();
      }
    }
    if (random() < 0.85) {
      paintTwig(pen, random, bunch[0], bunch[1], random() * 6.3, bunch[2] * 1.1, light);
    }
  }
}

// One limb: a dark tapering stem with strands of red bark twisting along its lit side.
function paintLimb(pen, random, limb, light) {
  const points = curveThrough(limb, 10);
  pen.lineCap = "round";
  for (let index = 0; index + 1 < points.length; index += 1) {
    drawLine(pen, [points[index], points[index + 1]], points[index][2], toned([40, 22, 18], light));
  }
  const strands = 4 + Math.round(limb[0][2] / 2.4);
  for (let strand = 0; strand < strands; strand += 1) {
    const start = random() * 6.3;
    const twist = 0.08 + random() * 0.14;
    const line = [];
    for (let index = 0; index < points.length; index += 1) {
      const point = points[index];
      const next = points[Math.min(points.length - 1, index + 1)];
      const before = points[Math.max(0, index - 1)];
      const long = Math.max(0.01, Math.hypot(next[0] - before[0], next[1] - before[1]));
      const side = Math.sin(start + index * twist) * point[2] * 0.4;
      line.push([point[0] - ((next[1] - before[1]) / long) * side, point[1] + ((next[0] - before[0]) / long) * side]);
    }
    drawLine(pen, line, Math.max(0.6, limb[Math.floor(limb.length / 2)][2] * 0.1), toned([122, 62, 50], light * (0.4 + random() * 0.65)));
  }
  // Thin twigs that leave the limb along its outer half.
  for (let twig = 0; twig < points.length / 3; twig += 1) {
    const index = Math.floor(points.length * (0.35 + random() * 0.65));
    const point = points[Math.min(points.length - 1, index)];
    paintTwig(pen, random, point[0], point[1], -random() * 3.14, 18 + random() * 40, light);
  }
}

// A blossom tree: red limbs (paths with thickness) and puffs at their ends.
export function paintTree(pen, random, limbs, puffs, light) {
  for (const limb of limbs) {
    paintLimb(pen, random, limb, light);
  }
  for (const puff of puffs) {
    paintPuff(pen, random, puff, light);
  }
}

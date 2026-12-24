// Fishing: the living things painted for Selina Morass (see ponds/selina-morass.js):
// gnarled roots and trunks with moss on their backs, ragged leaves, ropy vines and
// the broad-leaved plants that grow on everything.
//
// Roots and beams are painted point by point: each point knows how far along and how
// far round the root it is, so bark, moss and light all follow its shape. Colours are
// written as they should look on the screen (see scene-paintings.js).

import { drawLine, fillShape } from "../scene-paintings.js";
import { curveThrough, noiseAt } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";

/* ------------------------------------------------------------------ */
/* Roots, trunks and beams                                              */
/* ------------------------------------------------------------------ */

// The way to the light, seen from the front: [across, down, toward the player].
export const LIGHT_WAY = [-0.5, -0.72, 0.48];

// What a root is made of: how its bare wood and its moss look in the dark and in the
// light, how deep its bark is grooved, how mossy it is (0 to 1), how rough its outline
// is, how much it twists, how dark a shadow it throws, and whether it is flat (1) or round
// (0).
export const BARK = {
  wood: [[5, 20, 20], [62, 118, 104]],
  moss: [[6, 23, 19], [62, 114, 86]],
  grooves: 1, mossy: 0.5, rough: 0.3, twist: 0.5, shadow: 0.5, flat: 0,
};
// The same for a steel beam: nearly smooth and flat, and rusty where it is bare.
export const STEEL = {
  wood: [[8, 22, 22], [62, 98, 82]],
  moss: [[6, 25, 20], [52, 130, 88]],
  grooves: 0.3, mossy: 0.42, rough: 0.16, twist: 0, shadow: 0.5, flat: 1,
};

// Takes the colours of a picture out, to be painted on point by point.
export function openSurface(picture, scale) {
  const { canvas, pen } = picture;
  return { image: pen.getImageData(0, 0, canvas.width, canvas.height), left: picture.left, top: picture.top, scale };
}

// Puts them back into the picture.
export function closeSurface(picture, surface) {
  picture.pen.putImageData(surface.image, 0, 0);
}

// The middle line of a root through `path`, with a little wander of its own.
function wanderingLine(tile, path) {
  const points = curveThrough(path, 9);
  let along = 0;
  for (let index = 0; index < points.length; index += 1) {
    if (index > 0) {
      along += Math.hypot(points[index][0] - points[index - 1][0], points[index][1] - points[index - 1][1]);
    }
    points[index] = [points[index][0], points[index][1], Math.max(1, points[index][2]), along];
  }
  const start = path[0][0] + path[0][1] * 1.7;
  const line = [];
  for (const point of points) {
    const wander = point[2] * 0.2 * smoothStep(0, 30, point[3]);
    // Swellings and narrow places along it.
    const swell = 0.84 + 0.36 * noiseAt(tile, point[3] * 0.55 + start, 77);
    line.push([point[0] + (noiseAt(tile, point[3] * 0.5 + start, 11) - 0.5) * wander, point[1] + (noiseAt(tile, point[3] * 0.5 + start, 151) - 0.5) * wander, point[2] * swell, point[3]]);
  }
  return line;
}

// Works out, for each point of the box round a root, how far off its middle line it is (0
// on it, 1 at its edge), how far to one side of it (-1 to 1), how far along it, and which
// piece of the line is nearest. Returns null when none of it is on the surface.
function measureRoot(surface, line) {
  const { image, left, top, scale } = surface;
  const reach = 0.78;
  let from = [Infinity, Infinity];
  let to = [-Infinity, -Infinity];
  for (const point of line) {
    from = [Math.min(from[0], point[0] - point[2] * reach), Math.min(from[1], point[1] - point[2] * reach)];
    to = [Math.max(to[0], point[0] + point[2] * reach), Math.max(to[1], point[1] + point[2] * reach)];
  }
  const start = [Math.max(0, Math.floor((from[0] - left) * scale)), Math.max(0, Math.floor((from[1] - top) * scale))];
  const end = [Math.min(image.width, Math.ceil((to[0] - left) * scale)), Math.min(image.height, Math.ceil((to[1] - top) * scale))];
  const width = end[0] - start[0];
  const height = end[1] - start[1];
  if (width <= 0 || height <= 0) {
    return null;
  }
  const reaches = new Float32Array(width * height).fill(9);
  const sides = new Float32Array(width * height);
  const lengths = new Float32Array(width * height);
  const pieces = new Uint16Array(width * height);
  for (let index = 0; index + 1 < line.length; index += 1) {
    const here = line[index];
    const next = line[index + 1];
    const way = [next[0] - here[0], next[1] - here[1]];
    const square = Math.max(0.0001, way[0] * way[0] + way[1] * way[1]);
    const long = Math.sqrt(square);
    const wide = Math.max(here[2], next[2]) * reach;
    const firstRow = Math.max(0, Math.floor((Math.min(here[1], next[1]) - wide - top) * scale) - start[1]);
    const lastRow = Math.min(height - 1, Math.ceil((Math.max(here[1], next[1]) + wide - top) * scale) - start[1]);
    const firstColumn = Math.max(0, Math.floor((Math.min(here[0], next[0]) - wide - left) * scale) - start[0]);
    const lastColumn = Math.min(width - 1, Math.ceil((Math.max(here[0], next[0]) + wide - left) * scale) - start[0]);
    for (let row = firstRow; row <= lastRow; row += 1) {
      const under = top + (row + start[1]) / scale - here[1];
      for (let column = firstColumn; column <= lastColumn; column += 1) {
        const aside = left + (column + start[0]) / scale - here[0];
        const share = Math.min(1, Math.max(0, (aside * way[0] + under * way[1]) / square));
        const offAcross = aside - way[0] * share;
        const offDown = under - way[1] * share;
        const half = (here[2] + (next[2] - here[2]) * share) / 2;
        const far = Math.sqrt(offAcross * offAcross + offDown * offDown) / half;
        const spot = row * width + column;
        if (far < reaches[spot]) {
          reaches[spot] = far;
          sides[spot] = (offAcross * way[1] - offDown * way[0]) / long / half;
          lengths[spot] = here[3] + share * long;
          pieces[spot] = index;
        }
      }
    }
  }
  return { reaches, sides, lengths, pieces, start, width, height };
}

// How high the bark stands at a place on a root, about 0 to 1: long cords that split and
// join, with fine cracks between them. `round` is how far round it is and `along` how far
// along.
function barkAt(tile, round, along) {
  const bend = (noiseAt(tile, round * 0.35 + 70, along * 0.42) - 0.5) * 30;
  const cord = 1 - Math.abs(2.6 * noiseAt(tile, round * 1.9 + bend, along * 0.3 + 9) - 1.3);
  const crack = Math.abs(noiseAt(tile, round * 4.6 + bend * 1.6, along * 0.5 + 130) - 0.5);
  return cord * 0.5 + Math.min(0.5, crack * 2.6);
}

// The tiny leaves of moss at a place, as how lit they are (0 to 1): each has its light on
// the upper left and its shade on the lower right.
export function mossAt(tile, across, down) {
  const lit = noiseAt(tile, across * 3.1 + down * 0.7, down * 3.3 - across * 0.5) - noiseAt(tile, across * 3.1 + down * 0.7 + 2.6, down * 3.3 - across * 0.5 + 3);
  return Math.min(1, Math.max(0, 0.5 + lit * 3.4));
}

// Paints one root, trunk or beam along `path` ([across, down, thickness] each) on a
// surface. `light` is how brightly it is lit: a number, or a function of the place.
// `look` is what it is made of (see BARK), and may have a `haze` colour with its
// `hazeShare` for things far off.
export function addRoot(surface, tile, path, light, look) {
  const line = wanderingLine(tile, path);
  const measure = measureRoot(surface, line);
  if (measure === null) {
    return;
  }
  const { image, scale } = surface;
  const { data } = image;
  const { wood, moss, grooves, mossy, rough, twist, shadow, flat } = look;
  const { reaches, sides, lengths, pieces, start, width, height } = measure;
  let widest = 0;
  for (const point of path) {
    widest = Math.max(widest, point[2]);
  }
  const chance = path[0][0] * 0.37 + path[0][1] * 0.73;
  let hazeShare = 0;
  let haze = [0, 0, 0];
  if (look.haze !== undefined) {
    haze = look.haze;
    hazeShare = look.hazeShare;
  }
  // The way across the root, and along it, at each piece of its line.
  const ways = [];
  for (let index = 0; index + 1 < line.length; index += 1) {
    const before = line[Math.max(0, index - 1)];
    const after = line[Math.min(line.length - 1, index + 2)];
    const long = Math.max(0.001, Math.hypot(after[0] - before[0], after[1] - before[1]));
    ways.push([(after[1] - before[1]) / long, -(after[0] - before[0]) / long]);
  }
  for (let row = 0; row < height; row += 1) {
    const down = surface.top + (row + start[1]) / scale;
    for (let column = 0; column < width; column += 1) {
      const spot = row * width + column;
      let side = sides[spot];
      let far = reaches[spot];
      if (far > 1.56) {
        continue;
      }
      const target = ((row + start[1]) * image.width + column + start[0]) * 4;
      const across = surface.left + (column + start[0]) / scale;
      const along = lengths[spot];
      const thick = line[pieces[spot]][2];
      const way = ways[pieces[spot]];
      let edge = 60;
      if (side < 0) {
        edge = 190;
      }
      // Knobs and dents along both edges.
      const knob = noiseAt(tile, along * 1.1 + chance, edge) - 0.5;
      const chip = noiseAt(tile, along * 5 + chance, edge + 30) - 0.5;
      const swelling = 1 - rough * (knob + 0.5 * chip) * Math.min(1, 14 / thick + 0.5);
      side = Math.min(1, Math.max(-1, side * swelling));
      far *= swelling;
      if (far >= 1) {
        // Its shadow, on what is behind it and away from the light.
        const away = -(way[0] * LIGHT_WAY[0] + way[1] * LIGHT_WAY[1]) * Math.sign(side);
        const dark = shadow * smoothStep(1.4, 1, far) * (0.55 + 0.45 * away);
        data[target] *= 1 - dark;
        data[target + 1] *= 1 - dark;
        data[target + 2] *= 1 - dark;
      }
      const cover = Math.min(1, (1 - far) * thick * 0.5 * scale + 0.5);
      if (cover <= 0) {
        continue;
      }
      const inside = Math.min(1, far);
      // How far round the root: grooves crowd together at its edges.
      const turn = Math.asin(side);
      const round = turn * widest * 0.5 + along * twist * 0.22 + chance;
      const bump = barkAt(tile, round, along + chance);
      const step = 1.3;
      const acrossSlope = (barkAt(tile, round + step, along + chance) - bump) * grooves * 1.5;
      const lump = noiseAt(tile, along * 0.9 + chance, turn * 26 + 100) - noiseAt(tile, along * 0.9 + chance + 5, turn * 26 + 100);
      // Which way it faces there.
      const faceSide = side * (1 - flat + flat * Math.pow(Math.abs(side), 5)) - acrossSlope;
      const faceAlong = lump * 2.2;
      const faceAcross = way[0] * faceSide - way[1] * faceAlong;
      const faceDown = way[1] * faceSide + way[0] * faceAlong;
      const front = Math.sqrt(Math.max(0, 1 - inside * inside * (1 - 0.7 * flat)));
      let lit = Math.max(0, faceAcross * LIGHT_WAY[0] + faceDown * LIGHT_WAY[1] + front * LIGHT_WAY[2]);
      lit = (0.1 + 0.95 * lit) * Math.max(0.15, 1 - grooves * 0.8 + grooves * 1.4 * bump) * (0.8 + 0.4 * noiseAt(tile, across * 5.3, down * 5.1));
      let strength = light;
      if (typeof light === "function") {
        strength = light(across, down);
      }
      lit *= strength;
      // Moss lies on what faces up, in patches with leafy edges.
      const leaf = mossAt(tile, across * 1.2, down * 1.2);
      const patch = noiseAt(tile, across * 0.8 + chance, down * 0.8 + along * 0.2);
      const green = smoothStep(0.44, 0.6, mossy * 0.62 + patch * 0.62 - 0.32 * faceDown - 0.16 + 0.17 * (leaf - 0.5));
      const clump = noiseAt(tile, across * 2.3 + 8, down * 2.6 + 33) - noiseAt(tile, across * 2.3 + 11, down * 2.6 + 36.5);
      const mossLit = Math.min(1.25, lit) * Math.max(0.1, 0.4 + 1.15 * leaf + 1.7 * clump);
      const tint = 0.8 + 0.4 * noiseAt(tile, across * 0.35 + 90, down * 0.35 + chance);
      for (let part = 0; part < 3; part += 1) {
        const bare = wood[0][part] + wood[1][part] * lit;
        let mossColour = moss[0][part] + moss[1][part] * mossLit;
        if (part === 2) {
          mossColour *= tint;
        }
        let shown = bare + (mossColour - bare) * green;
        shown += (haze[part] - shown) * hazeShare;
        data[target + part] += (shown - data[target + part]) * cover;
      }
      data[target + 3] = Math.max(data[target + 3], cover * 255);
    }
  }
}

/* ------------------------------------------------------------------ */
/* Leaves                                                               */
/* ------------------------------------------------------------------ */

// "rgb(...)" for a colour, `tone` times as bright.
export function shade(colour, tone) {
  return "rgb(" + Math.round(colour[0] * tone) + ", " + Math.round(colour[1] * tone) + ", " + Math.round(colour[2] * tone) + ")";
}

// A spray of small ragged leaves round `middle`, reaching `reach` ([across, down]) each
// way: the dark ones first, then lighter ones nearer the light. `size` is how long a
// leaf is, `colour` how a lit one looks, and `depth` how much darker the dark ones are.
export function paintSpray(pen, random, middle, reach, leaves, size, colour, depth = 0.58) {
  const lean = (random() - 0.5) * 0.7;
  for (let layer = 0; layer < 4; layer += 1) {
    const tone = 1 + depth * (layer / 3 - 1 + (random() - 0.5) * 0.17);
    pen.fillStyle = shade(colour, tone);
    pen.beginPath();
    for (let leaf = 0; leaf < leaves / 4; leaf += 1) {
      const turn = random() * Math.PI * 2;
      const far = Math.sqrt(random()) * (0.72 + 0.4 * Math.abs(Math.sin(turn * 2.5 + middle[0])));
      const aside = Math.cos(turn) * far;
      const across = middle[0] + (aside - layer * 0.06) * reach[0];
      const down = middle[1] + (Math.sin(turn) * far - layer * 0.16 + 0.16 + aside * lean) * reach[1];
      const long = size * (0.5 + random() * 0.9);
      const angle = (random() - 0.5) * 2.4 + Math.PI * Math.round(random());
      const right = Math.cos(angle) * long;
      const under = Math.sin(angle) * long + long * 0.2;
      pen.moveTo(across, down);
      pen.lineTo(across + right * 0.5 - under * 0.3, down + under * 0.5 + right * 0.3);
      pen.lineTo(across + right, down + under);
      pen.lineTo(across + right * 0.45 + under * 0.26, down + under * 0.45 - right * 0.26);
    }
    pen.fill();
  }
}

// One ragged crown, `crown` holding its middle and how far it reaches ([across, down,
// half width, half height]), hung on twigs that grow from `stem` ([across, down]): sprays
// at uneven heights with holes between them, dark below and lit above.
export function paintCrown(pen, random, crown, stem, colour, light) {
  const [middle, level, wide, high] = crown;
  const sprays = [];
  const count = Math.round(5 + (wide * high) / 330);
  for (let spray = 0; spray < count; spray += 1) {
    const turn = random() * Math.PI * 2;
    const far = Math.pow(random(), 0.6);
    sprays.push([middle + Math.cos(turn) * far * wide * 0.92, level + Math.sin(turn) * far * high * 0.92, 9 + random() * 17]);
  }
  if (stem !== null) {
    for (const spray of sprays) {
      if (random() < 0.5) {
        const bend = [(stem[0] + spray[0]) / 2 + (random() - 0.5) * 16, (stem[1] + spray[1]) / 2 + random() * 12];
        drawLine(pen, [stem, bend, [spray[0], spray[1]]], 0.7 + random() * 1.3, shade(colour, 0.38 * light));
      }
    }
  }
  sprays.sort((first, second) => {
    return second[1] - first[1];
  });
  for (const spray of sprays) {
    const rise = (level + high - spray[1]) / (2 * high);
    const lit = light * (0.5 + 0.62 * rise) * (0.8 + random() * 0.4);
    paintSpray(pen, random, spray, [spray[2], spray[2] * (0.4 + random() * 0.45)], spray[2] * 4.4, 5.5, [colour[0] * lit, colour[1] * lit, colour[2] * lit]);
    // Some of it hangs down in tatters.
    if (random() < 0.24) {
      paintSpray(pen, random, [spray[0] + (random() - 0.5) * 12, spray[1] + spray[2] * 0.9], [spray[2] * 0.24, spray[2] * 0.9], spray[2] * 1.6, 4.6, [colour[0] * lit * 0.8, colour[1] * lit * 0.8, colour[2] * lit * 0.8]);
    }
  }
}

// A ropy vine hanging from `from`, `long` long and `wide` thick at its top: twisted
// strands, the ones on the left lit, with small leaves caught in them.
export function paintVine(pen, random, from, long, colour, wide) {
  const start = random() * 6;
  const pace = 5;
  const steps = Math.ceil(long / pace);
  // The middle of the vine and its thickness, `step` down it.
  function placeAt(step) {
    const share = step / steps;
    const sway = Math.sin(share * 5 + start) * 3 * share + Math.sin(share * 13 + start) * 1.4;
    return [from[0] + sway, from[1] + step * pace, wide * (1 - 0.72 * share) * (0.8 + 0.3 * Math.sin(step * 0.7 + start * 3))];
  }
  pen.lineCap = "round";
  for (let strand = 0; strand < 3; strand += 1) {
    for (let step = 0; step < steps; step += 1) {
      const here = placeAt(step);
      const next = placeAt(step + 1);
      const turn = step * 0.62 + strand * 2.1 + start;
      const side = Math.sin(turn);
      const after = Math.sin(turn + 0.62);
      const tone = 0.62 - 0.34 * side + 0.16 * Math.cos(turn);
      drawLine(pen, [[here[0] + side * here[2] * 0.34, here[1]], [next[0] + after * next[2] * 0.34, next[1]]], Math.max(0.7, here[2] * 0.42), shade(colour, tone));
    }
  }
  pen.beginPath();
  pen.fillStyle = shade(colour, 0.8);
  for (let leaf = 0; leaf < long / 7; leaf += 1) {
    const place = placeAt(random() * steps);
    const across = place[0] + (random() - 0.5) * place[2] * 1.6;
    const aside = (random() - 0.5) * 5;
    pen.moveTo(across, place[1]);
    pen.lineTo(across + aside + 1, place[1] + 2);
    pen.lineTo(across + aside, place[1] + 4 + random() * 4);
    pen.lineTo(across - 1, place[1] + 2.5);
  }
  pen.fill();
  // Its frayed end.
  const end = placeAt(steps);
  for (let thread = 0; thread < 3; thread += 1) {
    drawLine(pen, [[end[0], end[1] - 4], [end[0] + (random() - 0.5) * 4, end[1] + 4 + random() * 12]], 0.8, shade(colour, 0.6));
  }
}

/* ------------------------------------------------------------------ */
/* Plants                                                               */
/* ------------------------------------------------------------------ */

// One broad leaf like a tongue from `foot`, `long` long, leaving it toward `turn` (0 is
// up, positive to the right) and bending over: lit on one half, dark on the other, with
// a pale rib and a rusty tip.
function paintTongue(pen, random, foot, long, turn, colour, tone) {
  const steps = 9;
  const droop = turn * (0.5 + random() * 0.6) + (random() - 0.5) * 0.3;
  const wide = long * (0.1 + random() * 0.06);
  const middle = [];
  const left = [];
  const right = [];
  let across = foot[0];
  let down = foot[1];
  for (let step = 0; step <= steps; step += 1) {
    const share = step / steps;
    const heading = turn + droop * share * share;
    const half = wide * Math.pow(Math.sin(Math.PI * (0.08 + 0.92 * Math.pow(share, 0.85))), 0.8) * (0.86 + random() * 0.26);
    middle.push([across, down]);
    left.push([across - Math.cos(heading) * half, down - Math.sin(heading) * half]);
    right.push([across + Math.cos(heading) * half, down + Math.sin(heading) * half]);
    across += (Math.sin(heading) * long) / steps;
    down -= (Math.cos(heading) * long) / steps;
  }
  const tip = middle[steps];
  let lightHalf = left;
  let darkHalf = right;
  if (turn < 0) {
    lightHalf = right;
    darkHalf = left;
  }
  const rusty = [colour[0] * 1.7 + 30, colour[1] * 0.62 + 12, colour[2] * 0.5 + 8];
  for (const [half, strength] of [[darkHalf, 0.62], [lightHalf, 1.05]]) {
    const tint = pen.createLinearGradient(foot[0], foot[1], tip[0], tip[1]);
    tint.addColorStop(0, shade(colour, tone * strength * 0.5));
    tint.addColorStop(0.45, shade(colour, tone * strength));
    tint.addColorStop(0.8, shade(colour, tone * strength * 0.92));
    tint.addColorStop(1, shade(rusty, tone * strength * 0.8));
    fillShape(pen, half.concat(middle.slice().reverse()), tint);
  }
  drawLine(pen, middle, Math.max(0.6, long * 0.014), shade(colour, tone * 1.35));
  for (let rib = 2; rib < steps - 1; rib += 2) {
    drawLine(pen, [middle[rib], lightHalf[rib + 1]], 0.5, shade(colour, tone * 0.7));
  }
}

// A plant of broad leaves from one foot: `reach` long, `leaves` of them, fanned over
// `turns` ([from, to]; 0 is up, positive to the right). No two leaves are alike.
export function paintRosette(pen, random, foot, reach, leaves, turns, colour) {
  const fans = [];
  for (let leaf = 0; leaf < leaves; leaf += 1) {
    fans.push(turns[0] + ((turns[1] - turns[0]) * (leaf + 0.1 + random() * 0.8)) / leaves);
  }
  // The upright ones stand behind the ones that lean out.
  fans.sort((first, second) => {
    return Math.abs(first) - Math.abs(second);
  });
  for (const turn of fans) {
    paintTongue(pen, random, foot, reach * (0.55 + random() * 0.6), turn, colour, 0.55 + random() * 0.55);
  }
}

// A fern or grassy plant of thin curved blades from one foot, `reach` long.
export function paintBlades(pen, random, foot, reach, leaves, turns, colour) {
  for (let leaf = 0; leaf < leaves; leaf += 1) {
    const turn = turns[0] + (turns[1] - turns[0]) * random();
    const long = reach * (0.5 + random() * 0.6);
    const tip = [foot[0] + Math.sin(turn) * long, foot[1] - Math.cos(turn) * long + Math.abs(turn) * long * 0.28];
    const middle = [foot[0] + Math.sin(turn * 0.7) * long * 0.56, foot[1] - Math.cos(turn * 0.7) * long * 0.62];
    const wide = reach * (0.025 + random() * 0.035);
    const tone = 0.5 + random() * 0.7;
    pen.fillStyle = shade(colour, tone);
    pen.beginPath();
    pen.moveTo(foot[0], foot[1]);
    pen.quadraticCurveTo(middle[0] - wide, middle[1] - wide * 0.4, tip[0], tip[1]);
    pen.quadraticCurveTo(middle[0] + wide, middle[1] + wide * 0.6, foot[0], foot[1]);
    pen.fill();
  }
}

// A great ribbed leaf hanging from its stalk: `stalk` is where they meet, `tip` its
// lowest point and `half` how wide it is to each side. Its edge is scalloped, and its
// flesh is pale between dark ribs.
export function paintGreatLeaf(pen, random, stalk, tip, half, colour) {
  const long = [tip[0] - stalk[0], tip[1] - stalk[1]];
  const size = Math.hypot(long[0], long[1]);
  const over = [-long[1] / size, long[0] / size];
  // The place `share` of the way to the tip and `side` (-1 to 1) across.
  function placeOn(share, side) {
    return [stalk[0] + long[0] * share + over[0] * side * half, stalk[1] + long[1] * share + over[1] * side * half];
  }
  const outline = [];
  for (let step = 0; step <= 44; step += 1) {
    const turn = (step / 44) * Math.PI * 2;
    // Wide by the stalk, with two lobes behind it, and narrow at the tip.
    const share = 0.42 - 0.6 * Math.cos(turn) + 0.02 * Math.cos(turn * 2);
    let reach = Math.sin(turn) * (1.05 - 0.4 * share);
    // It runs out to a point, along a torn edge.
    reach *= (0.88 + 0.09 * Math.sin(step * 2.1) + random() * 0.13) * (0.12 + 0.88 * smoothStep(1.06, 0.62, share));
    outline.push(placeOn(Math.max(share, -0.16 + 0.3 * Math.max(0, 0.3 - Math.abs(reach))), reach));
  }
  pen.save();
  pen.beginPath();
  for (const place of outline) {
    pen.lineTo(place[0], place[1]);
  }
  pen.closePath();
  pen.clip();
  const from = placeOn(0.3, 1);
  const to = placeOn(0.4, -1);
  const tint = pen.createLinearGradient(from[0], from[1], to[0], to[1]);
  tint.addColorStop(0, shade(colour, 0.5));
  tint.addColorStop(0.49, shade(colour, 0.75));
  tint.addColorStop(0.52, shade(colour, 1.05));
  tint.addColorStop(1, shade(colour, 0.6));
  pen.fillStyle = tint;
  pen.fillRect(stalk[0] - size * 2, stalk[1] - size * 2, size * 4, size * 4);
  // Folds between the ribs, and blotches where it has rotted.
  for (let rib = 0; rib < 9; rib += 1) {
    const turn = -1.9 + rib * 0.475;
    const end = placeOn(0.1 + 0.95 * Math.cos(turn), Math.sin(turn) * 1.1);
    const beside = placeOn(0.1 + 0.95 * Math.cos(turn + 0.26), Math.sin(turn + 0.26) * 1.1);
    fillShape(pen, [stalk, end, beside], "rgba(130, 200, 140, " + (0.03 + random() * 0.1) + ")");
    drawLine(pen, [stalk, [(stalk[0] + end[0]) / 2 + (random() - 0.5) * 3, (stalk[1] + end[1]) / 2], end], 1.2, shade(colour, 0.36));
    drawLine(pen, [[stalk[0] - 1, stalk[1]], [end[0] - 1.6, end[1]]], 0.7, shade(colour, 1.35));
  }
  for (let vein = 0; vein < 90; vein += 1) {
    const spot = [random() * 0.85, (random() - 0.5) * 1.6];
    const turn = Math.atan2(spot[1], spot[0] + 0.1) + (random() - 0.5) * 0.9;
    const reach = 0.05 + random() * 0.16;
    let ink = "rgba(6, 34, 26, " + (0.15 + random() * 0.3).toFixed(2) + ")";
    if (random() < 0.35) {
      ink = "rgba(110, 190, 130, " + (0.1 + random() * 0.2).toFixed(2) + ")";
    }
    drawLine(pen, [placeOn(spot[0], spot[1]), placeOn(spot[0] + Math.cos(turn) * reach, spot[1] + Math.sin(turn) * reach)], 0.6 + random() * 1.4, ink);
  }
  for (let blotch = 0; blotch < 40; blotch += 1) {
    const place = placeOn(random() * 0.8, (random() - 0.5) * 1.5);
    pen.fillStyle = "rgba(8, 34, 26, " + (0.15 + random() * 0.35) + ")";
    pen.beginPath();
    pen.ellipse(place[0], place[1], 0.6 + random() * 2, 0.5 + random() * 1.2, random() * 3, 0, Math.PI * 2);
    pen.fill();
  }
  pen.restore();
  pen.lineWidth = 1;
}

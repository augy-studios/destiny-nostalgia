// Fishing: the things the Fallen crew of the Sunken Lair has all over its camp (see
// ponds/sunken-lair-camp.js): draped sails, round huts of steel panels, ring cannons,
// drums, sacks, cages, rails, cranes and nets of floats, each shaded all over so that it
// looks round from across the lake.
//
// Everything is in the places of the drawing described in sunken-lair-cave.js. Colours are
// [red, green, blue], as they should look on the screen.

import { blend, inkOf } from "../scene-cave.js";
import { drawLine, fillShape, paintSoftly } from "../scene-paintings.js";
import { noiseAt } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";

/* ------------------------------------------------------------------ */
/* Light and dirt                                                       */
/* ------------------------------------------------------------------ */

// A soft round glow of one colour.
export function addGlow(pen, across, down, reach, colour, cover) {
  const glow = pen.createRadialGradient(across, down, 0, across, down, reach);
  glow.addColorStop(0, inkOf(colour, cover));
  glow.addColorStop(0.4, inkOf(colour, cover * 0.42));
  glow.addColorStop(1, inkOf(colour, 0));
  pen.fillStyle = glow;
  pen.fillRect(across - reach, down - reach, reach * 2, reach * 2);
}

// A soft dark patch under a thing, so that it stands on the ground.
function addShadow(pen, across, down, half, cover) {
  pen.save();
  pen.translate(across, down);
  pen.scale(1, 0.24);
  addGlow(pen, 0, 0, half, [10, 8, 14], cover);
  pen.restore();
}

// Paints part of a picture point by point: `area` is { left, top, right, bottom }, `step` is
// how coarse it is, and colourAt(across, down) gives [red, green, blue, cover 0 to 255].
export function paintArea(picture, area, step, colourAt) {
  picture.pen.imageSmoothingEnabled = true;
  const soft = paintSoftly(area, step, colourAt);
  picture.pen.drawImage(soft, area.left, area.top, soft.width * step, soft.height * step);
}

// A number from 0 to 1 that is always the same for the same two whole numbers.
function chanceOf(one, other) {
  const mixed = Math.sin(one * 127.1 + other * 311.7) * 43758.5453;
  return mixed - Math.floor(mixed);
}

/* ------------------------------------------------------------------ */
/* Sails                                                                */
/* ------------------------------------------------------------------ */

// How many strips a sail is painted in, along its hem and from its peak down.
const CLOTH_ALONG = 72;
const CLOTH_DOWN = 26;

// The place `share` of the way along a line through `points`.
function placeAlong(points, share) {
  const spot = Math.min(points.length - 1.0001, Math.max(0, share * (points.length - 1)));
  const index = Math.floor(spot);
  const from = points[index];
  const to = points[index + 1];
  const rest = spot - index;
  return [from[0] + (to[0] - from[0]) * rest, from[1] + (to[1] - from[1]) * rest];
}

// A heavy sail hung from `peak`, its hem drawn out to the corners in `hem` (from left to
// right). Its edges sag between the corners, and folds run down it from the peak. `look`
// holds the colours of its `dark` folds and `light` ones, `under`: the light that comes
// through it from the camp near its hem, how strong that is (`through`), and how far its
// edges sag (`sag`, a share of its size).
export function addSail(pen, tile, random, peak, hem, look) {
  const start = random() * 200;
  const count = hem.length - 1;
  const middle = placeAlong(hem, 0.5);
  // Where a place on the cloth is: `along` its hem and `below` its peak, 0 to 1 each.
  function clothPlace(along, below) {
    const foot = placeAlong(hem, along);
    // The hem is drawn up between two corners.
    const lift = Math.sin((along * count - Math.floor(Math.min(count - 0.0001, along * count))) * Math.PI) * look.sag;
    const drawn = [foot[0] + (peak[0] - foot[0]) * lift * 0.5, foot[1] + (peak[1] - foot[1]) * lift * 0.5];
    // The sides hang in towards its middle.
    const side = Math.abs(along * 2 - 1) ** 3 * Math.sin(below * Math.PI) * look.sag * 0.62;
    const across = peak[0] + (drawn[0] - peak[0]) * below;
    const down = peak[1] + (drawn[1] - peak[1]) * below;
    const inward = peak[0] + (middle[0] - peak[0]) * below;
    return [across + (inward - across) * side, down + Math.sin(below * Math.PI) * look.sag * 10];
  }
  // How far out the cloth stands: broad folds, with creases on them.
  function foldAt(along, below) {
    const bend = noiseAt(tile, start + along * 30, below * 26) * 0.09;
    const broad = noiseAt(tile, start + (along + bend) * 38, 40 + below * 7);
    const fine = noiseAt(tile, start + 90 + (along + bend) * 190, 120 + below * 9);
    return broad * (0.8 + 0.5 * below) + fine * 0.1;
  }
  pen.lineJoin = "round";
  for (let row = 0; row < CLOTH_DOWN; row += 1) {
    for (let column = 0; column < CLOTH_ALONG; column += 1) {
      const along = (column + 0.5) / CLOTH_ALONG;
      const below = (row + 0.5) / CLOTH_DOWN;
      const slope = foldAt(along + 0.012, below) - foldAt(along - 0.012, below);
      let lit = 0.36 + slope * 2.6 + (foldAt(along, below) - 0.5) * 0.7;
      lit += (noiseAt(tile, start + along * 150, below * 90) - 0.5) * 0.24;
      // Its panels are sewn together, and it is dirty along the hem.
      const seam = Math.abs(((along * 5 + 0.15) % 1) - 0.5) * 2;
      lit -= 0.14 * smoothStep(0.95, 0.99, seam);
      let colour = blend(look.dark, look.light, Math.min(1, Math.max(0, lit)));
      const through = look.through * smoothStep(0.25, 1, below) * (0.55 + 0.7 * lit);
      colour = blend(colour, look.under, Math.min(1, Math.max(0, through)));
      if (below > 0.95) {
        colour = blend(colour, [16, 12, 22], 0.42);
      }
      const corners = [clothPlace(column / CLOTH_ALONG, row / CLOTH_DOWN), clothPlace((column + 1) / CLOTH_ALONG, row / CLOTH_DOWN), clothPlace((column + 1) / CLOTH_ALONG, (row + 1) / CLOTH_DOWN), clothPlace(column / CLOTH_ALONG, (row + 1) / CLOTH_DOWN)];
      const ink = inkOf(colour, 1);
      fillShape(pen, corners, ink);
      drawLine(pen, corners.concat([corners[0]]), 0.5, ink);
    }
  }
  // Ropes from its corners.
  for (const corner of [hem[0], hem[count]]) {
    const out = Math.sign(corner[0] - peak[0]);
    drawLine(pen, [corner, [corner[0] + out * 9, corner[1] + 16]], 0.8, "rgba(20, 17, 26, 0.85)");
  }
}

/* ------------------------------------------------------------------ */
/* Huts                                                                 */
/* ------------------------------------------------------------------ */

// Paints a round hut of steel panels: a short wall with a dome on it. `hut` holds its
// middle `across`, its `foot`, how far it reaches to each side (`wide`), how `tall` it is,
// how much of that is upright `wall` (0 to 1), how many panels show across it (`panels`),
// how high up its bands are (`bands`: 0 at the foot of the dome, 1 at its top, under 0 on
// the wall), its `dark` and `light` colours, how strongly the `seams` between panels show
// (0 to 1), and which way its light comes from (`sun`, [right, up, towards you]). A hut with
// a flat top has `cut`: how high up the dome it is cut off.
export function addHut(picture, tile, step, hut) {
  const { across: middle, foot, wide, tall, wall } = hut;
  const area = { left: middle - wide - 2, top: foot - tall - 2, right: middle + wide + 2, bottom: foot + 1 };
  const domeTall = tall * (1 - wall);
  const seed = middle * 0.37;
  paintArea(picture, area, step, (across, down) => {
    const aside = (across - middle) / wide;
    const up = (foot - tall * wall - down) / domeTall;
    const height = Math.max(0, up);
    const away = Math.sqrt(aside * aside + height * height);
    if (away > 1.02 || down > foot || (hut.cut !== undefined && up > hut.cut)) {
      return [90, 70, 74, 0];
    }
    const facing = Math.sqrt(Math.max(0, 1 - away * away));
    let lit = Math.max(0, (aside * hut.sun[0] + height * hut.sun[1] + facing * hut.sun[2]) * 1.08);
    // Which panel this is: bands up the dome, each with its own seams.
    const turn = Math.atan2(aside, facing);
    let band = 0;
    let gap = 1;
    for (let index = 0; index < hut.bands.length; index += 1) {
      if (up > hut.bands[index]) {
        band = index + 1;
      }
      gap = Math.min(gap, Math.abs(up - hut.bands[index]) * domeTall);
    }
    const place = (turn / Math.PI) * hut.panels + band * 0.43 + seed;
    const panel = Math.floor(place);
    const round = Math.max(0.2, facing) * wide * (Math.PI / hut.panels) * 0.9;
    const seamGap = Math.min(place - panel, panel + 1 - place) * round;
    const tone = chanceOf(panel, band + Math.floor(seed)) - 0.5;
    lit *= 1 + 0.09 * tone;
    // Dents, scratches, and dirt that runs down from each band.
    lit += (noiseAt(tile, across * 2.6 + seed * 9, down * 2.6) - 0.5) * 0.16;
    const streak = noiseAt(tile, turn * 95 + seed * 13, down * 0.5 + band * 40);
    const dirt = smoothStep(0.52, 0.8, streak) * 0.44 + 0.3 * smoothStep(0.55, 0.85, noiseAt(tile, across * 1.1 + 70, down * 1.3 + seed));
    let colour = blend(hut.dark, hut.light, Math.min(1.12, lit));
    colour = blend(colour, blend(hut.dark, [122, 62, 40], 0.4), dirt);
    // Seams are dark, and the ones between bands have a bright edge on both sides.
    colour = blend(colour, blend(hut.dark, [28, 20, 26], 0.5), 0.8 * smoothStep(0.9, 0.3, gap) + hut.seams * smoothStep(0.7, 0.2, seamGap) * smoothStep(1.2, 0.5, up));
    colour = blend(colour, blend(hut.light, [255, 244, 226], 0.3), 0.36 * lit * smoothStep(0.9, 0, Math.abs(gap - 1.5)));
    // Dark near the ground.
    colour = blend(colour, [24, 18, 26], 0.55 * smoothStep(foot - tall * 0.16, foot + 2, down));
    return [colour[0], colour[1], colour[2], 255 * smoothStep(1.012, 0.99, away)];
  });
}

// A round hatch or window in a steel rim: `inside` is its colour, `light` that of the rim
// where the light falls, and `widthShare` how wide it is for its height, 1 for a round one.
export function addHatch(pen, across, down, size, inside, light, widthShare = 1) {
  for (const ring of [[1.22, [24, 18, 24]], [1.14, blend(light, [40, 30, 36], 0.55)], [0.94, [22, 16, 22]], [0.84, inside]]) {
    pen.beginPath();
    pen.ellipse(across, down, size * ring[0] * widthShare, size * ring[0], 0, 0, Math.PI * 2);
    pen.fillStyle = inkOf(ring[1], 1);
    pen.fill();
  }
  pen.beginPath();
  pen.ellipse(across, down, size * 1.04 * widthShare, size * 1.04, 0, -2.6, -0.3);
  pen.lineWidth = size * 0.14;
  pen.strokeStyle = inkOf(light, 0.95);
  pen.stroke();
  // Shade under the upper rim.
  pen.beginPath();
  pen.ellipse(across, down, size * 0.74 * widthShare, size * 0.74, 0, Math.PI, Math.PI * 2);
  pen.lineWidth = size * 0.2;
  pen.strokeStyle = "rgba(12, 8, 14, 0.5)";
  pen.stroke();
}

// A pipe or hose through `points`, round: a dark one with a lit line along it.
export function addPipe(pen, points, wide, dark, light) {
  pen.lineCap = "round";
  drawLine(pen, points, wide, inkOf(blend(dark, [10, 8, 14], 0.5), 1));
  drawLine(pen, points, wide * 0.72, inkOf(dark, 1));
  const lifted = points.map((point) => {
    return [point[0] + wide * 0.14, point[1] - wide * 0.16];
  });
  drawLine(pen, lifted, wide * 0.24, inkOf(light, 0.9));
}

/* ------------------------------------------------------------------ */
/* Ring cannons                                                         */
/* ------------------------------------------------------------------ */

// A ring cannon: a wide shallow ring of worn steel held up on a jointed arm, with teeth round
// its back edge and long bars of red light round its inside. You look through it. `foot` is
// how far down its arm stands, `tilt` how far the ring is turned over (in radians), and
// `light` the colour of the steel in the light.
export function addCannon(pen, tile, across, down, size, foot, tilt, light) {
  const dark = [36, 30, 36];
  const flat = 0.84;
  addShadow(pen, across - size * 0.9, foot, size * 1.3, 0.7);
  // The base and the arm: up beside the ring, then along to its rim.
  pen.lineCap = "butt";
  addPole(pen, [across - size * 1.1, foot], [across - size * 1.1, foot - size * 0.7], size * 0.62, dark, light);
  pen.lineCap = "round";
  const elbow = [across - size * 1.34, down - size * 0.2];
  addPipe(pen, [[across - size * 1.1, foot - size * 0.5], elbow], size * 0.3, blend(dark, light, 0.4), light);
  addPipe(pen, [elbow, [across - size * 0.86, down - size * 0.34]], size * 0.36, blend(dark, light, 0.46), light);
  addHatch(pen, elbow[0], elbow[1], size * 0.17, [30, 24, 30], light);
  // The outside of the ring, from its back edge to its mouth, a thin slice at a time. The
  // hole through it is never filled.
  const back = [0.3, -0.24];
  const hole = 0.82;
  const slices = 18;
  for (let slice = 0; slice <= slices; slice += 1) {
    const share = slice / slices;
    const place = [across + size * back[0] * (1 - share), down + size * back[1] * (1 - share)];
    const worn = 0.75 + 0.5 * noiseAt(tile, across * 3 + slice * 9, down + slice * 4);
    const shine = pen.createLinearGradient(place[0] - size * 0.6, place[1] - size, place[0] + size * 0.5, place[1] + size);
    shine.addColorStop(0, inkOf(blend(dark, light, Math.min(1, 0.96 * worn)), 1));
    shine.addColorStop(0.45, inkOf(blend(dark, light, 0.62 * worn), 1));
    shine.addColorStop(1, inkOf(blend(dark, light, 0.12), 1));
    pen.beginPath();
    pen.ellipse(place[0], place[1], size, size * flat, tilt, 0, Math.PI * 2);
    pen.ellipse(place[0], place[1], size * hole, size * flat * hole, tilt, 0, Math.PI * 2, true);
    pen.fillStyle = shine;
    if (slice === 6 || slice === 12) {
      pen.fillStyle = "rgb(30, 23, 28)";
    }
    pen.fill();
    if (slice === 1) {
      for (let tooth = 0; tooth < 12; tooth += 1) {
        const turn = -2.9 + tooth * 0.3;
        const root = [place[0] + Math.cos(turn) * size, place[1] + Math.sin(turn) * size * flat];
        drawLine(pen, [root, [root[0] + size * 0.07 + Math.cos(turn) * size * 0.06, root[1] - size * 0.05 + Math.sin(turn) * size * 0.06]], size * 0.12, inkOf(blend(dark, light, 0.6), 1));
      }
    }
  }
  // The inside of its lower wall, which you see through the mouth, with the bars on it.
  pen.save();
  pen.beginPath();
  pen.ellipse(across, down, size * hole, size * flat * hole, tilt, 0, Math.PI * 2);
  pen.clip();
  pen.beginPath();
  pen.rect(across - size * 2, down - size * 2, size * 4, size * 4);
  pen.ellipse(across + size * back[0], down + size * back[1], size * hole, size * flat * hole, tilt, 0, Math.PI * 2, true);
  pen.fillStyle = "rgb(52, 26, 32)";
  pen.fill();
  pen.lineCap = "round";
  for (const share of [0.14, 0.46, 0.78]) {
    const place = [across + size * back[0] * share, down + size * back[1] * share];
    for (const span of [[0.35, 1.05], [1.25, 1.95]]) {
      for (const stroke of [[0.1, "rgba(236, 48, 46, 0.6)"], [0.045, "rgb(255, 176, 154)"]]) {
        pen.beginPath();
        pen.ellipse(place[0], place[1], size * hole * 0.97, size * flat * hole * 0.97, tilt, span[0], span[1]);
        pen.lineWidth = size * stroke[0];
        pen.strokeStyle = stroke[1];
        pen.stroke();
      }
    }
  }
  pen.restore();
  // The rim of the mouth, bright where the light falls.
  for (const line of [[0.98, 0.07, blend(dark, light, 0.7)], [hole, 0.05, [22, 16, 22]]]) {
    pen.beginPath();
    pen.ellipse(across, down, size * line[0], size * flat * line[0], tilt, 0, Math.PI * 2);
    pen.lineWidth = size * line[1];
    pen.strokeStyle = inkOf(line[2], 1);
    pen.stroke();
  }
  addGlow(pen, across, down + size * 0.4, size * 0.9, [255, 74, 60], 0.14);
}

/* ------------------------------------------------------------------ */
/* Stores                                                               */
/* ------------------------------------------------------------------ */

// A steel drum with ribs, a lid and rust.
export function addDrum(pen, random, across, foot, wide, tall, dark, light) {
  const half = wide / 2;
  addShadow(pen, across, foot, wide * 0.95, 0.75);
  const shine = pen.createLinearGradient(across - half, 0, across + half, 0);
  shine.addColorStop(0, inkOf(blend(dark, light, 0.14), 1));
  shine.addColorStop(0.3, inkOf(blend(dark, light, 0.3), 1));
  shine.addColorStop(0.66, inkOf(light, 1));
  shine.addColorStop(0.84, inkOf(blend(dark, light, 0.42), 1));
  shine.addColorStop(1, inkOf(dark, 1));
  pen.fillStyle = shine;
  pen.beginPath();
  pen.ellipse(across, foot - tall, half, half * 0.3, 0, Math.PI, Math.PI * 2);
  pen.lineTo(across + half, foot);
  pen.ellipse(across, foot, half, half * 0.3, 0, 0, Math.PI);
  pen.closePath();
  pen.fill();
  for (const rib of [0.18, 0.5, 0.82]) {
    for (const line of [[0, "rgba(12, 9, 14, 0.62)"], [-1.1, inkOf(light, 0.5)]]) {
      pen.beginPath();
      pen.ellipse(across, foot - tall * rib + line[0], half, half * 0.3, 0, 0, Math.PI);
      pen.lineWidth = 0.9;
      pen.strokeStyle = line[1];
      pen.stroke();
    }
  }
  for (let stain = 0; stain < 7; stain += 1) {
    const place = across + (random() - 0.5) * wide * 0.86;
    const top = foot - tall * (0.4 + random() * 0.55);
    drawLine(pen, [[place, top], [place + (random() - 0.5), top + tall * (0.12 + random() * 0.3)]], 0.7 + random() * 1.4, "rgba(74, 34, 24, " + (0.2 + random() * 0.3).toFixed(2) + ")");
  }
  pen.beginPath();
  pen.ellipse(across, foot - tall, half, half * 0.3, 0, 0, Math.PI * 2);
  pen.fillStyle = inkOf(blend(dark, light, 0.62), 1);
  pen.fill();
  pen.lineWidth = 0.9;
  pen.strokeStyle = inkOf(blend(light, [255, 236, 214], 0.3), 0.8);
  pen.stroke();
}

// Soft sacks in a heap: `count` of them, over `wide` points.
export function addSacks(pen, random, across, foot, wide, count, dark, light) {
  addShadow(pen, across, foot, wide * 0.8, 0.8);
  for (let sack = 0; sack < count; sack += 1) {
    const row = sack / count;
    const size = wide * (0.17 + random() * 0.09);
    const place = [across + (random() - 0.5) * wide * (1 - row * 0.62), foot - size * 0.5 - row * wide * 0.3];
    const shine = pen.createRadialGradient(place[0] + size * 0.3, place[1] - size * 0.34, size * 0.08, place[0], place[1], size * 1.1);
    const tone = 0.7 + random() * 0.3;
    shine.addColorStop(0, inkOf(blend(dark, light, tone), 1));
    shine.addColorStop(0.55, inkOf(blend(dark, light, tone * 0.42), 1));
    shine.addColorStop(1, inkOf(blend(dark, [8, 6, 12], 0.4), 1));
    pen.beginPath();
    pen.ellipse(place[0], place[1], size, size * (0.62 + random() * 0.16), (random() - 0.5) * 0.5, 0, Math.PI * 2);
    pen.fillStyle = shine;
    pen.fill();
    drawLine(pen, [[place[0] - size * 0.5, place[1] + size * 0.1], [place[0], place[1] + size * 0.24], [place[0] + size * 0.6, place[1]]], 0.6, "rgba(14, 10, 16, 0.5)");
  }
}

// A cage of steel bars with things in it, seen a little from one side. `across` is its left
// edge.
export function addCage(pen, random, across, foot, wide, tall, dark, light) {
  addShadow(pen, across + wide / 2, foot, wide * 0.8, 0.85);
  const depth = wide * 0.2;
  const rise = tall * 0.1;
  fillShape(pen, [[across, foot], [across, foot - tall], [across + depth, foot - tall - rise], [across + wide + depth, foot - tall - rise], [across + wide + depth, foot - rise], [across + wide, foot]], inkOf(blend(dark, [10, 8, 14], 0.45), 0.94));
  for (let thing = 0; thing < 12; thing += 1) {
    const size = tall * (0.08 + random() * 0.09);
    const place = [across + size + random() * (wide - size * 2), foot - size - random() * tall * 0.7];
    pen.beginPath();
    pen.ellipse(place[0], place[1], size, size * 0.8, 0, 0, Math.PI * 2);
    pen.fillStyle = inkOf(blend(dark, light, 0.1 + random() * 0.34), 1);
    pen.fill();
  }
  // Its bars: the level ones on the front and the side, then the uprights, then the frame.
  for (let bar = 0; bar <= 6; bar += 1) {
    const share = bar / 6;
    drawLine(pen, [[across, foot - tall * share], [across + wide, foot - tall * share]], 0.9, inkOf(blend(dark, light, 0.3 + 0.5 * random()), 1));
    drawLine(pen, [[across + wide, foot - tall * share], [across + wide + depth, foot - tall * share - rise]], 0.7, inkOf(blend(dark, light, 0.66), 1));
  }
  for (const share of [0, 0.33, 0.66, 1]) {
    drawLine(pen, [[across + wide * share, foot], [across + wide * share, foot - tall]], 1.5, inkOf(blend(dark, light, 0.42), 1));
    drawLine(pen, [[across + wide * share + 0.6, foot], [across + wide * share + 0.6, foot - tall]], 0.5, inkOf(light, 0.9));
  }
  drawLine(pen, [[across, foot - tall], [across + depth, foot - tall - rise], [across + wide + depth, foot - tall - rise], [across + wide + depth, foot - rise], [across + wide, foot]], 1.6, inkOf(blend(dark, light, 0.8), 1));
  drawLine(pen, [[across, foot], [across, foot - tall], [across + wide, foot - tall], [across + wide, foot]], 1.8, inkOf(blend(dark, light, 0.62), 1));
}

// A wooden chest or crate: planks, straps and a lit lid. `across` is its left edge.
export function addChest(pen, random, across, foot, wide, tall, dark, light) {
  addShadow(pen, across + wide / 2, foot, wide * 0.8, 0.8);
  const planks = 4;
  for (let plank = 0; plank < planks; plank += 1) {
    const top = foot - (tall * (plank + 1)) / planks;
    const shine = pen.createLinearGradient(across, 0, across + wide, 0);
    const tone = 0.24 + random() * 0.24;
    shine.addColorStop(0, inkOf(blend(dark, light, tone * 0.6), 1));
    shine.addColorStop(1, inkOf(blend(dark, light, tone + 0.24), 1));
    pen.fillStyle = shine;
    pen.fillRect(across + random() * 0.8, top, wide - random() * 1.2, tall / planks - 0.5);
  }
  fillShape(pen, [[across, foot - tall], [across + wide * 0.13, foot - tall * 1.17], [across + wide * 1.08, foot - tall * 1.17], [across + wide, foot - tall]], inkOf(blend(dark, light, 0.82), 1));
  fillShape(pen, [[across + wide, foot], [across + wide, foot - tall], [across + wide * 1.08, foot - tall * 1.17], [across + wide * 1.08, foot - tall * 0.16]], inkOf(blend(dark, light, 0.16), 1));
  for (const strap of [0.08, 0.5, 0.92]) {
    drawLine(pen, [[across + wide * strap, foot], [across + wide * strap, foot - tall]], 1.4, "rgba(18, 14, 20, 0.85)");
    drawLine(pen, [[across + wide * strap + 0.8, foot], [across + wide * strap + 0.8, foot - tall]], 0.4, inkOf(light, 0.55));
  }
}

/* ------------------------------------------------------------------ */
/* Poles, rails, nets and cranes                                        */
/* ------------------------------------------------------------------ */

// A pole from its foot to its top, round, with collars where its parts join.
export function addPole(pen, foot, top, wide, dark, light) {
  drawLine(pen, [foot, top], wide, inkOf(blend(dark, [10, 8, 14], 0.4), 1));
  drawLine(pen, [[foot[0] + wide * 0.1, foot[1]], [top[0] + wide * 0.1, top[1]]], wide * 0.62, inkOf(blend(dark, light, 0.36), 1));
  drawLine(pen, [[foot[0] + wide * 0.24, foot[1]], [top[0] + wide * 0.24, top[1]]], wide * 0.22, inkOf(light, 0.9));
  for (const share of [0.12, 0.34, 0.62, 0.9]) {
    const place = [foot[0] + (top[0] - foot[0]) * share, foot[1] + (top[1] - foot[1]) * share];
    drawLine(pen, [[place[0] - wide * 0.8, place[1]], [place[0] + wide * 0.8, place[1]]], wide * 0.55, inkOf(blend(dark, light, 0.3), 1));
    drawLine(pen, [[place[0], place[1] - wide * 0.2], [place[0] + wide * 0.7, place[1] - wide * 0.2]], wide * 0.16, inkOf(light, 0.85));
  }
}

// A rail on short posts along `points`, `tall` points high.
export function addRail(pen, points, tall, dark, light) {
  const top = points.map((point) => {
    return [point[0], point[1] - tall];
  });
  const middle = points.map((point) => {
    return [point[0], point[1] - tall * 0.52];
  });
  for (const point of points) {
    drawLine(pen, [point, [point[0], point[1] - tall]], 1.2, inkOf(dark, 1));
    drawLine(pen, [[point[0] + 0.4, point[1]], [point[0] + 0.4, point[1] - tall]], 0.4, inkOf(light, 0.7));
  }
  drawLine(pen, middle, 0.7, inkOf(blend(dark, light, 0.3), 1));
  drawLine(pen, top, 1.5, inkOf(blend(dark, light, 0.25), 1));
  drawLine(pen, top.map((point) => {
    return [point[0], point[1] - 0.4];
  }), 0.5, inkOf(light, 0.85));
}

// A net of dark round floats on a chain `long` points long.
export function addFloats(pen, random, across, top, long, size, light) {
  for (let link = 0; link < long; link += 3) {
    drawLine(pen, [[across - 0.5 + (link % 2), top + link], [across + 0.5 - (link % 2), top + link + 2.2]], 1.1, "rgb(38, 32, 40)");
  }
  const middle = top + long + size;
  for (let float = 0; float < 13; float += 1) {
    const turn = random() * Math.PI * 2;
    const out = Math.sqrt(random()) * size;
    const place = [across + Math.cos(turn) * out * 0.8, middle + Math.sin(turn) * out];
    const reach = size * 0.42;
    const shine = pen.createRadialGradient(place[0] + reach * 0.4, place[1] - reach * 0.44, reach * 0.06, place[0], place[1], reach);
    shine.addColorStop(0, inkOf(light, 1));
    shine.addColorStop(0.3, inkOf(blend([40, 40, 38], light, 0.3), 1));
    shine.addColorStop(1, "rgb(18, 17, 22)");
    pen.beginPath();
    pen.arc(place[0], place[1], reach, 0, Math.PI * 2);
    pen.fillStyle = shine;
    pen.fill();
  }
  // The net over them.
  for (let cord = -3; cord <= 3; cord += 1) {
    const aside = cord * size * 0.32;
    drawLine(pen, [[across, middle - size * 1.6], [across + aside, middle - size * 0.3], [across + aside * 0.8, middle + size * 0.7], [across, middle + size * 1.3]], 0.4, "rgba(96, 74, 64, 0.7)");
  }
}

// A crane: a thick post, and an arm of crossed struts that leans out over the water, held
// by stays, with a wheel at its end.
export function addCrane(pen, foot, top, end, dark, light) {
  const reach = [end[0] - top[0], end[1] - top[1]];
  const long = Math.hypot(reach[0], reach[1]);
  const way = [reach[0] / long, reach[1] / long];
  const over = [-way[1], way[0]];
  // The post stands in a heavy round foot.
  addShadow(pen, foot[0], foot[1], 20, 0.8);
  addPole(pen, foot, top, 6, dark, light);
  addPole(pen, foot, [foot[0], foot[1] - 74], 8.4, dark, light);
  addPole(pen, foot, [foot[0], foot[1] - 38], 12, dark, light);
  addPole(pen, foot, [foot[0], foot[1] - 17], 19, dark, light);
  drawLine(pen, [[foot[0] - 7, foot[1] - 24], [foot[0] + 7, foot[1] - 24]], 3, "rgb(190, 92, 52)");
  // The arm gets thinner to its end: two rails with struts between them.
  const count = 22;
  const rails = [[], []];
  for (let place = 0; place <= count; place += 1) {
    const share = place / count;
    const half = 5 * (1 - share * 0.7);
    const middle = [top[0] + reach[0] * share, top[1] + reach[1] * share];
    rails[0].push([middle[0] + over[0] * half, middle[1] + over[1] * half]);
    rails[1].push([middle[0] - over[0] * half, middle[1] - over[1] * half]);
  }
  for (let place = 0; place < count; place += 1) {
    drawLine(pen, [rails[place % 2][place], rails[1 - (place % 2)][place + 1]], 0.9, inkOf(blend(dark, light, 0.36), 1));
  }
  for (const rail of rails) {
    drawLine(pen, rail, 1.9, inkOf(blend(dark, light, 0.22), 1));
    drawLine(pen, rail.map((point) => {
      return [point[0] + 0.4, point[1] - 0.5];
    }), 0.6, inkOf(light, 0.9));
  }
  // The joint, with the weight behind it.
  const tail = [top[0] - way[0] * 24, top[1] - way[1] * 24];
  addPipe(pen, [tail, [top[0] + way[0] * 30, top[1] + way[1] * 30]], 10, blend(dark, light, 0.55), light);
  addPipe(pen, [tail, [top[0] - way[0] * 12, top[1] - way[1] * 12]], 13, blend(dark, light, 0.34), light);
  addHatch(pen, top[0], top[1], 5, [30, 24, 30], light);
  // The wheel at its end, and stays.
  const peak = [top[0] + 2, top[1] - 17];
  addPole(pen, top, peak, 2.6, dark, light);
  for (const share of [0.42, 0.98]) {
    drawLine(pen, [peak, [top[0] + reach[0] * share, top[1] + reach[1] * share]], 0.6, inkOf(blend(dark, light, 0.2), 0.95));
  }
  drawLine(pen, [peak, tail], 0.6, inkOf(blend(dark, light, 0.2), 0.95));
  pen.beginPath();
  pen.arc(end[0], end[1], 4.4, 0, Math.PI * 2);
  pen.lineWidth = 1.4;
  pen.strokeStyle = inkOf(blend(dark, light, 0.4), 1);
  pen.stroke();
}

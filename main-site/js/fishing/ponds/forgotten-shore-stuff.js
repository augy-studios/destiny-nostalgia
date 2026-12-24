// Fishing: what the painted things of the Forgotten Shore are made of (see
// ponds/forgotten-shore.js): rusted steel, wet concrete, layered sandstone, drifted
// sand, scrub, and the haze that lies over all of it.
//
// Everything is in the places of the drawing described in forgotten-shore-parts.js.
// Colours are [red, green, blue], as they should look on the screen.

import { blend, inkOf } from "../scene-cave.js";
import { drawLine, openPicture } from "../scene-paintings.js";
import { curveThrough, lineOf, noiseAt, stepBetween } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";

/* ------------------------------------------------------------------ */
/* Places and colours                                                   */
/* ------------------------------------------------------------------ */

// The haze on the shore, and the colour that sand and steel sink into.
const HAZE = [138, 158, 164];
const SOOT = [16, 12, 14];

// Gives a function that turns places in a close-up of the drawing into places in the
// drawing. The close-up starts at [left, top] and is `times` as big.
export function closeUp(left, top, times) {
  return function placesFrom(points) {
    return points.map((point) => {
      return [left + point[0] / times, top + point[1] / times];
    });
  };
}

// A colour seen through the haze, `share` of the way into it, for the pen.
export function hazed(colour, share) {
  return inkOf(blend(colour, HAZE, share), 1);
}

// A number from 0 to 1 that is always the same for the same two whole numbers.
function chanceOf(one, other) {
  const mixed = Math.sin(one * 127.1 + other * 311.7) * 43758.5453;
  return mixed - Math.floor(mixed);
}

/* ------------------------------------------------------------------ */
/* Skins                                                                */
/* ------------------------------------------------------------------ */

// The outline through `points` with its edges broken up by as much as `rough`.
function roughEdges(tile, points, rough) {
  const outline = [];
  for (let index = 0; index < points.length; index += 1) {
    const from = points[index];
    const to = points[(index + 1) % points.length];
    const steps = Math.max(1, Math.min(120, Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / 1.4)));
    for (let step = 0; step < steps; step += 1) {
      const across = from[0] + ((to[0] - from[0]) * step) / steps;
      const down = from[1] + ((to[1] - from[1]) * step) / steps;
      outline.push([
        across + (noiseAt(tile, across * 2.3 + 17, down * 2.3) - 0.5) * 2 * rough,
        down + (noiseAt(tile, across * 2.3 + 90, down * 2.3 + 40) - 0.5) * 2 * rough,
      ]);
    }
  }
  return outline;
}

// Fills the outline through `points`, its edges broken up by `rough`, with a colour
// worked out for every point: colourAt(across, down) gives [red, green, blue].
export function skinShape(picture, scale, tile, points, rough, colourAt) {
  const outline = roughEdges(tile, points, rough);
  let left = picture.right;
  let right = picture.left;
  let top = picture.bottom;
  let bottom = picture.top;
  for (const point of outline) {
    left = Math.min(left, point[0]);
    right = Math.max(right, point[0]);
    top = Math.min(top, point[1]);
    bottom = Math.max(bottom, point[1]);
  }
  // Whole points of the canvas, so that nothing is blurred when it is laid down.
  left = picture.left + Math.floor((Math.max(picture.left, left) - picture.left) * scale - 1) / scale;
  top = picture.top + Math.floor((Math.max(picture.top, top) - picture.top) * scale - 1) / scale;
  right = Math.min(picture.right, right + 1);
  bottom = Math.min(picture.bottom, bottom + 1);
  const skin = openPicture(left, top, right, bottom, scale);
  const { canvas, pen } = skin;
  const image = pen.createImageData(canvas.width, canvas.height);
  let spot = 0;
  for (let row = 0; row < canvas.height; row += 1) {
    const down = top + (row + 0.5) / scale;
    for (let column = 0; column < canvas.width; column += 1) {
      const colour = colourAt(left + (column + 0.5) / scale, down);
      image.data[spot] = colour[0];
      image.data[spot + 1] = colour[1];
      image.data[spot + 2] = colour[2];
      image.data[spot + 3] = 255;
      spot += 4;
    }
  }
  pen.putImageData(image, 0, 0);
  pen.globalCompositeOperation = "destination-in";
  pen.beginPath();
  for (const point of outline) {
    pen.lineTo(point[0], point[1]);
  }
  pen.closePath();
  pen.fill();
  picture.pen.drawImage(canvas, left, top, canvas.width / scale, canvas.height / scale);
}

// Old painted steel, as a colourAt() for skinShape(). `look` holds the colours of its
// `paint` and its `rust`, how `rusty` it is (0 to 1), where its `top` is (rust and dirt
// run down from there), how far apart its plates' `seams` are, how brightly it is lit
// (`light`), how deep in the `haze` it stands, and a `seed`.
export function steelOf(tile, look) {
  const { paint, rust, rusty, top, seams, light, haze, seed } = look;
  const deep = blend(rust, SOOT, 0.55);
  return function steelAt(across, down) {
    const broad = noiseAt(tile, across * 0.95 + seed, down * 1.1 + seed * 2);
    const fine = noiseAt(tile, across * 4.3 + seed * 3, down * 4.1);
    const middling = noiseAt(tile, across * 2.2 + seed * 5, down * 1.9 + seed);
    const streak = noiseAt(tile, across * 3.4 + seed, down * 0.32 + seed);
    const below = down - top;
    // Rust eats in from the edges of its patches, in flakes.
    const eaten = broad * 0.42 + middling * 0.34 + fine * 0.24;
    let share = 0.8 * smoothStep(0.68 - 0.36 * rusty, 0.75 - 0.34 * rusty, eaten);
    share += (0.3 + 0.6 * rusty) * smoothStep(0.46, 0.74, streak) * smoothStep(34, 0, below);
    share = Math.min(1, share);
    let colour = blend(paint, rust, share);
    // Where it has rusted longest it is nearly black.
    colour = blend(colour, deep, 0.75 * share * smoothStep(0.48, 0.7, 1 - middling * 0.6 - fine * 0.4));
    let tone = light * (0.42 + 0.62 * fine + 0.3 * middling + 0.22 * broad);
    // Plates, each its own shade, with a dark line of dirt between them.
    const place = across / seams + seed + Math.sin(across * 2.1 / seams + seed) * 0.3 + (middling - 0.5) * 0.06;
    const plate = Math.floor(place);
    const gap = Math.min(place - plate, plate + 1 - place) * seams;
    tone *= 0.88 + 0.24 * chanceOf(plate, Math.floor(seed));
    tone *= 1 - (0.12 + 0.3 * streak) * smoothStep(0.8, 0.15, gap);
    tone *= 0.72 + 0.28 * smoothStep(0, 5, below);
    // Soot and wet have run down it in thin lines, and it is dented.
    const run = noiseAt(tile, across * 5.2 + seed * 7, down * 0.55 + 31);
    tone *= 1 - 0.46 * smoothStep(0.52, 0.74, run) * smoothStep(0.36, 0.6, broad);
    tone *= 1 - 0.4 * smoothStep(0.7, 0.8, noiseAt(tile, across * 3.1 + 80, down * 3.3 + seed));
    return blend([colour[0] * tone, colour[1] * tone, colour[2] * tone], HAZE, haze);
  };
}

// Rain-stained concrete with the marks of its boards, as a colourAt() for skinShape().
// `lean` is how far it goes across for each point down from its `top`, `colour` what it
// is where it is clean and lit, `tone` how brightly it is lit, and `seed` its own number.
export function concreteOf(tile, look) {
  const { lean, top, colour, tone, seed, tall } = look;
  return function concreteAt(across, down) {
    const below = down - top;
    const along = across - lean * below;
    const board = noiseAt(tile, along * 1.9 + seed, below * 0.09 + seed);
    const broad = noiseAt(tile, along * 0.9 + seed * 2, below * 0.5 + seed);
    const fine = noiseAt(tile, across * 4.6 + seed, down * 4.2);
    const wet = noiseAt(tile, along * 2.6 + 60 + seed, below * 0.16);
    let light = tone * (0.36 + 0.24 * board + 0.64 * broad + 0.4 * fine);
    // Water runs down it from the road, and it is worn pale along the top.
    light *= 1 - 0.55 * smoothStep(0.5, 0.74, wet) * smoothStep(tall * 0.95, 0, below);
    light *= 1 + 0.5 * smoothStep(7, 0, below) * smoothStep(0.4, 0.7, fine);
    light *= 1 - 0.4 * smoothStep(tall * 0.62, tall, below);
    // Pieces have come off it here and there.
    light *= 1 - 0.5 * smoothStep(0.7, 0.76, noiseAt(tile, across * 1.7 + 30, down * 1.3 + seed));
    const crack = Math.abs(noiseAt(tile, along * 0.8 + seed + 20, below * 1.1 + 70) - 0.5);
    light *= 0.55 + 0.45 * smoothStep(0.002, 0.016, crack);
    const moss = 0.4 * smoothStep(0.56, 0.8, broad);
    return [colour[0] * light * (1 - 0.2 * moss), colour[1] * light, colour[2] * light * (1 - 0.36 * moss)];
  };
}

/* ------------------------------------------------------------------ */
/* Rock and sand                                                        */
/* ------------------------------------------------------------------ */

// An outcrop of layered sandstone inside `box` ([left, top, right, bottom]) in `beds`
// uneven ledges. Each ledge is broken into blocks by upright joints; the sun lies on
// its worn top, and it hangs over a dark gap. `colour` is its lit colour, `light` how
// brightly it is lit, and `haze` how deep in the haze it stands.
export function paintStack(picture, scale, tile, random, box, beds, colour, light, haze = 0) {
  const [left, top, right, bottom] = box;
  const wide = right - left;
  const high = bottom - top;
  const rock = openPicture(left - 6, top - 6, right + 6, bottom + 3, scale);
  const { canvas, pen } = rock;
  const image = pen.createImageData(canvas.width, canvas.height);
  const shift = random() * 200;
  // Each ledge: where it ends down the rock, its two ends, and how they slant.
  const ledges = [];
  let sum = 0;
  // Which way it leans, from ledge to ledge: never far from the ledge above.
  let share = random();
  for (let bed = 0; bed < beds; bed += 1) {
    sum += 0.5 + random();
    const inset = 0.52 * Math.pow(1 - (bed + 0.6) / beds, 1.15);
    share = Math.min(1, Math.max(0, share + (random() - 0.5) * 0.7));
    ledges.push({ foot: sum, from: inset * share + random() * 0.09, to: 1 - inset * (1 - share) - random() * 0.09, slants: [random() * 0.7 - 0.2, random() * 0.7 - 0.2] });
  }
  for (const ledge of ledges) {
    ledge.foot /= sum;
  }
  const red = [colour[0] * 0.76, colour[1] * 0.66, colour[2] * 0.62];
  for (let row = 0; row < canvas.height; row += 1) {
    const down = rock.top + (row + 0.5) / scale;
    for (let column = 0; column < canvas.width; column += 1) {
      const across = rock.left + (column + 0.5) / scale;
      const sway = (noiseAt(tile, across * 0.32 + shift, 20 + shift) - 0.5) * Math.min(22, high * 0.6);
      const rough = noiseAt(tile, across * 2.7 + shift, down * 2.7);
      const deep = (down - top - sway) / high + ((rough - 0.5) * 3.6 + (noiseAt(tile, across * 1.4 + shift, down * 0.4) - 0.5) * 5) / high;
      if (deep < 0 || deep >= 1) {
        continue;
      }
      let bed = 0;
      while (deep >= ledges[bed].foot) {
        bed += 1;
      }
      const ledge = ledges[bed];
      let start = 0;
      if (bed > 0) {
        start = ledges[bed - 1].foot;
      }
      const thick = (ledge.foot - start) * high;
      const level = (deep - start) / (ledge.foot - start);
      const jag = (noiseAt(tile, bed * 31 + shift, down * 2.6) - 0.5) * 9 + (rough - 0.5) * 7;
      const inside = Math.min(across - left - ledge.from * wide - ledge.slants[0] * level * thick, left + ledge.to * wide - across - ledge.slants[1] * level * thick) + jag;
      if (inside < 0) {
        continue;
      }
      // The blocks of the ledge: how far each stands out sets how much of its top shows.
      const size = 5 + thick * (1.5 + 1.6 * noiseAt(tile, bed * 57 + shift, 9));
      const place = (across + bed * 19 + shift + (rough - 0.5) * 5 + (level - 0.5) * thick * 0.5) / size;
      const block = Math.floor(place);
      const out = chanceOf(block, bed + Math.floor(shift));
      const joint = Math.min(place - block, block + 1 - place) * size;
      // Some blocks have slipped, so their edges do not line up.
      const within = level + (chanceOf(block + 7, bed) - 0.5) * 0.36 + (rough - 0.5) * 0.3;
      const layer = noiseAt(tile, across * 1.1 + shift, down * 5.6 + 70);
      const grain = noiseAt(tile, across * 5.1, down * 5.3 + shift);
      const crack = Math.abs(noiseAt(tile, across * 1.5 + down * 1.4 + shift + 90, down * 1.9 - across * 0.5 + 30) - 0.5);
      // Here and there a gap closes up and two ledges run into one mass of rock.
      const open = smoothStep(0.3, 0.5, noiseAt(tile, across * 1.05 + bed * 41 + shift, bed * 47 + down * 0.6));
      const lip = 0.12 + 0.24 * out;
      const face = smoothStep(lip, lip + 0.1, within);
      const ink = blend(colour, red, Math.max(1 - open, face) * (0.45 + 0.55 * out));
      let tone = 0.7 + open * (0.42 - face * (0.5 - 0.24 * out));
      tone *= 1 - (0.12 + open * (0.42 + 0.26 * out)) * smoothStep(0.66, 0.96, within);
      tone *= 0.2 + 0.72 * layer + 0.66 * grain + 0.2 * rough;
      tone *= 1 - 0.62 * smoothStep(1.3, 0.3, joint) * smoothStep(0.45, 0.6, out) * (0.3 + 0.7 * open);
      tone *= 0.62 + 0.38 * smoothStep(0.003, 0.022, crack);
      tone *= (0.7 + 0.3 * smoothStep(0, 5, inside)) * (1.08 - (0.34 * (across - left)) / wide) * light;
      const shown = blend([ink[0] * tone, ink[1] * tone, ink[2] * tone], HAZE, haze);
      const spot = (row * canvas.width + column) * 4;
      image.data[spot] = shown[0];
      image.data[spot + 1] = shown[1];
      image.data[spot + 2] = shown[2];
      image.data[spot + 3] = 255 * smoothStep(0, 0.7, inside);
    }
  }
  pen.putImageData(image, 0, 0);
  picture.pen.drawImage(canvas, rock.left, rock.top, canvas.width / scale, canvas.height / scale);
}

// Drifted sand from `crest` (points that its top runs smoothly through) down to
// `bottom`, lit from the left: every hump has a bright side and a shaded one, the wind
// has drawn ripples over it, and it has slid in runnels where it is steep. `look` holds
// its `lit` and `shade` colours, how `green` it is grown over (0 to 1), how deep the
// `haze` is at its crest and at its foot (`haze`, `clear`), a `seed`, and, where it is steep
// enough to slide, its highest place (`peak`).
export function paintDune(picture, scale, tile, crest, bottom, look) {
  const { lit, shade, green, haze, clear, peak, seed } = look;
  const curve = curveThrough(crest.map((point) => { return [point[0], point[1], 0]; }), 12);
  // Whole points of the canvas, so that nothing is blurred when it is laid down.
  const left = picture.left + Math.round((Math.max(picture.left, crest[0][0]) - picture.left) * scale) / scale;
  const right = Math.min(picture.right, crest[crest.length - 1][0]);
  let top = bottom;
  for (const point of curve) {
    top = Math.min(top, point[1]);
  }
  top = picture.top + Math.round((Math.max(picture.top, top - 2) - picture.top) * scale) / scale;
  const sand = openPicture(left, top, right, bottom, scale);
  const { canvas, pen } = sand;
  const image = pen.createImageData(canvas.width, canvas.height);
  const crestOn = lineOf(sand, scale, (across) => {
    return stepBetween(curve, across) + (noiseAt(tile, across * 0.8 + seed, seed) - 0.5) * 2.4;
  });
  const slopeOn = lineOf(sand, scale, (across) => {
    return (stepBetween(curve, across - 9) - stepBetween(curve, across + 9)) / 18;
  });
  const grass = [104, 100, 60];
  for (let row = 0; row < canvas.height; row += 1) {
    const down = top + (row + 0.5) / scale;
    for (let column = 0; column < canvas.width; column += 1) {
      const across = left + (column + 0.5) / scale;
      const below = down - crestOn(across);
      if (below < 0) {
        continue;
      }
      // Humps lie flatter the farther off they are, near the crest.
      const lie = down * 1.15 + seed;
      const hump = noiseAt(tile, across * 0.27 + seed + 2, lie) - noiseAt(tile, across * 0.27 + seed - 2, lie + 0.8);
      const small = noiseAt(tile, across * 1.2 + seed + 40, down * 5.4) - noiseAt(tile, across * 1.2 + seed + 38, down * 5.4 + 1);
      const ripple = noiseAt(tile, across * 1.3 + down * 0.9 + 70, down * 5.2 - across * 0.35);
      // The difference of two places keeps the grain and drops the broad patches, which
      // would come back in bands where the tile repeats.
      const grainAcross = across * 5.3 + down * 2.3 + 11;
      const grainDown = down * 5.1 - across * 1.9 + seed;
      const grain = 0.5 + 1.3 * (noiseAt(tile, grainAcross, grainDown) - noiseAt(tile, grainAcross + 5, grainDown + 6));
      const slope = slopeOn(across);
      const near = smoothStep(70, 0, below);
      let light = 0.54 + hump * 1.9 + small * 0.85 + slope * 0.75 * near;
      light += 0.2 * smoothStep(5, 0, below);
      light += (ripple - 0.5) * 0.36 + (grain - 0.5) * 0.62;
      if (peak !== undefined) {
        // They fan out from where the sand is highest.
        const aside = across - peak[0];
        const under = down - peak[1] + 14;
        const turn = Math.atan2(aside, under) * 46;
        const far = Math.hypot(aside, under);
        const cut = noiseAt(tile, turn + seed + (hump + small) * 5, far * 0.24) - noiseAt(tile, turn + seed + 2.2 + (hump + small) * 5, far * 0.24);
        light += cut * 1.9 * smoothStep(10, 26, far) * smoothStep(150, 60, far);
      }
      // Sharp little ridges that the wind has left, bright on one side, dark on the other.
      const ridge = noiseAt(tile, across * 0.62 + seed + 13, down * 2.7 + (small + hump) * 3) - 0.5;
      light += (0.16 * smoothStep(0.05, 0.004, Math.abs(ridge - 0.03)) - 0.2 * smoothStep(0.045, 0.004, Math.abs(ridge + 0.03))) * smoothStep(0.36, 0.6, grain * 0.4 + ripple * 0.6);
      // Even the deepest shade has its grain.
      light = Math.min(1.12, Math.max(0.12 + 0.6 * (grain - 0.5) + 0.3 * (ripple - 0.5), light));
      let colour = blend(shade, lit, light);
      if (green > 0) {
        const patch = noiseAt(tile, across * 0.5 + seed + 80, down * 1.9 + 33) + (grain - 0.5) * 0.36;
        colour = blend(colour, [grass[0] * (0.5 + 0.8 * light), grass[1] * (0.5 + 0.8 * light), grass[2] * (0.5 + 0.8 * light)], green * smoothStep(0.44, 0.6, patch));
      }
      // Damp and darker earth in the hollows.
      const damp = noiseAt(tile, across * 0.41 + 150, down * 1.3 + seed * 3);
      const dark = 1 - 0.16 * smoothStep(0.5, 0.76, damp * 0.8 + ripple * 0.2);
      const shown = blend([colour[0] * dark, colour[1] * dark, colour[2] * dark], HAZE, haze + (clear - haze) * smoothStep(0, 46, below));
      const spot = (row * canvas.width + column) * 4;
      image.data[spot] = shown[0];
      image.data[spot + 1] = shown[1];
      image.data[spot + 2] = shown[2];
      image.data[spot + 3] = 255 * smoothStep(0, (2 / scale) * Math.sqrt(1 + slope * slope), below);
    }
  }
  pen.putImageData(image, 0, 0);
  picture.pen.drawImage(canvas, left, top, canvas.width / scale, canvas.height / scale);
}

/* ------------------------------------------------------------------ */
/* Plants and cables                                                    */
/* ------------------------------------------------------------------ */

// One tuft of scrub at [across, down], `reach` big: thin bent blades of many shades.
export function paintTuft(pen, random, across, down, reach, colour, light) {
  for (let blade = 0; blade < 18; blade += 1) {
    const foot = across + (random() - 0.5) * reach * 1.7;
    const lean = (random() - 0.5) * 1.1;
    const tall = reach * (0.25 + random() * random() * 0.9);
    const tone = light * (0.4 + random() * 0.8);
    const bend = foot + lean * tall * 0.35;
    drawLine(pen, [[foot, down + (random() - 0.5) * 2], [bend, down - tall * 0.6], [foot + lean * tall, down - tall]], 0.45 + reach * 0.035, inkOf([colour[0] * tone, colour[1] * tone, colour[2] * tone], 0.9));
  }
}

// A leafy bush or a small tree standing on [across, down]: boughs with bunches of
// leaves on them, brighter on the left and on top. `wide` and `tall` are its size.
export function paintBush(pen, random, across, down, wide, tall, colour, light, haze) {
  for (let bough = 0; bough < 7; bough += 1) {
    const side = random() - 0.5;
    drawLine(pen, [[across + side * wide * 0.1, down], [across + side * wide * 0.4, down - tall * 0.4], [across + side * wide * 0.85, down - tall * (0.55 + random() * 0.3)]], 0.9, hazed([colour[0] * 0.4 * light, colour[1] * 0.34 * light, colour[2] * 0.4 * light], haze));
  }
  const bunches = [];
  for (let bunch = 0; bunch < 11; bunch += 1) {
    const turn = random() * Math.PI * 2;
    const out = Math.sqrt(random());
    bunches.push([Math.cos(turn) * out * 0.42, 0.56 + Math.sin(turn) * out * 0.34, 0.1 + random() * 0.14]);
  }
  for (const bunch of bunches) {
    for (let leaf = 0; leaf < 34; leaf += 1) {
      const turn = random() * Math.PI * 2;
      const out = Math.sqrt(random()) * bunch[2];
      const aside = Math.cos(turn) * out;
      const above = Math.sin(turn) * out * 0.7;
      const tone = light * Math.max(0.3, 0.72 + (above * 2.4 - aside * 1.6) / bunch[2] / 5 + (random() - 0.5) * 0.7);
      const place = [across + (bunch[0] + aside) * wide, down - (bunch[1] + above) * tall];
      drawLine(pen, [place, [place[0] + (random() - 0.5) * 2.4, place[1] - random() * 1.8]], 0.8 + random() * 0.6, hazed([colour[0] * tone, colour[1] * tone, colour[2] * tone], haze));
    }
  }
}

// A cable hanging smoothly through `points`.
export function hangCable(pen, points, wide, colour) {
  pen.strokeStyle = colour;
  pen.lineWidth = wide;
  pen.beginPath();
  pen.moveTo(points[0][0], points[0][1]);
  for (let index = 1; index < points.length - 1; index += 1) {
    let end = points[index + 1];
    if (index < points.length - 2) {
      end = [(points[index][0] + end[0]) / 2, (points[index][1] + end[1]) / 2];
    }
    pen.quadraticCurveTo(points[index][0], points[index][1], end[0], end[1]);
  }
  pen.stroke();
}

// A post or pole from `from` to `to`, `wide` thick: a little crooked, lit along its left
// side and dark along its right, with worn and stained lengths.
export function paintPole(pen, random, from, to, wide, colour, haze) {
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const steps = Math.max(2, Math.round(long / 9));
  const places = [];
  for (let step = 0; step <= steps; step += 1) {
    const share = step / steps;
    places.push([from[0] + (to[0] - from[0]) * share + (random() - 0.5) * wide * 0.16, from[1] + (to[1] - from[1]) * share]);
  }
  const cap = pen.lineCap;
  pen.lineCap = "butt";
  for (const part of [[0, 1, 0.42], [-0.13, 0.72, 0.8], [-0.26, 0.34, 1.35]]) {
    drawLine(pen, places.map((place) => { return [place[0] + part[0] * wide, place[1]]; }), wide * part[1], hazed([colour[0] * part[2], colour[1] * part[2], colour[2] * part[2]], haze));
  }
  // Stains and scrapes that run along it.
  for (let stain = 0; stain < long / 3; stain += 1) {
    const share = random() * 0.94;
    const next = Math.min(1, share + (1 + random() * 5) / long);
    const aside = (random() - 0.5) * wide * 0.8;
    const tone = 0.3 + random() * 1.3;
    drawLine(pen, [[from[0] + (to[0] - from[0]) * share + aside, from[1] + (to[1] - from[1]) * share], [from[0] + (to[0] - from[0]) * next + aside, from[1] + (to[1] - from[1]) * next]], Math.max(0.4, wide * 0.15), inkOf(blend([colour[0] * tone, colour[1] * tone * 0.94, colour[2] * tone * 0.9], HAZE, haze), 0.55));
  }
  pen.lineCap = cap;
}

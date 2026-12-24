// Fishing: rock and roots with real relief, for the painted cliffs and banks of the
// Boundless Horizon (see ponds/boundless-horizon-parts.js).
//
// A relief is a picture that also knows how far each of its points stands out of the
// wall. Slabs of rock and round roots are put in one by one and hide what lies
// behind them. The sun is then worked out over the whole of it: which way each part
// faces, what throws a shadow on it and how deep in a gap it lies. So the edges are
// as broken as the rock itself, and no part has a ruled outline.
//
// Places and sizes are in the points of the drawing (see scene-paintings.js), and so
// are heights out of the wall. Colours are written as they should look on the screen.

import { leafAt, noiseAt } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";

// What a point of a relief is made of.
const NOTHING = 0;
export const ROCK = 1;
export const ROOT = 2;

// The way to the sun: right, down (so under 0 is up) and out of the wall.
const TO_SUN = [0.56, -0.52, 0.645];

/* ------------------------------------------------------------------ */
/* Building it up                                                       */
/* ------------------------------------------------------------------ */

// An empty relief for a picture (see openPicture in scene-paintings.js).
export function openRelief(picture, scale) {
  const { width, height } = picture.canvas;
  const count = width * height;
  return {
    width, height, scale, left: picture.left, top: picture.top,
    // How far each point stands out, what it is made of, and which slab or root it
    // belongs to, so that their grain differs.
    out: new Float32Array(count).fill(-60),
    kind: new Uint8Array(count),
    owner: new Uint8Array(count),
    // How far along its root a point lies and how far to its side, for the bark.
    along: new Float32Array(count),
    beside: new Float32Array(count),
  };
}

// Fills everything under a line with rough wall, `outAt(down)` far out, between two
// places across.
export function fillWall(relief, tile, from, to, lineAt, outAt) {
  const { width, height, scale, out, kind } = relief;
  const firstColumn = Math.max(0, Math.round((from - relief.left) * scale));
  const lastColumn = Math.min(width - 1, Math.floor((to - relief.left) * scale));
  // The first row of rock in each column.
  const starts = new Float32Array(width).fill(height);
  let firstRow = height;
  for (let column = firstColumn; column <= lastColumn; column += 1) {
    const across = relief.left + column / scale;
    starts[column] = Math.max(0, (lineAt(across) + 14 * noiseAt(tile, across * 3, 21) - relief.top) * scale);
    firstRow = Math.min(firstRow, Math.ceil(starts[column]));
  }
  for (let row = firstRow; row < height; row += 1) {
    const down = relief.top + row / scale;
    const base = outAt(down);
    for (let column = firstColumn; column <= lastColumn; column += 1) {
      if (row < starts[column]) {
        continue;
      }
      const spot = row * width + column;
      const far = base + 26 * (noiseAt(tile, (relief.left + column / scale) * 0.8, down * 0.16) - 0.5);
      if (far > out[spot]) {
        out[spot] = far;
        kind[spot] = ROCK;
      }
    }
  }
}

// Puts one upright slab of rock in. `slab` holds the middle of its top (`across`,
// `top`), how `wide` and `tall` it is, how far it leans to the right for each point
// down (`lean`), how far `out` it stands, how wide its top is for its width (`blunt`,
// 0 to 1), how much its top slants (`slant`), and a `seed` (0 to 255) of its own.
export function addSlab(relief, tile, slab) {
  const { width, height, scale, out, kind, owner } = relief;
  const { across, top, wide, tall, lean, blunt, slant, seed } = slab;
  const ridge = ((seed * 37) % 100) / 100 - 0.62;
  const flatness = 0.3 + ((seed * 53) % 100) / 200;
  const thick = Math.min(64, wide * 0.42);
  const ragged = Math.min(0.34, 14 / wide + 0.06);
  // The slab isn't straight: it bows to one side.
  const bow = (((seed * 71) % 100) / 100 - 0.5) * Math.min(wide * 0.9, tall * 0.2);
  // How long the splinters of its crown are, and how far down the crown can reach.
  const splinters = Math.min(52, wide * 0.8);
  const deepest = tall * 0.24 * Math.max(0, slant) + splinters + 10;
  const firstRow = Math.max(0, Math.floor((top - relief.top) * scale));
  const lastRow = Math.min(height - 1, Math.ceil((top + tall - relief.top) * scale));
  for (let row = firstRow; row <= lastRow; row += 1) {
    const down = relief.top + row / scale;
    const under = down - top;
    const share = under / tall;
    const middle = across + lean * under + bow * Math.sin(share * 3.1) + (noiseAt(tile, seed * 7.3, down * 0.14) - 0.5) * Math.min(40, wide * 0.5);
    // The top is narrower and broken off, the foot narrows again.
    const spread = blunt + (1 - blunt) * smoothStep(0, 0.42, share + (noiseAt(tile, seed * 3.1, down * 0.3) - 0.5) * 0.2);
    const half = (wide / 2) * spread * (1 - 0.3 * smoothStep(0.7, 1, share));
    const sink = wide * 0.75 * smoothStep(0.55, 1, share) - under * 0.06;
    const firstColumn = Math.max(0, Math.floor((middle - half * 1.2 - relief.left) * scale));
    const lastColumn = Math.min(width - 1, Math.ceil((middle + half * 1.2 - relief.left) * scale));
    for (let column = firstColumn; column <= lastColumn; column += 1) {
      const place = relief.left + column / scale;
      const clean = (place - middle) / half;
      const spot = row * width + column;
      if (slab.out + thick - sink <= out[spot]) {
        continue;
      }
      if (Math.abs(clean) > 1 - ragged && Math.abs(clean + (noiseAt(tile, seed * 11 + place * 0.4, down * 1.1) - 0.5) * 2 * ragged) > 1) {
        continue;
      }
      const side = Math.min(1, Math.max(-1, clean));
      // The broken crown: slanting, with splinters standing up out of it.
      let crown = -99;
      if (under < deepest) {
        crown = tall * 0.12 * slant * (side + 1) + (noiseAt(tile, place * 3.4 + seed * 5, seed + place * 0.7) - 0.12) * splinters;
      }
      if (under < crown) {
        continue;
      }
      let plane = 1 - (ridge - side) / (1 + ridge);
      if (side > ridge) {
        plane = 1 - (side - ridge) / (1 - ridge);
      }
      const round = Math.sqrt(1 - side * side);
      // The crown's upper edge is worn round.
      const worn = thick * 0.5 * smoothStep(9, 0, under - crown);
      const far = slab.out + thick * (round * (1 - flatness) + plane * flatness) - sink - worn;
      if (far > out[spot]) {
        out[spot] = far;
        kind[spot] = ROCK;
        owner[spot] = seed;
      }
    }
  }
}

// Puts a round root in along `points` ([across, down, thickness] each, close
// together), `far` out of the wall in its middle.
export function addRoot(relief, tile, points, far, seed) {
  const { width, height, scale, out, kind, owner, along, beside } = relief;
  let length = 0;
  for (let index = 0; index + 1 < points.length; index += 1) {
    const from = points[index];
    const to = points[index + 1];
    const wayAcross = to[0] - from[0];
    const wayDown = to[1] - from[1];
    const long = Math.max(0.01, Math.hypot(wayAcross, wayDown));
    const reach = Math.max(from[2], to[2]) * 0.62;
    const firstRow = Math.max(0, Math.floor((Math.min(from[1], to[1]) - reach - relief.top) * scale));
    const lastRow = Math.min(height - 1, Math.ceil((Math.max(from[1], to[1]) + reach - relief.top) * scale));
    const firstColumn = Math.max(0, Math.floor((Math.min(from[0], to[0]) - reach - relief.left) * scale));
    const lastColumn = Math.min(width - 1, Math.ceil((Math.max(from[0], to[0]) + reach - relief.left) * scale));
    for (let row = firstRow; row <= lastRow; row += 1) {
      const down = relief.top + row / scale;
      for (let column = firstColumn; column <= lastColumn; column += 1) {
        const across = relief.left + column / scale;
        const share = Math.min(1, Math.max(0, ((across - from[0]) * wayAcross + (down - from[1]) * wayDown) / (long * long)));
        const aside = ((across - from[0]) * -wayDown + (down - from[1]) * wayAcross) / long;
        const away = Math.hypot(across - from[0] - wayAcross * share, down - from[1] - wayDown * share);
        // Lumpy, never a perfect tube.
        const half = ((from[2] + (to[2] - from[2]) * share) / 2) * (0.86 + 0.34 * noiseAt(tile, (length + long * share) * 0.5 + seed * 9, aside * 0.5 + seed));
        if (away >= half) {
          continue;
        }
        const height = far + Math.sqrt(half * half - away * away);
        const spot = row * width + column;
        if (height > out[spot]) {
          out[spot] = height;
          kind[spot] = ROOT;
          owner[spot] = seed;
          along[spot] = length + long * share;
          beside[spot] = aside;
        }
      }
    }
    length += long;
  }
}

/* ------------------------------------------------------------------ */
/* Lighting it                                                          */
/* ------------------------------------------------------------------ */

// Adds the small forms: upright folds, chips and cracks in the rock, grooves along the
// roots.
function roughenRelief(relief, tile) {
  const { width, height, scale, out, kind, owner, along, beside } = relief;
  for (let row = 0; row < height; row += 1) {
    const down = relief.top + row / scale;
    for (let column = 0; column < width; column += 1) {
      const spot = row * width + column;
      if (kind[spot] === NOTHING) {
        continue;
      }
      const across = relief.left + column / scale;
      const seed = owner[spot];
      if (kind[spot] === ROOT) {
        const groove = noiseAt(tile, along[spot] * 0.3 + seed * 31, beside[spot] * 2.4 + 9 * noiseAt(tile, along[spot] * 0.4, seed) + seed * 17);
        out[spot] += 5 * groove + 2.4 * noiseAt(tile, across * 2.6, down * 2.6);
        continue;
      }
      const bend = across + down * (((seed * 43) % 64) / 100 - 0.4) + 5 * Math.sin(across * 0.041 + seed + 0.8 * Math.sin(down * 0.017 + seed)) + 2 * Math.sin(down * 0.031 + across * 0.019 + seed);
      const fold = noiseAt(tile, bend * 0.95 + seed * 41, down * 0.2 + bend * 0.31 + seed * 13);
      const chip = noiseAt(tile, bend * 1.6 + seed * 3 - down * 0.24, down * 0.56 + bend * 0.6 + 90);
      // Chips break off along sharp edges.
      const broken = Math.abs(chip - 0.5);
      out[spot] += 15 * fold + 22 * broken + 3 * noiseAt(tile, across * 1.7 + down * 0.8 + 7, down * 1.3 - across * 1.1);
    }
  }
}

// How far out the wall is on average round each point: a small soft picture of the
// relief, one point to `step` of its own.
function softenRelief(relief, step, reach) {
  const wide = Math.ceil(relief.width / step);
  const high = Math.ceil(relief.height / step);
  let soft = new Float32Array(wide * high);
  for (let row = 0; row < high; row += 1) {
    for (let column = 0; column < wide; column += 1) {
      soft[row * wide + column] = relief.out[row * step * relief.width + Math.min(relief.width - 1, column * step)];
    }
  }
  // Sums along the rows, then along the columns.
  for (const way of [1, wide]) {
    const next = new Float32Array(soft.length);
    for (let row = 0; row < high; row += 1) {
      for (let column = 0; column < wide; column += 1) {
        let total = 0;
        let count = 0;
        for (let away = -reach; away <= reach; away += 1) {
          let inside = column + away >= 0 && column + away < wide;
          if (way !== 1) {
            inside = row + away >= 0 && row + away < high;
          }
          if (inside) {
            total += soft[row * wide + column + away * way];
            count += 1;
          }
        }
        next[row * wide + column] = total / count;
      }
    }
    soft = next;
  }
  return { soft, wide, high };
}

// Looks such a soft picture up between its points.
function averageAt(near, column, row) {
  const { soft, wide, high } = near;
  const left = Math.floor(column);
  const top = Math.floor(row);
  const right = Math.min(wide - 1, left + 1);
  const below = Math.min(high - 1, top + 1);
  const upper = soft[top * wide + left] + (soft[top * wide + right] - soft[top * wide + left]) * (column - left);
  const lower = soft[below * wide + left] + (soft[below * wide + right] - soft[below * wide + left]) * (column - left);
  return upper + (lower - upper) * (row - top);
}

// Lights and colours the whole relief into `data` (red, green, blue and cover for each
// point). `palette` holds the colours of `rock`, `pale` rock, `moss` and `bark`, each as
// [in the dark, how much more in full light]. describe(across, down, place, kind) fills
// `place`: `light` (1 as lit by the sun), `moss` (0 to 1), `ivy` (how thickly leaves
// hang there), `pale` (how bleached), `haze` (0 to 1) and its colour `hazeRed`,
// `hazeGreen`, `hazeBlue`.
export function lightRelief(relief, tile, palette, data, describe) {
  roughenRelief(relief, tile);
  const { width, height, scale, out, kind, owner, along, beside } = relief;
  const step = Math.max(2, Math.round(5 * scale));
  const near = softenRelief(relief, step, 4);
  const { rock, pale, moss, bark } = palette;
  const place = { moss: 0, light: 1, haze: 0, hazeRed: 0, hazeGreen: 0, hazeBlue: 0, pale: 0, ivy: 0 };
  // Where to look for what stands before the sun, and how high it must stand there.
  const looks = [];
  for (const away of [3, 7, 13, 23, 40, 64]) {
    looks.push([Math.round(away * scale * TO_SUN[0] * 1.3), Math.round(away * scale * TO_SUN[1] * 1.3), away * 1.02, 0.1 + 1.6 / away]);
  }
  for (let row = 0; row < height; row += 1) {
    const down = relief.top + row / scale;
    const above = Math.max(0, row - 1) * width;
    const below = Math.min(height - 1, row + 1) * width;
    for (let column = 0; column < width; column += 1) {
      const spot = row * width + column;
      if (kind[spot] === NOTHING) {
        continue;
      }
      const across = relief.left + column / scale;
      const before = Math.max(0, column - 1);
      const after = Math.min(width - 1, column + 1);
      const far = out[spot];
      const slopeAcross = Math.min(3, Math.max(-3, (out[row * width + after] - out[row * width + before]) * 0.5 * scale));
      const slopeDown = Math.min(3, Math.max(-3, (out[below + column] - out[above + column]) * 0.5 * scale));
      const long = 1 / Math.sqrt(1 + slopeAcross * slopeAcross + slopeDown * slopeDown);
      const facing = Math.max(0, (-slopeAcross * TO_SUN[0] - slopeDown * TO_SUN[1] + TO_SUN[2]) * long);
      const up = slopeDown * long;
      // What stands between here and the sun.
      let sun = 1;
      for (let index = 0; index < looks.length && sun > 0 && facing > 0; index += 1) {
        const look = looks[index];
        const lookColumn = Math.min(width - 1, column + look[0]);
        const lookRow = Math.max(0, row + look[1]);
        const over = out[lookRow * width + lookColumn] - far - look[2];
        if (over > 0) {
          sun = Math.min(sun, Math.max(0, 1 - over * look[3]));
        }
      }
      // How deep in a gap it lies.
      const gap = far - averageAt(near, column / step, row / step);
      const open = Math.min(1.12, Math.max(0.2, 0.86 + gap * 0.026));
      describe(across, down, place, kind[spot]);
      const seed = owner[spot];
      const grain = noiseAt(tile, across * 2.1 + down * 0.5 + 11, down * 0.8 - across * 1.2);
      const stain = noiseAt(tile, across * 1.25 + 170, down * 0.1 + 66);
      let lit = (0.2 + 0.86 * facing * (0.16 + 0.84 * sun) + 0.1 * Math.max(0, up)) * open;
      lit = Math.max(0, lit * place.light * (0.68 + 0.5 * grain) * (0.8 + ((seed * 29) % 64) / 200));
      let red;
      let green;
      let blue;
      if (kind[spot] === ROOT) {
        const streak = noiseAt(tile, along[spot] * 0.4 + 60, beside[spot] * 5 + seed * 7);
        const bright = lit * (0.7 + 0.56 * streak);
        red = bark[0][0] + bark[1][0] * bright;
        green = bark[0][1] + bark[1][1] * bright;
        blue = bark[0][2] + bark[1][2] * bright;
      } else {
        // Dark runs of old water down the rock, and slabs that differ a little.
        const wet = 1 - 0.42 * smoothStep(0.56, 0.78, stain);
        const warm = ((seed * 17) % 50) / 50 - 0.5;
        const bright = lit * wet;
        red = rock[0][0] + rock[1][0] * bright * (1 + 0.12 * warm);
        green = rock[0][1] + rock[1][1] * bright;
        blue = rock[0][2] + rock[1][2] * bright * (1 - 0.16 * warm);
        red += (pale[0][0] + pale[1][0] * bright - red) * place.pale;
        green += (pale[0][1] + pale[1][1] * bright - green) * place.pale;
        blue += (pale[0][2] + pale[1][2] * bright - blue) * place.pale;
      }
      // Moss lies on whatever faces up, and in patches; leaves hang in curtains.
      const patch = noiseAt(tile, across * 0.6 + down * 0.1 + 140, down * 0.44 + 25);
      let wanted = place.moss + 0.62 * Math.max(-0.35, up) + 0.72 * (patch - 0.5) + 0.12 * Math.min(1, gap * 0.05);
      if (place.ivy > 0) {
        const strand = noiseAt(tile, across * 3.3 + 20, down * 0.3 + 11);
        wanted = Math.max(wanted, place.ivy + 0.7 * (strand - 0.5) + 0.3 * (patch - 0.5));
      }
      if (wanted > 0.26) {
        const leaf = leafAt(tile, across * 1.5, down * 1.25);
        // Single leaves, each with a tone of its own and darker toward its foot.
        const leafRow = (down + 9 * leaf) / 3;
        const leafColumn = Math.floor((across + 11 * patch) / 3.3 + 0.5 * (Math.floor(leafRow) % 2));
        const chance = Math.abs(Math.sin(leafColumn * 12.99 + Math.floor(leafRow) * 78.23) * 43758.5) % 1;
        const low = leafRow - Math.floor(leafRow);
        const aside = Math.abs((across + 11 * patch) / 3.3 + 0.5 * (Math.floor(leafRow) % 2) - leafColumn - 0.5);
        const single = (0.5 + 0.95 * chance * (1.25 - 0.7 * low)) * (1.16 - 1.1 * aside * (0.3 + low));
        const mossy = smoothStep(0.44, 0.56, wanted + 0.42 * (leaf - 0.5));
        const bright = Math.min(1.1, (0.1 + 0.95 * lit) * (0.34 + 1.05 * leaf) * single);
        red += (moss[0][0] + moss[1][0] * bright * (0.82 + 0.4 * patch) - red) * mossy;
        green += (moss[0][1] + moss[1][1] * bright - green) * mossy;
        blue += (moss[0][2] + moss[1][2] * bright - blue) * mossy;
      }
      // Edges against the open are softened, so they don't look cut out.
      const edges = Number(kind[row * width + before] === NOTHING) + Number(kind[row * width + after] === NOTHING) + Number(kind[above + column] === NOTHING) + Number(kind[below + column] === NOTHING);
      data[spot * 4] = red + (place.hazeRed - red) * place.haze;
      data[spot * 4 + 1] = green + (place.hazeGreen - green) * place.haze;
      data[spot * 4 + 2] = blue + (place.hazeBlue - blue) * place.haze;
      data[spot * 4 + 3] = 255 - 62 * edges;
    }
  }
}

// Gives an open point beside rock a little of its colour and cover.
function softenOutline(relief, data, spot) {
  const { width, kind } = relief;
  let count = 0;
  const total = [0, 0, 0];
  for (const next of [spot - 1, spot + 1, spot - width, spot + width]) {
    if (kind[next] !== NOTHING) {
      count += 1;
      for (let part = 0; part < 3; part += 1) {
        total[part] += data[next * 4 + part];
      }
    }
  }
  if (count > 0) {
    for (let part = 0; part < 3; part += 1) {
      data[spot * 4 + part] = total[part] / count;
    }
    data[spot * 4 + 3] = 58 * count;
  }
}

// Softens the steps where one slab stands before another, like the edge smoothing of
// the solid shapes: each point there takes on some of the colours round it, and the
// outline against the open gets a thin half-clear rim.
function softenEdges(relief, data) {
  const { width, height, out, kind } = relief;
  const limit = 4 / relief.scale;
  for (let row = 1; row + 1 < height; row += 1) {
    for (let column = 1; column + 1 < width; column += 1) {
      const spot = row * width + column;
      const far = out[spot];
      if (kind[spot] === NOTHING) {
        softenOutline(relief, data, spot);
        continue;
      }
      if (Math.abs(out[spot + 1] - far) < limit && Math.abs(out[spot - 1] - far) < limit && Math.abs(out[spot + width] - far) < limit && Math.abs(out[spot - width] - far) < limit) {
        continue;
      }
      if (kind[spot + 1] === NOTHING || kind[spot - 1] === NOTHING || kind[spot + width] === NOTHING || kind[spot - width] === NOTHING) {
        continue;
      }
      for (let part = spot * 4; part < spot * 4 + 3; part += 1) {
        data[part] = data[part] * 0.44 + (data[part - 4] + data[part + 4] + data[part - width * 4] + data[part + width * 4]) * 0.14;
      }
    }
  }
}

// Paints a finished relief on its picture.
export function paintRelief(picture, relief, tile, palette, describe) {
  const canvas = document.createElement("canvas");
  canvas.width = relief.width;
  canvas.height = relief.height;
  const pen = canvas.getContext("2d");
  const image = pen.createImageData(relief.width, relief.height);
  lightRelief(relief, tile, palette, image.data, describe);
  softenEdges(relief, image.data);
  pen.putImageData(image, 0, 0);
  picture.pen.drawImage(canvas, picture.left, picture.top, picture.right - picture.left, picture.bottom - picture.top);
}

/* ------------------------------------------------------------------ */
/* Whole walls                                                          */
/* ------------------------------------------------------------------ */

// Fills a wall with slabs of every size. `wall` holds `lineAt(across)` (its top edge),
// `foot` (how far down it goes), `from` and `to` (its ends), `sizeAt(across)`, how
// `tall` its slabs are for their width, how far `out` it stands, and
// isHidden(across, foot), if given, which to leave out.
export function addWall(relief, tile, random, wall) {
  const { lineAt, foot, from, to, sizeAt, tall, isHidden } = wall;
  fillWall(relief, tile, from, to, (across) => { return lineAt(across) + 16 * Math.sqrt(sizeAt(across)); }, (down) => { return wall.out - 14 + 0.05 * (down - lineAt((from + to) / 2)); });
  // Each kind: how wide, how much longer than wide, how close together across and down,
  // and how far out it stands. The foremost go in first, as what they hide is then quick.
  const kinds = [[17, 5, 1.1, 0.95, 20], [40, 4.4, 0.56, 0.6, 10], [92, 3.6, 0.5, 0.52, 0]];
  for (const kind of kinds) {
    let across = from;
    while (across < to) {
      const size = sizeAt(across);
      const line = lineAt(across);
      const long = kind[0] * kind[1] * tall * Math.pow(size, 0.85);
      let down = line - 2;
      while (down < foot) {
        const wide = kind[0] * size * (0.5 + random() * random() * 1.6);
        // Neighbours lean much the same way, which changes along the wall.
        const sway = (noiseAt(tile, across * 0.16 + 19, down * 0.12) - 0.55) * 1.1;
        const slab = {
          across: across + (random() - 0.5) * wide, top: down + (random() - 0.2) * long * 0.22, wide, tall: long * (0.6 + random() * 0.8),
          lean: sway + (random() - 0.5) * 0.24, blunt: 0.25 + random() * 0.6, slant: (random() - 0.5) * 1.5,
          out: wall.out + kind[4] + random() * 20 + 40 * (noiseAt(tile, across * 0.3 + 70, down * 0.13) - 0.5) + 0.05 * (down - line), seed: Math.floor(random() * 256),
        };
        // None may stand higher than the drawn edge of the wall does there.
        const limit = Math.min(lineAt(slab.across), lineAt(slab.across + wide * 0.3) + 10, lineAt(slab.across - wide * 0.3) + 10);
        slab.top = Math.max(slab.top, limit);
        if (isHidden === undefined || !isHidden(slab.across, slab.top + slab.tall)) {
          addSlab(relief, tile, slab);
        }
        down += long * kind[3] * (0.6 + random() * 0.7);
      }
      across += kind[0] * size * kind[2] * (0.6 + random() * 0.8);
    }
  }
}

// Stands splinters along the broken top edge of a wall: a tall one on each peak of its
// line (`rows` of [across, down]) and short ones between them.
export function addCrest(relief, tile, random, wall, rows) {
  for (let index = 1; index + 1 < rows.length; index += 1) {
    const [across, down] = rows[index];
    if (wall.isHidden !== undefined && wall.isHidden(across, down + 200)) {
      continue;
    }
    const rise = Math.min(rows[index - 1][1], rows[index + 1][1]) - down;
    const wide = Math.min(90, (rows[index + 1][0] - rows[index - 1][0]) * (0.62 + random() * 0.3));
    if (rise > 4) {
      addSlab(relief, tile, { across, top: down - wide * 0.1, wide, tall: Math.max(70, rise * 2.4 + 40), lean: (random() - 0.4) * 0.12, blunt: 0.1 + random() * 0.16, slant: (random() - 0.5) * 0.7, out: wall.out + 12 + random() * 14, seed: Math.floor(random() * 256) });
    }
    if (random() < 0.7) {
      const small = wide * (0.3 + random() * 0.4);
      addSlab(relief, tile, { across: across + (random() - 0.5) * wide * 1.3, top: wall.lineAt(across) + random() * 14, wide: small, tall: small * (2.6 + random() * 2.4), lean: (random() - 0.55) * 0.3, blunt: 0.16 + random() * 0.4, slant: (random() - 0.5) * 1.4, out: wall.out + 24 + random() * 14, seed: Math.floor(random() * 256) });
    }
  }
}

// Fishing: rock, moss and roots, painted on canvases for the ponds whose far
// scenery is painted (see scene-paintings.js).

import { drawLine, fillShape } from "./scene-paintings.js";
import { smoothStep } from "./scene-terrain.js";

/* ------------------------------------------------------------------ */
/* Rock                                                                 */
/* ------------------------------------------------------------------ */

export const TILE_SIZE = 256;

// A square of soft noise (0 to 1) that repeats without a seam, with four lumps
// across it at its coarsest: quick to look up, unlike working noise out anew.
export function makeNoiseTile(random) {
  const tile = new Float32Array(TILE_SIZE * TILE_SIZE);
  let strength = 0.5;
  let total = 0;
  for (let cells = 4; cells <= 64; cells *= 2) {
    const grid = new Float32Array(cells * cells);
    for (let index = 0; index < grid.length; index += 1) {
      grid[index] = random();
    }
    for (let row = 0; row < TILE_SIZE; row += 1) {
      const down = (row / TILE_SIZE) * cells;
      const top = Math.floor(down);
      const blendDown = smoothStep(0, 1, down - top);
      for (let column = 0; column < TILE_SIZE; column += 1) {
        const across = (column / TILE_SIZE) * cells;
        const left = Math.floor(across);
        const blend = smoothStep(0, 1, across - left);
        const right = (left + 1) % cells;
        const below = (top + 1) % cells;
        const high = grid[top * cells + left] * (1 - blend) + grid[top * cells + right] * blend;
        const low = grid[below * cells + left] * (1 - blend) + grid[below * cells + right] * blend;
        tile[row * TILE_SIZE + column] += (high * (1 - blendDown) + low * blendDown) * strength;
      }
    }
    total += strength;
    strength *= 0.55;
  }
  for (let index = 0; index < tile.length; index += 1) {
    tile[index] = Math.min(1, Math.max(0, (tile[index] / total - 0.5) * 1.5 + 0.5));
  }
  return tile;
}

// Looks a noise tile up at a place, smoothly.
export function noiseAt(tile, across, down) {
  const column = Math.floor(across);
  const row = Math.floor(down);
  const blend = across - column;
  const blendDown = down - row;
  const left = column & 255;
  const right = (column + 1) & 255;
  const top = (row & 255) * TILE_SIZE;
  const below = ((row + 1) & 255) * TILE_SIZE;
  return (tile[top + left] * (1 - blend) + tile[top + right] * blend) * (1 - blendDown) + (tile[below + left] * (1 - blend) + tile[below + right] * blend) * blendDown;
}

// Leaves: noise fine enough to read as a mat of them, made of two lookups at odd
// angles so the tile's repeat never shows.
export function leafAt(tile, across, down) {
  const one = noiseAt(tile, across * 3.1 + down * 1.7 + 9, down * 2.9 - across * 1.3 + 50);
  const two = noiseAt(tile, across * 1.9 - down * 2.3 + 120, down * 1.8 + across * 2.1 + 14);
  return one * 0.5 + two * 0.5;
}

// A grey, `share` of the way from black to white.
export function grey(share) {
  const level = Math.round(Math.min(1, Math.max(0, share)) * 255);
  return "rgb(" + level + "," + level + "," + level + ")";
}

// Paints one splinter of rock standing up from below, as how brightly it is lit
// (black to white): a dark side on the left, a broad face on the right split into
// planes, a bright edge between them, and a foot that sinks into shade.
function paintSplinter(pen, random, across, top, wide, tall) {
  const lean = (random() - 0.62) * wide * 0.7;
  const blunt = 0.36 + random() * 0.5;
  const ridgeShare = 0.18 + random() * 0.2;
  const left = [];
  const edge = [];
  const right = [];
  const steps = 5;
  for (let step = 0; step <= steps; step += 1) {
    const share = step / steps;
    const spread = blunt + (1 - blunt) * Math.min(1, share * 2.4);
    const middle = across + lean * (1 - share);
    const half = (wide / 2) * spread;
    left.push([middle - half + (random() - 0.5) * wide * 0.14, top + tall * share + (random() * 0.12 + 0.05) * tall * (1 - share) * 0.7]);
    edge.push([middle - half + wide * spread * ridgeShare + (random() - 0.5) * wide * 0.12, top + tall * share]);
    right.push([middle + half + (random() - 0.5) * wide * 0.14, top + tall * share + random() * 0.16 * tall * (1 - share)]);
  }
  const tone = 0.5 + random() * 0.24;
  const side = pen.createLinearGradient(0, top, 0, top + tall);
  side.addColorStop(0, grey(tone * 0.6));
  side.addColorStop(1, grey(0.05));
  fillShape(pen, left.concat(edge.slice().reverse()), side);
  const face = pen.createLinearGradient(across - wide * 0.3, top, across + wide * 0.5, top + tall);
  face.addColorStop(0, grey(tone + 0.2));
  face.addColorStop(0.3, grey(tone + 0.04));
  face.addColorStop(0.72, grey(tone * 0.72));
  face.addColorStop(1, grey(tone * 0.24));
  fillShape(pen, edge.concat(right.slice().reverse()), face);
  // Planes broken out of the face, and cracks down it.
  const planes = 2 + Math.floor(random() * 3);
  for (let plane = 0; plane < planes; plane += 1) {
    const from = random() * 0.62;
    const to = from + 0.12 + random() * 0.3;
    const start = 0.15 + random() * 0.5;
    const end = start + 0.2 + random() * 0.45;
    const points = [];
    for (const corner of [[from, start], [from + random() * 0.06, Math.min(1, end)], [to, Math.min(1, end) - random() * 0.12], [to + random() * 0.1, start + random() * 0.14]]) {
      const row = corner[0] * steps;
      const low = Math.min(steps - 1, Math.floor(row));
      const blend = Math.min(1, row - low);
      const lineLeft = edge[low][0] + (edge[low + 1][0] - edge[low][0]) * blend;
      const lineRight = right[low][0] + (right[low + 1][0] - right[low][0]) * blend;
      points.push([lineLeft + (lineRight - lineLeft) * corner[1], top + tall * corner[0]]);
    }
    if (random() < 0.5) {
      fillShape(pen, points, "rgba(255, 255, 255, " + (0.05 + random() * 0.1) + ")");
    } else {
      fillShape(pen, points, "rgba(0, 0, 0, " + (0.1 + random() * 0.2) + ")");
    }
  }
  drawLine(pen, edge, Math.max(0.8, wide * 0.022), "rgba(255, 255, 255, 0.2)");
  for (let crack = 0; crack < 3; crack += 1) {
    const start = 0.1 + random() * 0.8;
    const points = [];
    for (let step = 1; step < steps; step += 1) {
      points.push([edge[step][0] + (right[step][0] - edge[step][0]) * start + (random() - 0.5) * wide * 0.07, edge[step][1]]);
    }
    drawLine(pen, points, Math.max(0.7, wide * 0.016), "rgba(0, 0, 0, 0.4)");
  }
}

// Fills a wall with splinters, back to front. `rows` lists what to paint:
// `lineAt(across)` gives the wall's top edge, `foot` how far down it goes,
// `from` and `to` its ends, `sizeAt(across)` the size of its splinters, `tall` how
// long they are for that, and isHidden(across, foot), if given, which to leave out.
export function paintWallLight(pen, random, rows) {
  for (const wall of rows) {
    const splinters = [];
    for (const kind of [[104, 330, 0.62, 0.42], [58, 180, 0.7, 0.6], [24, 90, 1.5, 1.5]]) {
      let across = wall.from;
      while (across < wall.to) {
        const size = wall.sizeAt(across);
        const wide = kind[0] * size;
        const tall = kind[1] * Math.sqrt(size) * wall.tall;
        const line = wall.lineAt(across);
        for (let down = line - tall * 0.03; down < wall.foot; down += tall * kind[3] * (0.7 + random() * 0.6)) {
          splinters.push([across + (random() - 0.5) * wide * 0.9, Math.max(line - 6, down + (random() - 0.5) * tall * 0.3), wide * (0.7 + random() * 0.8), tall * (0.7 + random() * 0.7)]);
        }
        across += wide * kind[2];
      }
    }
    splinters.sort((first, second) => {
      return first[1] + first[3] * 0.5 - second[1] - second[3] * 0.5;
    });
    for (const splinter of splinters) {
      if (wall.isHidden !== undefined && wall.isHidden(splinter[0], splinter[1] + splinter[3])) {
        continue;
      }
      paintSplinter(pen, random, splinter[0], splinter[1], splinter[2], splinter[3]);
    }
  }
}

// Paints rock and moss over a picture. `palette` holds the colours of `rock`, of
// `pale` rock and of `moss`, each as [in the dark, how much more in full light]
// with red, green and blue. drawLight(pen) paints how brightly each part is lit,
// black to white (see paintWallLight). describe(across, down, place) fills `place`
// for each point and returns how much of it is rock (0 to 1): `moss` (how mossy, 0
// to 1), `light` (1 as lit by the sun), `haze` (0 to 1) of the colour `hazeRed`,
// `hazeGreen`, `hazeBlue`, and `pale` (how bare and bleached).
export function paintRock(picture, scale, tile, palette, drawLight, describe) {
  const { rock, pale, moss } = palette;
  const canvas = document.createElement("canvas");
  canvas.width = picture.canvas.width;
  canvas.height = picture.canvas.height;
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  pen.fillStyle = grey(0.12);
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.setTransform(scale, 0, 0, scale, -picture.left * scale, -picture.top * scale);
  drawLight(pen);
  const image = pen.getImageData(0, 0, canvas.width, canvas.height);
  const place = { moss: 0, light: 1, haze: 0, hazeRed: 0, hazeGreen: 0, hazeBlue: 0, pale: 0 };
  const step = 1 / scale;
  for (let row = 0; row < canvas.height; row += 1) {
    const down = picture.top + row * step;
    for (let column = 0; column < canvas.width; column += 1) {
      const across = picture.left + column * step;
      const spot = (row * canvas.width + column) * 4;
      const cover = describe(across, down, place);
      if (cover <= 0) {
        image.data[spot + 3] = 0;
        continue;
      }
      // Grain runs down the rock.
      const streak = noiseAt(tile, across * 1.9 + down * 0.16, down * 0.24 + 40);
      const grain = noiseAt(tile, across * 4.3 + 11, down * 2.2 - across * 0.7);
      // Small upright folds, lit from the right like the splinters.
      const lean = across + down * 0.13 + 22 * noiseAt(tile, across * 0.2, down * 0.17 + 5);
      const fold = noiseAt(tile, lean * 0.86 + 60, down * 0.19 + 40) - noiseAt(tile, lean * 0.86 + 63.5, down * 0.19 + 39);
      const chip = noiseAt(tile, lean * 2.4 + 17, down * 0.7 + 90) - noiseAt(tile, lean * 2.4 + 20, down * 0.7 + 88);
      const lit = Math.max(0, (image.data[spot] / 255) * place.light * (0.62 + 0.4 * streak + 0.36 * grain + 1.5 * fold + 1.15 * chip));
      let red = rock[0][0] + rock[1][0] * lit;
      let green = rock[0][1] + rock[1][1] * lit;
      let blue = rock[0][2] + rock[1][2] * lit;
      red += (pale[0][0] + pale[1][0] * lit - red) * place.pale;
      green += (pale[0][1] + pale[1][1] * lit - green) * place.pale;
      blue += (pale[0][2] + pale[1][2] * lit - blue) * place.pale;
      // Moss lies in patches with leafy edges.
      const patch = noiseAt(tile, across * 0.55 + down * 0.12 + 140, down * 0.42 + 25);
      const leafiness = patch + 0.16 * (lit - 0.4);
      let leaf = 0;
      let mossy = 0;
      if (leafiness > 0.77 - place.moss) {
        leaf = leafAt(tile, across, down);
        mossy = smoothStep(1.02 - place.moss, 1.1 - place.moss, leafiness + 0.5 * (leaf - 0.5));
      }
      if (mossy > 0) {
        const bright = (0.2 + 0.95 * lit) * (0.5 + leaf);
        red += (moss[0][0] + moss[1][0] * bright - red) * mossy;
        green += (moss[0][1] + moss[1][1] * bright - green) * mossy;
        blue += (moss[0][2] + moss[1][2] * bright - blue) * mossy;
      }
      image.data[spot] = red + (place.hazeRed - red) * place.haze;
      image.data[spot + 1] = green + (place.hazeGreen - green) * place.haze;
      image.data[spot + 2] = blue + (place.hazeBlue - blue) * place.haze;
      image.data[spot + 3] = cover * 255;
    }
  }
  pen.putImageData(image, 0, 0);
  picture.pen.drawImage(canvas, picture.left, picture.top, picture.right - picture.left, picture.bottom - picture.top);
}

// Straight steps between rows of [across, value].
export function stepBetween(rows, across) {
  if (across <= rows[0][0]) {
    return rows[0][1];
  }
  for (let index = 1; index < rows.length; index += 1) {
    if (across <= rows[index][0]) {
      const share = (across - rows[index - 1][0]) / (rows[index][0] - rows[index - 1][0]);
      return rows[index - 1][1] + (rows[index][1] - rows[index - 1][1]) * share;
    }
  }
  return rows[rows.length - 1][1];
}

// Works a line out once for each column of a picture, so it needn't be worked out
// for every point. Returns a function that looks it up.
export function lineOf(picture, scale, valueAt) {
  const values = new Float32Array(picture.canvas.width);
  for (let column = 0; column < values.length; column += 1) {
    values[column] = valueAt(picture.left + column / scale);
  }
  return function valueOn(across) {
    return values[Math.round((across - picture.left) * scale)];
  };
}

/* ------------------------------------------------------------------ */
/* Roots                                                                */
/* ------------------------------------------------------------------ */

// Points along a smooth curve through `path` ([across, down, thickness] each).
export function curveThrough(path, steps) {
  const points = [];
  for (let index = 0; index + 1 < path.length; index += 1) {
    const before = path[Math.max(0, index - 1)];
    const from = path[index];
    const to = path[index + 1];
    const after = path[Math.min(path.length - 1, index + 2)];
    for (let step = 0; step < steps; step += 1) {
      const share = step / steps;
      const point = [];
      for (let axis = 0; axis < 3; axis += 1) {
        point.push(0.5 * (2 * from[axis] + (to[axis] - before[axis]) * share + (2 * before[axis] - 5 * from[axis] + 4 * to[axis] - after[axis]) * share * share + (3 * from[axis] - before[axis] - 3 * to[axis] + after[axis]) * share * share * share));
      }
      points.push(point);
    }
  }
  points.push(path[path.length - 1]);
  return points;
}

// Paints one smooth thick root along `path`, `light` bright, with moss on its
// back, bare grooved bark below and a fringe of moss hanging from it. `look` holds
// its `colours` from the lit side round to the dark one, the colour of the
// `fringe`, the way `towardLight` ([across, down], about 1 long), and how deep its
// `grooves` are (0 to 1). `isLying` is for roots that lie nearly level: their bark
// runs straight below their back.
export function paintRoot(pen, random, tile, path, light, look) {
  const { colours, fringe, towardLight, grooves, isLying } = look;
  const points = curveThrough(path, 14);
  let widest = 0;
  for (const point of path) {
    widest = Math.max(widest, point[2]);
  }
  let strips = Math.min(70, Math.max(22, Math.round(widest / 3.2)));
  if (isLying) {
    strips = 22;
  }
  // Which way is out of the root at each point: its lower side, or its right one
  // where it stands upright, without changing sides along the way.
  const whole = [points[points.length - 1][0] - points[0][0], points[points.length - 1][1] - points[0][1]];
  let last = [-whole[1], whole[0]];
  if (last[1] < 0 || (last[1] === 0 && last[0] < 0)) {
    last = [whole[1], -whole[0]];
  }
  const ways = points.map((point, index) => {
    if (isLying) {
      return [0, 1];
    }
    const before = points[Math.max(0, index - 1)];
    const after = points[Math.min(points.length - 1, index + 1)];
    const long = Math.max(0.001, Math.hypot(after[0] - before[0], after[1] - before[1]));
    let way = [-(after[1] - before[1]) / long, (after[0] - before[0]) / long];
    if (way[0] * last[0] + way[1] * last[1] < 0) {
      way = [-way[0], -way[1]];
    }
    last = way;
    return way;
  });
  pen.lineCap = "butt";
  for (let strip = 0; strip < strips; strip += 1) {
    const share = strip / (strips - 1);
    for (let index = 0; index + 1 < points.length; index += 1) {
      const from = points[index];
      const to = points[index + 1];
      const way = ways[index];
      const next = ways[index + 1];
      const wide = (from[2] + to[2]) / 2;
      const away = -(way[0] * towardLight[0] + way[1] * towardLight[1]);
      // Bark runs along the root in grooves; moss is mottled.
      const mottle = noiseAt(tile, index * 2.2 + path[0][0], share * 46 + path[0][1]);
      const spot = Math.min(colours.length - 1.001, Math.max(0, (0.5 + (share - 0.5) * away + (mottle - 0.5) * 0.34) * (colours.length - 1)));
      const low = colours[Math.floor(spot)];
      const high = colours[Math.floor(spot) + 1];
      let tone = light * (0.66 + 0.68 * noiseAt(tile, index * 9 + path[0][1], share * 120));
      if (grooves > 0) {
        const twist = noiseAt(tile, index * 1.7 + path[0][1], share * 9 + path[0][0]) * 14;
        const groove = noiseAt(tile, index * 1.3 + 40, share * widest * 0.9 + twist + path[0][0]) - noiseAt(tile, index * 1.3 + 40, share * widest * 0.9 + twist + path[0][0] + 3);
        tone *= Math.max(0.2, 1 + grooves * 3.4 * groove);
      }
      const colour = [];
      for (let part = 0; part < 3; part += 1) {
        colour.push(Math.round((low[part] + (high[part] - low[part]) * (spot - Math.floor(spot))) * tone));
      }
      if (isLying) {
        const offset = (share - 0.5) * wide;
        drawLine(pen, [[from[0], from[1] + offset], [to[0] + 0.6, to[1] + offset]], wide / strips + 1.2, "rgb(" + colour.join(",") + ")");
        continue;
      }
      const start = (share - 0.5) * from[2];
      const end = (share - 0.5) * to[2];
      drawLine(pen, [[from[0] + way[0] * start, from[1] + way[1] * start], [to[0] + next[0] * end + (to[0] - from[0]) * 0.08, to[1] + next[1] * end + (to[1] - from[1]) * 0.08]], wide / strips + 1.2, "rgb(" + colour.join(",") + ")");
    }
  }
  // Moss hanging from the underside in threads.
  for (let index = 2; index < points.length - 2; index += 1) {
    const point = points[index];
    if (noiseAt(tile, index * 6 + path[0][0], 33) > 0.56) {
      for (let thread = 0; thread < 5; thread += 1) {
        const across = point[0] + (random() - 0.5) * 14;
        const from = point[1] + point[2] * (0.1 + random() * 0.35);
        const tone = light * (0.5 + random() * 0.6);
        drawLine(pen, [[across, from], [across + (random() - 0.5) * 3, from + (0.2 + random() * 0.6) * Math.min(40, point[2] * 0.6)]], 1.2 + random() * 1.6, "rgba(" + Math.round(fringe[0] * tone) + ", " + Math.round(fringe[1] * tone) + ", " + Math.round(fringe[2] * tone) + ", 0.8)");
      }
    }
  }
}

// Goes over everything painted so far with leaves: green parts break up into a
// mat of them, bare parts get grain. A part counts as green when it has more green
// than `redShare` of its red and `blueShare` of its blue. Too fine to show at low
// quality.
export function roughen(picture, scale, tile, redShare, blueShare) {
  const { canvas, pen } = picture;
  const image = pen.getImageData(0, 0, canvas.width, canvas.height);
  for (let row = 0; row < canvas.height; row += 1) {
    const down = picture.top + row / scale;
    for (let column = 0; column < canvas.width; column += 1) {
      const spot = (row * canvas.width + column) * 4;
      if (image.data[spot + 3] === 0) {
        continue;
      }
      const across = picture.left + column / scale;
      const green = smoothStep(8, 34, image.data[spot + 1] - Math.max(image.data[spot] * redShare, image.data[spot + 2] * blueShare));
      const tone = 1 + (leafAt(tile, across * 1.2, down * 1.2) - 0.5) * (0.3 + 0.7 * green);
      image.data[spot] *= tone;
      image.data[spot + 1] *= tone;
      image.data[spot + 2] *= tone;
    }
  }
  pen.putImageData(image, 0, 0);
}

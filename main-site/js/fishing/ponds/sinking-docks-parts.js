// Fishing: the painted parts of the Sinking Docks (see ponds/sinking-docks.js).
//
// The far rigs and the Arcology's dome are painted here on canvases, in the
// places of a drawing 1920 wide and 1080 high: the view over the sea from the
// edge of the Stormvogel. placeInShot() turns a place in that drawing into a
// place in the world, so each picture stands where it belongs at its own depth.
// Colours are written as they should look on the screen.

import { fractalNoise, smoothStep } from "../scene-terrain.js";

/* ------------------------------------------------------------------ */
/* The drawing's place in the world                                     */
/* ------------------------------------------------------------------ */

// Where the player's eye is over x 0, how far the camera tips down (the same
// as `cameraPitch` in the look file), and how wide and high it sees.
const EYE_HEIGHT = 1.7;
const EYE_Z = 0.2;
const CAMERA_PITCH = -0.05;
const HALF_HEIGHT = Math.tan((31 * Math.PI) / 180);
const HALF_WIDTH = (HALF_HEIGHT * 16) / 9;

// How large the drawing is shown, its middle, and the line in it that comes to
// SEA_SHARE of the way down the picture.
const SHOT_SCALE = 0.62;
const SHOT_MIDDLE = 930;
const SHOT_SEA = 800;
const SEA_SHARE = 0.44;

// The world place [x, y, z] of a place in the drawing, `depth` metres out.
export function placeInShot(across, down, depth) {
  const right = (((across - SHOT_MIDDLE) / 1920) * SHOT_SCALE) * 2 * HALF_WIDTH;
  const up = (1 - 2 * (SEA_SHARE + ((down - SHOT_SEA) / 1080) * SHOT_SCALE)) * HALF_HEIGHT;
  const rise = up * Math.cos(CAMERA_PITCH) + Math.sin(CAMERA_PITCH);
  const forward = Math.cos(CAMERA_PITCH) - up * Math.sin(CAMERA_PITCH);
  return [(right / forward) * depth, EYE_HEIGHT + (rise / forward) * depth, EYE_Z - depth];
}

/* ------------------------------------------------------------------ */
/* Pictures                                                             */
/* ------------------------------------------------------------------ */

// A blank picture of the part of the drawing from (left, top) to (right,
// bottom), with `scale` canvas points to each of the drawing's. Its pen works in
// the drawing's own places.
function openPicture(left, top, right, bottom, scale) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round((right - left) * scale);
  canvas.height = Math.round((bottom - top) * scale);
  const pen = canvas.getContext("2d");
  pen.setTransform(scale, 0, 0, scale, -left * scale, -top * scale);
  return { canvas, pen, left, top, right, bottom };
}

// Finishes a picture: lets its left and right ends fade out when `fade` (in the
// drawing's points) is over 0, then lays a thin veil of the haze's colour under
// everything, so the edges of what is painted blend into haze and not into
// black. The material takes the veil away again (VEIL in sinking-docks.js).
function finishPicture(picture, fade) {
  const { pen, left, top, right, bottom } = picture;
  pen.save();
  if (fade > 0) {
    pen.globalCompositeOperation = "destination-out";
    for (const side of [[left, left + fade], [right, right - fade]]) {
      const shade = pen.createLinearGradient(side[0], 0, side[1], 0);
      shade.addColorStop(0, "rgba(0, 0, 0, 1)");
      shade.addColorStop(1, "rgba(0, 0, 0, 0)");
      pen.fillStyle = shade;
      pen.fillRect(Math.min(side[0], side[1]), top, fade, bottom - top);
    }
  }
  pen.globalCompositeOperation = "destination-over";
  pen.fillStyle = "rgba(92, 146, 134, 0.08)";
  pen.fillRect(left, top, right - left, bottom - top);
  pen.restore();
  return picture;
}

// Fills the outline through `points` ([across, down] each).
function fillShape(pen, points, colour) {
  pen.fillStyle = colour;
  pen.beginPath();
  for (const point of points) {
    pen.lineTo(point[0], point[1]);
  }
  pen.closePath();
  pen.fill();
}

// Draws a line through `points`.
function drawLine(pen, points, width, colour) {
  pen.strokeStyle = colour;
  pen.lineWidth = width;
  pen.beginPath();
  for (const point of points) {
    pen.lineTo(point[0], point[1]);
  }
  pen.stroke();
}

// The place `along` (0 left to 1 right) and `down` (0 top to 1 bottom) on a
// wall given as [top left, top right, bottom right, bottom left].
function onWall(wall, along, down) {
  const place = [];
  for (let axis = 0; axis < 2; axis += 1) {
    const top = wall[0][axis] + (wall[1][axis] - wall[0][axis]) * along;
    const bottom = wall[3][axis] + (wall[2][axis] - wall[3][axis]) * along;
    place.push(top + (bottom - top) * down);
  }
  return place;
}

// Fills the part of a wall between two shares along and two shares down.
function fillOnWall(pen, wall, from, to, top, bottom, colour) {
  fillShape(pen, [onWall(wall, from, top), onWall(wall, to, top), onWall(wall, to, bottom), onWall(wall, from, bottom)], colour);
}

// Paints one worn steel wall: uneven plates with dark seams, dirt that has run
// down from them, blotches and chipped paint. `options` holds `columns` and
// `rows` of plates, `dirt` (0 to 1), `streaks` (how many runs), `streakWide`
// (how wide they are, as a share of the wall), `thinnest` (the thinnest a seam
// may be drawn), `grime` and
// `rust` (their colours as "r, g, b") and `foot` (how dark it gets at its foot).
function paintWall(pen, random, wall, colour, options) {
  const size = Math.hypot(wall[1][0] - wall[0][0], wall[1][1] - wall[0][1]) + 1;
  const height = Math.hypot(wall[3][0] - wall[0][0], wall[3][1] - wall[0][1]) + 1;
  const { columns, rows, dirt, streaks, streakWide, thinnest, grime, rust, foot } = Object.assign({ columns: 6, rows: 4, dirt: 0.5, streaks: 30, streakWide: 0.009, thinnest: 0.5, grime: "24, 34, 24", rust: "92, 56, 30", foot: 0.25 }, options);
  pen.save();
  pen.beginPath();
  for (const corner of wall) {
    pen.lineTo(corner[0], corner[1]);
  }
  pen.closePath();
  pen.clip();
  fillShape(pen, wall, colour);
  // Each plate is a little lighter or darker than the next.
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const tone = random();
      let shade = "rgba(255, 255, 235, " + (tone - 0.5) * 0.22 * dirt + ")";
      if (tone < 0.5) {
        shade = "rgba(" + grime + ", " + (0.5 - tone) * 0.5 * dirt + ")";
      }
      fillOnWall(pen, wall, column / columns, (column + 1) / columns, row / rows, (row + 1) / rows, shade);
    }
  }
  for (let blotch = 0; blotch < 26; blotch += 1) {
    const place = onWall(wall, random(), random());
    const radius = Math.min(size, height) * (0.05 + random() * 0.2);
    const cloud = pen.createRadialGradient(place[0], place[1], 0, place[0], place[1], radius);
    cloud.addColorStop(0, "rgba(" + grime + ", " + (0.08 + random() * 0.16) * dirt + ")");
    cloud.addColorStop(1, "rgba(" + grime + ", 0)");
    pen.fillStyle = cloud;
    pen.fillRect(place[0] - radius, place[1] - radius, radius * 2, radius * 2);
  }
  const seam = Math.max(thinnest, Math.min(size / columns, height / rows) * 0.028);
  for (let row = 1; row < rows; row += 1) {
    drawLine(pen, [onWall(wall, 0, row / rows), onWall(wall, 1, row / rows)], seam, "rgba(" + grime + ", " + (0.35 + 0.35 * dirt) + ")");
  }
  for (let column = 1; column < columns; column += 1) {
    for (let row = 0; row < rows; row += 1) {
      const along = (column + 0.12 * Math.sin(row * 5 + column)) / columns;
      drawLine(pen, [onWall(wall, along, row / rows), onWall(wall, along, (row + 1) / rows)], seam, "rgba(" + grime + ", " + (0.25 + 0.35 * dirt) + ")");
    }
  }
  // Dirt runs down from the seams and the top edge.
  for (let run = 0; run < streaks; run += 1) {
    const along = random();
    const from = Math.floor(random() * rows) / rows;
    const long = 0.08 + random() * random() * 0.6;
    const wide = streakWide * (0.15 + 1.6 * random() * random());
    let tint = grime;
    if (random() < 0.3) {
      tint = rust;
    }
    for (let part = 0; part < 4; part += 1) {
      fillOnWall(pen, wall, along, along + wide, from, Math.min(1, from + long * (1 - part * 0.24)), "rgba(" + tint + ", " + (0.06 + random() * 0.09) * dirt + ")");
    }
  }
  for (let part = 0; part < 5; part += 1) {
    fillOnWall(pen, wall, 0, 1, 1 - 0.05 * (part + 1), 1, "rgba(" + grime + ", " + foot / 5 + ")");
  }
  pen.restore();
}

// Writes painted letters centred on a place: `height` in the drawing's points,
// `width` the widest they may be, slanted to lie along a wall.
function writeOnWall(pen, text, across, down, height, width, colour, slope) {
  pen.save();
  pen.transform(1, slope, 0, 1, across, down);
  pen.font = "bold " + height + "px 'Arial Narrow', 'Roboto Condensed', Arial, sans-serif";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.fillStyle = colour;
  pen.fillText(text, 0, 0, width);
  pen.restore();
}

// A stout upright tank with a dark foot, a rim and dirt run down it, standing
// on thin crossed legs when `legs` is over 0 (how long they are).
function paintTank(pen, random, place, colours, legs) {
  const { left, right, top, bottom, lean } = place;
  const wide = right - left;
  if (legs > 0) {
    for (let leg = 0; leg < 6; leg += 1) {
      const at = left + lean + (wide * leg) / 5;
      drawLine(pen, [[at, bottom - 2], [at + (random() - 0.5) * 9, bottom + legs * (0.7 + 0.3 * random())]], 1.6, "#26301f");
    }
    fillShape(pen, [[left + lean + wide * 0.3, bottom], [right + lean - wide * 0.3, bottom], [right + lean - wide * 0.42, bottom + legs * 0.5], [left + lean + wide * 0.42, bottom + legs * 0.5]], "#4a5440");
  }
  // Upright slices, light on the left and dark round to the right.
  const slices = 22;
  for (let slice = 0; slice < slices; slice += 1) {
    const share = slice / slices;
    const light = 0.74 + 0.26 * Math.sin(Math.min(1, share * 1.3 + 0.2) * Math.PI) - 0.4 * smoothStep(0.5, 1, share);
    const colour = [];
    for (const part of colours.wall) {
      colour.push(Math.round(part * light));
    }
    const from = left + wide * share;
    fillShape(pen, [[from, top], [from + wide / slices + 0.6, top], [from + wide / slices + 0.6 + lean, bottom], [from + lean, bottom]], "rgb(" + colour.join(",") + ")");
  }
  const wall = [[left, top], [right, top], [right + lean, bottom], [left + lean, bottom]];
  for (const down of [0.2, 0.42, 0.62]) {
    drawLine(pen, [onWall(wall, 0, down), onWall(wall, 1, down)], 0.8, "rgba(24, 30, 20, 0.6)");
  }
  for (let run = 0; run < 34; run += 1) {
    const along = random();
    const from = random() * 0.7;
    fillOnWall(pen, wall, along, along + 0.015 + random() * 0.04, from, Math.min(1, from + 0.08 + random() * 0.3), "rgba(28, 34, 22, " + (0.12 + random() * 0.3) + ")");
  }
  fillOnWall(pen, wall, 0, 1, 0.8, 1, colours.foot);
  fillOnWall(pen, wall, -0.05, 1.05, -0.02, 0.05, colours.rim);
}

// A railing of thin posts and two bars from one place to another.
function paintRailing(pen, from, to, height, colour) {
  const posts = Math.max(2, Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / 9));
  for (const rise of [height, height * 0.5]) {
    drawLine(pen, [[from[0], from[1] - rise], [to[0], to[1] - rise]], 0.9, colour);
  }
  for (let post = 0; post <= posts; post += 1) {
    const share = post / posts;
    const across = from[0] + (to[0] - from[0]) * share;
    const down = from[1] + (to[1] - from[1]) * share;
    drawLine(pen, [[across, down], [across, down - height]], 0.9, colour);
  }
}

// A lit ball: a radome, or a small dome when `share` (of its height) is under 1.
function paintBall(pen, across, down, radius, light, dark) {
  const shade = pen.createRadialGradient(across - radius * 0.35, down - radius * 0.4, radius * 0.1, across, down, radius);
  shade.addColorStop(0, light);
  shade.addColorStop(1, dark);
  pen.fillStyle = shade;
  pen.beginPath();
  pen.arc(across, down, radius, 0, Math.PI * 2);
  pen.fill();
}

/* ------------------------------------------------------------------ */
/* The Arcology and the mist under it                                   */
/* ------------------------------------------------------------------ */

// Straight steps between rows of [across, value].
function stepBetween(rows, across) {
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

// The dome's top edge, the lit edge at its foot, and the lower edge of the dark
// works under it, from far left to where it runs out behind the rigs.
const DOME_TOP = [[-1900, -330], [-900, -330], [-300, -230], [0, -140], [300, -45], [437, 0], [600, 24], [800, 73], [1000, 143], [1093, 180], [1150, 214], [1190, 262], [1200, 330]];
const DOME_FOOT = [[-1900, 44], [-900, 96], [-300, 132], [0, 167], [267, 193], [533, 228], [800, 268], [1000, 300], [1133, 327], [1200, 338]];
const WORKS_FOOT = [[-1900, 188], [-900, 236], [0, 276], [380, 312], [700, 345], [1000, 384], [1200, 404]];

// The mist over the sea by how far down it is: teal above, olive on the water.
const MIST_ROWS = [
  [230, [66, 112, 107]], [300, [74, 122, 114]], [400, [88, 141, 133]], [500, [98, 147, 138]], [600, [92, 143, 128]],
  [700, [86, 131, 108]], [770, [76, 112, 78]], [830, [66, 92, 58]], [900, [58, 80, 50]],
];

// The colour of the mist at a height in the drawing, as [red, green, blue].
function mistColour(down) {
  const colour = [];
  for (let part = 0; part < 3; part += 1) {
    colour.push(stepBetween(MIST_ROWS.map((row) => { return [row[0], row[1][part]]; }), down));
  }
  return colour;
}

// The colour of the dome at a place: `rise` is 0 at its lit foot to 1 at its
// top edge. Moss runs along it in long soft streaks.
function domeColour(across, down, rise) {
  const slope = 0.15 + 0.12 * smoothStep(500, 1100, across);
  const flat = down - across * slope;
  const broad = fractalNoise(across * 0.006 + 40, flat * 0.03 + 40, 811, 3);
  const streak = fractalNoise(across * 0.014 + 90, flat * 0.09 + 20, 823, 4);
  const sun = smoothStep(250, 620, across) * smoothStep(0.22, 0.55, rise) * (1 - smoothStep(0.86, 1, rise)) * (1 - 0.6 * smoothStep(900, 1120, across));
  const moss = 0.5 + 0.9 * (broad - 0.5) + 0.75 * (streak - 0.5) + 0.34 * sun;
  const yellow = Math.max(0, sun * (0.35 + 1.4 * (broad - 0.42)));
  const colour = [38 + 72 * moss + 16 * yellow, 78 + 90 * moss + 4 * yellow, 72 + 68 * moss - 12 * yellow];
  // The rim against the sky is pale with haze, and so is the far end.
  const rim = smoothStep(0.78, 1, rise) * 0.5;
  const far = 0.55 * smoothStep(850, 1200, across);
  for (let part = 0; part < 3; part += 1) {
    colour[part] += ([104, 172, 152][part] - colour[part]) * rim;
    colour[part] += ([84, 144, 134][part] - colour[part]) * far;
  }
  return colour;
}

// A small picture (one point to `step` of the drawing's) of the colours that
// colourAt(across, down) gives, to be drawn large and soft.
function paintSoftly(picture, step, colourAt) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil((picture.right - picture.left) / step);
  canvas.height = Math.ceil((picture.bottom - picture.top) / step);
  const pen = canvas.getContext("2d");
  const image = pen.createImageData(canvas.width, canvas.height);
  for (let row = 0; row < canvas.height; row += 1) {
    for (let column = 0; column < canvas.width; column += 1) {
      const colour = colourAt(picture.left + (column + 0.5) * step, picture.top + (row + 0.5) * step);
      const spot = (row * canvas.width + column) * 4;
      image.data[spot] = colour[0];
      image.data[spot + 1] = colour[1];
      image.data[spot + 2] = colour[2];
      image.data[spot + 3] = colour[3];
    }
  }
  pen.putImageData(image, 0, 0);
  return canvas;
}

// The panes of glass over the foot of the dome, lit from inside: whole near the
// foot, then fewer and fewer single bright triangles further up.
function paintGlass(pen, random) {
  let across = -1890;
  while (across < 1186) {
    const size = 17 - 9 * smoothStep(450, 1150, across);
    const foot = stepBetween(DOME_FOOT, across);
    const tall = foot - stepBetween(DOME_TOP, across);
    const slope = (stepBetween(DOME_FOOT, across + size) - foot) / size;
    // How far up the light reaches here, and how strong it is.
    const reach = (0.12 + 0.2 * smoothStep(380, 520, across) * (1 - smoothStep(620, 900, across)) + 0.1 * (random() - 0.5)) * tall;
    const strength = 0.6 + 0.4 * smoothStep(400, 520, across) - 0.35 * smoothStep(240, 300, across) * (1 - smoothStep(380, 440, across)) - 0.25 * smoothStep(700, 780, across) * (1 - smoothStep(820, 880, across));
    const rows = Math.ceil((reach * 2.1) / (size * 0.8));
    for (let row = 0; row < rows; row += 1) {
      const bottom = foot - row * size * 0.8;
      const top = bottom - size * 0.8;
      const share = (row * size * 0.8) / reach;
      for (let half = 0; half < 2; half += 1) {
        const chance = random();
        if (chance > 1.12 - 0.62 * share) {
          continue;
        }
        const glow = strength * (1 - 0.32 * Math.min(1.6, share)) * (0.5 + 0.5 * random());
        const tone = random();
        const colour = "rgba(" + Math.round(72 + 100 * tone) + ", " + Math.round(168 + 74 * tone) + ", " + Math.round(154 + 78 * tone) + ", " + Math.max(0, glow) + ")";
        if (half === 0) {
          fillShape(pen, [[across, bottom], [across + size, bottom + slope * size], [across + size * 0.5, top + slope * size * 0.5]], colour);
        } else {
          fillShape(pen, [[across + size * 0.5, top + slope * size * 0.5], [across + size * 1.5, top + slope * size * 1.5], [across + size, bottom + slope * size]], colour);
        }
      }
    }
    across += size;
  }
}

// Lumps of something that has grown over the dome: rough, and half lost in the
// haze. Each is [across, down, radius, its light colour, its dark colour].
function paintGrowth(pen, random, lumps) {
  for (const lump of lumps) {
    for (let knob = 0; knob < 9; knob += 1) {
      const turn = random() * 6.3;
      const away = lump[2] * 0.42 * Math.sqrt(random());
      const radius = lump[2] * (0.42 + random() * 0.4);
      const middle = [lump[0] + Math.cos(turn) * away, lump[1] + Math.sin(turn) * away * 0.8];
      const shade = pen.createRadialGradient(middle[0] - radius * 0.3, middle[1] - radius * 0.45, 0, middle[0], middle[1], radius);
      shade.addColorStop(0, lump[3]);
      shade.addColorStop(0.9, lump[4]);
      pen.globalAlpha = 0.75;
      pen.fillStyle = shade;
      pen.beginPath();
      pen.ellipse(middle[0], middle[1], radius, radius * (0.7 + random() * 0.3), turn, 0, Math.PI * 2);
      pen.fill();
      pen.globalAlpha = 1;
    }
    for (let spot = 0; spot < 26; spot += 1) {
      const turn = random() * 6.3;
      const away = Math.sqrt(random()) * lump[2] * 0.85;
      pen.fillStyle = "rgba(30, 54, 46, " + random() * 0.24 + ")";
      pen.beginPath();
      pen.ellipse(lump[0] + Math.cos(turn) * away, lump[1] + Math.sin(turn) * away * 0.8, lump[2] * 0.2 * random() + 1, lump[2] * 0.08 * random() + 0.6, turn, 0, Math.PI * 2);
      pen.fill();
    }
  }
}

// The glass dome of the Arcology across the upper left, the ribbed works it
// stands on, and the mist from there down to the sea. `softStep` is how many of
// the drawing's points each point of the dome's colours covers.
export function paintArcology(random, scale, softStep) {
  const picture = openPicture(-1900, -340, 2700, 900, scale);
  const { pen } = picture;
  // The plain mist of the line being painted, worked out once for each.
  let mistLine = 0;
  let mistPlain = mistColour(mistLine);
  const wide = picture.right - picture.left;
  const high = picture.bottom - picture.top;
  const mist = paintSoftly(picture, 6, (across, down) => {
    if (down !== mistLine) {
      mistLine = down;
      mistPlain = mistColour(down);
    }
    const colour = [mistPlain[0], mistPlain[1], mistPlain[2]];
    let cover = smoothStep(330, 520, down);
    if (across < 1220) {
      // The works under the glass: a dark band that pales into the mist.
      const foot = stepBetween(DOME_FOOT, across);
      const share = (down - foot) / (stepBetween(WORKS_FOOT, across) - foot);
      const dark = (1 - smoothStep(0.7, 1.8, share)) * (0.8 + 0.2 * smoothStep(-0.1, 0.3, share));
      const works = [50, 90, 86];
      for (let part = 0; part < 3; part += 1) {
        colour[part] += (works[part] - colour[part]) * dark;
      }
      cover = Math.max(cover, smoothStep(-0.2, 0, share) * smoothStep(1220, 1170, across));
    }
    // Slow curtains of thicker and thinner mist.
    const curtain = (fractalNoise(across * 0.004 + 20, down * 0.006 + 20, 877, 3) - 0.5) * 22;
    return [colour[0] + curtain, colour[1] + curtain * 1.1, colour[2] + curtain, cover * 255 * (1 - smoothStep(860, 895, down))];
  });
  pen.imageSmoothingQuality = "high";
  pen.drawImage(mist, picture.left, picture.top, wide, high);

  // The dome itself, cut to its outline.
  const dome = paintSoftly(picture, softStep, (across, down) => {
    const foot = stepBetween(DOME_FOOT, across);
    const top = stepBetween(DOME_TOP, across);
    if (across > 1210 || down > foot + 14 || down < top - 14) {
      return [80, 134, 122, 255];
    }
    const colour = domeColour(across, down, Math.min(1, Math.max(0, (foot - down) / (foot - top))));
    colour.push(255);
    return colour;
  });
  pen.save();
  pen.beginPath();
  for (let across = -1900; across <= 1190; across += 10) {
    pen.lineTo(across, stepBetween(DOME_TOP, across) + 1.2 * Math.sin(across * 0.05));
  }
  for (let across = 1190; across >= -1900; across -= 10) {
    pen.lineTo(across, stepBetween(DOME_FOOT, across));
  }
  pen.closePath();
  pen.clip();
  pen.drawImage(dome, picture.left, picture.top, wide, high);
  paintGlass(pen, random);

  // The net of wires over the glass, closer together further off.
  pen.lineCap = "round";
  for (const lean of [1, -1]) {
    let across = -1890;
    while (across < 1180) {
      const foot = stepBetween(DOME_FOOT, across);
      const tall = (foot - stepBetween(DOME_TOP, across)) * (0.55 + 0.3 * smoothStep(500, 1000, across));
      const reach = tall * (0.75 - 0.45 * smoothStep(600, 1150, across));
      const points = [];
      for (let step = 0; step <= 8; step += 1) {
        const share = step / 8;
        const place = across + lean * reach * (share - 0.5) * 1.6;
        points.push([place, stepBetween(DOME_FOOT, place) - tall * share]);
      }
      drawLine(pen, points, 0.8, "rgba(158, 206, 190, 0.32)");
      across += 24 - 14 * smoothStep(300, 1100, across);
    }
  }
  pen.restore();
  // The bright sill at the foot of the glass, and the ribs and rails below.
  for (let across = -1895; across < 1180; across += 10) {
    const share = smoothStep(-200, 600, across);
    drawLine(pen, [[across, stepBetween(DOME_FOOT, across)], [across + 11, stepBetween(DOME_FOOT, across + 11)]], 2.4, "rgba(142, 196, 184, " + (0.35 + 0.3 * share) + ")");
    drawLine(pen, [[across, stepBetween(WORKS_FOOT, across)], [across + 11, stepBetween(WORKS_FOOT, across + 11)]], 1.6, "rgba(126, 184, 174, 0.4)");
    drawLine(pen, [[across, stepBetween(DOME_FOOT, across) + 6], [across + 11, stepBetween(DOME_FOOT, across + 11) + 6]], 3, "rgba(30, 62, 60, 0.5)");
  }
  for (let across = -1890; across < 1130; across += 34) {
    const foot = stepBetween(DOME_FOOT, across);
    const works = stepBetween(WORKS_FOOT, across);
    drawLine(pen, [[across, foot + 8], [across - 5, works - 4]], 1.4, "rgba(36, 70, 68, 0.4)");
    drawLine(pen, [[across + 14, foot + (works - foot) * 0.42], [across + 14, foot + (works - foot) * 0.56]], 1.2, "rgba(176, 222, 212, 0.6)");
  }
  // Fins like leaves standing along the lower rail.
  for (let across = -1884; across < 1140; across += 62) {
    const works = stepBetween(WORKS_FOOT, across);
    const size = 1.1 - 0.4 * smoothStep(400, 1100, across);
    fillShape(pen, [[across, works], [across + 8 * size, works - 17 * size], [across + 23 * size, works - 27 * size], [across + 22 * size, works - 8 * size], [across + 16 * size, works + 1]], "rgba(66, 106, 98, 0.85)");
    drawLine(pen, [[across, works], [across + 23 * size, works - 27 * size]], 0.9, "rgba(140, 180, 168, 0.6)");
  }
  // Two of the great slanting struts, and a pylon lost in the mist.
  fillShape(pen, [[768, 286], [796, 280], [792, 300], [716, 432], [672, 446]], "rgba(72, 112, 100, 0.9)");
  drawLine(pen, [[796, 282], [780, 312], [706, 420]], 1.6, "rgba(186, 220, 204, 0.75)");
  fillShape(pen, [[1108, 352], [1134, 344], [1126, 366], [1064, 420], [1046, 424]], "rgba(80, 122, 110, 0.85)");
  drawLine(pen, [[1132, 348], [1068, 412]], 1.4, "rgba(186, 220, 204, 0.7)");
  fillShape(pen, [[226, 212], [250, 212], [240, 520], [196, 520]], "rgba(66, 110, 104, 0.3)");
  fillShape(pen, [[-420, 130], [-390, 132], [-404, 520], [-460, 520]], "rgba(66, 110, 104, 0.3)");
  fillShape(pen, [[-1210, 92], [-1178, 94], [-1194, 520], [-1254, 520]], "rgba(66, 110, 104, 0.3)");

  // Dark roots and brown lumps have broken through the glass.
  for (let root = 0; root < 70; root += 1) {
    const from = [330 + (random() - 0.5) * 110, 150 + (random() - 0.5) * 70];
    const turn = random() * 6.3;
    const long = 14 + random() * 60;
    drawLine(pen, [from, [from[0] + Math.cos(turn) * long * 0.6, from[1] + Math.sin(turn) * long * 0.25], [from[0] + Math.cos(turn) * long * 1.4, from[1] + Math.sin(turn) * long * 0.45 + 5]], 0.8 + random() * 2.2, "rgba(20, 48, 42, 0.75)");
  }
  paintGrowth(pen, random, [
    [304, 48, 24, "#5c6a56", "#2c4a40"], [350, 42, 24, "#5e6852", "#2e4a3f"], [384, 30, 17, "#636a55", "#33493f"], [410, 8, 13, "#6a6c5a", "#3a4c42"], [322, 88, 32, "#5a6852", "#2c4a40"], [366, 96, 32, "#6a7a68", "#355246"], [330, 130, 34, "#54705e", "#2c5046"], [368, 142, 24, "#4f7464", "#305a4d"],
  ]);
  paintGrowth(pen, random, [
    [1052, 196, 17, "#567a6a", "#3f6e62"], [1078, 200, 20, "#5c7c6c", "#41695e"], [1118, 212, 30, "#7d9180", "#4c7568"], [1150, 236, 27, "#74897a", "#476f63"], [1172, 194, 19, "#879a88", "#527a6d"], [1188, 226, 26, "#73897b", "#48716a"], [1150, 262, 16, "#7b8c7c", "#4d7468"],
  ]);
  return finishPicture(picture, 120);
}

/* ------------------------------------------------------------------ */
/* The far rigs                                                         */
/* ------------------------------------------------------------------ */

// Lays haze of one colour over what is painted, and nowhere else.
function layHaze(picture, colour) {
  const { pen, left, top, right, bottom } = picture;
  pen.save();
  pen.globalCompositeOperation = "source-atop";
  pen.fillStyle = colour;
  pen.fillRect(left, top, right - left, bottom - top);
  pen.restore();
}

// One round leg that flares out under the deck: red paint on its lit side when
// `isRed`, sinking into the mist below.
function paintLeg(pen, middle, top, bottom, isRed) {
  const half = 29;
  const outline = [[middle - half - 20, top], [middle - half - 8, top + 14], [middle - half, top + 48], [middle - half, bottom], [middle + half, bottom], [middle + half, top + 48], [middle + half + 8, top + 14], [middle + half + 20, top]];
  const shade = pen.createLinearGradient(middle - half - 14, 0, middle + half + 14, 0);
  let lit = "72, 112, 84";
  if (isRed) {
    lit = "140, 66, 50";
  }
  shade.addColorStop(0, "rgb(" + lit + ")");
  shade.addColorStop(0.42, "rgb(" + lit + ")");
  shade.addColorStop(0.62, "rgb(58, 88, 66)");
  shade.addColorStop(1, "rgb(50, 78, 60)");
  fillShape(pen, outline, shade);
  // The mist takes it from the foot up.
  pen.save();
  pen.globalCompositeOperation = "destination-out";
  const fade = pen.createLinearGradient(0, top + 30, 0, bottom);
  fade.addColorStop(0, "rgba(0, 0, 0, 0)");
  fade.addColorStop(0.55, "rgba(0, 0, 0, 0.55)");
  fade.addColorStop(1, "rgba(0, 0, 0, 1)");
  pen.fillStyle = fade;
  pen.fillRect(middle - half - 24, top + 30, half * 2 + 48, bottom - top);
  pen.restore();
}

// The orange town on its four legs: ochre towers, a great dish, green domes.
export function paintOrangeRig(random, scale) {
  const picture = openPicture(380, 224, 1070, 800, scale);
  const { pen } = picture;
  const orange = { columns: 7, rows: 3, dirt: 0.8, streaks: 40, grime: "40, 62, 44", rust: "110, 70, 34", foot: 0.2 };
  const dull = { columns: 7, rows: 4, dirt: 0.7, streaks: 26, grime: "34, 62, 50", rust: "80, 74, 46", foot: 0.2 };
  paintLeg(pen, 530, 630, 790, false);
  paintLeg(pen, 865, 632, 790, true);
  paintLeg(pen, 712, 630, 790, true);
  paintLeg(pen, 1010, 632, 790, false);

  // Pale towers further back in the haze.
  paintWall(pen, random, [[688, 428], [728, 430], [728, 520], [688, 520]], "#5f8f84", { columns: 3, rows: 4, dirt: 0.25, streaks: 6 });
  paintWall(pen, random, [[798, 424], [840, 418], [840, 520], [798, 520]], "#679488", { columns: 3, rows: 4, dirt: 0.25, streaks: 6 });
  paintBall(pen, 815, 414, 8, "#b4c4ac", "#5f8878");
  paintBall(pen, 826, 411, 7, "#b4c4ac", "#5f8878");

  // The deck's town, back to front.
  const middleTower = [[727, 424], [750, 423], [750, 512], [727, 512]];
  paintWall(pen, random, middleTower, "#b18f55", orange);
  paintWall(pen, random, [[750, 423], [799, 427], [799, 512], [750, 512]], "#72a298", dull);
  for (const down of [0.12, 0.26, 0.4]) {
    fillOnWall(pen, middleTower, 0, 1, down, down + 0.05, "#4c6048");
    fillOnWall(pen, [[750, 423], [799, 427], [799, 512], [750, 512]], 0, 1, down, down + 0.05, "#4d776c");
  }
  paintBall(pen, 735, 419, 5, "#b9c2a4", "#6c8a74");
  paintBall(pen, 779, 418, 6, "#b9c2a4", "#6c8a74");

  const rightTower = [[838, 412], [881, 405], [881, 546], [838, 540]];
  paintWall(pen, random, rightTower, "#b08d50", orange);
  paintWall(pen, random, [[881, 405], [937, 409], [937, 548], [881, 546]], "#6f8a72", dull);
  fillShape(pen, [[836, 408], [858, 402], [937, 405], [937, 413], [881, 409], [836, 416]], "#a9ab86");
  paintBall(pen, 874, 402, 16, "#5ea58e", "#2f6d60");
  fillShape(pen, [[850, 403], [898, 403], [898, 420], [850, 420]], "#7f9478");
  fillShape(pen, [[898, 372], [920, 368], [919, 402], [900, 402]], "#8a5f3e");
  drawLine(pen, [[909, 370], [909, 402]], 1.5, "#4c4a36");

  // The tall tower at the left with the dish on it.
  const tallFront = [[413, 341], [493, 328], [493, 421], [414, 418]];
  const tallSide = [[493, 328], [597, 352], [597, 421], [493, 421]];
  paintWall(pen, random, tallFront, "#a5803f", orange);
  paintWall(pen, random, tallSide, "#4c6551", dull);
  for (const down of [0.24, 0.34]) {
    fillOnWall(pen, tallFront, 0.08, 0.92, down, down + 0.03, "#4a4a30");
  }
  fillOnWall(pen, tallFront, 0, 1, 0.06, 0.13, "#5a5a3a");
  fillOnWall(pen, tallSide, 0, 1, 0.08, 0.16, "#37503f");
  paintRailing(pen, [496, 330], [596, 354], 8, "#3d5847");
  for (const ball of [[521, 322, 9], [543, 334, 8], [557, 342, 9], [585, 382, 8], [599, 380, 8]]) {
    paintBall(pen, ball[0], ball[1], ball[2], "#b0b293", "#5a7260");
  }
  fillShape(pen, [[418, 418], [490, 421], [488, 482], [440, 478], [428, 452]], "#35695a");
  fillShape(pen, [[394, 446], [418, 440], [492, 442], [492, 458], [440, 462], [400, 457]], "#3b6b5b");
  drawLine(pen, [[398, 456], [420, 488]], 1.2, "#3f6a5a");
  drawLine(pen, [[408, 458], [425, 494]], 1.2, "#3f6a5a");
  fillShape(pen, [[404, 512], [420, 500], [440, 496], [430, 506]], "#40594a");

  const secondFront = [[496, 397], [566, 392], [566, 462], [496, 462]];
  paintWall(pen, random, secondFront, "#ad8a49", orange);
  paintWall(pen, random, [[566, 392], [606, 402], [606, 520], [566, 512]], "#47614e", dull);
  fillOnWall(pen, secondFront, 0, 1, 0.02, 0.12, "#c0a768");
  for (const down of [0.38, 0.5, 0.62]) {
    fillOnWall(pen, secondFront, 0.8, 1, down, down + 0.06, "#4f4e32");
  }
  const lowWall = [[431, 488], [560, 474], [566, 556], [432, 558]];
  paintWall(pen, random, [[496, 462], [566, 462], [566, 520], [496, 520]], "#94a17e", dull);
  paintWall(pen, random, lowWall, "#87916a", Object.assign({}, dull, { columns: 9 }));
  fillOnWall(pen, lowWall, 0, 1, 0.0, 0.05, "#a7ae88");
  drawLine(pen, [[496, 478], [566, 476]], 3, "#5b9a82");
  fillShape(pen, [[497, 465], [521, 465], [521, 480], [497, 480]], "#36503f");
  fillShape(pen, [[499, 467], [508, 467], [508, 479], [499, 479]], "#8fb8a6");

  // The leaning house with its tiled front.
  const tiled = [[597, 413], [638, 409], [622, 483], [584, 481]];
  paintWall(pen, random, tiled, "#a39a7c", { columns: 7, rows: 8, dirt: 0.8, streaks: 12, grime: "92, 60, 52", rust: "110, 60, 44", foot: 0.1 });
  const leaningSide = [[638, 409], [690, 429], [698, 491], [622, 483]];
  paintWall(pen, random, leaningSide, "#3e5141", { columns: 8, rows: 3, dirt: 0.8, streaks: 16, grime: "24, 40, 30" });
  fillShape(pen, [[592, 411], [640, 406], [692, 427], [690, 431], [638, 411], [596, 416]], "#b2ab88");
  drawLine(pen, [[646, 432], [668, 434], [690, 432]], 2.2, "#b85a50");
  drawLine(pen, [[652, 440], [672, 436], [668, 446]], 1.6, "#a85048");
  paintBall(pen, 648, 406, 19, "#4f9c88", "#2a6a5c");
  fillShape(pen, [[626, 407], [670, 407], [672, 424], [638, 412], [624, 412]], "#8b8f70");
  drawLine(pen, [[668, 380], [668, 420]], 1, "#486554");
  paintWall(pen, random, [[587, 484], [616, 485], [616, 524], [587, 522]], "#98a180", dull);
  paintWall(pen, random, [[616, 485], [690, 494], [690, 552], [616, 552]], "#2f4536", { columns: 6, rows: 2, dirt: 0.6, streaks: 8 });
  fillShape(pen, [[559, 517], [614, 514], [614, 535], [559, 536]], "#b3b796");
  fillShape(pen, [[614, 514], [640, 518], [640, 536], [614, 535]], "#566c56");

  // The low works in the middle of the deck.
  fillShape(pen, [[640, 540], [760, 528], [856, 512], [856, 548], [640, 552]], "#41604f");
  fillShape(pen, [[690, 530], [762, 520], [762, 546], [690, 546]], "#83977c");
  fillShape(pen, [[762, 514], [852, 512], [852, 530], [762, 530]], "#34503f");
  paintBall(pen, 720, 491, 9, "#a6b293", "#567563");
  drawLine(pen, [[720, 500], [720, 522]], 6, "#8fa184");
  for (const crate of [[660, 534, 17, 13, "#97a07c"], [733, 530, 14, 13, "#c6cbb2"], [792, 533, 18, 13, "#8a6a4c"], [838, 530, 22, 17, "#b9bda2"], [845, 534, 12, 9, "#a04a3e"], [684, 536, 6, 10, "#a8584a"]]) {
    fillShape(pen, [[crate[0], crate[1]], [crate[0] + crate[2], crate[1]], [crate[0] + crate[2], crate[1] + crate[3]], [crate[0], crate[1] + crate[3]]], crate[4]);
    fillShape(pen, [[crate[0] + crate[2], crate[1]], [crate[0] + crate[2] + 5, crate[1] + 2], [crate[0] + crate[2] + 5, crate[1] + crate[3]], [crate[0] + crate[2], crate[1] + crate[3]]], "#4a6250");
  }
  // Another ochre shed and dark works run on behind the next rig.
  paintWall(pen, random, [[902, 486], [940, 474], [936, 520], [890, 526]], "#b48b3e", orange);
  fillShape(pen, [[884, 526], [1070, 508], [1070, 610], [884, 600]], "#2c4435");
  drawLine(pen, [[890, 486], [900, 472], [912, 480], [928, 462]], 1.4, "#95564a");

  // The hull under the deck.
  const hullLeft = [[427, 559], [756, 547], [756, 631], [441, 633]];
  const hullRight = [[756, 547], [932, 556], [932, 636], [756, 631]];
  paintWall(pen, random, hullLeft, "#48664f", { columns: 12, rows: 3, dirt: 0.5, streaks: 40, grime: "34, 56, 42", foot: 0.2 });
  paintWall(pen, random, hullRight, "#2f4838", { columns: 7, rows: 3, dirt: 0.5, streaks: 20, grime: "22, 38, 28", foot: 0.2 });
  fillShape(pen, [[427, 559], [560, 551], [756, 546], [756, 550], [560, 556], [428, 564]], "#a9ae89");
  for (let dash = 0; dash < 18; dash += 1) {
    const across = 566 + dash * 20;
    drawLine(pen, [[across, 552], [across + 7, 545]], 1.3, "rgba(208, 214, 180, 0.8)");
  }
  for (const spot of [[578, 574], [591, 574], [578, 598], [591, 598]]) {
    pen.fillStyle = "rgba(196, 206, 172, 0.85)";
    pen.fillRect(spot[0], spot[1], 7, 13);
  }
  for (let strip = 0; strip < 4; strip += 1) {
    pen.fillStyle = "rgba(186, 194, 152, 0.8)";
    pen.fillRect(612 + strip * 30, 624, 26, 5);
  }

  // The great dish, seen a little from below.
  fillShape(pen, [[458, 330], [462, 306], [484, 306], [490, 328]], "#3f5a48");
  pen.save();
  pen.translate(468, 279);
  pen.rotate(-0.1);
  for (const ring of [[51, 38, "#7f9a86"], [48, 35, "#97a890"], [37, 27, "#b9bfa2"], [36, 26, "#a9b498"]]) {
    pen.fillStyle = ring[2];
    pen.beginPath();
    pen.ellipse(0, 0, ring[0], ring[1], 0, 0, Math.PI * 2);
    pen.fill();
  }
  for (let spoke = 0; spoke < 24; spoke += 1) {
    const turn = (spoke / 24) * Math.PI * 2;
    drawLine(pen, [[Math.cos(turn) * 37, Math.sin(turn) * 27], [Math.cos(turn) * 50, Math.sin(turn) * 37]], 0.9, "rgba(62, 90, 74, 0.7)");
  }
  for (let blotch = 0; blotch < 40; blotch += 1) {
    const turn = random() * 6.3;
    const away = random();
    pen.fillStyle = "rgba(70, 96, 78, " + random() * 0.3 + ")";
    pen.beginPath();
    pen.ellipse(Math.cos(turn) * away * 34, Math.sin(turn) * away * 25, 2 + random() * 7, 1 + random() * 4, turn, 0, Math.PI * 2);
    pen.fill();
  }
  pen.restore();
  for (const arm of [[[462, 246], [470, 282]], [[448, 278], [504, 275]], [[470, 282], [468, 310]], [[470, 282], [480, 292]]]) {
    drawLine(pen, arm, 2, "#2f4236");
  }
  paintBall(pen, 471, 285, 6, "#4a5a46", "#26362b");
  layHaze(picture, "rgba(92, 146, 134, 0.2)");
  return finishPicture(picture, 0);
}

// The Poelruiter behind: a big pale house with a red letter, a row of tanks,
// a mast, and long bent wires standing up into the sky.
export function paintPoelruiter(random, scale) {
  const picture = openPicture(900, -330, 1860, 470, scale);
  const { pen } = picture;
  // Hair-thin wires, bent by the wind.
  for (let wire = 0; wire < 16; wire += 1) {
    const foot = 1236 + wire * 13 + random() * 14;
    const lean = (random() - 0.42) * 150;
    const tall = 200 + random() * 270;
    const points = [];
    for (let step = 0; step <= 14; step += 1) {
      const share = step / 14;
      points.push([foot + lean * share * share + Math.sin(share * (3 + random()) + wire) * 7, 214 - tall * share]);
    }
    drawLine(pen, points, 1.5, "rgba(52, 92, 88, 0.72)");
  }
  // The lattice mast.
  drawLine(pen, [[1149, 350], [1152, 268]], 1.5, "#33564b");
  drawLine(pen, [[1163, 350], [1159, 268]], 1.5, "#33564b");
  for (let step = 0; step < 9; step += 1) {
    drawLine(pen, [[1149, 350 - step * 9], [1163, 341 - step * 9]], 1.1, "#33564b");
    drawLine(pen, [[1163, 350 - step * 9], [1149, 341 - step * 9]], 1.1, "#33564b");
  }
  drawLine(pen, [[1155, 268], [1155, 238]], 1.1, "#33564b");

  const front = [[1211, 226], [1332, 187], [1336, 388], [1211, 356]];
  const side = [[1332, 187], [1840, 262], [1840, 440], [1336, 388]];
  const worn = { columns: 6, rows: 5, dirt: 0.7, streaks: 46, grime: "44, 78, 66", rust: "88, 84, 60", foot: 0.25 };
  paintWall(pen, random, front, "#9aac8a", worn);
  paintWall(pen, random, side, "#5a8776", Object.assign({}, worn, { columns: 18 }));
  fillShape(pen, [[1207, 226], [1332, 184], [1840, 258], [1840, 266], [1332, 192], [1211, 232]], "#aebd9c");
  for (const down of [0.15, 0.25, 0.8]) {
    fillOnWall(pen, side, 0.01, 0.7, down, down + 0.045, "#2f584d");
    fillOnWall(pen, front, 0.9, 1, down, down + 0.04, "#3f6454");
  }
  writeOnWall(pen, "A", 1266, 278, 70, 44, "rgba(178, 66, 54, 0.85)", -0.3);
  writeOnWall(pen, "POELRUITER", 1480, 306, 46, 210, "rgba(48, 88, 76, 0.85)", 0.14);
  for (let chip = 0; chip < 60; chip += 1) {
    const place = onWall(front, 0.18 + random() * 0.5, 0.12 + random() * 0.4);
    pen.fillStyle = "rgba(148, 166, 132, 0.8)";
    pen.fillRect(place[0], place[1], 1 + random() * 4, 1 + random() * 2);
  }

  // Low roofs, dark balls and the row of tanks in front of the house.
  fillShape(pen, [[930, 418], [975, 400], [1048, 408], [1048, 440], [930, 440]], "#4a4a3c");
  fillShape(pen, [[940, 414], [975, 402], [1046, 410], [1046, 416], [975, 409], [940, 420]], "#7d4438");
  fillShape(pen, [[1046, 414], [1140, 418], [1140, 446], [1046, 446]], "#558474");
  paintBall(pen, 1048, 395, 14, "#5e7046", "#24402f");
  paintBall(pen, 1073, 392, 15, "#5e7046", "#24402f");
  paintTank(pen, random, { left: 1174, right: 1211, top: 290, bottom: 356, lean: 0 }, { wall: [206, 212, 178], foot: "#4a5f4a", rim: "#8c9c7e" }, 0);
  fillShape(pen, [[1129, 358], [1140, 356], [1140, 436], [1130, 432]], "#a9b490");
  for (let tank = 0; tank < 6; tank += 1) {
    const left = 1134 + tank * 32;
    paintTank(pen, random, { left, right: left + 30, top: 357 - tank * 2, bottom: 440 - tank * 2, lean: 0 }, { wall: [110, 122, 92], foot: "#2c3c2c", rim: "#7f8c6c" }, 0);
  }
  paintRailing(pen, [1130, 356], [1330, 344], 12, "#33493b");
  fillShape(pen, [[1330, 344], [1346, 342], [1346, 430], [1330, 430]], "#9caa88");
  layHaze(picture, "rgba(100, 156, 140, 0.14)");
  return finishPicture(picture, 0);
}

/* ------------------------------------------------------------------ */
/* The Kemphaan                                                         */
/* ------------------------------------------------------------------ */

// A box with a lit front, a shaded side and a top, with seams and dirt.
function paintCrate(pen, random, crate) {
  const { left, top, wide, tall, deep, colour, side, lid } = crate;
  const front = [[left, top + 4], [left + wide, top], [left + wide, top + tall], [left, top + tall + 3]];
  const right = [[left + wide, top], [left + wide + deep, top + 5], [left + wide + deep, top + tall - 1], [left + wide, top + tall]];
  paintWall(pen, random, front, colour, { columns: 3, rows: 2, dirt: 0.6, streaks: 10, foot: 0.3 });
  paintWall(pen, random, right, side, { columns: 2, rows: 3, dirt: 0.6, streaks: 8, foot: 0.3 });
  fillShape(pen, [[left, top + 4], [left + wide, top], [left + wide + deep, top + 5], [left + deep * 0.8, top - 4]], lid);
}

// The Kemphaan's sinking deck, pointing out over the sea like a prow: a leaning
// red house, two white tanks on stilts, crates, and its name along the hull.
export function paintKemphaan(random, scale) {
  const picture = openPicture(880, 370, 1800, 960, scale);
  const { pen } = picture;
  // Red legs in the shade under it.
  for (const leg of [[1290, 1346, "#2c1a14"], [1440, 1520, "#4a1a16"], [1610, 1700, "#3e1715"]]) {
    const shade = pen.createLinearGradient(leg[0], 0, leg[1], 0);
    shade.addColorStop(0, leg[2]);
    shade.addColorStop(0.5, "#241612");
    shade.addColorStop(1, "#0e120c");
    fillShape(pen, [[leg[0] - 14, 770], [leg[0], 810], [leg[0], 950], [leg[1], 950], [leg[1], 810], [leg[1] + 14, 770]], shade);
  }
  drawLine(pen, [[1346, 846], [1440, 838]], 9, "#2a1712");
  drawLine(pen, [[1346, 900], [1440, 892]], 9, "#22150f");

  // The dark sheds behind the red house.
  fillShape(pen, [[1040, 452], [1500, 384], [1800, 360], [1800, 470], [1040, 470]], "#384a3a");

  // The house: a red end with a diamond, a long worn side with a pale stripe.
  const side = [[1143, 463], [1790, 372], [1790, 560], [1166, 598]];
  paintWall(pen, random, side, "#4c5c50", { columns: 18, rows: 4, dirt: 1, streaks: 120, grime: "34, 38, 34", rust: "92, 44, 40", foot: 0.45 });
  fillOnWall(pen, side, 0, 0.9, 0.06, 0.52, "rgba(98, 52, 56, 0.34)");
  const stripe = [onWall(side, 0.16, 0.56), onWall(side, 1, 0.56), onWall(side, 1, 0.84), onWall(side, 0.16, 0.84)];
  pen.save();
  pen.lineCap = "round";
  drawLine(pen, [onWall(side, 0.15, 0.69), onWall(side, 1, 0.69)], 38, "rgba(128, 146, 120, 0.5)");
  pen.restore();
  for (let chip = 0; chip < 90; chip += 1) {
    const place = onWall(stripe, random(), random());
    pen.fillStyle = "rgba(60, 72, 60, " + random() * 0.6 + ")";
    pen.fillRect(place[0], place[1], 1 + random() * 7, 1 + random() * 3);
  }
  fillOnWall(pen, side, 0, 1, -0.02, 0.045, "#7a2a20");
  fillOnWall(pen, side, 0, 1, 0.045, 0.075, "#a9a184");
  for (const post of [[1249, 487, 1276, 622], [1349, 471, 1374, 560], [1452, 456, 1476, 540]]) {
    drawLine(pen, [[post[0], post[1]], [post[2], post[3]]], 8, "#1c2a20");
    drawLine(pen, [[post[0] + 3, post[1]], [post[2] + 3, post[3]]], 1.8, "#83937c");
    pen.fillStyle = "#e6f2dc";
    pen.fillRect(post[0] - 2, post[1], 5, 7);
    pen.fillRect(post[2] - 9, post[3] - 50, 4, 7);
  }
  const end = [[1039, 457], [1143, 463], [1166, 598], [1052, 590]];
  paintWall(pen, random, end, "#7e201a", { columns: 4, rows: 4, dirt: 0.8, streaks: 40, grime: "34, 12, 10", rust: "40, 16, 12", foot: 0.5 });
  fillOnWall(pen, end, 0.22, 0.46, 0.08, 1, "rgba(20, 12, 10, 0.72)");
  drawLine(pen, [onWall(end, 0.46, 0.1), onWall(end, 0.95, 0.1), onWall(end, 0.97, 0.98)], 1.8, "#b39c6c");
  fillShape(pen, [[1036, 452], [1070, 446], [1143, 455], [1146, 466], [1039, 461]], "#8e2a20");
  fillShape(pen, [[1121, 486], [1134, 517], [1125, 547], [1110, 514]], "#a88f52");
  fillShape(pen, [[1121, 496], [1129, 517], [1124, 537], [1114, 514]], "#c0aa6c");
  writeOnWall(pen, "KEMPHAAN", 1127, 575, 22, 58, "rgba(220, 212, 184, 0.92)", 0.13);

  // The sloping deck, lit from behind the player, with stains.
  const deck = [[929, 623], [1172, 699], [1790, 598], [1790, 520], [1500, 566], [1180, 604], [1052, 592], [985, 598]];
  const light = pen.createLinearGradient(930, 600, 1500, 660);
  light.addColorStop(0, "#5f6a45");
  light.addColorStop(0.5, "#777545");
  light.addColorStop(1, "#8a8750");
  fillShape(pen, deck, light);
  pen.save();
  pen.beginPath();
  for (const point of deck) {
    pen.lineTo(point[0], point[1]);
  }
  pen.closePath();
  pen.clip();
  for (let stain = 0; stain < 130; stain += 1) {
    const across = 940 + random() * 840;
    const down = 560 + random() * 140;
    pen.fillStyle = "rgba(40, 36, 18, " + (0.08 + random() * 0.24) + ")";
    pen.beginPath();
    pen.ellipse(across, down, 5 + random() * 26, 1.5 + random() * 5, -0.12, 0, Math.PI * 2);
    pen.fill();
  }
  for (let seam = 0; seam < 9; seam += 1) {
    drawLine(pen, [[1000 + seam * 88, 590 - seam * 5], [1210 + seam * 88, 704 - seam * 15]], 0.9, "rgba(40, 42, 24, 0.5)");
  }
  // The house's shadow along its foot.
  drawLine(pen, [[1040, 600], [1166, 610], [1500, 576], [1790, 540]], 14, "rgba(16, 20, 12, 0.55)");
  pen.restore();

  // The worn lip along the prow, and the ribbed face under it.
  fillShape(pen, [[897, 633], [929, 622], [1172, 699], [1141, 709]], "#9a9a70");
  fillShape(pen, [[918, 627], [929, 622], [1172, 699], [1160, 703]], "#6e7048");
  for (let chip = 0; chip < 120; chip += 1) {
    const share = random();
    pen.fillStyle = "rgba(58, 58, 34, " + random() * 0.6 + ")";
    pen.fillRect(899 + share * 240 + random() * 18, 633 + share * 74 - random() * 8, 1 + random() * 5, 1 + random() * 2);
  }
  const face = [[897, 634], [1140, 709], [1137, 760], [905, 666]];
  paintWall(pen, random, face, "#4a5030", { columns: 9, rows: 3, dirt: 0.8, streaks: 30, grime: "16, 20, 10", foot: 0.6 });
  fillOnWall(pen, face, 0, 1, 0, 0.09, "#b4b07c");
  for (const down of [0.3, 0.45, 0.6, 0.75]) {
    drawLine(pen, [onWall(face, 0, down), onWall(face, 1, down)], 1.2, "rgba(122, 122, 78, 0.6)");
  }

  // The black hull with the name along it.
  const hull = [[1140, 708], [1790, 596], [1790, 850], [1137, 760]];
  paintWall(pen, random, hull, "#12180d", { columns: 14, rows: 4, dirt: 0.5, streaks: 60, grime: "4, 7, 4", rust: "36, 34, 20", foot: 0.3 });
  drawLine(pen, [[1140, 709], [1790, 597]], 2.6, "#6c6c42");
  writeOnWall(pen, "KEMPHAAN", 1366, 727, 52, 250, "rgba(74, 82, 56, 0.9)", -0.115);
  for (let chip = 0; chip < 160; chip += 1) {
    pen.fillStyle = "rgba(14, 19, 11, 0.85)";
    pen.fillRect(1236 + random() * 260, 700 + random() * 60, 1 + random() * 5, 1 + random() * 3);
  }
  drawLine(pen, [[1141, 710], [1138, 760]], 2, "#5a5c38");

  // The two white tanks on their stilts, joined by a railed walk.
  const white = { wall: [206, 210, 176], foot: "#3a2a1c", rim: "#8f967a" };
  paintTank(pen, random, { left: 935, right: 976, top: 440, bottom: 576, lean: 12 }, white, 46);
  paintTank(pen, random, { left: 978, right: 1032, top: 432, bottom: 584, lean: 14 }, white, 50);
  paintRailing(pen, [929, 432], [984, 424], 18, "#4c5c48");
  paintRailing(pen, [972, 426], [1034, 432], 20, "#4c5c48");
  drawLine(pen, [[929, 434], [984, 426], [1036, 433]], 3, "#59674e");

  // Loose boxes and reels.
  paintCrate(pen, random, { left: 1096, top: 600, wide: 32, tall: 38, deep: 32, colour: "#8d9270", side: "#565e46", lid: "#a5a983" });
  fillShape(pen, [[1104, 612], [1124, 610], [1124, 634], [1106, 634]], "#262e20");
  paintCrate(pen, random, { left: 1448, top: 582, wide: 14, tall: 38, deep: 34, colour: "#5a7a26", side: "#4c5f28", lid: "#7d9640" });
  paintCrate(pen, random, { left: 1336, top: 584, wide: 32, tall: 46, deep: 38, colour: "#c0bf98", side: "#7b7f5c", lid: "#d0cfa8" });
  paintCrate(pen, random, { left: 1370, top: 540, wide: 16, tall: 46, deep: 30, colour: "#c6c5a0", side: "#848862", lid: "#d6d5b0" });
  paintCrate(pen, random, { left: 1560, top: 556, wide: 40, tall: 44, deep: 44, colour: "#8d9270", side: "#565e46", lid: "#a5a983" });
  for (const reel of [[1156, 632], [1176, 628], [1434, 610]]) {
    fillShape(pen, [[reel[0] - 5, reel[1] - 6], [reel[0] + 5, reel[1] - 6], [reel[0] + 5, reel[1] + 2], [reel[0] - 5, reel[1] + 2]], "#7a4a2a");
    for (const down of [-7, 3]) {
      pen.fillStyle = "#8f8c62";
      pen.beginPath();
      pen.ellipse(reel[0], reel[1] + down, 11, 3, 0, 0, Math.PI * 2);
      pen.fill();
    }
  }
  drawLine(pen, [[1312, 632], [1322, 628], [1334, 634], [1346, 631]], 1.6, "#a8a57a");
  return finishPicture(picture, 0);
}

/* ------------------------------------------------------------------ */
/* The Stormvogel's own upper works                                     */
/* ------------------------------------------------------------------ */

// What stands just behind the white tower: the olive prow of the next deck, a
// red block, and the ribbed underside of the truss roof hanging out over it.
export function paintUpperWorks(random, scale) {
  const picture = openPicture(1290, -330, 1960, 560, scale);
  const { pen } = picture;
  const prow = [[1311, 384], [1960, 268], [1960, 640], [1320, 418]];
  paintWall(pen, random, prow, "#5a5535", { columns: 16, rows: 4, dirt: 0.9, streaks: 90, grime: "22, 22, 12", foot: 0.4 });
  fillShape(pen, [[1308, 386], [1960, 264], [1960, 272], [1312, 392]], "#93885a");
  pen.fillStyle = "#e0c832";
  pen.fillRect(1307, 396, 6, 8);

  const red = [[1436, 250], [1960, 200], [1960, 330], [1438, 334]];
  paintWall(pen, random, red, "#9c2118", { columns: 12, rows: 2, dirt: 0.8, streaks: 50, grime: "40, 10, 8", rust: "40, 14, 10", foot: 0.4 });
  drawLine(pen, [[1444, 236], [1440, 300], [1430, 318]], 7, "#6d2a1e");

  // The truss roof: dark plates with pale ribs hanging under them.
  fillShape(pen, [[1392, -330], [1960, -330], [1960, 240], [1520, 262], [1396, 60]], "#14170f");
  for (let rib = 0; rib < 9; rib += 1) {
    const down = 66 + rib * 25;
    drawLine(pen, [[1396 + rib * 6, down], [1530, down + 66]], 6.5, "#25261a");
    drawLine(pen, [[1396 + rib * 6, down - 1.6], [1530, down + 64]], 3, "#8d855c");
  }
  drawLine(pen, [[1395, 60], [1442, 250]], 5, "#6f6a4a");
  drawLine(pen, [[1520, 60], [1520, 330]], 4, "#5d5a40");
  for (const down of [44, 8]) {
    drawLine(pen, [[1392, down + 8], [1960, down - 62]], 7, "#7a7352");
    drawLine(pen, [[1392, down + 5], [1960, down - 65]], 2, "#b3aa7c");
  }
  paintRailing(pen, [1394, 6], [1960, -64], 34, "#4f4c38");
  return finishPicture(picture, 0);
}

/* ------------------------------------------------------------------ */
/* The white tower and the deck, close to                               */
/* ------------------------------------------------------------------ */

// The Stormvogel's white wall laid out flat, `wide` by `tall` metres: ribbed
// white sheets run with rust and green, two dark window bands, an olive band
// and a red line at the foot. `corner` is how far along (metres) the round
// corner ends and the flat front starts; `heights` where things are (metres up).
export function paintTowerWall(random, wide, tall, corner, heights, pixels) {
  const canvas = document.createElement("canvas");
  canvas.width = pixels;
  canvas.height = Math.round((pixels * tall) / wide);
  const pen = canvas.getContext("2d");
  const unit = pixels / wide;
  pen.setTransform(unit, 0, 0, unit, 0, 0);
  const sheet = [[0, 0], [wide, 0], [wide, tall], [0, tall]];
  paintWall(pen, random, sheet, "#d6dcb0", { columns: 5, rows: 3, dirt: 0.05, streaks: 0, thinnest: 0.02, grime: "92, 98, 52", foot: 0 });
  // Upright ribs of the sheets.
  for (let across = 0; across < wide; across += 0.16) {
    pen.fillStyle = "rgba(104, 110, 66, " + (0.05 + 0.05 * random()) + ")";
    pen.fillRect(across, 0, 0.05, tall);
  }
  // Green and brown runs of dirt, long and faint.
  for (let run = 0; run < 900; run += 1) {
    const across = random() * wide;
    const from = random() * tall * 0.9;
    const long = 0.4 + random() * 2.4;
    const shade = pen.createLinearGradient(0, from, 0, from + long);
    shade.addColorStop(0, "rgba(96, 100, 48, " + (0.05 + random() * 0.2) + ")");
    shade.addColorStop(1, "rgba(96, 100, 48, 0)");
    pen.fillStyle = shade;
    pen.fillRect(across, from, 0.012 + random() * random() * 0.1, long);
  }
  // Seams with rivets.
  const seams = [corner - 3.0, corner, corner + 4.6, corner + 9.4];
  for (const across of seams) {
    pen.fillStyle = "rgba(60, 60, 34, 0.75)";
    pen.fillRect(across, 0, 0.035, tall);
    pen.fillStyle = "rgba(244, 246, 214, 0.5)";
    pen.fillRect(across + 0.035, 0, 0.03, tall);
  }
  for (const up of heights.seams) {
    pen.fillStyle = "rgba(60, 60, 34, 0.7)";
    pen.fillRect(corner - 3, tall - up, 3, 0.03);
    pen.fillRect(corner - 3, tall - up + 0.07, 3, 0.02);
    pen.fillRect(corner, tall - up - 0.5, wide - corner, 0.02);
  }
  pen.fillStyle = "rgba(60, 58, 34, 0.65)";
  for (let up = 1.6; up < tall; up += 0.56) {
    for (const across of [corner - 2.0, corner - 0.55, corner + 0.3, corner + 2.4, corner + 4.4, corner + 7]) {
      pen.fillRect(across, tall - up, 0.035, 0.035);
    }
  }
  // Small hatches and a painted number.
  pen.strokeStyle = "rgba(66, 64, 36, 0.8)";
  pen.lineWidth = 0.03;
  for (const hatch of [[corner + 0.35, 6.1, 0.24, 0.42], [corner - 2.85, 3.3, 0.16, 0.18], [corner + 5.2, 3.2, 0.9, 1.7], [corner + 0.4, 1.0, 0.24, 0.4]]) {
    pen.strokeRect(hatch[0], tall - hatch[1], hatch[2], hatch[3]);
  }
  pen.fillStyle = "rgba(48, 50, 30, 0.88)";
  pen.font = "bold 2.6px 'Arial Narrow', Arial, sans-serif";
  pen.textBaseline = "alphabetic";
  pen.fillText("02", corner + 6.7, tall - 3.3, 2.2);
  pen.font = "bold 0.5px 'Arial Narrow', Arial, sans-serif";
  pen.fillText("STORMVOGEL", corner + 6.7, tall - 2.6, 2.3);

  // The window bands: rounded ends, dark olive glass, a pale sill above.
  for (const band of heights.bands) {
    const top = tall - band[1];
    const deep = band[1] - band[0];
    const right = corner + 3.7;
    pen.fillStyle = "#17180c";
    pen.fillRect(0, top, right, deep);
    pen.fillStyle = "#4a4726";
    pen.fillRect(0, top, right, deep * 0.14);
    for (let across = 0.1; across < right - 0.3; across += 0.92) {
      const glass = pen.createLinearGradient(0, top, 0, top + deep);
      let light = "#3a381c";
      if (across > corner + 1.4) {
        light = "#3c5546";
      }
      glass.addColorStop(0, "#1c1d10");
      glass.addColorStop(1, light);
      pen.fillStyle = glass;
      pen.fillRect(across, top + deep * 0.24, 0.8, deep * 0.62);
    }
    pen.fillStyle = "rgba(246, 246, 214, 0.7)";
    pen.fillRect(0, top + deep, right, 0.04);
    pen.fillStyle = "rgba(70, 70, 40, 0.6)";
    pen.fillRect(0, top - 0.05, right, 0.05);
  }
  // The olive band with its uneven upper edge, and the red line.
  pen.fillStyle = "#776f31";
  pen.beginPath();
  pen.moveTo(0, tall);
  for (let across = 0; across <= wide + 0.2; across += 0.2) {
    pen.lineTo(across, tall - heights.olive + (random() - 0.5) * 0.05);
  }
  pen.lineTo(wide, tall);
  pen.fill();
  for (let run = 0; run < 200; run += 1) {
    pen.fillStyle = "rgba(58, 52, 20, " + random() * 0.3 + ")";
    pen.fillRect(random() * wide, tall - heights.olive * (0.4 + random() * 0.6), 0.04 + random() * 0.3, random() * 0.8);
  }
  pen.fillStyle = "#b42a14";
  pen.fillRect(0, tall - heights.red, wide, heights.red);
  for (let run = 0; run < 120; run += 1) {
    pen.fillStyle = "rgba(56, 14, 8, " + random() * 0.4 + ")";
    pen.fillRect(random() * wide, tall - heights.red * random(), 0.1 + random() * 0.6, 0.05 + random() * 0.1);
  }
  return canvas;
}

// A wall of crimson hull plates, dark with slime at the waterline; `name` is
// written along it. Drawn `wide` by `tall` metres.
export function paintHullWall(random, wide, tall, name, pixels) {
  const canvas = document.createElement("canvas");
  canvas.width = pixels;
  canvas.height = Math.round((pixels * tall) / wide);
  const pen = canvas.getContext("2d");
  const unit = pixels / wide;
  pen.setTransform(unit, 0, 0, unit, 0, 0);
  paintWall(pen, random, [[0, 0], [wide, 0], [wide, tall], [0, tall]], "#5e1712", { columns: Math.round(wide / 1.8), rows: 3, dirt: 0.8, streaks: 420, streakWide: 0.003, thinnest: 0.02, grime: "22, 14, 10", rust: "70, 34, 16", foot: 0.75 });
  writeOnWall(pen, name, wide * 0.2, tall * 0.2, tall * 0.23, wide * 0.3, "rgba(178, 168, 136, 0.7)", 0);
  for (let chip = 0; chip < 260; chip += 1) {
    pen.fillStyle = "rgba(58, 22, 16, " + random() * 0.8 + ")";
    pen.fillRect(random() * wide, random() * tall, 0.02 + random() * 0.16, 0.01 + random() * 0.06);
  }
  return canvas;
}

// The deck under the player's feet, seen from above, 4 m square and tiling:
// old wire netting stretched over dark hollows and rusty beams, torn here and
// there.
export function paintNetting(random, size) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  const unit = size / 4;
  pen.setTransform(unit, 0, 0, unit, 0, 0);
  pen.fillStyle = "#15170c";
  pen.fillRect(0, 0, 4, 4);
  // Beams and pipes in the dark under the net.
  for (const beam of [[0, 0.7, 4, 0.7, 0.2, "#2f2b18"], [0, 2.6, 4, 2.6, 0.26, "#2a2816"], [1.1, 0, 1.1, 4, 0.16, "#332d18"], [3.1, 0, 3.1, 4, 0.2, "#29261a"], [0, 1.6, 4, 1.6, 0.08, "#3b321a"]]) {
    drawLine(pen, [[beam[0], beam[1]], [beam[2], beam[3]]], beam[4], beam[5]);
    drawLine(pen, [[beam[0], beam[1] - beam[4] * 0.36], [beam[2], beam[3] - beam[4] * 0.36]], beam[4] * 0.12, "rgba(140, 124, 72, 0.5)");
  }
  for (let blotch = 0; blotch < 40; blotch += 1) {
    const across = random() * 4;
    const down = random() * 4;
    const radius = 0.1 + random() * 0.5;
    for (const shiftX of [-4, 0, 4]) {
      for (const shiftY of [-4, 0, 4]) {
        const cloud = pen.createRadialGradient(across + shiftX, down + shiftY, 0, across + shiftX, down + shiftY, radius);
        cloud.addColorStop(0, "rgba(6, 8, 4, 0.5)");
        cloud.addColorStop(1, "rgba(6, 8, 4, 0)");
        pen.fillStyle = cloud;
        pen.fillRect(across + shiftX - radius, down + shiftY - radius, radius * 2, radius * 2);
      }
    }
  }
  // Scraps that have fallen through: bent bits of steel that catch the light.
  for (let scrap = 0; scrap < 210; scrap += 1) {
    const from = [0.1 + random() * 3.7, 0.1 + random() * 3.7];
    const turn = random() * 6.3;
    const long = 0.03 + random() * 0.16;
    const tone = random();
    drawLine(pen, [from, [from[0] + Math.cos(turn) * long, from[1] + Math.sin(turn) * long]], 0.008 + random() * 0.03, "rgba(" + Math.round(84 + 80 * tone) + ", " + Math.round(72 + 66 * tone) + ", " + Math.round(34 + 40 * tone) + ", " + (0.25 + random() * 0.55) + ")");
  }
  // The net: bent squares of wire that catch the light on one side, in places.
  const cells = 56;
  const step = 4 / cells;
  // How far a crossing of the net is pulled out of place.
  function pull(column, row, seed) {
    const turnX = ((column % cells) + cells) % cells;
    const turnY = ((row % cells) + cells) % cells;
    const wave = Math.sin((turnX / cells) * Math.PI * 6 + seed) * Math.cos((turnY / cells) * Math.PI * 8 + seed * 2);
    const jitter = Math.sin(turnX * 12.9 + turnY * 78.2 + seed * 37.7) * 0.22;
    return (wave * 0.8 + jitter) * step;
  }
  for (const layer of [[0.012, 0.016, 4, 6, 2], [0, 0.012, 74, 65, 36], [-0.004, 0.005, 158, 142, 88]]) {
    for (let row = 0; row < cells; row += 1) {
      for (let column = 0; column < cells; column += 1) {
        const from = [column * step + pull(column, row, 1) + layer[0], row * step + pull(column, row, 3) + layer[0]];
        const right = [(column + 1) * step + pull(column + 1, row, 1) + layer[0], row * step + pull(column + 1, row, 3) + layer[0]];
        const below = [column * step + pull(column, row + 1, 1) + layer[0], (row + 1) * step + pull(column, row + 1, 3) + layer[0]];
        const isTorn = Math.hypot(column - 38, row - 18) < 3.6 + Math.sin(row * 2.1) || Math.hypot(column - 11, row - 43) < 2.8 + Math.sin(column * 1.7);
        const shine = 0.35 + 0.65 * Math.abs(Math.sin(column * 0.35 + Math.sin(row * 0.5) * 1.6));
        if (!isTorn) {
          drawLine(pen, [from, right], layer[1], "rgba(" + layer[2] + ", " + layer[3] + ", " + layer[4] + ", " + shine + ")");
          drawLine(pen, [from, below], layer[1], "rgba(" + layer[2] + ", " + layer[3] + ", " + layer[4] + ", " + shine * 0.8 + ")");
        }
      }
    }
  }
  // Rust and damp over it all.
  for (let patch = 0; patch < 46; patch += 1) {
    pen.fillStyle = "rgba(74, 46, 20, " + random() * 0.18 + ")";
    pen.beginPath();
    pen.ellipse(0.4 + random() * 3.2, 0.4 + random() * 3.2, 0.05 + random() * 0.35, 0.04 + random() * 0.2, random() * 3, 0, Math.PI * 2);
    pen.fill();
  }
  return canvas;
}

// Worn olive steel for pipes, frames and cables' brackets: a small tile.
export function paintSteel(random, size) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  pen.fillStyle = "#c4bf9e";
  pen.fillRect(0, 0, size, size);
  for (let patch = 0; patch < 60; patch += 1) {
    const across = random() * size;
    const down = random() * size;
    const radius = size * (0.03 + random() * 0.16);
    const tint = ["92, 52, 24", "48, 44, 26", "120, 92, 44"][Math.floor(random() * 3)];
    for (const shiftX of [-size, 0, size]) {
      for (const shiftY of [-size, 0, size]) {
        const cloud = pen.createRadialGradient(across + shiftX, down + shiftY, 0, across + shiftX, down + shiftY, radius);
        cloud.addColorStop(0, "rgba(" + tint + ", 0.42)");
        cloud.addColorStop(1, "rgba(" + tint + ", 0)");
        pen.fillStyle = cloud;
        pen.fillRect(across + shiftX - radius, down + shiftY - radius, radius * 2, radius * 2);
      }
    }
  }
  for (let scratch = 0; scratch < 500; scratch += 1) {
    const tone = random();
    pen.fillStyle = "rgba(46, 38, 20, " + tone * 0.4 + ")";
    if (tone < 0.35) {
      pen.fillStyle = "rgba(246, 240, 204, " + tone * 1.5 + ")";
    }
    pen.fillRect(random() * size, random() * size, size * (0.004 + random() * random() * 0.07), size * (0.004 + random() * 0.014));
  }
  return canvas;
}

// The side of a scratched blue-grey cargo box with a ribbed frame and a code.
export function paintCargo(random, size, code) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  pen.setTransform(size / 100, 0, 0, size / 100, 0, 0);
  paintWall(pen, random, [[0, 0], [100, 0], [100, 100], [0, 100]], "#7d948c", { columns: 2, rows: 3, dirt: 0.9, streaks: 60, grime: "26, 36, 30", rust: "80, 52, 30", foot: 0.4 });
  pen.strokeStyle = "#39483f";
  pen.lineWidth = 6;
  pen.strokeRect(3, 3, 94, 94);
  drawLine(pen, [[4, 50], [96, 50]], 3, "#39483f");
  for (let line = 0; line < 5; line += 1) {
    drawLine(pen, [[14, 62 + line * 6], [60, 62 + line * 6]], 1.4, "rgba(40, 52, 46, 0.7)");
  }
  writeOnWall(pen, code, 70, 28, 22, 36, "rgba(214, 220, 196, 0.85)", 0);
  return canvas;
}

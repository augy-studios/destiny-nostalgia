// Fishing: worn steel for the painted rigs of the Sinking Docks (see
// ponds/sinking-docks.js): walls of uneven plates run with dirt, tanks, round
// legs, bent roofs, railings and the clutter that stands on a roof.
//
// Everything is in the places of the drawing described in sinking-docks-parts.js,
// or in the points of a texture. Walls are given as [top left, top right, bottom
// right, bottom left]. The light comes from high behind the player's left.

import { drawLine, fillShape } from "../scene-paintings.js";
import { TILE_SIZE, makeNoiseTile, noiseAt } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";

/* ------------------------------------------------------------------ */
/* Dirt                                                                 */
/* ------------------------------------------------------------------ */

// One square of dirt that repeats without a seam: `tint` is its colour, and
// coverAt(across, down) how thick it lies (0 to 1).
function paintDirt(tint, coverAt) {
  const canvas = document.createElement("canvas");
  canvas.width = TILE_SIZE;
  canvas.height = TILE_SIZE;
  const pen = canvas.getContext("2d");
  const image = pen.createImageData(TILE_SIZE, TILE_SIZE);
  for (let row = 0; row < TILE_SIZE; row += 1) {
    for (let column = 0; column < TILE_SIZE; column += 1) {
      const spot = (row * TILE_SIZE + column) * 4;
      image.data[spot] = tint[0];
      image.data[spot + 1] = tint[1];
      image.data[spot + 2] = tint[2];
      image.data[spot + 3] = 255 * coverAt(column, row);
    }
  }
  pen.putImageData(image, 0, 0);
  return canvas;
}

// The kinds of dirt that every wall is worn with, painted once for each pond:
// `cloud` lies in soft patches, `runs` has run down, `rust` breaks out in flecks,
// `scour` is where the paint has been rubbed pale, `moss` is a thin olive bloom, and
// `slime` grows up from the sea.
// `tile` is the noise they are made of.
export function makeWear(random) {
  const tile = makeNoiseTile(random);
  // Two noises on top of each other, the second one finer.
  function rough(across, down, fine) {
    return noiseAt(tile, across, down) * 0.6 + noiseAt(tile, across * fine + 71, down * fine + 33) * 0.4;
  }
  return {
    tile,
    cloud: paintDirt([24, 34, 24], (across, down) => {
      return 0.75 * smoothStep(0.42, 0.8, rough(across, down, 5));
    }),
    runs: paintDirt([30, 34, 20], (across, down) => {
      const thread = noiseAt(tile, across * 9, down) * 0.55 + noiseAt(tile, across * 3 + 40, down + 90) * 0.45;
      return 0.8 * smoothStep(0.5, 0.78, thread) * smoothStep(0.34, 0.66, noiseAt(tile, across * 2 + 11, down * 2));
    }),
    rust: paintDirt([104, 58, 28], (across, down) => {
      return 0.85 * smoothStep(0.6, 0.72, rough(across + 19, down * 2, 7)) * smoothStep(0.4, 0.6, noiseAt(tile, across + 140, down));
    }),
    scour: paintDirt([238, 240, 212], (across, down) => {
      return 0.5 * smoothStep(0.54, 0.76, rough(across + 90, down + 150, 6));
    }),
    moss: paintDirt([126, 128, 58], (across, down) => {
      return 0.62 * smoothStep(0.44, 0.78, noiseAt(tile, across * 3 + 12, down + 60) * 0.5 + noiseAt(tile, across * 7, down * 5) * 0.5) * (0.4 + 0.6 * smoothStep(0.3, 0.6, noiseAt(tile, across + 77, down + 20)));
    }),
    slime: paintDirt([10, 18, 8], (across, down) => {
      return 0.9 * smoothStep(0.3, 0.62, noiseAt(tile, across * 4, down) * 0.6 + noiseAt(tile, across * 11 + 5, down * 3) * 0.4);
    }),
  };
}

// Covers whatever the pen is cut to with one kind of dirt, `cover` thick. `size`
// is how many points one of its own is wide, and `long` how far it is drawn out
// downwards.
export function layDirt(pen, random, dirt, cover, size, long) {
  if (cover <= 0) {
    return;
  }
  const reach = 6000 / size;
  pen.save();
  pen.globalAlpha = Math.min(1, cover);
  pen.scale(size, size * long);
  pen.translate(-Math.floor(random() * TILE_SIZE), -Math.floor(random() * TILE_SIZE));
  pen.fillStyle = pen.createPattern(dirt, "repeat");
  pen.fillRect(-reach, -reach / long, reach * 2, (reach * 2) / long);
  pen.restore();
}

/* ------------------------------------------------------------------ */
/* Lines and edges                                                      */
/* ------------------------------------------------------------------ */

// A line that is thick in one place, thin in the next and here and there gone, as
// old seams and worn edges are. `ink` is "r, g, b" and `cover` how strong it is at
// its strongest; `piece` is about how long each piece of it is.
export function drawBroken(pen, random, from, to, width, ink, cover, piece) {
  const count = Math.max(1, Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / piece));
  let level = random();
  for (let part = 0; part < count; part += 1) {
    level = Math.min(1, Math.max(0, level + (random() - 0.48) * 0.8));
    if (level > 0.12) {
      const start = part / count;
      const end = (part + 1.06) / count;
      drawLine(pen, [
        [from[0] + (to[0] - from[0]) * start, from[1] + (to[1] - from[1]) * start],
        [from[0] + (to[0] - from[0]) * end, from[1] + (to[1] - from[1]) * end],
      ], width * (0.55 + 0.75 * level), "rgba(" + ink + ", " + (cover * (0.25 + 0.75 * level)).toFixed(3) + ")");
    }
  }
}

// The place `along` (0 left to 1 right) and `down` (0 top to 1 bottom) on a wall.
export function onWall(wall, along, down) {
  const place = [];
  for (let axis = 0; axis < 2; axis += 1) {
    const top = wall[0][axis] + (wall[1][axis] - wall[0][axis]) * along;
    const bottom = wall[3][axis] + (wall[2][axis] - wall[3][axis]) * along;
    place.push(top + (bottom - top) * down);
  }
  return place;
}

// Fills the part of a wall between two shares along and two shares down.
export function fillOnWall(pen, wall, from, to, top, bottom, colour) {
  fillShape(pen, [onWall(wall, from, top), onWall(wall, to, top), onWall(wall, to, bottom), onWall(wall, from, bottom)], colour);
}

// Keeps the pen to the outline through `points`, until the next pen.restore().
export function cutTo(pen, points) {
  pen.save();
  pen.beginPath();
  for (const point of points) {
    pen.lineTo(point[0], point[1]);
  }
  pen.closePath();
  pen.clip();
}

/* ------------------------------------------------------------------ */
/* Walls                                                                */
/* ------------------------------------------------------------------ */

// Cuts a wall `wide` by `high` points into tall strips of uneven widths, and some of
// those across, so that the plates come to about `plate` ([wide, high]) each. Returns
// [from, to, top, bottom] in shares for each.
function cutPlates(random, wide, high, plate) {
  const plates = [];
  const strips = Math.max(1, Math.round(wide / plate[0]));
  let from = 0;
  for (let strip = 0; strip < strips; strip += 1) {
    let to = (strip + 1 + (random() - 0.5) * 0.7) / strips;
    if (strip === strips - 1) {
      to = 1;
    }
    let top = 0;
    while (top < 1) {
      let bottom = top + (plate[1] * (0.35 + 1.5 * random())) / high;
      if (bottom > 1 - (plate[1] * 0.3) / high) {
        bottom = 1;
      }
      plates.push([from, to, top, bottom]);
      top = bottom;
    }
    from = to;
  }
  return plates;
}

// Paints one worn steel wall in `colour`. `look` may hold: `plate`, about how big
// its plates are ([wide, high] in points); `size`, how big one point of dirt is;
// how thick each kind of dirt lies (`cloud`, `runs`, `rust`, `scour`); `ribs`, how
// far apart its upright folds are (0 for none); `seam`, how wide the seams are and
// `seamInk` their colour; `foot`, how dark it gets at its foot; and `edge`, how
// brightly its top edge catches the light.
export function paintWall(pen, random, wear, wall, colour, look) {
  const wide = Math.hypot(wall[1][0] - wall[0][0], wall[1][1] - wall[0][1]) + 0.5;
  const high = Math.hypot(wall[3][0] - wall[0][0], wall[3][1] - wall[0][1]) + 0.5;
  const worn = Object.assign({ plate: [20, 26], size: 0.5, cloud: 0.55, runs: 0.6, rust: 0.35, scour: 0.4, ribs: 0, seam: 0.9, seamInk: "20, 28, 18", foot: 0.3, edge: 0.4 }, look);
  cutTo(pen, wall);
  fillShape(pen, wall, colour);
  const plates = cutPlates(random, wide, high, worn.plate);
  for (const plate of plates) {
    const tone = random() - 0.5;
    let shade = "rgba(250, 250, 226, " + (tone * 0.15).toFixed(3) + ")";
    if (tone < 0) {
      shade = "rgba(" + worn.seamInk + ", " + (-tone * 0.22).toFixed(3) + ")";
    }
    fillOnWall(pen, wall, plate[0], plate[1], plate[2], plate[3], shade);
  }
  // Upright folds of the sheets, each a soft dark side and a pale one.
  if (worn.ribs > 0) {
    const count = Math.round(wide / worn.ribs);
    for (let rib = 0; rib < count; rib += 1) {
      const from = (rib + 0.15 * random()) / count;
      fillOnWall(pen, wall, from, from + 0.42 / count, 0, 1, "rgba(" + worn.seamInk + ", " + (0.05 + 0.09 * random()).toFixed(3) + ")");
      fillOnWall(pen, wall, from + 0.42 / count, from + 0.66 / count, 0, 1, "rgba(250, 250, 226, " + (0.03 + 0.07 * random()).toFixed(3) + ")");
    }
  }
  // The dirt lies along the wall, not along the picture.
  pen.save();
  pen.transform((wall[1][0] - wall[0][0]) / wide, (wall[1][1] - wall[0][1]) / wide, (wall[3][0] - wall[0][0]) / high, (wall[3][1] - wall[0][1]) / high, wall[0][0], wall[0][1]);
  layDirt(pen, random, wear.scour, worn.scour, worn.size, 1.4);
  layDirt(pen, random, wear.cloud, worn.cloud, worn.size * 1.3, 1);
  layDirt(pen, random, wear.runs, worn.runs, worn.size, 2.4);
  layDirt(pen, random, wear.rust, worn.rust, worn.size, 1);
  pen.restore();
  // Seams, with dirt that has bled out of them.
  for (const plate of plates) {
    const corner = onWall(wall, plate[0], plate[2]);
    if (plate[2] > 0) {
      const end = onWall(wall, plate[1], plate[2]);
      drawBroken(pen, random, corner, end, worn.seam * 3.4, worn.seamInk, 0.14, worn.plate[0] * 0.5);
      drawBroken(pen, random, corner, end, worn.seam, worn.seamInk, 0.3 + 0.5 * random(), worn.plate[0] * 0.3);
    }
    if (plate[0] > 0) {
      const end = onWall(wall, plate[0], plate[3]);
      drawBroken(pen, random, corner, end, worn.seam, worn.seamInk, 0.3 + 0.5 * random(), worn.plate[1] * 0.3);
    }
    // Something has leaked out of some of the corners and dried on its way down.
    if (random() < 0.4) {
      const long = ((0.4 + random()) * worn.plate[1]) / high;
      const half = (worn.seam * (0.5 + random() * 1.6)) / wide;
      const at = plate[0] + (plate[1] - plate[0]) * random();
      const foot = Math.min(1, plate[2] + long);
      const stain = pen.createLinearGradient(...onWall(wall, at, plate[2]), ...onWall(wall, at, foot));
      stain.addColorStop(0, "rgba(" + worn.seamInk + ", " + (0.2 + random() * 0.4).toFixed(3) + ")");
      stain.addColorStop(1, "rgba(" + worn.seamInk + ", 0)");
      fillShape(pen, [onWall(wall, at - half, plate[2]), onWall(wall, at + half, plate[2]), onWall(wall, at + half * 0.4, foot), onWall(wall, at - half * 0.3, foot)], stain);
    }
  }
  if (worn.foot > 0) {
    const shade = pen.createLinearGradient(...onWall(wall, 0.5, 0.45), ...onWall(wall, 0.5, 1));
    shade.addColorStop(0, "rgba(" + worn.seamInk + ", 0)");
    shade.addColorStop(1, "rgba(" + worn.seamInk + ", " + worn.foot + ")");
    fillShape(pen, wall, shade);
  }
  pen.restore();
  if (worn.edge > 0) {
    drawBroken(pen, random, wall[0], wall[1], worn.seam * 1.3, "236, 236, 204", worn.edge, worn.plate[0] * 0.4);
  }
}

// Rounds the upright corner between two walls: light turns into shade over `half`
// points to each side of it, from its top to its bottom.
export function roundCorner(pen, top, bottom, half, light, dark) {
  const shade = pen.createLinearGradient(top[0] - half, 0, top[0] + half, 0);
  shade.addColorStop(0, "rgba(" + light + ", 0)");
  shade.addColorStop(0.36, "rgba(" + light + ", 0.55)");
  shade.addColorStop(0.52, "rgba(" + dark + ", 0.24)");
  shade.addColorStop(1, "rgba(" + dark + ", 0)");
  fillShape(pen, [[top[0] - half, top[1]], [top[0] + half, top[1]], [bottom[0] + half, bottom[1]], [bottom[0] - half, bottom[1]]], shade);
}

// A dark band of windows let into a wall: shade under its upper edge, panes that
// each mirror a little differently, and a worn sill that catches the light.
export function paintBand(pen, random, wall, from, to, top, bottom, colour) {
  const tall = Math.abs(onWall(wall, from, bottom)[1] - onWall(wall, from, top)[1]);
  fillOnWall(pen, wall, from, to, top, bottom, colour);
  const wide = Math.hypot(onWall(wall, to, top)[0] - onWall(wall, from, top)[0], tall);
  const count = Math.max(2, Math.round(wide / (tall * 2.4 + 4)));
  for (let pane = 0; pane < count; pane += 1) {
    const start = from + ((to - from) * (pane + 0.08)) / count;
    const end = from + ((to - from) * (pane + 0.9)) / count;
    fillOnWall(pen, wall, start, end, top + (bottom - top) * 0.35, bottom - (bottom - top) * 0.12, "rgba(120, 164, 144, " + (0.05 + random() * 0.28).toFixed(3) + ")");
  }
  drawBroken(pen, random, onWall(wall, from, bottom), onWall(wall, to, bottom), 0.8, "226, 230, 196", 0.55, 7);
  drawBroken(pen, random, onWall(wall, from, top), onWall(wall, to, top), 1, "14, 22, 14", 0.6, 9);
}

// Writes painted letters centred on a place: `height` in the drawing's points,
// `width` the widest they may be, slanted to lie along a wall.
export function writeOnWall(pen, text, across, down, height, width, colour, slope) {
  pen.save();
  pen.transform(1, slope, 0, 1, across, down);
  pen.font = "bold " + height + "px 'Arial Narrow', 'Roboto Condensed', Arial, sans-serif";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.fillStyle = colour;
  pen.fillText(text, 0, 0, width);
  pen.restore();
}

/* ------------------------------------------------------------------ */
/* Round things                                                         */
/* ------------------------------------------------------------------ */

// The outline of something upright and round: from its top edge, seen a little
// from below, to its foot, which bends down by `bend` points.
function roundOutline(tank, bend) {
  const { left, right, top, bottom, lean } = tank;
  const points = [];
  for (let step = 0; step <= 12; step += 1) {
    const share = step / 12;
    points.push([left + (right - left) * share, top - Math.sin(share * Math.PI) * bend * 0.6]);
  }
  for (let step = 12; step >= 0; step -= 1) {
    const share = step / 12;
    points.push([left + lean + (right - left) * share, bottom + Math.sin(share * Math.PI) * bend]);
  }
  return points;
}

// A line round a tank, `share` of the way down it.
function hoopOf(tank, share, bend) {
  const { left, right, top, bottom, lean } = tank;
  const down = top + (bottom - top) * share;
  const points = [];
  for (let step = 0; step <= 10; step += 1) {
    const along = step / 10;
    points.push([left + lean * share + (right - left) * along, down + Math.sin(along * Math.PI) * bend * (1.6 * share - 0.6)]);
  }
  return points;
}

// A stout upright tank ({ left, right, top, bottom, lean }) of rolled plates, lit
// on its left. `look` holds the colour of its `wall`, of its dark `foot` and of
// its `rim`, how far up the foot goes (`footShare`), `legs`, how long the stilts
// are that it stands on (0 for none), and `dirt`, how thick it lies.
export function paintTank(pen, random, wear, tank, look) {
  const { left, right, top, bottom, lean } = tank;
  const wide = right - left;
  const bend = wide * 0.09;
  if (look.legs > 0) {
    // A funnel, and stilts braced against each other.
    const foot = bottom + look.legs;
    fillShape(pen, [[left + lean + wide * 0.16, bottom], [right + lean - wide * 0.1, bottom], [right + lean - wide * 0.36, bottom + look.legs * 0.55], [left + lean + wide * 0.42, bottom + look.legs * 0.55]], "#59583a");
    fillShape(pen, [[left + lean + wide * 0.55, bottom], [right + lean - wide * 0.1, bottom], [right + lean - wide * 0.36, bottom + look.legs * 0.55], [left + lean + wide * 0.55, bottom + look.legs * 0.55]], "#2b2f1e");
    for (const leg of [[0.02, -0.1, 0.84], [0.2, 0.16, 1], [0.5, 0.46, 0.78], [0.74, 0.8, 1], [0.98, 1.1, 0.88]]) {
      const from = [left + lean + wide * leg[0], bottom - 1];
      const to = [left + lean + wide * leg[1], bottom + look.legs * leg[2]];
      drawLine(pen, [from, to], 2.2, "#232b1c");
      drawLine(pen, [[from[0] - 0.6, from[1]], [to[0] - 0.6, to[1]]], 0.7, "rgba(150, 156, 118, 0.7)");
    }
    drawLine(pen, [[left + lean, bottom + look.legs * 0.4], [left + lean + wide * 0.8, foot - 3]], 0.8, "#2c3322");
    drawLine(pen, [[right + lean, bottom + look.legs * 0.36], [left + lean + wide * 0.18, foot - 4]], 0.8, "#2c3322");
  }
  cutTo(pen, roundOutline(tank, bend));
  pen.fillStyle = look.wall;
  pen.fillRect(left - wide, top - bend * 2, wide * 3 + Math.abs(lean), bottom - top + bend * 4);
  // The dark foot, with a ragged upper edge.
  const footTop = 1 - look.footShare;
  const edge = hoopOf(tank, footTop, bend);
  for (const point of edge) {
    point[1] += (random() - 0.5) * 1.6;
  }
  fillShape(pen, edge.concat([[right + lean + 4, bottom + bend * 2], [left + lean - 4, bottom + bend * 2]]), look.foot);
  layDirt(pen, random, wear.scour, 0.5 * look.dirt, 0.34, 1.2);
  layDirt(pen, random, wear.cloud, 0.7 * look.dirt, 0.4, 1.6);
  layDirt(pen, random, wear.runs, 1.0 * look.dirt, 0.42, 1.8);
  layDirt(pen, random, wear.rust, 0.5 * look.dirt, 0.3, 1.2);
  // Seams: hoops, and short uprights between them that do not line up.
  const hoops = [0.03, 0.2 + random() * 0.06, 0.42 + random() * 0.08, 0.64 + random() * 0.08, footTop];
  for (let index = 0; index < hoops.length; index += 1) {
    const hoop = hoopOf(tank, hoops[index], bend);
    for (let step = 0; step + 1 < hoop.length; step += 1) {
      drawBroken(pen, random, hoop[step], hoop[step + 1], 0.9, "22, 28, 18", 0.75, 5);
    }
    if (index + 1 < hoops.length) {
      for (let plate = 0; plate < 3; plate += 1) {
        const share = 0.12 + random() * 0.8;
        const topPoint = hoopOf(tank, hoops[index], bend)[Math.round(share * 10)];
        const nextPoint = hoopOf(tank, hoops[index + 1], bend)[Math.round(share * 10)];
        drawBroken(pen, random, topPoint, nextPoint, 0.8, "22, 28, 18", 0.6, 6);
      }
    }
  }
  // Round shading: lit left of its middle, deep shade on the right.
  const slope = [bottom - top, -lean];
  const reach = Math.hypot(slope[0], slope[1]);
  const shade = pen.createLinearGradient(left, top, left + (wide * slope[0] * slope[0]) / (reach * reach), top + (wide * slope[0] * slope[1]) / (reach * reach));
  shade.addColorStop(0, "rgba(18, 28, 18, 0.42)");
  shade.addColorStop(0.16, "rgba(18, 28, 18, 0.06)");
  shade.addColorStop(0.32, "rgba(252, 252, 224, 0.26)");
  shade.addColorStop(0.5, "rgba(18, 28, 18, 0.04)");
  shade.addColorStop(0.78, "rgba(16, 26, 18, 0.52)");
  shade.addColorStop(1, "rgba(14, 24, 18, 0.74)");
  pen.fillStyle = shade;
  pen.fillRect(left - wide, top - bend * 2, wide * 3 + Math.abs(lean), bottom - top + bend * 4);
  // The shade under its rim.
  const under = pen.createLinearGradient(0, top, 0, top + wide * 0.4);
  under.addColorStop(0, "rgba(14, 20, 12, 0.6)");
  under.addColorStop(1, "rgba(14, 20, 12, 0)");
  pen.fillStyle = under;
  pen.fillRect(left - 4, top - bend * 2, wide + 8 + Math.abs(lean), wide * 0.5 + bend * 2);
  pen.restore();
  // Its rim stands out a little, with short brackets under it.
  const rim = hoopOf(tank, 0.02, bend);
  rim[0][0] -= wide * 0.05;
  rim[10][0] += wide * 0.05;
  drawLine(pen, rim, 2.6, look.rim);
  for (let step = 0; step + 1 < rim.length; step += 1) {
    drawBroken(pen, random, [rim[step][0], rim[step][1] - 1], [rim[step + 1][0], rim[step + 1][1] - 1], 0.8, "232, 232, 200", 0.5, 4);
    if (step % 2 === 0) {
      drawLine(pen, [[rim[step][0] + 1.5, rim[step][1] + 1], [rim[step][0] + 4 + random(), rim[step][1] + 4.5]], 1, "rgba(26, 32, 20, 0.8)");
    }
  }
}

// One round leg of a rig, from under its deck (`top`) down into the mist, `half` as
// wide to each side. It flares out at the top; the red paint is on its lit side
// when `isRed`, and slime and rust have grown up it.
export function paintLeg(pen, random, wear, leg) {
  const { middle, top, bottom, half, isRed, isClear } = leg;
  const tall = bottom - top;
  const left = [];
  const right = [];
  for (let step = 0; step <= 16; step += 1) {
    const share = step / 16;
    const flare = 0.95 * Math.pow(1 - Math.min(1, share * 3.4), 2.2);
    left.push([middle - half * (1 + flare), top + tall * share]);
    right.unshift([middle + half * (1 + flare * 0.9), top + tall * share]);
  }
  cutTo(pen, left.concat(right));
  const shade = pen.createLinearGradient(middle - half * 1.25, 0, middle + half * 1.25, 0);
  let tones = [[86, 122, 98], [104, 136, 104], [66, 98, 76], [44, 70, 54], [54, 84, 66]];
  if (isRed) {
    tones = [[118, 66, 50], [158, 78, 58], [98, 66, 50], [44, 62, 48], [54, 80, 62]];
  }
  const stops = [0, 0.24, 0.5, 0.74, 1];
  for (let index = 0; index < stops.length; index += 1) {
    shade.addColorStop(stops[index], "rgb(" + tones[index].join(", ") + ")");
  }
  pen.fillStyle = shade;
  pen.fillRect(middle - half * 2.2, top - 4, half * 4.4, tall + 8);
  layDirt(pen, random, wear.scour, 0.3, 0.4, 2);
  layDirt(pen, random, wear.cloud, 0.6, 0.5, 1.4);
  layDirt(pen, random, wear.runs, 0.8, 0.5, 3);
  layDirt(pen, random, wear.rust, 0.5, 0.4, 1.6);
  // Welds round it, bent because it is round and seen from below.
  let down = top + tall * 0.1;
  while (down < bottom) {
    for (let step = -4; step < 4; step += 1) {
      const from = [middle + (half * step) / 3.4, down - half * 0.12 * (1 - (step * step) / 16)];
      const to = [middle + (half * (step + 1)) / 3.4, down - half * 0.12 * (1 - ((step + 1) * (step + 1)) / 16)];
      drawBroken(pen, random, from, to, 0.9, "26, 34, 24", 0.55, 5);
    }
    if (random() < 0.7) {
      const across = middle + (random() - 0.6) * half;
      drawBroken(pen, random, [across, down], [across, down + tall * 0.16], 0.8, "26, 34, 24", 0.5, 6);
    }
    down += tall * (0.1 + random() * 0.12);
  }
  // The deck's shadow on it.
  const under = pen.createLinearGradient(0, top, 0, top + tall * 0.2);
  under.addColorStop(0, "rgba(16, 28, 20, 0.62)");
  under.addColorStop(1, "rgba(16, 28, 20, 0)");
  pen.fillStyle = under;
  pen.fillRect(middle - half * 2.2, top - 4, half * 4.4, tall * 0.22);
  pen.restore();
  if (isClear) {
    return;
  }
  // The mist takes it from the foot up.
  pen.save();
  pen.globalCompositeOperation = "destination-out";
  const fade = pen.createLinearGradient(0, top + tall * 0.12, 0, bottom);
  fade.addColorStop(0, "rgba(0, 0, 0, 0)");
  fade.addColorStop(0.35, "rgba(0, 0, 0, 0.3)");
  fade.addColorStop(0.7, "rgba(0, 0, 0, 0.8)");
  fade.addColorStop(1, "rgba(0, 0, 0, 1)");
  pen.fillStyle = fade;
  pen.fillRect(middle - half * 2.2, top + tall * 0.12, half * 4.4, tall);
  pen.restore();
}

// A round housing for an aerial, on a short neck: pale panels, dirty underneath.
// `light` and `dark` are "r, g, b".
export function paintRadome(pen, random, across, down, radius, light, dark) {
  fillShape(pen, [[across - radius * 0.42, down + radius * 0.7], [across + radius * 0.42, down + radius * 0.7], [across + radius * 0.56, down + radius * 1.6], [across - radius * 0.56, down + radius * 1.6]], "rgb(" + dark + ")");
  const shade = pen.createRadialGradient(across - radius * 0.4, down - radius * 0.45, radius * 0.05, across - radius * 0.1, down, radius * 1.1);
  shade.addColorStop(0, "rgb(" + light + ")");
  shade.addColorStop(0.45, "rgba(" + light + ", 0.9)");
  shade.addColorStop(1, "rgb(" + dark + ")");
  pen.save();
  pen.beginPath();
  pen.ellipse(across, down, radius, radius * 0.96, 0, 0, Math.PI * 2);
  pen.clip();
  pen.fillStyle = "rgb(" + dark + ")";
  pen.fillRect(across - radius, down - radius, radius * 2, radius * 2);
  pen.fillStyle = shade;
  pen.fillRect(across - radius, down - radius, radius * 2, radius * 2);
  pen.lineWidth = 0.6;
  pen.strokeStyle = "rgba(" + dark + ", 0.5)";
  for (const bend of [-0.55, 0.12, 0.7]) {
    pen.beginPath();
    pen.ellipse(across, down, Math.abs(bend) * radius, radius, 0.12, Math.PI * (0.5 + Math.sign(bend)), Math.PI * (1.5 + Math.sign(bend)));
    pen.stroke();
  }
  for (let spot = 0; spot < radius * 2; spot += 1) {
    pen.fillStyle = "rgba(" + dark + ", " + (random() * 0.45).toFixed(3) + ")";
    pen.beginPath();
    pen.ellipse(across + (random() - 0.4) * radius * 1.6, down + (random() - 0.2) * radius * 1.4, radius * 0.3 * random() + 0.4, radius * 0.2 * random() + 0.3, random() * 3, 0, Math.PI * 2);
    pen.fill();
  }
  pen.restore();
}

// A low round roof of beaten green sheets on a drum, with a cap on top of it.
export function paintCupola(pen, random, wear, across, foot, half, tall) {
  fillShape(pen, [[across - half * 1.08, foot], [across + half * 1.08, foot], [across + half * 1.08, foot + tall * 0.34], [across - half * 1.08, foot + tall * 0.34]], "#50685a");
  drawBroken(pen, random, [across - half * 1.08, foot + 0.6], [across + half * 1.08, foot + 0.6], 1.2, "206, 214, 178", 0.7, 6);
  const outline = [];
  for (let step = 0; step <= 20; step += 1) {
    const turn = Math.PI * (1 + step / 20);
    outline.push([across + Math.cos(turn) * half, foot + Math.sin(turn) * tall]);
  }
  cutTo(pen, outline);
  const shade = pen.createLinearGradient(across - half, 0, across + half, 0);
  shade.addColorStop(0, "#3f8f80");
  shade.addColorStop(0.3, "#74b8a2");
  shade.addColorStop(0.62, "#3f8878");
  shade.addColorStop(1, "#25594e");
  pen.fillStyle = shade;
  pen.fillRect(across - half, foot - tall, half * 2, tall);
  layDirt(pen, random, wear.runs, 0.7, 0.3, 1.2);
  layDirt(pen, random, wear.cloud, 0.6, 0.3, 1);
  for (const lean of [-0.8, -0.45, -0.12, 0.2, 0.52, 0.82]) {
    drawLine(pen, [[across + lean * half, foot], [across + lean * half * 0.8, foot - tall * 0.62], [across + lean * half * 0.14, foot - tall]], 0.7, "rgba(24, 58, 50, 0.55)");
  }
  pen.restore();
  fillShape(pen, [[across - half * 0.24, foot - tall * 1.12], [across + half * 0.24, foot - tall * 1.12], [across + half * 0.32, foot - tall * 0.88], [across - half * 0.32, foot - tall * 0.88]], "#4b5a48");
  drawLine(pen, [[across - half * 0.4, foot - tall * 1.14], [across + half * 0.36, foot - tall * 1.14]], 0.9, "#8c987a");
}

/* ------------------------------------------------------------------ */
/* What stands on a roof                                                */
/* ------------------------------------------------------------------ */

// A railing from one place to another: posts at uneven distances, some bent, and
// two or three thin bars, broken off here and there.
export function paintRailing(pen, random, from, to, height, colour) {
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  let along = 0;
  let last = null;
  while (along <= long) {
    const share = along / long;
    const foot = [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share];
    const head = [foot[0] + (random() - 0.5) * 1.4, foot[1] - height * (0.9 + random() * 0.14)];
    drawLine(pen, [foot, head], 0.9, colour);
    if (last !== null) {
      for (const rise of [1, 0.62, 0.3]) {
        if (random() < 0.9) {
          drawLine(pen, [[last[0][0] + (last[1][0] - last[0][0]) * rise, last[0][1] + (last[1][1] - last[0][1]) * rise], [foot[0] + (head[0] - foot[0]) * rise, foot[1] + (head[1] - foot[1]) * rise]], 0.55 + 0.35 * rise, colour);
        }
      }
    }
    last = [foot, head];
    along += 5 + random() * 5.5;
  }
}

// Boxes, pipes, vents and thin aerials along the edge of a roof, all different.
// `share` (0 to 1) is how crowded it is.
export function paintClutter(pen, random, from, to, share) {
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  let along = random() * 5;
  while (along < long) {
    const place = [from[0] + ((to[0] - from[0]) * along) / long, from[1] + ((to[1] - from[1]) * along) / long];
    const kind = random();
    const size = 2 + random() * 4;
    if (random() < share) {
      if (kind < 0.42) {
        // A box, lit on the left.
        fillShape(pen, [[place[0], place[1] - size], [place[0] + size * 1.5, place[1] - size * 1.06], [place[0] + size * 1.5, place[1] + 1], [place[0], place[1] + 1]], "#6d7a5e");
        fillShape(pen, [[place[0] + size, place[1] - size], [place[0] + size * 1.7, place[1] - size * 0.9], [place[0] + size * 1.7, place[1] + 1], [place[0] + size, place[1] + 1]], "#34453a");
        drawLine(pen, [[place[0], place[1] - size], [place[0] + size * 1.4, place[1] - size * 1.06]], 0.8, "#b6b992");
      } else if (kind < 0.62) {
        // A vent with a hood.
        drawLine(pen, [[place[0], place[1] + 1], [place[0], place[1] - size]], 1.8, "#50604e");
        drawLine(pen, [[place[0] - 1.6, place[1] - size], [place[0] + 2, place[1] - size - 0.6]], 1.5, "#8f9a7a");
      } else if (kind < 0.84) {
        const lean = (random() - 0.5) * 2;
        drawLine(pen, [[place[0], place[1]], [place[0] + lean, place[1] - size * (2 + random() * 2.4)]], 0.6, "#40564a");
        drawLine(pen, [[place[0] + lean - 1.6, place[1] - size * 1.7], [place[0] + lean + 1.6, place[1] - size * 1.7]], 0.5, "#40564a");
      } else {
        // A pipe that comes up and goes down again.
        drawLine(pen, [[place[0], place[1] + 1], [place[0], place[1] - size * 0.7], [place[0] + size * 2.4, place[1] - size * 0.8], [place[0] + size * 2.4, place[1] + 1]], 1.3, "#5d6c57");
      }
    }
    along += 3 + random() * 9;
  }
}

// A thin lattice mast with a few plates and drums hung on it.
export function paintMast(pen, random, across, foot, head, half) {
  const ink = "#33564b";
  drawLine(pen, [[across - half, foot], [across - half * 0.5, head]], 1.3, ink);
  drawLine(pen, [[across + half, foot], [across + half * 0.5, head]], 1.3, ink);
  let down = foot;
  let side = 1;
  while (down > head) {
    const wide = half * (0.5 + (0.5 * (down - head)) / (foot - head));
    const next = down - (5 + random() * 4);
    drawLine(pen, [[across - wide * side, down], [across + wide * side, next]], 0.8, ink);
    drawLine(pen, [[across - wide, next], [across + wide, next]], 0.6, ink);
    side = -side;
    down = next;
  }
  for (let drum = 0; drum < 7; drum += 1) {
    const at = head + (foot - head) * random() * 0.7;
    let out = half + 1 + random() * 2;
    if (random() < 0.5) {
      out = -out;
    }
    fillShape(pen, [[across + out - 1.6, at - 1.6], [across + out + 1.4, at - 2], [across + out + 1.6, at + 1.8], [across + out - 1.4, at + 1.6]], "#4a6a5c");
  }
  drawLine(pen, [[across, head + 2], [across, head - 26]], 0.8, ink);
}

// Lays haze of one colour over what is painted and nowhere else: `cover` of it at
// the top of the picture, changing to `low` at `line`.
export function layHaze(picture, colour, cover, low, line) {
  const { pen, left, top, right, bottom } = picture;
  const shade = pen.createLinearGradient(0, top, 0, line);
  shade.addColorStop(0, "rgba(" + colour + ", " + cover + ")");
  shade.addColorStop(1, "rgba(" + colour + ", " + low + ")");
  pen.save();
  pen.globalCompositeOperation = "source-atop";
  pen.fillStyle = shade;
  pen.fillRect(left, top, right - left, bottom - top);
  pen.restore();
}

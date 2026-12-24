// Fishing: paints the broken stones on the far shore of the Cistern (see
// ponds/nessus-shore.js).
//
// Each stone is a solid cut out of space by flat planes, standing at its real place
// in the world. For every point of a picture the painter looks along the player's line
// of sight, finds the plane it meets first, and works out how the light, the shade of
// the other stones, the dirt and the mist look there. The planes are roughened by
// noise and rounded where they meet, so no edge is ruled and no rock has facets.
// Colours are written as they should look on the screen.

import { noiseAt } from "../scene-rock-paint.js";
import { WATER_LEVEL, smoothStep } from "../scene-terrain.js";

// Where the player's eye is.
export const EYE = [0, 1.7, 0.2];
// The way to the sun: high at the left, a little behind the player.
const SUN = [-0.58, 0.74, 0.34];
// The way most of the sky's light comes from, for the soft shade under things.
const SKY = [0.12, 0.88, 0.46];
// How many numbers describe a plane: its normal, how far out it is, how broken it is,
// two shares of the noise that roughens it, and what it gives at the player's eye.
const PLANE_SIZE = 8;
// The eight corners of a box, two metres to a side, round its middle.
const BOX_CORNERS = [[-1, -1, -1], [1, -1, -1], [-1, 1, -1], [1, 1, -1], [-1, -1, 1], [1, -1, 1], [-1, 1, 1], [1, 1, 1]];
// Metres that the painted stone and the painted panels cover before they repeat.
const STONE_TILE = 26;
const PANEL_TILE = 9;
// The colour of the mist between the player and the far shore, and right on the milk.
const HAZE = [140, 204, 174];
const LOW_MIST = [184, 214, 206];

/* ------------------------------------------------------------------ */
/* Cutting stones                                                       */
/* ------------------------------------------------------------------ */

// Turns a direction about the upright axis, then leans it back and tilts it aside.
function turned(way, turn, lean, tilt) {
  let [x, y, z] = way;
  [y, z] = [y * Math.cos(lean) - z * Math.sin(lean), y * Math.sin(lean) + z * Math.cos(lean)];
  [x, y] = [x * Math.cos(tilt) - y * Math.sin(tilt), x * Math.sin(tilt) + y * Math.cos(tilt)];
  [x, z] = [x * Math.cos(turn) + z * Math.sin(turn), z * Math.cos(turn) - x * Math.sin(turn)];
  return [x, y, z];
}

// Makes a stone from its `planes` ([normal, a place on it, how broken it is] each).
// All of it lies between its `corners` and inside a ball `reach` metres round `middle`.
// `look` is how it is painted (see LOOK).
function cutStone(random, planes, corners, middle, reach, look) {
  const numbers = new Float64Array(planes.length * PLANE_SIZE);
  planes.forEach(function writePlane(plane, index) {
    const [normal, place, broken] = plane;
    const length = Math.hypot(normal[0], normal[1], normal[2]);
    const start = index * PLANE_SIZE;
    let distance = 0;
    let atEye = 0;
    for (let axis = 0; axis < 3; axis += 1) {
      numbers[start + axis] = normal[axis] / length;
      distance += (normal[axis] / length) * place[axis];
      atEye += (normal[axis] / length) * EYE[axis];
    }
    const spin = random() * Math.PI * 2;
    numbers[start + 3] = distance;
    numbers[start + 4] = broken;
    numbers[start + 5] = Math.cos(spin) * (1 + 3 * broken);
    numbers[start + 6] = Math.sin(spin) * (1 + 3 * broken);
    numbers[start + 7] = distance - atEye;
  });
  return Object.assign({ numbers, corners, middle, reach, shift: random() * 256 }, LOOK, look);
}

// How a stone looks unless it says otherwise: its colours in the light and in the shade,
// how uneven its faces are and how far its edges are rounded (metres), how dirty and how
// pitted it is, how mossy it is, how far the moss hangs from its top (metres) and how
// much of it grows in patches lower down, how much mist lies before it, whether it is a round column, and where its skin is broken off (`biteAt`, see shadeStone).
const LOOK = {
  light: [226, 236, 228], shade: [84, 104, 92], wear: 0.22, round: 0.16, chips: 0.3,
  dirt: 0.6, pits: 0.4, moss: 0, mossLong: 2, patches: 0.7, haze: 0.16, mist: 0.5, isRound: false, biteAt: null,
};

// A block standing on (x, y, z), the middle of the foot of its front, with corners
// knocked off it.
export function cutBlock(random, block, look) {
  const { x, y, z, wide, tall, deep, turn = 0, lean = 0, tilt = 0, knocks = 5 } = block;
  const middle = [x, y + tall / 2, z - deep / 2];
  const half = [wide / 2, tall / 2, deep / 2];
  const planes = [];
  // Adds the plane that faces `way` and touches the block, `inward` metres in from there.
  function addPlane(way, inward, broken) {
    const length = Math.hypot(way[0], way[1], way[2]);
    const reach = (Math.abs(way[0]) * half[0] + Math.abs(way[1]) * half[1] + Math.abs(way[2]) * half[2]) / length - inward;
    const facing = turned([way[0] / length, way[1] / length, way[2] / length], turn, lean, tilt);
    planes.push([facing, [middle[0] + facing[0] * reach, middle[1] + facing[1] * reach, middle[2] + facing[2] * reach], broken]);
  }
  for (const way of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
    // No face is quite square to the others.
    addPlane([way[0] + (random() - 0.5) * 0.09, way[1] + (random() - 0.5) * 0.07, way[2] + (random() - 0.5) * 0.09], 0, 0);
  }
  const small = Math.min(wide, tall, deep);
  for (let knock = 0; knock < knocks; knock += 1) {
    let side = 1;
    if (random() < 0.5) {
      side = -1;
    }
    // Most run along an edge, and a few take off a corner.
    let way = [side * (0.7 + random() * 0.6), (random() - 0.4) * 0.3, 0.5 + random() * 0.8];
    if (random() < 0.5) {
      way = [side * random() * 0.3, 0.7 + random() * 0.7, 0.5 + random() * 0.7];
    }
    let taken = small * (0.03 + random() * 0.09);
    if (random() < 0.35) {
      way = [side * (0.6 + random() * 0.5), 0.6 + random() * 0.6, 0.4 + random() * 0.6];
      taken = small * (0.1 + random() * 0.3);
    }
    addPlane(way, taken, 0.7);
  }
  const corners = [];
  for (const side of BOX_CORNERS) {
    const way = turned([side[0] * half[0] * 1.06, side[1] * half[1] * 1.06, side[2] * half[2] * 1.06], turn, lean, tilt);
    corners.push([middle[0] + way[0], middle[1] + way[1], middle[2] + way[2]]);
  }
  return cutStone(random, planes, corners, middle, Math.hypot(half[0], half[1], half[2]) * 1.06, look);
}

// A worn boulder round `middle`: a ball `radii` metres to each side with many broad
// faces cut off it. Its `lines` are a few more cuts, [the way they face, how far out
// from 0 to 1, how broken].
export function cutBoulder(random, boulder, look) {
  const { middle, radii, turn = 0, cuts = 20, lines = [] } = boulder;
  const planes = [];
  // Adds one cut, `out` of the way from the middle to the ball's skin.
  function addCut(way, out, broken) {
    const length = Math.hypot(way[0], way[1], way[2]);
    const skin = [way[0] / length, way[1] / length, way[2] / length];
    const place = turned([skin[0] * radii[0] * out, skin[1] * radii[1] * out, skin[2] * radii[2] * out], turn, 0, 0);
    const facing = turned([skin[0] / radii[0], skin[1] / radii[1], skin[2] / radii[2]], turn, 0, 0);
    planes.push([facing, [middle[0] + place[0], middle[1] + place[1], middle[2] + place[2]], broken]);
  }
  for (let cut = 0; cut < cuts; cut += 1) {
    // Spread evenly round the ball, then pushed about.
    const up = 1 - (2 * (cut + 0.5)) / cuts;
    const around = cut * 2.4 + random() * 1.1;
    const out = Math.sqrt(1 - up * up);
    let broken = 0;
    if (random() < 0.3) {
      broken = 0.5;
    }
    addCut([Math.cos(around) * out, up + (random() - 0.5) * 0.3, Math.sin(around) * out], 0.74 + random() * 0.2, broken);
  }
  for (const line of lines) {
    addCut(line[0], line[1], line[2]);
  }
  const corners = [];
  for (const side of BOX_CORNERS) {
    const way = turned([side[0] * radii[0] * 1.06, side[1] * radii[1] * 1.06, side[2] * radii[2] * 1.06], turn, 0, 0);
    corners.push([middle[0] + way[0], middle[1] + way[1], middle[2] + way[2]]);
  }
  return cutStone(random, planes, corners, middle, Math.max(radii[0], radii[1], radii[2]) * 1.2, look);
}

// A slab cut to an outline as seen from the front: its corners [x, y] in order against
// the clock, with no corner that points inward, each with how broken the edge from it to
// the next is. Its front stands at `front` over the first corner and faces `facing`.
export function cutSlab(random, slab, look) {
  const { outline, front, deep, facing } = slab;
  const planes = [[facing, [outline[0][0], outline[0][1], front], 0], [[0, 0, -1], [0, 0, front - deep], 0]];
  let left = outline[0][0];
  let right = left;
  let bottom = outline[0][1];
  let top = bottom;
  outline.forEach(function addEdge(corner, index) {
    const next = outline[(index + 1) % outline.length];
    planes.push([[next[1] - corner[1], corner[0] - next[0], (random() - 0.4) * 0.1], [corner[0], corner[1], front], corner[2]]);
    left = Math.min(left, corner[0]);
    right = Math.max(right, corner[0]);
    bottom = Math.min(bottom, corner[1]);
    top = Math.max(top, corner[1]);
  });
  const middle = [(left + right) / 2, (bottom + top) / 2, front - deep / 2];
  const corners = [];
  for (const side of BOX_CORNERS) {
    const x = middle[0] + side[0] * ((right - left) / 2 + 0.6);
    const y = middle[1] + side[1] * ((top - bottom) / 2 + 0.6);
    corners.push([x, y, front - deep], [x, y, slabFrontAt(slab, x, y)]);
  }
  return cutStone(random, planes, corners, middle, Math.hypot(right - left, top - bottom, deep * 1.6) / 2, look);
}

// How far out the front of a slab is at a place on it.
export function slabFrontAt(slab, x, y) {
  const { outline, front, facing } = slab;
  return front - ((x - outline[0][0]) * facing[0] + (y - outline[0][1]) * facing[1]) / facing[2];
}

// One drum of a round column, a little wider at its top by `flare`.
export function cutDrum(random, drum, look) {
  const { x, z, radius, bottom, top, flare } = drum;
  const planes = [[[0.03, 1, 0.02], [x, top, z], 0.3], [[0.02, -1, 0], [x, bottom, z], 0.3]];
  const sides = 34;
  for (let side = 0; side < sides; side += 1) {
    const around = (side / sides) * Math.PI * 2;
    // The side seen edge-on at the right is worn, so the outline there is not ruled.
    let broken = 0;
    if (around > 5.1 && around < 5.95) {
      broken = 0.55;
    }
    planes.push([[Math.cos(around), -flare, Math.sin(around)], [x + Math.cos(around) * radius, (bottom + top) / 2, z + Math.sin(around) * radius], broken]);
  }
  const corners = [];
  for (const side of BOX_CORNERS) {
    corners.push([x + side[0] * radius * 1.2, (bottom + top) / 2 + side[1] * ((top - bottom) / 2 + 0.6), z + side[2] * radius * 0.8]);
  }
  return cutStone(random, planes, corners, [x, (bottom + top) / 2, z], Math.hypot(radius * 1.2, (top - bottom) / 2), look);
}

/* ------------------------------------------------------------------ */
/* What the painter looks things up in                                  */
/* ------------------------------------------------------------------ */

// A square picture as its brightness, 0 to 1, for looking up.
export function brightnessOf(canvas) {
  const size = canvas.width;
  const data = canvas.getContext("2d").getImageData(0, 0, size, size).data;
  const levels = new Float32Array(size * size);
  for (let index = 0; index < levels.length; index += 1) {
    levels[index] = data[index * 4 + 1] / 255;
  }
  return { size, levels };
}

// Looks such a picture up at a place that it repeats over, both 0 to 1.
function brightnessAt(picture, across, down) {
  const column = Math.floor((across - Math.floor(across)) * picture.size);
  const row = Math.floor((down - Math.floor(down)) * picture.size);
  return picture.levels[row * picture.size + column];
}

// Looks a crag tile (see makeCragTile in scene-cave.js) up at a place.
function cragAt(crags, across, down) {
  return crags[(Math.floor(down) & 511) * 512 + (Math.floor(across) & 511)];
}

/* ------------------------------------------------------------------ */
/* Light                                                                */
/* ------------------------------------------------------------------ */

// How much of the light from `way` the other stones keep from a place, 0 to 1. The
// shade is soft where the light only grazes a stone.
function shadeFrom(stones, own, x, y, z, way, softness) {
  let kept = 0;
  for (const stone of stones) {
    if (stone === own) {
      continue;
    }
    // Leave out the ones that the light passes well clear of.
    const toX = stone.middle[0] - x;
    const toY = stone.middle[1] - y;
    const toZ = stone.middle[2] - z;
    const along = toX * way[0] + toY * way[1] + toZ * way[2];
    if (along < -stone.reach) {
      continue;
    }
    const aside = toX * toX + toY * toY + toZ * toZ - along * along;
    if (aside > stone.reach * stone.reach) {
      continue;
    }
    let enter = 0.02;
    let leave = 60;
    const { numbers } = stone;
    for (let start = 0; start < numbers.length && enter < leave; start += PLANE_SIZE) {
      const toward = numbers[start] * way[0] + numbers[start + 1] * way[1] + numbers[start + 2] * way[2];
      const gap = numbers[start + 3] - numbers[start] * x - numbers[start + 1] * y - numbers[start + 2] * z;
      if (toward < -0.00001) {
        enter = Math.max(enter, gap / toward);
      } else if (toward > 0.00001) {
        leave = Math.min(leave, gap / toward);
      } else if (gap < 0) {
        leave = -1;
      }
    }
    if (leave > enter) {
      kept = Math.max(kept, smoothStep(0, softness + enter * 0.12, leave - enter));
    }
  }
  return kept;
}

/* ------------------------------------------------------------------ */
/* Painting                                                             */
/* ------------------------------------------------------------------ */

// Works out what one stone looks like where a line of sight meets it, and writes the
// colour into `data` at `spot`. `hit` holds the place, the way the stone faces there,
// how broken it is, and how far it is to the nearest edge and to the top.
function shadeStone(paint, stones, stone, hit, data, spot) {
  const { tile, crags, marble, panels } = paint;
  const { x, y, z, normalX, normalY, normalZ } = hit;
  // Places on the face itself: along it, and down it.
  let along = x + z * 0.58 + stone.shift;
  let under = z * 0.46 - y + stone.shift * 3;
  if (stone.isRound) {
    along = x * 1.15 + stone.shift;
    under = stone.shift - y;
  }
  const cloud = noiseAt(tile, along * 5, under * 5);
  const coarse = noiseAt(tile, along * 23 + 70, under * 23);
  const fine = noiseAt(tile, along * 58, under * 58 + 30);
  const runs = noiseAt(tile, along * 19 + 9, under * 1.7) * 0.6 + noiseAt(tile, along * 52, under * 3.4 + 90) * 0.4;

  // Chipped edges, and where the skin is broken off altogether.
  const chip = smoothStep(0.05, -0.05, hit.edge - stone.chips * (0.1 + 1.7 * Math.max(0, coarse - 0.36)));
  let rough = Math.max(chip * 0.8, smoothStep(0.1, 0.6, hit.broken) * 0.9);
  let deep = 0;
  let works = 0;
  let overhang = 1;
  if (stone.biteAt !== null) {
    const bite = stone.biteAt(x, y, cloud, coarse);
    rough = Math.max(rough, bite.rough);
    deep = bite.deep;
    works = bite.works;
    overhang = bite.overhang;
  }

  // Broken stone: small faces that each catch the light their own way.
  const crag = cragAt(crags, along * 26 + cloud * 30, under * 34) * 0.62 + cragAt(crags, along * 74, under * 88 + 200) * 0.38 - 0.5;
  const bump = noiseAt(tile, along * 30 + 1.6, under * 30 - 1.6) - noiseAt(tile, along * 30 - 1.6, under * 30 + 1.6);

  const facing = normalX * SUN[0] + normalY * SUN[1] + normalZ * SUN[2] + bump * (0.35 + 1.3 * rough) + crag * rough * 0.75;
  let sun = Math.max(0, facing);
  if (sun > 0) {
    sun *= 1 - 0.86 * shadeFrom(stones, stone, x + normalX * 0.05, y + normalY * 0.05, z + normalZ * 0.05, SUN, 0.5);
  }
  const sky = 1 - 0.62 * shadeFrom(stones, stone, x + normalX * 0.05, y + normalY * 0.05, z + normalZ * 0.05, SKY, 1.6);
  let lit = (0.3 + 0.16 * normalY) * sky + 0.78 * sun;
  lit *= 1 - deep * 0.7;
  lit = Math.min(1.08, lit * overhang);

  // The face: painted marble with its scratches and cracks, clouds of grey, pits.
  const vein = brightnessAt(marble, along / STONE_TILE, under / STONE_TILE);
  let level = lit * (0.2 + 0.96 * vein) * (0.8 + 0.42 * cloud) * (0.86 + 0.28 * fine);
  // Pits in patches: small dark dents, some of them run together.
  const pit = noiseAt(tile, along * 97 + under * 31, under * 141 - along * 23) * 0.5 + noiseAt(tile, along * 173 - under * 67 + 90, under * 211 + along * 59) * 0.5;
  level *= 1 - stone.pits * 0.62 * smoothStep(0.56, 0.66, pit) * smoothStep(0.36, 0.56, coarse * 0.5 + cloud * 0.5);
  level *= 1 - rough * (0.2 + 0.5 * smoothStep(0, -0.3, crag));
  let red = stone.shade[0] + (stone.light[0] - stone.shade[0]) * level;
  let green = stone.shade[1] + (stone.light[1] - stone.shade[1]) * level;
  let blue = stone.shade[2] + (stone.light[2] - stone.shade[2]) * level;
  if (level < 0.24) {
    const dark = 0.35 + 0.65 * smoothStep(-0.1, 0.24, level);
    red *= dark;
    green *= dark;
    blue *= dark;
  }

  // Dirt runs down it from the edges and lies in clouds.
  const below = Math.max(0, hit.top);
  const drip = smoothStep(0.46, 0.72, runs) * (0.4 + 0.6 * smoothStep(7, 0, below));
  const stain = smoothStep(0.42, 0.78, cloud * 0.55 + coarse * 0.3 + fine * 0.15);
  const smudge = smoothStep(0.55, 0.72, fine * 0.5 + coarse * 0.5) * smoothStep(0.36, 0.6, cloud);
  const dirt = Math.min(1, stone.dirt * (drip * 0.72 + stain * 0.6 + smudge * 0.5 + rough * 0.4));
  red *= 1 - 0.5 * dirt;
  green *= 1 - 0.42 * dirt;
  blue *= 1 - 0.56 * dirt;

  // The Vex works inside: small dark plates and bars.
  if (works > 0) {
    const plate = brightnessAt(panels, along / PANEL_TILE, under / PANEL_TILE);
    const row = noiseAt(tile, along * 9, under * 9 + 40);
    const glint = plate * plate * (0.25 + 0.9 * row) * (0.35 + 0.65 * lit);
    red += (18 + 128 * glint - red) * works;
    green += (28 + 142 * glint - green) * works;
    blue += (24 + 112 * glint - blue) * works;
  }

  // Moss hangs from the top edge, and grows in the broken places.
  if (stone.moss > 0) {
    const long = stone.mossLong * (0.08 + 3 * Math.max(0, noiseAt(tile, x * 7 + 33, 60) - 0.4)) * (0.2 + 1.6 * runs);
    const curtain = smoothStep(long, long * 0.35, below);
    const patch = smoothStep(0.62, 0.8, cloud * 0.5 + fine * 0.2 + rough * 0.34);
    const leaf = noiseAt(tile, along * 90, under * 60);
    const moss = Math.min(1, stone.moss * Math.max(curtain * smoothStep(0.3, 0.62, leaf * 0.7 + curtain * 0.42), patch * stone.patches));
    const bright = (0.45 + 0.8 * leaf) * (0.5 + 0.7 * lit);
    red += (62 * bright - red) * moss;
    green += (76 * bright - green) * moss;
    blue += (44 * bright - blue) * moss;
  }

  // A dark wet line at the milk, then the mist that lies on it, then the haze.
  const height = y - WATER_LEVEL;
  const wet = smoothStep(0.55 + 0.7 * coarse, 0.1, height) * 0.62;
  red *= 1 - wet;
  green *= 1 - wet * 0.92;
  blue *= 1 - wet;
  const low = stone.mist * smoothStep(4.2, 0, height + (cloud - 0.5) * 2.4) * 0.72;
  red += (LOW_MIST[0] - red) * low;
  green += (LOW_MIST[1] - green) * low;
  blue += (LOW_MIST[2] - blue) * low;
  data[spot] = red + (HAZE[0] - red) * stone.haze;
  data[spot + 1] = green + (HAZE[1] - green) * stone.haze;
  data[spot + 2] = blue + (HAZE[2] - blue) * stone.haze;
}

// Paints `stones` onto a sheet (see openSheet in nessus-shore.js) that stands upright
// `sheet.away` metres before the player's eye. `paint` holds the noise `tile`, the
// `crags`, and the brightness of the painted `marble` and `panels`.
export function paintStones(sheet, stones, paint) {
  const { left, top, scale, away } = sheet;
  const { tile } = paint;
  const width = sheet.canvas.width;
  const height = sheet.canvas.height;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const pen = canvas.getContext("2d");
  const image = pen.createImageData(width, height);
  // The nearest stone at each point, and how many times the sheet's distance away it is.
  const owner = new Int16Array(width * height).fill(-1);
  const nearest = new Float32Array(width * height).fill(1000);

  // The two patterns of noise that roughen every plane, each in its own mix of them.
  const first = new Float32Array(width * height);
  const second = new Float32Array(width * height);
  for (let row = 0; row < height; row += 1) {
    for (let column = 0; column < width; column += 1) {
      first[row * width + column] = noiseAt(tile, (column / scale) * 15, (row / scale) * 15) - 0.5;
      second[row * width + column] = (noiseAt(tile, (column / scale) * 6, (row / scale) * 6 + 90) - 0.5) * 1.4;
    }
  }

  stones.forEach(function findStone(stone, index) {
    const { numbers, wear } = stone;
    // The part of the sheet it can lie in.
    let from = width;
    let to = 0;
    let high = height;
    let low = 0;
    for (const corner of stone.corners) {
      const share = away / Math.max(1, EYE[2] - corner[2]);
      const column = (corner[0] * share - left) * scale;
      const row = (top - EYE[1] - (corner[1] - EYE[1]) * share) * scale;
      from = Math.min(from, column);
      to = Math.max(to, column);
      high = Math.min(high, row);
      low = Math.max(low, row);
    }
    from = Math.max(0, Math.floor(from));
    to = Math.min(width, Math.ceil(to));
    high = Math.max(0, Math.floor(high));
    low = Math.min(height, Math.ceil(low));
    for (let row = high; row < low; row += 1) {
      const rayY = top - (row + 0.5) / scale - EYE[1];
      // The milk hides whatever lies past it.
      let surface = 1000;
      if (rayY < 0) {
        surface = (WATER_LEVEL - EYE[1]) / rayY;
      }
      for (let column = from; column < to; column += 1) {
        const spot = row * width + column;
        const rayX = left + (column + 0.5) / scale;
        const roughFirst = first[spot] * wear;
        const roughSecond = second[spot] * wear;
        // Where this line of sight goes in and out of the stone.
        let enter = 0;
        let leave = Math.min(surface, nearest[spot]);
        for (let start = 0; start < numbers.length && enter < leave; start += PLANE_SIZE) {
          const toward = numbers[start] * rayX + numbers[start + 1] * rayY - numbers[start + 2] * away;
          const gap = numbers[start + 7] + roughFirst * numbers[start + 5] + roughSecond * numbers[start + 6];
          if (toward < -0.00001) {
            enter = Math.max(enter, gap / toward);
          } else if (toward > 0.00001) {
            leave = Math.min(leave, gap / toward);
          } else if (gap < 0) {
            leave = -1;
          }
        }
        if (enter < leave) {
          nearest[spot] = enter;
          owner[spot] = index;
        }
      }
    }
  });

  const hit = { x: 0, y: 0, z: 0, normalX: 0, normalY: 0, normalZ: 0, broken: 0, edge: 0, top: 0 };
  for (let row = 0; row < height; row += 1) {
    const rayY = top - (row + 0.5) / scale - EYE[1];
    for (let column = 0; column < width; column += 1) {
      const spot = row * width + column;
      if (owner[spot] < 0) {
        continue;
      }
      const stone = stones[owner[spot]];
      const share = nearest[spot];
      const rayX = left + (column + 0.5) / scale;
      hit.x = EYE[0] + rayX * share;
      hit.y = EYE[1] + rayY * share;
      hit.z = EYE[2] - away * share;
      // Round the edges: near one, the faces on both sides of it share the light.
      const { numbers, round } = stone;
      let normalX = 0;
      let normalY = 0;
      let normalZ = 0;
      let broken = 0;
      let total = 0;
      let nearestGap = 100;
      let secondGap = 100;
      hit.top = 100;
      for (let start = 0; start < numbers.length; start += PLANE_SIZE) {
        const gap = Math.abs(numbers[start + 3] - numbers[start] * hit.x - numbers[start + 1] * hit.y - numbers[start + 2] * hit.z);
        if (gap < nearestGap) {
          secondGap = nearestGap;
          nearestGap = gap;
        } else if (gap < secondGap) {
          secondGap = gap;
        }
        if (numbers[start + 1] > 0.6) {
          hit.top = Math.min(hit.top, gap / numbers[start + 1]);
        }
        if (gap < round) {
          const weight = (1 - gap / round) * (1 - gap / round) + 0.0001;
          normalX += numbers[start] * weight;
          normalY += numbers[start + 1] * weight;
          normalZ += numbers[start + 2] * weight;
          broken += numbers[start + 4] * weight;
          total += weight;
        }
      }
      if (total === 0) {
        normalY = 0.4;
        normalZ = 0.9;
        total = 1;
      }
      const length = Math.hypot(normalX, normalY, normalZ);
      hit.normalX = normalX / length;
      hit.normalY = normalY / length;
      hit.normalZ = normalZ / length;
      hit.broken = broken / total;
      hit.edge = secondGap;
      shadeStone(paint, stones, stone, hit, image.data, spot * 4);
      // Soft outlines: a point at the rim covers less.
      let covered = 0;
      for (let downward = -1; downward <= 1; downward += 1) {
        for (let aside = -1; aside <= 1; aside += 1) {
          const nextRow = Math.min(height - 1, Math.max(0, row + downward));
          const nextColumn = Math.min(width - 1, Math.max(0, column + aside));
          if (owner[nextRow * width + nextColumn] >= 0) {
            covered += 1;
          }
        }
      }
      image.data[spot * 4 + 3] = 255 * Math.min(1, covered / 8);
    }
  }
  pen.putImageData(image, 0, 0);
  sheet.pen.save();
  sheet.pen.setTransform(1, 0, 0, 1, 0, 0);
  sheet.pen.drawImage(canvas, 0, 0);
  sheet.pen.restore();
}

// Fishing: what is painted for Valley, in Eternity (see ponds/valley-eternity.js).
//
// Everything past the lake is painted here on canvases, in the places of a
// drawing 1920 wide and 1080 high: the view across the lake, with the horizon
// 440 down it. The wreck, the tower and the blocks are written down in the places
// of two closer drawings (IN_WRECK and IN_TOWER turn those into the big one).
// Colours are written as they should look on the screen (see scene-paintings.js).

import { drawLine, fillShape, finishPicture, openPicture, paintSoftly } from "../scene-paintings.js";
import { lineOf, noiseAt, stepBetween } from "../scene-rock-paint.js";
import { WATER_LEVEL, smoothStep } from "../scene-terrain.js";

/* ------------------------------------------------------------------ */
/* The drawing                                                          */
/* ------------------------------------------------------------------ */

// The middle of the drawing across, its horizon, and how much of a metre one of
// its points is, one metre out.
export const DRAWING_MIDDLE = 960;
const SEA_LINE = 440;
export const POINT_SHARE = 0.001113;
const EYE_HEIGHT = 1.7;

// Turns a place in the drawing, and how far out it is, into one in the world.
export function placeInShot(across, down, depth) {
  return [(across - DRAWING_MIDDLE) * POINT_SHARE * depth, EYE_HEIGHT - (down - SEA_LINE) * POINT_SHARE * depth, 0.2 - depth];
}

// How far down the drawing the lake's surface is, `depth` metres out.
function waterLineAt(depth) {
  return SEA_LINE + (EYE_HEIGHT - WATER_LEVEL) / (POINT_SHARE * depth);
}

// The two closer drawings: [across, down, scale] of each in the big one.
const IN_WRECK = [780, 203.6, 0.26];
const IN_TOWER = [598.2, 203.4, 0.21];

// The planet: its middle and its radius.
const PLANET = { across: 930, down: 290, radius: 162 };
// The star, on the planet's rim.
const STAR = { across: 818, down: 173 };

// The colour of the blue haze, under the edges of every picture.
const VEIL_COLOUR = "110, 158, 205";

// Goes from one colour ([red, green, blue]) to another.
function blend(from, to, share) {
  return [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share, from[2] + (to[2] - from[2]) * share];
}

/* ------------------------------------------------------------------ */
/* The sky                                                              */
/* ------------------------------------------------------------------ */

// The black sky, with the star's glow and the pale shaft of light that rises from
// it. `step` is how many of the drawing's points each painted one covers.
export function paintSky(random, step) {
  const picture = openPicture(-1250, -380, 3170, 500, 0.5);
  const top = [2, 7, 16];
  const low = [9, 24, 50];
  const glowColour = [106, 158, 205];
  const shaftColour = [112, 166, 212];
  const soft = paintSoftly(picture, step, (across, down) => {
    const right = across - STAR.across;
    const up = STAR.down - down;
    const away = Math.hypot(right, up);
    let colour = blend(top, low, smoothStep(-60, 330, down));
    // Blue light spreads low down round the star, more to its left.
    const spread = Math.hypot((right + 60) / 1.25, up - 10);
    colour = blend(colour, [28, 74, 134], 0.9 * smoothStep(560, 100, spread));
    colour = blend(colour, glowColour, 0.85 * smoothStep(330, 0, spread));
    // The shaft leans to the upper left and widens as it goes.
    const along = up * 0.92 - right * 0.39;
    const aside = right * 0.92 + up * 0.39;
    const width = 78 + Math.max(0, along) * 0.16;
    const shaft = Math.exp(-Math.pow((aside + 26) / width, 2)) * smoothStep(-90, 60, along) * smoothStep(620, 60, along);
    colour = blend(colour, shaftColour, 0.95 * shaft);
    colour = blend(colour, [214, 234, 248], 0.75 * smoothStep(95, 0, away));
    // A little unevenness hides the steps between dark blues.
    const grain = (random() - 0.5) * 2.4;
    return [colour[0] + grain, colour[1] + grain, colour[2] + grain, 255];
  });
  const { pen } = picture;
  pen.imageSmoothingQuality = "high";
  pen.drawImage(soft, picture.left, picture.top, picture.right - picture.left, picture.bottom - picture.top);
  for (let star = 0; star < 520; star += 1) {
    const across = picture.left + random() * (picture.right - picture.left);
    const down = picture.top + random() * 560;
    const nearness = smoothStep(700, 380, Math.hypot(across - STAR.across, down - STAR.down));
    pen.fillStyle = "rgba(190, 214, 244, " + (0.1 + random() * random() * 0.75) * (1 - nearness) + ")";
    pen.fillRect(across, down, 2.1, 2.1);
  }
  return picture;
}

// The huge dark planet with its thin bright rim, the star flaring on it, two
// hairlines in the shaft and the faint arc over it all.
export function paintPlanet(scale) {
  const picture = openPicture(560, -170, 1190, 330, scale);
  const { pen } = picture;
  // The arc and the hairlines.
  pen.strokeStyle = "rgba(150, 190, 232, 0.34)";
  pen.lineWidth = 1.1;
  pen.beginPath();
  pen.arc(905, 178, 176, -1.9, 0.12);
  pen.stroke();
  drawLine(pen, [[565, -160], [788, 138]], 1, "rgba(196, 220, 244, 0.5)");
  drawLine(pen, [[597, -160], [796, 140]], 1, "rgba(196, 220, 244, 0.36)");
  // The planet: lit a little blue from the lake up, darker toward its top.
  const body = pen.createLinearGradient(0, PLANET.down - PLANET.radius, 0, 300);
  body.addColorStop(0, "#1d3f86");
  body.addColorStop(0.45, "#2b5aa4");
  body.addColorStop(1, "#4a83bd");
  pen.fillStyle = body;
  pen.beginPath();
  pen.arc(PLANET.across, PLANET.down, PLANET.radius, 0, Math.PI * 2);
  pen.fill();
  pen.save();
  pen.clip();
  // The star's light reaches a little way in over the edge.
  const spill = pen.createRadialGradient(STAR.across, STAR.down, 0, STAR.across, STAR.down, 150);
  spill.addColorStop(0, "rgba(190, 220, 248, 0.62)");
  spill.addColorStop(0.3, "rgba(120, 172, 226, 0.24)");
  spill.addColorStop(1, "rgba(90, 140, 210, 0)");
  pen.fillStyle = spill;
  pen.fillRect(560, 20, 630, 310);
  pen.restore();
  for (const rim of [[7, 0.12], [3.2, 0.3], [1.4, 0.85]]) {
    const shine = pen.createLinearGradient(STAR.across - 40, 0, PLANET.across + PLANET.radius, 0);
    shine.addColorStop(0, "rgba(206, 226, 250, " + rim[1] + ")");
    shine.addColorStop(0.55, "rgba(180, 208, 242, " + rim[1] * 0.8 + ")");
    shine.addColorStop(1, "rgba(150, 188, 232, " + rim[1] * 0.35 + ")");
    pen.strokeStyle = shine;
    pen.lineWidth = rim[0];
    pen.beginPath();
    pen.arc(PLANET.across, PLANET.down, PLANET.radius, Math.PI, Math.PI * 2);
    pen.stroke();
  }
  // The star: a soft white heart and fine rays.
  const flare = pen.createRadialGradient(STAR.across, STAR.down, 0, STAR.across, STAR.down, 74);
  flare.addColorStop(0, "rgba(255, 255, 255, 1)");
  flare.addColorStop(0.09, "rgba(250, 253, 255, 0.95)");
  flare.addColorStop(0.24, "rgba(214, 234, 250, 0.5)");
  flare.addColorStop(1, "rgba(160, 200, 240, 0)");
  pen.fillStyle = flare;
  pen.fillRect(STAR.across - 80, STAR.down - 80, 160, 160);
  const rays = [[0.5, 118, 2.2], [0.86, 140, 2.6], [1.18, 108, 1.9], [1.52, 84, 1.6], [2.1, 60, 1.5], [-0.72, 66, 1.4], [-1.25, 84, 1.7], [-1.95, 70, 1.5], [-2.6, 74, 1.7], [2.8, 72, 1.6]];
  for (const ray of rays) {
    const [angle, length, wide] = ray;
    const aheadX = Math.cos(angle);
    const aheadY = Math.sin(angle);
    const shine = pen.createLinearGradient(STAR.across, STAR.down, STAR.across + aheadX * length, STAR.down + aheadY * length);
    shine.addColorStop(0, "rgba(236, 246, 255, 0.62)");
    shine.addColorStop(1, "rgba(190, 218, 248, 0)");
    fillShape(pen, [[STAR.across - aheadY * wide, STAR.down + aheadX * wide], [STAR.across + aheadX * length, STAR.down + aheadY * length], [STAR.across + aheadY * wide, STAR.down - aheadX * wide]], shine);
  }
  return finishPicture(picture, 0, "60, 110, 170");
}

/* ------------------------------------------------------------------ */
/* Bleached stone                                                       */
/* ------------------------------------------------------------------ */

// From stone in deep shade to stone in full light.
const STONE = [[46, 92, 146], [96, 146, 194], [150, 190, 220], [198, 222, 237], [236, 246, 251]];

// The stone's colour, `light` lit (0 to 1).
function stoneColour(light) {
  const place = Math.min(0.9999, Math.max(0, light)) * (STONE.length - 1);
  const index = Math.floor(place);
  return blend(STONE[index], STONE[index + 1], place - index);
}

// A table of random numbers: for each of 64 by 64 stones, where in its own space
// its middle is (two), how bright it is and which way it leans.
export function makeStones(random) {
  const table = new Float32Array(64 * 64 * 4);
  for (let index = 0; index < table.length; index += 1) {
    table[index] = random();
  }
  return table;
}

// Works out which stone a point (in stones) lies on, into `found`: how far it is
// from the crack round it (`edge`), where on the stone it is (`aside`, `below`,
// from the middle), and the stone's own two random numbers (`tone`, `lean`).
function findStone(stones, across, down, found) {
  const column = Math.floor(across);
  const row = Math.floor(down);
  let nearest = 9;
  let second = 9;
  let place = 0;
  for (let stepDown = -1; stepDown <= 1; stepDown += 1) {
    for (let step = -1; step <= 1; step += 1) {
      const index = ((((row + stepDown) & 63) * 64) + ((column + step) & 63)) * 4;
      const aside = across - (column + step + 0.12 + 0.76 * stones[index]);
      const below = down - (row + stepDown + 0.12 + 0.76 * stones[index + 1]);
      const away = aside * aside + below * below;
      if (away < nearest) {
        second = nearest;
        nearest = away;
        found.aside = aside;
        found.below = below;
        place = index;
      } else if (away < second) {
        second = away;
      }
    }
  }
  found.edge = Math.sqrt(second) - Math.sqrt(nearest);
  found.tone = stones[place + 2];
  found.lean = stones[place + 3];
}

const big = { edge: 0, aside: 0, below: 0, tone: 0, lean: 0 };
const small = { edge: 0, aside: 0, below: 0, tone: 0, lean: 0 };

// How light the bleached rock is at a point (0 to 1): great rounded stones, each
// made of smaller ones, lit from the upper left, with cracks between them. `wide`
// and `tall` are the size of the great ones.
function rockLight(tile, stones, across, down, wide, tall) {
  // Every edge wanders, by the same number of points whatever the stones' size.
  const bend = noiseAt(tile, across * 0.62, down * 0.45 + 31) - 0.5;
  const curl = noiseAt(tile, across * 0.55 + 97, down * 0.6 + 11) - 0.5;
  const nick = noiseAt(tile, across * 3.1 + 40, down * 2.3 + 160) - 0.5;
  const flow = across + down * 0.2 + bend * 44 + nick * 4;
  const fall = down + curl * 52 + nick * 5;
  findStone(stones, flow / wide, fall / tall, big);
  findStone(stones, flow / wide * 2.3 + 17 + curl * 1.4, fall / tall * 1.9 + 9, small);
  // Each stone is two flat faces that meet along a crooked edge, the left one lit.
  const crease = smoothStep(-0.05, 0.07, big.aside + (big.lean - 0.5) * 0.9 * big.below + (big.tone - 0.5) * 0.5);
  const creaseSmall = smoothStep(-0.07, 0.1, small.aside + (small.lean - 0.5) * 1.4 * small.below);
  const turned = 0.17 - 0.36 * crease - 0.24 * big.below * big.lean + 0.3 * (big.tone - 0.5);
  const turnedSmall = 0.08 - 0.17 * creaseSmall - 0.2 * small.below * small.lean + 0.3 * (small.tone - 0.5);
  // Long flutes run down it.
  const lean = across + down * 0.24 + bend * 30;
  const flute = noiseAt(tile, lean * 1.05 + 60, down * 0.22 + 40) - noiseAt(tile, lean * 1.05 + 64, down * 0.22 + 38);
  const chip = noiseAt(tile, lean * 2.9 + 17, down * 1.5 + 90) - noiseAt(tile, lean * 2.9 + 19.5, down * 1.5 + 87);
  let light = 0.46 + turned + 0.8 * turnedSmall + 0.7 * flute + 0.55 * chip;
  // Only some of the cracks are open, and those are dark.
  const open = smoothStep(0.42, 0.72, noiseAt(tile, across * 0.8 + 12, down * 0.7 + 210));
  light -= (0.05 + 0.36 * open) * smoothStep(0.1, 0.0, big.edge) + (0.03 + 0.16 * open) * smoothStep(0.07, 0.0, small.edge);
  // Weathering: soft blotches, and a fine crackle over it all.
  const blotch = noiseAt(tile, across * 1.7 + 55, down * 1.6);
  const vein = Math.abs(noiseAt(tile, across * 1.25 + blotch * 14, down * 1.25 + 140) - 0.5);
  const fleck = noiseAt(tile, across * 5.2, down * 4.6 + 70);
  light += 0.16 * (blotch - 0.5) + 0.16 * (fleck - 0.5) - 0.1 * smoothStep(0.018, 0, vein);
  return light;
}

// The dyes that have run down the rock.
const VIOLET = [78, 112, 214];
const TEAL = [92, 190, 204];
const PINK = [158, 146, 222];
const MINT = [150, 222, 216];
const YELLOW = [200, 214, 196];

// Paints rock walls that stand behind one another, nearest first in `walls`. Each
// has its `top` (rows of [across, down]; it is only there between the first and the
// last), the size of its stones, and describe(across, below, place, down), which
// fills in `light` (added), `haze` (0 to 1) and `snow` (how white and smooth);
// `calm` is how much its lights and darks are evened out. The
// `stains` are rows of [across, half its width, from, to, colour, strength].
function paintWalls(picture, scale, tile, stones, walls, stains) {
  const tops = [];
  for (const wall of walls) {
    const from = wall.top[0][0];
    const to = wall.top[wall.top.length - 1][0];
    tops.push(lineOf(picture, scale, (across) => {
      if (across < from || across > to) {
        return 9999;
      }
      return stepBetween(wall.top, across) + wall.rough * ((noiseAt(tile, across * 1.3, 60) - 0.5) * 16 + (noiseAt(tile, across * 4.7, 90) - 0.5) * 7);
    }));
  }
  const place = { light: 0, haze: 0, snow: 0 };
  const canvas = document.createElement("canvas");
  canvas.width = picture.canvas.width;
  canvas.height = picture.canvas.height;
  const pen = canvas.getContext("2d");
  const image = pen.createImageData(canvas.width, canvas.height);
  for (let column = 0; column < canvas.width; column += 1) {
    const across = picture.left + column / scale;
    const nearStains = [];
    for (const stain of stains) {
      if (Math.abs(across - stain[0]) < stain[1] * 2.6 + 26) {
        nearStains.push(stain);
      }
    }
    for (let row = 0; row < canvas.height; row += 1) {
      const down = picture.top + row / scale;
      let index = 0;
      while (index < walls.length && down < tops[index](across) - 0.7) {
        index += 1;
      }
      if (index === walls.length) {
        continue;
      }
      const wall = walls[index];
      const below = down - tops[index](across);
      wall.describe(across, below, place, down);
      let light = rockLight(tile, stones, across, down + index * 210, wall.wide, wall.tall);
      light += (0.42 - light) * wall.calm;
      // Snow-white dust lies on the tops, smooth and bright.
      const snow = Math.min(1, place.snow + smoothStep(16, 0, below) * wall.dust);
      light += (0.74 + 0.3 * (noiseAt(tile, across * 0.9, down * 2.4 + 20) - 0.5) + 0.3 * (light - 0.5) - light) * snow;
      let colour = stoneColour(light + place.light);
      for (const stain of nearStains) {
        if (down < stain[2] - 20) {
          continue;
        }
        const wander = (noiseAt(tile, 200 + stain[0], down * 0.45) - 0.5) * 46;
        const ragged = noiseAt(tile, across * 2.1 + 80, down * 0.32 + stain[0]);
        const cover = Math.exp(-Math.pow((across - stain[0] - wander) / stain[1], 2)) * smoothStep(stain[2] - 20, stain[2] + 30, down) * smoothStep(stain[3] + 20, stain[3] - 50, down);
        const share = Math.min(0.8, cover * stain[5] * (0.25 + 1.2 * ragged));
        const tone = 0.5 + 0.62 * Math.min(1, Math.max(0, light));
        colour = blend(colour, [stain[4][0] * tone, stain[4][1] * tone, stain[4][2] * tone], share);
      }
      colour = blend(colour, [104, 154, 204], place.haze);
      const spot = (row * canvas.width + column) * 4;
      image.data[spot] = colour[0];
      image.data[spot + 1] = colour[1];
      image.data[spot + 2] = colour[2];
      // Only an edge against the sky is soft.
      let cover = smoothStep(-0.7, 0.7, below);
      for (let behind = index + 1; behind < walls.length; behind += 1) {
        if (down > tops[behind](across) + 1) {
          cover = 1;
        }
      }
      image.data[spot + 3] = 255 * cover;
    }
  }
  pen.putImageData(image, 0, 0);
  picture.pen.drawImage(canvas, picture.left, picture.top, picture.right - picture.left, picture.bottom - picture.top);
}

// The far ridge under the planet, and the great stained wall that climbs from it
// up the whole right side.
export function paintFarWalls(tile, stones, scale) {
  const picture = openPicture(330, -170, 2960, 478, scale);
  const stains = [
    [1344, 13, 60, 250, VIOLET, 1.1], [1322, 16, 90, 330, TEAL, 0.8], [1364, 9, 40, 330, YELLOW, 0.6], [1376, 9, 70, 240, PINK, 0.7],
    [1300, 30, 260, 400, TEAL, 0.75], [1222, 13, 250, 430, PINK, 0.62], [1238, 8, 290, 430, VIOLET, 0.6], [1256, 10, 330, 440, TEAL, 0.6],
    [1156, 6, 270, 430, VIOLET, 0.55], [1149, 6, 260, 430, TEAL, 0.5], [1056, 9, 262, 400, MINT, 0.45], [996, 7, 270, 410, YELLOW, 0.3], [1024, 8, 270, 420, PINK, 0.25],
    [1560, 18, 40, 380, VIOLET, 0.9], [1530, 22, 60, 380, TEAL, 0.8], [1590, 14, 30, 330, PINK, 0.7], [1760, 24, 0, 330, TEAL, 0.6], [1798, 14, 20, 340, VIOLET, 0.8],
    [2060, 22, -200, 330, PINK, 0.6], [2090, 22, -200, 320, VIOLET, 0.8], [2130, 26, -200, 330, TEAL, 0.7], [2500, 26, -200, 320, VIOLET, 0.8], [2540, 26, -200, 320, TEAL, 0.8],
  ];
  paintWalls(picture, scale, tile, stones, [
    // The bright bank at the foot of the great wall.
    { top: [[1176, 462], [1196, 440], [1240, 430], [1290, 414], [1340, 392], [1405, 366], [1500, 350], [1640, 330], [1900, 318], [2300, 300], [2960, 310]], wide: 90, tall: 34, calm: 0, rough: 1, dust: 0.9, describe: (across, below, place) => {
      place.light = 0.02;
      place.snow = 0.5 * smoothStep(90, 20, below);
      place.haze = 0.08;
    } },
    // Lower rocks in front of the ridge, on the left.
    { top: [[330, 330], [470, 300], [560, 290], [620, 272], [690, 280], [740, 300], [800, 330], [850, 344], [900, 352], [960, 372], [1000, 396], [1030, 440]], wide: 44, tall: 78, calm: 0, rough: 1, dust: 0.5, describe: (across, below, place, down) => {
      place.light = -0.06;
      place.snow = 0;
      place.haze = 0.34 + 0.34 * smoothStep(330, 440, down);
    } },
    { top: [[330, 214], [420, 226], [534, 236], [598, 222], [650, 244], [699, 252], [733, 268], [766, 271], [833, 268], [867, 254], [901, 247], [947, 240], [989, 248], [1022, 229], [1073, 204], [1100, 184], [1119, 161], [1144, 132], [1182, 100], [1212, 62], [1240, 20], [1262, -24], [1284, -62], [1322, -88], [1360, -128], [1420, -150], [1490, -196], [2960, -230]], wide: 66, tall: 150, calm: 0, rough: 1, dust: 0.6, describe: (across, below, place, down) => {
      const isRight = smoothStep(1040, 1200, across);
      // Under the planet the ridge is a wide, smooth, bright slope.
      place.snow = (1 - isRight) * 0.9 * smoothStep(74, 18, below);
      place.light = 0.1 + 0.05 * isRight - 0.1 * smoothStep(1500, 2100, across);
      place.haze = 0.16 * (1 - isRight) + 0.62 * smoothStep(262, 420, down) * smoothStep(1360, 1120, across) + 0.12 * smoothStep(330, 440, down);
    } },
  ], stains);
  return finishPicture(picture, 0, VEIL_COLOUR);
}

// The cliff-sized boulder on the left, with rubble and a white beach at its foot.
export function paintBoulder(random, tile, stones, scale) {
  const picture = openPicture(-1150, -170, 640, 560, scale);
  const edge = [[-170, 446], [-110, 470], [-70, 486], [-20, 494], [40, 506], [90, 514], [132, 513], [200, 494], [262, 479], [330, 462], [380, 432], [420, 400], [560, 300]];
  paintWalls(picture, scale, tile, stones, [
    { top: [[-1150, 440], [-600, 428], [-200, 424], [120, 420], [280, 404], [390, 392], [440, 398], [500, 424], [560, 452], [612, 478], [640, 560]], wide: 80, tall: 26, calm: 0, rough: 0.5, dust: 1, describe: (across, below, place) => {
      place.light = 0.02 - 0.24 * smoothStep(24, 90, below);
      place.snow = 0.86;
      place.haze = 0;
    } },
    { top: [[-1150, -190], [500, -190], [501, -170], [560, 600]], wide: 150, tall: 210, calm: 0.3, rough: 0, dust: 0, describe: (across, below, place, down) => {
      // A broad face in blue shade, lighter where it turns to the right.
      place.light = -0.13 + 0.22 * smoothStep(380, 500, across + down * 0.12) - 0.14 * smoothStep(300, 410, down);
      place.snow = 0;
      place.haze = 0.06;
    } },
  ], []);
  const { pen } = picture;
  // Cut its right side to shape, with a ragged edge.
  pen.save();
  pen.globalCompositeOperation = "destination-out";
  const cut = [[700, -180]];
  for (let down = -170; down <= 392; down += 3) {
    cut.push([stepBetween(edge, down) + (noiseAt(tile, 40, down * 1.6) - 0.5) * 16 + (noiseAt(tile, 90, down * 5) - 0.5) * 6, down]);
  }
  cut.push([700, 392]);
  fillShape(pen, cut, "#000000");
  pen.restore();
  // Rubble where it meets the beach.
  for (let stone = 0; stone < 150; stone += 1) {
    const across = -700 + 1190 * Math.pow(random(), 0.45);
    const away = random() * random();
    const base = stepBetween([[-1150, 440], [120, 424], [390, 396], [500, 428]], across) - 3 + away * 46;
    paintPebble(pen, random, across, base, (1.5 + random() * random() * 12) * (1 - 0.6 * away));
  }
  return finishPicture(picture, 0, VEIL_COLOUR);
}

// A broken stone standing on `foot`: a shaded shape with a lit top.
function paintPebble(pen, random, across, foot, size) {
  const lean = (random() - 0.5) * size * 0.7;
  const shade = stoneColour(0.2 + random() * 0.3);
  const lit = stoneColour(0.68 + random() * 0.28);
  fillShape(pen, [[across - size, foot], [across - size * 0.8, foot - size * 0.6], [across + lean, foot - size * 1.1], [across + size * 0.85, foot - size * 0.5], [across + size, foot]], "rgb(" + shade.map(Math.round).join(",") + ")");
  fillShape(pen, [[across - size * 0.8, foot - size * 0.6], [across + lean, foot - size * 1.1], [across + size * 0.85, foot - size * 0.5], [across + size * 0.1, foot - size * 0.42]], "rgb(" + lit.map(Math.round).join(",") + ")");
}

/* ------------------------------------------------------------------ */
/* What was built here                                                  */
/* ------------------------------------------------------------------ */

// Fills one flat face of worn marble or metal: from `colours[0]` at `from` to
// `colours[1]` at `to`, scuffed and blotched, with the points `corners`.
function paintFace(pen, random, corners, from, to, colours) {
  const shade = pen.createLinearGradient(from[0], from[1], to[0], to[1]);
  shade.addColorStop(0, colours[0]);
  shade.addColorStop(1, colours[1]);
  fillShape(pen, corners, shade);
  let left = 9999;
  let right = -9999;
  let top = 9999;
  let bottom = -9999;
  for (const corner of corners) {
    left = Math.min(left, corner[0]);
    right = Math.max(right, corner[0]);
    top = Math.min(top, corner[1]);
    bottom = Math.max(bottom, corner[1]);
  }
  pen.save();
  pen.clip();
  const marks = Math.min(260, Math.round(((right - left) * (bottom - top)) / 260));
  for (let mark = 0; mark < marks; mark += 1) {
    const across = left + random() * (right - left);
    const down = top + random() * (bottom - top);
    const long = 5 + random() * 26;
    const lean = (random() - 0.5) * 1.6;
    let colour = "rgba(20, 52, 104, ";
    if (random() < 0.4) {
      colour = "rgba(236, 247, 255, ";
    }
    drawLine(pen, [[across, down], [across + long * 0.6, down + long * lean], [across + long, down + long * lean * 1.5 + (random() - 0.5) * 9]], 0.9 + random() * 2.8, colour + (0.04 + random() * 0.16) + ")");
  }
  pen.restore();
}

// Moves the pen into one of the closer drawings.
function enter(pen, drawing) {
  pen.save();
  pen.translate(drawing[0], drawing[1]);
  pen.scale(drawing[2], drawing[2]);
}

// A small gold ball.
function paintBall(pen, across, down, radius) {
  const shade = pen.createRadialGradient(across - radius * 0.35, down - radius * 0.45, radius * 0.1, across, down, radius);
  shade.addColorStop(0, "#c9bd92");
  shade.addColorStop(0.45, "#857c5c");
  shade.addColorStop(1, "#2f3f56");
  pen.fillStyle = shade;
  pen.beginPath();
  pen.arc(across, down, radius, 0, Math.PI * 2);
  pen.fill();
}

// The leaning grey tower with its hood and slots, and the tilted block beside it.
function paintTower(pen, random) {
  enter(pen, IN_TOWER);
  const mist = "#6d9fd0";
  paintFace(pen, random, [[75, 92], [235, 32], [268, 52], [205, 420], [190, 560], [250, 1090], [-40, 1090], [0, 600]], [0, 60], [0, 1060], ["#6ea3c6", mist]);
  paintFace(pen, random, [[268, 52], [497, 135], [440, 600], [345, 1090], [250, 1090], [175, 620], [200, 430], [262, 100]], [0, 100], [0, 1060], ["#78a9cc", "#78a9d6"]);
  paintFace(pen, random, [[430, 160], [497, 135], [445, 560], [350, 1050], [418, 560]], [0, 130], [0, 1000], ["#5080b6", "#6a9ccf"]);
  const hood = pen.createLinearGradient(0, 60, 0, 230);
  hood.addColorStop(0, "#28508e");
  hood.addColorStop(0.55, "#3f6dab");
  hood.addColorStop(1, "rgba(90, 140, 190, 0)");
  fillShape(pen, [[268, 52], [497, 135], [430, 165], [425, 215], [250, 190], [258, 118]], hood);
  drawLine(pen, [[75, 92], [235, 32], [268, 52], [497, 135]], 4, "rgba(206, 228, 242, 0.8)");
  fillShape(pen, [[327, 172], [335, 172], [327, 415], [318, 412]], "#2f5fa2");
  fillShape(pen, [[305, 415], [340, 418], [328, 1040], [286, 1010]], "#3b6db0");
  fillShape(pen, [[150, 438], [162, 438], [184, 800], [158, 860]], "#3e70b0");
  for (let streak = 0; streak < 60; streak += 1) {
    const across = 70 + random() * 390;
    const from = 150 + random() * 500;
    drawLine(pen, [[across, from], [across - from * 0.06 - 8, from + 60 + random() * 240]], 1.5 + random() * 7, "rgba(40, 84, 146, " + (0.03 + random() * 0.09) + ")");
  }
  // The tilted block, sunk in the rocks.
  paintFace(pen, random, [[750, 648], [1045, 537], [1030, 715], [930, 735], [755, 725]], [0, 560], [0, 740], ["#6d9cc8", "#7eaed6"]);
  paintFace(pen, random, [[625, 625], [750, 648], [752, 705], [690, 655], [650, 655]], [0, 620], [0, 700], ["#4a7cb6", "#5e90c4"]);
  paintFace(pen, random, [[625, 625], [895, 505], [1045, 537], [750, 648]], [640, 620], [1000, 520], ["#9fc2dc", "#c2dbea"]);
  pen.restore();
}

// The wreck: two white marble prows leaning up out of a heap of faceted blocks,
// with orange-gold cables on them, gold posts behind and small gold balls hanging in the air.
function paintWreck(pen, random) {
  enter(pen, IN_WRECK);
  // The four thin posts, fading into the haze at their feet, and the broken disc.
  for (const post of [[902, 92, 13, 22], [1131, 33, 13, 28], [1468, 25, 13, 27], [1630, 78, 12, 28]]) {
    const shade = pen.createLinearGradient(0, post[1], 0, 740);
    shade.addColorStop(0, "#7d8c80");
    shade.addColorStop(0.5, "#6a8796");
    shade.addColorStop(1, "rgba(110, 156, 206, 0.35)");
    fillShape(pen, [[post[0] - post[2], post[1] + 5], [post[0], post[1]], [post[0] + post[2], post[1] + 5], [post[0] + post[3], 740], [post[0] - post[3], 740]], shade);
    fillShape(pen, [[post[0] + 1, post[1]], [post[0] + post[2], post[1] + 5], [post[0] + post[3], 740], [post[0] + 5, 740]], "rgba(38, 70, 120, 0.3)");
  }
  for (const blade of [[[1270, 455], [1310, 415], [1360, 412], [1362, 462]], [[1310, 474], [1400, 492], [1440, 540], [1330, 530]], [[1405, 430], [1436, 470], [1440, 520], [1408, 486]], [[1250, 497], [1272, 530], [1290, 580], [1258, 548]]]) {
    fillShape(pen, blade, "rgba(56, 104, 168, 0.6)");
  }
  // The far bar on the left and the long slab.
  paintFace(pen, random, [[32, 718], [300, 726], [292, 770], [30, 764]], [30, 0], [300, 0], ["#7ba4cc", "#5c86b4"]);
  drawLine(pen, [[34, 718], [298, 726]], 5, "#a99f80");
  // Behind: the middle tower and the rose light round it.
  paintFace(pen, random, [[940, 664], [1030, 668], [1042, 780], [1010, 856], [884, 850], [930, 760]], [0, 664], [0, 856], ["#8fb0d8", "#9c9cd0"]);
  paintFace(pen, random, [[1034, 668], [1100, 672], [1101, 720], [1038, 722]], [0, 668], [0, 722], ["#b3cde2", "#8eb0d4"]);
  // The big prow: its white back, its rose side and its dark-edged tip.
  paintFace(pen, random, [[700, 570], [1096, 376], [1118, 402], [1085, 424], [828, 606]], [700, 600], [1100, 380], ["#b7d2e6", "#e2eef6"]);
  paintFace(pen, random, [[828, 604], [1118, 408], [1086, 462], [832, 688], [820, 664]], [1080, 420], [830, 690], ["#7e92c6", "#a99fd0"]);
  fillShape(pen, [[738, 556], [1096, 374], [1112, 382], [750, 562]], "#c4a87e");
  fillShape(pen, [[1108, 380], [1168, 376], [1263, 304], [1258, 320], [1176, 394], [1124, 398]], "#2c4c84");
  paintFace(pen, random, [[1098, 374], [1250, 290], [1268, 291], [1264, 305], [1166, 377], [1110, 381]], [1100, 380], [1260, 290], ["#a9c4dc", "#dbe9f3"]);
  fillShape(pen, [[1094, 402], [1122, 396], [1118, 424], [1100, 434]], "#213d6c");
  // The faceted lump it rises from, and the long slab under that.
  paintFace(pen, random, [[722, 572], [830, 586], [826, 690], [756, 708], [746, 754], [655, 752], [645, 688]], [830, 580], [660, 750], ["#5f8abf", "#86abd4"]);
  paintFace(pen, random, [[478, 680], [690, 567], [724, 572], [648, 686]], [480, 680], [720, 570], ["#a4c3dd", "#d3e5f0"]);
  paintFace(pen, random, [[305, 681], [650, 684], [656, 753], [480, 760], [290, 736]], [0, 680], [0, 760], ["#a3c2de", "#84a3cf"]);
  drawLine(pen, [[305, 681], [480, 681], [650, 684]], 6, "#e6f1f8");
  paintFace(pen, random, [[480, 758], [656, 752], [746, 753], [600, 852], [520, 842]], [0, 752], [0, 850], ["#9a93c6", "#a69ed0"]);
  // The fin on its right.
  paintFace(pen, random, [[758, 706], [880, 710], [992, 717], [990, 734], [880, 744], [744, 758]], [750, 0], [990, 0], ["#6f97c4", "#4a72a8"]);
  drawLine(pen, [[762, 707], [880, 711], [990, 718]], 5, "#a7b6b0");
  // The blocks in front.
  paintFace(pen, random, [[402, 738], [460, 742], [482, 790], [405, 790]], [0, 738], [0, 790], ["#6f9ac2", "#5c88b6"]);
  paintFace(pen, random, [[260, 784], [505, 790], [530, 852], [300, 846]], [0, 784], [0, 852], ["#bfd7e8", "#8fb3d4"]);
  paintFace(pen, random, [[550, 757], [650, 768], [706, 852], [590, 854]], [0, 757], [0, 852], ["#a898c8", "#a89cce"]);
  paintFace(pen, random, [[648, 760], [740, 757], [796, 852], [706, 852]], [0, 757], [0, 852], ["#cbdfec", "#8fb2d4"]);
  paintFace(pen, random, [[1036, 723], [1155, 720], [1182, 746], [1176, 808], [1062, 808]], [0, 720], [0, 808], ["#bfd7e8", "#8cb0d3"]);
  paintFace(pen, random, [[1180, 752], [1250, 752], [1338, 820], [1178, 810]], [0, 750], [0, 820], ["#3b6697", "#527fae"]);
  drawLine(pen, [[1182, 752], [1250, 752]], 6, "#8f835a");
  // The right prow, pointing back at the first, on its rose foot.
  paintFace(pen, random, [[1480, 690], [1620, 688], [1640, 724], [1662, 731], [1746, 838], [1580, 838], [1518, 744]], [0, 690], [0, 838], ["#a6c5e0", "#7da3cf"]);
  drawLine(pen, [[1500, 715], [1638, 721]], 7, "#7d7c6a");
  paintFace(pen, random, [[1578, 836], [1746, 836], [1748, 862], [1598, 862]], [0, 836], [0, 862], ["#9c93c6", "#a498cc"]);
  paintFace(pen, random, [[1370, 705], [1480, 692], [1508, 740], [1358, 734]], [0, 692], [0, 740], ["#8fa0cc", "#8a84bc"]);
  paintFace(pen, random, [[1354, 734], [1508, 739], [1604, 884], [1430, 880], [1394, 792]], [0, 734], [0, 884], ["#6e66a6", "#9a8cc8"]);
  drawLine(pen, [[1356, 734], [1508, 739]], 6, "#c4cbe2");
  paintFace(pen, random, [[1272, 538], [1456, 704], [1436, 730], [1300, 600], [1280, 574]], [0, 540], [0, 730], ["#3f69a2", "#6583b6"]);
  paintFace(pen, random, [[1272, 536], [1302, 529], [1482, 650], [1524, 744], [1456, 706]], [1280, 530], [1500, 730], ["#e0edf5", "#b2cee4"]);
  // The long block along the front, and the rose corner behind it.
  paintFace(pen, random, [[972, 834], [1022, 808], [1070, 916], [955, 908]], [0, 808], [0, 916], ["#a8a2d0", "#a08cc8"]);
  paintFace(pen, random, [[1020, 808], [1400, 823], [1472, 930], [1068, 920]], [0, 808], [0, 930], ["#b4d0e5", "#8db0d4"]);
  paintFace(pen, random, [[1252, 838], [1400, 826], [1472, 930], [1212, 932]], [1210, 930], [1400, 830], ["#7ca3cc", "#a2c2dd"]);
  drawLine(pen, [[1022, 808], [1400, 823]], 6, "#e2eef6");
  paintFace(pen, random, [[1440, 880], [1610, 882], [1616, 918], [1470, 912]], [0, 880], [0, 918], ["#8fb2d2", "#5f8ab8"]);
  paintFace(pen, random, [[798, 838], [862, 834], [890, 896], [794, 894]], [0, 834], [0, 896], ["#a8c5dc", "#7098c2"]);
  // The cables.
  pen.lineCap = "round";
  pen.lineJoin = "round";
  const orange = "#cf9254";
  drawLine(pen, [[906, 458], [950, 462], [984, 480], [1006, 508], [1028, 496], [1042, 450], [1036, 420], [1010, 408]], 7, orange);
  drawLine(pen, [[1004, 374], [1040, 392], [1090, 388], [1130, 374]], 6, orange);
  drawLine(pen, [[1336, 592], [1348, 578], [1366, 572]], 6, orange);
  drawLine(pen, [[1336, 592], [1340, 634], [1380, 668], [1412, 640], [1452, 632]], 6, orange);
  drawLine(pen, [[1086, 412], [1062, 480], [1052, 540], [1030, 588], [1004, 594], [966, 573]], 6, "#7a5470");
  drawLine(pen, [[1108, 434], [1150, 456], [1180, 494], [1160, 520], [1110, 510], [1072, 480]], 5, "#5b5f82");
  drawLine(pen, [[1120, 430], [1146, 470], [1140, 530], [1124, 564]], 6, "#39547f");
  drawLine(pen, [[1582, 406], [1550, 452], [1470, 520], [1416, 588]], 4, "#5b7396");
  drawLine(pen, [[1600, 544], [1480, 556], [1330, 556]], 3, "#7f98b4");
  drawLine(pen, [[1284, 570], [1282, 604], [1300, 590], [1330, 640]], 6, "#31507e");
  for (const ball of [[360, 642], [413, 642], [471, 645], [1495, 665], [1555, 666], [1615, 667], [1676, 669]]) {
    paintBall(pen, ball[0], ball[1], 18);
  }
  pen.restore();
}

// A long soft patch of light or mist.
function paintGlow(pen, across, down, wide, tall, colour, strength) {
  pen.save();
  pen.translate(across, down);
  pen.scale(wide, tall);
  const glow = pen.createRadialGradient(0, 0, 0, 0, 0, 1);
  glow.addColorStop(0, "rgba(" + colour + ", " + strength + ")");
  glow.addColorStop(0.5, "rgba(" + colour + ", " + strength * 0.4 + ")");
  glow.addColorStop(1, "rgba(" + colour + ", 0)");
  pen.fillStyle = glow;
  pen.fillRect(-1, -1, 2, 2);
  pen.restore();
}

// Everything that was built here, with the mist it stands in.
export function paintRuins(random, scale) {
  const picture = openPicture(560, 190, 1290, 476, scale);
  const { pen } = picture;
  paintTower(pen, random);
  paintGlow(pen, 700, 440, 190, 74, "118, 166, 214", 0.75);
  paintGlow(pen, 1040, 420, 230, 60, "128, 170, 218", 0.55);
  paintWreck(pen, random);
  paintGlow(pen, 930, 422, 86, 30, "170, 152, 214", 0.26);
  paintGlow(pen, 1050, 426, 74, 28, "176, 150, 212", 0.3);
  paintGlow(pen, 1170, 420, 86, 36, "170, 150, 214", 0.26);
  paintGlow(pen, 1000, 452, 330, 20, "168, 204, 234", 0.5);
  return finishPicture(picture, 40, VEIL_COLOUR);
}

// How far down the drawing the water meets the far shore, at a place across it.
const SHORE_FOOT = [[790, 462], [870, 468], [959, 473], [1102, 486], [1228, 501], [1354, 514], [1500, 528], [1760, 544], [2200, 556], [3500, 575]];

// How far out (metres) the far shore is at a place across the drawing.
export function shoreDepthAt(across) {
  return (EYE_HEIGHT - WATER_LEVEL) / (POINT_SHARE * (stepBetween(SHORE_FOOT, across) - SEA_LINE));
}

// The far edge of the lake: broken white rocks under the wreck that come nearer
// to the right, with snowy shoals before them and floes on the left.
export function paintFarShore(random, tile, stones, scale) {
  const picture = openPicture(560, 396, 3500, 600, scale);
  const foot = SHORE_FOOT;
  const top = [[792, 461], [820, 450], [870, 443], [976, 440], [1050, 447], [1102, 446], [1186, 444], [1312, 446], [1405, 432], [1560, 424], [1800, 418], [2200, 420], [3500, 408]];
  paintWalls(picture, scale, tile, stones, [
    { top, wide: 58, tall: 30, calm: 0, rough: 0.7, dust: 1, describe: (across, below, place, down) => {
      const toFoot = stepBetween(foot, across) - down;
      const thick = below + toFoot;
      // White on top, then a steep dark face, then a white beach.
      const share = below / Math.max(1, thick);
      const face = smoothStep(0.3, 0.5, share) * smoothStep(0.9, 0.72, share) * smoothStep(960, 1130, across);
      place.snow = 0.8 * (1 - face);
      place.light = 0.04 - 0.24 * face;
      place.haze = 0.16 * smoothStep(1300, 900, across);
    } },
  ], []);
  const { pen } = picture;
  // Take away what is past the water's edge.
  pen.save();
  pen.globalCompositeOperation = "destination-out";
  const cut = [[560, 620]];
  for (let across = 560; across <= 3500; across += 4) {
    cut.push([across, stepBetween(foot, across) + (noiseAt(tile, across * 0.8, 33) - 0.5) * 9 + (noiseAt(tile, across * 3.4, 12) - 0.5) * 2.5]);
  }
  cut.push([3500, 620]);
  fillShape(pen, cut, "#000000");
  pen.restore();
  for (let stone = 0; stone < 90; stone += 1) {
    const across = 800 + random() * 620;
    paintPebble(pen, random, across, stepBetween(foot, across) - 1 - random() * 12, 1.5 + random() * random() * 7);
  }
  // Pale sand under the water's edge, and low white floes to the left of it.
  for (let across = 800; across < 3450; across += 34) {
    const line = stepBetween(foot, across);
    paintGlow(pen, across, line + 3, 46 + (across - 800) * 0.03, 5 + (across - 800) * 0.006, "196, 226, 242", 0.3);
  }
  for (const floe of [[640, 462, 46, 3.4], [700, 470, 60, 4], [742, 460, 40, 2.6], [610, 474, 50, 4], [776, 466, 34, 3], [672, 455, 40, 2]]) {
    paintGlow(pen, floe[0], floe[1], floe[2], floe[3] * 1.8, "214, 234, 246", 0.85);
    for (let stone = 0; stone < 9; stone += 1) {
      paintPebble(pen, random, floe[0] + (random() - 0.5) * floe[2] * 1.3, floe[1] + 1, 1 + random() * 3.4);
    }
  }
  return finishPicture(picture, 0, VEIL_COLOUR);
}

// The long square beam out over the water: dark gold along the side you see, with
// a white marble back edge showing at its end.
export function paintBeam(random, scale) {
  const picture = openPicture(620, 380, 1000, 456, scale);
  const { pen } = picture;
  enter(pen, IN_WRECK);
  paintFace(pen, random, [[-552, 717], [-486, 718], [-495, 834], [-564, 832]], [0, 717], [0, 834], ["#6fa3d6", "#3f77b6"]);
  paintFace(pen, random, [[-486, 718], [-388, 721], [-397, 837], [-495, 834]], [0, 718], [0, 837], ["#5a5238", "#302d22"]);
  paintFace(pen, random, [[-388, 721], [760, 893], [682, 934], [-397, 837]], [0, 721], [40, 920], ["#17191c", "#29281f"]);
  drawLine(pen, [[-552, 717], [-388, 721], [760, 893]], 5, "#756c44");
  drawLine(pen, [[-388, 721], [-397, 837]], 4, "#8d8250");
  drawLine(pen, [[-495, 834], [-397, 837], [682, 934]], 5, "#4e5a3c");
  pen.restore();
  return finishPicture(picture, 0, "40, 60, 80");
}

/* ------------------------------------------------------------------ */
/* Underfoot                                                            */
/* ------------------------------------------------------------------ */

// A hairline crack from `start`, nearly straight, with a branch now and then. Drawn
// again past every edge it might cross, so that it tiles.
function drawCrack(pen, random, size, start, heading, steps, wide) {
  const reach = size * 0.026;
  let ahead = heading;
  let [across, down] = start;
  const points = [[across, down]];
  for (let step = 0; step < steps; step += 1) {
    ahead += (random() - 0.5) * 0.7;
    across += Math.cos(ahead) * reach;
    down += Math.sin(ahead) * reach;
    points.push([across, down]);
    if (steps > 5 && random() < 0.13) {
      drawCrack(pen, random, size, [across, down], ahead + 0.7 - 1.4 * Math.floor(random() * 2), 4, wide * 0.7);
    }
  }
  for (const shift of [[0, 0], [-size, 0], [size, 0], [0, -size], [0, size]]) {
    const moved = points.map((point) => {
      return [point[0] + shift[0], point[1] + shift[1]];
    });
    drawLine(pen, moved, wide, "rgba(64, 104, 150, 0.55)");
  }
}

// The white marble slab: broad soft veins of blue, hairline cracks, scuffs and a
// little dust. Tiles, four metres to a side.
export function paintMarble(random, tile, size) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  const image = pen.createImageData(size, size);
  const share = 256 / size;
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const across = column * share;
      const down = row * share;
      const broad = noiseAt(tile, across, down);
      const second = noiseAt(tile, across * 2 + 90, down * 2 + 30);
      const fine = noiseAt(tile, across * 7 + 20, down * 7);
      const light = 0.98 - 0.13 * smoothStep(0.55, 0.05, broad) - 0.09 * smoothStep(0.55, 0.1, second) + 0.09 * (fine - 0.5);
      const spot = (row * size + column) * 4;
      image.data[spot] = 226 - 330 * (1 - light);
      image.data[spot + 1] = 238 - 230 * (1 - light);
      image.data[spot + 2] = 247 - 120 * (1 - light);
      image.data[spot + 3] = 255;
    }
  }
  pen.putImageData(image, 0, 0);
  const unit = size / 1024;
  pen.lineCap = "round";
  for (let crack = 0; crack < 11; crack += 1) {
    drawCrack(pen, random, size, [random() * size, random() * size], random() * 6.28, 10 + Math.floor(random() * 14), (0.7 + random() * 0.9) * unit);
  }
  for (let scuff = 0; scuff < 500; scuff += 1) {
    const across = random() * size;
    const down = random() * size;
    const long = (4 + random() * 22) * unit;
    const heading = random() * 3.14;
    let colour = "rgba(84, 128, 172, ";
    if (random() < 0.5) {
      colour = "rgba(255, 255, 255, ";
    }
    drawLine(pen, [[across, down], [across + Math.cos(heading) * long, down + Math.sin(heading) * long]], (0.7 + random() * 1.8) * unit, colour + (0.06 + random() * 0.2) + ")");
  }
  return canvas;
}

/* ------------------------------------------------------------------ */
/* Mirrored in the lake                                                 */
/* ------------------------------------------------------------------ */

// How much of the view the mirror picture holds: from MIRROR_LEFT to MIRROR_RIGHT
// across the drawing, and MIRROR_TALL of its points under the horizon.
export const MIRROR_LEFT = -700;
export const MIRROR_RIGHT = 2620;
export const MIRROR_TALL = 400;
const MIRROR_STRIP = 10;

// Paints what the still lake mirrors: every picture upside down, hung from the
// line where it meets the water. `layers` are those pictures, furthest first,
// each with how far out it stands (`depth`). The far shore (`isShore`) meets the water
// further down the drawing the nearer it comes, so it is hung in narrow strips.
export function paintMirror(layers, width) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = Math.round((width * MIRROR_TALL) / (MIRROR_RIGHT - MIRROR_LEFT));
  const pen = canvas.getContext("2d");
  const scale = width / (MIRROR_RIGHT - MIRROR_LEFT);
  pen.fillStyle = "#1b3c6c";
  pen.fillRect(0, 0, canvas.width, canvas.height);
  for (const layer of layers) {
    const { picture, depth } = layer;
    if (layer.isShore === true) {
      const share = picture.canvas.width / (picture.right - picture.left);
      for (let across = picture.left; across < picture.right; across += MIRROR_STRIP) {
        pen.setTransform(scale, 0, 0, -scale, -MIRROR_LEFT * scale, (2 * stepBetween(SHORE_FOOT, across + MIRROR_STRIP / 2) - SEA_LINE) * scale);
        pen.drawImage(picture.canvas, (across - picture.left) * share, 0, MIRROR_STRIP * share, picture.canvas.height, across, picture.top, MIRROR_STRIP, picture.bottom - picture.top);
      }
      continue;
    }
    const line = waterLineAt(depth);
    pen.setTransform(scale, 0, 0, -scale, -MIRROR_LEFT * scale, (2 * line - SEA_LINE) * scale);
    pen.drawImage(picture.canvas, picture.left, picture.top, picture.right - picture.left, picture.bottom - picture.top);
  }
  return canvas;
}

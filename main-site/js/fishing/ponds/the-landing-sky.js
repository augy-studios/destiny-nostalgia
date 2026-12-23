// Fishing: the sky over the Landing and the broken Tower in its haze (see
// ponds/the-landing.js). Everything is in the places of the drawing described in
// the-landing-brush.js.

import { drawLine, fillShape, finishPicture, openPicture, paintSoftly } from "../scene-paintings.js";
import { noiseAt, stepBetween } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";
import { AIR, IVY, PINK, addBush, addIvy, addLeafTree, blend, fadeTones, inkOf, paintArea } from "./the-landing-brush.js";

// How far the sky reaches across the drawing.
const LEFT = -3300;
const RIGHT = 6700;

// The colours of the sky by how far down, in columns by how far across.
const SKY_DOWN = [-700, 0, 100, 250, 500, 700, 900, 1160];
const SKY_COLUMNS = [
  [-400, [[34, 50, 72], [62, 84, 108], [82, 102, 124], [112, 136, 160], [140, 162, 184], [152, 172, 194], [158, 178, 198], [160, 178, 198]]],
  [1000, [[26, 42, 68], [54, 76, 102], [88, 114, 142], [122, 150, 176], [150, 172, 194], [160, 180, 200], [168, 184, 204], [172, 186, 204]]],
  [1400, [[16, 28, 52], [34, 54, 84], [60, 88, 122], [103, 134, 163], [155, 180, 202], [174, 194, 211], [174, 185, 203], [178, 190, 206]]],
  [1700, [[10, 20, 42], [18, 36, 66], [30, 54, 92], [70, 102, 142], [145, 173, 197], [172, 194, 212], [178, 192, 208], [180, 192, 206]]],
  [2250, [[8, 16, 34], [14, 28, 54], [24, 44, 76], [54, 86, 124], [128, 160, 186], [178, 196, 210], [184, 198, 210], [186, 198, 210]]],
  [3300, [[12, 22, 40], [26, 42, 66], [42, 64, 94], [80, 106, 136], [136, 160, 182], [170, 188, 202], [178, 192, 204], [180, 192, 204]]],
];

// The colour of the clear sky at a place.
function skyColourAt(across, down) {
  let row = 0;
  while (row < SKY_DOWN.length - 2 && down > SKY_DOWN[row + 1]) {
    row += 1;
  }
  const under = Math.min(1, Math.max(0, (down - SKY_DOWN[row]) / (SKY_DOWN[row + 1] - SKY_DOWN[row])));
  let column = 0;
  while (column < SKY_COLUMNS.length - 2 && across > SKY_COLUMNS[column + 1][0]) {
    column += 1;
  }
  const from = SKY_COLUMNS[column];
  const to = SKY_COLUMNS[column + 1];
  const aside = smoothStep(from[0], to[0], across);
  return blend(blend(from[1][row], from[1][row + 1], under), blend(to[1][row], to[1][row + 1], under), aside);
}

// The same, evened out over what lies round the place, so that no kink of the table shows.
function evenSkyAt(across, down) {
  const upper = blend(skyColourAt(across - 210, down - 110), skyColourAt(across + 120, down - 50), 0.5);
  const lower = blend(skyColourAt(across - 120, down + 50), skyColourAt(across + 210, down + 110), 0.5);
  return blend(upper, lower, 0.5);
}

// The clear sky, with a few thin clouds low down and the faintest veils high up.
export function paintSky(tile, step) {
  const picture = openPicture(LEFT, -720, RIGHT, 1250, 0.2);
  const soft = paintSoftly(picture, step, (across, down) => {
    const colour = evenSkyAt(across, down);
    const wisp = noiseAt(tile, across * 0.09 + 30, down * 0.3 + 60) * 0.7 + noiseAt(tile, across * 0.34, down * 0.9 + 20) * 0.4;
    const veil = noiseAt(tile, across * 0.021 + down * 0.012 + 90, down * 0.05 + 10) * 0.6 + noiseAt(tile, across * 0.07 + 20, down * 0.17 + 130) * 0.4;
    const cover = 0.4 * smoothStep(0.6, 0.86, wisp) * smoothStep(420, 640, down) * smoothStep(1080, 900, down) + 0.09 * smoothStep(0.4, 0.8, veil) * smoothStep(600, 100, down);
    const shown = blend(colour, [214, 224, 232], cover);
    return [shown[0], shown[1], shown[2], 255];
  });
  picture.pen.imageSmoothingEnabled = true;
  picture.pen.drawImage(soft, LEFT, picture.top, soft.width * step, soft.height * step);
  return picture;
}

// The round bags that hang under a storm cloud, at a place in a grid of them: how far the
// nearest one in front bulges there (0 to 1), and how far to its right and its foot the place
// lies (-1 to 1 each).
function bagAt(tile, right, under) {
  const column = Math.floor(right);
  const row = Math.floor(under);
  let bulge = 0;
  let aside = 0;
  let below = 0;
  for (let next = -1; next <= 1; next += 1) {
    for (let beside = -1; beside <= 1; beside += 1) {
      const spot = (column + beside) * 37.3 + (row + next) * 91.7;
      const size = 0.52 + 0.5 * noiseAt(tile, spot, 40.5);
      const x = (right - column - beside - noiseAt(tile, spot, 90.5)) / size;
      const y = (under - row - next - noiseAt(tile, spot, 150.5)) / size;
      const away = x * x + y * y;
      if (away < 1) {
        // Neighbours melt into each other, so that no hard scales show.
        const high = Math.pow(1 - away, 1.5) * size;
        bulge += high;
        aside += x * high;
        below += y * high;
      }
    }
  }
  return [Math.min(1, bulge), aside / Math.max(0.2, bulge), below / Math.max(0.2, bulge)];
}

// The sky a storm brings here: dark clouds that hang down in round bags, pale at their lower
// rims, with violet light tearing through them in thin threads.
export function paintStormSky(tile, step, random) {
  const picture = openPicture(LEFT, -720, RIGHT, 1250, 0.26);
  const { pen } = picture;
  const soft = paintSoftly(picture, step, (across, down) => {
    // The bags get smaller toward the horizon.
    const near = 1 + 1.5 * smoothStep(-300, 1000, down);
    const drift = noiseAt(tile, across * 0.035 + 20, down * 0.05 + 70) - 0.5;
    const right = ((across - 1650) / 215) * (0.8 + 0.2 * near) + drift * 0.9;
    const under = (down / 185) * (0.7 + 0.3 * near) + drift * 0.7 + across * 0.0007;
    const [bulge, aside, below] = bagAt(tile, right, under);
    const [fine, fineAside, fineBelow] = bagAt(tile, right * 1.9 + 40, under * 1.9 + 40);
    // They hang in fields, with smooth cloud between.
    const field = smoothStep(0.36, 0.62, noiseAt(tile, across * 0.024 + 150, down * 0.034 + 33) + 0.1 * smoothStep(700, 0, down)) * smoothStep(1000, 620, down);
    const broad = noiseAt(tile, across * 0.05 + 60, down * 0.1 + 120);
    let light = 0.24 + 0.3 * (broad - 0.5) + 0.3 * smoothStep(460, 1100, down);
    // Each is a soft ball, lit from below and the right, with a dark crease round it.
    const lump = 0.34 * (below + aside * 0.4) + 0.34 * bulge - 0.17;
    const small = 0.12 * (fineBelow + fineAside * 0.4) + 0.14 * fine - 0.08;
    light += field * (lump + small);
    let colour = blend([36, 50, 80], [196, 220, 246], Math.min(1, Math.max(0, light)));
    // The violet light: a torn band that leans across the right of the view.
    const torn = noiseAt(tile, across * 0.11 + 10, down * 0.08 + 110) * 0.7 + noiseAt(tile, across * 0.3, down * 0.24) * 0.3;
    const glow = Math.exp(-Math.pow((across - 2090 + (down - 200) * 0.46 + (torn - 0.5) * 420) / 200, 2)) * smoothStep(840, 240, down);
    colour = blend(colour, [186, 150, 255], 0.6 * glow * (0.3 + torn));
    return [colour[0], colour[1], colour[2], 255];
  });
  pen.imageSmoothingEnabled = true;
  pen.drawImage(soft, LEFT, picture.top, soft.width * step, soft.height * step);
  // Threads of violet and pink that branch as they run down it.
  pen.lineCap = "round";
  function addThread(from, turn, long, wide, colour) {
    const points = [from];
    let place = from;
    let way = turn;
    for (let part = 0; part < 14; part += 1) {
      way += (random() - 0.5) * 0.9 + (turn - way) * 0.24;
      place = [place[0] + Math.cos(way) * long / 14, place[1] + Math.sin(way) * long / 14];
      points.push(place);
      if (wide > 3.4 && random() < 0.24) {
        addThread(place, way + (random() - 0.5) * 1.8, long * (0.2 + random() * 0.24), wide * 0.5, colour);
      }
    }
    for (const [share, cover] of [[22, 0.03], [11, 0.05], [5, 0.08], [2, 0.12], [0.7, 0.2]]) {
      drawLine(pen, points, wide * share, "rgba(" + colour + ", " + cover + ")");
    }
  }
  for (const [across, down, turn, long, wide, colour] of [
    [2330, -200, 2.0, 640, 7, "137, 127, 195"], [2230, -40, 1.8, 560, 5, "206, 122, 206"], [2010, 90, 1.3, 420, 5, "157, 132, 222"], [2440, 60, 2.3, 460, 4, "137, 127, 195"], [2110, 240, 1.9, 330, 4, "224, 150, 214"], [1800, -160, 1.1, 380, 3, "137, 127, 195"], [3400, -100, 1.7, 700, 6, "137, 127, 195"], [-600, -160, 1.4, 620, 5, "137, 127, 195"],
  ]) {
    addThread([across, down], turn, long, wide, colour);
  }
  return picture;
}

/* ------------------------------------------------------------------ */
/* The Tower                                                            */
/* ------------------------------------------------------------------ */

// The upper edge of the hull, from the left over the pillars of the struts down to the point
// of the long wing, and the lower edge of the wing where it is still clear of the haze.
const HULL_TOP = [
  [-1500, -60], [-900, -20], [-200, 10], [240, 22], [330, 34], [400, 62], [470, 84], [560, 116], [640, 152], [700, 182], [760, 196], [830, 186], [880, 204], [930, 246], [990, 286], [1030, 296], [1050, 340],
  [1082, 366], [1130, 392], [1160, 432], [1220, 462], [1290, 494], [1360, 526], [1440, 562], [1510, 594], [1556, 614],
];
const HULL_FOOT = [[-1500, 900], [900, 900], [1000, 790], [1080, 700], [1160, 648], [1270, 630], [1340, 636], [1440, 642], [1500, 630], [1556, 614]];

// How near the haze is to swallowing the hull at a place, 0 to 1.
function hullHaze(tile, across, down) {
  const top = stepBetween(HULL_TOP, across);
  const drift = (noiseAt(tile, across * 0.16 + 60, down * 0.22 + 10) - 0.5) * 0.34;
  const deep = smoothStep(20, 420, down - top);
  const right = smoothStep(560, 1160, across);
  return Math.min(1, 0.46 + 0.16 * right + 0.5 * deep * (1 - 0.3 * right) + drift * (0.4 + deep));
}

// Dabs a line in the hull's colours, more faded the deeper it lies.
function hullLine(pen, tile, points, width, colour, cover) {
  const middle = points[Math.floor(points.length / 2)];
  drawLine(pen, points, width, inkOf(blend(colour, AIR, hullHaze(tile, middle[0], middle[1])), cover));
}

// The pillar that holds the head of a strut, with its ribbed cap. Its foot is at `foot`.
function addStrutHead(pen, across, top, wide, foot) {
  const lit = [198, 204, 212];
  const shade = [108, 124, 148];
  fillShape(pen, [[across - wide * 0.5, top + 50], [across - wide * 0.1, top + 44], [across + wide * 0.02, foot], [across - wide * 1.5, foot + 30]], inkOf(lit, 0.9));
  fillShape(pen, [[across - wide * 0.1, top + 44], [across + wide * 0.8, top + 50], [across + wide * 0.62, foot - 40], [across + wide * 0.02, foot]], inkOf(shade, 0.9));
  // The cap: blocks side by side, with dark gaps.
  for (let rib = 0; rib < 5; rib += 1) {
    const place = across - wide * 0.52 + rib * wide * 0.27;
    fillShape(pen, [[place, top + rib * 2.4], [place + wide * 0.2, top + 3 + rib * 2.4], [place + wide * 0.22, top + 38 + rib * 1.6], [place + wide * 0.04, top + 34 + rib * 1.6]], inkOf(blend(lit, shade, rib * 0.18), 1));
  }
  fillShape(pen, [[across - wide * 0.62, top + 30], [across + wide * 0.86, top + 42], [across + wide * 0.8, top + 54], [across - wide * 0.56, top + 44]], inkOf(blend(shade, lit, 0.3), 1));
}

// One long steel strut from the Tower down behind the terraces.
function addStrut(pen, from, to, wide) {
  const steps = 26;
  pen.lineCap = "butt";
  for (let step = 0; step < steps; step += 1) {
    const start = step / steps;
    const end = (step + 1.06) / steps;
    const near = [from[0] + (to[0] - from[0]) * start, from[1] + (to[1] - from[1]) * start];
    const next = [from[0] + (to[0] - from[0]) * end, from[1] + (to[1] - from[1]) * end];
    const fade = 0.2 + 0.2 * start;
    // The top is a wider sleeve.
    let half = wide * 0.5;
    if (start < 0.09) {
      half = wide * 0.82;
    }
    for (const [shift, width, colour] of [[0, 1, [90, 108, 136]], [-0.22, 0.56, [158, 172, 190]], [-0.3, 0.2, [206, 214, 224]], [0.4, 0.2, [70, 88, 118]]]) {
      drawLine(pen, [[near[0] + shift * half * 2, near[1]], [next[0] + shift * half * 2, next[1]]], half * 2 * width, inkOf(blend(colour, AIR, fade), 1));
    }
  }
  pen.lineCap = "round";
}

// The girders under the broken rim of the Tower: two rails with braces between.
function addTruss(pen, tile) {
  const rails = [[], []];
  for (let place = 0; place <= 46; place += 1) {
    const across = 40 + place * 15;
    const top = stepBetween(HULL_TOP, across) + 26;
    rails[0].push([across, top]);
    rails[1].push([across - 6, top + 34 + across * 0.012]);
  }
  for (let place = 0; place + 1 < rails[0].length; place += 1) {
    const upper = rails[place % 2][place];
    const lower = rails[1 - (place % 2)][place + 1];
    hullLine(pen, tile, [upper, lower], 2.2, [196, 208, 220], 0.8);
  }
  for (const rail of rails) {
    for (let place = 0; place + 1 < rail.length; place += 1) {
      hullLine(pen, tile, [rail[place], rail[place + 1]], 4.5, [66, 84, 112], 0.9);
      hullLine(pen, tile, [[rail[place][0], rail[place][1] - 2], [rail[place + 1][0], rail[place + 1][1] - 2]], 1.6, [200, 210, 222], 0.7);
    }
  }
}

// The hull itself: straight storeys of steel and concrete that lean a little, each broken off
// at another place, with rows of dark windows, upright ribs and slabs that hang loose, all
// sinking into blue haze. The long pointed wing at its right is one body with it.
function addHull(picture, tile, step) {
  const area = { left: picture.left, top: -80, right: 1560, bottom: 900 };
  paintArea(picture, area, step, (across, down) => {
    const wing = smoothStep(1040, 1190, across);
    const ragged = (noiseAt(tile, across * 1.6, 40) - 0.5) * 16 * smoothStep(1300, 1000, across) + (noiseAt(tile, across * 0.8, 90) - 0.5) * 7 * wing;
    const top = stepBetween(HULL_TOP, across) + ragged;
    const foot = stepBetween(HULL_FOOT, across);
    if (down < top || down > foot) {
      return [AIR[0], AIR[1], AIR[2], 0];
    }
    const deep = down - top;
    let light = 0;
    if (wing < 1) {
      const place = (down - across * 0.2 + 400) / 66;
      const storey = Math.floor(place);
      const under = place - storey;
      // How far a storey stands out: they break off here and there.
      const stands = noiseAt(tile, across * 0.045 + storey * 37, storey * 11 + 5) + (noiseAt(tile, Math.floor(across / 17) * 9.3, storey * 23) - 0.5) * 0.16;
      const isOut = stands > 0.44;
      const bay = (across - down * 0.05) / 36;
      const aside = bay - Math.floor(bay);
      const cell = noiseAt(tile, Math.floor(bay) * 41 + 7, storey * 17 + 90);
      light = 0.4 + (cell - 0.5) * 0.3;
      if (!isOut) {
        light = 0.1 + 0.16 * cell;
      }
      if (under < 0.12) {
        // The lip of its floor catches the light.
        light = 0.96;
        if (!isOut) {
          light = 0.5;
        }
      } else if (under < 0.24) {
        light -= 0.24;
      } else if (under < 0.76 && aside > 0.2 && aside < 0.82 && cell > 0.34) {
        light = 0.06;
        if (Math.abs(aside - 0.5) < 0.04) {
          light = 0.3;
        }
      }
      // Here and there a rib runs up over a few storeys.
      const ribPlace = (across - down * 0.05) / 97 + 40;
      const ribWish = noiseAt(tile, Math.floor(ribPlace) * 61, Math.floor(place / 3) * 29 + 60);
      const rib = ribPlace % 1;
      if (ribWish > 0.54 && rib < 0.03 + ribWish * 0.12) {
        light = 0.72;
      } else if (ribWish > 0.54 && rib < 0.24) {
        light -= 0.2;
      }
      // Slabs that have come loose hang over it at a slant.
      const slab = noiseAt(tile, (across + down * 0.7) * 0.055 + 30, (down - across * 0.5) * 0.02 + 170);
      if (slab > 0.7) {
        light = 0.7 - 0.5 * smoothStep(0.74, 0.7, slab);
      }
      light += (noiseAt(tile, across * 1.1, down * 1.3 + 50) - 0.5) * 0.3;
      light = Math.max(light, 0.95 * smoothStep(8, 0, deep));
    }
    let colour = blend([44, 64, 98], [212, 218, 224], Math.min(1, Math.max(0, light)));
    // Moss and vines on the floors.
    const green = smoothStep(0.54, 0.7, noiseAt(tile, across * 0.5 + 100, down * 0.3 + 160));
    colour = blend(colour, [84, 122, 98], 0.66 * green);
    colour = blend(colour, AIR, hullHaze(tile, across, down));
    if (wing > 0) {
      // The wing: a lit plane above, the shaded one below, seams between its plates, and moss
      // along its upper edge.
      const share = deep / Math.max(12, foot - top);
      const plane = smoothStep(0.55, 0.6, share + (across - 1300) * 0.0004);
      let wingColour = blend([180, 194, 206], [120, 142, 166], plane);
      const stain = noiseAt(tile, across * 0.5, down * 0.7) - 0.5 + (noiseAt(tile, across * 1.9, down * 0.24) - 0.5) * 0.7;
      wingColour = blend(wingColour, [96, 118, 146], Math.max(0, stain) * 0.7);
      const seam = Math.min(Math.abs((((across - down * 0.8 + 900) / 73) % 1) - 0.5) * 73, Math.abs(share - 0.3) * 90);
      wingColour = blend(wingColour, [106, 126, 152], 0.6 * smoothStep(1.8, 0.4, seam));
      wingColour = blend(wingColour, [204, 214, 222], 0.6 * smoothStep(5, 1, Math.abs(deep - 3)));
      const moss = smoothStep(0.4, 0.6, noiseAt(tile, across * 0.9, down * 0.8 + 30) + 0.5 * smoothStep(8 + 34 * noiseAt(tile, across * 0.5, 170), 0, deep) - 0.2) * smoothStep(1500, 1340, across);
      wingColour = blend(wingColour, [112, 144, 130], 0.8 * moss);
      wingColour = blend(wingColour, AIR, 0.2 * smoothStep(1240, 1040, across));
      colour = blend(colour, wingColour, wing);
    }
    // The lower hull melts into the air.
    const cover = smoothStep(0, 3, deep) * smoothStep(foot, foot - 3 - 260 * (1 - wing), down);
    return [colour[0], colour[1], colour[2], 255 * cover];
  });
}

// Everything that grows on the Tower.
function addTowerPlants(pen, random, tile, share) {
  const green = fadeTones(IVY, [140, 162, 178], 0.62);
  const far = fadeTones(IVY, AIR, 0.66);
  for (const [across, down, wide, tall] of [[560, 36, 170, 130], [650, 96, 120, 90], [600, -40, 150, 120], [470, 60, 90, 60], [360, 24, 120, 50], [690, 150, 90, 50], [930, 240, 110, 90], [985, 276, 90, 60], [905, 206, 60, 50], [200, 0, 220, 60], [0, -10, 260, 60], [-300, -20, 400, 90]]) {
    addBush(pen, random, [across, down], wide, tall, green, 900 * share, 7);
  }
  for (const [across, down, wide, tall] of [[1110, 398, 130, 36], [1206, 462, 130, 34], [1010, 330, 100, 40], [1300, 504, 70, 18]]) {
    addBush(pen, random, [across, down], wide, tall, far, 700 * share, 6);
  }
  addLeafTree(pen, random, { foot: [520, 96], tall: 150, dark: [120, 122, 142], light: [160, 160, 172], tones: fadeTones(PINK, AIR, 0.42), count: 1500 * share, long: 6, lean: -0.1, spread: 0.4 });
  // Long vines off the wing and the floors.
  addIvy(pen, random, tile, { left: 1120, right: 1300, topAt(across) {
    return stepBetween(HULL_TOP, across) + 8;
  }, longest: 210, tones: far, size: 5, thin: 0.54 });
  addIvy(pen, random, tile, { left: 400, right: 780, topAt(across) {
    return stepBetween(HULL_TOP, across) + 66;
  }, longest: 170, tones: far, size: 6, thin: 0.5 });
  addIvy(pen, random, tile, { left: 1000, right: 1130, topAt(across) {
    return stepBetween(HULL_TOP, across) + 120;
  }, longest: 150, tones: far, size: 6, thin: 0.5 });
}

// The Tower: the great broken hull hanging in the haze behind the terraces, with its long
// pointed wing, its struts, its banner and all that grows on it.
export function paintTower(random, tile, scale, step, share) {
  const picture = openPicture(-1500, -420, 1640, 930, scale);
  const { pen } = picture;
  pen.lineCap = "round";
  addHull(picture, tile, step);
  addTruss(pen, tile);
  // Beams that stick out and slabs that hang loose, deep in the haze.
  for (let beam = 0; beam < 26; beam += 1) {
    const across = 300 + random() * 780;
    const down = stepBetween(HULL_TOP, across) + 60 + random() * 330;
    const long = 20 + random() * 90;
    const turn = [0.5, 0.62, -0.9, 1.2][Math.floor(random() * 4)] + (random() - 0.5) * 0.2;
    let colour = [210, 220, 228];
    if (random() < 0.5) {
      colour = [60, 80, 112];
    }
    hullLine(pen, tile, [[across, down], [across + Math.cos(turn) * long * 0.5, down + Math.sin(turn) * long * 0.5], [across + Math.cos(turn) * long, down + Math.sin(turn) * long]], 1.5 + random() * 4, colour, 0.34);
  }
  // Bent rods along the broken rim.
  for (let rod = 0; rod < 60; rod += 1) {
    const across = -300 + random() * 1080;
    const top = stepBetween(HULL_TOP, across) + 4;
    drawLine(pen, [[across, top], [across + (random() - 0.5) * 6, top - 8 - random() * 26]], 1.6 + random() * 2.4, inkOf(blend([72, 88, 112], AIR, 0.3), 0.9));
  }
  // The pointed fins that hold the struts, and the slabs leaning on them.
  fillShape(pen, [[722, 142], [764, 132], [760, 180], [732, 184]], inkOf([190, 194, 204], 0.9));
  fillShape(pen, [[806, 176], [838, 166], [846, 200], [812, 214]], inkOf([92, 108, 136], 0.9));
  fillShape(pen, [[838, 176], [868, 158], [858, 300], [846, 366], [842, 260]], inkOf(blend([196, 202, 212], AIR, 0.2), 0.95));
  addStrutHead(pen, 776, 102, 40, 190);
  addStrutHead(pen, 884, 146, 38, 260);
  fillShape(pen, [[868, 200], [900, 220], [884, 318], [866, 372]], inkOf(blend([90, 108, 138], AIR, 0.3), 0.8));
  addTowerPlants(pen, random, tile, share);
  addStrut(pen, [792, 190], [890, 628], 14);
  addStrut(pen, [888, 214], [1002, 640], 15);
  // The banner on the first head, blown to the right.
  fillShape(pen, [[798, 118], [812, 112], [830, 100], [826, 132], [818, 160], [804, 174], [800, 150]], "rgb(204, 118, 104)");
  fillShape(pen, [[812, 112], [830, 100], [827, 122], [815, 134]], "rgb(222, 146, 130)");
  // A thin fall of water under the hull, hardly more than haze.
  for (let thread = 0; thread < 60; thread += 1) {
    const across = 1070 + random() * 26;
    const from = 372 + random() * 90;
    drawLine(pen, [[across, from], [across + 2, from + 40 + random() * 110]], 1 + random() * 2.4, "rgba(206, 220, 232, 0.16)");
  }
  return finishPicture(picture, 0, "150, 170, 192");
}

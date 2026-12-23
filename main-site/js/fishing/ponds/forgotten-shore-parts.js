// Fishing: the painted parts of the Forgotten Shore (see ponds/forgotten-shore.js).
//
// The clouds, the wrecks, the ruin and the slab wall are painted here on
// canvases, in the places of a drawing 1600 wide and 900 high: the view up the
// creek, with the horizon 452 down it. Colours are written as they should look on
// the screen (see scene-paintings.js).

import { drawLine, fillShape, finishPicture, openPicture, paintSoftly } from "../scene-paintings.js";
import { lineOf, noiseAt, stepBetween } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";

// The middle of the drawing across, its horizon, and how much of a metre one of
// its points is, one metre out.
const DRAWING_MIDDLE = 850;
const SEA_LINE = 452;
const POINT_SHARE = 0.00122;

// Turns a place in the drawing, and how far out it is, into one in the world.
export function placeInShot(across, down, depth) {
  return [(across - DRAWING_MIDDLE) * POINT_SHARE * depth, 1.7 - (down - SEA_LINE) * POINT_SHARE * depth, 0.2 - depth];
}

// The colour of the sea mist, under the edges of every picture.
const VEIL_COLOUR = "152, 158, 158";

// "rgb(...)" for a colour, `tone` times as bright.
function shade(colour, tone) {
  return "rgb(" + Math.round(colour[0] * tone) + ", " + Math.round(colour[1] * tone) + ", " + Math.round(colour[2] * tone) + ")";
}

// Goes over every painted point of a picture between `top` and its bottom.
// change(across, down, colour) may change the colour, [red, green, blue].
function retouch(picture, scale, top, change) {
  const { canvas, pen } = picture;
  const first = Math.max(0, Math.round((top - picture.top) * scale));
  const image = pen.getImageData(0, first, canvas.width, canvas.height - first);
  const colour = [0, 0, 0];
  for (let row = 0; row < image.height; row += 1) {
    const down = picture.top + (row + first) / scale;
    for (let column = 0; column < canvas.width; column += 1) {
      const spot = (row * canvas.width + column) * 4;
      if (image.data[spot + 3] === 0) {
        continue;
      }
      colour[0] = image.data[spot];
      colour[1] = image.data[spot + 1];
      colour[2] = image.data[spot + 2];
      change(picture.left + column / scale, down, colour);
      image.data[spot] = colour[0];
      image.data[spot + 1] = colour[1];
      image.data[spot + 2] = colour[2];
    }
  }
  pen.putImageData(image, 0, first);
}

/* ------------------------------------------------------------------ */
/* The sky                                                              */
/* ------------------------------------------------------------------ */

// How thick the cloud is at a place: broad banks broken into ever smaller heaps.
function cloudAt(tile, across, down) {
  let sum = 0;
  let share = 0.5;
  let reach = 1;
  for (let layer = 0; layer < 5; layer += 1) {
    sum += share * noiseAt(tile, across * reach + layer * 37, down * reach + layer * 53);
    share *= 0.5;
    reach *= 2.1;
  }
  return sum;
}

// The sky: blue-grey behind broad banks of soft warm cloud, misty toward the sea,
// with a dark headland under it at the left and a thin pink light along the horizon.
export function paintSky(tile, scale) {
  const picture = openPicture(-1200, -640, 2800, 470, scale);
  const { pen } = picture;
  const soft = paintSoftly(picture, 1.25 / scale, (across, down) => {
    // Clouds nearer the horizon are farther off, so they lie flatter and closer.
    const away = smoothStep(-200, 440, down);
    const wide = 0.1 + 0.05 * away;
    const high = 0.17 + 0.2 * away;
    const x = across * wide + 11;
    const y = down * high + 40;
    const thick = cloudAt(tile, x, y);
    // Thinner toward the light, up and to the left, is brighter.
    const lit = thick - cloudAt(tile, x - 3, y - 6);
    const cover = smoothStep(0.36, 0.49, thick);
    const light = Math.max(0, Math.min(1, 0.72 + lit * 4.6 - 0.6 * smoothStep(0.52, 0.72, thick)));
    const blue = smoothStep(-640, 420, down);
    const colour = [92 + 78 * blue, 118 + 66 * blue, 152 + 38 * blue, 255];
    const cloud = [146 + 92 * light, 153 + 76 * light, 164 + 52 * light];
    const share = cover * (0.94 - 0.35 * away);
    for (let part = 0; part < 3; part += 1) {
      colour[part] += (cloud[part] - colour[part]) * share;
    }
    return colour;
  });
  pen.drawImage(soft, -1200, -640, 4000, 1110);
  const mist = pen.createLinearGradient(0, 200, 0, 460);
  mist.addColorStop(0, "rgba(172, 186, 190, 0)");
  mist.addColorStop(1, "rgba(168, 183, 188, 0.92)");
  pen.fillStyle = mist;
  pen.fillRect(-1200, 200, 4000, 270);
  // The headland, lost in its own mist.
  for (let layer = 0; layer < 12; layer += 1) {
    const drop = layer * 5;
    fillShape(pen, [[-1200, 470], [-1200, 150 + drop], [-600, 190 + drop], [-200, 236 + drop], [60, 318 + drop], [150, 356 + drop], [240, 402 + drop], [340, 430 + drop * 0.5], [430, 470]], "rgba(92, 100, 108, 0.085)");
  }
  const streak = pen.createLinearGradient(200, 0, 560, 0);
  streak.addColorStop(0, "rgba(214, 170, 160, 0.55)");
  streak.addColorStop(1, "rgba(214, 170, 160, 0)");
  pen.fillStyle = streak;
  pen.fillRect(200, 441, 360, 4);
  return finishPicture(picture, 0, VEIL_COLOUR);
}

// The pale haze that lies on the far sea, with two small rocks lost in it.
export function paintSeaHaze(scale) {
  const picture = openPicture(-1300, 436, 2900, 500, scale);
  const { pen } = picture;
  const haze = pen.createLinearGradient(0, 438, 0, 496);
  haze.addColorStop(0, "rgba(150, 171, 178, 0)");
  haze.addColorStop(0.2, "rgba(146, 168, 176, 0.9)");
  haze.addColorStop(0.5, "rgba(128, 152, 162, 0.62)");
  haze.addColorStop(1, "rgba(118, 142, 152, 0)");
  pen.fillStyle = haze;
  pen.fillRect(-1300, 438, 4200, 60);
  fillShape(pen, [[482, 489], [488, 481], [496, 477], [504, 482], [510, 486], [516, 489]], "rgba(84, 104, 114, 0.9)");
  fillShape(pen, [[466, 488], [470, 484], [478, 484], [482, 488]], "rgba(92, 112, 122, 0.8)");
  return finishPicture(picture, 0, VEIL_COLOUR);
}

/* ------------------------------------------------------------------ */
/* Rocks and sand                                                       */
/* ------------------------------------------------------------------ */

// An outcrop of layered sandstone inside [left, top, right, bottom], in `beds`
// layers that jut out by different amounts. Each has a worn lit lip and a cracked
// face that falls into a dark joint. `colour` is its lit colour and `light` how
// brightly it is lit.
function paintStack(picture, scale, tile, random, box, beds, colour, light) {
  const [left, top, right, bottom] = box;
  const rock = openPicture(left - 6, top - 6, right + 6, bottom + 2, scale);
  const { canvas, pen } = rock;
  const image = pen.createImageData(canvas.width, canvas.height);
  const shift = random() * 200;
  const jut = [];
  for (let bed = 0; bed < beds + 2; bed += 1) {
    // The lower beds reach farther out than the upper ones.
    const inset = 0.46 * Math.pow(1 - Math.min(1, (bed + 0.5) / beds), 1.2);
    const share = random();
    jut.push([inset * share + random() * 0.07, 1 - inset * (1 - share) - random() * 0.07]);
  }
  const wide = right - left;
  const high = bottom - top;
  for (let row = 0; row < canvas.height; row += 1) {
    const down = rock.top + row / scale;
    for (let column = 0; column < canvas.width; column += 1) {
      const across = rock.left + column / scale;
      const along = (across - left) / wide;
      const slow = noiseAt(tile, across * 1.1 + shift, 20 + shift);
      const rough = noiseAt(tile, across * 3 + shift, down * 4);
      // The beds dip and swell along the rock.
      const deep = ((down - top) / high + ((slow - 0.5) * 0.75 + (rough - 0.5) * 0.9 + (along - 0.5) * 0.3) / beds) * beds;
      if (deep < 0 || deep >= beds + 0.2) {
        continue;
      }
      const bed = Math.floor(deep);
      const within = deep - bed;
      const ends = jut[bed];
      const ragged = (rough - 0.5) * 9;
      const inside = Math.min((along - ends[0]) * wide, (ends[1] - along) * wide) + ragged - 4 * Math.pow(Math.abs(within - 0.4) * 1.6, 3);
      if (inside < 0) {
        continue;
      }
      const seam = noiseAt(tile, across * 1.4 + shift, down * 9 + 70);
      const crack = Math.abs(noiseAt(tile, across * 1.7 + down * 1.1 + shift + 90, down * 2.4 - across * 0.4 + 30) - 0.5);
      // Here and there a joint closes up and two beds run into one.
      const open = smoothStep(0.34, 0.6, noiseAt(tile, across * 1.8 + bed * 31 + shift, bed * 47));
      let tone = 0.74 + open * (0.34 - 0.55 * smoothStep(0, 0.4, within) - 0.24 * smoothStep(0.72, 1, within));
      tone *= 0.4 + 1.15 * seam;
      tone *= 0.55 + 0.45 * smoothStep(0.004, 0.04, crack);
      tone *= (0.72 + 0.28 * smoothStep(0, 8, inside)) * (1.06 - 0.3 * along) * light;
      const spot = (row * canvas.width + column) * 4;
      image.data[spot] = colour[0] * tone;
      image.data[spot + 1] = colour[1] * tone;
      image.data[spot + 2] = colour[2] * tone;
      image.data[spot + 3] = 255;
    }
  }
  pen.putImageData(image, 0, 0);
  picture.pen.drawImage(canvas, rock.left, rock.top, rock.right - rock.left, rock.bottom - rock.top);
}

// One tuft of scrub at [across, down].
function paintTuft(pen, random, across, down, reach, colour, light) {
  for (let blade = 0; blade < 14; blade += 1) {
    const foot = across + (random() - 0.5) * reach * 1.6;
    const lean = (random() - 0.5) * 0.9;
    const tall = reach * (0.3 + random() * random() * 0.9);
    drawLine(pen, [[foot, down + (random() - 0.5) * 2], [foot + lean * tall, down - tall]], 0.7 + reach * 0.05, shade(colour, light * (0.45 + random() * 0.75)));
  }
}

// The colours of scrub: olive, dry and rusty red.
const SCRUB_COLOURS = [[104, 98, 58], [124, 106, 66], [128, 88, 58]];

// Sand below `crest` (how far down it starts at each place across), lit along its
// crest and darker down its slope.
function paintDune(pen, crest, bottom, colours, high) {
  const outline = [];
  for (let across = crest[0][0]; across <= crest[crest.length - 1][0]; across += 10) {
    outline.push([across, stepBetween(crest, across) + Math.sin(across * 0.05) * 0.8]);
  }
  let top = bottom;
  for (const point of outline) {
    top = Math.min(top, point[1]);
  }
  const sand = pen.createLinearGradient(0, top, 0, top + high);
  sand.addColorStop(0, colours[0]);
  sand.addColorStop(1, colours[1]);
  fillShape(pen, outline.concat([[crest[crest.length - 1][0], bottom], [crest[0][0], bottom]]), sand);
}

// A cable hanging smoothly through `points`.
function hangCable(pen, points, wide, colour) {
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

/* ------------------------------------------------------------------ */
/* The far wrecks                                                       */
/* ------------------------------------------------------------------ */

// The twin-towered ruin and the pipes beside it, pale in the haze.
function paintRuin(pen, random) {
  const pale = [148, 162, 170];
  for (let pipe = 0; pipe < 26; pipe += 1) {
    const across = 1070 + Math.pow(random(), 1.3) * 230;
    const top = 404 - random() * 46 * (1 - Math.abs(across - 1150) / 190);
    pen.fillStyle = shade(pale, 1.02 + random() * 0.1);
    pen.fillRect(across, top, 2 + random() * 7, 470 - top);
  }
  fillShape(pen, [[1090, 470], [1092, 366], [1104, 350], [1122, 356], [1180, 352], [1184, 392], [1200, 396], [1202, 470]], shade(pale, 0.97));
  for (const tower of [[1107, 24], [1145, 25]]) {
    const body = pen.createLinearGradient(tower[0], 0, tower[0] + tower[1], 0);
    body.addColorStop(0, shade(pale, 0.86));
    body.addColorStop(0.35, shade([170, 172, 172], 1));
    body.addColorStop(1, shade(pale, 0.84));
    fillShape(pen, [[tower[0], 392], [tower[0], 326], [tower[0] + 5, 316], [tower[0] + tower[1] - 5, 315], [tower[0] + tower[1], 326], [tower[0] + tower[1], 392]], body);
    for (const ring of [334, 350, 366]) {
      pen.fillStyle = shade(pale, 0.8);
      pen.fillRect(tower[0] - 1, ring, tower[1] + 2, 1.6);
    }
  }
  pen.fillStyle = shade(pale, 0.86);
  pen.fillRect(1124, 316, 26, 8);
  for (let rail = 0; rail < 5; rail += 1) {
    drawLine(pen, [[1094 + rail * 22, 350], [1094 + rail * 22, 392]], 1, shade(pale, 0.8));
  }
}

// The funnel ship, blue in the haze: stepped decks, a broken funnel and the faded
// yellow square.
function paintFunnelShip(pen, random) {
  const steel = [96, 110, 118];
  fillShape(pen, [[730, 482], [728, 466], [752, 452], [905, 450], [906, 482]], shade(steel, 0.92));
  fillShape(pen, [[738, 454], [908, 445], [908, 454], [740, 463]], shade(steel, 1.12));
  fillShape(pen, [[774, 452], [776, 426], [800, 420], [892, 414], [892, 448]], shade(steel, 1));
  for (const gap of [[812, 426, 6, 18], [846, 424, 16, 20], [864, 424, 12, 14]]) {
    pen.fillStyle = "#a7b6bb";
    pen.fillRect(gap[0], gap[1], gap[2], gap[3]);
  }
  fillShape(pen, [[826, 422], [832, 388], [838, 382], [878, 382], [892, 420]], shade(steel, 0.96));
  fillShape(pen, [[822, 385], [888, 383], [888, 388], [824, 390]], shade(steel, 0.84));
  fillShape(pen, [[846, 384], [851, 346], [850, 338], [860, 331], [866, 334], [868, 344], [878, 348], [872, 366], [880, 384]], shade(steel, 0.8));
  drawLine(pen, [[856, 340], [858, 382]], 5, shade(steel, 0.92));
  fillShape(pen, [[832, 393], [853, 392], [854, 416], [831, 416]], "rgba(140, 126, 88, 0.7)");
  pen.strokeStyle = "rgba(100, 104, 98, 0.8)";
  pen.lineWidth = 2.4;
  for (const loop of [399.5, 407]) {
    pen.beginPath();
    pen.arc(842, loop, 3.8, -2.4, 1.8);
    pen.stroke();
  }
  pen.globalCompositeOperation = "source-atop";
  for (let bit = 0; bit < 30; bit += 1) {
    pen.fillStyle = shade(steel, 0.72 + random() * 0.5);
    pen.fillRect(746 + random() * 150, 424 + random() * 46, 2 + random() * 9, 1 + random() * 3);
  }
  drawLine(pen, [[862, 470], [866, 410]], 4, "#6a5c56");
  // The mist at its foot and left end.
  const mist = pen.createLinearGradient(720, 0, 900, 0);
  mist.addColorStop(0, "rgba(162, 178, 184, 0.62)");
  mist.addColorStop(1, "rgba(162, 178, 184, 0.1)");
  pen.fillStyle = mist;
  pen.fillRect(700, 320, 200, 170);
  pen.globalCompositeOperation = "source-over";
}

// The long deckhouse in front of it, with its torn tin roofs, tall mast and stays.
function paintDeckhouse(pen, random) {
  fillShape(pen, [[904, 482], [902, 440], [980, 434], [1090, 432], [1094, 482]], "#535f68");
  fillShape(pen, [[921, 436], [922, 408], [986, 402], [1060, 408], [1090, 402], [1092, 436]], "#57636c");
  fillShape(pen, [[924, 432], [925, 411], [966, 407], [964, 430]], "#7a6660");
  fillShape(pen, [[968, 432], [970, 410], [980, 412], [990, 424], [1004, 414], [1000, 434]], "#454d55");
  for (const panel of [[1050, 406, 18], [1072, 404, 18]]) {
    pen.fillStyle = "#745a52";
    pen.fillRect(panel[0], panel[1], panel[2], 28);
  }
  fillShape(pen, [[900, 446], [978, 434], [984, 440], [902, 453]], "#8c8078");
  fillShape(pen, [[978, 435], [1040, 441], [1090, 436], [1096, 447], [1050, 446], [1020, 451], [984, 443]], "#b2b8bd");
  for (let slot = 0; slot < 14; slot += 1) {
    pen.fillStyle = shade([66, 74, 82], 0.7 + random() * 0.8);
    pen.fillRect(908 + slot * 12, 454 + random() * 4, 6 + random() * 4, 24);
  }
  for (const post of [[908, 474, 910, 380], [916, 440, 918, 384], [946, 408, 946, 398], [984, 404, 984, 394], [1040, 410, 1040, 402]]) {
    drawLine(pen, [[post[0], post[1]], [post[2], post[3]]], 3.4, "#4a5057");
  }
  drawLine(pen, [[965, 410], [967, 312]], 4.2, "#55565a");
  fillShape(pen, [[967, 314], [978, 324], [972, 326]], "#55565a");
  const cables = [[[966, 316], [922, 344], [876, 346]], [[966, 330], [926, 358], [878, 354]], [[966, 334], [945, 372], [924, 406]], [[968, 334], [986, 372], [1004, 404]], [[968, 330], [1008, 374], [1060, 396], [1112, 394]], [[968, 340], [1010, 384], [1058, 402]]];
  for (const cable of cables) {
    hangCable(pen, cable, 1, "rgba(70, 72, 76, 0.85)");
  }
}

// The wrecks and the ruin on their low green dunes, far across the creek, and the
// sandstone hills behind the shore on the right.
export function paintFarWrecks(random, scale, tile) {
  const picture = openPicture(530, 230, 2800, 540, scale);
  const { pen } = picture;
  pen.lineCap = "round";
  pen.lineJoin = "round";
  for (const hill of [[[[1420, 452], [1530, 424], [1590, 398], [1650, 404], [1740, 372], [1900, 380], [2060, 340], [2250, 356], [2500, 318], [2800, 330]], [176, 166, 158]], [[[1500, 466], [1620, 436], [1760, 428], [1900, 404], [2100, 412], [2320, 380], [2800, 392]], [164, 142, 124]]]) {
    paintDune(pen, hill[0], 540, [shade(hill[1], 1.02), shade(hill[1], 0.82)], 110);
  }
  paintRuin(pen, random);
  paintFunnelShip(pen, random);
  paintDeckhouse(pen, random);
  const land = [[530, 504], [600, 492], [680, 480], [730, 470], [800, 473], [900, 470], [980, 476], [1100, 470], [1300, 474], [1500, 466], [1800, 452], [2800, 440]];
  paintDune(pen, land, 540, ["#a08a72", "#83705a"], 60);
  for (let tuft = 0; tuft < 520; tuft += 1) {
    const across = 640 + Math.pow(random(), 1.4) * 2100;
    const down = stepBetween(land, across) + 1 + random() * random() * 44;
    paintTuft(pen, random, across, down, 3 + random() * 5, [118, 122, 84], 0.9 + random() * 0.3);
  }
  fillShape(pen, [[868, 484], [888, 480], [892, 494], [872, 498]], "#3c3a38");
  paintStack(picture, scale, tile, random, [894, 470, 954, 482], 2, [176, 146, 118], 0.95);
  paintStack(picture, scale, tile, random, [742, 464, 800, 480], 2, [168, 146, 126], 0.95);
  retouch(picture, scale, 230, (across, down, colour) => {
    const grain = 0.86 + 0.28 * noiseAt(tile, across * 1.7, down * 2.6);
    colour[0] *= grain;
    colour[1] *= grain;
    colour[2] *= grain;
  });
  return finishPicture(picture, 0, VEIL_COLOUR);
}

/* ------------------------------------------------------------------ */
/* The beached ship                                                     */
/* ------------------------------------------------------------------ */

// The ship's lines, by place across: the top of its rail, the top and foot of the
// heavy strake below that, and its foot in the sand.
const RAIL_TOP = [[1172, 366], [1193, 354], [1276, 344], [1373, 337], [1460, 332], [1538, 329]];
const STRAKE_TOP = [[1057, 434], [1101, 417], [1154, 398], [1237, 388], [1324, 382], [1421, 379], [1530, 382]];
const HULL_FOOT = [[1057, 445], [1092, 500], [1169, 520], [1324, 532], [1470, 534]];

// The ship's plates between the strake and the sand: lilac-blue paint, speckled and
// flaking, with rust running down it.
function paintPlates(picture, scale, tile) {
  const plates = openPicture(1050, 376, 1520, 540, scale);
  const { canvas, pen } = plates;
  const image = pen.createImageData(canvas.width, canvas.height);
  const topOn = lineOf(plates, scale, (across) => { return stepBetween(STRAKE_TOP, across) + 8; });
  const footOn = lineOf(plates, scale, (across) => { return stepBetween(HULL_FOOT, across); });
  // Where rust has broken through, [across, down, reach across, reach down], and
  // how far it runs down from there.
  const wounds = [[1262, 436, 30, 9, 30], [1256, 457, 9, 9, 62], [1188, 479, 15, 9, 22], [1282, 430, 20, 8, 18], [1404, 436, 26, 14, 26], [1140, 480, 12, 8, 14], [1350, 500, 24, 12, 10]];
  for (let row = 0; row < canvas.height; row += 1) {
    const down = 376 + row / scale;
    for (let column = 0; column < canvas.width; column += 1) {
      const across = 1050 + column / scale;
      // The stem leans forward.
      const front = 1504 - (down - 384) * 0.4;
      const top = topOn(across);
      if (down < top || down > footOn(across) || across > front) {
        continue;
      }
      const broad = noiseAt(tile, across * 0.5, down * 0.5 + 30);
      const fine = noiseAt(tile, across * 5.1 + 40, down * 4.1);
      const streak = noiseAt(tile, across * 1.9 + 90, down * 0.12 + 60);
      const speck = noiseAt(tile, across * 2.2 + 7, down * 2.2 + 150);
      let rust = 0.95 * smoothStep(0.52, 0.82, streak) * smoothStep(66, 0, down - top) + 0.34 * smoothStep(0.58, 0.8, broad) + 0.4 * smoothStep(30, 0, footOn(across) - down) * smoothStep(0.3, 0.7, streak);
      for (const wound of wounds) {
        const side = (across - wound[0] + (broad - 0.5) * 40 + (speck - 0.5) * 16) / wound[2];
        const below = down - wound[1] + (speck - 0.5) * 14;
        rust += 1.5 * Math.exp(-side * side - Math.pow(below / wound[3], 2)) * (0.5 + fine);
        if (below > 0 && below < wound[4]) {
          rust += 1.1 * Math.exp(-side * side * 5) * (1 - below / wound[4]) * (0.4 + streak);
        }
      }
      rust = Math.min(1, rust * (0.55 + 0.9 * fine));
      const light = (0.62 + 0.26 * fine + 0.42 * noiseAt(tile, across * 5.3 + down * 3.1, down * 7.7 - across * 2.9)) * (0.72 + 0.28 * smoothStep(1060, 1150, across)) * (1 - 0.38 * smoothStep(1400, 1500, across)) * (0.62 + 0.38 * smoothStep(0, 14, down - top));
      let red = 106;
      let green = 112;
      let blue = 130;
      // Undercoat and pale flakes.
      const flake = smoothStep(0.7, 0.8, speck);
      red += (176 - red) * flake * 0.7;
      green += (150 - green) * flake * 0.7;
      blue += (128 - blue) * flake * 0.7;
      const warm = smoothStep(0.36, 0.62, broad) * 0.28;
      red += (132 - red) * warm;
      green += (102 - green) * warm;
      blue += (100 - blue) * warm;
      red += (112 - 44 * smoothStep(0.6, 1, rust) - red) * rust;
      green += (56 - 22 * smoothStep(0.6, 1, rust) - green) * rust;
      blue += (42 - 16 * smoothStep(0.6, 1, rust) - blue) * rust;
      const spot = (row * canvas.width + column) * 4;
      image.data[spot] = red * light;
      image.data[spot + 1] = green * light;
      image.data[spot + 2] = blue * light;
      image.data[spot + 3] = 255;
    }
  }
  pen.putImageData(image, 0, 0);
  picture.pen.drawImage(canvas, plates.left, plates.top, plates.right - plates.left, plates.bottom - plates.top);
}

// The points along one of the ship's lines between two places across, moved down.
function alongLine(line, from, to, drop) {
  const points = [];
  for (let step = 0; step <= 16; step += 1) {
    const across = from + ((to - from) * step) / 16;
    points.push([across, stepBetween(line, across) + drop]);
  }
  return points;
}

// Everything that is bolted to the plates or stands on deck.
function paintShipWorks(pen, random) {
  // Rusted upper works: the broad band of the bulwark with its slot.
  const band = pen.createLinearGradient(0, 330, 0, 392);
  band.addColorStop(0, "#4c3630");
  band.addColorStop(0.2, "#3a2825");
  band.addColorStop(1, "#241918");
  fillShape(pen, alongLine(RAIL_TOP, 1172, 1538, 0).concat([[1530, 384]], alongLine(STRAKE_TOP, 1526, 1170, 2)), band);
  for (let stain = 0; stain < 260; stain += 1) {
    const across = 1185 + random() * 335;
    const top = stepBetween(RAIL_TOP, across) + 5 + random() * 30;
    drawLine(pen, [[across, top], [across + (random() - 0.5) * 2, top + 3 + random() * 12]], 0.7 + random() * 2, shade([104, 60, 44], 0.3 + random() * 0.6));
  }
  for (const seam of [1210, 1290, 1384, 1450]) {
    drawLine(pen, [[seam, stepBetween(RAIL_TOP, seam) + 2], [seam - 2, stepBetween(STRAKE_TOP, seam)]], 1.4, "#1c1312");
  }
  fillShape(pen, [[1300, 368], [1310, 358], [1379, 354], [1381, 364]], "#170f0f");
  fillShape(pen, [[1322, 365], [1326, 358], [1378, 356], [1379, 363]], "#a9b6bc");
  drawLine(pen, alongLine(RAIL_TOP, 1172, 1538, 1), 4, "#7a574a");
  drawLine(pen, alongLine(RAIL_TOP, 1172, 1538, 4), 2, "#2a1c1a");
  // The heavy strake.
  drawLine(pen, alongLine(STRAKE_TOP, 1057, 1530, 5), 12, "#33221f");
  drawLine(pen, alongLine(STRAKE_TOP, 1057, 1530, 0), 2.6, "#7d5546");
  drawLine(pen, alongLine(STRAKE_TOP, 1057, 1530, 10), 2, "#170f0e");
  // The stem: a dark face, with a rough edge catching the light.
  fillShape(pen, [[1506, 386], [1538, 329], [1537, 366], [1530, 392], [1531, 412], [1526, 428], [1512, 444], [1490, 466], [1474, 500], [1462, 534], [1448, 534]], "#1c1414");
  drawLine(pen, [[1538, 330], [1506, 386], [1452, 534]], 7, "#3a2924");
  drawLine(pen, [[1535, 330], [1503, 386], [1449, 534]], 2, "#80594a");
  drawLine(pen, [[1538, 330], [1536, 366], [1530, 392], [1531, 412], [1526, 428]], 2.6, "#5d4238");
  for (const seam of [[1284, 392, 1286, 526], [1366, 390, 1368, 470], [1200, 402, 1202, 516]]) {
    drawLine(pen, [[seam[0], seam[1]], [seam[2], seam[3]]], 1, "rgba(48, 38, 42, 0.7)");
  }
  // The porthole, the hawse hole and its chain with the shadow it throws.
  pen.fillStyle = "#3d3133";
  pen.beginPath();
  pen.ellipse(1170, 452, 6.4, 10, 0, 0, Math.PI * 2);
  pen.fill();
  pen.fillStyle = "#171214";
  pen.beginPath();
  pen.ellipse(1171, 452, 3.6, 7, 0, 0, Math.PI * 2);
  pen.fill();
  drawLine(pen, [[1171, 462], [1172, 494]], 2.4, "rgba(40, 28, 28, 0.7)");
  pen.fillStyle = "#241a1b";
  pen.beginPath();
  pen.ellipse(1413, 434, 20, 18, 0, 0, Math.PI * 2);
  pen.fill();
  pen.strokeStyle = "#4b3a38";
  pen.lineWidth = 3;
  pen.stroke();
  drawLine(pen, [[1422, 446], [1440, 470], [1442, 500], [1432, 528]], 13, "rgba(24, 17, 18, 0.72)");
  const chain = [[1414, 430], [1417, 444], [1413, 458], [1408, 472], [1403, 486], [1398, 498], [1389, 509], [1378, 518]];
  for (let link = 0; link < chain.length; link += 1) {
    const place = chain[link];
    let turn = 0.35;
    let slim = 4;
    if (link % 2 === 1) {
      turn = 0.1;
      slim = 7;
    }
    pen.strokeStyle = "#4a2c1e";
    pen.lineWidth = 5;
    pen.beginPath();
    pen.ellipse(place[0], place[1], slim, 10, turn, 0, Math.PI * 2);
    pen.stroke();
    pen.strokeStyle = "#a3623a";
    pen.lineWidth = 2;
    pen.beginPath();
    pen.ellipse(place[0] - 1, place[1] - 1, slim, 10, turn, 2.2, 5.2);
    pen.stroke();
  }
  drawLine(pen, [[1342, 524], [1366, 502]], 19, "#4d3120");
  drawLine(pen, [[1340, 520], [1362, 499]], 8, "#a06c42");
  pen.fillStyle = "#231712";
  pen.beginPath();
  pen.ellipse(1340, 524, 6, 10, -0.8, 0, Math.PI * 2);
  pen.fill();
  // The struts at the stern.
  drawLine(pen, [[1106, 416], [1092, 500]], 6, "#33211d");
  drawLine(pen, [[1112, 414], [1110, 498]], 3.4, "#241817");
  // The davits and the wrecked cabin, an open box of orange plate on its side.
  for (const post of [[1072, 356, 1067, 428, 6], [1104, 352, 1093, 420, 7], [1084, 344, 1104, 372, 5], [1078, 366, 1090, 392, 2]]) {
    drawLine(pen, [[post[0], post[1]], [post[2], post[3]]], post[4], "#2b2224");
  }
  pen.fillStyle = "#77706c";
  pen.fillRect(1066, 352, 11, 4);
  pen.fillRect(1078, 338, 12, 5);
  fillShape(pen, [[1166, 324], [1172, 312], [1174, 326], [1182, 338], [1186, 340], [1188, 354], [1176, 374], [1160, 392], [1146, 394], [1150, 370]], "#251a1b");
  drawLine(pen, [[1112, 345], [1150, 328]], 5, "#2d2222");
  const plate = pen.createLinearGradient(1132, 330, 1168, 370);
  plate.addColorStop(0, "#8a5a3c");
  plate.addColorStop(0.5, "#74452e");
  plate.addColorStop(1, "#4a2c22");
  fillShape(pen, [[1134, 336], [1162, 319], [1167, 367], [1133, 369]], plate);
  fillShape(pen, [[1106, 388], [1114, 376], [1168, 367], [1175, 373], [1148, 394], [1108, 392]], "#573828");
  drawLine(pen, [[1108, 388], [1150, 377], [1172, 369]], 2, "#a87850");
  for (let stain = 0; stain < 40; stain += 1) {
    drawLine(pen, [[1136 + random() * 28, 332 + random() * 20], [1137 + random() * 28, 344 + random() * 22]], 1 + random(), "rgba(60, 32, 24, 0.5)");
  }
  // The mast, the bow post, and the cables that hang between them.
  drawLine(pen, [[1346, 340], [1356, 250]], 6, "#3b302e");
  drawLine(pen, [[1344, 340], [1354, 250]], 2, "#7c6457");
  fillShape(pen, [[1354, 246], [1360, 252], [1362, 270], [1364, 288], [1356, 292], [1354, 272]], "#2f2627");
  drawLine(pen, [[1516, 330], [1524, 291]], 5, "#4a3630");
  for (const cable of [[[1352, 272], [1312, 302], [1258, 320], [1208, 326], [1169, 326]], [[1352, 274], [1316, 308], [1262, 328], [1210, 333], [1170, 329]], [[1357, 248], [1376, 288], [1400, 316], [1428, 332]], [[1479, 332], [1500, 320], [1521, 302]], [[1066, 354], [1040, 354], [1000, 340]]]) {
    hangCable(pen, cable, 1.6, "#3d3536");
  }
}

// The ship lying in the dunes, with the rocks at the point on the left.
export function paintBeachedShip(random, scale, tile) {
  const picture = openPicture(500, 230, 2800, 620, scale);
  const { pen } = picture;
  pen.lineCap = "round";
  pen.lineJoin = "round";
  // The dunes behind.
  const back = [[560, 540], [640, 512], [740, 496], [860, 492], [960, 478], [1036, 440], [1056, 436], [1100, 470], [1540, 470], [1600, 462], [1700, 470], [1900, 440], [2200, 452], [2800, 420]];
  paintDune(pen, back, 620, ["#8a6a4e", "#664a35"], 90);
  paintStack(picture, scale, tile, random, [1486, 446, 1610, 484], 3, [176, 130, 96], 0.9);
  paintStack(picture, scale, tile, random, [1700, 452, 2060, 500], 5, [176, 126, 92], 0.86);
  paintStack(picture, scale, tile, random, [2200, 436, 2700, 496], 6, [170, 122, 90], 0.8);
  // Shadow under the bow.
  for (let layer = 0; layer < 8; layer += 1) {
    const grow = layer * 6;
    fillShape(pen, [[1440, 540], [1476 - grow * 0.2, 490 - grow * 0.3], [1530, 452 - grow * 0.2], [1580 + grow, 484 - grow * 0.4], [1604 + grow * 1.6, 520], [1560, 540]], "rgba(34, 22, 18, 0.24)");
  }
  paintPlates(picture, scale, tile);
  paintShipWorks(pen, random);
  // Sand drifted against it, and two more dunes in front.
  paintDune(pen, [[960, 500], [1020, 462], [1050, 440], [1064, 446], [1084, 476], [1096, 496], [1169, 509], [1227, 518], [1324, 524], [1400, 527], [1462, 530], [1540, 520], [1620, 512], [2000, 506], [2800, 488]], 620, ["#96704f", "#664733"], 110);
  paintDune(pen, [[620, 552], [700, 540], [800, 524], [900, 508], [1000, 506], [1090, 522], [1160, 526], [1250, 534], [1380, 542], [1500, 536], [1700, 540], [2000, 526], [2800, 520]], 620, ["#8d6547", "#5e4230"], 70);
  // The point: broken sandstone running out into the creek.
  const ledges = [
    [664, 460, 728, 486, 2, 0.86], [724, 470, 768, 494, 2, 0.7], [572, 478, 706, 520, 4, 0.92], [528, 508, 636, 530, 2, 0.7], [676, 496, 744, 524, 3, 0.84], [712, 504, 804, 540, 3, 0.88], [600, 528, 668, 546, 2, 0.55], [640, 540, 716, 560, 2, 0.6],
  ];
  for (const ledge of ledges) {
    paintStack(picture, scale, tile, random, ledge.slice(0, 4), ledge[4], [178, 130, 100], ledge[5]);
  }
  for (let tuft = 0; tuft < 900; tuft += 1) {
    const across = 660 + Math.pow(random(), 1.2) * 2100;
    const down = 500 + random() * 70;
    // It grows in patches, and along the ship's foot.
    let patch = noiseAt(tile, across * 0.32, down * 0.9 + 80);
    if (across > 1090 && across < 1460 && Math.abs(down - stepBetween(HULL_FOOT, across)) < 6) {
      patch += 0.2;
    }
    if (patch > 0.56) {
      const kind = Math.min(2, Math.floor(random() * 2.5));
      // Low growth spreads round its foot.
      pen.fillStyle = "rgba(104, 98, 52, 0.12)";
      pen.beginPath();
      pen.ellipse(across, down, 14 + random() * 26, 2 + random() * 4, 0, 0, Math.PI * 2);
      pen.fill();
      paintTuft(pen, random, across, down, 4 + random() * 6, SCRUB_COLOURS[kind], 0.75 + random() * 0.4);
    }
  }
  for (const bush of [[1440, 528, 22], [1400, 532, 18], [1360, 536, 16], [1276, 526, 15], [1184, 520, 16], [1120, 508, 14], [712, 492, 14]]) {
    for (let clump = 0; clump < 5; clump += 1) {
      paintTuft(pen, random, bush[0] + (random() - 0.5) * bush[2] * 1.6, bush[1], bush[2] * (0.5 + random() * 0.4), [92, 92, 54], 0.85);
    }
  }
  retouch(picture, scale, 430, (across, down, colour) => {
    const grain = 0.8 + 0.24 * noiseAt(tile, across * 2.4, down * 4.2) + 0.2 * noiseAt(tile, across * 0.4 + 60, down * 1.1);
    colour[0] *= grain;
    colour[1] *= grain;
    colour[2] *= grain;
  });
  return finishPicture(picture, 0, VEIL_COLOUR);
}

/* ------------------------------------------------------------------ */
/* The slab wall                                                        */
/* ------------------------------------------------------------------ */

// A lamp post at the roadside, its arm reaching left.
function paintLamp(pen, foot, top, wide, arm) {
  drawLine(pen, [foot, top], wide, "#2a2b31");
  drawLine(pen, [top, [top[0] - arm * 0.3, top[1] - 5], [top[0] - arm, top[1] - 4]], wide * 0.7, "#33343a");
  drawLine(pen, [[top[0] - arm, top[1] - 3], [top[0] - arm * 0.66, top[1] - 2]], wide * 1.4, "#26272c");
}

// The left bank, all in shade: tall concrete slabs leaning back below a road, with
// layered rock beside them and a slope of sand down to the water.
export function paintWall(random, scale, tile) {
  const picture = openPicture(-1200, 190, 350, 660, scale);
  const { pen } = picture;
  pen.lineCap = "round";
  pen.lineJoin = "round";
  // What stands on the road.
  for (const block of [[-1200, 268, -860, 392], [-62, 288, 34, 384]]) {
    fillShape(pen, [[block[0], block[3]], [block[0], block[1]], [block[2] + 8, block[1] + 2], [block[2] + 8, block[1] + 9], [block[2], block[1] + 10], [block[2], block[3]]], "#1b1c21");
  }
  fillShape(pen, [[34, 322], [96, 314], [96, 380], [86, 380], [84, 332], [36, 334]], "#24252a");
  for (const rail of [[-420, 340, 94], [-420, 352, 94], [-860, 344, -560], [-860, 356, -560]]) {
    drawLine(pen, [[rail[0], rail[1]], [rail[2], rail[1] - 6]], 1.6, "#5b504c");
  }
  for (let post = 0; post < 34; post += 1) {
    const across = -856 + post * 28;
    drawLine(pen, [[across, 334], [across, 384]], 1.6, "#3b3737");
  }
  paintLamp(pen, [63, 378], [70, 225], 6, 50);
  paintLamp(pen, [108, 384], [117, 287], 4, 10);
  paintLamp(pen, [-300, 384], [-292, 210], 6, 52);
  paintLamp(pen, [-700, 384], [-692, 204], 6, 52);
  // The road's edge, then the slabs, each its own shade with a dark joint.
  fillShape(pen, [[-1200, 384], [60, 374], [204, 390], [210, 400], [-1200, 402]], "#38332f");
  drawLine(pen, [[-1200, 383], [60, 373], [204, 389]], 2.4, "#5a5048");
  let slab = -1180;
  while (slab < 176) {
    const wide = 26 + random() * 12;
    const tone = 0.5 + random() * 0.3;
    const lean = 52 + random() * 6;
    const face = pen.createLinearGradient(0, 390, 0, 560);
    face.addColorStop(0, shade([74, 66, 62], tone));
    face.addColorStop(1, shade([44, 37, 34], tone));
    fillShape(pen, [[slab, 392 + random() * 5], [slab + wide, 392 + random() * 5], [slab + wide + lean, 566], [slab + lean, 566]], face);
    drawLine(pen, [[slab, 394], [slab + lean, 566]], 3, "#151213");
    drawLine(pen, [[slab + 4, 396], [slab + lean + 4, 566]], 1.2, shade([104, 94, 86], tone));
    slab += wide;
  }
  // The last slab stands proud and shows its edge.
  fillShape(pen, [[176, 396], [204, 388], [268, 536], [256, 548], [232, 548]], "#2d2828");
  fillShape(pen, [[196, 392], [206, 388], [270, 536], [258, 546]], "#4a423e");
  // Layered rock in front of the wall.
  for (const stack of [[-90, 380, 66, 562, 11, 0.42], [-1300, 396, -760, 570, 11, 0.4], [-40, 516, 84, 564, 3, 0.44]]) {
    paintStack(picture, scale, tile, random, stack.slice(0, 4), stack[4], [150, 106, 80], stack[5]);
  }
  // The slope.
  const slope = [[-1200, 520], [-600, 532], [-300, 526], [0, 536], [110, 528], [200, 520], [262, 526], [300, 540], [349, 556]];
  paintDune(pen, slope, 660, ["#5a4637", "#2a201a"], 80);
  for (let tuft = 0; tuft < 260; tuft += 1) {
    const across = -1200 + Math.pow(random(), 0.6) * 1530;
    paintTuft(pen, random, across, stepBetween(slope, across) + random() * 34, 6 + random() * 9, SCRUB_COLOURS[Math.floor(random() * 2)], 0.35 + 0.35 * smoothStep(60, 300, across));
  }
  for (const bush of [[232, 520], [280, 536], [206, 402]]) {
    for (let clump = 0; clump < 6; clump += 1) {
      paintTuft(pen, random, bush[0] + (random() - 0.5) * 30, bush[1], 14 + random() * 8, [74, 80, 58], 0.6);
    }
  }
  retouch(picture, scale, 384, (across, down, colour) => {
    const grain = 0.74 + 0.3 * noiseAt(tile, across * 2.6, down * 0.8) + 0.24 * noiseAt(tile, across * 0.5, down * 0.3 + 90);
    colour[0] *= grain;
    colour[1] *= grain;
    colour[2] *= grain;
  });
  return finishPicture(picture, 0, VEIL_COLOUR);
}

/* ------------------------------------------------------------------ */
/* Ground and plants                                                    */
/* ------------------------------------------------------------------ */

// Sand from above, tiling: soft ripples and grain, for tinting.
export function paintSand(tile, size) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  const image = pen.createImageData(size, size);
  const share = 256 / size;
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const broad = noiseAt(tile, column * share, row * share);
      const ripple = noiseAt(tile, column * share * 2 + 60, row * share * 6);
      const grain = noiseAt(tile, column * share * 8 + 9, row * share * 8);
      const tone = 0.5 + 0.42 * broad + 0.06 * ripple + 0.26 * grain;
      const spot = (row * size + column) * 4;
      image.data[spot] = 188 * tone;
      image.data[spot + 1] = 142 * tone;
      image.data[spot + 2] = 104 * tone;
      image.data[spot + 3] = 255;
    }
  }
  pen.putImageData(image, 0, 0);
  return canvas;
}

// Cracked sandstone, tiling: thin beds along it and dark joints across.
export function paintSandstone(tile, size) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  const image = pen.createImageData(size, size);
  const share = 256 / size;
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const broad = noiseAt(tile, column * share + 80, row * share);
      const bed = noiseAt(tile, column * share * 2 + broad * 40, row * share * 5 + broad * 30);
      const grain = noiseAt(tile, column * share * 6, row * share * 6 + 40);
      const joint = Math.abs(noiseAt(tile, column * share + 20, row * share * 2 + 120) - 0.5);
      let tone = 0.84 + 0.75 * (bed - 0.5) + 0.4 * (broad - 0.5) + 0.8 * (grain - 0.5);
      tone *= 0.6 + 0.4 * smoothStep(0.002, 0.02, joint);
      const spot = (row * size + column) * 4;
      image.data[spot] = 160 * tone;
      image.data[spot + 1] = 130 * tone;
      image.data[spot + 2] = 110 * tone;
      image.data[spot + 3] = 255;
    }
  }
  pen.putImageData(image, 0, 0);
  return canvas;
}

// Three plants side by side on a clear ground: olive scrub, dry grass and rusty
// scrub.
export const PLANT_KINDS = 3;
export function paintPlants(random, size) {
  const canvas = document.createElement("canvas");
  canvas.width = size * PLANT_KINDS;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  pen.setTransform(size / 100, 0, 0, size / 100, 0, 0);
  pen.lineCap = "round";
  for (let sprig = 0; sprig < 46; sprig += 1) {
    const across = 50 + (random() - 0.5) * 40;
    const lean = (across - 50) * (0.7 + random() * 0.6);
    const top = 14 + random() * 52;
    drawLine(pen, [[across, 100], [across + lean * 0.5, (100 + top) / 2], [across + lean, top]], 2, shade([84, 84, 44], 0.6 + random() * 0.5));
    for (let leaf = 0; leaf < 7; leaf += 1) {
      const share = 0.35 + random() * 0.65;
      const middle = [across + lean * share, 100 - (100 - top) * share];
      drawLine(pen, [middle, [middle[0] + (random() - 0.5) * 15, middle[1] - 3 - random() * 8]], 2.6, shade([94, 94, 58], 0.5 + random() * 0.7));
    }
  }
  for (let blade = 0; blade < 60; blade += 1) {
    const across = 150 + (random() - 0.5) * 60;
    drawLine(pen, [[across, 100], [across + (random() - 0.5) * 10, 62], [across + (random() - 0.5) * 34, 16 + random() * 54]], 1.5, shade([170, 142, 88], 0.5 + random() * 0.6));
  }
  for (let sprig = 0; sprig < 40; sprig += 1) {
    const across = 250 + (random() - 0.5) * 44;
    const top = 30 + random() * 50;
    drawLine(pen, [[across, 100], [across + (random() - 0.5) * 34, top]], 2, shade([112, 80, 54], 0.5 + random() * 0.6));
    for (let leaf = 0; leaf < 4; leaf += 1) {
      const down = top + random() * (92 - top);
      drawLine(pen, [[across, down], [across + (random() - 0.5) * 20, down - 6]], 2, shade([132, 86, 56], 0.5 + random() * 0.6));
    }
  }
  // Under the edges, so that they do not blend into black.
  pen.globalCompositeOperation = "destination-over";
  pen.fillStyle = "rgba(96, 86, 54, 0.1)";
  pen.fillRect(0, 0, 100 * PLANT_KINDS, 100);
  return canvas;
}

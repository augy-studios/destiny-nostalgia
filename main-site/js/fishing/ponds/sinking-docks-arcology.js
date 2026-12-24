// Fishing: the Arcology over the Sinking Docks (see ponds/sinking-docks.js): a vast
// glass dome grown over with moss and lit from inside along its foot, the works it
// stands on, what has grown out through the glass, and the mist down to the sea.
//
// Everything is in the places of the drawing described in sinking-docks-parts.js.

import { blend, inkOf } from "../scene-cave.js";
import { drawLine, fillShape, finishPicture, openPicture, paintSoftly } from "../scene-paintings.js";
import { noiseAt, stepBetween } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";
import { cutTo, drawBroken, layDirt } from "./sinking-docks-steel.js";

// The colour of the haze between the rigs, under the edges of every picture.
export const VEIL_COLOUR = "92, 146, 134";

// The dome's top edge, the lit edge at its foot, and the lower edge of the dark
// works under it, from far left to where it runs out behind the rigs.
const DOME_TOP = [[-2300, -330], [-900, -330], [-300, -230], [0, -140], [300, -45], [437, 0], [600, 24], [800, 73], [1000, 143], [1093, 180], [1150, 214], [1190, 262], [1200, 330]];
const DOME_FOOT = [[-2300, 23], [-900, 96], [-300, 132], [0, 167], [267, 193], [533, 228], [800, 268], [1000, 300], [1133, 327], [1200, 338]];
const WORKS_FOOT = [[-2300, 169], [-900, 236], [0, 276], [380, 312], [700, 345], [1000, 384], [1200, 404]];

// How far up the glass is lit along the dome, and how brightly (0 to 1).
const LIT_REACH = [[-2300, 40], [-1500, 66], [-1240, 30], [-980, 58], [-700, 44], [-520, 70], [-330, 38], [-180, 66], [0, 58], [60, 46], [140, 64], [210, 44], [255, 30], [296, 10], [400, 12], [428, 66], [480, 94], [560, 88], [640, 68], [700, 46], [756, 38], [780, 12], [880, 5], [905, 22], [950, 36], [990, 34], [1050, 20], [1075, 3], [1190, 0]];
const LIT_STRENGTH = [[-2300, 0.5], [-600, 0.6], [0, 0.72], [200, 0.62], [290, 0.3], [415, 0.55], [450, 0.96], [560, 1], [700, 0.84], [800, 0.4], [900, 0.6], [960, 0.72], [1060, 0.5], [1190, 0.2]];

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

/* ------------------------------------------------------------------ */
/* The mist and the dome                                                */
/* ------------------------------------------------------------------ */

// The mist under the dome, and the dark works that stand in it, as paintSoftly()
// takes them.
function makeMist(tile) {
  // The plain mist of the line being painted, worked out once for each.
  let mistLine = 0;
  let mistPlain = mistColour(mistLine);
  return function mistAt(across, down) {
    if (down !== mistLine) {
      mistLine = down;
      mistPlain = mistColour(down);
    }
    let colour = mistPlain;
    let cover = smoothStep(330, 520, down);
    if (across < 1220) {
      const foot = stepBetween(DOME_FOOT, across);
      const share = (down - foot) / (stepBetween(WORKS_FOOT, across) - foot);
      const dark = (1 - smoothStep(0.7, 1.9, share)) * (0.8 + 0.2 * smoothStep(-0.1, 0.3, share));
      // It is paler toward the right, where more haze lies in front of it.
      colour = blend(colour, blend([46, 84, 81], [66, 112, 104], smoothStep(-200, 620, across)), dark);
      cover = Math.max(cover, smoothStep(-0.2, 0, share) * smoothStep(1220, 1170, across));
    }
    // Slow curtains of thicker and thinner mist, and a finer drift in them.
    const curtain = (noiseAt(tile, across * 0.1 + 20, down * 0.13 + 20) - 0.5) * 24 + (noiseAt(tile, across * 0.34 + down * 0.2, down * 0.5 + 90) - 0.5) * 7;
    return [colour[0] + curtain, colour[1] + curtain * 1.1, colour[2] + curtain, cover * 255 * (1 - smoothStep(860, 895, down))];
  };
}

// The colour of the dome at a place. Moss runs along it in long torn streaks, with
// the light of its lowest panes shining up under them.
function domeAt(tile, across, down) {
  const foot = stepBetween(DOME_FOOT, across);
  const top = stepBetween(DOME_TOP, across);
  if (across > 1215 || down > foot + 16 || down < top - 16) {
    return [80, 134, 122, 255];
  }
  const rise = Math.min(1, Math.max(0, (foot - down) / (foot - top)));
  const right = Math.max(0, across);
  const flat = down - across * 0.2 - right * right * 0.00012;
  const bend = noiseAt(tile, across * 0.12 + 200, down * 0.2) * 26;
  const broad = noiseAt(tile, across * 0.11 + 40, flat * 0.55 + 40);
  const streak = noiseAt(tile, across * 0.3 + 90, flat * 2.3 + bend);
  const fine = noiseAt(tile, across * 0.85 + 10, flat * 5.2 + bend * 2);
  const tuft = noiseAt(tile, across * 2.3, down * 2.6 + 60);
  const sun = smoothStep(250, 620, across) * smoothStep(0.22, 0.55, rise) * (1 - smoothStep(0.86, 1, rise)) * (1 - 0.6 * smoothStep(900, 1120, across));
  const lit = 0.36 + 0.55 * (broad - 0.5) + 0.62 * (streak - 0.5) + 0.9 * (fine - 0.5) + 0.5 * (tuft - 0.5) + 0.3 * sun;
  let colour = blend([34, 82, 76], [96, 156, 126], Math.min(1.25, Math.max(0, lit)));
  // Drier growth where the sun lies on it, in torn patches.
  const dry = smoothStep(0.44, 0.78, streak * 0.55 + broad * 0.45) * smoothStep(0.36, 0.72, fine * 0.7 + tuft * 0.3);
  colour = blend(colour, [140, 178, 124], dry * (0.1 + 0.4 * sun));
  // Bare glass shows through as dark teal gaps.
  const bare = smoothStep(0.6, 0.76, noiseAt(tile, across * 0.5 + 170, flat * 2.4)) * (1 - 0.5 * sun);
  colour = blend(colour, [36, 92, 88], 0.5 * bare);
  // Low down it hangs in shade over the lit panes, then their light takes over.
  colour = blend(colour, [46, 98, 90], 0.72 * smoothStep(0.52, 0.16, rise));
  const reach = stepBetween(LIT_REACH, across) + (tuft - 0.5) * 22;
  const glow = smoothStep(reach * 1.5 + 6, reach * 0.4, foot - down) * stepBetween(LIT_STRENGTH, across);
  colour = blend(colour, blend([84, 164, 152], [160, 236, 220], smoothStep(0.55, 1, stepBetween(LIT_STRENGTH, across))), 0.85 * glow);
  // The rim against the sky is pale with haze, and so is the far end.
  const pale = 1 - (1 - smoothStep(0.76, 1, rise) * 0.55) * (1 - 0.5 * smoothStep(820, 1200, across));
  colour = blend(colour, blend([84, 144, 134], [116, 182, 166], rise), pale);
  return [colour[0], colour[1], colour[2], 255];
}

// The panes at the foot of the dome, lit from inside. Each juts out like a low
// pyramid, so its halves catch the light differently; the highest ones stand alone.
function paintGlass(pen, random) {
  let across = -1890;
  let step = random();
  while (across < 1186) {
    const size = 25 - 13 * smoothStep(480, 1080, across);
    const foot = stepBetween(DOME_FOOT, across);
    const slope = (stepBetween(DOME_FOOT, across + size) - foot) / size;
    const strength = stepBetween(LIT_STRENGTH, across);
    step = Math.min(1, Math.max(0, step + (random() - 0.5) * 0.9));
    const rows = (stepBetween(LIT_REACH, across) * (0.62 + 0.62 * step)) / (size * 0.84);
    for (let row = 0; row < rows; row += 1) {
      const bottom = foot - row * size * 0.84;
      const top = bottom - size * 0.84;
      const share = row / rows;
      const shift = (row % 2) * size * 0.5;
      for (let half = 0; half < 2; half += 1) {
        if (random() < 0.05 + 0.5 * smoothStep(0.4, 1, share)) {
          continue;
        }
        // Low down the panes run into one glow; the ones on top stand out.
        const tone = strength * (1.04 - 0.4 * share) * (0.62 + 0.38 * random());
        const crisp = 0.28 + 0.66 * smoothStep(0.08, 0.7, share);
        const left = across + shift;
        let points = [[left, bottom], [left + size * 0.5, top + slope * size * 0.5], [left + size, bottom + slope * size]];
        let ridge = [left + size * 0.5, bottom + slope * size * 0.5];
        if (half === 1) {
          points = [[left + size * 0.5, top + slope * size * 0.5], [left + size, bottom + slope * size], [left + size * 1.5, top + slope * size * 1.5]];
          ridge = [left + size, top + slope * size];
        }
        const bright = blend([70, 150, 140], [196, 250, 236], Math.min(1, tone));
        const dull = blend([52, 116, 110], [134, 214, 200], Math.min(1, tone * (0.6 + 0.5 * random())));
        fillShape(pen, [points[0], points[1], ridge], inkOf(bright, crisp));
        fillShape(pen, [points[1], points[2], ridge], inkOf(dull, crisp * 0.9));
      }
      // Now and then one is out, and shows as a hole.
      if (random() < 0.045) {
        fillShape(pen, [[across + shift, bottom], [across + shift + size * 0.5, top], [across + shift + size, bottom + slope * size]], "rgba(34, 82, 78, 0.42)");
      }
    }
    across += size;
  }
}

// The light behind the panes: soft uneven pools of it along the foot of the dome,
// brightest where most of the glass is bare. `cover` is how thick it lies.
function paintGlow(pen, random, cover) {
  let across = -1890;
  while (across < 1120) {
    const reach = stepBetween(LIT_REACH, across);
    const strength = stepBetween(LIT_STRENGTH, across);
    const bright = cover * strength * strength * (0.35 + 0.65 * random());
    pen.save();
    pen.translate(across, stepBetween(DOME_FOOT, across) - reach * (0.2 + 0.3 * random()));
    pen.scale(16 + reach * (0.5 + 0.5 * random()), 6 + reach * (0.45 + 0.4 * random()));
    const pool = pen.createRadialGradient(0, 0, 0, 0, 0, 1);
    pool.addColorStop(0, "rgba(186, 255, 240, " + bright.toFixed(3) + ")");
    pool.addColorStop(0.5, "rgba(150, 240, 222, " + (bright * 0.45).toFixed(3) + ")");
    pool.addColorStop(1, "rgba(130, 226, 208, 0)");
    pen.fillStyle = pool;
    pen.fillRect(-1, -1, 2, 2);
    pen.restore();
    across += 14 + random() * 34;
  }
}

// The moss seen close: short blades that lie along the dome, dark and pale ones side
// by side, and tufts that hang over the edge of the panes. `count` is how many.
function paintBlades(pen, random, count) {
  const inks = [["26, 66, 56", 0.42], ["44, 92, 74", 0.4], ["92, 146, 114", 0.36], ["140, 184, 134", 0.3], ["166, 202, 146", 0.24]];
  for (let index = 0; index < inks.length; index += 1) {
    const [ink, cover] = inks[index];
    pen.strokeStyle = "rgba(" + ink + ", " + cover + ")";
    pen.lineWidth = 0.7 + 0.2 * (index % 3);
    pen.beginPath();
    for (let blade = 0; blade < count / inks.length; blade += 1) {
      // Pale ones only grow where the sun reaches them, to the right.
      let across = -1890 + random() * 3070;
      if (index > 2) {
        across = 160 + random() * 900;
      }
      const top = stepBetween(DOME_TOP, across);
      const foot = stepBetween(DOME_FOOT, across);
      const lowest = Math.max(0.05, (stepBetween(LIT_REACH, across) * (0.7 + 0.5 * random())) / (foot - top));
      const rise = lowest + (1 - lowest) * random();
      // The far end is lost in haze.
      if ((index > 2 && rise < 0.3) || random() < 0.85 * smoothStep(760, 1130, across)) {
        continue;
      }
      const long = (5 + random() * 15) * (1 - 0.45 * smoothStep(600, 1150, across));
      const next = across + long;
      const down = foot - (foot - top) * rise;
      const nextDown = stepBetween(DOME_FOOT, next) - (stepBetween(DOME_FOOT, next) - stepBetween(DOME_TOP, next)) * rise;
      pen.moveTo(across, down);
      pen.lineTo(next, nextDown + (random() - 0.45) * 3);
    }
    pen.stroke();
  }
}

// The net of wires in front of the glass, closer together further off, that comes
// loose from it and is lost in the moss higher up.
function paintNet(pen, random) {
  pen.lineCap = "round";
  for (const lean of [1, -1]) {
    let across = -1890;
    while (across < 1180) {
      const foot = stepBetween(DOME_FOOT, across);
      const tall = Math.min((foot - stepBetween(DOME_TOP, across)) * 0.72, 64 + stepBetween(LIT_REACH, across) * 0.6 + 40 * random() + 26 * smoothStep(560, 800, across));
      const reach = tall * (1.5 - 1.0 * smoothStep(500, 1050, across));
      let last = [across, foot];
      const sag = (random() - 0.5) * 5;
      // Further off the wires that lean to the right are the only ones seen.
      let strong = 0.72;
      if (lean === 1) {
        strong = 0.72 - 0.56 * smoothStep(620, 900, across);
      }
      for (let step = 1; step <= 9; step += 1) {
        const share = step / 9;
        const place = across + lean * reach * share + Math.sin(share * 9 + across) * 0.9 + sag * Math.sin(share * 3);
        const next = [place, stepBetween(DOME_FOOT, place) - tall * share];
        // Against the light they are dark, over the moss pale.
        const isBehindLight = foot - next[1] < stepBetween(LIT_REACH, place) * 0.8 && stepBetween(LIT_STRENGTH, place) > 0.7;
        if (isBehindLight) {
          drawLine(pen, [last, next], 1, "rgba(48, 118, 110, 0.55)");
          last = next;
          continue;
        }
        drawLine(pen, [last, next], 0.95, "rgba(158, 206, 190, " + (strong * (1 - 0.8 * share) * (0.6 + 0.4 * random())).toFixed(3) + ")");
        last = next;
      }
      across += (25 - 15 * smoothStep(300, 1100, across)) * (0.9 + 0.2 * random());
    }
  }
}

/* ------------------------------------------------------------------ */
/* The works under it                                                   */
/* ------------------------------------------------------------------ */

// A fin shaped like a leaf, bent back at its tip, with a slatted face. `size` is 1
// for one 27 points tall.
function paintFin(pen, random, across, down, size) {
  const lean = 0.85 + random() * 0.35;
  const place = (right, up) => {
    return [across + right * size * lean, down - up * size];
  };
  const outline = [[0, 0], [2, 7], [6, 14], [13, 21], [24, 28], [26, 22], [24, 13], [20, 5], [14, -1], [6, -2]].map((point) => { return place(point[0], point[1]); });
  cutTo(pen, outline);
  const shade = pen.createLinearGradient(across, down, across + 20 * size, down - 24 * size);
  shade.addColorStop(0, "rgba(64, 104, 96, 0.9)");
  shade.addColorStop(1, "rgba(124, 154, 134, 0.92)");
  fillShape(pen, outline, shade);
  for (let slat = 0; slat < 7; slat += 1) {
    const up = 2 + slat * 3.6 + random();
    drawLine(pen, [place(4 + slat * 2.4, up), place(27, up + 3)], 0.8, "rgba(44, 82, 76, " + (0.3 + 0.4 * random()).toFixed(2) + ")");
  }
  pen.restore();
  drawBroken(pen, random, outline[0], outline[3], 0.8, "160, 192, 172", 0.6, 5);
  drawBroken(pen, random, outline[3], outline[4], 0.8, "176, 204, 184", 0.7, 5);
}

// One of the great round legs the works stand on, lost in the mist further down. It
// spreads out under them, is lit from the left, and has bands and braces on it.
function paintPylon(pen, random, across, half) {
  const top = stepBetween(DOME_FOOT, across) + 12;
  const foot = top + 330;
  const placeAt = (side, down) => {
    const flare = 1 + 1.5 * Math.pow(1 - Math.min(1, down * 4.5), 3) + 0.4 * down;
    return [across + side * half * flare - 10 * down, top + (foot - top) * down];
  };
  const slices = 14;
  for (let slice = 0; slice < slices; slice += 1) {
    const from = -1 + (slice / slices) * 2;
    const to = from + 2 / slices + 0.01;
    const light = Math.max(0, 1 - Math.abs(from + 0.42) * 1.25);
    const tone = blend([40, 76, 76], [110, 152, 140], light);
    const shade = pen.createLinearGradient(0, top, 0, foot);
    shade.addColorStop(0, inkOf([36, 70, 69], 0.6));
    shade.addColorStop(0.16, inkOf(tone, 0.62));
    shade.addColorStop(0.5, inkOf(tone, 0.34));
    shade.addColorStop(1, inkOf(tone, 0));
    const strip = [];
    for (let step = 0; step <= 12; step += 1) {
      strip.push(placeAt(from, (step / 12) ** 2));
    }
    for (let step = 12; step >= 0; step -= 1) {
      strip.push(placeAt(to, (step / 12) ** 2));
    }
    fillShape(pen, strip, shade);
  }
  let down = 0.09;
  while (down < 0.7) {
    const cover = 0.5 * (1 - down / 0.75);
    // A band bends up round it, since it is seen from below.
    for (let part = 0; part < 6; part += 1) {
      const from = -1 + part / 3;
      const to = from + 1 / 3;
      drawBroken(pen, random, placeAt(from, down - 0.02 * (1 - from * from)), placeAt(to, down - 0.02 * (1 - to * to)), 1.1, "26, 56, 56", cover, 5);
    }
    if (random() < 0.7) {
      const side = random() * 1.5 - 0.8;
      drawBroken(pen, random, placeAt(side, down), placeAt(side, down + 0.05 + random() * 0.06), 1, "34, 68, 66", cover, 7);
    }
    down += 0.05 + random() * 0.09;
  }
}

// A great slanting strut, thick at its foot and ribbed, with one edge in the light.
// `shift` moves it from where the first one stands, and `size` is 1 for that one.
function paintStrut(pen, random, shift, size) {
  const place = (across, down) => {
    return [shift[0] + across * size, shift[1] + down * size];
  };
  const lit = [[29, 0], [19, 18], [-22, 66], [-54, 118], [-76, 158]].map((point) => { return place(point[0], point[1]); });
  const dark = [[-124, 164], [-98, 126], [-74, 92], [-48, 56], [-20, 30], [-4, 10], [8, 0]].map((point) => { return place(point[0], point[1]); });
  const outline = lit.concat(dark);
  // Loose plates that hang on its upper side.
  for (const plate of [[[-20, 2], [2, -1], [-6, 26], [-24, 22]], [[-58, 44], [-30, 30], [-40, 52], [-62, 58]]]) {
    fillShape(pen, plate.map((point) => { return place(point[0], point[1]); }), "rgba(88, 128, 114, 0.8)");
  }
  cutTo(pen, outline);
  const shade = pen.createLinearGradient(...place(-90, 60), ...place(-20, 108));
  shade.addColorStop(0, "rgb(76, 118, 108)");
  shade.addColorStop(0.55, "rgb(96, 134, 118)");
  shade.addColorStop(1, "rgb(66, 108, 100)");
  fillShape(pen, outline, shade);
  for (let rib = 0; rib < 18; rib += 1) {
    const share = rib / 18;
    drawBroken(pen, random, place(4 - 128 * share, 8 + 150 * share), place(34 - 106 * share, 20 + 152 * share), 1, "52, 90, 84", 0.5, 6);
  }
  for (let spot = 0; spot < 26; spot += 1) {
    const share = random();
    pen.fillStyle = "rgba(54, 92, 84, " + (random() * 0.35).toFixed(3) + ")";
    pen.beginPath();
    pen.ellipse(...place(16 - 116 * share + random() * 20, 10 + 150 * share), 3 + random() * 8, 1 + random() * 3, -0.9, 0, Math.PI * 2);
    pen.fill();
  }
  pen.restore();
  for (let index = 0; index + 1 < lit.length; index += 1) {
    drawBroken(pen, random, lit[index], lit[index + 1], 1.8, "200, 224, 200", 1 - index * 0.16, 14);
  }
  // The mist lies over its foot.
  cutTo(pen, outline);
  const mist = pen.createLinearGradient(0, shift[1] + 50 * size, 0, shift[1] + 164 * size);
  mist.addColorStop(0, "rgba(80, 132, 124, 0)");
  mist.addColorStop(1, "rgba(80, 132, 124, 0.85)");
  fillShape(pen, outline, mist);
  pen.restore();
}

// The sill under the glass, the seams, lamps, rails and fins of the works, and what
// carries them.
function paintWorks(pen, random) {
  for (const pylon of [[232, 19], [-402, 24], [-1190, 27], [-1660, 24]]) {
    paintPylon(pen, random, pylon[0], pylon[1]);
  }
  const sill = [];
  const shade = [];
  for (let across = -2295; across < 1184; across += 10) {
    sill.push([across, stepBetween(DOME_FOOT, across)]);
    shade.push([across, stepBetween(DOME_FOOT, across) + 5]);
  }
  drawLine(pen, shade, 5, "rgba(30, 62, 60, 0.42)");
  drawLine(pen, sill, 1.8, "rgba(142, 196, 184, 0.4)");
  drawBroken(pen, random, [240, stepBetween(DOME_FOOT, 240)], [533, 228], 1.4, "176, 226, 212", 0.6, 16);
  drawBroken(pen, random, [533, 228], [800, 268], 1.4, "176, 226, 212", 0.6, 16);
  // Long seams, two rails with their posts, and a cable that sags between them.
  for (const line of [[0.2, 1, "30, 62, 60", 0.4], [0.34, 0.8, "124, 172, 162", 0.16], [0.63, 1.1, "30, 62, 60", 0.34], [0.9, 0.9, "128, 180, 170", 0.3], [1, 1.7, "128, 184, 174", 0.6], [1.12, 1, "32, 66, 64", 0.4], [1.5, 1, "110, 162, 152", 0.26]]) {
    for (let across = -2295; across < 1150; across += 40) {
      const end = Math.min(1160, across + 41);
      const placeAt = (at) => {
        const foot = stepBetween(DOME_FOOT, at);
        return [at, foot + (stepBetween(WORKS_FOOT, at) - foot) * line[0]];
      };
      drawBroken(pen, random, placeAt(across), placeAt(end), line[1], line[2], line[3], 12);
    }
  }
  let across = -1890;
  while (across < 1140) {
    const foot = stepBetween(DOME_FOOT, across);
    const works = stepBetween(WORKS_FOOT, across);
    const tall = works - foot;
    drawBroken(pen, random, [across, foot + 7], [across - 3, foot + tall * (0.5 + random() * 0.5)], 1, "34, 68, 66", 0.2, 9);
    if (random() < 0.5) {
      drawLine(pen, [[across + 6, works - tall * 0.1], [across + 6, works]], 0.9, "rgba(128, 180, 170, 0.5)");
    }
    across += 16 + random() * 52;
  }
  // Tall thin lamps, some of them out.
  across = -1880;
  while (across < 1120) {
    const foot = stepBetween(DOME_FOOT, across);
    const tall = stepBetween(WORKS_FOOT, across) - foot;
    const level = random();
    if (level > 0.14) {
      drawLine(pen, [[across, foot + tall * 0.42], [across - 0.6, foot + tall * (0.5 + 0.06 * random())]], 1.5, "rgba(196, 236, 224, " + (0.3 + 0.55 * level).toFixed(2) + ")");
    }
    across += (52 - 16 * smoothStep(500, 1100, across)) * (0.84 + 0.32 * random());
  }
  across = -1870;
  while (across < 1100) {
    if (random() > 0.12) {
      paintFin(pen, random, across, stepBetween(WORKS_FOOT, across) + 1, (1.02 - 0.3 * smoothStep(400, 1100, across)) * (0.86 + 0.28 * random()));
    }
    across += (92 - 26 * smoothStep(400, 1100, across)) * (0.78 + 0.44 * random());
  }
  paintStrut(pen, random, [768, 282], 1);
  paintStrut(pen, random, [1112, 346], 0.62);
}

/* ------------------------------------------------------------------ */
/* What has grown through it                                            */
/* ------------------------------------------------------------------ */

// Smooth lumps that have run into each other, like boulders of flesh. Each is
// [across, down, reach across, reach down, turn, how far out it stands]; `look`
// holds the `light` they catch, their own `shade`, how thick the `haze` in front
// of them is (0 to 1), its colour (`air`) and how `rough` their outline is (0 to 1). `step` is how coarse they are painted.
function paintLumps(picture, tile, lumps, step, look) {
  const area = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
  for (const lump of lumps) {
    const reach = Math.max(lump[2], lump[3]) * 1.2;
    area.left = Math.min(area.left, lump[0] - reach);
    area.right = Math.max(area.right, lump[0] + reach);
    area.top = Math.min(area.top, lump[1] - reach);
    area.bottom = Math.max(area.bottom, lump[1] + reach);
  }
  const soft = paintSoftly(area, step, (across, down) => {
    let best = -Infinity;
    let second = -Infinity;
    let facing = 0;
    let cover = 0;
    for (const lump of lumps) {
      const cosine = Math.cos(lump[4]);
      const sine = Math.sin(lump[4]);
      const right = across - lump[0];
      const below = down - lump[1];
      const along = (right * cosine + below * sine) / lump[2];
      const over = (below * cosine - right * sine) / lump[3];
      // Dents and swellings, so that no edge of it is a circle.
      const wave = 1 + look.rough * (0.56 * (noiseAt(tile, across * 0.55 + lump[2] * 7, down * 0.55 + lump[3] * 5) - 0.5) + 0.34 * (noiseAt(tile, across * 1.7, down * 1.7) - 0.5) + 0.16 * (noiseAt(tile, across * 4.6, down * 4.6) - 0.5));
      const away = Math.sqrt(along * along + over * over) * wave;
      if (away >= 1.03) {
        continue;
      }
      const out = Math.sqrt(Math.max(0, 1 - away * away));
      const height = lump[5] + out * Math.min(lump[2], lump[3]);
      cover = Math.max(cover, smoothStep(1.03, 0.93, away));
      if (height > best) {
        second = best;
        best = height;
        // Which way it faces: the light comes from the upper left and the front.
        const faceRight = along * cosine - over * sine;
        const faceDown = along * sine + over * cosine;
        facing = -0.46 * faceRight - 0.68 * faceDown + 0.56 * out;
      } else if (height > second) {
        second = height;
      }
    }
    if (cover <= 0) {
      return [look.shade[0], look.shade[1], look.shade[2], 0];
    }
    const skin = noiseAt(tile, across * 1.6, down * 1.6);
    const pore = noiseAt(tile, across * 5 + 30, down * 5 + 12);
    const crack = smoothStep(0.05, 0.0, Math.abs(noiseAt(tile, across * 1.1 + 120, down * 1.1 + 40) - 0.5)) * 0.35;
    // Small bumps catch the light on their upper left.
    const bump = noiseAt(tile, across * 1.9 + 55, down * 1.9 + 85) - noiseAt(tile, across * 1.9 + 59, down * 1.9 + 90);
    const pitted = noiseAt(tile, across * 4.2 + 15, down * 4.2 + 65) - noiseAt(tile, across * 4.2 + 18, down * 4.2 + 69);
    // It is dark where two lumps meet, though not evenly.
    const crease = smoothStep(-2, 3 + 9 * skin, best - second);
    const lit = Math.min(1, Math.max(0, (facing * 0.66 + 0.22 + bump * 1.7 + pitted * 1.1 + (skin - 0.5) * 0.7 + (pore - 0.5) * 0.6) * (0.42 + 0.58 * crease) - crack * 0.4));
    let colour = blend(look.shade, look.light, lit);
    colour = blend(colour, look.stain, 0.75 * smoothStep(0.42, 0.68, noiseAt(tile, across * 0.8 + 60, down * 0.8 + 100) * 0.7 + pore * 0.3));
    colour = blend(colour, look.air, look.haze);
    return [colour[0], colour[1], colour[2], cover * 255];
  });
  picture.pen.drawImage(soft, area.left, area.top, soft.width * step, soft.height * step);
}

// A dark root that winds away and splits, thinner and thinner.
function paintRoots(pen, random, from, turn, long, width, splits) {
  const points = [from];
  let way = turn;
  let place = from;
  for (let step = 0; step < 5; step += 1) {
    way += (random() - 0.5) * 0.7;
    place = [place[0] + (Math.cos(way) * long) / 5, place[1] + ((Math.sin(way) + 0.1) * long * 0.62) / 5];
    points.push(place);
  }
  for (let step = 0; step + 1 < points.length; step += 1) {
    drawLine(pen, [points[step], points[step + 1]], width * (1 - step * 0.13), "rgba(26, 62, 54, 0.74)");
  }
  if (splits > 0) {
    for (let branch = 0; branch < 3; branch += 1) {
      paintRoots(pen, random, points[1 + Math.floor(random() * 4)], way + (random() - 0.5) * 1.7, long * (0.45 + random() * 0.3), width * 0.6, splits - 1);
    }
  }
}

// The thing that broke out in the middle: a hole of dark roots and hanging panes, a
// swollen body and a horn that bends up over the dome.
function paintCreature(picture, random, tile, step) {
  const { pen } = picture;
  const hole = pen.createRadialGradient(344, 112, 20, 344, 112, 84);
  hole.addColorStop(0, "rgba(22, 52, 46, 0.95)");
  hole.addColorStop(0.62, "rgba(26, 62, 54, 0.8)");
  hole.addColorStop(1, "rgba(30, 72, 62, 0)");
  pen.fillStyle = hole;
  pen.fillRect(240, 20, 210, 190);
  for (let root = 0; root < 17; root += 1) {
    paintRoots(pen, random, [392 + random() * 26, 116 + random() * 46], -0.2 + random() * 0.9, 44 + random() * 52, 1.7, 2);
  }
  for (let root = 0; root < 10; root += 1) {
    paintRoots(pen, random, [296 - random() * 16, 110 + random() * 52], Math.PI - 0.7 + random() * 1.1, 36 + random() * 40, 1.6, 2);
  }
  // Panes that still hang in the edge of the hole.
  for (let pane = 0; pane < 34; pane += 1) {
    const turn = random() * 6.3;
    const place = [344 + Math.cos(turn) * (58 + random() * 18), 116 + Math.sin(turn) * (54 + random() * 16)];
    const size = 1.5 + random() * 5;
    fillShape(pen, [place, [place[0] + size * (random() - 0.2), place[1] - size * 1.3], [place[0] + size, place[1] + size * 0.4]], "rgba(" + Math.round(130 + 60 * random()) + ", 206, 176, " + (0.35 + random() * 0.55).toFixed(2) + ")");
  }
  const look = { light: [112, 112, 78], shade: [16, 38, 32], stain: [30, 66, 54], air: [42, 88, 78], haze: 0.42, rough: 1 };
  // Knuckles behind, then the body, all of different sizes and half sunk in the dark.
  paintLumps(picture, tile, [[286, 44, 10, 12, 0.3, 0], [300, 34, 14, 11, 0, 0], [317, 47, 13, 16, 0.5, 2], [341, 28, 19, 14, 0.2, 0], [331, 62, 17, 12, 0.4, 4], [309, 62, 9, 8, 0, 0]], step, look);
  paintLumps(picture, tile, [
    [330, 104, 33, 44, 0.34, 6], [352, 86, 28, 24, -0.3, 6], [370, 102, 28, 36, 0.5, 2], [358, 130, 27, 34, 0.7, 0], [340, 142, 19, 24, 0.2, 2], [388, 74, 12, 12, 0.3, 0], [306, 82, 9, 13, 0.3, 4],
  ], step, Object.assign({}, look, { light: [146, 128, 88], shade: [28, 56, 48], stain: [54, 98, 84], air: [66, 118, 106], haze: 0.34 }));
  // Dark veins over it, and roots that hold it from below.
  for (let vein = 0; vein < 7; vein += 1) {
    paintRoots(pen, random, [314 + random() * 66, 92 + random() * 60], random() * 6.3, 22 + random() * 24, 1.1, 0);
  }
  for (let root = 0; root < 8; root += 1) {
    paintRoots(pen, random, [312 + root * 11 + random() * 8, 176 + random() * 12], -Math.PI / 2 + (random() - 0.5) * 1.4, 34 + random() * 30, 2, 1);
  }
  const horn = [];
  for (let part = 0; part <= 30; part += 1) {
    const share = part / 30;
    horn.push([364 + 55 * share + 6 * Math.sin(share * 5), 70 - 42 * share - 48 * share * share, 16 - 8 * share, 16 - 7.5 * share, 0, share * 2]);
  }
  paintLumps(picture, tile, horn, step, Object.assign({}, look, { light: [172, 150, 100], shade: [44, 56, 40], haze: 0.16 }));
  // Something pale and stringy has run down its right side.
  for (let strand = 0; strand < 70; strand += 1) {
    const from = [382 + random() * 16, 84 + random() * 26];
    const long = 20 + random() * 44;
    drawLine(pen, [from, [from[0] - long * 0.12, from[1] + long * 0.5], [from[0] - long * (0.3 + random() * 0.2), from[1] + long]], 0.6 + random() * 0.6, "rgba(168, 200, 184, " + (0.08 + random() * 0.2).toFixed(2) + ")");
  }
  // A cold light in its belly.
  const glow = pen.createRadialGradient(310, 150, 0, 310, 150, 38);
  glow.addColorStop(0, "rgba(88, 206, 172, 0.42)");
  glow.addColorStop(1, "rgba(88, 206, 172, 0)");
  pen.fillStyle = glow;
  pen.fillRect(272, 112, 76, 76);
}

/* ------------------------------------------------------------------ */
/* All of it                                                            */
/* ------------------------------------------------------------------ */

// Paints the Arcology and the mist. `softStep` is how many of the drawing's points
// each point of the dome's moss covers, `wear` what makeWear() gave.
export function paintArcology(random, wear, scale, softStep) {
  const picture = openPicture(-2300, -340, 2700, 900, scale);
  const { pen } = picture;
  const { tile } = wear;
  pen.imageSmoothingQuality = "high";
  const mist = paintSoftly(picture, 6, makeMist(tile));
  pen.drawImage(mist, picture.left, picture.top, mist.width * 6, mist.height * 6);

  // The dome itself, cut to its outline, whose upper edge is tufted with moss.
  const area = { left: -2300, top: -340, right: 1210, bottom: 345 };
  const dome = paintSoftly(area, softStep, (across, down) => { return domeAt(tile, across, down); });
  const outline = [];
  for (let across = -2300; across <= 1190; across += 3) {
    outline.push([across, stepBetween(DOME_TOP, across) + (noiseAt(tile, across * 0.36, 30) - 0.5) * 6 + (noiseAt(tile, across * 1.7, 90) - 0.5) * 3 + (random() - 0.5) * 1.2]);
  }
  for (let across = 1190; across >= -2300; across -= 10) {
    outline.push([across, stepBetween(DOME_FOOT, across)]);
  }
  cutTo(pen, outline);
  pen.drawImage(dome, area.left, area.top, dome.width * softStep, dome.height * softStep);
  // Long threads of moss lie down the dome's back, away from the panes.
  pen.save();
  pen.rotate(0.3);
  pen.rotate(-Math.PI / 2);
  layDirt(pen, random, wear.runs, 0.2, 0.55, 3.4);
  layDirt(pen, random, wear.moss, 0.16, 0.5, 3);
  layDirt(pen, random, wear.scour, 0.12, 0.42, 4);
  pen.restore();
  paintGlow(pen, random, 0.5);
  paintGlass(pen, random);
  paintGlow(pen, random, 0.24);
  paintBlades(pen, random, Math.round(26000 * scale));
  paintNet(pen, random);
  pen.restore();
  paintWorks(pen, random);

  const step = Math.max(0.8, 0.9 / scale);
  paintCreature(picture, random, tile, step);
  // Boulders of it heaped up behind the far end, blue with distance. The dome's own
  // broken edge stands in front of them.
  const rim = [[1008, 178], [1040, 190], [1062, 201], [1080, 217], [1092, 234], [1108, 247], [1121, 263], [1136, 279], [1150, 304]];
  const torn = [];
  for (let index = 0; index + 1 < rim.length; index += 1) {
    for (let part = 0; part < 5; part += 1) {
      const share = part / 5;
      torn.push([rim[index][0] + (rim[index + 1][0] - rim[index][0]) * share + (random() - 0.5) * 6, rim[index][1] + (rim[index + 1][1] - rim[index][1]) * share + (random() - 0.5) * 6]);
    }
  }
  cutTo(pen, torn.concat([[1260, 304], [1260, 90], [1008, 90]]));
  paintLumps(picture, tile, [
    [1036, 188, 17, 12, 0.4, 0], [1058, 190, 24, 17, 0.5, 0], [1082, 198, 13, 16, 0.2, 0], [1164, 200, 31, 25, 0.3, 0], [1190, 208, 27, 24, 0.5, 2], [1212, 226, 20, 18, 0.3, 0], [1192, 246, 38, 30, 0.2, 2], [1214, 262, 20, 26, 0.2, 0],
    [1122, 214, 40, 42, -0.3, 6], [1104, 184, 14, 9, 0.2, 2], [1152, 230, 26, 34, 0.1, 2], [1146, 262, 19, 13, 0, 16], [1176, 274, 26, 20, 0.2, 4], [1166, 218, 10, 13, 0.4, 10],
  ], step, { light: [196, 196, 160], shade: [34, 78, 80], stain: [128, 122, 100], air: [98, 158, 152], haze: 0.42, rough: 0.42 });
  pen.restore();
  // Broken panes glint along that edge, most of them where the hole is deepest.
  for (let pane = 0; pane < 46; pane += 1) {
    const spot = [1.6, 3.2, 5, 6.2, 7][Math.floor(random() * 5)] + (random() + random() - 1) * 0.9;
    const from = rim[Math.floor(spot)];
    const to = rim[Math.floor(spot) + 1];
    const share = spot % 1;
    const place = [from[0] + (to[0] - from[0]) * share + (random() - 0.6) * 12, from[1] + (to[1] - from[1]) * share + (random() - 0.4) * 11];
    const size = 1.4 + random() * random() * 11;
    let ink = "rgba(158, 226, 206, " + (0.4 + random() * 0.5).toFixed(2) + ")";
    if (random() < 0.4) {
      ink = "rgba(44, 92, 86, 0.8)";
    }
    fillShape(pen, [place, [place[0] + size * random(), place[1] - size], [place[0] + size, place[1] + size * 0.5]], ink);
  }
  return finishPicture(picture, 120, VEIL_COLOUR);
}

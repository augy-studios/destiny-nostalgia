// Fishing: the hut painted for Selina Morass (see ponds/selina-morass.js): a rusty
// shell like a beehive, thick with moss, under a great tree whose roots run down over
// it. It has a barred window with a lamp, a long vent, and a crooked plank porch round
// a lit door.
//
// It is painted in the places of the same drawing as the rest (selina-morass-parts.js).

import { drawLine, fillShape, finishPicture, openPicture } from "../scene-paintings.js";
import { noiseAt, stepBetween } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";
import { BARK, STEEL, addRoot, closeSurface, mossAt, openSurface, paintBlades, paintCrown, paintRosette, shade } from "./selina-morass-wood.js";

// The colour of the mist, under the edges of the picture.
const VEIL_COLOUR = "44, 92, 98";

// The hut's outline: how far down its shell starts at each place across.
const HULL_TOP = [[60, 400], [110, 290], [150, 216], [200, 160], [260, 120], [330, 92], [420, 80], [500, 88], [570, 116], [630, 160], [680, 214], [712, 270], [732, 330], [742, 400], [756, 436], [790, 470], [806, 640]];

// The rings of plates it is made of: how far down each seam is on its left.
const SEAMS = [142, 281, 361, 446, 548];

// How far down a seam is at a place across: the rings lean and bend a little, as they do
// seen from below and to one side.
function seamAt(seam, across) {
  return seam + (across - 150) * 0.062 + 0.00006 * (across - 380) * (across - 380) - 3;
}

/* ------------------------------------------------------------------ */
/* The shell                                                            */
/* ------------------------------------------------------------------ */

// How thick the moss is at a place on the shell, with its lumps and leaves: 0 where the
// steel is bare.
function hullMossAt(tile, across, down) {
  const broad = noiseAt(tile, across * 0.42 + 60, down * 0.5 + 25);
  const patch = noiseAt(tile, across * 1.5 + 20, down * 1.7 + 140);
  // Thick on the left and high up, gone from most of the plates on the right.
  const place = 0.47 + 0.36 * smoothStep(620, 330, across) * smoothStep(470, 330, down) + 0.14 * smoothStep(260, 180, down) - 0.26 * smoothStep(410, 520, across) * smoothStep(270, 340, down) - 0.12 * smoothStep(420, 520, down);
  return place + (broad - 0.5) * 0.8 + (patch - 0.5) * 0.4;
}

// The colour of the shell at a place, as [red, green, blue].
function hullColourAt(tile, across, down, underTop) {
  // Which ring the place is on, and how far under its seam. Seams are dented here and there.
  const dent = (noiseAt(tile, across * 0.9, 210) - 0.5) * 4 + (noiseAt(tile, across * 4, 90) - 0.5) * 1.6;
  let ring = 0;
  let under = 60;
  let over = 60;
  for (let index = 0; index < SEAMS.length; index += 1) {
    const away = down - seamAt(SEAMS[index], across) - dent;
    if (away >= 0) {
      ring = index + 1;
      under = away;
      over = 60;
      if (index + 1 < SEAMS.length) {
        over = seamAt(SEAMS[index + 1], across) + dent - down;
      }
    } else if (index === 0) {
      over = -away;
    }
  }
  // Upright joints, at uneven places in each ring.
  const pace = 104 + 31 * ((ring * 7) % 4);
  const joint = (across + ring * 61 + (noiseAt(tile, 40, down * 1.6) - 0.5) * 3) / pace;
  const beside = Math.abs(joint - Math.round(joint)) * pace;
  const plate = noiseAt(tile, Math.round(joint) * 57 + ring * 83, 19 + ring * 41) - 0.5;
  const grain = noiseAt(tile, across * 5.2, down * 4.6);
  const stain = noiseAt(tile, across * 2.6 + ring * 30, down * 0.22 + 170);
  const worn = noiseAt(tile, across * 1.1 + 180, down * 1.2 + 70);
  // Dents, lit from the upper left.
  const relief = noiseAt(tile, across * 0.8 + 6, down * 0.9 + 6) - noiseAt(tile, across * 0.8 + 9, down * 0.9 + 9.5);
  let steel = 0.42 + plate * 0.36 + (grain - 0.5) * 0.5 + (worn - 0.5) * 0.5 + relief * 1.5;
  // Dirt runs down from every seam.
  steel *= 1 - 0.55 * smoothStep(0.46, 0.68, stain) * smoothStep(70, 2, under);
  // Each seam has a worn lip with a dark gap beneath it.
  const lip = smoothStep(5, 1, over) * smoothStep(0.32, 0.6, noiseAt(tile, across * 1.7, 130 + ring * 20));
  steel += lip * 0.4;
  steel *= 1 - 0.75 * smoothStep(5.5, 1.2, under) * (0.55 + 0.45 * worn);
  steel *= 1 - 0.55 * smoothStep(1.7, 0.5, beside);
  // Bare steel is olive, and rust eats into it on the right.
  const rust = smoothStep(0.42, 0.64, noiseAt(tile, across * 0.9 + 30, down * 0.6 + 200) + 0.16 * smoothStep(440, 620, across) + 0.12 * (stain - 0.5));
  const colour = [16 + 62 * steel, 34 + 92 * steel, 32 + 74 * steel];
  // Over the porch the plates are bare and brown with it.
  const front = smoothStep(400, 520, across) * smoothStep(262, 330, down);
  const rusty = [22 + (92 + 46 * front) * steel, 24 + 58 * steel, 21 + 36 * steel];
  for (let part = 0; part < 3; part += 1) {
    colour[part] += (rusty[part] - colour[part]) * Math.max(rust * 0.8, front * 0.86);
  }
  // Moss: a mat of small round clumps, each lit on its upper left, thicker on the lips.
  const thick = hullMossAt(tile, across, down) + 0.16 * smoothStep(12, 2, over) - 0.12 * smoothStep(7, 1, under);
  const leaf = mossAt(tile, across * 1.15, down * 1.15);
  const green = smoothStep(0.36, 0.5, thick + (leaf - 0.5) * 0.24);
  if (green > 0) {
    const clump = noiseAt(tile, across * 2.3 + 8, down * 2.6 + 33);
    const toward = noiseAt(tile, across * 2.3 + 11, down * 2.6 + 36.5);
    // Smaller clumps between the large ones.
    const small = noiseAt(tile, across * 4.4 + 70, down * 4.8 + 12) - noiseAt(tile, across * 4.4 + 72.6, down * 4.8 + 15);
    let lit = 0.36 + 0.55 * (clump - toward) + 1.05 * small + 0.8 * (leaf - 0.45) + 0.5 * (clump - 0.5);
    lit += 0.5 * relief + 0.2 * smoothStep(8, 2, over) - 0.24 * smoothStep(8, 1, under);
    lit = Math.max(0.05, lit);
    // Some of it is bluer, some yellower.
    const hue = noiseAt(tile, across * 0.7 + 200, down * 0.7 + 111) - 0.5;
    colour[0] += (8 + (84 + 50 * hue) * lit - colour[0]) * green;
    colour[1] += (26 + 150 * lit - colour[1]) * green;
    colour[2] += (22 + (98 - 56 * hue) * lit - colour[2]) * green;
  }
  // Moonlight falls on the upper left; the far side and the foot are black.
  const pool = Math.exp(-Math.pow((across - 315) / 205, 2) - Math.pow((down - 285) / 120, 2));
  let light = (0.58 + 0.62 * pool) * (1 - 0.34 * smoothStep(520, 720, across)) * (1 - 0.62 * smoothStep(410, 570, down));
  light *= 0.6 + 0.4 * smoothStep(0, 60, underTop);
  light *= 0.86 + 0.3 * noiseAt(tile, across * 0.3 + 55, down * 0.3 + 88);
  return [2 + colour[0] * light, 8 + colour[1] * light, 9 + colour[2] * light];
}

// Paints the shell on a surface.
function addShell(surface, tile) {
  const { image, left, top, scale } = surface;
  const first = Math.max(0, Math.floor((58 - left) * scale));
  const last = Math.min(image.width, Math.ceil((808 - left) * scale));
  for (let column = first; column < last; column += 1) {
    const across = left + column / scale;
    const edge = stepBetween(HULL_TOP, across) + (noiseAt(tile, across * 2, 44) - 0.5) * 7;
    for (let row = Math.max(0, Math.floor((edge - top) * scale)); row < image.height; row += 1) {
      const down = top + row / scale;
      const colour = hullColourAt(tile, across, down, down - edge);
      const spot = (row * image.width + column) * 4;
      const cover = smoothStep(-1, 1, down - edge);
      for (let part = 0; part < 3; part += 1) {
        image.data[spot + part] += (colour[part] - image.data[spot + part]) * cover;
      }
      image.data[spot + 3] = Math.max(image.data[spot + 3], cover * 255);
    }
  }
}

/* ------------------------------------------------------------------ */
/* Window, lamp and vent                                                */
/* ------------------------------------------------------------------ */

// An outline with its edges broken into short uneven steps.
function wearOutline(random, points, amount) {
  const worn = [];
  for (let index = 0; index < points.length; index += 1) {
    const from = points[index];
    const to = points[(index + 1) % points.length];
    const steps = Math.max(1, Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / 9));
    for (let step = 0; step < steps; step += 1) {
      const share = step / steps;
      worn.push([from[0] + (to[0] - from[0]) * share + (random() - 0.5) * amount, from[1] + (to[1] - from[1]) * share + (random() - 0.5) * amount]);
    }
  }
  return worn;
}

// The dark openings of the window, with a faint grid of bars deep inside.
function paintWindowHoles(pen, random) {
  const upper = [[334, 240], [340, 206], [362, 180], [389, 171], [461, 173], [528, 182], [560, 202], [584, 230], [602, 258], [470, 250]];
  const lower = [[330, 246], [470, 254], [600, 266], [596, 280], [572, 272], [520, 268], [492, 276], [484, 291], [400, 288], [350, 283], [336, 268]];
  for (const hole of [upper, lower]) {
    pen.save();
    pen.beginPath();
    for (const point of wearOutline(random, hole, 3)) {
      pen.lineTo(point[0], point[1]);
    }
    pen.closePath();
    pen.clip();
    const deep = pen.createLinearGradient(330, 180, 600, 290);
    deep.addColorStop(0, "#0e2a2e");
    deep.addColorStop(0.5, "#12323a");
    deep.addColorStop(1, "#081c20");
    pen.fillStyle = deep;
    pen.fillRect(320, 160, 300, 140);
    // Slats of the far wall, and a ladder standing before them.
    for (let slat = 0; slat < 34; slat += 1) {
      const across = 338 + slat * 8 + random() * 3;
      drawLine(pen, [[across, 160], [across + 1, 300]], 0.8 + random() * 2, "rgba(4, 14, 17, " + (0.15 + random() * 0.4) + ")");
    }
    for (const post of [[397, 5], [453, 6]]) {
      drawLine(pen, [[post[0], 160], [post[0] + 1, 300]], post[1], "#1b3a40");
      drawLine(pen, [[post[0] - 1.6, 160], [post[0] - 0.6, 300]], 1.4, "#2d5558");
    }
    for (const rung of [184, 212, 238, 262, 282]) {
      drawLine(pen, [[394, rung], [456, rung + 3 + random() * 2]], 2.6, "#18363b");
      drawLine(pen, [[394, rung - 1], [456, rung + 2]], 0.8, "#2a4e50");
    }
    // Shade under the window's upper edge.
    const rim = pen.createLinearGradient(0, 168, 0, 200);
    rim.addColorStop(0, "rgba(2, 10, 12, 0.85)");
    rim.addColorStop(1, "rgba(2, 10, 12, 0)");
    pen.fillStyle = rim;
    pen.fillRect(320, 160, 300, 60);
    pen.restore();
  }
}

// The lamp, a small barrel at the window's left end: its warm light on the moss round it,
// its dented housing, and the bulb behind its rim.
function paintLamp(pen, random) {
  const glow = pen.createRadialGradient(336, 204, 6, 336, 204, 96);
  glow.addColorStop(0, "rgba(255, 184, 116, 0.42)");
  glow.addColorStop(0.35, "rgba(214, 132, 78, 0.16)");
  glow.addColorStop(1, "rgba(150, 90, 60, 0)");
  pen.fillStyle = glow;
  pen.fillRect(230, 100, 210, 210);
  // Its shadow on the shell.
  const shadow = pen.createRadialGradient(326, 198, 6, 326, 198, 40);
  shadow.addColorStop(0, "rgba(2, 14, 15, 0.85)");
  shadow.addColorStop(1, "rgba(2, 14, 15, 0)");
  pen.fillStyle = shadow;
  pen.fillRect(280, 156, 90, 84);
  // The housing: a round barrel seen from the front and a little below, its back toward
  // the upper left.
  pen.save();
  pen.translate(337, 204);
  pen.rotate(0.86);
  const housing = pen.createLinearGradient(0, -17, 0, 17);
  housing.addColorStop(0, "#11352f");
  housing.addColorStop(0.24, "#3d8470");
  housing.addColorStop(0.5, "#1c4a42");
  housing.addColorStop(1, "#061314");
  pen.fillStyle = housing;
  pen.beginPath();
  pen.moveTo(2, -16);
  pen.lineTo(-24, -15);
  pen.bezierCurveTo(-37, -13, -37, 12, -24, 15);
  pen.lineTo(2, 16);
  pen.fill();
  // A fatter collar at its back, bands round it, and flecks of dirt and moss.
  for (const band of [[-24, 2.2, 0.9], [-14, 1.4, 0.7], [-6, 1, 0.5]]) {
    pen.lineWidth = band[1];
    pen.strokeStyle = "rgba(3, 14, 15, " + band[2] + ")";
    pen.beginPath();
    pen.ellipse(band[0], 0, 5, 15.4, 0, Math.PI / 2, Math.PI * 1.5);
    pen.stroke();
    drawLine(pen, [[band[0] - 2, -13], [band[0] - 4.6, -6]], 0.9, "rgba(140, 196, 160, 0.4)");
  }
  for (let fleck = 0; fleck < 46; fleck += 1) {
    pen.fillStyle = "rgba(4, 20, 18, " + (0.2 + random() * 0.4).toFixed(2) + ")";
    pen.fillRect(-30 + random() * 28, -13 + random() * 25, 0.8 + random() * 2, 0.6 + random());
  }
  pen.restore();
  // The rim, warm in its own light.
  pen.lineWidth = 4.6;
  pen.strokeStyle = "#5e3620";
  pen.beginPath();
  pen.ellipse(337, 204, 15.4, 17, 0.2, 0, Math.PI * 2);
  pen.stroke();
  pen.lineWidth = 1.6;
  pen.strokeStyle = "#c98652";
  pen.beginPath();
  pen.ellipse(337, 204, 14.6, 16.2, 0.2, 1.9, 5.2);
  pen.stroke();
  const bulb = pen.createRadialGradient(336, 203, 1, 337, 204, 14);
  bulb.addColorStop(0, "#fffaf0");
  bulb.addColorStop(0.5, "#ffe0ba");
  bulb.addColorStop(0.85, "#e09a66");
  bulb.addColorStop(1, "#7a4426");
  pen.fillStyle = bulb;
  pen.beginPath();
  pen.ellipse(337, 204, 13, 14.6, 0.2, 0, Math.PI * 2);
  pen.fill();
  pen.lineWidth = 0.8;
  pen.strokeStyle = "rgba(196, 116, 70, 0.7)";
  pen.beginPath();
  pen.ellipse(337, 204, 7, 8, 0.2, 0, Math.PI * 2);
  pen.stroke();
}

// The long vent low on the shell, and the broken panel beside it.
function paintVent(pen, random) {
  const hole = wearOutline(random, [[322, 460], [430, 459], [441, 466], [442, 498], [380, 503], [330, 490]], 2);
  fillShape(pen, hole, "#071719");
  const inside = pen.createLinearGradient(360, 462, 440, 500);
  inside.addColorStop(0, "rgba(40, 66, 74, 0)");
  inside.addColorStop(1, "rgba(52, 82, 88, 0.55)");
  fillShape(pen, [[370, 474], [438, 466], [438, 494], [384, 498]], inside);
  drawLine(pen, [[320, 460], [380, 457.5], [430, 457], [441, 464], [442.5, 499]], 2.4, "#1c453f");
  drawLine(pen, [[322, 458.6], [430, 455.6], [442, 462]], 0.9, "#3a6e5e");
  // Its shadow on the shell, then the barrel.
  pen.fillStyle = "rgba(2, 12, 13, 0.55)";
  pen.beginPath();
  pen.ellipse(256, 440, 82, 17, 0.05, 0, Math.PI * 2);
  pen.fill();
  const barrel = pen.createLinearGradient(0, 394, 0, 448);
  barrel.addColorStop(0, "#3a7a62");
  barrel.addColorStop(0.16, "#2a5e50");
  barrel.addColorStop(0.5, "#153a37");
  barrel.addColorStop(1, "#061416");
  pen.lineCap = "round";
  drawLine(pen, [[199, 419], [302, 424]], 47, barrel);
  // The far end, a turned rim with a dark band before it.
  drawLine(pen, [[299, 402], [305, 423], [300, 446]], 4, "#071a1b");
  drawLine(pen, [[304, 402], [310, 423], [305, 445]], 1.4, "#2c5a4e");
  drawLine(pen, [[266, 398], [271, 421], [267, 445]], 1.6, "rgba(4, 16, 17, 0.8)");
  // The mouth with its slats, some of them bent.
  drawLine(pen, [[200, 419.5], [246, 421]], 39, "#2a5a4e");
  drawLine(pen, [[200, 420], [246, 421.5]], 34, "#0a2022");
  drawLine(pen, [[201, 421], [246, 422]], 30, "#030c0d");
  for (let slat = 0; slat < 10; slat += 1) {
    const across = 189 + slat * 6.9 + random() * 1.4;
    const lean = (random() - 0.5) * 2.6;
    const high = 14 - 5 * Math.pow(Math.abs(slat - 4.5) / 4.5, 3);
    drawLine(pen, [[across, 421 - high], [across + lean, 421 + high]], 2.2, shade([30, 72, 62], 0.5 + random() * 0.6));
    drawLine(pen, [[across - 0.8, 421 - high], [across + lean - 0.8, 418]], 0.8, "rgba(110, 170, 140, 0.45)");
  }
  // Moss along its back, and streaks of dirt.
  for (let tuft = 0; tuft < 240; tuft += 1) {
    const across = 184 + random() * 126;
    const down = 396 + random() * random() * (4 + 22 * smoothStep(240, 256, across)) + (across - 200) * 0.04;
    pen.fillStyle = shade([56, 124, 84], (0.4 + random() * 0.8) * smoothStep(430, 396, down));
    pen.fillRect(across, down, 1 + random() * 2.4, 0.8 + random() * 1.4);
  }
  for (let streak = 0; streak < 14; streak += 1) {
    const across = 254 + random() * 46;
    drawLine(pen, [[across, 400 + random() * 12], [across + 2, 426 + random() * 18]], 0.8 + random() * 1.4, "rgba(3, 14, 15, 0.35)");
  }
}

// Thin roots that hang from the vent in threads, and some that reach over to the panel.
function paintThreads(pen, random) {
  for (let root = 0; root < 44; root += 1) {
    const across = 200 + Math.pow(random(), 0.8) * 108;
    const long = 24 + random() * random() * 150;
    const sway = (random() - 0.5) * 18;
    const points = [];
    for (let step = 0; step <= 6; step += 1) {
      const share = step / 6;
      points.push([across + sway * share * share + Math.sin(step * 1.4 + root) * 1.6, 441 + long * share]);
    }
    drawLine(pen, points, 0.5 + random() * random() * 2, "rgba(" + Math.round(56 + random() * 30) + ", " + Math.round(112 + random() * 34) + ", " + Math.round(114 + random() * 30) + ", " + (0.2 + random() * 0.42) + ")");
  }
  for (let root = 0; root < 9; root += 1) {
    const sag = random() * 14;
    drawLine(pen, [[286 + root * 3, 440 + random() * 4], [330, 454 + sag + root * 2], [384 + root * 5, 466 + sag + root * 3], [446 + random() * 18, 480 + random() * 30]], 0.5 + random(), "rgba(66, 118, 124, " + (0.24 + random() * 0.3) + ")");
  }
}

/* ------------------------------------------------------------------ */
/* The porch                                                            */
/* ------------------------------------------------------------------ */

// One old board through four corners (left top, right top, right foot, left foot): worn
// edges, a split end, grain and wet stains.
function paintBoard(pen, random, corners, colour, tone) {
  const [leftTop, rightTop, rightFoot, leftFoot] = corners;
  const outline = [];
  // The place `down` of the way along the board and `side` of the way over it.
  function placeOn(side, down) {
    const above = [leftTop[0] + (rightTop[0] - leftTop[0]) * side, leftTop[1] + (rightTop[1] - leftTop[1]) * side];
    const below = [leftFoot[0] + (rightFoot[0] - leftFoot[0]) * side, leftFoot[1] + (rightFoot[1] - leftFoot[1]) * side];
    return [above[0] + (below[0] - above[0]) * down, above[1] + (below[1] - above[1]) * down];
  }
  for (let step = 0; step <= 4; step += 1) {
    outline.push(placeOn(step / 4, (random() - 0.35) * 0.05));
  }
  for (let step = 1; step <= 9; step += 1) {
    outline.push(placeOn(1 + (random() - 0.5) * 0.2, step / 10));
  }
  for (let step = 0; step <= 4; step += 1) {
    outline.push(placeOn(1 - step / 4, 1 - random() * 0.05));
  }
  for (let step = 1; step <= 9; step += 1) {
    outline.push(placeOn((random() - 0.5) * 0.2, 1 - step / 10));
  }
  const tint = pen.createLinearGradient(leftTop[0], leftTop[1], leftFoot[0], leftFoot[1]);
  tint.addColorStop(0, shade(colour, tone * 1.25));
  tint.addColorStop(0.3 + random() * 0.3, shade(colour, tone * (0.7 + random() * 0.4)));
  tint.addColorStop(1, shade(colour, tone * 0.45));
  fillShape(pen, outline, tint);
  for (let grain = 0; grain < 7; grain += 1) {
    const side = 0.08 + random() * 0.84;
    const from = random() * 0.7;
    const to = from + 0.15 + random() * 0.5;
    let ink = "rgba(2, 10, 11, " + (0.25 + random() * 0.4) + ")";
    if (random() < 0.3) {
      ink = shade(colour, tone * 1.5);
    }
    drawLine(pen, [placeOn(side, from), placeOn(side + (random() - 0.5) * 0.16, (from + to) / 2), placeOn(side, Math.min(1, to))], 0.5 + random() * 0.7, ink);
  }
  drawLine(pen, [placeOn(0.05, 0.03), placeOn(0.05, 0.4 + random() * 0.4)], 0.7, shade(colour, tone * 1.8));
}

// What shows through the round door: a curved wall of worn panels with pipes along it, in
// dim amber light from the left, and a dirty floor.
function paintRoom(pen, random) {
  const room = pen.createLinearGradient(692, 0, 766, 0);
  room.addColorStop(0, "#5c4430");
  room.addColorStop(0.24, "#7a5a40");
  room.addColorStop(0.36, "#4e3f2c");
  room.addColorStop(0.75, "#3a3022");
  room.addColorStop(1, "#1c1812");
  pen.fillStyle = room;
  pen.fillRect(676, 498, 96, 120);
  // Pipes and thin upright strips crowd together on the left, where the wall turns away.
  for (const strip of [[697, 2.4, 0.6], [701, 1.4, 0.35], [704, 3, 0.7], [709, 1.6, 0.4], [712, 1.2, 0.3]]) {
    drawLine(pen, [[strip[0], 512], [strip[0] - 2, 552], [strip[0] - 1, 582]], strip[1], "rgba(196, 146, 112, " + (strip[2] * (0.6 + random() * 0.4)).toFixed(2) + ")");
    drawLine(pen, [[strip[0] + strip[1] * 0.7, 508], [strip[0] + strip[1] * 0.7 - 2, 552], [strip[0] + strip[1] * 0.7 - 1, 582]], 1, "rgba(20, 14, 11, 0.75)");
  }
  // One great plate behind them, stained and mossy.
  for (let stain = 0; stain < 420; stain += 1) {
    const across = 714 + random() * 54;
    const down = 506 + random() * 74;
    pen.fillStyle = "rgba(" + Math.round(24 + random() * 74) + ", " + Math.round(24 + random() * 56) + ", " + Math.round(16 + random() * 28) + ", " + (0.05 + random() * 0.18).toFixed(2) + ")";
    pen.beginPath();
    pen.ellipse(across, down, 0.8 + random() * 4, 0.8 + random() * 4, 0, 0, Math.PI * 2);
    pen.fill();
  }
  // A dark cloth or sheet of rot hangs from the roof on the far side.
  const dark = pen.createLinearGradient(734, 0, 762, 0);
  dark.addColorStop(0, "rgba(12, 11, 9, 0)");
  dark.addColorStop(0.35, "rgba(12, 11, 9, 0.72)");
  dark.addColorStop(1, "rgba(12, 11, 9, 0.5)");
  fillShape(pen, [[730, 500], [770, 500], [768, 578], [757, 570], [750, 548], [745, 552], [738, 528]], dark);
  // Shade gathers under the round roof.
  const above = pen.createLinearGradient(0, 502, 0, 544);
  above.addColorStop(0, "rgba(10, 12, 10, 0.9)");
  above.addColorStop(1, "rgba(10, 12, 10, 0)");
  pen.fillStyle = above;
  pen.fillRect(676, 498, 96, 60);
  // The floor, its far edge lost in dirt.
  const floor = pen.createLinearGradient(690, 0, 766, 0);
  floor.addColorStop(0, "#8c6240");
  floor.addColorStop(0.5, "#68492f");
  floor.addColorStop(1, "#241a12");
  fillShape(pen, [[676, 590], [704, 580], [720, 577], [746, 577], [772, 586], [772, 618], [676, 618]], floor);
  drawLine(pen, [[690, 586], [704, 580.5], [720, 577.5], [746, 577.5], [768, 584]], 2.4, "rgba(14, 10, 8, 0.7)");
  for (let board = 0; board < 6; board += 1) {
    const down = 582 + board * 5 + random() * 2;
    drawLine(pen, [[684, down + 3], [720, down], [768, down + 2]], 0.7, "rgba(16, 11, 8, " + (0.25 + random() * 0.35).toFixed(2) + ")");
  }
  for (let litter = 0; litter < 40; litter += 1) {
    pen.fillStyle = "rgba(20, 14, 10, " + (0.3 + random() * 0.4).toFixed(2) + ")";
    pen.fillRect(686 + random() * 74, 581 + random() * 26, 1 + random() * 6, 0.8 + random());
  }
  // The near edge of the doorway stands before it all, black.
  fillShape(pen, [[676, 498], [712, 498], [701, 516], [695, 542], [692, 572], [686, 604], [676, 604]], "#081414");
}

// The crooked plank porch with the round lit door in it.
function paintPorch(pen, random) {
  const wood = [30, 48, 42];
  fillShape(pen, wearOutline(random, [[608, 460], [690, 446], [800, 462], [796, 600], [780, 616], [690, 624], [630, 614]], 4), "#051214");
  // The wall: boards that lean their own ways, with gaps between them.
  let across = 612;
  while (across < 794) {
    const wide = 6 + random() * 9;
    const high = 456 + random() * 12;
    const lean = (random() - 0.5) * 9;
    const foot = 604 + random() * 14;
    let colour = wood;
    if (random() < 0.45) {
      colour = [44, 40, 31];
    }
    paintBoard(pen, random, [[across, high], [across + wide, high + (random() - 0.5) * 6], [across + wide + lean - 1, foot], [across + lean + 1, foot + (random() - 0.5) * 8]], colour, 0.2 + random() * 0.24);
    across += wide + random() * random() * 7 - 1;
  }
  // Torn light between two of them.
  fillShape(pen, [[641, 484], [645, 480], [644, 498], [642, 512], [640, 530], [637, 508]], "rgba(168, 108, 72, 0.7)");
  fillShape(pen, [[650, 506], [652, 500], [652, 520], [650, 528]], "rgba(150, 96, 66, 0.45)");
  pen.save();
  pen.beginPath();
  pen.ellipse(726, 556, 38, 50, 0.1, 0, Math.PI * 2);
  pen.clip();
  paintRoom(pen, random);
  pen.restore();
  const glow = pen.createRadialGradient(730, 560, 14, 730, 560, 92);
  glow.addColorStop(0, "rgba(196, 136, 88, 0.14)");
  glow.addColorStop(1, "rgba(150, 90, 60, 0)");
  pen.fillStyle = glow;
  pen.fillRect(630, 460, 190, 190);
  // The thick ring round it: dark steel, with a thin worn lip on the far side where the
  // light from inside catches it.
  pen.lineCap = "butt";
  let turn = 0;
  while (turn < Math.PI * 2) {
    const piece = 0.12 + random() * 0.5;
    pen.lineWidth = 7 + random() * 3;
    pen.strokeStyle = shade([20, 40, 38], 0.4 + random() * 0.25 + 0.35 * Math.max(0, -Math.sin(turn + 0.6)));
    pen.beginPath();
    pen.ellipse(726, 556, 42, 54, 0.1, turn, turn + piece + 0.04);
    pen.stroke();
    turn += piece;
  }
  turn = -0.95;
  while (turn < 0.98) {
    const piece = 0.05 + random() * 0.3;
    const lit = Math.min(1, 1.1 - 0.7 * Math.abs(turn)) * (0.45 + random() * 0.5);
    for (const lip of [[37.6, 2.4, 1], [33.4, 1, 0.55]]) {
      pen.lineWidth = lip[1] * (0.7 + random() * 0.5);
      pen.strokeStyle = "rgba(196, 146, 108, " + (lit * lip[2]).toFixed(2) + ")";
      pen.beginPath();
      pen.ellipse(726, 556, lip[0], lip[0] + 12, 0.1, turn, turn + piece);
      pen.stroke();
    }
    turn += piece + random() * 0.05;
  }
  pen.lineCap = "round";
  // Posts, and a roof of broken boards laid one over another.
  paintBoard(pen, random, [[682, 448], [694, 450], [686, 622], [675, 620]], wood, 0.72);
  paintBoard(pen, random, [[800, 464], [808, 466], [788, 606], [779, 604]], wood, 0.6);
  paintBoard(pen, random, [[768, 466], [773, 466], [800, 520], [797, 524]], wood, 0.5);
  for (const board of [[[602, 462], [640, 448], 8], [[624, 455], [704, 440], 9], [[656, 444], [748, 450], 10], [[700, 438], [796, 456], 8], [[742, 449], [824, 466], 7], [[772, 446], [812, 458], 5], [[800, 460], [830, 474], 4]]) {
    const [from, to, thick] = board;
    paintBoard(pen, random, [[from[0], from[1] + thick], [from[0], from[1]], [to[0], to[1]], [to[0] + 2, to[1] + thick]], [28, 54, 48], 0.5 + random() * 0.4);
  }
  // Rags of moss and rot hanging from the eaves.
  for (let rag = 0; rag < 60; rag += 1) {
    const place = 606 + random() * 214;
    const down = stepBetween([[606, 464], [660, 454], [700, 450], [760, 458], [826, 474]], place);
    drawLine(pen, [[place, down], [place + (random() - 0.5) * 3, down + 3 + random() * random() * 22]], 0.8 + random() * 1.4, shade([26, 62, 50], 0.35 + random() * 0.6));
  }
}

/* ------------------------------------------------------------------ */
/* The whole hut                                                        */
/* ------------------------------------------------------------------ */

// Short sprouts along the back of something that runs through `points`, in uneven groups.
function paintSprouts(pen, random, tile, points, count, colour) {
  for (let sprout = 0; sprout < count; sprout += 1) {
    const share = random() * (points.length - 1);
    const index = Math.floor(share);
    const across = points[index][0] + (points[index + 1][0] - points[index][0]) * (share - index);
    const down = points[index][1] + (points[index + 1][1] - points[index][1]) * (share - index);
    const thick = smoothStep(0.44, 0.7, noiseAt(tile, across * 1.4, 61));
    if (random() < thick) {
      const tall = 2 + random() * 6 * thick;
      drawLine(pen, [[across, down + 2], [across + (random() - 0.5) * 3, down - tall * 0.6], [across + (random() - 0.5) * 7, down - tall]], 0.6 + random() * 0.8, shade(colour, 0.45 + random() * 0.8));
    }
  }
}

// The black wood behind the hut, with trunks standing in it.
function paintWoodBehind(picture, random, scale, tile) {
  const { pen } = picture;
  const wood = pen.createLinearGradient(0, -400, 0, 640);
  wood.addColorStop(0, "#16393c");
  wood.addColorStop(0.45, "#0f2c2f");
  wood.addColorStop(1, "#071719");
  fillShape(pen, [[-1300, 670], [-1300, -400], [330, -400], [372, -200], [404, -60], [452, 40], [480, 100], [400, 300], [300, 670]], wood);
  for (let crown = 0; crown < 60; crown += 1) {
    paintCrown(pen, random, [-1300 + random() * 1620, -390 + random() * 720, 60 + random() * 80, 24 + random() * 30], null, [24, 66, 62], 0.5 + random() * 0.7);
  }
  const surface = openSurface(picture, scale);
  const far = Object.assign({}, BARK, { haze: [14, 42, 45], hazeShare: 0.4 });
  for (const root of [[[-1240, -400, 90], [-1200, 0, 80], [-1240, 400, 110], [-1210, 690, 190]], [[-820, -400, 60], [-860, 0, 54], [-800, 360, 70], [-840, 690, 130]], [[-480, -400, 110], [-440, -40, 90], [-500, 330, 110], [-440, 690, 200]], [[-190, -400, 50], [-160, 0, 44], [-210, 340, 56], [-170, 690, 110]], [[-300, 690, 60], [-400, 480, 46], [-470, 330, 50], [-470, 200, 40]], [[-620, 690, 40], [-540, 560, 44], [-490, 400, 50], [-480, 280, 30]]]) {
    addRoot(surface, tile, root, 0.6, far);
  }
  closeSurface(picture, surface);
}

// How brightly the roots on the hut are lit: a pool of moonlight on the old trunk on the
// left, dim over the top, black toward the foot and the far side.
function rootLight(across, down) {
  const pool = Math.exp(-Math.pow((across - 40) / 90, 2) - Math.pow((down - 200) / 170, 2));
  return (0.5 + 0.62 * pool) * (1 - 0.75 * smoothStep(360, 560, down)) * (1 - 0.3 * smoothStep(430, 620, across));
}

// How brightly the thin root beside the old trunk is lit: less and less toward its foot.
function footLight(across, down) {
  return 0.6 * (1 - 0.88 * smoothStep(410, 580, down));
}

// How brightly the far side of the shell is lit: hardly at all, and black lower down.
function sideLight(across, down) {
  return 0.66 * (1 - 0.86 * smoothStep(270, 430, down));
}

// The hut under its tree.
export function paintHut(random, scale, tile) {
  const picture = openPicture(-1300, -400, 850, 670, scale);
  const { pen } = picture;
  paintWoodBehind(picture, random, scale, tile);
  let surface = openSurface(picture, scale);
  addShell(surface, tile);
  closeSurface(picture, surface);
  paintWindowHoles(pen, random);
  paintVent(pen, random);

  // The window's frame: rusty struts, and the heavy rail under it.
  surface = openSurface(picture, scale);
  const warmSteel = Object.assign({}, STEEL, { wood: [[20, 16, 12], [150, 122, 74]], mossy: 0.3 });
  const mossySteel = Object.assign({}, STEEL, { mossy: 0.72, rough: 0.3 });
  const beams = [
    [[[284, 158, 8], [390, 164, 10], [470, 171, 9], [540, 183, 8]], 0.62, mossySteel],
    [[[331, 240, 9], [350, 264, 9], [374, 292, 9]], 0.95, warmSteel],
    [[[386, 293, 10], [460, 242, 10], [542, 186, 10]], 0.72, STEEL],
    [[[536, 184, 8], [572, 218, 8], [604, 262, 8]], 0.46, STEEL],
    [[[420, 210, 3], [408, 198, 7], [392, 203, 6], [372, 209, 3]], 0.55, BARK],
    [[[166, 226, 13], [280, 232, 15], [420, 244, 15], [606, 262, 13]], 0.95, mossySteel],
  ];
  for (const beam of beams) {
    addRoot(surface, tile, beam[0], beam[1], beam[2]);
  }
  // The great mass of roots that hugs the far side of the shell, down behind the porch.
  const flank = Object.assign({}, BARK, { mossy: 0.44, grooves: 1.2, twist: 0.2 });
  for (const root of [
    [[600, 130, 40], [660, 200, 74], [692, 290, 92], [706, 380, 96], [726, 460, 96], [742, 540, 90]],
    [[620, 200, 30], [662, 280, 46], [678, 370, 48], [688, 470, 46]],
    [[650, 180, 20], [702, 256, 30], [730, 346, 30], [750, 430, 30], [776, 500, 26]],
  ]) {
    addRoot(surface, tile, root, sideLight, flank);
  }
  closeSurface(picture, surface);
  // The rail is warm under the lamp.
  const warm = pen.createRadialGradient(340, 232, 4, 340, 236, 74);
  warm.addColorStop(0, "rgba(236, 160, 84, 0.62)");
  warm.addColorStop(1, "rgba(190, 120, 60, 0)");
  pen.save();
  pen.beginPath();
  pen.rect(262, 228, 160, 18);
  pen.clip();
  pen.globalCompositeOperation = "overlay";
  pen.fillStyle = warm;
  pen.fillRect(262, 220, 160, 40);
  pen.globalCompositeOperation = "source-over";
  pen.globalAlpha = 0.45;
  pen.fillRect(262, 220, 160, 40);
  pen.restore();
  paintSprouts(pen, random, tile, [[170, 221], [280, 226], [420, 237], [606, 256]], 420, [58, 134, 92]);
  paintLamp(pen, random);
  paintThreads(pen, random);
  paintPorch(pen, random);

  // The great post beside the porch, then the arch of the shell and the tree's roots over
  // everything.
  paintBoard(pen, random, [[553, 374], [570, 372], [602, 616], [584, 622]], [22, 58, 56], 0.66);
  paintBoard(pen, random, [[568, 372], [598, 376], [622, 612], [600, 620]], [16, 44, 44], 0.6);
  surface = openSurface(picture, scale);
  const arch = Object.assign({}, STEEL, { mossy: 0.8, rough: 0.3 });
  const lying = Object.assign({}, BARK, { mossy: 0.42, twist: 0.2 });
  const mossyRoot = Object.assign({}, BARK, { mossy: 0.66 });
  const bareRoot = Object.assign({}, BARK, { mossy: 0.14, grooves: 1.3, wood: [[6, 24, 24], [92, 158, 146]] });
  const scar = Object.assign({}, BARK, { mossy: 0.34, rough: 0.8, shadow: 0.2 });
  const roots = [
    // The frame round the window, and what holds the shell up on its left.
    [[[186, 228, 9], [222, 184, 11], [246, 162, 11]], 0.95, arch],
    [[[244, 164, 13], [290, 130, 17], [370, 108, 19], [470, 106, 21], [540, 130, 23], [592, 184, 25], [626, 262, 26], [644, 340, 26], [648, 400, 24], [650, 450, 20]], sideLight, arch],
    // Roots lying over the top of it.
    [[[210, 118, 16], [300, 76, 34], [400, 58, 46], [490, 70, 48], [560, 108, 46], [622, 170, 44], [668, 236, 38], [694, 300, 24], [704, 340, 6]], 0.6, mossyRoot],
    [[[596, 238, 14], [640, 252, 26], [676, 262, 28], [694, 272, 14]], 0.62, mossyRoot],
    [[[548, 98, 18], [568, 84, 30], [600, 80, 38], [634, 96, 38], [648, 124, 28], [650, 146, 10]], 0.86, bareRoot],
    [[[566, 92, 9], [604, 112, 14], [634, 120, 9]], 0.8, bareRoot],
    [[[560, 120, 20], [604, 156, 20], [640, 184, 17], [674, 200, 14], [694, 224, 9], [703, 262, 3]], 0.74, mossyRoot],
    [[[604, 126, 5], [650, 144, 4], [690, 158, 3], [724, 172, 1.6]], 0.8, bareRoot],
    // The trunk, spreading as it comes down.
    [[[330, -420, 220], [346, -240, 206], [326, -120, 216], [318, -40, 190], [330, 30, 110], [350, 60, 40]], 0.56, Object.assign({}, lying, { mossy: 0.36, twist: 0.9 })],
    [[[330, -160, 90], [260, -40, 100], [190, 20, 90], [120, 64, 60], [50, 70, 30]], 0.56, Object.assign({}, lying, { twist: 1.2 })],
    [[[340, -120, 90], [300, -10, 96], [240, 50, 70], [176, 90, 40], [130, 100, 12]], 0.58, Object.assign({}, lying, { twist: 1.2 })],
    [[[250, -260, 60], [236, -110, 70], [200, 0, 74], [130, 60, 60], [60, 86, 40]], 0.56, lying],
    [[[400, -200, 60], [420, -60, 72], [456, 14, 66], [512, 56, 48], [580, 92, 22]], 0.56, lying],
    [[[330, -90, 50], [330, 0, 60], [368, 44, 54], [440, 70, 34], [500, 84, 14]], 0.6, mossyRoot],
    [[[120, 30, 50], [220, 36, 54], [310, 60, 46], [380, 74, 20]], 0.5, lying],
    [[[180, 10, 70], [134, 74, 54], [142, 132, 38], [134, 196, 28], [104, 226, 16], [92, 214, 8]], 0.56, lying],
    [[[284, -40, 30], [274, 20, 25], [266, 70, 19], [262, 106, 13], [250, 142, 3]], 1.15, mossyRoot],
    // The old trunk on the left, with bare scars on it.
    [[[-30, -260, 120], [-6, -60, 96], [22, 50, 70], [30, 150, 58], [38, 220, 60], [70, 286, 70], [98, 340, 72], [96, 410, 60], [112, 480, 44], [150, 540, 30], [176, 576, 12]], rootLight, Object.assign({}, BARK, { mossy: 0.84, grooves: 0.8 })],
    [[[24, 180, 14], [40, 226, 22], [70, 268, 24], [92, 290, 10]], 0.6, scar],
    [[[112, 330, 12], [124, 372, 18], [118, 420, 14], [122, 460, 6]], 0.5, scar],
    [[[78, 330, 24], [58, 400, 34], [70, 470, 30], [54, 540, 22], [36, 630, 6]], footLight, mossyRoot],
    // Broken roots that lean against the porch on the water's side.
    [[[806, 486, 6], [818, 528, 9], [826, 566, 8], [842, 618, 3]], 0.12, lying],
    [[[800, 520, 5], [812, 560, 8], [828, 590, 7], [845, 606, 2]], 0.14, lying],
    [[[838, 556, 3], [820, 574, 6], [804, 598, 7], [790, 622, 4]], 0.1, lying],
    // A black one in front.
    [[[-160, 290, 40], [-60, 334, 36], [20, 366, 31], [70, 430, 27], [106, 510, 26], [160, 566, 20], [236, 592, 8]], 0.14, lying],
  ];
  for (const root of roots) {
    addRoot(surface, tile, root[0], root[1], root[2]);
  }
  closeSurface(picture, surface);
  paintSprouts(pen, random, tile, [[250, 146], [290, 121], [370, 98], [470, 95], [545, 118], [600, 180]], 420, [56, 136, 94]);
  paintSprouts(pen, random, tile, [[300, 60], [400, 36], [490, 46], [566, 88]], 200, [40, 100, 80]);

  // Plants that have taken hold, with their leaf tips going rusty.
  const leafy = [48, 128, 88];
  for (const plant of [[362, 386, 58, 6, -1.4, 1.2, 1], [390, 402, 26, 5, -0.6, 1.6, 1.2], [224, 274, 38, 5, -1.3, 1.3, 1], [410, 206, 24, 5, 0.1, 1.6, 0.7], [292, 326, 34, 5, -1.4, 1.2, 0.8], [460, 566, 50, 6, -1.4, 1.5, 0.62], [146, 470, 60, 5, -0.1, 1.7, 0.85], [130, 524, 74, 5, 0.6, 1.9, 0.9]]) {
    paintRosette(pen, random, [plant[0], plant[1]], plant[2], plant[3], [plant[4], plant[5]], [leafy[0] * plant[6], leafy[1] * plant[6], leafy[2] * plant[6]]);
  }
  for (const plant of [[430, 58, 50, 8, -1.6, 1.5], [494, 54, 36, 7, -1.3, 1.6], [740, 316, 42, 6, -0.9, 2], [772, 436, 44, 7, -0.7, 1.9], [800, 560, 40, 6, -0.1, 1.9]]) {
    paintRosette(pen, random, [plant[0], plant[1]], plant[2], plant[3], [plant[4], plant[5]], [26, 76, 68]);
  }
  for (let weed = 0; weed < 26; weed += 1) {
    const across = 160 + random() * 420;
    paintBlades(pen, random, [across, 590 + random() * 40], 16 + random() * 30, 6, [-1.1, 1.1], [18, 52 + random() * 16, 50]);
  }
  // It sinks into black shade and mist at its foot.
  const foot = pen.createLinearGradient(0, 560, 0, 668);
  foot.addColorStop(0, "rgba(6, 22, 26, 0)");
  foot.addColorStop(1, "rgba(16, 48, 56, 0.85)");
  pen.globalCompositeOperation = "source-atop";
  pen.fillStyle = foot;
  pen.fillRect(-1300, 560, 2150, 110);
  pen.globalCompositeOperation = "source-over";
  return finishPicture(picture, 0, VEIL_COLOUR);
}

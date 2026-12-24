// Fishing: what lies far across the creek at the Forgotten Shore (see
// ponds/forgotten-shore.js): the funnel ship, the long deckhouse with its torn tin
// roofs and tall mast, the twin-towered ruin in the haze behind them, and the
// sandstone cliffs along the shore on the right.
//
// The wrecks are laid out in a close-up of the drawing (see closeUp()).

import { fillShape, drawLine, finishPicture, openPicture } from "../scene-paintings.js";
import { noiseAt, stepBetween } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";
import { closeUp, hangCable, hazed, paintBush, paintDune, paintPole, paintStack, paintTuft, skinShape, steelOf } from "./forgotten-shore-stuff.js";

// The close-up that the wrecks and the ruin are laid out in.
const near = closeUp(716.7, 275, 3.6);

// The colours of the wrecks: old paint, rust, and steel that has lost both.
const PALE_PAINT = [196, 168, 148];
const RUST = [128, 72, 48];
const DARK_STEEL = [62, 58, 62];

/* ------------------------------------------------------------------ */
/* The cliffs                                                           */
/* ------------------------------------------------------------------ */

// A sandstone cliff in the haze, from its top edge `crest` down to `foot`: thin beds
// along it, worn into ledges, buttresses lit from the left, and scree at its foot.
function paintCliff(picture, scale, tile, crest, foot, colour, haze, seed) {
  // The top edge drops in steps where a bed has broken away.
  const edge = [];
  for (let across = crest[0][0]; across <= crest[crest.length - 1][0]; across += 5) {
    const worn = noiseAt(tile, across * 0.55 + seed, seed * 3) * 5;
    const step = Math.floor(worn) + smoothStep(0.7, 1, worn - Math.floor(worn));
    edge.push([across, stepBetween(crest, across) + (step - 2.5) * 4.4]);
  }
  const outline = edge.concat([[edge[edge.length - 1][0], foot], [edge[0][0], foot]]);
  skinShape(picture, scale, tile, outline, 1.4, (across, down) => {
    const below = down - stepBetween(crest, across);
    const dip = down + (noiseAt(tile, across * 0.17 + seed, 40 + seed) - 0.5) * 26;
    // The difference of two places keeps the grain and drops the broad patches, which
    // would come back in bands where the tile repeats.
    const grainAcross = across * 3.7 + down * 1.6;
    const grainDown = down * 3.9 - across * 1.3 + seed;
    const grain = noiseAt(tile, grainAcross, grainDown) - noiseAt(tile, grainAcross + 4, grainDown + 5);
    const rough = noiseAt(tile, across * 1.6 + down * 0.6 + seed, down * 1.7 - across * 0.5);
    // Thin beds, and the thick ones that stand out as steep walls between slopes.
    const bed = noiseAt(tile, seed + across * 0.3, dip * 2.2 + (rough - 0.5) * 8) - noiseAt(tile, seed + across * 0.3, dip * 2.2 + (rough - 0.5) * 8 - 5);
    const mass = noiseAt(tile, seed + 50 + across * 0.12, dip * 0.86) + (rough - 0.5) * 0.12;
    const steep = smoothStep(0.45, 0.52, mass);
    const lip = steep * smoothStep(0.56, 0.47, mass);
    // Buttresses and the gullies between them, brighter where they face the sun.
    const wander = across * 0.62 + (rough - 0.5) * 5 + down * 0.12 + seed;
    const out = noiseAt(tile, wander, dip * 0.55 + seed);
    const next = noiseAt(tile, wander + 1.6, dip * 0.55 + seed);
    const joint = Math.abs(noiseAt(tile, across * 1.5 + seed + mass * 24, down * 0.42 + 40) - 0.5);
    let tone = 0.86 - 0.36 * steep + (next - out) * (1.2 + 1.8 * steep) - 1.3 * bed + 0.9 * grain;
    tone += 0.2 * lip;
    tone -= 0.24 * steep * smoothStep(0.03, 0.006, joint);
    tone += 0.16 * smoothStep(7, 0, below);
    // Scree lies smoother at the foot.
    tone += (0.74 - tone) * smoothStep(foot - 34, foot, down) * 0.55;
    tone = Math.max(0.12, tone);
    // The nearer the open sea, the deeper it is lost in the haze.
    const thick = haze + 0.2 * smoothStep(1780, 1540, across) + 0.08 * smoothStep(foot - 60, foot, down);
    return [colour[0] * tone * (1 - thick) + 146 * thick, colour[1] * tone * (1 - thick) + 163 * thick, colour[2] * tone * (1 - thick) + 168 * thick];
  });
}

/* ------------------------------------------------------------------ */
/* The ruin                                                             */
/* ------------------------------------------------------------------ */

// One round, ribbed tower of the ruin inside `points`. It is as wide as from `left` to
// `right`, and its bands of plates are `rings` apart.
function paintTower(picture, scale, tile, points, left, right, rings) {
  const sides = near([[left, 0], [right, 0]]);
  const middle = (sides[0][0] + sides[1][0]) / 2;
  const half = (sides[1][0] - sides[0][0]) / 2;
  skinShape(picture, scale, tile, near(points), 1.3, (across, down) => {
    const aside = Math.max(-1, Math.min(1, (across - middle) / half));
    const facing = Math.sqrt(1 - aside * aside);
    const band = Math.floor(down / rings + 0.13 * Math.sin(down * 0.4));
    const rib = noiseAt(tile, Math.asin(aside) * 34 + middle, band * 23 + down * 0.3);
    const edge = Math.abs(down / rings + 0.13 * Math.sin(down * 0.4) - band);
    const stain = noiseAt(tile, across * 1.8 + 40, down * 0.5);
    const grain = noiseAt(tile, across * 4.4, down * 4.2);
    let tone = 0.06 + 0.5 * Math.max(0, facing * 0.7 - aside * 0.62) + 0.66 * rib + 0.4 * (grain - 0.5) + 0.12;
    tone *= 0.6 + 0.4 * smoothStep(0.02, 0.16, edge) * smoothStep(1, 0.9, edge);
    const rust = smoothStep(0.44, 0.72, stain);
    const haze = 0.5;
    return [(150 + 34 * rust) * tone * (1 - haze) + 143 * haze, (132 - 16 * rust) * tone * (1 - haze) + 160 * haze, (132 - 40 * rust) * tone * (1 - haze) + 168 * haze];
  });
}

// The twin-towered ruin, its pipes and its broken scaffolding, pale in the haze.
function paintRuin(picture, scale, tile, random) {
  const { pen } = picture;
  const steel = [86, 84, 90];
  // Chimneys, pipes and frames along the skyline.
  for (let pipe = 0; pipe < 40; pipe += 1) {
    const across = 1040 + random() * 290;
    const top = 416 - random() * random() * 56 * (1 - Math.abs(across - 1150) / 260);
    const wide = 1 + random() * random() * 8;
    const haze = 0.72 + random() * 0.14;
    fillShape(pen, [[across, 470], [across + random() * 0.8, top], [across + wide * 0.5, top - random() * 3], [across + wide, top + random() * 2], [across + wide + random(), 470]], hazed(steel, haze));
    if (wide > 3) {
      drawLine(pen, [[across + wide * 0.25, top + 2], [across + wide * 0.25, 470]], wide * 0.2, hazed([188, 168, 154], haze));
    }
  }
  for (const mast of [[1222, 480, 1204, 312, 6], [1212, 480, 1208, 380, 12], [1674, 480, 1670, 240, 16], [1690, 480, 1684, 330, 14], [1376, 300, 1376, 214, 3], [1386, 300, 1386, 222, 3], [1642, 300, 1640, 216, 3], [1628, 300, 1630, 224, 3]]) {
    const ends = near([[mast[0], mast[1]], [mast[2], mast[3]]]);
    drawLine(pen, ends, mast[4] / 3.6, hazed(steel, 0.68));
  }
  // The works that the towers stand on.
  const base = steelOf(tile, { paint: [150, 142, 138], rust: [128, 86, 70], rusty: 0.5, top: 350, seams: 9, light: 0.92, haze: 0.66, seed: 31 });
  skinShape(picture, scale, tile, near([[1340, 700], [1344, 284], [1372, 282], [1376, 322], [1410, 292], [1484, 290], [1486, 330], [1540, 334], [1542, 312], [1640, 306], [1644, 356], [1698, 350], [1702, 420], [1770, 414], [1772, 700]]), 1.1, base);
  paintTower(picture, scale, tile, [[1420, 330], [1408, 300], [1404, 206], [1418, 184], [1446, 178], [1448, 146], [1456, 138], [1478, 140], [1484, 152], [1486, 330]], 1400, 1488, 8.5);
  paintTower(picture, scale, tile, [[1540, 330], [1538, 150], [1550, 140], [1576, 142], [1586, 160], [1604, 172], [1626, 206], [1628, 318], [1620, 330]], 1534, 1632, 9.6);
  // The bridge between their tops, with the ends of its beams.
  skinShape(picture, scale, tile, near([[1470, 152], [1500, 156], [1548, 150], [1548, 178], [1520, 182], [1500, 180], [1480, 184]]), 0.7, steelOf(tile, { paint: [96, 92, 96], rust: [96, 66, 58], rusty: 0.5, top: 316, seams: 4, light: 0.8, haze: 0.56, seed: 12 }));
  // Pipes that climb the towers, and a ladder.
  for (const pipe of [[1430, 184, 326], [1462, 142, 330], [1476, 146, 330], [1552, 146, 330], [1590, 168, 320], [1612, 190, 316]]) {
    const ends = near([[pipe[0], pipe[1]], [pipe[0] - 2, pipe[2]]]);
    drawLine(pen, ends, 0.9, hazed([62, 62, 72], 0.46));
    drawLine(pen, [[ends[0][0] - 0.9, ends[0][1]], [ends[1][0] - 0.9, ends[1][1]]], 0.5, hazed([190, 164, 152], 0.5));
  }
  // Stairs, landings and stays.
  for (let step = 0; step < 15; step += 1) {
    const level = 196 + step * 9 + random() * 4;
    const from = 1366 + random() * 26;
    drawLine(pen, near([[from, level], [from + 26 + random() * 34, level + (random() - 0.5) * 10]]), 0.45 + random() * 0.4, hazed(steel, 0.6));
    drawLine(pen, near([[1606 + random() * 16, level], [1640 + random() * 8, level + (random() - 0.5) * 12]]), 0.45 + random() * 0.4, hazed(steel, 0.6));
  }
  for (let hole = 0; hole < 26; hole += 1) {
    const place = near([[1350 + random() * 400, 330 + random() * 130]])[0];
    fillShape(pen, [place, [place[0] + 1.2 + random() * 3, place[1]], [place[0] + 1 + random() * 3, place[1] + 2 + random() * 4], [place[0], place[1] + 2 + random() * 4]], hazed(steel, 0.62 + random() * 0.14));
  }
}

/* ------------------------------------------------------------------ */
/* The funnel ship                                                      */
/* ------------------------------------------------------------------ */

// Junk on a roof or deck between two places in the close-up: boxes, vents, bent rods.
function paintJunk(pen, random, from, to, count, haze) {
  for (let piece = 0; piece < count; piece += 1) {
    const share = random();
    const place = near([[from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share]])[0];
    const tone = 52 + random() * 36;
    const colour = [tone * 1.1, tone, tone];
    if (random() < 0.4) {
      drawLine(pen, [[place[0], place[1] + 1], [place[0] + (random() - 0.5) * 4, place[1] - 2 - random() * 7]], 0.6 + random() * 0.5, hazed(colour, haze));
    } else {
      const wide = 1 + random() * 3;
      const tall = 1 + random() * 3.6;
      fillShape(pen, [[place[0], place[1] + 1], [place[0] + random() * 0.8, place[1] - tall], [place[0] + wide, place[1] - tall + random()], [place[0] + wide + random() * 0.6, place[1] + 1]], hazed(colour, haze));
    }
  }
}

// A round window in a thick rim, with rust below it.
function paintPort(pen, across, down, size, haze) {
  const place = near([[across, down]])[0];
  drawLine(pen, [[place[0], place[1]], [place[0] + 0.3, place[1] + size * 2.6]], size * 0.7, hazed([92, 58, 46], haze + 0.12));
  for (const ring of [[1.3, [92, 80, 76]], [0.9, [26, 24, 30]]]) {
    pen.fillStyle = hazed(ring[1], haze);
    pen.beginPath();
    pen.ellipse(place[0], place[1], size * ring[0] * 0.7, size * ring[0], 0, 0, Math.PI * 2);
    pen.fill();
  }
}

// The funnel ship, blue in the haze: its long lower deck, the cabin with its torn wall
// and doorway, the flared tower with the faded yellow square, and the broken funnel.
function paintFunnelShip(picture, scale, tile, random) {
  const { pen } = picture;
  // Fills an outline in the close-up with steel.
  function plate(points, rough, look) {
    skinShape(picture, scale, tile, near(points), rough, steelOf(tile, Object.assign({ paint: PALE_PAINT, rust: RUST, rusty: 0.5, seams: 11, light: 0.8, haze: 0.46, seed: 3 }, look)));
  }
  for (const bush of [[84, 716, 26, 24], [178, 640, 17, 17], [130, 700, 20, 17], [40, 726, 22, 14]]) {
    const foot = near([[bush[0], bush[1]]])[0];
    paintBush(pen, random, foot[0], foot[1], bush[2], bush[3], [74, 86, 72], 0.9, 0.66);
  }
  // Under the deck, in shade.
  plate([[146, 652], [330, 640], [530, 630], [726, 604], [728, 742], [420, 746], [150, 742]], 0.6, { paint: [84, 84, 90], rust: [92, 60, 50], light: 0.62, haze: 0.5, top: 456, rusty: 0.6, seed: 8 });
  for (const gap of [[236, 696, 300, 740], [358, 690, 430, 732], [452, 676, 470, 734], [544, 650, 556, 726]]) {
    skinShape(picture, scale, tile, near([[gap[0], gap[1]], [gap[2], gap[1] + 3], [gap[2] - 2, gap[3]], [gap[0] + 2, gap[3]]]), 0.5, steelOf(tile, { paint: [40, 40, 46], rust: [70, 46, 40], rusty: 0.3, seams: 5, light: 0.7, haze: 0.42, top: 460, seed: 20 }));
  }
  plate([[576, 684], [666, 680], [670, 734], [578, 738]], 0.5, { paint: [110, 84, 76], light: 0.7, haze: 0.3, top: 465, rusty: 0.8, seed: 41 });
  plate([[504, 712], [572, 716], [570, 742], [502, 740]], 0.4, { paint: [90, 74, 70], light: 0.6, haze: 0.32, top: 472, seed: 44 });
  // The cabin, lit on its left where the wall bends away.
  plate([[214, 540], [222, 528], [260, 520], [405, 510], [520, 514], [626, 520], [724, 528], [726, 612], [520, 616], [330, 626], [214, 632]], 0.6, { paint: [128, 114, 108], light: 0.68, haze: 0.44, top: 418, rusty: 0.6, seams: 14, seed: 5 });
  plate([[218, 546], [262, 532], [322, 532], [324, 616], [218, 624]], 0.9, { light: 0.74, haze: 0.46, top: 422, rusty: 0.3, seams: 17, seed: 6 });
  plate([[360, 534], [452, 532], [468, 552], [462, 570], [484, 584], [478, 602], [420, 608], [360, 612]], 1.5, { light: 0.76, haze: 0.44, top: 422, rusty: 0.24, seams: 16, seed: 9 });
  plate([[322, 546], [360, 542], [360, 618], [322, 622]], 0.4, { paint: [50, 50, 58], light: 0.7, haze: 0.42, top: 420, seed: 2 });
  fillShape(pen, near([[343, 550], [357, 549], [357, 614], [344, 616]]), hazed([176, 190, 194], 0.3));
  fillShape(pen, near([[642, 566], [650, 560], [656, 568], [656, 606], [642, 608]]), hazed([176, 190, 194], 0.3));
  fillShape(pen, near([[264, 576], [284, 574], [285, 600], [265, 602]]), hazed([52, 48, 52], 0.34));
  paintPort(pen, 402, 574, 3.2, 0.3);
  paintPort(pen, 590, 566, 2.4, 0.38);
  drawLine(pen, near([[212, 530], [262, 517], [405, 508], [520, 512], [626, 518], [724, 525]]), 1.5, hazed([44, 40, 44], 0.36));
  drawLine(pen, near([[212, 526], [262, 513], [405, 504]]), 0.6, hazed([176, 150, 132], 0.4));
  paintJunk(pen, random, [262, 514], [400, 505], 16, 0.38);
  paintJunk(pen, random, [630, 520], [720, 526], 9, 0.4);
  // The edge of the deck: tin strips, some of them gone.
  plate([[95, 632], [352, 618], [350, 642], [172, 656], [96, 664]], 0.7, { paint: [206, 166, 132], light: 0.84, haze: 0.42, top: 449, rusty: 0.4, seams: 21, seed: 14 });
  plate([[352, 622], [420, 616], [420, 640], [352, 646]], 0.7, { paint: DARK_STEEL, light: 0.7, haze: 0.4, top: 448, seed: 15 });
  plate([[420, 614], [530, 607], [527, 634], [420, 643]], 0.6, { paint: [220, 176, 138], light: 0.88, haze: 0.3, top: 446, rusty: 0.34, seams: 15, seed: 16 });
  plate([[530, 606], [600, 610], [598, 640], [529, 636]], 0.5, { paint: [98, 80, 74], light: 0.7, haze: 0.32, top: 443, seed: 17 });
  drawLine(pen, near([[95, 664], [172, 657], [350, 644], [528, 636], [600, 642], [726, 616]]), 1, hazed([24, 22, 28], 0.36));
  // The flared tower under the funnel.
  plate([[400, 514], [404, 440], [408, 404], [596, 402], [606, 446], [626, 520], [520, 518]], 0.5, { paint: [104, 90, 86], light: 0.66, haze: 0.42, top: 388, rusty: 0.68, seams: 15, seed: 22 });
  // Its right side turns from the light.
  const round = pen.createLinearGradient(716.7 + 480 / 3.6, 0, 716.7 + 624 / 3.6, 0);
  round.addColorStop(0, "rgba(58, 74, 84, 0)");
  round.addColorStop(1, "rgba(58, 74, 84, 0.6)");
  fillShape(pen, near([[478, 516], [480, 406], [596, 404], [606, 446], [625, 519]]), round);
  plate([[388, 398], [462, 392], [560, 393], [626, 398], [620, 406], [592, 410], [500, 412], [402, 413], [387, 407]], 0.5, { paint: [120, 102, 92], light: 0.7, haze: 0.36, top: 384, rusty: 0.5, seams: 9, seed: 23 });
  drawLine(pen, near([[402, 414], [500, 414], [594, 411]]), 1.1, hazed([20, 20, 26], 0.34));
  paintJunk(pen, random, [392, 397], [460, 392], 7, 0.36);
  paintJunk(pen, random, [584, 396], [622, 398], 6, 0.36);
  // The faded yellow square and what is left of its number.
  skinShape(picture, scale, tile, near([[430, 428], [474, 425], [478, 498], [446, 501], [431, 492]]), 0.9, steelOf(tile, { paint: [216, 170, 76], rust: [112, 84, 62], rusty: 0.34, seams: 30, light: 0.92, haze: 0.3, top: 392, seed: 27 }));
  pen.lineCap = "butt";
  for (const stroke of [[[444, 439], [456, 435], [467, 441], [466, 454], [456, 461]], [[456, 461], [469, 468], [470, 482], [459, 491], [443, 489]]]) {
    drawLine(pen, near(stroke), 1.5, "rgba(92, 84, 72, 0.72)");
  }
  pen.lineCap = "round";
  // The funnel: a burst casing with the pipes inside it showing.
  plate([[466, 398], [470, 352], [484, 346], [476, 322], [482, 242], [480, 233], [498, 228], [499, 213], [520, 205], [551, 206], [553, 240], [566, 238], [571, 272], [587, 290], [578, 314], [574, 346], [581, 377], [598, 380], [598, 398]], 0.9, { paint: [74, 68, 70], light: 0.6, haze: 0.36, top: 331, rusty: 0.6, seams: 6, seed: 33 });
  for (const pipe of [[488, 236, 392, 9], [507, 216, 388, 12], [530, 208, 392, 13], [546, 210, 300, 8], [561, 242, 392, 9]]) {
    const ends = near([[pipe[0], pipe[1]], [pipe[0] + 2, pipe[2]]]);
    drawLine(pen, [[ends[0][0] + pipe[3] / 6, ends[0][1]], [ends[1][0] + pipe[3] / 6, ends[1][1]]], 0.8, hazed([18, 18, 24], 0.3));
    drawLine(pen, [[ends[0][0] - pipe[3] / 12, ends[0][1] + 1], [ends[1][0] - pipe[3] / 12, ends[1][1]]], pipe[3] / 7, hazed([112, 92, 86], 0.4));
  }
  for (const gap of [[[486, 264], [500, 262], [502, 296], [488, 306]], [[512, 312], [540, 306], [544, 326], [516, 334]], [[552, 280], [566, 292], [560, 326], [550, 318]], [[474, 360], [498, 352], [500, 384], [476, 388]]]) {
    skinShape(picture, scale, tile, near(gap), 1, steelOf(tile, { paint: [30, 30, 36], rust: [54, 38, 36], rusty: 0.4, seams: 5, light: 0.8, haze: 0.3, top: 330, seed: 35 }));
  }
  plate([[468, 386], [520, 380], [596, 384], [598, 399], [466, 399]], 0.7, { paint: [82, 72, 70], light: 0.76, haze: 0.34, top: 380, seams: 6, seed: 38 });
  // The derrick beside it.
  for (const post of [[524, 610, 530, 456, 16], [534, 480, 578, 424, 11], [578, 424, 588, 520, 3]]) {
    const ends = near([[post[0], post[1]], [post[2], post[3]]]);
    paintPole(pen, random, ends[0], ends[1], post[4] / 3.6, [92, 72, 66], 0.26);
  }
  fillShape(pen, near([[562, 420], [574, 410], [590, 414], [586, 428], [566, 430]]), hazed([176, 168, 160], 0.26));
}

/* ------------------------------------------------------------------ */
/* The deckhouse                                                        */
/* ------------------------------------------------------------------ */

// The long deckhouse in front of the funnel ship: a torn wall, buckled tin roofs, posts
// with lamps on them, and the tall mast with its stays.
function paintDeckhouse(picture, scale, tile, random) {
  const { pen } = picture;
  // Fills an outline in the close-up with steel.
  function plate(points, rough, look) {
    skinShape(picture, scale, tile, near(points), rough, steelOf(tile, Object.assign({ paint: PALE_PAINT, rust: RUST, rusty: 0.5, seams: 11, light: 0.8, haze: 0.2, seed: 3 }, look)));
  }
  // The lower wall, its front lit and its long side in shade, going back into the haze.
  plate([[1082, 636], [1262, 632], [1420, 640], [1440, 760], [1082, 760]], 0.4, { paint: [92, 100, 112], rust: [92, 76, 76], light: 0.78, haze: 0.36, top: 452, rusty: 0.25, seams: 13, seed: 51 });
  plate([[930, 604], [1086, 628], [1088, 760], [930, 760]], 0.4, { paint: [48, 58, 68], rust: [62, 50, 52], light: 0.74, haze: 0.2, top: 448, rusty: 0.4, seams: 12, seed: 52 });
  plate([[722, 612], [934, 606], [935, 752], [724, 742]], 0.5, { paint: [156, 126, 114], light: 0.74, haze: 0.2, top: 450, rusty: 0.52, seams: 22, seed: 53 });
  const shade = pen.createLinearGradient(0, 275 + 622 / 3.6, 0, 275 + 700 / 3.6);
  shade.addColorStop(0, "rgba(34, 48, 58, 0.82)");
  shade.addColorStop(0.55, "rgba(40, 54, 64, 0.62)");
  shade.addColorStop(1, "rgba(40, 54, 64, 0)");
  fillShape(pen, near([[722, 612], [934, 606], [935, 690], [860, 700], [790, 690], [724, 704]]), shade);
  for (const rib of [[770, 640], [816, 640], [893, 634]]) {
    const ends = near([[rib[0], rib[1]], [rib[0] + 2, 738]]);
    drawLine(pen, ends, 1.3, hazed([38, 34, 38], 0.18));
    drawLine(pen, [[ends[0][0] - 0.9, ends[0][1]], [ends[1][0] - 0.9, ends[1][1]]], 0.5, hazed([150, 122, 108], 0.24));
  }
  for (const port of [[748, 690], [853, 682], [912, 688]]) {
    paintPort(pen, port[0], port[1], 3.4, 0.2);
  }
  // The upper walls: the inside in shade, and what is left of the pink cladding.
  plate([[724, 490], [830, 474], [1005, 488], [1112, 492], [1264, 482], [1280, 482], [1336, 592], [1200, 600], [940, 596], [726, 598]], 0.5, { paint: [70, 90, 102], rust: [78, 70, 74], light: 0.8, haze: 0.2, top: 407, rusty: 0.24, seams: 15, seed: 56 });
  plate([[866, 484], [936, 488], [942, 530], [934, 592], [868, 592]], 1, { paint: [34, 36, 42], rust: [60, 42, 40], light: 0.7, haze: 0.14, top: 408, rusty: 0.4, seams: 6, seed: 57 });
  plate([[728, 492], [846, 480], [876, 488], [862, 512], [872, 536], [856, 552], [866, 588], [728, 592]], 1.5, { paint: [212, 172, 154], light: 0.8, haze: 0.2, top: 409, rusty: 0.4, seams: 19, seed: 58 });
  for (const slat of [[884, 480, 912, 560, 8], [908, 490, 930, 590, 10], [936, 590, 976, 516, 11], [944, 592, 988, 534, 9], [872, 560, 900, 592, 7]]) {
    const ends = near([[slat[0], slat[1]], [slat[2], slat[3]]]);
    paintPole(pen, random, ends[0], ends[1], slat[4] / 3.6, [60, 52, 54], 0.14);
  }
  plate([[1012, 490], [1112, 494], [1212, 586], [1186, 598], [1136, 582]], 0.6, { paint: [118, 108, 114], light: 0.8, haze: 0.24, top: 410, rusty: 0.36, seams: 5, seed: 60 });
  plate([[1116, 496], [1262, 485], [1264, 590], [1210, 588]], 0.7, { paint: [172, 128, 118], light: 0.76, haze: 0.2, top: 409, rusty: 0.56, seams: 12, seed: 61 });
  for (const rib of [[1206, 494], [1262, 484]]) {
    drawLine(pen, near([[rib[0], rib[1]], [rib[0] + 2, 588]]), 1.6, hazed([190, 150, 136], 0.2));
  }
  // The roof's edge, sagging here and there, with junk along it.
  const eaves = [[694, 488], [724, 482], [830, 468], [880, 474], [960, 484], [1005, 482], [1060, 490], [1112, 488], [1190, 486], [1270, 476]];
  drawLine(pen, near(eaves), 2, hazed([44, 38, 40], 0.16));
  drawLine(pen, near(eaves.map((point) => { return [point[0], point[1] - 3]; })), 0.6, hazed([172, 148, 134], 0.22));
  paintJunk(pen, random, [780, 472], [1010, 480], 16, 0.16);
  paintJunk(pen, random, [1090, 486], [1260, 476], 8, 0.2);
  for (const lamp of [[813, 466, 440], [958, 480, 412], [1165, 484, 456], [890, 470, 420]]) {
    const ends = near([[lamp[0], lamp[1]], [lamp[0], lamp[2]]]);
    drawLine(pen, ends, 1.1, hazed([52, 46, 48], 0.16));
    fillShape(pen, [[ends[1][0] - 2.6, ends[1][1] - 1], [ends[1][0] + 0.6, ends[1][1] - 3], [ends[1][0] + 2.6, ends[1][1] - 1], [ends[1][0] + 1.8, ends[1][1] + 2.4], [ends[1][0] - 1.6, ends[1][1] + 2.6]], hazed([48, 42, 44], 0.14));
  }
  // The edge of the lower deck and the buckled tin beyond it.
  plate([[655, 602], [702, 594], [935, 583], [929, 608], [836, 614], [702, 628], [656, 616]], 0.7, { paint: [226, 176, 136], light: 0.82, haze: 0.18, top: 436, rusty: 0.46, seams: 24, seed: 64 });
  plate([[655, 602], [702, 594], [702, 628], [656, 618]], 0.5, { paint: [88, 78, 78], light: 0.7, haze: 0.2, top: 440, seed: 65 });
  drawLine(pen, near([[656, 620], [702, 631], [836, 617], [930, 611]]), 1.2, hazed([20, 18, 24], 0.14));
  const tin = { paint: [206, 204, 212], rust: [148, 112, 98], rusty: 0.3, seams: 4.4, haze: 0.14, seed: 67 };
  plate([[1330, 592], [1386, 598], [1440, 615], [1446, 630], [1400, 642], [1338, 608]], 0.7, Object.assign({}, tin, { top: 438, light: 0.8 }));
  plate([[1184, 600], [1224, 588], [1262, 588], [1240, 602], [1214, 619]], 0.7, Object.assign({}, tin, { top: 437, light: 0.84 }));
  plate([[934, 588], [984, 587], [1030, 595], [1100, 592], [1180, 602], [1196, 623], [1168, 621], [1138, 631], [1096, 616], [1060, 614], [1010, 598], [960, 602]], 0.8, Object.assign({}, tin, { top: 437, light: 0.9 }));
  drawLine(pen, near([[940, 604], [1008, 602], [1060, 618], [1098, 620], [1138, 635], [1170, 625], [1196, 627]]), 0.9, hazed([28, 34, 42], 0.12));
  // The posts at its near end.
  for (const post of [[672, 598, 684, 428, 20], [694, 594, 692, 430, 9], [702, 474, 714, 384, 8], [716, 470, 704, 392, 6], [706, 430, 722, 396, 7]]) {
    const ends = near([[post[0], post[1]], [post[2], post[3]]]);
    paintPole(pen, random, ends[0], ends[1], post[4] / 3.6, [66, 58, 60], 0.16);
  }
  fillShape(pen, near([[670, 428], [684, 421], [698, 426], [696, 438], [674, 438]]), hazed([176, 170, 164], 0.18));
  // The mast, thicker at its foot, with a rag at its top, and the stays that hold it.
  const mast = near([[898, 474], [901, 300], [897, 126]]);
  paintPole(pen, random, mast[0], mast[1], 4.4, [94, 80, 80], 0.12);
  paintPole(pen, random, mast[1], mast[2], 3.2, [94, 80, 80], 0.14);
  fillShape(pen, near([[903, 156], [914, 166], [926, 172], [940, 188], [926, 187], [932, 194], [914, 184], [904, 178]]), hazed([50, 50, 58], 0.14));
  for (const peg of [[884, 206, 912, 202, 7], [886, 214, 902, 226, 10], [880, 430, 906, 436, 13], [884, 446, 892, 470, 12]]) {
    drawLine(pen, near([[peg[0], peg[1]], [peg[2], peg[3]]]), peg[4] / 3.6, hazed([64, 54, 56], 0.12));
  }
  const cables = [
    [[890, 142], [820, 220], [740, 258], [660, 275], [572, 256]], [[888, 202], [810, 270], [750, 300], [680, 312], [586, 280]], [[886, 226], [840, 310], [790, 390], [742, 470]],
    [[910, 218], [960, 320], [1000, 400], [1040, 482]], [[907, 206], [970, 270], [1060, 326], [1160, 350], [1290, 336], [1424, 284]], [[908, 216], [970, 310], [1050, 396], [1130, 446], [1240, 478]],
  ];
  for (const cable of cables) {
    hangCable(pen, near(cable), 0.95, "rgba(58, 60, 68, 0.86)");
  }
  for (const knot of [[822, 330], [780, 408], [944, 290], [1080, 420]]) {
    const place = near([knot])[0];
    drawLine(pen, [[place[0] - 0.6, place[1] - 0.8], [place[0] + 0.6, place[1] + 0.8]], 1.7, "rgba(58, 60, 68, 0.8)");
  }
}

/* ------------------------------------------------------------------ */
/* All of it                                                            */
/* ------------------------------------------------------------------ */

// The wrecks and the ruin on their low green dunes, far across the creek, and the
// sandstone cliffs behind the shore on the right.
export function paintFarWrecks(random, scale, tile) {
  const picture = openPicture(530, 230, 2800, 512, scale);
  const { pen } = picture;
  pen.lineCap = "round";
  pen.lineJoin = "round";
  // The table land beyond the bow, with ruins along it, and the cliffs that follow.
  for (let stump = 0; stump < 60; stump += 1) {
    // They stand in groups, the tallest just beyond the bow.
    const group = [1552, 1604, 1688, 1740][Math.floor(random() * 4)];
    const across = group + (random() - 0.5) * (random() * 74);
    const wide = 0.8 + random() * random() * 8;
    const top = 374 - random() * random() * 34 * smoothStep(1860, 1560, across);
    fillShape(pen, [[across, 424], [across + random(), top], [across + wide * 0.6, top - random() * 3], [across + wide, top + random() * 4], [across + wide, 424]], hazed([84, 84, 92], 0.72 + random() * 0.12));
  }
  paintCliff(picture, scale, tile, [[1290, 446], [1350, 420], [1420, 398], [1470, 378], [1520, 372], [1600, 374], [1680, 366], [1730, 372], [1780, 350], [1850, 344], [1900, 318], [2010, 308], [2070, 320], [2150, 286], [2300, 280], [2390, 300], [2480, 268], [2640, 274], [2800, 262]], 470, [190, 156, 126], 0.54, 11);
  paintCliff(picture, scale, tile, [[1640, 452], [1720, 430], [1790, 424], [1860, 392], [1930, 388], [1990, 364], [2110, 372], [2180, 346], [2320, 352], [2420, 330], [2560, 346], [2680, 322], [2800, 330]], 480, [198, 156, 118], 0.42, 73);
  paintRuin(picture, scale, tile, random);
  paintFunnelShip(picture, scale, tile, random);
  paintDeckhouse(picture, scale, tile, random);
  // The steep pale dune behind the bow.
  paintDune(picture, scale, tile, [[1440, 474], [1500, 458], [1540, 443], [1572, 424], [1600, 411], [1622, 399], [1650, 397], [1688, 408], [1712, 405], [1770, 424], [1840, 420], [1900, 432], [2050, 446], [2250, 432], [2500, 444], [2800, 430]], 500, { lit: [214, 190, 160], shade: [128, 112, 98], green: 0.45, haze: 0.26, clear: 0.12, peak: [1638, 396], seed: 24 });
  // The meadow that the wrecks lie in.
  const land = [[530, 506], [610, 494], [680, 484], [716, 476], [760, 473], [820, 479], [900, 476], [960, 479], [1020, 480], [1100, 474], [1300, 478], [1500, 468], [1640, 464], [1800, 470], [2100, 462], [2450, 470], [2800, 460]];
  paintDune(picture, scale, tile, land, 512, { lit: [176, 146, 112], shade: [100, 84, 66], green: 0.72, haze: 0.3, clear: 0.08, seed: 57 });
  paintStack(picture, scale, tile, random, [742, 463, 802, 486], 3, [204, 168, 140], 0.92, 0.22);
  paintStack(picture, scale, tile, random, [886, 473, 956, 492], 3, [222, 172, 130], 0.98, 0.1);
  paintStack(picture, scale, tile, random, [1536, 452, 1660, 480], 4, [214, 168, 126], 0.92, 0.22);
  paintStack(picture, scale, tile, random, [1700, 448, 1980, 486], 5, [204, 156, 118], 0.9, 0.2);
  paintStack(picture, scale, tile, random, [2130, 440, 2560, 484], 6, [200, 152, 116], 0.86, 0.2);
  // The dark crate on its side.
  skinShape(picture, scale, tile, near([[560, 768], [628, 762], [636, 814], [570, 830]]), 0.4, steelOf(tile, { paint: [44, 60, 70], rust: [50, 44, 46], rusty: 0.3, seams: 9, light: 0.8, haze: 0.04, top: 486, seed: 70 }));
  for (let tuft = 0; tuft < 620; tuft += 1) {
    const across = 640 + Math.pow(random(), 1.7) * 2100;
    const down = stepBetween(land, across) + 1 + random() * random() * 34;
    if (noiseAt(tile, across * 0.5 + 137, down * 1.9 + 33) > 0.45) {
      paintTuft(pen, random, across, down, 1.6 + random() * 3.4, [126, 124, 80], 0.8 + random() * 0.3);
    }
  }
  // Tufts and stones on the pale dune.
  for (let tuft = 0; tuft < 260; tuft += 1) {
    const across = 1530 + random() * 420;
    const down = stepBetween([[1530, 448], [1600, 412], [1650, 400], [1710, 408], [1770, 428], [1840, 424], [1950, 440]], across) + 22 + random() * 30;
    // It grows in patches.
    if (noiseAt(tile, across * 0.9 + 60, down * 1.3) < 0.52) {
      continue;
    }
    if (random() < 0.7) {
      paintTuft(pen, random, across, down, 1 + random() * 2.6, [156, 146, 112], 0.95);
    } else {
      fillShape(pen, [[across, down], [across + 0.6 + random(), down - 1 - random()], [across + 2 + random() * 2, down - 0.8], [across + 3 + random(), down + 0.4]], hazed([118, 92, 74], 0.2));
    }
  }
  for (const bush of [[722, 490, 26, 17], [738, 482, 18, 13], [976, 482, 26, 11], [990, 484, 18, 8], [1604, 466, 32, 18], [1684, 470, 26, 14], [1840, 466, 34, 20]]) {
    paintBush(pen, random, bush[0], bush[1], bush[2], bush[3], [92, 98, 66], 0.9, 0.22);
  }
  return finishPicture(picture, 0, "152, 158, 158");
}

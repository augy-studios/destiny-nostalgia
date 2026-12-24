// Fishing: the nearer rigs over the Sinking Docks (see ponds/sinking-docks.js): the
// sinking deck of the Kemphaan with its leaning red house, and the upper works of the
// Stormvogel that stand just behind the white tower.
//
// Everything is in the places of the drawing described in sinking-docks-parts.js.

import { drawLine, fillShape, finishPicture, openPicture } from "../scene-paintings.js";
import { VEIL_COLOUR } from "./sinking-docks-arcology.js";
import {
  cutTo, drawBroken, layDirt, onWall, paintClutter, paintLeg, paintRailing, paintTank, paintWall, writeOnWall,
} from "./sinking-docks-steel.js";

/* ------------------------------------------------------------------ */
/* The house                                                            */
/* ------------------------------------------------------------------ */

// A worn diamond of old gold, as big as `half` to each side, leaning with its wall.
function paintDiamond(pen, random, across, down, half) {
  const tall = half * 2.4;
  const outline = [[across - half * 0.2, down - tall], [across + half, down + half * 0.1], [across + half * 0.5, down + tall], [across - half, down - half * 0.1]];
  cutTo(pen, outline);
  fillShape(pen, outline, "#b39c62");
  fillShape(pen, [outline[0], outline[1], [across, down]], "#c9b67e");
  fillShape(pen, [outline[2], outline[3], [across, down]], "#9b8550");
  for (let chip = 0; chip < 40; chip += 1) {
    pen.fillStyle = "rgba(96, 40, 28, " + (0.3 + random() * 0.6).toFixed(2) + ")";
    pen.fillRect(across + (random() - 0.5) * half * 2, down + (random() - 0.5) * tall * 2, 0.6 + random() * 2.4, 0.6 + random() * 2.2);
  }
  pen.restore();
  for (let index = 0; index < 4; index += 1) {
    drawBroken(pen, random, outline[index], outline[(index + 1) % 4], 0.9, "214, 196, 146", 0.7, 5);
  }
  drawLine(pen, [outline[3], outline[1]], 0.7, "rgba(82, 40, 26, 0.6)");
}

// A rail let into the leaning wall, from `from` to `to`: a dark slot between two pale
// edges, with the rungs of a ladder and two lamps in it.
function paintSlot(pen, random, from, to) {
  const wide = 5;
  drawLine(pen, [from, to], wide * 2, "#17241b");
  for (const side of [-wide, wide]) {
    drawBroken(pen, random, [from[0] + side, from[1]], [to[0] + side, to[1]], 1.5, "116, 142, 124", 0.85, 12);
  }
  const rungs = Math.round((to[1] - from[1]) / 5);
  for (let rung = 1; rung < rungs; rung += 1) {
    const share = rung / rungs;
    const place = [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share];
    if (random() < 0.85) {
      drawLine(pen, [[place[0] - 2.6, place[1]], [place[0] + 2.8, place[1] - 0.4]], 0.8, "rgba(120, 142, 120, 0.6)");
    }
  }
  drawLine(pen, [[from[0] - wide - 1, from[1]], [from[0] + wide + 1, from[1] - 1.4]], 2, "#6d8672");
  for (const lamp of [[from[0] + 2, from[1] + 5, 7], [from[0] + (to[0] - from[0]) * 0.64, from[1] + (to[1] - from[1]) * 0.64, 6]]) {
    const glow = pen.createRadialGradient(lamp[0], lamp[1] + 3, 0, lamp[0], lamp[1] + 3, 11);
    glow.addColorStop(0, "rgba(226, 246, 226, 0.5)");
    glow.addColorStop(1, "rgba(226, 246, 226, 0)");
    pen.fillStyle = glow;
    pen.fillRect(lamp[0] - 11, lamp[1] - 8, 22, 22);
    fillShape(pen, [[lamp[0], lamp[1]], [lamp[0] + 3, lamp[1]], [lamp[0] + 4, lamp[1] + lamp[2]], [lamp[0] + 1, lamp[1] + lamp[2]]], "#f0fae6");
  }
}

// The leaning house: a red end with a diamond on it, and a long side whose old red
// paint has gone grey, with a pale stripe along it.
function paintHouse(pen, random, wear) {
  // Sheds behind it, dark against the haze.
  paintWall(pen, random, wear, [[1050, 432], [1230, 428], [1230, 470], [1050, 470]], "#5a7c6c", { plate: [16, 20], size: 0.4, seamInk: "30, 56, 46", cloud: 0.6, runs: 0.9, scour: 0.3, rust: 0.2 });
  paintWall(pen, random, wear, [[1160, 440], [1800, 360], [1800, 470], [1160, 470]], "#33443a", { plate: [30, 30], cloud: 0.8, runs: 0.9, scour: 0.1, edge: 0.3 });
  paintClutter(pen, random, [1150, 442], [1480, 402], 0.8);

  const side = [[1143, 463], [1790, 372], [1790, 560], [1166, 598]];
  const slate = { plate: [34, 38], size: 0.7, ribs: 0, seam: 1.2, seamInk: "18, 26, 24", cloud: 0.5, runs: 0.6, rust: 0, scour: 0.16, foot: 0.62, edge: 0 };
  paintWall(pen, random, wear, side, "#5c6d66", slate);
  cutTo(pen, side);
  // Red paint left in the upper half, in washes that run out downwards.
  const wash = pen.createLinearGradient(1300, 440, 1318, 540);
  wash.addColorStop(0, "rgba(98, 56, 62, 0.28)");
  wash.addColorStop(0.72, "rgba(98, 56, 62, 0.2)");
  wash.addColorStop(1, "rgba(104, 48, 56, 0)");
  fillShape(pen, side, wash);
  // The pale stripe with its round end, worn through to the steel.
  const stripe = [];
  for (let step = 0; step <= 10; step += 1) {
    const turn = Math.PI * (0.5 + step / 10);
    stripe.push([1218 + Math.cos(turn) * 17, 552 - Math.sin(turn) * 18.5]);
  }
  stripe.push(onWall(side, 1, 0.58), onWall(side, 1, 0.84));
  cutTo(pen, stripe);
  fillShape(pen, stripe, "rgba(128, 150, 128, 0.72)");
  layDirt(pen, random, wear.cloud, 0.4, 0.5, 1);
  layDirt(pen, random, wear.runs, 0.6, 0.6, 1.8);
  for (let chip = 0; chip < 120; chip += 1) {
    const place = onWall([[1200, 534], [1790, 478], [1790, 530], [1200, 570]], random(), random());
    pen.fillStyle = "rgba(56, 64, 58, " + (0.25 + random() * 0.55).toFixed(2) + ")";
    pen.fillRect(place[0], place[1], 0.8 + random() * 4, 0.7 + random() * 4 * random());
  }
  pen.restore();
  pen.restore();
  // Its roof: a red strip, a rail of small lamps under it.
  const strip = [onWall(side, -0.002, -0.035), onWall(side, 1, -0.05), onWall(side, 1, 0.03), onWall(side, 0, 0.05)];
  paintWall(pen, random, wear, strip, "#84291f", { plate: [40, 20], size: 0.4, seamInk: "34, 12, 10", cloud: 0.8, runs: 0.6, rust: 0.2, scour: 0.2, foot: 0.4, edge: 0.4 });
  drawBroken(pen, random, onWall(side, 0, 0.085), onWall(side, 1, 0.07), 2.2, "20, 30, 24", 0.8, 14);
  for (let lamp = 0; lamp < 46; lamp += 1) {
    const place = onWall(side, (lamp + random() * 0.4) / 46, 0.065);
    drawLine(pen, [place, [place[0] + 6, place[1] - 0.8]], 1, "rgba(172, 192, 168, " + (0.25 + random() * 0.6).toFixed(2) + ")");
  }
  paintSlot(pen, random, [1248, 488], [1277, 616]);
  paintSlot(pen, random, [1348, 473], [1374, 566]);
  paintSlot(pen, random, [1455, 460], [1478, 548]);

  // The red end: two slabs with a dark gap between them, framed in brass.
  const end = [[1039, 457], [1143, 463], [1166, 598], [1052, 590]];
  paintWall(pen, random, wear, end, "#84261d", { plate: [30, 34], size: 0.6, ribs: 0, seam: 1, seamInk: "32, 10, 8", cloud: 0.6, runs: 0.55, rust: 0.2, scour: 0.16, foot: 0.62, edge: 0 });
  cutTo(pen, end);
  const gap = pen.createLinearGradient(1064, 0, 1094, 0);
  gap.addColorStop(0, "rgba(16, 8, 8, 0.92)");
  gap.addColorStop(0.7, "rgba(16, 8, 8, 0.8)");
  gap.addColorStop(1, "rgba(16, 8, 8, 0.1)");
  fillShape(pen, [onWall(end, 0.23, 0.08), onWall(end, 0.5, 0.08), onWall(end, 0.48, 1), onWall(end, 0.25, 1)], gap);
  pen.restore();
  for (const line of [[[0.03, 0.09], [0.22, 0.09]], [[0.46, 0.09], [0.95, 0.095]], [[0.95, 0.095], [0.965, 0.96]]]) {
    drawBroken(pen, random, onWall(end, ...line[0]), onWall(end, ...line[1]), 2, "194, 172, 122", 0.9, 9);
  }
  paintWall(pen, random, wear, [[1035, 452], [1143, 454], [1147, 467], [1038, 462]], "#8e2b21", { plate: [30, 12], size: 0.4, seamInk: "34, 12, 10", cloud: 0.7, runs: 0.6, foot: 0.45, edge: 0.55 });
  paintDiamond(pen, random, 1122, 516, 13);
  writeOnWall(pen, "KEMPHAAN", 1127, 576, 23, 58, "rgba(222, 214, 186, 0.92)", 0.13);
  for (let chip = 0; chip < 60; chip += 1) {
    pen.fillStyle = "rgba(96, 28, 20, " + (0.4 + random() * 0.5).toFixed(2) + ")";
    pen.fillRect(1096 + random() * 64, 562 + random() * 28, 0.6 + random() * 2.2, 0.5 + random() * 1.4);
  }
}

/* ------------------------------------------------------------------ */
/* The deck                                                             */
/* ------------------------------------------------------------------ */

// A cargo box with rounded edges: its lit side plain, its front (turned to the sea)
// split into two doors with handles, and slots along the top edge. `box` holds its
// `left`, `top`, how `wide` its lit side is, how `deep` its front is, how `tall`, and
// its `colour`, that of its `front` and of its `lid`.
function paintCrate(pen, random, wear, box) {
  const { left, top, wide, deep, tall, colour, front, lid } = box;
  const edge = left + wide;
  const lit = [[left, top + 2], [edge, top + 5], [edge, top + tall + 4], [left, top + tall - 1]];
  const doors = [[edge, top + 5], [edge + deep, top + 1], [edge + deep, top + tall - 2], [edge, top + tall + 4]];
  // Its shadow falls to the right, over the deck.
  fillShape(pen, [[left + 2, top + tall - 2], [edge, top + tall + 6], [edge + deep + tall * 0.4, top + tall + 1], [edge + deep, top + tall - 4]], "rgba(18, 20, 12, 0.6)");
  const worn = { plate: [60, 60], size: 0.35, seam: 0.8, cloud: 0.5, runs: 0.5, rust: 0.15, scour: 0.5, foot: 0.3, edge: 0 };
  paintWall(pen, random, wear, lit, colour, worn);
  paintWall(pen, random, wear, doors, front, worn);
  fillShape(pen, [[left, top + 2], [left + deep * 0.86, top - 3], [edge + deep - 1, top + 0.6], [edge, top + 5]], lid);
  drawBroken(pen, random, [left, top + 2.4], [edge, top + 5.4], 1.2, "240, 240, 208", 0.8, 5);
  drawBroken(pen, random, [edge, top + 5], [edge, top + tall + 3], 1.4, "236, 236, 200", 0.7, 6);
  for (let slot = 0; slot < 9; slot += 1) {
    const place = onWall(doors, 0.08 + slot * 0.1, 0.07);
    drawLine(pen, [place, [place[0] + deep * 0.05, place[1] - 0.3]], 1.5, "rgba(24, 28, 18, 0.85)");
  }
  const frame = [onWall(doors, 0.07, 0.16), onWall(doors, 0.93, 0.16), onWall(doors, 0.93, 0.92), onWall(doors, 0.07, 0.92)];
  for (let index = 0; index < 4; index += 1) {
    drawBroken(pen, random, frame[index], frame[(index + 1) % 4], 0.9, "30, 34, 22", 0.75, 6);
  }
  drawBroken(pen, random, onWall(doors, 0.07, 0.54), onWall(doors, 0.93, 0.54), 1, "30, 34, 22", 0.85, 7);
  for (const handle of [[0.78, 0.36], [0.8, 0.74]]) {
    const place = onWall(doors, handle[0], handle[1]);
    fillShape(pen, [place, [place[0] + 2, place[1] - 0.2], [place[0] + 2, place[1] + 2.4], [place[0], place[1] + 2.6]], "#d3d6b4");
  }
  const code = onWall(doors, 0.24, 0.42);
  drawLine(pen, [code, [code[0] + deep * 0.2, code[1] - 0.6]], 1.4, "rgba(214, 214, 180, 0.6)");
}

// A cable reel on its side or on end.
function paintReel(pen, across, down, isOnSide) {
  if (isOnSide) {
    fillShape(pen, [[across - 5, down - 4], [across + 6, down - 5], [across + 6, down + 3], [across - 5, down + 4]], "#6d3e26");
    for (const out of [-6, 6]) {
      pen.fillStyle = "#8d8a62";
      pen.beginPath();
      pen.ellipse(across + out, down, 3, 7, 0, 0, Math.PI * 2);
      pen.fill();
    }
    return;
  }
  fillShape(pen, [[across - 5, down - 6], [across + 5, down - 6], [across + 5, down + 3], [across - 5, down + 3]], "#5b3a24");
  drawLine(pen, [[across - 5, down - 3], [across + 5, down - 3]], 0.8, "#8c5a38");
  for (const lift of [[4, "#6f6c49"], [-6.5, "#aaa77c"]]) {
    pen.fillStyle = lift[1];
    pen.beginPath();
    pen.ellipse(across, down + lift[0], 11.5, 3, 0, 0, Math.PI * 2);
    pen.fill();
  }
  pen.fillStyle = "#4f4b30";
  pen.beginPath();
  pen.ellipse(across, down - 6.5, 4, 1.1, 0, 0, Math.PI * 2);
  pen.fill();
}

// The sloping deck: pale steel, stained in torn patches, dark under the house.
function paintDeck(pen, random, wear) {
  const deck = [[929, 623], [1172, 699], [1790, 598], [1790, 520], [1500, 560], [1180, 598], [1052, 588], [985, 598]];
  const light = pen.createLinearGradient(960, 590, 1260, 700);
  light.addColorStop(0, "#5c6646");
  light.addColorStop(0.45, "#85855a");
  light.addColorStop(1, "#a3a06a");
  fillShape(pen, deck.slice(0, 3).concat([[1790, 612], [1150, 724], [900, 640]]), "#14190e");
  fillShape(pen, deck, light);
  cutTo(pen, deck);
  pen.save();
  // The dirt lies flat on the deck, along the way it runs.
  pen.transform(1, -0.17, 0.5, 0.3, 940, 640);
  layDirt(pen, random, wear.scour, 0.4, 0.5, 1);
  layDirt(pen, random, wear.cloud, 0.34, 0.8, 1);
  layDirt(pen, random, wear.rust, 0.14, 0.4, 1);
  pen.restore();
  // Stains: clumps of short strokes that run along the plates.
  for (let stain = 0; stain < 26; stain += 1) {
    const middle = [960 + random() * 620, 606 + random() * 84];
    const size = 3 + random() * 15;
    for (let stroke = 0; stroke < 7; stroke += 1) {
      const place = [middle[0] + (random() - 0.5) * size * 2.2, middle[1] + (random() - 0.5) * size * 0.5];
      const long = size * (0.3 + random() * 0.8);
      drawLine(pen, [place, [place[0] + long, place[1] - long * 0.17]], 0.9 + random() * 2.4, "rgba(58, 36, 18, " + (0.12 + random() * 0.34).toFixed(2) + ")");
    }
  }
  for (let seam = 0; seam < 10; seam += 1) {
    const at = 990 + seam * 76 + random() * 26;
    drawBroken(pen, random, [at, 592 - seam * 5], [at + 190, 702 - seam * 14], 0.9, "42, 42, 24", 0.55, 18);
  }
  for (const line of [[[1010, 604], [1790, 548]], [[1050, 640], [1790, 566]]]) {
    drawBroken(pen, random, line[0], line[1], 0.8, "42, 42, 24", 0.4, 26);
  }
  // The shadow of the house.
  for (let layer = 0; layer < 4; layer += 1) {
    fillShape(pen, [[1036, 588], [1166, 598], [1790, 540], [1790, 552 + layer * 3], [1500, 584 + layer * 4], [1176, 616 + layer * 3], [1040, 600 + layer * 2]], "rgba(16, 20, 12, 0.24)");
  }
  pen.restore();
}

// The prow: a lip of worn cast steel, and under it a face ribbed like the pages of a
// book.
function paintProw(pen, random, wear) {
  const face = [[899, 634], [1139, 709], [1136, 760], [906, 667]];
  paintWall(pen, random, wear, face, "#66683f", { plate: [70, 60], size: 0.8, seam: 0.9, seamInk: "18, 20, 10", cloud: 0.5, runs: 0.35, rust: 0.15, scour: 0.2, foot: 0.68, edge: 0 });
  for (let rib = 0; rib < 13; rib += 1) {
    const down = 0.2 + rib * 0.054;
    drawBroken(pen, random, onWall(face, 0.03, down), onWall(face, 0.985, down), 1, "20, 22, 11", 0.65, 22);
    drawBroken(pen, random, onWall(face, 0.03, down + 0.024), onWall(face, 0.985, down + 0.024), 0.8, "160, 154, 102", 0.42 - rib * 0.022, 22);
  }
  for (const line of [[[0, 0.02], [0, 1], 3], [[0.99, 0.02], [0.99, 1], 3.4], [[0, 0.965], [1, 0.965], 2.6]]) {
    drawBroken(pen, random, onWall(face, ...line[0]), onWall(face, ...line[1]), line[2], "150, 146, 100", 0.85, 16);
  }
  drawBroken(pen, random, onWall(face, 0.01, 0.13), onWall(face, 0.99, 0.13), 2.6, "16, 18, 9", 0.8, 24);

  // The lip on top, rounded over, with chips and pale rubbed places.
  const lip = [[930, 621], [1174, 698], [1141, 712], [897, 636]];
  paintWall(pen, random, wear, lip, "#8b8a5e", { plate: [66, 40], size: 0.4, seam: 1, seamInk: "44, 44, 24", cloud: 0.55, runs: 0, rust: 0.2, scour: 0.9, foot: 0, edge: 0 });
  fillShape(pen, [[930, 621], [1174, 698], [1166, 701.5], [922, 625]], "rgba(48, 50, 28, 0.55)");
  fillShape(pen, [[904, 632], [1149, 708.5], [1141, 712], [897, 636]], "rgba(212, 206, 154, 0.35)");
  drawBroken(pen, random, [922, 625], [1166, 701.5], 1.2, "26, 28, 14", 0.8, 20);
  drawBroken(pen, random, [898, 636.5], [1141, 712.5], 1.6, "218, 212, 164", 0.75, 14);
  drawBroken(pen, random, [930, 621], [1174, 698], 1, "196, 194, 142", 0.6, 18);
  for (let chip = 0; chip < 90; chip += 1) {
    const share = random();
    pen.fillStyle = "rgba(52, 50, 28, " + (0.2 + random() * 0.6).toFixed(2) + ")";
    pen.fillRect(904 + share * 240 + random() * 16, 632 + share * 75 - random() * 6, 0.8 + random() * 4, 0.6 + random() * 1.6);
  }
}

// The black hull with the name along it, scraped by the sea.
function paintHull(pen, random, wear) {
  const hull = [[1140, 710], [1790, 597], [1790, 850], [1137, 760]];
  paintWall(pen, random, wear, hull, "#141b0f", { plate: [90, 44], size: 0.9, seam: 1.1, seamInk: "4, 6, 3", cloud: 0.6, runs: 0.5, rust: 0.05, scour: 0.04, foot: 0.4, edge: 0 });
  cutTo(pen, hull);
  layDirt(pen, random, wear.runs, 0.4, 0.8, 3);
  for (let scrape = 0; scrape < 90; scrape += 1) {
    const across = 1144 + random() * 460;
    const top = 712 - (across - 1140) * 0.174 + random() * random() * 60;
    drawLine(pen, [[across, top], [across - 1 + random() * 2, top + 3 + random() * 22]], 0.7 + random() * 1.4, "rgba(78, 92, 56, " + (0.05 + random() * 0.24).toFixed(2) + ")");
  }
  writeOnWall(pen, "KEMPHAAN", 1366, 727, 52, 250, "rgba(88, 96, 68, 0.88)", -0.115);
  for (let chip = 0; chip < 420; chip += 1) {
    pen.fillStyle = "rgba(18, 24, 14, " + (0.3 + random() * 0.6).toFixed(2) + ")";
    pen.fillRect(1236 + random() * 260, 694 + random() * 68, 0.8 + random() * 2.6, 0.8 + random() * random() * 9);
  }
  pen.restore();
  drawBroken(pen, random, [1141, 710], [1790, 597], 2.6, "132, 128, 84", 0.9, 16);
  drawBroken(pen, random, [1141, 714], [1790, 601], 2, "8, 10, 5", 0.8, 24);
  drawBroken(pen, random, [1141, 711], [1137, 760], 2.6, "104, 106, 64", 0.9, 9);
  for (const bolt of [[1147, 719], [1145, 752]]) {
    pen.fillStyle = "#6c6a3a";
    pen.beginPath();
    pen.arc(bolt[0], bolt[1], 2.4, 0, Math.PI * 2);
    pen.fill();
  }
}

// The Kemphaan's sinking deck, pointing out over the sea like a prow: a leaning red
// house, two white tanks on stilts, crates, and its name along the hull.
export function paintKemphaan(random, wear, scale) {
  const picture = openPicture(880, 370, 1800, 960, scale);
  const { pen } = picture;
  // Red legs in the shade under it, and the pipes that brace them.
  paintLeg(pen, random, wear, { middle: 1318, top: 760, bottom: 980, half: 27, isRed: true, isClear: true });
  paintLeg(pen, random, wear, { middle: 1480, top: 760, bottom: 980, half: 38, isRed: true, isClear: true });
  paintLeg(pen, random, wear, { middle: 1655, top: 780, bottom: 980, half: 42, isRed: true, isClear: true });
  for (const pipe of [[[1346, 850], [1442, 842]], [[1346, 906], [1442, 898]]]) {
    drawLine(pen, pipe, 10, "#3a1f18");
    drawLine(pen, pipe.map((point) => { return [point[0], point[1] - 2.6]; }), 2.4, "#7a4034");
  }
  const shade = pen.createLinearGradient(0, 760, 0, 960);
  shade.addColorStop(0, "rgba(10, 14, 9, 0.8)");
  shade.addColorStop(0.5, "rgba(10, 14, 9, 0.5)");
  shade.addColorStop(1, "rgba(10, 14, 9, 0.38)");
  pen.save();
  pen.globalCompositeOperation = "source-atop";
  pen.fillStyle = shade;
  pen.fillRect(1200, 740, 600, 220);
  pen.restore();

  paintHouse(pen, random, wear);
  paintDeck(pen, random, wear);
  paintProw(pen, random, wear);
  paintHull(pen, random, wear);

  // The two white tanks on their stilts, in a cage of rails and walkways.
  const white = { wall: "#d6d9b0", foot: "#38281c", rim: "#8f967a", footShare: 0.24, legs: 46, dirt: 0.62 };
  paintTank(pen, random, wear, { left: 935, right: 975, top: 443, bottom: 577, lean: 12 }, white);
  paintTank(pen, random, wear, { left: 978, right: 1033, top: 440, bottom: 582, lean: 15 }, white);
  for (const hoop of [[948, 989, 574, 3], [993, 1048, 579, 4]]) {
    drawBroken(pen, random, [hoop[0], hoop[2]], [(hoop[0] + hoop[1]) / 2, hoop[2] + hoop[3]], 2.4, "188, 182, 142", 0.9, 9);
    drawBroken(pen, random, [(hoop[0] + hoop[1]) / 2, hoop[2] + hoop[3]], [hoop[1], hoop[2]], 1.8, "120, 118, 88", 0.8, 9);
  }
  fillShape(pen, [[930, 431], [984, 424], [1038, 430], [1038, 436], [984, 431], [931, 437]], "#4b5642");
  drawBroken(pen, random, [930, 431], [984, 424], 1.2, "188, 190, 152", 0.8, 6);
  drawBroken(pen, random, [984, 424], [1038, 430], 1.2, "160, 166, 132", 0.8, 6);
  drawLine(pen, [[946, 416], [1004, 408], [1030, 411]], 3.4, "#6e362c");
  paintRailing(pen, random, [929, 432], [984, 424], 24, "#4c5c48");
  paintRailing(pen, random, [984, 424], [1036, 431], 25, "#54634d");
  paintRailing(pen, random, [932, 420], [1028, 414], 14, "#5f6e55");
  for (const post of [936, 968, 1000, 1032]) {
    drawLine(pen, [[post, 436], [post + 1, 402 + random() * 8]], 1.4, "#3f4e3c");
  }

  // Loose cargo, reels and rope.
  paintCrate(pen, random, wear, { left: 1110, top: 600, wide: 20, deep: 42, tall: 34, colour: "#8d9372", front: "#6d755a", lid: "#a3a885" });
  fillShape(pen, [[1094, 612], [1110, 601], [1112, 612], [1098, 618]], "#4b533f");
  drawBroken(pen, random, [1094, 612], [1110, 601], 1, "176, 180, 144", 0.8, 5);
  fillShape(pen, [[1137, 611], [1146, 610], [1146, 616], [1137, 617]], "#20281c");
  paintReel(pen, 1156, 634, false);
  paintReel(pen, 1179, 629, false);
  paintCrate(pen, random, wear, { left: 1402, top: 574, wide: 28, deep: 46, tall: 30, colour: "#4b5440", front: "#363f30", lid: "#a3a382" });
  paintCrate(pen, random, wear, { left: 1448, top: 578, wide: 16, deep: 32, tall: 38, colour: "#6a8a2e", front: "#6a7044", lid: "#86a044" });
  paintCrate(pen, random, wear, { left: 1336, top: 582, wide: 34, deep: 38, tall: 44, colour: "#d0cfa6", front: "#7d8060", lid: "#c4c39c" });
  paintCrate(pen, random, wear, { left: 1369, top: 537, wide: 13, deep: 34, tall: 47, colour: "#dad8b0", front: "#858867", lid: "#cfceaa" });
  paintCrate(pen, random, wear, { left: 1560, top: 556, wide: 34, deep: 42, tall: 42, colour: "#8d9270", front: "#5b634a", lid: "#a5a983" });
  paintReel(pen, 1434, 614, false);
  paintReel(pen, 1508, 596, true);
  for (let loop = 0; loop < 5; loop += 1) {
    pen.strokeStyle = "rgba(176, 172, 126, 0.8)";
    pen.lineWidth = 1;
    pen.beginPath();
    pen.ellipse(1322 + loop * 5 + random() * 4, 632 + random() * 3, 7 + random() * 8, 2 + random() * 2, random() * 0.4 - 0.2, random() * 2, 4 + random() * 2);
    pen.stroke();
  }
  drawLine(pen, [[1074, 641], [1084, 645], [1096, 640], [1104, 644]], 1, "rgba(176, 172, 126, 0.7)");
  return finishPicture(picture, 0, VEIL_COLOUR);
}

/* ------------------------------------------------------------------ */
/* The Stormvogel's own upper works                                     */
/* ------------------------------------------------------------------ */

// One pale beam of the roof, lit along its top and dark under it.
function paintBeam(pen, random, from, to, width) {
  drawLine(pen, [[from[0], from[1] + width * 0.5], [to[0], to[1] + width * 0.5]], width, "#1d1c10");
  drawLine(pen, [from, to], width * 0.72, "#867d52");
  drawBroken(pen, random, [from[0], from[1] - width * 0.24], [to[0], to[1] - width * 0.24], width * 0.3, "206, 196, 146", 0.85, 13);
  for (let spot = 0; spot < 7; spot += 1) {
    const share = random();
    const place = [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share];
    drawBroken(pen, random, place, [place[0] + (to[0] - from[0]) * 0.07, place[1] + (to[1] - from[1]) * 0.07], width * 0.6, "62, 46, 24", 0.6, 4);
  }
}

// What stands just behind the white tower: the olive prow of the next deck, a red
// block, and the truss roof that hangs out over it.
export function paintUpperWorks(random, wear, scale) {
  const picture = openPicture(1290, -330, 1960, 560, scale);
  const { pen } = picture;
  const red = [[1432, 240], [1720, 212], [1720, 258], [1440, 333]];
  paintWall(pen, random, wear, [[1462, 326], [1720, 256], [1720, 340], [1462, 356]], "#74231a", { plate: [44, 60], seamInk: "30, 10, 8", foot: 0.4, edge: 0 });
  paintWall(pen, random, wear, red, "#b0301f", { plate: [44, 60], size: 0.6, ribs: 7, seam: 1, seamInk: "44, 12, 8", cloud: 0.5, runs: 0.55, rust: 0.2, scour: 0.2, foot: 0.3, edge: 0 });
  fillShape(pen, [[1439, 330], [1720, 255], [1720, 266], [1462, 336]], "#39392a");
  drawBroken(pen, random, [1439, 330], [1720, 255], 1.6, "150, 146, 104", 0.8, 9);
  // The curled edge at its left, worn to bare steel.
  const curl = [[1437, 236], [1443, 262], [1444, 290], [1438, 310], [1427, 318]];
  drawLine(pen, curl, 9, "#2c2016");
  drawLine(pen, curl, 5.6, "#a49a6e");
  for (let part = 0; part + 1 < curl.length; part += 1) {
    drawBroken(pen, random, [curl[part][0] - 1.6, curl[part][1]], [curl[part + 1][0] - 1.6, curl[part + 1][1]], 1.6, "222, 214, 170", 0.8, 6);
  }

  const prow = [[1311, 385], [1960, 268], [1960, 640], [1320, 420]];
  paintWall(pen, random, wear, prow, "#625d38", { plate: [56, 60], size: 0.9, seam: 1.1, seamInk: "26, 26, 13", cloud: 0.55, runs: 0.6, rust: 0.12, scour: 0.16, foot: 0.45, edge: 0 });
  cutTo(pen, prow);
  // Scratches and dried runs, paler than the paint.
  for (let scratch = 0; scratch < 120; scratch += 1) {
    const across = 1322 + random() * 260;
    const top = 385 - (across - 1311) * 0.18 + 4 + random() * random() * 130;
    const long = 5 + random() * 46;
    drawLine(pen, [[across, top], [across + long * 0.14, top + long]], 0.6 + random() * 1.1, "rgba(150, 134, 78, " + (0.06 + random() * 0.26).toFixed(2) + ")");
  }
  pen.restore();
  // The shade under its keel, a pale lip on top, and a yellow lamp at its nose.
  drawBroken(pen, random, [1320, 420], [1530, 492], 5, "18, 19, 9", 0.7, 20);
  drawBroken(pen, random, [1312, 387], [1540, 345], 3.4, "168, 154, 100", 0.95, 14);
  drawBroken(pen, random, [1312, 391], [1540, 349], 1.6, "30, 28, 14", 0.8, 18);
  fillShape(pen, [[1339, 426 - 0.5], [1347, 424], [1347, 428], [1339, 429.5]], "#a59c6c");
  fillShape(pen, [[1307, 397], [1312, 396], [1312.5, 404], [1308, 405]], "#e8cf38");

  // The truss roof: near black inside, with beams that catch the sun.
  fillShape(pen, [[1392, -330], [1960, -330], [1960, 240], [1520, 316], [1437, 250], [1396, 60]], "#0d0f08");
  fillShape(pen, [[1437, 250], [1424, 190], [1520, 236], [1520, 316]], "rgba(150, 38, 26, 0.8)");
  for (const brace of [[[1526, 60], [1444, 116]], [[1516, 128], [1432, 184]], [[1512, 206], [1442, 262]], [[1660, 90], [1560, 4]], [[1560, 90], [1660, 4]], [[1790, 80], [1690, -4]], [[1690, 80], [1790, -4]]]) {
    drawLine(pen, brace, 3, "#22291d");
    drawBroken(pen, random, brace[0], brace[1], 2.4, "172, 168, 126", 0.5, 16);
  }
  for (const beam of [[[1397, 83], [1524, 150]], [[1405, 121], [1524, 184]], [[1413, 155], [1524, 216]], [[1421, 189], [1524, 246]], [[1427, 216], [1524, 270]], [[1433, 243], [1524, 294]], [[1438, 266], [1524, 316]]]) {
    paintBeam(pen, random, beam[0], beam[1], 6);
  }
  drawLine(pen, [[1394, 58], [1408, 128], [1424, 198], [1440, 262]], 3, "#403c24");
  drawBroken(pen, random, [1393, 58], [1438, 260], 1.2, "178, 170, 122", 0.7, 13);
  for (const post of [1520, 1634, 1762]) {
    drawLine(pen, [[post, 0], [post, 200]], 7, "#1d1c10");
    drawBroken(pen, random, [post - 1.4, 0], [post - 1.4, 200], 3, "178, 168, 118", 0.8, 17);
  }
  // The edge of the roof: two chords with plates cut out between them.
  const chord = [[1392, 46], [1960, -138], [1960, -112], [1394, 72]];
  paintWall(pen, random, wear, chord, "#8b8358", { plate: [60, 40], size: 0.5, seamInk: "40, 36, 18", cloud: 0.7, runs: 0.7, rust: 0.7, scour: 0.4, foot: 0.2, edge: 0.9 });
  for (let hole = 0; hole < 12; hole += 1) {
    const from = 0.012 + hole * 0.08;
    fillShape(pen, [onWall(chord, from, 0.24), onWall(chord, from + 0.058, 0.24), onWall(chord, from + 0.046, 0.84), onWall(chord, from + 0.006, 0.84)], "#11130a");
  }
  drawBroken(pen, random, [1394, 72], [1960, -112], 2, "214, 204, 156", 0.7, 20);
  fillShape(pen, [[1404, 40], [1470, -2], [1960, -200], [1960, -142]], "#7c241a");
  paintRailing(pen, random, [1394, 44], [1960, -140], 36, "#5d5a42");
  fillShape(pen, [[1396, 40], [1400, 38], [1400, 26], [1396, 27]], "#cfd4b4");
  return finishPicture(picture, 0, VEIL_COLOUR);
}

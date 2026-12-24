// Fishing: the two rigs furthest off over the Sinking Docks (see
// ponds/sinking-docks.js): the orange town on its red legs, under a great dish, and
// the pale house of the Poelruiter behind its row of tanks.
//
// Everything is in the places of the drawing described in sinking-docks-parts.js.

import { drawLine, fillShape, finishPicture, openPicture } from "../scene-paintings.js";
import { VEIL_COLOUR } from "./sinking-docks-arcology.js";
import {
  cutTo, drawBroken, fillOnWall, layDirt, layHaze, onWall, paintBand, paintClutter, paintCupola, paintLeg, paintMast, paintRadome, paintRailing, paintTank, paintWall, roundCorner, writeOnWall,
} from "./sinking-docks-steel.js";

// How the walls of the orange town are worn: ochre paint in tall sheets, the pale
// plates under it, and the walls that face away from the light.
const OCHRE = { plate: [12, 34], size: 0.6, ribs: 3.4, seam: 0.8, seamInk: "50, 50, 28", cloud: 0.36, runs: 0.5, rust: 0.4, scour: 0.36, foot: 0.24 };
const CREAM = { plate: [12, 16], size: 0.6, seam: 0.95, seamInk: "38, 54, 40", cloud: 0.42, runs: 0.5, rust: 0.12, scour: 0.4, foot: 0.22 };
const SHADED = { plate: [15, 28], size: 0.6, ribs: 4.2, seam: 0.8, seamInk: "18, 38, 32", cloud: 0.4, runs: 0.45, rust: 0.14, scour: 0.08, foot: 0.3, edge: 0.16 };
const FAR_OFF = { plate: [12, 26], size: 0.6, ribs: 3.4, seam: 0.6, seamInk: "46, 86, 78", cloud: 0.2, runs: 0.26, rust: 0, scour: 0.3, foot: 0.15, edge: 0.3 };

/* ------------------------------------------------------------------ */
/* The great dish                                                       */
/* ------------------------------------------------------------------ */

// The dish on the tall tower: an open rim of struts round a pale bowl, dirty where
// the rain has run down it, and the arms that hold its receiver.
function paintDish(pen, random, wear) {
  // The mount it leans on.
  fillShape(pen, [[461, 334], [464, 314], [474, 305], [486, 312], [491, 330]], "#38513f");
  drawLine(pen, [[463, 330], [474, 306], [488, 328]], 1.6, "#22382c");
  drawLine(pen, [[458, 334], [493, 330]], 3, "#4a5f49");
  pen.save();
  pen.translate(470, 276);
  pen.rotate(-0.22);
  const full = Math.PI * 2;
  pen.fillStyle = "rgba(92, 122, 100, 0.86)";
  pen.beginPath();
  pen.ellipse(0, 0, 50, 37, 0, 0, full);
  pen.fill();
  // The rim is a cage: rings and spokes with gaps between them.
  for (let spoke = 0; spoke < 64; spoke += 1) {
    const turn = (spoke / 64) * full + random() * 0.03;
    const slant = 0.05 * (spoke % 2);
    drawLine(pen, [[Math.cos(turn) * 36, Math.sin(turn) * 26], [Math.cos(turn + slant) * 49, Math.sin(turn + slant) * 36]], 0.8, "rgba(44, 70, 56, " + (0.35 + random() * 0.5).toFixed(2) + ")");
  }
  for (const ring of [[50, 37, 1.6, "196, 202, 168", 0.85], [46, 34, 0.7, "44, 70, 56", 0.7], [41.5, 30.6, 0.7, "44, 70, 56", 0.6], [37.5, 27.6, 1.5, "58, 82, 66", 0.9]]) {
    for (let part = 0; part < 40; part += 1) {
      const turn = (part / 40) * full;
      const next = turn + full / 39;
      // Its lower left edge lies in shade.
      const light = 0.55 + 0.45 * Math.sin(turn + 3.6);
      drawLine(pen, [[Math.cos(turn) * ring[0], Math.sin(turn) * ring[1]], [Math.cos(next) * ring[0], Math.sin(next) * ring[1]]], ring[2] * (0.8 + 0.4 * random()), "rgba(" + ring[3] + ", " + (ring[4] * light * (0.7 + 0.3 * random())).toFixed(2) + ")");
    }
  }
  const bowl = [];
  for (let step = 0; step < 40; step += 1) {
    bowl.push([Math.cos((step / 40) * full) * 36.5, Math.sin((step / 40) * full) * 26.6]);
  }
  cutTo(pen, bowl);
  const shade = pen.createRadialGradient(12, 9, 4, 0, 0, 40);
  shade.addColorStop(0, "#d3d7b6");
  shade.addColorStop(0.55, "#bcc4a2");
  shade.addColorStop(0.86, "#97a487");
  shade.addColorStop(1, "#6f836c");
  pen.fillStyle = shade;
  pen.fillRect(-40, -30, 80, 60);
  pen.strokeStyle = "rgba(74, 94, 72, 0.5)";
  pen.lineWidth = 0.7;
  for (const share of [0.86, 0.6, 0.34]) {
    pen.beginPath();
    pen.ellipse(0, 0, 36.5 * share, 26.6 * share, 0, 0, full);
    pen.stroke();
  }
  for (let spoke = 0; spoke < 14; spoke += 1) {
    const turn = (spoke / 14) * full + 0.2;
    drawBroken(pen, random, [Math.cos(turn) * 9, Math.sin(turn) * 6], [Math.cos(turn) * 37, Math.sin(turn) * 27], 0.6, "74, 94, 72", 0.5, 5);
  }
  pen.rotate(0.22);
  layDirt(pen, random, wear.cloud, 0.45, 0.36, 1);
  layDirt(pen, random, wear.runs, 0.4, 0.5, 1.4);
  pen.restore();
  pen.restore();
  for (const arm of [[[457, 244], [470, 282]], [[442, 270], [470, 282]], [[504, 266], [470, 282]], [[466, 308], [470, 282]]]) {
    drawLine(pen, arm, 2.3, "#24382d");
    drawLine(pen, arm.map((point) => { return [point[0] - 0.6, point[1] - 0.8]; }), 0.7, "rgba(150, 160, 128, 0.7)");
  }
  fillShape(pen, [[463, 276], [474, 278], [478, 288], [468, 290]], "#2b3f32");
  drawLine(pen, [[463, 276], [474, 278]], 1, "#a4ad8a");
}

/* ------------------------------------------------------------------ */
/* The orange town                                                      */
/* ------------------------------------------------------------------ */

// The tower the dish stands on, the second one below it, and the pale wall and the
// broken landing under them.
function paintLeftTowers(pen, random, wear) {
  // A landing lost its floor: a dark green shelf, plates and bent wires.
  fillShape(pen, [[418, 416], [492, 420], [490, 482], [446, 480], [432, 462], [422, 440]], "#3f7263");
  fillShape(pen, [[458, 418], [492, 420], [490, 446], [462, 444]], "#2b5a4d");
  fillShape(pen, [[418, 416], [444, 420], [458, 432], [450, 446], [426, 440]], "#87916a");
  const shelf = [[398, 444], [489, 440], [489, 462], [438, 480]];
  paintWall(pen, random, wear, shelf, "#2f6556", Object.assign({}, SHADED, { ribs: 0 }));
  drawBroken(pen, random, [396, 444], [489, 440], 2.2, "112, 152, 126", 0.8, 9);
  for (let wire = 0; wire < 9; wire += 1) {
    const from = [398 + wire * 5 + random() * 4, 449 + wire * 1.8];
    drawLine(pen, [from, [from[0] + 8, from[1] + 12], [from[0] + 11 + random() * 10, from[1] + 24 + random() * 16]], 0.6, "rgba(58, 96, 84, 0.85)");
  }
  for (let scrap = 0; scrap < 14; scrap += 1) {
    const from = [404 + random() * 26, 494 + random() * 12];
    drawLine(pen, [from, [from[0] + 8 + random() * 16, from[1] - 5 - random() * 9]], 0.7 + random() * 1.6, "rgba(50, 82, 68, 0.9)");
  }

  const wall = [[431, 484], [562, 474], [563, 555], [432, 560]];
  paintWall(pen, random, wear, wall, "#8e976f", Object.assign({}, CREAM, { plate: [13, 17] }));
  // Its upper third is caged in, with shade behind the bars.
  for (let bar = 0; bar < 17; bar += 1) {
    const share = (bar + random() * 0.5) / 34;
    drawBroken(pen, random, onWall(wall, share, 0.02), onWall(wall, share, 0.26 + random() * 0.1), 1, "34, 52, 40", 0.7, 6);
  }
  drawBroken(pen, random, onWall(wall, 0, 0.29), onWall(wall, 0.5, 0.29), 1.2, "34, 52, 40", 0.7, 9);

  // The tall tower: a lip, a band of shade under it, ochre sheets.
  const front = [[413, 336], [493, 328], [493, 419], [413, 418]];
  const side = [[493, 328], [597, 356], [597, 424], [493, 420]];
  paintWall(pen, random, wear, side, "#74683f", SHADED);
  paintWall(pen, random, wear, front, "#a87f42", OCHRE);
  roundCorner(pen, [493, 328], [493, 420], 9, "206, 170, 100", "34, 54, 40");
  fillShape(pen, [[415, 334], [424, 330], [494, 326], [600, 350], [600, 357], [494, 335], [415, 342]], "#93854f");
  drawBroken(pen, random, [416, 334], [494, 326], 1.4, "222, 196, 132", 0.8, 8);
  fillOnWall(pen, front, 0.01, 0.99, 0.09, 0.17, "#43503a");
  fillOnWall(pen, side, 0, 1, 0.12, 0.21, "#2c4637");
  for (let bracket = 0; bracket < 22; bracket += 1) {
    const share = (bracket + 0.3 * random()) / 22;
    drawLine(pen, [onWall(front, share, 0.09), onWall(front, share + 0.012, 0.17)], 0.9, "rgba(150, 142, 92, 0.7)");
  }
  for (const down of [0.28, 0.38]) {
    fillOnWall(pen, front, 0.1, 0.9, down, down + 0.03, "#3f4430");
    drawBroken(pen, random, onWall(front, 0.1, down + 0.04), onWall(front, 0.9, down + 0.04), 0.7, "222, 188, 118", 0.6, 7);
  }
  // Its roof steps down to the right, under rails, housings and pipes.
  for (const step of [[498, 338, 26, 9], [520, 344, 34, 11], [548, 352, 44, 12]]) {
    const box = [[step[0], step[1] - step[3]], [step[0] + step[2], step[1] - step[3] + 5], [step[0] + step[2], step[1] + 6], [step[0], step[1]]];
    paintWall(pen, random, wear, box, "#7c8058", Object.assign({}, SHADED, { edge: 0.5, scour: 0.3 }));
  }
  paintClutter(pen, random, [496, 328], [598, 350], 0.95);
  paintRailing(pen, random, [494, 329], [598, 352], 9, "#3d5847");
  for (const ball of [[521, 324, 5], [544, 332, 6.4], [556, 338, 8], [566, 341, 5]]) {
    paintRadome(pen, random, ball[0], ball[1], ball[2], "186, 192, 158", "70, 100, 82");
  }
  drawLine(pen, [[570, 352], [570, 319]], 1.6, "#a1aa82");
  drawLine(pen, [[574, 352], [574, 326]], 0.8, "#4a6451");

  // The second tower: ochre above, cream below with a teal line and one big window.
  const second = [[494, 392], [566, 390], [566, 486], [494, 488]];
  const secondSide = [[566, 390], [608, 402], [608, 516], [566, 514]];
  paintWall(pen, random, wear, secondSide, "#54593b", SHADED);
  paintWall(pen, random, wear, second, "#b98c45", OCHRE);
  roundCorner(pen, [566, 392], [566, 512], 7, "216, 182, 112", "30, 50, 38");
  fillShape(pen, [[494, 392], [502, 390], [567, 387], [608, 399], [608, 405], [566, 396], [494, 401]], "#c2a463");
  drawBroken(pen, random, [495, 392], [567, 387], 1.3, "240, 222, 166", 0.8, 7);
  fillOnWall(pen, second, 0.01, 1, 0.12, 0.19, "#4d5238");
  fillOnWall(pen, secondSide, 0, 1, 0.1, 0.17, "#293f31");
  for (let bracket = 0; bracket < 16; bracket += 1) {
    const share = (bracket + random() * 0.3) / 16;
    drawLine(pen, [onWall(second, share, 0.12), onWall(second, share + 0.012, 0.19)], 0.9, "rgba(170, 152, 96, 0.75)");
  }
  const cream = [[522, 461], [566, 460], [566, 486], [522, 487]];
  paintWall(pen, random, wear, cream, "#b3b48a", Object.assign({}, CREAM, { edge: 0 }));
  drawBroken(pen, random, [520, 477], [567, 475], 3.6, "62, 146, 122", 0.95, 11);
  for (const down of [418, 428]) {
    fillShape(pen, [[552, down], [567, down - 1], [567, down + 3], [552, down + 4]], "#39452f");
    drawLine(pen, [[552, down + 5], [567, down + 4]], 0.7, "rgba(232, 200, 132, 0.7)");
  }
  fillShape(pen, [[496, 466], [521, 465], [521, 481], [496, 481]], "#2f4a3b");
  fillShape(pen, [[509, 468], [519, 468], [519, 479], [509, 479]], "#96c2b2");
  drawLine(pen, [[495, 465], [522, 464]], 1.2, "#c3c49a");
  paintClutter(pen, random, [498, 390], [606, 399], 0.5);
  paintRailing(pen, random, [572, 389], [610, 399], 7, "#3d5847");
  for (const ball of [[583, 382, 6.8], [599, 380, 7.6]]) {
    paintRadome(pen, random, ball[0], ball[1], ball[2], "194, 198, 164", "72, 102, 84");
  }
}

// The leaning house with its tiled front under a green cupola, and what it stands on.
function paintLeaningHouse(pen, random, wear) {
  const stand = [[584, 482], [617, 482], [617, 526], [586, 524]];
  paintWall(pen, random, wear, [[617, 482], [692, 492], [692, 552], [617, 552]], "#2c4537", Object.assign({}, SHADED, { edge: 0 }));
  paintWall(pen, random, wear, stand, "#a3a680", CREAM);
  const front = [[594, 412], [640, 409], [623, 481], [583, 480]];
  const side = [[640, 409], [692, 427], [698, 491], [623, 481]];
  paintWall(pen, random, wear, side, "#3a4f3f", Object.assign({}, SHADED, { plate: [12, 20], cloud: 0.8 }));
  paintWall(pen, random, wear, front, "#b0a480", { plate: [40, 60], size: 0.35, seam: 0.8, seamInk: "70, 60, 44", cloud: 0.5, runs: 0.8, rust: 0.5, scour: 0.6, foot: 0.2 });
  // Rows of tiles, each with its faded red frame, some of them gone.
  for (let row = 0; row < 7; row += 1) {
    for (let column = 0; column < 5; column += 1) {
      if (random() < 0.07) {
        continue;
      }
      const left = 0.05 + column * 0.185 + random() * 0.012;
      const top = 0.07 + row * 0.128 + random() * 0.008;
      const tile = [onWall(front, left, top), onWall(front, left + 0.155, top), onWall(front, left + 0.155, top + 0.105), onWall(front, left, top + 0.105)];
      fillShape(pen, tile, "rgba(148, 74, 56, " + (0.12 + random() * 0.3).toFixed(2) + ")");
      drawBroken(pen, random, tile[0], tile[1], 0.8, "132, 62, 48", 0.75, 3);
      drawBroken(pen, random, tile[1], tile[2], 0.8, "112, 54, 42", 0.75, 3);
      drawBroken(pen, random, tile[3], tile[2], 0.7, "92, 62, 46", 0.7, 3);
      drawBroken(pen, random, tile[0], tile[3], 0.6, "228, 214, 172", 0.45, 3);
    }
  }
  drawBroken(pen, random, front[0], front[3], 1.2, "232, 224, 184", 0.8, 6);
  drawBroken(pen, random, front[1], front[2], 1.6, "222, 214, 172", 0.8, 6);
  drawBroken(pen, random, [583, 481], [624, 482], 1.8, "212, 208, 170", 0.8, 8);
  // The lip of its roof, with lamps, and red pipes and hoses hung on its shaded side.
  fillShape(pen, [[590, 411], [598, 407], [642, 404], [694, 423], [702, 428], [692, 431], [640, 412], [594, 415]], "#8b8a66");
  drawBroken(pen, random, [590, 411], [642, 405], 1.5, "228, 226, 188", 0.9, 7);
  for (const lamp of [[645, 415], [652, 417], [659, 419]]) {
    pen.fillStyle = "#f4fbe6";
    pen.fillRect(lamp[0], lamp[1], 3 + random() * 2, 2.2);
  }
  for (let pipe = 0; pipe < 9; pipe += 1) {
    const from = [648 + random() * 16, 430 + random() * 9];
    drawLine(pen, [from, [from[0] + 12 + random() * 20, from[1] - 3 + random() * 6]], 0.8 + random() * 1.2, "rgba(182, 78, 66, " + (0.55 + random() * 0.4).toFixed(2) + ")");
  }
  for (const across of [656, 664, 672, 680]) {
    drawLine(pen, [[across, 428], [across + 1, 442]], 1.1, "#a5493e");
  }
  drawLine(pen, [[651, 452], [660, 444], [668, 441], [667, 448], [659, 450], [664, 453]], 1, "#a9b496");
  paintCupola(pen, random, wear, 648, 406, 19, 16);
  paintClutter(pen, random, [664, 410], [698, 424], 0.8);
  drawLine(pen, [[669, 418], [669, 382]], 0.9, "#486554");
  drawLine(pen, [[665, 390], [673, 390]], 0.7, "#486554");

  // Low sheds at its foot: one pale and boxy, one in the shade.
  const low = [[559, 516], [612, 513], [612, 536], [559, 537]];
  paintWall(pen, random, wear, low, "#bcbd98", Object.assign({}, CREAM, { plate: [22, 20], edge: 0.8 }));
  paintWall(pen, random, wear, [[612, 513], [640, 518], [640, 537], [612, 536]], "#4d6450", SHADED);
}

// The towers at the right end of the deck, half blue with haze, and the low works
// in front of them.
function paintRightTowers(pen, random, wear) {
  const far = Object.assign({}, FAR_OFF, { edge: 0.5 });
  paintWall(pen, random, wear, [[688, 430], [727, 431], [727, 515], [688, 512]], "#5f9488", FAR_OFF);
  paintWall(pen, random, wear, [[798, 424], [840, 418], [840, 512], [798, 512]], "#6a988c", FAR_OFF);
  paintRailing(pen, random, [690, 430], [726, 430], 5, "#5b8a7e");
  // A round-cornered tower, orange on its lit side only.
  const lit = [[725, 424], [748, 420], [748, 512], [725, 512]];
  const blue = [[748, 420], [800, 425], [800, 512], [748, 512]];
  paintWall(pen, random, wear, blue, "#6ba096", far);
  paintWall(pen, random, wear, lit, "#b3935a", Object.assign({}, OCHRE, { cloud: 0.4 }));
  roundCorner(pen, [748, 420], [748, 512], 9, "214, 184, 122", "76, 128, 116");
  for (const down of [0.12, 0.25, 0.38]) {
    fillOnWall(pen, lit, 0.02, 1, down, down + 0.04, "#4e6249");
    fillOnWall(pen, blue, 0, 0.95, down, down + 0.04, "#44756a");
    drawBroken(pen, random, onWall(lit, 0, down + 0.05), onWall(lit, 1, down + 0.05), 0.7, "232, 208, 148", 0.6, 5);
  }
  drawBroken(pen, random, [725, 498], [800, 498], 2.4, "72, 142, 126", 0.7, 9);
  paintClutter(pen, random, [728, 421], [800, 424], 0.6);
  for (const ball of [[733, 420, 4], [779, 418, 4.8], [811, 412, 7], [821, 409, 6]]) {
    paintRadome(pen, random, ball[0], ball[1], ball[2], "196, 206, 178", "100, 142, 126");
  }

  const front = [[836, 412], [866, 405], [866, 545], [836, 540]];
  const side = [[866, 405], [938, 410], [938, 548], [866, 545]];
  paintWall(pen, random, wear, side, "#6b8672", Object.assign({}, SHADED, { seamInk: "36, 60, 48", scour: 0.35 }));
  paintWall(pen, random, wear, front, "#bb923f", OCHRE);
  roundCorner(pen, [866, 405], [866, 545], 9, "226, 188, 112", "48, 74, 58");
  fillShape(pen, [[836, 410], [848, 404], [866, 401], [940, 403], [940, 411], [868, 411], [838, 418]], "#a9a578");
  drawBroken(pen, random, [838, 410], [940, 403], 1.4, "236, 230, 186", 0.8, 9);
  paintBand(pen, random, side, 0.18, 0.62, 0.16, 0.19, "#2f4a3c");
  paintClutter(pen, random, [880, 402], [938, 403], 0.9);
  paintCupola(pen, random, wear, 873, 401, 17, 14);
  // A pair of rusty drums on the roof.
  const drum = { wall: "#8c6040", foot: "#5b4430", rim: "#a89468", footShare: 0.12, legs: 0, dirt: 0.9 };
  paintTank(pen, random, wear, { left: 898, right: 909, top: 374, bottom: 401, lean: 0 }, drum);
  paintTank(pen, random, wear, { left: 909, right: 921, top: 370, bottom: 402, lean: 0 }, drum);
  drawLine(pen, [[915, 368], [915, 358]], 0.8, "#4c5a44");

  // The leaning ochre shed at the edge, tangled in red cable.
  paintWall(pen, random, wear, [[884, 526], [1070, 508], [1070, 634], [884, 634]], "#2a4236", SHADED);
  const shed = [[901, 489], [938, 476], [936, 516], [888, 527]];
  paintWall(pen, random, wear, shed, "#c2953f", Object.assign({}, OCHRE, { ribs: 4.4 }));
  paintWall(pen, random, wear, [[938, 476], [990, 470], [990, 515], [936, 516]], "#3d2f22", SHADED);
  for (let cable = 0; cable < 8; cable += 1) {
    const from = [886 + random() * 12, 470 + random() * 6];
    drawLine(pen, [from, [from[0] + 8, from[1] + 12 - random() * 18], [from[0] + 18 + random() * 10, from[1] + 8], [from[0] + 30 + random() * 10, from[1] - 8 + random() * 14]], 0.7 + random() * 0.6, "rgba(170, 84, 76, 0.85)");
  }
}

// What lies about on the deck between the towers.
function paintDeckWorks(pen, random, wear) {
  paintWall(pen, random, wear, [[640, 540], [856, 526], [856, 549], [640, 553]], "#3c5a4a", SHADED);
  paintWall(pen, random, wear, [[760, 512], [856, 511], [856, 531], [760, 533]], "#33503f", SHADED);
  paintWall(pen, random, wear, [[718, 522], [762, 519], [762, 530], [718, 532]], "#93a183", Object.assign({}, CREAM, { plate: [14, 8] }));
  // A gangway on trestles.
  drawLine(pen, [[686, 510], [708, 520], [720, 521]], 2.4, "#93a081");
  drawLine(pen, [[686, 512], [704, 524]], 1, "#33483a");
  for (const across of [690, 700, 712]) {
    drawLine(pen, [[across, 514 + (across - 690) * 0.4], [across + 4, 540]], 1, "#3b5343");
    drawLine(pen, [[across + 5, 516 + (across - 690) * 0.4], [across - 3, 538]], 0.7, "#3b5343");
  }
  // An aerial on a post, with a dark cup under its ball.
  fillShape(pen, [[714, 500], [727, 500], [726, 522], [715, 522]], "#97a486");
  drawLine(pen, [[724, 500], [724, 522]], 2.4, "#4f6756");
  paintRadome(pen, random, 720, 490, 8.4, "206, 208, 176", "72, 102, 84");
  drawLine(pen, [[712, 495], [729, 495]], 1.6, "#39513f");
  const boxes = [[660, 532, 15, 17, "#9ba37e"], [679, 538, 9, 10, "#6e8068"], [719, 533, 12, 15, "#77a596"], [733, 529, 8, 17, "#d8d6b6"], [752, 537, 14, 9, "#64745a"], [789, 533, 18, 12, "#9b8c68"], [812, 536, 10, 10, "#7d8a68"], [838, 529, 23, 17, "#a8b195"], [867, 535, 12, 11, "#73816a"]];
  for (const box of boxes) {
    const [left, top, wide, tall, colour] = box;
    paintWall(pen, random, wear, [[left, top], [left + wide, top - 1], [left + wide, top + tall], [left, top + tall + 0.6]], colour, { plate: [wide * 0.6, tall * 0.6], size: 0.3, seam: 0.7, cloud: 0.6, runs: 0.8, edge: 0.7 });
    fillShape(pen, [[left + wide, top - 1], [left + wide + 5, top + 1], [left + wide + 5, top + tall], [left + wide, top + tall]], "#3d5546");
  }
  drawBroken(pen, random, [842, 531], [860, 530], 3, "176, 66, 54", 0.9, 6);
  drawLine(pen, [[686, 537], [686, 547]], 2.6, "#b05a4a");
  for (let post = 0; post < 16; post += 1) {
    const across = 646 + post * 14 + random() * 9;
    drawLine(pen, [[across, 550 - (across - 646) * 0.02], [across, 540 - random() * 5]], 0.8, "rgba(52, 76, 60, 0.9)");
  }
}

// The hull under the town: a lit side and a shaded one, hung with frames and rubbed
// by the sea.
function paintTownHull(pen, random, wear) {
  const lit = [[427, 558], [752, 546], [752, 628], [441, 632]];
  const shaded = [[752, 546], [934, 556], [934, 636], [752, 628]];
  paintWall(pen, random, wear, shaded, "#2b4336", Object.assign({}, SHADED, { plate: [34, 22], foot: 0.35 }));
  paintWall(pen, random, wear, lit, "#4e6a52", { plate: [30, 20], size: 0.6, seam: 0.8, seamInk: "24, 46, 36", cloud: 0.55, runs: 0.5, rust: 0.1, scour: 0.12, foot: 0.42, edge: 0 });
  // The deck's worn edge, with frames folded out over it and the shade under it.
  fillShape(pen, [[427, 556], [560, 549], [752, 541], [756, 546], [752, 551], [560, 557], [428, 563]], "#a3a884");
  drawBroken(pen, random, [427, 557], [752, 543], 1.3, "226, 226, 190", 0.8, 11);
  drawBroken(pen, random, [428, 565], [752, 552], 2.4, "20, 40, 30", 0.7, 15);
  let across = 562;
  while (across < 884) {
    const down = 549 - Math.min(190, across - 562) * 0.028 + Math.max(0, across - 752) * 0.05;
    drawLine(pen, [[across, down + 6], [across + 8 + random() * 4, down - 4 - random() * 3]], 1.1, "rgba(212, 216, 182, 0.85)");
    drawLine(pen, [[across + 2, down + 6], [across + 10, down - 3]], 0.9, "rgba(24, 40, 30, 0.8)");
    if (random() < 0.3) {
      fillShape(pen, [[across + 2, down + 1], [across + 11, down - 1], [across + 11, down + 3], [across + 2, down + 5]], "#22362a");
    }
    across += 8 + random() * 13;
  }
  for (let dash = 0; dash < 17; dash += 1) {
    drawLine(pen, [[602 + dash * 7.6, 566 - dash * 0.3], [606 + dash * 7.6, 565.8 - dash * 0.3]], 1, "rgba(190, 200, 166, " + (0.2 + random() * 0.5).toFixed(2) + ")");
  }
  // The painted marks, half worn off.
  for (const mark of [[577, 573, 7, 13], [591, 572, 7, 13], [579, 597, 6, 14], [593, 596, 6, 14]]) {
    fillShape(pen, [[mark[0], mark[1]], [mark[0] + mark[2], mark[1] - 0.4], [mark[0] + mark[2] + 0.6, mark[1] + mark[3]], [mark[0] + 0.6, mark[1] + mark[3]]], "rgba(192, 200, 164, 0.82)");
    for (let chip = 0; chip < 7; chip += 1) {
      pen.fillStyle = "rgba(84, 98, 72, 0.7)";
      pen.fillRect(mark[0] + random() * mark[2], mark[1] + random() * mark[3], 0.6 + random() * 2.4, 0.6 + random() * 1.4);
    }
  }
  for (const strip of [[551, 577, 0.4], [610, 636, 0.85], [639, 665, 0.8], [670, 695, 0.85], [699, 727, 0.75]]) {
    drawBroken(pen, random, [strip[0], 628], [strip[1], 627.4], 5, "190, 196, 156", strip[2], 9);
    drawBroken(pen, random, [strip[0], 627], [strip[1], 626.4], 0.8, "60, 80, 62", 0.8, 7);
  }
  for (let post = 0; post < 5; post += 1) {
    const at = 774 + post * 30 + random() * 12;
    drawBroken(pen, random, [at, 566], [at - 3, 612], 0.9, "150, 174, 150", 0.5, 7);
  }
  for (let lamp = 0; lamp < 9; lamp += 1) {
    const at = 780 + random() * 140;
    drawLine(pen, [[at, 625 + random() * 3], [at + 2, 621 + random() * 2]], 1.4, "rgba(196, 206, 158, 0.75)");
  }
}

// The orange town on its four legs: ochre towers, a great dish, green cupolas.
export function paintOrangeRig(random, wear, scale) {
  const picture = openPicture(380, 224, 1070, 800, scale);
  const { pen } = picture;
  for (const leg of [[530, 622, 30, false], [865, 624, 29, true], [716, 620, 31, true], [1010, 626, 28, false]]) {
    paintLeg(pen, random, wear, { middle: leg[0], top: leg[1], bottom: 792, half: leg[2], isRed: leg[3], isClear: false });
  }
  paintRightTowers(pen, random, wear);
  fillShape(pen, [[560, 474], [700, 480], [760, 512], [760, 556], [430, 560]], "#2c4639");
  fillShape(pen, [[740, 536], [1000, 526], [1000, 566], [740, 556]], "#2a4236");
  paintDeckWorks(pen, random, wear);
  paintLeftTowers(pen, random, wear);
  paintLeaningHouse(pen, random, wear);
  paintTownHull(pen, random, wear);
  paintDish(pen, random, wear);
  layHaze(picture, VEIL_COLOUR, 0.24, 0.32, 640);
  return finishPicture(picture, 0, VEIL_COLOUR);
}

/* ------------------------------------------------------------------ */
/* The Poelruiter                                                       */
/* ------------------------------------------------------------------ */

// Hair-thin wires, bent by the wind, each in its own way.
function paintWires(pen, random) {
  for (let wire = 0; wire < 17; wire += 1) {
    const foot = 1232 + wire * 12 + random() * 20;
    const lean = (random() - 0.42) * 170;
    const tall = 170 + random() * 300;
    const bend = 2 + random() * 5;
    const points = [];
    for (let step = 0; step <= 18; step += 1) {
      const share = step / 18;
      points.push([foot + lean * share * share + Math.sin(share * bend + wire) * 8, 214 - tall * share]);
    }
    for (let step = 0; step < 18; step += 1) {
      drawLine(pen, [points[step], points[step + 1]], 1.7 - step * 0.05, "rgba(52, 92, 88, " + (0.8 - step * 0.025).toFixed(2) + ")");
    }
  }
}

// Dark round aerials of wire and leaves, tangled like birds' nests.
function paintNest(pen, random, across, down, radius) {
  const shade = pen.createRadialGradient(across - radius * 0.4, down - radius * 0.4, 1, across, down, radius);
  shade.addColorStop(0, "rgba(82, 98, 58, 0.95)");
  shade.addColorStop(1, "rgba(30, 58, 44, 0.95)");
  const outline = [];
  for (let step = 0; step < 34; step += 1) {
    const turn = (step / 34) * Math.PI * 2;
    const reach = radius * (0.9 + random() * 0.16);
    outline.push([across + Math.cos(turn) * reach, down + Math.sin(turn) * reach]);
  }
  fillShape(pen, outline, shade);
  for (let strand = 0; strand < 60; strand += 1) {
    const turn = random() * 6.3;
    const away = Math.sqrt(random()) * radius * 0.9;
    const from = [across + Math.cos(turn) * away, down + Math.sin(turn) * away];
    const light = 0.5 - 0.35 * Math.cos(turn - 3.9);
    drawLine(pen, [from, [from[0] + (random() - 0.5) * 7, from[1] + (random() - 0.5) * 7]], 0.7, "rgba(" + Math.round(150 - 110 * light) + ", " + Math.round(166 - 100 * light) + ", " + Math.round(104 - 58 * light) + ", 0.6)");
  }
}

// The Poelruiter behind: a big pale house with a red letter, a row of tanks, a mast,
// and long bent wires standing up into the sky.
export function paintPoelruiter(random, wear, scale) {
  const picture = openPicture(900, -330, 1860, 470, scale);
  const { pen } = picture;
  paintWires(pen, random);
  paintMast(pen, random, 1156, 352, 266, 7);

  const front = [[1212, 224], [1334, 187], [1336, 388], [1211, 356]];
  const side = [[1334, 187], [1840, 262], [1840, 440], [1336, 388]];
  const worn = { plate: [19, 34], size: 0.6, ribs: 5, seam: 1.15, seamInk: "44, 72, 58", cloud: 0.45, runs: 0.55, rust: 0.08, scour: 0.4, foot: 0.3, edge: 0 };
  paintWall(pen, random, wear, side, "#5b8a7a", Object.assign({}, worn, { plate: [30, 34], seamInk: "30, 66, 58", scour: 0.3 }));
  // Old letters show through the paint of its shaded side.
  writeOnWall(pen, "POELRUITER", 1480, 306, 46, 210, "rgba(42, 80, 70, 0.8)", 0.14);
  paintWall(pen, random, wear, front, "#a0ae88", worn);
  roundCorner(pen, [1334, 187], [1336, 388], 13, "214, 222, 186", "64, 104, 90");
  // The rim of the roof, with shade under it.
  fillShape(pen, [[1209, 224], [1216, 218], [1326, 183], [1340, 183], [1840, 257], [1840, 262], [1338, 189], [1326, 189], [1211, 227]], "#a3b190");
  drawBroken(pen, random, [1211, 223], [1328, 183], 1.5, "236, 240, 212", 0.85, 9);
  drawBroken(pen, random, [1214, 232], [1330, 196], 2.2, "58, 88, 70", 0.6, 11);
  drawBroken(pen, random, [1338, 197], [1700, 249], 2.2, "34, 70, 62", 0.6, 15);
  // Dark bands that run round its corner in pairs, at the top and at the foot.
  for (const down of [0.14, 0.235, 0.8, 0.875]) {
    paintBand(pen, random, side, 0, 0.66, down, down + 0.05, "#2b5549");
    fillOnWall(pen, front, 0.86, 1, down + 0.012, down + 0.058, "#48695a");
    drawBroken(pen, random, onWall(front, 0.86, down + 0.064), onWall(front, 1, down + 0.056), 1, "226, 232, 198", 0.7, 6);
  }
  for (const down of [0.3, 0.42]) {
    fillOnWall(pen, front, 0, 0.07, down, down + 0.045, "#46664f");
  }
  // The red letter, flaked away by the weather.
  writeOnWall(pen, "A", 1268, 282, 86, 54, "rgba(168, 78, 62, 0.8)", -0.24);
  cutTo(pen, [[1238, 246], [1296, 226], [1298, 312], [1238, 322]]);
  for (let chip = 0; chip < 200; chip += 1) {
    pen.fillStyle = "rgba(" + Math.round(140 + random() * 26) + ", " + Math.round(154 + random() * 26) + ", 122, " + (0.4 + random() * 0.55).toFixed(2) + ")";
    pen.fillRect(1240 + random() * 56, 236 + random() * 82, 0.7 + random() * 2.2, 1 + random() * random() * 9);
  }
  pen.restore();

  // Low roofs behind the red house, and two tangled aerials on them.
  paintWall(pen, random, wear, [[1046, 412], [1140, 416], [1140, 448], [1046, 448]], "#5f8f7e", FAR_OFF);
  paintRailing(pen, random, [1056, 413], [1140, 416], 6, "#3e6656");
  paintWall(pen, random, wear, [[926, 418], [1048, 414], [1048, 444], [926, 446]], "#7c352a", { plate: [18, 14], size: 0.4, seamInk: "40, 24, 18", cloud: 0.8, runs: 1, scour: 0.3, foot: 0.4 });
  fillShape(pen, [[930, 416], [975, 398], [1040, 402], [1050, 412], [1048, 418], [930, 422]], "#4a5344");
  drawBroken(pen, random, [932, 415], [975, 399], 1.4, "176, 182, 144", 0.8, 6);
  drawBroken(pen, random, [975, 399], [1042, 403], 1.4, "146, 158, 124", 0.7, 6);
  paintClutter(pen, random, [940, 412], [1040, 402], 0.9);
  drawLine(pen, [[1048, 408], [1048, 390]], 2, "#2f4636");
  drawLine(pen, [[1074, 408], [1074, 390]], 2, "#2f4636");
  paintNest(pen, random, 1048, 394, 14.5);
  paintNest(pen, random, 1074, 391, 15.5);

  // The tall white tank, then the row of dark ones between their pale posts.
  paintTank(pen, random, wear, { left: 1174, right: 1210, top: 294, bottom: 358, lean: 0 }, { wall: "#d2d6ae", foot: "#a9ae88", rim: "#8c9c7e", footShare: 0.1, legs: 0, dirt: 0.6 });
  paintRailing(pen, random, [1172, 291], [1211, 289], 8, "#486353");
  fillShape(pen, [[1128, 359], [1144, 354], [1144, 440], [1130, 434]], "#a9b48c");
  drawBroken(pen, random, [1129, 360], [1130, 432], 1.2, "226, 230, 196", 0.7, 9);
  fillShape(pen, [[1136, 372], [1332, 360], [1332, 434], [1136, 446]], "#2c3f33");
  for (let tank = 0; tank < 6; tank += 1) {
    const left = 1135 + tank * 32 + random() * 2;
    paintTank(pen, random, wear, { left, right: left + 29 + random() * 2, top: 361 - tank * 2.4 + random() * 2, bottom: 444 - tank * 2, lean: 0 }, { wall: "#7f8a66", foot: "#39482f", rim: "#8f9a76", footShare: 0.2 + random() * 0.1, legs: 0, dirt: 0.7 });
  }
  for (const post of [[1226, 354, 1230, 434], [1290, 350, 1296, 426]]) {
    drawLine(pen, [[post[0], post[1]], [post[2], post[3]]], 4.4, "#a7b189");
    drawLine(pen, [[post[0] + 2, post[1]], [post[2] + 2, post[3]]], 1.2, "#4b604a");
  }
  for (const lamp of [[1168, 398, 1171, 430], [1199, 392, 1204, 427]]) {
    drawBroken(pen, random, [lamp[0], lamp[1]], [lamp[2], lamp[3]], 2.4, "238, 246, 222", 0.95, 9);
  }
  paintRailing(pen, random, [1130, 357], [1334, 342], 11, "#33493b");
  paintRailing(pen, random, [1134, 350], [1330, 335], 9, "#486353");
  const post = [[1328, 344], [1346, 342], [1346, 430], [1330, 430]];
  paintWall(pen, random, wear, post, "#a9b58f", Object.assign({}, CREAM, { plate: [20, 30] }));
  layHaze(picture, "100, 156, 140", 0.16, 0.16, 440);
  return finishPicture(picture, 0, VEIL_COLOUR);
}

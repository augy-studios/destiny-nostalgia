// Fishing: the left bank of the Forgotten Shore (see ponds/forgotten-shore.js), all of
// it in shade: tall concrete slabs leaning back below a road, with a hut, a gantry and
// lamps on the road, layered rock beside the slabs and a slope of sand down to the water.
//
// The end of it that the player sees is laid out in a close-up of the drawing (see
// closeUp()).

import { inkOf } from "../scene-cave.js";
import { drawLine, fillShape, finishPicture, openPicture } from "../scene-paintings.js";
import { noiseAt, stepBetween } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";
import { closeUp, concreteOf, hangCable, paintBush, paintDune, paintPole, paintStack, paintTuft, skinShape, steelOf } from "./forgotten-shore-stuff.js";

// The close-up that the end of the quay is laid out in.
const near = closeUp(0, 183.3, 3.6);

// Steel in shade.
const SHADED_STEEL = { paint: [50, 49, 56], rust: [66, 46, 41], rusty: 0.36, seams: 12, light: 0.86, haze: 0, seed: 4 };

/* ------------------------------------------------------------------ */
/* On the road                                                          */
/* ------------------------------------------------------------------ */

// A lamp post at the roadside, its foot at [across, down] in the drawing and `tall`
// points high, leaning a little. Its arm reaches `arm` to the left, held by a stay.
function paintLamp(pen, random, across, down, tall, wide, arm) {
  const lean = tall * 0.044;
  const top = [across + lean, down - tall];
  fillShape(pen, [[across - wide, down + 0.8], [across - wide * 0.86, down - 8], [across + wide * 0.8, down - 9], [across + wide * 1.1, down + 1.2]], "#17161a");
  paintPole(pen, random, [across, down], [across + lean * 0.4, down - tall * 0.4], wide * 1.25, [50, 45, 50], 0);
  paintPole(pen, random, [across + lean * 0.4, down - tall * 0.4], top, wide, [50, 45, 50], 0);
  if (arm < 12) {
    hangCable(pen, [top, [top[0] + 1, top[1] - 5], [top[0] + arm, top[1] - 6], [top[0] + arm + 1, top[1] - 3]], wide * 0.8, "#2b272d");
    return;
  }
  hangCable(pen, [[top[0], top[1] + 6], [top[0] + 0.6, top[1] - 3], [top[0] - 5, top[1] - 4.6], [top[0] - arm, top[1] - 3.4]], wide * 0.6, "#29262c");
  drawLine(pen, [[top[0] - 1, top[1] + 5], [top[0] - arm * 0.5, top[1] + 0.4], [top[0] - arm * 0.86, top[1] - 2.6]], wide * 0.28, "#2f2b32");
  drawLine(pen, [[top[0] - arm - 1.6, top[1] - 2.6], [top[0] - arm + 9, top[1] - 2.8]], wide * 0.7, "#1c1b20");
}

// A handrail along the road from `from` to `to`: two bent rails on uneven posts.
function paintRail(pen, random, from, to, tall) {
  const count = Math.max(2, Math.round((to[0] - from[0]) / 11));
  const tops = [];
  for (let post = 0; post <= count; post += 1) {
    const share = post / count;
    const foot = [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share];
    const top = [foot[0] + (random() - 0.5) * 1.4, foot[1] - tall * (0.94 + random() * 0.1)];
    tops.push(top);
    if (random() < 0.88) {
      drawLine(pen, [foot, top], 0.9, inkOf([92 + random() * 30, 62, 62], 0.95));
    }
  }
  drawLine(pen, tops, 1.1, "#3a3338");
  drawLine(pen, tops.map((top) => { return [top[0], top[1] + tall * 0.46]; }), 0.8, "#443a3e");
}

// The hut at the roadside, the gantry that leads out of it on its braced legs, and the
// machinery under it.
function paintHut(picture, scale, tile, random) {
  const { pen } = picture;
  // Fills an outline in the close-up with steel.
  function plate(points, rough, look) {
    skinShape(picture, scale, tile, near(points), rough, steelOf(tile, Object.assign({}, SHADED_STEEL, look)));
  }
  // Braces and a ladder, with daylight between them.
  for (const brace of [[132, 556, 300, 690, 9], [176, 700, 292, 578, 8], [168, 574, 292, 592, 9], [176, 600, 290, 612, 6], [246, 580, 246, 700, 6], [282, 580, 282, 706, 8], [268, 580, 268, 700, 4], [140, 640, 230, 630, 6]]) {
    const ends = near([[brace[0], brace[1]], [brace[2], brace[3]]]);
    paintPole(pen, random, ends[0], ends[1], brace[4] / 3.6, [46, 43, 48], 0);
  }
  for (let rung = 0; rung < 9; rung += 1) {
    drawLine(pen, near([[268, 590 + rung * 13], [283, 590 + rung * 13 + random() * 3]]), 0.8, "#29262b");
  }
  // Its beam, and the solid end that it rests on.
  plate([[10, 468], [90, 480], [214, 500], [300, 516], [300, 584], [214, 572], [120, 556], [10, 546]], 0.5, { top: 312, seams: 9 });
  drawLine(pen, near([[10, 470], [90, 482], [214, 502]]), 0.9, "#6d5a58");
  drawLine(pen, near([[10, 520], [120, 532], [214, 548], [296, 560]]), 0.8, "rgba(12, 11, 14, 0.8)");
  plate([[212, 454], [262, 462], [344, 479], [345, 600], [342, 706], [296, 704], [294, 600], [282, 582], [214, 572]], 0.5, { paint: [62, 58, 64], top: 309, seams: 13, light: 0.96, seed: 9 });
  plate([[304, 474], [344, 480], [343, 704], [306, 702]], 0.4, { paint: [40, 40, 47], top: 312, light: 0.8, seed: 12 });
  drawLine(pen, near([[212, 454], [262, 462], [344, 479]]), 0.9, "#8b7672");
  for (const stain of [[230, 470, 60], [250, 474, 90], [282, 480, 50], [324, 490, 120]]) {
    const ends = near([[stain[0], stain[1]], [stain[0] + 2, stain[1] + stain[2]]]);
    drawLine(pen, ends, 1.6, "rgba(84, 52, 42, 0.42)");
  }
  paintRail(pen, random, near([[14, 474]])[0], near([[212, 500]])[0], 15);
  hangCable(pen, near([[20, 392], [80, 402], [142, 414], [152, 424], [146, 452], [138, 482]]), 1, "#3f363b");
  // Engines and tanks in the dark under it.
  plate([[-20, 552], [60, 540], [128, 556], [134, 640], [206, 652], [208, 706], [-20, 706]], 0.8, { paint: [24, 23, 27], rust: [40, 28, 26], top: 336, seams: 5, seed: 17 });
  for (const rib of [20, 44, 70, 96, 118]) {
    drawLine(pen, near([[rib, 566], [rib - 2, 648]]), 1, "rgba(66, 58, 62, 0.65)");
  }
  // The hut itself, under a heavy flat roof. It goes on out of sight to the left.
  plate([[-250, 338], [28, 336], [22, 420], [17, 560], [14, 708], [-250, 708]], 0.5, { paint: [32, 32, 38], top: 278, seams: 15, seed: 21 });
  plate([[-262, 286], [10, 290], [76, 308], [77, 332], [30, 346], [-262, 344]], 0.6, { paint: [38, 37, 43], top: 262, seams: 26, seed: 23 });
  drawLine(pen, near([[-262, 286], [10, 290], [76, 309]]), 1, "#756664");
  drawLine(pen, near([[30, 348], [24, 440], [16, 700]]), 0.8, "#4d4449");
  for (const pane of [[-190, 400, -120, 470], [-90, 404, -30, 474]]) {
    plate([[pane[0], pane[1]], [pane[2], pane[1] + 2], [pane[2] - 1, pane[3]], [pane[0] + 2, pane[3] - 3]], 0.5, { paint: [70, 82, 92], rust: [40, 38, 42], rusty: 0.5, top: 294, seams: 7, seed: 28 });
  }
}

// A row of low sheds farther along the road, to the left of the view of most screens.
function paintSheds(picture, scale, tile, random) {
  const { pen } = picture;
  for (const shed of [[-1190, -1040, 282, 1], [-1050, -930, 306, 2], [-940, -862, 330, 3]]) {
    const [left, right, top, seed] = shed;
    skinShape(picture, scale, tile, [[left, 392], [left + 2, top + 8], [right - 3, top + 10], [right, 392]], 1, steelOf(tile, Object.assign({}, SHADED_STEEL, { top: top + 8, seed: seed * 7, light: 0.7 })));
    skinShape(picture, scale, tile, [[left - 7, top + 11], [left - 5, top], [left + (right - left) * 0.6, top - 4], [right + 8, top + 4], [right + 7, top + 13]], 0.8, steelOf(tile, Object.assign({}, SHADED_STEEL, { paint: [62, 59, 64], top, seed: seed * 7 + 2 })));
    for (let part = 0; part < 7; part += 1) {
      const across = left + 10 + random() * (right - left - 26);
      const down = top + 20 + random() * 34;
      fillShape(pen, [[across, down], [across + 5 + random() * 9, down + random()], [across + 5 + random() * 8, down + 9 + random() * 12], [across + 1, down + 10 + random() * 8]], inkOf([18 + random() * 40, 20 + random() * 36, 26 + random() * 34], 0.9));
    }
  }
}

/* ------------------------------------------------------------------ */
/* The slabs                                                            */
/* ------------------------------------------------------------------ */

// The slabs from left to right, each worn in its own way and with a dark gap beside it,
// and the last one, which stands proud and shows its edge.
function paintSlabs(picture, scale, tile, random) {
  const { pen } = picture;
  fillShape(pen, [[-1200, 390], [60, 390], [150, 401], [178, 405], [246, 566], [-1200, 566]], "#0d0b0d");
  let slab = -1196;
  while (slab < 168) {
    let wide = 26 + random() * 14 + 16 * smoothStep(-30, -140, slab);
    if (slab + wide > 168) {
      wide = 182 - slab;
    }
    const tone = 0.6 + random() * 0.5;
    // They lean the more the nearer they are to the end.
    const lean = 0.17 + 0.14 * smoothStep(-20, 180, slab) + (random() - 0.5) * 0.02;
    const top = 391 + random() * random() * 14;
    const tall = 176 - (top - 391);
    const slip = (random() - 0.5) * 3;
    const face = concreteOf(tile, { lean, top, colour: [82, 72, 70], tone, seed: slab * 0.7 + 900, tall });
    skinShape(picture, scale, tile, [[slab, top + slip], [slab + wide * 0.4, top + (random() - 0.5) * 3], [slab + wide - 1.8, top - slip], [slab + wide - 1.8 + lean * tall, 566], [slab + lean * tall, 566]], 1, (across, down) => {
      const colour = face(across, down);
      // Its left edge catches the light, and its right one lies in the gap's shadow.
      const aside = across - lean * (down - top) - slab;
      const light = 1 + 0.6 * smoothStep(2.4, 0.6, aside) - 0.45 * smoothStep(wide - 7, wide - 1.8, aside);
      return [colour[0] * light, colour[1] * light, colour[2] * light];
    });
    // Ribs cast into some of them.
    if (random() < 0.5) {
      const rib = slab + wide * (0.34 + random() * 0.3);
      drawLine(pen, [[rib, top + 5], [rib + lean * tall * 0.9, top + tall * 0.9]], 1.6, "rgba(8, 6, 8, 0.6)");
      drawLine(pen, [[rib - 1.6, top + 5], [rib - 1.6 + lean * tall * 0.9, top + tall * 0.9]], 0.7, "rgba(116, 102, 98, 0.4)");
    }
    slab += wide;
  }
  const dark = concreteOf(tile, { lean: 0.36, top: 392, colour: [44, 38, 40], tone: 0.8, seed: 77, tall: 160 });
  skinShape(picture, scale, tile, near([[628, 772], [690, 752], [720, 756], [770, 900], [860, 1200], [925, 1400], [860, 1420], [780, 1290], [738, 1160], [706, 960]]), 0.8, dark);
  const edge = concreteOf(tile, { lean: 0.37, top: 391, colour: [116, 102, 98], tone: 1, seed: 31, tall: 260 });
  skinShape(picture, scale, tile, near([[692, 750], [728, 745], [742, 756], [772, 860], [860, 1130], [952, 1410], [936, 1436], [906, 1420], [840, 1220], [742, 900], [712, 780]]), 1.1, edge);
  skinShape(picture, scale, tile, near([[606, 772], [690, 748], [728, 745], [716, 758], [680, 764], [630, 780]]), 0.8, edge);
  // Broken pieces at its foot.
  for (const piece of [[[690, 1310], [734, 1296], [746, 1372], [706, 1408]], [[728, 1300], [776, 1280], [790, 1308], [748, 1366]], [[868, 1140], [890, 1136], [924, 1260], [906, 1262]], [[900, 1270], [936, 1260], [952, 1340], [1010, 1376], [1030, 1392], [1020, 1410], [944, 1412]]]) {
    skinShape(picture, scale, tile, near(piece), 1.3, concreteOf(tile, { lean: 0, top: 540, colour: [104, 92, 88], tone: 0.9, seed: piece[0][0] * 0.1, tall: 60 }));
  }
}

/* ------------------------------------------------------------------ */
/* All of it                                                            */
/* ------------------------------------------------------------------ */

// The left bank: the wall, what stands on the road above it, and the slope below.
export function paintWall(random, scale, tile) {
  const picture = openPicture(-1200, 190, 350, 660, scale);
  const { pen } = picture;
  pen.lineCap = "round";
  pen.lineJoin = "round";
  paintBush(pen, random, 222, 446, 38, 36, [62, 70, 66], 0.8, 0.12);
  paintBush(pen, random, 232, 506, 26, 24, [66, 74, 62], 0.8, 0.08);
  // Low things far along the road, and dry grass at its edge.
  for (const far of [[97, 379, 102, 378], [114, 376, 129, 375], [118, 380, 125, 379], [139, 381, 157, 380], [152, 385, 176, 386]]) {
    fillShape(pen, [[far[0], 388], [far[0] + 0.6, far[1]], [far[2] - 1, far[3]], [far[2], 390]], "#4a5056");
  }
  for (let tuft = 0; tuft < 46; tuft += 1) {
    const across = -860 + random() * 1034;
    if (across < -80 || across > 92) {
      paintTuft(pen, random, across, 385 + smoothStep(60, 200, across) * 6, 3 + random() * 6, [112, 100, 66], 0.7);
    }
  }
  paintSheds(picture, scale, tile, random);
  paintRail(pen, random, [-858, 388], [-560, 385], 38);
  paintRail(pen, random, [-420, 386], [-76, 380], 38);
  paintHut(picture, scale, tile, random);
  // The road, its worn planks still in the last of the sun at this end.
  skinShape(picture, scale, tile, [[-1200, 384], [-600, 380], [56, 376], [100, 380], [150, 390], [172, 397], [150, 402], [-1200, 403]], 0.8, concreteOf(tile, { lean: 3, top: 376, colour: [84, 74, 70], tone: 0.72, seed: 14, tall: 60 }));
  const planks = steelOf(tile, { paint: [150, 122, 110], rust: [120, 86, 70], rusty: 0.4, top: 360, seams: 7, light: 0.86, haze: 0.04, seed: 45 });
  skinShape(picture, scale, tile, near([[205, 692], [280, 700], [420, 726], [545, 752], [620, 768], [560, 768], [420, 758], [300, 744], [205, 724]]), 0.7, planks);
  drawLine(pen, near([[205, 726], [300, 746], [420, 760], [560, 770], [628, 772]]), 1.6, "#1d181a");
  // The bollard on it.
  skinShape(picture, scale, tile, near([[508, 730], [570, 730], [560, 742], [556, 760], [522, 760], [518, 742]]), 0.4, steelOf(tile, Object.assign({}, SHADED_STEEL, { top: 384, light: 0.8 })));
  skinShape(picture, scale, tile, near([[526, 706], [566, 706], [564, 716], [556, 730], [532, 730], [530, 716]]), 0.4, steelOf(tile, Object.assign({}, SHADED_STEEL, { top: 379, light: 1.1, seed: 6 })));
  paintLamp(pen, random, 62.5, 375, 144, 5, 50);
  paintLamp(pen, random, 107.6, 381, 88, 2.8, 5);
  paintLamp(pen, random, -300, 385, 172, 5, 52);
  paintLamp(pen, random, -700, 386, 178, 5, 52);
  paintSlabs(picture, scale, tile, random);
  // The road's own edge hangs over the slabs.
  skinShape(picture, scale, tile, [[-1200, 388], [-400, 386], [54, 382], [150, 397], [176, 399], [172, 404], [120, 401], [50, 392], [-400, 396], [-1200, 398]], 1.2, concreteOf(tile, { lean: 0, top: 383, colour: [92, 82, 78], tone: 0.72, seed: 52, tall: 30 }));
  // Layered rock in front of the wall.
  for (const stack of [[-120, 386, 60, 562, 9, 0.4], [-1300, 396, -760, 570, 9, 0.42], [-600, 470, -330, 562, 5, 0.36], [-60, 490, 70, 566, 4, 0.5]]) {
    paintStack(picture, scale, tile, random, stack.slice(0, 4), stack[4], [176, 118, 86], stack[5]);
  }
  // The slope.
  const slope = [[-1200, 520], [-600, 532], [-300, 526], [0, 536], [110, 530], [200, 518], [244, 498], [270, 508], [300, 530], [349, 556]];
  paintDune(picture, scale, tile, slope, 660, { lit: [128, 96, 74], shade: [36, 27, 23], green: 0.34, haze: 0, clear: 0, peak: [246, 498], seed: 90 });
  for (let tuft = 0; tuft < 260; tuft += 1) {
    const across = -1200 + Math.pow(random(), 0.6) * 1530;
    const down = stepBetween(slope, across) + random() * 34;
    if (noiseAt(tile, across * 0.4, down) > 0.42) {
      paintTuft(pen, random, across, down, 4 + random() * 9, [[104, 98, 58], [124, 106, 66]][Math.floor(random() * 2)], 0.4 + 0.35 * smoothStep(60, 300, across));
    }
  }
  for (const bush of [[236, 506, 30, 18], [256, 514, 30, 16], [284, 530, 30, 15], [212, 530, 34, 18]]) {
    paintBush(pen, random, bush[0], bush[1], bush[2], bush[3], [92, 96, 62], 0.66, 0);
  }
  return finishPicture(picture, 0, "152, 158, 158");
}

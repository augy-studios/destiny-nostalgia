// Fishing: the two tall pillars with stone Guardians on them, the pine and the long wall
// behind the copper statue, and the tiled bridge on the right of the Landing (see
// ponds/the-landing.js). Everything is in the places of the drawing described in
// the-landing-brush.js.

import { layeredLight } from "../scene-cave.js";
import { drawLine, fillShape, finishPicture, openPicture } from "../scene-paintings.js";
import { noiseAt, stepBetween } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";
import {
  IVY, PINE, SHADE_IVY, TEAL, VEIL_COLOUR, addBush, addFlowers, addIvy, addNeedles, addStarTile, addTaper, blend, concreteLight, fadeTones, gatherLeaves, inkOf, mossColour, mossShare, paintArea,
} from "./the-landing-brush.js";

/* ------------------------------------------------------------------ */
/* Concrete                                                             */
/* ------------------------------------------------------------------ */

// One face of a concrete block, `corners` clockwise from its upper left. `light` is how lit
// it is, `seams` ([shares down], [shares across]) where its slabs meet, and
// mossAt(share across, share down) how mossy it should be.
function addFace(picture, tile, step, corners, light, seams, mossAt) {
  const [first, second, third, fourth] = corners;
  const area = { left: Math.min(first[0], fourth[0]), top: Math.min(first[1], second[1]), right: Math.max(second[0], third[0]), bottom: Math.max(third[1], fourth[1]) };
  const bright = [186, 184, 180];
  const dark = [18, 28, 32];
  paintArea(picture, area, step, (across, down) => {
    // Where the place is on the face, 0 to 1 each way.
    let under = (down - first[1]) / (fourth[1] - first[1]);
    let aside = 0;
    for (let pass = 0; pass < 2; pass += 1) {
      const from = first[0] + (fourth[0] - first[0]) * under;
      const to = second[0] + (third[0] - second[0]) * under;
      aside = (across - from) / (to - from);
      const top = first[1] + (second[1] - first[1]) * aside;
      const foot = fourth[1] + (third[1] - fourth[1]) * aside;
      under = (down - top) / (foot - top);
    }
    if (aside < 0 || aside > 1 || under < 0 || under > 1) {
      return [110, 116, 118, 0];
    }
    let level = light * concreteLight(tile, across, down);
    const wide = second[0] - first[0];
    const tall = fourth[1] - first[1];
    for (const seam of seams[0]) {
      const away = Math.abs(under - seam) * tall + (noiseAt(tile, across * 1.3, seam * 300) - 0.5) * 1.6;
      level *= 1 - 0.5 * smoothStep(1.2, 0.3, away) - 0.12 * smoothStep(16, 0, away) * noiseAt(tile, across * 1.6, 10);
    }
    for (const seam of seams[1]) {
      const away = Math.abs(aside - seam) * wide + (noiseAt(tile, seam * 300, down * 1.3) - 0.5) * 1.6;
      level *= 1 - 0.42 * smoothStep(1.1, 0.3, away);
    }
    // Worn pale edges.
    level += 0.1 * smoothStep(3, 0, Math.min(aside, 1 - aside) * wide) * noiseAt(tile, 60, down * 2);
    let colour = blend(dark, bright, Math.min(1.08, Math.max(0, level)));
    const moss = mossShare(tile, across, down, mossAt(aside, under));
    colour = blend(colour, mossColour(tile, across, down, light * 0.95), moss * 0.94);
    return [colour[0], colour[1], colour[2], 255];
  });
}

// A blue rim along the top of a pillar.
function addRim(pen, points, thick, light) {
  const colour = blend([30, 66, 84], [88, 172, 196], light);
  drawLine(pen, points, thick, inkOf(colour, 1));
  drawLine(pen, points.map((point) => {
    return [point[0], point[1] - thick * 0.3];
  }), thick * 0.3, inkOf(blend(colour, [190, 226, 236], 0.5), 0.9));
  drawLine(pen, points.map((point) => {
    return [point[0], point[1] + thick * 0.62];
  }), thick * 0.3, "rgba(16, 26, 34, 0.7)");
}

/* ------------------------------------------------------------------ */
/* Banners and Guardians                                                */
/* ------------------------------------------------------------------ */

// A long banner, orange and red with a white pointed end and the crest of the Guardians: a
// split mask in a wreath. `corners` are clockwise from its upper left, in perspective.
function addBanner(pen, tile, corners) {
  const [first, second, third, fourth] = corners;
  // The place on the cloth, `aside` across it and `under` down it.
  function onCloth(aside, under) {
    const wave = Math.sin(under * 8 + aside * 2) * 2.2 * under;
    const from = [first[0] + (fourth[0] - first[0]) * under, first[1] + (fourth[1] - first[1]) * under];
    const to = [second[0] + (third[0] - second[0]) * under, second[1] + (third[1] - second[1]) * under];
    return [from[0] + (to[0] - from[0]) * aside + wave, from[1] + (to[1] - from[1]) * aside];
  }
  // A shape given in places on the cloth.
  function fillCloth(points, colour) {
    fillShape(pen, points.map((point) => {
      return onCloth(point[0], point[1]);
    }), colour);
  }
  const columns = 12;
  const rows = 40;
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const aside = column / columns;
      const under = row / rows;
      // The lower end is cut to a point in its middle.
      const limit = 0.93 + 0.07 * (1 - Math.abs(aside * 2 + 1 / columns - 1));
      if (under > limit) {
        continue;
      }
      const fold = noiseAt(tile, aside * 34 + first[0], under * 9) - 0.5;
      const light = 0.62 - aside * 0.22 + fold * 0.9 + 0.12 * Math.sin(aside * 9 + under * 3);
      let colour = blend([158, 44, 30], [250, 134, 96], Math.min(1, Math.max(0, light)));
      if (under > 0.84 + 0.05 * (1 - Math.abs(aside * 2 - 1))) {
        colour = blend([150, 128, 126], [244, 232, 224], Math.min(1, Math.max(0, light + 0.1)));
      } else if (under > 0.79 + 0.05 * (1 - Math.abs(aside * 2 - 1))) {
        colour = blend(colour, [246, 186, 158], 0.6);
      }
      fillCloth([[aside, under], [aside + 1.06 / columns, under], [aside + 1.06 / columns, under + 1.06 / rows], [aside, under + 1.06 / rows]], inkOf(colour, 1));
    }
  }
  // The crest.
  const ink = "rgba(255, 232, 220, 0.92)";
  const middle = [0.5, 0.31];
  const round = [];
  for (let corner = 0; corner <= 20; corner += 1) {
    const turn = (corner / 20) * Math.PI * 2;
    round.push([middle[0] + Math.cos(turn) * 0.23, middle[1] + Math.sin(turn) * 0.05]);
  }
  fillCloth(round, ink);
  for (const cut of [[[0.32, 0.29], [0.47, 0.3], [0.45, 0.318], [0.34, 0.31]], [[0.53, 0.3], [0.68, 0.29], [0.66, 0.31], [0.55, 0.318]], [[0.42, 0.335], [0.58, 0.335], [0.5, 0.348]]]) {
    fillCloth(cut, "rgb(206, 78, 54)");
  }
  for (const side of [-1, 1]) {
    for (let leaf = 0; leaf < 9; leaf += 1) {
      const turn = 0.5 + leaf * 0.27;
      const place = [middle[0] + side * Math.sin(turn) * 0.37, middle[1] + Math.cos(turn) * 0.082];
      fillCloth([[place[0], place[1] - 0.009], [place[0] + side * 0.07, place[1] - 0.004], [place[0] + side * 0.02, place[1] + 0.008]], ink);
    }
  }
  fillCloth([[0.47, 0.37], [0.53, 0.37], [0.52, 0.44], [0.48, 0.44]], ink);
  drawLine(pen, [[first[0] - 3, first[1] - 1], [second[0] + 3, second[1] + 1]], 5, "rgb(52, 34, 34)");
}

// Paints a stone part of a Guardian: a closed outline, round from left to right, with folds
// (`folds` of them) and pitted grain. `lit` moves all of it lighter or darker.
function addStonePart(picture, tile, step, rows, folds, lit) {
  let left = 9999;
  let right = -9999;
  for (const row of rows) {
    left = Math.min(left, row[1]);
    right = Math.max(right, row[2]);
  }
  const lefts = rows.map((row) => {
    return [row[0], row[1]];
  });
  const rights = rows.map((row) => {
    return [row[0], row[2]];
  });
  const top = rows[0][0];
  const foot = rows[rows.length - 1][0];
  paintArea(picture, { left: left - 2, top, right: right + 2, bottom: foot }, step, (across, down) => {
    const from = stepBetween(lefts, down);
    const to = stepBetween(rights, down);
    if (across < from || across > to) {
      return [120, 122, 118, 0];
    }
    const aside = ((across - from) / (to - from)) * 2 - 1;
    const round = Math.sqrt(Math.max(0, 1 - aside * aside));
    const fold = Math.sin(aside * folds * 2.2 + noiseAt(tile, 30, down * 0.5) * 5) * 0.16;
    const stone = noiseAt(tile, across * 2.4, down * 2.2) - 0.5;
    const pits = smoothStep(0.62, 0.78, noiseAt(tile, across * 5.2 + 40, down * 4.8));
    let level = lit + 0.5 * round - 0.5 * aside - 0.24 + fold * Math.min(1, folds) + stone * 0.4 - pits * 0.24;
    level -= 0.16 * smoothStep(foot - 30, foot, down);
    let colour = blend([34, 40, 42], [198, 196, 188], Math.min(1, Math.max(0, level)));
    colour = blend(colour, mossColour(tile, across, down, 0.6), 0.75 * mossShare(tile, across, down, 0.06 + 0.2 * smoothStep(0.2, -0.2, aside)));
    return [colour[0], colour[1], colour[2], 255];
  });
}

// The two ways the stone Guardians stand: the lines of their arms from shoulder to hand (the
// one toward the sun first), and their rifle, in hundredths of their height from the feet up.
const POSES = [
  // One arm across the chest, the other hand on the belt, the rifle beside the right leg.
  { arms: [[[-10.4, 81], [-14.6, 71], [-13, 63], [-2, 66], [4, 69]], [[10.6, 81], [15, 71], [15.4, 62], [12.4, 55]]], rifle: [[12.6, 57], [16.4, 1]] },
  // Both hands before it on the rifle that stands at its left side.
  { arms: [[[-10.4, 81], [-15.4, 72], [-15.6, 62], [-12, 57]], [[10.6, 81], [14.6, 70], [11, 61], [-4, 61], [-10, 60]]], rifle: [[-11.6, 63], [-14.6, 1]] },
];

// A stone Guardian who stands on a pillar: tall and slim, in a helmet and a long belted coat
// that parts over two booted legs, with a rifle. `at` is where the middle of its feet is,
// `size` how tall it is, and `pose` one of POSES.
function addGuardian(picture, tile, random, step, at, size, pose, share) {
  const { pen } = picture;
  const unit = size / 100;
  // Turns rows given in hundredths of its height into places in the drawing.
  function rowsOf(rows) {
    return rows.map((row) => {
      return [at[1] - row[0] * unit, at[0] + row[1] * unit, at[0] + row[2] * unit];
    });
  }
  // The same for lines through [across, up] places.
  function placesOf(points) {
    return points.map((point) => {
      return [at[0] + point[0] * unit, at[1] - point[1] * unit];
    });
  }
  // Legs and boots with turned down tops, on a rough block of stone.
  addStonePart(picture, tile, step, rowsOf([[34, -7.6, -0.4], [20, -7.4, -1.6], [18, -8.2, -1.2], [15, -7.8, -1.6], [5, -7.2, -1.8], [3, -9, -1.2], [0, -10.6, -0.8]]), 0.5, 0.46);
  addStonePart(picture, tile, step, rowsOf([[34, 0.6, 8], [20, 1.6, 8], [18, 1.2, 8.8], [15, 1.6, 8.4], [5, 2, 8], [3, 1.2, 9.6], [0, 0.8, 11.4]]), 0.5, 0.3);
  // The tails of its coat, the far one longer.
  addStonePart(picture, tile, step, rowsOf([[52, 0, 8.6], [40, -0.6, 11], [28, 1.4, 13], [17, 3.4, 14.4], [15.4, 8, 13]]), 2.4, 0.3);
  addStonePart(picture, tile, step, rowsOf([[52, -8.4, 1.4], [40, -10.4, 1.6], [28, -12, -0.4], [21, -12.8, -2.4], [19.6, -11, -6]]), 2.2, 0.46);
  // Chest and waist, with the belt and a strap across.
  addStonePart(picture, tile, step, rowsOf([[86.4, -3.4, 3.6], [84, -8, 8.2], [81, -11.4, 11.6], [76, -11.4, 11.4], [66, -9.2, 9.4], [57, -7.6, 8], [51, -8.4, 8.8]]), 1, 0.44);
  addTaper(pen, placesOf([[-9, 82.4], [0, 73], [8.4, 61]]), 2.6 * unit, 2.6 * unit, [58, 62, 60], [176, 174, 166]);
  addStonePart(picture, tile, step, rowsOf([[57.4, -8.2, 8.6], [53.2, -8.6, 9]]), 0, 0.2);
  fillShape(pen, placesOf([[-2, 57.6], [2, 57.6], [2, 53], [-2, 53]]), "rgb(170, 168, 160)");
  // The rifle, thin at its muzzle and broad at its stock.
  const [top, foot] = pose.rifle;
  const grip = [foot[0] + (top[0] - foot[0]) * 0.34, foot[1] + (top[1] - foot[1]) * 0.34];
  addTaper(pen, placesOf([top, grip]), 1.5 * unit, 2.6 * unit, [50, 54, 54], [150, 152, 146]);
  addTaper(pen, placesOf([grip, foot]), 3.6 * unit, 4.6 * unit, [44, 48, 48], [138, 140, 134]);
  // Arms: broad shoulder plates, elbows, and hands.
  for (const [index, arm] of pose.arms.entries()) {
    const light = [[180, 179, 171], [128, 129, 124]][index];
    const dark = [[74, 79, 77], [56, 61, 61]][index];
    addTaper(pen, placesOf(arm), 6.2 * unit, 3.4 * unit, dark, light);
    const shoulder = arm[0];
    addTaper(pen, placesOf([[shoulder[0], shoulder[1] + 2.4], [shoulder[0] * 1.12, shoulder[1] - 6]]), 7.4 * unit, 6 * unit, dark, light);
    const hand = arm[arm.length - 1];
    addTaper(pen, placesOf([arm[arm.length - 2], hand, [hand[0] * 1.02, hand[1] - 1]]), 3.6 * unit, 4.4 * unit, dark, light);
  }
  // Neck and helmet: a ridge over the crown, the edge of the visor and its dark slit.
  addStonePart(picture, tile, step, rowsOf([[88.6, -3, 3.2], [84.4, -4, 4.4]]), 0, 0.18);
  addStonePart(picture, tile, step, rowsOf([[100, -1.6, 1.8], [98.8, -3.8, 4], [96, -5.2, 5.2], [92, -5.4, 5.4], [89, -4.6, 4.8], [87, -2.6, 3]]), 0, 0.46);
  drawLine(pen, placesOf([[-5.2, 94.6], [0.4, 95.4], [5, 94.4]]), 0.7 * unit, "rgba(206, 204, 196, 0.8)");
  drawLine(pen, placesOf([[-4.8, 93.4], [0.4, 94], [4.8, 93.2]]), 1.1 * unit, "rgba(26, 32, 34, 0.86)");
  drawLine(pen, placesOf([[-3.4, 90], [0.4, 88.6], [3.6, 90]]), 0.7 * unit, "rgba(40, 46, 46, 0.7)");
  // Rain has run down it for years.
  for (let streak = 0; streak < 26; streak += 1) {
    const across = -11 + random() * 22;
    const from = 30 + random() * 52;
    drawLine(pen, placesOf([[across, from], [across + random() - 0.5, from - 5 - random() * 16]]), (0.3 + random() * 0.8) * unit, "rgba(34, 40, 38, 0.26)");
  }
  // Ivy from one shoulder down across the chest to the other hip, with ends that hang free.
  const leaves = gatherLeaves(pen, IVY);
  const count = 520 * share;
  for (let leaf = 0; leaf < count; leaf += 1) {
    const along = random();
    let place = [-9.6 + along * 15 + (random() - 0.5) * 6, 85 - along * 33 + (random() - 0.5) * 7];
    if (leaf % 3 === 0) {
      const strand = Math.floor(random() * 6);
      place = [-9 + strand * 2.7 + (random() - 0.5) * 2, 82 - strand * 5 - random() * (13 + (strand % 3) * 9)];
    }
    leaves.add(at[0] + place[0] * unit, at[1] - place[1] * unit, (1.8 + random() * 2.2) * unit, 0.6 + random() * 2, 0.62 - along * 0.2 + (random() - 0.5) * 0.7);
  }
  leaves.paint();
  addBush(pen, random, [at[0] - 5 * unit, at[1] - 3 * unit], 26 * unit, 12 * unit, IVY, 420 * share, 7);
}

/* ------------------------------------------------------------------ */
/* The pillars                                                          */
/* ------------------------------------------------------------------ */

// How dark green the shaded, wet sides of the pillars are.
function shadedMoss(aside, under) {
  return 0.3 + 0.36 * under + 0.2 * smoothStep(0.3, 1, aside);
}

// The mossy rock between the two pillars.
function addMossRock(picture, tile, crags, step) {
  const top = [[2090, 1010], [2110, 800], [2126, 720], [2150, 700], [2180, 704], [2206, 730], [2230, 742], [2262, 748], [2290, 790], [2310, 860], [2336, 900], [2360, 930], [2420, 1010], [2470, 1080], [2540, 1160]];
  paintArea(picture, { left: 2080, top: 660, right: 2560, bottom: 1400 }, step, (across, down) => {
    const line = stepBetween(top, across) + (noiseAt(tile, across * 1.1, 60) - 0.5) * 20;
    if (down < line) {
      return [60, 80, 60, 0];
    }
    const lump = noiseAt(tile, across * 0.5 + 40, down * 0.4 + 20) - noiseAt(tile, across * 0.5 + 34, down * 0.4 + 14);
    const rock = layeredLight(tile, crags, across, down, 0.9, [1.2, 0.9], 0.6);
    let lit = 0.36 + lump * 1.5 + rock * 0.4 + 0.2 * smoothStep(50, 0, down - line) - 0.2 * smoothStep(2200, 2360, across);
    lit = Math.min(1, Math.max(0, lit));
    let colour = blend([18, 27, 28], [122, 134, 126], lit);
    const green = smoothStep(0.36, 0.6, noiseAt(tile, across * 0.8 + 70, down * 0.55 + 15) * 0.8 + 0.4 * smoothStep(130, 0, down - line) + 0.14 * lit);
    colour = blend(colour, mossColour(tile, across, down, 0.24 + lit * 0.9), green * 0.94);
    return [colour[0], colour[1], colour[2], 255 * smoothStep(line, line + 2, down)];
  });
}

// Both pillars with all that stands on them. The first is nearer: a tower of two blocks on a
// broad slanting foot. Tall things are drawn 0.93 times as high as in the real view, so that
// their tops stay in sight.
export function paintPillars(random, tile, crags, scale, step, share) {
  const picture = openPicture(1840, 90, 2560, 1400, scale);
  const { pen } = picture;
  pen.lineCap = "round";
  pen.lineJoin = "round";
  // The one further back.
  addFace(picture, tile, step, [[2366, 510], [2416, 548], [2462, 1180], [2424, 1180]], 0.42, [[0.3, 0.62], []], shadedMoss);
  addFace(picture, tile, step, [[2222, 536], [2366, 492], [2432, 1180], [2272, 1180]], 0.98, [[0.2, 0.42, 0.64], [0.5]], (aside, under) => {
    return 0.16 + 0.5 * smoothStep(0.36, 0.52, under) * aside + 0.24 * smoothStep(0.12, 0, aside);
  });
  addRim(pen, [[2219, 534], [2366, 488], [2418, 545]], 7, 0.9);
  drawLine(pen, [[2234, 554], [2368, 512]], 4, "rgb(70, 146, 172)");
  addBanner(pen, tile, [[2384, 562], [2412, 574], [2444, 778], [2414, 752]]);
  addGuardian(picture, tile, random, step, [2296, 504], 168, POSES[1], share);
  addIvy(pen, random, tile, { left: 2218, right: 2290, topAt(across) {
    return 544 - (across - 2218) * 0.3;
  }, longest: 190, tones: IVY, size: 7, thin: 0.3 });
  // The near one: its shaded inner side and the second block behind.
  addFace(picture, tile, step, [[2070, 350], [2108, 380], [2166, 1240], [2130, 1240]], 0.74, [[0.24, 0.5], []], (aside, under) => {
    return 0.1 + 0.3 * smoothStep(0.5, 0, aside) + 0.2 * under;
  });
  addFace(picture, tile, step, [[2044, 372], [2090, 392], [2140, 1240], [2090, 1240]], 0.12, [[], []], () => {
    return 0.5;
  });
  addFace(picture, tile, step, [[1892, 398], [2006, 356], [2052, 740], [1930, 740]], 0.96, [[0.5], [0.5]], (aside, under) => {
    return 0.4 + 0.24 * smoothStep(0.7, 0.05, aside) + 0.5 * smoothStep(0.74, 1, under) + 0.3 * smoothStep(0.12, 0, under);
  });
  addFace(picture, tile, step, [[2006, 356], [2046, 384], [2092, 742], [2050, 740]], 0.52, [[0.5], []], (aside, under) => {
    return 0.16 + 0.8 * smoothStep(0.7, 1, under) + 0.2 * aside;
  });
  addRim(pen, [[2070, 346], [2110, 378]], 7, 0.7);
  addRim(pen, [[1888, 396], [2006, 350], [2050, 378]], 9, 1);
  addBush(pen, random, [2060, 356], 110, 80, fadeTones(IVY, [20, 40, 24], 0.4), 1500 * share, 10);
  addBanner(pen, tile, [[2020, 372], [2052, 390], [2098, 604], [2060, 586]]);
  addGuardian(picture, tile, random, step, [1966, 366], 246, POSES[0], share);
  addIvy(pen, random, tile, { left: 1930, right: 2010, topAt() {
    return 322;
  }, longest: 60, tones: IVY, size: 8, thin: 0.14 });
  addMossRock(picture, tile, crags, step);
  // The broad foot in front.
  addFace(picture, tile, step, [[2048, 688], [2098, 700], [2134, 1300], [2076, 1300]], 0.4, [[0.3], []], (aside, under) => {
    return 0.34 + 0.6 * under + 0.3 * aside;
  });
  addFace(picture, tile, step, [[1866, 668], [2048, 688], [2084, 1320], [1912, 1320]], 0.97, [[0.13, 0.42, 0.72], [0.34, 0.68]], (aside, under) => {
    return 0.1 + 0.8 * smoothStep(0.5, 1, aside) * smoothStep(0.3, 0.7, under) + 0.4 * smoothStep(0.7, 1, under);
  });
  drawLine(pen, [[1866, 668], [2048, 688], [2098, 700]], 2.4, "rgb(204, 202, 196)");
  // A thin bush against the foot, dark ferns in the gap and flowers on the rock.
  for (let twig = 0; twig < 90; twig += 1) {
    const across = 2010 + random() * 150;
    const turn = -Math.PI / 2 + (across - 2080) / 130 + (random() - 0.5) * 0.7;
    const long = 30 + random() * 110;
    drawLine(pen, [[across, 1100], [across + Math.cos(turn) * long * 0.5, 1100 + Math.sin(turn) * long * 0.5], [across + Math.cos(turn) * long, 1100 + Math.sin(turn) * long]], 1.2 + random(), "rgb(56, 74, 46)");
  }
  for (const [across, down, wide, tall, tones, count] of [[2076, 1040, 200, 130, IVY.slice(1, 5), 1500], [2070, 670, 100, 90, SHADE_IVY, 900], [2170, 1150, 200, 120, IVY, 1200], [2300, 1100, 200, 110, SHADE_IVY, 1100], [2440, 1140, 180, 90, IVY, 900]]) {
    addBush(pen, random, [across, down], wide, tall, tones, count * share, 9);
  }
  return finishPicture(picture, 0, VEIL_COLOUR);
}

/* ------------------------------------------------------------------ */
/* Behind the statue                                                    */
/* ------------------------------------------------------------------ */

// The long wall with its arches behind the statue, under ivy, with a dark mossy slab and a
// flat pine before it.
export function paintGarden(random, tile, crags, scale, step, share) {
  const picture = openPicture(1080, 510, 2000, 1360, scale);
  const { pen } = picture;
  pen.lineCap = "round";
  pen.lineJoin = "round";
  const top = [[1080, 1000], [1200, 976], [1290, 970], [1450, 950], [1650, 922], [1850, 896], [2000, 880]];
  paintArea(picture, { left: 1190, top: 860, right: 2000, bottom: 1360 }, step, (across, down) => {
    const line = stepBetween(top, across);
    if (down < line) {
      return [120, 120, 110, 0];
    }
    const deep = down - line;
    const stain = noiseAt(tile, across * 1.4, down * 0.7) - 0.5;
    let level = 0.6 + stain * 0.6;
    let base = blend([64, 58, 66], [168, 148, 136], level);
    // Carved rail, then arches with tiles over them.
    const bay = (across - 1200) / 96;
    const aside = (bay - Math.floor(bay) - 0.5) * 96;
    if (deep < 9) {
      base = blend([116, 100, 92], [198, 180, 160], 0.5 + 0.5 * Math.sin(across * 0.8) * 0.5 + stain);
    } else if (deep < 34) {
      const cell = Math.sin(across * 0.42) * Math.sin(deep * 0.36);
      level = smoothStep(-0.2, 0.3, cell);
      base = blend([46, 50, 60], [104, 92, 86], level);
    } else if (Math.hypot(aside, Math.min(0, down - line - 96) * 0.9) < 38) {
      base = blend([34, 44, 62], [96, 110, 128], smoothStep(40, 200, deep) + stain * 0.4);
    } else if (Math.hypot(aside, Math.min(0, down - line - 96) * 0.9) < 45) {
      base = [130, 108, 92];
    } else {
      const tileLine = Math.sin(aside * 0.7) * Math.sin(deep * 0.7);
      base = blend([50, 66, 86], [90, 108, 120], smoothStep(-0.2, 0.4, tileLine) * 0.8 + stain * 0.4);
    }
    return [base[0], base[1], base[2], 255];
  });
  const lineAt = (across) => {
    return stepBetween(top, across);
  };
  addIvy(pen, random, tile, { left: 1196, right: 1990, topAt: lineAt, longest: 110, tones: fadeTones(IVY, [132, 152, 140], 0.16), size: 8, thin: 0.2 });
  addIvy(pen, random, tile, { left: 1196, right: 1300, topAt: lineAt, longest: 90, tones: fadeTones(IVY, [132, 152, 140], 0.2), size: 8, thin: 0.1 });
  addBush(pen, random, [1346, 968], 130, 74, IVY, 2200 * share, 8);
  addFlowers(pen, random, [1346, 960], 120, 56, [222, 214, 232], 36, 2.6);
  addBush(pen, random, [1856, 930], 130, 110, IVY, 2200 * share, 8);
  addFlowers(pen, random, [1856, 926], 120, 96, [226, 214, 236], 60, 2.8);
  // The slab: a great flat rock with moss on top and black shade under it.
  paintArea(picture, { left: 1400, top: 940, right: 2000, bottom: 1360 }, step, (across, down) => {
    const line = stepBetween([[1400, 1046], [1440, 1034], [1500, 1006], [1580, 984], [1680, 974], [1800, 966], [1900, 962], [2000, 968]], across) + (noiseAt(tile, across * 1.4, 10) - 0.5) * 9;
    if (down < line) {
      return [30, 44, 30, 0];
    }
    const deep = down - line;
    const beds = layeredLight(tile, crags, across, down, 0.8, [-0.1, -0.05], 0.7);
    let colour = mossColour(tile, across, down, 0.72 * smoothStep(46, 0, deep) + 0.24 * beds);
    colour = blend(colour, blend([8, 14, 16], [46, 56, 54], beds), smoothStep(26, 58, deep + 30 * (beds - 0.5)));
    return [colour[0], colour[1], colour[2], 255 * smoothStep(line, line + 2, down)];
  });
  // The pine: its limbs reach out from behind the pillar to the left, in two flat crowns.
  const dark = [54, 40, 38];
  const light = [150, 108, 88];
  for (const limb of [
    [[1900, 742], [1850, 716], [1800, 726], [1762, 744], [1720, 742]], [[1890, 700], [1836, 684], [1780, 690], [1700, 700], [1640, 690]], [[1880, 660], [1820, 650], [1780, 624], [1750, 606]], [[1840, 690], [1800, 660], [1720, 660], [1660, 650]], [[1810, 730], [1780, 756], [1740, 760]],
  ]) {
    addTaper(pen, limb, 13, 3, dark, light);
  }
  for (let twig = 0; twig < 60; twig += 1) {
    const across = 1640 + random() * 240;
    const down = 640 + random() * 100;
    drawLine(pen, [[across, down], [across - 14 - random() * 24, down - 10 + random() * 30]], 1.4, "rgb(64, 48, 46)");
  }
  for (const [across, down, half, thick] of [
    [1812, 588, 92, 34], [1760, 606, 70, 30], [1856, 612, 66, 30], [1800, 630, 90, 26], [1626, 640, 66, 28], [1604, 666, 48, 24], [1668, 660, 62, 26], [1640, 690, 56, 24], [1720, 690, 60, 22], [1840, 664, 70, 24], [1770, 664, 60, 20], [1690, 714, 40, 18],
  ]) {
    addNeedles(pen, random, [across, down], half * 1.06, thick * 1.5, PINE, half * 11 * share);
  }
  // Its lower boughs, in the shade beside the pillar.
  for (const [across, down] of [[1880, 780], [1876, 820], [1884, 860], [1872, 890]]) {
    addNeedles(pen, random, [across, down], 48, 44, PINE.slice(0, 5), 520 * share);
  }
  return finishPicture(picture, 0, VEIL_COLOUR);
}

/* ------------------------------------------------------------------ */
/* The bridge                                                           */
/* ------------------------------------------------------------------ */

// Where the middle of the bridge's arch is, and how far out its rings go: the edge of the
// opening, the plain ring, the star tiles, the row of small ones round them, and the carved
// ring of stone outside.
const ARCH = { across: 3262, down: 1186, opening: 212, plain: 238, stars: 324, small: 338, carved: 358 };

// The bridge stands turned a little, so its near left side looks wider than its right one.
// Takes how far a place is from the arch's middle, and gives how far that is in rings that are
// truly round.
function untwist(aside) {
  return aside * (1.06 + 0.0005 * aside);
}

// A carved band of pale stone, how light it is (0 to 1): crosses in rings between two rails.
// `along` runs on without end and `under` goes from 0 at its top to 1.
function carvedLight(along, under) {
  if (under < 0.18) {
    return 0.98 - under;
  }
  if (under > 0.84) {
    return 0.66;
  }
  const cell = (along - Math.floor(along) - 0.5) * 2;
  const high = (under - 0.51) * 3;
  const reach = Math.hypot(cell, high);
  let light = 0.4;
  if (Math.abs(reach - 0.78) < 0.17 || (reach < 0.7 && (Math.abs(cell - high) < 0.2 || Math.abs(cell + high) < 0.2))) {
    light = 0.86;
  }
  return light;
}

// The thin bridge over the water beside the second pillar: a shallow hump with a pale carved
// parapet, and one big arch that nearly fills it, ringed with blue star tiles. The sky and the
// pond show through it.
export function paintBridge(random, tile, scale, step, share) {
  const picture = openPicture(2360, 700, 3860, 1340, scale);
  const { pen } = picture;
  pen.lineCap = "round";
  // The foot of the parapet.
  const deck = [[2360, 852], [2560, 820], [2800, 795], [3000, 782], [3240, 775], [3420, 780], [3580, 794], [3720, 816], [3860, 844]];
  const band = 30;
  paintArea(picture, { left: 2360, top: 720, right: 3860, bottom: 1340 }, step, (across, down) => {
    const line = stepBetween(deck, across);
    if (down < line - band - 3) {
      return [150, 146, 128, 0];
    }
    const aside = untwist(across - ARCH.across);
    const away = Math.hypot(aside, Math.min(0, down - ARCH.down));
    if (away < ARCH.opening) {
      // Through the arch: the inner side of the vault on the right, and else only a low far
      // shore, so that the real sky and pond show.
      const far = Math.hypot(aside + 56, Math.min(0, down - ARCH.down + 4));
      if (far > ARCH.opening * 0.85) {
        const inward = smoothStep(ARCH.opening * 0.85, ARCH.opening * 1.24, far);
        const ring = (inward * 3.2) % 1;
        const stone = concreteLight(tile, across * 1.3, down * 1.3);
        let light = (0.2 + 0.42 * inward) * stone - 0.14 * smoothStep(0.12, 0, Math.min(ring, 1 - ring)) + 0.2 * smoothStep(0.94, 1, inward);
        light -= 0.2 * smoothStep(1100, 1300, down);
        let colour = blend([24, 30, 32], [190, 182, 156], Math.min(1, Math.max(0, light)));
        colour = blend(colour, mossColour(tile, across, down, 0.3), 0.8 * mossShare(tile, across, down, 0.06 + 0.5 * smoothStep(1180, 1310, down)));
        return [colour[0], colour[1], colour[2], 255];
      }
      const shore = 1138 + (noiseAt(tile, across * 0.7, 60) - 0.5) * 46 + (noiseAt(tile, across * 3, 90) - 0.5) * 14;
      const leaf = noiseAt(tile, across * 2.1, down * 2.4);
      const colour = blend(blend([84, 112, 98], [150, 168, 130], leaf), [156, 176, 188], 0.4);
      return [colour[0], colour[1], colour[2], 240 * smoothStep(shore - 3, shore + 3, down) * smoothStep(1240, 1224, down + leaf * 8)];
    }
    let light;
    const under = down - line;
    // Its far end goes into the cliff.
    const end = 3740 + (noiseAt(tile, across * 0.9, down * 0.9) - 0.5) * 110;
    const whole = 255 * smoothStep(end + 10, end - 10, across);
    if (under < 0) {
      // The parapet, broken away in a few places.
      const lost = noiseAt(tile, across * 0.8 + 40, 150) + (noiseAt(tile, across * 3, down * 2) - 0.5) * 0.4;
      const gone = 7 * smoothStep(0.72, 0.86, lost);
      if (under < gone - band) {
        return [150, 146, 128, 0];
      }
      light = 0.96 * carvedLight(across / 26, (under + band) / band) + (concreteLight(tile, across, down) - 0.92) * 1.1;
      light *= 1 - 0.5 * smoothStep(1.6, 0.4, Math.abs(((across / 156) % 1) - 0.5) * 156);
      let colour = blend([62, 62, 54], [212, 203, 178], Math.min(1, Math.max(0, light)));
      const moss = mossShare(tile, across, down, 0.05 + 0.34 * smoothStep(0.5, 0.74, noiseAt(tile, across * 0.22 + 20, 10)));
      colour = blend(colour, mossColour(tile, across, down, 0.8), moss * 0.92);
      return [colour[0], colour[1], colour[2], whole * smoothStep(gone - band, gone - band + 1.6, under)];
    }
    if (away < ARCH.plain) {
      const joint = Math.abs(Math.sin(Math.atan2(Math.min(0, down - ARCH.down), aside) * 9));
      light = concreteLight(tile, across, down) * 0.92 - 0.4 * smoothStep(0.07, 0, joint) - 0.24 * smoothStep(ARCH.opening + 5, ARCH.opening, away) - 0.3 * smoothStep(1200, 1320, down);
      const colour = blend([70, 72, 62], [194, 185, 160], Math.min(1, Math.max(0, light)));
      return [colour[0], colour[1], colour[2], 255];
    }
    // Stained concrete, with moss that runs down it in streaks.
    light = concreteLight(tile, across, down) * 0.8 - 0.3 * smoothStep(16, 0, under) - 0.24 * smoothStep(1080, 1300, down) - 0.2 * smoothStep(3560, 3760, across);
    if (away > ARCH.small && away < ARCH.carved) {
      const turn = Math.atan2(Math.min(0, down - ARCH.down), aside);
      light = 0.8 * carvedLight(turn * 13, 1 - (away - ARCH.small) / (ARCH.carved - ARCH.small)) + (concreteLight(tile, across, down) - 0.92);
    }
    let colour = blend([38, 44, 42], [164, 161, 148], Math.min(1, Math.max(0, light)));
    const streak = noiseAt(tile, across * 0.62 + 30, down * 0.045 + 80) * 0.7 + noiseAt(tile, across * 2.2, down * 0.12) * 0.4;
    const wish = 0.8 * smoothStep(0.46, 0.76, streak) + 0.2 * smoothStep(60, 0, under) * noiseAt(tile, across * 0.3, 40) + 0.36 * smoothStep(1080, 1290, down);
    let moss = mossShare(tile, across, down, wish);
    if (away < ARCH.carved) {
      moss *= 0.36;
    }
    colour = blend(colour, mossColour(tile, across, down, 0.3 + 0.8 * noiseAt(tile, across * 0.34 + 60, down * 0.3)), moss * 0.92);
    return [colour[0], colour[1], colour[2], whole];
  });
  addArchTiles(picture, random, scale);
  // Ivy that hangs from the deck here and there, and rocks and plants at its feet.
  const lineAt = (across) => {
    return stepBetween(deck, across) - 2;
  };
  for (const [left, right, longest] of [[2440, 2640, 120], [2730, 2860, 70], [3520, 3740, 170], [3270, 3330, 34]]) {
    addIvy(pen, random, tile, { left, right, topAt: lineAt, longest, tones: IVY.slice(0, 5), size: 9, thin: 0.3 });
  }
  for (const [across, down, wide, tall, tones] of [[2480, 806, 130, 60, IVY], [2420, 1130, 240, 200, SHADE_IVY], [2560, 1180, 220, 140, IVY], [2780, 1200, 240, 130, SHADE_IVY], [3740, 830, 170, 150, SHADE_IVY], [3730, 1010, 190, 250, SHADE_IVY], [3670, 1160, 180, 180, SHADE_IVY], [3600, 1250, 170, 100, IVY], [3750, 1230, 190, 150, IVY], [2890, 1270, 130, 60, SHADE_IVY], [3540, 1296, 100, 40, TEAL]]) {
    addBush(pen, random, [across, down], wide, tall, tones, 1100 * share, 10);
  }
  return finishPicture(picture, 0, VEIL_COLOUR);
}

// The tiles round the arch: big blue stars side by side, and a row of small red, white and
// navy ones round them. They are laid out truly round, and then drawn strip by strip into the
// turned arch.
function addArchTiles(picture, random, scale) {
  const reach = ARCH.small + 2;
  const foot = 70;
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(reach * 2 * scale);
  canvas.height = Math.ceil((reach + foot) * scale);
  const pen = canvas.getContext("2d");
  pen.setTransform(scale, 0, 0, scale, reach * scale, reach * scale);
  const middle = (ARCH.plain + ARCH.stars) / 2;
  pen.save();
  pen.beginPath();
  pen.arc(0, 0, ARCH.stars, Math.PI, 0);
  pen.lineTo(ARCH.stars, foot);
  pen.lineTo(ARCH.plain, foot);
  pen.arc(0, 0, ARCH.plain, 0, Math.PI, true);
  pen.lineTo(-ARCH.plain, foot);
  pen.lineTo(-ARCH.stars, foot);
  pen.closePath();
  pen.fillStyle = "rgb(74, 116, 138)";
  pen.fill();
  pen.clip();
  const count = 10;
  for (let star = 0; star < count; star += 1) {
    pen.save();
    pen.rotate(Math.PI + ((star + 0.5) * Math.PI) / count);
    addStarTile(pen, random, middle, 0, 43);
    pen.restore();
  }
  for (const side of [-1, 1]) {
    addStarTile(pen, random, side * middle, 45, 43);
  }
  // Grime, moss and lost pieces.
  for (let smear = 0; smear < 330; smear += 1) {
    const turn = Math.PI + random() * Math.PI;
    const away = ARCH.plain + random() * 90;
    pen.fillStyle = "rgba(" + ["48, 66, 40", "104, 104, 92", "22, 30, 40"][smear % 3] + ", " + (0.06 + random() * 0.24).toFixed(2) + ")";
    pen.beginPath();
    pen.ellipse(Math.cos(turn) * away, Math.sin(turn) * away, 3 + random() * random() * 26, 2 + random() * 9, random() * 3, 0, Math.PI * 2);
    pen.fill();
  }
  pen.restore();
  pen.lineCap = "butt";
  const small = 110;
  for (let index = 0; index < small; index += 1) {
    if (random() < 0.05) {
      continue;
    }
    const turn = Math.PI + ((index + 0.5) / small) * Math.PI;
    const colour = [[156, 66, 58], [206, 200, 184], [58, 62, 96], [206, 200, 184], [128, 52, 48]][Math.floor(random() * 5)];
    drawLine(pen, [[Math.cos(turn) * ARCH.stars, Math.sin(turn) * ARCH.stars], [Math.cos(turn) * ARCH.small, Math.sin(turn) * ARCH.small]], 7.6, inkOf(blend(colour, [70, 74, 66], random() * 0.4), 1));
  }
  const strip = 3;
  for (let aside = -reach * 1.2; aside < reach; aside += strip) {
    const from = untwist(aside);
    const to = untwist(aside + strip);
    if (from < -reach || to > reach) {
      continue;
    }
    picture.pen.drawImage(canvas, (from + reach) * scale, 0, (to - from) * scale, canvas.height, ARCH.across + aside, ARCH.down - reach, strip + 0.4, canvas.height / scale);
  }
}

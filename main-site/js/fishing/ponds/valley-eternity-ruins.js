// Fishing: what was built at Valley, in Eternity (see ponds/valley-eternity.js): the
// wreck of two marble prows, the leaning tower, the four posts, the gold balls and
// the long beam over the water, with the boulders they are sunk in.
//
// Each thing is a set of flat faces, painted point by point, so that every one has
// its own dirt, cracks, worn corners and shade. They are written down in the places
// of three closer drawings (IN_WRECK, IN_TOWER and IN_BEAM turn those into the big
// one of valley-eternity-parts.js). Colours are [red, green, blue].

import { fillShape, finishPicture, openPicture } from "../scene-paintings.js";
import { noiseAt } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";
import { VEIL_COLOUR, blend, findStone, paintGlow, paintPebble, rockLight, stoneColour } from "./valley-eternity-parts.js";

// The closer drawings: [across, down, scale] of each in the big one.
const IN_WRECK = [832.5, 203.6, 0.23636];
const IN_TOWER = [598.2, 203.4, 0.21];
const IN_BEAM = [623.9, 360.1, 0.21667];

// The blue mist that things far off sink into.
const MIST = [122, 170, 217];

/* ------------------------------------------------------------------ */
/* Painting faces                                                       */
/* ------------------------------------------------------------------ */

// A clear sheet to paint faces on, point by point, as large as `picture`.
function openSheet(picture, scale) {
  const { width, height } = picture.canvas;
  return { picture, scale, width, height, image: picture.pen.createImageData(width, height) };
}

// Lays a finished sheet over its picture. `air` (0 to 1) is how much of the blue haze
// that lies between you and it covers what is painted on it.
function closeSheet(sheet, air) {
  const { picture } = sheet;
  const canvas = document.createElement("canvas");
  canvas.width = sheet.width;
  canvas.height = sheet.height;
  const pen = canvas.getContext("2d");
  pen.putImageData(sheet.image, 0, 0);
  pen.globalCompositeOperation = "source-atop";
  pen.fillStyle = "rgba(" + MIST.join(",") + "," + air + ")";
  pen.fillRect(0, 0, sheet.width, sheet.height);
  picture.pen.drawImage(canvas, picture.left, picture.top, picture.right - picture.left, picture.bottom - picture.top);
}

// Turns places in a closer drawing into places in the big one.
function placesIn(drawing, points) {
  return points.map((point) => {
    return [drawing[0] + point[0] * drawing[2], drawing[1] + point[1] * drawing[2]];
  });
}

// A smooth line through `points`, with `steps` places for each of them. A closed one
// goes on from the last to the first.
function curveThrough(points, steps, isClosed) {
  const count = points.length;
  const pick = (index) => {
    if (isClosed) {
      return points[(index + count) % count];
    }
    return points[Math.min(count - 1, Math.max(0, index))];
  };
  let parts = count - 1;
  if (isClosed) {
    parts = count;
  }
  const line = [];
  for (let index = 0; index < parts; index += 1) {
    const [before, from, to, after] = [pick(index - 1), pick(index), pick(index + 1), pick(index + 2)];
    for (let step = 0; step < steps; step += 1) {
      const share = step / steps;
      line.push([0, 1].map((axis) => {
        const bend = 2 * before[axis] - 5 * from[axis] + 4 * to[axis] - after[axis];
        const turn = 3 * from[axis] - before[axis] - 3 * to[axis] + after[axis];
        return from[axis] + 0.5 * share * (to[axis] - before[axis] + share * (bend + share * turn));
      }));
    }
  }
  if (!isClosed) {
    line.push(points[count - 1]);
  }
  return line;
}

// The sides of an outline: where each starts, how far it goes, and which way is out.
function sidesOf(outline) {
  let area = 0;
  for (let index = 0; index < outline.length; index += 1) {
    const from = outline[index];
    const to = outline[(index + 1) % outline.length];
    area += from[0] * to[1] - to[0] * from[1];
  }
  const turn = Math.sign(area);
  return outline.map((from, index) => {
    const to = outline[(index + 1) % outline.length];
    const across = to[0] - from[0];
    const down = to[1] - from[1];
    const long = Math.max(0.0001, Math.hypot(across, down));
    return { from, to, across, down, square: long * long, outAcross: (down / long) * turn, outDown: (-across / long) * turn };
  });
}

// How far a place is from the nearest side of an outline (below 0 when outside it),
// and which way that side faces, into `found`.
function findSide(sides, across, down, found) {
  let isInside = false;
  let nearest = 1e9;
  for (const side of sides) {
    const aside = across - side.from[0];
    const below = down - side.from[1];
    const share = Math.min(1, Math.max(0, (aside * side.across + below * side.down) / side.square));
    const awayAcross = aside - side.across * share;
    const awayDown = below - side.down * share;
    const away = awayAcross * awayAcross + awayDown * awayDown;
    if (away < nearest) {
      nearest = away;
      found.outAcross = side.outAcross;
      found.outDown = side.outDown;
    }
    if (side.from[1] > down !== side.to[1] > down && across < side.from[0] + (side.across * below) / side.down) {
      isInside = !isInside;
    }
  }
  found.deep = Math.sqrt(nearest);
  if (!isInside) {
    found.deep = -found.deep;
  }
}

// Makes a colour lighter (over 1) or darker (under 1). Darker stone also turns bluer.
function shadeBy(colour, light) {
  if (light >= 1) {
    return blend(colour, [240, 249, 254], Math.min(1, (light - 1) * 1.5));
  }
  return blend([24, 58, 122], colour, Math.max(0, light));
}

// Turns a place so that `along` goes the way a face's streaks run: straight down, or
// leaning `run` to the left for each point down.
function turnToStreaks(run, across, down, turned) {
  const long = Math.sqrt(1 + run * run);
  turned.aside = (across + down * run) / long;
  turned.along = (down - across * run) / long;
}

const turned = { aside: 0, along: 0 };

const slab = { edge: 0, aside: 0, below: 0, tone: 0, lean: 0 };

// How much a hairline crack covers a place (0 to 1). Cracks run along the joints
// between make-believe stones `size` across, and only here and there are they open.
function crackAt(tile, stones, across, down, size) {
  const open = smoothStep(0.5, 0.62, noiseAt(tile, across * 0.9 + size * 9, down * 0.9 + 180));
  if (open === 0) {
    return 0;
  }
  const bend = (noiseAt(tile, across * 2.2 + 14, down * 2.2 + 71) - 0.5) * 5;
  const curl = (noiseAt(tile, across * 2.2 + 171, down * 2.2 + 9) - 0.5) * 5;
  findStone(stones, (across + down * 0.5 + bend) / size + 21, (down - across * 0.2 + curl) / (size * 0.7) + 33, slab);
  // Half of those stones have no crack on their side of the joint.
  return open * smoothStep(0.4, 0.6, slab.tone) * smoothStep(1.1 / size, 0.25 / size, slab.edge);
}

// The colour of worn marble at a place `deep` inside a face whose own colour there is `colour`.
function marbleAt(tile, stones, face, across, down, found, colour) {
  const { rough = 1, run = 0 } = face;
  turnToStreaks(run, across, down, turned);
  // Broad stains, long streaks where water ran down it, scratches and pits.
  const blotch = noiseAt(tile, across * 0.9 + 31, down * 1.1 + 8);
  const grime = noiseAt(tile, across * 2.6 + 121, down * 2.1 + 48);
  const streak = noiseAt(tile, turned.aside * 3.1 + 70, turned.along * 0.3 + 19);
  const wide = noiseAt(tile, turned.aside * 0.95 + 11, turned.along * 0.22 + 140);
  const chipAcross = across * 3.4 + down * 0.9;
  const chip = noiseAt(tile, chipAcross, down * 3.7) - noiseAt(tile, chipAcross + 2.2, down * 3.7 + 2.9);
  const grain = noiseAt(tile, across * 8.3 + 17, down * 7.7 + 60) - 0.5;
  let light = 1.03 + 0.34 * (blotch - 0.5) + 0.62 * chip * rough + 0.22 * grain;
  light -= 0.36 * smoothStep(0.5, 0.74, streak) * smoothStep(0.3, 0.55, wide) + 0.2 * smoothStep(0.5, 0.8, wide);
  light -= 0.24 * smoothStep(0.6, 0.76, grime) * smoothStep(0.35, 0.65, blotch);
  // Cracks, open in some places and closed in others.
  light -= 0.26 * crackAt(tile, stones, across, down, 37) + 0.12 * crackAt(tile, stones, across, down, 11);
  // Upper corners are worn pale and hold dust; lower ones sink into shade.
  const wear = noiseAt(tile, across * 2.4 + 5, down * 2.4 + 33);
  const isTop = smoothStep(0.25, 0.7, -found.outDown);
  const isFoot = smoothStep(0.2, 0.7, found.outDown);
  light += isTop * (0.3 * smoothStep(0.9, 0.15, found.deep) * smoothStep(0.25, 0.5, wear) + 0.14 * smoothStep(4.5, 0, found.deep) * smoothStep(0.45, 0.7, wear));
  light -= isFoot * 0.18 * smoothStep(6, 0, found.deep) + 0.06 * (1 - isTop) * smoothStep(1.4, 0, found.deep) * smoothStep(0.35, 0.6, wear);
  // Here and there a corner has broken off, and shows fresh stone.
  light += 0.16 * smoothStep(2.8, 1.2, found.deep) * smoothStep(0.7, 0.78, wear) * (1 - isFoot);
  return shadeBy(colour, light);
}

// The colour of old bronze: dull, streaked and spotted, with its corners rubbed bright.
function bronzeAt(tile, face, across, down, found, colour) {
  const { run = 0 } = face;
  turnToStreaks(run, across, down, turned);
  const streak = noiseAt(tile, turned.aside * 3.1 + 70, turned.along * 0.42 + 19);
  const scratch = noiseAt(tile, turned.aside * 6.4 + 7, turned.along * 0.6 + 160);
  const blotch = noiseAt(tile, across * 1.3 + 31, down * 1.5 + 8);
  const spot = noiseAt(tile, across * 3.7 + 90, down * 3.7 + 120);
  const grain = noiseAt(tile, across * 7 + 17, down * 6 + 60) - 0.5;
  let light = 0.98 + 0.34 * (blotch - 0.5) + 0.3 * (streak - 0.5) + 0.22 * grain;
  light += 0.3 * smoothStep(0.64, 0.8, scratch) - 0.2 * smoothStep(0.64, 0.8, spot);
  const wear = noiseAt(tile, across * 1.7 + 5, down * 3.3 + 33);
  let worn = colour.map((part) => {
    return part * light;
  });
  // Grey-green bloom where it has weathered most.
  worn = blend(worn, [84, 116, 118], 0.3 * smoothStep(0.55, 0.8, blotch));
  if (face.worn !== undefined) {
    worn = blend(worn, face.worn, 0.85 * smoothStep(1.15, 0.25, found.deep) * smoothStep(0.22, 0.6, wear));
  }
  return worn;
}

// The colour of a boulder: the rock of the cliffs, rounded by the light from above.
function boulderAt(tile, stones, face, across, down, found, colour) {
  let light = rockLight(tile, stones, across * 2.2 + face.shift, down * 2.2, 74, 62);
  light = 0.16 + 0.62 * light;
  const rim = smoothStep(9, 0, found.deep);
  light += 0.34 * rim * -found.outDown - 0.16 * rim * found.outAcross;
  const snow = smoothStep(0.35, 0.8, -found.outDown) * smoothStep(6, 1, found.deep + 5 * (noiseAt(tile, across * 2, down * 2 + 60) - 0.5));
  light += (0.86 - light) * 0.6 * snow;
  return blend(stoneColour(light), colour, 0.24);
}

// Paints one face on a sheet. A face has its `outline` (in the closer `drawing`), the
// two `colours` it goes between and where (`from`, `to`), and what it is made of
// (`stuff`: "marble" if left out, "bronze" or "boulder"). `isRound` makes its outline
// a smooth curve. `rough` is how chipped it is, `run` how much its streaks lean,
// `ragged` how much its edges wander (set it only for what is let into another face,
// which casts no shade), `isApart` that it stands clear of what is behind it,
// `strength` how much it covers, `soft` how blurred its edges are, and `mist` is [from, to, share]: how it sinks into the mist between two heights.
function paintFace(sheet, tile, stones, drawing, face) {
  let outline = placesIn(drawing, face.outline);
  if (face.isRound) {
    outline = curveThrough(outline, 5, true);
  }
  const sides = sidesOf(outline);
  const [from, to] = placesIn(drawing, [face.from, face.to]);
  const wayAcross = to[0] - from[0];
  const wayDown = to[1] - from[1];
  const waySquare = wayAcross * wayAcross + wayDown * wayDown;
  const { picture, scale, width, height, image } = sheet;
  const lefts = outline.map((point) => {
    return point[0];
  });
  const tops = outline.map((point) => {
    return point[1];
  });
  const firstColumn = Math.max(0, Math.floor((Math.min(...lefts) - 4 - picture.left) * scale));
  const lastColumn = Math.min(width - 1, Math.ceil((Math.max(...lefts) + 4 - picture.left) * scale));
  const firstRow = Math.max(0, Math.floor((Math.min(...tops) - 4 - picture.top) * scale));
  const lastRow = Math.min(height - 1, Math.ceil((Math.max(...tops) + 4 - picture.top) * scale));
  const found = { deep: 0, outAcross: 0, outDown: 0 };
  const { ragged = 1, strength = 1, soft = 0 } = face;
  // What stands clear of the things behind it (`isApart`) throws a deeper shade on them.
  const hasShade = ragged >= 1 && strength === 1 && face.stuff !== "bronze";
  let shade = 0.1;
  if (face.isApart) {
    shade = 0.36;
  }
  // Cut stone keeps straighter edges than boulders and snow do.
  let wide = 0.6;
  if (face.stuff === "boulder") {
    wide = 1.15;
  }
  let mist = null;
  if (face.mist !== undefined) {
    mist = [drawing[1] + face.mist[0] * drawing[2], drawing[1] + face.mist[1] * drawing[2], face.mist[2]];
  }
  for (let row = firstRow; row <= lastRow; row += 1) {
    const down = picture.top + (row + 0.5) / scale;
    for (let column = firstColumn; column <= lastColumn; column += 1) {
      const across = picture.left + (column + 0.5) / scale;
      // Every edge wanders a little. Faces that touch wander together, so no gap shows.
      const bend = (noiseAt(tile, across * 0.9 + 60, down * 0.9) - 0.5) * 1.1 + (noiseAt(tile, across * 3.3, down * 3.3 + 90) - 0.5) * 1.3;
      const curl = (noiseAt(tile, across * 0.9 + 150, down * 0.9 + 40) - 0.5) * 1.1 + (noiseAt(tile, across * 3.3 + 70, down * 3.3 + 10) - 0.5) * 1.3;
      findSide(sides, across + bend * ragged * wide, down + curl * ragged * wide, found);
      const spot = (row * width + column) * 4;
      let cover = Math.min(1, Math.max(0, found.deep * scale + 0.5)) * strength;
      if (soft > 0) {
        cover = strength * smoothStep(-soft, soft, found.deep);
      }
      if (cover === 0) {
        // Just past its edge it shades whatever already stands behind it.
        if (hasShade && found.deep > -3.4) {
          const dim = shade * smoothStep(-3.4, 0, found.deep);
          image.data[spot] *= 1 - dim;
          image.data[spot + 1] *= 1 - 0.8 * dim;
          image.data[spot + 2] *= 1 - 0.45 * dim;
        }
        continue;
      }
      const wander = (noiseAt(tile, across * 1.2 + 80, down * 1.2 + 30) - 0.5) * 0.3;
      const share = Math.min(1, Math.max(0, ((across - from[0]) * wayAcross + (down - from[1]) * wayDown) / waySquare + wander));
      let colour = blend(face.colours[0], face.colours[1], share);
      if (face.stuff === "bronze") {
        colour = bronzeAt(tile, face, across, down, found, colour);
      } else if (face.stuff === "boulder") {
        colour = boulderAt(tile, stones, face, across, down, found, colour);
      } else {
        colour = marbleAt(tile, stones, face, across, down, found, colour);
      }
      if (mist !== null) {
        const sunk = mist[2] * smoothStep(mist[0], mist[1], down + (noiseAt(tile, across * 0.5, down * 0.8 + 20) - 0.5) * 24);
        colour = blend(colour, MIST, Math.min(1, sunk));
        // Past all the way into it, it is gone.
        cover *= 1 - Math.max(0, sunk - 1);
      }
      const under = (image.data[spot + 3] / 255) * (1 - cover);
      const whole = cover + under;
      if (whole <= 0) {
        continue;
      }
      for (let part = 0; part < 3; part += 1) {
        image.data[spot + part] = (colour[part] * cover + image.data[spot + part] * under) / whole;
      }
      image.data[spot + 3] = 255 * whole;
    }
  }
}

// Paints `faces`, furthest first, on a fresh sheet and lays it over the picture, with
// `air` (0 to 1) of haze before them.
function paintFaces(picture, scale, tile, stones, drawing, faces, air) {
  const sheet = openSheet(picture, scale);
  for (const face of faces) {
    paintFace(sheet, tile, stones, drawing, face);
  }
  closeSheet(sheet, air);
}

// A gold ball that hangs in the air: tarnished, lit from above, with a dark groove
// cut round it at its own angle.
function paintBall(sheet, tile, across, down, radius, groove) {
  const { picture, scale, width, image } = sheet;
  const reach = radius + 1;
  const firstRow = Math.floor((down - reach - picture.top) * scale);
  const lastRow = Math.ceil((down + reach - picture.top) * scale);
  const firstColumn = Math.floor((across - reach - picture.left) * scale);
  const lastColumn = Math.ceil((across + reach - picture.left) * scale);
  for (let row = firstRow; row <= lastRow; row += 1) {
    const below = (picture.top + (row + 0.5) / scale - down) / radius;
    for (let column = firstColumn; column <= lastColumn; column += 1) {
      const aside = (picture.left + (column + 0.5) / scale - across) / radius;
      const away = Math.hypot(aside, below);
      const cover = Math.min(1, Math.max(0, (1 - away) * radius * scale + 0.5));
      if (cover === 0) {
        continue;
      }
      const ahead = Math.sqrt(Math.max(0, 1 - away * away));
      // The light, the sky's shine on its brow, and what the pale ground throws back.
      const sun = Math.max(0, -0.34 * aside - 0.72 * below + 0.6 * ahead);
      const patch = noiseAt(tile, across * 3 + aside * 26 + below * 9, down * 3 + below * 22);
      const tarnish = noiseAt(tile, across * 7 + aside * 50, down + below * 50);
      let colour = blend([44, 56, 70], [146, 138, 104], 0.12 + 0.82 * sun);
      colour = blend(colour, [40, 60, 88], 0.1 + 0.5 * smoothStep(0.44, 0.66, patch) + 0.3 * tarnish);
      colour = blend(colour, [214, 212, 186], 0.5 * smoothStep(0.84, 1, sun));
      colour = blend(colour, [112, 152, 192], 0.5 * smoothStep(0.74, 1, away) * smoothStep(0, 0.7, below));
      const onward = aside * Math.cos(groove) + below * Math.sin(groove);
      const line = Math.abs(onward - 0.34 * ahead + 0.1);
      colour = blend(colour, [20, 36, 66], 0.75 * smoothStep(0.13, 0.05, line));
      const spot = (row * width + column) * 4;
      const under = (image.data[spot + 3] / 255) * (1 - cover);
      const whole = cover + under;
      for (let part = 0; part < 3; part += 1) {
        image.data[spot + part] = (colour[part] * cover + image.data[spot + part] * under) / whole;
      }
      image.data[spot + 3] = 255 * whole;
    }
  }
}

// A slack cable through `points` of a closer drawing: a dark underside, its own
// colour (r, g, b) and a thin broken shine along its top.
function paintCable(pen, drawing, points, width, colour) {
  const line = curveThrough(placesIn(drawing, points), 9, false);
  const wide = width * drawing[2];
  const stroke = (shift, thick, ink) => {
    pen.strokeStyle = ink;
    pen.lineWidth = thick;
    pen.beginPath();
    for (const point of line) {
      pen.lineTo(point[0] + shift * 0.4, point[1] + shift);
    }
    pen.stroke();
  };
  pen.save();
  pen.lineCap = "round";
  pen.lineJoin = "round";
  stroke(wide * 0.5, wide * 1.15, "rgba(28, 46, 92, 0.45)");
  stroke(0, wide, "rgb(" + colour.join(",") + ")");
  pen.setLineDash([wide * 5, wide * 1.7, wide * 2.2, wide * 3.1]);
  stroke(-wide * 0.24, wide * 0.36, "rgba(255, 226, 184, 0.4)");
  pen.restore();
}

/* ------------------------------------------------------------------ */
/* The tower                                                            */
/* ------------------------------------------------------------------ */

// The leaning tower, back to front, and the boulders round its foot.
const TOWER_FACES = [
  // Its broad left side, and the leg that stands away from it lower down.
  { outline: [[75, 92], [235, 32], [270, 52], [215, 360], [190, 480], [250, 1020], [112, 1020], [-30, 1080], [2, 560], [50, 300]], from: [150, 90], to: [60, 1000], colours: [[78, 124, 160], [74, 122, 172]], run: 0.08, rough: 0.45, mist: [700, 1200, 0.8] },
  // The gap in that side, with a pale edge.
  { outline: [[148, 437], [163, 437], [184, 800], [160, 850], [138, 960], [128, 960]], from: [150, 440], to: [150, 950], colours: [[44, 88, 146], [84, 132, 184]], rough: 0.4 },
  // The front, and its narrow right side.
  { outline: [[270, 52], [436, 164], [424, 220], [440, 560], [352, 1050], [250, 1022], [206, 760], [184, 560], [192, 460], [215, 330], [258, 118]], from: [300, 160], to: [290, 1020], colours: [[104, 154, 190], [124, 172, 212]], run: 0.05, rough: 0.45, mist: [760, 1240, 0.8] },
  { outline: [[424, 168], [497, 136], [462, 400], [430, 640], [372, 1020], [330, 1030], [384, 800], [428, 420]], from: [450, 200], to: [370, 1000], colours: [[70, 116, 166], [92, 142, 194]], run: 0.12, rough: 0.45, mist: [760, 1240, 0.8] },
  // The hood's dark underside, and the shade that hangs below it.
  { outline: [[270, 52], [497, 135], [430, 165], [345, 150], [258, 122]], from: [340, 70], to: [350, 165], colours: [[20, 42, 100], [42, 76, 138]], rough: 0.5, ragged: 0.6 },
  { outline: [[262, 120], [430, 160], [440, 330], [330, 300], [240, 250]], from: [340, 150], to: [325, 330], colours: [[48, 84, 142], [92, 142, 186]], strength: 0.5, soft: 11 },
  // Its top edge, catching the light.
  { outline: [[75, 90], [235, 30], [272, 48], [498, 132], [496, 139], [270, 56], [234, 38], [76, 98]], from: [80, 90], to: [490, 130], colours: [[168, 204, 226], [158, 198, 224]], ragged: 0.5 },
  // The slots down its front: a hairline above, a wide one below.
  { outline: [[327, 174], [335, 174], [327, 414], [319, 412]], from: [330, 170], to: [322, 410], colours: [[26, 56, 112], [44, 88, 150]], rough: 0.3, ragged: 0.3 },
  { outline: [[305, 412], [340, 417], [336, 700], [329, 1030], [286, 1000], [300, 640]], from: [320, 420], to: [306, 1000], colours: [[42, 86, 146], [88, 140, 196]], rough: 0.5, ragged: 0.6 },
  { outline: [[305, 474], [314, 476], [306, 1000], [287, 1000]], from: [310, 480], to: [296, 1000], colours: [[74, 124, 178], [104, 156, 206]], rough: 0.4, ragged: 0.5 },
  // Boulders behind the tilted block.
  { outline: [[424, 640], [440, 590], [540, 570], [640, 560], [720, 590], [700, 680], [600, 720], [480, 700]], isRound: true, stuff: "boulder", shift: 0, from: [0, 560], to: [0, 720], colours: [[110, 158, 206], [96, 146, 200]] },
  // The tilted block, sunk in the rocks: its dark left end, its front, its worn top
  // and the shaded end on the right.
  { outline: [[625, 632], [750, 652], [752, 720], [690, 690], [655, 675]], from: [640, 630], to: [740, 720], colours: [[80, 126, 178], [66, 112, 166]] },
  { outline: [[750, 650], [1045, 540], [1030, 715], [900, 750], [755, 745]], from: [900, 560], to: [860, 750], colours: [[88, 138, 184], [104, 154, 202]] },
  { outline: [[1046, 540], [1030, 715], [1018, 690], [1030, 580]], from: [1040, 540], to: [1024, 700], colours: [[52, 94, 154], [72, 118, 176]], ragged: 0.6 },
  { outline: [[625, 630], [895, 503], [1047, 540], [750, 652]], from: [640, 630], to: [1020, 520], colours: [[148, 188, 220], [186, 214, 234]], rough: 1.3 },
  { outline: [[898, 574], [985, 532], [980, 540], [905, 578]], from: [900, 570], to: [980, 535], colours: [[84, 130, 178], [96, 142, 188]], ragged: 0.5 },
  // The boulders before them.
  { outline: [[735, 1010], [740, 760], [772, 722], [860, 728], [915, 738], [960, 690], [1010, 672], [1036, 700], [1060, 756], [1112, 790], [1132, 900], [1140, 1020]], isRound: true, stuff: "boulder", shift: 120, from: [0, 700], to: [0, 1000], colours: [[122, 172, 214], [112, 164, 214]], mist: [820, 1120, 0.9] },
  { outline: [[545, 1000], [560, 900], [610, 780], [668, 672], [708, 646], [744, 676], [752, 760], [736, 900], [742, 1010]], isRound: true, stuff: "boulder", shift: 260, from: [0, 660], to: [0, 1000], colours: [[136, 182, 220], [112, 164, 214]], mist: [820, 1120, 0.9] },
  { outline: [[352, 1060], [372, 900], [396, 770], [418, 652], [470, 690], [530, 676], [592, 692], [622, 740], [588, 830], [560, 930], [540, 1060]], isRound: true, stuff: "boulder", shift: 410, from: [0, 660], to: [0, 1050], colours: [[120, 170, 214], [112, 164, 214]], mist: [820, 1120, 0.9] },
];

// Low broken rocks along the water at the foot of the tower: [across, down, half its width,
// how high] of each, in the big drawing.
const FOOT_ROCKS = [[606, 449, 19, 12], [630, 451, 10, 9], [640, 455, 14, 7], [705, 450, 9, 11], [776, 453, 11, 9], [668, 450, 12, 8], [652, 456, 19, 6], [692, 447, 15, 10], [718, 455, 22, 7], [743, 450, 8, 6], [765, 456, 24, 7], [792, 451, 14, 10], [811, 457, 21, 8], [686, 459, 13, 4], [838, 455, 17, 10], [583, 456, 18, 8]];

// The faces of those rocks, each with its own lopsided outline.
function footRocks(random) {
  return FOOT_ROCKS.map((rock) => {
    const [across, down, half, high] = rock;
    const outline = [[-1.15, 0.2], [-0.92, -0.4], [-0.6, -0.78], [-0.2, -0.84], [0.14, -1], [0.5, -0.92], [0.82, -0.46], [1.15, 0.2]].map((point) => {
      return [across + half * (point[0] + (random() - 0.5) * 0.3), down + high * point[1] * (0.7 + random() * 0.45)];
    });
    return { outline, stuff: "boulder", ragged: 1.2, shift: random() * 900, from: [0, down - high], to: [0, down], colours: [[150, 194, 226], [118, 168, 214]], mist: [418, 500, 0.75] };
  });
}

/* ------------------------------------------------------------------ */
/* The wreck                                                            */
/* ------------------------------------------------------------------ */

// The dark broken wheel in front of the cliff, the posts and the bar out to the left.
const FAR_FACES = [
  { outline: [[1176, 507], [1188, 478], [1214, 460], [1246, 452], [1279, 454], [1276, 510]], from: [1180, 460], to: [1270, 510], colours: [[70, 118, 168], [84, 134, 184]], rough: 0.5 },
  { outline: [[1224, 520], [1298, 526], [1345, 560], [1362, 604], [1300, 580], [1262, 570], [1232, 552]], from: [1230, 520], to: [1350, 600], colours: [[74, 122, 174], [92, 142, 192]], rough: 0.5 },
  { outline: [[1328, 470], [1352, 490], [1365, 530], [1366, 580], [1344, 552], [1330, 520]], from: [1330, 470], to: [1360, 580], colours: [[78, 126, 176], [92, 142, 192]], rough: 0.5 },
  { outline: [[1156, 546], [1172, 562], [1190, 600], [1200, 640], [1180, 616], [1162, 590]], from: [1160, 550], to: [1196, 640], colours: [[62, 104, 156], [74, 120, 172]], rough: 0.5 },
  { outline: [[1236, 578], [1290, 574], [1310, 606], [1262, 610]], from: [1240, 575], to: [1300, 610], colours: [[96, 146, 194], [104, 154, 202]], rough: 0.5 },
  { outline: [[1310, 422], [1326, 418], [1342, 426], [1338, 440], [1318, 434]], from: [1310, 420], to: [1340, 440], colours: [[72, 116, 160], [60, 100, 148]] },
  { outline: [[1118, 500], [1132, 492], [1143, 498], [1128, 526]], from: [1120, 495], to: [1130, 525], colours: [[80, 126, 172], [60, 100, 148]] },
  { outline: [[-188, 790], [130, 797], [130, 856], [-188, 850]], stuff: "bronze", worn: [150, 172, 178], from: [0, 795], to: [0, 850], colours: [[72, 108, 146], [92, 136, 180]] },
  { outline: [[-200, 790], [-184, 790], [-184, 850], [-200, 849]], from: [0, 790], to: [0, 850], colours: [[172, 206, 230], [128, 172, 212]] },
];

// The posts: how far across the top of each is, how high, half how wide it is there
// and at its foot, and how far its foot stands to the left.
const POSTS = [[771, 102, 12, 31, 18], [1026, 36, 14, 32, 14], [1396, 26, 15, 32, 4], [1573, 85, 14, 32, 1]];

// The faces of the posts: a lighter left side, a darker right one and a blunt cap. The
// sides bow and lean a little on their way down, each post in its own way.
function postFaces(random) {
  const faces = [];
  const foot = 800;
  const mist = [380, 830, 1.8];
  for (const post of POSTS) {
    const [across, top, half, wide, slide] = post;
    const edges = [[], [], []];
    for (let step = 0; step <= 6; step += 1) {
      const share = step / 6;
      const down = top + 11 + (foot - top - 11) * share;
      const middle = across - slide * share + (random() - 0.5) * 2.2;
      const spread = half + (wide - half) * share;
      edges[0].push([middle - spread, down]);
      edges[1].push([middle - spread * 0.1, down]);
      edges[2].push([middle + spread, down]);
    }
    const tone = 0.93 + random() * 0.14;
    const lit = [[122 * tone, 138 * tone, 140 * tone], [114 * tone, 144 * tone, 166 * tone]];
    const dim = [[78 * tone, 102 * tone, 122 * tone], [84 * tone, 120 * tone, 154 * tone]];
    const places = { stuff: "bronze", from: [across, top], to: [across, foot], mist, ragged: 0.45 };
    faces.push({ outline: edges[0].concat(edges[1].slice().reverse()), colours: lit, worn: [150, 162, 158], ...places });
    faces.push({ outline: edges[1].concat(edges[2].slice().reverse()), colours: dim, ...places });
    faces.push({ outline: [[across - half, top + 12], [across - 1, top], [across + half, top + 11], [across - half * 0.1, top + 16]], stuff: "bronze", from: [across - half, top], to: [across + half, top], colours: [[150, 172, 180], [108, 134, 152]], ragged: 0.4 });
  }
  return faces;
}

const WRECK_FACES = [
  // The middle tower and the block beside it, in rose light low down.
  { outline: [[812, 732], [842, 726], [918, 737], [922, 800], [950, 885], [960, 940], [752, 940], [790, 850], [820, 800]], from: [860, 730], to: [840, 930], colours: [[112, 154, 196], [154, 146, 188]] },
  { outline: [[868, 850], [930, 890], [960, 940], [800, 940]], from: [870, 850], to: [870, 940], colours: [[132, 126, 180], [169, 154, 188]] },
  { outline: [[919, 736], [991, 738], [992, 792], [921, 796]], from: [950, 736], to: [950, 796], colours: [[148, 186, 220], [116, 158, 202]], rough: 1.4 },
  // The big prow: its shaded side, its worn back and the gold strip let into that.
  { isApart: true, outline: [[690, 645], [975, 455], [1012, 438], [1016, 462], [985, 495], [880, 592], [770, 688], [690, 757], [676, 757]], from: [980, 480], to: [700, 730], colours: [[74, 106, 166], [165, 154, 188]], run: 0.7, rough: 1.4 },
  { outline: [[552, 624], [782, 506], [905, 443], [985, 412], [1012, 438], [975, 456], [698, 656], [640, 640]], from: [600, 640], to: [990, 425], colours: [[178, 209, 233], [204, 225, 237]], run: 0.7 },
  { outline: [[552, 624], [780, 505], [784, 511], [572, 624]], from: [560, 620], to: [780, 505], colours: [[86, 116, 168], [120, 150, 190]], ragged: 0.6 },
  { outline: [[584, 621], [806, 501], [972, 415], [986, 414], [980, 424], [820, 505], [602, 623]], stuff: "bronze", worn: [230, 212, 160], from: [590, 620], to: [980, 415], colours: [[186, 172, 150], [190, 172, 124]], ragged: 0.7 },
  // Its tip: a dark joint, the underside, the pale top with a gold line and the gold band.
  { outline: [[976, 446], [1016, 426], [1046, 430], [1014, 464], [990, 470]], from: [980, 440], to: [1020, 460], colours: [[40, 66, 126], [26, 48, 108]] },
  { outline: [[1010, 432], [1048, 404], [1100, 372], [1174, 318], [1174, 336], [1116, 386], [1078, 412], [1046, 434]], from: [1170, 330], to: [1030, 430], colours: [[74, 120, 176], [30, 56, 116]] },
  { outline: [[976, 408], [1060, 366], [1148, 318], [1174, 317], [1110, 368], [1052, 406], [1036, 414], [970, 418]], from: [990, 410], to: [1160, 320], colours: [[190, 215, 231], [212, 232, 243]] },
  { outline: [[1010, 402], [1080, 362], [1150, 320], [1156, 321], [1088, 366], [1022, 404]], stuff: "bronze", from: [1010, 400], to: [1150, 320], colours: [[182, 168, 126], [176, 180, 164]], ragged: 0.6 },
  { outline: [[974, 410], [992, 401], [1052, 400], [1042, 414], [964, 420]], stuff: "bronze", worn: [236, 214, 150], from: [970, 415], to: [1050, 402], colours: [[194, 170, 112], [168, 142, 88]], ragged: 0.6 },
  // The lump the prow rises from: its rose foot, its two lit planes and its shaded end.
  { outline: [[104, 800], [330, 800], [600, 828], [560, 850], [420, 850], [392, 940], [350, 930], [300, 866], [225, 850], [150, 834]], from: [250, 790], to: [350, 920], colours: [[132, 146, 194], [171, 157, 188]], run: -0.2 },
  { outline: [[480, 752], [560, 720], [690, 645], [694, 662], [678, 757], [620, 768], [598, 832], [505, 834]], from: [680, 660], to: [510, 830], colours: [[62, 104, 164], [108, 146, 196]], run: -0.1 },
  { outline: [[318, 744], [440, 672], [540, 622], [560, 620], [640, 630], [692, 645], [600, 700], [478, 753]], from: [330, 745], to: [640, 630], colours: [[146, 184, 218], [160, 194, 224]], rough: 1.7 },
  { outline: [[118, 748], [320, 742], [482, 752], [508, 834], [400, 832], [300, 846], [226, 852], [152, 836], [102, 800], [104, 778]], from: [260, 745], to: [270, 850], colours: [[136, 172, 210], [156, 152, 198]] },
  { outline: [[118, 747], [320, 741], [482, 750], [488, 764], [322, 756], [114, 762]], from: [120, 750], to: [480, 750], colours: [[206, 227, 242], [192, 217, 236]], rough: 1.3 },
  // The fin on its right, with gold along its top.
  { outline: [[690, 753], [744, 757], [764, 782], [688, 780]], from: [700, 755], to: [750, 780], colours: [[98, 142, 190], [80, 124, 176]] },
  { isApart: true, outline: [[624, 766], [700, 776], [868, 786], [878, 796], [862, 809], [780, 818], [690, 829], [600, 836], [608, 800]], from: [700, 778], to: [690, 830], colours: [[94, 138, 188], [66, 106, 164]], run: 0.3 },
  { outline: [[682, 774], [800, 780], [870, 785], [868, 791], [790, 787], [684, 781]], stuff: "bronze", worn: [196, 190, 158], from: [690, 778], to: [870, 788], colours: [[126, 136, 140], [168, 160, 130]], ragged: 0.6 },
  { outline: [[600, 836], [690, 829], [640, 850], [622, 858]], from: [610, 835], to: [640, 850], colours: [[159, 145, 180], [139, 132, 184]] },
  // The snowy ground between the blocks.
  { outline: [[30, 1000], [160, 972], [320, 960], [470, 968], [600, 962], [720, 950], [830, 944], [960, 952], [1080, 968], [1300, 960], [1480, 966], [1620, 978], [1760, 962], [1880, 984], [1930, 1100], [30, 1100]], stuff: "boulder", ragged: 3, shift: 40, from: [0, 950], to: [0, 1090], colours: [[170, 206, 232], [196, 224, 240]] },
  // Shards and blocks in front.
  { outline: [[222, 811], [264, 811], [318, 868], [226, 868]], from: [230, 811], to: [270, 868], colours: [[88, 140, 180], [116, 164, 202]] },
  { outline: [[622, 852], [650, 872], [700, 925], [640, 925]], from: [630, 850], to: [670, 925], colours: [[183, 172, 196], [163, 152, 190]] },
  { isApart: true, outline: [[64, 862], [150, 864], [340, 868], [376, 945], [90, 945], [76, 890]], from: [180, 862], to: [200, 940], colours: [[172, 206, 230], [122, 164, 206]] },
  { outline: [[64, 862], [150, 864], [172, 945], [92, 945], [76, 890]], from: [80, 862], to: [120, 940], colours: [[104, 154, 194], [92, 140, 186]] },
  { isApart: true, outline: [[384, 833], [496, 832], [570, 968], [408, 960], [392, 890]], from: [420, 835], to: [500, 960], colours: [[142, 148, 196], [175, 160, 186]], run: -0.5, rough: 1.4 },
  { outline: [[384, 832], [606, 831], [612, 842], [500, 846], [388, 846]], from: [390, 830], to: [600, 836], colours: [[182, 208, 232], [204, 226, 240]], rough: 1.4 },
  { outline: [[494, 836], [606, 834], [634, 880], [662, 930], [656, 972], [570, 968]], from: [560, 836], to: [620, 960], colours: [[158, 192, 222], [126, 168, 208]] },
  { outline: [[626, 902], [650, 908], [662, 932], [646, 934]], from: [630, 902], to: [660, 930], colours: [[92, 138, 188], [80, 126, 178]] },
  { isApart: true, outline: [[916, 793], [1050, 792], [1084, 824], [1076, 892], [952, 888], [926, 842]], from: [980, 793], to: [1010, 890], colours: [[164, 198, 226], [116, 158, 202]], rough: 1.5 },
  { outline: [[916, 792], [1052, 791], [1078, 822], [1060, 818], [924, 804]], from: [920, 792], to: [1070, 815], colours: [[196, 220, 238], [186, 214, 234]] },
  { outline: [[1076, 826], [1160, 825], [1234, 896], [1074, 892]], from: [1110, 825], to: [1160, 895], colours: [[56, 100, 158], [82, 130, 184]] },
  { outline: [[1078, 829], [1120, 824], [1164, 824], [1178, 840], [1120, 836], [1076, 838]], stuff: "bronze", worn: [166, 158, 120], from: [1080, 830], to: [1170, 830], colours: [[104, 112, 106], [82, 94, 100]] },
  // The right prow: its body behind, its dark flank, its worn back and the box at its root.
  { outline: [[1440, 798], [1606, 801], [1640, 838], [1702, 915], [1702, 924], [1540, 924], [1486, 922], [1456, 860]], from: [1560, 800], to: [1580, 920], colours: [[126, 168, 210], [100, 142, 194]] },
  { outline: [[1486, 918], [1702, 914], [1702, 946], [1512, 950]], from: [1500, 915], to: [1500, 950], colours: [[128, 134, 188], [152, 144, 188]] },
  { outline: [[1398, 754], [1562, 758], [1582, 786], [1608, 802], [1440, 800]], from: [1420, 755], to: [1560, 800], colours: [[178, 208, 232], [152, 188, 220]], rough: 1.4 },
  { outline: [[1436, 787], [1580, 789], [1584, 797], [1440, 797]], stuff: "bronze", worn: [166, 156, 122], from: [1440, 788], to: [1580, 796], colours: [[110, 116, 112], [92, 102, 112]], ragged: 0.6 },
  { isApart: true, outline: [[1176, 588], [1196, 612], [1306, 716], [1376, 768], [1384, 806], [1352, 796], [1276, 722], [1192, 642]], from: [1190, 600], to: [1360, 790], colours: [[52, 92, 150], [96, 134, 186]], run: -0.8 },
  { outline: [[1176, 586], [1214, 581], [1290, 634], [1402, 708], [1442, 798], [1400, 780], [1304, 718], [1192, 612]], from: [1200, 590], to: [1410, 760], colours: [[190, 218, 238], [198, 223, 241]], run: -0.8 },
  { outline: [[1366, 768], [1404, 760], [1446, 818], [1366, 806]], from: [1380, 765], to: [1420, 815], colours: [[92, 132, 184], [72, 110, 168]] },
  // Its rose foot, with a dusty top edge.
  { outline: [[1296, 778], [1326, 769], [1350, 800], [1444, 812], [1448, 826], [1268, 812]], from: [1300, 775], to: [1400, 820], colours: [[112, 134, 186], [142, 156, 204]] },
  { isApart: true, outline: [[1270, 808], [1446, 822], [1458, 862], [1538, 974], [1346, 968], [1322, 902]], from: [1360, 812], to: [1430, 965], colours: [[119, 113, 166], [149, 135, 174]], run: -0.4 },
  { outline: [[1282, 812], [1444, 824], [1448, 842], [1360, 850], [1296, 838]], from: [1360, 815], to: [1370, 850], colours: [[187, 173, 198], [128, 120, 172]], ragged: 0.6 },
  { outline: [[1446, 822], [1460, 830], [1562, 972], [1536, 974], [1456, 862]], from: [1450, 825], to: [1550, 970], colours: [[150, 170, 212], [160, 190, 222]] },
  // The long block along the front, its rose corner and the small shards by it.
  { outline: [[1286, 906], [1326, 903], [1348, 970], [1318, 966]], from: [1300, 905], to: [1330, 968], colours: [[70, 112, 168], [84, 130, 182]] },
  { outline: [[1360, 971], [1560, 975], [1562, 1022], [1390, 1018]], from: [1450, 972], to: [1460, 1020], colours: [[148, 188, 220], [98, 146, 196]] },
  { outline: [[1564, 978], [1660, 984], [1668, 1016], [1564, 1022]], from: [1600, 978], to: [1610, 1020], colours: [[112, 158, 204], [88, 136, 190]] },
  { isApart: true, outline: [[800, 914], [821, 897], [854, 975], [792, 980]], from: [810, 900], to: [830, 980], colours: [[178, 208, 230], [140, 178, 214]] },
  { isApart: true, outline: [[654, 928], [724, 916], [764, 988], [652, 992]], from: [690, 918], to: [700, 990], colours: [[142, 184, 214], [104, 150, 194]] },
  { outline: [[652, 976], [756, 972], [764, 990], [652, 994]], stuff: "bronze", worn: [172, 160, 112], from: [650, 975], to: [760, 990], colours: [[126, 122, 98], [96, 104, 104]] },
  { outline: [[880, 892], [908, 886], [962, 1030], [884, 1006]], from: [890, 890], to: [930, 1020], colours: [[148, 144, 192], [166, 148, 178]], run: -0.4 },
  { isApart: true, outline: [[904, 887], [1100, 897], [1308, 904], [1330, 944], [1410, 1034], [960, 1032]], from: [1040, 890], to: [1090, 1030], colours: [[146, 186, 218], [102, 146, 192]], rough: 1.2 },
  { outline: [[904, 886], [1100, 896], [1310, 903], [1316, 916], [1100, 910], [910, 902]], from: [910, 890], to: [1300, 908], colours: [[198, 222, 238], [180, 210, 234]] },
  { outline: [[1160, 914], [1294, 926], [1410, 1034], [1122, 1034]], from: [1200, 915], to: [1270, 1030], colours: [[154, 192, 222], [124, 168, 208]], rough: 1.3 },
  // Snow blown against their feet.
  { outline: [[560, 1100], [640, 1016], [720, 990], [800, 984], [880, 1004], [960, 1022], [1060, 1012], [1180, 1026], [1290, 1016], [1400, 1006], [1500, 1014], [1600, 1004], [1700, 998], [1820, 1010], [1930, 1006], [1930, 1100]], stuff: "boulder", ragged: 3.5, shift: 640, from: [0, 990], to: [0, 1090], colours: [[206, 229, 243], [196, 224, 240]] },
];

// The cables: where each goes, how thick it is, its colour, and whether it lies
// behind the prows.
const ORANGE = [190, 154, 116];
const CABLES = [
  { points: [[1522, 448], [1490, 502], [1420, 556], [1380, 590], [1332, 652]], width: 5.5, colour: [92, 112, 146], isBehind: true },
  { points: [[1282, 615], [1390, 614], [1470, 606], [1546, 598]], width: 3.5, colour: [134, 150, 172], isBehind: true },
  { points: [[1000, 482], [1052, 512], [1082, 550], [1058, 578], [1004, 562], [964, 530]], width: 5.5, colour: [128, 116, 122], isBehind: true },
  { points: [[1008, 488], [1042, 520], [1036, 580], [1016, 620]], width: 6.5, colour: [52, 66, 110], isBehind: true },
  { points: [[996, 478], [1062, 506], [1080, 548], [1070, 566]], width: 5.5, colour: [54, 70, 112], isBehind: true },
  { points: [[976, 452], [962, 520], [940, 594], [908, 654], [874, 650], [840, 632]], width: 6.5, colour: [104, 80, 116], isBehind: false },
  { points: [[882, 410], [920, 430], [960, 420], [994, 414]], width: 6, colour: ORANGE, isBehind: false },
  { points: [[890, 450], [916, 456], [930, 488], [912, 546], [884, 560], [856, 534], [836, 512], [800, 494], [778, 502]], width: 7.5, colour: ORANGE, isBehind: false },
  { points: [[1286, 628], [1252, 648], [1246, 690], [1270, 722], [1298, 739], [1318, 714], [1376, 699]], width: 5.5, colour: ORANGE, isBehind: false },
  { points: [[1190, 624], [1192, 660], [1204, 644], [1232, 678], [1256, 712]], width: 6.5, colour: [62, 78, 120], isBehind: false },
];

// The gold balls: where the middle of each is, and at what angle its groove lies.
const BALLS = [[177, 707, 2.7], [234, 709, 0.9], [300, 708, 2.2], [1424, 731, 2.9], [1490, 734, 0.8], [1557, 733, 0.4], [1625, 736, 2.4]];

// Paints the cables that lie behind the prows, or the ones that lie on them.
function paintCables(pen, isBehind) {
  for (const cable of CABLES) {
    if (cable.isBehind === isBehind) {
      paintCable(pen, IN_WRECK, cable.points, cable.width, cable.colour);
    }
  }
}

// The wreck, from the broken wheel and the posts behind it to the balls and cables.
function paintWreck(picture, random, tile, stones, scale) {
  const { pen } = picture;
  paintFaces(picture, scale, tile, stones, IN_WRECK, FAR_FACES.concat(postFaces(random)), 0.12);
  paintGlow(pen, 1060, 384, 190, 46, "138, 178, 224", 0.5);
  paintCables(pen, true);
  const sheet = openSheet(picture, scale);
  for (const face of WRECK_FACES) {
    paintFace(sheet, tile, stones, IN_WRECK, face);
  }
  for (const ball of BALLS) {
    const [place] = placesIn(IN_WRECK, [ball]);
    paintBall(sheet, tile, place[0], place[1], 20 * IN_WRECK[2], ball[2]);
  }
  closeSheet(sheet, 0.09);
  paintCables(pen, false);
}

// Everything that was built on the far side, with the mist it stands in.
export function paintRuins(random, tile, stones, scale) {
  const picture = openPicture(560, 190, 1290, 476, scale);
  const { pen } = picture;
  paintGlow(pen, 760, 410, 200, 70, "124, 172, 218", 0.5);
  paintFaces(picture, scale, tile, stones, IN_TOWER, TOWER_FACES, 0.1);
  paintGlow(pen, 700, 452, 190, 58, "118, 166, 214", 0.6);
  paintFaces(picture, scale, tile, stones, [0, 0, 1], footRocks(random), 0.1);
  paintGlow(pen, 1040, 420, 230, 60, "128, 170, 218", 0.5);
  paintWreck(picture, random, tile, stones, scale);
  // Pale ice along the far edge of the water.
  paintGlow(pen, 660, 456, 170, 7, "190, 216, 238", 0.7);
  // Rose light and mist between the blocks.
  paintGlow(pen, 930, 422, 80, 26, "186, 146, 204", 0.24);
  paintGlow(pen, 1050, 428, 66, 22, "192, 146, 202", 0.28);
  paintGlow(pen, 1164, 414, 60, 28, "184, 140, 204", 0.24);
  paintGlow(pen, 1000, 450, 330, 14, "176, 210, 236", 0.55);
  return finishPicture(picture, 40, VEIL_COLOUR);
}

/* ------------------------------------------------------------------ */
/* The beam                                                             */
/* ------------------------------------------------------------------ */

// The long square beam out over the water: dark gold along the side you see, half
// marble and half gold at its end, with worn corners and a lit sliver underneath.
const BEAM_FACES = [
  { outline: [[125, 276], [243, 283], [1000, 351], [1540, 396], [1400, 398], [990, 361], [240, 292], [60, 278]], from: [200, 280], to: [1400, 390], colours: [[52, 80, 122], [44, 74, 120]], ragged: 0.6 },
  { outline: [[58, 135], [139, 138], [126, 277], [45, 275]], from: [95, 140], to: [85, 275], colours: [[118, 172, 210], [34, 68, 134]], rough: 1.6 },
  { outline: [[138, 138], [258, 143], [244, 285], [125, 278]], stuff: "bronze", worn: [142, 132, 72], from: [195, 140], to: [185, 280], colours: [[72, 70, 54], [30, 36, 42]] },
  { outline: [[257, 143], [760, 215], [1180, 275], [1440, 318], [1660, 352], [1600, 388], [1530, 398], [1000, 352], [243, 285]], stuff: "bronze", worn: [128, 124, 76], from: [700, 190], to: [676, 330], colours: [[44, 48, 50], [24, 32, 48]], run: -6.9 },
  // The gold lip along its foot.
  { outline: [[246, 270], [1000, 338], [1540, 385], [1530, 398], [1000, 352], [243, 285]], stuff: "bronze", worn: [146, 146, 86], from: [260, 275], to: [1500, 390], colours: [[74, 80, 60], [64, 84, 88]], run: -6.9 },
];

// The snowy bank and the broken blocks that the beam's root is sunk in.
const ROOT_FACES = [
  { outline: [[1160, 512], [1230, 478], [1300, 456], [1350, 428], [1420, 402], [1530, 390], [1700, 402], [1900, 446], [2010, 500], [1960, 540], [1800, 536], [1700, 566], [1560, 548], [1400, 566], [1280, 540]], stuff: "boulder", ragged: 3, shift: 90, from: [0, 400], to: [0, 540], colours: [[214, 233, 244], [176, 210, 234]] },
  // The beam's shadow on it.
  { outline: [[1340, 470], [1376, 424], [1410, 392], [1536, 392], [1530, 440], [1492, 490], [1410, 500]], from: [1470, 400], to: [1400, 510], colours: [[34, 66, 134], [78, 124, 182]], strength: 0.82, soft: 2.6, ragged: 3 },
  { outline: [[1482, 548], [1500, 486], [1530, 446], [1536, 404], [1584, 382], [1626, 352], [1700, 356], [1730, 380], [1812, 392], [1850, 430], [1906, 446], [1940, 500], [1990, 540], [1840, 556], [1760, 530], [1640, 560]], stuff: "boulder", ragged: 3, shift: 700, from: [0, 356], to: [0, 540], colours: [[216, 234, 245], [150, 192, 226]] },
  { outline: [[1270, 540], [1300, 512], [1316, 482], [1372, 490], [1400, 474], [1430, 508], [1452, 546], [1360, 556]], stuff: "boulder", ragged: 2.4, shift: 330, from: [0, 480], to: [0, 540], colours: [[170, 206, 232], [130, 176, 216]] },
];

// The low stepped disc at the water's edge past the beam, with a great gold ball on
// it. It is a picture of its own, as far out as the lake takes most things it mirrors
// to be, so that it meets its own reflection from wherever you stand.
export function paintDisc(tile, scale) {
  const picture = openPicture(700, 430, 850, 474, scale);
  const { pen } = picture;
  const across = 774;
  const down = 466.5;
  paintGlow(pen, across, down + 1.5, 54, 5, "206, 230, 244", 0.8);
  // Each step is a ring a little narrower and higher than the last.
  for (let step = 0; step < 5; step += 1) {
    const wide = 33 - step * 2.4;
    const high = down + 1.6 - step * 1.3;
    for (const layer of [[0.75, "#1f3152"], [0, "#5f7078"], [-0.4, "#8d948a"]]) {
      pen.fillStyle = layer[1];
      pen.beginPath();
      pen.ellipse(across, high + layer[0], wide, wide * 0.085, 0, 0, Math.PI * 2);
      pen.fill();
    }
  }
  fillShape(pen, [[across - 22, down - 4.1], [across + 20, down - 4.3], [across + 13, down - 2.9], [across - 15, down - 2.7]], "rgba(28, 44, 74, 0.6)");
  const sheet = openSheet(picture, scale);
  paintBall(sheet, tile, across - 1, down - 10.4, 10.8, 0.1);
  closeSheet(sheet, 0.08);
  return finishPicture(picture, 0, VEIL_COLOUR);
}

// The beam, and the bank its root is sunk in.
export function paintBeam(random, tile, stones, scale) {
  const picture = openPicture(620, 380, 1050, 486, scale);
  const { pen } = picture;
  paintFaces(picture, scale, tile, stones, IN_BEAM, ROOT_FACES.slice(0, 2), 0);
  paintFaces(picture, scale, tile, stones, IN_BEAM, BEAM_FACES, 0);
  paintFaces(picture, scale, tile, stones, IN_BEAM, ROOT_FACES.slice(2), 0);
  for (let stone = 0; stone < 16; stone += 1) {
    const [place] = placesIn(IN_BEAM, [[1210 + random() * 720, 520 + random() * 34]]);
    paintPebble(pen, random, place[0], place[1], 0.7 + random() * random() * 2.6);
  }
  return finishPicture(picture, 0, "70, 100, 140");
}

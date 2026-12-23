// Fishing: the solid garden walls at the Landing (see ponds/the-landing.js): the concrete
// wall with its carpet of blue tiles, the low platform the statue stands on, the wall of red,
// white and navy tiles behind it with a small spill of water, and the round planter with its
// big star tiles. Colours are written as they should look on the screen (see
// scene-paintings.js).

import { drawLine, fillShape, makeShownMaterial, textureFrom } from "../scene-paintings.js";
import { countFor } from "../scene-parts.js";
import { joinGeometries } from "../scene-plants.js";
import { noiseAt, stepBetween } from "../scene-rock-paint.js";
import { WATER_LEVEL, smoothStep } from "../scene-terrain.js";
import { IVY, addIvy, addSquareTile, addStarTile, blend, concreteLight, inkOf, mossColour, mossShare, wearDown } from "./the-landing-brush.js";
import { addPicturedReflection, linearOf, pushLeaf, shapeOf, sheetGeometry } from "./the-landing-shapes.js";
import { STATUE } from "./the-landing-statue.js";

/* ------------------------------------------------------------------ */
/* Numbers                                                              */
/* ------------------------------------------------------------------ */

// The platform: how high it is, its front edge, its left end and its round right end.
const PLATFORM = { top: 0.55, frontZ: -12.9, left: -1.75, roundX: 0.5, roundZ: -14.15, radius: 1.25 };
// Where the tiled wall stands behind it, from where to where, and how high it is. It goes on
// behind the carpet, so that nothing shows between them from any place.
const TILED = { z: -15.35, left: -2.8, right: 1.3, top: 1.86 };
// How thick the carved band along the tops of the walls is.
const BAND = 0.17;
// The plan of the high wall on the left, from the carpet away: [x, z, top] each.
const HIGH_WALL = [[-2.78, -12.92, 2.02], [-3.6, -13.0, 2.0], [-4.6, -13.4, 1.95], [-5.6, -14.1, 1.86], [-6.6, -15.0, 1.74], [-7.6, -16.0, 1.6], [-8.4, -16.9, 1.5]];
// The carpet's line from the top of the wall down on to the platform: [z, y] each.
const CARPET_LINE = [[-15.3, 2.05], [-14.9, 2.07], [-14.55, 2.0], [-14.33, 1.78], [-14.2, 1.45], [-14.08, 1.12], [-13.86, 0.84], [-13.5, 0.68], [-13.1, 0.62], [-12.88, 0.56], [-12.84, 0.44]];
const CARPET = { left: -2.78, right: -1.74 };

// The round planter: its middle, its radius, and its foot and top.
export const DRUM = { x: 7.0, z: -13.4, radius: 2.0, foot: -0.12, top: 2.28, step: 3.35 };
// How far round it (radians) its picture goes, about the way to the player.
const DRUM_SPAN = 3.9;

/* ------------------------------------------------------------------ */
/* Pictures                                                             */
/* ------------------------------------------------------------------ */

// Lays the shadow of a tangle of plants over a canvas: a few of them of all sizes, with broad
// pointed leaves, that lean to the right and lie over one another as one soft shade. The
// tallest is `tall` points high, and they stand round (across, down). `left`, `top`, `right` and
// `bottom` of `room` are how far it may go.
function addPlantShadow(pen, random, across, down, tall, room) {
  const size = Math.ceil(tall * 2.6);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const inner = canvas.getContext("2d");
  const ink = "rgb(24, 32, 46)";
  inner.lineCap = "round";
  const plants = 3 + Math.floor(random() * 3);
  for (let plant = 0; plant < plants; plant += 1) {
    const high = tall * (0.45 + 0.55 * random());
    const root = [size * 0.3 + (random() - 0.5) * tall * 0.9, size * 0.86];
    const lean = 0.1 + random() * 0.42;
    drawLine(inner, [root, [root[0] + high * lean * 0.4, root[1] - high * 0.5], [root[0] + high * lean, root[1] - high]], high * 0.045, ink);
    const leaves = 8 + Math.floor(random() * 7);
    for (let leaf = 0; leaf < leaves; leaf += 1) {
      const share = 0.3 + (leaf / leaves) * 0.7;
      const from = [root[0] + high * lean * share, root[1] - high * share];
      let side = 1;
      if (random() < 0.5) {
        side = -1;
      }
      const long = high * (0.42 - 0.14 * share) * (0.6 + random() * 0.6);
      const turn = -Math.PI / 2 + side * (0.4 + random() * 1.2);
      const tip = [from[0] + Math.cos(turn) * long, from[1] + Math.sin(turn) * long + long * 0.24];
      const middle = [from[0] + Math.cos(turn) * long * 0.45, from[1] + Math.sin(turn) * long * 0.5];
      const half = long * (0.14 + random() * 0.05);
      fillShape(inner, [from, [middle[0] - Math.sin(turn) * half, middle[1] + Math.cos(turn) * half], tip, [middle[0] + Math.sin(turn) * half, middle[1] - Math.cos(turn) * half]], ink);
    }
  }
  pen.save();
  pen.beginPath();
  pen.rect(room.left, room.top, room.right - room.left, room.bottom - room.top);
  pen.clip();
  // Laid down many times, a little aside each time: soft, and softer toward its top.
  const times = 14;
  pen.globalAlpha = 1 - Math.pow(1 - 0.46, 1 / times);
  for (let time = 0; time < times; time += 1) {
    const turn = (time / times) * Math.PI * 6;
    const away = tall * 0.03 * Math.sqrt(time / times);
    const stretch = 1 + Math.sin(turn) * 0.035;
    pen.drawImage(canvas, across - size * 0.3 + Math.cos(turn) * away * 0.6, down - size * 0.86 * stretch, size * (1 + Math.cos(turn) * 0.03), size * stretch);
  }
  pen.restore();
}

// The concrete of the walls, one row over another on one sheet: the high wall on the upper
// half, the platform and the wall behind it on the lower one. Both are 8.4 m long and 2.8 m
// high, and dark and mossy toward the water.
function paintConcrete(random, tile, width) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = Math.round((width * 2) / 3);
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  const image = pen.createImageData(canvas.width, canvas.height);
  const share = 1000 / width;
  const half = canvas.height / 2;
  for (let row = 0; row < canvas.height; row += 1) {
    const under = (row % half) / half;
    for (let column = 0; column < canvas.width; column += 1) {
      const across = column * share;
      const down = row * share;
      let level = 0.93 * concreteLight(tile, across, down);
      // Marks of the boards it was cast in, and seams between slabs.
      const board = Math.abs(((across / 38) % 1) - 0.5);
      level *= 1 - 0.07 * smoothStep(0.46, 0.5, board);
      const slab = Math.abs(((across / 210) % 1) - 0.5) * 210;
      level *= 1 - 0.4 * smoothStep(103.6, 105, slab);
      // The water has left a dark band with a green edge.
      const wet = smoothStep(0.8, 0.94, under + (noiseAt(tile, across * 0.9, 10) - 0.5) * 0.08);
      let colour = blend([28, 34, 40], [178, 176, 172], Math.min(1, level * (1 - 0.5 * wet)));
      colour = blend(colour, mossColour(tile, across, down, 0.6), 0.85 * mossShare(tile, across, down, 0.06 + 0.4 * smoothStep(0.7, 0.92, under)));
      const spot = (row * canvas.width + column) * 4;
      image.data[spot] = colour[0];
      image.data[spot + 1] = colour[1];
      image.data[spot + 2] = colour[2];
      image.data[spot + 3] = 255;
    }
  }
  pen.putImageData(image, 0, 0);
  // Plants at the water throw their shadows on it.
  const metre = width / 8.4;
  const upper = { left: 0, top: 0, right: width, bottom: half };
  for (const [across, foot, tall] of [[4.5, 2.6, 1.1], [5.7, 2.75, 1.7], [6.2, 2.78, 2.3], [6.7, 2.7, 1.5]]) {
    addPlantShadow(pen, random, across * metre, foot * metre, tall * metre, upper);
  }
  // Under the platform's edge, where the plants at its foot stand.
  const lower = { left: 0, top: half, right: width, bottom: canvas.height };
  for (const [across, foot, tall] of [[0.5, 2.75, 1.1], [1.8, 2.8, 1.5], [2.7, 2.75, 1.1], [3.6, 2.8, 1.4], [6.4, 2.6, 1.0]]) {
    addPlantShadow(pen, random, across * metre, half + foot * metre, tall * metre, lower);
  }
  return canvas;
}

// The wall of small square tiles: diamonds of red, white and navy, one inside another, with a
// red ring in the middle of each. A few are missing or cracked.
function paintDiamonds(random, tile, width) {
  const columns = 68;
  const rows = 22;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = Math.round((width * rows) / columns);
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  const size = width / columns;
  pen.fillStyle = "rgb(52, 48, 50)";
  pen.fillRect(0, 0, canvas.width, canvas.height);
  const red = [166, 54, 50];
  const white = [214, 206, 188];
  const navy = [44, 42, 70];
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const aside = Math.abs(((column + 12) % 16) - 8);
      const under = Math.abs(row - 10.5);
      const ring = Math.floor(aside + under);
      let colour = [white, red, red, white, navy, white, navy, navy, white, navy, white, navy, navy, white, red, white, white, navy, white][Math.min(18, ring)];
      if (ring === 0) {
        colour = navy;
      }
      // Set by hand: some are of another colour, some are gone.
      const chance = random();
      if (chance < 0.03) {
        colour = white;
      }
      if (chance > 0.985) {
        continue;
      }
      const light = 0.78 + random() * 0.34;
      pen.fillStyle = inkOf([Math.min(255, colour[0] * light), Math.min(255, colour[1] * light), Math.min(255, colour[2] * light)], 1);
      const left = column * size + size * (0.06 + random() * 0.05);
      const top = row * size + size * (0.06 + random() * 0.05);
      pen.fillRect(left, top, size * 0.86, size * 0.86);
      pen.fillStyle = "rgba(255, 255, 250, 0.16)";
      pen.fillRect(left, top, size * 0.86, size * 0.14);
      pen.fillStyle = "rgba(10, 12, 24, 0.3)";
      pen.fillRect(left, top + size * 0.74, size * 0.86, size * 0.12);
    }
  }
  wearDown(canvas, tile, 0.7);
  return canvas;
}

// The carved band of pale stone: a row of small stars and leaves between two rails. It tiles
// from left to right.
function paintBand(random, tile, width) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = Math.round(width / 8);
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  const high = canvas.height;
  pen.fillStyle = "rgb(120, 104, 82)";
  pen.fillRect(0, 0, width, high);
  for (const [top, tall, colour] of [[0, 0.13, "rgb(206, 194, 166)"], [0.13, 0.05, "rgb(66, 56, 46)"], [0.82, 0.05, "rgb(66, 56, 46)"], [0.87, 0.13, "rgb(176, 162, 134)"]]) {
    pen.fillStyle = colour;
    pen.fillRect(0, top * high, width, tall * high);
  }
  const count = 12;
  const step = width / count;
  pen.lineCap = "round";
  for (let star = 0; star < count; star += 1) {
    const across = (star + 0.5) * step;
    for (const [shift, colour] of [[high * 0.025, "rgb(58, 48, 40)"], [0, "rgb(200, 186, 156)"]]) {
      for (let arm = 0; arm < 4; arm += 1) {
        const turn = (arm / 4) * Math.PI;
        const reach = high * 0.26;
        drawLine(pen, [[across - Math.cos(turn) * reach + shift, high * 0.5 - Math.sin(turn) * reach + shift], [across + Math.cos(turn) * reach + shift, high * 0.5 + Math.sin(turn) * reach + shift]], high * 0.075, colour);
      }
      pen.strokeStyle = colour;
      pen.lineWidth = high * 0.05;
      pen.beginPath();
      pen.arc(across + shift, high * 0.5 + shift, high * 0.29, 0, Math.PI * 2);
      pen.stroke();
      drawLine(pen, [[across + step * 0.5 + shift, high * 0.24 + shift], [across + step * 0.42 + shift, high * 0.5 + shift], [across + step * 0.5 + shift, high * 0.76 + shift], [across + step * 0.58 + shift, high * 0.5 + shift], [across + step * 0.5 + shift, high * 0.24 + shift]], high * 0.05, colour);
    }
  }
  wearDown(canvas, tile, 0.6);
  return canvas;
}

// The carpet of tiles that hangs over the wall: a row of big blue stars, one over
// another, between borders of carved stone.
function paintCarpet(random, tile, width) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = width * 3;
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  pen.fillStyle = "rgb(96, 142, 168)";
  pen.fillRect(0, 0, width, canvas.height);
  // Small diamonds fill the corners between the stars.
  for (let row = 0; row < 7; row += 1) {
    for (const across of [0.2, 0.8]) {
      addSquareTile(pen, across * width, (row * 0.72 - 0.16) * width, width * 0.17);
    }
  }
  for (let star = 0; star < 5; star += 1) {
    addStarTile(pen, random, width * 0.5, (star * 0.72 + 0.2) * width, width * 0.345);
  }
  // The borders: rows of pale squares and stars cut into the stone.
  for (const side of [0, 0.86]) {
    pen.fillStyle = "rgb(150, 136, 108)";
    pen.fillRect(side * width, 0, width * 0.14, canvas.height);
    for (let row = 0; row < 48; row += 1) {
      const down = ((row + 0.5) / 48) * canvas.height;
      const middle = (side + 0.07) * width;
      const size = width * 0.036;
      for (const [shift, colour] of [[width * 0.007, "rgb(70, 60, 48)"], [0, "rgb(208, 196, 166)"]]) {
        drawLine(pen, [[middle - size + shift, down + shift], [middle + shift, down - size + shift], [middle + size + shift, down + shift], [middle + shift, down + size + shift], [middle - size + shift, down + shift]], width * 0.013, colour);
        drawLine(pen, [[middle - size * 0.4 + shift, down + shift], [middle + size * 0.4 + shift, down + shift]], width * 0.013, colour);
      }
    }
    pen.fillStyle = "rgb(206, 194, 166)";
    pen.fillRect(side * width, 0, width * 0.018, canvas.height);
    pen.fillRect((side + 0.122) * width, 0, width * 0.018, canvas.height);
  }
  wearDown(canvas, tile, 0.62);
  return canvas;
}

// A row of small red, white and navy tiles, uneven as if set by hand. `isUpright` runs it
// down the canvas.
function addTileRow(pen, random, from, long, thick, isUpright) {
  let place = 0;
  while (place < long) {
    const size = thick * (1.1 + random() * 0.9);
    const colour = [[160, 58, 50], [214, 208, 192], [206, 198, 180], [54, 58, 98], [118, 44, 42], [214, 208, 192]][Math.floor(random() * 6)];
    const light = 0.8 + random() * 0.3;
    pen.fillStyle = inkOf([Math.min(255, colour[0] * light), Math.min(255, colour[1] * light), Math.min(255, colour[2] * light)], 1);
    if (isUpright) {
      pen.fillRect(from[0], from[1] + place, thick, Math.min(size, long - place) - 1.5);
    } else {
      pen.fillRect(from[0] + place, from[1], Math.min(size, long - place) - 1.5, thick);
    }
    place += size;
  }
}

// The planter's side, unrolled: panels of dark blue boards under ivy, each with two big stars
// and two square tiles, and narrow columns of small stars between them. The middle of the
// canvas is the panel that faces the player.
function paintDrum(random, tile, width) {
  const tall = DRUM.top - DRUM.foot;
  const long = DRUM.radius * DRUM_SPAN;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = Math.round((width * tall) / long);
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  const metre = width / long;
  const high = canvas.height;
  // Boards, blue paint nearly gone, darker toward the top where the rim shades them.
  const image = pen.createImageData(width, high);
  const share = 1000 / width;
  for (let row = 0; row < high; row += 1) {
    for (let column = 0; column < width; column += 1) {
      const across = column * share;
      const down = row * share;
      const board = noiseAt(tile, Math.floor(across / 17) * 41, 20);
      const grain = noiseAt(tile, across * 3.2, down * 0.3 + board * 90);
      const seam = smoothStep(0.06, 0, Math.min((across / 17) % 1, 1 - ((across / 17) % 1)));
      const level = 0.1 + 0.5 * grain + 0.3 * board - 0.3 * seam;
      const colour = blend([12, 24, 38], [66, 106, 138], Math.min(1, Math.max(0, level * (0.5 + 0.6 * smoothStep(0.1, 0.5, row / high)))));
      const spot = (row * width + column) * 4;
      image.data[spot] = colour[0];
      image.data[spot + 1] = colour[1];
      image.data[spot + 2] = colour[2];
      image.data[spot + 3] = 255;
    }
  }
  pen.putImageData(image, 0, 0);
  const panel = 2.55 * metre;
  const column = 0.52 * metre;
  for (const place of [-1, 0, 1]) {
    const middle = width * 0.5 + place * (panel + column);
    // Ivy climbs the boards at both sides of the tiles.
    for (const [from, to, top, longest] of [[-0.5, -0.14, 0.06, 0.62], [0.1, 0.5, 0.05, 0.46], [-0.42, -0.2, 0.55, 0.4], [0.22, 0.5, 0.5, 0.46]]) {
      addIvy(pen, random, tile, { left: middle + from * panel, right: middle + to * panel, topAt() {
        return top * high;
      }, longest: longest * high, tones: IVY.slice(0, 5), size: 0.075 * metre, thin: 0.2 });
    }
    const reach = high * 0.205;
    // Their shadow on the boards, then the tiles.
    pen.fillStyle = "rgba(6, 10, 18, 0.6)";
    for (const [aside, under] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
      pen.beginPath();
      pen.arc(middle + aside * reach * 1.02 + reach * 0.14, high * 0.5 + under * reach * 1.02 + reach * 0.16, reach * 0.98, 0, Math.PI * 2);
      pen.fill();
    }
    addSquareTile(pen, middle - reach * 1.06, high * 0.5, reach * 1.04);
    addSquareTile(pen, middle + reach * 1.06, high * 0.5, reach * 1.04);
    addStarTile(pen, random, middle, high * 0.5 - reach * 1.01, reach);
    addStarTile(pen, random, middle, high * 0.5 + reach * 1.01, reach);
    // The narrow column to the left of the panel.
    const side = middle - panel * 0.5 - column * 0.5;
    pen.fillStyle = "rgb(86, 124, 148)";
    pen.fillRect(side - column * 0.5, 0, column, high);
    for (let star = 0; star < 5; star += 1) {
      const down = ((star + 0.5) / 5) * high;
      addSquareTile(pen, side - column * 0.5, down + high * 0.1, column * 0.3);
      addSquareTile(pen, side + column * 0.5, down + high * 0.1, column * 0.3);
      addStarTile(pen, random, side, down, high * 0.095);
    }
    for (const edge of [-0.5, 0.5]) {
      pen.fillStyle = "rgb(60, 52, 48)";
      pen.fillRect(side + edge * column - metre * 0.05, 0, metre * 0.1, high);
      addTileRow(pen, random, [side + edge * column - metre * 0.035, 0], high, metre * 0.07, true);
    }
  }
  for (const down of [0.035, 0.93]) {
    pen.fillStyle = "rgb(50, 44, 44)";
    pen.fillRect(0, (down - 0.008) * high, width, high * 0.048);
    addTileRow(pen, random, [0, down * high], width, high * 0.032, false);
  }
  wearDown(canvas, tile, 0.62);
  // The rim throws its shadow over the top of it.
  const shade = pen.createLinearGradient(0, 0, 0, high * 0.2);
  shade.addColorStop(0, "rgba(8, 14, 24, 0.66)");
  shade.addColorStop(1, "rgba(8, 14, 24, 0)");
  pen.fillStyle = shade;
  pen.fillRect(0, 0, width, high * 0.2);
  return canvas;
}

/* ------------------------------------------------------------------ */
/* Shapes                                                               */
/* ------------------------------------------------------------------ */

// An upright wall along `plan` ([x, z, top] each, from right to left or left to right), down
// to under the water. Its picture runs `start` metres along the sheet (see paintConcrete())
// and lies on its upper (`half` 0) or lower (1) part. lightAt(share) is how lit it is there.
function wallGeometry(THREE, plan, start, half, lightAt) {
  const lengths = [0];
  for (let index = 1; index < plan.length; index += 1) {
    lengths.push(lengths[index - 1] + Math.hypot(plan[index][0] - plan[index - 1][0], plan[index][1] - plan[index - 1][1]));
  }
  const whole = lengths[lengths.length - 1];
  const lineOf = (part) => {
    return plan.map((point, index) => {
      return [lengths[index] / whole, point[part]];
    });
  };
  const lines = [lineOf(0), lineOf(1), lineOf(2)];
  const foot = WATER_LEVEL - 0.4;
  return sheetGeometry(THREE, Math.max(4, plan.length * 2), 4, (along, over) => {
    const top = stepBetween(lines[2], along);
    return [stepBetween(lines[0], along), foot + (top - foot) * over, stepBetween(lines[1], along)];
  }, (along, over) => {
    const top = stepBetween(lines[2], along);
    return [(start + along * whole) / 8.4, 1 - half * 0.5 - 0.5 * (1 - (foot + (top - foot) * over - foot) / 2.8) * 0.98 - 0.005];
  }, (along) => {
    const light = lightAt(along);
    return [light, light, light];
  });
}

// The round plan of the platform's edge, from its left end round to the back of its right.
function platformEdge(out) {
  const edge = [[PLATFORM.left - 1.03, PLATFORM.frontZ + out], [PLATFORM.left, PLATFORM.frontZ + out], [-0.6, PLATFORM.frontZ + out], [PLATFORM.roundX, PLATFORM.frontZ + out]];
  for (let step = 1; step <= 14; step += 1) {
    const turn = (step / 14) * 2.2;
    edge.push([PLATFORM.roundX + Math.sin(turn) * (PLATFORM.radius + out), PLATFORM.roundZ + Math.cos(turn) * (PLATFORM.radius + out)]);
  }
  return edge;
}

// The light on an upright face that looks toward [x, z]: the sun is to the left behind.
function faceLight(x, z) {
  const long = Math.max(0.001, Math.hypot(x, z));
  return 0.5 + 0.56 * Math.max(0, (x * -0.62 + z * 0.78) / long);
}

// A carved band along `plan` ([x, z] each), `thick` metres high, with its foot at
// lowAt(along). lightAt(along) is how lit it is there. Its picture repeats every 1.4 m.
function bandGeometry(THREE, plan, lowAt, thick, lightAt) {
  const lengths = [0];
  for (let index = 1; index < plan.length; index += 1) {
    lengths.push(lengths[index - 1] + Math.hypot(plan[index][0] - plan[index - 1][0], plan[index][1] - plan[index - 1][1]));
  }
  const whole = lengths[lengths.length - 1];
  const across = plan.map((point, index) => {
    return [lengths[index] / whole, point[0]];
  });
  const out = plan.map((point, index) => {
    return [lengths[index] / whole, point[1]];
  });
  return sheetGeometry(THREE, plan.length * 4, 1, (along, over) => {
    return [stepBetween(across, along), lowAt(along) + thick * over, stepBetween(out, along)];
  }, (along, over) => {
    return [(along * whole) / 1.4, over];
  }, (along) => {
    const light = lightAt(along);
    return [light, light * 0.99, light * 0.96];
  });
}

// A flat top of pale stone between two lines of the same number of places ([x, z] each).
function topGeometry(THREE, front, back, high, light) {
  return sheetGeometry(THREE, front.length - 1, 1, (along, over) => {
    const index = Math.round(along * (front.length - 1));
    const from = front[index];
    const to = back[index];
    return [from[0] + (to[0] - from[0]) * over, high, from[1] + (to[1] - from[1]) * over];
  }, (along, over) => {
    return [0.1 + along * 0.5, 0.86 + over * 0.08];
  }, () => {
    return light;
  });
}

// All that is plain concrete, as one shape.
function concreteGeometry(THREE, tile, quality) {
  const edge = platformEdge(0);
  const plan = edge.map((point) => {
    return [point[0], point[1], PLATFORM.top - 0.04];
  });
  const pieces = [
    // The high wall goes on to its left as the picture goes to the right, so it is laid the
    // other way round.
    wallGeometry(THREE, HIGH_WALL.slice().reverse(), 0.4, 0, (along) => {
      return 0.94 - 0.1 * along;
    }),
    wallGeometry(THREE, plan, 0, 1, (along) => {
      const turn = Math.max(0, (along - 0.5) / 0.5) * 2.2;
      return faceLight(Math.sin(turn), Math.cos(turn));
    }),
    // The plain wall to the right of the tiles, up to the pillar's foot.
    wallGeometry(THREE, [[TILED.right, TILED.z, 2.0], [1.7, TILED.z, 2.0], [2.06, TILED.z, 2.0]], 5.4, 1, () => {
      return 0.98;
    }),
  ];
  // The wall's end under the carpet, in shade.
  const profile = CARPET_LINE.slice(1).map((point) => {
    return [CARPET.left + 0.01, point[1] - 0.05, point[0]];
  });
  pieces.push(sheetGeometry(THREE, profile.length - 1, 1, (along, over) => {
    const point = profile[Math.round(along * (profile.length - 1))];
    return [point[0], point[1] + (1.98 - point[1]) * over, point[2]];
  }, (along, over) => {
    return [0.62 + along * 0.2, 0.7 + over * 0.2];
  }, () => {
    return [0.42, 0.45, 0.5];
  }));
  // The top of the platform, wet and a little green, and the round stone under her feet.
  const back = edge.map((point, index) => {
    if (index < 4) {
      return [point[0], TILED.z];
    }
    return [PLATFORM.roundX, TILED.z];
  });
  pieces.push(topGeometry(THREE, edge, back, PLATFORM.top, [0.94, 0.97, 0.92]));
  const sides = countFor(quality, 40, 28, 18);
  const disc = new THREE.CylinderGeometry(0.62, 0.68, STATUE.foot - PLATFORM.top, sides, 2);
  disc.translate(STATUE.x, (STATUE.foot + PLATFORM.top) / 2, STATUE.z);
  const position = disc.getAttribute("position");
  const normal = disc.getAttribute("normal");
  const colours = new Float32Array(position.count * 3);
  const places = new Float32Array(position.count * 2);
  for (let index = 0; index < position.count; index += 1) {
    let light = faceLight(normal.getX(index), normal.getZ(index));
    if (normal.getY(index) > 0.6) {
      light = 1.04;
    }
    colours.fill(light * (0.94 + 0.2 * (noiseAt(tile, index * 9, 4) - 0.5)), index * 3, index * 3 + 3);
    places[index * 2] = 0.2 + position.getX(index) * 0.1;
    places[index * 2 + 1] = 0.9 + position.getY(index) * 0.05;
  }
  disc.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  disc.setAttribute("uv", new THREE.BufferAttribute(places, 2));
  pieces.push(disc);
  return joinGeometries(THREE, pieces);
}

// The carved bands: on the high wall, round the platform and over the tiled wall.
function bandsGeometry(THREE) {
  const high = HIGH_WALL.slice().reverse();
  const tops = high.map((point, index) => {
    return [index / (high.length - 1), point[2]];
  });
  const lift = 0.02;
  const pieces = [
    bandGeometry(THREE, high.map((point) => {
      return [point[0], point[1] + lift];
    }), (along) => {
      return stepBetween(tops, along) - BAND * 0.3;
    }, BAND * 0.8, () => {
      return 1;
    }),
    bandGeometry(THREE, platformEdge(0.035), () => {
      return PLATFORM.top - 0.13;
    }, 0.16, (along) => {
      const turn = Math.max(0, (along - 0.5) / 0.5) * 2.2;
      return faceLight(Math.sin(turn), Math.cos(turn));
    }),
    bandGeometry(THREE, [[TILED.left, TILED.z + 0.05], [-0.6, TILED.z + 0.05], [0.4, TILED.z + 0.05], [TILED.right, TILED.z + 0.05], [2.06, TILED.z + 0.05]], () => {
      return TILED.top - 0.02;
    }, BAND * 1.2, () => {
      return 0.96;
    }),
  ];
  return joinGeometries(THREE, pieces);
}

// The carpet, laid over the wall and the platform in one long curve of so many `rows`.
function carpetGeometry(THREE, rows) {
  const lengths = [0];
  for (let index = 1; index < CARPET_LINE.length; index += 1) {
    lengths.push(lengths[index - 1] + Math.hypot(CARPET_LINE[index][0] - CARPET_LINE[index - 1][0], CARPET_LINE[index][1] - CARPET_LINE[index - 1][1]));
  }
  const whole = lengths[lengths.length - 1];
  const outs = CARPET_LINE.map((point, index) => {
    return [lengths[index] / whole, point[0]];
  });
  const highs = CARPET_LINE.map((point, index) => {
    return [lengths[index] / whole, point[1]];
  });
  const wide = CARPET.right - CARPET.left;
  return sheetGeometry(THREE, 4, rows, (along, over) => {
    // From its foot on the platform up to the top of the wall.
    return [CARPET.left + along * wide, stepBetween(highs, 1 - over), stepBetween(outs, 1 - over)];
  }, (along, over) => {
    return [along, (over * whole) / (wide * 3)];
  }, (along, over) => {
    // Lit where it faces up, darker in the bend.
    const light = 0.74 + 0.3 * smoothStep(0.2, 0, over) + 0.3 * smoothStep(0.62, 0.86, over) - 0.12 * smoothStep(0.2, 0.36, over) * smoothStep(0.55, 0.36, over) - 0.08 * along;
    return [light, light, light];
  });
}

// The planter's side as one round sheet, its picture in the middle toward the player.
function drumGeometry(THREE, sides) {
  const facing = Math.atan2(-DRUM.x, 0.2 - DRUM.z) + 0.14;
  return sheetGeometry(THREE, sides, 2, (along, over) => {
    const turn = facing + (along - 0.5) * DRUM_SPAN;
    return [DRUM.x + Math.sin(turn) * DRUM.radius, DRUM.foot + (DRUM.top - DRUM.foot) * over, DRUM.z + Math.cos(turn) * DRUM.radius];
  }, (along, over) => {
    return [along, over];
  }, (along) => {
    const turn = facing + (along - 0.5) * DRUM_SPAN;
    const light = faceLight(Math.sin(turn), Math.cos(turn)) * 1.02;
    return [light, light, light];
  });
}

// The planter's blue rims, and the shallow round step it stands on.
function drumStoneGeometry(THREE, sides) {
  const pieces = [];
  // One ring: [radius below, radius above, foot, top, colour].
  for (const [low, high, foot, top, colour] of [[2.1, 2.12, DRUM.top - 0.02, DRUM.top + 0.13, [70, 152, 178]], [2.05, 2.05, DRUM.foot - 0.1, DRUM.foot + 0.08, [58, 136, 162]], [DRUM.step + 0.05, DRUM.step, -0.4, -0.135, [112, 118, 108]], [2.72, 2.68, -0.14, -0.09, [138, 140, 126]]]) {
    const ring = new THREE.CylinderGeometry(high, low, top - foot, sides, 1);
    ring.translate(DRUM.x, (top + foot) / 2, DRUM.z);
    const normal = ring.getAttribute("normal");
    const position = ring.getAttribute("position");
    const colours = new Float32Array(normal.count * 3);
    const tone = linearOf(colour);
    for (let index = 0; index < normal.count; index += 1) {
      let light = faceLight(normal.getX(index), normal.getZ(index));
      if (normal.getY(index) > 0.6) {
        light = 1.16;
      }
      const wear = 0.88 + 0.24 * Math.abs(Math.sin(position.getX(index) * 7 + position.getZ(index) * 5));
      for (let part = 0; part < 3; part += 1) {
        colours[index * 3 + part] = tone[part] * light * wear;
      }
    }
    ring.setAttribute("color", new THREE.BufferAttribute(colours, 3));
    pieces.push(ring);
  }
  return joinGeometries(THREE, pieces);
}

// What grows in the planter: teal leaves over the rim, a round green bush, and pale lilac
// flowers on it.
function planterLeaves(THREE, random, count) {
  const shape = shapeOf();
  const teal = [[[12, 46, 54], [44, 116, 122]], [[20, 66, 74], [74, 156, 152]], [[10, 36, 48], [34, 92, 106]]];
  const green = [[[14, 26, 14], [46, 72, 32]], [[24, 42, 20], [76, 104, 46]], [[14, 28, 18], [48, 78, 38]], [[36, 58, 26], [112, 138, 66]]];
  for (let leaf = 0; leaf < count; leaf += 1) {
    const turn = random() * Math.PI * 2;
    if (leaf % 5 < 2) {
      const away = 1.5 + random() * 0.72;
      const pair = teal[Math.floor(random() * 3)];
      pushLeaf(shape, random, [DRUM.x + Math.sin(turn) * away, DRUM.top + 0.1 + random() * 0.26 - Math.max(0, away - 2) * 0.6, DRUM.z + Math.cos(turn) * away], 0.09 + random() * 0.09, [Math.sin(turn), 0.5, Math.cos(turn) * 0.8], pair[0], pair[1]);
      continue;
    }
    // The bush is a few round lumps.
    const lump = [[-0.4, 0.45, 0.5, 0.8], [0.5, 0.5, 0.35, 0.85], [0.1, 0.75, -0.2, 0.85], [-0.9, 0.2, 0.3, 0.55], [1.1, 0.22, 0.2, 0.55]][Math.floor(random() * 5)];
    const up = random();
    const flat = Math.sqrt(1 - up * up);
    const reach = lump[3] * (0.82 + random() * 0.24);
    const way = [Math.sin(turn) * flat, up, Math.cos(turn) * flat];
    let tone = 0;
    const lit = way[0] * -0.4 + way[1] * 0.6 + way[2] * 0.4 + random() * 0.5;
    if (lit > 0.95) {
      tone = 3;
    } else if (lit > 0.6) {
      tone = 1;
    } else if (lit < 0.3) {
      tone = 2;
    }
    pushLeaf(shape, random, [DRUM.x + lump[0] + way[0] * reach, DRUM.top + 0.08 + lump[1] + way[1] * reach, DRUM.z + lump[2] + way[2] * reach], 0.08 + random() * 0.07, way, green[tone][0], green[tone][1]);
    if (leaf % 13 === 3 && up > 0.05) {
      const out = reach + 0.05;
      for (let petal = 0; petal < 5; petal += 1) {
        const around = (petal / 5) * Math.PI * 2;
        const place = [DRUM.x + lump[0] + way[0] * out, DRUM.top + 0.1 + lump[1] + way[1] * out, DRUM.z + lump[2] + way[2] * out + 0.03];
        const from = [Math.cos(around) * 0.055, Math.sin(around) * 0.055];
        const to = [Math.cos(around + 1.25) * 0.055, Math.sin(around + 1.25) * 0.055];
        shape.positions.push(...place, place[0] + from[0], place[1] + from[1], place[2], place[0] + to[0], place[1] + to[1], place[2]);
        shape.colours.push(...linearOf([210, 150, 180]), ...linearOf([232, 212, 238]), ...linearOf([240, 226, 244]));
      }
    }
  }
  return shape.finish(THREE);
}

/* ------------------------------------------------------------------ */
/* The spill                                                            */
/* ------------------------------------------------------------------ */

// The small spill of water that runs over the tiled wall beside the statue. Returns its
// texture, which is moved to let it fall.
function addSpill(THREE, context, day) {
  const { group, settings, random } = context;
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const pen = canvas.getContext("2d");
  pen.lineCap = "round";
  for (let thread = 0; thread < 330; thread += 1) {
    const across = 10 + random() * 236;
    const from = random() * 256;
    const long = 20 + random() * 90;
    const edge = smoothStep(0, 60, across) * smoothStep(256, 196, across);
    const light = 150 + random() * 84;
    const lean = (random() - 0.5) * 6;
    const wide = 1 + random() * 4;
    const ink = "rgba(" + Math.round(light) + ", " + Math.round(light + 4) + ", " + Math.round(light + 5) + ", " + (edge * (0.12 + random() * 0.42)).toFixed(2) + ")";
    // Drawn again a sheet higher, so that it goes on over the edge.
    for (const shift of [0, -256]) {
      drawLine(pen, [[across, from + shift], [across + lean, from + long + shift]], wide, ink);
    }
  }
  pen.globalCompositeOperation = "destination-over";
  pen.fillStyle = "rgba(206, 216, 220, 0.08)";
  pen.fillRect(0, 0, 256, 256);
  const map = textureFrom(THREE, canvas, true, 2);
  const line = [[TILED.z - 0.1, 2.1], [TILED.z + 0.1, 2.12], [TILED.z + 0.24, 1.95], [TILED.z + 0.32, 1.5], [TILED.z + 0.38, 1.0], [TILED.z + 0.46, PLATFORM.top + 0.02]];
  const sheet = sheetGeometry(THREE, 4, line.length - 1, (along, over) => {
    const point = line[Math.round((1 - over) * (line.length - 1))];
    const spread = 0.27 + 0.12 * (1 - over);
    return [-0.52 + (along - 0.5) * 2 * spread, point[1], point[0]];
  }, (along, over) => {
    return [along, over * 0.9];
  }, () => {
    return [1, 1, 1];
  });
  const water = new THREE.Mesh(sheet, makeShownMaterial(THREE, settings, day, 0.05, { map, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  water.name = "spill";
  water.renderOrder = 1.9;
  group.add(water);
  return map;
}

/* ------------------------------------------------------------------ */
/* All of it                                                            */
/* ------------------------------------------------------------------ */

// Builds the walls, the platform and the planter, with their picture in the water. `time` is
// the mirror's. Returns the spill's texture, and the shapes that have only plain colours.
export function addGarden(THREE, context, day, tile, time) {
  const { group, settings, random, quality } = context;
  const sharp = countFor(quality, 8, 4, 2);
  const sides = countFor(quality, 72, 48, 30);
  const rows = [
    { name: "concrete", geometry: concreteGeometry(THREE, tile, quality), canvas: paintConcrete(random, tile, countFor(quality, 1400, 1000, 600)), isMirrored: true },
    { name: "carved bands", geometry: bandsGeometry(THREE), canvas: paintBand(random, tile, countFor(quality, 1024, 768, 512)), isTiling: true },
    { name: "carpet", geometry: carpetGeometry(THREE, countFor(quality, 40, 30, 20)), canvas: paintCarpet(random, tile, countFor(quality, 512, 384, 256)), isMirrored: true },
    { name: "planter", geometry: drumGeometry(THREE, sides), canvas: paintDrum(random, tile, countFor(quality, 2048, 1400, 900)), isMirrored: true },
    {
      name: "tiled wall", canvas: paintDiamonds(random, tile, countFor(quality, 1024, 768, 512)), isMirrored: true,
      geometry: sheetGeometry(THREE, 1, 1, (along, over) => {
        return [TILED.left + along * (TILED.right - TILED.left), PLATFORM.top + (TILED.top - PLATFORM.top) * over, TILED.z];
      }, (along, over) => {
        return [along, over];
      }, (along, over) => {
        const light = 0.86 + 0.16 * over;
        return [light, light, light];
      }),
    },
  ];
  for (const row of rows) {
    const map = textureFrom(THREE, row.canvas, row.isTiling === true, sharp);
    const thing = new THREE.Mesh(row.geometry, makeShownMaterial(THREE, settings, day, 0.05, { map, vertexColors: true, side: THREE.DoubleSide }));
    thing.name = row.name;
    group.add(thing);
    if (row.isMirrored === true) {
      addPicturedReflection(THREE, context, day, row.geometry, map, [0.52, 0.6, 0.58], time);
    }
  }
  const plain = [drumStoneGeometry(THREE, sides), planterLeaves(THREE, random, countFor(quality, 3000, 1800, 620))];
  return { spill: addSpill(THREE, context, day), plain };
}

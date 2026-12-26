// Explore: what the Trostland round The Outskirts' lake is painted with, and
// the materials that show it. Everything is drawn here by code.
//
//   the front sheet   sixteen pieces of house front, one storey high and one
//                     window wide each (CELL), painted in greys and stained
//                     stone, so that each house can tint them
//   metal             ribbed roof sheets, grey with rust running down
//   concrete          pale stained concrete, for the dam, ledges and slabs
//   roofing           flat roofs: tar and gravel under moss
//   cobbles           the paving of the squares and streets
//   brick             bare brick
//   road              asphalt, cracked into plates
//   plank             old boards, side by side
//   rock              broken stone, laid on by where a place is in the world

import { drawWrapped, paintSurface } from "./around-kit.js";

// The number of each surface in the material.
export const SURFACE = { front: 0, metal: 1, concrete: 2, roofing: 3, cobbles: 4, brick: 5, road: 6, plank: 7, rock: 8 };

// Where the pieces of front are on their sheet, four across and four down, and
// the part of each that lies back in the wall: [left, bottom, right, top], as
// shares of the piece. Null where nothing does.
const WINDOW = [0.29, 0.2, 0.71, 0.78];
export const CELL = {
  sash: { column: 0, row: 0, opening: WINDOW },
  curtain: { column: 1, row: 0, opening: WINDOW },
  broken: { column: 2, row: 0, opening: WINDOW },
  boarded: { column: 3, row: 0, opening: WINDOW },
  arched: { column: 0, row: 1, opening: [0.3, 0.24, 0.7, 0.72] },
  archedBroken: { column: 1, row: 1, opening: [0.3, 0.24, 0.7, 0.72] },
  flaked: { column: 2, row: 1, opening: WINDOW },
  bare: { column: 3, row: 1, opening: null },
  arcade: { column: 0, row: 2, opening: [0.13, 0, 0.87, 0.72] },
  ashlar: { column: 1, row: 2, opening: [0.3, 0.22, 0.7, 0.74] },
  shop: { column: 2, row: 2, opening: [0.1, 0.04, 0.9, 0.7] },
  shutter: { column: 3, row: 2, opening: [0.1, 0, 0.9, 0.7] },
  dormer: { column: 0, row: 3, opening: null },
  balcony: { column: 1, row: 3, opening: [0.03, 0.34, 0.97, 0.94] },
  office: { column: 2, row: 3, opening: null },
  brick: { column: 3, row: 3, opening: null },
};

// What pieces are made of. The colours of the walls were set beside the
// pictures: tan in the sun, soot in the shade. Rock has a share of `moss` on
// what looks up, 0 to 1, and needs no tile: it is laid on by its place.
export const LOOK = {
  metal: { surface: SURFACE.metal, tile: 3.4, colour: [1.08, 1.12, 1.16] },
  rust: { surface: SURFACE.metal, tile: 3.4, colour: [1.12, 0.86, 0.72] },
  awning: { surface: SURFACE.metal, tile: 4.6, colour: [1.42, 1.02, 0.74] },
  tank: { surface: SURFACE.metal, tile: 2.6, colour: [1.85, 1.02, 0.64] },
  greyTank: { surface: SURFACE.metal, tile: 2.6, colour: [0.72, 0.74, 0.72] },
  letters: { surface: SURFACE.metal, tile: 2.2, colour: [2.2, 1.02, 0.6] },
  // The terrace's own: rust under dirt and moss.
  terraceRoof: { surface: SURFACE.metal, tile: 3.4, colour: [0.9, 0.76, 0.6] },
  silver: { surface: SURFACE.concrete, tile: 5, colour: [1.3, 1.32, 1.36] },
  redIron: { surface: SURFACE.metal, tile: 2.6, colour: [0.94, 0.5, 0.4] },
  pipe: { surface: SURFACE.metal, tile: 1.6, colour: [1.35, 0.52, 0.36] },
  concrete: { surface: SURFACE.concrete, tile: 6, colour: [1, 1, 0.98] },
  damConcrete: { surface: SURFACE.concrete, tile: 13, colour: [1.44, 1.41, 1.33] },
  darkConcrete: { surface: SURFACE.concrete, tile: 5, colour: [0.52, 0.53, 0.52] },
  ledge: { surface: SURFACE.concrete, tile: 3, colour: [0.66, 0.63, 0.57] },
  coping: { surface: SURFACE.metal, tile: 3, colour: [1.72, 1.06, 0.74] },
  statue: { surface: SURFACE.concrete, tile: 2.4, colour: [1.28, 1.08, 0.94] },
  pedestal: { surface: SURFACE.concrete, tile: 3.2, colour: [1.12, 0.96, 0.8] },
  // Stone in the sun: the fountain's steps, kerbs and thick old walls.
  warmStone: { surface: SURFACE.concrete, tile: 4.2, colour: [0.96, 0.78, 0.66] },
  paleWall: { surface: SURFACE.concrete, tile: 5, colour: [0.74, 0.63, 0.55] },
  darkAshlar: { surface: SURFACE.concrete, tile: 3.4, colour: [0.27, 0.285, 0.25] },
  asphalt: { surface: SURFACE.road, tile: 5, colour: [0.92, 0.86, 0.8] },
  road: { surface: SURFACE.road, tile: 6, colour: [1.12, 1.06, 1.02] },
  roadLine: { surface: SURFACE.road, tile: 2.2, colour: [2.5, 2.4, 2.3] },
  plank: { surface: SURFACE.plank, tile: 2.4, colour: [1.36, 1.08, 0.72] },
  wornPlank: { surface: SURFACE.plank, tile: 2.2, colour: [0.74, 0.6, 0.44] },
  darkPlank: { surface: SURFACE.plank, tile: 2, colour: [0.36, 0.33, 0.31] },
  // What time left of paint on sheet metal.
  rustRed: { surface: SURFACE.metal, tile: 2.4, colour: [1.3, 0.94, 0.82] },
  rustGreen: { surface: SURFACE.metal, tile: 2.4, colour: [0.56, 0.62, 0.52] },
  signRed: { surface: SURFACE.concrete, tile: 3, colour: [1.05, 0.2, 0.13] },
  signWhite: { surface: SURFACE.concrete, tile: 3, colour: [1.3, 1.24, 1.14] },
  signBlue: { surface: SURFACE.concrete, tile: 3, colour: [0.24, 0.38, 0.62] },
  signBlack: { surface: SURFACE.concrete, tile: 3, colour: [0.07, 0.075, 0.09] },
  boulder: { surface: SURFACE.rock, tile: 3, moss: 1, colour: [0.86, 0.76, 0.62] },
  // Broken masonry: dry, with only a trace of green.
  rockRubble: { surface: SURFACE.rock, tile: 3, moss: 0.3, colour: [1.16, 0.95, 0.78] },
  paleStone: { surface: SURFACE.rock, tile: 3, moss: 0.24, colour: [1.44, 1.2, 0.98] },
  paleBrick: { surface: SURFACE.brick, tile: 2.4, colour: [1, 1, 0.98] },
  mossRock: { surface: SURFACE.roofing, tile: 5, colour: [1, 0.96, 0.62] },
  rubble: { surface: SURFACE.concrete, tile: 2.6, colour: [0.68, 0.56, 0.47] },
  stalk: { surface: SURFACE.concrete, tile: 2, colour: [0.24, 0.34, 0.12] },
  loosestrife: { surface: SURFACE.concrete, tile: 2, colour: [0.86, 0.36, 0.8] },
  cable: { surface: SURFACE.concrete, tile: 3, colour: [0.06, 0.06, 0.07] },
  pot: { surface: SURFACE.concrete, tile: 1.4, colour: [1.3, 0.6, 0.38] },
  dark: { surface: SURFACE.concrete, tile: 6, colour: [0.045, 0.047, 0.055] },
  gloom: { surface: SURFACE.concrete, tile: 5, colour: [0.15, 0.15, 0.17] },
  timber: { surface: SURFACE.concrete, tile: 2, colour: [0.34, 0.26, 0.2] },
  bark: { surface: SURFACE.roofing, tile: 1.7, colour: [0.52, 0.46, 0.44] },
  roofing: { surface: SURFACE.roofing, tile: 7, colour: [1.16, 1.08, 1.06] },
  // Dry trodden earth with straw in it.
  dust: { surface: SURFACE.roofing, tile: 3.4, colour: [1.32, 1.02, 0.7] },
  earth: { surface: SURFACE.roofing, tile: 9, colour: [0.86, 0.72, 0.58] },
  mossRoofing: { surface: SURFACE.roofing, tile: 7, colour: [1.12, 1.06, 0.86] },
  cobbles: { surface: SURFACE.cobbles, tile: 3.5, colour: [1.16, 0.96, 0.84] },
  brick: { surface: SURFACE.brick, tile: 2.4, colour: [1, 1, 1] },
  car: { surface: SURFACE.metal, tile: 3.1, colour: [0.62, 0.44, 0.34] },
  container: { surface: SURFACE.metal, tile: 2.2, colour: [0.62, 0.72, 0.76] },
};

// The tints of the house fronts.
export const TINT = {
  tan: [1, 0.86, 0.73],
  soot: [0.92, 0.93, 0.92],
  pale: [1.18, 1.1, 0.98],
  rose: [0.98, 0.78, 0.68],
  grey: [0.84, 0.84, 0.8],
  blue: [0.66, 0.8, 1.22],
  shade: [0.68, 0.73, 0.76],
  ochre: [1.12, 0.92, 0.62],
};

/* ------------------------------------------------------------------ */
/* Painting                                                             */
/* ------------------------------------------------------------------ */

// A colour as canvas text from [red, green, blue] (0 to 255), a light share
// and an alpha.
function ink(base, light, alpha = 1) {
  const parts = [];
  for (const part of base) {
    parts.push(Math.max(0, Math.min(255, Math.round(part * light))));
  }
  return "rgba(" + parts.join(", ") + ", " + alpha + ")";
}

// Soft round stains over a part of the canvas: { left, top, width, height }.
function stains(pen, area, random, count, base, largest, strength) {
  for (let index = 0; index < count; index += 1) {
    const pointX = area.left + random() * area.width;
    const pointY = area.top + random() * area.height;
    const radius = area.width * largest * (0.25 + random() * 0.75);
    const fade = pen.createRadialGradient(pointX, pointY, 0, pointX, pointY, radius);
    fade.addColorStop(0, ink(base, 1, strength * (0.35 + random() * 0.65)));
    fade.addColorStop(1, ink(base, 1, 0));
    pen.fillStyle = fade;
    pen.fillRect(pointX - radius, pointY - radius, radius * 2, radius * 2);
  }
}

// Fine grit over a part of the canvas.
function grit(pen, area, random, count, strength) {
  const unit = area.width / 512;
  for (let index = 0; index < count; index += 1) {
    let base = [12, 12, 10];
    if (random() < 0.45) {
      base = [250, 244, 230];
    }
    pen.fillStyle = ink(base, 1, random() * strength);
    const grain = (0.7 + random() * 2.2) * unit;
    pen.fillRect(area.left + random() * area.width, area.top + random() * area.height, grain, grain);
  }
}

// Rain running down: thin upright streaks that fade out.
function streaks(pen, area, random, count, base, strength) {
  for (let index = 0; index < count; index += 1) {
    const pointX = area.left + random() * area.width;
    const top = area.top + random() * area.height * 0.7;
    const length = area.height * (0.12 + random() * 0.5);
    const width = area.width * (0.004 + random() * 0.02);
    const alpha = strength * (0.3 + random() * 0.7);
    // Three widths over one another, so that a run has no hard sides, and each
    // ends at its own height.
    for (const share of [1, 0.6, 0.26]) {
      const reach = length * (0.6 + random() * 0.4);
      const fade = pen.createLinearGradient(0, top, 0, top + reach);
      fade.addColorStop(0, ink(base, 1, 0));
      fade.addColorStop(0.12, ink(base, 1, alpha * 0.42));
      fade.addColorStop(1, ink(base, 1, 0));
      pen.fillStyle = fade;
      pen.fillRect(pointX + width * (1 - share) * (0.3 + random() * 0.4), top, width * share, reach);
    }
  }
}

// A crack that wanders from a point and forks now and then.
function crack(pen, random, pointX, pointY, heading, length, width) {
  let placeX = pointX;
  let placeY = pointY;
  let way = heading;
  pen.strokeStyle = "rgba(22, 20, 18, 0.75)";
  pen.lineWidth = width;
  pen.beginPath();
  pen.moveTo(placeX, placeY);
  for (let step = 0; step < 9; step += 1) {
    way = way + (random() - 0.5) * 1.1;
    placeX = placeX + Math.cos(way) * length / 9;
    placeY = placeY + Math.sin(way) * length / 9;
    pen.lineTo(placeX, placeY);
  }
  pen.stroke();
}

// The corners of a ragged blob.
function blob(random, pointX, pointY, radiusX, radiusY, count) {
  const corners = [];
  for (let index = 0; index < count; index += 1) {
    const angle = (index / count) * Math.PI * 2;
    const reach = 0.55 + random() * 0.6;
    corners.push([pointX + Math.cos(angle) * radiusX * reach, pointY + Math.sin(angle) * radiusY * reach]);
  }
  return corners;
}

// Draws a closed line through corners.
function trace(pen, corners) {
  pen.beginPath();
  for (const corner of corners) {
    pen.lineTo(corner[0], corner[1]);
  }
  pen.closePath();
}

// Rows of bricks over an area. `brickHeight` is in pixels.
function bricks(pen, area, random, brickHeight, light) {
  pen.fillStyle = ink([92, 82, 72], light);
  pen.fillRect(area.left, area.top, area.width, area.height);
  const rows = Math.max(2, Math.round(area.height / brickHeight / 2) * 2);
  const height = area.height / rows;
  const columns = Math.max(2, Math.round(area.width / (height * 2.8)));
  const width = area.width / columns;
  for (let row = 0; row < rows; row += 1) {
    for (let column = -1; column < columns; column += 1) {
      const left = (column + (row % 2) * 0.5) * width;
      const shade = light * (0.72 + random() * 0.5);
      let base = [138, 88, 68];
      if (random() < 0.25) {
        base = [118, 76, 60];
      } else if (random() < 0.15) {
        base = [166, 128, 100];
      }
      pen.fillStyle = ink(base, shade);
      const from = Math.max(0, left + width * 0.04);
      const to = Math.min(area.width, left + width * 0.96);
      if (to > from) {
        pen.fillRect(area.left + from, area.top + row * height + height * 0.1, to - from, height * 0.8);
        pen.fillStyle = ink([255, 230, 200], 1, 0.12);
        pen.fillRect(area.left + from, area.top + row * height + height * 0.1, to - from, height * 0.14);
      }
    }
  }
}

// Weathered plaster: three greys, stains, runs and cracks, with the bricks
// showing where it has come off (`bareness` 0 to 1).
function plaster(pen, area, random, bareness) {
  pen.fillStyle = "#9d978c";
  pen.fillRect(area.left, area.top, area.width, area.height);
  stains(pen, area, random, 22, [190, 184, 172], 0.3, 0.5);
  stains(pen, area, random, 20, [96, 92, 84], 0.26, 0.45);
  const patches = Math.round(bareness * 8);
  for (let patch = 0; patch < patches; patch += 1) {
    const reach = area.width * (0.05 + bareness * 0.22 * random() + random() * 0.05);
    const corners = blob(random, area.left + random() * area.width, area.top + random() * area.height, reach * 1.2, reach, 17);
    // The broken edge of the plaster is thick: light on one side, dark on the other.
    pen.save();
    trace(pen, corners);
    pen.lineWidth = area.width * 0.018;
    pen.strokeStyle = "rgba(208, 202, 190, 0.75)";
    pen.stroke();
    pen.clip();
    if (random() < 0.62) {
      bricks(pen, area, random, area.height / 34, 0.92);
    } else {
      pen.fillStyle = "#6f6a61";
      pen.fillRect(area.left, area.top, area.width, area.height);
      grit(pen, area, random, 500, 0.3);
    }
    trace(pen, corners);
    pen.lineWidth = area.width * 0.016;
    pen.strokeStyle = "rgba(20, 17, 14, 0.6)";
    pen.stroke();
    pen.restore();
  }
  streaks(pen, area, random, 34, [48, 46, 42], 0.34);
  streaks(pen, area, random, 9, [122, 74, 44], 0.3);
  for (let line = 0; line < 3; line += 1) {
    crack(pen, random, area.left + random() * area.width, area.top + random() * area.height, random() * 6.3, area.width * 0.45, area.width * 0.004);
  }
  grit(pen, area, random, 900, 0.16);
}

// The dark behind a window, with a hint of the room.
function room(pen, left, top, width, height, random) {
  const fade = pen.createLinearGradient(0, top, 0, top + height);
  fade.addColorStop(0, "#090a0c");
  fade.addColorStop(0.6, "#14161a");
  fade.addColorStop(1, "#24221f");
  pen.fillStyle = fade;
  pen.fillRect(left, top, width, height);
  for (let index = 0; index < 5; index += 1) {
    pen.fillStyle = "rgba(90, 84, 74, " + (0.05 + random() * 0.1) + ")";
    pen.fillRect(left + random() * width, top + random() * height, width * (0.05 + random() * 0.3), height * (0.02 + random() * 0.12));
  }
}

// Panes, bars and what hangs behind them. `kind` is "sash", "curtain",
// "broken" or "boarded".
function pane(pen, left, top, width, height, random, kind) {
  room(pen, left, top, width, height, random);
  if (kind === "curtain" || (kind === "sash" && random() < 0.5)) {
    for (let fold = 0; fold < 14; fold += 1) {
      const isRight = fold > 6;
      let start = left + (fold / 14) * width * 0.66;
      if (isRight) {
        start = left + width * 0.62 + ((fold - 7) / 7) * width * 0.38;
      }
      pen.fillStyle = ink([146, 134, 108], 0.45 + random() * 0.5, 0.9);
      pen.fillRect(start, top, width * 0.05, height * (0.78 + random() * 0.22));
    }
  }
  if (kind === "boarded") {
    for (let board = 0; board < 6; board += 1) {
      pen.save();
      pen.translate(left + width / 2, top + (board + 0.5) * height / 6);
      pen.rotate((random() - 0.5) * 0.12);
      pen.fillStyle = ink([112, 92, 70], 0.6 + random() * 0.55);
      pen.fillRect(-width * 0.55, -height * 0.066, width * 1.1, height * 0.132);
      pen.fillStyle = "rgba(20, 14, 10, 0.6)";
      pen.fillRect(-width * 0.55, height * 0.052, width * 1.1, height * 0.014);
      pen.restore();
    }
    return;
  }
  // Sky in the glass that is left.
  const panes = [[0, 0, 0.5, 0.34], [0.5, 0, 0.5, 0.34], [0, 0.34, 0.5, 0.66], [0.5, 0.34, 0.5, 0.66]];
  for (const share of panes) {
    let chance = 0.92;
    if (kind === "broken") {
      chance = 0.36;
    }
    if (random() < chance) {
      const glass = pen.createLinearGradient(left, top, left + width, top + height);
      const alpha = 0.16 + random() * 0.24;
      glass.addColorStop(0, "rgba(150, 172, 186, " + alpha + ")");
      glass.addColorStop(0.55, "rgba(92, 108, 118, " + alpha * 0.6 + ")");
      glass.addColorStop(1, "rgba(120, 138, 146, " + alpha + ")");
      pen.fillStyle = glass;
      pen.fillRect(left + share[0] * width, top + share[1] * height, share[2] * width, share[3] * height);
    } else if (random() < 0.7) {
      // Shards left standing in the frame.
      pen.fillStyle = "rgba(150, 170, 180, 0.45)";
      const corners = [[left + share[0] * width, top + (share[1] + share[3]) * height]];
      for (let tooth = 0; tooth <= 5; tooth += 1) {
        corners.push([left + (share[0] + share[2] * tooth / 5) * width, top + (share[1] + share[3] * (0.65 + random() * 0.33)) * height]);
      }
      corners.push([left + (share[0] + share[2]) * width, top + (share[1] + share[3]) * height]);
      trace(pen, corners);
      pen.fill();
    }
  }
  const bar = width * 0.055;
  pen.fillStyle = ink([126, 114, 98], 0.5 + random() * 0.35);
  pen.fillRect(left, top, bar, height);
  pen.fillRect(left + width - bar, top, bar, height);
  pen.fillRect(left, top, width, bar);
  pen.fillRect(left, top + height - bar * 1.4, width, bar * 1.4);
  if (kind !== "broken" || random() < 0.6) {
    pen.fillRect(left + width / 2 - bar * 0.45, top, bar * 0.9, height);
  }
  pen.fillRect(left, top + height * 0.34 - bar * 0.45, width, bar * 0.9);
}

// The stone round an opening: jambs, a lintel with a little cornice, a sill,
// the shadow they throw and the dirt under them. Light comes from the right.
function surround(pen, area, opening, random, isArched) {
  const left = area.left + opening[0] * area.width;
  const right = area.left + opening[2] * area.width;
  const top = area.top + (1 - opening[3]) * area.height;
  const bottom = area.top + (1 - opening[1]) * area.height;
  const width = area.width * 0.05;
  pen.fillStyle = "rgba(20, 18, 16, 0.42)";
  pen.fillRect(left - width * 1.7, top - width * 1.2, width, bottom - top + width * 2.4);
  pen.fillRect(left - width * 1.4, bottom + width * 0.9, right - left + width * 2.6, width * 0.8);
  const stone = [142, 134, 120];
  pen.fillStyle = ink(stone, 0.82);
  pen.fillRect(left - width, top - width, width, bottom - top + width);
  pen.fillStyle = ink(stone, 1.02);
  pen.fillRect(right, top - width, width, bottom - top + width);
  pen.fillStyle = ink(stone, 1.12);
  pen.fillRect(left - width * 1.3, bottom, right - left + width * 2.6, width);
  pen.fillStyle = "rgba(20, 18, 15, 0.5)";
  pen.fillRect(left - width * 1.3, bottom + width * 0.8, right - left + width * 2.6, width * 0.22);
  if (isArched) {
    pen.strokeStyle = ink(stone, 0.98);
    pen.lineWidth = width;
    pen.beginPath();
    pen.moveTo(left - width / 2, top + width * 0.4);
    pen.quadraticCurveTo((left + right) / 2, top - width * 3.2, right + width / 2, top + width * 0.4);
    pen.stroke();
    pen.fillStyle = "#0c0d0f";
    pen.beginPath();
    pen.moveTo(left, top + 1);
    pen.quadraticCurveTo((left + right) / 2, top - width * 2, right, top + 1);
    pen.closePath();
    pen.fill();
  } else {
    pen.fillStyle = ink(stone, 0.95);
    pen.fillRect(left - width, top - width * 1.5, right - left + width * 2, width * 1.5);
    pen.fillStyle = ink(stone, 1.2);
    pen.fillRect(left - width * 1.5, top - width * 2.1, right - left + width * 3, width * 0.7);
    pen.fillStyle = "rgba(18, 16, 14, 0.55)";
    pen.fillRect(left - width * 1.3, top - width * 1.45, right - left + width * 2.6, width * 0.3);
  }
  streaks(pen, { left: left - width, top: bottom + width, width: right - left + width * 2, height: area.height * 0.2 }, random, 12, [40, 36, 30], 0.6);
  grit(pen, { left: left - width * 1.5, top: top - width * 2, width: right - left + width * 3, height: width * 2 }, random, 60, 0.3);
}

// One window piece of the front.
function paintWindow(pen, area, random, kind, bareness, isArched) {
  plaster(pen, area, random, bareness);
  let opening = CELL.sash.opening;
  if (isArched) {
    opening = CELL.arched.opening;
  }
  surround(pen, area, opening, random, isArched);
  pane(pen, area.left + opening[0] * area.width, area.top + (1 - opening[3]) * area.height, (opening[2] - opening[0]) * area.width, (opening[3] - opening[1]) * area.height, random, kind);
  if (kind === "broken") {
    // The fire that took the glass went up the wall over it.
    const middle = area.left + ((opening[0] + opening[2]) / 2) * area.width;
    const top = area.top + (1 - opening[3]) * area.height;
    for (let tongue = 0; tongue < 9; tongue += 1) {
      const across = middle + (random() - 0.5) * area.width * 0.34;
      const reach = area.height * (0.1 + random() * 0.14);
      const fade = pen.createRadialGradient(across, top, 0, across, top, reach);
      fade.addColorStop(0, "rgba(14, 12, 11, 0.5)");
      fade.addColorStop(1, "rgba(14, 12, 11, 0)");
      pen.fillStyle = fade;
      pen.fillRect(across - reach, top - reach, reach * 2, reach);
    }
  }
}

// Blocks of cut stone with deep joints, for ground floors.
function ashlar(pen, area, random) {
  pen.fillStyle = "#4a463f";
  pen.fillRect(area.left, area.top, area.width, area.height);
  const rows = 8;
  const height = area.height / rows;
  for (let row = 0; row < rows; row += 1) {
    for (let column = -1; column < 3; column += 1) {
      const left = (column + (row % 2) * 0.5) * area.width / 2.5;
      const from = Math.max(0, left + height * 0.06);
      const to = Math.min(area.width, left + area.width / 2.5 - height * 0.06);
      if (to > from) {
        pen.fillStyle = ink([134, 127, 115], 0.76 + random() * 0.34);
        pen.fillRect(area.left + from, area.top + row * height + height * 0.08, to - from, height * 0.84);
        pen.fillStyle = "rgba(255, 248, 230, 0.16)";
        pen.fillRect(area.left + from, area.top + row * height + height * 0.08, to - from, height * 0.09);
      }
    }
  }
  stains(pen, area, random, 14, [40, 42, 34], 0.3, 0.45);
  streaks(pen, area, random, 24, [36, 34, 30], 0.4);
  grit(pen, area, random, 700, 0.2);
}

// The ground floor's pieces: the brick arcade, cut stone with a window, a shop
// and a rolled shutter.
function paintGroundFloor(pen, areas, random) {
  // The arcade of the square: brick piers and arches under a stone band.
  const arcade = areas.arcade;
  bricks(pen, arcade, random, arcade.height / 34, 0.82);
  stains(pen, arcade, random, 12, [30, 30, 26], 0.3, 0.5);
  pen.fillStyle = ink([128, 121, 108], 0.9);
  pen.fillRect(arcade.left, arcade.top, arcade.width, arcade.height * 0.17);
  grit(pen, { left: arcade.left, top: arcade.top, width: arcade.width, height: arcade.height * 0.17 }, random, 500, 0.3);
  streaks(pen, { left: arcade.left, top: arcade.top, width: arcade.width, height: arcade.height * 0.4 }, random, 26, [30, 28, 24], 0.5);
  const left = arcade.left + arcade.width * 0.13;
  const width = arcade.width * 0.74;
  const spring = arcade.top + arcade.height * 0.42;
  pen.strokeStyle = ink([170, 104, 74], 1);
  pen.lineWidth = arcade.width * 0.05;
  pen.beginPath();
  pen.moveTo(left, spring);
  pen.quadraticCurveTo(left + width / 2, arcade.top + arcade.height * 0.14, left + width, spring);
  pen.stroke();
  pen.fillStyle = "#0b0b0d";
  pen.beginPath();
  pen.moveTo(left, arcade.top + arcade.height);
  pen.lineTo(left, spring);
  pen.quadraticCurveTo(left + width / 2, arcade.top + arcade.height * 0.16, left + width, spring);
  pen.lineTo(left + width, arcade.top + arcade.height);
  pen.closePath();
  pen.fill();
  stains(pen, { left, top: arcade.top + arcade.height * 0.7, width, height: arcade.height * 0.24 }, random, 9, [70, 62, 52], 0.18, 0.5);

  ashlar(pen, areas.ashlar, random);
  const opening = CELL.ashlar.opening;
  surround(pen, areas.ashlar, opening, random, false);
  pane(pen, areas.ashlar.left + opening[0] * areas.ashlar.width, areas.ashlar.top + (1 - opening[3]) * areas.ashlar.height, (opening[2] - opening[0]) * areas.ashlar.width, (opening[3] - opening[1]) * areas.ashlar.height, random, "sash");

  const shop = areas.shop;
  ashlar(pen, shop, random);
  room(pen, shop.left + shop.width * 0.1, shop.top + shop.height * 0.3, shop.width * 0.8, shop.height * 0.66, random);
  pen.fillStyle = "rgba(128, 148, 158, 0.2)";
  pen.fillRect(shop.left + shop.width * 0.12, shop.top + shop.height * 0.34, shop.width * 0.34, shop.height * 0.5);
  pen.fillStyle = "#4b3a2e";
  for (const share of [0.1, 0.46, 0.62, 0.87]) {
    pen.fillRect(shop.left + shop.width * share, shop.top + shop.height * 0.3, shop.width * 0.03, shop.height * 0.66);
  }
  pen.fillRect(shop.left + shop.width * 0.1, shop.top + shop.height * 0.78, shop.width * 0.38, shop.height * 0.18);
  // The board over it, its name long gone.
  pen.fillStyle = "#8a7b5c";
  pen.fillRect(shop.left + shop.width * 0.06, shop.top + shop.height * 0.14, shop.width * 0.88, shop.height * 0.14);
  stains(pen, { left: shop.left + shop.width * 0.1, top: shop.top + shop.height * 0.16, width: shop.width * 0.8, height: shop.height * 0.1 }, random, 12, [60, 44, 30], 0.12, 0.7);

  const shutter = areas.shutter;
  ashlar(pen, shutter, random);
  for (let slat = 0; slat < 20; slat += 1) {
    pen.fillStyle = ink([96, 92, 86], 0.6 + random() * 0.45);
    pen.fillRect(shutter.left + shutter.width * 0.1, shutter.top + shutter.height * (0.3 + slat * 0.035), shutter.width * 0.8, shutter.height * 0.03);
  }
  stains(pen, { left: shutter.left + shutter.width * 0.15, top: shutter.top + shutter.height * 0.35, width: shutter.width * 0.7, height: shutter.height * 0.55 }, random, 14, [128, 66, 34], 0.16, 0.7);
}

// The last row: a dormer's face, a bay of balcony flats, a strip of office
// windows in rusty panels, and bare brick.
function paintOddPieces(pen, areas, random) {
  const dormer = areas.dormer;
  pen.fillStyle = "#7a7164";
  pen.fillRect(dormer.left, dormer.top, dormer.width, dormer.height);
  stains(pen, dormer, random, 14, [52, 42, 34], 0.3, 0.5);
  pane(pen, dormer.left + dormer.width * 0.2, dormer.top + dormer.height * 0.16, dormer.width * 0.6, dormer.height * 0.72, random, "sash");
  pen.strokeStyle = "rgba(24, 20, 17, 0.7)";
  pen.lineWidth = dormer.width * 0.02;
  pen.strokeRect(dormer.left + dormer.width * 0.17, dormer.top + dormer.height * 0.13, dormer.width * 0.66, dormer.height * 0.78);
  streaks(pen, dormer, random, 26, [128, 70, 38], 0.5);
  grit(pen, dormer, random, 500, 0.2);

  const balcony = areas.balcony;
  pen.fillStyle = "#8e918f";
  pen.fillRect(balcony.left, balcony.top, balcony.width, balcony.height);
  room(pen, balcony.left + balcony.width * 0.03, balcony.top + balcony.height * 0.06, balcony.width * 0.94, balcony.height * 0.6, random);
  pane(pen, balcony.left + balcony.width * 0.12, balcony.top + balcony.height * 0.14, balcony.width * 0.42, balcony.height * 0.52, random, "broken");
  streaks(pen, { left: balcony.left, top: balcony.top + balcony.height * 0.64, width: balcony.width, height: balcony.height * 0.36 }, random, 40, [38, 40, 38], 0.6);
  stains(pen, { left: balcony.left, top: balcony.top + balcony.height * 0.7, width: balcony.width, height: balcony.height * 0.25 }, random, 8, [120, 78, 50], 0.14, 0.5);

  const office = areas.office;
  pen.fillStyle = "#a9694a";
  pen.fillRect(office.left, office.top, office.width, office.height);
  stains(pen, office, random, 30, [150, 146, 136], 0.18, 0.75);
  stains(pen, office, random, 18, [90, 44, 26], 0.2, 0.6);
  room(pen, office.left, office.top + office.height * 0.3, office.width, office.height * 0.34, random);
  for (let glass = 0; glass < 4; glass += 1) {
    pen.fillStyle = "rgba(168, 168, 150, " + (0.15 + random() * 0.5) + ")";
    pen.fillRect(office.left + office.width * (0.02 + glass * 0.25), office.top + office.height * 0.33, office.width * 0.2, office.height * 0.28);
  }
  pen.strokeStyle = "rgba(48, 24, 14, 0.7)";
  pen.lineWidth = office.width * 0.008;
  for (const share of [0.02, 0.34, 0.67]) {
    pen.strokeRect(office.left + office.width * share, office.top, office.width * 0.33, office.height * 0.3);
    pen.strokeRect(office.left + office.width * share, office.top + office.height * 0.64, office.width * 0.33, office.height * 0.36);
  }
  streaks(pen, office, random, 30, [70, 34, 20], 0.5);
  grit(pen, office, random, 600, 0.2);

  bricks(pen, areas.brick, random, areas.brick.height / 34, 0.95);
  stains(pen, areas.brick, random, 16, [34, 32, 28], 0.3, 0.5);
  stains(pen, areas.brick, random, 8, [176, 168, 152], 0.24, 0.5);
}

// The whole sheet of fronts.
function paintFronts(pen, size, random) {
  const side = size / 4;
  const areas = {};
  for (const name of Object.keys(CELL)) {
    areas[name] = { left: CELL[name].column * side, top: CELL[name].row * side, width: side, height: side };
  }
  // Nothing may run over into the piece next to it.
  function inside(name, paint) {
    const area = areas[name];
    pen.save();
    pen.beginPath();
    pen.rect(area.left, area.top, area.width, area.height);
    pen.clip();
    paint(area);
    pen.restore();
  }
  const windows = [["sash", "sash", 0.04, false], ["curtain", "curtain", 0.13, false], ["broken", "broken", 0.5, false], ["boarded", "boarded", 0.14, false], ["arched", "sash", 0.08, true], ["archedBroken", "broken", 0.36, true], ["flaked", "broken", 0.95, false]];
  for (const row of windows) {
    inside(row[0], function paint(area) {
      paintWindow(pen, area, random, row[1], row[2], row[3]);
    });
  }
  inside("bare", function paint(area) {
    plaster(pen, area, random, 0.5);
  });
  paintGroundFloor(pen, areas, random);
  paintOddPieces(pen, areas, random);
}

// Ragged little flakes in heaps: rust, moss or sand that has gathered. Each of
// `heaps` heaps has `flakes` flakes; `pick(random)` gives { base, alpha }.
function flakes(pen, size, random, options) {
  for (let heap = 0; heap < options.heaps; heap += 1) {
    const heartX = random() * size;
    const heartY = random() * size;
    const reach = size * options.reach * (0.4 + random() * 0.6);
    for (let flake = 0; flake < options.flakes; flake += 1) {
      const angle = random() * Math.PI * 2;
      const away = reach * random();
      const grain = size * options.grain * (0.3 + random() * random() * 1.6) * (1.2 - 0.7 * away / reach);
      const corners = blob(random, heartX + Math.cos(angle) * away, heartY + Math.sin(angle) * away * options.stretch, grain, grain * options.stretch, 9);
      const { base, alpha } = options.pick(random);
      const colour = ink(base, 0.78 + random() * 0.4, alpha);
      drawWrapped(pen, size, function draw() {
        trace(pen, corners);
        pen.fillStyle = colour;
        pen.fill();
      });
    }
  }
}

// Roof sheets of grey metal with thin standing seams. The rust sits in ragged
// patches, thickest where it began, with dark damp round it.
function paintMetal(pen, size, random) {
  const area = { left: 0, top: 0, width: size, height: size };
  const sheets = 5;
  const width = size / sheets;
  for (let sheet = 0; sheet < sheets; sheet += 1) {
    pen.fillStyle = ink([112, 109, 104], 0.88 + random() * 0.24);
    pen.fillRect(sheet * width, 0, width + 1, size);
  }
  flakes(pen, size, random, { heaps: 9, flakes: 16, reach: 0.2, grain: 0.05, stretch: 1.3, pick(roll) {
    if (roll() < 0.5) {
      return { base: [66, 60, 54], alpha: 0.16 };
    }
    return { base: [146, 144, 138], alpha: 0.13 };
  } });
  flakes(pen, size, random, { heaps: 13, flakes: 44, reach: 0.17, grain: 0.026, stretch: 1.6, pick(roll) {
    const chance = roll();
    if (chance < 0.5) {
      return { base: [162, 88, 48], alpha: 0.34 };
    }
    if (chance < 0.8) {
      return { base: [118, 66, 42], alpha: 0.36 };
    }
    return { base: [196, 122, 70], alpha: 0.3 };
  } });
  streaks(pen, area, random, 70, [128, 72, 44], 0.42);
  streaks(pen, area, random, 40, [40, 36, 33], 0.36);
  // A joint across each sheet, none level with its neighbour.
  for (let sheet = 0; sheet < sheets; sheet += 1) {
    const level = random() * size;
    pen.fillStyle = "rgba(26, 22, 20, 0.5)";
    pen.fillRect(sheet * width, level, width, size * 0.005);
    pen.fillStyle = "rgba(214, 204, 190, 0.2)";
    pen.fillRect(sheet * width, level + size * 0.005, width, size * 0.004);
  }
  for (let sheet = 0; sheet < sheets; sheet += 1) {
    pen.fillStyle = "rgba(18, 15, 13, 0.6)";
    pen.fillRect(sheet * width, 0, size * 0.007, size);
    pen.fillStyle = "rgba(226, 214, 198, 0.26)";
    pen.fillRect(sheet * width + size * 0.007, 0, size * 0.007, size);
    pen.fillStyle = "rgba(20, 17, 15, 0.2)";
    pen.fillRect(sheet * width + size * 0.014, 0, size * 0.016, size);
  }
  grit(pen, area, random, size * 8, 0.16);
}

// Old concrete: pale, cast in lifts, with runs of dirt, moss and pits.
function paintConcrete(pen, size, random) {
  const area = { left: 0, top: 0, width: size, height: size };
  pen.fillStyle = "#a5a49c";
  pen.fillRect(0, 0, size, size);
  for (let blot = 0; blot < 60; blot += 1) {
    const pointX = random() * size;
    const pointY = random() * size;
    const radius = size * (0.05 + random() * 0.18);
    let base = [196, 194, 184];
    if (random() < 0.5) {
      base = [104, 104, 98];
    } else if (random() < 0.24) {
      base = [104, 112, 78];
    }
    const alpha = 0.12 + random() * 0.26;
    drawWrapped(pen, size, function draw() {
      const fade = pen.createRadialGradient(pointX, pointY, 0, pointX, pointY, radius);
      fade.addColorStop(0, ink(base, 1, alpha));
      fade.addColorStop(1, ink(base, 1, 0));
      pen.fillStyle = fade;
      pen.fillRect(pointX - radius, pointY - radius, radius * 2, radius * 2);
    });
  }
  for (const lift of [0.03, 0.36, 0.69]) {
    pen.fillStyle = "rgba(40, 40, 38, 0.42)";
    pen.fillRect(0, lift * size, size, size * 0.005);
    pen.fillStyle = "rgba(240, 238, 228, 0.25)";
    pen.fillRect(0, lift * size + size * 0.005, size, size * 0.004);
  }
  for (let pit = 0; pit < 34; pit += 1) {
    const corners = blob(random, random() * size, random() * size, size * (0.003 + random() * 0.012), size * (0.003 + random() * 0.01), 8);
    const alpha = 0.25 + random() * 0.4;
    drawWrapped(pen, size, function draw() {
      trace(pen, corners);
      pen.fillStyle = "rgba(48, 47, 44, " + alpha + ")";
      pen.fill();
    });
  }
  streaks(pen, area, random, 90, [44, 45, 42], 0.34);
  streaks(pen, area, random, 16, [128, 82, 52], 0.32);
  for (let line = 0; line < 5; line += 1) {
    crack(pen, random, size * (0.2 + random() * 0.6), size * (0.2 + random() * 0.6), random() * 6.3, size * 0.32, size * 0.0035);
  }
  grit(pen, area, random, size * 8, 0.2);
}

// Flat roofs: tar and gravel, wet hollows, and moss spreading over it.
function paintRoofing(pen, size, random) {
  const area = { left: 0, top: 0, width: size, height: size };
  pen.fillStyle = "#77705f";
  pen.fillRect(0, 0, size, size);
  for (let blot = 0; blot < 150; blot += 1) {
    const pointX = random() * size;
    const pointY = random() * size;
    const radius = size * (0.02 + random() * random() * 0.15);
    let base = [108, 106, 58];
    if (random() < 0.34) {
      base = [58, 54, 48];
    } else if (random() < 0.4) {
      base = [146, 138, 118];
    }
    const alpha = 0.2 + random() * 0.45;
    drawWrapped(pen, size, function draw() {
      const fade = pen.createRadialGradient(pointX, pointY, 0, pointX, pointY, radius);
      fade.addColorStop(0, ink(base, 1, alpha));
      fade.addColorStop(0.6, ink(base, 1, alpha * 0.7));
      fade.addColorStop(1, ink(base, 1, 0));
      pen.fillStyle = fade;
      pen.fillRect(pointX - radius, pointY - radius, radius * 2, radius * 2);
    });
  }
  // Tufts and stones, small and hard.
  for (let speck = 0; speck < 260; speck += 1) {
    const corners = blob(random, random() * size, random() * size, size * (0.003 + random() * 0.009), size * (0.003 + random() * 0.008), 7);
    let base = [86, 88, 44];
    if (random() < 0.5) {
      base = [150, 140, 122];
    }
    const alpha = 0.2 + random() * 0.4;
    drawWrapped(pen, size, function draw() {
      trace(pen, corners);
      pen.fillStyle = ink(base, 0.7 + alpha * 0.6, alpha);
      pen.fill();
    });
  }
  grit(pen, area, random, size * 16, 0.34);
}

// Square setts about a hand and a half wide, worn and sunk, with grass and sand
// between them.
function paintCobbles(pen, size, random) {
  const area = { left: 0, top: 0, width: size, height: size };
  pen.fillStyle = "#756a5b";
  pen.fillRect(0, 0, size, size);
  const count = 14;
  const side = size / count;
  for (let row = 0; row < count; row += 1) {
    for (let column = 0; column < count; column += 1) {
      const pointX = (column + (row % 2) * 0.5) * side;
      const light = 0.86 + random() * 0.24;
      let base = [168, 146, 130];
      if (random() < 0.3) {
        base = [150, 140, 134];
      }
      const inset = side * (0.08 + random() * 0.07);
      const sag = (random() - 0.5) * side * 0.14;
      drawWrapped(pen, size, function draw() {
        pen.fillStyle = ink(base, light);
        pen.beginPath();
        pen.roundRect(pointX + inset, row * side + inset + sag, side - inset * 2, side - inset * 2, side * 0.13);
        pen.fill();
        pen.fillStyle = "rgba(255, 244, 226, 0.2)";
        pen.fillRect(pointX + inset, row * side + inset + sag, side - inset * 2, side * 0.12);
        pen.fillStyle = "rgba(30, 24, 18, 0.3)";
        pen.fillRect(pointX + inset, row * side + side - inset * 1.6 + sag, side - inset * 2, side * 0.1);
      });
    }
  }
  // Sand and dust over whole patches of them, moss only here and there.
  flakes(pen, size, random, { heaps: 11, flakes: 46, reach: 0.2, grain: 0.03, stretch: 1, pick(roll) {
    if (roll() < 0.7) {
      return { base: [158, 138, 116], alpha: 0.3 };
    }
    return { base: [112, 96, 76], alpha: 0.26 };
  } });
  flakes(pen, size, random, { heaps: 3, flakes: 34, reach: 0.11, grain: 0.016, stretch: 1, pick() {
    return { base: [104, 106, 62], alpha: 0.32 };
  } });
  grit(pen, area, random, size * 9, 0.22);
}

// Bare brick, tiling.
function paintBrick(pen, size, random) {
  const area = { left: 0, top: 0, width: size, height: size };
  bricks(pen, area, random, size / 32, 0.95);
  stains(pen, area, random, 16, [40, 36, 32], 0.18, 0.5);
  grit(pen, area, random, size * 6, 0.2);
}

// Asphalt that frost has broken into plates: grit, patches of tar, and a net of
// cracks with light edges.
function paintRoad(pen, size, random) {
  const area = { left: 0, top: 0, width: size, height: size };
  pen.fillStyle = "#77716a";
  pen.fillRect(0, 0, size, size);
  flakes(pen, size, random, { heaps: 12, flakes: 26, reach: 0.2, grain: 0.05, stretch: 1, pick(roll) {
    if (roll() < 0.5) {
      return { base: [92, 84, 76], alpha: 0.2 };
    }
    return { base: [142, 132, 118], alpha: 0.18 };
  } });
  // The plates: a grid of corners pushed about, joined to their neighbours.
  const count = 5;
  const corners = [];
  for (let index = 0; index < count * count; index += 1) {
    corners.push([(index % count + 0.5 + (random() - 0.5) * 0.8) * size / count, (Math.floor(index / count) + 0.5 + (random() - 0.5) * 0.8) * size / count]);
  }
  for (let index = 0; index < corners.length; index += 1) {
    const column = index % count;
    const row = Math.floor(index / count);
    for (const step of [[1, 0], [0, 1]]) {
      if (random() < 0.14) {
        continue;
      }
      const other = corners[((row + step[1]) % count) * count + ((column + step[0]) % count)];
      const from = corners[index];
      let toX = other[0];
      let toY = other[1];
      if (column + step[0] >= count) {
        toX = toX + size;
      }
      if (row + step[1] >= count) {
        toY = toY + size;
      }
      const line = [from];
      for (let bend = 1; bend < 6; bend += 1) {
        line.push([from[0] + (toX - from[0]) * bend / 6 + (random() - 0.5) * size * 0.028, from[1] + (toY - from[1]) * bend / 6 + (random() - 0.5) * size * 0.028]);
      }
      line.push([toX, toY]);
      const wide = size * (0.003 + random() * 0.006);
      drawWrapped(pen, size, function draw() {
        for (const pass of [["rgba(176, 164, 146, 0.4)", wide * 2.6, 0.9], ["rgba(24, 21, 18, 0.9)", wide, 0]]) {
          pen.strokeStyle = pass[0];
          pen.lineWidth = pass[1];
          pen.beginPath();
          for (const place of line) {
            pen.lineTo(place[0] + pass[2], place[1] + pass[2]);
          }
          pen.stroke();
        }
      });
    }
  }
  for (let line = 0; line < 9; line += 1) {
    crack(pen, random, size * (0.15 + random() * 0.7), size * (0.15 + random() * 0.7), random() * 6.3, size * 0.16, size * 0.002);
  }
  grit(pen, area, random, size * 22, 0.3);
}

// Old boards that run up the picture, with their grain, gaps and nails.
function paintPlanks(pen, size, random) {
  const area = { left: 0, top: 0, width: size, height: size };
  const boards = 10;
  const width = size / boards;
  for (let board = 0; board < boards; board += 1) {
    const light = 0.78 + random() * 0.4;
    pen.fillStyle = ink([150, 132, 106], light);
    pen.fillRect(board * width, 0, width + 1, size);
    for (let line = 0; line < 9; line += 1) {
      pen.fillStyle = ink([62, 48, 34], 1, 0.1 + random() * 0.2);
      pen.fillRect((board + 0.08 + random() * 0.84) * width, 0, width * (0.02 + random() * 0.05), size);
    }
    const joint = random() * size;
    pen.fillStyle = "rgba(20, 15, 10, 0.85)";
    pen.fillRect(board * width, joint, width, size * 0.006);
    for (const nail of [0.28, 0.72]) {
      pen.fillRect((board + nail) * width, joint + size * 0.018, size * 0.006, size * 0.006);
      pen.fillRect((board + nail) * width, joint - size * 0.022, size * 0.006, size * 0.006);
    }
    pen.fillRect(board * width, 0, width * 0.09, size);
    pen.fillStyle = "rgba(255, 236, 200, 0.16)";
    pen.fillRect((board + 0.09) * width, 0, width * 0.06, size);
  }
  stains(pen, area, random, 26, [58, 48, 36], 0.16, 0.4);
  grit(pen, area, random, size * 8, 0.2);
}

// Broken stone, tiling: facets that catch the light or lie in shade, cracks that
// branch, chips and lichen. Its light and dark also serve as its relief.
function paintRock(pen, size, random) {
  const area = { left: 0, top: 0, width: size, height: size };
  pen.fillStyle = "#8b8274";
  pen.fillRect(0, 0, size, size);
  for (let facet = 0; facet < 150; facet += 1) {
    const middleX = random() * size;
    const middleY = random() * size;
    const reach = size * (0.03 + random() * random() * 0.15);
    const turn = random() * 6.3;
    const corners = [];
    const count = 4 + Math.floor(random() * 3);
    for (let index = 0; index < count; index += 1) {
      const angle = turn + ((index + random() * 0.6) / count) * Math.PI * 2;
      corners.push([middleX + Math.cos(angle) * reach * 1.4, middleY + Math.sin(angle) * reach * (0.5 + random() * 0.5)]);
    }
    let base = [176, 164, 144];
    if (random() < 0.5) {
      base = [82, 75, 66];
    }
    const alpha = 0.12 + random() * 0.26;
    drawWrapped(pen, size, function draw() {
      trace(pen, corners);
      pen.fillStyle = ink(base, 0.9 + alpha * 0.5, alpha);
      pen.fill();
      // The edge that catches the light, and the shade under it.
      pen.lineWidth = size * 0.007;
      pen.strokeStyle = "rgba(222, 210, 188, 0.1)";
      pen.beginPath();
      pen.moveTo(corners[0][0], corners[0][1]);
      pen.lineTo(corners[1][0], corners[1][1]);
      pen.lineTo(corners[2][0], corners[2][1]);
      pen.stroke();
      pen.strokeStyle = "rgba(30, 26, 21, 0.16)";
      pen.beginPath();
      pen.moveTo(corners[2][0], corners[2][1]);
      pen.lineTo(corners[3][0], corners[3][1]);
      pen.stroke();
    });
  }
  for (let line = 0; line < 15; line += 1) {
    crack(pen, random, size * (0.12 + random() * 0.76), size * (0.12 + random() * 0.76), random() * 6.3, size * (0.12 + random() * 0.14), size * (0.003 + random() * 0.005));
  }
  flakes(pen, size, random, { heaps: 9, flakes: 22, reach: 0.12, grain: 0.012, stretch: 1, pick(roll) {
    if (roll() < 0.6) {
      return { base: [186, 180, 156], alpha: 0.26 };
    }
    return { base: [58, 52, 44], alpha: 0.4 };
  } });
  grit(pen, area, random, size * 18, 0.34);
}

// Paints all surfaces, in the order of SURFACE. `breathe` gives the page a
// break between them.
export async function paintSurfaces(THREE, quality, random, breathe) {
  let sizes = [2048, 512, 512, 512, 512, 256, 512, 256, 512];
  if (quality === "medium") {
    sizes = [1024, 512, 512, 256, 512, 256, 512, 256, 512];
  } else if (quality === "low") {
    sizes = [512, 256, 256, 128, 256, 128, 256, 128, 256];
  }
  const surfaces = [];
  const painters = [paintFronts, paintMetal, paintConcrete, paintRoofing, paintCobbles, paintBrick, paintRoad, paintPlanks, paintRock];
  for (let index = 0; index < painters.length; index += 1) {
    surfaces.push(paintSurface(THREE, sizes[index], function paint(pen, size) {
      painters[index](pen, size, random);
    }));
    await breathe();
  }
  return surfaces;
}

/* ------------------------------------------------------------------ */
/* Age                                                                  */
/* ------------------------------------------------------------------ */

// What a hundred years left on everything a builder makes, laid over the
// pictures by where a place is in the world, so that no two walls are alike:
// soot and ivy on the fronts, moss on whatever looks up, and dust, leaves,
// cracks and what is left of the asphalt on the cobbles. AGE_PLAIN (low) keeps
// the big patches and leaves out what is finer than a hand.
const AGE_HEAD = `
  varying vec3 agePlace;
  varying vec3 ageFacing;
  float ageHash(vec2 place) {
    vec3 mixed = fract(vec3(place.xyx) * 0.1031);
    mixed += dot(mixed, mixed.yzx + 33.33);
    return fract((mixed.x + mixed.y) * mixed.z);
  }
  float ageNoise(vec2 place) {
    vec2 cell = floor(place);
    vec2 blend = fract(place);
    blend = blend * blend * (3.0 - 2.0 * blend);
    return mix(mix(ageHash(cell), ageHash(cell + vec2(1.0, 0.0)), blend.x), mix(ageHash(cell + vec2(0.0, 1.0)), ageHash(cell + vec2(1.0, 1.0)), blend.x), blend.y);
  }
  float ageCloud(vec2 place) {
    #ifdef AGE_PLAIN
      return ageNoise(place) * 0.7 + ageNoise(place * 2.7 + 5.0) * 0.3;
    #else
      return ageNoise(place) * 0.55 + ageNoise(place * 2.3 + 5.0) * 0.28 + ageNoise(place * 5.1 + 11.0) * 0.17;
    #endif
  }
  // The cobbles of streets and squares, seen from above.
  vec3 agePaving(vec3 paint, vec2 place, float nearShare) {
    float stone = smoothstep(0.1, 0.3, dot(paint, vec3(0.33)));
    float grain = ageNoise(place * 9.0);
    vec3 worn = mix(vec3(dot(paint, vec3(0.33))) * vec3(1.1, 0.98, 0.84), paint, 0.5);
    float moss = smoothstep(0.44, 0.66, ageCloud(place * 0.21 + 20.0));
    worn = mix(worn, vec3(0.066, 0.066, 0.018) * (0.6 + 0.9 * grain), moss * mix(0.97, 0.5, stone));
    float dust = smoothstep(0.42, 0.72, ageCloud(place * 0.13 + 3.0));
    worn = mix(worn, vec3(0.15, 0.1, 0.055) * (0.7 + 0.6 * grain), dust * 0.6);
    // The asphalt that once lay on top, broken off in ragged sheets.
    float sheet = ageNoise(place * 0.13 + 61.0) + (ageNoise(place * 0.9) - 0.5) * 0.34 + (ageNoise(place * 3.4) - 0.5) * 0.12;
    float hasSheet = smoothstep(0.62, 0.635, sheet);
    float rim = hasSheet * (1.0 - smoothstep(0.635, 0.66, sheet));
    vec3 asphalt = vec3(0.112, 0.1, 0.086) * (0.72 + 0.56 * ageNoise(place * 2.6 + 7.0)) * (0.8 + 0.4 * grain);
    asphalt = mix(asphalt, vec3(0.15, 0.11, 0.065), dust * 0.5);
    worn = mix(worn, asphalt * (1.0 + 0.7 * rim), hasSheet);
    worn *= 1.0 - 0.36 * smoothstep(0.595, 0.62, sheet) * (1.0 - hasSheet);
    #ifndef AGE_PLAIN
      // Cracks in the asphalt, where frost has got in.
      vec2 bent = place + 0.5 * vec2(ageNoise(place * 2.1), ageNoise(place * 2.1 + 9.0));
      float split = min(abs(ageNoise(bent * 0.9) - 0.5), abs(ageNoise(bent * 1.5 + 17.0) - 0.5) + 0.01);
      worn *= 1.0 - 0.7 * nearShare * hasSheet * (1.0 - smoothstep(0.004, 0.017, split));
      // Fallen leaves, blown together in some corners.
      vec2 leafCell = floor(place * 4.2);
      float chance = ageHash(leafCell + 3.0);
      float heap = smoothstep(0.42, 0.72, ageCloud(place * 0.27 + 44.0));
      if (chance < 0.1 + heap * 0.62) {
        float turn = chance * 90.0;
        vec2 spot = fract(place * 4.2) - 0.5 + 0.24 * vec2(cos(turn * 3.0), sin(turn * 2.0));
        spot = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * spot;
        float leaf = 1.0 - smoothstep(0.13, 0.17, length(spot * vec2(1.0, 1.8)));
        worn = mix(worn, mix(vec3(0.62, 0.42, 0.06), vec3(0.24, 0.12, 0.03), fract(chance * 37.0)), leaf * nearShare);
      }
      // Shallow puddles in the mud, dark with a little sky in them.
      float puddle = smoothstep(0.69, 0.71, ageCloud(place * 0.17 + 131.0));
      worn = mix(worn, vec3(0.085, 0.09, 0.095), puddle * 0.75);
    #endif
    return worn;
  }
  // Asphalt: sand along its cracks and grass that has crept in from the sides.
  vec3 ageRoad(vec3 paint, vec2 place, float nearShare) {
    float grain = mix(0.5, ageNoise(place * 7.0), nearShare);
    float dust = smoothstep(0.45, 0.75, ageCloud(place * 0.16 + 3.0));
    vec3 worn = mix(paint, vec3(0.24, 0.17, 0.11) * (0.6 + 0.8 * grain), dust * 0.6);
    float grown = smoothstep(0.6, 0.68, ageCloud(place * 0.23 + 57.0) + (grain - 0.5) * 0.12);
    worn = mix(worn, mix(vec3(0.05, 0.05, 0.016), vec3(0.17, 0.15, 0.05), grain), grown * 0.85);
    return worn * (0.86 + 0.3 * ageNoise(place * 0.7 + 21.0));
  }
  // Fronts and bare brick: soot in tongues, and ivy that hangs and climbs.
  vec3 ageWall(vec3 paint, vec2 place, float nearShare) {
    float soot = smoothstep(0.5, 0.74, ageCloud(place * vec2(0.17, 0.065) + 40.0));
    vec3 worn = paint * mix(vec3(1.05, 0.99, 0.9), vec3(0.24, 0.24, 0.26), soot * 0.8);
    float damp = smoothstep(0.5, 0.75, ageCloud(place * vec2(0.4, 0.09) + 90.0));
    worn *= mix(vec3(1.0), vec3(0.6, 0.64, 0.5), damp * 0.7);
    float leaves = mix(0.5, ageNoise(place * 8.0) * 0.6 + ageNoise(place * 19.0) * 0.4, nearShare);
    float climb = ageCloud(place * vec2(0.13, 0.05) + 7.0) + (ageNoise(place * vec2(1.1, 0.5)) - 0.5) * 0.13 + (leaves - 0.5) * 0.09;
    // It leaves the panes of the windows open longest.
    float glass = 1.0 - smoothstep(0.012, 0.05, dot(paint, vec3(0.33)));
    float ivy = smoothstep(0.6, 0.62, climb - glass * 0.09);
    worn *= 1.0 - 0.5 * smoothstep(0.575, 0.6, climb) * (1.0 - ivy);
    vec3 green = mix(vec3(0.02, 0.032, 0.01), vec3(0.15, 0.18, 0.05), leaves * leaves * 1.5) * (0.7 + 0.6 * ageNoise(place * 0.6 + 30.0));
    return mix(worn, green, ivy);
  }
  // Rock: broad stains, thick moss on what looks up, wet and dark at the stream.
  // The share of moss it may carry is grown, 0 to 1.
  vec3 ageRock(vec3 paint, vec3 place, float upward, float grown, float nearShare) {
    vec2 across = place.xz + place.y * vec2(0.37, 0.29);
    float stain = ageCloud(across * 0.42 + 9.0);
    vec3 worn = paint * mix(vec3(0.62, 0.6, 0.58), vec3(1.16, 1.12, 1.02), stain);
    float grain = mix(0.5, ageNoise(across * 9.0) * 0.6 + ageNoise(across * 23.0) * 0.4, nearShare);
    float reach = upward * 0.9 + (ageCloud(across * 0.8 + 31.0) - 0.5) * 1.1 + (dot(paint, vec3(0.33)) - 0.24) * 0.5 + (grain - 0.5) * 0.34;
    float moss = smoothstep(1.02 - grown * 0.62, 1.24 - grown * 0.62, reach);
    vec3 green = mix(vec3(0.045, 0.058, 0.01), vec3(0.27, 0.27, 0.06), grain * grain * 1.5) * (0.7 + 0.6 * ageNoise(across * 0.7 + 3.0));
    worn = mix(worn, green, moss * 0.94);
    return worn * (1.0 - 0.5 * (1.0 - smoothstep(0.05, 0.6, place.y)));
  }
  // Roofs, ledges and tops: moss where rain stays.
  vec3 ageTop(vec3 paint, vec2 place, float upward, float isGrown, float nearShare) {
    float grain = mix(0.5, ageNoise(place * 7.0), nearShare);
    float moss = smoothstep(0.5, 0.66, ageCloud(place * 0.19 + 13.0) + 0.1 * isGrown + (grain - 0.5) * 0.1) * smoothstep(0.3, 0.7, upward);
    vec3 worn = paint * mix(1.0, 0.55, smoothstep(0.52, 0.75, ageCloud(place * 0.31 + 70.0)));
    return mix(worn, mix(vec3(0.04, 0.045, 0.016), vec3(0.14, 0.135, 0.05), grain), moss * mix(0.62, 0.88, isGrown));
  }
`;
const AGE_BODY = `
  vec3 ageNormal = normalize(ageFacing);
  // Fine marks go once they are smaller than a dot of the picture.
  float ageNear = 1.0 - smoothstep(0.03, 0.12, max(length(dFdx(agePlace)), length(dFdy(agePlace))));
  if (abs(surfacePlace.z - 4.0) < 0.5) {
    surfaceColour = agePaving(surfaceColour, agePlace.xz, ageNear);
  } else if (abs(surfacePlace.z - 6.0) < 0.5) {
    surfaceColour = ageRoad(surfaceColour, agePlace.xz, ageNear);
  } else if (surfacePlace.z > 7.5) {
    surfaceColour = ageRock(surfaceColour, agePlace, ageNormal.y, surfacePlace.x, ageNear);
  } else if (surfacePlace.z > 6.5) {
    surfaceColour *= 0.62 + 0.6 * ageCloud(agePlace.xz * 0.5 + agePlace.y * 0.3);
  } else if (abs(ageNormal.y) > 0.3) {
    surfaceColour = ageTop(surfaceColour, agePlace.xz, abs(ageNormal.y), step(2.5, surfacePlace.z), ageNear);
  } else if (surfacePlace.z < 0.5 || surfacePlace.z > 4.5) {
    surfaceColour = ageWall(surfaceColour, vec2(dot(agePlace.xz, vec2(-ageNormal.z, ageNormal.x)), agePlace.y), ageNear);
  }
`;

// Lays the picture of the rock on from the side a place looks to, blended where
// it turns, so that it is never drawn out into smears.
const ROCK_PAINT = `
  vec3 rockPlace = agePlace * 0.34;
  vec3 rockRight = dFdx(rockPlace);
  vec3 rockUp = dFdy(rockPlace);
  if (surfacePlace.z > 7.5) {
    vec3 rockSides = abs(normalize(ageFacing));
    #ifdef AGE_PLAIN
      rockSides = step(max(rockSides.yzx, rockSides.zxy), rockSides);
    #else
      rockSides = rockSides * rockSides * rockSides * rockSides;
    #endif
    rockSides /= max(0.0001, rockSides.x + rockSides.y + rockSides.z);
    surfaceColour = vec3(0.0);
    if (rockSides.x > 0.02) { surfaceColour += rockSides.x * textureGrad(rockMap, rockPlace.zy, rockRight.zy, rockUp.zy).rgb; }
    if (rockSides.y > 0.02) { surfaceColour += rockSides.y * textureGrad(rockMap, rockPlace.xz + 0.37, rockRight.xz, rockUp.xz).rgb; }
    if (rockSides.z > 0.02) { surfaceColour += rockSides.z * textureGrad(rockMap, rockPlace.xy + 0.71, rockRight.xy, rockUp.xy).rgb; }
  }
`;

/* ------------------------------------------------------------------ */
/* Materials                                                            */
/* ------------------------------------------------------------------ */

// Gives rock its relief: its light and dark count as heights, and the light falls
// on them accordingly. Each dot looks at its two neighbours on the picture, or the
// relief would fall apart into little squares.
const ROCK_RELIEF = `
  #include <normal_fragment_maps>
  #ifndef AGE_PLAIN
    vec3 bumpRight = dFdx(-vViewPosition);
    vec3 bumpUp = dFdy(-vViewPosition);
    if (surfacePlace.z > 7.5) {
      vec3 bumpSides = abs(ageFacing);
      vec2 bumpSpot = rockPlace.xy + 0.71;
      vec2 bumpAcross = rockRight.xy;
      vec2 bumpAlong = rockUp.xy;
      if (bumpSides.y > max(bumpSides.x, bumpSides.z)) {
        bumpSpot = rockPlace.xz + 0.37;
        bumpAcross = rockRight.xz;
        bumpAlong = rockUp.xz;
      } else if (bumpSides.x > bumpSides.z) {
        bumpSpot = rockPlace.zy;
        bumpAcross = rockRight.zy;
        bumpAlong = rockUp.zy;
      }
      float bumpHere = dot(textureGrad(rockMap, bumpSpot, bumpAcross * 2.0, bumpAlong * 2.0).rgb, vec3(0.33));
      vec2 bumpSlope = vec2(
        dot(textureGrad(rockMap, bumpSpot + bumpAcross, bumpAcross * 2.0, bumpAlong * 2.0).rgb, vec3(0.33)) - bumpHere,
        dot(textureGrad(rockMap, bumpSpot + bumpAlong, bumpAcross * 2.0, bumpAlong * 2.0).rgb, vec3(0.33)) - bumpHere);
      vec3 bumpFirst = cross(bumpUp, normal);
      vec3 bumpSecond = cross(normal, bumpRight);
      float bumpSize = dot(bumpRight, bumpFirst);
      vec3 bumpLean = sign(bumpSize) * (bumpSlope.x * bumpFirst + bumpSlope.y * bumpSecond);
      normal = normalize(max(abs(bumpSize), 0.0000001) * normal - 0.11 * ageNear * bumpLean);
    }
  #endif
`;

// Thins the haze over a material the way the game does: near houses keep their
// colours, far ones go blue but never vanish. Mist lies in the low places far
// off and where the falls come down, and toward the sun the haze is warm.
// `rain` is a uniform, 0 to 1.
export function addAir(material, rain, name) {
  const earlier = material.onBeforeCompile;
  material.onBeforeCompile = function addAirShader(shader, renderer) {
    earlier.call(material, shader, renderer);
    shader.uniforms.airRain = rain;
    shader.fragmentShader = "uniform float airRain;\n" + shader.fragmentShader.replace("#include <fog_fragment>", [
      "#ifdef USE_FOG",
      "  float airAmount = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);",
      "  // The haze lies low: from up in the air the woods stay green.",
      "  float airHigh = smoothstep(16.0, 55.0, cameraPosition.y);",
      "  float airMost = mix(0.1, mix(0.44, 0.2, airHigh), smoothstep(45.0, 240.0, vFogDepth)) + 0.12 * airRain;",
      "  // Where this place is, from the eye.",
      "  vec3 airWay = (vec4(-vViewPosition, 0.0) * viewMatrix).xyz;",
      "  vec3 airPlace = cameraPosition + airWay;",
      "  float airLow = (1.0 - smoothstep(4.0, 30.0, airPlace.y)) * smoothstep(170.0, 420.0, vFogDepth) * 0.1;",
      "  vec3 airFalls = (airPlace - vec3(186.0, 7.0, -24.0)) / vec3(26.0, 13.0, 38.0);",
      "  airLow += 0.4 * exp(-dot(airFalls, airFalls)) * smoothstep(12.0, 60.0, vFogDepth);",
      "  float airWarm = pow(max(0.0, dot(normalize(airWay), vec3(0.79, 0.35, 0.5))), 3.0) * (1.0 - airRain);",
      "  vec3 airColour = fogColor * mix(vec3(0.84, 0.88, 0.95), vec3(1.1, 1.02, 0.92), airWarm);",
      "  float airGlow = 0.2 * airWarm * smoothstep(15.0, 110.0, vFogDepth);",
      "  gl_FragColor.rgb = mix(gl_FragColor.rgb, airColour, clamp(min(airAmount, airMost) + airLow + airGlow, 0.0, 0.8));",
      "#endif",
    ].join("\n"));
  };
  material.customProgramCacheKey = function cacheKey() {
    return "explore-edz-air-" + name;
  };
  return material;
}

// The material of everything a builder makes: all the surfaces in one draw
// call, picked by the third number of each corner's `surface`.
export function makeTownMaterial(THREE, { surfaces, quality, wetness }) {
  const options = { color: "#ffffff", vertexColors: true, side: THREE.DoubleSide };
  let material = null;
  if (quality === "high") {
    material = new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.94, metalness: 0 }, options));
  } else {
    material = new THREE.MeshLambertMaterial(options);
  }
  material.userData.surfaces = surfaces;
  if (quality === "low") {
    material.defines = Object.assign({ AGE_PLAIN: "" }, material.defines);
  }
  material.onBeforeCompile = function addSurfaces(shader) {
    const heads = [AGE_HEAD, "varying vec3 surfacePlace;", "uniform float surfaceWetness;"];
    // The slopes are worked out before the choice, or the wrong size of
    // picture would be read along the joints.
    const body = ["vec2 slopeX = dFdx(surfacePlace.xy);", "vec2 slopeY = dFdy(surfacePlace.xy);", "vec3 surfaceColour = vec3(1.0);"];
    for (let index = 0; index < surfaces.length; index += 1) {
      shader.uniforms["surfaceMap" + index] = { value: surfaces[index] };
      heads.push("uniform sampler2D surfaceMap" + index + ";");
      if (index === SURFACE.rock) {
        body.push(ROCK_PAINT.replaceAll("rockMap", "surfaceMap" + index));
        continue;
      }
      body.push("if (abs(surfacePlace.z - " + index + ".0) < 0.5) { surfaceColour = textureGrad(surfaceMap" + index + ", surfacePlace.xy, slopeX, slopeY).rgb; }");
    }
    body.push(AGE_BODY);
    body.push("diffuseColor.rgb *= surfaceColour * (1.0 - 0.3 * surfaceWetness);");
    shader.uniforms.surfaceWetness = wetness;
    shader.vertexShader = "attribute vec3 surface;\nvarying vec3 surfacePlace;\nvarying vec3 agePlace;\nvarying vec3 ageFacing;\n" + shader.vertexShader
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nsurfacePlace = surface;\nagePlace = position;\nageFacing = normal;");
    shader.fragmentShader = heads.join("\n") + "\n" + shader.fragmentShader.replace("#include <map_fragment>", body.join("\n")).replace("#include <normal_fragment_maps>", ROCK_RELIEF.replaceAll("rockMap", "surfaceMap" + SURFACE.rock));
  };
  return addAir(material, wetness, "town-" + quality);
}

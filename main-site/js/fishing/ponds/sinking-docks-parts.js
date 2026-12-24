// Fishing: where things stand in the view of the Sinking Docks, and the painted steel
// close to the player (see ponds/sinking-docks.js): the white tower's wall, the red
// hull, the netting underfoot and the cargo.
//
// The far rigs and the Arcology's dome are painted by the other sinking-docks files on
// canvases, in the places of a drawing 1920 wide and 1080 high: the view over the sea
// from the edge of the Stormvogel (see scene-paintings.js). Colours are written as they
// should look on the screen.

import { drawLine, fillShape, makeShot } from "../scene-paintings.js";
import { cutTo, drawBroken, layDirt, paintWall, writeOnWall } from "./sinking-docks-steel.js";

// Turns a place in the drawing, and how far out it is, into one in the world.
// The pitch is the same as `cameraPitch` in the look file.
export const placeInShot = makeShot({ pitch: -0.05, width: 1920, height: 1080, scale: 0.62, middle: 930, seaLine: 800, seaShare: 0.44 });

/* ------------------------------------------------------------------ */
/* The white tower                                                      */
/* ------------------------------------------------------------------ */

// A seam that never quite breaks off: thin and even, with darker stretches in it.
function drawSeam(pen, random, from, to, width, ink, cover) {
  drawLine(pen, [from, to], width * 0.7, "rgba(" + ink + ", " + cover * 0.5 + ")");
  drawBroken(pen, random, from, to, width, ink, cover, 0.35);
}

// The upright folds of the tower's sheets, soft and uneven, with olive dirt that has
// gathered in the hollows between them.
function paintFolds(pen, random, wide, tall) {
  const pitch = 0.4;
  const slices = 8;
  for (let fold = 0; fold < wide / pitch; fold += 1) {
    const depth = 0.6 + random() * 0.6;
    for (let slice = 0; slice < slices; slice += 1) {
      const wave = Math.sin((slice / slices) * Math.PI * 2);
      let ink = "rgba(255, 255, 232, " + (wave * 0.13 * depth).toFixed(3) + ")";
      if (wave < 0) {
        ink = "rgba(112, 116, 62, " + (-wave * 0.15 * depth).toFixed(3) + ")";
      }
      pen.fillStyle = ink;
      pen.fillRect((fold + slice / slices) * pitch, 0, pitch / slices + 0.004, tall);
    }
    // Dirt sits in the hollow for part of the way down, in soft patches.
    for (let patch = 0; patch < 5; patch += 1) {
      const middle = random() * tall;
      const long = 0.3 + random() * 1.3;
      const across = (fold + 0.76 + (random() - 0.5) * 0.24) * pitch;
      const half = 0.03 + random() * 0.09;
      pen.save();
      pen.translate(across, middle);
      pen.scale(half, long);
      const cloud = pen.createRadialGradient(0, 0, 0, 0, 0, 1);
      cloud.addColorStop(0, "rgba(112, 110, 44, " + (0.08 + random() * 0.26).toFixed(3) + ")");
      cloud.addColorStop(1, "rgba(112, 110, 44, 0)");
      pen.fillStyle = cloud;
      pen.fillRect(-1, -1, 2, 2);
      pen.restore();
    }
  }
}

// A dark band of windows round the tower: a deep frame with shade under its upper
// edge, rounded panes that mirror a dim room, and dirt that has run down from it.
// `band` is [lowest, highest] in metres up, `right` where it ends.
function paintWindows(pen, random, tall, band, right, corner) {
  const top = tall - band[1];
  const deep = band[1] - band[0];
  pen.fillStyle = "#14150b";
  pen.fillRect(0, top, right, deep);
  let across = 0.06;
  while (across < right - 0.3) {
    const wide = Math.min(right - 0.08 - across, 0.84 + random() * 0.05);
    const left = across + 0.03;
    const pane = [[left + 0.07, top + deep * 0.2], [left + wide - 0.07, top + deep * 0.2], [left + wide - 0.018, top + deep * 0.25], [left + wide, top + deep * 0.36], [left + wide, top + deep * 0.76], [left + wide - 0.018, top + deep * 0.87], [left + wide - 0.07, top + deep * 0.92], [left + 0.07, top + deep * 0.92], [left + 0.018, top + deep * 0.87], [left, top + deep * 0.76], [left, top + deep * 0.36], [left + 0.018, top + deep * 0.25]];
    // The frame of the pane, then the glass: brown indoors, teal where it mirrors the sky.
    pen.strokeStyle = "rgba(112, 102, 54, 0.7)";
    pen.lineWidth = 0.03;
    fillShape(pen, pane, "#211f10");
    pen.stroke();
    const glass = pen.createLinearGradient(left, top, left + wide * 0.5, top + deep);
    let light = "rgba(66, 59, 27, 0.75)";
    if (across > corner + 1.4) {
      light = "rgba(58, 90, 78, 0.8)";
    }
    glass.addColorStop(0, "rgba(16, 17, 9, 0.9)");
    glass.addColorStop(0.55, "rgba(44, 42, 22, 0.6)");
    glass.addColorStop(1, light);
    fillShape(pen, pane, glass);
    drawBroken(pen, random, [left, top + deep * 0.84], [left + wide, top + deep * 0.84], 0.018, "188, 190, 138", 0.4, 0.2);
    across += wide + 0.05;
  }
  const under = pen.createLinearGradient(0, top, 0, top + deep * 0.4);
  under.addColorStop(0, "rgba(8, 9, 4, 0.85)");
  under.addColorStop(1, "rgba(8, 9, 4, 0)");
  pen.fillStyle = under;
  pen.fillRect(0, top, right, deep * 0.4);
  // Soot and rust below the sill.
  for (let run = 0; run < 70; run += 1) {
    const at = random() * right;
    const long = 0.08 + random() * random() * 0.9;
    const shade = pen.createLinearGradient(0, top + deep, 0, top + deep + long);
    shade.addColorStop(0, "rgba(88, 80, 34, " + (0.1 + random() * 0.4).toFixed(3) + ")");
    shade.addColorStop(1, "rgba(88, 80, 34, 0)");
    pen.fillStyle = shade;
    pen.fillRect(at, top + deep, 0.012 + random() * random() * 0.09, long);
  }
}

// The seams, hinges, hatches and bolts of the tower, each with the rust it has shed.
function paintFittings(pen, random, wide, tall, corner, heights) {
  const ink = "62, 58, 28";
  // Upright seams that swell and thin, with a pale edge beside them.
  for (const across of [corner - 3.0, corner - 0.02, corner + 4.6, corner + 9.4]) {
    drawSeam(pen, random, [across, 0], [across, tall], 0.034, "88, 66, 30", 0.95);
  }
  // Strips of hinges across the round corner; single seams across the front.
  for (const up of heights.seams) {
    const down = tall - up;
    pen.fillStyle = "rgba(196, 198, 146, 0.8)";
    pen.fillRect(corner - 2.96, down, 2.92, 0.075);
    drawSeam(pen, random, [corner - 2.96, down], [corner - 0.04, down], 0.02, ink, 0.9);
    drawSeam(pen, random, [corner - 2.96, down + 0.08], [corner - 0.04, down + 0.08], 0.028, ink, 0.95);
    for (const at of [corner - 2.9, corner - 2.62, corner - 0.52, corner - 0.26]) {
      pen.fillStyle = "rgba(" + ink + ", 0.85)";
      pen.fillRect(at, down + 0.005, 0.15, 0.065);
      pen.fillStyle = "rgba(222, 220, 172, 0.9)";
      pen.fillRect(at + 0.02, down + 0.012, 0.1, 0.03);
    }
    drawSeam(pen, random, [corner, down + 0.5], [wide, down + 0.5], 0.024, ink, 0.75);
    for (let at = corner + 0.95; at < wide; at += 3.4) {
      pen.fillStyle = "rgba(214, 212, 164, 0.95)";
      pen.fillRect(at, down + 0.46, 0.15, 0.13);
      pen.strokeStyle = "rgba(" + ink + ", 0.8)";
      pen.lineWidth = 0.016;
      pen.strokeRect(at, down + 0.46, 0.15, 0.13);
      pen.fillStyle = "rgba(" + ink + ", 0.9)";
      pen.fillRect(at + 0.05, down + 0.5, 0.05, 0.05);
    }
  }
  // Bolts in rows that are not quite straight, some of them weeping rust.
  for (const across of [corner - 2.78, corner - 1.9, corner - 0.5, corner + 0.32, corner + 2.4, corner + 4.4, corner + 7]) {
    let up = 1.3 + random() * 0.3;
    while (up < tall) {
      const place = [across + (random() - 0.5) * 0.03, tall - up];
      if (random() < 0.3) {
        const long = 0.1 + random() * 0.4;
        const rust = pen.createLinearGradient(0, place[1], 0, place[1] + long);
        rust.addColorStop(0, "rgba(120, 84, 34, 0.55)");
        rust.addColorStop(1, "rgba(120, 84, 34, 0)");
        pen.fillStyle = rust;
        pen.fillRect(place[0] - 0.018, place[1], 0.036, long);
      }
      pen.fillStyle = "rgba(" + ink + ", 0.8)";
      pen.beginPath();
      pen.arc(place[0], place[1], 0.022, 0, Math.PI * 2);
      pen.fill();
      up += 0.44 + random() * 0.32;
    }
  }
  // Hatches, sunk into the wall: dark above and on the left, pale below.
  for (const hatch of [[corner + 0.35, 4.75, 0.24, 0.42], [corner - 2.85, 3.3, 0.16, 0.18], [corner + 5.2, 3.2, 0.9, 1.7], [corner + 0.4, 1.0, 0.24, 0.4]]) {
    const [left, up, across, down] = hatch;
    const top = tall - up;
    fillShape(pen, [[left, top], [left + across, top], [left + across, top + down], [left, top + down]], "rgba(150, 148, 92, 0.2)");
    drawSeam(pen, random, [left, top], [left + across, top], 0.036, ink, 0.9);
    drawSeam(pen, random, [left, top], [left, top + down], 0.036, ink, 0.9);
    drawSeam(pen, random, [left + across, top], [left + across, top + down], 0.024, ink, 0.7);
    drawBroken(pen, random, [left, top + down], [left + across, top + down], 0.03, "250, 250, 216", 0.8, 0.2);
    pen.fillStyle = "rgba(" + ink + ", 0.8)";
    pen.fillRect(left + across * 0.8, top + down * 0.5, 0.03, 0.07);
  }
}

// The tower's painted number and name, flaked away in places so that the wall shows
// through. `left` and `top` are its corner in metres, `unit` the points in a metre.
function paintNumber(pen, random, wear, left, top, unit) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(2.8 * unit);
  canvas.height = Math.ceil(3.2 * unit);
  const ink = canvas.getContext("2d");
  ink.setTransform(unit, 0, 0, unit, 0, 0);
  ink.fillStyle = "rgba(48, 50, 30, 0.88)";
  ink.font = "bold 2.6px 'Arial Narrow', Arial, sans-serif";
  ink.fillText("02", 0.1, 2.3, 2.2);
  ink.font = "bold 0.5px 'Arial Narrow', Arial, sans-serif";
  ink.fillText("STORMVOGEL", 0.1, 3, 2.3);
  // What is taken away here leaves the wall under it as it was.
  ink.globalCompositeOperation = "destination-out";
  layDirt(ink, random, wear.scour, 0.8, 0.012, 2);
  layDirt(ink, random, wear.rust, 0.9, 0.006, 1.6);
  for (let chip = 0; chip < 200; chip += 1) {
    ink.fillStyle = "rgba(0, 0, 0, " + (0.4 + random() * 0.6).toFixed(2) + ")";
    ink.beginPath();
    ink.ellipse(random() * 2.8, random() * 3.2, 0.006 + random() * random() * 0.03, 0.008 + random() * random() * 0.06, random() * 0.8 - 0.4, 0, Math.PI * 2);
    ink.fill();
  }
  pen.drawImage(canvas, left, top, canvas.width / unit, canvas.height / unit);
}

// The Stormvogel's white wall laid out flat, `wide` by `tall` metres: folded white
// sheets run with rust and green, two dark window bands, an olive band and a red line
// at the foot. `corner` is how far along (metres) the round corner ends and the flat
// front starts; `heights` where things are (metres up), with `walk`: the [lowest, first
// place along, last place along] of the walkway that throws its shadow on the wall.
export function paintTowerWall(random, wear, wide, tall, corner, heights, pixels) {
  const canvas = document.createElement("canvas");
  canvas.width = pixels;
  canvas.height = Math.round((pixels * tall) / wide);
  const pen = canvas.getContext("2d");
  const unit = pixels / wide;
  pen.setTransform(unit, 0, 0, unit, 0, 0);
  const sheet = [[0, 0], [wide, 0], [wide, tall], [0, tall]];
  fillShape(pen, sheet, "#d9deb6");
  paintFolds(pen, random, wide, tall);
  layDirt(pen, random, wear.moss, 0.36, 0.022, 2.6);
  layDirt(pen, random, wear.moss, 0.3, 0.01, 1.8);
  layDirt(pen, random, wear.scour, 0.5, 0.016, 1.6);
  layDirt(pen, random, wear.cloud, 0.1, 0.03, 1);
  // It is dirtiest under the roof: soot in blots, and long runs from the edge.
  for (let blot = 0; blot < 60; blot += 1) {
    const across = random() * wide;
    const down = 0.2 + random() * random() * 1.3;
    for (let spot = 0; spot < 16; spot += 1) {
      pen.fillStyle = "rgba(66, 62, 26, " + (0.1 + random() * 0.36).toFixed(3) + ")";
      pen.beginPath();
      pen.ellipse(across + (random() - 0.5) * 0.34, down + (random() - 0.5) * 0.3, 0.004 + random() * random() * 0.03, 0.005 + random() * random() * 0.05, random(), 0, Math.PI * 2);
      pen.fill();
    }
  }
  for (let run = 0; run < 150; run += 1) {
    const across = random() * wide;
    const long = 0.3 + random() * random() * 3.4;
    const shade = pen.createLinearGradient(0, 0, 0, long);
    shade.addColorStop(0, "rgba(92, 86, 38, " + (0.08 + random() * 0.3).toFixed(3) + ")");
    shade.addColorStop(1, "rgba(92, 86, 38, 0)");
    pen.fillStyle = shade;
    pen.fillRect(across, 0, 0.01 + random() * random() * 0.14, long);
  }
  const eaves = pen.createLinearGradient(0, 0, 0, 0.7);
  eaves.addColorStop(0, "rgba(52, 54, 28, 0.6)");
  eaves.addColorStop(1, "rgba(52, 54, 28, 0)");
  pen.fillStyle = eaves;
  pen.fillRect(0, 0, wide, 0.7);
  paintFittings(pen, random, wide, tall, corner, heights);

  paintNumber(pen, random, wear, corner + 6.6, tall - 5.6, unit);

  // The hard shadow of the walkway, cut off at a slant where the sun gets in under it.
  const walk = tall - heights.walk[0];
  cutTo(pen, [[heights.walk[1], walk], [heights.walk[1] + 1.15, walk + 0.62], [heights.walk[2] + 0.8, walk + 0.62], [heights.walk[2] + 0.3, walk]]);
  pen.fillStyle = "rgba(38, 48, 34, 0.72)";
  pen.fillRect(0, walk, wide, 1);
  pen.restore();
  for (const band of heights.bands) {
    paintWindows(pen, random, tall, band, corner + 3.7, corner);
  }

  // The olive band with its uneven upper edge, and the red line, both rubbed by the sea.
  const brim = [[0, tall]];
  for (let across = 0; across <= wide + 0.1; across += 0.07) {
    brim.push([across, tall - heights.olive + (random() - 0.5) * 0.035 + 0.02 * Math.sin(across * 3.1)]);
  }
  brim.push([wide, tall]);
  cutTo(pen, brim);
  fillShape(pen, sheet, "#7a7238");
  pen.fillStyle = "#b32d18";
  pen.fillRect(0, tall - heights.red, wide, heights.red);
  for (let across = 0; across < wide; across += 0.4) {
    pen.fillStyle = "rgba(44, 40, 16, " + (0.08 + random() * 0.14).toFixed(3) + ")";
    pen.fillRect(across + 0.22, tall - heights.olive, 0.13 + random() * 0.05, heights.olive);
  }
  layDirt(pen, random, wear.cloud, 0.55, 0.014, 1);
  layDirt(pen, random, wear.runs, 0.8, 0.012, 1.6);
  layDirt(pen, random, wear.scour, 0.3, 0.009, 1.5);
  layDirt(pen, random, wear.rust, 0.3, 0.009, 1);
  drawBroken(pen, random, [0, tall - heights.red], [wide, tall - heights.red], 0.03, "44, 26, 14", 0.6, 0.3);
  for (const across of [corner - 3.0, corner, corner + 4.6, corner + 9.4]) {
    drawBroken(pen, random, [across, tall - heights.olive], [across, tall], 0.035, "34, 30, 14", 0.8, 0.2);
  }
  for (let scrape = 0; scrape < 160; scrape += 1) {
    const place = [random() * wide, tall - heights.olive * random()];
    drawLine(pen, [place, [place[0] + (random() - 0.5) * 0.03, place[1] + 0.03 + random() * 0.24]], 0.008 + random() * 0.012, "rgba(206, 202, 150, " + (0.1 + random() * 0.4).toFixed(2) + ")");
  }
  const damp = pen.createLinearGradient(0, tall - 0.3, 0, tall);
  damp.addColorStop(0, "rgba(20, 14, 8, 0)");
  damp.addColorStop(1, "rgba(20, 14, 8, 0.5)");
  pen.fillStyle = damp;
  pen.fillRect(0, tall - 0.3, wide, 0.3);
  pen.restore();
  return canvas;
}

/* ------------------------------------------------------------------ */
/* The hull, the deck and the cargo                                     */
/* ------------------------------------------------------------------ */

// A wall of crimson hull plates, dark with slime at the waterline; `name` is
// written along it. Drawn `wide` by `tall` metres.
export function paintHullWall(random, wear, wide, tall, name, pixels) {
  const canvas = document.createElement("canvas");
  canvas.width = pixels;
  canvas.height = Math.round((pixels * tall) / wide);
  const pen = canvas.getContext("2d");
  const unit = pixels / wide;
  pen.setTransform(unit, 0, 0, unit, 0, 0);
  paintWall(pen, random, wear, [[0, 0], [wide, 0], [wide, tall], [0, tall]], "#671812", { plate: [2.2, 0.8], size: 0.011, seam: 0.022, seamInk: "20, 10, 8", cloud: 0.8, runs: 0.9, rust: 0.5, scour: 0.14, foot: 0.3, edge: 0 });
  writeOnWall(pen, name, wide * 0.2, tall * 0.2, tall * 0.23, wide * 0.3, "rgba(182, 172, 140, 0.78)", 0);
  for (let chip = 0; chip < 420; chip += 1) {
    pen.fillStyle = "rgba(78, 22, 16, " + (0.3 + random() * 0.6).toFixed(2) + ")";
    pen.fillRect(wide * (0.04 + random() * 0.32), tall * (0.06 + random() * 0.28), 0.01 + random() * 0.05, 0.008 + random() * random() * 0.12);
  }
  // Slime grows up from the water in tongues.
  const tongues = [[0, tall]];
  for (let across = 0; across <= wide + 0.1; across += 0.12) {
    tongues.push([across, tall * (0.56 - 0.12 * random() * random() - 0.05 * Math.sin(across * 1.3))]);
  }
  tongues.push([wide, tall]);
  cutTo(pen, tongues);
  layDirt(pen, random, wear.slime, 1, 0.012, 1.4);
  pen.restore();
  const wet = pen.createLinearGradient(0, tall * 0.4, 0, tall);
  wet.addColorStop(0, "rgba(10, 14, 8, 0)");
  wet.addColorStop(0.5, "rgba(10, 14, 8, 0.7)");
  wet.addColorStop(1, "rgba(10, 14, 8, 0.85)");
  pen.fillStyle = wet;
  pen.fillRect(0, tall * 0.4, wide, tall * 0.6);
  return canvas;
}

// The deck under the player's feet, seen from above, 4 m square and tiling:
// old wire netting stretched over dark hollows and rusty beams, torn here and
// there.
export function paintNetting(random, size) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  const unit = size / 4;
  pen.setTransform(unit, 0, 0, unit, 0, 0);
  pen.fillStyle = "#15170c";
  pen.fillRect(0, 0, 4, 4);
  // Beams and pipes in the dark under the net.
  for (const beam of [[0, 0.7, 4, 0.7, 0.2, "#2f2b18"], [0, 2.6, 4, 2.6, 0.26, "#2a2816"], [1.1, 0, 1.1, 4, 0.16, "#332d18"], [3.1, 0, 3.1, 4, 0.2, "#29261a"], [0, 1.6, 4, 1.6, 0.08, "#3b321a"]]) {
    drawLine(pen, [[beam[0], beam[1]], [beam[2], beam[3]]], beam[4], beam[5]);
    drawLine(pen, [[beam[0], beam[1] - beam[4] * 0.36], [beam[2], beam[3] - beam[4] * 0.36]], beam[4] * 0.12, "rgba(140, 124, 72, 0.5)");
  }
  for (let blotch = 0; blotch < 40; blotch += 1) {
    const across = random() * 4;
    const down = random() * 4;
    const radius = 0.1 + random() * 0.5;
    for (const shiftX of [-4, 0, 4]) {
      for (const shiftY of [-4, 0, 4]) {
        const cloud = pen.createRadialGradient(across + shiftX, down + shiftY, 0, across + shiftX, down + shiftY, radius);
        cloud.addColorStop(0, "rgba(6, 8, 4, 0.5)");
        cloud.addColorStop(1, "rgba(6, 8, 4, 0)");
        pen.fillStyle = cloud;
        pen.fillRect(across + shiftX - radius, down + shiftY - radius, radius * 2, radius * 2);
      }
    }
  }
  // Scraps that have fallen through: bent bits of steel that catch the light.
  for (let scrap = 0; scrap < 210; scrap += 1) {
    const from = [0.1 + random() * 3.7, 0.1 + random() * 3.7];
    const turn = random() * 6.3;
    const long = 0.03 + random() * 0.16;
    const tone = random();
    drawLine(pen, [from, [from[0] + Math.cos(turn) * long, from[1] + Math.sin(turn) * long]], 0.008 + random() * 0.03, "rgba(" + Math.round(84 + 80 * tone) + ", " + Math.round(72 + 66 * tone) + ", " + Math.round(34 + 40 * tone) + ", " + (0.25 + random() * 0.55) + ")");
  }
  // The net: bent squares of wire that catch the light on one side, in places.
  const cells = 56;
  const step = 4 / cells;
  // How far a crossing of the net is pulled out of place.
  function pull(column, row, seed) {
    const turnX = ((column % cells) + cells) % cells;
    const turnY = ((row % cells) + cells) % cells;
    const wave = Math.sin((turnX / cells) * Math.PI * 6 + seed) * Math.cos((turnY / cells) * Math.PI * 8 + seed * 2);
    const jitter = Math.sin(turnX * 12.9 + turnY * 78.2 + seed * 37.7) * 0.22;
    return (wave * 0.8 + jitter) * step;
  }
  for (const layer of [[0.012, 0.016, 4, 6, 2], [0, 0.012, 74, 65, 36], [-0.004, 0.005, 158, 142, 88]]) {
    for (let row = 0; row < cells; row += 1) {
      for (let column = 0; column < cells; column += 1) {
        const from = [column * step + pull(column, row, 1) + layer[0], row * step + pull(column, row, 3) + layer[0]];
        const right = [(column + 1) * step + pull(column + 1, row, 1) + layer[0], row * step + pull(column + 1, row, 3) + layer[0]];
        const below = [column * step + pull(column, row + 1, 1) + layer[0], (row + 1) * step + pull(column, row + 1, 3) + layer[0]];
        const isTorn = Math.hypot(column - 38, row - 18) < 3.6 + Math.sin(row * 2.1) || Math.hypot(column - 11, row - 43) < 2.8 + Math.sin(column * 1.7);
        const shine = 0.35 + 0.65 * Math.abs(Math.sin(column * 0.35 + Math.sin(row * 0.5) * 1.6));
        if (!isTorn) {
          drawLine(pen, [from, right], layer[1], "rgba(" + layer[2] + ", " + layer[3] + ", " + layer[4] + ", " + shine + ")");
          drawLine(pen, [from, below], layer[1], "rgba(" + layer[2] + ", " + layer[3] + ", " + layer[4] + ", " + shine * 0.8 + ")");
        }
      }
    }
  }
  // Rust and damp over it all.
  for (let patch = 0; patch < 46; patch += 1) {
    pen.fillStyle = "rgba(74, 46, 20, " + random() * 0.18 + ")";
    pen.beginPath();
    pen.ellipse(0.4 + random() * 3.2, 0.4 + random() * 3.2, 0.05 + random() * 0.35, 0.04 + random() * 0.2, random() * 3, 0, Math.PI * 2);
    pen.fill();
  }
  return canvas;
}

// Worn olive steel for pipes, frames and cables' brackets: a small tile.
export function paintSteel(random, size) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  pen.fillStyle = "#c4bf9e";
  pen.fillRect(0, 0, size, size);
  for (let patch = 0; patch < 60; patch += 1) {
    const across = random() * size;
    const down = random() * size;
    const radius = size * (0.03 + random() * 0.16);
    const tint = ["92, 52, 24", "48, 44, 26", "120, 92, 44"][Math.floor(random() * 3)];
    for (const shiftX of [-size, 0, size]) {
      for (const shiftY of [-size, 0, size]) {
        const cloud = pen.createRadialGradient(across + shiftX, down + shiftY, 0, across + shiftX, down + shiftY, radius);
        cloud.addColorStop(0, "rgba(" + tint + ", 0.42)");
        cloud.addColorStop(1, "rgba(" + tint + ", 0)");
        pen.fillStyle = cloud;
        pen.fillRect(across + shiftX - radius, down + shiftY - radius, radius * 2, radius * 2);
      }
    }
  }
  for (let scratch = 0; scratch < 500; scratch += 1) {
    const tone = random();
    pen.fillStyle = "rgba(46, 38, 20, " + tone * 0.4 + ")";
    if (tone < 0.35) {
      pen.fillStyle = "rgba(246, 240, 204, " + tone * 1.5 + ")";
    }
    pen.fillRect(random() * size, random() * size, size * (0.004 + random() * random() * 0.07), size * (0.004 + random() * 0.014));
  }
  return canvas;
}

// The side of a scratched blue-grey cargo box with a ribbed frame and a code.
export function paintCargo(random, wear, size, code) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  pen.setTransform(size / 100, 0, 0, size / 100, 0, 0);
  paintWall(pen, random, wear, [[0, 0], [100, 0], [100, 100], [0, 100]], "#7d948c", { plate: [50, 34], size: 0.5, seam: 1.4, seamInk: "26, 36, 30", cloud: 0.8, runs: 0.9, rust: 0.5, scour: 0.6, foot: 0.4, edge: 0 });
  pen.strokeStyle = "#39483f";
  pen.lineWidth = 6;
  pen.strokeRect(3, 3, 94, 94);
  drawLine(pen, [[4, 50], [96, 50]], 3, "#39483f");
  for (let line = 0; line < 5; line += 1) {
    drawLine(pen, [[14, 62 + line * 6], [60, 62 + line * 6]], 1.4, "rgba(40, 52, 46, 0.7)");
  }
  writeOnWall(pen, code, 70, 28, 22, 36, "rgba(214, 220, 196, 0.85)", 0);
  return canvas;
}

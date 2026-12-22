// Fishing: the scenery of the Sinking Docks, on Titan.
//
// You stand on a worn steel dock over the methane sea. Ahead is a rig like the
// ones of the Tidal Anchor: a pale tower on a rust-red leg with a railed truss
// deck on top, piers with giant hinged arms and pistons to both sides, a pale
// walkway sagging toward it and more rigs leaning in the haze.
//
// Almost everything is one of a few big meshes, so it is cheap to draw: all
// the near steel shares one painted panel texture tinted by vertex colours.
// Textures are painted here with the canvas 2D API; nothing is downloaded.
// Each one is the map of a material in the group, so it is freed with it.
//
// The sea runs up a beach that is hidden under the dock (scene-shore.js), so
// the dock ends in a raised edge the breaking waves stay behind, and the ends
// of the dock (where that beach curves away) are raised loading platforms.

import { WATER_LEVEL } from "../scene-terrain.js";
import { joinGeometries, placeMany, taperedTube } from "../scene-plants.js";
import { capFog, countFor, landmarkMaterial } from "../scene-parts.js";
import { sinkingDocksLook } from "./sinking-docks-look.js";

/* ------------------------------------------------------------------ */
/* Numbers                                                              */
/* ------------------------------------------------------------------ */

// Paint and steel (vertex colours over the pale panel texture).
const PALE = "#dbe4d2";
const PALE_SHADE = "#aebcab";
const WHITE = "#e3eadb";
const RUST_RED = "#8a3026";
const DEEP_RED = "#5e201b";
const STEEL = "#84937f";
const ARM_GREEN = "#74857a";
const DARK = "#38423c";
const BLACK = "#1c2320";
const TEAL = "#5f979a";
const OCHRE = "#b0793e";
const BRASS = "#8c7a4e";

// How many metres one tile of each texture covers.
const PANEL_METRES = 12;
const DECK_METRES = 4;

// The dock: how far it runs to each side before the raised platforms, the
// raised edge's top, its inner foot and its face over the water (metres).
const DOCK_HALF_WIDTH = 7.5;
const EDGE_TOP = 0.16;
const EDGE_INNER_Z = -3.02;
const EDGE_FACE_Z = -4.9;
const PLATFORM_TOP = 0.5;
const PLATFORM_END_X = 19;

// Where the tower stands and how big it is drawn.
const TOWER_X = 1.2;
const TOWER_Z = -54;
const TOWER_SCALE = 0.86;

/* ------------------------------------------------------------------ */
/* Painted textures                                                     */
/* ------------------------------------------------------------------ */

// A blank square-cornered canvas.
function newCanvas(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

// Turns a canvas into a colour texture. Tiling ones repeat, and are kept
// sharp at a slant.
function textureFrom(THREE, canvas, isTiling, anisotropy) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  if (isTiling) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = anisotropy;
  }
  return texture;
}

// A stain running down from (left, top): dark or rusty where it starts and
// fading out below.
function paintStreak(context, left, top, width, length, colour, strength) {
  const gradient = context.createLinearGradient(0, top, 0, top + length);
  gradient.addColorStop(0, "rgba(" + colour + "," + strength + ")");
  gradient.addColorStop(0.35, "rgba(" + colour + "," + strength * 0.55 + ")");
  gradient.addColorStop(1, "rgba(" + colour + ",0)");
  context.fillStyle = gradient;
  context.fillRect(left, top, width, length);
}

// A soft round blotch.
function paintBlotch(context, centreX, centreY, radius, colour, strength) {
  const gradient = context.createRadialGradient(centreX, centreY, 0, centreX, centreY, radius);
  gradient.addColorStop(0, "rgba(" + colour + "," + strength + ")");
  gradient.addColorStop(0.6, "rgba(" + colour + "," + strength * 0.5 + ")");
  gradient.addColorStop(1, "rgba(" + colour + ",0)");
  context.fillStyle = gradient;
  context.fillRect(centreX - radius, centreY - radius, radius * 2, radius * 2);
}

// Pale painted plating, near white so the vertex colours tint it: uneven
// panels with dark seams, fine ribs, rivets, small hatches, and years of
// dirt and rust run down from every seam. Tiles.
function paintPanels(random, size) {
  const canvas = newCanvas(size, size);
  const context = canvas.getContext("2d");
  const unit = size / 1024;
  context.fillStyle = "#dfe2d8";
  context.fillRect(0, 0, size, size);
  const rows = [0, 150, 330, 480, 690, 860, 1024];
  const seams = [];
  for (let row = 0; row < rows.length - 1; row += 1) {
    const top = rows[row] * unit;
    const height = (rows[row + 1] - rows[row]) * unit;
    let left = 0;
    while (left < size) {
      let width = (90 + Math.floor(random() * 4) * 46) * unit;
      if (left + width > size - 70 * unit) {
        width = size - left;
      }
      const shade = random();
      if (shade < 0.5) {
        context.fillStyle = "rgba(70,84,76," + shade * 0.34 + ")";
      } else {
        context.fillStyle = "rgba(255,255,250," + (shade - 0.5) * 0.5 + ")";
      }
      context.fillRect(left, top, width, height);
      if (random() < 0.4) {
        // Ribbed sheet: thin upright shadows.
        context.fillStyle = "rgba(60,72,66,0.13)";
        for (let rib = left + 6 * unit; rib < left + width; rib += 12 * unit) {
          context.fillRect(rib, top, 4 * unit, height);
        }
      }
      if (random() < 0.3) {
        // A small hatch with its handle.
        const hatchLeft = left + width * 0.3;
        const hatchTop = top + height * 0.4;
        context.strokeStyle = "rgba(40,50,45,0.65)";
        context.lineWidth = 2 * unit;
        context.strokeRect(hatchLeft, hatchTop, 26 * unit, 34 * unit);
        context.fillStyle = "rgba(40,50,45,0.6)";
        context.fillRect(hatchLeft + 18 * unit, hatchTop + 15 * unit, 4 * unit, 8 * unit);
      }
      seams.push({ left, top, width, height });
      left = left + width;
    }
  }
  // Broad grime first, so the seams and streaks sit over it.
  for (let blotch = 0; blotch < 34; blotch += 1) {
    paintBlotch(context, random() * size, random() * size, (50 + random() * 130) * unit, "62,78,64", 0.1 + random() * 0.14);
  }
  for (const panel of seams) {
    context.fillStyle = "rgba(34,42,38,0.72)";
    context.fillRect(panel.left, panel.top, 2.4 * unit, panel.height);
    context.fillRect(panel.left, panel.top, panel.width, 2.8 * unit);
    context.fillStyle = "rgba(255,255,250,0.4)";
    context.fillRect(panel.left + 2.4 * unit, panel.top, 1.6 * unit, panel.height);
    context.fillRect(panel.left, panel.top + 2.8 * unit, panel.width, 1.6 * unit);
    context.fillStyle = "rgba(50,60,54,0.5)";
    for (let rivet = panel.left + 12 * unit; rivet < panel.left + panel.width; rivet += 24 * unit) {
      context.fillRect(rivet, panel.top + 9 * unit, 2.6 * unit, 2.6 * unit);
    }
    // Runs of dirt under the seam, thickest at the panel's corners.
    const streaks = 3 + Math.floor(random() * 5);
    for (let streak = 0; streak < streaks; streak += 1) {
      let colour = "38,48,40";
      if (random() < 0.3) {
        colour = "104,62,34";
      }
      let left = panel.left + random() * panel.width;
      if (random() < 0.4) {
        left = panel.left + (random() - 0.5) * 10 * unit;
      }
      paintStreak(context, left, panel.top, (2 + random() * random() * 16) * unit, (40 + random() * 210) * unit, colour, 0.24 + random() * 0.46);
    }
  }
  // Chipped paint, in small ragged clusters.
  for (let cluster = 0; cluster < 60; cluster += 1) {
    const centreX = random() * size;
    const centreY = random() * size;
    context.fillStyle = "rgba(52,46,38," + (0.35 + random() * 0.4) + ")";
    for (let chip = 0; chip < 9; chip += 1) {
      const chipSize = (1.5 + random() * 5) * unit;
      context.fillRect(centreX + (random() - 0.5) * 34 * unit, centreY + (random() - 0.5) * 22 * unit, chipSize, chipSize * (0.5 + random()));
    }
  }
  return canvas;
}

// A small tile of tread plate: raised lozenges in alternating directions,
// each with a lit and a shaded side.
function paintTread(unit) {
  const cell = Math.max(8, Math.round(25 * unit));
  const canvas = newCanvas(cell, cell);
  const context = canvas.getContext("2d");
  // One lozenge at a place in the tile, `turn` radians round.
  function lozenge(centreX, centreY, turn) {
    for (const layer of [["rgba(8,12,10,0.6)", 0.07], ["rgba(196,210,196,0.62)", -0.05], ["rgba(112,126,116,0.9)", 0]]) {
      context.save();
      context.translate((centreX + layer[1]) * cell, (centreY + layer[1]) * cell);
      context.rotate(turn);
      context.fillStyle = layer[0];
      context.beginPath();
      context.ellipse(0, 0, cell * 0.21, cell * 0.062, 0, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
  }
  for (const spot of [[0.25, 0.25, 1], [0.75, 0.75, 1], [0.75, 0.25, -1], [0.25, 0.75, -1]]) {
    lozenge(spot[0], spot[1], (spot[2] * Math.PI) / 4);
  }
  return canvas;
}

// The dock's floor: tread plates bolted down side by side, some patched with
// smooth plate or an open drain grating, worn bright where people walk, with
// rust round the bolts and along the seams. Tiles every DECK_METRES.
function paintDeck(random, size) {
  const canvas = newCanvas(size, size);
  const context = canvas.getContext("2d");
  const unit = size / 1024;
  context.fillStyle = "#59645c";
  context.fillRect(0, 0, size, size);
  context.fillStyle = context.createPattern(paintTread(unit), "repeat");
  context.fillRect(0, 0, size, size);
  // The plates: 2 m wide and 1 m deep, laid like bricks.
  const plates = [];
  for (let row = 0; row < 4; row += 1) {
    const shift = (row % 2) * 256 * unit;
    for (let column = 0; column < 2; column += 1) {
      plates.push({ left: column * 512 * unit + shift, top: row * 256 * unit });
    }
  }
  const plateWidth = 512 * unit;
  const plateHeight = 256 * unit;
  for (let index = 0; index < plates.length; index += 1) {
    // Drawn again one tile to the left, so plates over the edge wrap round.
    for (const wrap of [0, -size]) {
      const left = plates[index].left + wrap;
      const top = plates[index].top;
      if (index === 5) {
        // An open grating: dark slots between narrow bars.
        context.fillStyle = "#4b564e";
        context.fillRect(left, top, plateWidth, plateHeight);
        context.fillStyle = "#0b100e";
        for (let slotY = 14; slotY < 240; slotY += 19) {
          for (let slotX = 16; slotX < 490; slotX += 62) {
            context.fillRect(left + slotX * unit, top + slotY * unit, 52 * unit, 11 * unit);
          }
        }
      }
      if (index === 2) {
        // A smooth patch welded over a hole.
        context.fillStyle = "#6d776c";
        context.fillRect(left + 150 * unit, top + 40 * unit, 210 * unit, 160 * unit);
        context.strokeStyle = "rgba(30,28,22,0.8)";
        context.lineWidth = 5 * unit;
        context.strokeRect(left + 150 * unit, top + 40 * unit, 210 * unit, 160 * unit);
      }
      context.fillStyle = "rgba(8,12,10,0.88)";
      context.fillRect(left, top, 5 * unit, plateHeight);
      context.fillRect(left, top, plateWidth, 5 * unit);
      context.fillStyle = "rgba(190,204,190,0.35)";
      context.fillRect(left + 5 * unit, top, 2.5 * unit, plateHeight);
      context.fillRect(left, top + 5 * unit, plateWidth, 2.5 * unit);
      for (const bolt of [[26, 26], [256, 26], [486, 26], [26, 230], [256, 230], [486, 230]]) {
        const boltX = left + bolt[0] * unit;
        const boltY = top + bolt[1] * unit;
        paintBlotch(context, boltX, boltY, 24 * unit, "96,50,24", 0.75);
        context.fillStyle = "#1d2320";
        context.beginPath();
        context.arc(boltX, boltY, 8.5 * unit, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = "#8c988c";
        context.beginPath();
        context.arc(boltX - unit, boltY - unit, 6 * unit, 0, Math.PI * 2);
        context.fill();
      }
    }
  }
  // Uneven dirt and wear.
  for (let blotch = 0; blotch < 44; blotch += 1) {
    let colour = "24,30,26";
    if (random() < 0.35) {
      colour = "168,184,170";
    }
    paintBlotch(context, random() * size, random() * size, (30 + random() * 130) * unit, colour, 0.1 + random() * 0.2);
  }
  // Rust eating in from the seams, and scrapes from dragged gear.
  for (let patch = 0; patch < 46; patch += 1) {
    const centreX = random() * size;
    let centreY = random() * size;
    if (random() < 0.7) {
      centreY = Math.round(centreY / plateHeight) * plateHeight + (random() - 0.5) * 24 * unit;
    }
    for (let part = 0; part < 5; part += 1) {
      paintBlotch(context, centreX + (random() - 0.5) * 90 * unit, centreY + (random() - 0.5) * 34 * unit, (6 + random() * 26) * unit, "104,56,28", 0.24 + random() * 0.3);
    }
  }
  context.lineCap = "round";
  for (let scrape = 0; scrape < 24; scrape += 1) {
    const startX = random() * size;
    const startY = random() * size;
    context.strokeStyle = "rgba(186,200,186," + (0.1 + random() * 0.22) + ")";
    context.lineWidth = (1 + random() * 2.5) * unit;
    context.beginPath();
    context.moveTo(startX, startY);
    context.lineTo(startX + (random() - 0.5) * 320 * unit, startY + (random() - 0.5) * 120 * unit);
    context.stroke();
  }
  return canvas;
}

// The dock's raised edge, from its inner foot (the canvas's bottom) over the
// top to its face over the water (the canvas's top fifth): worn yellow and
// black stripes along the top, a bare steel lip and rust-stained plate.
// 4 m wide, tiles sideways.
function paintEdge(random, size) {
  const height = (size * 5) / 8;
  const canvas = newCanvas(size, height);
  const context = canvas.getContext("2d");
  const unit = size / 1024;
  context.fillStyle = "#65716a";
  context.fillRect(0, 0, size, height);
  // Tread plate on the part you would step on.
  context.fillStyle = context.createPattern(paintTread(unit), "repeat");
  context.fillRect(0, 330 * unit, size, 252 * unit);
  // The stripes, slanted so that they meet at the tile's ends.
  const stripeTop = 172 * unit;
  const stripeHeight = 122 * unit;
  context.save();
  context.beginPath();
  context.rect(0, stripeTop, size, stripeHeight);
  context.clip();
  context.fillStyle = "#c29a2c";
  context.fillRect(0, stripeTop, size, stripeHeight);
  context.fillStyle = "#1b1f1c";
  for (let stripe = -2; stripe < 9; stripe += 1) {
    const left = stripe * 128 * unit;
    context.beginPath();
    context.moveTo(left, stripeTop + stripeHeight);
    context.lineTo(left + 64 * unit, stripeTop + stripeHeight);
    context.lineTo(left + 192 * unit, stripeTop);
    context.lineTo(left + 128 * unit, stripeTop);
    context.fill();
  }
  context.restore();
  // Paint worn away in long scuffs and flakes, down to the steel.
  for (let flake = 0; flake < 520; flake += 1) {
    const isScuff = random() < 0.2;
    let width = (2 + random() * 12) * unit;
    if (isScuff) {
      width = (30 + random() * 90) * unit;
    }
    const steel = 84 + Math.floor(random() * 46);
    context.fillStyle = "rgba(" + steel + "," + (steel + 10) + "," + steel + "," + (0.4 + random() * 0.5) + ")";
    if (random() < 0.3) {
      context.fillStyle = "rgba(84,48,28," + (0.4 + random() * 0.4) + ")";
    }
    // Most of the wear is on the lip's side, where the lines and boots go.
    const down = random() * random();
    context.fillRect(random() * size, stripeTop + down * stripeHeight, width, (1.5 + random() * 6) * unit);
  }
  // Plate joints every 2 m with bolts to both sides.
  for (const joint of [0, 512]) {
    context.fillStyle = "rgba(10,14,12,0.9)";
    context.fillRect(joint * unit, 0, 5 * unit, height);
    context.fillStyle = "rgba(200,214,200,0.4)";
    context.fillRect((joint + 5) * unit, 0, 2 * unit, height);
  }
  for (let bolt = 32; bolt < 1024; bolt += 64) {
    for (const line of [154, 312, 600]) {
      paintBlotch(context, bolt * unit, line * unit, 15 * unit, "90,48,24", 0.7);
      context.fillStyle = "#98a498";
      context.beginPath();
      context.arc(bolt * unit, line * unit, 5.5 * unit, 0, Math.PI * 2);
      context.fill();
    }
  }
  context.fillStyle = "rgba(10,14,12,0.8)";
  context.fillRect(0, 326 * unit, size, 4 * unit);
  context.fillRect(0, 582 * unit, size, 4 * unit);
  // The bright worn lip, and rust and weed running down the face.
  context.fillStyle = "rgba(190,206,190,0.5)";
  context.fillRect(0, 128 * unit, size, 7 * unit);
  context.fillStyle = "rgba(14,20,17,0.5)";
  context.fillRect(0, 0, size, 122 * unit);
  for (let blotch = 0; blotch < 74; blotch += 1) {
    paintBlotch(context, random() * size, random() * height, (10 + random() * 44) * unit, "92,50,28", 0.16 + random() * 0.3);
  }
  return canvas;
}

// The tower's number board: a square of round lamps, the lit ones spelling
// "02" in warm red, as on the rigs' walls.
function paintNumberBoard() {
  const canvas = newCanvas(256, 256);
  const context = canvas.getContext("2d");
  const rows = [
    "................",
    "................",
    "..#####..#####..",
    ".##...##.....##.",
    ".#.....#......#.",
    ".#.....#......#.",
    ".#.....#......#.",
    ".#.....#.....##.",
    ".#.....#..####..",
    ".#.....#.##.....",
    ".#.....#.#......",
    ".#.....#.#......",
    ".##...##.#......",
    "..#####..######.",
    "................",
    "................",
  ];
  for (let row = 0; row < 16; row += 1) {
    for (let column = 0; column < 16; column += 1) {
      context.fillStyle = "rgba(48,20,16,0.75)";
      let radius = 4.6;
      if (rows[row][column] === "#") {
        context.fillStyle = "#ffb49a";
        radius = 6.6;
      }
      context.beginPath();
      context.arc(column * 16 + 8, row * 16 + 8, radius, 0, Math.PI * 2);
      context.fill();
    }
  }
  return canvas;
}

// The dock's own number, sprayed on the plates through a stencil and half
// walked off, with a line under it.
function paintStencil(random) {
  const canvas = newCanvas(512, 256);
  const context = canvas.getContext("2d");
  context.fillStyle = "rgba(206,218,202,0.72)";
  context.font = "bold 200px Impact, 'Arial Narrow', sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText("D-02", 256, 118);
  context.fillRect(40, 226, 432, 10);
  context.globalCompositeOperation = "destination-out";
  // The stencil's bridges, then the wear.
  context.fillRect(0, 112, 512, 9);
  for (let flake = 0; flake < 900; flake += 1) {
    context.fillStyle = "rgba(0,0,0," + (0.3 + random() * 0.7) + ")";
    context.fillRect(random() * 512, random() * 256, 2 + random() * random() * 34, 1 + random() * 6);
  }
  return canvas;
}

// A lamp's glow: white-hot in the middle, falling away softly to nothing.
function paintGlow() {
  const canvas = newCanvas(128, 128);
  const context = canvas.getContext("2d");
  const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const stop of [[0, 1], [0.05, 0.9], [0.11, 0.42], [0.22, 0.2], [0.45, 0.07], [0.7, 0.02], [1, 0]]) {
    gradient.addColorStop(stop[0], "rgba(255,255,255," + stop[1] + ")");
  }
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
  return canvas;
}

// A burst of white water: ragged plumes thrown up from the bottom middle,
// thinning into drops at their tips.
function paintBurst(random) {
  const canvas = newCanvas(256, 256);
  const context = canvas.getContext("2d");
  for (let plume = 0; plume < 34; plume += 1) {
    const lean = (random() - 0.5) * 1.9;
    const reach = (90 + random() * 150) * (1 - Math.abs(lean) * 0.42);
    let x = 128 + lean * 46;
    let y = 236;
    const steps = 26;
    for (let step = 0; step < steps; step += 1) {
      const share = step / steps;
      x = x + (lean * 1.5 + (random() - 0.5) * 5) * (reach / 150);
      y = y - (reach / steps) * (1.15 - share * 0.5);
      const radius = 3 + (1 - share) * (9 + random() * 13);
      const strength = 0.3 * (1 - share) + 0.05;
      const gradient = context.createRadialGradient(x, y, 0, x, y, radius);
      gradient.addColorStop(0, "rgba(255,255,255," + strength + ")");
      gradient.addColorStop(1, "rgba(255,255,255,0)");
      context.fillStyle = gradient;
      context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
      if (random() < 0.5) {
        context.fillStyle = "rgba(255,255,255," + (0.3 + random() * 0.6) + ")";
        const drop = 0.8 + random() * 2;
        context.fillRect(x + (random() - 0.5) * 26, y + (random() - 0.5) * 22, drop, drop * 1.4);
      }
    }
  }
  // Its foot melts into the sea, lowest in the middle.
  context.globalCompositeOperation = "destination-in";
  context.save();
  context.translate(128, 120);
  context.scale(1, 1.02);
  const fade = context.createRadialGradient(0, 0, 40, 0, 0, 126);
  fade.addColorStop(0, "rgba(0,0,0,1)");
  fade.addColorStop(0.55, "rgba(0,0,0,0.8)");
  fade.addColorStop(1, "rgba(0,0,0,0)");
  context.fillStyle = fade;
  context.fillRect(-128, -120, 256, 256);
  context.restore();
  return canvas;
}

/* ------------------------------------------------------------------ */
/* Putting parts together                                               */
/* ------------------------------------------------------------------ */

// Lays a tiling texture on a geometry in metres: each corner takes its place
// on whichever of the three planes it faces, shifted by (shiftX, shiftY).
function mapInMetres(THREE, geometry, metresPerTile, shiftX, shiftY) {
  const position = geometry.getAttribute("position");
  const normal = geometry.getAttribute("normal");
  const uvs = new Float32Array(position.count * 2);
  for (let index = 0; index < position.count; index += 1) {
    const facingX = Math.abs(normal.getX(index));
    const facingY = Math.abs(normal.getY(index));
    const facingZ = Math.abs(normal.getZ(index));
    let across = position.getX(index);
    let up = position.getY(index);
    if (facingY > facingX && facingY > facingZ) {
      up = position.getZ(index);
    } else if (facingX > facingZ) {
      across = position.getZ(index);
    }
    uvs[index * 2] = across / metresPerTile + shiftX;
    uvs[index * 2 + 1] = up / metresPerTile + shiftY;
  }
  geometry.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
}

// A collector of shapes that become one mesh. Every shape takes a colour, is
// textured in metres, and gets a random shift so no two panels match. join()
// answers one geometry.
function makeParts(THREE, random) {
  const shapes = [];
  const colour = new THREE.Color();
  const start = new THREE.Vector3();
  const finish = new THREE.Vector3();
  const upward = new THREE.Vector3(0, 1, 0);
  const turn = new THREE.Quaternion();

  // Adds any geometry in one colour. `shade` below 1 darkens its lower
  // half toward the bottom, as dirt and shadow do.
  function add(geometry, colourHex, shade) {
    if (geometry.getAttribute("normal") === undefined) {
      geometry.computeVertexNormals();
    }
    const position = geometry.getAttribute("position");
    let lowest = Infinity;
    let highest = -Infinity;
    for (let index = 0; index < position.count; index += 1) {
      lowest = Math.min(lowest, position.getY(index));
      highest = Math.max(highest, position.getY(index));
    }
    let bottomShade = 1;
    if (shade !== undefined) {
      bottomShade = shade;
    }
    colour.set(colourHex);
    const colours = new Float32Array(position.count * 3);
    for (let index = 0; index < position.count; index += 1) {
      const height = (position.getY(index) - lowest) / Math.max(highest - lowest, 0.001);
      const light = bottomShade + (1 - bottomShade) * height;
      colours[index * 3] = colour.r * light;
      colours[index * 3 + 1] = colour.g * light;
      colours[index * 3 + 2] = colour.b * light;
    }
    geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
    mapInMetres(THREE, geometry, PANEL_METRES, random(), random());
    shapes.push(geometry);
  }

  // A box centred on (x, y, z), turned about its upright by `turnY`.
  function box(x, y, z, width, height, depth, colourHex, shade, turnY) {
    const geometry = new THREE.BoxGeometry(width, height, depth);
    if (turnY !== undefined) {
      geometry.rotateY(turnY);
    }
    geometry.translate(x, y, z);
    add(geometry, colourHex, shade);
  }

  // A square bar from one [x, y, z] to another.
  function bar(from, to, thickness, colourHex) {
    start.set(from[0], from[1], from[2]);
    finish.set(to[0], to[1], to[2]);
    finish.sub(start);
    const length = finish.length();
    turn.setFromUnitVectors(upward, finish.normalize());
    const geometry = new THREE.BoxGeometry(thickness, length, thickness);
    geometry.applyQuaternion(turn);
    geometry.translate((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2);
    add(geometry, colourHex);
  }

  // A round pipe or drum from one [x, y, z] to another.
  function pipe(from, to, startRadius, endRadius, sides, colourHex, shade) {
    start.set(from[0], from[1], from[2]);
    finish.set(to[0], to[1], to[2]);
    finish.sub(start);
    const length = finish.length();
    turn.setFromUnitVectors(upward, finish.normalize());
    const geometry = new THREE.CylinderGeometry(endRadius, startRadius, length, sides);
    geometry.applyQuaternion(turn);
    geometry.translate((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2);
    add(geometry, colourHex, shade);
  }

  // A block with rounded upright corners, standing on y = bottom.
  function block(x, bottom, z, width, height, depth, radius, colourHex, shade) {
    const halfWidth = width / 2;
    const halfDepth = depth / 2;
    const shape = new THREE.Shape();
    shape.moveTo(-halfWidth + radius, -halfDepth);
    shape.lineTo(halfWidth - radius, -halfDepth);
    shape.quadraticCurveTo(halfWidth, -halfDepth, halfWidth, -halfDepth + radius);
    shape.lineTo(halfWidth, halfDepth - radius);
    shape.quadraticCurveTo(halfWidth, halfDepth, halfWidth - radius, halfDepth);
    shape.lineTo(-halfWidth + radius, halfDepth);
    shape.quadraticCurveTo(-halfWidth, halfDepth, -halfWidth, halfDepth - radius);
    shape.lineTo(-halfWidth, -halfDepth + radius);
    shape.quadraticCurveTo(-halfWidth, -halfDepth, -halfWidth + radius, -halfDepth);
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false, curveSegments: 4 });
    geometry.rotateX(-Math.PI / 2);
    geometry.translate(x, bottom, z);
    add(geometry, colourHex, shade);
  }

  // A flat plate cut to a list of [x, y] corners (counter-clockwise),
  // `thickness` deep and centred on z.
  function plate(corners, z, thickness, colourHex) {
    const shape = new THREE.Shape();
    shape.moveTo(corners[0][0], corners[0][1]);
    for (let index = 1; index < corners.length; index += 1) {
      shape.lineTo(corners[index][0], corners[index][1]);
    }
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, curveSegments: 1 });
    geometry.translate(0, 0, z - thickness / 2);
    add(geometry, colourHex);
  }

  // A railing along straight runs between [x, y, z] corners: posts about
  // `gap` metres apart and two bars. Some posts lean and a few bars are gone.
  function railing(corners, height, gap, thickness, colourHex) {
    for (let index = 0; index < corners.length - 1; index += 1) {
      const from = corners[index];
      const to = corners[index + 1];
      const length = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
      const posts = Math.max(1, Math.round(length / gap));
      let previous = null;
      for (let post = 0; post <= posts; post += 1) {
        const share = post / posts;
        const foot = [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share, from[2] + (to[2] - from[2]) * share];
        const lean = (random() - 0.5) * height * 0.16;
        const top = [foot[0] + lean, foot[1] + height * (0.94 + random() * 0.08), foot[2] + lean * 0.5];
        bar(foot, top, thickness, colourHex);
        if (previous !== null && random() > 0.07) {
          bar(previous, top, thickness, colourHex);
          bar([previous[0], previous[1] - height * 0.5, previous[2]], [top[0], top[1] - height * 0.5, top[2]], thickness * 0.75, colourHex);
        }
        previous = top;
      }
    }
  }

  // A truss between two [x, y, z] ends of its top edge: top and bottom bars
  // and crossed braces. Its bottom edge is moved by [x, y, z] `drop`.
  function truss(from, to, drop, bays, thickness, colourHex) {
    let previousTop = null;
    let previousBottom = null;
    for (let bay = 0; bay <= bays; bay += 1) {
      const share = bay / bays;
      const top = [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share, from[2] + (to[2] - from[2]) * share];
      const bottom = [top[0] + drop[0], top[1] + drop[1], top[2] + drop[2]];
      bar(top, bottom, thickness, colourHex);
      if (previousTop !== null) {
        bar(previousTop, bottom, thickness * 0.8, colourHex);
        bar(previousBottom, top, thickness * 0.8, colourHex);
      }
      previousTop = top;
      previousBottom = bottom;
    }
    bar(from, to, thickness * 1.2, colourHex);
    bar([from[0] + drop[0], from[1] + drop[1], from[2] + drop[2]], previousBottom, thickness * 1.2, colourHex);
  }

  // Everything so far as one geometry (the collector is empty again after).
  function join() {
    const joined = joinGeometries(THREE, shapes);
    shapes.length = 0;
    return joined;
  }

  return { add, box, bar, pipe, block, plate, railing, truss, join };
}

// Moves a finished geometry into place: scaled, turned about its upright,
// leaned over (radians, to its right) and set down at (x, y, z).
function setDown(geometry, x, y, z, scale, turnY, lean) {
  geometry.scale(scale, scale, scale);
  geometry.rotateY(turnY);
  geometry.rotateZ(-lean);
  geometry.translate(x, y, z);
  return geometry;
}

/* ------------------------------------------------------------------ */
/* The tower                                                            */
/* ------------------------------------------------------------------ */

// The tower's height from the sea to each part (metres, before scaling).
const LEG_TOP = 3.3;
const FOOT_TOP = 5.9;
const WALL_BOTTOM = 7.1;
const WALL_TOP = 13;
const BAND_TOP = 14.1;
const DECK_TOP = 15.3;

// The platform tower, in its own metres with the sea at y 0: red leg, pale
// foot, a dark machine floor, the great pale wall with a red band, and truss
// decks spreading out at the top. `isPlain` leaves out the small parts.
function makeTower(THREE, random, isPlain) {
  const parts = makeParts(THREE, random);
  let bays = 9;
  if (isPlain) {
    bays = 5;
  }
  // The leg, with a waterline dark with weed, and a thinner one behind it.
  parts.block(0, -4, 0, 8.6, LEG_TOP + 4, 7.4, 1.1, RUST_RED, 0.75);
  parts.block(0, -4, 0, 8.7, 4.9, 7.5, 1.1, BLACK);
  parts.block(3.6, -4, -5.2, 3.4, LEG_TOP + 4, 3.4, 0.8, DEEP_RED);
  for (const rib of [-2.6, 0.6, 3.1]) {
    parts.box(rib, 1.8, 3.75, 0.22, 3.4, 0.16, DEEP_RED);
  }
  // The painted depth marks on the leg.
  for (const mark of [[-1.05, 2.3, WHITE], [-0.35, 2.3, DEEP_RED], [-1.05, 1.6, DEEP_RED], [-0.35, 1.6, WHITE]]) {
    parts.box(mark[0], mark[1], 3.73, 0.7, 0.7, 0.08, mark[2]);
  }
  // The pale foot.
  parts.block(0, LEG_TOP, 0, 12.4, FOOT_TOP - LEG_TOP, 11, 1.2, PALE, 0.7);
  parts.box(0, LEG_TOP + 0.1, 0, 12.7, 0.3, 11.3, STEEL);
  parts.box(-3.4, LEG_TOP + 1.2, 5.55, 1.4, 1.6, 0.14, PALE_SHADE);
  parts.box(3.9, LEG_TOP + 1.4, 5.55, 2.2, 0.35, 0.16, BLACK);
  // The machine floor: a dark gap full of pipes and tanks behind a rail.
  parts.box(0, FOOT_TOP + 0.15, 0, 14.6, 0.3, 13, DARK);
  parts.box(0, (FOOT_TOP + WALL_BOTTOM) / 2, 0, 10.2, WALL_BOTTOM - FOOT_TOP, 9, BLACK);
  for (let machine = 0; machine < 9; machine += 1) {
    const left = -5 + machine * 1.25;
    const height = 0.4 + random() * 0.6;
    let colour = DARK;
    if (random() < 0.35) {
      colour = RUST_RED;
    }
    parts.box(left, FOOT_TOP + 0.3 + height / 2, 4.9 + random() * 0.5, 0.6 + random() * 0.6, height, 0.7, colour);
  }
  parts.railing([[-7.2, FOOT_TOP + 0.3, 3], [-7.2, FOOT_TOP + 0.3, 6.4], [-2.6, FOOT_TOP + 0.3, 6.4]], 0.8, 1.2, 0.09, STEEL);
  parts.railing([[0.6, FOOT_TOP + 0.3, 6.4], [7.2, FOOT_TOP + 0.3, 6.4], [7.2, FOOT_TOP + 0.3, -2]], 0.8, 1.2, 0.09, STEEL);
  // The great wall and the edge under it.
  parts.block(0, WALL_BOTTOM, 0, 12.8, WALL_TOP - WALL_BOTTOM, 11.5, 0.9, PALE, 0.82);
  parts.block(0, WALL_BOTTOM - 0.18, 0, 13.1, 0.4, 11.8, 0.9, DARK);
  parts.block(0, WALL_TOP, 0, 12.5, BAND_TOP - WALL_TOP, 11.2, 0.8, RUST_RED, 0.7);
  // Window slits round the left corner, like the docks' own towers.
  for (const slit of [WALL_TOP - 1.9, WALL_TOP - 2.75]) {
    parts.box(-4.5, slit, 5.72, 2.6, 0.34, 0.16, BLACK);
    parts.box(-6.38, slit, 3.4, 0.16, 0.34, 3.2, BLACK);
    parts.box(-4.5, slit + 0.24, 5.78, 2.8, 0.1, 0.22, PALE_SHADE);
  }
  // Pipes: one along the top of the wall, a bundle down its right corner.
  parts.pipe([-6.4, WALL_TOP - 0.5, 6.05], [6.2, WALL_TOP - 0.5, 6.05], 0.16, 0.16, 7, STEEL);
  for (const clamp of [-5, -2.2, 0.9, 3.8]) {
    parts.box(clamp, WALL_TOP - 0.5, 5.95, 0.22, 0.5, 0.4, DARK);
  }
  parts.pipe([6.1, WALL_BOTTOM - 1, 6.1], [6.1, BAND_TOP, 6.1], 0.2, 0.2, 7, STEEL);
  parts.pipe([5.55, WALL_BOTTOM - 0.4, 6], [5.55, WALL_TOP - 0.5, 6], 0.13, 0.13, 6, DARK);
  // The lamp bar under the pipe and the two boxes where the cables end.
  parts.box(1, WALL_TOP - 1.4, 6.1, 4.6, 0.14, 0.2, DARK);
  parts.box(0.35, WALL_TOP - 1.4, 6.2, 0.95, 0.6, 0.3, BRASS);
  parts.box(1.65, WALL_TOP - 1.4, 6.2, 0.95, 0.6, 0.3, BRASS);
  parts.box(-4.9, WALL_BOTTOM + 0.9, 5.95, 0.8, 0.7, 0.5, DARK);
  parts.box(5.1, WALL_BOTTOM + 0.9, 5.95, 0.8, 0.7, 0.5, DARK);
  // The frame round the number board.
  parts.box(-0.4, WALL_BOTTOM + 2, 5.76, 3.3, 3.3, 0.1, PALE_SHADE);
  // The main truss deck: a slab with braced edges flaring out under it.
  addTrussDeck(parts, { left: -10.6, right: 6.4, near: 8.2, far: -6.6, top: DECK_TOP, foot: BAND_TOP - 0.7, inner: 6.2, bays });
  // Outriggers on the right, broken off at different lengths.
  for (const wing of [[9.4, DECK_TOP - 0.2, 2.6, 5], [9, WALL_TOP - 1.6, 1.8, 4.2], [8.6, WALL_TOP - 3.4, 2.4, 3.4]]) {
    const reach = wing[0];
    parts.box((6.2 + reach) / 2, wing[1], wing[2], reach - 6.2, 0.22, wing[3], DARK);
    parts.truss([6.2, wing[1], wing[2] + wing[3] / 2], [reach, wing[1], wing[2] + wing[3] / 2], [-0.5, -0.8, 0], 3, 0.11, STEEL);
    parts.railing([[6.4, wing[1] + 0.1, wing[2] + wing[3] / 2], [reach, wing[1] + 0.1, wing[2] + wing[3] / 2]], 0.8, 1, 0.08, STEEL);
  }
  // A sheet hanging off the left wing by its last bolts.
  parts.plate([[-10.2, DECK_TOP - 1.5], [-7.4, DECK_TOP - 2.7], [-7, DECK_TOP - 2.2], [-9.8, DECK_TOP - 1.1]], 6.6, 0.12, DARK);
  // The upper deck with its hut, tank and mast.
  parts.box(2.9, DECK_TOP + 0.55, 1, 6.6, 1.1, 8, RUST_RED);
  addTrussDeck(parts, { left: -1.2, right: 7.4, near: 6.8, far: -4.6, top: DECK_TOP + 1.7, foot: DECK_TOP + 0.6, inner: 0.9, bays: Math.ceil(bays / 2) });
  parts.block(3.2, DECK_TOP + 1.7, 0.6, 2.6, 1.3, 2.4, 0.4, DARK);
  parts.pipe([-4.6, DECK_TOP, 0], [-4.6, DECK_TOP + 2.4, 0], 0.95, 0.95, 10, PALE);
  parts.pipe([-4.6, DECK_TOP + 2.4, 0], [-4.6, DECK_TOP + 2.7, 0], 1.05, 0.3, 10, DARK);
  parts.block(-7.6, DECK_TOP, 2.6, 2.4, 1.2, 2.8, 0.3, PALE_SHADE);
  parts.bar([2.8, DECK_TOP + 2.9, 0.6], [2.7, DECK_TOP + 9, 0.6], 0.16, STEEL);
  for (const rung of [4.6, 6, 7.1]) {
    parts.bar([2.2 - rung * 0.03, DECK_TOP + rung, 0.6], [3.4, DECK_TOP + rung + 0.1, 0.6], 0.1, STEEL);
  }
  parts.bar([3.9, DECK_TOP + 2.9, 0.2], [4.05, DECK_TOP + 6.4, 0.2], 0.1, STEEL);
  // A crane arm reaching out over the left edge, its cable hanging.
  parts.bar([-8.9, DECK_TOP, -1.5], [-8.9, DECK_TOP + 2.6, -1.5], 0.4, OCHRE);
  parts.truss([-8.2, DECK_TOP + 2.8, -1.5], [-14.6, DECK_TOP + 4.7, -1.5], [0, -0.55, 0], 6, 0.1, OCHRE);
  parts.bar([-14.5, DECK_TOP + 4.3, -1.5], [-14.5, DECK_TOP + 0.2, -1.5], 0.07, BLACK);
  return parts.join();
}

// A railed deck held up by trusses: `top` is its floor, `left`, `right`,
// `near` and `far` its edges, and its braces run back in to `inner` metres
// from the middle at height `foot`. Its near edge is built of three sheets
// that no longer line up.
function addTrussDeck(parts, deck) {
  const width = deck.right - deck.left;
  const middleX = (deck.left + deck.right) / 2;
  const middleZ = (deck.near + deck.far) / 2;
  const depth = deck.near - deck.far;
  parts.box(middleX, deck.top - 0.12, middleZ, width, 0.24, depth, DARK);
  parts.box(middleX, deck.top - 0.5, middleZ - 0.4, width * 0.86, 0.5, depth * 0.8, BLACK);
  const drop = deck.foot - deck.top;
  const lean = (deck.near - deck.inner) * 0.55;
  parts.truss([deck.left, deck.top - 0.1, deck.near], [deck.right, deck.top - 0.1, deck.near], [0, drop, -lean], deck.bays, 0.13, STEEL);
  parts.truss([deck.left, deck.top - 0.1, deck.far], [deck.left, deck.top - 0.1, deck.near], [lean, drop, 0], Math.ceil(deck.bays * 0.7), 0.13, STEEL);
  parts.truss([deck.right, deck.top - 0.1, deck.far], [deck.right, deck.top - 0.1, deck.near], [-lean * 0.6, drop, 0], Math.ceil(deck.bays * 0.7), 0.13, STEEL);
  // The pale edge beam, in three lengths at slightly different heights.
  let left = deck.left - 0.1;
  for (const share of [0.38, 0.27, 0.35]) {
    const length = width * share;
    parts.box(left + length / 2, deck.top - 0.04 + (share - 0.33) * 1.4, deck.near + 0.08, length - 0.12, 0.3, 0.22, PALE);
    left = left + length;
  }
  parts.railing([[deck.left, deck.top, deck.far], [deck.left, deck.top, deck.near], [deck.right, deck.top, deck.near], [deck.right, deck.top, deck.far]], 0.95, 1.5, 0.085, PALE_SHADE);
}

/* ------------------------------------------------------------------ */
/* The piers with their hinged arms                                     */
/* ------------------------------------------------------------------ */

// Where the arm's hinges are, in metres from the middle of its pier.
const ARM_HINGES = {
  elbow: [-6.4, 15.6], outer: [-7.7, 10.9], crown: [-3.1, 14.2], keel: [-2.5, 8.9],
  headTop: [2.3, 13.2], headFoot: [2.8, 8.2], nose: [4.7, 10.8], wrist: [6.4, 9.6], hand: [6.8, 7.4],
};

// Two parallel bars with short rungs between them, from one hinge to another:
// the arm's drilled girders. `width` is how far apart they are.
function addGirder(parts, from, to, z, width, rungs, colourHex) {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const sideX = (-(to[1] - from[1]) / length) * width * 0.5;
  const sideY = ((to[0] - from[0]) / length) * width * 0.5;
  for (const side of [-1, 1]) {
    parts.bar([from[0] + sideX * side, from[1] + sideY * side, z], [to[0] + sideX * side, to[1] + sideY * side, z], width * 0.34, colourHex);
  }
  parts.bar([from[0], from[1], z - 0.12], [to[0], to[1], z - 0.12], width * 0.6, BLACK);
  for (let rung = 1; rung < rungs; rung += 1) {
    const share = rung / rungs;
    const middleX = from[0] + (to[0] - from[0]) * share;
    const middleY = from[1] + (to[1] - from[1]) * share;
    parts.bar([middleX - sideX, middleY - sideY, z + 0.05], [middleX + sideX, middleY + sideY, z + 0.05], width * 0.26, colourHex);
  }
}

// One pier, in its own metres with the sea at y 0: twin pale columns with a
// lattice between, a round working deck, a leaning pylon that goes up out of
// sight, and the great arm that joins it to a red piston standing on its own
// float. The piston is on the left (turn it half round for the other side).
function makePier(THREE, random, isPlain) {
  const parts = makeParts(THREE, random);
  let sides = 14;
  let rungs = 9;
  if (isPlain) {
    sides = 9;
    rungs = 5;
  }
  const deckY = 5.4;
  for (const side of [-1.35, 1.35]) {
    parts.pipe([side, -4, 0], [side, 1.4, 0], 1.75, 1.75, sides, BLACK);
    parts.pipe([side, 1.2, 0], [side, 2.6, 0], 1.7, 1.7, sides, DEEP_RED);
    parts.pipe([side, 2.4, 0], [side, 8.6, 0], 1.6, 1.6, sides, PALE, 0.75);
    // The pylon above, leaning out over the piston.
    parts.pipe([side, 8.4, -0.6], [side - 4.6, 30, -5], 1.6, 1.35, sides, PALE);
  }
  parts.box(0, 3, 0.95, 1, 8, 0.5, BLACK);
  parts.truss([-0.5, 8.4, 1.3], [-0.5, 0.6, 1.3], [1, 0, 0], rungs, 0.12, STEEL);
  parts.truss([-1, 26, -3.6], [0, 9.2, 0.7], [1, 0, 0], rungs + 3, 0.12, STEEL);
  // The working deck round the columns, sheared off on one side.
  parts.box(0.8, deckY, 0.4, 11.4, 0.5, 6.6, PALE, 0.8);
  parts.box(0.8, deckY - 0.45, 0.4, 9.4, 0.5, 5.4, DARK);
  parts.truss([-4.9, deckY - 0.2, 3.6], [6.5, deckY - 0.2, 3.6], [0, -0.9, -1.2], rungs, 0.11, STEEL);
  parts.railing([[-4.9, deckY + 0.25, -1], [-4.9, deckY + 0.25, 3.7], [6.5, deckY + 0.25, 3.7]], 0.9, 1.4, 0.09, STEEL);
  parts.block(3.9, deckY + 0.25, 0.4, 2.2, 1.5, 2.4, 0.3, DARK);
  parts.block(-3.6, deckY + 0.25, 1, 1.2, 1, 1.6, 0.2, RUST_RED);
  // A lower landing at the waterline, part of it hanging.
  parts.box(0.2, 2.5, 0.6, 5.8, 0.3, 5.2, STEEL);
  parts.railing([[-2.6, 2.7, 3.1], [3, 2.7, 3.1]], 0.8, 1.2, 0.08, STEEL);
  parts.plate([[2.4, 3.6], [5.6, 2.9], [5.7, 3.1], [2.5, 3.9]], 2.4, 2, DARK);
  // The arm: two drilled plates joined by girders, all turning on big pins.
  const hinge = ARM_HINGES;
  const armZ = 3.2;
  parts.plate([hinge.outer, hinge.keel, hinge.crown], armZ, 0.6, ARM_GREEN);
  parts.plate([hinge.headFoot, hinge.nose, hinge.headTop], armZ, 0.6, ARM_GREEN);
  for (const edge of [["outer", "keel"], ["keel", "crown"], ["crown", "outer"], ["headFoot", "nose"], ["nose", "headTop"], ["headTop", "headFoot"]]) {
    const from = hinge[edge[0]];
    const to = hinge[edge[1]];
    parts.bar([from[0], from[1], armZ], [to[0], to[1], armZ], 0.86, STEEL);
  }
  parts.bar([-6.6, 11.1, armZ + 0.32], [-3, 11.6, armZ + 0.32], 0.22, STEEL);
  parts.bar([-3, 11.6, armZ + 0.32], [-2.9, 13.6, armZ + 0.32], 0.22, STEEL);
  addGirder(parts, hinge.crown, hinge.headTop, armZ, 0.95, rungs, STEEL);
  addGirder(parts, hinge.keel, hinge.headFoot, armZ, 0.95, rungs, STEEL);
  addGirder(parts, [-2.6, 11.4], [2.6, 11.2], armZ - 0.5, 0.6, rungs, DARK);
  addGirder(parts, [-2.6, 10.2], [2.6, 9.9], armZ - 0.5, 0.6, rungs, DARK);
  addGirder(parts, hinge.elbow, [-8.9, 11.2], armZ, 1.05, rungs, STEEL);
  addGirder(parts, [-8.9, 11.2], [-8, 9.2], armZ, 1.05, 4, STEEL);
  addGirder(parts, [-8, 9.2], hinge.keel, armZ - 0.2, 0.95, rungs, STEEL);
  addGirder(parts, hinge.elbow, [-4.8, 12.6], armZ - 0.7, 0.9, 5, DARK);
  addGirder(parts, hinge.nose, hinge.wrist, armZ, 0.9, 4, STEEL);
  addGirder(parts, hinge.wrist, hinge.hand, armZ, 1, 4, STEEL);
  addGirder(parts, hinge.hand, [3.4, 6.2], armZ - 0.4, 0.8, 5, DARK);
  for (const name of Object.keys(hinge)) {
    let radius = 0.74;
    if (name === "elbow" || name === "outer") {
      radius = 1;
    }
    const pin = hinge[name];
    parts.pipe([pin[0], pin[1], armZ - 0.5], [pin[0], pin[1], armZ + 0.62], radius, radius, sides, STEEL);
    parts.pipe([pin[0], pin[1], armZ + 0.62], [pin[0], pin[1], armZ + 0.7], radius * 0.68, radius * 0.68, sides, BLACK);
    parts.pipe([pin[0], pin[1], armZ + 0.7], [pin[0], pin[1], armZ + 0.84], radius * 0.42, radius * 0.34, sides, PALE_SHADE);
  }
  // The arm's foot on the pier, behind the plates.
  parts.box(0, 9.4, 1.6, 3.6, 2.6, 2.4, DARK);
  parts.box(0, 12, 0.9, 2.4, 3, 1.6, DARK);
  // The piston: a red drum, its thinner sleeve, a brass rod and the float.
  const pistonX = -8;
  parts.pipe([pistonX, 8.6, armZ], [pistonX, 9.4, armZ], 0.8, 0.8, sides, PALE_SHADE);
  parts.pipe([pistonX, 5.2, armZ], [pistonX, 8.6, armZ], 1.75, 1.75, 10, RUST_RED, 0.6);
  parts.pipe([pistonX, 8.5, armZ], [pistonX, 8.75, armZ], 1.85, 1.85, 10, BLACK);
  parts.pipe([pistonX, 1.9, armZ], [pistonX, 5.3, armZ], 1.2, 1.2, 10, DEEP_RED, 0.7);
  parts.pipe([pistonX, -1, armZ], [pistonX, 2, armZ], 0.8, 0.8, 9, BRASS);
  addFloat(parts, pistonX, 0.1, armZ, 3.5, sides);
  addFloat(parts, 5.6, -0.1, -2.6, 2.6, sides);
  return parts.join();
}

// A round red float with pale straps over it, riding at height `y`.
function addFloat(parts, x, y, z, radius, sides) {
  parts.pipe([x, y - 1.4, z], [x, y + 0.25, z], radius * 0.96, radius, sides, DEEP_RED);
  parts.pipe([x, y + 0.25, z], [x, y + radius * 0.32, z], radius, radius * 0.52, sides, RUST_RED);
  parts.pipe([x, y + radius * 0.32, z], [x, y + radius * 0.4, z], radius * 0.52, radius * 0.2, sides, RUST_RED);
  parts.pipe([x, y + 0.12, z], [x, y + 0.32, z], radius * 1.03, radius * 1.03, sides, PALE_SHADE);
  for (let strap = 0; strap < 6; strap += 1) {
    const angle = (strap / 6) * Math.PI * 2 + 0.4;
    const outX = Math.cos(angle);
    const outZ = Math.sin(angle);
    parts.bar([x + outX * radius * 1.01, y + 0.3, z + outZ * radius * 1.01], [x + outX * radius * 0.3, y + radius * 0.4, z + outZ * radius * 0.3], radius * 0.08, PALE_SHADE);
  }
}

/* ------------------------------------------------------------------ */
/* The walkway and its cables                                           */
/* ------------------------------------------------------------------ */

// The middle line of the walkway, from the left platform to the tower.
const WALKWAY_LINE = [[-12.2, 0.75, -14.6], [-11.3, 1.35, -19], [-8.6, 1.15, -26], [-5.4, 1.2, -33], [-2.9, 2.6, -41], [-1.2, 5.2, -48.6]];

// A pale walkway sagging over the sea: a grating between two fat hoses, with
// hoops round them, and splash plates standing along both sides.
function addWalkway(THREE, parts, isPlain) {
  const points = [];
  for (const point of WALKWAY_LINE) {
    points.push(new THREE.Vector3(point[0], point[1], point[2]));
  }
  const line = new THREE.CatmullRomCurve3(points);
  let steps = 34;
  let around = 9;
  if (isPlain) {
    steps = 22;
    around = 6;
  }
  const middle = new THREE.Vector3();
  const forward = new THREE.Vector3();
  const sideways = new THREE.Vector3();
  const upward = new THREE.Vector3(0, 1, 0);
  const lanes = { "-1": [], "1": [] };
  const halfWidth = 1.12;
  const hoseRadius = 0.36;
  const floorPositions = [];
  const floorIndices = [];
  for (let step = 0; step <= steps; step += 1) {
    const share = step / steps;
    line.getPointAt(share, middle);
    line.getTangentAt(share, forward);
    sideways.crossVectors(forward, upward).normalize();
    for (const side of [-1, 1]) {
      lanes[side].push(new THREE.Vector3(middle.x + sideways.x * halfWidth * side, middle.y, middle.z + sideways.z * halfWidth * side));
      floorPositions.push(middle.x + sideways.x * halfWidth * side, middle.y + 0.06, middle.z + sideways.z * halfWidth * side);
      if (step % 2 === 1) {
        const at = lanes[side][step];
        const hoop = new THREE.TorusGeometry(hoseRadius * 1.06, 0.07, 4, around);
        hoop.lookAt(forward);
        hoop.translate(at.x, at.y, at.z);
        parts.add(hoop, STEEL);
      }
      if (step % 5 === 3) {
        // A splash plate bolted to the outside of the hose.
        const at = lanes[side][step];
        const angle = Math.atan2(forward.x, forward.z);
        parts.box(at.x, at.y + 0.52, at.z, 0.08, 0.86, 1.7, PALE_SHADE, 0.8, angle);
      }
    }
    if (step < steps) {
      const first = step * 2;
      floorIndices.push(first, first + 1, first + 2, first + 1, first + 3, first + 2);
    }
  }
  for (const side of [-1, 1]) {
    parts.add(taperedTube(THREE, new THREE.CatmullRomCurve3(lanes[side]), steps, around, hoseRadius, hoseRadius), WHITE);
  }
  const floor = new THREE.BufferGeometry();
  floor.setAttribute("position", new THREE.BufferAttribute(new Float32Array(floorPositions), 3));
  floor.setIndex(floorIndices);
  floor.computeVertexNormals();
  parts.add(floor, ARM_GREEN);
  // Cross ribs over the grating.
  for (let rib = 1; rib < steps; rib += 1) {
    const left = lanes["-1"][rib];
    const right = lanes["1"][rib];
    parts.bar([left.x, left.y + 0.09, left.z], [right.x, right.y + 0.09, right.z], 0.09, DARK);
  }
  // The stout pale pipe that carries it, coming down from high on the left to
  // the tower's wall, and the rods between the two.
  const carrierPoints = [new THREE.Vector3(-33, 16.5, -14), new THREE.Vector3(-19, 11.6, -27), new THREE.Vector3(-9.6, 8.4, -36), new THREE.Vector3(-3, 7.2, -49)];
  const carrier = new THREE.CatmullRomCurve3(carrierPoints);
  parts.add(taperedTube(THREE, carrier, Math.ceil(steps * 0.7), around, 0.34, 0.24), WHITE);
  for (const rod of [[0.52, 0.36, -1], [0.62, 0.62, 1], [0.8, 0.72, -1], [0.86, 0.88, 1]]) {
    carrier.getPointAt(rod[0], middle);
    const foot = lanes[rod[2]][Math.round(rod[1] * steps)];
    const top = [middle.x, middle.y, middle.z];
    const bottom = [foot.x, foot.y + 0.3, foot.z];
    const upper = [top[0] + (bottom[0] - top[0]) * 0.22, top[1] + (bottom[1] - top[1]) * 0.22, top[2] + (bottom[2] - top[2]) * 0.22];
    const lower = [top[0] + (bottom[0] - top[0]) * 0.8, top[1] + (bottom[1] - top[1]) * 0.8, top[2] + (bottom[2] - top[2]) * 0.8];
    parts.pipe(top, upper, 0.24, 0.24, 7, PALE);
    parts.pipe(upper, lower, 0.17, 0.17, 7, BLACK);
    parts.pipe(lower, bottom, 0.24, 0.24, 7, PALE);
    parts.pipe([top[0] - 0.3, top[1], top[2]], [top[0] + 0.3, top[1], top[2]], 0.46, 0.46, 9, STEEL);
  }
  return carrier;
}

// A slack cable between two [x, y, z] ends, hanging `sag` metres below the
// straight line at its middle.
function addCable(THREE, parts, from, to, sag, thickness) {
  const points = [];
  for (let step = 0; step <= 6; step += 1) {
    const share = step / 6;
    points.push(new THREE.Vector3(
      from[0] + (to[0] - from[0]) * share,
      from[1] + (to[1] - from[1]) * share - sag * 4 * share * (1 - share),
      from[2] + (to[2] - from[2]) * share,
    ));
  }
  parts.add(taperedTube(THREE, new THREE.CatmullRomCurve3(points), 12, 4, thickness, thickness), BLACK);
}

// Torn cables hanging from the pipe over the walkway. They hang from their
// own middle, so the whole bunch can swing in the wind. Returns the mesh.
function addSwingingCables(THREE, context, material, carrier) {
  const { group, random, quality } = context;
  const parts = makeParts(THREE, random);
  const anchor = carrier.getPointAt(0.56);
  const count = countFor(quality, 7, 5, 4);
  for (let cable = 0; cable < count; cable += 1) {
    const length = 2.4 + random() * 4.2;
    const startX = (cable - count / 2) * 0.22;
    const drift = (random() - 0.5) * 1.6;
    const points = [
      new THREE.Vector3(startX, 0, -startX * 0.8),
      new THREE.Vector3(startX + drift * 0.5, -length * 0.3, -startX * 0.6),
      new THREE.Vector3(startX + drift * 0.3, -length * 0.7, 0),
      new THREE.Vector3(startX + drift, -length, 0.2),
    ];
    parts.add(taperedTube(THREE, new THREE.CatmullRomCurve3(points), 9, 4, 0.075, 0.045), BLACK);
  }
  const mesh = new THREE.Mesh(parts.join(), material);
  mesh.position.copy(anchor);
  group.add(mesh);
  return mesh;
}

/* ------------------------------------------------------------------ */
/* The dock                                                             */
/* ------------------------------------------------------------------ */

// A flat rectangle of floor at height `y`, textured in metres.
function floorGeometry(THREE, left, right, near, far, y) {
  const geometry = new THREE.PlaneGeometry(right - left, near - far);
  geometry.rotateX(-Math.PI / 2);
  geometry.translate((left + right) / 2, y, (near + far) / 2);
  mapInMetres(THREE, geometry, DECK_METRES, 0.13, 0.07);
  return geometry;
}

// A length of the raised edge from (fromX, fromZ) to (toX, toZ) along its
// foot, facing outward to its left. `profile` is a list of [out, y, v]: metres out
// from the foot, height, and where on the edge texture it is.
function edgeGeometry(THREE, from, to, profile) {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const outX = (to[1] - from[1]) / length;
  const outZ = -(to[0] - from[0]) / length;
  const positions = [];
  const uvs = [];
  const indices = [];
  // Each strip has its own corners, so its folds stay sharp.
  for (let strip = 0; strip < profile.length - 1; strip += 1) {
    const first = positions.length / 3;
    for (const row of [profile[strip], profile[strip + 1]]) {
      for (const end of [[from, 0], [to, length]]) {
        positions.push(end[0][0] + outX * row[0], row[1], end[0][1] + outZ * row[0]);
        uvs.push(end[1] / DECK_METRES + from[0] * 0.25, row[2]);
      }
    }
    indices.push(first, first + 1, first + 2, first + 1, first + 3, first + 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// Makes a steel floor take the weather: puddles gather in broad patches, the
// steel darkens and starts to mirror the sky, and a lightning flash lights
// the whole floor. `uniforms` holds wetness, skyColour and macroMap, `mirror`
// is how strongly it mirrors, 0 to 1, and `drains` is 1 for the texture with
// the open grating in it (see paintDeck), which never holds a puddle, or 0.
function addWetFloor(material, uniforms, mirror, drains) {
  material.onBeforeCompile = function addPuddles(shader) {
    Object.assign(shader.uniforms, uniforms, { mirror: { value: mirror }, drains: { value: drains } });
    shader.vertexShader = "varying vec2 floorPoint;\nvarying float floorUp;\n" + shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\n  floorPoint = position.xz;\n  floorUp = normal.y;",
    );
    shader.fragmentShader = "varying vec2 floorPoint;\nvarying float floorUp;\nuniform float wetness;\nuniform float mirror;\nuniform float drains;\nuniform vec3 skyColour;\nuniform sampler2D macroMap;\n" + shader.fragmentShader
      .replace("#include <map_fragment>", [
        "#include <map_fragment>",
        // The raised tread stands out of the water, so it breaks the mirror.
        "float tread = smoothstep(0.04, 0.2, diffuseColor.g);",
        "vec3 patches = texture2D(macroMap, floorPoint * 0.11 + 0.31).rgb;",
        "diffuseColor.rgb *= 0.74 + 0.5 * patches.g;",
        "float puddle = smoothstep(0.62 - 0.3 * wetness, 0.74 - 0.24 * wetness, patches.r * 0.55 + patches.b * 0.45) * smoothstep(0.8, 0.98, floorUp);",
        "vec2 tile = fract(vMapUv);",
        "puddle *= 1.0 - drains * step(0.5, tile.x) * step(0.25, tile.y) * step(tile.y, 0.5);",
        "float soaked = max(puddle * (0.35 + 0.65 * wetness), wetness * 0.3);",
        "diffuseColor.rgb *= 1.0 - 0.3 * soaked;",
      ].join("\n"))
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(roughness, 0.2, soaked * 0.8);")
      .replace("#include <opaque_fragment>", [
        "#include <opaque_fragment>",
        "float shine = 1.0 - max(dot(normalize(vViewPosition), normal), 0.0);",
        // Only level steel mirrors the sky; upright plates just look wet.
        "gl_FragColor.rgb = mix(gl_FragColor.rgb, skyColour * (1.0 - 0.7 * tread), smoothstep(0.5, 0.98, floorUp) * mirror * soaked * (0.02 + (0.14 + 0.36 * puddle) * shine * shine * shine + 0.16 * puddle));",
      ].join("\n"));
  };
  material.customProgramCacheKey = function cacheKey() {
    return "fishing-wet-steel";
  };
}

// The dock under your feet, its raised and striped edge, the platforms at
// both ends and the jetties running out from them. Returns the uniforms the
// weather changes: { wetness, skyColour }.
function addDock(THREE, context, parts) {
  const { group, random, quality, textures } = context;
  let size = 1024;
  let anisotropy = 8;
  if (quality === "low") {
    size = 512;
    anisotropy = 2;
  } else if (quality === "medium") {
    anisotropy = 4;
  }
  const uniforms = { wetness: { value: 0 }, skyColour: { value: new THREE.Color("#a9bfae") }, macroMap: { value: textures.macro } };
  const floorMaterial = new THREE.MeshStandardMaterial({ map: textureFrom(THREE, paintDeck(random, size), true, anisotropy), roughness: 0.62, metalness: 0.15 });
  addWetFloor(floorMaterial, uniforms, 1, 1);
  const edgeMaterial = new THREE.MeshStandardMaterial({ map: textureFrom(THREE, paintEdge(random, size), true, anisotropy), roughness: 0.6, metalness: 0.1 });
  addWetFloor(edgeMaterial, uniforms, 0.4, 0);
  const floors = [floorGeometry(THREE, -DOCK_HALF_WIDTH, DOCK_HALF_WIDTH, 3, EDGE_INNER_Z, 0.014)];
  const reach = EDGE_INNER_Z - EDGE_FACE_Z;
  const mainEdge = [[0, 0.014, 0.002], [0.05, EDGE_TOP - 0.02, 0.04], [0.12, EDGE_TOP, 0.055], [reach - 0.06, EDGE_TOP, 0.77], [reach, EDGE_TOP - 0.06, 0.8], [reach, -1.6, 0.995]];
  const edges = [edgeGeometry(THREE, [-DOCK_HALF_WIDTH, EDGE_INNER_Z], [DOCK_HALF_WIDTH, EDGE_INNER_Z], mainEdge)];
  const stepEdge = [[-0.6, PLATFORM_TOP + 0.005, 0.5], [0, PLATFORM_TOP + 0.005, 0.77], [0.03, PLATFORM_TOP - 0.03, 0.8], [0.03, -1.6, 0.98]];
  for (const side of [-1, 1]) {
    const jettyLeft = Math.min(side * 8.7, side * 14.6);
    const jettyRight = Math.max(side * 8.7, side * 14.6);
    const platformLeft = Math.min(side * DOCK_HALF_WIDTH, side * PLATFORM_END_X);
    const platformRight = Math.max(side * DOCK_HALF_WIDTH, side * PLATFORM_END_X);
    floors.push(floorGeometry(THREE, platformLeft, platformRight, 3, -4.9, PLATFORM_TOP));
    floors.push(floorGeometry(THREE, jettyLeft, jettyRight, -4.9, -16, PLATFORM_TOP));
    edges.push(edgeGeometry(THREE, [platformLeft, -4.9], [platformRight, -4.9], stepEdge));
    edges.push(edgeGeometry(THREE, [jettyLeft, -16], [jettyRight, -16], stepEdge));
    if (side < 0) {
      edges.push(edgeGeometry(THREE, [-DOCK_HALF_WIDTH, -4.9], [-DOCK_HALF_WIDTH, 3], stepEdge));
      edges.push(edgeGeometry(THREE, [jettyRight, -16], [jettyRight, -4.9], stepEdge));
      edges.push(edgeGeometry(THREE, [jettyLeft, -4.9], [jettyLeft, -16], stepEdge));
    } else {
      edges.push(edgeGeometry(THREE, [DOCK_HALF_WIDTH, 3], [DOCK_HALF_WIDTH, -4.9], stepEdge));
      edges.push(edgeGeometry(THREE, [jettyLeft, -4.9], [jettyLeft, -16], stepEdge));
      edges.push(edgeGeometry(THREE, [jettyRight, -16], [jettyRight, -4.9], stepEdge));
    }
    addJettyFittings(THREE, parts, random, side, jettyLeft, jettyRight);
  }
  const floorMesh = new THREE.Mesh(joinGeometries(THREE, floors), floorMaterial);
  floorMesh.receiveShadow = true;
  group.add(floorMesh);
  const edgeMesh = new THREE.Mesh(joinGeometries(THREE, edges), edgeMaterial);
  edgeMesh.receiveShadow = true;
  group.add(edgeMesh);
  addDockFittings(THREE, parts, random);
  // The number sprayed on the plates.
  const stencil = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 0.62), new THREE.MeshStandardMaterial({ map: textureFrom(THREE, paintStencil(random), false, 1), roughness: 0.8, transparent: true, depthWrite: false }));
  stencil.rotation.x = -Math.PI / 2;
  stencil.position.set(-1.45, 0.022, -1.82);
  stencil.receiveShadow = true;
  group.add(stencil);
  return uniforms;
}

// The small things on the dock itself, all low: mooring bitts and cleats on
// the edge, a coil of rope, a hose and a cable cover.
function addDockFittings(THREE, parts, random) {
  for (const side of [-1, 1]) {
    // A pair of bitts on a base plate, with a few turns of rope round one.
    const bittX = side * 4.35;
    parts.box(bittX, EDGE_TOP + 0.02, -3.95, 0.95, 0.04, 0.42, DARK);
    for (const post of [-0.26, 0.26]) {
      parts.pipe([bittX + post, EDGE_TOP, -3.95], [bittX + post, EDGE_TOP + 0.3, -3.95], 0.105, 0.105, 12, RUST_RED, 0.6);
      parts.pipe([bittX + post, EDGE_TOP + 0.3, -3.95], [bittX + post, EDGE_TOP + 0.36, -3.95], 0.145, 0.125, 12, STEEL);
    }
    for (let wind = 0; wind < 4; wind += 1) {
      const loop = new THREE.TorusGeometry(0.125, 0.022, 5, 14);
      loop.rotateX(Math.PI / 2 + (random() - 0.5) * 0.16);
      loop.translate(bittX - 0.26, EDGE_TOP + 0.07 + wind * 0.042, -3.95);
      parts.add(loop, PALE_SHADE);
    }
    // A cleat: two short horns on a foot.
    const cleatX = side * 1.95;
    parts.box(cleatX, EDGE_TOP + 0.05, -3.98, 0.12, 0.1, 0.09, DARK);
    parts.pipe([cleatX - 0.2, EDGE_TOP + 0.125, -3.98], [cleatX + 0.2, EDGE_TOP + 0.115, -3.98], 0.028, 0.028, 7, STEEL);
  }
  // A coil of rope at the foot of the edge.
  for (let wind = 0; wind < 9; wind += 1) {
    const loop = new THREE.TorusGeometry(0.17 + (wind % 5) * 0.045, 0.024, 5, 18);
    loop.rotateX(Math.PI / 2 + (random() - 0.5) * 0.07);
    loop.translate(3.15 + (random() - 0.5) * 0.03, 0.04 + Math.floor(wind / 5) * 0.045, -2.62 + (random() - 0.5) * 0.03);
    parts.add(loop, "#8d8a68");
  }
  // A black hose lying from the platform to the edge.
  const hose = [[-7.4, 0.06, -1.7], [-5.9, 0.06, -2.1], [-4.6, 0.06, -2.75], [-3.7, 0.06, -2.7], [-3.35, 0.09, -2.98], [-3.3, 0.2, -3.2], [-3.2, 0.2, -4.7], [-3.18, 0.1, -4.96], [-3.18, -0.6, -5]];
  const points = [];
  for (const point of hose) {
    points.push(new THREE.Vector3(point[0], point[1], point[2]));
  }
  parts.add(taperedTube(THREE, new THREE.CatmullRomCurve3(points), 44, 7, 0.042, 0.042), BLACK);
}

// What stands on one jetty and along its sides (`side` -1 left, 1 right).
function addJettyFittings(THREE, parts, random, side, left, right) {
  const innerX = side * 8.7;
  const floor = PLATFORM_TOP;
  // Its red hull shows under the striped edge, in plates that never quite
  // line up; old tyres hang as fenders.
  let from = -5;
  for (const length of [3.4, 2.6, 3.1, 1.95]) {
    parts.box(innerX - side * (0.05 + random() * 0.03), -0.72, from - length / 2, 0.08, 1.85, length - 0.05, RUST_RED, 0.35);
    from = from - length;
  }
  for (let fender = 0; fender < 4; fender += 1) {
    const tyre = new THREE.TorusGeometry(0.36, 0.13, 6, 14);
    tyre.rotateY(Math.PI / 2);
    tyre.translate(innerX - side * 0.12, 0.02 + (random() - 0.5) * 0.08, -6.4 - fender * 2.7);
    parts.add(tyre, BLACK);
  }
  for (const pile of [-5.6, -10.6, -15.6]) {
    parts.pipe([innerX - side * 0.24, -2, pile], [innerX - side * 0.24, floor + 0.55, pile], 0.2, 0.2, 9, DEEP_RED);
    parts.pipe([innerX - side * 0.24, floor + 0.55, pile], [innerX - side * 0.24, floor + 0.62, pile], 0.24, 0.2, 9, PALE_SHADE);
  }
  if (side > 0) {
    parts.railing([[left + 0.2, floor, -15.85], [right - 0.1, floor, -15.85], [right - 0.1, floor, -4]], 1, 1.3, 0.055, PALE_SHADE);
    // Cargo containers and cable drums.
    addContainer(parts, 13, floor, -12.4, 2.1, 1.75, 3.8, TEAL, 0.06);
    addContainer(parts, 13.4, floor, -8.2, 1.7, 1.5, 2.2, PALE_SHADE, -0.2);
    addContainer(parts, 13.1, floor + 1.75, -13, 1.3, 0.8, 1.6, OCHRE, 0.3);
    for (const drum of [[9.9, -12.6, 0.55, 0], [10.2, -14.3, 0.7, 1.2]]) {
      addCableDrum(parts, drum[0], floor, drum[1], drum[2]);
    }
    addLampPost(parts, 9.3, floor, -15.4, 4.4, -1);
    return;
  }
  parts.railing([[right - 0.4, floor, -15.85], [-10.6, floor, -15.85]], 1, 1.1, 0.055, PALE_SHADE);
  parts.railing([[left + 0.1, floor, -4], [left + 0.1, floor, -15.85], [-13.6, floor, -15.85]], 1, 1.3, 0.055, PALE_SHADE);
  // The pump house, its pipes, and crates by the walkway's gate.
  parts.block(-12.9, floor, -8.4, 2.4, 2.1, 3.2, 0.25, PALE, 0.75);
  parts.box(-11.66, floor + 1.35, -8.6, 0.08, 0.5, 1.4, BLACK);
  parts.box(-12.9, floor + 2.2, -8.4, 2.6, 0.16, 3.4, RUST_RED);
  parts.pipe([-11.5, floor, -9.6], [-11.5, floor + 1.7, -9.6], 0.13, 0.13, 8, STEEL);
  parts.pipe([-11.5, floor + 1.7, -9.6], [-12.6, floor + 1.7, -9.6], 0.13, 0.13, 8, STEEL);
  addContainer(parts, -10.1, floor, -12.4, 1.1, 0.8, 1.3, TEAL, 0.3);
  addContainer(parts, -10, floor + 0.8, -12.5, 0.8, 0.55, 0.8, OCHRE, -0.25);
  // The gate the walkway hangs from.
  for (const post of [-13.6, -10.7]) {
    parts.bar([post, floor, -15.2], [post, floor + 2.7, -15.2], 0.2, RUST_RED);
    parts.bar([post, floor + 2.5, -15.2], [post, floor, -13.6], 0.12, RUST_RED);
  }
  parts.bar([-13.8, floor + 2.7, -15.2], [-10.5, floor + 2.7, -15.2], 0.24, RUST_RED);
  addLampPost(parts, -9.2, floor, -15.5, 4.1, 1);
}

// A cargo container standing on `bottom`: a ribbed box in a frame of heavier
// corner posts, with door bars on the side you see.
function addContainer(parts, x, bottom, z, width, height, depth, colourHex, turnY) {
  parts.box(x, bottom + height / 2 + 0.04, z, width, height - 0.08, depth, colourHex, 0.72, turnY);
  const cosine = Math.cos(turnY);
  const sine = Math.sin(turnY);
  // A point on the container, given its own across and along.
  function place(across, up, along) {
    return [x + across * cosine + along * sine, bottom + up, z - across * sine + along * cosine];
  }
  const halfWidth = width / 2;
  const halfDepth = depth / 2;
  const thickness = Math.max(0.07, width * 0.055);
  for (const across of [-halfWidth, halfWidth]) {
    for (const along of [-halfDepth, halfDepth]) {
      parts.bar(place(across, 0, along), place(across, height, along), thickness, colourHex);
    }
    parts.bar(place(across, height, -halfDepth), place(across, height, halfDepth), thickness, colourHex);
    parts.bar(place(across, thickness * 0.5, -halfDepth), place(across, thickness * 0.5, halfDepth), thickness, DARK);
  }
  for (const up of [thickness * 0.5, height * 0.52, height]) {
    parts.bar(place(-halfWidth, up, halfDepth), place(halfWidth, up, halfDepth), thickness * 0.8, colourHex);
  }
  for (const across of [-0.5, -0.12, 0.12, 0.5]) {
    parts.bar(place(across * halfWidth, height * 0.08, halfDepth + 0.05), place(across * halfWidth, height * 0.94, halfDepth + 0.05), thickness * 0.4, STEEL);
  }
}

// A cable drum lying on its rim: two round cheeks with cable wound between.
function addCableDrum(parts, x, floor, z, radius) {
  parts.pipe([x - radius * 0.6, floor + radius, z], [x - radius * 0.48, floor + radius, z], radius, radius, 14, OCHRE);
  parts.pipe([x + radius * 0.48, floor + radius, z], [x + radius * 0.6, floor + radius, z], radius, radius, 14, OCHRE);
  parts.pipe([x - radius * 0.5, floor + radius, z], [x + radius * 0.5, floor + radius, z], radius * 0.68, radius * 0.68, 12, BLACK);
  parts.pipe([x - radius * 0.7, floor + radius, z], [x + radius * 0.7, floor + radius, z], radius * 0.16, radius * 0.16, 8, DARK);
}

// A lamp post with a bent neck, its lamp hanging to `toward` (-1 or 1).
function addLampPost(parts, x, floor, z, height, toward) {
  parts.pipe([x, floor, z], [x, floor + height, z], 0.1, 0.06, 8, STEEL);
  parts.pipe([x, floor, z], [x, floor + 0.3, z], 0.17, 0.15, 8, DARK);
  parts.bar([x, floor + height, z], [x + toward * 0.75, floor + height + 0.22, z], 0.08, STEEL);
  parts.box(x + toward * 0.85, floor + height + 0.16, z, 0.42, 0.14, 0.24, DARK);
}

/* ------------------------------------------------------------------ */
/* Far rigs                                                             */
/* ------------------------------------------------------------------ */

// The rigs in the haze: a whole platform town on red legs to the right, a
// sunken tower leaning on the left, and plain ones further out and to the
// sides for wide screens. Two meshes, one paler than the other.
function addFarRigs(THREE, context, panels) {
  const { group, random, quality } = context;
  const near = [];
  near.push(setDown(makePlatformTown(THREE, random), 47, 0, -132, 1, -0.2, 0));
  near.push(setDown(makeTower(THREE, random, true), -52, -5, -128, 1.25, 0.5, 0.16));
  near.push(setDown(makePier(THREE, random, true), -84, 0, -96, 1.15, 0.4, 0));
  near.push(setDown(makePier(THREE, random, true), 96, -1, -104, 1.2, Math.PI - 0.3, 0.05));
  const nearMaterial = landmarkMaterial(THREE, context, { map: panels, vertexColors: true, roughness: 0.9 }, 0.66);
  group.add(new THREE.Mesh(joinGeometries(THREE, near), nearMaterial));
  const far = [];
  far.push(setDown(makePier(THREE, random, true), -21, 0, -190, 1.4, 0, 0));
  far.push(setDown(makeTower(THREE, random, true), 24, 0, -235, 1.5, -0.3, -0.05));
  if (quality !== "low") {
    far.push(setDown(makeTower(THREE, random, true), -150, 0, -200, 1.7, 0.3, 0));
    far.push(setDown(makePlatformTown(THREE, random), 165, 0, -210, 1.2, 0.3, 0));
    far.push(setDown(makePier(THREE, random, true), -74, 0, -225, 1.5, Math.PI, -0.04));
    far.push(setDown(makePier(THREE, random, true), 104, 0, -240, 1.5, Math.PI, 0));
  }
  const farMaterial = landmarkMaterial(THREE, context, { map: panels, vertexColors: true, roughness: 0.95 }, 0.84);
  group.add(new THREE.Mesh(joinGeometries(THREE, far), farMaterial));
}

// A drilling platform like the ones across the water from the docks: a deep
// dark hull on red legs, piled with white and ochre blocks, silos and a dish.
function makePlatformTown(THREE, random) {
  const parts = makeParts(THREE, random);
  for (const leg of [[-15, 5], [-3, 5], [10, 5], [-9, -7], [6, -7]]) {
    parts.pipe([leg[0], -4, leg[1]], [leg[0], 5, leg[1]], 1.5, 1.7, 9, RUST_RED);
    parts.pipe([leg[0], 4.6, leg[1]], [leg[0], 7.2, leg[1]], 1.7, 3.4, 9, DEEP_RED);
  }
  parts.box(-2.5, 9, -1, 36, 4, 19, DARK, 0.7);
  parts.box(-2.5, 11.2, -1, 37, 0.5, 20, STEEL);
  parts.plate([[15, 11], [23, 11], [15, 7.4]], -1, 14, DARK);
  parts.railing([[-21, 11.4, 9], [22, 11.4, 9]], 1.2, 3, 0.2, PALE_SHADE);
  const blocks = [[-16, 7.5, 6, 13, OCHRE], [-9.5, 6, 7, 9, WHITE], [-3.4, 5, 6, 6.5, RUST_RED], [2.6, 6.4, 7, 9.5, PALE], [8.6, 5, 6, 11.5, OCHRE], [-13, 5, -5, 17, PALE], [-2, 7, -6, 12, WHITE], [12.5, 4, 2, 5.5, PALE_SHADE]];
  for (const spot of blocks) {
    parts.block(spot[0], 11.4, spot[2] - 2, spot[1], spot[3], 6, 0.7, spot[4], 0.8);
    parts.box(spot[0], 11.4 + spot[3] - 1.6, spot[2] + 1.05, spot[1] * 0.6, 0.4, 0.2, BLACK);
    parts.box(spot[0] + 0.4, 11.4 + spot[3] + 0.4, spot[2] - 2, spot[1] * 0.5, 0.8, 3, DARK);
  }
  for (const silo of [16.4, 19.4]) {
    parts.pipe([silo, 11.4, 4], [silo, 19, 4], 1.25, 1.25, 10, WHITE);
    parts.pipe([silo, 19, 4], [silo, 19.8, 4], 1.35, 0.4, 10, DARK);
  }
  // The dish, tipped up on the tallest block, and a few masts.
  parts.pipe([-15, 24.4, 4], [-14.2, 27, 4.6], 0.5, 0.4, 6, STEEL);
  parts.pipe([-14.2, 26.8, 4.4], [-13.4, 28.2, 5.6], 0.8, 3.4, 16, WHITE);
  for (const mast of [[-12, 28.4, 9], [3, 21, 7], [9.4, 23, 8]]) {
    parts.bar([mast[0], mast[1], 0], [mast[0] + 0.3, mast[1] + mast[2], 0], 0.3, STEEL);
  }
  return parts.join();
}

/* ------------------------------------------------------------------ */
/* Lights, buoy and spray                                               */
/* ------------------------------------------------------------------ */

// Glows round lamps: soft quads facing the dock, all in one mesh, which only
// brighten what is behind them. Each spot is [x, y, z, size, colour].
function makeGlows(THREE, texture, spots) {
  const quads = [];
  for (const spot of spots) {
    const quad = new THREE.PlaneGeometry(spot[3], spot[3]);
    quad.translate(spot[0], spot[1], spot[2]);
    const colour = new THREE.Color(spot[4]);
    const colours = new Float32Array(12);
    for (let corner = 0; corner < 4; corner += 1) {
      colours[corner * 3] = colour.r;
      colours[corner * 3 + 1] = colour.g;
      colours[corner * 3 + 2] = colour.b;
    }
    quad.setAttribute("color", new THREE.BufferAttribute(colours, 3));
    quads.push(quad);
  }
  const material = new THREE.MeshBasicMaterial({ map: texture, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const mesh = new THREE.Mesh(joinGeometries(THREE, quads), material);
  mesh.renderOrder = 4;
  return mesh;
}

// The number board, the steady lamps, the red beacons that blink, and two
// searchlights that come on in bad weather. Returns what the weather and the
// clock change.
function addLights(THREE, context) {
  const { group, kit } = context;
  const glowTexture = textureFrom(THREE, paintGlow(), false, 1);
  const boardMaterial = capFog(new THREE.MeshBasicMaterial({ map: textureFrom(THREE, paintNumberBoard(), false, 1), transparent: true }), { value: 0.12 });
  const board = new THREE.Mesh(new THREE.PlaneGeometry(3 * TOWER_SCALE, 3 * TOWER_SCALE), boardMaterial);
  const frontZ = TOWER_Z + 5.84 * TOWER_SCALE;
  board.position.set(TOWER_X - 0.4 * TOWER_SCALE, (WALL_BOTTOM + 2) * TOWER_SCALE + WATER_LEVEL, frontZ);
  group.add(board);
  const lampY = (WALL_TOP - 1.4) * TOWER_SCALE + WATER_LEVEL;
  const lamps = makeGlows(THREE, glowTexture, [
    [TOWER_X + 0.35 * TOWER_SCALE, lampY, frontZ + 0.8, 5.2, "#ffd890"],
    [TOWER_X + 1.65 * TOWER_SCALE, lampY, frontZ + 0.8, 5.2, "#ffd890"],
    [TOWER_X - 0.4 * TOWER_SCALE, (WALL_BOTTOM + 2) * TOWER_SCALE + WATER_LEVEL, frontZ + 0.5, 13, "#7a2216"],
    [TOWER_X + 1.6, (FOOT_TOP + 0.8) * TOWER_SCALE + WATER_LEVEL, frontZ + 0.6, 4.4, "#d8702c"],
    [8.45, PLATFORM_TOP + 4.5, -15.3, 2.2, "#ffcf8a"],
    [-8.35, PLATFORM_TOP + 4.2, -15.4, 2.2, "#ffcf8a"],
    [-15.4, 6, -42.6, 2.4, "#ffb060"],
    [18, 5.9, -40.6, 2.4, "#ffb060"],
    [35, 17, -122, 12, "#c98a4a"],
    [44, 15, -122, 10, "#c98a4a"],
  ]);
  group.add(lamps);
  const deckY = DECK_TOP * TOWER_SCALE + WATER_LEVEL;
  // The beacons sit on the deck's corners and on the tips of the masts.
  const beacons = makeGlows(THREE, glowTexture, [
    [TOWER_X - 10.6 * TOWER_SCALE, deckY + 0.9, TOWER_Z + 7.2, 4.4, "#ff4a34"],
    [TOWER_X + 7.4 * TOWER_SCALE, deckY + 2.35, TOWER_Z + 6, 4.4, "#ff4a34"],
    [TOWER_X + 2.7 * TOWER_SCALE, deckY + 7.8, TOWER_Z + 0.7, 5.2, "#ff4a34"],
    [35.5, 37.6, -134, 14, "#ff4a34"],
    [-43.9, 24.6, -128.5, 10, "#ff4a34"],
  ]);
  group.add(beacons);
  // The searchlights hang from the truss deck and sweep over the sea.
  const beamMaterial = new THREE.MeshBasicMaterial({ map: kit.lightShaft(), color: "#dff2dc", transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide });
  const beams = [];
  for (const beam of [[TOWER_X - 8.6, 0.62], [TOWER_X + 5.4, -0.7]]) {
    const geometry = new THREE.PlaneGeometry(1, 30, 2, 10);
    geometry.translate(0, -15, 0);
    const position = geometry.getAttribute("position");
    for (let corner = 0; corner < position.count; corner += 1) {
      // Narrow at the lamp, wide where it meets the sea.
      const width = 0.6 - position.getY(corner) * 0.3;
      position.setX(corner, position.getX(corner) * width);
    }
    const mesh = new THREE.Mesh(geometry, beamMaterial);
    mesh.position.set(beam[0], deckY - 0.9, TOWER_Z + 8.6);
    mesh.rotation.z = -beam[1];
    mesh.renderOrder = 5;
    mesh.visible = false;
    group.add(mesh);
    beams.push({ mesh, angle: -beam[1] });
  }
  return { glowTexture, boardMaterial, lampMaterial: lamps.material, beaconMaterial: beacons.material, beamMaterial, beams };
}

// A red buoy with a cage and a lamp, off to the right of the lines. It rides
// the swell (see build). Returns its group.
function addBuoy(THREE, context, material, glowTexture) {
  const parts = makeParts(THREE, context.random);
  addFloat(parts, 0, 0, 0, 1.15, 14);
  for (let leg = 0; leg < 4; leg += 1) {
    const angle = (leg / 4) * Math.PI * 2 + 0.5;
    parts.bar([Math.cos(angle) * 0.62, 0.3, Math.sin(angle) * 0.62], [Math.cos(angle) * 0.2, 2.1, Math.sin(angle) * 0.2], 0.07, PALE_SHADE);
  }
  parts.pipe([0, 1.15, 0], [0, 1.22, 0], 0.46, 0.46, 10, STEEL);
  parts.pipe([0, 2.05, 0], [0, 2.4, 0], 0.17, 0.14, 8, OCHRE);
  const buoy = new THREE.Group();
  buoy.add(new THREE.Mesh(parts.join(), material));
  buoy.add(makeGlows(THREE, glowTexture, [[0, 2.3, 0.3, 2.2, "#ffa850"]]));
  buoy.position.set(7.6, WATER_LEVEL, -22);
  context.group.add(buoy);
  return buoy;
}

// White water bursting at the feet of the tower and piers: soft puffs that
// rise and fall in turn, bigger the rougher the sea. Returns { update(clock,
// roughness) }.
function addLegSpray(THREE, context) {
  const { group, random, quality } = context;
  const spots = [
    [TOWER_X - 3.4, TOWER_Z + 4.6, 4.4], [TOWER_X + 1.8, TOWER_Z + 4.8, 5], [TOWER_X + 4.8, TOWER_Z + 3.6, 3.8],
    [-20.5, -44.4, 3.4], [-26.4, -40.6, 4], [22, -42.4, 3.4], [28, -38.6, 4], [-16, -46, 3], [17.4, -44, 3],
    [-9.4, -16.9, 2.1], [9.8, -17, 2.3],
  ];
  if (quality !== "low") {
    spots.push([TOWER_X - 0.6, TOWER_Z + 5.4, 5.4], [-24.6, -40.2, 3.4], [26.2, -38.2, 3.4]);
  }
  const material = new THREE.MeshBasicMaterial({ map: textureFrom(THREE, paintBurst(random), false, 1), color: "#dcebe2", transparent: true, opacity: 0.5, depthWrite: false });
  const items = [];
  const phases = [];
  for (const spot of spots) {
    items.push({ x: spot[0], y: WATER_LEVEL, z: spot[1], scale: 1, rotation: 0 });
    phases.push(random());
  }
  const mesh = placeMany(THREE, group, new THREE.PlaneGeometry(1, 1), material, items);
  mesh.renderOrder = 2;
  mesh.frustumCulled = false;
  const matrix = new THREE.Matrix4();
  // How many puffs have gone by: added up frame by frame, so a change in the
  // weather changes the pace and never makes them jump.
  let puffsGone = 0;
  let lastClock = 0;
  // Puts each puff where it is in its own rise and fall.
  function update(clock, roughness) {
    puffsGone += Math.max(0, clock - lastClock) * (0.17 + 0.09 * roughness);
    lastClock = clock;
    for (let index = 0; index < spots.length; index += 1) {
      const spot = spots[index];
      const beat = (puffsGone + phases[index]) % 1;
      const burst = Math.sin(Math.min(beat * 2.6, 1) * Math.PI * 0.5) * (1 - beat) * (1 - beat);
      const width = spot[2] * (0.75 + beat * 0.6);
      const height = spot[2] * (0.16 + burst * (0.35 + 1.5 * roughness));
      matrix.makeScale(width, height, 1);
      matrix.setPosition(spot[0], WATER_LEVEL + height * 0.4, spot[1]);
      mesh.setMatrixAt(index, matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
  return { material, update };
}

/* ------------------------------------------------------------------ */
/* The place                                                            */
/* ------------------------------------------------------------------ */

// Builds the Sinking Docks into `context` (see scene-parts.js).
export function build(THREE, context) {
  const { group, settings, random, quality, extras } = context;
  // The sky and the sun are made by now; what is left in the settings is what
  // the water mirrors. Its own is darker than the sky overhead, as if it lay
  // under all this steel, with the glint straight ahead.
  const seaLook = sinkingDocksLook.water;
  Object.assign(settings, { zenith: seaLook.zenith, horizon: seaLook.horizon, sunDirection: seaLook.sunDirection });
  const isPlain = quality === "low";
  let panelSize = 1024;
  let anisotropy = 4;
  if (isPlain) {
    panelSize = 512;
    anisotropy = 1;
  }
  const panels = textureFrom(THREE, paintPanels(random, panelSize), true, anisotropy);
  const steel = landmarkMaterial(THREE, context, { map: panels, vertexColors: true, roughness: 0.78, metalness: 0.05 }, settings.landmarkHaze);

  // Everything of steel that never moves, from the dock to the tower.
  const parts = makeParts(THREE, random);
  const dockWet = addDock(THREE, context, parts);
  const carrier = addWalkway(THREE, parts, isPlain);
  addCable(THREE, parts, [-14.6, 5.4, -44], [TOWER_X - 5.3, 6.9, TOWER_Z + 4.6], 1.6, 0.06);
  addCable(THREE, parts, [-15.2, 4.6, -43.4], [TOWER_X - 5.3, 6.4, TOWER_Z + 4.8], 2.6, 0.06);
  addCable(THREE, parts, [16.6, 5.2, -42], [TOWER_X + 5.3, 7.6, TOWER_Z + 4.6], 1.4, 0.06);
  addCable(THREE, parts, [17.2, 4.6, -41.6], [TOWER_X + 5.3, 6.4, TOWER_Z + 4.8], 2.4, 0.06);
  const pieces = [
    parts.join(),
    setDown(makeTower(THREE, random, isPlain), TOWER_X, WATER_LEVEL, TOWER_Z, TOWER_SCALE, 0, 0),
    setDown(makePier(THREE, random, isPlain), -20.5, WATER_LEVEL, -46, 0.78, 0.06, 0),
    setDown(makePier(THREE, random, isPlain), 22, WATER_LEVEL, -44, 0.78, Math.PI - 0.08, 0),
  ];
  const works = new THREE.Mesh(joinGeometries(THREE, pieces), steel);
  works.castShadow = true;
  works.receiveShadow = true;
  group.add(works);

  addFarRigs(THREE, context, panels);
  const cables = addSwingingCables(THREE, context, steel, carrier);
  const lights = addLights(THREE, context);
  const buoy = addBuoy(THREE, context, steel, lights.glowTexture);
  const spray = addLegSpray(THREE, context);

  // The weather now, for the clock: 0 calm to 1 a storm.
  let roughness = 0;
  let gust = 0;

  extras.animate = function animate(clock) {
    const swell = 0.08 + 0.3 * roughness;
    buoy.position.y = WATER_LEVEL + Math.sin(clock * 1.05) * swell + Math.sin(clock * 0.63 + 1) * swell * 0.6;
    buoy.rotation.x = Math.sin(clock * 0.9 + 0.8) * (0.07 + 0.16 * roughness);
    buoy.rotation.z = Math.sin(clock * 0.74) * (0.08 + 0.18 * roughness);
    cables.rotation.z = Math.sin(clock * 0.8) * (0.035 + 0.09 * roughness) + 0.12 * gust;
    cables.rotation.x = Math.sin(clock * 0.57 + 2) * (0.03 + 0.06 * roughness);
    // The beacons come on for a moment every three seconds.
    const blink = Math.max(0, Math.sin(clock * 2.1 + 1.4));
    lights.beaconMaterial.opacity = 0.22 + 0.78 * blink * blink;
    for (let index = 0; index < lights.beams.length; index += 1) {
      const beam = lights.beams[index];
      beam.mesh.rotation.z = beam.angle + Math.sin(clock * 0.24 + index * 2.2) * 0.3;
    }
    spray.update(clock, roughness);
  };

  const clearSky = new THREE.Color("#a9bfae");
  const stormSky = new THREE.Color("#7c9188");
  const flashColour = new THREE.Color(0.85, 0.92, 1);
  const sprayColour = spray.material.color.clone();
  extras.setWeather = function setWeather(weather) {
    roughness = Math.max(weather.storminess, weather.wetness * 0.45);
    gust = weather.gust;
    dockWet.wetness.value = weather.wetness;
    dockWet.skyColour.value.copy(clearSky).lerp(stormSky, weather.cloudiness).lerp(flashColour, Math.min(0.85, weather.lightningGlow * 0.7));
    steel.roughness = 0.78 - 0.4 * weather.wetness;
    steel.color.setScalar(1 - 0.2 * weather.wetness);
    // Lamps show up as the light goes.
    lights.lampMaterial.opacity = 0.32 + 0.68 * weather.cloudiness;
    lights.boardMaterial.color.setScalar(1 + 0.9 * weather.cloudiness);
    lights.beamMaterial.opacity = 0.05 * weather.wetness + 0.17 * weather.storminess;
    for (const beam of lights.beams) {
      beam.mesh.visible = lights.beamMaterial.opacity > 0.004;
    }
    spray.material.opacity = 0.35 + 0.5 * roughness;
    spray.material.color.copy(sprayColour).multiplyScalar(1 - 0.4 * weather.cloudiness);
  };
}

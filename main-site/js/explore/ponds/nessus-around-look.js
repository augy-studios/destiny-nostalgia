// Explore: what the stone, the machine panels, the ground and the milk of the
// Cistern look like (see nessus-around.js). Every picture is painted here, once,
// and tiles. One material draws all the solid things of the place: each corner
// says which picture it takes and how mossy it is (nessus-around-stone.js).

import { seededRandom } from "../../fishing/fish-models.js";
import { drawWrapped, paintSurface } from "./around-kit.js";

const FULL_TURN = Math.PI * 2;
// Metres that one tile of each picture covers.
const STONE_TILE = 11;
const PANEL_TILE = 9;
const GROUND_TILE = 5;
const STRATA_TILE = 9;
// The way to the sun, as in the pond itself (nessus-look.js).
export const SUN_WAY = [-0.58, 0.74, 0.34];

/* ------------------------------------------------------------------ */
/* Pictures                                                             */
/* ------------------------------------------------------------------ */

// A soft round stain at a place, wrapped round the edges of the picture.
function stain(pen, size, pointX, pointY, reach, ink, strength) {
  drawWrapped(pen, size, function wash() {
    const blend = pen.createRadialGradient(pointX, pointY, 0, pointX, pointY, reach);
    blend.addColorStop(0, "rgba(" + ink + "," + strength + ")");
    blend.addColorStop(0.6, "rgba(" + ink + "," + strength * 0.45 + ")");
    blend.addColorStop(1, "rgba(" + ink + ",0)");
    pen.fillStyle = blend;
    pen.fillRect(pointX - reach, pointY - reach, reach * 2, reach * 2);
  });
}

// A thin crooked line that wanders on from a place.
function wander(pen, size, random, look) {
  let pointX = random() * size;
  let pointY = random() * size;
  let heading = random() * FULL_TURN;
  const places = [[pointX, pointY]];
  for (let step = 0; step < look.steps; step += 1) {
    heading = heading + (random() - 0.5) * look.bend;
    pointX = pointX + Math.cos(heading) * look.stride;
    pointY = pointY + Math.sin(heading) * look.stride;
    places.push([pointX, pointY]);
  }
  drawWrapped(pen, size, function trace() {
    for (const layer of look.layers) {
      pen.strokeStyle = layer.ink;
      pen.lineWidth = layer.width;
      pen.beginPath();
      places.forEach(function goOn(place, index) {
        if (index === 0) {
          pen.moveTo(place[0], place[1] + layer.lower);
        } else {
          pen.lineTo(place[0], place[1] + layer.lower);
        }
      });
      pen.stroke();
    }
  });
}

// Pale stone as the game's: clouded grey, crazed with hair-thin veins, and in
// places scored by bunches of short straight strokes that lie across each other
// like straw in a wall.
function paintMarble(pen, size) {
  const random = seededRandom(4401);
  const scale = size / 1024;
  pen.fillStyle = "#d9ddd6";
  pen.fillRect(0, 0, size, size);
  pen.lineCap = "round";
  for (let index = 0; index < 150; index += 1) {
    let ink = "247,250,245";
    if (random() < 0.6) {
      ink = "128,138,126";
    }
    stain(pen, size, random() * size, random() * size, size * (0.03 + random() * 0.13), ink, 0.06 + random() * 0.13);
  }
  // Small mottles, many of them, in drifts.
  for (let drift = 0; drift < 46; drift += 1) {
    const middleX = random() * size;
    const middleY = random() * size;
    const spread = size * (0.03 + random() * 0.09);
    for (let index = 0; index < 26; index += 1) {
      stain(pen, size, middleX + (random() - 0.5) * spread * 2, middleY + (random() - 0.5) * spread * 2, size * (0.003 + random() * 0.008), "104,110,96", 0.06 + random() * 0.15);
    }
  }
  // Slanting smears where rain has dragged the dirt, broad and faint.
  for (let index = 0; index < 90; index += 1) {
    const middleX = random() * size;
    const middleY = random() * size;
    const reach = size * (0.03 + random() * 0.1);
    const way = -1.1 + random() * 0.5;
    let ink = "112,120,106,";
    if (random() < 0.4) {
      ink = "250,253,248,";
    }
    const strength = 0.05 + random() * 0.12;
    drawWrapped(pen, size, function smear() {
      pen.fillStyle = "rgba(" + ink + strength + ")";
      pen.beginPath();
      pen.ellipse(middleX, middleY, reach, reach * (0.05 + (index % 7) * 0.02), way, 0, FULL_TURN);
      pen.fill();
    });
  }
  for (let index = 0; index < 62; index += 1) {
    wander(pen, size, random, {
      steps: 14 + Math.floor(random() * 26), stride: 9 * scale, bend: 1.5,
      layers: [{ ink: "rgba(110,116,102," + (0.16 + random() * 0.22) + ")", width: (0.7 + random() * 1.1) * scale, lower: 0 }],
    });
  }
  // The scored patches: strokes one way, then a patch of them the other way.
  for (let patch = 0; patch < 34; patch += 1) {
    let middleX = random() * size;
    let middleY = random() * size;
    const lean = -0.9 + random() * 0.5;
    const pieces = 2 + Math.floor(random() * 4);
    for (let piece = 0; piece < pieces; piece += 1) {
      const way = lean + (piece % 2) * 1.45 + (random() - 0.5) * 0.2;
      const length = (16 + random() * 34) * scale;
      const strokes = 9 + Math.floor(random() * 13);
      const strength = 0.12 + random() * 0.3;
      for (let stroke = 0; stroke < strokes; stroke += 1) {
        if (random() < 0.16) {
          continue;
        }
        const aside = (stroke - strokes / 2 + (random() - 0.5) * 0.9) * 3.6 * scale;
        const along = (random() - 0.5) * length * 0.5;
        const startX = middleX + Math.cos(way) * along - Math.sin(way) * aside;
        const startY = middleY + Math.sin(way) * along + Math.cos(way) * aside;
        const reach = length * (0.35 + random() * 0.65);
        drawWrapped(pen, size, function score() {
          for (const layer of [[1.3 * scale, "rgba(255,255,250," + strength * 0.75 + ")"], [0, "rgba(74,72,58," + strength + ")"]]) {
            pen.strokeStyle = layer[1];
            pen.lineWidth = (0.7 + random() * 0.9) * scale;
            pen.beginPath();
            pen.moveTo(startX, startY + layer[0]);
            pen.lineTo(startX + Math.cos(way) * reach, startY + Math.sin(way) * reach + layer[0]);
            pen.stroke();
          }
        });
      }
      middleX = middleX + (random() - 0.5) * 70 * scale;
      middleY = middleY + (random() - 0.5) * 70 * scale;
    }
  }
  // Cracks, dark with a bright lower lip.
  for (let crack = 0; crack < 7; crack += 1) {
    wander(pen, size, random, {
      steps: 34, stride: 11 * scale, bend: 0.85,
      layers: [{ ink: "rgba(252,254,250,0.55)", width: 1.6 * scale, lower: 1.9 * scale }, { ink: "rgba(66,66,54,0.62)", width: 1.9 * scale, lower: 0 }],
    });
  }
}

// The machine inside the stone: plates split again and again into small ones,
// with fins, inlaid frames, maze-like tracks, black gaps, stains and scratches.
function paintPanels(pen, size) {
  const random = seededRandom(9052);
  const scale = size / 1024;
  const plates = ["#a4a389", "#b6b498", "#8b8c78", "#c3c1a6", "#777968", "#aa9c7e", "#94957f", "#85816c"];
  pen.fillStyle = "#1c1f19";
  pen.fillRect(0, 0, size, size);
  // One plate with its lit upper edge and what is cut into it.
  function plate(left, top, width, height) {
    const gap = (1 + random() * 1.6) * scale;
    pen.fillStyle = plates[Math.floor(random() * plates.length)];
    pen.fillRect(left + gap, top + gap, width - gap * 2, height - gap * 2);
    pen.fillStyle = "rgba(246,246,222,0.42)";
    pen.fillRect(left + gap, top + gap, width - gap * 2, 1.4 * scale);
    pen.fillStyle = "rgba(20,24,18,0.45)";
    pen.fillRect(left + gap, top + height - gap - 2 * scale, width - gap * 2, 2 * scale);
    const kind = random();
    pen.strokeStyle = "rgba(30,34,27,0.7)";
    pen.lineWidth = 1.6 * scale;
    const inside = Math.min(width, height);
    if (kind < 0.18) {
      pen.fillStyle = "rgba(24,28,22,0.62)";
      const pitch = (4 + random() * 4) * scale;
      const isLevel = random() < 0.5;
      for (let fin = pitch; fin < Math.max(width, height) - pitch; fin += pitch) {
        if (isLevel && fin < height - pitch) {
          pen.fillRect(left + 4 * scale, top + fin, width - 8 * scale, pitch * 0.4);
        } else if (!isLevel && fin < width - pitch) {
          pen.fillRect(left + fin, top + 4 * scale, pitch * 0.4, height - 8 * scale);
        }
      }
    } else if (kind < 0.34) {
      for (let inset = 5 * scale; inset < inside * 0.45; inset += (5 + random() * 5) * scale) {
        pen.strokeRect(left + inset, top + inset, width - inset * 2, height - inset * 2);
      }
    } else if (kind < 0.52) {
      pen.fillStyle = "rgba(14,17,14,0.88)";
      pen.fillRect(left + gap, top + gap, width - gap * 2, height - gap * 2);
      if (random() < 0.5) {
        pen.fillStyle = "rgba(150,148,122,0.7)";
        pen.fillRect(left + width * 0.3, top + gap, width * 0.16, height - gap * 2);
      }
    } else if (kind < 0.84) {
      // Tracks that turn only at right angles.
      for (let track = 0; track < 2; track += 1) {
        let pointX = left + width * (0.2 + random() * 0.6);
        let pointY = top + height * (0.2 + random() * 0.6);
        pen.beginPath();
        pen.moveTo(pointX, pointY);
        for (let turn = 0; turn < 8; turn += 1) {
          if (turn % 2 === 0) {
            pointX = left + width * (0.12 + random() * 0.76);
          } else {
            pointY = top + height * (0.12 + random() * 0.76);
          }
          pen.lineTo(pointX, pointY);
        }
        pen.stroke();
      }
    }
    if (random() < 0.5) {
      const wear = pen.createLinearGradient(0, top, 0, top + height);
      wear.addColorStop(0, "rgba(86,56,32,0)");
      wear.addColorStop(1, "rgba(86,56,32," + (0.2 + random() * 0.4) + ")");
      pen.fillStyle = wear;
      pen.fillRect(left + gap, top + gap, width - gap * 2, height - gap * 2);
    }
  }
  // Splits a piece in two until it is small enough, then paints it.
  function split(left, top, width, height, depth) {
    const isWide = width > height * (0.6 + random() * 0.9);
    if (depth > 0 && Math.max(width, height) > size * 0.034 && random() < 0.955) {
      const share = 0.24 + random() * 0.52;
      if (isWide) {
        split(left, top, width * share, height, depth - 1);
        split(left + width * share, top, width * (1 - share), height, depth - 1);
      } else {
        split(left, top, width, height * share, depth - 1);
        split(left, top + height * share, width, height * (1 - share), depth - 1);
      }
      return;
    }
    plate(left, top, width, height);
  }
  split(0, 0, size, size, 12);
  // Dirt that has run over all of it, and scratches.
  for (let index = 0; index < 130; index += 1) {
    let ink = "22,24,16";
    if (random() < 0.3) {
      ink = "188,186,160";
    }
    stain(pen, size, random() * size, random() * size, size * (0.02 + random() * 0.1), ink, 0.12 + random() * 0.34);
  }
  for (let index = 0; index < 220; index += 1) {
    wander(pen, size, random, { steps: 2, stride: (5 + random() * 18) * scale, bend: 0.3, layers: [{ ink: "rgba(226,224,198," + (0.12 + random() * 0.3) + ")", width: 0.8 * scale, lower: 0 }] });
  }
}

// Earth with stones and dead leaves in it, grey enough to be tinted: mud, sand,
// the path and the red moss all use it.
function paintGround(pen, size) {
  const random = seededRandom(733);
  const scale = size / 1024;
  pen.fillStyle = "#a39a8c";
  pen.fillRect(0, 0, size, size);
  for (let index = 0; index < 240; index += 1) {
    let ink = "214,206,192";
    if (random() < 0.58) {
      ink = "74,66,56";
    }
    stain(pen, size, random() * size, random() * size, size * (0.012 + random() * 0.07), ink, 0.1 + random() * 0.24);
  }
  for (let index = 0; index < 2600; index += 1) {
    const pointX = random() * size;
    const pointY = random() * size;
    const reach = (1.2 + random() * random() * 9) * scale;
    const turn = random() * FULL_TURN;
    const light = 110 + random() * 110;
    drawWrapped(pen, size, function stone() {
      pen.fillStyle = "rgba(40,35,29,0.5)";
      pen.beginPath();
      pen.ellipse(pointX + reach * 0.2, pointY + reach * 0.42, reach * 1.08, reach * 0.76, turn, 0, FULL_TURN);
      pen.fill();
      pen.fillStyle = "rgb(" + light + "," + (light - 6) + "," + (light - 16) + ")";
      pen.beginPath();
      pen.ellipse(pointX, pointY, reach, reach * 0.66, turn, 0, FULL_TURN);
      pen.fill();
    });
  }
  // Dead leaves, stalks and red shoots, in drifts.
  const litter = ["#7c3328", "#a4543a", "#4c2a22", "#c08a5c", "#2e211b", "#8f2f28"];
  for (let drift = 0; drift < 130; drift += 1) {
    const middleX = random() * size;
    const middleY = random() * size;
    const spread = size * (0.02 + random() * 0.07);
    for (let index = 0; index < 22; index += 1) {
      const pointX = middleX + (random() - 0.5) * spread * 2;
      const pointY = middleY + (random() - 0.5) * spread * 2;
      const way = random() * FULL_TURN;
      const long = (4 + random() * 13) * scale;
      const ink = litter[Math.floor(random() * litter.length)];
      drawWrapped(pen, size, function strew() {
        pen.strokeStyle = ink;
        pen.lineWidth = (1 + random() * 1.8) * scale;
        pen.beginPath();
        pen.moveTo(pointX, pointY);
        pen.lineTo(pointX + Math.cos(way) * long, pointY + Math.sin(way) * long);
        pen.stroke();
      });
    }
  }
}

// Soft brown rock in thin level beds, some worn back and dark.
function paintStrata(pen, size) {
  const random = seededRandom(5188);
  pen.fillStyle = "#a98f6c";
  pen.fillRect(0, 0, size, size);
  let row = 0;
  while (row < size) {
    const thick = size * (0.004 + random() * random() * 0.03);
    const light = 0.76 + random() * 0.34;
    pen.fillStyle = "rgb(" + Math.round(168 * light) + "," + Math.round(140 * light) + "," + Math.round(104 * light) + ")";
    pen.fillRect(0, row, size, thick + 1);
    pen.fillStyle = "rgba(52,38,26," + (0.12 + random() * 0.26) + ")";
    pen.fillRect(0, row + thick * 0.8, size, thick * 0.2 + 1);
    row = row + thick;
  }
  for (let index = 0; index < 170; index += 1) {
    const pointX = random() * size;
    const pointY = random() * size;
    const wide = size * (0.03 + random() * 0.2);
    let ink = "228,206,166,";
    if (random() < 0.6) {
      ink = "70,52,36,";
    }
    const strength = 0.1 + random() * 0.26;
    drawWrapped(pen, size, function smear() {
      pen.fillStyle = "rgba(" + ink + strength + ")";
      pen.beginPath();
      pen.ellipse(pointX, pointY, wide, size * (0.002 + (index % 5) * 0.0014), 0, 0, FULL_TURN);
      pen.fill();
    });
  }
}

// A spray of small leaves on thin twigs, on a clear ground.
function paintLeaves(pen, size, colours, seed) {
  const random = seededRandom(seed);
  pen.lineCap = "round";
  for (let twig = 0; twig < 130; twig += 1) {
    let pointX = size * (0.5 + (random() - 0.5) * 0.3);
    let pointY = size * (0.5 + (random() - 0.5) * 0.3);
    let heading = random() * FULL_TURN;
    const steps = 5 + Math.floor(random() * 5);
    for (let step = 0; step < steps; step += 1) {
      const nextX = pointX + Math.cos(heading) * size * 0.05;
      const nextY = pointY + Math.sin(heading) * size * 0.05;
      if (Math.hypot(nextX - size / 2, nextY - size / 2) > size * 0.45) {
        break;
      }
      pen.strokeStyle = "#2c1b16";
      pen.lineWidth = size * 0.006;
      pen.beginPath();
      pen.moveTo(pointX, pointY);
      pen.lineTo(nextX, nextY);
      pen.stroke();
      for (let leaf = 0; leaf < 12; leaf += 1) {
        pen.fillStyle = colours[Math.floor(random() * colours.length)];
        pen.beginPath();
        pen.ellipse(nextX + (random() - 0.5) * size * 0.075, nextY + (random() - 0.5) * size * 0.075, size * (0.008 + random() * 0.01), size * (0.004 + random() * 0.005), random() * FULL_TURN, 0, FULL_TURN);
        pen.fill();
      }
      pointX = nextX;
      pointY = nextY;
      heading += (random() - 0.5) * 1.1;
    }
  }
}

// The picture for the leaf cards of a tree, from its colours.
export function makeLeafPicture(THREE, quality, colours, seed) {
  let size = 512;
  if (quality === "medium") {
    size = 384;
  }
  if (quality === "low") {
    size = 256;
  }
  const texture = paintSurface(THREE, size, function paint(pen) {
    paintLeaves(pen, size, colours, seed);
  });
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

// Paints the four pictures, with breaks between them (`breathe`). Returns
// { list: [stone, panels, ground, strata] }.
export async function paintSurfaces(THREE, quality, breathe) {
  let large = 1024;
  let plates = 1024;
  let small = 1024;
  if (quality === "medium") {
    large = 832;
    plates = 768;
    small = 440;
  }
  if (quality === "low") {
    large = 512;
    plates = 512;
    small = 256;
  }
  const list = [];
  for (const row of [[large, paintMarble], [plates, paintPanels], [small, paintGround], [small, paintStrata]]) {
    list.push(paintSurface(THREE, row[0], row[1]));
    await breathe();
  }
  return { list };
}

/* ------------------------------------------------------------------ */
/* The one material of all solid things                                 */
/* ------------------------------------------------------------------ */

// Whether a place stands over the milk or the land: 1 there, 0 at the outer
// cliffs. The sides are RIM's of nessus-around-edge.js, drawn in a little.
const OVER_LAKE = [
  "float overLake(vec3 place) {",
  "  vec2 low = smoothstep(vec2(-77.0, -130.0), vec2(-75.0, -128.0), place.xz);",
  "  vec2 high = smoothstep(vec2(101.0, 47.6), vec2(99.0, 46.6), place.xz);",
  "  return low.x * low.y * high.x * high.y;",
  "}",
];

const SOLID_VERTEX = [
  "attribute vec2 place;",
  // Metres below the top, how much moss, which picture (0 stone, 1 panels,
  // 2 ground, 3 strata, 4 a light), and the moss's colour, or for panels how
  // much red light falls on them.
  "attribute vec4 mark;",
  "varying vec2 solidPlace;",
  "varying vec4 solidMark;",
  "varying vec3 solidWorld;",
  "varying vec3 solidNormal;",
].join("\n");

const SOLID_FRAGMENT = [
  "varying vec2 solidPlace;",
  "varying vec4 solidMark;",
  "varying vec3 solidWorld;",
  "varying vec3 solidNormal;",
  "uniform sampler2D stoneMap;",
  "uniform sampler2D panelMap;",
  "uniform sampler2D groundMap;",
  "uniform sampler2D strataMap;",
  "uniform float solidWetness;",
  "uniform float solidHaze;",
  "uniform vec3 seaColour;",
].concat(OVER_LAKE).join("\n");

// Which side of a face is seen, whichever way round its corners go.
const FACING = [
  "vec3 seenFace = cross(dFdx(vViewPosition), dFdy(vViewPosition));",
  "float faceDirection = 1.0;",
  "if (dot(seenFace, vNormal) < 0.0) { faceDirection = -1.0; }",
].join("\n");

const SOLID_COLOUR = [
  "vec2 slopeX = dFdx(solidPlace);",
  "vec2 slopeY = dFdy(solidPlace);",
  "vec3 worldNormal = normalize(solidNormal) * faceDirection;",
  "vec3 solidColour = vec3(1.0);",
  "vec3 solidGlow = vec3(0.0);",
  // Broad clouds and long runs, read from the stone's own picture.
  "vec3 broad = textureGrad(stoneMap, solidPlace.yx * 0.021 + 0.37, slopeX.yx * 0.021, slopeY.yx * 0.021).rgb;",
  "float runs = textureGrad(stoneMap, vec2(solidPlace.x * 0.085, solidPlace.y * 0.006 + 0.2), slopeX * vec2(0.085, 0.006), slopeY * vec2(0.085, 0.006)).g;",
  "vec3 earth = textureGrad(groundMap, solidPlace / " + GROUND_TILE.toFixed(1) + ", slopeX / " + GROUND_TILE.toFixed(1) + ", slopeY / " + GROUND_TILE.toFixed(1) + ").rgb;",
  "if (solidMark.z < 0.5) {",
  "  solidColour = textureGrad(stoneMap, solidPlace / " + STONE_TILE.toFixed(1) + ", slopeX / " + STONE_TILE.toFixed(1) + ", slopeY / " + STONE_TILE.toFixed(1) + ").rgb;",
  // Close to, a finer print of the same stone keeps it from blurring.
  "  float nearBy = 1.0 - smoothstep(3.0, 16.0, vFogDepth);",
  "  if (nearBy > 0.0) {",
  "    vec3 fine = textureGrad(stoneMap, solidPlace.yx * 0.47 + 0.61, slopeX.yx * 0.47, slopeY.yx * 0.47).rgb;",
  "    solidColour *= mix(1.0, 0.36 + 0.8 * fine.g, nearBy * 0.85);",
  "  }",
  "  solidColour = max(vec3(0.06), mix(vec3(0.68), solidColour, 1.22)) * (0.8 + 0.58 * broad.g);",
  "  float runDirt = smoothstep(0.72, 0.5, runs) * smoothstep(26.0, 0.0, solidMark.x) * step(worldNormal.y, 0.6);",
  "  solidColour *= mix(vec3(1.0), vec3(0.76, 0.76, 0.68), runDirt * 0.7);",
  // Dirt that lies in patches on what is level, darkest where it is scored.
  "  float lying = textureGrad(stoneMap, solidPlace * 0.043 + 0.2, slopeX * 0.043, slopeY * 0.043).g * 0.8 + earth.g * 0.2;",
  "  float topDirt = smoothstep(0.66, 0.5, lying) * smoothstep(0.6, 0.9, worldNormal.y);",
  "  solidColour *= mix(vec3(1.0), vec3(0.56, 0.54, 0.46), topDirt * 0.75) * mix(1.0, 0.9, smoothstep(0.6, 0.9, worldNormal.y));",
  "} else if (solidMark.z < 1.5) {",
  "  solidColour = textureGrad(panelMap, solidPlace / " + PANEL_TILE.toFixed(1) + ", slopeX / " + PANEL_TILE.toFixed(1) + ", slopeY / " + PANEL_TILE.toFixed(1) + ").rgb;",
  // More silver than brass, as in pictures 01 and 04.
  "  solidColour = mix(solidColour, vec3(0.97, 1.0, 0.93) * solidColour.g, 0.55) * 1.4;",
  "  solidGlow = vec3(1.0, 0.16, 0.045) * solidMark.w * (0.15 + solidColour.g * 1.5);",
  "} else if (solidMark.z < 2.5) {",
  "  vec3 far = textureGrad(groundMap, solidPlace.yx * 0.037, slopeX.yx * 0.037, slopeY.yx * 0.037).rgb;",
  "  solidColour = earth * earth * (0.9 + 3.4 * far.g);",
  "} else if (solidMark.z < 3.5) {",
  "  solidColour = textureGrad(strataMap, solidPlace / " + STRATA_TILE.toFixed(1) + ", slopeX / " + STRATA_TILE.toFixed(1) + ", slopeY / " + STRATA_TILE.toFixed(1) + ").rgb * (0.7 + 0.42 * broad.g);",
  // Pitted and worn, so that the beds don't look like planks.
  "  vec3 worn = textureGrad(stoneMap, solidPlace * 0.19 + 0.3, slopeX * 0.19, slopeY * 0.19).rgb;",
  "  solidColour = mix(solidColour, vec3(0.42, 0.28, 0.17), smoothstep(0.78, 0.55, worn.g) * 0.6) * (0.5 + 0.66 * worn.g) * (0.68 + 0.9 * earth.g);",
  "}",
  // Moss: a carpet on level tops, and a ragged curtain that runs down from them.
  "if (solidMark.y > 0.01 && solidMark.z < 3.5) {",
  "  float level = smoothstep(0.55, 0.85, worldNormal.y);",
  // In runs with clean stone between them, never one even hem.
  "  float hanging = max(0.001, solidMark.y * (9.0 * max(0.0, 0.72 - runs) * (0.3 + broad.g) + 1.1 * max(0.0, earth.g - 0.4) - 0.3));",
  "  float curtain = smoothstep(hanging, hanging * 0.3, solidMark.x + (earth.g - 0.55) * 1.4) * smoothstep(0.02, 0.24, hanging);",
  "  float carpet = smoothstep(0.98 - solidMark.y, 1.16 - solidMark.y, broad.g * 0.5 + earth.g * 0.5 + 0.12);",
  "  float moss = mix(curtain, carpet, level);",
  "  vec3 wine = vec3(0.098, 0.012, 0.014);",
  "  vec3 olive = vec3(0.052, 0.042, 0.014);",
  "  vec3 rust = vec3(0.235, 0.098, 0.052);",
  "  vec3 mossColour = mix(mix(wine, olive, clamp(solidMark.w * 2.0, 0.0, 1.0)), rust, clamp(solidMark.w * 2.0 - 1.0, 0.0, 1.0));",
  "  solidColour = mix(solidColour, mossColour * (0.35 + 2.1 * earth.g), moss * 0.94);",
  "}",
  // Dark and wet where it stands in the milk.
  "float overMilk = solidWorld.y + 0.2;",
  // Not on the outer cliffs, where there is no milk to stand in.
  "float onLake = overLake(solidWorld);",
  "if (overMilk > -0.4 && onLake > 0.0) {",
  "  solidColour *= 1.0 - 0.5 * smoothstep(0.75, 0.05, overMilk + (earth.g - 0.5) * 0.9) * step(0.02, 1.0 - abs(worldNormal.y)) * onLake;",
  "}",
  "solidColour *= 1.0 - 0.24 * solidWetness;",
  "if (solidMark.z < 3.5) {",
  "  solidGlow += solidColour * vColor.rgb * vec3(0.125, 0.14, 0.132) * (1.0 - 0.45 * step(1.5, solidMark.z)) * (0.55 + 0.45 * smoothstep(-0.9, 0.2, worldNormal.y));",
  "}",
  "diffuseColor.rgb *= solidColour;",
  "if (solidMark.z > 3.5) {",
  "  solidGlow = vColor.rgb;",
  "  diffuseColor.rgb = vec3(0.0);",
  "}",
].join("\n");

// The pond's haze, but never all of it, so far things stay as pale outlines;
// some that lies on the milk; and the cloud that the cliffs go down into.
const SOLID_FOG = [
  "#ifdef USE_FOG",
  "  float solidAir = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);",
  "  solidAir = min(solidAir, solidHaze + smoothstep(170.0, 700.0, vFogDepth) * 0.3);",
  // Growing ground keeps its colour from above.
  "  float isGrown = step(1.5, solidMark.z) * step(solidMark.z, 2.5);",
  "  solidAir *= 1.0 - 0.22 * isGrown;",
  "  float lowMist = (1.0 - 0.55 * isGrown) * smoothstep(4.5, -0.2, solidWorld.y) * step(-1.5, solidWorld.y) * smoothstep(14.0, 70.0, vFogDepth) * 0.42 * overLake(solidWorld);",
  "  gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(fogColor, vec3(0.72, 0.9, 0.83), 0.4), lowMist);",
  "  vec3 airColour = mix(fogColor, vec3(0.55, 0.79, 0.65) * clamp(fogColor.g * 1.9, 0.12, 1.1), 0.62);",
  "  gl_FragColor.rgb = mix(gl_FragColor.rgb, airColour, solidAir);",
  "  float sunkShare = smoothstep(-8.0, -56.0, solidWorld.y);",
  "  gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(fogColor, seaColour * clamp(fogColor.g * 1.9, 0.12, 1.1), 0.5), sunkShare * 0.92);",
  "#endif",
].join("\n");

// Makes the material. `options`: { surfaces: [stone, panels, ground, strata],
// wetness: { value }, haze: { value } (the most haze it takes), seaColour }.
export function makeSolidMaterial(THREE, options) {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  // Some light is added in the shader, as the haze lights every side here.
  material.color.setRGB(0.83, 0.77, 0.82);
  material.userData.surfaces = options.surfaces;
  material.onBeforeCompile = function addSolids(shader) {
    Object.assign(shader.uniforms, {
      stoneMap: { value: options.surfaces[0] },
      panelMap: { value: options.surfaces[1] },
      groundMap: { value: options.surfaces[2] },
      strataMap: { value: options.surfaces[3] },
      solidWetness: options.wetness,
      solidHaze: options.haze,
      seaColour: { value: new THREE.Color(options.seaColour) },
    });
    shader.vertexShader = SOLID_VERTEX + "\n" + shader.vertexShader.replace("#include <begin_vertex>", [
      "#include <begin_vertex>",
      "solidPlace = place;",
      "solidMark = mark;",
      "solidWorld = (modelMatrix * vec4(position, 1.0)).xyz;",
      "solidNormal = mat3(modelMatrix) * normal;",
    ].join("\n"));
    shader.fragmentShader = SOLID_FRAGMENT + "\n" + shader.fragmentShader
      .replace("#include <map_fragment>", FACING + "\n" + SOLID_COLOUR)
      .replace("#include <normal_fragment_begin>", "vec3 normal = normalize(vNormal) * faceDirection;\nvec3 nonPerturbedNormal = normal;")
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += solidGlow;")
      .replace("#include <fog_fragment>", SOLID_FOG);
  };
  material.customProgramCacheKey = function cacheKey() {
    return "explore-cistern-solid";
  };
  return material;
}

/* ------------------------------------------------------------------ */
/* Falling milk                                                         */
/* ------------------------------------------------------------------ */

// Milk that pours over an edge: white threads that run down, over a sheet that
// is the lake's own colour at the lip and tears into strips further down. The
// geometry's `flow` holds metres across, metres down along the sheet, how
// solid it is there (0 to 1) and how white.
export function makeMilkMaterial(THREE, options) {
  const material = new THREE.MeshBasicMaterial({ color: "#ffffff", side: THREE.DoubleSide });
  material.onBeforeCompile = function addThreads(shader) {
    shader.uniforms.milkTime = options.time;
    shader.uniforms.milkLight = options.light;
    shader.uniforms.stoneMap = { value: options.threads };
    shader.uniforms.solidHaze = options.haze;
    shader.uniforms.seaColour = { value: new THREE.Color(options.seaColour) };
    shader.vertexShader = "attribute vec4 flow;\nvarying vec4 milkFlow;\nvarying vec3 solidWorld;\n" + shader.vertexShader
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nmilkFlow = flow;\nsolidWorld = (modelMatrix * vec4(position, 1.0)).xyz;");
    shader.fragmentShader = "varying vec4 milkFlow;\nvarying vec3 solidWorld;\nuniform float milkTime;\nuniform float milkLight;\nuniform float solidHaze;\nuniform vec3 seaColour;\nuniform sampler2D stoneMap;\n" + OVER_LAKE.join("\n") + "\n" + shader.fragmentShader
      .replace("#include <map_fragment>", [
        "float slide = milkFlow.y * 0.024 - milkTime * 0.16;",
        "float threads = texture2D(stoneMap, vec2(milkFlow.x * 0.21, slide)).g * 0.6 + texture2D(stoneMap, vec2(milkFlow.x * 0.63 + 0.4, slide * 1.7)).g * 0.4;",
        "float torn = texture2D(stoneMap, vec2(milkFlow.x * 0.31 + 0.7, slide * 0.8 + 0.3)).g;",
        "if (torn * 1.25 - 0.18 < 1.0 - milkFlow.z) { discard; }",
        "vec3 milkColour = mix(vec3(0.40, 0.45, 0.51), vec3(0.80, 0.88, 0.92), milkFlow.w);",
        "diffuseColor.rgb = milkColour * mix(1.0, 0.36 + threads * 0.82, clamp(milkFlow.w * 1.6, 0.0, 1.0)) * milkLight;",
      ].join("\n"))
      .replace("#include <fog_fragment>", "vec4 solidMark = vec4(0.0);\n" + SOLID_FOG);
  };
  material.customProgramCacheKey = function cacheKey() {
    return "explore-cistern-milk";
  };
  return material;
}

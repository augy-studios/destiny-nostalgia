// Fishing: the sky of the Gardens of Esila with its white-hot ring, the sea of cloud under
// the terrace, and the far towers (see ponds/gardens-of-esila.js).
//
// Everything is in the places of a drawing 1920 wide and 1080 high: the view up from the
// water at the tree on its saucer, the dome and the ring, with the horizon 830 down it.
// Colours are [red, green, blue], as they should look on the screen (scene-paintings.js).

import { blend, inkOf } from "../scene-cave.js";
import { drawLine, fillShape, finishPicture, openPicture, paintSoftly, shownCode } from "../scene-paintings.js";
import { noiseAt, stepBetween } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";
import { addGlow } from "./sunken-lair-things.js";

// The middle of the view across the drawing, its horizon, and how much of a metre one of its
// points is, one metre out.
export const SHOT = { middle: 1030, seaLine: 830, pointShare: 0.00075 };

// The middle of the ring in the sky, and of the glare in it.
export const RING = [1192, 282];

// How far the sky reaches across the drawing.
const SKY_LEFT = -2500;
const SKY_RIGHT = 4600;

// The open sky's colours: rows from the top down, each with its colour at the places across
// in SKY_ACROSS. Dark and violet on the left, pale round the ring, blue-grey on the right.
const SKY_ACROSS = [-1200, 20, 440, 700, 960, 1450, 1890, 3000];
const SKY_ROWS = [
  [-420, [[24, 20, 36], [22, 18, 30], [40, 28, 44], [76, 58, 78], [150, 134, 154], [160, 154, 176], [84, 92, 118], [56, 64, 100]]],
  [20, [[32, 28, 50], [28, 24, 38], [58, 38, 54], [110, 82, 100], [188, 172, 190], [198, 192, 208], [98, 110, 138], [66, 78, 114]]],
  [220, [[52, 50, 88], [44, 40, 74], [64, 48, 82], [116, 92, 126], [202, 190, 208], [212, 214, 232], [122, 138, 172], [84, 98, 140]]],
  [420, [[78, 92, 134], [68, 82, 126], [74, 78, 120], [112, 102, 144], [184, 180, 212], [192, 198, 224], [146, 160, 194], [106, 122, 164]]],
  [620, [[126, 142, 182], [120, 136, 176], [122, 134, 176], [136, 134, 178], [164, 164, 200], [182, 188, 218], [168, 178, 210], [138, 150, 188]]],
  [830, [[158, 170, 205], [152, 166, 202], [150, 162, 200], [156, 158, 198], [176, 176, 208], [190, 196, 222], [182, 192, 218], [160, 172, 204]]],
  [960, [[176, 186, 214], [174, 184, 212], [170, 178, 208], [170, 174, 206], [182, 184, 212], [190, 196, 222], [186, 196, 220], [176, 186, 212]]],
];

// Long streaks of cloud: a line from one end to the other, how far they spread from it, how
// much they hide, and their colour.
const STREAKS = [
  { from: [-1300, -60], to: [760, 520], spread: 44, cover: 0.85, colour: [196, 180, 204] },
  { from: [-900, 60], to: [560, 372], spread: 26, cover: 0.45, colour: [170, 158, 190] },
  { from: [-1400, 380], to: [560, 632], spread: 38, cover: 0.7, colour: [206, 204, 226] },
  { from: [1330, 296], to: [2700, 90], spread: 46, cover: 0.75, colour: [226, 230, 246] },
  { from: [1400, 150], to: [2300, -20], spread: 34, cover: 0.45, colour: [204, 206, 226] },
  { from: [1900, 520], to: [4400, 330], spread: 54, cover: 0.6, colour: [206, 212, 232] },
  { from: [-2500, 560], to: [-700, 690], spread: 44, cover: 0.6, colour: [204, 208, 230] },
];

// The open sky's colour at a place.
function openSkyAt(across, down) {
  let row = 0;
  while (row < SKY_ROWS.length - 2 && down > SKY_ROWS[row + 1][0]) {
    row += 1;
  }
  let column = 0;
  while (column < SKY_ACROSS.length - 2 && across > SKY_ACROSS[column + 1]) {
    column += 1;
  }
  const over = smoothStep(SKY_ACROSS[column], SKY_ACROSS[column + 1], across);
  const under = smoothStep(SKY_ROWS[row][0], SKY_ROWS[row + 1][0], down);
  const high = blend(SKY_ROWS[row][1][column], SKY_ROWS[row][1][column + 1], over);
  const low = blend(SKY_ROWS[row + 1][1][column], SKY_ROWS[row + 1][1][column + 1], over);
  return blend(high, low, under);
}

// Lays the long streaks of cloud over a colour of the sky.
function streaksOver(tile, across, down, behind) {
  let colour = behind;
  for (let index = 0; index < STREAKS.length; index += 1) {
    const { from, to, spread, cover, colour: cloud } = STREAKS[index];
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const way = [(to[0] - from[0]) / long, (to[1] - from[1]) / long];
    const along = (across - from[0]) * way[0] + (down - from[1]) * way[1];
    if (along < 0 || along > long) {
      continue;
    }
    const over = (down - from[1]) * way[0] - (across - from[0]) * way[1];
    if (Math.abs(over) > spread * 3) {
      continue;
    }
    const bend = (noiseAt(tile, along * 0.09 + index * 50, 20 + index * 30) - 0.5) * spread * 1.7;
    const away = (over - bend) / spread;
    // Fibres that run along it, a little aslant.
    const fibre = noiseAt(tile, along * 0.22 + over * 0.3 + index * 40, over * 1.5 - along * 0.05);
    const fine = noiseAt(tile, along * 0.7 + over * 0.9, over * 4.2 + index * 17);
    const thick = Math.exp(-away * away) * (0.35 + 1.1 * fibre + 0.5 * (fine - 0.5));
    const ends = smoothStep(0, 260, along) * smoothStep(long, long - 200, along);
    colour = blend(colour, cloud, cover * smoothStep(0.22, 0.95, thick) * ends);
  }
  return colour;
}

// The ring itself: broken, layered arcs round the glare, thickest on the left and below,
// where they stand dark against it.
function addRing(pen, random) {
  pen.lineCap = "butt";
  // One arc: `radius` round the middle, from one turn to another (radians, 0 to the right).
  function addArc(radius, from, to, wide, colour, cover) {
    pen.beginPath();
    pen.ellipse(RING[0], RING[1], radius * 0.98, radius, 0, from, to);
    pen.lineWidth = wide;
    pen.strokeStyle = inkOf(colour, cover);
    pen.stroke();
  }
  // The dark outer band, in broken pieces.
  for (const piece of [[2.42, 3.02, 197, 12], [3.08, 3.5, 199, 9], [2.0, 2.36, 194, 8], [3.6, 3.98, 190, 7]]) {
    for (let layer = 0; layer < 16; layer += 1) {
      const share = layer / 16;
      const start = piece[0] + random() * 0.08;
      const end = piece[1] - random() * 0.12;
      addArc(piece[2] - piece[3] + share * piece[3] * 2, start, end, 1.4 + random() * 1.4, blend([104, 82, 106], [150, 130, 156], random()), 0.34 + random() * 0.4);
    }
  }
  // Thin layers inside it, that end in feathers.
  for (let layer = 0; layer < 90; layer += 1) {
    const radius = 146 + random() * 44;
    const middle = 2.75 + (random() - 0.5) * 1.5;
    const half = 0.12 + random() * 0.6;
    let colour = blend([182, 166, 200], [214, 204, 226], random());
    if (random() < 0.3) {
      colour = [255, 255, 255];
    }
    addArc(radius, middle - half, middle + half, 0.6 + random() * 2.4, colour, 0.18 + random() * 0.36);
  }
  // Only a trace of it on the right, lost in the light.
  for (let layer = 0; layer < 34; layer += 1) {
    const middle = -0.3 + (random() - 0.5) * 1.9;
    const half = 0.1 + random() * 0.4;
    addArc(166 + random() * 28, middle - half, middle + half, 0.5 + random() * 1.5, [178, 172, 206], 0.12 + random() * 0.24);
  }
}

// The sky: long streaks of cloud, faint trails of stars, and the ring round its glare.
// `step` is how coarse (in the drawing's points) its soft colours are, and `scale` how many
// canvas points one of the drawing's is.
export function paintSky(random, tile, scale, step) {
  const picture = openPicture(SKY_LEFT, -560, SKY_RIGHT, 980, scale);
  const { pen } = picture;
  const soft = paintSoftly(picture, step, (across, down) => {
    let colour = openSkyAt(across, down);
    // Broad, low cloud everywhere, thicker near the horizon.
    const broad = noiseAt(tile, across * 0.075 + down * 0.05, down * 0.2 + 30) * 0.65 + noiseAt(tile, across * 0.24 + 90, down * 0.62 + 11) * 0.35;
    const lit = blend(colour, [212, 206, 230], 0.5);
    colour = blend(colour, lit, smoothStep(0.46, 0.78, broad) * (0.35 + 0.5 * smoothStep(200, 700, down)));
    colour = blend(colour, blend(colour, [44, 40, 74], 0.5), smoothStep(0.44, 0.2, broad) * 0.5);
    colour = streaksOver(tile, across, down, colour);
    // The glare: white in the middle, violet at its edge, longer along the streaks.
    const aside = across - RING[0];
    const up = down - RING[1];
    const away = Math.sqrt(aside * aside * 0.86 + up * up);
    const wisps = (noiseAt(tile, across * 0.3 + 12, down * 0.5 + 77) - 0.5) * 60;
    colour = blend(colour, [226, 212, 236], 0.8 * Math.exp(-Math.pow(away / 330, 2)));
    colour = blend(colour, [255, 254, 254], smoothStep(300, 120, away + wisps));
    return [colour[0], colour[1], colour[2], 255];
  });
  pen.imageSmoothingEnabled = true;
  pen.drawImage(soft, SKY_LEFT, picture.top, SKY_RIGHT - SKY_LEFT, picture.bottom - picture.top);
  // Trails of stars, all curving the same way.
  for (let star = 0; star < 90; star += 1) {
    const across = -900 + random() * 1500;
    const down = -300 + random() * 740;
    const long = 14 + random() * 60;
    let colour = [198, 190, 224];
    if (random() < 0.3) {
      colour = [110, 206, 214];
    }
    drawLine(pen, [[across, down], [across + long * 0.55, down - long * 0.22], [across + long, down - long * 0.52]], 0.8, inkOf(colour, 0.1 + random() * 0.26));
  }
  addRing(pen, random);
  addGlow(pen, RING[0] + 6, RING[1] - 8, 176, [255, 255, 255], 1);
  return picture;
}

// Tops of the misty peaks far out in the cloud, on the left and far on the right.
const PEAKS = [[-2500, 720], [-2100, 660], [-1800, 742], [-1400, 760], [-1060, 700], [-980, 640], [-900, 652], [-820, 744], [-560, 790], [-420, 750], [-360, 700], [-310, 712], [-250, 780], [-90, 800], [40, 806], [90, 770], [124, 778], [170, 812], [600, 815]];

// Far off: pale peaks in the cloud, and between the roots of the tree the thin white blades,
// the mirrored pillars and the broad steps of the next garden.
export function paintFarThings(random, tile, scale) {
  const picture = openPicture(-2500, 600, 900, 900, scale);
  const { pen } = picture;
  const soft = paintSoftly(picture, 1.6 / scale, (across, down) => {
    const ragged = (noiseAt(tile, across * 0.9, 30) - 0.5) * 26 + (noiseAt(tile, across * 3, 70) - 0.5) * 8;
    const deep = down - stepBetween(PEAKS, across) - ragged;
    const folds = noiseAt(tile, across * 1.1 + deep * 0.3, deep * 0.4);
    const colour = blend([112, 122, 160], [146, 156, 192], 0.5 * folds + 0.6 * smoothStep(0, 70, deep));
    return [colour[0], colour[1], colour[2], 205 * smoothStep(0, 3, deep) * smoothStep(120, 30, deep) * smoothStep(860, 800, down)];
  });
  pen.imageSmoothingEnabled = true;
  pen.drawImage(soft, picture.left, picture.top, picture.right - picture.left, picture.bottom - picture.top);
  // The steps, with the light along their edges.
  fillShape(pen, [[616, 808], [728, 808], [716, 860], [606, 860]], "rgb(104, 96, 122)");
  for (let edge = 0; edge < 13; edge += 1) {
    const down = 810 + edge * 3.8;
    drawLine(pen, [[616 - edge * 0.8, down], [728 - edge, down]], 1.1, inkOf([168, 160, 188], 0.5 + random() * 0.4));
    drawLine(pen, [[616 - edge * 0.8, down + 1.8], [728 - edge, down + 1.8]], 1.3, inkOf([70, 60, 86], 0.6));
  }
  // Mirrored pillars on their round feet: dark glass on one side, bright on the other.
  for (const pillar of [[737, 700, 810, 5.4], [746, 696, 806, 4.6], [647, 660, 800, 5], [655, 690, 802, 3.4]]) {
    const [across, top, foot, wide] = pillar;
    fillShape(pen, [[across - wide, foot], [across - wide * 0.8, top + 9], [across + wide * 0.2, top], [across + wide * 0.9, top + 7], [across + wide, foot]], "rgb(120, 122, 158)");
    fillShape(pen, [[across - wide * 0.1, foot], [across, top + 4], [across + wide * 0.8, top + 9], [across + wide * 0.8, foot]], "rgb(216, 220, 240)");
    for (let streak = 0; streak < 9; streak += 1) {
      const down = top + 12 + random() * (foot - top - 16);
      drawLine(pen, [[across + (random() - 0.5) * wide, down], [across + (random() - 0.5) * wide, down + 4 + random() * 12]], 1.2, inkOf([64, 74, 116], 0.5));
    }
    for (let ring = 0; ring < 5; ring += 1) {
      pen.fillStyle = inkOf(blend([92, 92, 128], [176, 178, 208], random()), 0.95);
      pen.beginPath();
      pen.ellipse(across, foot - 6 + ring * 3.6, wide * (1.1 + ring * 0.3), 3.6, 0, 0, Math.PI * 2);
      pen.fill();
    }
  }
  // The white blade beside them.
  fillShape(pen, [[776, 806], [776, 730], [779, 718], [785, 716], [787, 730], [786, 806]], "rgb(150, 144, 176)");
  fillShape(pen, [[782, 806], [783, 728], [785, 717], [787, 730], [786, 806]], "rgb(228, 224, 240)");
  addGlow(pen, 782, 744, 9, [255, 255, 255], 0.9);
  return finishPicture(picture, 0, "140, 146, 184");
}

// Where the cloud stands behind the garden's edge: how far to the side (metres) and how far
// out, turned into how far across the drawing and how far out.
const EDGE_ROWS = [[-12.4, 4.6], [-12, 5.2], [-11.6, 8.7], [-11, 12.7], [-9.6, 18.2], [-8.8, 25.2], [-7.6, 33.2], [-4.8, 40]].map((place) => {
  return [SHOT.middle + place[0] / (SHOT.pointShare * place[1]), place[1]];
});
const CLOUD_LEFT = -2600;
const CLOUD_RIGHT = 860;

// How far out the cloud stands at a place across the drawing.
export function cloudDepthAt(across) {
  return stepBetween(EDGE_ROWS, across);
}

// The sea of cloud beyond the garden's edge: it fades in under the horizon, with pale tops
// and violet hollows.
export function paintCloudSea(tile, scale, step) {
  const picture = openPicture(CLOUD_LEFT, 740, CLOUD_RIGHT, 1420, scale);
  const soft = paintSoftly(picture, step, (across, down) => {
    const deep = down - SHOT.seaLine;
    // Banks of cloud that grow larger toward the viewer.
    const near = 60 / Math.max(14, deep + 40);
    const banks = noiseAt(tile, (across - SHOT.middle) * 0.34 * near + 40, near * 130) * 0.6 + noiseAt(tile, across * 0.5, down * 1.1 + 60) * 0.4;
    let colour = blend([128, 136, 178], [206, 210, 232], smoothStep(0.28, 0.76, banks));
    colour = blend(colour, [176, 186, 216], 0.5 * smoothStep(40, -40, deep));
    // It lies lower before the rock stack, so that more of the rock shows.
    const top = SHOT.seaLine - 18 + (noiseAt(tile, across * 0.45, 12) - 0.5) * 70;
    const lower = 38 * Math.exp(-Math.pow((across - 420) / 230, 2));
    return [colour[0], colour[1], colour[2], 255 * smoothStep(top - 30 + lower, top + 46 + lower, down) * smoothStep(CLOUD_RIGHT, CLOUD_RIGHT - 230, across)];
  });
  picture.pen.imageSmoothingEnabled = true;
  picture.pen.drawImage(soft, picture.left, picture.top, picture.right - picture.left, picture.bottom - picture.top);
  return finishPicture(picture, 0, "160, 168, 204");
}

// The glare of the ring in front of everything: a soft white light over the top of the dome
// and the tree, worked out for every point so that it has no steps in it. Returns its
// uniforms: `shining` is how much of it there is, 0 to 1.
export function addGlare(THREE, context, day, placeInShot, depth) {
  const middle = placeInShot(RING[0], RING[1], depth);
  const reach = 470 * SHOT.pointShare * depth;
  const uniforms = Object.assign({ shining: { value: 1 } }, day);
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: [
      "varying vec2 place;",
      "void main() {",
      "  place = uv * 2.0 - 1.0;",
      "  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);",
      "}",
    ].join("\n"),
    fragmentShader: shownCode(context.settings) + [
      "uniform float shining;",
      "varying vec2 place;",
      "void main() {",
      "  float away = length(place);",
      "  float cover = 0.13 * exp(-away * away * 7.0) + 0.36 * exp(-away * away * 34.0);",
      "  cover *= shining * (1.0 - smoothstep(0.7, 1.0, away));",
      "  gl_FragColor = vec4(showInWeather(vec3(1.0, 0.96, 0.95), 0.0), cover);",
      "  #include <tonemapping_fragment>",
      "  #include <colorspace_fragment>",
      "}",
    ].join("\n"),
    transparent: true,
    depthWrite: false,
  });
  const glare = new THREE.Mesh(new THREE.PlaneGeometry(reach * 2, reach * 2), material);
  glare.position.set(middle[0], middle[1], middle[2]);
  glare.renderOrder = 1.6;
  glare.name = "glare";
  context.group.add(glare);
  return uniforms;
}

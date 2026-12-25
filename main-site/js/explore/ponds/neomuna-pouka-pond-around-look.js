// Explore: what the Hall of Heroes round the Pouka Pond is painted with (see
// neomuna-pouka-pond-around.js): four tiling pictures, a mask of the daylight that
// falls through the skylight and the tree, and the materials.
//
// As in the pond itself, nothing here is lit by the scene's lamps. Colours are
// written as they should look on the screen, and the light of each room is worked
// out for every point in the shader: so a wall of two triangles still has soft pools
// of light, dirt and shade on it.

import { countFor } from "../../fishing/scene-parts.js";
import { makeNoiseTile, noiseAt } from "../../fishing/scene-rock-paint.js";
import { shownCode } from "../../fishing/scene-paintings.js";
import { neomunaPoukaPondLook } from "../../fishing/ponds/neomuna-pouka-pond-look.js";
import { RING } from "./neomuna-pouka-pond-around-plan.js";

// How wide the picture of the daylight on the floor is (metres), round the ring.
const DAPPLE_WIDE = 30;

/* ------------------------------------------------------------------ */
/* The pictures                                                         */
/* ------------------------------------------------------------------ */

// A canvas whose every point is set by levelAt(across, down), 0 to 255, both 0 to 1.
function paintLevels(size, levelAt) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  const image = pen.createImageData(size, size);
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const level = levelAt(column / size, row / size);
      const spot = (row * size + column) * 4;
      image.data[spot] = level;
      image.data[spot + 1] = level;
      image.data[spot + 2] = level;
      image.data[spot + 3] = 255;
    }
  }
  pen.putImageData(image, 0, 0);
  return { canvas, pen };
}

// Painted metal and stone: soft blotches, rubbed places, chips and hair scratches. It is
// used once small for the wear and once very large for the dirt.
function paintGrain(random, tile, size) {
  const { canvas, pen } = paintLevels(size, (across, down) => {
    const broad = noiseAt(tile, across * 256, down * 256);
    const fine = noiseAt(tile, across * 1024, down * 1024);
    return 214 + (broad - 0.5) * 60 + (fine - 0.5) * 26 + (random() - 0.5) * 10;
  });
  const point = size / 512;
  for (let scratch = 0; scratch < 90; scratch += 1) {
    const from = [random() * size, random() * size];
    let ink = "rgba(60, 56, 66, " + (0.08 + random() * 0.2) + ")";
    if (scratch % 3 === 0) {
      ink = "rgba(255, 255, 255, " + (0.1 + random() * 0.25) + ")";
    }
    pen.strokeStyle = ink;
    pen.lineWidth = (0.4 + random() * 0.9) * point;
    pen.beginPath();
    pen.moveTo(from[0], from[1]);
    pen.lineTo(from[0] + (random() - 0.5) * size * 0.2, from[1] + (random() - 0.5) * size * 0.07);
    pen.stroke();
  }
  for (let chip = 0; chip < 70; chip += 1) {
    pen.fillStyle = "rgba(46, 42, 52, " + (0.12 + random() * 0.3) + ")";
    pen.beginPath();
    pen.ellipse(random() * size, random() * size, (0.6 + random() * 2.4) * point, (0.5 + random() * 1.4) * point, random() * 3, 0, 6.3);
    pen.fill();
  }
  return canvas;
}

// Boards laid in a herringbone, no two alike, with worn and stained places.
function paintWood(random, tile, size) {
  const { canvas, pen } = paintLevels(size, () => { return 200; });
  const wide = size / 8;
  const long = size / 2;
  // Boards slant to one side in one column and to the other in the next.
  for (let column = 0; column < 4; column += 1) {
    for (let row = -5; row < 13; row += 1) {
      pen.save();
      pen.beginPath();
      pen.rect(column * (size / 4), 0, size / 4, size);
      pen.clip();
      let slope = 1;
      if (column % 2 === 1) {
        slope = -1;
      }
      // Rows repeat after eight, so that the picture tiles.
      const number = ((row + 8) % 8) + column * 8;
      const tone = 0.92 + 0.12 * (((number * 37) % 17) / 17);
      pen.transform(1, slope * 0.62, 0, 1, column * (size / 4), row * wide - slope * long * 0.15);
      pen.fillStyle = "rgb(" + Math.round(226 * tone) + ", " + Math.round(218 * tone) + ", " + Math.round(210 * tone) + ")";
      pen.fillRect(0, 0, size / 4, wide);
      for (let line = 0; line < 9; line += 1) {
        const down = ((line * 0.111 + ((number * 13) % 7) * 0.013) % 1) * wide;
        pen.fillStyle = "rgba(92, 58, 40, " + (0.05 + (((number * 7 + line * 5) % 11) / 11) * 0.16) + ")";
        pen.fillRect(0, down, size / 4, Math.max(0.6, size / 700));
      }
      pen.fillStyle = "rgba(60, 34, 26, 0.3)";
      pen.fillRect(0, 0, size / 4, Math.max(0.8, size / 420));
      pen.fillRect(0, 0, Math.max(0.8, size / 420), wide);
      pen.restore();
    }
  }
  const image = pen.getImageData(0, 0, size, size);
  for (let index = 0; index < size * size; index += 1) {
    const stain = 0.84 + 0.32 * noiseAt(tile, ((index % size) / size) * 256, (Math.floor(index / size) / size) * 256);
    for (let part = 0; part < 3; part += 1) {
      image.data[index * 4 + part] *= stain;
    }
  }
  pen.putImageData(image, 0, 0);
  return canvas;
}

// Ribbed matting: close cords, worn flat in places.
function paintMat(random, tile, size) {
  const ribs = 24;
  const tones = [];
  for (let rib = 0; rib < ribs; rib += 1) {
    tones.push(0.82 + random() * 0.3);
  }
  return paintLevels(size, (across, down) => {
    const place = across * ribs;
    const round = Math.sin((place % 1) * Math.PI);
    const knot = 0.92 + 0.08 * Math.sin(down * Math.PI * 2 * 64 + Math.floor(place) * 2.1);
    const worn = noiseAt(tile, across * 256, down * 256);
    return Math.min(255, (92 + 132 * round * tones[Math.floor(place)] * knot) * (0.7 + 0.5 * worn));
  }).canvas;
}

// The hand-drawn maze of the hall: eight-sided rings inside one another with a chain of
// links between them, teal and dusty pink. It has its own colours and tiles.
function paintMaze(random, tile, size) {
  const { canvas, pen } = paintLevels(size, () => { return 150; });
  pen.fillStyle = "rgb(188, 158, 148)";
  pen.fillRect(0, 0, size, size);
  pen.lineJoin = "round";
  // Rings round (x, y), each a line of its own, some left out.
  function drawRings(middleX, middleY, reach, stretch) {
    const rings = Math.round(reach / 0.026);
    for (let ring = 0; ring < rings; ring += 1) {
      const radius = reach * (1 - ring / rings);
      const inks = ["rgba(142, 104, 100, 0.9)", "rgba(92, 164, 154, 0.95)", "rgba(208, 180, 168, 0.9)", "rgba(142, 104, 100, 0.9)"];
      pen.strokeStyle = inks[ring % inks.length];
      pen.lineWidth = size * 0.0075;
      pen.beginPath();
      for (let corner = 0; corner < 8; corner += 1) {
        const turn = ((corner + 0.5) / 8) * Math.PI * 2;
        let pull = 1;
        if (corner % 4 === 0 || corner % 4 === 3) {
          pull = 0.86;
        }
        pen.lineTo((middleX + Math.cos(turn) * radius * pull) * size, (middleY + Math.sin(turn) * radius * stretch) * size);
      }
      pen.closePath();
      pen.stroke();
    }
  }
  for (const across of [0, 1]) {
    for (const down of [0, 1]) {
      drawRings(across, down, 0.36, 0.78);
    }
  }
  drawRings(0.5, 0.5, 0.36, 0.78);
  // Links down and across between the rings.
  for (const middle of [[0.5, 0], [0.5, 1], [0, 0.5], [1, 0.5]]) {
    for (const [reach, ink] of [[0.11, "rgb(96, 160, 150)"], [0.085, "rgb(176, 142, 134)"], [0.055, "rgb(104, 168, 158)"], [0.028, "rgb(150, 112, 108)"]]) {
      pen.fillStyle = ink;
      pen.beginPath();
      pen.ellipse(middle[0] * size, middle[1] * size, reach * size * 0.62, reach * size, 0, 0, 6.3);
      pen.fill();
    }
  }
  const image = pen.getImageData(0, 0, size, size);
  for (let index = 0; index < size * size; index += 1) {
    const across = (index % size) / size;
    const down = Math.floor(index / size) / size;
    const worn = 0.8 + 0.36 * noiseAt(tile, across * 256, down * 256) + (random() - 0.5) * 0.05;
    for (let part = 0; part < 3; part += 1) {
      image.data[index * 4 + part] *= worn;
    }
  }
  pen.putImageData(image, 0, 0);
  return canvas;
}

// Where daylight reaches the floor round the ring: broad, clean pools of light on the side
// of the way in and before the pond's seat, with the round shade of the tree's crown, a few
// boughs and the frame of the skylight eating into them.
function paintDapple(random, size) {
  const { canvas, pen } = paintLevels(size, () => { return 0; });
  const point = size / DAPPLE_WIDE;
  pen.setTransform(point, 0, 0, point, size / 2, size / 2);
  pen.lineCap = "round";
  // One pool of light: a part of a round, between two distances from the pot.
  function drawPool(from, to, near, far) {
    pen.beginPath();
    pen.arc(0, 0, far, from, to);
    pen.arc(0, 0, near, to, from, true);
    pen.fill();
  }
  // A soft-edged clump of shade: round lumps close together round (x, z).
  function drawClump(x, z, reach, lumps) {
    for (let lump = 0; lump < lumps; lump += 1) {
      const turn = random() * Math.PI * 2;
      const away = Math.sqrt(random()) * reach;
      const round = reach * (0.34 + random() * 0.34);
      pen.beginPath();
      pen.ellipse(x + Math.cos(turn) * away, z + Math.sin(turn) * away, round, round * (0.6 + random() * 0.4), random() * 3, 0, 6.3);
      pen.fill();
    }
  }
  pen.fillStyle = "rgb(255, 255, 255)";
  drawPool(2.3, 4.15, 4.2, 10.4);
  drawPool(4.35, 5.5, 7.4, 15.4);
  drawPool(0.7, 1.35, 7.0, 10.8);
  drawPool(-0.75, -0.2, 8.2, 11.6);
  pen.fillStyle = "rgb(0, 0, 0)";
  // The crown's shade scallops the edges of the light.
  for (const [turn, away, reach] of [[2.2, 9.6, 1.2], [2.45, 5.2, 1.0], [4.25, 5.6, 1.5], [4.2, 9.2, 0.8], [3.35, 10.6, 0.8], [2.9, 4.4, 0.8], [3.7, 4.6, 0.9], [4.75, 8.2, 1.2], [5.1, 13.2, 1.5], [4.6, 14.4, 1.2], [5.5, 9.6, 1.3], [1.05, 7.4, 0.9], [1.35, 10.6, 0.7], [-0.45, 8.6, 0.7]]) {
    drawClump(Math.cos(turn) * away, Math.sin(turn) * away, reach, 9);
  }
  // Two long boughs and the bars of the skylight.
  pen.strokeStyle = "rgb(0, 0, 0)";
  for (const [turn, bend, wide] of [[3.05, 0.35, 0.34], [4.9, -0.3, 0.3], [3.9, 0.2, 0.16]]) {
    pen.lineWidth = wide;
    pen.beginPath();
    pen.moveTo(Math.cos(turn) * 3.6, Math.sin(turn) * 3.6);
    pen.quadraticCurveTo(Math.cos(turn + bend) * 7, Math.sin(turn + bend) * 7, Math.cos(turn + bend * 0.4) * 10.6, Math.sin(turn + bend * 0.4) * 10.6);
    pen.stroke();
  }
  for (const across of [-6.9, 2.6]) {
    pen.lineWidth = 0.42;
    pen.beginPath();
    pen.moveTo(across, -16);
    pen.lineTo(across - 1.2, 16);
    pen.stroke();
  }
  return canvas;
}

/* ------------------------------------------------------------------ */
/* The solid material                                                   */
/* ------------------------------------------------------------------ */

const SOLID_VERTEX = `
  attribute vec3 paint;
  attribute vec4 surface;
  varying vec3 vPaint;
  varying vec4 vSurface;
  varying vec3 vNormal;
  varying vec3 vPlace;
  void main() {
    vPaint = paint;
    vSurface = surface;
    vNormal = normal;
    vPlace = (modelMatrix * vec4(position, 1.0)).xyz;
    gl_Position = projectionMatrix * viewMatrix * vec4(vPlace, 1.0);
  }
`;

const SOLID_FRAGMENT = `
  uniform sampler2D grainMap;
  uniform sampler2D woodMap;
  uniform sampler2D matMap;
  uniform sampler2D mazeMap;
  uniform sampler2D dappleMap;
  uniform vec3 airColour;
  uniform float airDensity;
  varying vec3 vPaint;
  varying vec4 vSurface;
  varying vec3 vNormal;
  varying vec3 vPlace;

  float pointHash(vec2 point) {
    point = fract(point * vec2(123.34, 456.21));
    point += dot(point, point + 45.32);
    return fract(point.x * point.y);
  }

  // How much of a lamp at a place reaches this point: 1 near it, 0 from its reach on.
  float lampAt(vec3 lamp, float reach, vec3 normal) {
    vec3 way = lamp - vPlace;
    float away = length(way);
    float share = clamp(1.0 - away / reach, 0.0, 1.0);
    return share * share * (0.35 + 0.65 * clamp(dot(normal, way / max(away, 0.01)), 0.0, 1.0));
  }

  // The hall: dim blue-green shade, daylight from the skylight over the ring, teal light
  // out of the doorway, warm lamps in the nook and the lounge.
  vec3 lightInHall(vec3 paint, vec3 normal, float dirt) {
    vec3 light = vec3(0.165, 0.20, 0.225) * (0.80 + 0.20 * normal.y);
    float under = smoothstep(${(RING.radius + 9).toFixed(1)}, 4.0, length(vPlace.xz - vec2(0.0, ${RING.z.toFixed(1)})));
    light += vec3(0.13, 0.12, 0.135) * under * (0.3 + 0.7 * clamp(normal.y, 0.0, 1.0)) * smoothstep(9.0, 0.5, vPlace.y);
    light += vec3(0.30, 0.86, 0.82) * 2.3 * lampAt(vec3(14.4, 4.4, ${RING.z.toFixed(1)}), 9.6, normal);
    light += vec3(0.26, 0.92, 0.80) * 1.5 * lampAt(vec3(15.2, 7.0, ${RING.z.toFixed(1)}), 7.0, normal);
    light += vec3(0.95, 0.55, 0.28) * 1.35 * lampAt(vec3(9.4, 4.0, 27.0), 9.0, normal);
    light += vec3(0.95, 0.80, 0.42) * 1.55 * lampAt(vec3(-9.0, 5.4, 29.0), 11.0, normal);
    light += vec3(0.24, 0.52, 0.52) * 0.8 * lampAt(vec3(-16.4, 3.2, ${RING.z.toFixed(1)}), 6.5, normal);
    light += vec3(0.80, 0.52, 0.30) * 0.7 * lampAt(vec3(15.5, 6.4, -20.0), 6.0, normal);
    light += vec3(0.80, 0.52, 0.30) * 0.7 * lampAt(vec3(-15.5, 6.4, -18.0), 6.0, normal);
    light += vec3(0.60, 0.56, 0.62) * smoothstep(-6.0, -24.0, vPlace.z) * smoothstep(15.5, 5.0, abs(vPlace.x));
    // Painted metal shines a little where one looks along it.
    vec3 toEye = normalize(cameraPosition - vPlace);
    light += vec3(0.10, 0.15, 0.17) * pow(max(1.0 - abs(dot(toEye, normal)), 0.0), 3.0);
    if (normal.y < -0.5) {
      light *= 0.62;
    }
    // The slopes of the ceiling are all but black by the pond, as over the water.
    if (normal.y < -0.15 && vPlace.y > 7.4) {
      light *= mix(0.22, 1.0, smoothstep(1.0, 13.0, vPlace.z));
    }
    // Shade gathers at the foot of the walls and under the ceiling.
    if (abs(normal.y) < 0.6) {
      light *= 1.0 - 0.34 * exp(-max(vPlace.y, 0.0) * 0.8) - 0.42 * smoothstep(5.0, 9.0, vPlace.y);
      // Slow swells of light and shade along the walls.
      light *= 0.86 + 0.28 * sin(vPlace.z * 0.31 + vPlace.x * 0.23 + 0.7);
    }
    vec3 lit = paint * light;
    // Hard daylight in patches on whatever faces up near the floor.
    vec2 spot = (vPlace.xz - vec2(0.0, ${RING.z.toFixed(1)})) / ${DAPPLE_WIDE.toFixed(1)} + 0.5;
    if (vPlace.y < 1.4 && normal.y > 0.5 && spot.x > 0.0 && spot.x < 1.0 && spot.y > 0.0 && spot.y < 1.0) {
      float day = smoothstep(0.36, 0.62, texture2D(dappleMap, vec2(spot.x, 1.0 - spot.y)).r + (dirt - 0.5) * 0.14);
      lit += (paint * vec3(0.86, 0.80, 0.82) + 0.03) * day;
    }
    float away = length(cameraPosition - vPlace);
    return mix(lit, vec3(0.14, 0.175, 0.18), 0.46 * (1.0 - exp(-away * away * 0.0007)));
  }

  // The memorial room: bright, pale, full of haze, with teal shade along its sides.
  vec3 lightInMemorial(vec3 paint, vec3 normal, float polish) {
    float beside = smoothstep(9.0, 21.0, abs(vPlace.z - ${RING.z.toFixed(1)}));
    vec3 light = mix(vec3(0.27, 0.275, 0.33), vec3(0.115, 0.185, 0.205), beside) * (0.82 + 0.18 * normal.y);
    float slant = clamp(dot(normal, normalize(vec3(-0.35, 0.8, -0.42))), 0.0, 1.0);
    light += vec3(0.42, 0.40, 0.42) * slant * slant * (1.0 - 0.8 * beside);
    // The shelf wall and what stands before it lie in the full light.
    light += vec3(0.13, 0.14, 0.15) * smoothstep(58.0, 72.0, vPlace.x) * (1.0 - 0.8 * beside);
    // A soft gleam, as on brushed metal, that runs along what is round.
    vec3 toEye = normalize(cameraPosition - vPlace);
    float gleam = pow(clamp(dot(normal, normalize(toEye + normalize(vec3(-0.35, 0.8, -0.42)))), 0.0, 1.0), 7.0);
    if (abs(normal.y) < 0.7) {
      light += vec3(0.78, 0.74, 0.80) * gleam * (1.0 - polish);
    }
    if (polish > 0.5) {
      // Brushed metal mirrors the room as upright bands: a broad pale one, a thin one
      // beside it, and near black between them.
      vec3 mirrored = reflect(-toEye, normal);
      float round = atan(mirrored.z, mirrored.x);
      float band = pow(0.5 + 0.5 * cos(round - 2.5), 5.0) + 0.55 * pow(0.5 + 0.5 * cos(round * 3.0 + 0.9), 9.0);
      light = light * 0.22 + vec3(1.02, 0.95, 1.02) * band * (0.75 + 0.25 * normal.y) * (1.0 - 0.45 * beside);
    }
    if (abs(normal.y) < 0.6) {
      light *= 1.0 - 0.22 * exp(-max(vPlace.y, 0.0) * 1.1);
    }
    float away = length(cameraPosition - vPlace);
    vec3 haze = mix(vec3(0.41, 0.52, 0.54), vec3(0.09, 0.20, 0.22), beside * 0.92);
    haze *= 0.72 + 0.5 * smoothstep(0.0, 24.0, vPlace.y) * (1.0 - beside);
    return mix(paint * light, haze, 0.74 * (1.0 - exp(-away * away * 0.00050)));
  }

  // The way in: teal light from above that sinks into dark.
  vec3 lightInPassage(vec3 paint, vec3 normal) {
    vec3 light = mix(vec3(0.10, 0.20, 0.23), vec3(0.78, 1.20, 1.22), smoothstep(-0.3, 5.6, vPlace.y)) * (0.85 + 0.15 * normal.y);
    light += vec3(0.5, 0.56, 0.58) * lampAt(vec3(-17.6, 2.0, ${RING.z.toFixed(1)}), 6.0, normal);
    return paint * light;
  }

  // Out of doors, under Neptune's evening sky: a cool key light, and blue haze from below.
  vec3 lightOutside(vec3 paint, vec3 normal) {
    float key = clamp(dot(normal, normalize(vec3(0.55, 0.62, 0.45))), 0.0, 1.0);
    vec3 light = vec3(0.24, 0.30, 0.46) * (0.8 + 0.2 * normal.y) + vec3(0.50, 0.50, 0.60) * key + vec3(0.12, 0.05, 0.10) * clamp(-normal.x, 0.0, 1.0);
    return mix(paint * light, vec3(0.15, 0.20, 0.40), 0.86 * smoothstep(-30.0, -104.0, vPlace.y));
  }

  // Rows of windows on a tower: some dark, most dim, a few bright, whole floors of one
  // colour here and there.
  vec4 windowsAt(vec2 spot, vec3 paint) {
    vec2 cell = floor(spot);
    vec2 inside = fract(spot);
    float one = pointHash(cell + floor(paint.rg * 91.0));
    float storey = pointHash(vec2(cell.y, floor(paint.b * 200.0) + 3.0));
    vec2 slope = fwidth(spot);
    float blur = clamp(max(slope.x, slope.y), 0.02, 1.0);
    float frame = smoothstep(0.12 - blur * 0.5, 0.12 + blur * 0.5, inside.x) * smoothstep(0.12 - blur * 0.5, 0.12 + blur * 0.5, 1.0 - inside.x) * smoothstep(0.24 - blur * 0.5, 0.24 + blur * 0.5, inside.y) * smoothstep(0.2 - blur * 0.5, 0.2 + blur * 0.5, 1.0 - inside.y);
    float lit = step(0.83, one) * (0.35 + 0.5 * fract(one * 17.0));
    vec3 tint = mix(vec3(0.62, 0.86, 1.0), vec3(1.0, 0.76, 0.52), step(0.66, fract(one * 7.0)));
    if (storey > 0.95) {
      lit = 0.6;
      tint = mix(vec3(0.25, 0.95, 0.90), vec3(1.0, 0.32, 0.62), step(0.985, storey));
    }
    float sharp = 1.0 - smoothstep(0.5, 1.4, blur);
    return vec4(tint, mix(0.13, lit, sharp) * mix(0.5, frame, sharp));
  }

  void main() {
    vec3 normal = normalize(vNormal);
    if (!gl_FrontFacing) {
      normal = -normal;
    }
    float kind = vSurface.z;
    float zone = vSurface.w;
    vec2 spot = vSurface.xy;
    vec2 slopeX = dFdx(spot);
    vec2 slopeY = dFdy(spot);
    vec3 paint = vPaint;
    vec4 windows = vec4(0.0);
    float polish = 0.0;
    if (kind < 0.5) {
      paint *= textureGrad(grainMap, spot, slopeX, slopeY).rgb * 1.16;
    } else if (kind < 1.5) {
      paint *= textureGrad(woodMap, spot, slopeX, slopeY).rgb * 1.14;
    } else if (kind < 2.5) {
      vec3 cords = textureGrad(matMap, spot, slopeX, slopeY).rgb * 1.5;
      if (zone > 2.5) {
        // Out of doors the plates are quilted: raised diamonds with fine seams.
        vec2 quilt = vec2(spot.x + spot.y, spot.x - spot.y) * 5.0;
        vec2 seam = abs(fract(quilt) - 0.5);
        float fine = 1.0 - smoothstep(0.25, 0.9, max(fwidth(quilt.x), fwidth(quilt.y)));
        float raised = 0.92 + 0.12 * (fract(quilt.x) - fract(quilt.y)) - 0.26 * smoothstep(0.42, 0.5, max(seam.x, seam.y));
        cords = vec3(mix(0.88, raised, fine));
      }
      paint *= cords;
    } else if (kind < 3.5) {
      paint *= textureGrad(mazeMap, spot, slopeX, slopeY).rgb * 1.2;
    } else if (kind < 4.5) {
      windows = windowsAt(spot, vPaint);
    } else {
      paint *= textureGrad(grainMap, spot, slopeX, slopeY).rgb * 1.16;
      polish = 1.0;
    }
    // Broad dirt over everything, and streaks that run down what stands upright.
    vec2 plan = vPlace.xz;
    if (abs(normal.x) > 0.7) {
      plan = vPlace.zy;
    } else if (abs(normal.z) > 0.7) {
      plan = vPlace.xy;
    }
    float dirt = texture2D(grainMap, plan * 0.043 + 0.31).r * 0.6 + texture2D(grainMap, plan * 0.0117).r * 0.55;
    dirt = clamp((dirt - 0.72) * 2.6, 0.0, 1.0);
    float streak = 0.5;
    if (abs(normal.y) < 0.6) {
      streak = texture2D(grainMap, vec2(plan.x * 0.21, plan.y * 0.016)).r;
    }
    vec3 shown = paint;
    if (zone < 3.5) {
      float worn = (0.74 + 0.40 * dirt) * (0.70 + 0.36 * clamp((streak - 0.55) * 2.6, 0.0, 1.0));
      if (zone > 0.5 && zone < 1.5) {
        // The memorial room is kept clean.
        worn = mix(0.86, worn, 0.45);
      }
      paint *= worn;
      if (zone < 0.5) {
        shown = lightInHall(paint, normal, dirt);
      } else if (zone < 1.5) {
        shown = lightInMemorial(paint, normal, polish);
      } else if (zone < 2.5) {
        shown = lightInPassage(paint, normal);
      } else {
        shown = lightOutside(paint, normal);
      }
      shown = mix(shown, windows.rgb, windows.a);
    }
    if (zone > 2.5) {
      float air = airDensity * length(cameraPosition - vPlace);
      shown = mix(shown, pow(airColour, vec3(0.4545)), 1.0 - exp(-air * air));
    }
    vec3 colour = undoTone(clamp(shown, 0.0, 1.0));
    gl_FragColor = vec4(colour, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// Makes a tiling texture whose levels are taken as they are painted.
function plainTexture(THREE, canvas, anisotropy) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = anisotropy;
  return texture;
}

// Shader code that a ShaderMaterial needs to show its painted colours as they are.
function shownPrefix() {
  return shownCode({ exposure: neomunaPoukaPondLook.scene.exposure });
}

// Paints the pictures and makes the one material of everything solid. Returns
// { material, noise, textures, follow(fog) }.
export async function makeHallMaterial(THREE, random, quality, breathe) {
  const size = countFor(quality, 1024, 512, 256);
  const anisotropy = countFor(quality, 8, 4, 2);
  const noise = makeNoiseTile(random);
  const textures = [];
  for (const paint of [paintGrain, paintWood, paintMat, paintMaze]) {
    textures.push(plainTexture(THREE, paint(random, noise, size), anisotropy));
    await breathe();
  }
  textures.push(plainTexture(THREE, paintDapple(random, countFor(quality, 1024, 512, 256)), 2));
  const uniforms = {
    grainMap: { value: textures[0] }, woodMap: { value: textures[1] }, matMap: { value: textures[2] }, mazeMap: { value: textures[3] }, dappleMap: { value: textures[4] },
    airColour: { value: new THREE.Color("#93889b") }, airDensity: { value: 0.001 },
    dayLight: { value: 1 }, dayHaze: { value: 0 }, dayFlash: { value: 0 }, hazeColour: { value: new THREE.Color("#9a90a2") },
  };
  const material = new THREE.ShaderMaterial({ uniforms, vertexShader: SOLID_VERTEX, fragmentShader: shownPrefix() + SOLID_FRAGMENT, side: THREE.DoubleSide });
  material.addEventListener("dispose", () => {
    for (const texture of textures) {
      texture.dispose();
    }
  });
  return {
    material,
    noise,
    textures,
    // Takes over the pond's own air, which gets thinner far away.
    follow(fog) {
      uniforms.airColour.value.copy(fog.color);
      uniforms.airDensity.value = fog.density;
    },
  };
}

/* ------------------------------------------------------------------ */
/* What you can see through                                             */
/* ------------------------------------------------------------------ */

// What a see-through sheet is: water that falls, the spray at its foot, glass, still water, a figure of light.
export const VEIL = { fall: 0, spray: 0.25, glass: 1, pool: 2, light: 3 };

const VEIL_VERTEX = `
  attribute vec3 share;
  varying vec3 vShare;
  varying vec3 vPlace;
  varying vec3 vNormal;
  void main() {
    vShare = share;
    vNormal = normal;
    vPlace = (modelMatrix * vec4(position, 1.0)).xyz;
    gl_Position = projectionMatrix * viewMatrix * vec4(vPlace, 1.0);
  }
`;

const VEIL_FRAGMENT = `
  uniform float time;
  varying vec3 vShare;
  varying vec3 vPlace;
  varying vec3 vNormal;

  float veilHash(vec2 point) {
    return fract(sin(dot(point, vec2(127.1, 311.7))) * 43758.5453);
  }
  float veilNoise(vec2 point) {
    vec2 cell = floor(point);
    vec2 blend = fract(point);
    blend = blend * blend * (3.0 - 2.0 * blend);
    return mix(mix(veilHash(cell), veilHash(cell + vec2(1.0, 0.0)), blend.x), mix(veilHash(cell + vec2(0.0, 1.0)), veilHash(cell + vec2(1.0, 1.0)), blend.x), blend.y);
  }

  void main() {
    vec2 share = vShare.xy;
    vec3 shown = vec3(1.0);
    float cover = 1.0;
    vec3 toEye = normalize(cameraPosition - vPlace);
    if (vShare.z < 0.5) {
      // Threads that slide down, torn at both sides and thinner toward the foot.
      float threads = veilNoise(vec2(vPlace.z * 6.0, vPlace.y * 0.5 + time * 2.6)) * 0.55 + veilNoise(vec2(vPlace.z * 17.0, vPlace.y * 1.1 + time * 4.1)) * 0.45;
      float side = 1.0 - abs(share.x * 2.0 - 1.0);
      cover = smoothstep(0.0, 0.5, side - (1.0 - threads) * 0.35) * (0.12 + 0.52 * threads) * smoothstep(0.0, 0.03 + 0.7 * step(0.1, vShare.z), 1.0 - share.y);
      cover = max(cover, 0.55 * smoothstep(0.07, 0.0, share.y) * threads * smoothstep(0.0, 0.3, side));
      shown = mix(vec3(0.62, 0.66, 0.72), vec3(0.88, 0.88, 0.93), threads);
    } else if (vShare.z < 1.5) {
      // Green glass: clear in the middle, with bright cut edges and faint lines in it.
      vec2 rim = min(share, 1.0 - share);
      float edge = smoothstep(0.035, 0.0, min(rim.x, rim.y * 0.5));
      float lines = smoothstep(0.03, 0.0, abs(fract(share.x * 2.0 + share.y * 0.7) - 0.5)) * 0.4;
      float slant = pow(max(1.0 - abs(dot(toEye, normalize(vNormal))), 0.0), 3.0);
      shown = mix(vec3(0.46, 0.64, 0.60), vec3(0.74, 0.90, 0.84), max(edge, slant));
      // Here and there a field of it is stained a dusty orange, and sparks sit in it.
      float field = step(0.62, veilHash(floor(vec2(share.x * 2.0 + vPlace.x, share.y * 5.0 + share.x * 1.5))));
      shown = mix(shown, vec3(0.62, 0.56, 0.44), field * 0.55 * (1.0 - edge));
      float spark = step(0.985, veilHash(floor(vPlace.zy * 7.0))) * smoothstep(0.5, 0.2, length(fract(vPlace.zy * 7.0) - 0.5));
      cover = 0.05 + 0.17 * edge + 0.10 * lines + 0.22 * slant + 0.16 * veilNoise(share * vec2(4.0, 7.0)) * share.y + 0.6 * spark;
      shown = mix(shown, vec3(0.94, 0.98, 0.96), spark);
    } else if (vShare.z < 2.5) {
      float ripple = veilNoise(vPlace.xz * 1.7 + vec2(time * 0.2, -time * 0.14)) * 0.6 + veilNoise(vPlace.xz * 4.6 - vec2(time * 0.3, time * 0.2)) * 0.4;
      float slant = pow(1.0 - clamp(toEye.y, 0.0, 1.0), 3.0);
      shown = mix(vec3(0.10, 0.24, 0.25), vec3(0.24, 0.43, 0.42), ripple);
      shown = mix(shown, vec3(0.52, 0.60, 0.64), clamp(slant * (0.4 + 0.6 * ripple), 0.0, 0.6));
      cover = 0.9;
    } else {
      // Blue light with lines that climb through it.
      float lines = 0.7 + 0.3 * sin(vPlace.y * 60.0 - time * 3.0);
      shown = vec3(0.36, 0.86, 1.0);
      cover = (0.24 + 0.5 * pow(max(1.0 - abs(dot(toEye, normalize(vNormal))), 0.0), 1.5)) * lines;
    }
    gl_FragColor = vec4(undoTone(shown), clamp(cover, 0.0, 1.0));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// Makes the material of the falls, the glass, the still water and the figure of light.
// `time` is a uniform in seconds.
export function makeVeilMaterial(THREE, time) {
  return new THREE.ShaderMaterial({
    uniforms: { time, dayLight: { value: 1 }, dayHaze: { value: 0 }, dayFlash: { value: 0 }, hazeColour: { value: new THREE.Color("#9a90a2") } },
    vertexShader: VEIL_VERTEX,
    fragmentShader: shownPrefix() + VEIL_FRAGMENT,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

// Gathers see-through sheets for one mesh. add(places, kind) takes four corners: the two
// at the foot, then the two at the top.
export function makeVeils(THREE) {
  const positions = [];
  const shares = [];
  const indices = [];
  return {
    add(places, kind) {
      const first = positions.length / 3;
      places.forEach((place, index) => {
        positions.push(place[0], place[1], place[2]);
        const [across, up] = [[0, 0], [1, 0], [1, 1], [0, 1]][index];
        shares.push(across, up, kind);
      });
      indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
    },
    build(material, name) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
      geometry.setAttribute("share", new THREE.BufferAttribute(new Float32Array(shares), 3));
      geometry.setIndex(indices);
      geometry.computeVertexNormals();
      geometry.computeBoundingSphere();
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = name;
      mesh.renderOrder = 1;
      return mesh;
    },
  };
}


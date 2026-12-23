// Fishing: the water of the Pouka Pond (see ponds/neomuna-pouka-pond.js): a clear turquoise
// sheet over a bed of small tiles like scales, that mirrors the room.
//
// The sheet lies over the shared water (scene-water.js) and lets some of it through, so
// that the rings of a splash still show.

import { shownCode, textureFrom } from "../scene-paintings.js";
import { countFor } from "../scene-parts.js";
import { WATER_LEVEL } from "../scene-terrain.js";
import { PANEL, ROOM, SPOUT_HEIGHT } from "./neomuna-pouka-pond-room.js";
import { inkOf } from "./neomuna-pouka-pond-shapes.js";

// Where the waterfall meets the pond.
export const LANDING_Z = -24.7;

// Soft noise for the shaders.
export const NOISE = [
  "float pondHash(vec2 point) {",
  "  return fract(sin(dot(point, vec2(127.1, 311.7))) * 43758.5453);",
  "}",
  "float pondNoise(vec2 point) {",
  "  vec2 cell = floor(point);",
  "  vec2 blend = fract(point);",
  "  blend = blend * blend * (3.0 - 2.0 * blend);",
  "  return mix(mix(pondHash(cell), pondHash(cell + vec2(1.0, 0.0)), blend.x), mix(pondHash(cell + vec2(0.0, 1.0)), pondHash(cell + vec2(1.0, 1.0)), blend.x), blend.y);",
  "}",
  "",
].join("\n");

/* ------------------------------------------------------------------ */
/* What it mirrors and what lies under it                               */
/* ------------------------------------------------------------------ */

// A small picture of the back of the room, for the water to mirror: the painted wall and
// panel, with the ledges and the trees laid over them in rough strokes.
function paintMirrored(random, pictures, width) {
  const { sideX, top } = ROOM;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = Math.round((width * top) / (sideX * 2));
  const pen = canvas.getContext("2d");
  const scale = width / (sideX * 2);
  pen.setTransform(scale, 0, 0, scale, sideX * scale, 0);
  for (const picture of [pictures.wall, pictures.frame]) {
    pen.drawImage(picture.canvas, -sideX, 0, sideX * 2, top + 0.4);
  }
  pen.drawImage(pictures.panel.canvas, -PANEL.halfWide, top - PANEL.top, PANEL.halfWide * 2, PANEL.top - PANEL.foot);
  for (const side of [-1, 1]) {
    pen.fillStyle = "rgb(58, 58, 72)";
    pen.fillRect(Math.min(side * 4.4, side * sideX), 7.4, sideX - 4.4, 1.4);
    pen.fillStyle = "rgb(142, 131, 148)";
    pen.fillRect(Math.min(side * 4.3, side * sideX), 8.5, sideX - 4.3, 1.5);
    for (let leaf = 0; leaf < 420; leaf += 1) {
      const across = side * 11.2 + (random() + random() - 1) * 5.4;
      const down = 4.9 + (random() + random() - 1) * 1.9;
      const colour = [[84, 122, 64], [104, 128, 66], [190, 44, 78], [170, 70, 170], [120, 100, 84]][Math.floor(random() * 5)];
      pen.fillStyle = inkOf(colour, 0.8);
      pen.beginPath();
      pen.ellipse(across, down, 0.16 + random() * 0.24, 0.08 + random() * 0.2, 0, 0, 6.3);
      pen.fill();
    }
  }
  // The falling water itself.
  const fall = pen.createLinearGradient(-1.1, 0, 1.1, 0);
  fall.addColorStop(0, "rgba(226, 216, 234, 0)");
  fall.addColorStop(0.5, "rgba(236, 228, 242, 0.5)");
  fall.addColorStop(1, "rgba(226, 216, 234, 0)");
  pen.fillStyle = fall;
  pen.fillRect(-1.1, top - SPOUT_HEIGHT, 2.2, SPOUT_HEIGHT);
  return canvas;
}

// The bed of the pond: rows of small tiles like the scales of a fish, light on their lower
// rims. It repeats without a seam. Grey, and later multiplied.
function paintScales(random, size) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  const rows = 8;
  const step = size / rows;
  pen.fillStyle = "rgb(150, 150, 150)";
  pen.fillRect(0, 0, size, size);
  const tones = [];
  for (let index = 0; index < rows * rows; index += 1) {
    tones.push(128 + random() * 46);
  }
  for (let row = -1; row <= rows + 1; row += 1) {
    for (let column = -1; column <= rows; column += 1) {
      const wrapped = ((row + rows) % rows) * rows + ((column + rows) % rows);
      const tone = tones[wrapped];
      const across = (column + 0.5 + (((row + rows) % 2) * 0.5)) * step;
      const down = row * step;
      const shade = pen.createLinearGradient(0, down - step * 0.4, 0, down + step * 1.05);
      shade.addColorStop(0, inkOf([tone * 0.62, tone * 0.62, tone * 0.62]));
      shade.addColorStop(1, inkOf([tone * 1.22, tone * 1.22, tone * 1.22]));
      pen.fillStyle = shade;
      pen.beginPath();
      pen.ellipse(across, down, step * 0.53, step * 1.05, 0, 0, Math.PI);
      pen.fill();
      pen.strokeStyle = "rgba(60, 60, 60, 0.55)";
      pen.lineWidth = size / 170;
      pen.stroke();
    }
  }
  return canvas;
}

/* ------------------------------------------------------------------ */
/* The sheet of water                                                   */
/* ------------------------------------------------------------------ */

// Lays the pond's water. `pictures` are what addPaintedRoom() gave. Returns its uniforms:
// `time` is the clock in seconds.
export function addPondWater(THREE, context, day, pictures) {
  const { group, settings, random, quality } = context;
  const picture = textureFrom(THREE, paintMirrored(random, pictures, countFor(quality, 1024, 768, 512)), false, 1);
  const scales = textureFrom(THREE, paintScales(random, countFor(quality, 512, 512, 256)), true, countFor(quality, 8, 4, 2));
  const uniforms = Object.assign({ picture: { value: picture }, scales: { value: scales }, time: { value: 0 } }, day);
  const geometry = new THREE.PlaneGeometry(30.5, 24);
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, WATER_LEVEL + 0.03, -15);
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: [
      "varying vec3 surfacePoint;",
      "void main() {",
      "  surfacePoint = (modelMatrix * vec4(position, 1.0)).xyz;",
      "  gl_Position = projectionMatrix * viewMatrix * vec4(surfacePoint, 1.0);",
      "}",
    ].join("\n"),
    fragmentShader: shownCode(settings) + NOISE + [
      "uniform sampler2D picture;",
      "uniform sampler2D scales;",
      "uniform float time;",
      "varying vec3 surfacePoint;",
      "void main() {",
      "  vec2 point = surfacePoint.xz;",
      "  vec3 toEye = cameraPosition - surfacePoint;",
      "  float away = length(toEye);",
      "  float slope = toEye.y / away;",
      "  // Slow soft swells, and small quick ripples that die out with distance.",
      "  float near = 1.0 - smoothstep(9.0, 24.0, away);",
      "  vec2 broad = vec2(pondNoise(point * 0.9 + vec2(time * 0.12, time * 0.07)), pondNoise(point * 0.9 + vec2(17.0 - time * 0.09, time * 0.11))) - 0.5;",
      "  vec2 fine = vec2(pondNoise(point * vec2(3.0, 4.4) + vec2(time * 0.5, -time * 0.4)), pondNoise(point * vec2(3.4, 4.0) + vec2(9.0 - time * 0.45, time * 0.5))) - 0.5;",
      "  vec2 bend = broad * 0.5 + fine * 0.35 * near;",
      "  // Rings from where the waterfall lands.",
      "  float landing = length((point - vec2(0.0, " + LANDING_Z.toFixed(1) + ")) * vec2(1.0, 1.15));",
      "  float ring = sin(landing * 7.0 - time * 3.4 + broad.x * 5.0) * exp(-landing * 0.34) * smoothstep(0.4, 1.6, landing);",
      "  bend += normalize(point - vec2(0.0, " + (LANDING_Z - 0.01).toFixed(2) + ")) * ring * 0.34;",
      "  // The bed, seen through the water where it bends the view.",
      "  vec2 bed = point - toEye.xz / toEye.y * 0.126 + bend * 0.16;",
      "  float tiles = texture2D(scales, bed * vec2(0.42, 0.5)).r;",
      "  float patches = pondNoise(point * 0.33 + 4.0) * 0.6 + pondNoise(point * 1.1 + 20.0) * 0.4;",
      "  vec3 body = mix(vec3(0.215, 0.49, 0.44), vec3(0.375, 0.65, 0.59), patches * 0.62 + 0.2 + 0.12 * smoothstep(-6.0, 9.0, point.x));",
      "  body *= 1.0 + (tiles - 0.56) * (0.3 + 0.42 * near);",
      "  // Light through the ripples, in a thin wandering net on the bed.",
      "  float net = abs(pondNoise(bed * 1.7 + bend + vec2(time * 0.14, 0.0)) - pondNoise(bed * 1.9 - bend + vec2(6.0, time * 0.16)));",
      "  body += vec3(0.06, 0.085, 0.075) * (1.0 - smoothstep(0.0, 0.16, net)) * (0.4 + 0.6 * near);",
      "  // Paler and more lilac toward the mist.",
      "  body = mix(body, vec3(0.50, 0.62, 0.62), 0.42 * smoothstep(13.0, 24.0, away) * (1.0 - smoothstep(3.0, 12.0, abs(point.x))));",
      "  // What it mirrors: the way back up from here meets the wall of the room.",
      "  vec3 way = vec3(-toEye.x, toEye.y, -toEye.z) / away;",
      "  way.x += bend.x * 0.1;",
      "  way.y = max(0.004, way.y + bend.y * 0.12);",
      "  float reach = (" + (-PANEL.z).toFixed(1) + " + point.y) / max(0.05, -way.z);",
      "  vec2 seen = vec2(point.x + way.x * reach, " + WATER_LEVEL.toFixed(1) + " + way.y * reach);",
      "  vec3 mirrored = texture2D(picture, vec2(seen.x / " + (ROOM.sideX * 2).toFixed(1) + " + 0.5, seen.y / " + ROOM.top.toFixed(1) + "), 1.0).rgb;",
      "  mirrored = mix(mirrored, vec3(0.19, 0.17, 0.17), smoothstep(" + (ROOM.top - 1).toFixed(1) + ", " + (ROOM.top + 0.6).toFixed(1) + ", seen.y));",
      "  float shine = 0.04 + 0.62 * pow(1.0 - clamp(slope, 0.0, 1.0), 5.0);",
      "  body = body * body;",
      "  vec3 shown = mix(body, mirrored, clamp(shine, 0.0, 0.62));",
      "  // White water where it lands, and foam that drifts off it.",
      "  float churn = pondNoise(point * 3.4 + vec2(time * 0.5, -time * 0.8)) * 0.6 + pondNoise(point * 8.0 - vec2(time * 0.7, time)) * 0.4;",
      "  float foam = 1.0 - smoothstep(0.5, 2.9, landing + (churn - 0.5) * 2.4);",
      "  shown = mix(shown, vec3(0.60, 0.58, 0.64), foam * 0.85);",
      "  shown += vec3(0.05, 0.05, 0.055) * max(ring, 0.0);",
      "  float cover = mix(0.96, 0.8, smoothstep(0.09, 0.22, slope));",
      "  gl_FragColor = vec4(showInWeather(shown, 0.25), cover);",
      "  #include <tonemapping_fragment>",
      "  #include <colorspace_fragment>",
      "}",
    ].join("\n"),
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  // The scene's own clean-up only finds a material's `map`.
  material.addEventListener("dispose", () => {
    picture.dispose();
    scales.dispose();
  });
  const sheet = new THREE.Mesh(geometry, material);
  sheet.renderOrder = 0.9;
  group.add(sheet);
  return uniforms;
}

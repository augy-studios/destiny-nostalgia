// Fishing: the water of the Pouka Pond (see ponds/neomuna-pouka-pond.js): a clear turquoise
// sheet over a bed of small tiles like scales, that mirrors the room, and the thin
// waterfall with its splash and mist.
//
// The sheet lies over the shared water (scene-water.js) and lets some of it through, so
// that the rings of a splash still show. It rides the waves that roll up to the kerb in
// rough weather (scene-wall.js).

import { shownCode, textureFrom } from "../scene-paintings.js";
import { countFor } from "../scene-parts.js";
import { WATER_LEVEL } from "../scene-terrain.js";
import { WALL_GLSL, wallUniforms } from "../scene-wall.js";
import { PANEL, ROOM, SPOUT_HEIGHT } from "./neomuna-pouka-pond-room.js";
import { inkOf } from "./neomuna-pouka-pond-shapes.js";

// Where the waterfall meets the pond.
const LANDING_Z = -24.7;

// Soft noise for the shaders.
const NOISE = [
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
  const fall = pen.createLinearGradient(-0.9, 0, 0.9, 0);
  fall.addColorStop(0, "rgba(226, 216, 234, 0)");
  fall.addColorStop(0.5, "rgba(236, 228, 242, 0.8)");
  fall.addColorStop(1, "rgba(226, 216, 234, 0)");
  pen.fillStyle = fall;
  pen.fillRect(-0.9, top - SPOUT_HEIGHT, 1.8, SPOUT_HEIGHT);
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
// `time` in seconds, `rough`, 0 (calm) to 1, and `mood`, 0 (day) to 1 (the golden light).
export function addPondWater(THREE, context, day, pictures) {
  const { group, settings, random, quality } = context;
  const picture = textureFrom(THREE, paintMirrored(random, pictures, countFor(quality, 1024, 768, 512)), false, 1);
  const scales = textureFrom(THREE, paintScales(random, countFor(quality, 512, 512, 256)), true, countFor(quality, 8, 4, 2));
  const uniforms = Object.assign({ picture: { value: picture }, scales: { value: scales }, time: { value: 0 }, rough: { value: 0 }, mood: { value: 0 } }, wallUniforms(), day);
  // Its rows lie closer together toward the kerb, where the waves are.
  const geometry = new THREE.PlaneGeometry(1, 1, countFor(quality, 36, 28, 18), countFor(quality, 40, 32, 20));
  const position = geometry.getAttribute("position");
  for (let index = 0; index < position.count; index += 1) {
    const out = position.getY(index) + 0.5;
    position.setXYZ(index, position.getX(index) * 30.5, WATER_LEVEL + 0.03, -3 - 24 * out * (0.4 + 0.6 * out));
  }
  geometry.computeBoundingSphere();
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: [
      "uniform float rough;",
      "varying vec3 surfacePoint;",
      WALL_GLSL,
      "void main() {",
      "  surfacePoint = (modelMatrix * vec4(position, 1.0)).xyz;",
      "  float height;",
      "  vec2 slope;",
      "  float foam;",
      "  waterWallWave(surfacePoint.xz, height, slope, foam);",
      "  // A little higher in rough weather, or the shared water's waves poke through it.",
      "  surfacePoint.y += height * 1.12 + 0.03 * rough;",
      "  gl_Position = projectionMatrix * viewMatrix * vec4(surfacePoint, 1.0);",
      "}",
    ].join("\n"),
    fragmentShader: shownCode(settings) + NOISE + [
      "uniform sampler2D picture;",
      "uniform sampler2D scales;",
      "uniform float time;",
      "uniform float rough;",
      "uniform float mood;",
      "varying vec3 surfacePoint;",
      WALL_GLSL,
      "void main() {",
      "  vec2 point = surfacePoint.xz;",
      "  vec3 toEye = cameraPosition - surfacePoint;",
      "  float away = length(toEye);",
      "  float slope = toEye.y / away;",
      "  // Slow soft swells, and small quick ripples that die out with distance.",
      "  float near = 1.0 - smoothstep(9.0, 24.0, away);",
      "  vec2 broad = vec2(pondNoise(point * 0.9 + vec2(time * 0.12, time * 0.07)), pondNoise(point * 0.9 + vec2(17.0 - time * 0.09, time * 0.11))) - 0.5;",
      "  vec2 fine = vec2(pondNoise(point * vec2(3.0, 4.4) + vec2(time * 0.5, -time * 0.4)), pondNoise(point * vec2(3.4, 4.0) + vec2(9.0 - time * 0.45, time * 0.5))) - 0.5;",
      "  vec2 bend = broad * 0.5 + fine * (0.35 + 0.4 * rough) * near;",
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
      "  body += vec3(0.06, 0.085, 0.075) * (1.0 - smoothstep(0.0, 0.16, net)) * (0.4 + 0.6 * near) * (1.0 - 0.6 * rough);",
      "  // Paler and more lilac toward the mist.",
      "  body = mix(body, vec3(0.50, 0.62, 0.62), 0.42 * smoothstep(13.0, 24.0, away) * (1.0 - smoothstep(3.0, 12.0, abs(point.x))));",
      "  // In the golden light the water is olive green.",
      "  body = mix(body, body * vec3(1.18, 1.0, 0.42) + vec3(0.05, 0.03, 0.0) * exp(-landing * 0.12), mood);",
      "  // What it mirrors: the way back up from here meets the wall of the room.",
      "  vec3 way = vec3(-toEye.x, toEye.y, -toEye.z) / away;",
      "  way.x += bend.x * 0.1;",
      "  way.y = max(0.004, way.y + bend.y * 0.12);",
      "  float reach = (" + (-PANEL.z).toFixed(1) + " + point.y) / max(0.05, -way.z);",
      "  vec2 seen = vec2(point.x + way.x * reach, " + WATER_LEVEL.toFixed(1) + " + way.y * reach);",
      "  vec3 mirrored = texture2D(picture, vec2(seen.x / " + (ROOM.sideX * 2).toFixed(1) + " + 0.5, seen.y / " + ROOM.top.toFixed(1) + "), 1.0).rgb;",
      "  mirrored = mix(mirrored, vec3(0.19, 0.17, 0.17), smoothstep(" + (ROOM.top - 1).toFixed(1) + ", " + (ROOM.top + 0.6).toFixed(1) + ", seen.y));",
      "  mirrored = mix(mirrored, mirrored * vec3(1.5, 1.15, 0.55), mood);",
      "  float shine = 0.04 + 0.62 * pow(1.0 - clamp(slope, 0.0, 1.0), 5.0);",
      "  body = body * body;",
      "  vec3 shown = mix(body, mirrored, clamp(shine, 0.0, 0.62));",
      "  // White water where it lands, and foam that drifts off it.",
      "  float churn = pondNoise(point * 3.4 + vec2(time * 0.5, -time * 0.8)) * 0.6 + pondNoise(point * 8.0 - vec2(time * 0.7, time)) * 0.4;",
      "  float foam = 1.0 - smoothstep(0.5, 2.9, landing + (churn - 0.5) * 2.4);",
      "  shown = mix(shown, mix(vec3(0.72, 0.68, 0.76), vec3(0.95, 0.76, 0.42), mood), foam * 0.85);",
      "  shown += vec3(0.05, 0.05, 0.055) * max(ring, 0.0);",
      "  // The waves at the kerb: light on their backs, and white water.",
      "  float kerbHeight;",
      "  vec2 kerbSlope;",
      "  float white;",
      "  waterWallWave(point, kerbHeight, kerbSlope, white);",
      "  shown *= 1.0 + 0.9 * clamp(kerbSlope.y, -0.5, 0.5);",
      "  float lace = white * (0.45 + 0.55 * smoothstep(0.3, 0.7, churn));",
      "  shown = mix(shown, mix(vec3(0.66, 0.74, 0.74), vec3(0.86, 0.74, 0.48), mood), lace);",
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

/* ------------------------------------------------------------------ */
/* The waterfall                                                        */
/* ------------------------------------------------------------------ */

const FALL_VERTEX = [
  "varying vec2 share;",
  "void main() {",
  "  share = uv;",
  "  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);",
  "}",
].join("\n");

// The falling ribbon: bright ropes of water with gaps between them, solid where it leaves
// the wall and thinner as it falls and spreads.
const RIBBON_FRAGMENT = [
  "uniform float time;",
  "uniform float mood;",
  "uniform float flow;",
  "varying vec2 share;",
  "void main() {",
  "  float aside = share.x * 2.0 - 1.0;",
  "  float fallen = 1.0 - share.y;",
  "  float run = time * (1.5 + 0.2 * flow);",
  "  // It falls faster and faster, so its marks grow longer on the way down.",
  "  float along = sqrt(fallen + 0.03) * 5.2;",
  "  float wander = (pondNoise(vec2(aside * 2.0, along * 1.4 - run)) - 0.5) * 0.22 * fallen;",
  "  float ropes = pondNoise(vec2((aside + wander) * 7.0, along * 1.1 - run)) * 0.55 + pondNoise(vec2((aside + wander) * 19.0 + 7.0, along * 2.2 - run * 1.7)) * 0.45;",
  "  float drops = pondNoise(vec2(aside * 34.0, along * 9.0 - run * 4.0));",
  "  float edge = 0.62 + 0.3 * pondNoise(vec2(along * 1.6 - run * 0.8, sign(aside) * 9.0 + 20.0)) + 0.1 * smoothstep(0.0, 0.1, fallen);",
  "  float body = 1.0 - smoothstep(edge - 0.3, edge + 0.1, abs(aside));",
  "  float cover = body * (0.3 + 0.95 * smoothstep(0.3, 0.72, ropes)) * mix(1.05, 0.72, smoothstep(0.0, 0.7, fallen));",
  "  cover += body * 0.25 * smoothstep(0.7, 0.9, drops) * smoothstep(0.15, 0.6, fallen);",
  "  cover *= smoothstep(0.0, 0.018, fallen) * (0.86 + 0.14 * flow);",
  "  vec3 water = mix(vec3(0.36, 0.31, 0.40), vec3(0.80, 0.74, 0.86), smoothstep(0.25, 0.8, ropes + 0.12 * drops));",
  "  water = mix(water, water * vec3(1.5, 1.12, 0.5) + vec3(0.12, 0.06, 0.0), mood);",
  "  gl_FragColor = vec4(showInWeather(water, 0.1), clamp(cover, 0.0, 0.95));",
  "  #include <tonemapping_fragment>",
  "  #include <colorspace_fragment>",
  "}",
].join("\n");

// The spray where it lands: torn puffs that climb and thin out.
const SPRAY_FRAGMENT = [
  "uniform float time;",
  "uniform float mood;",
  "uniform float flow;",
  "varying vec2 share;",
  "void main() {",
  "  float aside = share.x * 2.0 - 1.0;",
  "  float up = share.y;",
  "  float puffs = pondNoise(vec2(aside * 5.0, up * 4.0 - time * 0.9)) * 0.6 + pondNoise(vec2(aside * 12.0 + 5.0, up * 9.0 - time * 1.7)) * 0.4;",
  "  float mound = (0.34 + 0.24 * flow) * exp(-aside * aside * 9.0) + 0.1 * exp(-aside * aside * 2.0);",
  "  float cover = (1.0 - smoothstep(0.0, mound * 1.5, up + (puffs - 0.5) * 0.34 * mound * 3.0)) * (1.0 - smoothstep(0.7, 1.0, abs(aside)));",
  "  cover += 0.32 * exp(-aside * aside * 5.0) * (1.0 - smoothstep(0.0, 1.0, up)) * (0.5 + 0.7 * puffs);",
  "  vec3 water = mix(vec3(0.62, 0.57, 0.68), vec3(1.0, 0.72, 0.30), mood);",
  "  gl_FragColor = vec4(showInWeather(water, 0.1), clamp(cover, 0.0, 0.9) * smoothstep(0.0, 0.03, up));",
  "  #include <tonemapping_fragment>",
  "  #include <colorspace_fragment>",
  "}",
].join("\n");

// The haze that hangs in the room, thickest round the waterfall: lilac by day, and gold
// when a storm wakes the light in the water.
const HAZE_FRAGMENT = [
  "uniform float time;",
  "uniform float mood;",
  "uniform float flow;",
  "varying vec2 share;",
  "void main() {",
  "  vec2 fromCentre = (share - vec2(0.5, 0.16)) * vec2(2.0, 1.9);",
  "  float round = exp(-dot(fromCentre, fromCentre) * 3.2);",
  "  float drift = 0.8 + 0.4 * pondNoise(share * vec2(5.0, 3.0) + vec2(time * 0.03, -time * 0.02));",
  "  vec2 rim = smoothstep(vec2(0.0, -0.04), vec2(0.16, 0.07), share) * (1.0 - smoothstep(vec2(0.8), vec2(1.0), share));",
  "  vec3 haze = mix(vec3(0.35, 0.30, 0.39), vec3(0.86, 0.46, 0.10), mood);",
  "  gl_FragColor = vec4(showInWeather(haze, 0.1), round * drift * rim.x * rim.y * (0.6 + 0.1 * mood + 0.12 * flow));",
  "  #include <tonemapping_fragment>",
  "  #include <colorspace_fragment>",
  "}",
].join("\n");

// Adds the waterfall, its spray and the haze. `water` holds the uniforms that
// addPondWater() returned. Returns the uniform `flow`, 0 (a quiet day) to 1 (a storm).
export function addWaterfall(THREE, context, day, water) {
  const { group, settings } = context;
  const flow = { value: 0 };
  const uniforms = Object.assign({ time: water.time, mood: water.mood, flow }, day);
  function addPart(geometry, fragment, order) {
    const material = new THREE.ShaderMaterial({ uniforms, vertexShader: FALL_VERTEX, fragmentShader: shownCode(settings) + NOISE + fragment, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    const part = new THREE.Mesh(geometry, material);
    part.renderOrder = order;
    group.add(part);
  }
  const ribbon = new THREE.PlaneGeometry(1, 1, 6, 30);
  const position = ribbon.getAttribute("position");
  for (let index = 0; index < position.count; index += 1) {
    const fallen = 0.5 - position.getY(index);
    // Thrown out a little from the wall, then straight down.
    const out = Math.min(1, Math.sqrt(fallen * 3));
    const half = 0.6 + 0.36 * fallen;
    position.setXYZ(index, position.getX(index) * 2 * half, SPOUT_HEIGHT - fallen * (SPOUT_HEIGHT - WATER_LEVEL), PANEL.z + 0.1 + out * (LANDING_Z - PANEL.z - 0.1));
  }
  ribbon.computeBoundingSphere();
  addPart(ribbon, RIBBON_FRAGMENT, 1.1);
  const spray = new THREE.PlaneGeometry(6.4, 2.6);
  spray.translate(0, WATER_LEVEL + 1.3, LANDING_Z + 0.35);
  addPart(spray, SPRAY_FRAGMENT, 1.2);
  const haze = new THREE.PlaneGeometry(22, 11);
  haze.translate(0, WATER_LEVEL + 5.5, -23);
  addPart(haze, HAZE_FRAGMENT, 1.3);
  return flow;
}

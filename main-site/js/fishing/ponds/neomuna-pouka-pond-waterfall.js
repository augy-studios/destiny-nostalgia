// Fishing: the waterfall of the Pouka Pond (see ponds/neomuna-pouka-pond.js): a clear sheet
// of water that slides out of the wall and bends the view of what is behind it, with fine
// bright threads in it, the drops that fly off it, the white water where it lands and the
// haze behind it.

import { shownCode, textureFrom } from "../scene-paintings.js";
import { countFor } from "../scene-parts.js";
import { WATER_LEVEL } from "../scene-terrain.js";
import { PANEL, ROOM, SPOUT_HEIGHT } from "./neomuna-pouka-pond-room.js";
import { LANDING_Z, NOISE } from "./neomuna-pouka-pond-water.js";

// How wide half of it is where it leaves the wall and how much wider at the foot, in metres.
const HALF_TOP = 0.78;
const HALF_SPREAD = 0.3;
// The part of the wall that can be seen through it: half its width and its top.
const BEHIND = { halfWide: 2.6, top: 6.6 };

const FLAT_VERTEX = [
  "varying vec2 share;",
  "void main() {",
  "  share = uv;",
  "  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);",
  "}",
].join("\n");

// The lilac haze in the room behind the water: how thick it is at a place on the wall.
const HAZE = { wide: 22, tall: 11, colour: "vec3(0.33, 0.29, 0.38)" };
const HAZE_CODE = [
  "float hazeAt(vec2 share, float time) {",
  "  vec2 fromCentre = (share - vec2(0.5, 0.16)) * vec2(2.0, 1.9);",
  "  float round = exp(-dot(fromCentre, fromCentre) * 3.2);",
  "  float drift = 0.8 + 0.4 * pondNoise(share * vec2(5.0, 3.0) + vec2(time * 0.03, -time * 0.02));",
  "  vec2 rim = smoothstep(vec2(0.0, -0.04), vec2(0.16, 0.07), share) * (1.0 - smoothstep(vec2(0.8), vec2(1.0), share));",
  "  return round * drift * rim.x * rim.y * 0.5;",
  "}",
  "",
].join("\n");

const SHEET_VERTEX = [
  "varying vec2 share;",
  "varying vec3 surfacePoint;",
  "void main() {",
  "  share = uv;",
  "  surfacePoint = (modelMatrix * vec4(position, 1.0)).xyz;",
  "  gl_Position = projectionMatrix * viewMatrix * vec4(surfacePoint, 1.0);",
  "}",
].join("\n");

const SHEET_FRAGMENT = HAZE_CODE + [
  "uniform float time;",
  "uniform sampler2D behind;",
  "varying vec2 share;",
  "varying vec3 surfacePoint;",
  "// How thick the water is at a place: broad bands with threads in them.",
  "float thickness(float across, float down) {",
  "  return pondNoise(vec2(across * 3.0, down * 0.9)) * 0.45 + pondNoise(vec2(across * 8.5 + 7.0, down * 1.4 + 11.0)) * 0.55;",
  "}",
  "// Where the line of sight through this place meets a wall that far back.",
  "vec2 wallPlace(float wallDepth) {",
  "  vec3 way = surfacePoint - cameraPosition;",
  "  return surfacePoint.xy + way.xy * (wallDepth - surfacePoint.z) / way.z;",
  "}",
  "void main() {",
  "  float aside = share.x * 2.0 - 1.0;",
  "  float fallen = 1.0 - share.y;",
  "  // Water falls faster and faster: the square root turns the way down into time.",
  "  float down = sqrt(fallen + 0.02) * 5.0 - time * 3.4;",
  "  float across = aside + (pondNoise(vec2(aside * 1.5, down * 0.6)) - 0.5) * 0.2 * fallen;",
  "  float water = thickness(across, down);",
  "  float leaning = thickness(across + 0.042, down) - thickness(across - 0.042, down);",
  "  float bulging = thickness(across, down + 0.12) - thickness(across, down - 0.12);",
  "  // Hairs of white water, that fade out where they would be too thin to draw.",
  "  float fine = 1.0 - smoothstep(0.35, 0.9, fwidth(across) * 20.0);",
  "  float hairs = mix(0.5, pondNoise(vec2(across * 22.0 + 3.0, down * 2.2 + 40.0)), fine);",
  "  // Its edges wander.",
  "  float side = 0.84 + 0.14 * pondNoise(vec2(down * 0.8, sign(aside) * 9.0 + 20.0)) - 0.12 * (1.0 - smoothstep(0.0, 0.12, fallen));",
  "  float fromEdge = side - abs(aside) - (0.5 - water) * 0.3 * fallen;",
  "  float body = smoothstep(0.0, 0.07, fromEdge) * smoothstep(0.0, 0.012, fallen);",
  "  // The wall behind, bent by the water: every thread is a small lens, and the sheet as a",
  "  // whole squeezes in what lies beside it. The further off the wall is, the more it bends.",
  "  vec2 seen = wallPlace(" + PANEL.z.toFixed(2) + ");",
  "  if (seen.y < " + PANEL.foot.toFixed(2) + ") {",
  "    seen = wallPlace(" + (ROOM.backZ + 0.04).toFixed(2) + ");",
  "  }",
  "  float reach = 0.4 + 0.4 * (surfacePoint.z - (" + PANEL.z.toFixed(2) + "));",
  "  seen += vec2(leaning * 1.7 + aside * abs(aside) * 0.34, bulging * 0.8) * reach;",
  "  vec3 through = texture2D(behind, vec2(seen.x / " + (BEHIND.halfWide * 2).toFixed(1) + " + 0.5, seen.y / " + BEHIND.top.toFixed(1) + ")).rgb;",
  "  through = mix(through, " + HAZE.colour + ", hazeAt(vec2(seen.x / " + HAZE.wide.toFixed(1) + " + 0.5, (seen.y - (" + WATER_LEVEL.toFixed(2) + ")) / " + HAZE.tall.toFixed(1) + "), time));",
  "  // The water takes a little of the light, most where it is thick.",
  "  vec3 colour = through * mix(vec3(0.99), vec3(0.89, 0.90, 0.94), smoothstep(0.35, 0.75, water));",
  "  // Air in it: a few white threads, more of them further down.",
  "  float white = smoothstep(0.46, 0.84, water * 0.45 + hairs * 0.55 + 0.10 * fallen);",
  "  colour = mix(colour, vec3(0.72, 0.70, 0.77), white * 0.55);",
  "  // Light from the right shines along one side of every thread, and at the edges.",
  "  colour += vec3(1.0, 0.98, 1.0) * (0.30 * smoothstep(0.06, 0.24, -leaning) - 0.045 * smoothstep(0.06, 0.24, leaning));",
  "  colour += vec3(0.16, 0.15, 0.17) * (1.0 - smoothstep(0.05, 0.22, fromEdge));",
  "  // In the shade of the frame it comes out of.",
  "  colour *= 0.78 + 0.22 * smoothstep(0.0, 0.07, fallen);",
  "  gl_FragColor = vec4(showInWeather(max(colour, 0.0), 0.0), body);",
  "  #include <tonemapping_fragment>",
  "  #include <colorspace_fragment>",
  "}",
].join("\n");

// The drops: each has its own `seed`, and flies a short path over and over, a little to one
// side each time. Those with a low `seed.w` are thrown up where the water lands, the others
// fall beside it.
const DROPS_VERTEX = [
  "attribute vec4 seed;",
  "uniform float time;",
  "varying vec2 share;",
  "varying float strength;",
  "void main() {",
  "  share = uv;",
  "  float turn = time * (0.9 + 0.5 * seed.y) + seed.x * 7.0;",
  "  float life = fract(turn);",
  "  float again = fract(sin(floor(turn) * 12.9 + seed.x * 78.2) * 43758.5);",
  "  vec3 middle;",
  "  vec2 size;",
  "  if (seed.w < 0.72) {",
  "    float sideways = (again - 0.5) * 2.0;",
  "    float climb = 1.5 + 1.9 * seed.z * (1.0 - 0.6 * abs(sideways));",
  "    middle = vec3(sideways * (0.75 + 1.1 * life), climb * life - 2.9 * life * life, 0.25 + 0.5 * seed.y);",
  "    size = vec2(0.012 + 0.014 * seed.y) * vec2(1.0, 1.4);",
  "    strength = 0.8 * smoothstep(0.0, 0.15, life) * (1.0 - smoothstep(0.45, 1.0, life)) * step(0.0, middle.y);",
  "  } else {",
  "    float edge = sign(seed.z - 0.5) * (" + HALF_TOP.toFixed(2) + " + " + HALF_SPREAD.toFixed(2) + " * life * life + 0.5 * (again - 0.55) * (0.3 + life));",
  "    middle = vec3(edge, " + (SPOUT_HEIGHT - WATER_LEVEL).toFixed(2) + " * (1.0 - life * life), 0.1);",
  "    size = vec2(0.012, 0.03 + 0.07 * life);",
  "    strength = 0.45 * smoothstep(0.25, 0.6, life);",
  "  }",
  "  middle += vec3(0.0, " + WATER_LEVEL.toFixed(2) + ", " + LANDING_Z.toFixed(2) + ");",
  "  gl_Position = projectionMatrix * modelViewMatrix * vec4(middle + vec3(position.xy * size * 2.0, 0.0), 1.0);",
  "}",
].join("\n");

const DROPS_FRAGMENT = [
  "varying vec2 share;",
  "varying float strength;",
  "void main() {",
  "  float round = 1.0 - smoothstep(0.35, 1.0, length(share * 2.0 - 1.0));",
  "  gl_FragColor = vec4(showInWeather(vec3(0.80, 0.78, 0.85), 0.0), round * strength);",
  "  #include <tonemapping_fragment>",
  "  #include <colorspace_fragment>",
  "}",
].join("\n");

// The white water where it lands: billows that boil up, bright and thick at the foot, torn
// into wisps at their tops and low to both sides.
const SPRAY_FRAGMENT = [
  "uniform float time;",
  "varying vec2 share;",
  "float billows(vec2 point) {",
  "  return pondNoise(point) * 0.5 + pondNoise(point * 2.1 + 5.0) * 0.3 + pondNoise(point * 4.3 + 11.0) * 0.2;",
  "}",
  "void main() {",
  "  float aside = share.x * 2.0 - 1.0;",
  "  float up = share.y;",
  "  vec2 point = vec2(aside * 7.0, up * 4.2 - time * 1.5);",
  "  point.x += (billows(point * 0.6 + 20.0) - 0.5) * 1.8;",
  "  float puffs = billows(point);",
  "  float mound = 0.33 * exp(-aside * aside * 16.0) + 0.12 * exp(-aside * aside * 3.6);",
  "  float top = mound * (0.45 + 1.25 * puffs);",
  "  float cover = 1.0 - smoothstep(top * 0.4, top + 0.02, up);",
  "  cover *= mix(1.0, smoothstep(0.32, 0.62, puffs), smoothstep(0.1, 1.0, up / max(top, 0.01)));",
  "  // Fine mist above it.",
  "  cover += 0.24 * exp(-aside * aside * 7.0) * (1.0 - smoothstep(0.1, 0.9, up)) * (0.4 + puffs);",
  "  vec3 colour = mix(vec3(0.36, 0.34, 0.42), vec3(0.76, 0.74, 0.80), smoothstep(0.32, 0.7, puffs));",
  "  gl_FragColor = vec4(showInWeather(colour, 0.0), clamp(cover, 0.0, 0.88) * smoothstep(0.0, 0.02, up) * (1.0 - smoothstep(0.75, 1.0, abs(aside))));",
  "  #include <tonemapping_fragment>",
  "  #include <colorspace_fragment>",
  "}",
].join("\n");

const HAZE_FRAGMENT = HAZE_CODE + [
  "uniform float time;",
  "varying vec2 share;",
  "void main() {",
  "  gl_FragColor = vec4(showInWeather(" + HAZE.colour + ", 0.0), hazeAt(share, time));",
  "  #include <tonemapping_fragment>",
  "  #include <colorspace_fragment>",
  "}",
].join("\n");

// A picture of the wall behind the water, `scale` points to the metre. `pictures` are what
// addPaintedRoom() gave.
function paintBehind(pictures, scale) {
  const { sideX, top } = ROOM;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(BEHIND.halfWide * 2 * scale);
  canvas.height = Math.round(BEHIND.top * scale);
  const pen = canvas.getContext("2d");
  pen.setTransform(scale, 0, 0, scale, BEHIND.halfWide * scale, (BEHIND.top - top) * scale);
  for (const picture of [pictures.wall, pictures.frame]) {
    pen.drawImage(picture.canvas, -sideX, 0, sideX * 2, top + 0.4);
  }
  pen.drawImage(pictures.panel.canvas, -PANEL.halfWide, top - PANEL.top, PANEL.halfWide * 2, PANEL.top - PANEL.foot);
  return canvas;
}

// The sheet: thrown out a little from the wall, then straight down.
function sheetGeometry(THREE) {
  const columns = 6;
  const rows = 30;
  const places = [];
  const shares = [];
  const indices = [];
  for (let row = 0; row <= rows; row += 1) {
    const fallen = row / rows;
    const out = Math.min(1, Math.sqrt(fallen * 3));
    const half = HALF_TOP + HALF_SPREAD * fallen;
    for (let column = 0; column <= columns; column += 1) {
      const across = column / columns;
      // It bulges toward you in the middle.
      const bulge = (1 - Math.pow(across * 2 - 1, 2)) * 0.12;
      places.push((across * 2 - 1) * half, SPOUT_HEIGHT - fallen * (SPOUT_HEIGHT - WATER_LEVEL), PANEL.z + 0.08 + out * (LANDING_Z - PANEL.z - 0.08) + bulge);
      shares.push(across, 1 - fallen);
      if (row < rows && column < columns) {
        const corner = row * (columns + 1) + column;
        indices.push(corner, corner + columns + 1, corner + 1, corner + 1, corner + columns + 1, corner + columns + 2);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(places), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(shares), 2));
  geometry.setIndex(indices);
  return geometry;
}

// `count` small squares with a seed each, for the shader to fly.
function dropsGeometry(THREE, random, count) {
  const places = [];
  const shares = [];
  const seeds = [];
  const indices = [];
  for (let drop = 0; drop < count; drop += 1) {
    const seed = [random(), random(), random(), random()];
    for (const [across, up] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      places.push(across - 0.5, up - 0.5, 0);
      shares.push(across, up);
      seeds.push(...seed);
    }
    indices.push(drop * 4, drop * 4 + 1, drop * 4 + 2, drop * 4 + 2, drop * 4 + 1, drop * 4 + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(places), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(shares), 2));
  geometry.setAttribute("seed", new THREE.BufferAttribute(new Float32Array(seeds), 4));
  geometry.setIndex(indices);
  return geometry;
}

// Adds the waterfall and the haze behind it. `water` holds the uniforms that addPondWater()
// returned, for their clock, and `pictures` are what addPaintedRoom() gave.
export function addWaterfall(THREE, context, day, water, pictures) {
  const { group, settings, random, quality } = context;
  const behind = textureFrom(THREE, paintBehind(pictures, countFor(quality, 116, 80, 48)), false, 1);
  const uniforms = Object.assign({ time: water.time, behind: { value: behind } }, day);
  // Adds one part of it, drawn in the given order.
  function addPart(geometry, vertexShader, fragment, order) {
    const material = new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader: shownCode(settings) + NOISE + fragment, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    const part = new THREE.Mesh(geometry, material);
    part.renderOrder = order;
    group.add(part);
    return part;
  }
  const haze = new THREE.PlaneGeometry(HAZE.wide, HAZE.tall);
  haze.translate(0, WATER_LEVEL + HAZE.tall / 2, PANEL.z + 0.6);
  addPart(haze, FLAT_VERTEX, HAZE_FRAGMENT, 1.05);
  const sheet = addPart(sheetGeometry(THREE), SHEET_VERTEX, SHEET_FRAGMENT, 1.1);
  // The scene's own clean-up only finds a material's `map`.
  sheet.material.addEventListener("dispose", () => {
    behind.dispose();
  });
  const spray = new THREE.PlaneGeometry(6.4, 2.6);
  spray.translate(0, WATER_LEVEL + 1.3, LANDING_Z + 0.35);
  addPart(spray, FLAT_VERTEX, SPRAY_FRAGMENT, 1.2);
  const drops = addPart(dropsGeometry(THREE, random, countFor(quality, 150, 100, 50)), DROPS_VERTEX, DROPS_FRAGMENT, 1.25);
  // The shader moves them, so where they seem to be says nothing.
  drops.frustumCulled = false;
}

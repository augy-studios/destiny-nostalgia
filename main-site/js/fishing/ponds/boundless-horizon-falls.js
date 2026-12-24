// Fishing: the falls of the Boundless Horizon (see ponds/boundless-horizon.js): loose
// sheets of falling threads over the painted cliff, torn at the edges, with rock
// showing through where the water is thin.

import { shownCode } from "../scene-paintings.js";
import { placeInShot } from "./boundless-horizon-parts.js";

// The falls: each strand's top and foot in the drawing, as [left, right, how far
// down], and a number of its own.
const FALL_STRANDS = [
  { top: [1002, 1032, 194], foot: [986, 1036, 432], lag: 0.1 },
  { top: [1036, 1059, 221], foot: [1028, 1062, 438], lag: 0.45 },
  { top: [1107, 1127, 231], foot: [1108, 1142, 456], lag: 0.8 },
  { top: [909, 928, 416], foot: [906, 926, 498], lag: 0.3 },
  { top: [945, 962, 428], foot: [946, 963, 504], lag: 0.65 },
  { top: [1014, 1042, 440], foot: [1014, 1044, 530], lag: 0.2 },
  { top: [1062, 1073, 438], foot: [1062, 1075, 534], lag: 0.9 },
  { top: [1077, 1091, 438], foot: [1077, 1094, 536], lag: 0.55 },
  { top: [787, 803, 519], foot: [762, 818, 772], lag: 0.35 },
  { top: [1068, 1109, 541], foot: [1078, 1130, 768], lag: 0.7 },
];

// The spray that hangs where a strand lands: [across, down, how far it reaches].
const SPRAYS = [[1022, 428, 46], [1127, 450, 34], [918, 498, 22], [955, 504, 20], [1032, 530, 34], [1078, 534, 30], [790, 752, 62], [1106, 748, 74]];

// How far the sheet a strand is drawn on reaches past the water at each side, for the
// water's width, so its edges can wander and spray.
const MARGIN = 0.5;

// The colour and cover of the falling water at a place.
const FALL_CODE = [
  "uniform float time;",
  "varying vec2 fallPlace;",
  "varying vec2 fallLag;",
  "float fallHash(vec2 point) {",
  "  return fract(sin(dot(point, vec2(41.3, 289.1))) * 43758.5453);",
  "}",
  "float fallNoise(vec2 point) {",
  "  vec2 cell = floor(point);",
  "  vec2 blend = fract(point);",
  "  blend = blend * blend * (3.0 - 2.0 * blend);",
  "  return mix(mix(fallHash(cell), fallHash(cell + vec2(1.0, 0.0)), blend.x), mix(fallHash(cell + vec2(0.0, 1.0)), fallHash(cell + vec2(1.0, 1.0)), blend.x), blend.y);",
  "}",
  "void main() {",
  // Spray: soft drifting puffs.
  "  if (fallLag.x > 5.0) {",
  "    vec2 middle = fallPlace * 2.0 - 1.0;",
  "    float puff = fallNoise(middle * 2.4 + vec2(fallLag.x, time * 0.35)) * 0.6 + fallNoise(middle * 5.0 + vec2(fallLag.x * 3.0, time * 0.6)) * 0.4;",
  "    float mist = smoothstep(1.0, 0.1, length(middle)) * smoothstep(0.1, 0.8, puff);",
  "    gl_FragColor = vec4(showInWeather(vec3(0.7, 0.79, 0.75), 0.9), 0.72 * mist);",
  "    #include <tonemapping_fragment>",
  "    #include <colorspace_fragment>",
  "    return;",
  "  }",
  "  float own = fallLag.x * 37.0;",
  "  float share = fallLag.y;",
  "  float still = fallPlace.y;",
  "  float drop = still * 1.5 - time * 0.85;",
  // The water leans on the rock: its middle and its edges wander on the way down.
  "  float side = fallPlace.x * (2.0 + 4.0 * MARGIN_SHARE) - 1.0 - 2.0 * MARGIN_SHARE;",
  "  side += (fallNoise(vec2(own, still * 1.1)) - 0.5) * 0.22;",
  "  float broad = fallNoise(vec2(side * 1.9 + own, drop * 0.45));",
  "  float thread = fallNoise(vec2(side * 6.5 + own * 2.0, drop * 0.4));",
  "  float fine = fallNoise(vec2(side * 16.0 + own, drop * 0.8));",
  "  float clots = fallNoise(vec2(side * 5.0 + own, drop * 5.0));",
  "  float water = broad * 0.3 + thread * 0.4 + fine * 0.2 + clots * 0.1;",
  // Rock behind it parts the water into bands that stay where they are.
  "  float band = fallNoise(vec2(side * 3.4 + own * 3.0, still * 0.7));",
  "  float rough = (fallNoise(vec2(side * 3.0 + own, still * 1.6 - time * 0.25)) - 0.5) * 0.4 + (thread - 0.5) * 0.4;",
  "  float body = 1.0 - smoothstep(0.2, 1.12 + 0.4 * share, abs(side) + rough);",
  // Where it leaves the rock it is still one full sheet as wide as the lip.
  "  float sheet = 1.0 - smoothstep(0.78, 1.08, abs(side) + rough * 0.35);",
  "  body = mix(max(sheet, body * 0.6), body, smoothstep(0.05, 0.42, share));",
  "  float cover = body * (0.5 + 0.42 * smoothstep(0.28, 0.62, water) + 0.32 * smoothstep(0.3, 0.7, band) - 0.12);",
  "  cover *= smoothstep(0.0, 0.035, share + (thread - 0.5) * 0.02);",
  // It breaks up into spray near its foot.
  "  float foot = smoothstep(0.66, 1.0, share + (thread - 0.5) * 0.3);",
  "  cover *= 1.0 - 0.96 * foot;",
  "  float white = smoothstep(0.26, 0.74, water * 0.75 + band * 0.25 + 0.1 * (1.0 - abs(side)));",
  "  vec3 shown = mix(vec3(0.52, 0.63, 0.59), vec3(0.83, 0.88, 0.87), white);",
  "  gl_FragColor = vec4(showInWeather(shown, 0.8), clamp(cover, 0.0, 0.96));",
  "  #include <tonemapping_fragment>",
  "  #include <colorspace_fragment>",
  "}",
].join("\n").replaceAll("MARGIN_SHARE", MARGIN.toFixed(2));

// Hangs the falls before the cliff. `day` is the weather (see makeDay in
// scene-paintings.js). Returns their clock.
export function addFalls(THREE, context, day) {
  const { group, settings } = context;
  const positions = [];
  const places = [];
  const lags = [];
  const indices = [];
  for (const strand of FALL_STRANDS) {
    const rows = 16;
    // Enough columns that the threads run straight though the sheet widens.
    const columns = 6;
    for (let row = 0; row <= rows; row += 1) {
      const share = row / rows;
      // The water shoots out at the lip, then falls straight.
      const ease = 1 - Math.pow(1 - share, 2);
      const down = strand.top[2] + (strand.foot[2] + 12 - strand.top[2]) * share;
      const left = strand.top[0] + (strand.foot[0] - strand.top[0]) * ease;
      const right = strand.top[1] + (strand.foot[1] - strand.top[1]) * ease;
      const spare = (right - left) * MARGIN;
      for (let column = 0; column <= columns; column += 1) {
        const side = column / columns;
        positions.push(...placeInShot(left - spare + (right - left + spare * 2) * side, down, 63.5));
        places.push(side, (down - strand.top[2]) / 100);
        lags.push(strand.lag, share);
      }
      for (let column = 0; column < columns && row > 0; column += 1) {
        const under = positions.length / 3 - columns - 1 + column;
        const over = under - columns - 1;
        indices.push(over, under, under + 1, over, under + 1, over + 1);
      }
    }
  }
  for (let index = 0; index < SPRAYS.length; index += 1) {
    const [across, down, reach] = SPRAYS[index];
    const first = positions.length / 3;
    for (let corner = 0; corner < 4; corner += 1) {
      const side = corner % 2;
      const high = Math.floor(corner / 2);
      positions.push(...placeInShot(across + (side * 2 - 1) * reach, down + (0.45 - high * 1.3) * reach, 63.4));
      places.push(side, high);
      lags.push(10 + index * 1.7, 0);
    }
    indices.push(first, first + 1, first + 3, first, first + 3, first + 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(places), 2));
  geometry.setAttribute("lag", new THREE.BufferAttribute(new Float32Array(lags), 2));
  geometry.setIndex(indices);
  const uniforms = Object.assign({ time: { value: 0 } }, day);
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: "attribute vec2 lag; varying vec2 fallPlace; varying vec2 fallLag; void main() { fallPlace = uv; fallLag = lag; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: shownCode(settings) + FALL_CODE,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const falls = new THREE.Mesh(geometry, material);
  falls.renderOrder = 1.2;
  group.add(falls);
  return uniforms.time;
}

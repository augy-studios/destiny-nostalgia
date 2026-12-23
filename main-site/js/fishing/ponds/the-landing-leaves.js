// Fishing: the red and pink leaves that drift over the pond at the Landing in a shower or a
// storm (see ponds/the-landing.js). They are one shape; the wind is worked out by the
// graphics chip.

import { shownCode } from "../scene-paintings.js";
import { countFor } from "../scene-parts.js";
import { linearOf } from "./the-landing-shapes.js";

// The room they drift through, in metres: how wide, how high and how deep, and its middle.
const ROOM = { wide: 26, high: 6, deep: 13, middle: [0, 2.6, -9.6] };

// Adds the leaves, none of them shown yet. Returns setAmount(amount), which takes how many of
// them there are, 0 to 1. `time` is the mirror's.
export function addDriftingLeaves(THREE, context, day, time) {
  const { group, settings, random, quality } = context;
  const count = countFor(quality, 110, 80, 50);
  const homes = [];
  const corners = [];
  const colours = [];
  for (let leaf = 0; leaf < count; leaf += 1) {
    const home = [random() * ROOM.wide, random() * ROOM.high, random() * ROOM.deep];
    const tone = [[220, 120, 128], [190, 62, 58], [226, 168, 160], [206, 126, 84]][leaf % 4];
    const phase = random();
    const size = 0.028 + random() * 0.03;
    // A pointed leaf: two triangles that meet at its rib.
    for (const [across, along, light] of [[0, -1, 0.7], [0.5, 0, 1], [0, 1.1, 1.05], [0, -1, 0.6], [0, 1.1, 0.8], [-0.5, 0, 0.7]]) {
      homes.push(...home);
      corners.push(across * size, along * size, phase);
      colours.push(...linearOf(tone.map((part) => {
        return Math.min(255, part * light);
      })));
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(homes), 3));
  geometry.setAttribute("corner", new THREE.BufferAttribute(new Float32Array(corners), 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
  const uniforms = Object.assign({ time, amount: { value: 0 } }, day);
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: [
      "attribute vec3 corner;",
      "attribute vec3 color;",
      "uniform float time;",
      "uniform float amount;",
      "varying vec3 seen;",
      "const vec3 room = vec3(" + ROOM.wide.toFixed(1) + ", " + ROOM.high.toFixed(1) + ", " + ROOM.deep.toFixed(1) + ");",
      "void main() {",
      "  float phase = corner.z * 6.283;",
      "  // Down and to the right, swinging, and in again at the other side of the room.",
      "  vec3 place = position + vec3(time * (0.7 + corner.z * 0.5), -time * (0.34 + corner.z * 0.2), time * 0.12);",
      "  place.x += sin(time * 1.3 + phase) * 0.4;",
      "  place.y += sin(time * 2.1 + phase * 2.0) * 0.12;",
      "  place = mod(place, room) - room * 0.5 + vec3(" + ROOM.middle.map((part) => {
        return part.toFixed(1);
      }).join(", ") + ");",
      "  // It tumbles as it goes.",
      "  float turn = time * (2.0 + corner.z * 2.0) + phase;",
      "  vec2 leafPlace = vec2(corner.x * cos(turn * 0.7), corner.y);",
      "  vec2 turned = vec2(leafPlace.x * cos(turn) - leafPlace.y * sin(turn), leafPlace.x * sin(turn) + leafPlace.y * cos(turn));",
      "  place.xy += turned * step(corner.z, amount);",
      "  place.z += corner.y * sin(turn * 1.3) * step(corner.z, amount);",
      "  seen = color;",
      "  gl_Position = projectionMatrix * viewMatrix * vec4(place, 1.0);",
      "}",
    ].join("\n"),
    fragmentShader: shownCode(settings) + [
      "varying vec3 seen;",
      "void main() {",
      "  gl_FragColor = vec4(showInWeather(seen, 0.1), 1.0);",
      "  #include <tonemapping_fragment>",
      "  #include <colorspace_fragment>",
      "}",
    ].join("\n"),
    side: THREE.DoubleSide,
  });
  const leaves = new THREE.Mesh(geometry, material);
  leaves.name = "drifting leaves";
  leaves.visible = false;
  // They are never where their corners say.
  leaves.frustumCulled = false;
  group.add(leaves);
  return {
    setAmount(amount) {
      uniforms.amount.value = amount;
      leaves.visible = amount > 0.02;
    },
  };
}

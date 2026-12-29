// Explore: the hourglass under the ring of The Chambers: two round globes of
// thin glass, one in the middle of the wide dish and one deep below it in a
// ring of its own. And the ring's light at rest: its film is dark and can be
// seen through, and the ribbons of the falling light change their strength.
import { mixed } from "./iatros-ground.js";

// The middle of each globe and its radius.
const GLOBES = [{ at: [0, -0.5, 0], radius: 2.95 }, { at: [0, -10, 0], radius: 3 }];
const COLUMNS = 26;
const ROWS = 16;
const METAL = [1.75, 1.85, 2, 0];

// Thin glass: clear in the middle, pale at its rim, with a few long
// reflections and faint lines like a net of longitudes.
const GLASS_VERTEX = `
  varying vec3 vPlace;
  varying vec3 vOut;
  void main() {
    vPlace = position;
    vOut = normal;
    gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
  }
`;
const GLASS_FRAGMENT = `
  uniform float uAirShare;
  varying vec3 vPlace;
  varying vec3 vOut;
  void main() {
    vec3 out3 = normalize(vOut);
    vec3 toEye = cameraPosition - vPlace;
    float far = length(toEye);
    toEye /= max(far, 0.001);
    float facing = clamp(abs(dot(out3, toEye)), 0.0, 1.0);
    float rim = pow(max(1.0 - facing, 0.0), 2.6);
    float turn = atan(out3.x, out3.z);
    float line = smoothstep(0.965, 1.0, abs(cos(turn * 4.0))) * 0.16 + smoothstep(0.985, 1.0, abs(cos(out3.y * 5.0))) * 0.12;
    float gleam = pow(max(dot(reflect(-toEye, out3), vec3(0.2, 0.774, -0.6)), 0.0), 24.0);
    vec3 light = vec3(0.22, 0.4, 0.6) * (rim * 0.95 + line + 0.05) + vec3(0.6, 0.85, 1.0) * gleam * 0.5;
    gl_FragColor = vec4(light * exp(-far * 0.011 * uAirShare), 1.0);
  }
`;

// Both globes as one shape, so that they are drawn at once.
function glassShape(kit) {
  const position = [];
  const normal = [];
  for (const { at, radius } of GLOBES) {
    for (let row = 0; row < ROWS; row += 1) {
      for (let column = 0; column < COLUMNS; column += 1) {
        for (const [across, up] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
          const angle = ((column + across) / COLUMNS) * Math.PI * 2;
          const slant = ((row + up) / ROWS) * Math.PI;
          const out = [Math.sin(slant) * Math.sin(angle), Math.cos(slant), Math.sin(slant) * Math.cos(angle)];
          normal.push(...out);
          position.push(...out.map((value, axis) => { return at[axis] + value * radius; }));
        }
      }
    }
  }
  return kit.shapeOf([["position", position, 3], ["normal", normal, 3]]);
}

// The metal round the globes: caps, a core of works and the lower ring with its spikes.
export function buildHourglass(kit) {
  const { THREE, builder, random } = kit;
  const [upper, lower] = GLOBES;
  // A flat band round the middle, `wide` metres across.
  function band(radius, height, wide, high, sides, tiltX = 0) {
    const place = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tiltX, 0, tiltX * 0.7));
    place.setPosition(0, height, 0);
    builder.lathe("panel", [[radius, -high / 2], [radius + wide, -high / 2], [radius + wide, high / 2], [radius, high / 2], [radius, -high / 2]], { sides, place, tint: METAL });
  }
  // The dark core in the upper globe: small boxes round one rod.
  builder.block("panel", { at: [0, upper.at[1], 0], size: [0.2, upper.radius * 1.9, 0.2], tint: [1, 1.05, 1.2, 0] });
  for (let index = 0; index < 9; index += 1) {
    const angle = index * 2.4;
    const size = 0.3 + random() * 0.5;
    builder.block("panel", { at: [Math.cos(angle) * 0.4, upper.at[1] + (random() - 0.5) * 1.7, Math.sin(angle) * 0.4], size: [size, size * (0.6 + random()), size], turn: angle, tint: [1.1, 1.15, 1.3, 0] });
  }
  // The lower globe hangs in a wide ring of two thin bands, tied to it by short bars.
  band(3.06, lower.at[1], 0.2, 0.36, 44);
  band(4.3, lower.at[1] - 0.05, 0.22, 0.2, 54, 0.03);
  band(4.78, lower.at[1] + 0.02, 0.12, 0.3, 54, 0.03);
  for (const [radius, away] of [[1.25, 2.72], [0.8, 2.94]]) {
    band(radius, lower.at[1] + away, 0.3, 0.16, 30);
    band(radius, lower.at[1] - away, 0.3, 0.16, 30);
  }
  for (let index = 0; index < 14; index += 1) {
    const angle = (index / 14) * Math.PI * 2 + random() * 0.2;
    let from = 3.2;
    let to = 4.9;
    if (index % 3 === 0) {
      from = 4.7;
      to = 5.4 + random() * 0.9;
    }
    const middle = mixed(from, to, 0.5);
    builder.block("panel", { at: [Math.cos(angle) * middle, lower.at[1], Math.sin(angle) * middle], size: [to - from, 0.1, 0.1 + random() * 0.2], turn: -angle, tint: METAL });
  }
  // Rods that hold it: from the pot down to the ring.
  for (let index = 0; index < 4; index += 1) {
    const angle = (index / 4) * Math.PI * 2 + 0.5;
    builder.limb("panel", [[Math.cos(angle) * 2.4, -5.4, Math.sin(angle) * 2.4], [Math.cos(angle) * 3.7, -7.2, Math.sin(angle) * 3.7], [Math.cos(angle) * 4.4, -10, Math.sin(angle) * 4.4]], () => { return 0.07; }, { sides: 5, steps: 8, tintAt() { return METAL; } });
  }
}

// The glass itself. It goes into the group by itself, because it only adds light.
export function glassOf(kit) {
  return kit.lightMesh(glassShape(kit), GLASS_VERTEX, GLASS_FRAGMENT);
}

// The words of the ring's veil and of the falling light that change here.
const VEIL_WORDS = "gl_FragColor = vec4(uColour * thick, thick * uCover);";
const VEIL_CODE = `if (uKind < 0.5) {
      // At rest the film is a dark violet skin with a paler foot. What is behind it shows.
      vec2 middle = vUv * 2.0 - 1.0;
      float skin = smoothstep(1.0, 0.97, length(middle)) * through(vPlace);
      float glow = smoothstep(0.5, 1.0, length(middle)) * 0.5 + cloud * 0.35;
      gl_FragColor = vec4(vec3(0.05, 0.06, 0.17) * glow * skin, skin * 0.42);
      return;
    }
    // The rest of it is thinner than in the fight.
    thick *= 0.6;
    ${VEIL_WORDS}`;
const FLICKER_WORDS = "strength *= 0.86 + 0.14 * sin(uSeconds * vLook.w + vLook.z * 40.0);";
// Every ribbon swells and fades for itself, over 2 to 4 seconds.
const FLICKER_CODE = `float beat = uSeconds * (1.6 + fract(vLook.z * 17.3) * 1.5) + vLook.z * 40.0;
    strength *= 0.82 + 0.24 * sin(beat) + 0.11 * sin(beat * 2.3 + 1.7);`;

// Gives the ring and the falling light their calm look, on this copy of the scene only.
export function calmLights(group) {
  const done = new Set();
  group.traverse(({ material }) => {
    if (material === undefined || material.fragmentShader === undefined || done.has(material)) {
      return;
    }
    done.add(material);
    for (const [words, next] of [[VEIL_WORDS, VEIL_CODE], [FLICKER_WORDS, FLICKER_CODE]]) {
      if (material.fragmentShader.includes(words)) {
        material.fragmentShader = material.fragmentShader.replace(words, next);
        material.needsUpdate = true;
      }
    }
  });
}

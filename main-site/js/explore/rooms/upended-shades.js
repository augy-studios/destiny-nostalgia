// Explore: the materials of Dominion, made of the shader texts in upended-solid.js
// and upended-glow.js.
import { AIR } from "./upended-air.js";
import {
  BEAM_FRAGMENT, BEAM_VERTEX, CLOUD_FRAGMENT, CLOUD_VERTEX, EMBER_FRAGMENT, EMBER_VERTEX, PUFF_FRAGMENT, PUFF_VERTEX, STREAK_FRAGMENT, STREAK_VERTEX,
} from "./upended-glow.js";
import { SOLID_FRAGMENT, SOLID_VERTEX } from "./upended-solid.js";

// Draws only how far things are from the high light, packed in two colours.
const SHADOW_VERTEX = `
  uniform mat4 uShadowWay;
  varying float vDepth;
  void main() {
    vec4 place = uShadowWay * modelMatrix * vec4(position, 1.0);
    vDepth = place.z * 0.5 + 0.5;
    gl_Position = place;
  }
`;
const SHADOW_FRAGMENT = `
  varying float vDepth;
  void main() {
    float depth = clamp(vDepth, 0.0, 0.9999) * 255.0;
    gl_FragColor = vec4(floor(depth) / 255.0, fract(depth), 0.0, 1.0);
  }
`;

const SKY_VERTEX = `
  varying vec3 vWay;
  void main() {
    vWay = position;
    vec4 place = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
    gl_Position = place.xyww;
  }
`;
const SKY_FRAGMENT = `
  varying vec3 vWay;
  ${AIR}
  void main() {
    vec3 way = normalize(vWay);
    gl_FragColor = vec4(max(skyLight(way, 1.0) + glows(cameraPosition, way, 4000.0), vec3(0.0)), 1.0);
  }
`;

// Makes the materials. `shared` are the uniforms that several of them read.
export function createShades(THREE, shared, shadowTaps) {
  const made = [];
  function make(vertexShader, fragmentShader, options = {}) {
    const material = new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: shared, ...options });
    made.push(material);
    return material;
  }
  const light = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
  return {
    solid: make(SOLID_VERTEX, SOLID_FRAGMENT, { defines: { SHADOW_TAPS: shadowTaps } }),
    shadow: make(SHADOW_VERTEX, SHADOW_FRAGMENT, { side: THREE.DoubleSide }),
    sky: make(SKY_VERTEX, SKY_FRAGMENT, { side: THREE.BackSide, depthWrite: false }),
    clouds: make(CLOUD_VERTEX, CLOUD_FRAGMENT, { transparent: true, depthWrite: false, side: THREE.DoubleSide }),
    puffs: make(PUFF_VERTEX, PUFF_FRAGMENT, { transparent: true, depthWrite: false, side: THREE.DoubleSide }),
    beams: make(BEAM_VERTEX, BEAM_FRAGMENT, { ...light, side: THREE.DoubleSide }),
    streaks: make(STREAK_VERTEX, STREAK_FRAGMENT, { ...light, side: THREE.DoubleSide }),
    embers: make(EMBER_VERTEX, EMBER_FRAGMENT, light),
    dispose() {
      for (const material of made) {
        material.dispose();
      }
    },
  };
}

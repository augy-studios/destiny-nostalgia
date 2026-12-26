// Explore: the waterfall in the grove of Flooded Inspection, which hides the way
// on: two moving sheets of white water, one behind the other, and spray round
// its foot. It is drawn in the world's own numbers.
import { FALL, GROVE_AT, HIGH_WATER } from "./solve-the-riddle-flooded-plan.js";
import { AIR_CODE } from "./solve-the-riddle-look.js";

const VERTEX = `
  attribute vec3 aFall;
  varying vec3 vPlace;
  varying vec2 vUv;
  varying vec3 vFall;
  void main() {
    vPlace = position;
    vUv = uv;
    vFall = aFall;
    gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
  }
`;

// aFall: 0 a sheet of water or 1 spray, a number that makes each differ, and how
// strong it is.
const FRAGMENT = `
  varying vec3 vPlace;
  varying vec2 vUv;
  varying vec3 vFall;
  ${AIR_CODE}
  void main() {
    openUp(vPlace);
    float strength;
    if (vFall.x < 0.5) {
      float down = 1.0 - vUv.y;
      // Water speeds up as it falls, so its threads are drawn out below.
      float run = sqrt(max(down, 0.0) + 0.04) * 0.9 - uSeconds * 0.42;
      float broad = texture2D(uNoise, vec2(vUv.x * 0.36 + vFall.y, run * 0.42)).r;
      float thread = texture2D(uNoise, vec2(vUv.x * 1.7 + vFall.y * 3.0, run * 0.6)).g;
      float fine = texture2D(uNoise, vec2(vUv.x * 4.0 + vFall.y, run * 1.1)).g;
      // Gaps drift down through it, so that it hangs in torn curtains.
      float torn = smoothstep(0.3, 0.55, texture2D(uNoise, vec2(vUv.x * 0.8 + vFall.y * 2.0, run * 0.75)).r + 0.12 * down);
      float side = smoothstep(0.0, 0.16 + 0.12 * broad, vUv.x) * smoothstep(1.0, 0.84 - 0.12 * broad, vUv.x);
      strength = smoothstep(0.42, 0.72, broad * 0.42 + thread * 0.4 + fine * 0.3) * side * (0.55 + 0.45 * down) * (0.35 + 0.65 * torn) + 0.1 * side;
    } else {
      vec2 away = vUv * 2.0 - 1.0;
      float puff = texture2D(uNoise, vec2(vUv.x * 0.7 + vFall.y, vUv.y * 0.6 - uSeconds * 0.14)).r;
      float drops = texture2D(uNoise, vec2(vUv.x * 3.4 + vFall.y, vUv.y * 2.6 - uSeconds * 0.5)).g;
      strength = smoothstep(1.0, 0.1, length(away * vec2(1.0, 0.9)) + (puff - 0.5) * 0.9) * (0.35 + 0.9 * smoothstep(0.5, 0.75, drops));
    }
    strength = clamp(strength * vFall.z, 0.0, 0.92);
    if (strength < 0.012) {
      discard;
    }
    float far = length(cameraPosition - vPlace);
    vec3 colour = vec3(0.34, 0.4, 0.385) * (0.55 + 0.5 * strength);
    // From close by it opens like a veil.
    strength *= smoothstep(0.25, 1.5, far);
    gl_FragColor = vec4(throughAir(colour, vPlace, cameraPosition), strength);
  }
`;

// Makes the waterfall. `uniforms` is the light of the grove. Returns { mesh, dispose }.
export function createFall(THREE, { shared, uniforms }) {
  const heap = { position: [], uv: [], fall: [], index: [] };
  function piece(corners, mark) {
    const first = heap.position.length / 3;
    corners.forEach((corner, index) => {
      heap.position.push(...corner);
      heap.uv.push(...[[0, 0], [1, 0], [1, 1], [0, 1]][index]);
      heap.fall.push(...mark);
    });
    heap.index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  const { x, z, half } = FALL;
  const top = FALL.top + GROVE_AT[1] + 0.12;
  const water = HIGH_WATER + GROVE_AT[1];
  // The hinder sheet first, as they are laid over each other.
  piece([[x - half * 0.94, water - 0.1, z - 0.02], [x + half * 0.9, water - 0.1, z - 0.02], [x + half, top, z - 0.3], [x - half, top, z - 0.3]], [0, 0.13, 0.8]);
  piece([[x - half, water - 0.1, z + 0.34], [x + half, water - 0.1, z + 0.34], [x + half * 0.92, top, z + 0.02], [x - half * 0.96, top, z + 0.02]], [0, 0.61, 0.95]);
  for (const [offX, offZ, wide, high, strength] of [[-1.1, 0.5, 2.2, 1.1, 0.5], [0.9, 0.55, 2.4, 1.2, 0.5], [0, 0.8, 3.8, 0.9, 0.55], [-1.7, 0.95, 1.8, 0.6, 0.4], [1.8, 1, 1.8, 0.6, 0.4]]) {
    piece([[x + offX - wide / 2, water - 0.16, z + offZ], [x + offX + wide / 2, water - 0.16, z + offZ], [x + offX + wide / 2, water + high, z + offZ], [x + offX - wide / 2, water + high, z + offZ]], [1, offX * 0.37 + 1, strength]);
  }
  // Foam on the water round its foot.
  piece([[x - 2, water + 0.03, z + 2.3], [x + 2, water + 0.03, z + 2.3], [x + 2, water + 0.03, z - 1.1], [x - 2, water + 0.03, z - 1.1]], [1, 0.47, 0.7]);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(heap.position), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(heap.uv), 2));
  geometry.setAttribute("aFall", new THREE.BufferAttribute(new Float32Array(heap.fall), 3));
  geometry.setIndex(new THREE.BufferAttribute(new Uint16Array(heap.index), 1));
  const material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { ...shared, ...uniforms }, side: THREE.DoubleSide, transparent: true, depthWrite: false });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = "flooded fall";
  mesh.renderOrder = 5;
  return {
    mesh,
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}

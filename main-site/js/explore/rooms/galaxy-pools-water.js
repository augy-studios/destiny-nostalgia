// Explore: the ripples on the Galaxy Pool. The height of the water is a small
// picture that the graphics card works out again sixty times a second from the two
// before it. An orb pushes the water away where it goes and lets it fall back
// where it was, so its wake makes itself; the pool's stepped edge throws the
// waves back.
import { POOL_STEPS, WATER_HEIGHT } from "./galaxy-pools-plan.js";
import { WATER_REACH } from "./galaxy-pools-shades.js";

const CELLS = { high: 224, medium: 160, low: 112 };
const STEP_SECONDS = 1 / 60;
// A slow device works out fewer of them rather than falling behind.
const STEPS_MOST = 4;
const ORBS_MOST = 6;
// An orb this far over the water still stirs it a little.
const STIR_HEIGHT = 0.7;
// Hanging still in the water, an orb bobs and sends out a ring now and then.
const RING_SECONDS = 1.7;
// The water comes to rest after this long without an orb in it.
const REST_SECONDS = 9;

const VERTEX = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;
const FRAGMENT = `
  uniform sampler2D uBefore;
  uniform float uCell;
  // Of each orb: where it was, and where it is.
  uniform vec4 uWays[${ORBS_MOST}];
  uniform float uPushes[${ORBS_MOST}];
  varying vec2 vUv;
  float isWet(vec2 place) {
    vec2 out2 = abs(place);
    if (out2.y > out2.x) {
      out2 = out2.yx;
    }
    vec2 first = step(out2, vec2(${POOL_STEPS[0][0].toFixed(3)}, ${POOL_STEPS[0][1].toFixed(3)}));
    vec2 second = step(out2, vec2(${POOL_STEPS[1][0].toFixed(3)}, ${POOL_STEPS[1][1].toFixed(3)}));
    return max(first.x * first.y, second.x * second.y);
  }
  // The height beside this cell; at the edge the water stands as high as here.
  float beside(vec2 aside, float here) {
    vec2 uv = vUv + aside * uCell;
    float wet = isWet((uv - 0.5) * ${(WATER_REACH * 2).toFixed(3)});
    return mix(here, texture2D(uBefore, uv).r, wet);
  }
  void main() {
    vec2 place = (vUv - 0.5) * ${(WATER_REACH * 2).toFixed(3)};
    vec2 now = texture2D(uBefore, vUv).rg;
    float around = beside(vec2(1.0, 0.0), now.r) + beside(vec2(-1.0, 0.0), now.r) + beside(vec2(0.0, 1.0), now.r) + beside(vec2(0.0, -1.0), now.r);
    float next = now.r + (now.r - now.g) * 0.991 + (around * 0.25 - now.r) * 0.62;
    next *= 0.994;
    for (int index = 0; index < ${ORBS_MOST}; index++) {
      vec2 was = place - uWays[index].xy;
      vec2 is2 = place - uWays[index].zw;
      next += uPushes[index] * (exp(-dot(was, was) * 11.0) - exp(-dot(is2, is2) * 11.0));
      // The part that doesn't balance out: a drop of a ring.
      next -= max(-uPushes[index], 0.0) * exp(-dot(is2, is2) * 16.0);
    }
    next = clamp(next, -0.4, 0.4) * isWet(place);
    gl_FragColor = vec4(next, now.r, 0.0, 1.0);
  }
`;

// Makes the water's memory. Returns { texture(), cell, take(records, count),
// update(delta, isReduced), dispose() }.
export function createRipples(THREE, renderer, quality) {
  const cells = CELLS[quality];
  const targets = [0, 1].map(() => {
    return new THREE.WebGLRenderTarget(cells, cells, { type: THREE.HalfFloatType, depthBuffer: false });
  });
  const ways = new Float32Array(ORBS_MOST * 4);
  const pushes = new Float32Array(ORBS_MOST);
  const triangle = new THREE.BufferGeometry();
  triangle.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  triangle.setAttribute("uv", new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
  const material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { uBefore: { value: null }, uCell: { value: 1 / cells }, uWays: { value: ways }, uPushes: { value: pushes } }, depthTest: false, depthWrite: false });
  const mesh = new THREE.Mesh(triangle, material);
  mesh.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(mesh);
  const camera = new THREE.PerspectiveCamera();
  // Where the orbs in the water were at the last step, by their id.
  const lastPlaces = new Map();
  let stirred = [];
  let current = 0;
  let waiting = 0;
  let restIn = 0;
  let ringIn = RING_SECONDS;

  function runStep() {
    pushes.fill(0);
    ringIn -= STEP_SECONDS;
    const isRing = ringIn <= 0;
    if (isRing) {
      ringIn = RING_SECONDS;
    }
    stirred.forEach((orb, index) => {
      let last = lastPlaces.get(orb.id);
      if (last === undefined || Math.hypot(orb.x - last.x, orb.z - last.z) > 1.5) {
        last = { x: orb.x, z: orb.z };
        lastPlaces.set(orb.id, last);
      }
      // Several steps may share one frame: each takes its part of the way.
      const nextX = last.x + (orb.x - last.x) * 0.5;
      const nextZ = last.z + (orb.z - last.z) * 0.5;
      ways.set([last.x, last.z, nextX, nextZ], index * 4);
      const moved = Math.hypot(nextX - last.x, nextZ - last.z);
      pushes[index] = 0.05 * orb.depth;
      if (isRing && moved < 0.004) {
        pushes[index] = -0.012 * orb.depth;
      }
      last.x = nextX;
      last.z = nextZ;
    });
    material.uniforms.uBefore.value = targets[current].texture;
    renderer.setRenderTarget(targets[1 - current]);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    current = 1 - current;
  }

  return {
    cell: 1 / cells,
    texture() {
      return targets[current].texture;
    },
    // Who is in the water: the records of world.js, of which the first `count`
    // are this frame's orbs.
    take(records, count) {
      stirred = [];
      for (let index = 0; index < count && stirred.length < ORBS_MOST; index += 1) {
        const { id, x, y, z } = records[index];
        const above = y - WATER_HEIGHT;
        if (Math.abs(x) < WATER_REACH && Math.abs(z) < WATER_REACH && Math.abs(above) < STIR_HEIGHT) {
          stirred.push({ id, x, z, depth: 1 - Math.abs(above) / STIR_HEIGHT });
        }
      }
      if (stirred.length > 0) {
        restIn = REST_SECONDS;
      } else {
        lastPlaces.clear();
      }
    },
    update(delta, isReduced) {
      if (isReduced || restIn <= 0) {
        waiting = 0;
        return;
      }
      restIn -= delta;
      waiting += delta;
      let steps = 0;
      while (waiting >= STEP_SECONDS && steps < STEPS_MOST) {
        waiting -= STEP_SECONDS;
        steps += 1;
        runStep();
      }
      if (steps === STEPS_MOST) {
        waiting = 0;
      }
    },
    dispose() {
      triangle.dispose();
      material.dispose();
      for (const target of targets) {
        target.dispose();
      }
    },
  };
}

// Who and what moves in Hexahedron's room: the pillars of white and black smoke, the orb of
// light, the motes, and the Taken, black shapes whose edges burn with cold light.
//
// Everything here stands in a group that is upright for the side the players stand on: x to
// the right, y up, z towards them, 0 on the floor in the middle.

import { seededRandom } from "./hexahedron-scene-paint.js";

const NOISE_CODE = `
  float hashAt(vec3 cell) {
    return fract(sin(dot(cell, vec3(127.1, 311.7, 74.7))) * 43758.5453);
  }
  float noiseAt(vec3 place) {
    vec3 cell = floor(place);
    vec3 part = fract(place);
    part = part * part * (3.0 - 2.0 * part);
    vec2 step = vec2(0.0, 1.0);
    return mix(
      mix(mix(hashAt(cell), hashAt(cell + step.yxx), part.x), mix(hashAt(cell + step.xyx), hashAt(cell + step.yyx), part.x), part.y),
      mix(mix(hashAt(cell + step.xxy), hashAt(cell + step.yxy), part.x), mix(hashAt(cell + step.xyy), hashAt(cell + step.yyy), part.x), part.y), part.z);
  }
  float smokeAt(vec3 place) {
    return noiseAt(place) * 0.55 + noiseAt(place * 2.1 + 3.7) * 0.28 + noiseAt(place * 4.3 + 9.1) * 0.17;
  }
`;

/* ------------------------------------------------------------------ */
/* Smoke, orb and motes                                                 */
/* ------------------------------------------------------------------ */

const SMOKE_HEIGHT = 8.4;
const SMOKE_WIDTH = 2.5;

// A pillar of smoke: a sheet that turns to the camera round its own height.
// `kind` is "L" (white) or "D" (black).
export function makeSmoke(THREE, uniforms, kind) {
  let darkness = 0;
  if (kind === "D") {
    darkness = 1;
  }
  const geometry = new THREE.PlaneGeometry(1, 1);
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uSeconds: uniforms.uSeconds, uDarkness: { value: darkness }, uShare: { value: 1 }, uSeed: { value: darkness * 7.3 } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 base = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        vec3 upward = normalize((modelMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
        vec3 beside = normalize(cross(upward, cameraPosition - base));
        vec3 place = base + beside * position.x * ${SMOKE_WIDTH.toFixed(2)} + upward * (position.y + 0.5) * ${SMOKE_HEIGHT.toFixed(2)};
        gl_Position = projectionMatrix * viewMatrix * vec4(place, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uSeconds;
      uniform float uDarkness;
      uniform float uShare;
      uniform float uSeed;
      varying vec2 vUv;
      ${NOISE_CODE}
      void main() {
        float height = vUv.y;
        // A spindle: widest a third of the way up, drawn out to a point.
        float wide = (0.55 + 0.45 * smoothstep(0.0, 0.34, height)) * pow(max(1.0 - height, 0.0), 0.62) * 0.40;
        float sway = (smokeAt(vec3(height * 2.3 - uSeconds * 0.5, uSeed, uSeconds * 0.12)) - 0.5) * 0.30 * height;
        float across = (vUv.x - 0.5 + sway) / max(wide, 0.001);
        float torn = smokeAt(vec3((vUv.x + sway) * 6.0, height * 7.0 - uSeconds * 1.1, uSeed + 8.0));
        float strands = smokeAt(vec3((vUv.x + sway) * 15.0 + torn * 1.6, height * 2.6 - uSeconds * 0.85, uSeed + uSeconds * 0.1));
        float fine = smokeAt(vec3((vUv.x + sway) * 26.0, height * 5.0 - uSeconds * 1.3, uSeed + 4.0));
        float edge = abs(across) + (strands - 0.5) * 0.9 + (torn - 0.5) * (0.4 + 1.5 * height);
        float body = 1.0 - smoothstep(0.40, 1.0, edge);
        float rim = smoothstep(0.50, 0.85, edge) * (1.0 - smoothstep(0.85, 1.12, edge));
        float ends = smoothstep(0.0, 0.05, height) * (1.0 - smoothstep(0.72, 1.0, height) * 0.7);
        vec3 white = vec3(0.86, 0.93, 1.0) * (0.10 + 2.6 * pow(strands, 2.6) + 0.8 * fine * fine) * mix(1.55, 0.8, height);
        vec3 black = vec3(0.004, 0.006, 0.012) + vec3(0.55, 0.72, 0.85) * rim * (0.10 + 0.5 * fine * fine);
        float cover = mix(body * smoothstep(0.24, 0.72, strands + (1.0 - abs(across)) * 0.22), max(body * 0.97, rim * 0.5), uDarkness);
        gl_FragColor = vec4(mix(white, black, uDarkness), clamp(cover * ends * uShare, 0.0, 1.0));
      }
    `,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  return mesh;
}

// A soft light that always faces the camera. `size` in metres; the shader's shape can have
// a sharp star of rays.
export function makeSpark(THREE, uniforms, { size, colour, rays }) {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uSeconds: uniforms.uSeconds, uColour: { value: new THREE.Color(...colour) }, uSize: { value: size }, uRays: { value: rays } },
    vertexShader: `
      uniform float uSize;
      varying vec2 vSpot;
      void main() {
        vSpot = position.xy * 2.0;
        vec4 middle = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        gl_Position = projectionMatrix * (middle + vec4(position.xy * uSize, 0.0, 0.0));
      }
    `,
    fragmentShader: `
      uniform float uSeconds;
      uniform vec3 uColour;
      uniform float uRays;
      varying vec2 vSpot;
      ${NOISE_CODE}
      void main() {
        float distance = length(vSpot);
        float angle = atan(vSpot.y, vSpot.x);
        float flicker = noiseAt(vec3(angle * 3.0, uSeconds * 1.7, 2.0));
        float core = exp(-distance * distance * 90.0) * 5.0;
        float halo = exp(-distance * 7.0) * 0.8;
        float ray = pow(abs(cos(angle * 2.0 + uSeconds * 0.1)), 40.0) * exp(-distance * 5.0) * (0.5 + flicker) * uRays;
        float fade = smoothstep(1.0, 0.6, distance);
        gl_FragColor = vec4(uColour * (core + halo * (0.6 + 0.6 * flicker) + ray) * fade, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  return mesh;
}

/* ------------------------------------------------------------------ */
/* The Taken                                                            */
/* ------------------------------------------------------------------ */

// Joins simple shapes into one mesh, each roughened a little so nothing looks turned on a lathe.
function createSculpture(THREE, seed) {
  const positions = [];
  const random = seededRandom(seed);
  const matrix = new THREE.Matrix4();
  const turn = new THREE.Quaternion();
  const euler = new THREE.Euler();
  return {
    // Adds a shape: where it is, how it is turned and how big.
    add(geometry, at, turned = [0, 0, 0], size = [1, 1, 1], rough = 0.03) {
      euler.set(...turned);
      matrix.compose(new THREE.Vector3(...at), turn.setFromEuler(euler), new THREE.Vector3(...size));
      let source = geometry;
      if (geometry.index !== null) {
        source = geometry.toNonIndexed();
      }
      const spots = source.getAttribute("position");
      const point = new THREE.Vector3();
      const moved = new Map();
      for (let index = 0; index < spots.count; index += 1) {
        const key = `${spots.getX(index).toFixed(3)} ${spots.getY(index).toFixed(3)} ${spots.getZ(index).toFixed(3)}`;
        if (!moved.has(key)) {
          point.set(spots.getX(index), spots.getY(index), spots.getZ(index)).applyMatrix4(matrix);
          moved.set(key, [point.x + (random() - 0.5) * rough, point.y + (random() - 0.5) * rough, point.z + (random() - 0.5) * rough]);
        }
        positions.push(...moved.get(key));
      }
      geometry.dispose();
    },
    build() {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
      geometry.computeVertexNormals();
      return geometry;
    },
  };
}

// The shader of the Taken: a hole in the air with cold fire crawling along its edges.
// `shards` breaks it up into splinters of white light, and `heavy` lets it shift its weight.
function makeTakenMaterial(THREE, uniforms, { fire, colour, shards = 0, heavy = 0 }) {
  return new THREE.ShaderMaterial({
    uniforms: { uSeconds: uniforms.uSeconds, uFire: { value: fire }, uColour: { value: new THREE.Color(...colour) }, uFlash: { value: 0 }, uShards: { value: shards }, uHeavy: { value: heavy }, uSeed: { value: 0 } },
    vertexShader: `
      uniform float uSeconds;
      uniform float uFire;
      uniform float uHeavy;
      uniform float uSeed;
      varying vec3 vNormalSeen;
      varying vec3 vSeen;
      varying vec3 vOwn;
      ${NOISE_CODE}
      void main() {
        vOwn = position;
        float wobble = noiseAt(position * 2.6 + vec3(0.0, -uSeconds * 1.6, 0.0)) - 0.5;
        vec3 moved = position + normal * wobble * (0.05 + 0.10 * uFire);
        // The body above the hips turns, sinks and leans as it breathes and takes aim.
        float above = smoothstep(1.0, 2.2, position.y) * uHeavy;
        float aim = (sin(uSeconds * 0.9 + uSeed) + 0.5 * sin(uSeconds * 2.3 + uSeed * 2.0)) * 0.13 * above;
        moved.xz = mat2(cos(aim), -sin(aim), sin(aim), cos(aim)) * moved.xz;
        moved.x += sin(uSeconds * 1.15 + uSeed) * 0.10 * above;
        moved.y += sin(uSeconds * 2.3 + uSeed) * 0.035 * above;
        vec4 seen = modelViewMatrix * vec4(moved, 1.0);
        vSeen = seen.xyz;
        vNormalSeen = normalMatrix * normal;
        gl_Position = projectionMatrix * seen;
      }
    `,
    fragmentShader: `
      uniform float uSeconds;
      uniform float uFire;
      uniform float uFlash;
      uniform float uShards;
      uniform vec3 uColour;
      varying vec3 vNormalSeen;
      varying vec3 vSeen;
      varying vec3 vOwn;
      ${NOISE_CODE}
      void main() {
        float facing = abs(dot(normalize(vNormalSeen), normalize(-vSeen)));
        float crawl = smokeAt(vOwn * 3.1 + vec3(0.0, -uSeconds * 1.1, uSeconds * 0.2));
        float veins = pow(1.0 - abs(crawl - 0.5) * 2.0, 9.0);
        float rim = pow(max(1.0 - facing, 0.0), 2.2);
        float light = pow(rim, 1.6) * (0.3 + 2.0 * crawl) + veins * (0.012 + 0.8 * rim * rim) + uFire * pow(crawl, 1.5) * 1.6 + uFlash * 1.5;
        // Splinters: cells of light with hard edges that come and go.
        if (uShards > 0.0) {
          vec3 facet = normalize(cross(dFdx(vSeen), dFdy(vSeen)));
          float cell = smokeAt(vOwn * vec3(7.0, 12.0, 7.0) + floor(facet * 3.0) + vec3(0.0, -uSeconds * 0.7, 0.0));
          // Most of them lie along the outline and low down, so that the chest stays dark.
          float edge = mix(0.68, 0.50, clamp(rim * 1.5 + 0.45 * smoothstep(1.6, 0.2, vOwn.y), 0.0, 1.0));
          light += smoothstep(edge, edge + 0.05, cell) * (0.35 + 1.7 * crawl * crawl) * uShards;
        }
        gl_FragColor = vec4(vec3(0.004, 0.006, 0.014) + uColour * light, 1.0);
      }
    `,
  });
}

// A Knight Echo: broad, armoured and spiked, with its cleaver held low.
function knightShape(THREE) {
  const shape = createSculpture(THREE, 11);
  const ball = () => { return new THREE.IcosahedronGeometry(1, 2); };
  const spike = (sides) => { return new THREE.ConeGeometry(1, 1, sides, 3); };
  const limb = (top, bottom) => { return new THREE.CylinderGeometry(top, bottom, 1, 9, 4); };
  shape.add(ball(), [0, 1.62, 0], [0.1, 0, 0], [0.46, 0.5, 0.34], 0.06);
  shape.add(ball(), [0, 1.18, 0.02], [0, 0, 0], [0.34, 0.32, 0.27], 0.05);
  shape.add(ball(), [0, 0.98, 0], [0, 0, 0], [0.4, 0.2, 0.32], 0.06);
  // The head sits low between the shoulders under a swept-back crest.
  shape.add(ball(), [0, 2.16, 0.14], [0.25, 0, 0], [0.17, 0.23, 0.22], 0.03);
  shape.add(spike(5), [0, 2.5, -0.04], [-0.5, 0, 0], [0.11, 0.62, 0.2], 0.03);
  for (const side of [-1, 1]) {
    shape.add(spike(5), [side * 0.15, 2.42, -0.03], [-0.55, 0, -side * 0.45], [0.07, 0.5, 0.1], 0.02);
    // Shoulder plates with thorns.
    shape.add(ball(), [side * 0.6, 1.92, 0], [0, 0, -side * 0.35], [0.36, 0.25, 0.34], 0.07);
    shape.add(spike(5), [side * 0.82, 2.2, -0.05], [-0.15, 0, -side * 0.75], [0.09, 0.62, 0.11], 0.02);
    shape.add(spike(5), [side * 0.62, 2.26, -0.12], [-0.3, 0, -side * 0.35], [0.08, 0.52, 0.1], 0.02);
    shape.add(spike(5), [side * 0.97, 1.98, 0], [0, 0, -side * 1.25], [0.08, 0.5, 0.1], 0.02);
    // Arms, held out and bent.
    shape.add(limb(0.17, 0.13), [side * 0.78, 1.56, 0.06], [-0.2, 0, side * 0.3], [1, 0.62, 1], 0.04);
    shape.add(limb(0.17, 0.12), [side * 0.9, 1.1, 0.3], [-0.85, 0, side * 0.08], [1, 0.62, 1], 0.05);
    shape.add(spike(4), [side * 1.0, 1.36, 0.0], [-2.2, 0, side * 0.4], [0.07, 0.36, 0.09], 0.02);
    // Legs and the hanging plates over them.
    shape.add(limb(0.22, 0.15), [side * 0.27, 0.72, 0.05], [-0.18, 0, side * 0.12], [1, 0.62, 1], 0.05);
    shape.add(limb(0.17, 0.13), [side * 0.34, 0.28, 0.02], [0.14, 0, side * 0.04], [1, 0.6, 1], 0.05);
    shape.add(ball(), [side * 0.35, 0.07, 0.12], [0, 0, 0], [0.15, 0.09, 0.27], 0.03);
    shape.add(spike(4), [side * 0.33, 0.62, 0.22], [2.9, 0, side * 0.1], [0.17, 0.72, 0.05], 0.03);
    shape.add(spike(4), [side * 0.4, 0.62, -0.18], [-2.9, 0, side * 0.12], [0.18, 0.86, 0.05], 0.03);
  }
  // The cleaver.
  shape.add(new THREE.BoxGeometry(0.07, 1.5, 0.3, 1, 7, 2), [0.95, 1.05, 0.98], [1.25, 0, 0], [1, 1, 1], 0.05);
  shape.add(spike(4), [0.95, 1.35, 1.8], [1.25, 0, 0], [0.05, 0.42, 0.22], 0.02);
  return shape.build();
}

// A Hobgoblin: thin and crouched with a long rifle and tall horns.
function sniperShape(THREE) {
  const shape = createSculpture(THREE, 23);
  const limb = (top, bottom) => { return new THREE.CylinderGeometry(top, bottom, 1, 7, 3); };
  const block = () => { return new THREE.BoxGeometry(1, 1, 1, 2, 2, 2); };
  shape.add(block(), [0, 1.32, 0], [0.35, 0, 0], [0.42, 0.5, 0.26], 0.04);
  shape.add(block(), [0, 0.98, -0.08], [0.1, 0, 0], [0.24, 0.26, 0.2], 0.03);
  shape.add(block(), [0, 1.74, 0.17], [0.2, 0, 0], [0.15, 0.24, 0.24], 0.02);
  for (const side of [-1, 1]) {
    shape.add(new THREE.ConeGeometry(1, 1, 4, 2), [side * 0.11, 2.06, 0.02], [-0.45, 0, -side * 0.28], [0.045, 0.62, 0.07], 0.01);
    shape.add(block(), [side * 0.33, 1.5, 0], [0, 0, side * 0.2], [0.2, 0.2, 0.26], 0.03);
    shape.add(limb(0.055, 0.045), [side * 0.38, 1.2, 0.14], [-0.75, 0, side * 0.15], [1, 0.52, 1], 0.02);
    shape.add(limb(0.05, 0.06), [side * 0.25, 1.15, 0.5], [-1.7, side * 0.35, 0], [1, 0.44, 1], 0.02);
    shape.add(limb(0.09, 0.055), [side * 0.2, 0.72, 0.1], [-0.75, 0, side * 0.16], [1, 0.52, 1], 0.02);
    shape.add(limb(0.055, 0.045), [side * 0.25, 0.36, 0.08], [0.8, 0, 0], [1, 0.56, 1], 0.02);
    shape.add(block(), [side * 0.25, 0.08, -0.06], [-0.3, 0, 0], [0.09, 0.09, 0.36], 0.01);
  }
  shape.add(block(), [0.05, 1.27, 0.95], [0.02, 0, 0], [0.07, 0.13, 1.5], 0.02);
  shape.add(block(), [0.05, 1.36, 0.5], [0, 0, 0], [0.05, 0.1, 0.4], 0.01);
  return shape.build();
}

// A Centurion Echo: a great wide Cabal in full armour, caught in mid-stride. It leans into
// its gun with its left leg forward, and its pack stands high on its back.
function centurionShape(THREE) {
  const shape = createSculpture(THREE, 37);
  const upright = new THREE.Vector3(0, 1, 0);
  const ball = () => { return new THREE.IcosahedronGeometry(1, 2); };
  const box = () => { return new THREE.BoxGeometry(1, 1, 1, 3, 3, 3); };
  const spike = () => { return new THREE.ConeGeometry(1, 1, 5, 3); };
  // A part of an arm or a leg between two points, with its thickness at either end.
  function limb(from, to, startWidth, endWidth) {
    const start = new THREE.Vector3(...from);
    const along = new THREE.Vector3(...to).sub(start);
    const length = along.length();
    const turned = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(upright, along.clone().normalize()));
    start.addScaledVector(along, 0.5);
    shape.add(new THREE.CylinderGeometry(endWidth, startWidth, length, 9, 4), start.toArray(), [turned.x, turned.y, turned.z], [1, 1, 1], 0.05);
  }
  // The body: hips, belly, a deep chest that leans forward, and the plates over them.
  shape.add(ball(), [0, 1.36, -0.02], [0, 0.2, 0.06], [0.58, 0.34, 0.46], 0.07);
  shape.add(ball(), [0.02, 1.72, 0.08], [0.3, 0.1, 0], [0.6, 0.42, 0.5], 0.06);
  shape.add(ball(), [0.03, 2.2, 0.26], [0.42, -0.12, -0.05], [0.8, 0.6, 0.58], 0.07);
  shape.add(box(), [0.05, 2.08, 0.72], [-0.12, -0.12, -0.05], [0.78, 0.5, 0.2], 0.08);
  shape.add(box(), [0.02, 1.62, 0.52], [-0.3, 0, 0], [0.5, 0.36, 0.14], 0.06);
  shape.add(box(), [0.3, 1.1, 0.36], [-0.25, 0.25, 0.08], [0.34, 0.6, 0.09], 0.05);
  shape.add(box(), [-0.34, 1.1, 0.24], [-0.05, -0.3, -0.12], [0.34, 0.56, 0.09], 0.05);
  // The helmet sits low, sunk between the shoulders behind a high collar.
  shape.add(ball(), [0.04, 2.62, 0.66], [0.3, -0.1, 0], [0.22, 0.25, 0.27], 0.03);
  shape.add(box(), [0.04, 2.55, 0.88], [0.3, -0.1, 0], [0.2, 0.16, 0.14], 0.03);
  shape.add(new THREE.TorusGeometry(0.42, 0.11, 5, 14), [0.02, 2.54, 0.42], [1.95, 0, 0], [1, 0.85, 1], 0.05);
  // The pack: two uneven fuel tanks with their pipes.
  shape.add(box(), [0, 2.44, -0.36], [0.36, -0.1, 0.03], [1.0, 0.84, 0.42], 0.08);
  shape.add(new THREE.CylinderGeometry(0.2, 0.24, 1.15, 9, 4), [0.36, 2.74, -0.52], [0.3, 0, -0.12], [1, 1, 1], 0.05);
  shape.add(new THREE.CylinderGeometry(0.2, 0.24, 0.95, 9, 4), [-0.4, 2.64, -0.56], [0.36, 0, 0.16], [1, 1, 1], 0.05);
  shape.add(spike(), [0.46, 3.42, -0.7], [0.3, 0, -0.18], [0.1, 0.5, 0.1], 0.03);
  shape.add(spike(), [-0.5, 3.2, -0.74], [0.4, 0, 0.22], [0.09, 0.4, 0.09], 0.03);
  // Shoulder plates, in two layers, one lifted by the raised arm.
  shape.add(ball(), [0.92, 2.42, 0.26], [0.2, 0, -0.5], [0.48, 0.32, 0.5], 0.07);
  shape.add(ball(), [1.1, 2.18, 0.3], [0.2, 0, -0.75], [0.36, 0.24, 0.42], 0.06);
  shape.add(spike(), [1.16, 2.72, 0.12], [-0.3, 0, -0.7], [0.12, 0.5, 0.16], 0.03);
  shape.add(ball(), [-0.88, 2.52, 0.2], [0.3, 0, 0.35], [0.48, 0.34, 0.5], 0.07);
  shape.add(ball(), [-1.08, 2.3, 0.28], [0.3, 0, 0.6], [0.34, 0.24, 0.42], 0.06);
  shape.add(spike(), [-1.08, 2.86, 0.06], [-0.35, 0, 0.55], [0.12, 0.5, 0.16], 0.03);
  // The right arm (on the left of the picture) holds the gun at the hip, the other steadies it.
  limb([-1.0, 2.2, 0.26], [-1.16, 1.58, 0.16], 0.25, 0.23);
  limb([-1.16, 1.58, 0.16], [-0.62, 1.46, 0.86], 0.29, 0.2);
  shape.add(ball(), [-0.56, 1.46, 0.92], [0, 0, 0], [0.19, 0.18, 0.21], 0.03);
  limb([1.02, 2.1, 0.32], [1.08, 1.56, 0.72], 0.25, 0.22);
  limb([1.08, 1.56, 0.72], [0.36, 1.52, 1.42], 0.28, 0.19);
  shape.add(ball(), [0.24, 1.5, 1.5], [0, 0, 0], [0.2, 0.18, 0.2], 0.03);
  // The gun: a heavy block with a long barrel and a round magazine.
  shape.add(box(), [-0.36, 1.52, 0.98], [0.03, 0.42, 0.05], [0.3, 0.42, 0.95], 0.05);
  shape.add(new THREE.CylinderGeometry(0.11, 0.13, 1.15, 8, 4), [0.12, 1.56, 1.86], [1.6, 0, -0.42], [1, 1, 1], 0.03);
  shape.add(new THREE.CylinderGeometry(0.22, 0.22, 0.32, 10, 2), [-0.24, 1.22, 1.04], [0, 0, 1.4], [1, 1, 1], 0.03);
  // The leg in front, bent under its weight.
  limb([0.36, 1.3, 0.06], [0.58, 0.8, 0.56], 0.35, 0.27);
  shape.add(ball(), [0.6, 0.8, 0.64], [0, 0, 0], [0.25, 0.27, 0.22], 0.05);
  limb([0.58, 0.8, 0.54], [0.58, 0.16, 0.38], 0.27, 0.3);
  shape.add(ball(), [0.6, 0.11, 0.56], [0, 0.15, 0], [0.3, 0.15, 0.46], 0.04);
  // The leg behind, pushing off.
  limb([-0.36, 1.3, -0.08], [-0.6, 0.74, -0.18], 0.35, 0.27);
  shape.add(ball(), [-0.62, 0.78, -0.08], [0, 0, 0], [0.25, 0.26, 0.22], 0.05);
  limb([-0.6, 0.76, -0.18], [-0.76, 0.24, -0.74], 0.27, 0.28);
  shape.add(ball(), [-0.78, 0.13, -0.64], [0.28, -0.4, 0], [0.29, 0.14, 0.44], 0.04);
  return shape.build();
}

// Makes the shapes everybody in the room shares. make(kind) returns { mesh, material }; the
// kinds are "knight", "sniper", "centurion" and "guardian".
export function createTaken(THREE, uniforms) {
  const shapes = { knight: knightShape(THREE), sniper: sniperShape(THREE), centurion: centurionShape(THREE), guardian: guardianShape(THREE) };
  const materials = [];
  return {
    make(kind) {
      let look = { fire: 0.05, colour: [0.72, 0.95, 1.15] };
      if (kind === "centurion") {
        look = { fire: 0, colour: [0.72, 1.0, 1.6], shards: 0.8, heavy: 1 };
      }
      if (kind === "guardian") {
        look = { fire: 0, colour: [0.9, 0.8, 0.7] };
      }
      const material = makeTakenMaterial(THREE, uniforms, look);
      materials.push(material);
      const mesh = new THREE.Mesh(shapes[kind], material);
      if (kind === "knight") {
        mesh.scale.setScalar(1.25);
      }
      return { mesh, material };
    },
    dispose() {
      for (const item of [...Object.values(shapes), ...materials]) {
        item.dispose();
      }
    },
  };
}

// Fire that bursts out of a Centurion Echo: a sheet behind the body that faces the camera,
// white in the middle and blue where it tears off.
export function makeFire(THREE, uniforms, { wide, tall }) {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { uSeconds: uniforms.uSeconds, uShare: { value: 1 }, uSeed: { value: 0 } },
    vertexShader: `
      varying vec2 vSpot;
      void main() {
        vSpot = vec2(position.x * 2.0, position.y + 0.5);
        vec3 base = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        vec3 upward = normalize((modelMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
        vec3 beside = normalize(cross(upward, cameraPosition - base));
        vec3 behind = normalize(cross(beside, upward));
        vec3 place = base - behind * 0.6 + beside * position.x * ${wide.toFixed(2)} + upward * (position.y + 0.46) * ${tall.toFixed(2)};
        gl_Position = projectionMatrix * viewMatrix * vec4(place, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uSeconds;
      uniform float uShare;
      uniform float uSeed;
      varying vec2 vSpot;
      ${NOISE_CODE}
      void main() {
        float height = vSpot.y;
        vec2 place = vec2(vSpot.x * 2.2, height * 2.0);
        vec2 bend = vec2(smokeAt(vec3(place, uSeconds * 0.5 + uSeed)), smokeAt(vec3(place + 7.0, uSeconds * 0.5 + uSeed))) - 0.5;
        // Slow, big clouds that burst out to the sides, with quick tongues along their edges.
        float cloud = smokeAt(vec3(place.x * 1.1 + bend.x * 1.6 - sign(vSpot.x) * uSeconds * 0.35, height * 2.2 - uSeconds * 0.8 + bend.y, uSeed + uSeconds * 0.2));
        float lick = smokeAt(vec3(place.x * 2.6 + bend.x * 2.4, height * 4.2 - uSeconds * 1.9 + bend.y * 2.0, uSeed + 3.0));
        float fine = smokeAt(vec3(place.x * 7.0 + bend.x * 5.0, height * 11.0 - uSeconds * 3.2, uSeed + 5.0));
        // Wide and low, highest in the middle, and torn all the way round.
        float reach = length(vec2(vSpot.x * 1.02, max(height - 0.24, (0.24 - height) * 1.8) * 1.30));
        float ragged = reach + (0.5 - cloud) * 1.15 + (0.5 - lick) * 0.62 + (0.5 - fine) * 0.3;
        float fire = 1.0 - smoothstep(0.34, 0.66, ragged);
        float haze = 1.0 - smoothstep(0.30, 1.05, ragged);
        float edges = smoothstep(1.0, 0.72, abs(vSpot.x)) * smoothstep(0.02, 0.05 + 0.22 * lick, height) * smoothstep(1.0, 0.8, height);
        float light = (fire * (0.12 + 2.6 * lick * lick * (0.5 + cloud) + 0.6 * fine) + haze * haze * 0.26) * edges * uShare;
        // Loose sparks that fly up and out.
        vec2 sparkPlace = vec2(vSpot.x * 24.0 + bend.x * 9.0, height * 18.0 - uSeconds * 2.6);
        float spark = step(0.965, hashAt(vec3(floor(sparkPlace), uSeed))) * smoothstep(0.32, 0.05, length(fract(sparkPlace) - 0.5));
        light += spark * 1.6 * edges * smoothstep(1.0, 0.5, reach) * uShare;
        vec3 colour = mix(vec3(0.05, 0.26, 1.35), vec3(0.95, 1.2, 1.5), smoothstep(0.25, 0.95, light));
        gl_FragColor = vec4(colour * light * 1.25, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  return mesh;
}

// The light that fire throws on the floor round it.
export function makeFloorLight(THREE, uniforms) {
  const geometry = new THREE.CircleGeometry(1, 40);
  geometry.rotateX(-Math.PI / 2);
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uSeconds: uniforms.uSeconds, uShare: { value: 0 } },
    vertexShader: `
      varying vec2 vSpot;
      void main() {
        vSpot = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uSeconds;
      uniform float uShare;
      varying vec2 vSpot;
      ${NOISE_CODE}
      void main() {
        float radius = length(vSpot);
        float flicker = 0.75 + 0.5 * noiseAt(vec3(vSpot * 2.0, uSeconds * 3.0));
        float light = pow(max(1.0 - radius, 0.0), 2.2) * flicker * uShare;
        gl_FragColor = vec4(vec3(0.45, 0.85, 1.5) * light * 1.5, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = 2;
  return mesh;
}

// Motes: small three-cornered frames with a thin beam standing over them. Light ones are
// white; Dark ones are black glass with pale edges and a dark beam.
export function createMotes(THREE, uniforms) {
  const frame = new THREE.TorusGeometry(0.42, 0.11, 4, 3);
  const beam = new THREE.PlaneGeometry(1, 1);
  const looks = new Map();
  for (const kind of ["L", "D"]) {
    const isDark = kind === "D";
    let frameColour = [1.9, 2.0, 2.1];
    let beamColour = [0.8, 0.95, 1.05];
    if (isDark) {
      frameColour = [0.01, 0.01, 0.02];
      beamColour = [0.0, 0.0, 0.01];
    }
    let blending = THREE.AdditiveBlending;
    let darkness = 0;
    if (isDark) {
      blending = THREE.NormalBlending;
      darkness = 1;
    }
    looks.set(kind, {
      frame: new THREE.ShaderMaterial({
        uniforms: { uColour: { value: new THREE.Color(...frameColour) }, uDarkness: { value: darkness } },
        vertexShader: `
          varying vec3 vNormalSeen;
          varying vec3 vSeen;
          void main() {
            vec4 seen = modelViewMatrix * vec4(position, 1.0);
            vSeen = seen.xyz;
            vNormalSeen = normalMatrix * normal;
            gl_Position = projectionMatrix * seen;
          }
        `,
        fragmentShader: `
          uniform vec3 uColour;
          uniform float uDarkness;
          varying vec3 vNormalSeen;
          varying vec3 vSeen;
          void main() {
            vec3 facet = normalize(cross(dFdx(vSeen), dFdy(vSeen)));
            float rim = pow(max(1.0 - abs(dot(facet, normalize(-vSeen))), 0.0), 3.0);
            gl_FragColor = vec4(uColour * (0.55 + 0.45 * facet.y) + vec3(0.6, 0.7, 0.85) * rim * uDarkness, 1.0);
          }
        `,
      }),
      beam: new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending,
        uniforms: { uColour: { value: new THREE.Color(...beamColour) }, uDarkness: { value: darkness }, uSeconds: uniforms.uSeconds },
        vertexShader: `
          varying vec2 vSpot;
          void main() {
            vSpot = vec2(position.x * 2.0, position.y + 0.5);
            vec3 base = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
            vec3 upward = normalize((modelMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
            vec3 beside = normalize(cross(upward, cameraPosition - base));
            vec3 place = base + beside * position.x * 0.62 + upward * (position.y + 0.5) * 5.5;
            gl_Position = projectionMatrix * viewMatrix * vec4(place, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 uColour;
          uniform float uDarkness;
          varying vec2 vSpot;
          void main() {
            float across = abs(vSpot.x);
            float light = exp(-across * across * 14.0) + 0.35 * exp(-across * across * 3.0);
            light *= smoothstep(1.0, 0.8, across) * pow(max(1.0 - vSpot.y, 0.0), 1.4);
            gl_FragColor = vec4(uColour * mix(light, 1.0, uDarkness), light * mix(1.0, 0.85, uDarkness));
          }
        `,
      }),
    });
  }
  return {
    // One mote as a group, standing on its spot.
    make(kind) {
      const group = new THREE.Group();
      const body = new THREE.Mesh(frame, looks.get(kind).frame);
      body.position.y = 0.55;
      body.rotation.z = Math.PI / 6 + Math.PI;
      const light = new THREE.Mesh(beam, looks.get(kind).beam);
      light.frustumCulled = false;
      light.renderOrder = 5;
      group.add(body, light);
      return group;
    },
    dispose() {
      frame.dispose();
      beam.dispose();
      for (const look of looks.values()) {
        look.frame.dispose();
        look.beam.dispose();
      }
    },
  };
}

// The plate a pillar of smoke rises from: a low stepped disc.
export function makePlate(THREE, uniforms) {
  const material = new THREE.ShaderMaterial({
    uniforms: { uGlow: { value: 0 }, uSeconds: uniforms.uSeconds },
    vertexShader: `
      varying vec3 vOwn;
      varying vec3 vSide;
      void main() {
        vOwn = position;
        vSide = normal;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uGlow;
      varying vec3 vOwn;
      varying vec3 vSide;
      void main() {
        float radius = length(vOwn.xz) / 1.7;
        float line = smoothstep(0.03, 0.0, abs(radius - 0.86)) + smoothstep(0.025, 0.0, abs(radius - 0.62)) * 0.6;
        vec3 colour = vec3(0.022, 0.018, 0.028) * (0.7 + vSide.y);
        colour += line * mix(vec3(0.34, 0.13, 0.05), vec3(1.3, 1.6, 1.8), uGlow) * vSide.y;
        gl_FragColor = vec4(colour, 1.0);
      }
    `,
  });
  return new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.85, 0.22, 48, 1), material);
}

// The rings of a blast that is about to land: they close in on its middle.
export function makeBlastRing(THREE) {
  const geometry = new THREE.CircleGeometry(1, 48);
  geometry.rotateX(-Math.PI / 2);
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uShare: { value: 0 } },
    vertexShader: `
      varying vec2 vSpot;
      void main() {
        vSpot = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uShare;
      varying vec2 vSpot;
      void main() {
        float radius = length(vSpot);
        float soft = fwidth(radius) * 1.5;
        float rim = smoothstep(0.93 - soft, 0.93, radius) * smoothstep(1.0, 1.0 - soft, radius);
        float closing = smoothstep(0.05 + soft, 0.05, abs(radius - (1.0 - uShare)));
        float fill = smoothstep(1.0, 0.98, radius) * (0.16 + 0.3 * uShare);
        float light = max(max(rim, closing), fill);
        gl_FragColor = vec4(vec3(2.6, 0.75, 0.22) * (0.5 + light), light);
      }
    `,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = 7;
  return mesh;
}

// A Guardian in a hooded cloak, seen from behind.
function guardianShape(THREE) {
  const shape = createSculpture(THREE, 51);
  const ball = () => { return new THREE.IcosahedronGeometry(1, 2); };
  const limb = (top, bottom) => { return new THREE.CylinderGeometry(top, bottom, 1, 9, 3); };
  shape.add(new THREE.CylinderGeometry(0.24, 0.52, 1.25, 14, 6, true), [0, 1.0, -0.08], [0.06, 0, 0], [1, 1, 0.72], 0.05);
  shape.add(ball(), [0, 1.42, 0], [0, 0, 0], [0.3, 0.32, 0.21], 0.02);
  shape.add(ball(), [0, 1.82, 0.02], [0.2, 0, 0], [0.165, 0.2, 0.18], 0.015);
  for (const side of [-1, 1]) {
    shape.add(ball(), [side * 0.33, 1.52, 0], [0, 0, -side * 0.3], [0.17, 0.13, 0.17], 0.02);
    shape.add(limb(0.075, 0.065), [side * 0.39, 1.24, 0.1], [-0.5, 0, side * 0.12], [1, 0.46, 1], 0.02);
    shape.add(limb(0.07, 0.055), [side * 0.26, 1.1, 0.36], [-1.4, -side * 0.5, 0], [1, 0.42, 1], 0.02);
    shape.add(limb(0.1, 0.075), [side * 0.15, 0.42, 0.02], [0, 0, side * 0.05], [1, 0.8, 1], 0.02);
    shape.add(ball(), [side * 0.17, 0.06, 0.07], [0, 0, 0], [0.08, 0.06, 0.16], 0.01);
  }
  shape.add(new THREE.BoxGeometry(0.07, 0.13, 0.95, 1, 1, 3), [0.12, 1.14, 0.62], [0, 0.08, 0], [1, 1, 1], 0.015);
  return shape.build();
}

// The smoke that drifts off you along the bottom of the picture, white on one side and
// black on the other. It hangs on the camera.
export function makeOwnSmoke(THREE, uniforms) {
  const geometry = new THREE.PlaneGeometry(2, 2);
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    uniforms: { uSeconds: uniforms.uSeconds, uAspect: { value: 1.78 }, uStrength: { value: 1 } },
    vertexShader: `
      varying vec2 vSpot;
      void main() {
        vSpot = position.xy;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uSeconds;
      uniform float uAspect;
      uniform float uStrength;
      varying vec2 vSpot;
      ${NOISE_CODE}
      void main() {
        vec2 spot = vec2(vSpot.x * uAspect, vSpot.y);
        float side = abs(vSpot.x);
        float low = 1.0 - smoothstep(-1.0, -0.86 + 0.62 * side * side, vSpot.y);
        if (low <= 0.0) {
          discard;
        }
        vec2 bend = vec2(smokeAt(vec3(spot * 1.6, uSeconds * 0.16)), smokeAt(vec3(spot * 1.6 + 5.0, uSeconds * 0.16))) - 0.5;
        float pale = smokeAt(vec3(spot * vec2(1.5, 2.6) + bend * 2.6 - vec2(0.0, uSeconds * 0.22), uSeconds * 0.09));
        float dark = smokeAt(vec3(spot * vec2(2.2, 2.0) + bend * 2.2 + 11.0 - vec2(0.0, uSeconds * 0.3), uSeconds * 0.12));
        float wisp = smoothstep(0.42, 0.68, smokeAt(vec3(spot * vec2(3.0, 5.0) + bend * 4.0 - vec2(0.0, uSeconds * 0.3), 4.0)));
        float thread = pow(1.0 - abs(pale - 0.5) * 2.0, 3.5) * (0.12 + 0.88 * wisp) * low * 0.62;
        float shade = smoothstep(0.50, 0.66, dark) * low * smoothstep(-0.1, 0.5, vSpot.x + bend.x) * 0.92;
        vec3 colour = vec3(0.62, 0.80, 0.86) * thread;
        gl_FragColor = vec4(colour / max(max(thread, shade), 0.001), max(thread * 0.55, shade) * uStrength);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.003, 0.005, 0.010), shade * (1.0 - thread));
      }
    `,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 20;
  return mesh;
}

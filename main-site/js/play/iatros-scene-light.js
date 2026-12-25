// Everything in Iatros's cave that is only light: the veils that fall through the hole in the
// roof, the coloured veil of the ring with its gold sparks, the lit plate's figure, the white
// lines, tiny lamps and the dust. All of it is added to what is behind it.

import { AIR_CODE, HOLE, POOL } from "./iatros-scene-shade.js";

// How the ring's light looks in each colour: its strips, its veil, the veil's height above, and how
// much the veil hides of what is behind it (red is dark smoke, white is mostly light).
export const RING_LOOKS = {
  red: { strip: [3, 0.24, 0.38], veil: [0.15, 0.005, 0.02], lamp: [1.3, 0.16, 0.26], above: 0.2, cover: 1 },
  blue: { strip: [0.5, 1.9, 2.1], veil: [0.03, 0.27, 0.33], lamp: [0.2, 1, 1.15], above: 0.9, cover: 0.4 },
  white: { strip: [2.1, 2.2, 2.6], veil: [0.24, 0.24, 0.37], lamp: [1, 1.05, 1.3], above: 1.3, cover: 0.3 },
};
// What Three.js calls OneMinusSrcAlphaFactor, which the site's small build leaves out.
const REST_FACTOR = 205;

const FADE_CODE = `
  // How much of a light gets through the haze.
  float through(vec3 place) {
    float fog;
    airAt(place, cameraPosition, fog);
    return 1.0 - fog * 0.82;
  }
`;

// Light that is plainly one colour: strips, lines and lamps.
const PLAIN_VERTEX = `
  varying vec3 vPlace;
  void main() {
    vec4 place = vec4(position, 1.0);
    #ifdef USE_INSTANCING
      place = instanceMatrix * place;
    #endif
    place = modelMatrix * place;
    vPlace = place.xyz;
    gl_Position = projectionMatrix * viewMatrix * place;
  }
`;
const PLAIN_FRAGMENT = `
  uniform vec3 uColour;
  varying vec3 vPlace;
  ${AIR_CODE}
  ${FADE_CODE}
  void main() {
    gl_FragColor = vec4(uColour * through(vPlace), 1.0);
  }
`;

// The veil in the ring and what runs down from it: coloured smoke that falls and thins out.
const VEIL_VERTEX = `
  varying vec2 vUv;
  varying vec3 vPlace;
  varying float vSide;
  void main() {
    vUv = uv;
    vec4 place = modelMatrix * vec4(position, 1.0);
    vPlace = place.xyz;
    vec3 facing = normalize(mat3(modelMatrix) * normal);
    vSide = abs(dot(facing, normalize(cameraPosition - place.xyz)));
    gl_Position = projectionMatrix * viewMatrix * place;
  }
`;
const VEIL_FRAGMENT = `
  uniform vec3 uColour;
  uniform float uStrength;
  uniform float uKind;
  uniform float uAbove;
  uniform float uCover;
  varying vec2 vUv;
  varying vec3 vPlace;
  varying float vSide;
  ${AIR_CODE}
  ${FADE_CODE}
  void main() {
    float fall = uSeconds * 0.05;
    float smokeB = texture2D(uSmoke, vec2(vUv.x * 0.5 + 0.4, vUv.y * 0.34 + fall * 0.55)).r;
    // The smoke curls, so its smaller wisps are pushed about by the bigger ones.
    vec2 curl = vec2(smokeB - 0.5, smokeB * 0.4) * 0.5;
    float smokeC = texture2D(uSmoke, vec2(vUv.x * 0.45 + 0.1, vUv.y * 0.42 + fall * 0.8) + curl).g;
    float smokeA = texture2D(uSmoke, vec2(vUv.x * 0.8, vUv.y * 0.5 + fall) + curl * 0.6).b;
    float cloud = 0.42 + smoothstep(0.28, 0.72, smokeC) * 0.5 + smokeB * 0.5 + (smokeA - 0.5) * 0.4;
    float ragged = (smokeB - 0.5) * 1.3 + (smokeC - 0.5) * 1.2;
    float shape;
    if (uKind < 0.5) {
      // The film in the ring: thick smoke, thickest in the middle and towards its foot.
      vec2 spot = vUv * 2.0 - 1.0;
      float far = length(spot);
      shape = smoothstep(1.0, 0.97, far) * (0.46 + 0.24 * smoothstep(0.95, 0.1, far) + 0.24 * smoothstep(0.6, -1.0, spot.y));
    } else if (uKind > 2.5) {
      // The haze round the ring, that hangs lower than the ring itself and frays at its edge.
      vec2 spot = vUv * 2.0 - 1.0;
      shape = smoothstep(0.95, 0.4, length(spot) + ragged * 0.5) * (0.06 + 0.3 * smoothstep(0.5, -0.8, spot.y));
    } else if (uKind < 1.5) {
      // What pours out of it: v runs from inside the ring (1) down into the machine (0).
      float edge = smoothstep(0.05, 0.75, vSide + ragged * 0.4);
      shape = edge * (0.42 + 0.4 * smoothstep(0.75, 0.1, vUv.y)) * smoothstep(0.0, 0.42, vUv.y + ragged * 0.22) * smoothstep(1.0, 0.72, vUv.y);
    } else {
      // What rises over it, tall and thin.
      float edge = smoothstep(0.02, 0.7, vSide);
      shape = edge * pow(max(1.0 - vUv.y, 0.0), 1.6) * 0.5 * smoothstep(0.0, 0.1, vUv.y) * uAbove;
    }
    float thick = clamp(cloud * shape * uStrength, 0.0, 1.0) * through(vPlace);
    gl_FragColor = vec4(uColour * thick, thick * uCover);
  }
`;

// One thin veil of the light through the roof. They turn round their own long middle to face the eye.
const SHAFT_VERTEX = `
  attribute vec3 aFrom;
  attribute vec3 aTo;
  attribute vec4 aLook;
  varying vec2 vUv;
  varying vec4 vLook;
  varying vec3 vPlace;
  void main() {
    vUv = uv;
    vLook = aLook;
    vec3 middle = mix(aFrom, aTo, uv.y);
    vec3 side = normalize(cross(aTo - aFrom, cameraPosition - middle));
    vPlace = middle + side * (uv.x - 0.5) * aLook.x * (0.4 + uv.y * 0.9);
    gl_Position = projectionMatrix * viewMatrix * vec4(vPlace, 1.0);
  }
`;
const SHAFT_FRAGMENT = `
  varying vec2 vUv;
  varying vec4 vLook;
  varying vec3 vPlace;
  ${AIR_CODE}
  void main() {
    // At the very edge a graphics card may land a little outside the veil, and pow()
    // of less than 0 is undefined: black dashes all along the light.
    float across = clamp(1.0 - abs(vUv.x * 2.0 - 1.0), 0.0, 1.0);
    float smoke = texture2D(uSmoke, vec2(vUv.x * 0.18 + vLook.z, vUv.y * 0.12 - uSeconds * 0.003 + vLook.z * 3.0)).b;
    float fine = texture2D(uSmoke, vec2(vUv.x * 0.6 + vLook.z * 5.0, vUv.y * 0.05 + uSeconds * 0.004)).b;
    float strength = pow(across, 1.4) * smoothstep(0.25, 0.75, smoke) * (0.4 + fine * 1.1);
    strength *= smoothstep(0.0, 0.05, vUv.y) * pow(max(1.0 - vUv.y, 0.0), 0.75);
    strength *= 0.86 + 0.14 * sin(uSeconds * vLook.w + vLook.z * 40.0);
    float near = smoothstep(4.0, 16.0, length(cameraPosition - vPlace));
    gl_FragColor = vec4(vec3(0.3, 0.62, 0.9) * strength * vLook.y * near * (1.0 + uPulse * 0.16), 1.0);
  }
`;

// Specks that drift by themselves: gold sparks, grains of sand, dust and grey flakes. Each has a
// start, a way it goes in its life, and its look: size, speed, seed and kind.
const SPECK_VERTEX = `
  attribute vec3 aWay;
  attribute vec4 aLook;
  attribute vec3 aColour;
  uniform float uSeconds;
  uniform float uScale;
  uniform float uShare;
  varying vec3 vColour;
  varying vec3 vPlace;
  void main() {
    float life = fract(uSeconds * aLook.y + aLook.z);
    vec3 place = position + aWay * life;
    float sway = aLook.w;
    place += vec3(sin(uSeconds * 0.7 + aLook.z * 60.0), sin(uSeconds * 0.5 + aLook.z * 90.0), cos(uSeconds * 0.6 + aLook.z * 75.0)) * sway;
    place = (modelMatrix * vec4(place, 1.0)).xyz;
    vPlace = place;
    vec4 seen = viewMatrix * vec4(place, 1.0);
    float shown = smoothstep(0.0, 0.12, life) * smoothstep(1.0, 0.75, life) * step(fract(aLook.z * 7.7), uShare);
    vColour = aColour * shown * (0.65 + 0.35 * sin(uSeconds * 5.0 + aLook.z * 200.0));
    gl_Position = projectionMatrix * seen;
    gl_PointSize = clamp(aLook.x * uScale / -seen.z, 0.0, 26.0) * step(0.001, shown);
  }
`;
const SPECK_FRAGMENT = `
  varying vec3 vColour;
  varying vec3 vPlace;
  ${AIR_CODE}
  ${FADE_CODE}
  void main() {
    float far = length(gl_PointCoord * 2.0 - 1.0);
    float shape = smoothstep(1.0, 0.1, far);
    gl_FragColor = vec4(vColour * shape * shape * through(vPlace), 1.0);
  }
`;

// The long bands of light from Iatros's back. Each turns to the eye, sways more towards its end, and
// goes from yellow-green to pale turquoise. aLook is { how far along, which edge, width, seed }; a
// seed below zero makes a wide soft glow, for the roots.
const RIBBON_VERTEX = `
  attribute vec3 aWay;
  attribute vec4 aLook;
  uniform float uSeconds;
  varying vec4 vLook;
  varying vec3 vPlace;
  void main() {
    vLook = aLook;
    float along = aLook.x;
    float seed = abs(aLook.w) * 40.0;
    vec3 place = position;
    place += vec3(sin(uSeconds * 0.8 + seed + along * 3.0), sin(uSeconds * 0.63 + seed * 1.7 + along * 2.6), sin(uSeconds * 0.5 + seed * 2.3)) * along * along * vec3(0.2, 0.3, 0.2);
    place = (modelMatrix * vec4(place, 1.0)).xyz;
    vec3 side = normalize(cross(mat3(modelMatrix) * aWay, cameraPosition - place));
    vPlace = place + side * aLook.y * aLook.z * 0.5;
    gl_Position = projectionMatrix * viewMatrix * vec4(vPlace, 1.0);
  }
`;
const RIBBON_FRAGMENT = `
  uniform float uFlare;
  varying vec4 vLook;
  varying vec3 vPlace;
  ${AIR_CODE}
  ${FADE_CODE}
  void main() {
    float along = vLook.x;
    float across = abs(vLook.y);
    float seen = through(vPlace);
    if (vLook.w < 0.0) {
      float soft = pow(max(1.0 - across, 0.0), 2.0) * smoothstep(0.0, 0.2, along) * smoothstep(1.0, 0.3, along);
      gl_FragColor = vec4(vec3(0.62, 0.72, 0.2) * soft * uFlare * seen, 0.0);
      return;
    }
    vec3 colour = mix(vec3(1.05, 1.2, 0.42), vec3(0.42, 0.84, 0.62), smoothstep(0.08, 0.34, along));
    colour = mix(colour, vec3(0.2, 0.62, 0.66), smoothstep(0.3, 0.6, along));
    // The band is a little brighter along its edges, and ends in a white spark.
    colour *= 0.8 + 0.35 * smoothstep(0.35, 0.85, across);
    colour = mix(colour, vec3(1.2, 1.4, 1.4), smoothstep(0.972, 0.985, along));
    float shape = smoothstep(1.0, 0.8, across) * smoothstep(0.0, 0.05, along) * seen;
    gl_FragColor = vec4(colour * shape * (0.35 + uFlare * 0.65), shape * 0.88);
  }
`;

// The soft dark patch under somebody who stands on the ground. It only takes light away.
const GROUND_SHADOW_FRAGMENT = `
  uniform float uStrength;
  varying vec2 vUv;
  varying vec3 vPlace;
  ${AIR_CODE}
  ${FADE_CODE}
  void main() {
    float shape = smoothstep(1.0, 0.3, length(vUv * 2.0 - 1.0));
    gl_FragColor = vec4(vec3(0.0), shape * uStrength * through(vPlace));
  }
`;
const GROUND_SHADOW_VERTEX = `
  varying vec2 vUv;
  varying vec3 vPlace;
  void main() {
    vUv = uv;
    vec4 place = vec4(position, 1.0);
    #ifdef USE_INSTANCING
      place = instanceMatrix * place;
    #endif
    place = modelMatrix * place;
    vPlace = place.xyz;
    gl_Position = projectionMatrix * viewMatrix * place;
  }
`;

// Makes the materials of light. Returns { plain(colour), veil(kind), ribbons(flare),
// groundShadow(strength), shafts, specks, dispose() }.
export function createLights(THREE, uniforms) {
  const made = [];
  // `isCovering` is for light that also hides what is behind it, by its alpha.
  function make(vertexShader, fragmentShader, own, isCovering = false) {
    let rest = THREE.OneFactor;
    if (isCovering) {
      rest = REST_FACTOR;
    }
    const material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: { ...uniforms, ...own },
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: rest,
    });
    made.push(material);
    return material;
  }
  return {
    plain(colour) {
      return make(PLAIN_VERTEX, PLAIN_FRAGMENT, { uColour: { value: new THREE.Vector3(...colour) } });
    },
    // `kind` is 0 for the film in the ring, 1 for what falls, 2 for what rises and 3 for the haze round it. They all
    // take the same `shared` values, so that they change together.
    veil(kind, shared) {
      return make(VEIL_VERTEX, VEIL_FRAGMENT, { ...shared, uKind: { value: kind } }, true);
    },
    // `flare` is a shared value: how brightly they burn.
    ribbons(flare) {
      return make(RIBBON_VERTEX, RIBBON_FRAGMENT, { uFlare: flare }, true);
    },
    groundShadow(strength) {
      return make(GROUND_SHADOW_VERTEX, GROUND_SHADOW_FRAGMENT, { uStrength: { value: strength } }, true);
    },
    shafts() {
      return make(SHAFT_VERTEX, SHAFT_FRAGMENT, {});
    },
    specks(scale) {
      return make(SPECK_VERTEX, SPECK_FRAGMENT, { uScale: scale, uShare: { value: 1 } });
    },
    dispose() {
      for (const material of made) {
        material.dispose();
      }
    },
  };
}

// The veils that fall from the hole to the middle area.
export function shaftGeometry(THREE, random, count) {
  const heap = { position: [], uv: [], from: [], to: [], look: [] };
  for (let index = 0; index < count; index += 1) {
    const angle = random() * Math.PI * 2;
    const far = Math.sqrt(random());
    const from = [HOLE[0] + Math.cos(angle) * far * 5.4, HOLE[1] + 1, HOLE[2] + Math.sin(angle) * far * 5.4];
    const to = [POOL[0] + Math.cos(angle) * far * 11 + (random() - 0.5) * 3, POOL[1], POOL[2] + 1 + Math.sin(angle) * far * 11 + (random() - 0.5) * 3];
    const look = [1 + random() * 3.2, 0.1 + random() * random() * 0.42, random(), 0.2 + random() * 0.5];
    for (const [x, y] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
      heap.position.push(0, 0, 0);
      heap.uv.push(x, y);
      heap.from.push(...from);
      heap.to.push(...to);
      heap.look.push(...look);
    }
  }
  const geometry = new THREE.BufferGeometry();
  for (const [name, list, size] of [["position", heap.position, 3], ["uv", heap.uv, 2], ["aFrom", heap.from, 3], ["aTo", heap.to, 3], ["aLook", heap.look, 4]]) {
    geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(list), size));
  }
  return geometry;
}

// Specks from a list of { at, way, size, speed, sway, colour }.
export function speckGeometry(THREE, random, specks) {
  const position = [];
  const ways = [];
  const looks = [];
  const colours = [];
  for (const { at, way, size, speed, sway = 0, colour } of specks) {
    position.push(...at);
    ways.push(...way);
    looks.push(size, speed, random(), sway);
    colours.push(...colour);
  }
  const geometry = new THREE.BufferGeometry();
  for (const [name, list, size] of [["position", position, 3], ["aWay", ways, 3], ["aLook", looks, 4], ["aColour", colours, 3]]) {
    geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(list), size));
  }
  return geometry;
}

// The falling veil's shape: a tube as wide as the ring at its top (v 1) and round at its foot (v 0).
// `depth` is how flat its top is, and `waist` how much it draws in on the way down.
export function fallGeometry(THREE, { radius, height, footRadius, depth, waist = 0 }) {
  const columns = 40;
  const rows = 14;
  const position = [];
  const uvs = [];
  function placeAt(u, v) {
    const angle = u * Math.PI * 2;
    const share = v * v;
    const wide = (footRadius + (radius - footRadius) * share) * (1 - Math.sin(v * Math.PI) * waist);
    const deep = footRadius + (depth - footRadius) * Math.sqrt(v);
    return [Math.cos(angle) * wide, height * v, Math.sin(angle) * deep];
  }
  for (let column = 0; column < columns; column += 1) {
    for (let row = 0; row < rows; row += 1) {
      for (const [x, y] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
        const u = (column + x) / columns;
        const v = (row + y) / rows;
        position.push(...placeAt(u, v));
        uvs.push(u * 3, v);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
  geometry.computeVertexNormals();
  return geometry;
}

// Thin lines that keep their width, from a list of [from, to, wide]: two crossed strips each.
export function lineGeometry(THREE, lines) {
  const position = [];
  for (const [from, to, wide] of lines) {
    const start = new THREE.Vector3(...from);
    const end = new THREE.Vector3(...to);
    const way = end.clone().sub(start).normalize();
    let helper = new THREE.Vector3(0, 1, 0);
    if (Math.abs(way.y) > 0.8) {
      helper = new THREE.Vector3(1, 0, 0);
    }
    const first = new THREE.Vector3().crossVectors(way, helper).normalize().multiplyScalar(wide / 2);
    const second = new THREE.Vector3().crossVectors(way, first).normalize().multiplyScalar(wide / 2);
    for (const side of [first, second]) {
      const corners = [start.clone().sub(side), start.clone().add(side), end.clone().add(side), end.clone().sub(side)];
      for (const index of [0, 1, 2, 0, 2, 3]) {
        position.push(...corners[index].toArray());
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(position), 3));
  return geometry;
}

// The bands of light, from a list of { points, wide, seed }: `points` is the way of its middle line.
export function ribbonGeometry(THREE, ribbons, steps) {
  const position = [];
  const ways = [];
  const looks = [];
  for (const { points, wide, seed } of ribbons) {
    const curve = new THREE.CatmullRomCurve3(points.map((spot) => { return new THREE.Vector3(...spot); }));
    const spots = Array.from({ length: steps + 1 }, (unused, index) => { return curve.getPoint(index / steps).toArray(); });
    const tangents = spots.map((unused, index) => { return curve.getTangent(index / steps).toArray(); });
    for (let step = 0; step < steps; step += 1) {
      for (const [ahead, edge] of [[0, -1], [0, 1], [1, 1], [0, -1], [1, 1], [1, -1]]) {
        const along = (step + ahead) / steps;
        position.push(...spots[step + ahead]);
        ways.push(...tangents[step + ahead]);
        looks.push(along, edge, wide * (1 - along * 0.55), seed);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  for (const [name, list, size] of [["position", position, 3], ["aWay", ways, 3], ["aLook", looks, 4]]) {
    geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(list), size));
  }
  return geometry;
}

// The figure over a lit plate: a big cut diamond of thin lines that balances on one tip, with a
// smaller solid inside it. Lines meet at shared corners, and every corner has a small star.
const DIAMOND = {
  corners: [
    [0.05, 0.32, 0], [0.16, 3.3, -0.1],
    [1.28, 1.95, 0.12], [0.5, 1.72, 1.12], [-0.72, 1.9, 0.9], [-1.32, 1.62, -0.14], [-0.5, 2.06, -1.1], [0.76, 1.72, -0.96],
    [0.66, 2.66, 0.34], [-0.62, 2.62, 0.2],
    [0.52, 1.02, 0.1], [-0.4, 0.98, -0.3],
  ],
  edges: [
    [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 2], [1, 8], [1, 9], [1, 6], [1, 4], [8, 2], [8, 3], [8, 7], [8, 9], [9, 4], [9, 5], [9, 6],
    [0, 10], [0, 11], [0, 4], [0, 7], [10, 2], [10, 3], [10, 11], [11, 5], [11, 6], [11, 4],
  ],
};
const INNER_DIAMOND = {
  corners: [[0.1, 1.2, 0.05], [0.02, 2.42, 0.1], [0.62, 1.84, -0.2], [0.05, 1.7, 0.62], [-0.6, 1.96, 0.1], [-0.02, 1.9, -0.6]],
  edges: [[0, 2], [0, 3], [0, 4], [0, 5], [1, 2], [1, 3], [1, 4], [1, 5], [2, 3], [3, 4], [4, 5], [5, 2]],
};
export function diamondLines() {
  const lines = [];
  for (const [{ corners, edges }, wide, reach] of [[DIAMOND, 0.02, 0.055], [INNER_DIAMOND, 0.013, 0.03]]) {
    for (const [from, to] of edges) {
      lines.push([corners[from], corners[to], wide]);
    }
    for (const [x, y, z] of corners) {
      lines.push([[x - reach, y, z], [x + reach, y, z], reach], [[x, y - reach, z], [x, y + reach, z], reach]);
    }
  }
  return lines;
}

// The things in Solve the Riddle's rooms that change: the lenses in their forks, the rolls of
// golden smoke light, the wheels with their glowing symbols, sparks and gold dust.

import { HAZE_CODE } from "./solve-the-riddle-scene-stone.js";
import { SHEET_SYMBOLS } from "./solve-the-riddle-scene-paint.js";
import { LENS_HEIGHT } from "./solve-the-riddle-scene-places.js";

// Turns a lathe's upright axis to point forwards.
function forwards(THREE, x, y, z) {
  return new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(x, y, z);
}

// A strip with a square section along a list of points. `size(share)` gives its width across
// and its thickness; `across` is the way its width goes.
function sweep(mason, surface, points, size, across, tint) {
  const rings = points.map((point, index) => {
    const before = points[Math.max(index - 1, 0)];
    const after = points[Math.min(index + 1, points.length - 1)];
    const way = [after[0] - before[0], after[1] - before[1], after[2] - before[2]];
    const length = Math.hypot(...way);
    // Square to both the way it runs and its width.
    const up = [(way[1] * across[2] - way[2] * across[1]) / length, (way[2] * across[0] - way[0] * across[2]) / length, (way[0] * across[1] - way[1] * across[0]) / length];
    const [wide, thick] = size(index / (points.length - 1));
    return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([side, height]) => {
      return point.map((value, axis) => {
        return value + (across[axis] * side * wide + up[axis] * height * thick) / 2;
      });
    });
  });
  for (let index = 1; index < rings.length; index += 1) {
    for (let side = 0; side < 4; side += 1) {
      const next = (side + 1) % 4;
      const corners = [rings[index - 1][side], rings[index - 1][next], rings[index][next], rings[index][side]];
      const wide = Math.hypot(...corners[0].map((value, axis) => { return value - corners[1][axis]; }));
      const long = Math.hypot(...corners[0].map((value, axis) => { return value - corners[3][axis]; }));
      mason.quad(surface, corners, { size: [wide, long], tint, hasEdge: false });
    }
  }
  for (const end of [rings[0], rings[rings.length - 1]]) {
    mason.quad(surface, end, { size: size(0), tint, hasEdge: false });
  }
}

// Turns a mason's joined pieces into meshes in a group.
function meshesOf(THREE, pieces, surfaces) {
  const group = new THREE.Group();
  for (const { surface, geometry } of pieces) {
    group.add(new THREE.Mesh(geometry, surfaces.get(surface)));
  }
  return group;
}

const GLASS_VERTEX = `
  varying vec3 vPlace;
  varying vec3 vNormal;
  varying vec3 vSpot;
  void main() {
    vSpot = position;
    vec4 place = modelMatrix * vec4(position, 1.0);
    vPlace = place.xyz;
    vNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * place;
  }
`;

// Marbled gold smoke inside dark glass. The back glows red-orange, and a lit front blazes.
const GLASS_FRAGMENT = `
  uniform float uLit;
  uniform float uSeed;
  varying vec3 vPlace;
  varying vec3 vNormal;
  varying vec3 vSpot;
  ${HAZE_CODE}
  void main() {
    vec2 spot = vSpot.xy * 0.34 + uSeed;
    vec2 push = texture2D(uSmoke, spot * 0.5 + uSeconds * 0.006).rg - 0.5;
    vec3 smoke = texture2D(uSmoke, spot + push * 0.5 + vec2(uSeconds * 0.011, -uSeconds * 0.008)).rgb;
    vec3 fine = texture2D(uSmoke, spot * 1.9 - push * 0.7).rgb;
    float veil = clamp(smoke.b * 0.95 + smoothstep(0.46, 0.9, smoke.g) * 0.75 + fine.b * 0.25, 0.0, 1.3);
    float away = length(vSpot.xy);
    vec3 toEye = normalize(cameraPosition - vPlace);
    vec3 normal = normalize(vNormal);
    float facing = abs(dot(normal, toEye));
    vec3 colour;
    if (vSpot.z > 0.0) {
      colour = mix(vec3(0.03, 0.012, 0.004), vec3(0.78, 0.5, 0.13), veil * veil);
      colour += vec3(0.22, 0.09, 0.015) * (1.0 - away) * 0.6;
      vec3 blaze = mix(vec3(2.6, 1.35, 0.36), vec3(7.5, 5.6, 3.1), smoothstep(0.85, 0.1, away - veil * 0.24));
      colour = mix(colour, blaze, uLit);
    } else {
      colour = mix(vec3(0.05, 0.01, 0.003), vec3(0.62, 0.3, 0.06), veil * veil);
      vec3 ember = mix(vec3(0.2, 0.018, 0.006), vec3(2.3, 0.5, 0.09), veil * veil) + vec3(0.9, 0.42, 0.1) * smoothstep(0.55, 0.8, away);
      colour = mix(colour, ember, uLit);
    }
    // Lamps and windows mirrored in the glass.
    vec3 mirrored = reflect(-toEye, normal);
    colour += vec3(0.5, 0.5, 0.62) * pow(max(mirrored.y, 0.0), 14.0) * 0.6;
    colour += vec3(0.16, 0.15, 0.24) * pow(max(1.0 - facing, 0.0), 3.0);
    gl_FragColor = vec4(hazeOver(colour, vPlace, cameraPosition), 1.0);
  }
`;

// Makes lenses. Every head shares its shapes; only the glass has a light of its own.
export function createLenses(THREE, { uniforms, surfaces, createMason, random }) {
  const middle = LENS_HEIGHT;
  const dark = [1.35, 1.3, 1.4, 0];

  function buildFork(mason) {
    mason.lathe("metal", [[1.02, 1.72], [1, 1.78], [0.72, 1.86], [0.66, 1.92], [0.44, 2.02], [0.4, 2.08], [0.29, 2.2], [0.25, 2.36], [0.3, 2.5], [0.24, 2.56]], { segments: 28, tint: dark });
    for (const side of [-1, 1]) {
      const arm = [];
      for (let step = 0; step <= 16; step += 1) {
        const angle = -Math.PI / 2 + (step / 16) * (Math.PI / 2 + 0.12);
        const reach = 1.2 + 0.05 * Math.sin((step / 16) * Math.PI);
        arm.push([side * Math.cos(angle) * reach, middle + Math.sin(angle) * reach, 0]);
      }
      sweep(mason, "metal", arm, (share) => { return [0.5 - share * 0.24, 0.24 - share * 0.09]; }, [0, 0, 1], dark);
      const inner = arm.slice(0, 12).map(([x, y, z]) => { return [x * 0.9, middle + (y - middle) * 0.88, z]; });
      sweep(mason, "metal", inner, (share) => { return [0.3 - share * 0.16, 0.06]; }, [0, 0, 1], [2, 1.9, 1.9, 0]);
      // The knob where the axle goes through.
      mason.block("metal", { at: [side * 1.22, middle - 0.1, 0], size: [0.3, 0.2, 0.3], tint: [1.8, 1.8, 1.9, 0] });
      mason.block("metal", { at: [side * 1.14, middle + 0.1, 0], size: [0.12, 0.14, 0.16], tint: [2.2, 2.2, 2.3, 0] });
    }
    // The flat band that goes round behind.
    const band = [];
    for (let step = 0; step <= 22; step += 1) {
      const angle = (step / 22) * Math.PI;
      band.push([Math.cos(angle) * 1.24, middle, -Math.sin(angle) * 1.24]);
    }
    sweep(mason, "metal", band, () => { return [0.17, 0.07]; }, [0, 1, 0], [1.6, 1.6, 1.7, 0]);
  }

  function buildLens(mason) {
    const place = forwards(THREE, 0, middle, 0);
    mason.lathe("metal", [[0.72, -0.26], [0.84, -0.32], [0.98, -0.2], [1.04, -0.08], [1.04, 0.08], [0.99, 0.2], [0.93, 0.24], [0.9, 0.31], [0.76, 0.33], [0.72, 0.24]], { segments: 44, place, tint: dark });
    mason.lathe("metal", [[1.03, -0.05], [1.07, -0.04], [1.07, 0.04], [1.03, 0.05]], { segments: 44, place, tint: [2.4, 2.3, 2.4, 0] });
    // The stubby cap.
    mason.block("metal", { at: [0, middle + 0.96, -0.02], size: [0.4, 0.2, 0.46], top: [0.84, 0.9], tint: [1.7, 1.6, 1.7, 0] });
    mason.block("metal", { at: [0, middle + 1.15, -0.02], size: [0.24, 0.14, 0.54], top: [0.9, 0.86], tint: [2.2, 2, 2, 0] });
    // A thin ring over the front glass with three short spokes, and the wheel behind it.
    mason.lathe("metal", [[0.55, 0.53], [0.6, 0.55], [0.62, 0.5], [0.57, 0.47]], { segments: 36, place, tint: [1.8, 1.7, 1.8, 0] });
    for (const angle of [0.5, 2.4, 4.4]) {
      const out = [Math.cos(angle), Math.sin(angle)];
      mason.limb("metal", [out[0] * 0.6, middle + out[1] * 0.6, 0.5], [out[0] * 0.8, middle + out[1] * 0.8, 0.32], 0.035, 0.05, { segments: 5, tint: [1.8, 1.7, 1.8, 0] });
    }
    mason.lathe("metal", [[0.17, -0.5], [0.27, -0.5], [0.28, -0.4], [0.17, -0.4]], { segments: 24, place: new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, middle, 0), tint: [1.5, 1.5, 1.6, 0] });
    for (let spoke = 0; spoke < 4; spoke += 1) {
      const angle = Math.PI / 4 + (spoke * Math.PI) / 2;
      const out = [Math.cos(angle), Math.sin(angle)];
      mason.limb("metal", [out[0] * 0.26, middle + out[1] * 0.26, -0.45], [out[0] * 0.8, middle + out[1] * 0.8, -0.28], 0.045, 0.05, { segments: 5, tint: [1.4, 1.4, 1.5, 0] });
    }
  }

  function piecesOf(build) {
    const mason = createMason(THREE, random);
    build(mason);
    return mason.finish();
  }
  const forkPieces = piecesOf(buildFork);
  const lensPieces = piecesOf(buildLens);
  // The glass: a bulging front and a flatter back.
  const glassMason = createMason(THREE, random);
  const front = [[0.76, 0.26]];
  const back = [[0.76, -0.2]];
  for (let step = 1; step <= 9; step += 1) {
    const angle = (step / 9) * (Math.PI / 2);
    front.push([Math.cos(angle) * 0.76, 0.26 + Math.sin(angle) * 0.36]);
    back.push([Math.cos(angle) * 0.76, -0.2 - Math.sin(angle) * 0.16]);
  }
  for (const outline of [front, back]) {
    glassMason.lathe("metal", outline, { segments: 40, place: forwards(THREE, 0, 0, 0) });
  }
  const [{ geometry: glassGeometry }] = glassMason.finish();
  const made = [];

  return {
    // One lens in its fork. `isHanging` turns it upside down, from the ceiling. Returns
    // { group, show(hasLens, light) }.
    make(isHanging, seed) {
      const group = new THREE.Group();
      const fork = meshesOf(THREE, forkPieces, surfaces);
      const lens = meshesOf(THREE, lensPieces, surfaces);
      if (isHanging) {
        for (const part of [fork, lens]) {
          part.scale.y = -1;
          part.position.y = middle * 2;
        }
      }
      const material = new THREE.ShaderMaterial({ vertexShader: GLASS_VERTEX, fragmentShader: GLASS_FRAGMENT, side: THREE.DoubleSide, uniforms: { ...uniforms, uLit: { value: 0 }, uSeed: { value: seed * 0.37 } } });
      made.push(material);
      const glass = new THREE.Mesh(glassGeometry, material);
      glass.position.y = middle;
      group.add(fork, lens, glass);
      return {
        group,
        show(hasLens, light) {
          lens.visible = hasLens;
          glass.visible = hasLens;
          material.uniforms.uLit.value = light;
        },
      };
    },
    dispose() {
      for (const { geometry } of [...forkPieces, ...lensPieces]) {
        geometry.dispose();
      }
      glassGeometry.dispose();
      for (const material of made) {
        material.dispose();
      }
    },
  };
}

/* The light. */

const BEAM_VERTEX = `
  attribute float aLayer;
  uniform vec3 uFrom;
  uniform vec3 uTo;
  uniform float uSeconds;
  varying vec2 vSpot;
  varying float vLayer;
  varying vec3 vPlace;
  varying float vSlant;
  void main() {
    vec3 along = uTo - uFrom;
    float far = length(along);
    along /= far;
    vec3 middle = uFrom + along * far * position.x;
    vec3 toEye = normalize(cameraPosition - middle);
    vec3 side = normalize(cross(along, toEye));
    if (side.y < 0.0) {
      side = -side;
    }
    vec3 deep = normalize(cross(side, along));
    // Three sheets, a little turned against each other, and wider ones for the loose wisps.
    float turn = (aLayer - 1.0) * 0.5;
    // As wide as the lens where it leaves it, and a little wider further on.
    float wide = mix(0.95, 1.3, smoothstep(0.0, 9.0, position.x * far)) + aLayer * 0.4;
    vec3 spread = normalize(side * cos(turn) + deep * sin(turn));
    float lift = aLayer * 0.2;
    float bend = sin(position.x * far * 0.22 + aLayer * 2.0 + uSeconds * 0.3) * 0.07;
    vec3 place = middle + spread * (position.y * wide + bend) + vec3(0.0, lift, 0.0);
    vSpot = vec2(position.x * far, position.y);
    vLayer = aLayer;
    vPlace = place;
    vSlant = abs(dot(along, toEye));
    gl_Position = projectionMatrix * viewMatrix * vec4(place, 1.0);
  }
`;

// A wide roll of golden smoke you can see through: long smooth strands that drift along it, a
// clean outline, and a few loose wisps in the outer sheets.
const BEAM_FRAGMENT = `
  uniform float uShare;
  uniform float uFront;
  uniform float uSeconds;
  uniform float uDark;
  uniform sampler2D uSmoke;
  varying vec2 vSpot;
  varying float vLayer;
  varying vec3 vPlace;
  varying float vSlant;
  void main() {
    float along = vSpot.x;
    float drift = uSeconds * 0.9;
    vec2 broad = texture2D(uSmoke, vec2(along * 0.02 - drift * 0.014, vSpot.y * 0.1 + vLayer * 0.31)).rg - 0.5;
    float across = vSpot.y + broad.x * 0.26 + broad.y * 0.12;
    vec3 veil = texture2D(uSmoke, vec2(along * 0.019 - drift * 0.024 + broad.y * 0.1, across * 0.3 + vLayer * 0.37 + broad.x * 0.1)).rgb;
    vec3 thin = texture2D(uSmoke, vec2(along * 0.011 - drift * 0.018, across * 0.42 + vLayer * 0.19 + broad.y * 0.12)).rgb;
    float body = smoothstep(1.0, 0.3, abs(across)) * smoothstep(1.0, 0.8, abs(vSpot.y));
    float edge = smoothstep(1.0, 0.1, abs(across)) * smoothstep(1.0, 0.72, abs(vSpot.y));
    float strength;
    if (vLayer < 0.5) {
      strength = body * (0.2 + veil.g * 0.5 + veil.b * 0.24 + thin.b * 0.12);
    } else {
      strength = edge * (thin.b * 0.5 + veil.b * 0.2) * (0.42 - vLayer * 0.1);
    }
    strength *= smoothstep(0.0, 0.5, along) * smoothstep(uFront, uFront - 1.6, along);
    strength *= uShare * mix(1.0, 0.75, smoothstep(0.85, 1.0, vSlant));
    // Close to the eye it thins out, so that it never blinds you.
    strength *= smoothstep(0.6, 4.5, length(cameraPosition - vPlace));
    strength = clamp(strength, 0.0, 1.0);
    vec3 colour = mix(vec3(0.32, 0.12, 0.03), vec3(0.5, 0.27, 0.07), smoothstep(0.03, 0.4, strength));
    colour = mix(colour, vec3(0.74, 0.47, 0.15), smoothstep(0.45, 0.95, strength));
    gl_FragColor = vec4(colour * strength * uDark, strength * 0.5);
  }
`;

// One roll of light. Returns { mesh, set({ from, to, share, front }) }: `front` is how many
// metres of it have come so far.
export function createBeam(THREE, uniforms) {
  const position = [];
  const layer = [];
  const steps = 26;
  for (let sheet = 0; sheet < 3; sheet += 1) {
    for (let step = 0; step < steps; step += 1) {
      const start = step / steps;
      const end = (step + 1) / steps;
      for (const [along, across] of [[start, -1], [end, -1], [end, 1], [start, -1], [end, 1], [start, 1]]) {
        position.push(along, across, 0);
        layer.push(sheet);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute("aLayer", new THREE.BufferAttribute(new Float32Array(layer), 1));
  const material = new THREE.ShaderMaterial({
    vertexShader: BEAM_VERTEX,
    fragmentShader: BEAM_FRAGMENT,
    uniforms: { ...uniforms, uFrom: { value: new THREE.Vector3() }, uTo: { value: new THREE.Vector3(1, 0, 0) }, uShare: { value: 0 }, uFront: { value: 0 } },
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    premultipliedAlpha: true,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  mesh.visible = false;
  return {
    mesh,
    set({ from, to, share, front }) {
      material.uniforms.uFrom.value.set(...from);
      material.uniforms.uTo.value.set(...to);
      material.uniforms.uShare.value = share;
      material.uniforms.uFront.value = front;
      mesh.visible = share > 0.01;
    },
  };
}

/* Sparks: bright points with rays and a soft glow round them. */

const SPARK_VERTEX = `
  uniform float uSize;
  varying vec2 vSpot;
  void main() {
    vSpot = position.xy * 2.0;
    vec4 place = viewMatrix * modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    place.xy += position.xy * uSize;
    place.z += 0.3;
    gl_Position = projectionMatrix * place;
  }
`;

const SPARK_FRAGMENT = `
  uniform vec3 uColour;
  uniform float uRays;
  uniform float uDark;
  uniform float uSeconds;
  varying vec2 vSpot;
  void main() {
    float away = length(vSpot);
    float angle = atan(vSpot.y, vSpot.x);
    float glow = exp(-away * away * 26.0) * 1.2 + exp(-away * 4.2) * 0.42;
    float rays = pow(abs(sin(angle * 4.0 + 0.6)), 34.0) * 0.5 + pow(abs(sin(angle * 7.0 + uSeconds * 0.05)), 60.0) * 0.3;
    glow += rays * exp(-away * 3.4) * uRays;
    glow += exp(-abs(vSpot.y) * 60.0) * exp(-abs(vSpot.x) * 3.0) * 0.5 * uRays;
    gl_FragColor = vec4(uColour * glow * smoothstep(1.0, 0.6, away) * uDark, 1.0);
  }
`;

// A point of light. Returns { mesh, set(size, colour) }; size 0 hides it.
export function createSpark(THREE, uniforms, rays) {
  const material = new THREE.ShaderMaterial({
    vertexShader: SPARK_VERTEX,
    fragmentShader: SPARK_FRAGMENT,
    uniforms: { ...uniforms, uSize: { value: 1 }, uColour: { value: new THREE.Vector3(1, 1, 1) }, uRays: { value: rays } },
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 7;
  mesh.visible = false;
  return {
    mesh,
    set(size, colour) {
      mesh.visible = size > 0.01;
      material.uniforms.uSize.value = size;
      material.uniforms.uColour.value.set(...colour);
    },
  };
}

/* The symbols. */

const SYMBOL_VERTEX = `
  varying vec2 vUv;
  varying vec3 vPlace;
  void main() {
    vUv = uv;
    vec4 place = modelMatrix * vec4(position, 1.0);
    vPlace = place.xyz;
    gl_Position = projectionMatrix * viewMatrix * place;
  }
`;

// A symbol from the sheet, glowing gold. uDust eats it away from its edges; uSmoking lets it
// smoke at its rim, as the ones that float where the Truthspeaker fell do.
const SYMBOL_FRAGMENT = `
  uniform sampler2D uSheet;
  uniform vec2 uTile;
  uniform float uShare;
  uniform float uDust;
  uniform float uSmoking;
  varying vec2 vUv;
  varying vec3 vPlace;
  ${HAZE_CODE}
  void main() {
    vec2 spot = (vUv - 0.5) * 1.5 + 0.5;
    vec3 smoke = texture2D(uSmoke, vUv * 0.3 + vec2(0.0, -uSeconds * 0.04)).rgb;
    spot += (smoke.rg - 0.5) * uSmoking * 0.13;
    vec4 colour = vec4(0.0);
    if (spot.x > 0.0 && spot.x < 1.0 && spot.y > 0.0 && spot.y < 1.0) {
      colour = texture2D(uSheet, (uTile + vec2(spot.x, spot.y)) / 4.0);
    }
    float brightness = dot(colour.rgb, vec3(0.45, 0.4, 0.15));
    vec3 plain = pow(colour.rgb, vec3(2.0));
    vec3 gold = mix(vec3(0.35, 0.1, 0.015), vec3(1.8, 1.08, 0.4), smoothstep(0.08, 0.85, brightness));
    vec3 lit = mix(gold, plain * vec3(2.1, 1.4, 0.75), 0.42);
    lit = mix(lit, plain * 2.6 + vec3(0.32, 0.27, 0.18), uSmoking);
    float grain = texture2D(uSmoke, vUv * 1.7).g * 0.6 + texture2D(uSmoke, vUv * 0.6).r * 0.4;
    float left = smoothstep(uDust * 1.15 - 0.12, uDust * 1.15, grain + 0.02);
    float rim = smoothstep(uDust * 1.15 + 0.13, uDust * 1.15, grain) * step(0.01, uDust);
    lit += vec3(3.2, 1.7, 0.5) * rim;
    float away = length(vUv - 0.5) * 2.0;
    float halo = exp(-away * away * 4.5) * (0.35 + uSmoking * 0.7) * (0.6 + smoke.g * 0.8);
    float shape = colour.a * left;
    vec3 total = lit * shape + vec3(1.0, 0.5, 0.15) * halo * (1.0 - shape) * (1.0 - uDust);
    float strength = uShare * uDark;
    gl_FragColor = vec4(total * strength, shape * uShare);
  }
`;

function makeSymbolMaterial(THREE, uniforms, sheet, isSmoking) {
  return new THREE.ShaderMaterial({
    vertexShader: SYMBOL_VERTEX,
    fragmentShader: SYMBOL_FRAGMENT,
    uniforms: { ...uniforms, uSheet: { value: sheet }, uTile: { value: new THREE.Vector2() }, uShare: { value: 0 }, uDust: { value: 0 }, uSmoking: { value: Number(isSmoking) } },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    premultipliedAlpha: true,
  });
}

// A flat glowing symbol. Returns { mesh, set({ symbol, share, dust }) }.
export function createSymbol(THREE, uniforms, sheet, { size, isSmoking = false }) {
  const material = makeSymbolMaterial(THREE, uniforms, sheet, isSmoking);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size * 1.5, size * 1.5), material);
  mesh.renderOrder = 4;
  mesh.visible = false;
  return {
    mesh,
    set({ symbol, share, dust = 0 }) {
      mesh.visible = symbol !== null && share > 0.01;
      if (symbol !== null) {
        const index = SHEET_SYMBOLS.indexOf(symbol);
        material.uniforms.uTile.value.set(index % 4, 3 - Math.floor(index / 4));
      }
      material.uniforms.uShare.value = share;
      material.uniforms.uDust.value = dust;
    },
  };
}

/* The wheels. */

const DUST_VERTEX = `
  attribute vec3 aHome;
  attribute vec4 aSeed;
  uniform float uDust;
  uniform float uSeconds;
  varying vec2 vSpot;
  varying float vFade;
  void main() {
    // Each grain leaves in its own time and curls away upwards.
    float age = clamp((uDust * 1.5 - aSeed.w * 0.5), 0.0, 1.0);
    vec3 way = vec3(aSeed.xy - 0.5, aSeed.z * 0.9 + 0.1);
    vec3 home = aHome + way * vec3(2.6, 2.2, 2.4) * sqrt(age) + vec3(sin(age * 9.0 + aSeed.x * 20.0) * 0.18, age * age * 1.4, 0.0);
    vec4 place = viewMatrix * modelMatrix * vec4(home, 1.0);
    place.xy += position.xy * (0.05 + aSeed.w * 0.09);
    vSpot = position.xy * 2.0;
    vFade = smoothstep(0.0, 0.08, age) * (1.0 - age);
    gl_Position = projectionMatrix * place;
  }
`;

const DUST_FRAGMENT = `
  uniform float uDark;
  varying vec2 vSpot;
  varying float vFade;
  void main() {
    float glow = exp(-dot(vSpot, vSpot) * 5.0) * vFade * uDark;
    gl_FragColor = vec4(vec3(3.4, 1.8, 0.45) * glow, 1.0);
  }
`;

// Quads for grains, each with a home and four random numbers.
function grainGeometry(THREE, homes, random) {
  const position = [];
  const home = [];
  const seed = [];
  for (const place of homes) {
    const numbers = [random(), random(), random(), random()];
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
      position.push(x, y, 0);
      home.push(...place);
      seed.push(...numbers);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute("aHome", new THREE.BufferAttribute(new Float32Array(home), 3));
  geometry.setAttribute("aSeed", new THREE.BufferAttribute(new Float32Array(seed), 4));
  return geometry;
}

// Makes wheels: the same stone disc for all, `slots` tells which of its seven places can glow.
export function createWheels(THREE, { uniforms, surfaces, sheet, createMason, random }) {
  // One metre in radius; the group is made bigger.
  const mason = createMason(THREE, random);
  const flat = forwards(THREE, 0, 0, 0);
  function byPlace(point) {
    return [0.5 + point.x / 2, 0.5 - point.z / 2];
  }
  const stone = [1.15, 1.1, 1.2, 0];
  function disc(outline, tint = stone) {
    mason.lathe("wheel", outline, { segments: 72, place: flat, uvFor: byPlace, tint });
  }
  disc([[0, 0.02], [0.29, 0.02], [0.29, 0.06], [0.34, 0.075], [0.36, 0.02], [0.5, 0.02]]);
  disc([[0.5, 0.02], [0.505, 0.1], [0.55, 0.115], [0.57, 0.06]], [1.7, 1.55, 1.4, 0]);
  disc([[0.57, 0.06], [0.955, 0.06]]);
  disc([[0.955, 0.06], [0.96, 0.02]]);
  mason.lathe("gold", [[0.955, 0.02], [0.96, 0.085], [0.985, 0.095], [1, 0.06], [1, -0.12]], { segments: 72, place: flat });
  mason.lathe("metal", [[0.27, 0.03], [0.265, 0.12], [0.23, 0.14], [0.215, 0.08]], { segments: 40, place: flat, tint: [1.8, 1.7, 1.8, 0] });
  // Loose blocks on the ring, like a cut city.
  for (let count = 0; count < 46; count += 1) {
    const angle = random() * Math.PI * 2;
    const slot = (angle / (Math.PI * 2)) * 7;
    if (Math.abs(slot - Math.round(slot)) < 0.2) {
      continue;
    }
    const reach = 0.63 + random() * 0.27;
    const turned = new THREE.Matrix4().makeRotationZ(-angle).multiply(new THREE.Matrix4().makeTranslation(0, reach, 0.06));
    mason.take("panel", new THREE.BoxGeometry(0.03 + random() * 0.13, 0.015 + random() * 0.035, 0.03 + random() * 0.03), { place: turned, tint: [1.2, 1.15, 1.2, 0] });
  }
  for (let spoke = 0; spoke < 4; spoke += 1) {
    const angle = (spoke * Math.PI) / 2 + 0.05;
    mason.limb("metal", [Math.cos(angle) * 0.28, Math.sin(angle) * 0.28, 0.07], [Math.cos(angle) * 0.53, Math.sin(angle) * 0.53, 0.09], 0.012, 0.012, { segments: 6, tint: [2.4, 2.3, 2.3, 0] });
  }
  // The dark polished ball in the middle.
  const ball = [];
  for (let step = 0; step <= 9; step += 1) {
    const angle = (step / 9) * (Math.PI / 2);
    ball.push([Math.cos(angle) * 0.19, 0.07 + Math.sin(angle) * 0.13]);
  }
  mason.lathe("metal", ball, { segments: 36, place: flat, tint: [2.6, 2.6, 2.7, 0] });
  const pieces = mason.finish();
  const dusts = [];

  return {
    // Returns { group, symbols, spark, setDust(share) } for one wheel.
    make({ at, radius, faces }, slots) {
      const group = meshesOf(THREE, pieces, surfaces);
      const outer = new THREE.Group();
      group.scale.setScalar(radius);
      outer.add(group);
      const homes = [];
      const symbols = slots.map((slot) => {
        const angle = (slot / 7) * Math.PI * 2;
        const x = Math.sin(angle) * radius * 0.765;
        const y = Math.cos(angle) * radius * 0.765;
        const symbol = createSymbol(THREE, uniforms, sheet, { size: radius * 0.3 });
        symbol.mesh.position.set(x, y, radius * 0.075);
        outer.add(symbol.mesh);
        for (let grain = 0; grain < 90; grain += 1) {
          homes.push([x + (random() - 0.5) * radius * 0.22, y + (random() - 0.5) * radius * 0.22, radius * 0.08]);
        }
        return symbol;
      });
      const dustMaterial = new THREE.ShaderMaterial({ vertexShader: DUST_VERTEX, fragmentShader: DUST_FRAGMENT, uniforms: { ...uniforms, uDust: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
      const dust = new THREE.Mesh(grainGeometry(THREE, homes, random), dustMaterial);
      dust.frustumCulled = false;
      dust.renderOrder = 6;
      dust.visible = false;
      dusts.push(dust);
      const spark = createSpark(THREE, uniforms, 1);
      spark.mesh.position.set(0, 0, radius * 0.24);
      outer.add(dust, spark.mesh);
      outer.position.set(...at);
      outer.rotation.y = faces;
      return {
        group: outer,
        symbols,
        spark,
        setDust(share) {
          dust.visible = share > 0 && share < 1;
          dustMaterial.uniforms.uDust.value = share;
        },
      };
    },
    dispose() {
      for (const { geometry } of pieces) {
        geometry.dispose();
      }
    },
  };
}

/* The dust in the air. */

const MOTE_VERTEX = `
  attribute vec3 aHome;
  attribute vec4 aSeed;
  uniform float uSeconds;
  uniform vec3 uBeamFrom[4];
  uniform vec3 uBeamTo[4];
  uniform float uBeamGlow[4];
  varying vec2 vSpot;
  varying float vLight;
  void main() {
    vec3 drift = vec3(sin(uSeconds * 0.11 + aSeed.x * 6.3), uSeconds * 0.06 * (0.4 + aSeed.y), cos(uSeconds * 0.09 + aSeed.z * 6.3));
    vec3 home = aHome * 26.0 + drift;
    home = cameraPosition + mod(home - cameraPosition + 13.0, 26.0) - 13.0;
    // Grains near a roll of light shine; the others are hardly there.
    vLight = 0.035;
    for (int index = 0; index < 4; index++) {
      vec3 along = uBeamTo[index] - uBeamFrom[index];
      float share = clamp(dot(home - uBeamFrom[index], along) / max(dot(along, along), 0.001), 0.0, 1.0);
      vec3 near = uBeamFrom[index] + along * share - home;
      vLight += uBeamGlow[index] * 0.9 / (1.0 + dot(near, near) * 0.5);
    }
    vec4 place = viewMatrix * vec4(home, 1.0);
    vLight *= smoothstep(1.0, 3.0, -place.z) * smoothstep(13.0, 7.0, -place.z);
    place.xy += position.xy * (0.008 + aSeed.w * 0.016);
    vSpot = position.xy;
    gl_Position = projectionMatrix * place;
  }
`;

const MOTE_FRAGMENT = `
  uniform float uDark;
  varying vec2 vSpot;
  varying float vLight;
  void main() {
    float glow = smoothstep(1.0, 0.2, length(vSpot)) * vLight * uDark;
    gl_FragColor = vec4(vec3(1.0, 0.72, 0.36) * glow, 1.0);
  }
`;

// Grains that hang in the air round the camera and light up in the beams.
export function createMotes(THREE, uniforms, count, random) {
  const homes = Array.from({ length: count }, () => {
    return [random(), random(), random()];
  });
  const material = new THREE.ShaderMaterial({ vertexShader: MOTE_VERTEX, fragmentShader: MOTE_FRAGMENT, uniforms, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
  const mesh = new THREE.Mesh(grainGeometry(THREE, homes, random), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  return mesh;
}

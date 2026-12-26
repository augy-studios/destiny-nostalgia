// What the Traveler's light grew in the hall of Macrocosm, modelled by this code after
// screenshots: enormous smooth petals that sweep down the whole left side, a flower the size
// of a house beside the curtain, long blades like a frozen splash by the steps, and round their
// foot folds of rainbow, coral roots and orange grass. They are thick and pearly, with soft
// grooves from root to tip, and light comes through pink and orange along their edges.
//
// makeGrowths(THREE, uniforms, detail, hazeCode) returns one mesh with everything in it;
// makeGrowthMaterial() is what it is made of, and addPetal() and addStalk() are for Explore too.

import { mix, tilingNoise } from "./macrocosm-scene-paint.js";

// What a piece is made of, for the shader: see its end.
const PEARL = 0;
const BLADE = 1;
const FOLD = 2;
const GRASS = 3;
const CORAL = 4;
const SWEEP = 5;

// Collects smooth models with a "look" for each corner: how far across the piece it is, how
// far along, and its number (a whole part for what it's made of, the rest for variety).
export function createStore() {
  return { positions: [], looks: [], faces: [] };
}

// Joins rows of points into a closed skin: every row is one ring round the piece.
function addRings(store, rings, material, seed) {
  const first = store.positions.length / 3;
  const around = rings[0].length;
  rings.forEach((ring, row) => {
    ring.forEach(([x, y, z, across]) => {
      store.positions.push(x, y, z);
      store.looks.push(across, row / (rings.length - 1), material + ((seed * 0.173) % 1) * 0.8);
    });
  });
  for (let row = 0; row < rings.length - 1; row += 1) {
    for (let column = 0; column < around; column += 1) {
      const next = (column + 1) % around;
      const here = first + row * around;
      store.faces.push(here + column, here + next, here + around + column, here + next, here + around + next, here + around + column);
    }
  }
}

// One petal or blade: a thick curved sheet along a line of points. `facing` is where its
// broad side looks; width(share) and cup(share) give its half width and how deeply it is
// hollowed; `thick` is how thick it is in the middle, and `ruffle` how much its rim waves.
export function addPetal(THREE, store, { points, facing, width, cup, thick, ruffle = 0, twist = 0, material = PEARL, seed, parts, across }) {
  const curve = new THREE.CatmullRomCurve3(points.map((point) => { return new THREE.Vector3(...point); }));
  const side = new THREE.Vector3();
  const upward = new THREE.Vector3();
  const look = new THREE.Vector3(...facing).normalize();
  const rings = [];
  for (let row = 0; row <= parts; row += 1) {
    const share = row / parts;
    const middle = curve.getPoint(share);
    const ahead = curve.getTangent(share);
    side.copy(ahead).cross(look).normalize().applyAxisAngle(ahead, twist * share);
    upward.copy(side).cross(ahead).normalize();
    const half = width(share);
    const hollow = cup(share) * half;
    const ring = [];
    for (let face = 0; face < 2; face += 1) {
      for (let column = 0; column < across; column += 1) {
        // There along the front, and back along the rear; the two meet in a round rim.
        let part = (column / across) * 2 - 1;
        let sign = 1;
        if (face === 1) {
          part = -part;
          sign = -1;
        }
        const rim = Math.sqrt(Math.max(0, 1 - part * part));
        const wave = (tilingNoise(share * 9 + seed * 3.1, part * 1.5 + 20, 64) - 0.5) * ruffle * half * part * part;
        const lift = part * part * hollow + wave + sign * thick * half * (0.25 + rim * 0.75) * Math.min(1, rim * 3);
        ring.push([
          middle.x + side.x * half * part + upward.x * lift,
          middle.y + side.y * half * part + upward.y * lift,
          middle.z + side.z * half * part + upward.z * lift,
          (part + 1) / 2,
        ]);
      }
    }
    rings.push(ring);
  }
  addRings(store, rings, material, seed);
}

// Widths that start narrow, swell and come to a point.
export function leafWidth(wide, tip = 0.02) {
  return (share) => {
    return wide * Math.max(tip, Math.pow(Math.sin(Math.PI * Math.min(1, share * 0.93 + 0.07)), 0.62));
  };
}

// The same, but with an uneven outline, as if pieces had torn away from the edge.
export function tornWidth(wide, seed) {
  const leaf = leafWidth(wide);
  return (share) => {
    const broad = tilingNoise(share * 5 + seed * 7.3, seed * 2.1, 64);
    const fine = tilingNoise(share * 17 + seed * 3.7, seed * 5.9, 64);
    return leaf(share) * (0.72 + broad * 0.4 + fine * 0.22);
  };
}

// One thin leaning stalk of grass.
export function addStalk(store, [x, y, z], { tall, lean, wide, seed }) {
  addRings(store, [0, 0.55, 1].map((share) => {
    const half = wide * (1 - share * 0.9);
    const middle = [x + lean * share * share * 0.8, y + tall * share, z + 0.1 * share];
    return [[middle[0] - half, middle[1], middle[2], 0], [middle[0] + half, middle[1], middle[2], 1], [middle[0], middle[1], middle[2] - half, 0.5]];
  }), GRASS, seed);
}

// The sweeping petals of the left side. They come in high from behind the viewer and run
// down to the back, one over the other like the inside of a shell.
function addSweeps(THREE, store, parts, across) {
  const sweeps = [
    { points: [[-48, 34, 22], [-36, 27, 0], [-25, 19, -18], [-15, 13.5, -29]], wide: 8.5, facing: [0.75, -0.35, 0.55], cup: 0.4 },
    { points: [[-50, 21, 20], [-38, 16.5, -2], [-26, 12.5, -20], [-14, 11, -30]], wide: 7, facing: [0.62, 0.35, 0.7], cup: -0.34 },
    { points: [[-50, 11, 16], [-38, 8.5, -4], [-27, 6.5, -21], [-14.5, 6.5, -30]], wide: 6, facing: [0.5, 0.66, 0.56], cup: 0.36 },
    { points: [[-44, 3, 18], [-34, 0.5, 2], [-25, -1, -12], [-15, 1, -26]], wide: 5, facing: [0.4, 0.8, 0.4], cup: -0.4 },
    { points: [[-34, 42, 4], [-27, 33, -9], [-19.5, 25, -21], [-12, 21, -30]], wide: 6, facing: [0.8, -0.2, 0.6], cup: 0.4 },
  ];
  sweeps.forEach(({ points, wide, facing, cup }, index) => {
    addPetal(THREE, store, {
      points, facing, width: tornWidth(wide, index + 1), cup: () => { return cup; }, thick: 0.1, ruffle: 0.9, twist: 0.5 - index * 0.14, material: SWEEP, seed: index + 1, parts, across,
    });
  });
}

// A huge pale rib that comes up out of the depth in front of the left triangle and bends away
// to the side, as thick as a tree, with a thinner one behind it.
function addRib(THREE, store, parts, across) {
  const ribs = [
    { points: [[-6.5, -17, 21], [-10.2, -7.4, 16.4], [-14.6, -2.6, 12.4], [-20.5, 1.6, 9], [-29, 5, 6]], wide: 1.5 },
    { points: [[-11, -20, 9], [-14, -10, 6.5], [-18.6, -5.4, 4], [-29, -3, 1]], wide: 1.1 },
  ];
  ribs.forEach(({ points, wide }, index) => {
    addPetal(THREE, store, {
      points, facing: [0.35, 0.5, 0.8], width: (share) => { return wide * (0.7 + 0.5 * share); }, cup: () => { return -0.5; }, thick: 0.3, ruffle: 0.12, twist: 0.7, seed: 40 + index, parts, across,
    });
  });
}

// The great flower that opens towards the hall, left of the curtain.
function addFlower(THREE, store, parts, across) {
  const heart = [-13.4, 12.4, -26.5];
  const rings = [[7, 7.4, 3.5, 0], [6, 5.2, 2.8, 0.5], [4, 2.8, 1.7, 0.2]];
  rings.forEach(([count, reach, wide, shift], ringIndex) => {
    for (let petal = 0; petal < count; petal += 1) {
      const angle = ((petal + shift) / count) * Math.PI * 2 + 0.3;
      const long = reach * (0.86 + ((petal * 7 + ringIndex * 3) % 5) * 0.07);
      const outward = [Math.cos(angle), Math.sin(angle)];
      const open = 0.9 + ringIndex * 1.1;
      addPetal(THREE, store, {
        points: [
          [heart[0], heart[1], heart[2]],
          [heart[0] + outward[0] * long * 0.42, heart[1] + outward[1] * long * 0.42, heart[2] + open],
          [heart[0] + outward[0] * long * 0.8, heart[1] + outward[1] * long * 0.8, heart[2] + open * 1.25],
          [heart[0] + outward[0] * long, heart[1] + outward[1] * long, heart[2] + open * 0.7],
        ],
        facing: [outward[0] * -0.45, outward[1] * -0.45, 1],
        width: leafWidth(wide, 0.05), cup: () => { return 0.24; }, thick: 0.035, ruffle: 0.5, twist: 0.16, seed: 20 + ringIndex * 9 + petal, parts, across,
      });
    }
  });
}

// The blades by the steps, all sweeping up and over to the right, and what grows below them.
function addSplash(THREE, store, parts, across) {
  const [rootX, rootZ] = [-6.9, -11.4];
  const blades = [[5.4, 3.1, 0.34], [6.3, 1.7, 0.4], [4.2, 4, 0.28], [3, 3.9, 0.24], [5.2, -0.6, 0.3], [2, 3.4, 0.2], [3.4, -1.9, 0.24], [1.5, 2.6, 0.17]];
  blades.forEach(([tall, reach, wide], index) => {
    const x = rootX + (index % 4) * 0.24;
    const z = rootZ + (index % 3) * 0.32 - 0.2;
    addPetal(THREE, store, {
      points: [[x, 0, z], [x - 0.36 + reach * 0.06, tall * 0.42, z + 0.1], [x + reach * 0.3, tall * 0.82, z + 0.2], [x + reach, tall, z + 0.1]],
      facing: [0.3, -0.25, 1], width: leafWidth(wide), cup: () => { return 0.5; }, thick: 0.16, material: BLADE, seed: 50 + index, parts, across: Math.max(3, Math.round(across * 0.5)),
    });
  });
  // The rainbow folds at their foot.
  const folds = [[[-9.6, 0, -9.9], [-8.4, 1.15, -10.6], [-6.8, 0.8, -11.2], [-5.7, 0, -11.2]], [[-8.9, 0, -11.6], [-7.9, 1.8, -11.9], [-6.4, 1.2, -12], [-5.4, 0, -12.2]], [[-10.6, 0, -8.9], [-9.9, 0.5, -9.6], [-8.6, 0.42, -10], [-7.6, 0, -9.9]]];
  folds.forEach((points, index) => {
    addPetal(THREE, store, { points, facing: [0.1, 0.85, 0.7], width: leafWidth(0.95 - index * 0.14), cup: () => { return -0.45; }, thick: 0.12, ruffle: 0.6, material: FOLD, seed: 61 + index, parts, across });
  });
  // Grass: thin leaning stalks.
  for (let stalk = 0; stalk < parts * 5; stalk += 1) {
    const x = -8.6 + ((stalk * 0.618) % 1) * 4.2;
    const z = -9.7 - ((stalk * 0.387) % 1) * 1.8;
    const tall = 0.5 + ((stalk * 0.271) % 1) * 0.9;
    const lean = ((stalk * 0.83) % 1) - 0.3;
    addStalk(store, [x, 0, z], { tall, lean, wide: 0.034, seed: stalk });
  }
  // Coral: low pink arches that lean on each other, at the left front edge of the floor only.
  for (let root = 0; root < 13; root += 1) {
    const middleX = -6.8 - ((root * 0.618) % 1) * 1.9;
    const middleZ = 4.6 + ((root * 0.387) % 1) * 1.9;
    const angle = root * 2.4;
    const reach = 0.3 + (root % 3) * 0.1;
    addPetal(THREE, store, {
      points: [[middleX - Math.cos(angle) * reach, -0.04, middleZ - Math.sin(angle) * reach], [middleX, 0.26 + (root % 4) * 0.1, middleZ], [middleX + Math.cos(angle) * reach, -0.04, middleZ + Math.sin(angle) * reach]],
      facing: [0, 1, 0.4], width: (share) => { return 0.055 + Math.abs(share - 0.5) * 0.14; }, cup: () => { return 0; }, thick: 0.8, material: CORAL, seed: 80 + root, parts: Math.max(5, Math.round(parts * 0.4)), across: 3,
    });
  }
}

// What every growth is made of: the shader looks at the number of each piece (see the top).
export function makeGrowthMaterial(THREE, uniforms, hazeCode) {
  return new THREE.ShaderMaterial({
    uniforms,
    side: THREE.DoubleSide,
    vertexShader: `
      attribute vec3 look;
      varying vec3 petal;
      varying vec3 world;
      varying vec3 worldNormal;
      varying vec3 seenAt;
      void main() {
        petal = look;
        world = position;
        worldNormal = normal;
        vec4 seen = viewMatrix * vec4(position, 1.0);
        seenAt = seen.xyz;
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `
      varying vec3 petal;
      varying vec3 world;
      varying vec3 worldNormal;
      varying vec3 seenAt;
      uniform sampler2D noiseMap;
      uniform vec3 beamColour;
      ${hazeCode}
      vec3 rainbow(float amount) {
        return 0.5 + 0.5 * cos(6.28318 * (amount + vec3(0.0, 0.33, 0.67)));
      }
      void main() {
        vec3 toEye = normalize(cameraPosition - world);
        vec3 normal = normalize(worldNormal);
        if (dot(normal, toEye) < 0.0) {
          normal = -normal;
        }
        float kind = floor(petal.z);
        float seed = fract(petal.z);
        // A few broad soft folds, and very fine veins, both running from root to tip.
        float broad = texture2D(noiseMap, vec2(petal.x * 0.3 + seed * 5.0, petal.y * 0.5)).r;
        float groove = texture2D(noiseMap, vec2(petal.x * 0.42 + seed * 3.0 + broad * 0.35, petal.y * 0.9 + seed)).r;
        float veins = texture2D(noiseMap, vec2(petal.x * 2.1 + seed + broad * 0.5, petal.y * 1.4)).g;
        // Only here and there does the edge glow.
        float patches = smoothstep(0.52, 0.66, texture2D(noiseMap, vec2(petal.x * 0.6 + seed * 2.0, petal.y * 1.1 + seed * 7.0)).r);
        float middle = abs(petal.x * 2.0 - 1.0);
        float facing = clamp(dot(normal, toEye), 0.0, 1.0);
        // The light comes from the shaft at the back; petals let some of it through.
        vec3 lightWay = normalize(vec3(2.0, 24.0, -24.0) - world);
        float straight = max(dot(normal, lightWay), 0.0);
        float through = max(dot(-normal, lightWay), 0.0);
        float shape = 0.24 + 0.8 * straight + 0.4 * through;
        shape *= 0.55 + 0.8 * smoothstep(0.25, 0.75, groove);
        vec3 pearl = mix(vec3(0.4, 0.5, 0.56), vec3(0.95, 0.94, 0.92), smoothstep(0.3, 0.7, broad));
        vec3 colour = pearl * shape * shape * beamColour * 0.74;
        // The sheen of mother of pearl: strongest where you look along the surface.
        float slant = pow(1.0 - facing, 1.6);
        vec3 sheen = rainbow(slant * 0.75 + broad * 0.7 + petal.y * 0.5 + seed);
        sheen = mix(sheen, vec3(1.0, 0.42, 0.5), 0.35);
        colour += sheen * (0.04 + (slant * 0.26 + smoothstep(0.35, 1.0, middle) * 0.24) * (0.2 + 0.8 * patches)) * (0.2 + shape);
        // Along the rim the light comes through pink, then orange.
        float rim = smoothstep(0.6, 1.0, middle);
        vec3 glowing = mix(vec3(0.95, 0.24, 0.4), vec3(1.0, 0.6, 0.24), smoothstep(0.3, 0.75, broad + (petal.y - 0.5) * 0.5));
        colour += glowing * rim * (0.08 + 0.3 * through + 0.25 * straight) * patches;
        colour *= 0.94 + 0.12 * veins;
        if (kind > ${(BLADE - 0.5).toFixed(1)} && kind < ${(BLADE + 0.5).toFixed(1)}) {
          // Blades: white and silky, pink at the root.
          vec3 silk = mix(vec3(0.72, 0.82, 0.88), vec3(1.0), smoothstep(0.3, 0.7, veins)) * (0.16 + 0.75 * straight + 0.3 * through + slant * 0.36) * (1.0 - 0.45 * smoothstep(0.35, 0.0, middle));
          colour = mix(vec3(0.95, 0.4, 0.42) * (0.5 + shape), silk, smoothstep(0.02, 0.34, petal.y));
        }
        if (kind > ${(FOLD - 0.5).toFixed(1)} && kind < ${(FOLD + 0.5).toFixed(1)}) {
          vec3 bands = rainbow(petal.x * 0.9 + broad * 0.5 + seed);
          colour = mix(vec3(1.0, 0.3, 0.2), bands, 0.5) * (0.42 + shape * 0.8) + vec3(0.2) * slant;
        }
        if (kind > ${(GRASS - 0.5).toFixed(1)} && kind < ${(GRASS + 0.5).toFixed(1)}) {
          colour = mix(vec3(0.34, 0.34, 0.08), vec3(1.0, 0.42, 0.08), smoothstep(0.0, 0.5, petal.y + seed * 0.3)) * (0.5 + petal.y * 0.6);
        }
        if (kind > ${(CORAL - 0.5).toFixed(1)} && kind < ${(CORAL + 0.5).toFixed(1)}) {
          colour = vec3(0.72, 0.26, 0.3) * (0.3 + shape * 0.9 + slant * 0.3);
        }
        colour = addHaze(colour, seenAt, 1.0);
        if (kind > ${(SWEEP - 0.5).toFixed(1)}) {
          // The great sweeps are mostly lost in the mist, and more so towards their ends.
          colour = mix(colour, hazeTint(-toEye) + fogColour * 0.1, 0.35 + 0.2 * smoothstep(0.5, 1.0, middle) * (1.0 - patches));
        }
        gl_FragColor = vec4(colour, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

export function makeGrowths(THREE, uniforms, detail, hazeCode) {
  const store = createStore();
  const parts = Math.max(9, Math.round(34 * detail));
  const across = Math.max(5, Math.round(13 * detail));
  addSweeps(THREE, store, parts, across);
  addRib(THREE, store, parts, across);
  addFlower(THREE, store, Math.round(mix(6, 15, detail)), Math.max(4, Math.round(across * 0.75)));
  addSplash(THREE, store, Math.round(mix(6, 15, detail)), across);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(store.positions), 3));
  geometry.setAttribute("look", new THREE.BufferAttribute(new Float32Array(store.looks), 3));
  geometry.setIndex(store.faces);
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, makeGrowthMaterial(THREE, uniforms, hazeCode));
}

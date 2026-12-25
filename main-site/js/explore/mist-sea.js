// Explore: the sea of mist a pond lies in, seen from high up or far away.
//
// A pond of Fishing was made to be looked at from its shore: the ground ends
// somewhere past the hills. Here a wide sheet of cloud goes on from there to
// the horizon, so that from the sky the pond is a lake in a bowl of mist, and
// from below there is cloud instead of the thin underside of the ground.

import { MIST_RADIUS } from "./limits.js";

// Where the land goes under (ponds/around-kit.js): a square with round corners,
// this far from its own middle, in metres.
const LAND_HALF_WIDTH = 124;
const LAND_HALF_DEPTH = 160;
const LAND_MIDDLE_Z = -38;
// Where the sheet lies: at the middle, and past the map. Water stands at -0.2.
const INNER_HEIGHT = -0.9;
const OUTER_HEIGHT = -0.5;
// The cloud seen from below: at its rim, and under the pond, below its bed.
const UNDER_HEIGHT = -9;
const UNDER_DEEPEST = -30;
// The see-through banks over the edge of the land: height over the sheet,
// how thick, and how fast they drift. Low has the first only.
const BANKS = [
  { height: 2.6, thickness: 0.94, speed: 1 },
  { height: 1.2, thickness: 0.8, speed: -0.7 },
  { height: 4.2, thickness: 0.5, speed: 1.4 },
];
const SEGMENTS = 96;
// A sea that lies far below a map (`sea`, see createMistSea) is real cloud: it
// rolls up and down by this much, in rings that are closest near the map.
const ROLL_HEIGHT = 17;
const ROLL_RINGS = 34;
// So much of such a cloud's own light and shade is left at the horizon.
const FAR_HAZE_MOST = 0.36;

const NOISE_GLSL = `
  float hash(vec2 point) {
    point = fract(point * vec2(123.34, 456.21));
    point += dot(point, point + 45.32);
    return fract(point.x * point.y);
  }

  float noise(vec2 point) {
    vec2 cell = floor(point);
    vec2 blend = fract(point);
    blend = blend * blend * (3.0 - 2.0 * blend);
    return mix(mix(hash(cell), hash(cell + vec2(1.0, 0.0)), blend.x),
      mix(hash(cell + vec2(0.0, 1.0)), hash(cell + vec2(1.0, 1.0)), blend.x), blend.y);
  }

  // How high a cloud that rolls stands at a place, 0 to 1.
  float rolling(vec2 point, float time) {
    vec2 drift = vec2(0.8, 0.6) * time;
    return noise(point * 0.0085 + drift * 0.004) * 0.62 + noise(point * 0.024 - drift * 0.007) * 0.38;
  }
`;

const MIST_VERTEX = `
  attribute float cover;
  varying vec3 vPlace;
  varying float vCover;
  #ifdef IS_ROLLING
  uniform float uTime;
  ${NOISE_GLSL}
  #endif
  void main() {
    vec4 place = modelMatrix * vec4(position, 1.0);
    #ifdef IS_ROLLING
    place.y += (rolling(place.xz, uTime) - 0.5) * ${ROLL_HEIGHT.toFixed(1)};
    #endif
    vPlace = place.xyz;
    vCover = cover;
    gl_Position = projectionMatrix * viewMatrix * place;
  }
`;

const MIST_FRAGMENT = `
  uniform vec3 uFogColour;
  uniform float uFogDensity;
  uniform vec3 uLit;
  uniform float uTime;
  uniform float uSpeed;
  uniform float uThickness;
  uniform float uShade;
  uniform vec2 uCentre;
  varying vec3 vPlace;
  varying float vCover;

  uniform vec3 uGap;
  uniform vec3 uWhite;
  uniform sampler2D uClouds;
  ${NOISE_GLSL}

  // Soft heaps: big ones, and smaller ones that slide over them.
  float billows(vec2 point) {
    vec2 drift = vec2(0.8, 0.6) * uTime * uSpeed;
    float broad = noise(point * 0.011 + drift * 0.004);
    float heaps = noise(point * 0.037 - drift * 0.011 + broad * 1.7);
    #ifdef HAS_WISPS
    heaps = heaps * 0.72 + noise(point * 0.11 + drift * 0.03 + heaps * 1.3) * 0.28;
    #endif
    return broad * 0.45 + heaps * 0.55;
  }

  void main() {
    float away = length(cameraPosition - vPlace);
    float heap = billows(vPlace.xz);
    // The light falls from one side: compare with the heap a step toward it.
    float beside = billows(vPlace.xz + vec2(7.0, -5.0));
    float light = clamp((heap - beside) * 2.4, -1.0, 1.0);
    vec3 horizon = linearToOutputTexel(vec4(uFogColour, 1.0)).rgb;
    vec3 lit = linearToOutputTexel(vec4(uLit, 1.0)).rgb;
    vec3 colour = horizon * (0.9 + 0.2 * heap) * uShade;
    colour = mix(colour, lit, clamp(0.16 * smoothstep(0.35, 0.8, heap) + 0.16 * light, 0.0, 0.4));
    colour *= 1.0 + min(light, 0.0) * 0.1;
    #ifdef HAS_GAPS
    // Bright heaps with darker gaps between them, from the sea's own picture
    // at three sizes: red is how high the cloud stands, green its light.
    vec2 slide = vec2(0.8, 0.6) * uTime * uSpeed;
    vec2 broadHeaps = texture2D(uClouds, (vPlace.xz + slide * 1.1) / 430.0).rg;
    vec2 heaps = texture2D(uClouds, (vPlace.zx - slide * 0.7) / 157.0 + broadHeaps * 0.05).rg;
    vec2 puffs = texture2D(uClouds, (vPlace.xz + slide) / 61.0 + heaps * 0.04).rg;
    float bulk = rolling(vPlace.xz, uTime) * 0.5 + broadHeaps.r * 0.42 + heaps.r * 0.3 + puffs.r * 0.1;
    float sunny = 0.5 + (broadHeaps.g - 0.5) * 1.5 + (heaps.g - 0.5) * 1.1 + (puffs.g - 0.5) * 0.35 * smoothstep(420.0, 60.0, away);
    vec3 white = linearToOutputTexel(vec4(uWhite, 1.0)).rgb;
    vec3 gap = linearToOutputTexel(vec4(uGap, 1.0)).rgb;
    float brightness = clamp(dot(horizon, vec3(0.3333)) / 0.7, 0.35, 1.1);
    vec3 heaped = mix(mix(gap, white, 0.4), white * 1.06, smoothstep(0.22, 0.72, sunny));
    colour = mix(gap, heaped, smoothstep(0.42, 0.74, bulk + 0.12 * smoothstep(120.0, 700.0, away))) * brightness * uShade;
    #endif
    // Into the horizon's colour with the air, and at the rim, so no edge shows.
    float air = uFogDensity * away;
    float hidden = 1.0 - exp(-air * air);
    #ifdef HAS_GAPS
    hidden = min(hidden, ${FAR_HAZE_MOST.toFixed(2)});
    #endif
    float rim = smoothstep(${(MIST_RADIUS * 0.45).toFixed(1)}, ${(MIST_RADIUS * 0.97).toFixed(1)}, length(vPlace.xz - uCentre));
    colour = mix(colour, horizon, max(hidden, rim));
    float alpha = vCover;
    #ifdef IS_BANK
    // It eats into the land here and there, so no straight edge is left.
    alpha = uThickness * smoothstep(0.0, 0.5, vCover * 1.75 - heap * 1.25);
    // Thin where you are close to it or in it.
    alpha *= smoothstep(0.5, 9.0, away);
    // Seen flat a bank would be a hard line.
    alpha *= smoothstep(0.012, 0.09, abs(cameraPosition.y - vPlace.y) / away);
    #endif
    gl_FragColor = vec4(colour, alpha);
  }
`;

// Makes the sea for `map` (places.js). `fog` is the pond's own live fog
// ({ color, density }), so the sea follows the weather with it. Returns
// { group, update(seconds, litColour), setQuality(quality), dispose() }.
//
// `sea` is for a map that stands on cliffs high above the clouds, and may be
// left out (a pond's -around.js exports it as MIST_SEA): { level (metres the
// sea lies lower), halfWidth, halfDepth, middleZ (the block of cliffs the banks
// lie against), white, gap (the colours of its heaps and of what lies between
// them), paintClouds(THREE, quality) (makes the tiling picture of its heaps: red
// is height, green is light) }. Such a sea goes on under the map.
export function createMistSea(THREE, { map, fog, quality, sea = null }) {
  const group = new THREE.Group();
  group.name = "mist-sea";
  let land = { halfWidth: LAND_HALF_WIDTH, halfDepth: LAND_HALF_DEPTH, middleZ: LAND_MIDDLE_Z, bankScale: 1 };
  if (sea !== null) {
    group.position.y = -sea.level;
    land = { halfWidth: sea.halfWidth, halfDepth: sea.halfDepth, middleZ: sea.middleZ, bankScale: 3.4 };
  }
  const shared = {
    uFogColour: { value: fog.color },
    uFogDensity: { value: fog.density },
    uLit: { value: new THREE.Color("#ffffff") },
    uTime: { value: 0 },
    uGap: { value: new THREE.Color("#57b885") },
    uWhite: { value: new THREE.Color("#ffffff") },
    uCentre: { value: new THREE.Vector2(map.centre[0], map.centre[2]) },
  };
  const materials = [];
  let cloudPicture = null;
  if (sea !== null) {
    shared.uGap.value.set(sea.gap);
    shared.uWhite.value.set(sea.white);
    cloudPicture = sea.paintClouds(THREE, quality);
    shared.uClouds = { value: cloudPicture };
  }
  const geometries = [];

  // One of the sea's materials. `own` are its uniforms and `look` its flags.
  function makeMaterial(own, look, defines) {
    if (sea !== null) {
      defines.HAS_GAPS = 1;
    }
    const material = new THREE.ShaderMaterial(Object.assign({
      uniforms: Object.assign({}, shared, { uSpeed: { value: 1 }, uThickness: { value: 1 }, uShade: { value: 1 } }, own),
      vertexShader: MIST_VERTEX,
      fragmentShader: MIST_FRAGMENT,
      defines,
      fog: false,
    }, look));
    materials.push(material);
    return material;
  }

  // Rings of points round the map's middle. `rows`: [{ radius, height, cover }].
  function addRound(rows, material, order, name) {
    const positions = [];
    const covers = [];
    const indices = [];
    for (const row of rows) {
      for (let step = 0; step <= SEGMENTS; step += 1) {
        const angle = (step / SEGMENTS) * Math.PI * 2;
        positions.push(map.centre[0] + Math.cos(angle) * row.radius, row.height, map.centre[2] + Math.sin(angle) * row.radius);
        covers.push(row.cover);
      }
    }
    const across = SEGMENTS + 1;
    for (let row = 0; row < rows.length - 1; row += 1) {
      for (let step = 0; step < SEGMENTS; step += 1) {
        const first = row * across + step;
        indices.push(first, first + 1, first + across, first + 1, first + across + 1, first + across);
      }
    }
    addMesh(positions, covers, indices, material, order, name);
  }

  // Puts a mesh of these points in the group.
  function addMesh(positions, covers, indices, material, order, name) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
    geometry.setAttribute("cover", new THREE.BufferAttribute(new Float32Array(covers), 1));
    geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(indices), 1));
    geometries.push(geometry);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.renderOrder = order;
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  }

  // The bank over the edge of the land follows its rounded square.
  function addBank(bank) {
    const shares = [
      { share: 0.7, cover: 0 }, { share: 0.85, cover: 0.4 }, { share: 0.98, cover: 1 },
      { share: 1.1, cover: 1 }, { share: 1.45, cover: 0.5 }, { share: 2, cover: 0 },
    ];
    const positions = [];
    const covers = [];
    const indices = [];
    for (const row of shares) {
      for (let step = 0; step <= SEGMENTS; step += 1) {
        const angle = (step / SEGMENTS) * Math.PI * 2;
        const cosine = Math.cos(angle);
        const sine = Math.sin(angle);
        const square = Math.pow(Math.pow(Math.abs(cosine), 5) + Math.pow(Math.abs(sine), 5), -0.2);
        positions.push(cosine * square * land.halfWidth * row.share, OUTER_HEIGHT + bank.height * land.bankScale, land.middleZ + sine * square * land.halfDepth * row.share);
        covers.push(row.cover);
      }
    }
    const across = SEGMENTS + 1;
    for (let row = 0; row < shares.length - 1; row += 1) {
      for (let step = 0; step < SEGMENTS; step += 1) {
        const first = row * across + step;
        indices.push(first, first + 1, first + across, first + 1, first + across + 1, first + across);
      }
    }
    const material = makeMaterial(
      { uSpeed: { value: bank.speed }, uThickness: { value: bank.thickness }, uShade: { value: 1.02 } },
      { transparent: true, depthWrite: false, side: THREE.DoubleSide },
      { IS_BANK: 1 },
    );
    return addMesh(positions, covers, indices, material, 1.6 + bank.height * 0.01, "mist-bank");
  }

  const reach = map.reach;
  const solidFrom = reach * 1.15;
  if (sea === null) {
    const solid = makeMaterial({}, { side: THREE.DoubleSide }, {});
    addRound([
      { radius: solidFrom, height: OUTER_HEIGHT, cover: 1 },
      { radius: solidFrom + (MIST_RADIUS - solidFrom) * 0.12, height: OUTER_HEIGHT, cover: 1 },
      { radius: MIST_RADIUS * 0.5, height: OUTER_HEIGHT, cover: 1 },
      { radius: MIST_RADIUS, height: OUTER_HEIGHT, cover: 1 },
    ], solid, 0, "mist-solid");
    const thin = makeMaterial({}, { side: THREE.DoubleSide, transparent: true, depthWrite: false }, {});
    addRound([
      { radius: reach * 0.8, height: INNER_HEIGHT, cover: 0 },
      { radius: reach * 0.98, height: (INNER_HEIGHT + OUTER_HEIGHT) / 2, cover: 0.6 },
      { radius: solidFrom, height: OUTER_HEIGHT, cover: 1 },
    ], thin, 1.5, "mist-thin");
  } else {
    const rolling = makeMaterial({}, { side: THREE.DoubleSide }, { IS_ROLLING: 1 });
    const rows = [{ radius: 0.01, height: OUTER_HEIGHT, cover: 1 }];
    for (let ring = 0; ring <= ROLL_RINGS; ring += 1) {
      const along = ring / ROLL_RINGS;
      rows.push({ radius: 40 + (MIST_RADIUS - 40) * (0.22 * along + 0.78 * along * along * along), height: OUTER_HEIGHT, cover: 1 });
    }
    addRound(rows, rolling, 0, "mist-solid");
  }
  // From below it is the shaded side of the cloud, bulging down round the pond.
  const under = makeMaterial({ uShade: { value: 0.93 } }, { side: THREE.DoubleSide }, {});
  addRound([
    { radius: 0.01, height: UNDER_DEEPEST, cover: 1 },
    { radius: reach * 0.5, height: UNDER_DEEPEST * 0.93, cover: 1 },
    { radius: reach * 0.9, height: UNDER_DEEPEST * 0.72, cover: 1 },
    { radius: reach * 1.3, height: UNDER_DEEPEST * 0.42, cover: 1 },
    { radius: reach * 1.8, height: UNDER_DEEPEST * 0.17, cover: 1 },
    { radius: reach * 2.6, height: UNDER_HEIGHT, cover: 1 },
    { radius: MIST_RADIUS, height: UNDER_HEIGHT, cover: 1 },
  ], under, 0, "mist-under");
  const banks = BANKS.map(addBank);

  // Low draws one bank and plainer heaps.
  function setQuality(nextQuality) {
    const isLow = nextQuality === "low";
    banks.forEach((bank, index) => {
      bank.visible = index === 0 || !isLow;
    });
    for (const material of materials) {
      const hadWisps = material.defines.HAS_WISPS === 1;
      if (isLow) {
        delete material.defines.HAS_WISPS;
      } else {
        material.defines.HAS_WISPS = 1;
      }
      if (hadWisps === isLow) {
        material.needsUpdate = true;
      }
    }
  }
  setQuality(quality);

  return {
    group,
    // Drifts the cloud to `seconds` (held still for reduced motion) and takes
    // on the fog's thickness now and the colour of the light on the heaps.
    update(seconds, litColour) {
      shared.uTime.value = seconds;
      shared.uFogDensity.value = fog.density;
      shared.uLit.value.copy(litColour);
    },
    setQuality,
    dispose() {
      for (const geometry of geometries) {
        geometry.dispose();
      }
      for (const material of materials) {
        material.dispose();
      }
      if (cloudPicture !== null) {
        cloudPicture.dispose();
      }
    },
  };
}

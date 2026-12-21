// Fishing: the three ponds as 3D scenery (water, sky, bank, shore, props, light).
//
// Every pond is built from code and is an original stylised place (no pictures
// are used): a sky dome, a wavy water shader, a flat bank with a hole for the
// water, instanced trees and rocks, a few landmarks and hazy ridges far behind.
// Only the mood and palette are shared with the game's places. All sizes are in metres. The camera
// stands at about (0, 1.7, 0.2) looking toward -z; the bobber lands 8 to 12 m
// out. Colours come from art.md.
//
// Only names from the vendored Three.js build are used (see
// main-site/vendor/three/README.md): no Fog class (a plain fog object is
// used), no DirectionalLight, no LatheGeometry.

import { disposeObjectTree, seededRandom } from "./fish-models.js";

export const WATER_LEVEL = -0.2;
const RIPPLE_SLOTS = 10;

/* ------------------------------------------------------------------ */
/* Pond settings                                                        */
/* ------------------------------------------------------------------ */

const POND_SETTINGS = {
  edz: {
    seed: 11,
    zenith: "#a9bccb", horizon: "#c9d6df", fogColour: "#b8c9d6", fogNear: 20, fogFar: 140,
    waterDeep: "#243d3b", waterShallow: "#3f5e56", waterSky: "#9fb3bd", waterGlow: "#000000", waterSheen: "#4d6b63",
    sheenAmount: 0.0, glowAmount: 0.0,
    ground: "#3f5a3a", mud: "#4a4034",
    hemisphereSky: "#c9d6df", hemisphereGround: "#3f5a3a", hemisphereIntensity: 1.25,
    sunColour: "#fff1dc", sunPosition: [-40, 60, -30], sunIntensity: 2.2,
    glowColour: "#ffffff", glowDirection: [-0.6, 0.45, -0.65], glowStrength: 0.0, ridgeColour: "#51705a",
  },
  nessus: {
    seed: 23,
    zenith: "#7fe0c0", horizon: "#b8f2dd", fogColour: "#7fe0c0", fogNear: 15, fogFar: 110,
    waterDeep: "#4f9c8a", waterShallow: "#8ccbbb", waterSky: "#bff0de", waterGlow: "#7fe8c8", waterSheen: "#e4fff6",
    sheenAmount: 0.18, glowAmount: 0.35,
    ground: "#55705a", mud: "#5b7a5f", foliage: ["#d9703a", "#7a3b2a"],
    hemisphereSky: "#a8f0d8", hemisphereGround: "#55705a", hemisphereIntensity: 1.35,
    sunColour: "#dff6ff", sunPosition: [30, 70, -50], sunIntensity: 1.8,
    glowColour: "#e8fff6", glowDirection: [0.5, 0.5, -0.7], glowStrength: 0.5, ridgeColour: "#3f8a72",
  },
  "throne-world": {
    seed: 37,
    zenith: "#6f8a5a", horizon: "#9bd0a0", fogColour: "#9bd0a0", fogNear: 10, fogFar: 90,
    waterDeep: "#1f2a1c", waterShallow: "#34411f", waterSky: "#9bd0a0", waterGlow: "#000000", waterSheen: "#7c8a2e",
    sheenAmount: 0.45, glowAmount: 0.0,
    ground: "#4a5424", mud: "#2f3320",
    hemisphereSky: "#b5d9a8", hemisphereGround: "#3a3a2a", hemisphereIntensity: 1.2,
    sunColour: "#e0a040", sunPosition: [-60, 14, -80], sunIntensity: 2.0,
    glowColour: "#e0a040", glowDirection: [-0.85, 0.06, -0.5], glowStrength: 0.9, ridgeColour: "#3a4a24",
  },
};

// Returns how many of something to make for a quality level (low, medium, high).
function countFor(quality, high) {
  if (quality === "low") {
    return Math.max(2, Math.round(high * 0.4));
  }
  if (quality === "medium") {
    return Math.round(high * 0.7);
  }
  return high;
}

// A pond's settings, with the pond-id fallback to the first pond.
function settingsFor(pondId) {
  const found = POND_SETTINGS[pondId];
  if (found === undefined) {
    return POND_SETTINGS.edz;
  }
  return found;
}

/* ------------------------------------------------------------------ */
/* Geometry helpers                                                     */
/* ------------------------------------------------------------------ */

// Joins several indexed geometries into one (position, normal and colour),
// so a tree or boulder can be drawn as one instanced mesh.
function mergeGeometries(THREE, geometries) {
  let vertexCount = 0;
  let indexCount = 0;
  for (const geometry of geometries) {
    vertexCount = vertexCount + geometry.getAttribute("position").count;
    if (geometry.index === null) {
      indexCount = indexCount + geometry.getAttribute("position").count;
    } else {
      indexCount = indexCount + geometry.index.count;
    }
  }
  const positions = new Float32Array(vertexCount * 3);
  const normals = new Float32Array(vertexCount * 3);
  const colours = new Float32Array(vertexCount * 3);
  const indices = new Uint32Array(indexCount);
  let vertexOffset = 0;
  let indexOffset = 0;
  for (const geometry of geometries) {
    const position = geometry.getAttribute("position");
    const normal = geometry.getAttribute("normal");
    const colour = geometry.getAttribute("color");
    positions.set(position.array, vertexOffset * 3);
    normals.set(normal.array, vertexOffset * 3);
    if (colour !== undefined) {
      colours.set(colour.array, vertexOffset * 3);
    } else {
      colours.fill(1, vertexOffset * 3, (vertexOffset + position.count) * 3);
    }
    let geometryIndexCount = position.count;
    if (geometry.index === null) {
      for (let index = 0; index < position.count; index += 1) {
        indices[indexOffset + index] = index + vertexOffset;
      }
    } else {
      geometryIndexCount = geometry.index.count;
      for (let index = 0; index < geometry.index.count; index += 1) {
        indices[indexOffset + index] = geometry.index.array[index] + vertexOffset;
      }
    }
    vertexOffset = vertexOffset + position.count;
    indexOffset = indexOffset + geometryIndexCount;
    geometry.dispose();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  merged.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  merged.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  merged.setIndex(new THREE.BufferAttribute(indices, 1));
  return merged;
}

// Paints a whole geometry one colour (as vertex colours).
function paintGeometry(THREE, geometry, colourText) {
  const colour = new THREE.Color(colourText);
  const count = geometry.getAttribute("position").count;
  const colours = new Float32Array(count * 3);
  for (let index = 0; index < count; index += 1) {
    colours[index * 3] = colour.r;
    colours[index * 3 + 1] = colour.g;
    colours[index * 3 + 2] = colour.b;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  return geometry;
}

// A lumpy boulder: a subdivided icosahedron with randomly pushed points,
// grey below and a cap colour on top (baked into vertex colours).
function makeBoulderGeometry(THREE, random, rockColour, capColour, capStart) {
  const geometry = new THREE.IcosahedronGeometry(1, 2);
  const position = geometry.getAttribute("position");
  const rock = new THREE.Color(rockColour);
  const cap = new THREE.Color(capColour);
  const colours = new Float32Array(position.count * 3);
  const pushed = new Map();
  const scratch = new THREE.Color();
  for (let index = 0; index < position.count; index += 1) {
    const key = position.getX(index).toFixed(3) + "," + position.getY(index).toFixed(3) + "," + position.getZ(index).toFixed(3);
    if (!pushed.has(key)) {
      pushed.set(key, 0.82 + random() * 0.36);
    }
    const amount = pushed.get(key);
    const pointX = position.getX(index) * amount;
    const pointY = position.getY(index) * amount * 0.78;
    const pointZ = position.getZ(index) * amount;
    position.setXYZ(index, pointX, pointY, pointZ);
    const heightUnit = (pointY + 0.8) / 1.6;
    const capBlend = Math.min(Math.max((heightUnit - capStart) / 0.15, 0), 1);
    scratch.copy(rock).lerp(cap, capBlend);
    scratch.multiplyScalar(0.85 + random() * 0.2);
    colours[index * 3] = scratch.r;
    colours[index * 3 + 1] = scratch.g;
    colours[index * 3 + 2] = scratch.b;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  geometry.computeVertexNormals();
  return mergeGeometries(THREE, [geometry]);
}

// One spruce: a short trunk and three stacked cones, about 6 m tall at scale 1.
function makeSpruceGeometry(THREE, foliageColour, trunkColour) {
  const parts = [];
  const trunk = new THREE.CylinderGeometry(0.15, 0.22, 1.2, 6);
  trunk.translate(0, 0.6, 0);
  parts.push(paintGeometry(THREE, trunk, trunkColour));
  const rows = [[1.15, 2.4, 1.0], [0.9, 2.2, 2.2], [0.62, 2.0, 3.5]];
  for (const row of rows) {
    const cone = new THREE.ConeGeometry(row[0], row[1], 8);
    cone.translate(0, row[2] + row[1] * 0.35, 0);
    parts.push(paintGeometry(THREE, cone, foliageColour));
  }
  return mergeGeometries(THREE, parts);
}

// Places many copies of one geometry. Each item is
// { x, y, z, sx, sy, sz, rotation, colour }. Returns the InstancedMesh.
function placeInstances(THREE, parent, geometry, material, items) {
  const mesh = new THREE.InstancedMesh(geometry, material, items.length);
  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const position = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const colour = new THREE.Color();
  for (let index = 0; index < items.length; index += 1) {
    const item = items[index];
    position.set(item.x, item.y, item.z);
    scale.set(item.sx, item.sy, item.sz);
    euler.set(0, item.rotation, 0);
    quaternion.setFromEuler(euler);
    matrix.compose(position, quaternion, scale);
    mesh.setMatrixAt(index, matrix);
    colour.set(item.colour);
    mesh.setColorAt(index, colour);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor !== null) {
    mesh.instanceColor.needsUpdate = true;
  }
  mesh.frustumCulled = false;
  parent.add(mesh);
  return mesh;
}

// A soft cloud-like texture drawn into a canvas (for mist and haze).
function makeMistTexture(THREE, random) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const context = canvas.getContext("2d");
  context.clearRect(0, 0, 256, 256);
  for (let blob = 0; blob < 60; blob += 1) {
    const centreX = random() * 256;
    const centreY = random() * 256;
    const radius = 22 + random() * 46;
    for (const shiftX of [-256, 0, 256]) {
      const gradient = context.createRadialGradient(centreX + shiftX, centreY, 0, centreX + shiftX, centreY, radius);
      gradient.addColorStop(0, "rgba(255,255,255,0.22)");
      gradient.addColorStop(1, "rgba(255,255,255,0)");
      context.fillStyle = gradient;
      context.fillRect(0, 0, 256, 256);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/* ------------------------------------------------------------------ */
/* Sky, water and ground                                                */
/* ------------------------------------------------------------------ */

// The sky: a big inside-out sphere with a horizon-to-zenith gradient and an
// optional soft glow in one direction (a sun, or the Throne World's sunset).
function makeSkyDome(THREE, settings) {
  const direction = new THREE.Vector3(settings.glowDirection[0], settings.glowDirection[1], settings.glowDirection[2]).normalize();
  const material = new THREE.ShaderMaterial({
    uniforms: {
      zenithColour: { value: new THREE.Color(settings.zenith) },
      horizonColour: { value: new THREE.Color(settings.horizon) },
      glowColour: { value: new THREE.Color(settings.glowColour) },
      glowDirection: { value: direction },
      glowStrength: { value: settings.glowStrength },
    },
    vertexShader: "varying vec3 vDirection; void main() { vDirection = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "uniform vec3 zenithColour; uniform vec3 horizonColour; uniform vec3 glowColour; uniform vec3 glowDirection; uniform float glowStrength; varying vec3 vDirection; void main() { float up = clamp(vDirection.y, 0.0, 1.0); vec3 colour = mix(horizonColour, zenithColour, smoothstep(0.0, 0.7, up)); float towards = max(dot(normalize(vDirection), glowDirection), 0.0); colour += glowColour * (pow(towards, 6.0) * 0.45 + pow(towards, 40.0) * 0.5) * glowStrength; gl_FragColor = vec4(colour, 1.0); }",
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(900, 64, 40), material);
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  return dome;
}

// The water: a wavy plane with a depth colour, a sky-tinted sheen, sun glitter,
// optional glow and moss sheen, up to RIPPLE_SLOTS ripple rings and its own fog.
function makeWater(THREE, settings, quality, fogSettings) {
  const rippleCentres = [];
  const rippleAges = [];
  const rippleStrengths = [];
  for (let index = 0; index < RIPPLE_SLOTS; index += 1) {
    rippleCentres.push(new THREE.Vector2(0, 0));
    rippleAges.push(99);
    rippleStrengths.push(0);
  }
  let waveHeight = 0.035;
  if (quality === "low") {
    waveHeight = 0;
  }
  const uniforms = {
    uTime: { value: 0 },
    uWave: { value: waveHeight },
    uDeep: { value: new THREE.Color(settings.waterDeep) },
    uShallow: { value: new THREE.Color(settings.waterShallow) },
    uSky: { value: new THREE.Color(settings.waterSky) },
    uGlow: { value: new THREE.Color(settings.waterGlow) },
    uGlowAmount: { value: settings.glowAmount },
    uSheen: { value: new THREE.Color(settings.waterSheen) },
    uSheenAmount: { value: settings.sheenAmount },
    uSunDirection: { value: new THREE.Vector3(settings.sunPosition[0], settings.sunPosition[1], settings.sunPosition[2]).normalize() },
    uSunColour: { value: new THREE.Color(settings.sunColour) },
    uFogColour: { value: fogSettings.color.clone() },
    uFogNear: { value: fogSettings.near },
    uFogFar: { value: fogSettings.far },
    uRippleCentre: { value: rippleCentres },
    uRippleAge: { value: rippleAges },
    uRippleStrength: { value: rippleStrengths },
  };
  const vertexShader = [
    "uniform float uTime; uniform float uWave;",
    "varying vec3 vWorld; varying vec3 vNormal;",
    "void main() {",
    "  vec3 base = (modelMatrix * vec4(position, 1.0)).xyz;",
    "  float scale = 1.0 - smoothstep(30.0, 70.0, length(base.xz));",
    "  float height = (sin(base.x * 0.55 + uTime * 0.8) + sin(base.z * 0.7 + uTime * 0.6) * 0.8 + sin((base.x + base.z) * 1.3 + uTime * 1.3) * 0.35) * uWave * scale;",
    "  float slopeX = (cos(base.x * 0.55 + uTime * 0.8) * 0.55 + cos((base.x + base.z) * 1.3 + uTime * 1.3) * 0.45) * uWave * scale;",
    "  float slopeZ = (cos(base.z * 0.7 + uTime * 0.6) * 0.56 + cos((base.x + base.z) * 1.3 + uTime * 1.3) * 0.45) * uWave * scale;",
    "  vNormal = normalize(vec3(-slopeX, 1.0, -slopeZ));",
    "  base.y += height;",
    "  vWorld = base;",
    "  gl_Position = projectionMatrix * viewMatrix * vec4(base, 1.0);",
    "}",
  ].join("\n");
  const fragmentShader = [
    "uniform float uTime; uniform vec3 uDeep; uniform vec3 uShallow; uniform vec3 uSky; uniform vec3 uGlow; uniform float uGlowAmount;",
    "uniform vec3 uSheen; uniform float uSheenAmount; uniform vec3 uSunDirection; uniform vec3 uSunColour;",
    "uniform vec3 uFogColour; uniform float uFogNear; uniform float uFogFar;",
    "uniform vec2 uRippleCentre[" + RIPPLE_SLOTS + "]; uniform float uRippleAge[" + RIPPLE_SLOTS + "]; uniform float uRippleStrength[" + RIPPLE_SLOTS + "];",
    "varying vec3 vWorld; varying vec3 vNormal;",
    "float hash(vec2 point) { return fract(sin(dot(point, vec2(127.1, 311.7))) * 43758.5453); }",
    "float noise(vec2 point) { vec2 cell = floor(point); vec2 blend = fract(point); blend = blend * blend * (3.0 - 2.0 * blend); return mix(mix(hash(cell), hash(cell + vec2(1.0, 0.0)), blend.x), mix(hash(cell + vec2(0.0, 1.0)), hash(cell + vec2(1.0, 1.0)), blend.x), blend.y); }",
    "void main() {",
    "  vec3 viewDirection = normalize(cameraPosition - vWorld);",
    "  vec3 normal = normalize(vNormal);",
    "  float fresnel = pow(1.0 - max(dot(normal, viewDirection), 0.0), 3.0);",
    "  float distanceFromCamera = length(vWorld - cameraPosition);",
    "  vec3 colour = mix(uShallow, uDeep, smoothstep(2.0, 26.0, distanceFromCamera));",
    "  colour = mix(colour, uSky, clamp(fresnel * 0.85 + 0.12, 0.0, 1.0));",
    "  float swirl = noise(vWorld.xz * 0.35 + vec2(uTime * 0.03, -uTime * 0.02)) * 0.6 + noise(vWorld.xz * 0.9 - vec2(uTime * 0.05, uTime * 0.03)) * 0.4;",
    "  colour += uGlow * uGlowAmount * (0.4 + swirl * 0.6) * 0.5;",
    "  colour = mix(colour, uSheen, smoothstep(0.52, 0.85, swirl) * uSheenAmount);",
    "  vec3 halfVector = normalize(viewDirection + uSunDirection);",
    "  float glitter = pow(max(dot(normal, halfVector), 0.0), 140.0) * (0.5 + noise(vWorld.xz * 3.0 + uTime) * 0.8);",
    "  colour += uSunColour * glitter * 0.9;",
    "  for (int slot = 0; slot < " + RIPPLE_SLOTS + "; slot++) {",
    "    float strength = uRippleStrength[slot];",
    "    if (strength > 0.0) {",
    "      float age = uRippleAge[slot];",
    "      float gap = length(vWorld.xz - uRippleCentre[slot]);",
    "      float radius = age * 1.5 + 0.08;",
    "      float ring = exp(-pow((gap - radius) * 7.0, 2.0)) + 0.55 * exp(-pow((gap - radius * 0.62) * 9.0, 2.0));",
    "      float fade = clamp(1.0 - age / 2.8, 0.0, 1.0);",
    "      colour += vec3(0.9, 1.0, 1.0) * ring * strength * fade * 0.55;",
    "    }",
    "  }",
    "  float fogAmount = smoothstep(uFogNear, uFogFar, distanceFromCamera);",
    "  colour = mix(colour, uFogColour, fogAmount);",
    "  gl_FragColor = vec4(colour, 1.0);",
    "}",
  ].join("\n");
  const material = new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader });
  let segmentsX = 64;
  let segmentsZ = 56;
  if (quality === "low") {
    segmentsX = 8;
    segmentsZ = 8;
  } else if (quality === "medium") {
    segmentsX = 48;
    segmentsZ = 40;
  }
  const geometry = new THREE.PlaneGeometry(300, 240, segmentsX, segmentsZ);
  geometry.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(0, WATER_LEVEL, -110);
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}

// The land: a big flat slab with an oval hole where the water is. The slab is
// a single flat colour; mud patches and grass tufts are added on top.
function makeGround(THREE, settings, random) {
  const shape = new THREE.Shape();
  shape.moveTo(-230, -30);
  shape.lineTo(230, -30);
  shape.lineTo(230, 240);
  shape.lineTo(-230, 240);
  shape.closePath();
  const hole = new THREE.Shape();
  const points = 44;
  for (let index = 0; index < points; index += 1) {
    const angle = (index / points) * Math.PI * 2;
    const wobble = 1 + Math.sin(angle * 3 + settings.seed) * 0.05 + Math.sin(angle * 7 + settings.seed * 2) * 0.025;
    const pointX = Math.cos(angle) * 40 * wobble;
    const pointY = 2.4 + 22 + Math.sin(angle) * 22 * wobble;
    if (index === 0) {
      hole.moveTo(pointX, pointY);
    } else {
      hole.lineTo(pointX, pointY);
    }
  }
  hole.closePath();
  shape.holes.push(hole);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.5, bevelEnabled: false, curveSegments: 1 });
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, -0.5, 0);
  const material = new THREE.MeshStandardMaterial({ color: settings.ground, roughness: 1, metalness: 0 });
  const mesh = new THREE.Mesh(geometry, material);
  return mesh;
}

// The bank runs from under the camera (z 0.2) to the wet strip at the
// water's edge (z about -2.4). Flat decals closer than BANK_DECAL_NEAR sit
// almost under the lens and blow up into shapes you can't make out, so
// mud, leaves and scrap stay between it and the water.
const BANK_DECAL_NEAR = -1.05;
const BANK_DECAL_DEPTH = 1.2;
const LEAVES_PER_PATCH = 6;

// Patches of mud and bare ground on the bank (flat dark discs just above the grass).
function addMudPatches(THREE, parent, settings, random, count) {
  const material = new THREE.MeshStandardMaterial({ color: settings.mud, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const geometry = new THREE.CircleGeometry(1, 14);
  geometry.rotateX(-Math.PI / 2);
  const items = [];
  for (let index = 0; index < count; index += 1) {
    const edgeBias = random();
    items.push({
      x: (random() - 0.5) * 20, y: 0.01, z: BANK_DECAL_NEAR - random() * BANK_DECAL_DEPTH,
      sx: Math.min(0.7, 0.3 + random() * 0.8 * (1 + edgeBias)), sy: 1, sz: Math.min(0.3, 0.18 + random() * 0.5), rotation: random() * 3, colour: "#ffffff",
    });
  }
  placeInstances(THREE, parent, geometry, material, items);
}

// A few orange leaf patches and rust-coloured scrap pieces on the bank, for
// ponds whose settings list foliage colours (Nessus).
function addAutumnBank(THREE, parent, settings, random, quality) {
  const leafGeometry = new THREE.CircleGeometry(1, 10);
  leafGeometry.rotateX(-Math.PI / 2);
  const leafMaterial = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 1, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const leaves = [];
  const leafCount = countFor(quality, 14);
  for (let index = 0; index < leafCount; index += 1) {
    let colour = settings.foliage[0];
    if (random() < 0.35) {
      colour = settings.foliage[1];
    }
    const centreX = (random() - 0.5) * 22;
    const centreZ = BANK_DECAL_NEAR - random() * BANK_DECAL_DEPTH;
    const size = 0.15 + random() * 0.2;
    const depth = 0.1 + random() * 0.15;
    const turn = random() * 3;
    // Each patch is a little scatter of single leaves, not one big disc.
    for (let leaf = 0; leaf < LEAVES_PER_PATCH; leaf += 1) {
      const angle = leaf * 2.4 + turn;
      const reach = 0.35 + (leaf % 3) * 0.3;
      leaves.push({
        x: centreX + Math.cos(angle) * size * reach, y: 0.015, z: Math.min(centreZ + Math.sin(angle) * depth * reach, BANK_DECAL_NEAR),
        sx: 0.05 + (leaf % 2) * 0.02, sy: 1, sz: 0.03 + (leaf % 3) * 0.008, rotation: turn + leaf * 1.3, colour,
      });
    }
  }
  placeInstances(THREE, parent, leafGeometry, leafMaterial, leaves);
  const scrapGeometry = new THREE.BoxGeometry(0.5, 0.12, 0.28);
  const scrapMaterial = new THREE.MeshStandardMaterial({ color: settings.foliage[1], roughness: 0.8, metalness: 0.3 });
  const scrapCount = countFor(quality, 5);
  for (let index = 0; index < scrapCount; index += 1) {
    const piece = new THREE.Mesh(scrapGeometry, scrapMaterial);
    const size = 0.5 + random() * 0.6;
    piece.scale.set(size, size, size);
    let pointX = (random() - 0.5) * 16;
    // Keep scrap off to the sides, clear of the rod and the landed fish.
    if (Math.abs(pointX) < 2) {
      pointX = pointX + Math.sign(pointX) * 2;
    }
    piece.position.set(pointX, 0.05, BANK_DECAL_NEAR - 0.1 - random() * (BANK_DECAL_DEPTH - 0.2));
    piece.rotation.set((random() - 0.5) * 0.3, random() * 3, (random() - 0.5) * 0.3);
    parent.add(piece);
  }
}

// Small grass tufts and pebbles on the bank.
function addBankDetail(THREE, parent, settings, random, quality) {
  const tuftGeometry = new THREE.ConeGeometry(0.03, 0.18, 4);
  tuftGeometry.translate(0, 0.09, 0);
  const tuftMaterial = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 1 });
  const base = new THREE.Color(settings.ground);
  const items = [];
  const count = countFor(quality, 220);
  for (let index = 0; index < count; index += 1) {
    const shade = base.clone().multiplyScalar(0.8 + random() * 0.6);
    items.push({
      x: (random() - 0.5) * 24, y: 0, z: 1.4 - random() * 4.2,
      sx: 0.7 + random() * 1.4, sy: 0.5 + random() * 1.4, sz: 0.7 + random() * 1.4, rotation: random() * 6, colour: "#" + shade.getHexString(),
    });
  }
  placeInstances(THREE, parent, tuftGeometry, tuftMaterial, items);
  const pebbleGeometry = new THREE.IcosahedronGeometry(0.08, 0);
  pebbleGeometry.scale(1, 0.6, 1);
  const pebbleMaterial = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.9 });
  const pebbles = [];
  for (let index = 0; index < countFor(quality, 60); index += 1) {
    const grey = 0.45 + random() * 0.3;
    pebbles.push({
      x: (random() - 0.5) * 12, y: 0.02, z: -1.3 - random() * 1.6,
      sx: 0.6 + random() * 1.8, sy: 1, sz: 0.6 + random() * 1.8, rotation: random() * 6,
      colour: "#" + new THREE.Color(grey, grey * 0.97, grey * 0.9).getHexString(),
    });
  }
  placeInstances(THREE, parent, pebbleGeometry, pebbleMaterial, pebbles);
}

// The far backdrop: layered, hazy ridge silhouettes drawn by a small shader
// and tinted toward the fog, hung far behind the shore so the horizon has depth.
function makeBackdrop(THREE, settings) {
  const uniforms = {
    ridgeColour: { value: new THREE.Color(settings.ridgeColour) },
    fogColour: { value: new THREE.Color(settings.fogColour) },
    seed: { value: settings.seed },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: [
      "uniform vec3 ridgeColour; uniform vec3 fogColour; uniform float seed; varying vec2 vUv;",
      "float ridge(float position, float scale, float offset) { return 0.5 + 0.28 * sin(position * scale + offset) + 0.16 * sin(position * scale * 2.3 + offset * 1.7) + 0.08 * sin(position * scale * 5.1 + offset * 2.9); }",
      "void main() {",
      "  vec3 colour = fogColour;",
      "  float alpha = 0.0;",
      "  for (int layer = 0; layer < 3; layer++) {",
      "    float depth = float(layer);",
      "    float height = 0.22 + depth * 0.1 + ridge(vUv.x * 6.0, 1.0 + depth * 0.6, seed + depth * 9.0) * (0.34 - depth * 0.07);",
      "    if (vUv.y < height) {",
      "      colour = mix(ridgeColour, fogColour, 0.78 - depth * 0.22);",
      "      alpha = 1.0;",
      "    }",
      "  }",
      "  alpha *= smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);",
      "  gl_FragColor = vec4(colour, alpha * 0.95);",
      "}",
    ].join("\n"),
    transparent: true,
    depthWrite: false,
    fog: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(560, 150), material);
  mesh.position.set(0, 40, -270);
  mesh.renderOrder = -8;
  mesh.frustumCulled = false;
  return mesh;
}

/* ------------------------------------------------------------------ */
/* Prop builders, one per pond                                          */
/* ------------------------------------------------------------------ */

// Instanced spruces scattered over a region, each tinted a little differently.
function scatterTrees(THREE, parent, geometry, material, random, options) {
  const items = [];
  const base = new THREE.Color(options.colour);
  for (let index = 0; index < options.count; index += 1) {
    const side = random();
    let pointX = (random() - 0.5) * 2 * options.spreadX;
    if (options.edgeBias === true) {
      let sign = 1;
      if (side < 0.5) {
        sign = -1;
      }
      pointX = sign * (options.innerX + random() * (options.spreadX - options.innerX));
    }
    const pointZ = options.nearZ - random() * (options.nearZ - options.farZ);
    const size = options.minimumSize + random() * (options.maximumSize - options.minimumSize);
    const shade = base.clone().multiplyScalar(0.75 + random() * 0.5);
    items.push({ x: pointX, y: -0.05, z: pointZ, sx: size, sy: size * (0.9 + random() * 0.4), sz: size, rotation: random() * 6, colour: "#" + shade.getHexString() });
  }
  return placeInstances(THREE, parent, geometry, material, items);
}

// Boulders along the water's edge and on the bank.
function scatterBoulders(THREE, parent, geometry, material, random, options) {
  const items = [];
  const base = new THREE.Color(options.colour);
  for (let index = 0; index < options.count; index += 1) {
    let sign = 1;
    if (random() < 0.5) {
      sign = -1;
    }
    const pointX = sign * (options.innerX + random() * (options.outerX - options.innerX));
    const pointZ = options.nearZ - random() * (options.nearZ - options.farZ);
    const size = options.minimumSize + random() * (options.maximumSize - options.minimumSize);
    const shade = base.clone().multiplyScalar(0.8 + random() * 0.35);
    items.push({ x: pointX, y: size * 0.2 + options.lift, z: pointZ, sx: size * (0.9 + random() * 0.6), sy: size * (0.7 + random() * 0.6), sz: size * (0.9 + random() * 0.5), rotation: random() * 6, colour: "#" + shade.getHexString() });
  }
  return placeInstances(THREE, parent, geometry, material, items);
}

// The Outskirts pond: spruces, mossy boulders, an old stone tower with a rusty
// antenna, small blue houses, a rusty pylon and a huge pale sphere low in the sky.
function buildEdzProps(THREE, parent, settings, random, quality, extras) {
  const treeGeometry = makeSpruceGeometry(THREE, "#ffffff", "#5a4030");
  const treeMaterial = new THREE.MeshStandardMaterial({ color: "#ffffff", vertexColors: true, roughness: 0.95 });
  scatterTrees(THREE, parent, treeGeometry, treeMaterial, random, { count: countFor(quality, 130), colour: "#2c4430", spreadX: 95, innerX: 22, edgeBias: true, nearZ: -12, farZ: -52, minimumSize: 1.4, maximumSize: 3.4 });
  scatterTrees(THREE, parent, treeGeometry, treeMaterial, random, { count: countFor(quality, 70), colour: "#2c4430", spreadX: 110, innerX: 0, edgeBias: false, nearZ: -50, farZ: -64, minimumSize: 2.2, maximumSize: 3.8 });
  scatterTrees(THREE, parent, treeGeometry, treeMaterial, random, { count: countFor(quality, 12), colour: "#335236", spreadX: 18, innerX: 9, edgeBias: true, nearZ: -2, farZ: -9, minimumSize: 0.9, maximumSize: 1.6 });
  const boulderGeometry = makeBoulderGeometry(THREE, random, "#9a9a8c", "#5d7a45", 0.62);
  const boulderMaterial = new THREE.MeshStandardMaterial({ color: "#ffffff", vertexColors: true, roughness: 0.95 });
  scatterBoulders(THREE, parent, boulderGeometry, boulderMaterial, random, { count: countFor(quality, 22), colour: "#ffffff", innerX: 5, outerX: 30, nearZ: -3.5, farZ: -42, minimumSize: 0.6, maximumSize: 2.4, lift: -0.15 });
  scatterBoulders(THREE, parent, boulderGeometry, boulderMaterial, random, { count: countFor(quality, 8), colour: "#ffffff", innerX: 4, outerX: 12, nearZ: 0, farZ: -2.4, minimumSize: 0.3, maximumSize: 0.8, lift: 0 });
  const stone = new THREE.MeshStandardMaterial({ color: "#9a9a8c", roughness: 0.95 });
  const slate = new THREE.MeshStandardMaterial({ color: "#555b62", roughness: 0.9 });
  const rust = new THREE.MeshStandardMaterial({ color: "#8a4a2e", roughness: 0.8, metalness: 0.2 });
  const tower = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(5, 18, 5), stone);
  shaft.position.y = 9;
  const band = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.6, 5.4), new THREE.MeshStandardMaterial({ color: "#7d7d70", roughness: 0.95 }));
  band.position.y = 12;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(4, 7, 4), slate);
  roof.position.y = 21.5;
  roof.rotation.y = Math.PI / 4;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.2, 12, 6), rust);
  mast.position.y = 29;
  const bar = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.2, 0.2), rust);
  bar.position.y = 31;
  const bar2 = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.2, 0.2), rust);
  bar2.position.y = 28;
  const nave = new THREE.Mesh(new THREE.BoxGeometry(9, 8, 16), stone);
  nave.position.set(-8, 4, -4);
  const naveRoof = new THREE.Mesh(new THREE.ConeGeometry(8.6, 4.5, 4), slate);
  naveRoof.position.set(-8, 10, -4);
  naveRoof.rotation.y = Math.PI / 4;
  naveRoof.scale.set(1.05, 1, 1.9);
  tower.add(shaft, band, roof, mast, bar, bar2, nave, naveRoof);
  tower.position.set(32, -0.3, -78);
  parent.add(tower);
  const houseColours = ["#6a8fb0", "#7f9fbc", "#5d7fa0"];
  for (let index = 0; index < 4; index += 1) {
    const house = new THREE.Group();
    const wall = new THREE.Mesh(new THREE.BoxGeometry(7, 5, 6), new THREE.MeshStandardMaterial({ color: houseColours[index % 3], roughness: 0.9 }));
    wall.position.y = 2.5;
    const top = new THREE.Mesh(new THREE.ConeGeometry(5.6, 3, 4), new THREE.MeshStandardMaterial({ color: "#6a4638", roughness: 0.9 }));
    top.position.y = 6.4;
    top.rotation.y = Math.PI / 4;
    house.add(wall, top);
    house.position.set(52 + index * 11, -0.3, -66 - index * 6);
    house.rotation.y = 0.3 * index;
    parent.add(house);
  }
  const pylon = new THREE.Group();
  for (const cornerX of [-1.4, 1.4]) {
    for (const cornerZ of [-1.4, 1.4]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.28, 34, 5), rust);
      leg.position.set(cornerX * 0.5, 17, cornerZ * 0.5);
      leg.rotation.z = -cornerX * 0.04;
      pylon.add(leg);
    }
  }
  for (let level = 0; level < 5; level += 1) {
    const brace = new THREE.Mesh(new THREE.BoxGeometry(2.8 - level * 0.4, 0.16, 0.16), rust);
    brace.position.y = 6 + level * 6.5;
    pylon.add(brace);
  }
  pylon.position.set(-52, -0.3, -92);
  parent.add(pylon);
  const hillMaterial = new THREE.MeshStandardMaterial({ color: "#3f5a3a", roughness: 1 });
  for (const hill of [[-70, -105, 60, 16], [45, -110, 70, 14], [0, -125, 90, 12]]) {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), hillMaterial);
    mesh.scale.set(hill[2], hill[3], 40);
    mesh.position.set(hill[0], -0.5, hill[1]);
    parent.add(mesh);
  }
  const sphereMaterial = new THREE.MeshBasicMaterial({ color: "#eef2f4", fog: false });
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(46, 32, 20), sphereMaterial);
  sphere.position.set(-135, 78, -300);
  sphere.renderOrder = -9;
  parent.add(sphere);
  extras.sphere = sphere;
}

// Nessus: floating and stacked moss-topped slabs, red-orange flora, a rusty
// scrap tower, a waterfall and a white glowing Vex ring far off.
function buildNessusProps(THREE, parent, settings, random, quality, extras) {
  const slabMaterial = new THREE.MeshStandardMaterial({ color: "#55705a", roughness: 0.95 });
  const mossMaterial = new THREE.MeshStandardMaterial({ color: "#6f9a5a", roughness: 1 });
  const darkMossMaterial = new THREE.MeshStandardMaterial({ color: "#4f7a45", roughness: 1 });
  const slabs = [];
  const clusters = [[-20, -22], [24, -26], [-34, -42], [36, -46], [-8, -52], [10, -56], [-44, -30], [46, -34]];
  for (const cluster of clusters) {
    let height = 0;
    const levels = 2 + Math.floor(random() * 3);
    for (let level = 0; level < levels; level += 1) {
      const width = 7 + random() * 9 - level * 1.4;
      const depth = 6 + random() * 8 - level * 1.2;
      const thickness = 2.5 + random() * 3.5;
      const body = new THREE.Mesh(new THREE.BoxGeometry(width, thickness, depth), slabMaterial);
      body.position.set(cluster[0] + (random() - 0.5) * 3, height + thickness * 0.5 - 0.6, cluster[1] + (random() - 0.5) * 3);
      body.rotation.y = random() * 0.8;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(width * 1.02, 0.5, depth * 1.02), mossMaterial);
      cap.position.set(0, thickness * 0.5 + 0.2, 0);
      body.add(cap);
      parent.add(body);
      slabs.push(body);
      height = height + thickness * 0.9;
    }
  }
  const floatCount = countFor(quality, 9);
  for (let index = 0; index < floatCount; index += 1) {
    const width = 5 + random() * 11;
    const thickness = 2 + random() * 3;
    const body = new THREE.Mesh(new THREE.BoxGeometry(width, thickness, 4 + random() * 8), slabMaterial);
    body.position.set((random() - 0.5) * 130, 7 + random() * 26, -50 - random() * 40);
    body.rotation.set((random() - 0.5) * 0.15, random() * 3, (random() - 0.5) * 0.12);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(width * 1.02, 0.5, 4.2), darkMossMaterial);
    cap.position.set(0, thickness * 0.5 + 0.2, 0);
    body.add(cap);
    parent.add(body);
    slabs.push(body);
  }
  const boulderGeometry = makeBoulderGeometry(THREE, random, "#55705a", "#6f9a5a", 0.55);
  const boulderMaterial = new THREE.MeshStandardMaterial({ color: "#ffffff", vertexColors: true, roughness: 0.95 });
  scatterBoulders(THREE, parent, boulderGeometry, boulderMaterial, random, { count: countFor(quality, 20), colour: "#ffffff", innerX: 4, outerX: 20, nearZ: -3.5, farZ: -30, minimumSize: 0.5, maximumSize: 2.2, lift: -0.1 });
  scatterBoulders(THREE, parent, boulderGeometry, boulderMaterial, random, { count: countFor(quality, 8), colour: "#ffffff", innerX: 3, outerX: 11, nearZ: 0, farZ: -2.4, minimumSize: 0.3, maximumSize: 0.8, lift: 0 });
  const bushGeometry = new THREE.IcosahedronGeometry(1, 1);
  const bushMaterial = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.9 });
  const bushes = [];
  const bushColours = ["#d9703a", "#b8452c", "#e08a3a"];
  for (let index = 0; index < countFor(quality, 46); index += 1) {
    let sign = 1;
    if (random() < 0.5) {
      sign = -1;
    }
    let size = 0.5 + random() * 1.3;
    let pointX = sign * (3 + random() * 28);
    const pointZ = 0.5 - random() * 40;
    // Out in the water, keep the middle clear (that's where the float
    // lands) and keep these clumps small, so they don't read as boulders.
    if (pointZ < -2.4 && Math.abs(pointX) < 9) {
      pointX = pointX + sign * 6;
    }
    if (pointZ < -2.4) {
      size = size * 0.7;
    }
    bushes.push({
      x: pointX, y: size * 0.4, z: pointZ,
      sx: size * 1.3, sy: size * 0.8, sz: size * 1.1, rotation: random() * 6, colour: bushColours[Math.floor(random() * 3)],
    });
  }
  placeInstances(THREE, parent, bushGeometry, bushMaterial, bushes);
  const rust = new THREE.MeshStandardMaterial({ color: "#7a3b2a", roughness: 0.85, metalness: 0.2 });
  const spire = new THREE.Mesh(new THREE.ConeGeometry(14, 40, 7), slabMaterial);
  spire.position.set(-44, 16, -75);
  parent.add(spire);
  const scrap = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.6, 26, 6), rust);
  body.position.y = 13;
  scrap.add(body);
  for (let level = 0; level < 4; level += 1) {
    const platform = new THREE.Mesh(new THREE.BoxGeometry(6 - level, 0.5, 6 - level), rust);
    platform.position.y = 6 + level * 5.5;
    scrap.add(platform);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 6 + level * 2, 4), rust);
    mast.position.set(level - 1.5, 30 + level, 0);
    scrap.add(mast);
  }
  scrap.position.set(-44, 35, -75);
  parent.add(scrap);
  const fallMaterial = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "uniform float uTime; varying vec2 vUv; float hash(float value) { return fract(sin(value * 91.3458) * 47453.5453); } void main() { float column = floor(vUv.x * 14.0); float speed = 0.6 + hash(column) * 0.8; float streak = 0.5 + 0.5 * sin(vUv.y * 22.0 + uTime * 3.0 * speed + hash(column + 3.0) * 6.0); float edge = smoothstep(0.0, 0.2, vUv.x) * smoothstep(1.0, 0.8, vUv.x); float alpha = (0.45 + streak * 0.4) * edge * smoothstep(0.0, 0.08, vUv.y); gl_FragColor = vec4(vec3(0.9, 1.0, 0.97), alpha * 0.85); }",
    transparent: true,
    depthWrite: false,
  });
  const fall = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 17), fallMaterial);
  fall.position.set(-17, 8.5, -29.5);
  fall.rotation.y = 0.15;
  parent.add(fall);
  extras.waterfall = fallMaterial;
  const ringMaterial = new THREE.MeshBasicMaterial({ color: "#ffffff", fog: false });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(17, 1.1, 10, 48), ringMaterial);
  ring.position.set(30, 34, -140);
  ring.rotation.set(0.15, -0.5, 0);
  parent.add(ring);
  const core = new THREE.Mesh(new THREE.SphereGeometry(7, 16, 12), new THREE.MeshBasicMaterial({ color: "#2d4a40", fog: false }));
  core.position.copy(ring.position);
  parent.add(core);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(17, 3.2, 8, 48), new THREE.MeshBasicMaterial({ color: "#e8fff6", transparent: true, opacity: 0.25, fog: false, depthWrite: false }));
  halo.position.copy(ring.position);
  halo.rotation.copy(ring.rotation);
  parent.add(halo);
  extras.slabs = slabs;
}

// The Throne World's Miasma: mossy cliffs, bare twisted trees, pale ghostly
// spires in the fog, glossy green bubbles and drifting mist.
function buildThroneProps(THREE, parent, settings, random, quality, extras) {
  const cliffGeometry = makeBoulderGeometry(THREE, random, "#3a3a2a", "#7c8a2e", 0.5);
  const cliffMaterial = new THREE.MeshStandardMaterial({ color: "#ffffff", vertexColors: true, roughness: 1 });
  scatterBoulders(THREE, parent, cliffGeometry, cliffMaterial, random, { count: countFor(quality, 26), colour: "#ffffff", innerX: 12, outerX: 46, nearZ: -5, farZ: -50, minimumSize: 3, maximumSize: 9, lift: -0.4 });
  scatterBoulders(THREE, parent, cliffGeometry, cliffMaterial, random, { count: countFor(quality, 12), colour: "#ffffff", innerX: 4, outerX: 18, nearZ: -3, farZ: -16, minimumSize: 0.7, maximumSize: 2, lift: -0.2 });
  scatterBoulders(THREE, parent, cliffGeometry, cliffMaterial, random, { count: countFor(quality, 8), colour: "#ffffff", innerX: 3, outerX: 11, nearZ: 0, farZ: -2.4, minimumSize: 0.3, maximumSize: 0.8, lift: 0 });
  const woodMaterial = new THREE.MeshStandardMaterial({ color: "#2a2a20", roughness: 1 });
  const treeCount = countFor(quality, 12);
  for (let index = 0; index < treeCount; index += 1) {
    let sign = 1;
    if (index % 2 === 0) {
      sign = -1;
    }
    const baseX = sign * (9 + random() * 24);
    const baseZ = -3 - random() * 40;
    const height = 6 + random() * 9;
    const tree = new THREE.Group();
    const trunkPoints = [];
    for (let step = 0; step <= 5; step += 1) {
      trunkPoints.push(new THREE.Vector3((random() - 0.5) * 1.2 * step * 0.4, (step / 5) * height, (random() - 0.5) * 1.0 * step * 0.4));
    }
    const trunkCurve = new THREE.CatmullRomCurve3(trunkPoints);
    tree.add(new THREE.Mesh(new THREE.TubeGeometry(trunkCurve, 12, 0.32, 5, false), woodMaterial));
    const branches = 4 + Math.floor(random() * 3);
    for (let branch = 0; branch < branches; branch += 1) {
      const start = trunkCurve.getPoint(0.4 + random() * 0.55);
      const direction = random() * Math.PI * 2;
      const reach = 2 + random() * 3.5;
      const branchPoints = [
        start,
        new THREE.Vector3(start.x + Math.cos(direction) * reach * 0.4, start.y + reach * 0.35, start.z + Math.sin(direction) * reach * 0.4),
        new THREE.Vector3(start.x + Math.cos(direction + 0.6) * reach * 0.8, start.y + reach * 0.5, start.z + Math.sin(direction + 0.6) * reach * 0.8),
        new THREE.Vector3(start.x + Math.cos(direction - 0.2) * reach * 1.1, start.y + reach * 0.95, start.z + Math.sin(direction - 0.2) * reach * 1.1),
      ];
      tree.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(branchPoints), 8, 0.12, 4, false), woodMaterial));
    }
    tree.position.set(baseX, -0.1, baseZ);
    parent.add(tree);
  }
  const paleMaterial = new THREE.MeshStandardMaterial({ color: "#dfe8d2", roughness: 0.9 });
  const spires = new THREE.Group();
  for (let index = 0; index < 7; index += 1) {
    const height = 22 + random() * 28;
    const spire = new THREE.Mesh(new THREE.ConeGeometry(2.2 + random() * 2.4, height, 6), paleMaterial);
    spire.position.set(-12 + index * 6 + (random() - 0.5) * 4, height * 0.5 - 1, -70 - random() * 12);
    spires.add(spire);
  }
  const hall = new THREE.Mesh(new THREE.CylinderGeometry(20, 24, 16, 14), paleMaterial);
  hall.position.set(14, 7, -80);
  spires.add(hall);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(18, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), paleMaterial);
  dome.position.set(14, 15, -80);
  spires.add(dome);
  const tall = new THREE.Mesh(new THREE.ConeGeometry(4, 44, 8), paleMaterial);
  tall.position.set(14, 35, -80);
  spires.add(tall);
  parent.add(spires);
  const bubbleMaterial = new THREE.MeshStandardMaterial({ color: "#9fdc7a", roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.62, emissive: "#3e6a24", emissiveIntensity: 0.4 });
  const bubbleGeometry = new THREE.SphereGeometry(1, 16, 12);
  const bubbles = [];
  const bubbleCount = countFor(quality, 22);
  for (let index = 0; index < bubbleCount; index += 1) {
    let sign = 1;
    if (random() < 0.5) {
      sign = -1;
    }
    const size = 0.35 + random() * 1.1;
    const bubble = new THREE.Mesh(bubbleGeometry, bubbleMaterial);
    bubble.scale.set(size, size * 0.85, size);
    bubble.position.set(sign * (2.5 + random() * 12), size * 0.25 - 0.1, -0.5 - random() * 4.2);
    parent.add(bubble);
    bubbles.push(bubble);
  }
  const mistTexture = makeMistTexture(THREE, random);
  extras.mist = [];
  const mistLayers = [[0.5, 0.3, 0.9], [1.3, 0.22, 1.4]];
  for (const layer of mistLayers) {
    const texture = mistTexture;
    const material = new THREE.MeshBasicMaterial({ map: texture, color: "#c4e6b4", transparent: true, opacity: layer[1], depthWrite: false, fog: false });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(260, 200), material);
    plane.rotation.x = -Math.PI / 2;
    plane.position.set(0, layer[0], -90);
    plane.renderOrder = 1;
    parent.add(plane);
    extras.mist.push({ plane, speed: layer[2] });
  }
  texturesNeedingDisposal(extras, mistTexture);
  extras.bubbles = bubbles;
}

// Remembers a texture to free when the pond is disposed.
function texturesNeedingDisposal(extras, texture) {
  if (extras.textures === undefined) {
    extras.textures = [];
  }
  extras.textures.push(texture);
}

/* ------------------------------------------------------------------ */
/* The public builder                                                   */
/* ------------------------------------------------------------------ */

// Builds one pond. Returns { group, fog, lighting, bobberArea, bankArea,
// water, update(totalSeconds), setFocusTier(tier), setReducedMotion(flag),
// setRipples(rows), dispose() }. `fog` is a plain fog object for scene.fog;
// `lighting` holds the hemisphere and sun settings; `skyColour` is the
// background clear colour.
export function buildPond(THREE, pondId, options) {
  const settings = settingsFor(pondId);
  let quality = "medium";
  let isReducedMotion = false;
  if (options !== undefined && options !== null) {
    if (options.quality !== undefined) {
      quality = options.quality;
    }
    if (options.isReducedMotion === true) {
      isReducedMotion = true;
    }
  }
  const random = seededRandom(settings.seed);
  const group = new THREE.Group();
  group.name = "pond-" + pondId;
  const textures = [];
  const extras = { textures };
  const fog = { isFog: true, name: "", color: new THREE.Color(settings.fogColour), near: settings.fogNear, far: settings.fogFar };
  const sky = makeSkyDome(THREE, settings);
  group.add(sky);
  group.add(makeBackdrop(THREE, settings));
  const water = makeWater(THREE, settings, quality, fog);
  group.add(water.mesh);
  group.add(makeGround(THREE, settings, random));
  const wetStrip = new THREE.Mesh(new THREE.PlaneGeometry(40, 0.7), new THREE.MeshStandardMaterial({ color: settings.mud, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
  wetStrip.rotation.x = -Math.PI / 2;
  wetStrip.position.set(0, 0.006, -2.05);
  group.add(wetStrip);
  addMudPatches(THREE, group, settings, random, countFor(quality, 9));
  addBankDetail(THREE, group, settings, random, quality);
  if (settings.foliage !== undefined) {
    addAutumnBank(THREE, group, settings, random, quality);
  }
  if (pondId === "nessus") {
    buildNessusProps(THREE, group, settings, random, quality, extras);
  } else if (pondId === "throne-world") {
    buildThroneProps(THREE, group, settings, random, quality, extras);
  } else {
    buildEdzProps(THREE, group, settings, random, quality, extras);
  }
  // Soft dark discs on the water that stand for fish shadows (more at higher focus).
  const shadowMaterial = new THREE.MeshBasicMaterial({ color: "#000000", transparent: true, opacity: 0.26, depthWrite: false, fog: false });
  const shadowGeometry = new THREE.CircleGeometry(1, 16);
  shadowGeometry.rotateX(-Math.PI / 2);
  const shadows = [];
  for (let index = 0; index < 10; index += 1) {
    const shadow = new THREE.Mesh(shadowGeometry, shadowMaterial);
    const size = 0.35 + random() * 0.35;
    shadow.scale.set(size * 2.4, 1, size);
    shadow.position.set((random() - 0.5) * 9, WATER_LEVEL + 0.012, -6.5 - random() * 6);
    shadow.visible = false;
    shadow.userData.phase = random() * 6.28;
    shadow.userData.speed = 0.15 + random() * 0.2;
    shadow.userData.homeX = shadow.position.x;
    shadow.userData.homeZ = shadow.position.z;
    group.add(shadow);
    shadows.push(shadow);
  }
  let reduced = isReducedMotion;
  let visibleShadows = 0;
  const rippleCentres = water.uniforms.uRippleCentre.value;
  const rippleAges = water.uniforms.uRippleAge.value;
  const rippleStrengths = water.uniforms.uRippleStrength.value;

  // Moves the water, waterfall, mist and shadows to `totalSeconds`.
  function update(totalSeconds) {
    let clock = totalSeconds;
    if (reduced) {
      clock = 0;
    }
    water.uniforms.uTime.value = clock;
    if (extras.waterfall !== undefined) {
      extras.waterfall.uniforms.uTime.value = clock;
    }
    if (extras.mist !== undefined) {
      for (const layer of extras.mist) {
        layer.plane.material.map.offset.set(clock * 0.004 * layer.speed, clock * 0.002 * layer.speed);
        layer.plane.material.map.repeat.set(3, 3);
      }
    }
    for (let index = 0; index < visibleShadows; index += 1) {
      const shadow = shadows[index];
      const phase = shadow.userData.phase + clock * shadow.userData.speed;
      shadow.position.x = shadow.userData.homeX + Math.sin(phase) * 1.6;
      shadow.position.z = shadow.userData.homeZ + Math.cos(phase * 0.8) * 0.9;
      shadow.rotation.y = -Math.cos(phase) * 0.6;
    }
  }

  return {
    group,
    fog,
    skyColour: settings.horizon,
    lighting: {
      skyColour: settings.hemisphereSky,
      groundColour: settings.hemisphereGround,
      intensity: settings.hemisphereIntensity,
      sunColour: settings.sunColour,
      sunPosition: settings.sunPosition,
      sunIntensity: settings.sunIntensity,
    },
    bobberArea: { centreX: 0, centreZ: -9.8, halfWidth: 2.6, halfDepth: 1.2, minimumDistance: 8.5, maximumDistance: 11.5 },
    bankArea: { centreX: 0, centreZ: -2.12, halfWidth: 0.6, halfDepth: 0.14 },
    water,
    update,
    // Shows more fish shadows as the Focused Fishing meter fills (0 to 5).
    setFocusTier(tier) {
      visibleShadows = Math.min(tier * 2, shadows.length);
      for (let index = 0; index < shadows.length; index += 1) {
        shadows[index].visible = index < visibleShadows;
      }
    },
    // Turns reduced motion on or off (the waterfall and slabs stop drifting).
    setReducedMotion(flag) {
      reduced = flag;
    },
    // Copies the gear's ripple rows ({ x, y, z, w }) into the water shader.
    setRipples(rows) {
      for (let index = 0; index < RIPPLE_SLOTS; index += 1) {
        rippleCentres[index].set(rows[index].x, rows[index].y);
        rippleAges[index] = rows[index].z;
        rippleStrengths[index] = rows[index].w;
      }
    },
    // Frees the pond's geometries, materials and textures.
    dispose() {
      disposeObjectTree(group);
      water.mesh.material.dispose();
      for (const texture of textures) {
        texture.dispose();
      }
    },
  };
}

// Explore: the cloud the Gardens of Esila stand in (see gardens-of-esila-around.js):
// a bright sheet of soft heaps far below that melts into the sky, and loose puffs
// round the feet of the cliffs and the islands. It takes the place of the plain
// sea of mist-sea.js.

import { countFor } from "../../fishing/scene-parts.js";
import { CORNER_NOISE_GLSL } from "../../fishing/corner-noise.js";
import { DOME, GLASS_POOL, ISLET, RIDGE } from "./gardens-of-esila-around-plan.js";
import { ISLANDS } from "./gardens-of-esila-around-land.js";

// How far below the garden the sheet lies, and how far out it goes.
const LEVEL = -23;
const REACH = 2600;
// The cloud in the light and in its own shade on a clear day, and how bright the
// pond's fog is then.
const WHITE = [0.56, 0.585, 0.70];
const SHADE = [0.31, 0.36, 0.54];
const CLEAR_FOG = 0.33;

// What the sheet, the puffs and the sky share: heaps of cloud, 0 to 1.
const HEAPS_GLSL = [
  CORNER_NOISE_GLSL,
  "float heapsAt(vec2 spot) {",
  "  vec2 bent = spot + 0.5 * vec2(noise(spot * 1.7 + 3.0), noise(spot * 1.7 + 41.0));",
  "  return 0.54 * noise(bent) + 0.28 * noise(bent * 2.3 + 9.0) + 0.18 * noise(bent * 5.1 + 23.0);",
  "}",
].join("\n");

const SHEET_VERTEX = [
  "uniform float seconds;",
  "varying vec3 cloudPoint;",
  HEAPS_GLSL,
  "void main() {",
  "  vec4 place = modelMatrix * vec4(position, 1.0);",
  "  place.y += (heapsAt(place.xz / 74.0 + vec2(0.8, 0.6) * seconds * 0.0045) - 0.5) * 15.0;",
  "  cloudPoint = place.xyz;",
  "  gl_Position = projectionMatrix * viewMatrix * place;",
  "}",
].join("\n");

const SHEET_FRAGMENT = [
  "uniform float seconds;",
  "uniform vec3 mistWhite;",
  "uniform vec3 mistShade;",
  "varying vec3 cloudPoint;",
  HEAPS_GLSL,
  "void main() {",
  "  float away = distance(cloudPoint, cameraPosition);",
  "  vec2 spot = cloudPoint.xz / 74.0 + vec2(0.8, 0.6) * seconds * 0.0045;",
  "  float heap = heapsAt(spot);",
  // The light falls from the ring's side.
  "  float beside = heapsAt(spot + vec2(0.07, -0.13));",
  "  float puffs = noise(cloudPoint.xz / 9.0 + seconds * 0.01) - 0.5;",
  "  float light = 0.60 + (heap - beside) * 2.4 + (heap - 0.5) * 1.05 + 0.10 * puffs * smoothstep(160.0, 30.0, away);",
  "  vec3 cloud = mix(mistShade, mistWhite * 1.08, smoothstep(0.12, 0.92, light));",
  // The far cloud and the foot of the sky are one and the same colour.
  "  float far = 1.0 - exp(-pow(away / 520.0, 1.5));",
  "  cloud = mix(cloud, mistWhite, far);",
  "  gl_FragColor = linearToOutputTexel(vec4(cloud, 1.0));",
  "}",
].join("\n");

const PUFF_VERTEX = [
  // Half its width, half its height, which corner (0 to 3), a number of its own.
  "attribute vec4 puff;",
  "uniform float seconds;",
  "varying vec3 puffPlace;",
  "varying float puffAway;",
  "void main() {",
  "  vec3 middle = position + vec3(sin(seconds * 0.013 + puff.w) * 4.0, sin(seconds * 0.021 + puff.w * 3.0) * 0.8, cos(seconds * 0.011 + puff.w) * 4.0);",
  "  vec4 seen = viewMatrix * vec4(middle, 1.0);",
  "  puffAway = length(seen.xyz);",
  "  vec2 corner = vec2(mod(puff.z, 2.0), floor(puff.z / 2.0)) * 2.0 - 1.0;",
  "  vec2 upWay = viewMatrix[1].xy + vec2(0.0, 0.0004);",
  "  upWay /= length(upWay);",
  "  seen.xy += vec2(upWay.y, -upWay.x) * corner.x * puff.x + upWay * corner.y * puff.y;",
  "  puffPlace = vec3(corner, puff.w);",
  "  gl_Position = projectionMatrix * seen;",
  "}",
].join("\n");

const PUFF_FRAGMENT = [
  "uniform float seconds;",
  "uniform vec3 mistWhite;",
  "uniform vec3 mistShade;",
  "varying vec3 puffPlace;",
  "varying float puffAway;",
  HEAPS_GLSL,
  "void main() {",
  "  float round = 1.0 - dot(puffPlace.xy, puffPlace.xy);",
  "  if (round <= 0.0) { discard; }",
  "  vec2 spot = puffPlace.xy * vec2(1.7, 1.1) + puffPlace.z * 7.0 + vec2(seconds * 0.006, 0.0);",
  "  float heap = heapsAt(spot);",
  "  float thick = smoothstep(0.10, 1.0, round * 1.15 + (heap - 0.5) * 1.5) * smoothstep(0.0, 0.35, round);",
  "  vec3 cloud = mix(mistShade, mistWhite * 1.10, smoothstep(0.15, 0.80, 0.52 + 0.28 * puffPlace.y + (heap - 0.5) * 0.9));",
  "  cloud = mix(cloud, mistWhite, smoothstep(90.0, 520.0, puffAway));",
  "  gl_FragColor = linearToOutputTexel(vec4(cloud, 1.0));",
  "  gl_FragColor.a = thick * 0.80 * smoothstep(5.0, 42.0, puffAway);",
  "}",
].join("\n");

// The sheet: rings round the garden, closest near it.
function makeSheet(THREE, quality) {
  const around = countFor(quality, 72, 56, 36);
  const rings = countFor(quality, 24, 18, 11);
  const positions = [];
  const indices = [];
  for (let ring = 0; ring <= rings; ring += 1) {
    const share = ring / rings;
    const reach = 420 * share + (REACH - 420) * Math.pow(share, 5);
    for (let side = 0; side <= around; side += 1) {
      const angle = (side / around) * Math.PI * 2;
      positions.push(Math.cos(angle) * reach, LEVEL, Math.sin(angle) * reach);
      if (ring > 0 && side > 0) {
        const here = ring * (around + 1) + side;
        const inner = here - around - 1;
        indices.push(inner - 1, inner, here - 1, inner, here, here - 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setIndex(indices);
  return geometry;
}

// Where the puffs lie: rows of [x, y, z, half width, half height].
function placePuffs(random, count) {
  const puffs = [];
  // Adds one beside a round thing.
  function beside(x, z, radius, top) {
    const way = random() * 6.283;
    const wide = 10 + radius * 0.6 + random() * 12;
    puffs.push([x + Math.cos(way) * (radius + wide * 0.35), top - 4 * random(), z + Math.sin(way) * (radius + wide * 0.35), wide, wide * (0.34 + 0.16 * random())]);
  }
  for (let index = 0; index < count; index += 1) {
    const kind = index % 5;
    if (kind < 2) {
      // Along the outside of the cliffs.
      const here = RIDGE[Math.floor(random() * RIDGE.length)].outer;
      const wide = 14 + random() * 16;
      const long = Math.hypot(here[0], here[1] + 10) || 1;
      puffs.push([here[0] + (here[0] / long) * (8 + wide * 0.4), -18 + random() * 5, here[1] + ((here[1] + 10) / long) * (8 + wide * 0.4), wide, wide * (0.36 + 0.14 * random())]);
    } else if (kind === 2) {
      const island = ISLANDS[Math.floor(random() * ISLANDS.length)];
      beside(island[0], island[1], island[3], -15);
    } else if (kind === 3) {
      const [x, z, radius] = [[GLASS_POOL.x, GLASS_POOL.z, 15], [ISLET.x, ISLET.z, 5], [4, -97, 12], [DOME.x + 28, -84, 14]][Math.floor(random() * 4)];
      beside(x, z, radius, -15);
    } else {
      // Long banks out over the open cloud.
      const way = random() * 6.283;
      const far = 130 + 330 * random();
      const wide = 34 + 0.16 * far + random() * 24;
      puffs.push([Math.cos(way) * far, -19 + wide * 0.1, Math.sin(way) * far, wide, wide * (0.2 + 0.1 * random())]);
    }
  }
  // The furthest is drawn first.
  puffs.sort((first, second) => {
    return Math.hypot(second[0], second[2]) - Math.hypot(first[0], first[2]);
  });
  return puffs;
}

// Makes the puffs' geometry.
function makePuffs(THREE, random, count) {
  const positions = [];
  const marks = [];
  const indices = [];
  placePuffs(random, count).forEach((puff, index) => {
    const own = random() * 20;
    for (let corner = 0; corner < 4; corner += 1) {
      positions.push(puff[0], puff[1], puff[2]);
      marks.push(puff[3], puff[4], corner, own);
    }
    const first = index * 4;
    indices.push(first, first + 1, first + 2, first + 1, first + 3, first + 2);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("puff", new THREE.BufferAttribute(new Float32Array(marks), 4));
  geometry.setIndex(indices);
  return geometry;
}

// Makes the cloud. `shared` are the garden's uniforms: mistWhite and mistShade are
// set here, and the rock and the sky read them. Returns { meshes, light(fogColour,
// storm), update(seconds, scene) }.
export function makeMist(THREE, random, quality, shared) {
  const uniforms = { seconds: { value: 0 }, mistWhite: shared.mistWhite, mistShade: shared.mistShade, cornerNumbers: shared.cornerNumbers };
  const sheet = new THREE.Mesh(makeSheet(THREE, quality), new THREE.ShaderMaterial({ uniforms, vertexShader: SHEET_VERTEX, fragmentShader: SHEET_FRAGMENT, side: THREE.DoubleSide }));
  sheet.name = "around-mist";
  const puffs = new THREE.Mesh(makePuffs(THREE, random, countFor(quality, 90, 56, 24)), new THREE.ShaderMaterial({ uniforms, vertexShader: PUFF_VERTEX, fragmentShader: PUFF_FRAGMENT, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  puffs.name = "around-puffs";
  puffs.renderOrder = 1.55;
  for (const mesh of [sheet, puffs]) {
    mesh.frustumCulled = false;
  }
  let isAlone = false;
  return {
    meshes: [sheet, puffs],
    // Takes on the light of the weather.
    light(fogColour, storm) {
      const bright = Math.max(0.12, Math.min(1.1, (fogColour.r + fogColour.g + fogColour.b) / 3 / CLEAR_FOG));
      shared.mistWhite.value.setRGB(WHITE[0], WHITE[1], WHITE[2]).multiplyScalar(bright).lerp(fogColour, 0.55 * storm);
      shared.mistShade.value.setRGB(SHADE[0], SHADE[1], SHADE[2]).multiplyScalar(bright).lerp(fogColour, 0.55 * storm);
    },
    // Drifts to `seconds`. The plain sea goes, by its layers, as whoever made it
    // switches `visible`.
    update(seconds, scene) {
      uniforms.seconds.value = seconds;
      if (!isAlone && scene !== null) {
        scene.traverse(function look(object) {
          if (["mist-solid", "mist-under", "mist-bank"].includes(object.name)) {
            object.layers.disable(0);
          }
        });
        isAlone = true;
      }
    },
  };
}

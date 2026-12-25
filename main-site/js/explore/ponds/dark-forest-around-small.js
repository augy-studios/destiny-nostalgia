// Explore: the small things of the Dark Forest (see dark-forest-around.js): sedge and dead
// weeds on the shores, the pale bulbs on stalks that stand in the shallows, bushes of
// white blossom by the stream, and the smoke and sparks that hang over the water.

import { AIR_GLSL } from "./dark-forest-around-look.js";
import { PETAL } from "./dark-forest-around-paint.js";
import { makeBasket } from "./dark-forest-around-trees.js";
import { CLEARING, FRAGMENT, PATH, STREAM, WATER, awayFrom, marshAway } from "./dark-forest-around-plan.js";
import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";

const SEDGE = [0.004, 0.504, 0.496, 0.998];
const WEED = [0.504, 0.504, 0.996, 0.998];

// Adds an upright card: its foot at `place`, `turn` round, `lean` out of the upright.
function addCard(basket, place, turn, wide, tall, lean, field, paint) {
  const alongX = Math.cos(turn);
  const alongZ = Math.sin(turn);
  const corners = [];
  for (const up of [0, 1]) {
    for (const side of [-0.5, 0.5]) {
      let across = field[2];
      if (side < 0) {
        across = field[0];
      }
      let down = field[3];
      if (up === 1) {
        down = field[1];
      }
      corners.push(basket.add([place[0] + alongX * side * wide - alongZ * lean * up * tall, place[1] + up * tall, place[2] + alongZ * side * wide + alongX * lean * up * tall], [-alongZ * 0.4, 0.8, alongX * 0.4], [across, down], [1, 0, 255, 210 * up], paint));
    }
  }
  basket.indices.push(corners[0], corners[1], corners[2], corners[2], corners[1], corners[3]);
}

// Adds a small full disc that faces some way: a petal, or a bulb.
function addDisc(basket, place, turn, wide, tall, paint, sway) {
  const alongX = Math.cos(turn) * wide;
  const alongZ = Math.sin(turn) * wide;
  const reach = PETAL[2] * 1.12;
  const corners = [];
  for (const [side, up] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    corners.push(basket.add([place[0] + alongX * side, place[1] + tall * up, place[2] + alongZ * side], [0, 1, 0], [PETAL[0] + side * reach, PETAL[1] + up * reach], [1, 0, 255, sway], paint));
  }
  basket.indices.push(corners[0], corners[1], corners[2], corners[2], corners[1], corners[3]);
}

// Builds one of each kind of plant.
function growPlants(THREE, random, isFine) {
  const kinds = [];
  // Black sedge, and greener sedge.
  for (const [paint, wide, tall] of [[[0.040, 0.060, 0.060], 0.95, 0.74], [[0.048, 0.074, 0.060], 1.05, 0.92]]) {
    const basket = makeBasket();
    for (let card = 0; card < 4; card += 1) {
      addCard(basket, [(random() - 0.5) * 0.4, -0.04, (random() - 0.5) * 0.4], card * 0.8 + random() * 0.4, wide * (0.8 + 0.4 * random()), tall * (0.75 + 0.5 * random()), (random() - 0.5) * 0.5, SEDGE, paint);
    }
    kinds.push(basket.finish(THREE));
  }
  // A dead weed.
  const weed = makeBasket();
  for (let card = 0; card < 3; card += 1) {
    addCard(weed, [0, -0.05, 0], card * 1.05, 1.2, 1.15 * (0.8 + 0.3 * random()), (random() - 0.5) * 0.3, WEED, [0.030, 0.044, 0.052]);
  }
  kinds.push(weed.finish(THREE));
  // Bulbs on thin bent stalks, pale and a little wet.
  const reeds = makeBasket();
  for (let stalk = 0; stalk < 7; stalk += 1) {
    const turn = random() * 6.3;
    const away = 0.08 + 0.34 * random();
    const tall = 0.42 + 0.5 * random();
    const foot = [Math.cos(turn) * away, -0.05, Math.sin(turn) * away];
    const head = [foot[0] * 1.35, tall, foot[2] * 1.35];
    for (const side of [0, 1.57]) {
      addDisc(reeds, [(foot[0] + head[0]) / 2, tall / 2 - 0.03, (foot[2] + head[2]) / 2], side, 0.008, tall / 2 + 0.02, [0.10, 0.16, 0.2], 60);
      addDisc(reeds, head, side + turn, 0.036, 0.062, [0.15, 0.27, 0.40], 120);
      addDisc(reeds, [head[0], head[1] + 0.02, head[2]], side + turn, 0.016, 0.03, [0.60, 0.85, 1.05], 120);
    }
  }
  kinds.push(reeds.finish(THREE));
  // White blossom on thin twigs.
  const bush = makeBasket();
  for (let card = 0; card < 4; card += 1) {
    addCard(bush, [(random() - 0.5) * 0.3, -0.05, (random() - 0.5) * 0.3], card * 0.8, 1.5, 1.25 * (0.8 + 0.4 * random()), (random() - 0.5) * 0.4, WEED, [0.030, 0.044, 0.052]);
  }
  let petals = 46;
  if (isFine) {
    petals = 90;
  }
  for (let petal = 0; petal < petals; petal += 1) {
    // Little heads of five or six at the ends of the twigs.
    const head = Math.floor(petal / 6);
    const turn = head * 2.4 + (random() - 0.5) * 0.24;
    const up = Math.max(0, ((head * 0.37) % 1) + (random() - 0.5) * 0.1);
    const away = (0.25 + 0.5 * ((head * 0.61) % 1)) * (0.45 + 0.7 * up) + (random() - 0.5) * 0.09;
    const size = 0.010 + 0.012 * random();
    addDisc(bush, [Math.cos(turn) * away, 0.18 + up * 1.05, Math.sin(turn) * away], random() * 3.1, size, size, [0.75, 0.95, 1.12], 120);
  }
  kinds.push(bush.finish(THREE));
  return kinds;
}

// Whether a place is on the shore right before where one starts.
function isForeground(pointX, pointZ) {
  return Math.abs(pointX) < 26 && pointZ < -11.6 && pointZ > -20;
}

// Says which plant (or -1) grows at a place.
function plantAt(random, pointX, pointZ, height) {
  const over = height - WATER;
  const isShallow = over < 0.02;
  if (over < -0.3) {
    return -1;
  }
  const patches = fractalNoise(pointX * 0.16 + 60, pointZ * 0.16 + 60, 671, 2);
  const stream = awayFrom(STREAM, pointX, pointZ);
  // The white flowers: one low patch on the right bank of the stream, and a few beyond.
  if (stream > 1.7 && stream < 5 && pointX < -31 && over > 0 && Math.hypot(pointX + 33.4, pointZ - 35.4) < 2.4) {
    return 4;
  }
  // A black band of twigs and sedge along the shore one starts on.
  if (isForeground(pointX, pointZ) && over > -0.26) {
    if (random() < 0.02) {
      return 3;
    }
    if (random() < 0.56) {
      return 2;
    }
    return 0;
  }
  if (over < 0.9) {
    if (random() > 0.35 + 1.1 * (patches - 0.3)) {
      return -1;
    }
    if (over < 0.14 && random() < 0.11) {
      return 3;
    }
    if (isShallow && random() < 0.55) {
      return -1;
    }
    if (random() < 0.13) {
      return 2;
    }
    if (patches > 0.56 && random() < 0.6) {
      return 1;
    }
    return 0;
  }
  const isClearing = Math.hypot((pointX - CLEARING.x) / CLEARING.wide, (pointZ - CLEARING.z) / CLEARING.deep) < 1.2;
  if (isClearing && patches > 0.46 && random() < 0.6) {
    return Math.floor(random() * 2);
  }
  if (random() > 0.46 * (patches + 0.3)) {
    return -1;
  }
  if (random() < 0.7) {
    return 2;
  }
  return Math.floor(random() * 2);
}

// Sows the small plants. Returns { rows, geometries } for a near field.
export async function sowPlants(THREE, { random, quality, heightAt, isFree, breathe }) {
  let gap = 0.86;
  if (quality === "medium") {
    gap = 1.15;
  } else if (quality === "low") {
    gap = 1.8;
  }
  const rows = [];
  // Row by row; the shore before the start is sown once more, thicker.
  const beds = [[-74, 62, -112, 96, gap], [-26, 26, -20, -11.6, Math.min(0.85, gap * 0.66)]];
  for (const [left, right, far, near, step] of beds) {
    for (let cellZ = far; cellZ < near; cellZ += step) {
      for (let cellX = left; cellX < right; cellX += step) {
        const pointX = cellX + random() * step;
        const pointZ = cellZ + random() * step;
        const height = heightAt(pointX, pointZ);
        const kind = plantAt(random, pointX, pointZ, height);
        if (kind < 0 || (kind !== 4 && !isFree(pointX, pointZ)) || awayFrom(PATH, pointX, pointZ) < 0.9) {
          continue;
        }
        // Nothing right before the eye where one starts.
        if (Math.abs(pointX) < 5 && pointZ < -7 && pointZ > -11.8) {
          continue;
        }
        let scale = 0.7 + 0.7 * random();
        if (isForeground(pointX, pointZ)) {
          // Low, but ragged against the water.
          scale = 0.5 + 0.45 * random() + 0.5 * random() * random() * smoothStep(-13, -16, pointZ);
        } else if (kind === 4) {
          scale = 0.42 + 0.3 * random();
        } else if (kind < 2 && height > WATER + 0.9) {
          // Away from the water the grass is short and thin, with a tall tuft here and there.
          scale = 0.26 + 0.3 * random() + 0.7 * Math.pow(random(), 6);
        }
        rows.push({ x: pointX, y: height, z: pointZ, scale, turn: random() * 6.3, kind });
      }
      await breathe();
    }
  }
  return { rows, geometries: growPlants(THREE, random, quality === "high") };
}

/* ------------------------------------------------------------------ */
/* Smoke and sparks                                                     */
/* ------------------------------------------------------------------ */

const DRIFT_VERTEX = `
  attribute vec4 middle;
  attribute vec4 way;
  uniform vec3 forest;
  varying vec2 vSpot;
  varying vec3 vPoint;
  varying float vSeed;
  varying float vKind;
  varying float vStrength;
  void main() {
    vSpot = position.xy;
    vSeed = fract(way.w * 7.31);
    vKind = way.w;
    vec3 place = middle.xyz;
    vec3 toEye = normalize(cameraPosition - place);
    vec3 right = normalize(vec3(toEye.z, 0.0, -toEye.x) + vec3(0.0001, 0.0, 0.0));
    vStrength = 1.0;
    if (way.w < 10.0) {
      // Smoke: a soft broad cloud that drifts and fades in and out.
      float age = fract(forest.x * 0.02 + vSeed);
      place.xz += vec2(1.0, 0.35) * (age - 0.5) * 16.0;
      vStrength = sin(age * 3.14159) * smoothstep(3.0, 11.0, distance(cameraPosition, place));
      place += right * position.x * middle.w + vec3(0.0, 1.0, 0.0) * (position.y * 0.5 + 0.42) * middle.w * 0.36;
    } else {
      // Sparks: a crooked thread from one place to another, alive for a blink.
      float beat = floor(forest.x * 11.0 + vSeed * 40.0);
      float chance = fract(sin(beat * 12.9898 + vSeed * 78.233) * 43758.5453);
      vStrength = step(0.72, chance) * (0.4 + 0.6 * fract(chance * 17.0));
      vec3 along = way.xyz;
      vec3 side = normalize(cross(along, toEye) + vec3(0.0001));
      float share = position.x * 0.5 + 0.5;
      float crook = sin(share * 9.0 + beat) * 0.5 + sin(share * 23.0 + beat * 2.7) * 0.5;
      place += along * share + side * (crook * length(along) * 0.12 * share * (1.6 - share) + position.y * 0.035);
    }
    vPoint = place;
    gl_Position = projectionMatrix * viewMatrix * vec4(place, 1.0);
  }
`;

const DRIFT_FRAGMENT = `
  varying vec2 vSpot;
  varying vec3 vPoint;
  varying float vSeed;
  varying float vKind;
  varying float vStrength;
  ${AIR_GLSL}
  void main() {
    if (vStrength < 0.004) { discard; }
    vec3 colour;
    float cover;
    if (vKind < 10.0) {
      float round = 1.0 - smoothstep(0.2, 1.0, length(vSpot));
      float torn = drift(vPoint.xz * 0.35 + vPoint.y * 0.9 + vec2(forest.x * 0.06, vSeed * 30.0));
      cover = round * smoothstep(0.32, 0.72, torn) * vStrength * 0.34 * (1.0 - airAt(vPoint, cameraPosition));
      colour = airColour(normalize(vPoint - cameraPosition)) * 1.45 + 0.02;
      colour *= cover;
    } else {
      float line = max(0.0, 1.0 - abs(vSpot.y));
      float glow = pow(line, 6.0) * 2.4 + 0.18 * line * line;
      colour = vec3(0.62, 0.80, 1.35) * glow * vStrength * (1.0 - airAt(vPoint, cameraPosition));
      cover = 0.0;
    }
    gl_FragColor = vec4(colour, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor = vec4(gl_FragColor.rgb, cover);
  }
`;

// Makes the smoke over the water and the sparks round the fragment, as one mesh.
export function makeDrift(THREE, uniforms, random, smokes, heightAt) {
  const positions = [];
  const middles = [];
  const ways = [];
  const indices = [];
  // Adds a card of `steps` pieces along.
  function add(middle, way, steps) {
    const first = positions.length / 3;
    for (let step = 0; step <= steps; step += 1) {
      for (const up of [-1, 1]) {
        positions.push((step / steps) * 2 - 1, up, 0);
        middles.push(...middle);
        ways.push(...way);
      }
    }
    for (let step = 0; step < steps; step += 1) {
      const here = first + step * 2;
      indices.push(here, here + 2, here + 1, here + 1, here + 2, here + 3);
    }
  }
  for (let count = 0, tries = 0; count < smokes && tries < 4000; tries += 1) {
    const pointX = -60 + random() * 84;
    const pointZ = -96 + random() * 92;
    const away = marshAway(pointX, pointZ);
    if (away > 1 || away < -9 || Math.hypot(pointX, pointZ) < 15) {
      continue;
    }
    add([pointX, WATER + 0.15, pointZ, 4 + 5 * random()], [0, 0, 0, random() * 9.9], 1);
    count += 1;
  }
  // Sparks at the fragment's foot, and few on the shores.
  for (let index = 0; index < 16; index += 1) {
    let foot = [FRAGMENT.x - 2.5 + random() * 1.2, 0.1 + random() * 1.1, FRAGMENT.z + 1.4 + random() * 0.8];
    if (index > 9) {
      const turn = random() * 6.3;
      const reach = 11 + random() * 13;
      const pointX = -6 + Math.cos(turn) * reach;
      const pointZ = -30 + Math.sin(turn) * reach;
      foot = [pointX, Math.max(WATER, heightAt(pointX, pointZ)) + 0.1, pointZ];
    }
    const long = 0.35 + random() * 0.9;
    const turn = random() * 6.3;
    add([...foot, 1], [Math.cos(turn) * long, (random() - 0.1) * long * 1.2, Math.sin(turn) * long * 0.6, 10 + random() * 9], 7);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("middle", new THREE.BufferAttribute(new Float32Array(middles), 4));
  geometry.setAttribute("way", new THREE.BufferAttribute(new Float32Array(ways), 4));
  geometry.setIndex(indices);
  const material = new THREE.ShaderMaterial({ uniforms: Object.assign({}, uniforms), vertexShader: DRIFT_VERTEX, fragmentShader: DRIFT_FRAGMENT, transparent: true, depthWrite: false, premultipliedAlpha: true, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = "around-drift";
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  return mesh;
}

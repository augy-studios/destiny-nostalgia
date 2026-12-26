// Explore: the small things of the Dark Forest (see dark-forest-around.js): reeds, sedge
// and dead weeds in the shallows, yellow grass and frosted weeds on the bar, clumps of
// white bulbs on thin stalks, white blossom, ferns in the green glade, and the smoke, the
// sparks and the small arcs of lightning that hang over the water.

import { AIR_GLSL } from "./dark-forest-around-look.js";
import { PETAL } from "./dark-forest-around-paint.js";
import { makeBasket } from "./dark-forest-around-trees.js";
import { CRYSTALS } from "./dark-forest-around-fragment.js";
import { CLEARING, FRAGMENT, FRAGMENT_FACE, GLADE, PATH, STREAM, TANK, WATER, awayFrom, barAway, marshAway } from "./dark-forest-around-plan.js";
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
  for (const [paint, wide, tall] of [[[0.036, 0.052, 0.056], 0.8, 0.56], [[0.050, 0.080, 0.060], 0.85, 0.66]]) {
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
  // Bulbs on thin bent stalks, a dozen together, nearly white.
  const reeds = makeBasket();
  let stalks = 9;
  if (isFine) {
    stalks = 13;
  }
  for (let stalk = 0; stalk < stalks; stalk += 1) {
    const turn = random() * 6.3;
    const away = 0.05 + 0.42 * random();
    const tall = 0.18 + 0.34 * random();
    const foot = [Math.cos(turn) * away, -0.05, Math.sin(turn) * away];
    const head = [foot[0] * 1.3, tall, foot[2] * 1.3];
    for (const side of [0, 1.57]) {
      addDisc(reeds, [(foot[0] + head[0]) / 2, tall / 2 - 0.03, (foot[2] + head[2]) / 2], side, 0.005, tall / 2 + 0.02, [0.12, 0.18, 0.2], 60);
      addDisc(reeds, head, side + turn, 0.021, 0.034, [0.80, 1.0, 1.12], 120);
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
  // Short yellow grass, dead weeds white with frost, and green fern.
  for (const [paint, wide, tall, field, cards, lean] of [[[0.165, 0.180, 0.082], 0.8, 0.4, SEDGE, 5, 0.9], [[0.17, 0.215, 0.265], 0.8, 0.5, WEED, 3, 0.4], [[0.050, 0.150, 0.088], 1.15, 0.55, WEED, 5, 1.1]]) {
    const basket = makeBasket();
    for (let card = 0; card < cards; card += 1) {
      const tone = 0.75 + 0.5 * random();
      addCard(basket, [(random() - 0.5) * 0.45, -0.05, (random() - 0.5) * 0.45], card * 0.72 + random() * 0.4, wide * (0.8 + 0.4 * random()), tall * (0.7 + 0.6 * random()), (random() - 0.5) * lean, field, paint.map((part) => { return part * tone; }));
    }
    kinds.push(basket.finish(THREE));
  }
  return kinds;
}

// The kinds of plants, by their place in what growPlants makes.
const BLACK_SEDGE = 0;
const GREEN_SEDGE = 1;
const BLACK_WEED = 2;
const BULBS = 3;
const BLOSSOM = 4;
const YELLOW_GRASS = 5;
const FROSTED_WEED = 6;
const FERN = 7;

// Chooses by chance: `choices` are rows of [plant, share], with -1 for the rest up to 1.
function pick(random, choices) {
  let roll = random();
  for (const [plant, share] of choices) {
    roll -= share;
    if (roll < 0) {
      return plant;
    }
  }
  return -1;
}

// Says which plant (or -1) grows at a place.
function plantAt(random, pointX, pointZ, height) {
  const over = height - WATER;
  const away = marshAway(pointX, pointZ);
  // The white flowers: one low patch on the right bank of the stream, and a few beyond.
  const stream = awayFrom(STREAM, pointX, pointZ);
  if (stream > 1.7 && stream < 5 && pointX < -31 && over > 0 && Math.hypot(pointX + 33.4, pointZ - 35.4) < 2.4) {
    return BLOSSOM;
  }
  if (stream < 1.6) {
    return -1;
  }
  const patches = fractalNoise(pointX * 0.16 + 60, pointZ * 0.16 + 60, 671, 2);
  const spots = fractalNoise(pointX * 0.42 + 20, pointZ * 0.42 + 90, 673, 2);
  const which = fractalNoise(pointX * 0.27 + 7, pointZ * 0.27 + 31, 675, 2);
  // Bulbs stand close together in clumps, on the banks and beside the tank wagon.
  const wagon = awayFrom([TANK.from, TANK.to], pointX, pointZ);
  const isBesideWagon = wagon > 1.9 && wagon < 3.4 && pointZ > 64.8;
  if (over > 0.05 && over < 3.8 && (isBesideWagon && spots > 0.5 && random() < 0.6 || which > 0.655 && spots > 0.43 && random() < 0.75 && barAway(pointX, pointZ) > 0)) {
    return BULBS;
  }
  if (over < 0) {
    // In the water plants stand alone or in small patches, with bare water between, and
    // none where it is deep.
    if (over < -1.2 || away < -16 || spots < 0.545) {
      return -1;
    }
    if (which < 0.44) {
      return pick(random, [[BLACK_WEED, 0.5], [BLACK_SEDGE, 0.12]]);
    }
    if (which < 0.56) {
      return pick(random, [[YELLOW_GRASS, 0.42], [BLACK_SEDGE, 0.22]]);
    }
    return pick(random, [[BLACK_SEDGE, 0.5], [FROSTED_WEED, 0.16]]);
  }
  if (barAway(pointX, pointZ) < 1.4) {
    // Bare mud, with yellow tufts and frosted weeds along the edges and few in the middle.
    const edge = smoothStep(-4.4, -0.8, barAway(pointX, pointZ));
    if (random() > 0.12 + 0.62 * edge * (0.3 + 1.4 * (spots - 0.3))) {
      return -1;
    }
    return pick(random, [[YELLOW_GRASS, 0.36], [FROSTED_WEED, 0.46], [BLACK_SEDGE, 0.18]]);
  }
  if (over < 0.9) {
    if (random() > 0.4 + 1.1 * (patches - 0.3)) {
      return -1;
    }
    return pick(random, [[FROSTED_WEED, 0.34], [BLACK_SEDGE, 0.24], [YELLOW_GRASS, 0.15], [BLACK_WEED, 0.14], [GREEN_SEDGE, 0.13]]);
  }
  const glade = Math.hypot((pointX - GLADE.x) * 0.55, pointZ - GLADE.z);
  if (glade < 11 && random() < 0.62) {
    return FERN;
  }
  const isClearing = Math.hypot((pointX - CLEARING.x) / CLEARING.wide, (pointZ - CLEARING.z) / CLEARING.deep) < 1.2;
  if (isClearing && patches > 0.46 && random() < 0.6) {
    return Math.floor(random() * 2);
  }
  if (random() > 0.46 * (patches + 0.3)) {
    return -1;
  }
  if (pointZ > 8 && which < 0.46) {
    return pick(random, [[FERN, 0.66], [GREEN_SEDGE, 0.34]]);
  }
  return pick(random, [[BLACK_WEED, 0.7], [BLACK_SEDGE, 0.15], [GREEN_SEDGE, 0.15]]);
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
  for (let cellZ = -112; cellZ < 104; cellZ += gap) {
    for (let cellX = -74; cellX < 66; cellX += gap) {
      const pointX = cellX + random() * gap;
      const pointZ = cellZ + random() * gap;
      const height = heightAt(pointX, pointZ);
      const kind = plantAt(random, pointX, pointZ, height);
      if (kind < 0 || (kind !== BLOSSOM && kind !== BULBS && !isFree(pointX, pointZ)) || awayFrom(PATH, pointX, pointZ) < 0.9 || awayFrom([TANK.from, TANK.to], pointX, pointZ) < 1.8) {
        continue;
      }
      // Nothing right before the eye where one starts.
      if (Math.hypot(pointX + 2.3, pointZ - 5.4) < 2.6) {
        continue;
      }
      let scale = 0.7 + 0.7 * random();
      if (kind === BLOSSOM) {
        scale = 0.42 + 0.3 * random();
      } else if (kind === BULBS) {
        scale = 0.8 + 0.5 * random();
      } else if (kind < BLACK_WEED && height > WATER + 0.9) {
        // Away from the water the grass is short and thin, with a tall tuft here and there.
        scale = 0.26 + 0.3 * random() + 0.7 * Math.pow(random(), 6);
      }
      // In the shallows what one sees of it begins at the water.
      rows.push({ x: pointX, y: Math.max(height, WATER - 0.16), z: pointZ, scale, turn: random() * 6.3, kind });
    }
    await breathe();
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
      // The arcs in the air, away from the shard, are alive more seldom.
      vStrength = step(mix(0.62, 0.93, step(20.0, way.w)), chance) * (0.4 + 0.6 * fract(chance * 17.0));
      vec3 along = way.xyz;
      vec3 side = normalize(cross(along, toEye) + vec3(0.0001));
      float share = position.x * 0.5 + 0.5;
      float crook = sin(share * 9.0 + beat) * 0.5 + sin(share * 23.0 + beat * 2.7) * 0.5;
      place += along * share + side * (crook * length(along) * 0.12 * share * (1.6 - share) + position.y * (0.022 + 0.0011 * distance(cameraPosition, place)));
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
  // Sparks run over the crystals, and along the foot of the shard's face on the mud.
  for (let index = 0; index < 26; index += 1) {
    const turn = random() * 6.3;
    const long = 0.35 + random() * 0.9;
    let foot = [CRYSTALS[0] + (random() - 0.5) * 2.2, CRYSTALS[1] + 0.2 + random() * 1.7, CRYSTALS[2] + 0.5 + (random() - 0.5) * 1.2];
    let rise = (random() - 0.2) * long * 1.3;
    if (index > 13) {
      const along = -3.6 + 6 * random();
      const out = 3.4 + 0.9 * random();
      foot = [FRAGMENT.x + FRAGMENT_FACE[1] * along + FRAGMENT_FACE[0] * out, 0, FRAGMENT.z - FRAGMENT_FACE[0] * along + FRAGMENT_FACE[1] * out];
      foot[1] = heightAt(foot[0], foot[2]) + 0.08 + 0.3 * random();
      rise = random() * 0.5 * long;
    }
    add([...foot, 1], [Math.cos(turn) * long, rise, Math.sin(turn) * long * 0.6, 10 + random() * 9], 7);
  }
  // Thin white arcs flicker in the air before the wood on the left.
  for (let index = 0; index < 11; index += 1) {
    const turn = random() * 6.3;
    const long = 1.2 + 2.6 * random();
    add([-26 - 13 * random(), 1.5 + 7 * random(), -6 - 28 * random(), 1], [Math.cos(turn) * long, (random() - 0.7) * long * 0.8, Math.sin(turn) * long, 20 + random() * 9], 7);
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

/* ------------------------------------------------------------------ */
/* Pale blossom on the far shore                                        */
/* ------------------------------------------------------------------ */

const HAZE_VERTEX = `
  attribute float seed;
  varying vec3 vPoint;
  varying vec2 vSpot;
  varying float vSeed;
  void main() {
    vPoint = position;
    vSpot = uv;
    vSeed = seed;
    gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
  }
`;

// A bush: a ragged heap of small white flowers that thin out to its edge, on dark twigs.
const HAZE_FRAGMENT = `
  varying vec3 vPoint;
  varying vec2 vSpot;
  varying float vSeed;
  ${AIR_GLSL}
  void main() {
    if (vPoint.y < mirrorFloor) { discard; }
    vec2 place = vSpot * vec2(3.4, 1.7) + vSeed * 17.0;
    float heap = noise(place * 0.9) * 0.55 + noise(place * 2.3) * 0.45;
    float top = 0.05 + 1.35 * smoothstep(0.2, 0.85, heap);
    float edge = (1.0 - pow(abs(vSpot.x * 2.0 - 1.0), 2.4)) * top - vSpot.y;
    float flowers = noise(place * 9.0) * 0.55 + noise(place * 21.0) * 0.45;
    if (edge < 0.0 || flowers < 0.52 - 0.34 * smoothstep(0.0, 0.42, edge)) { discard; }
    vec3 colour = mix(vec3(0.050, 0.085, 0.110), vec3(0.24, 0.29, 0.33), smoothstep(0.42, 0.80, flowers));
    colour *= (0.30 + 0.85 * smoothstep(0.0, 0.6, vSpot.y)) * (0.35 + 1.1 * heap) * (1.0 + flash);
    gl_FragColor = vec4(mix(colour, airColour(normalize(vPoint - cameraPosition)) * 1.2, 0.8 * airAt(vPoint, cameraPosition)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// Makes the band of pale blossoming bushes along the far shore, on both sides of the
// shard, as one mesh of cards that cross.
export function makeBlossom(THREE, uniforms, random, wanted, heightAt) {
  const positions = [];
  const spots = [];
  const seeds = [];
  const indices = [];
  let placed = 0;
  for (let tries = 0; placed < wanted && tries < 9000; tries += 1) {
    const pointX = -52 + random() * 92;
    const pointZ = -50 + random() * 46;
    const away = marshAway(pointX, pointZ);
    const isFar = pointZ < -33 || pointX < -27 || (pointX > 29 && pointZ < -14);
    if (away < -0.6 || away > 2.6 || !isFar || fractalNoise(pointX * 0.12 + 5, pointZ * 0.12 + 5, 677, 2) < 0.46) {
      continue;
    }
    const wide = 2.2 + 2.2 * random();
    const tall = 1.5 + 0.9 * random();
    const foot = Math.max(heightAt(pointX, pointZ), WATER) - 0.12;
    const turn = random() * 3.14;
    for (const side of [0, 1.35]) {
      const first = positions.length / 3;
      const seed = random();
      for (const [across, up] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        positions.push(pointX + Math.cos(turn + side) * (across - 0.5) * wide, foot + up * tall, pointZ + Math.sin(turn + side) * (across - 0.5) * wide);
        spots.push(across, up);
        seeds.push(seed);
      }
      indices.push(first, first + 1, first + 2, first + 2, first + 1, first + 3);
    }
    placed += 1;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(spots), 2));
  geometry.setAttribute("seed", new THREE.BufferAttribute(new Float32Array(seeds), 1));
  geometry.setIndex(indices);
  const material = new THREE.ShaderMaterial({ uniforms: Object.assign({}, uniforms), vertexShader: HAZE_VERTEX, fragmentShader: HAZE_FRAGMENT, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = "around-blossom";
  return mesh;
}

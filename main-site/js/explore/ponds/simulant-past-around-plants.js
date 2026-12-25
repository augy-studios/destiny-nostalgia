// Explore: what grows in the Simulant Past. The gold grass and the magenta flower
// spikes stand round the eye wherever it goes (see makeRoundMaterial in
// simulant-past-around-look.js); the taller things stand where they are: stalks with
// round seed heads, red reeds at the water, branches with stars of red leaves.

import { countFor } from "../../fishing/scene-parts.js";
import { CARDS } from "./simulant-past-around-paint.js";
import { CHANNEL_HALF, MAP_HALF, MAP_MIDDLE, TERRACES, WATER, awayFromChannel, earthAt, flowersAt, insideTerrace, roughAt, shoreDistance } from "./simulant-past-around-plan.js";

/* ------------------------------------------------------------------ */
/* Round the eye                                                        */
/* ------------------------------------------------------------------ */

// How far the grass and the flowers reach, in metres across.
export const GRASS_REACH = { low: 32, medium: 44, high: 62 };
export const FLOWER_REACH = { low: 56, medium: 80, high: 106 };

// One tuft: `cards` crossed cards, with their picture's square `box`. `wide` and `tall` in
// metres at size 1.
function tuftGeometry(THREE, cards, box, wide, tall) {
  const geometry = new THREE.InstancedBufferGeometry();
  const positions = [];
  const uvs = [];
  const indices = [];
  for (let card = 0; card < cards; card += 1) {
    const angle = (card / cards) * Math.PI;
    const first = positions.length / 3;
    for (const [across, up] of [[-0.5, 0], [0.5, 0], [-0.5, 1], [0.5, 1]]) {
      positions.push(Math.cos(angle) * across * wide, up * tall, Math.sin(angle) * across * wide);
      uvs.push(box[0] + (box[2] - box[0]) * (across + 0.5), box[3] - (box[3] - box[1]) * up);
    }
    indices.push(first, first + 1, first + 2, first + 2, first + 1, first + 3);
  }
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
  // Without normals three.js would shade each card flat.
  geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(positions.length).fill(0.577), 3));
  geometry.setIndex(indices);
  return geometry;
}

// Makes a mesh of tufts that go along with the eye.
function makeRound(THREE, random, geometry, material, many, name) {
  const tufts = new Float32Array(many * 4);
  for (let index = 0; index < tufts.length; index += 1) {
    tufts[index] = random();
  }
  geometry.setAttribute("tuft", new THREE.InstancedBufferAttribute(tufts, 4));
  geometry.instanceCount = many;
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.frustumCulled = false;
  mesh.receiveShadow = false;
  return mesh;
}

// Adds the grass and the flowers to the group. Returns { setShown(isShown), setShare(share) }.
export function addRoundPlants(THREE, group, random, quality, materials) {
  const inset = 0.006;
  const spike = [CARDS.spike[0] + inset, CARDS.spike[1] + inset, CARDS.spike[2] - inset, CARDS.spike[3] - inset];
  const grass = makeRound(THREE, random, tuftGeometry(THREE, 2, [0.004, 0, 0.996, 0.995], 1.7, 0.95), materials.grass, countFor(quality, 6900, 3020, 1130), "around-grass");
  const flowers = makeRound(THREE, random, tuftGeometry(THREE, 2, spike, 0.95, 1.15), materials.flowers, countFor(quality, 3600, 1880, 600), "around-flowers");
  group.add(grass, flowers);
  const whole = [grass.geometry.instanceCount, flowers.geometry.instanceCount];
  return {
    // Nobody sees single blades from high up, or from far under the land.
    setShown(isShown) {
      grass.visible = isShown;
      flowers.visible = isShown;
    },
    setShare(share) {
      grass.geometry.instanceCount = Math.ceil(whole[0] * share);
      flowers.geometry.instanceCount = Math.ceil(whole[1] * share);
    },
  };
}

/* ------------------------------------------------------------------ */
/* In their places                                                      */
/* ------------------------------------------------------------------ */

// Groups the pictures show: { box, x, z, reach, many, tall }.
const GROUPS = [
  // Stalks with seed heads over the long pond (06), in the meadow (03, 05), by the great
  // cylinder (09).
  { box: "stalk", x: 30, z: 60, reach: 4, many: 7, tall: 2.3 }, { box: "stalk", x: 27, z: 108, reach: 4.5, many: 9, tall: 2 }, { box: "stalk", x: -74, z: 34, reach: 4, many: 3, tall: 3 },
  { box: "stalk", x: -84, z: 14, reach: 4, many: 5, tall: 2.6 }, { box: "stalk", x: -2, z: -84, reach: 3, many: 6, tall: 2.1 }, { box: "stalk", x: -13, z: 7, reach: 3, many: 6, tall: 1.8 }, { box: "stalk", x: 14, z: 8, reach: 3, many: 5, tall: 1.9 },
  // Stars of red leaves (08).
  { box: "star", x: 90, z: 60, reach: 3.4, many: 9, tall: 1.7 }, { box: "star", x: 95, z: 63, reach: 3, many: 9, tall: 1.5 }, { box: "star", x: 54, z: 34, reach: 4, many: 8, tall: 1.3 }, { box: "star", x: 122, z: 30, reach: 6, many: 12, tall: 1.6 }, { box: "star", x: -86, z: -50, reach: 5, many: 9, tall: 1.6 },
  // Red reeds and a thicket (03, 02).
  { box: "reed", x: 38, z: 98, reach: 6, many: 12, tall: 1.9 }, { box: "reed", x: -2, z: -7, reach: 3, many: 10, tall: 0.8 }, { box: "reed", x: 34, z: 49, reach: 2.6, many: 18, tall: 2.2 }, { box: "reed", x: 41, z: 53, reach: 2, many: 8, tall: 2 },
];

// Adds a pair of crossed cards.
function addPlant(yard, random, name, pointX, height, pointZ, tall) {
  yard.moveTo(pointX, pointZ);
  const turn = random() * Math.PI;
  const tone = 0.78 + 0.36 * random();
  const wide = tall * (0.9 + 0.3 * random());
  for (const facing of [turn, turn + 1.5]) {
    yard.addCard(CARDS[name], [pointX, height - 0.1, pointZ], [Math.cos(facing) * wide, 0, Math.sin(facing) * wide], [0, tall, 0], [tone, tone, tone], 0.05 * tall);
  }
}

// Adds all of them.
export async function addStandingPlants(yard, random, quality, ground, breathe) {
  const share = countFor(quality, 1.5, 1, 0.5);
  for (const group of GROUPS) {
    for (let plant = 0; plant < group.many * share; plant += 1) {
      const angle = random() * Math.PI * 2;
      const out = Math.sqrt(random()) * group.reach;
      const pointX = group.x + Math.cos(angle) * out;
      const pointZ = group.z + Math.sin(angle) * out;
      const height = ground.heightAt(pointX, pointZ);
      if (height > WATER - 0.35) {
        addPlant(yard, random, group.box, pointX, height, pointZ, group.tall * (0.7 + 0.5 * random()));
      }
    }
  }
  await breathe();
  // Reeds in loose bands along the shores, and single plants all over the land.
  const many = countFor(quality, 1300, 620, 180);
  let placed = 0;
  for (let attempt = 0; attempt < many * 30 && placed < many; attempt += 1) {
    const pointX = MAP_MIDDLE[0] + (random() * 2 - 1) * (MAP_HALF - 16);
    const pointZ = MAP_MIDDLE[1] + (random() * 2 - 1) * (MAP_HALF - 16);
    const shore = shoreDistance(pointX, pointZ);
    const isByWater = shore > -0.8 && shore < 5;
    if (shore < -0.8 || Math.hypot(pointX, pointZ - 2) < 5 || (!isByWater && random() < 0.93) || awayFromChannel(pointX, pointZ) < CHANNEL_HALF + 10) {
      continue;
    }
    if (Math.abs(insideTerrace(TERRACES[0], pointX, pointZ)) < 5) {
      continue;
    }
    const patch = roughAt(pointX * 0.09 + 300, pointZ * 0.09, 2);
    let name = "reed";
    let tall = 0.7 + 0.9 * random();
    if (isByWater) {
      if (patch < 0.52) {
        continue;
      }
    } else if (flowersAt(pointX, pointZ) > 0.4) {
      name = "spike";
      tall = 1 + 0.5 * random();
    } else if (patch > 0.55) {
      name = "stalk";
      tall = 1.4 + 1.2 * random();
    } else if (patch < 0.36) {
      name = "star";
      tall = 0.9 + 0.8 * random();
    }
    const height = ground.heightAt(pointX, pointZ);
    if (name !== "reed" && earthAt(pointX, pointZ, height, 0) > 0.7 && random() < 0.7) {
      continue;
    }
    placed += 1;
    addPlant(yard, random, name, pointX, height, pointZ, tall);
  }
  await breathe();
}

/* ------------------------------------------------------------------ */
/* In the air                                                           */
/* ------------------------------------------------------------------ */

// Pink petals and bright specks that drift by, round the eye as well.
export function makePetals(THREE, random, quality, sway, sceneColour) {
  const many = countFor(quality, 260, 150, 60);
  const places = new Float32Array(many * 3);
  const looks = new Float32Array(many * 2);
  for (let index = 0; index < many; index += 1) {
    places.set([random(), random(), random()], index * 3);
    looks.set([random(), random()], index * 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(places, 3));
  geometry.setAttribute("look", new THREE.BufferAttribute(looks, 2));
  const material = new THREE.ShaderMaterial({
    uniforms: { swayTime: sway.swayTime, swayGust: sway.swayGust, petal: { value: sceneColour(THREE, "#e77aa8") }, speck: { value: sceneColour(THREE, "#ffe9d2") }, tall: { value: 700 } },
    vertexShader: `
      uniform float swayTime;
      uniform float swayGust;
      uniform float tall;
      attribute vec2 look;
      varying vec2 lookHere;
      varying float fade;
      void main() {
        lookHere = look;
        vec3 box = vec3(34.0, 16.0, 34.0);
        vec3 drift = vec3(0.5 + look.x * 0.5, -0.1 - 0.12 * look.y, 0.24) * swayTime * (0.6 + swayGust);
        drift += vec3(sin(swayTime * 0.6 + look.x * 40.0), sin(swayTime * 0.9 + look.y * 40.0) * 0.6, cos(swayTime * 0.5 + look.x * 20.0));
        vec3 place = mod(position * box + drift - cameraPosition + box * 0.5, box) - box * 0.5;
        fade = smoothstep(17.0, 9.0, length(place)) * smoothstep(0.7, 1.8, length(place));
        vec4 seen = viewMatrix * vec4(place + cameraPosition, 1.0);
        gl_Position = projectionMatrix * seen;
        gl_PointSize = clamp((0.03 + 0.05 * look.y) * tall / max(0.5, -seen.z), 1.0, 14.0);
      }`,
    fragmentShader: `
      uniform vec3 petal;
      uniform vec3 speck;
      varying vec2 lookHere;
      varying float fade;
      void main() {
        vec2 at = gl_PointCoord - 0.5;
        float turn = lookHere.x * 30.0;
        at = vec2(at.x * cos(turn) - at.y * sin(turn), at.x * sin(turn) + at.y * cos(turn));
        float shape = smoothstep(0.5, 0.34, length(at * vec2(1.0, 1.9)));
        if (shape * fade < 0.02) {
          discard;
        }
        vec3 colour = mix(petal, speck, step(0.66, lookHere.y));
        gl_FragColor = vec4(colour, shape * fade * 0.85);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false,
  });
  const petals = new THREE.Points(geometry, material);
  petals.name = "around-petals";
  petals.frustumCulled = false;
  petals.renderOrder = 5;
  return petals;
}

// Shuro Chi: her pergola on the terrace (see shuro-chi-scene.js), after the second encounter's arena in
// Last Wish. A round dais of night-blue stone with glowing orbits on it, worn carved steps, pale polished
// stone with drifted sand, and over it a round canopy: slim, tall bronze pillars that open into arches under a
// painted night sky with a ring of warm light. Its ring is broken: on the right (+x) a dark rock face stands close to
// it, on the left the plaster wall of a round tower. Behind it a stepped ramp climbs to a raised terrace with
// flat-topped trees and a second, smaller canopy. Then come tall bronze fins, a bridge and cliffs in blue haze.
//
// She floats over the middle of the dais, at 0, 0. The three crystal plates stand round it.

import { clamp, makeRandom, paintDais, paintLeaves } from "./shuro-chi-scene-paint.js";
import { bentBar, limb, loft, turned } from "./shuro-chi-scene-shapes.js";
import { makePlates } from "./shuro-chi-scene-plates.js";

export const DAIS_HEIGHT = 0.34;
const PRISM_AWAY = 9.3;
// Front left, behind her, front right: as the rules number them.
export const PRISM_PLACES = [[-PRISM_AWAY * 0.866, 0, PRISM_AWAY * 0.5], [0, 0, -PRISM_AWAY], [PRISM_AWAY * 0.866, 0, PRISM_AWAY * 0.5]];

// The canopy: how many pillars its ring has room for and how far out they stand, where its arches start and end, and
// how high and wide the painted sky is.
const PILLAR_COUNT = 8;
const PILLAR_RING = 12.5;
const SPRING = 7.2;
const ARCH_TOP = 9.5;
const CEILING = 11.2;
const SKY_RADIUS = 8;
// The pillars that aren't there because the rock stands in their place, and the bays without an arch. A bay has the
// number of the pillar before it.
const NO_PILLARS = [2];
const NO_ARCHES = [1, 2];
// The front pillar on the right, which stands in the way when you look from that side.
const FRONT_PILLAR = 0;
// The raised terrace behind: from which angle to which it runs, where its steps start and end, and how high it is.
const TERRACE = { from: 3.22, to: 4.5, start: 15.4, top: 19.6, high: 1.9 };

// Where the sun stands, as seen from her: low, behind her on the right, between the rock and the trees.
export const SUN_FROM = [15, 12, -31];

const STONE = 0xffe3b6;
const BRONZE = 0x9a7a5a;
const RIM = 0xb8987a;

// Smooth noise for the shaders of the light and the haze.
const HAZE_NOISE = `
float hashAt(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float bumpAt(vec2 p) { vec2 c = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hashAt(c), hashAt(c + vec2(1, 0)), f.x), mix(hashAt(c + vec2(0, 1)), hashAt(c + vec2(1, 1)), f.x), f.y); }
float cloudAt(vec2 p) { return bumpAt(p) * 0.52 + bumpAt(p * 2.1 + 7.0) * 0.28 + bumpAt(p * 4.4 + 3.0) * 0.2; }
`;

// A place on a circle round her, `angle` counted from the front.
function around(radius, angle, y) {
  return [Math.sin(angle) * radius, y, Math.cos(angle) * radius];
}

// Builds the pergola. Returns { group, plates, frontMesh, setMood(share), animate(seconds, delta) }. frontMesh is the pillar
// that the crystal phase looks past, with its arches, so the screen can leave it out there.
export function buildPergola(kit, clock) {
  const { THREE } = kit;
  const random = makeRandom(2018);
  const group = new THREE.Group();
  const isLow = kit.quality === "low";
  let sides = 96;
  if (isLow) {
    sides = 32;
  }

  function addStill(batch, name, castsShadow, options = {}) {
    const mesh = new THREE.Mesh(batch.join(), kit.surface(name, true, options));
    mesh.castShadow = castsShadow;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  }

  /* The floor, the dais and its steps. */

  const stone = kit.makeBatch(3.4);
  stone.add(turned(THREE, [[24, 0], [15, 0], [7.2, 0]], { sides, tile: 3.4 }), { colour: STONE, worn: 0.3 });
  stone.add(turned(THREE, [[25.4, -0.5], [25.4, 0.35], [24, 0.35], [24, 0]], { sides, tile: 3 }), { colour: 0xc9ae88, worn: 0.4 });
  // Seams between the great curved slabs, sunk a little, a hand wide, each its own shade of old brown.
  for (const [radius, from, to] of [[13.4, 0.2, 5.6], [18.2, -0.6, 3.1], [18.2, 3.5, 5.2]]) {
    stone.add(turned(THREE, [[radius + 0.06, 0.004], [radius, 0.004]], { sides, tile: 1, from, to }), { colour: 0x5a4630, worn: 0.6 });
  }
  for (let seam = 0; seam < 13; seam += 1) {
    const angle = (seam / 13) * Math.PI * 2 + (random() - 0.5) * 0.2;
    stone.box(0.06, 0.008, 4.6, { at: around(14.6, angle, 0.002), turn: [0, angle, 0], colour: 0x5a4630, worn: 0.6 });
  }
  for (const [outer, inner, high] of [[6.75, 5.95, 0.17], [5.95, 5.3, 0.34]]) {
    stone.add(turned(THREE, [[outer - 0.05, high], [outer - 0.3, high + 0.012], [inner + 0.12, high + 0.012], [inner, high]], { sides, tile: 2.4 }), { colour: 0xb48a62, worn: 0.6 });
  }
  addStill(stone, "stone", false);

  const carved = kit.makeBatch(1.6);
  // A band of brown leaves set into the floor, then two worn steps with rounded lips.
  carved.add(turned(THREE, [[7.7, 0.012], [6.75, 0.012]], { sides, strip: [0.757, 0.993], repeats: 11 }), { colour: 0xb27a4a, worn: 0.6, keepsMap: true });
  for (const [outer, low, high] of [[6.75, 0, 0.17], [5.95, 0.17, 0.34]]) {
    carved.add(turned(THREE, [[outer, low], [outer + 0.02, high - 0.06], [outer - 0.05, high]], { sides, strip: [0.257, 0.493], repeats: 12 }), { colour: 0xe0b487, worn: 0.5, keepsMap: true });
  }
  carved.add(turned(THREE, [[5.3, 0.34], [5.2, 0.4], [5.06, 0.4], [5.0, 0.33]], { sides, tile: 1 }), { colour: 0xa08468, worn: 0.5 });
  const plates = makePlates(kit, group, carved, PRISM_PLACES, { size: 1, rim: RIM, glow: 0x4fd8f2, pool: 0.16 });

  addStill(carved, "trim", false);

  // The disc itself, and the orbits, which glow by themselves.
  let daisSize = 1024;
  if (isLow) {
    daisSize = 512;
  }
  const { colours, lines } = paintDais(daisSize, kit.noise);
  const daisMaterial = kit.own(new THREE.MeshLambertMaterial({ map: kit.makeTexture(colours), emissiveMap: kit.makeTexture(lines), color: new THREE.Color(0x8a8f9c), emissive: new THREE.Color(0xa8dcec), emissiveIntensity: 0.7 }));
  const dais = new THREE.Mesh(kit.own(new THREE.CircleGeometry(5.04, sides)), daisMaterial);
  dais.rotation.x = -Math.PI / 2;
  dais.position.y = DAIS_HEIGHT;
  dais.receiveShadow = true;
  group.add(dais);

  /* Pillars, arches, the ring they carry and the painted sky. */

  const bronze = kit.makeBatch(1.5);
  const front = kit.makeBatch(1.5);
  let corners = 16;
  let archSteps = 9;
  if (isLow) {
    corners = 6;
    archSteps = 4;
  }

  // A round canopy on slim pillars. `at` is the middle of its floor. Pillars and bays are left out by their numbers.
  function canopy(at, ring, count, base, spring, archTop, thick, missingPillars, missingArches, frontPillar) {
    const step = (Math.PI * 2) / count;
    const half = Math.sin(step / 2) * ring;
    const shaft = [[0.46, 0], [0.46, 0.1], [0.34, 0.3], [0.25, 0.7], [0.205, 1.6], [0.19, 3.6], [0.19, spring - 0.9], [0.23, spring - 0.45], [0.29, spring - 0.3], [0.25, spring - 0.12], [0.24, spring]].map(([radius, y]) => {
      return [radius * thick, y];
    });
    function onRing(radius, angle, y) {
      const [x, , z] = around(radius, angle, 0);
      return [at[0] + x, base + y, at[1] + z];
    }
    for (let pillar = 0; pillar < count; pillar += 1) {
      const angle = (pillar + 0.5) * step;
      let batch = bronze;
      let archBatch = bronze;
      if (pillar === frontPillar) {
        batch = front;
        archBatch = front;
      } else if (frontPillar !== null && pillar === (frontPillar + count - 1) % count) {
        archBatch = front;
      }
      if (!missingPillars.includes(pillar)) {
        // Four ribs with deep grooves between them, on a foot that spreads like a root.
        batch.add(turned(THREE, shaft, { sides: corners, tile: 1.5, lobes: [8, 0.3], isFlat: false }), { at: onRing(ring, angle, 0), turn: [0, angle, 0], colour: BRONZE, worn: 0.5 });
        for (const lean of [-1, 1]) {
          batch.add(bentBar(THREE, [[0, 0.02, 0.05], [0.3, 0.14, 0.08], [0.34, 0.6, 0.06], [0.24, 1.5, 0.035], [0.22, 2.4, 0.015]].map(([x, y, wide]) => {
            return [x * lean * thick, y, wide];
          }), 0.1, 0.18), { at: onRing(ring, angle, 0), turn: [0, angle, 0], colour: 0x6b5440, worn: 0.5 });
          // The top of a pillar opens like a branch into the arches on both sides.
          let bay = pillar;
          if (lean < 0) {
            bay = (pillar + count - 1) % count;
          }
          if (missingArches.includes(bay)) {
            continue;
          }
          let branchBatch = batch;
          if (bay === frontPillar || (frontPillar !== null && bay === (frontPillar + count - 1) % count)) {
            branchBatch = front;
          }
          branchBatch.add(bentBar(THREE, [[0.05, spring - 1.8, 0.03], [0.14, spring - 0.6, 0.06], [0.42, spring + 0.5, 0.08], [1.1, spring + 1.5, 0.06]].map(([x, y, wide]) => {
            return [x * lean * thick, y, wide];
          }), 0.1, 0.42 * thick), { at: onRing(ring, angle, 0), turn: [0, angle, 0], colour: 0x8a6c50, worn: 0.5 });
        }
      }
      if (missingArches.includes(pillar)) {
        continue;
      }
      // The arch to the next pillar: a bar that rises to a blunt point, and the metal between it and the ring.
      const middle = angle + step / 2;
      const arch = [];
      const web = [];
      for (let part = -archSteps; part <= archSteps; part += 1) {
        const share = part / archSteps;
        const x = share * (half - 0.12);
        const y = spring - 0.1 + (archTop - spring) * (1 - Math.abs(share) ** 2.6) ** 0.62;
        arch.push([x, y]);
        web.push([[x, y, 0.08], [share * half, archTop + 0.5, 0.08], [share * half, archTop + 0.5, -0.08], [x, y, -0.08]]);
      }
      const archAt = onRing(Math.cos(step / 2) * ring, middle, 0);
      archBatch.add(bentBar(THREE, arch, 0.1, 0.42), { at: archAt, turn: [0, middle, 0], colour: BRONZE, worn: 0.5 });
      archBatch.add(loft(THREE, web, { isFlat: true }), { at: archAt, turn: [0, middle, 0], colour: 0x7c6148, worn: 0.6 });
      for (const share of [-0.8, 0.8]) {
        archBatch.hoop(0.24, 0.04, 14, { at: [archAt[0] + Math.cos(middle) * half * share, base + archTop - 0.35, archAt[2] - Math.sin(middle) * half * share], turn: [0, middle, 0], colour: 0x7a6148, worn: 0.4 });
      }
    }
    // The ring the arches carry, in three mouldings, and the roof on it.
    bronze.add(turned(THREE, [[ring - 0.35, archTop + 0.4], [ring + 0.3, archTop + 0.35], [ring + 0.42, archTop + 0.6], [ring + 0.35, archTop + 0.75], [ring + 0.72, archTop + 1.1], [ring + 0.8, archTop + 1.45], [ring + 0.55, archTop + 1.6], [ring * 0.8, archTop + 2.4], [0.01, archTop + 3]], { sides, tile: 2 }), { at: [at[0], base, at[1]], colour: BRONZE, worn: 0.5 });
  }
  canopy([0, 0], PILLAR_RING, PILLAR_COUNT, 0, SPRING, ARCH_TOP, 1, NO_PILLARS, NO_ARCHES, FRONT_PILLAR);
  // The second canopy, up on the terrace.
  const pavilion = around(27.5, 3.92, 0);
  canopy([pavilion[0], pavilion[2]], 4.6, 6, TERRACE.high, 7.6, 9.4, 1.3, [], [], null);

  // The vault: ribs of bronze that run in to the painted sky.
  bronze.add(turned(THREE, [[PILLAR_RING - 0.3, ARCH_TOP + 0.4], [11, ARCH_TOP + 0.95], [9.4, ARCH_TOP + 1.4], [SKY_RADIUS + 0.3, CEILING - 0.1], [SKY_RADIUS - 0.1, CEILING - 0.05]], { sides, tile: 3, isFlat: false }), { colour: 0x7a604a, worn: 0.6 });
  let ribs = PILLAR_COUNT * 3;
  if (isLow) {
    ribs = PILLAR_COUNT;
  }
  for (let rib = 0; rib < ribs; rib += 1) {
    const angle = ((rib + 0.5) / ribs) * Math.PI * 2;
    bronze.add(limb(THREE, [[12, ARCH_TOP + 0.5, 0.11], [10.6, ARCH_TOP + 1.02, 0.09], [9.2, ARCH_TOP + 1.4, 0.08], [SKY_RADIUS + 0.1, CEILING - 0.14, 0.07]].map(([radius, y, thick]) => {
      return [...around(radius, angle, y), thick];
    }), 5, { isFlat: true }), { colour: 0xb08c66, worn: 0.4 });
  }
  addStill(bronze, "bronze", true);
  const frontMesh = addStill(front, "bronze", true);

  const skyUniforms = { moment: clock, mood: { value: 0 } };
  const paintedSky = new THREE.Mesh(kit.own(new THREE.CircleGeometry(SKY_RADIUS, 64)), kit.glowMaterial(skyUniforms, `uniform float moment; uniform float mood;
    float hashAt(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float bumpAt(vec2 p) { vec2 c = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hashAt(c), hashAt(c + vec2(1, 0)), f.x), mix(hashAt(c + vec2(0, 1)), hashAt(c + vec2(1, 1)), f.x), f.y); }
    float cloudAt(vec2 p) { return bumpAt(p) * 0.5 + bumpAt(p * 2.1 + 7.0) * 0.27 + bumpAt(p * 4.3 + 3.0) * 0.15 + bumpAt(p * 9.1) * 0.08; }`, `
    vec2 p = (place - 0.5) * 20.2; float away = length(p);
    float cloud = cloudAt(p * 0.32 + vec2(3.0, 9.0)); float dustOfStars = smoothstep(0.45, 0.75, cloudAt(p * 0.45 + 17.0));
    vec3 colour = mix(vec3(0.03, 0.018, 0.016), vec3(0.14, 0.08, 0.075), smoothstep(0.4, 0.8, cloud)) + vec3(0.2, 0.085, 0.04) * smoothstep(0.5, 0.9, cloudAt(p * 0.5 + 40.0));
    vec2 cell = floor(p * 5.0); float seed = hashAt(cell); vec2 inside = fract(p * 5.0) - 0.5 - (vec2(hashAt(cell + 3.0), hashAt(cell + 8.0)) - 0.5) * 0.6;
    colour += vec3(0.85, 0.9, 1.0) * smoothstep(0.12, 0.0, length(inside)) * step(0.5, seed) * (0.3 + 0.7 * hashAt(cell + 5.0));
    vec2 speck = floor(p * 14.0); colour += vec3(0.75, 0.68, 0.62) * step(0.72, hashAt(speck)) * hashAt(speck + 2.0) * dustOfStars * 0.55;
    // Violet streaks that fall across it like shooting stars.
    vec2 slant = vec2(p.x * 0.55 + p.y * 0.84, p.x * -0.84 + p.y * 0.55);
    float lane = floor(slant.y * 0.9); float start = hashAt(vec2(lane, 2.0)) * 14.0 - 7.0;
    float along = slant.x - start; float off = abs(fract(slant.y * 0.9) - 0.5);
    colour += vec3(0.6, 0.3, 1.0) * step(0.55, hashAt(vec2(lane, 9.0))) * smoothstep(0.05, 0.0, off) * smoothstep(0.0, 0.2, along) * smoothstep(3.4, 0.0, along) * 1.4;
    // The ring of warm light, in broken arcs.
    float angle = atan(p.y, p.x); float fromRing = (away - 9.55) / 0.07; float ring = exp(-fromRing * fromRing);
    float gap = smoothstep(0.0, 0.03, abs(fract(angle * 0.9549 + 0.2) - 0.5) - 0.02);
    colour += (vec3(1.0, 0.9, 0.78) * ring * 2.2 + vec3(1.0, 0.5, 0.24) * exp(-abs(away - 9.55) * 2.2) * 0.3) * gap;
    colour = mix(colour, colour * vec3(1.0, 0.62, 0.45) + vec3(0.1, 0.03, 0.008), mood * 0.8);
    result = vec4(colour, 1.0);`, { blending: THREE.NormalBlending, transparent: false, depthWrite: true }));
  paintedSky.rotation.x = Math.PI / 2;
  paintedSky.position.y = CEILING;
  group.add(paintedSky);

  /* What stands beyond: walls with planters, trees, fins, cliffs and the sky. */

  const rockBatch = kit.makeBatch(2.4);
  const leaves = [];
  // An old tree bent by the wind. Its branches end in a few flat pads of leaves, each at its own height.
  function tree(x, base, z, high, lean) {
    const crown = [x + lean, base + high * 0.62, z];
    const trunk = [[x - lean * 0.16, base - 0.1, z, 0.5], [x - lean * 0.1, base + high * 0.12, z + 0.1, 0.33], [x + lean * 0.28, base + high * 0.28, z - 0.15, 0.27], [x + lean * 0.36, base + high * 0.44, z, 0.23], [crown[0], crown[1], crown[2], 0.17]];
    rockBatch.add(limb(THREE, trunk, 8, {}), { colour: 0x7a5a42, worn: 0.6 });
    let pads = 6;
    let clumps = 24;
    let twigs = 3;
    if (isLow) {
      pads = 4;
      clumps = 12;
      twigs = 0;
    }
    for (let pad = 0; pad < pads; pad += 1) {
      const angle = (pad / pads) * Math.PI * 2 + random() * 0.9;
      const reach = (0.22 + random() * 0.32) * high;
      const end = [crown[0] + Math.cos(angle) * reach + lean * 0.3, base + high * (0.66 + random() * 0.36), z + Math.sin(angle) * reach * 0.7];
      const start = trunk[2 + (pad % 3)];
      const bend = [(start[0] + end[0]) / 2 + (random() - 0.5) * 0.7, (start[1] + end[1]) / 2 - random() * 0.4, (start[2] + end[2]) / 2];
      rockBatch.add(limb(THREE, [[start[0], start[1], start[2], 0.13], [...bend, 0.085], [...end, 0.03]], 5, {}), { colour: 0x674a36, worn: 0.6 });
      // Bare twigs under the pad.
      for (let twig = 0; twig < twigs; twig += 1) {
        rockBatch.add(limb(THREE, [[...bend, 0.04], [bend[0] + (random() - 0.5) * 1.6, bend[1] + random() * 0.8, bend[2] + (random() - 0.5), 0.025], [bend[0] + (random() - 0.5) * 2.6, bend[1] + 0.3 + random() * 0.9, bend[2] + (random() - 0.5) * 1.4, 0.006]], 3, {}), { colour: 0x5b4231, worn: 0.5 });
      }
      const wide = 1 + random() * 0.7;
      for (let clump = 0; clump < clumps; clump += 1) {
        const turnedBy = random() * Math.PI * 2;
        const away = Math.sqrt(random()) * wide;
        leaves.push([end[0] + Math.cos(turnedBy) * away * 1.3, end[1] + 0.1 + (random() * 0.4) * (1.2 - away / wide), end[2] + Math.sin(turnedBy) * away, 0.8 + random() * 0.8, 0]);
      }
    }
  }

  const outside = kit.makeBatch(2.2);
  // A round tub of stone with low plants in it.
  function planter(x, base, z, radius, high) {
    outside.add(turned(THREE, [[radius, 0], [radius * 1.03, high * 0.86], [radius * 1.08, high * 0.9], [radius * 1.06, high], [radius * 0.9, high * 0.98], [0.01, high * 0.94]], { sides: 22, tile: 2 }), { at: [x, base, z], colour: 0xc2a684, worn: 0.6 });
    let plants = 22;
    if (isLow) {
      plants = 8;
    }
    for (let plant = 0; plant < plants; plant += 1) {
      const angle = random() * Math.PI * 2;
      const away = Math.sqrt(random()) * radius;
      leaves.push([x + Math.cos(angle) * away, base + high + 0.12 + random() * 0.22, z + Math.sin(angle) * away, 0.5 + random() * 0.4, 2]);
    }
  }
  // The stepped ramp behind her, and the terrace it climbs to.
  const treads = [];
  const treadCount = 14;
  for (let tread = 0; tread < treadCount; tread += 1) {
    const from = TERRACE.start + ((TERRACE.top - TERRACE.start) * tread) / treadCount;
    treads.push([from, (TERRACE.high * tread) / treadCount], [from, (TERRACE.high * (tread + 1)) / treadCount]);
  }
  let arcSides = 40;
  if (isLow) {
    arcSides = 14;
  }
  outside.add(turned(THREE, [...treads, [33, TERRACE.high]], { sides: arcSides, tile: 2.6, from: TERRACE.from, to: TERRACE.to }), { colour: 0xfff0d2, worn: 0.5 });
  // Its two ends, and a low parapet along the top.
  for (const angle of [TERRACE.from, TERRACE.to]) {
    outside.add(bentBar(THREE, [[TERRACE.start - 0.5, -0.75], [TERRACE.start, -0.7], [TERRACE.top, TERRACE.high - 0.75], [33, TERRACE.high - 0.75]], 0.95, 0.45), { turn: [0, angle - Math.PI / 2, 0], colour: 0xa58a6a, worn: 0.6 });
  }
  for (const [from, to] of [[3.3, 3.5], [4.15, 4.42]]) {
    outside.add(turned(THREE, [[20.2, 0], [20.2, 1.15], [20.1, 1.2], [20.1, 1.35], [21, 1.35], [21, 0]], { sides: 12, tile: 2.2, from, to }), { at: [0, TERRACE.high, 0], colour: 0x9a8468, worn: 0.6 });
  }
  for (const [angle, away, base, radius, high, treeHigh, lean] of [
    [3.0, 19.4, 0, 1.6, 1, 7.2, 1.7], [3.42, 23.6, TERRACE.high, 1.9, 0.9, 7.6, -2], [3.68, 22.6, TERRACE.high, 1.5, 1, 6.4, 1.3], [2.28, 20.2, 0, 1.7, 1, 7, -1.6], [4.24, 23.5, TERRACE.high, 1.6, 0.9, 6.6, 1.2], [2.93, 24.6, 0, 1.4, 0.8, 5.8, 1.2],
  ]) {
    const [x, , z] = around(away, angle, 0);
    planter(x, base, z, radius, high);
    tree(x, base + high * 0.9, z, treeHigh, lean);
  }
  // Tubs without a tree, at the foot of the ramp and by the rock.
  for (const [angle, away, radius, high] of [[3.13, 14.6, 1.05, 0.7], [3.02, 14.1, 0.7, 0.45], [2.42, 15, 0.9, 0.6], [4.42, 14.4, 0.95, 1.1], [1.98, 14.3, 0.8, 0.5]]) {
    const [x, , z] = around(away, angle, 0);
    planter(x, 0, z, radius, high);
  }

  // The tower on the left: a round wall of old plaster with bands of moulding round it.
  const tower = around(18.9, 4.86, 0);
  const TOWER_RADIUS = 5.3;
  const plaster = kit.makeBatch(3.6);
  plaster.add(turned(THREE, [[TOWER_RADIUS, 0], [TOWER_RADIUS, 6.2], [TOWER_RADIUS, 17]], { sides, tile: 3.6 }), { at: tower, colour: 0x8c8078, worn: 0.6 });
  for (const [low, out, colour] of [[0, 0.45, 0x6f6258], [5.2, 0.35, 0x7c6e62], [6.5, 0.6, 0x85766a], [13.6, 0.5, 0x7c6e62]]) {
    plaster.add(turned(THREE, [[TOWER_RADIUS, low], [TOWER_RADIUS + out * 0.5, low + 0.05], [TOWER_RADIUS + out, low + 0.35], [TOWER_RADIUS + out, low + 0.55], [TOWER_RADIUS + out * 0.4, low + 0.75], [TOWER_RADIUS, low + 0.8]], { sides, tile: 2 }), { at: tower, colour, worn: 0.6 });
  }
  addStill(plaster, "plaster", true);
  // A bowl of plants that hangs from it, and an arch from the tower to the terrace.
  const bowl = [tower[0] + 5.2, 4.6, tower[2] + 2.4];
  outside.add(turned(THREE, [[0.01, -0.5], [0.4, -0.42], [0.8, -0.1], [0.95, 0.25], [0.85, 0.25], [0.01, 0.15]], { sides: 18, tile: 1.4 }), { at: bowl, colour: 0x6a5a4c, worn: 0.6 });
  for (let plant = 0; plant < 26; plant += 1) {
    leaves.push([bowl[0] + (random() - 0.5) * 1.7, bowl[1] + 0.5 - random() ** 2 * 1.8, bowl[2] + (random() - 0.5) * 1.7, 0.5 + random() * 0.4, 2]);
  }
  addStill(outside, "stone", true);

  // Tall bronze fins like sails at the edge of the terrace, each with one small lamp at its tip.
  const fins = kit.makeBatch(2);
  const lamps = [];
  for (const [angle, away, high, turn] of [[2.12, 13.9, 1.1, 0.5], [2.34, 17.6, 0.85, 0.2], [2.52, 23.6, 1, 0], [3.0, 26, 0.9, 0.4], [4.6, 13.2, 0.7, 2.6]]) {
    const at = around(away, angle, 0);
    fins.add(bentBar(THREE, [[-0.55, 0, 0.9], [-0.3, 0.7, 0.62], [0, 1.8, 0.42], [0.12, 3.2, 0.3], [0.1, 4.6, 0.16], [0, 5.4, 0.02]].map(([x, y, wide]) => {
      return [x * high, y * high, wide * high];
    }), 0.5, 0.14), { at, turn: [0, turn, 0], colour: 0xb08c60, worn: 0.6 });
    lamps.push([at[0], 5.6 * high + 0.4, at[2]]);
  }
  addStill(fins, "bronze", true);

  // A face of broken rock, `wide` radians of a circle round her, as seen from the inside. Ledges and clefts push it in
  // and out, and its top is ragged. options: { angle, away, wide, high, base, depth (metres it's pushed about), seed,
  // columns, rows }.
  function rockFace(options) {
    const { angle, away, wide, high, base, depth, seed, columns, rows } = options;
    const shape = new THREE.PlaneGeometry(1, 1, columns, rows);
    const place = shape.attributes.position;
    const tones = [];
    const metres = wide * away;
    for (let index = 0; index < place.count; index += 1) {
      const share = place.getX(index) + 0.5;
      const up = place.getY(index) + 0.5;
      const along = share * metres;
      const top = high * (0.6 + 0.62 * kit.noise.cloud(along * 0.16 + seed, seed)) * (0.5 + 0.5 * Math.min(1, Math.sin(share * Math.PI) * 2.6));
      const y = up * top;
      // Big blocks first, split by leaning clefts, then ledges, then small breaks.
      const blocks = kit.noise.cloud(along * 0.2 + y * 0.07 + seed, y * 0.11 + seed * 2);
      const cleft = Math.abs(kit.noise.cloud(along * 0.34 - y * 0.1 + seed + 50, y * 0.05 + 9) - 0.5) * 2;
      const ledge = kit.noise.cloud(along * 0.12 + seed + 90, y * 0.55 + along * 0.1);
      const small = kit.noise.cloud(along * 0.95 + seed, y * 0.95 + 31);
      let out = away - (blocks - 0.35) * depth * 1.5 + Math.max(0, 0.22 - cleft) * depth * 2.6 - (ledge - 0.5) * depth * 0.9 - (small - 0.5) * depth * 0.5;
      // It wraps away from her at both ends and at the top, so that it reads as a mass and not a sheet.
      out += Math.max(0, Math.abs(share - 0.5) * 2 - 0.78) * depth * 5 + Math.max(0, up - 0.86) * depth * 8;
      place.setXYZ(index, ...around(out, angle + (share - 0.5) * wide, base + y));
      tones.push(0.5 + Math.min(1, cleft * 2.2) * 0.45 + (small - 0.5) * 0.5 + up * 0.12);
    }
    shape.computeVertexNormals();
    shape.userData.tones = tones;
    return shape;
  }
  let fineness = 1;
  if (isLow) {
    fineness = 0.45;
  }
  // The dark rock that stands close on the right, in place of two pillars.
  const nearRock = kit.makeBatch(2.8);
  nearRock.add(rockFace({ angle: 1.52, away: 16.2, wide: 1.2, high: 16, base: -0.2, depth: 2.6, seed: 5, columns: Math.round(84 * fineness), rows: Math.round(56 * fineness) }), { colour: 0xe0b890, worn: 0.7 });
  nearRock.add(rockFace({ angle: 1.98, away: 21.5, wide: 0.42, high: 13, base: -0.2, depth: 2, seed: 23, columns: Math.round(30 * fineness), rows: Math.round(36 * fineness) }), { colour: 0xe0b890, worn: 0.7 });
  addStill(nearRock, "rock", true);

  // The cliffs: broken rock, far away and pale with haze.
  for (const [angle, away, high, wide, seed] of [[2.02, 52, 34, 0.42, 3], [2.42, 74, 22, 0.34, 11], [2.98, 92, 20, 0.3, 19], [3.36, 66, 25, 0.3, 27], [3.78, 58, 33, 0.4, 35], [4.34, 50, 32, 0.6, 43], [1.4, 50, 30, 0.8, 51], [5.2, 60, 26, 0.7, 59]]) {
    rockBatch.add(rockFace({ angle, away, wide, high, base: -9, depth: 5, seed, columns: Math.round(26 * fineness), rows: Math.round(22 * fineness) }), { colour: 0x8f8274, worn: 0.6 });
  }
  addStill(rockBatch, "rock", true);
  // A long thin bridge on open arches, far off between the cliffs.
  const bridge = kit.makeBatch(3);
  const bridgeAt = around(48, 2.6, 0);
  const bridgeTurn = [0, 2.6, 0];
  bridge.add(bentBar(THREE, [[-26, 1.6], [-12, 4.4], [2, 6], [16, 6.6], [30, 6.4]], 0.45, 1.6), { at: bridgeAt, turn: bridgeTurn, colour: 0x9aa6a4, worn: 0.4 });
  for (let span = 0; span < 5; span += 1) {
    const middle = -18 + span * 9.4;
    const top = 2.4 + Math.min(4, span * 1.35);
    bridge.add(bentBar(THREE, [[middle - 4.7, -9], [middle - 4.5, top - 4.5], [middle - 2.8, top - 1.2], [middle, top], [middle + 2.8, top - 1.2], [middle + 4.5, top - 4.5], [middle + 4.7, -9]], 0.26, 1), { at: bridgeAt, turn: bridgeTurn, colour: 0x9aa6a4, worn: 0.4 });
  }
  addStill(bridge, "stone", false);

  // Golden vines in thick bunches from the rim of the canopy, most of them on the side of the rock.
  let strands = 6;
  let vineStep = 0.22;
  if (isLow) {
    strands = 3;
    vineStep = 0.45;
  }
  for (const [angle, longest] of [[2.0, 5.2], [2.24, 2.6], [1.2, 3.2], [2.72, 1.4], [3.55, 1.8], [4.32, 2.6], [0.62, 2.4], [5.6, 1.8]]) {
    for (let strand = 0; strand < strands; strand += 1) {
      const long = longest * (0.45 + random() * 0.55);
      const aside = angle + (random() - 0.5) * 0.09;
      const out = PILLAR_RING + 0.4 + random() * 0.5;
      for (let down = 0; down < long; down += vineStep) {
        const [x, y, z] = around(out + (random() - 0.5) * 0.2, aside + (random() - 0.5) * 0.02, ARCH_TOP + 1 - down);
        leaves.push([x, y, z, 0.62 - (down / long) * 0.3, 1]);
      }
    }
  }
  const leafMap = kit.makeTexture(paintLeaves(256));
  const leafShape = kit.own(new THREE.PlaneGeometry(1, 1));
  const leafMaterial = kit.own(new THREE.MeshLambertMaterial({ map: leafMap, alphaTest: 0.4, side: THREE.DoubleSide, emissive: new THREE.Color(0x4a2e08), emissiveMap: leafMap }));
  const spray = kit.own(new THREE.InstancedMesh(leafShape, leafMaterial, leaves.length));
  const matrix = new THREE.Matrix4();
  // The last number says what a leaf belongs to: 0 a tree, 1 a vine, 2 a tub.
  leaves.forEach(([x, y, z, size, kind], index) => {
    const turn = new THREE.Quaternion();
    const colour = new THREE.Color([0xc2923a, 0xe0b840, 0xa08a34][kind]);
    if (kind === 0) {
      turn.setFromEuler(new THREE.Euler(-Math.PI / 2 + (random() - 0.5) * 1.5, (random() - 0.5) * 1.3, random() * 6));
    } else {
      turn.setFromEuler(new THREE.Euler((random() - 0.5) * 0.9, random() * 6, (random() - 0.5) * 1.2));
    }
    matrix.compose(new THREE.Vector3(x, y, z), turn, new THREE.Vector3(size, size, size));
    spray.setMatrixAt(index, matrix);
    spray.setColorAt(index, colour.multiplyScalar(0.55 + random() * 0.75));
  });
  spray.castShadow = true;
  spray.frustumCulled = false;
  group.add(spray);

  // The sky: bright teal and white behind thin cloud by day, and the brown-orange dusk of her song.
  const backdrop = new THREE.Mesh(kit.own(new THREE.SphereGeometry(130, 32, 16)), kit.glowMaterial(skyUniforms, `uniform float moment; uniform float mood;
    float hashAt(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
    float bumpAt(vec3 p) { vec3 c = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(mix(hashAt(c), hashAt(c + vec3(1, 0, 0)), f.x), mix(hashAt(c + vec3(0, 1, 0)), hashAt(c + vec3(1, 1, 0)), f.x), f.y), mix(mix(hashAt(c + vec3(0, 0, 1)), hashAt(c + vec3(1, 0, 1)), f.x), mix(hashAt(c + vec3(0, 1, 1)), hashAt(c + vec3(1, 1, 1)), f.x), f.y), f.z); }`, `
    vec3 way = normalize(spot); float up = way.y;
    vec3 drift = vec3(way.x * 3.0, way.y * 9.0, way.z * 3.0) + vec3(moment * 0.006, 0.0, 0.0);
    float cloud = bumpAt(drift) * 0.55 + bumpAt(drift * 2.3 + 5.0) * 0.3 + bumpAt(drift * 5.1) * 0.15;
    vec3 day = mix(vec3(0.7, 0.87, 0.87), vec3(0.26, 0.55, 0.64), smoothstep(0.02, 0.5, up));
    day = mix(day, vec3(0.97, 0.99, 0.95), smoothstep(0.4, 0.7, cloud) * 0.8);
    // The sun stands behind thin cloud, low over the bridge.
    float sunny = max(0.0, dot(way, normalize(vec3(15.0, 12.0, -31.0))));
    day += vec3(1.0, 0.93, 0.78) * (pow(sunny, 14.0) * 0.18 + pow(sunny, 90.0) * 0.6);
    vec3 dusk = mix(vec3(0.68, 0.31, 0.13), vec3(0.3, 0.115, 0.05), smoothstep(-0.05, 0.5, up)) * (0.72 + cloud * 0.5);
    dusk += vec3(0.5, 0.26, 0.1) * pow(sunny, 5.0) * 0.45;
    result = vec4(mix(day, dusk, mood), 1.0);`, { blending: THREE.NormalBlending, transparent: false, depthWrite: false, side: THREE.BackSide }));
  backdrop.renderOrder = -5;
  group.add(backdrop);

  // Shafts of sun that fall between the pillars, as long as the air is clear. Each is a sheet that runs the way the
  // light does.
  const shaftCorners = [];
  const shaftMap = [];
  const shaftIndices = [];
  const sunWay = new THREE.Vector3(...SUN_FROM).normalize();
  const shaftSide = new THREE.Vector3(sunWay.z, 0, -sunWay.x).normalize();
  for (const [x, z, wide] of [[-6.8, 2, 2.6], [-2.2, 4.6, 1.7], [2.6, 3, 3], [7.4, 6.4, 2.2]]) {
    const first = shaftCorners.length / 3;
    for (const [side, far] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) {
      const long = far * 27;
      shaftCorners.push(x + shaftSide.x * side * wide * 0.5 + sunWay.x * long, sunWay.y * long, z + shaftSide.z * side * wide * 0.5 + sunWay.z * long);
      shaftMap.push((side + 1) / 2, far);
    }
    shaftIndices.push(first, first + 1, first + 2, first + 1, first + 3, first + 2);
  }
  const shaftShape = kit.own(new THREE.BufferGeometry());
  shaftShape.setAttribute("position", new THREE.BufferAttribute(new Float32Array(shaftCorners), 3));
  shaftShape.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(shaftMap), 2));
  shaftShape.setIndex(shaftIndices);
  shaftShape.computeVertexNormals();
  const shafts = new THREE.Mesh(shaftShape, kit.glowMaterial(skyUniforms, "uniform float moment; uniform float mood;" + HAZE_NOISE, `
    float streak = 0.35 + 0.65 * bumpAt(vec2(place.x * 7.0 + spot.x * 0.1, moment * 0.07));
    float edge = smoothstep(0.0, 0.3, place.x) * smoothstep(1.0, 0.7, place.x) * smoothstep(0.0, 0.18, place.y) * smoothstep(1.0, 0.5, place.y);
    result = vec4(vec3(1.0, 0.86, 0.62) * streak * edge * 0.34 * (1.0 - mood), 1.0);`, {}));
  shafts.renderOrder = 4;
  shafts.frustumCulled = false;
  group.add(shafts);

  // The haze of her song: two great curtains of drifting orange air behind the dais, which swallow the trees.
  const hazeSheets = [];
  for (const [radius, strength, seed, order] of [[17.4, 0.62, 3, -1], [13.6, 0.5, 9, 0]]) {
    const uniforms = { moment: clock, mood: skyUniforms.mood, strength: { value: strength }, seed: { value: seed } };
    const sheet = new THREE.Mesh(kit.own(new THREE.CylinderGeometry(radius, radius, 15, 48, 1, true, 1.5, 3.5)), kit.glowMaterial(uniforms, "uniform float moment; uniform float mood; uniform float strength; uniform float seed;" + HAZE_NOISE, `
      vec2 drift = vec2(place.x * 9.0 + moment * 0.035 + seed, place.y * 3.4 - moment * 0.02);
      float cloud = cloudAt(drift) * 0.65 + cloudAt(drift * 2.7 + 5.0) * 0.35;
      vec3 low = vec3(0.74, 0.36, 0.15); vec3 high = vec3(0.24, 0.085, 0.04);
      vec3 colour = mix(low, high, smoothstep(0.05, 0.75, place.y + (cloud - 0.5) * 0.35)) * (0.8 + cloud * 0.4) * (0.55 + 0.45 * smoothstep(0.1, 0.42, place.x) * smoothstep(0.95, 0.6, place.x));
      float ends = smoothstep(0.0, 0.16, place.x) * smoothstep(1.0, 0.84, place.x);
      result = vec4(colour, mood * strength * ends * clamp(0.45 + cloud * 0.95, 0.0, 1.0) * smoothstep(1.0, 0.65, place.y));`, { blending: THREE.NormalBlending }));
    sheet.position.y = 7.2;
    sheet.renderOrder = order;
    group.add(sheet);
    hazeSheets.push(sheet);
  }

  // The small lamps on the fins.
  const lampMaterial = kit.own(new THREE.SpriteMaterial({ map: kit.textures.dot, color: 0xff9a6a, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  for (const [x, y, z] of lamps) {
    const sprite = new THREE.Sprite(lampMaterial);
    sprite.position.set(x, y, z);
    sprite.scale.set(0.5, 1.5, 1);
    group.add(sprite);
  }

  return {
    group,
    plates,
    frontMesh,
    // 0 is the quiet daylight before a floor, 1 the haze of her song.
    setMood(share) {
      skyUniforms.mood.value = clamp(share, 0, 1);
      daisMaterial.emissiveIntensity = 0.45 + share * 0.5;
      shafts.visible = share < 0.98;
      for (const sheet of hazeSheets) {
        sheet.visible = share > 0.02;
      }
    },
    animate(seconds, delta) {
      plates.animate(seconds, delta);
    },
  };
}

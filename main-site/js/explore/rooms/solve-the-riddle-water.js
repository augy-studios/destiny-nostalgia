// Explore: the water of the flooded rooms and of the swamp outside. It lies
// flat, dark green under a skin of floating leaves. What moves it are the orbs:
// the wakes are those of the ponds (../pond-wake.js), whose piece of shader is
// put into this one, so the words it looks for have to stand here exactly:
// WAKE_LINE, SHADE_LINE and "void main() {". The rings that go on by
// themselves are kept here.
//
// It mirrors no second picture of the room. The slit of light, the pillars and
// the dark walls are simple shapes, so each pixel works out which of them its
// mirrored look would meet.
import { lendWakes } from "../pond-wake.js";
import {
  CHAMBER, COURT, COURT_AT, GROVE, GROVE_AT, HALL, HIGH_WATER, LOW_WATER, PILLAR_GAP, PILLAR_HALF, PILLAR_ROWS, PILLAR_SIDE, PIPE, SIDE, YARD,
} from "./solve-the-riddle-flooded-plan.js";
import { AIR_CODE } from "./solve-the-riddle-look.js";

const LAST_ROW = Math.min(...PILLAR_ROWS);
const MOST_RINGS = 16;
const RING_SECONDS = 4;

const VERTEX = `
  varying vec3 vWorld;
  void main() {
    vWorld = position;
    gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
  }
`;

// The shader, with the haze of the place put in. KIND: 0 the hall, 1 the grove,
// 2 the court and the yard, 3 the swamp, which mirrors its sky, 4 the tunnel and
// the chamber behind the waterfall.
function fragmentFor(airCode) {
  return `
uniform sampler2D uLeaves;
uniform sampler2D uMoss;
uniform vec3 uSunDirection;
uniform vec3 uHorizon;
uniform vec3 uFoam;
uniform vec3 uDeep;
uniform vec3 uSkin;
uniform vec4 uRings[${MOST_RINGS}];
uniform float uCover;
varying vec3 vWorld;
${airCode}
float waterNoise(vec2 point) {
  return texture2D(uNoise, point * 0.0625).g;
}
// What a mirrored look meets in the hall of pillars.
vec3 mirrorHall(vec3 from, vec3 way) {
  float rise = max(way.y, 0.02);
  vec3 seen = vec3(0.006, 0.0095, 0.0075) + vec3(0.02, 0.024, 0.02) * smoothstep(0.5, 0.0, way.y) * step(way.z, 0.0);
  float toSlab = ${HALL.slabFoot.toFixed(1)} / rise;
  float across = abs(from.x + way.x * toSlab);
  float ends = from.z + way.z * toSlab;
  float inHall = smoothstep(${(HALL.from - 14).toFixed(1)}, ${(HALL.from - 4).toFixed(1)}, ends) * smoothstep(${(HALL.to + 1).toFixed(1)}, ${(HALL.to - 3).toFixed(1)}, ends);
  seen += vec3(1.25, 1.35, 1.18) * smoothstep(${(HALL.slit + 0.35).toFixed(2)}, ${(HALL.slit - 0.5).toFixed(2)}, across) * inHall;
  // The inner faces of the pillars.
  float side = sign(way.x + 0.00001);
  float gap = (side * ${(PILLAR_SIDE - PILLAR_HALF).toFixed(2)} - from.x) / (way.x + 0.00001 * side);
  if (gap > 0.0) {
    vec3 hit = from + way * gap;
    float row = abs(mod(hit.z - ${(LAST_ROW - PILLAR_GAP / 2).toFixed(2)}, ${PILLAR_GAP.toFixed(2)}) - ${(PILLAR_GAP / 2).toFixed(2)});
    float pillar = smoothstep(${(PILLAR_HALF + 0.12).toFixed(2)}, ${(PILLAR_HALF - 0.12).toFixed(2)}, row) * smoothstep(1.4, 2.1, hit.y) * smoothstep(9.2, 8.7, hit.y) * step(${(LAST_ROW - PILLAR_GAP / 2).toFixed(1)}, hit.z);
    seen = mix(seen, vec3(0.032, 0.042, 0.034) * (0.6 + waterNoise(hit.zy * 3.0) * 0.8), pillar);
  }
  return seen;
}
vec3 mirrorGrove(vec3 from, vec3 way) {
  float rise = max(way.y, 0.02);
  vec3 seen = vec3(0.012, 0.0165, 0.013) + vec3(0.035, 0.037, 0.055) * smoothstep(0.55, 0.0, way.y) * smoothstep(0.1, -0.6, way.z);
  vec2 roof = (from + way * (18.4 / rise)).xz;
  float left = smoothstep(-20.0, -18.0, roof.x) * smoothstep(-9.5, -11.0, roof.x) * smoothstep(59.0, 61.0, roof.y) * smoothstep(73.0, 71.0, roof.y);
  float south = smoothstep(8.4, 7.0, abs(roof.x)) * smoothstep(73.2, 74.8, roof.y) * smoothstep(90.0, 84.0, roof.y);
  return seen + vec3(1.0, 1.12, 0.92) * max(left, south);
}
// The court's numbers are those before it was lifted.
vec3 mirrorCourt(vec3 place, vec3 way) {
  vec3 from = place - vec3(${COURT_AT.map((part) => { return part.toFixed(1); }).join(", ")});
  float rise = max(way.y, 0.02);
  vec3 seen = vec3(0.012, 0.014, 0.0105) + vec3(0.03, 0.031, 0.02) * smoothstep(0.8, 0.1, way.y) * step(way.z, 0.0);
  vec2 roof = (from + way * (15.4 / rise)).xz;
  seen += vec3(1.1, 0.88, 0.5) * smoothstep(3.6, 2.6, abs(roof.x + 3.7)) * smoothstep(3.6, 2.6, abs(roof.y - 143.8));
  float gap = (-17.6 - from.x) / min(way.x, -0.001);
  vec3 hit = from + way * gap;
  seen += vec3(0.5, 0.25, 0.08) * step(way.x, -0.001) * exp(-abs(hit.y - 2.2) * 0.5) * smoothstep(155.0, 153.0, hit.z) * smoothstep(143.0, 145.0, hit.z);
  // The holes in the yard's roof, and the uplit wall on the right.
  vec2 first = abs(roof - vec2(5.0, 188.5));
  vec2 second = abs(roof - vec2(12.0, 174.5));
  float holes = max(smoothstep(3.6, 2.6, first.x) * smoothstep(3.6, 2.6, first.y), smoothstep(2.9, 2.0, second.x) * smoothstep(2.6, 1.8, second.y));
  seen += vec3(1.0, 1.14, 1.04) * holes;
  float aside = (17.4 - from.x) / max(way.x, 0.001);
  vec3 side = from + way * aside;
  seen += vec3(0.05, 0.062, 0.055) * step(0.001, way.x) * smoothstep(9.0, 2.0, side.y) * step(136.0, side.z) * step(side.z, 197.0);
  return seen;
}
// Behind the waterfall: hardly anything but the lamps.
vec3 mirrorPassage(vec3 from, vec3 way) {
  vec3 seen = vec3(0.004, 0.0044, 0.008);
  float gap = (${(CHAMBER.left + 0.5).toFixed(1)} - from.x) / min(way.x, -0.001);
  vec3 hit = from + way * gap;
  seen += vec3(0.5, 0.55, 0.85) * step(way.x, -0.001) * smoothstep(1.7, 0.1, length(hit.yz - vec2(3.6, 41.0)));
  float north = (${CHAMBER.from.toFixed(1)} - from.z) / min(way.z, -0.001);
  vec3 door = from + way * north;
  return seen + vec3(0.34, 0.22, 0.1) * step(way.z, -0.001) * smoothstep(1.7, 0.6, abs(door.x)) * smoothstep(6.4, 3.0, door.y);
}
void main() {
  openUp(vWorld);
  vec2 point = vWorld.xz;
  vec3 toEye = normalize(cameraPosition - vWorld);
  float distanceToCamera = length(cameraPosition - vWorld);
  float seconds = uSeconds;
  // Hardly a breath of wind: slow, long, weak waves.
  vec2 slow = texture2D(uNoise, point * 0.035 + seconds * vec2(0.004, 0.003)).rg - 0.5;
  vec2 quick = texture2D(uNoise, point * 0.16 - seconds * vec2(0.011, 0.007)).rg - 0.5;
  float calm = 1.0 / (1.0 + distanceToCamera * 0.03);
  vec3 normal = vec3((slow.x * 0.055 + quick.x * 0.03) * calm, 1.0, (slow.y * 0.055 + quick.y * 0.03) * calm);
  float crest = 0.0;
  float churn = 0.0;
  float charge = 0.0;
  for (int index = 0; index < ${MOST_RINGS}; index++) {
    vec4 ring = uRings[index];
    float age = seconds - ring.z;
    if (ring.w > 0.0 && age > 0.0 && age < ${RING_SECONDS.toFixed(1)}) {
      vec2 offset = point - ring.xy;
      float radius = length(offset) + 0.0001;
      float front = radius - 0.3 - age * 1.15;
      float wave = sin(front * 9.0) * exp(-front * front * 3.2) * ring.w * exp(-age * 0.85) * (1.0 - age / ${RING_SECONDS.toFixed(1)});
      normal.xz += offset / radius * wave * 0.36;
      crest += max(wave, 0.0) * 0.5;
    }
  }
  normal = normalize(normal);
  if (toEye.y < 0.0) {
    // From below: green dimness with the light coming through.
    float skin = smoothstep(0.45, 0.6, texture2D(uNoise, point * 0.05).r);
    vec3 under = mix(vec3(0.05, 0.11, 0.07), vec3(0.015, 0.024, 0.008), skin);
    gl_FragColor = vec4(throughAir(under, vWorld, cameraPosition), 1.0);
    return;
  }
  vec3 mirrored = reflect(-toEye, normal);
  mirrored.y = abs(mirrored.y);
  vec3 seen;
  #if KIND == 0
    seen = mirrorHall(vWorld, mirrored);
  #elif KIND == 1
    seen = mirrorGrove(vWorld, mirrored);
  #elif KIND == 2
    seen = mirrorCourt(vWorld, mirrored);
  #elif KIND == 4
    seen = mirrorPassage(vWorld, mirrored);
  #else
    seen = skyAt(mirrored) * vec3(0.5, 0.56, 0.5);
  #endif
  // A hair over 1 would make the powers below fail and leave a glaring spot.
  float clear = clamp(dot(normal, toEye), 0.0, 1.0);
  float mirror = 0.03 + 0.8 * pow(1.0 - clear, 4.0);
  // Looking straight down you see into it, and the bed shows a little.
  float murk = mix(0.5, texture2D(uNoise, point * 0.11 + normal.xz * 0.3).r, exp(-distanceToCamera * 0.008));
  vec3 colour = uDeep * (0.55 + murk * 0.9) * (0.7 + 0.5 * clear);
  colour = mix(colour, seen, min(mirror, 0.75));
  // The skin of leaves: thick here, broken there, and pushed aside by orbs.
  float cloud = texture2D(uNoise, point * 0.021 + 0.37).r * 0.62 + texture2D(uNoise, point * 0.083).g * 0.38;
  float cover = smoothstep(0.36, 0.66, cloud + uCover);
  cover *= 1.0 - clamp(churn * 1.4 + crest * 0.9, 0.0, 0.92);
  vec2 leafSpot = point * uSkin.x + normal.xz * 0.02;
  #if KIND == 1
    // A thin green skin drawn out in swirls, with dark water between them; round
    // leaves only where it lies thickest, by the banks.
    vec2 turned = point * 0.12 + (texture2D(uNoise, point * 0.018).rg - 0.5) * 1.9;
    vec2 again = turned + (texture2D(uNoise, turned * 0.21).gr - 0.5) * 1.3;
    float swirl = texture2D(uNoise, again * vec2(0.34, 0.13)).r * 0.62 + texture2D(uNoise, again * vec2(1.1, 0.42)).g * 0.38;
    vec4 round = texture2D(uLeaves, leafSpot);
    vec4 grain = texture2D(uMoss, point * 0.34 + again * 0.3);
    float isBank = smoothstep(0.66, 0.77, texture2D(uNoise, point * 0.027 + 0.61).r);
    vec4 leaves = vec4(mix(vec3(0.2, 0.28, 0.21), vec3(0.4, 0.49, 0.35), clamp(grain.r * 0.7 + (swirl - 0.4), 0.0, 1.0)), clamp(swirl * 1.15 + grain.g * 0.16 - 0.06, 0.0, 1.0));
    leaves = mix(leaves, vec4(round.rgb * vec3(0.8, 0.88, 1.05), round.a), isBank);
    // Between the leaves, and further off all over, lies a brown-yellow scum.
    float scum = texture2D(uNoise, point * vec2(0.05, 0.11) + 0.2).g * 0.6 + texture2D(uNoise, point * 0.19).r * 0.4;
    scum = clamp(smoothstep(0.34, 0.6, scum) * 0.55 + smoothstep(6.0, 16.0, distanceToCamera) * 0.45 * smoothstep(0.3, 0.6, scum), 0.0, 0.9);
    leaves.rgb = mix(leaves.rgb, vec3(0.31, 0.38, 0.28) * (0.75 + scum * 0.4), scum * 0.35);
  #else
    // No round leaves here but a soft scum of weed, torn into long patches.
    vec2 bent = point + (slow + 0.5) * 1.6;
    vec4 weed = texture2D(uMoss, bent * uSkin.x);
    float torn = texture2D(uNoise, bent * vec2(0.09, 0.2)).g * 0.6 + texture2D(uNoise, bent * vec2(0.3, 0.62)).g * 0.4;
    vec4 leaves = vec4(mix(vec3(0.17, 0.215, 0.1), vec3(0.43, 0.49, 0.26), clamp(weed.r * 0.75 + (torn - 0.5) * 0.9, 0.0, 1.0)), torn * 0.72 + weed.g * 0.3);
  #endif
  float leaf = smoothstep(1.0 - cover - uSkin.z, 1.0 - cover + uSkin.z, leaves.a) * step(0.02, cover);
  #if KIND == 3
    // From afar only how much of it is covered counts.
    leaf = mix(leaf, cover * 0.45, smoothstep(50.0, 260.0, distanceToCamera));
    leaves.rgb = mix(leaves.rgb, vec3(0.42, 0.4, 0.17), smoothstep(50.0, 260.0, distanceToCamera));
  #endif
  vec3 light = uFoam;
  float shade = clamp(normal.y * 0.65 + dot(normal.xz, vec2(-0.35, 0.9)) * 1.3 + 0.35, 0.3, 1.7);
  vec3 skin = pow(leaves.rgb, vec3(2.2)) * light * shade * (0.55 + murk * 0.9);
  // Leaves are wet too: they mirror a little at a flat look.
  skin = mix(skin, seen, 0.32 * pow(1.0 - clear, 5.0));
  // A thin dark line where a leaf ends.
  colour *= 1.0 - 0.45 * exp(-distanceToCamera * 0.03) * smoothstep(1.0 - cover - 0.16, 1.0 - cover - 0.02, leaves.a) * step(0.02, cover);
  colour = mix(colour, skin, leaf * uSkin.y);
  colour += uFoam * clamp(churn, 0.0, 1.0) * 0.12;
  colour += uFoam * clamp(crest, 0.0, 1.0) * 0.06;
  gl_FragColor = vec4(throughAir(colour, vWorld, cameraPosition), 1.0);
}
`;
}

// What each of the five waters looks like: how much of it leaves cover, how
// large they are, its depth's colour, and the light on it.
const WATERS = [
  { kind: 0, cover: 0.07, skin: [0.31, 0.88, 0.15], deep: [0.0058, 0.031, 0.022], light: [0.44, 0.43, 0.3], horizon: [0.1, 0.12, 0.09] },
  { kind: 1, cover: 0, skin: [0.21, 0.9, 0.06], deep: [0.014, 0.026, 0.022], light: [0.72, 0.66, 0.58], horizon: [0.1, 0.11, 0.1] },
  { kind: 2, cover: -0.03, skin: [0.31, 0.8, 0.13], deep: [0.013, 0.024, 0.021], light: [0.24, 0.28, 0.22], horizon: [0.06, 0.06, 0.04] },
  { kind: 3, cover: -0.16, skin: [0.06, 0.7, 0.12], deep: [0.056, 0.085, 0.038], light: [0.5, 0.52, 0.3], horizon: [0.2, 0.32, 0.18] },
  { kind: 4, cover: -0.03, skin: [0.31, 0.85, 0.12], deep: [0.007, 0.013, 0.014], light: [0.42, 0.46, 0.3], horizon: [0.02, 0.02, 0.03] },
];

// A flat piece of water as four corners.
function addSheet(heap, left, right, from, to, height) {
  heap.push(left, height, from, left, height, to, right, height, to, left, height, from, right, height, to, right, height, from);
}

// Makes the water. `rooms` holds the uniforms of the hall, the grove and the
// court, `passage` those of the passage, `outside` is what -outside.js gives. Returns { indoors, outdoors, setOrbs,
// show, setReducedMotion, dispose }.
export function createFloodWater(THREE, { shared, pictures, rooms, passage, outside }) {
  const ringNumbers = new Float32Array(MOST_RINGS * 4);
  let nextRing = 0;
  const airs = [rooms.hall, rooms.grove, rooms.court, outside.uniforms, passage];
  const swampAir = `${outside.skyCode}
    void openUp(vec3 place) {}
    vec3 throughAir(vec3 colour, vec3 place, vec3 eye) {
      return throughMist(colour, place, eye);
    }
  `;
  const airCodes = [AIR_CODE, AIR_CODE, AIR_CODE, swampAir, AIR_CODE];
  const materials = WATERS.map(({ kind, cover, skin, deep, light, horizon }, index) => {
    return new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: fragmentFor(airCodes[index]),
      defines: { KIND: kind },
      side: THREE.DoubleSide,
      uniforms: {
        ...shared,
        ...airs[index],
        uLeaves: { value: pictures.leaves },
        uSunDirection: { value: new THREE.Vector3(0.1, 0.9, -0.4) },
        uHorizon: { value: new THREE.Vector3(...horizon) },
        uFoam: { value: new THREE.Vector3(...light) },
        uDeep: { value: new THREE.Vector3(...deep) },
        uSkin: { value: new THREE.Vector3(...skin) },
        uCover: { value: cover },
        uRings: { value: ringNumbers },
      },
    });
  });
  // Each piece: the rooms it belongs to, its material, and [left, right, from,
  // to, height] of its parts.
  const high = COURT_AT[1];
  const along = COURT_AT[2];
  const chamberEdge = CHAMBER.right + 0.1;
  const pieces = [
    [["hall"], 0, [[-HALL.side, HALL.side, HALL.from - 0.4, HALL.to + 0.6, LOW_WATER]]],
    [["grove"], 1, [[-SIDE, SIDE, GROVE.from, GROVE.to + 0.4, HIGH_WATER + GROVE_AT[1]]]],
    [["court", "yard"], 2, [[-SIDE, SIDE, COURT.platformTo - 0.5 + along, YARD.to + along - 0.3, LOW_WATER + high]]],
    [["passage"], 4, [[chamberEdge, PIPE.right, PIPE.from, PIPE.to, PIPE.water], [CHAMBER.left, chamberEdge, CHAMBER.from + 0.2, CHAMBER.to, CHAMBER.water]]],
  ];
  const indoors = new THREE.Group();
  const geometries = pieces.map(([names, material, parts], index) => {
    const heap = [];
    for (const [left, right, from, to, height] of parts) {
      addSheet(heap, left, right, from, to, height);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(heap), 3));
    const mesh = new THREE.Mesh(geometry, materials[material]);
    mesh.name = `flood water ${index}`;
    mesh.userData.rooms = names;
    indoors.add(mesh);
    return geometry;
  });
  const outdoors = new THREE.Mesh(outside.waterGeometry, materials[3]);
  outdoors.name = "swamp water";

  // What pond-wake.js asks of a water: its materials, rings and splashes.
  function ripple({ x, z }, { strength = 1 }) {
    ringNumbers.set([x, z, shared.uSeconds.value, strength], nextRing * 4);
    nextRing = (nextRing + 1) % MOST_RINGS;
  }
  const wakes = lendWakes({
    mesh: { material: materials },
    ripple,
    splash(place, { strength }) {
      ripple(place, { strength: strength * 1.6 });
    },
  });
  const afloat = [];
  const moment = { deltaSeconds: 0, eye: { x: 0, z: 0 }, quality: "medium" };

  return {
    indoors,
    outdoors,
    // `records` are the orbs of this frame, as world.js hands them out, of
    // which the first `count` count.
    setOrbs(records, count, heightAt, eye, deltaSeconds, quality) {
      afloat.length = 0;
      for (let index = 0; index < count; index += 1) {
        const orb = records[index];
        const water = heightAt(orb.x, orb.z);
        orb.depth = 0;
        if (water !== null) {
          orb.depth = Math.min(1, Math.max(0, (water + 0.42 - orb.y) / 0.4));
          if (orb.y < water - 0.9) {
            orb.depth = 0;
          }
        }
        afloat.push(orb);
      }
      moment.deltaSeconds = deltaSeconds;
      moment.eye.x = eye.x;
      moment.eye.z = eye.z;
      moment.quality = quality;
      wakes.setOrbs(afloat, moment);
    },
    // Draws the water of these rooms only.
    show(names) {
      for (const mesh of indoors.children) {
        mesh.visible = mesh.userData.rooms.some((name) => { return names.includes(name); });
      }
    },
    setReducedMotion(flag) {
      wakes.setReducedMotion(flag);
    },
    dispose() {
      wakes.dispose();
      for (const geometry of [...geometries, outside.waterGeometry]) {
        geometry.dispose();
      }
      for (const material of materials) {
        material.dispose();
      }
    },
  };
}


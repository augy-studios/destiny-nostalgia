// Explore: what stands far off round the Dark Forest (see dark-forest-around.js): the
// broken Shard of the Traveler over the wood, which can be flown round, and the wooded
// hills and the mountain that go on into the mist.
//
// The places of the Shard come from the pond's own drawing of it
// (js/fishing/ponds/dark-forest-sky.js), so that it hangs over the shore just as it does
// in Fishing. What is behind it follows the pictures from the other side of the zone: a
// smooth white shell, thick, with dark broken layers under it.

import { AIR_GLSL, SKY_GLSL, sceneColour } from "./dark-forest-around-look.js";
import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";

/* ------------------------------------------------------------------ */
/* The Shard                                                            */
/* ------------------------------------------------------------------ */

const DISTANCE = 950;
// The two edges of the great arc, in the drawing's places.
const INNER_ARC = [[250, 92], [330, 96], [455, 128], [560, 168], [680, 262], [790, 368], [880, 465], [960, 560], [1060, 690], [1130, 800], [1190, 930]];
const OUTER_ARC = [[232, 34], [330, 44], [590, 33], [850, 86], [1090, 190], [1270, 285], [1440, 400], [1560, 500], [1660, 610], [1740, 730], [1800, 930]];
const HOLE = { across: 727, down: 458, wide: 222, high: 150 };
// Down to where the wall hangs, in the drawing's places.
const HEM = 635;

// Where a place of the drawing is in the world, `back` metres further out than the rest.
function worldAt(across, down, back) {
  const far = DISTANCE - 190 * smoothStep(700, 1800, across) + back;
  const share = far * 0.00065;
  // It leans over the wood much larger than the drawing has it, as in the pictures.
  return [(across * 1.02 - 380) * share * 1.3, (810 - down * 0.85) * share * 2.7, -far];
}

// A place along one of the arcs, `share` from 0 to 1.
function alongArc(arc, share) {
  const place = Math.min(arc.length - 1.001, Math.max(0, share * (arc.length - 1)));
  const index = Math.floor(place);
  const rest = place - index;
  const points = [-1, 0, 1, 2].map((step) => { return arc[Math.max(0, Math.min(arc.length - 1, index + step))]; });
  return [0, 1].map((side) => {
    const [before, from, to, after] = points.map((point) => { return point[side]; });
    return 0.5 * (2 * from + (to - before) * rest + (2 * before - 5 * from + 4 * to - after) * rest * rest + (3 * from - before - 3 * to + after) * rest * rest * rest);
  });
}

// The strips the arc is made of, from the inner edge out: [from, to, how far out it
// stands, how thick, tone].
const STRIPS = [
  [-0.02, 0.10, -6, 26, 0.46], [0.14, 0.185, 10, 18, 0.9], [0.235, 0.36, -10, 30, 0.38], [0.39, 0.425, 14, 14, 0.92], [0.45, 0.62, -16, 34, 0.42], [0.635, 0.68, 6, 16, 0.85], [0.69, 0.86, -8, 30, 0.5], [0.875, 1.01, 0, 24, 0.62],
];

const SHARD_VERTEX = `
  attribute vec3 plan;
  attribute float tone;
  varying vec3 vPoint;
  varying vec3 vFace;
  varying vec3 vPlan;
  varying float vTone;
  void main() {
    vPoint = position;
    vFace = normal;
    vPlan = plan;
    vTone = tone;
    gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
  }
`;

// plan: across, down (both of the drawing, by 100), and the kind: 0 a strip, 1 the wall
// with the hole, 2 the white shell, 4 a broken layer.
const SHARD_FRAGMENT = `
  uniform vec3 shellColour;
  uniform vec3 innerDark;
  uniform vec3 innerPale;
  uniform vec3 stripColour;
  varying vec3 vPoint;
  varying vec3 vFace;
  varying vec3 vPlan;
  varying float vTone;
  ${AIR_GLSL}
  ${SKY_GLSL}
  void main() {
    if (vPoint.y < mirrorFloor) { discard; }
    vec2 spot = vPlan.xy;
    float kind = floor(vPlan.z + 0.5);
    float rough = drift(mat2(0.8, 0.6, -0.6, 0.8) * spot * 4.0);
    float blocks = noise(floor(spot * vec2(7.0, 5.0)) * 3.7);
    vec3 way = normalize(vPoint - cameraPosition);
    vec3 face = normalize(vFace + vec3(0.0, 0.00001, 0.0));
    // The torn left edge steps in and out in blocks.
    float steps = noise(floor(spot * vec2(0.6, 3.1)) * 5.3 + 11.0);
    float left = 2.62 + 0.95 * (steps - 0.5) + 0.4 * (blocks - 0.5) + 0.5 * (rough - 0.5) - 0.35 * smoothstep(3.0, 6.4, spot.y);
    float opening = 0.0;
    float burst = 0.0;
    if (kind == 1.0) {
      if (spot.x < left) { discard; }
      vec2 hole = (spot - vec2(${(HOLE.across / 100).toFixed(2)}, ${(HOLE.down / 100).toFixed(2)})) / vec2(${(HOLE.wide / 100).toFixed(2)}, ${(HOLE.high / 100).toFixed(2)});
      // The round hole is open: one sees the pale sky in it.
      float inHole = 1.0 - length(hole) + 0.05 * (rough - 0.5) + 0.03 * (blocks - 0.5);
      if (inHole > 0.0) { discard; }
      // The rim is lit from behind, and most of all on its left, where the light bursts out.
      opening = 0.5 * smoothstep(-0.10, 0.0, inHole);
      burst = exp(-7.0 * dot((hole - vec2(-0.98, 0.10)) * vec2(1.6, 1.0), (hole - vec2(-0.98, 0.10)) * vec2(1.6, 1.0)));
      // It ends in long tatters over the mountain.
      float strands = noise(vec2(spot.x * 7.0, spot.y * 0.9)) * 0.6 + noise(vec2(spot.x * 17.0, spot.y * 1.7 + 4.0)) * 0.4;
      if (spot.y > ${(HEM / 100).toFixed(2)} - 0.55 * smoothstep(0.62, 0.25, strands) + 0.6 * smoothstep(0.55, 0.8, strands) + 0.5 * (rough - 0.5)) { discard; }
      // Rags hang where the wall is thin.
      if (rough + 0.4 * blocks < 0.30 && spot.y > 1.6 && spot.x < 4.3) { discard; }
    }
    if (kind == 4.0 && noise(spot * vec2(2.2, 7.0) + vTone * 20.0) * 0.7 + rough * 0.4 < 0.52) { discard; }
    if (kind == 2.0) {
      float edge = smoothstep(2.2, 3.4, spot.x + 1.2 * (rough - 0.5) + 0.5 * (blocks - 0.5));
      if (edge < 0.4) { discard; }
      if (noise(spot * vec2(1.4, 9.0) + 50.0) > 0.86) { discard; }
    }
    if (kind == 0.0 && spot.x < 4.4) {
      if (rough + 0.5 * blocks < 0.62 - 0.32 * smoothstep(2.4, 4.4, spot.x)) { discard; }
    }
    // Long lines run along the arc, dark and pale.
    float lines = noise(vec2(spot.x * 0.6 + spot.y * 0.4, vTone * 40.0 + (spot.y * 2.0 - spot.x) * 3.0)) * 0.6 + rough * 0.4;
    vec3 inner = mix(innerDark, innerPale, clamp(vTone * 0.9 + (lines - 0.5) * 0.6, 0.0, 1.0));
    inner = mix(inner, stripColour, smoothstep(0.80, 0.98, vTone + (lines - 0.5) * 0.34));
    // Torn seams run along it.
    inner *= 1.0 - 0.14 * smoothstep(0.05, 0.0, abs(lines - 0.5));
    // The shell: long plates laid along the arc, stained and scarred.
    float plate = noise(vec2((spot.y * 2.0 - spot.x) * 1.7 + 0.3 * rough, 8.0)) - 0.5;
    float stains = drift(spot * vec2(0.9, 2.3) + 90.0);
    vec3 outer = shellColour * (0.38 + 0.85 * stains) * (0.72 + 0.34 * max(0.0, face.y)) * (0.85 + 0.4 * lines);
    outer *= 1.0 - 0.45 * smoothstep(0.05, 0.0, abs(plate)) * smoothstep(0.35, 0.6, stains);
    // The shell is outside; whoever looks from the marsh sees what is torn open.
    if (dot(face, way) > 0.0) { face = -face; }
    float outward = smoothstep(-0.15, 0.35, dot(face, normalize(vec3(0.15, 0.62, -0.77))));
    if (kind == 1.0 || kind == 4.0) { outward *= 0.5; }
    vec3 colour = mix(inner, outer, outward);
    float grey = dot(skyHigh, vec3(0.33)) / 0.30;
    colour *= clamp(grey, 0.5, 1.2);
    // Cloud drifts across it, and it goes down into the bright mist.
    vec3 behind = forestSky(way);
    float cloud = drift(spot * vec2(0.8, 1.2) + vec2(forest.x * 0.004, 0.0));
    float puff = smoothstep(0.46, 0.84, cloud * 0.7 + 0.3 * drift(spot * 3.1 + cloud * 3.0));
    float seenFrom = distance(vPoint, cameraPosition);
    float haze = 0.12 + 0.20 * smoothstep(200.0, 1400.0, seenFrom) * airThick;
    haze = max(haze, 0.42 * puff * smoothstep(120.0, 700.0, seenFrom));
    behind = mix(behind, behind * vec3(0.96, 1.08, 0.94), puff);
    haze = max(haze, opening);
    colour = mix(colour, behind, clamp(haze, 0.0, 0.92));
    colour = mix(colour, airColour(way) * 1.15, smoothstep(150.0, 10.0, vPoint.y + 60.0 * (cloud - 0.5)) * 0.92);
    colour += skyFront * vec3(0.92, 1.06, 0.95) * 0.75 * burst;
    gl_FragColor = vec4(colour * (1.0 + 0.5 * flash), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// Gathers the corners of the Shard's skins.
function makeShardBasket() {
  const lists = { positions: [], plans: [], tones: [], indices: [] };
  // Lays a skin over rows of places; `at(row, column)` gives [across, down, back].
  function addSheet(rows, columns, kind, tone, at) {
    const first = lists.positions.length / 3;
    for (let row = 0; row <= rows; row += 1) {
      for (let column = 0; column <= columns; column += 1) {
        const [across, down, back] = at(row / rows, column / columns);
        lists.positions.push(...worldAt(across, down, back));
        lists.plans.push(across / 100, down / 100, kind);
        lists.tones.push(tone);
      }
    }
    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        const here = first + row * (columns + 1) + column;
        lists.indices.push(here, here + 1, here + columns + 1, here + 1, here + columns + 2, here + columns + 1);
      }
    }
  }
  return { lists, addSheet };
}

// Makes the Shard as one mesh.
export function makeShard(THREE, uniforms, steps) {
  const { lists, addSheet } = makeShardBasket();
  // A place on the arc: `share` along it, `over` from its inner edge to its outer one.
  function arcAt(share, over, back) {
    const inner = alongArc(INNER_ARC, share);
    const outer = alongArc(OUTER_ARC, share);
    // It bulges away from the marsh, as a piece of a ball does.
    const bulge = 95 * Math.sin(Math.max(0, Math.min(1, over)) * Math.PI);
    return [inner[0] + (outer[0] - inner[0]) * over, inner[1] + (outer[1] - inner[1]) * over, bulge + back];
  }
  STRIPS.forEach(([from, to, out, thick, tone], index) => {
    // Four sides: the face, the two edges and the back.
    const corners = [[from, 0], [to, 0], [to, thick], [from, thick], [from, 0]];
    addSheet(steps, 4, 0, tone, (share, over) => {
      const corner = corners[Math.round(over * 4)];
      const sway = (fractalNoise(share * 5 + index * 3, index + 2, 731, 2) - 0.5) * 0.03;
      return arcAt(0.02 + share * 0.98, corner[0] + sway, out + corner[1]);
    });
  });
  // The shell behind the strips, and torn layers between them.
  addSheet(steps, 10, 2, 0.8, (share, over) => { return arcAt(0.03 + share * 0.97, over * 1.03 - 0.01, 82); });
  addSheet(steps, 8, 4, 0.3, (share, over) => { return arcAt(0.02 + share * 0.9, over * 1.04 - 0.05, 36); });
  addSheet(steps, 8, 4, 0.55, (share, over) => { return arcAt(0.02 + share * 0.8, over * 1.1 - 0.12, 60); });
  // The wall with the hole hangs from the inner edge down to the ground.
  for (const [back, tone] of [[30, 0.32], [78, 0.5]]) {
    addSheet(14, steps, 1, tone, (down, share) => {
      const across = 215 + share * 860;
      let top = 34;
      if (across > 330) {
        // Where the arc's inner edge is over this place.
        let place = 0;
        while (place < 1 && alongArc(INNER_ARC, place)[0] < across) {
          place += 0.02;
        }
        top = alongArc(INNER_ARC, place)[1] - 10;
      }
      const height = top + (1010 - top) * down;
      return [across, height, back + 80 * Math.sin(share * Math.PI) * (1 - 0.3 * down)];
    });
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(lists.positions), 3));
  geometry.setAttribute("plan", new THREE.BufferAttribute(new Float32Array(lists.plans), 3));
  geometry.setAttribute("tone", new THREE.BufferAttribute(new Float32Array(lists.tones), 1));
  geometry.setIndex(lists.indices);
  geometry.computeVertexNormals();
  const own = {
    shellColour: { value: sceneColour(THREE, "#a9b6c0") }, innerDark: { value: sceneColour(THREE, "#7c8b9e") }, innerPale: { value: sceneColour(THREE, "#a6b1b9") }, stripColour: { value: sceneColour(THREE, "#e6eaea") },
  };
  const material = new THREE.ShaderMaterial({ uniforms: Object.assign(own, uniforms), vertexShader: SHARD_VERTEX, fragmentShader: SHARD_FRAGMENT, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = "around-shard";
  mesh.frustumCulled = false;
  return mesh;
}

/* ------------------------------------------------------------------ */
/* The hills                                                            */
/* ------------------------------------------------------------------ */

const MIDDLE_Z = -39;
const NEAREST = 118;
const FURTHEST = 1500;

// How high the hills are at a place outside the field.
export function hillHeight(pointX, pointZ) {
  const offX = pointX / 0.79;
  const offZ = pointZ - MIDDLE_Z;
  const away = Math.hypot(offX, offZ);
  const turn = Math.atan2(pointX, -offZ);
  const ridges = 1 - Math.abs(fractalNoise(pointX * 0.0052 + 30, pointZ * 0.0052 + 30, 741, 3) - 0.5) * 2;
  const broad = fractalNoise(pointX * 0.0024 + 80, pointZ * 0.0024 + 80, 743, 2);
  let height = -7 + smoothStep(112, 168, away) * (7.5 + 7 * broad) + smoothStep(150, 330, away) * (14 + 60 * broad * ridges) + smoothStep(350, 1300, away) * (190 * broad * ridges);
  // Lower ahead, so that the Shard and the mountain stand free, but for the ridge at the
  // right of them.
  const ahead = smoothStep(1.0, 0.35, Math.abs(turn + 0.12));
  height *= 1 - 0.62 * ahead * smoothStep(1200, 200, away);
  height += 46 * smoothStep(0.35, 0.7, turn) * smoothStep(1.7, 1.1, turn) * smoothStep(150, 260, away) * smoothStep(700, 300, away);
  // The round-shouldered mountain, left of the Shard.
  // Long and gentle on its left, steeper toward the Shard.
  let mountX = (pointX + 320) / 400;
  if (mountX < 0) {
    mountX *= 0.72;
  }
  const mountZ = (pointZ + 1010) / 300;
  const mount = Math.hypot(mountX, mountZ) + (fractalNoise(pointX * 0.009 + 8, pointZ * 0.009 + 8, 747, 3) - 0.5) * 0.34;
  const folds = 1 - Math.abs(fractalNoise(pointX * 0.013 + 3, pointZ * 0.013 + 3, 749, 4) - 0.5) * 2;
  // Foothills lead up to it, so that it grows out of the land when one looks from above.
  const foothills = (55 + 110 * broad + 45 * ridges) * smoothStep(2.2, 0.95, mount);
  height = Math.max(height, -20 + foothills + 225 * smoothStep(1.42, 0.46, mount) + 70 * smoothStep(0.72, 0.28, mount) + 34 * (folds - 0.75) * smoothStep(1.3, 0.7, mount));
  height += (fractalNoise(pointX * 0.02 + 5, pointZ * 0.02 + 5, 751, 3) - 0.5) * 22 * smoothStep(200, 500, away);
  return height * smoothStep(NEAREST - 12, 150, away) - 1.4 * (1 - smoothStep(NEAREST - 12, 150, away)) - 40 * smoothStep(1250, FURTHEST, away);
}

// Makes the hills: rings of ground round the field, in the ground's own material.
export async function makeHills(THREE, material, rings, round, breathe) {
  const positions = [];
  const marks = [];
  const indices = [];
  for (let ring = 0; ring <= rings; ring += 1) {
    const reach = NEAREST + (FURTHEST - NEAREST) * Math.pow(ring / rings, 2.1);
    for (let step = 0; step <= round; step += 1) {
      // Closer together ahead, where the mountain stands.
      const even = (step / round) * Math.PI * 2;
      const turn = even - 0.5 * Math.sin(even);
      const pointX = Math.sin(turn) * reach * 0.79;
      const pointZ = MIDDLE_Z - Math.cos(turn) * reach;
      const height = hillHeight(pointX, pointZ);
      positions.push(pointX, height, pointZ);
      marks.push(150, 30 + 150 * smoothStep(90, 230, height), 0, 235);
    }
    await breathe();
  }
  for (let ring = 0; ring < rings; ring += 1) {
    for (let step = 0; step < round; step += 1) {
      const here = ring * (round + 1) + step;
      indices.push(here, here + 1, here + round + 1, here + 1, here + round + 2, here + round + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("mark", new THREE.BufferAttribute(new Uint8Array(marks), 4));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = "around-hills";
  mesh.frustumCulled = false;
  return mesh;
}

// Sows the woods on the hills: mostly spruces, thinning out with the distance.
export async function sowHills(random, wanted, breathe) {
  const rows = [];
  for (let index = 0; index < wanted * 4 && rows.length < wanted; index += 1) {
    const reach = 128 + 540 * Math.pow(random(), 2);
    const turn = random() * Math.PI * 2;
    const pointX = Math.sin(turn) * reach * 0.79;
    const pointZ = MIDDLE_Z - Math.cos(turn) * reach;
    const height = hillHeight(pointX, pointZ);
    if (height < 0.6 || random() > 0.35 + fractalNoise(pointX * 0.015, pointZ * 0.015, 757, 2)) {
      continue;
    }
    let kind = 8 + Math.floor(random() * 2);
    if (random() < 0.3) {
      kind = Math.floor(random() * 8);
    }
    rows.push({ x: pointX, y: height - 0.8, z: pointZ, scale: 0.85 + 0.6 * random() + reach * 0.0011, turn: random() * 6.3, kind, isAlways: true });
    if (index % 400 === 0) {
      await breathe();
    }
  }
  return rows;
}

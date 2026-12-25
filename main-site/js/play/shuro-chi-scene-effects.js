// Shuro Chi: the light and the magic (see shuro-chi-scene.js): her shield, the rift of Taken darkness behind
// her, the crystals and their pillars of light, the beams between Guardians, the power she gathers, sparks, shots,
// dust and the soft shadows under everybody.

import { clamp, makeRandom } from "./shuro-chi-scene-paint.js";
import { limb } from "./shuro-chi-scene-shapes.js";
import { PRISM_PLACES } from "./shuro-chi-scene-pergola.js";

const SPARK_COUNT = 420;
const SHOT_COUNT = 10;
const BEAM_COUNT = 3;
const COLUMN_HEIGHT = 7;
// The middle of the picture of her violet spark. Its ball lies on the dais.
const SPILL_HEIGHT = 1.5;
// How high over its plate a crystal hangs.
const CRYSTAL_HEIGHT = 4.7;

// Moves `value` towards `target`; `speed` is how much of the way it goes in a second.
export function ease(value, target, speed, delta) {
  return value + (target - value) * (1 - Math.exp(-speed * delta));
}

// Soft clouds for the glow materials: cloudAt(place) is 0 to 1.
export const NOISE = `
float hashAt(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float bumpAt(vec2 p) { vec2 c = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hashAt(c), hashAt(c + vec2(1, 0)), f.x), mix(hashAt(c + vec2(0, 1)), hashAt(c + vec2(1, 1)), f.x), f.y); }
float cloudAt(vec2 p) { return bumpAt(p) * 0.52 + bumpAt(p * 2.1 + 7.0) * 0.28 + bumpAt(p * 4.4 + 3.0) * 0.2; }
`;

// Builds the effects. `pergola` is the group that her own things hang in, `scene` gets the rest, and `clock` is the
// uniform with the seconds.
export function createEffects(kit, scene, pergola, clock) {
  const { THREE } = kit;
  const random = makeRandom(515);
  const matrix = new THREE.Matrix4();
  const spin = new THREE.Quaternion();
  const spot = new THREE.Vector3();
  const stretch = new THREE.Vector3();

  function addGlow(parent, shape, material, order) {
    const mesh = new THREE.Mesh(kit.own(shape), material);
    mesh.renderOrder = order;
    mesh.frustumCulled = false;
    parent.add(mesh);
    return mesh;
  }

  /* The rift behind her: pale green light that glows into the haze, with black cracks bunched on both sides. */

  const rift = new THREE.Group();
  pergola.add(rift);
  const riftUniforms = { moment: clock, amount: { value: 0 } };
  addGlow(rift, new THREE.PlaneGeometry(12, 12), kit.glowMaterial(riftUniforms, "uniform float moment; uniform float amount;" + NOISE, `
    vec2 p = (place - 0.5) * 2.0; float away = length(p * vec2(1.16, 0.96)); float angle = atan(p.y, p.x);
    float ragged = away + (cloudAt(vec2(cos(angle) * 2.2 + 5.0, sin(angle) * 2.2 + moment * 0.12)) - 0.5) * 0.34;
    float inside = smoothstep(0.66, 0.26, ragged);
    float smoke = cloudAt(p * 3.0 + vec2(moment * 0.05, -moment * 0.12));
    float wisps = smoothstep(0.5, 0.78, cloudAt(vec2(p.x * 7.0 + smoke * 2.0, p.y * 3.0 - moment * 0.45)));
    vec3 light = mix(vec3(0.2, 0.28, 0.23), vec3(0.56, 0.74, 0.62), smoothstep(0.25, 0.85, smoke * 0.75 + inside * 0.25)) * inside;
    light += vec3(0.7, 0.95, 0.8) * wisps * smoothstep(0.7, 0.3, ragged) * 0.36;
    // The light doesn't stop at the edge: it colours the haze round it.
    light += vec3(0.24, 0.36, 0.27) * smoothstep(1.0, 0.45, away) * 0.55;
    float shade = smoothstep(0.74, 0.42, ragged) * 0.86;
    // Black strands like torn bark, bunched to the left and right: thick where they start, frayed at their ends.
    vec2 torn = p + (vec2(cloudAt(p * 3.1 + 2.0), cloudAt(p * 3.1 + 30.0)) - 0.5) * 0.42;
    float bunch = smoothstep(0.5, 0.74, cloudAt(vec2(sign(p.x) * 4.0 + p.x * 1.5, p.y * 2.3 + 6.0)) + 0.3 * smoothstep(0.24, 0.5, abs(p.x)) - 0.16) * smoothstep(0.2, 0.42, abs(p.x)) * smoothstep(0.86, 0.66, away);
    float strand = 1.0 - smoothstep(0.0, max(0.2 * bunch, 0.00001), abs(cloudAt(vec2(torn.x * 5.2, torn.y * 2.2 + moment * 0.015)) - 0.5));
    float hair = 1.0 - smoothstep(0.0, max(0.07 * bunch, 0.00001), abs(cloudAt(vec2(torn.x * 9.0 + 7.0, torn.y * 6.0)) - 0.5));
    float black = clamp((strand + hair * 0.8) * step(0.001, bunch), 0.0, 1.0);
    light *= 1.0 - black; shade = mix(shade, 1.0, black);
    result = vec4(light * smoothstep(1.0, 0.8, length(p)), shade) * amount;`, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor }), 1);

  // Black cracks like torn bark. Each clump starts from one root, runs up or down beside the light and splits
  // again and again. They stand left and right, with gaps between them.
  const cracks = kit.makeBatch(0.8);
  let splits = 2;
  if (kit.quality === "low") {
    splits = 1;
  }
  function crack(x, y, heading, thick, long, left) {
    const points = [];
    const steps = 6;
    let way = heading;
    let nowX = x;
    let nowY = y;
    for (let step = 0; step <= steps; step += 1) {
      const share = step / steps;
      points.push([nowX, nowY, 0.1 + random() * 0.22, Math.max(0.006, thick * Math.sin(Math.min(1, share * 1.1 + 0.08) * Math.PI) ** 0.7 * (0.45 + random() * 1.1))]);
      way += (random() - 0.5) * 1.05;
      nowX += Math.cos(way) * (long / steps);
      nowY += Math.sin(way) * (long / steps);
      if (left > 0 && step > 0 && step < steps && random() < 0.72) {
        let side = 1;
        if (random() < 0.5) {
          side = -1;
        }
        crack(nowX, nowY, way + side * (0.5 + random() * 0.8), thick * (0.42 + random() * 0.25), long * (0.3 + random() * 0.3), left - 1);
      }
    }
    cracks.add(limb(THREE, points, 4, { isFlat: true }), { colour: 0x141016, size: [1, 1, 0.5] });
    // Flakes of bark that have come loose.
    if (thick > 0.1) {
      for (let flake = 0; flake < 3; flake += 1) {
        const [flakeX, flakeY] = points[1 + Math.floor(random() * steps)];
        cracks.add(new THREE.ConeGeometry(0.07 + random() * 0.16, 0.3 + random() * 0.55, 3), { at: [flakeX + (random() - 0.5) * 0.9, flakeY + (random() - 0.5) * 0.7, 0.25 + random() * 0.4], turn: [random() * 6, random() * 6, random() * 6], size: [1, 1, 0.14], colour: 0x19131a });
      }
    }
  }
  for (const [x, y, heading, thick, long] of [[2.35, -2.5, 1.5, 0.15, 3.6], [2.6, 0.2, 1.75, 0.13, 3], [2.2, 2.4, 2.6, 0.09, 1.6], [-2.5, 0.3, 1.7, 0.12, 2.6], [-2.45, -0.5, 4.6, 0.1, 2], [1.3, -2.7, 3.0, 0.07, 1.5]]) {
    crack(x, y, heading, thick, long, splits);
    crack(x + (random() - 0.5) * 0.7, y + (random() - 0.5) * 1.6, heading + (random() - 0.5) * 0.7, thick * 0.6, long * 0.8, splits - 1);
  }
  const crackMaterial = kit.own(new THREE.MeshStandardMaterial({ vertexColors: true, map: kit.textures.grain, roughness: 0.95, color: 0x5a4658, side: THREE.DoubleSide, fog: false }));
  const crackMesh = new THREE.Mesh(cracks.join(), crackMaterial);
  rift.add(crackMesh);

  /* Where her power meets the dais: a violet spark with jagged arcs that jump from it. */

  const spill = addGlow(pergola, new THREE.PlaneGeometry(5.6, 3.6), kit.glowMaterial(riftUniforms, "uniform float moment; uniform float amount;" + NOISE, `
    vec2 p = (place - vec2(0.5, 0.2)) * vec2(5.6, 3.6); float away = length(p);
    vec3 light = vec3(0.85, 0.78, 1.0) * exp(-away * 11.0) * 1.7 + vec3(0.42, 0.2, 1.0) * exp(-away * 3.6) * 0.75;
    // Arcs: the first climbs to her foot, the others crawl over the stone. They leap to a new shape nine times a second.
    for (int arc = 0; arc < 5; arc++) {
      float seed = float(arc) * 17.0 + floor(moment * 9.0 + float(arc) * 0.37) * 3.1;
      float lean = -0.25;
      float reach = 1.55;
      if (arc > 0) { lean = (hashAt(vec2(seed, 1.0)) - 0.5) * 2.9; reach = 0.9 + hashAt(vec2(seed, 2.0)) * 1.5; }
      vec2 way = vec2(sin(lean), cos(lean) * 0.75 + 0.02);
      if (arc == 0) { way = vec2(-0.16, 0.98); }
      way = normalize(way);
      float along = dot(p, way); float off = dot(p, vec2(-way.y, way.x));
      float bend = (bumpAt(vec2(along * 4.0 + seed, seed)) - 0.5) * 0.6 + (bumpAt(vec2(along * 13.0 + seed, 5.0)) - 0.5) * 0.2;
      float line = exp(-abs(off - bend * smoothstep(0.0, 0.35, along)) * 46.0) * smoothstep(0.0, 0.06, along) * smoothstep(reach, reach * 0.4, along);
      light += (vec3(0.6, 0.42, 1.0) * line + vec3(0.8, 0.8, 1.0) * line * line) * (0.35 + 0.65 * hashAt(vec2(seed, 7.0)));
    }
    float edge = smoothstep(0.0, 0.08, place.x) * smoothstep(1.0, 0.92, place.x) * smoothstep(0.0, 0.06, place.y) * smoothstep(1.0, 0.85, place.y);
    result = vec4(light * edge * amount, 1.0);`, {}), 7);

  /* Her shield. All you see of it is a pale shimmer close to her with a few veins that drift over it. It only lights
     up as a whole for a moment, when it's hit or breaks. */

  let shieldSides = 48;
  if (kit.quality === "low") {
    shieldSides = 24;
  }
  const shieldUniforms = { moment: clock, amount: { value: 0 }, hit: { value: 0 } };
  const shield = addGlow(pergola, new THREE.SphereGeometry(1, shieldSides, shieldSides / 2), kit.glowMaterial(shieldUniforms, "uniform float moment; uniform float amount; uniform float hit;" + NOISE, `
    float facingYou = abs(dot(normalize(facing), normalize(towards)));
    // Fades out again at its very edge, so that it never draws a circle round her.
    float edge = pow(max(1.0 - facingYou, 0.0), 1.6) * smoothstep(0.0, 0.45, facingYou);
    float run = cloudAt(vec2(sin(place.x * 6.2832) * 3.0, place.y * 7.0 - moment * 0.25) + cos(place.x * 6.2832) * 2.0);
    float vein = (1.0 - smoothstep(0.0, 0.03, abs(run - 0.5))) * smoothstep(0.4, 0.75, cloudAt(vec2(place.x * 9.0, place.y * 4.0 + moment * 0.2)));
    vec3 tint = mix(vec3(0.5, 0.9, 0.8), vec3(1.0, 0.72, 0.5), smoothstep(0.55, 0.8, run));
    result = vec4(tint * ((edge * 0.07 + vein * smoothstep(0.0, 0.3, facingYou) * 0.16) * amount + (0.25 + edge * 1.6 + vein * 0.6) * hit * 0.4), 1.0);`, {}), 6);

  /* What she gathers between her hands, and the red marker of four spikes over her robe. */

  const chargeUniforms = { moment: clock, amount: { value: 0 } };
  const charge = addGlow(pergola, new THREE.PlaneGeometry(4.4, 4.4), kit.glowMaterial(chargeUniforms, "uniform float moment; uniform float amount;" + NOISE, `
    vec2 p = (place - 0.5) * 2.0; float away = length(p); float angle = atan(p.y, p.x);
    float rays = pow(bumpAt(vec2(angle * 5.0, moment * 0.7)), 3.0) + pow(bumpAt(vec2(angle * 11.0 + 4.0, -moment)), 4.0);
    float heart = exp(-away * (16.0 - amount * 9.0)) * 1.8;
    float fromRing = (away - 0.6 + fract(moment * 0.9) * 0.5) / 0.03;
    float ring = exp(-fromRing * fromRing) * smoothstep(0.0, 0.5, fract(moment * 0.9));
    result = vec4((vec3(0.85, 1.0, 0.98) * heart + vec3(0.4, 0.85, 0.85) * rays * exp(-away * 3.4) * 1.3 + vec3(1.0, 0.5, 0.25) * ring * 0.4) * amount * smoothstep(1.0, 0.7, away), 1.0);`, { depthTest: false }), 8);
  const marker = addGlow(pergola, new THREE.PlaneGeometry(1.7, 1.7), kit.glowMaterial(riftUniforms, "uniform float moment; uniform float amount;", `
    vec2 p = abs((place - 0.5) * 2.0); float along = (p.x + p.y) * 0.7071; float off = abs(p.x - p.y) * 0.7071;
    float spike = smoothstep(max(0.09 * smoothstep(0.92, 0.2, along), 0.00001), 0.0, off) * smoothstep(0.1, 0.2, along) * smoothstep(0.95, 0.85, along);
    result = vec4((vec3(1.0, 0.3, 0.12) * spike * 1.5 + vec3(0.8, 0.2, 0.06) * exp(-length(p) * 4.0) * 0.3) * amount * (0.8 + 0.2 * sin(moment * 3.0)), 1.0);`, {}), 7);

  /* The three crystals on their pillars of light, and the beams between Guardians. */

  // The crystal itself: a dark jagged egg, nearly black, stood all over with spikes that point up.
  const crystalBatch = kit.makeBatch(0.4);
  crystalBatch.add(new THREE.IcosahedronGeometry(0.2, 1), { size: [1.05, 1.75, 1.05], colour: 0x080c18, rough: 0.05, worn: 0.4 });
  for (let spike = 0; spike < 46; spike += 1) {
    const angle = random() * Math.PI * 2;
    const up = (random() - 0.5) * 0.62;
    const wide = 0.2 * Math.sqrt(Math.max(0.05, 1 - (up / 0.36) ** 2));
    const out = wide + 0.06 + random() * 0.05;
    crystalBatch.add(limb(THREE, [[Math.sin(angle) * wide * 0.7, up, Math.cos(angle) * wide * 0.7, 0.042], [Math.sin(angle) * out, up + 0.05, Math.cos(angle) * out, 0.02], [Math.sin(angle + 0.2) * out * 1.05, up + 0.17, Math.cos(angle + 0.2) * out * 1.05, 0.002]], 4, { isFlat: true }), { colour: 0x0a1020, worn: 0.4 });
  }
  const crystalShape = crystalBatch.join();
  const crystalMaterial = kit.own(new THREE.MeshStandardMaterial({ vertexColors: true, map: kit.textures.grain, roughness: 0.8, emissive: new THREE.Color(0x02060c), side: THREE.DoubleSide, fog: false }));
  // Its light: a ragged pillar 7 m high that always turns to the camera. Three rows of streaks run up it at their own
  // speed, each streak as high as it likes, round a white heart and in a wide soft glow.
  const columnShape = kit.own(new THREE.PlaneGeometry(5, COLUMN_HEIGHT));
  const columnUniforms = [];
  const crystals = PRISM_PLACES.map(([x, y, z], index) => {
    const mesh = new THREE.Mesh(crystalShape, crystalMaterial);
    mesh.position.set(x, y + CRYSTAL_HEIGHT, z);
    pergola.add(mesh);
    const uniforms = { moment: clock, amount: { value: 0 }, seed: { value: index * 7.3 } };
    columnUniforms.push(uniforms);
    const column = addGlow(pergola, columnShape, kit.glowMaterial(uniforms, "uniform float moment; uniform float amount; uniform float seed;" + NOISE, `
      float x = (place.x - 0.5) * 5.0; float up = place.y; float width = 0.62 + up * 0.22;
      float body = exp(-pow(abs(x) / width, 3.0));
      float streaks = 0.0;
      for (int row = 0; row < 3; row++) {
        float own = float(row); float lane = x * (3.2 + own * 3.4) + seed + own * 11.0;
        float high = 0.62 + 0.62 * bumpAt(vec2(lane, moment * (0.35 + own * 0.2)));
        float run = 0.4 + 0.6 * cloudAt(vec2(lane * 1.7, up * (3.0 + own * 2.0) - moment * (1.6 + own)));
        streaks += pow(bumpAt(vec2(lane * 1.3 + 4.0, moment * 0.5)), 2.8) * 1.35 * run * smoothstep(high, high * 0.45, up) * 1.15;
      }
      float heart = exp(-abs(x) * 3.0) * smoothstep(0.9, 0.05, up) * (0.45 + 0.55 * cloudAt(vec2(x * 9.0 + seed, up * 2.0 - moment * 1.4)));
      float halo = exp(-x * x * 0.95) * smoothstep(1.0, 0.1, up) * 0.24 + exp(-length(vec2(x * 0.8, up * COLUMN)) * 0.9) * 0.5;
      vec3 light = vec3(0.45, 0.92, 0.94) * streaks * body + vec3(0.9, 1.0, 1.0) * (streaks * streaks * body * 0.2 + heart * 0.26) + vec3(0.2, 0.62, 0.66) * halo * 0.8;
      result = vec4(light * smoothstep(0.0, 0.25, 0.5 - abs(place.x - 0.5)) * smoothstep(0.0, 0.07 + x * x * 0.05, up) * amount, 1.0);`.replace("COLUMN", COLUMN_HEIGHT.toFixed(1)), { side: THREE.FrontSide }), 5);
    column.position.set(x, y + COLUMN_HEIGHT / 2 + 0.1, z);
    return { mesh, column, home: [x, y + CRYSTAL_HEIGHT, z], amount: 0, target: 0 };
  });

  const beamShape = kit.own(new THREE.CylinderGeometry(1, 1, 1, 12, 1, true));
  const beams = [];
  for (let index = 0; index < BEAM_COUNT; index += 1) {
    const uniforms = { moment: clock, amount: { value: 0 } };
    const mesh = addGlow(pergola, beamShape, kit.glowMaterial(uniforms, "uniform float moment; uniform float amount;" + NOISE, `
      float core = abs(dot(normalize(facing), normalize(towards)));
      float run = cloudAt(vec2(place.x * 8.0, place.y * 14.0 - moment * 7.0));
      result = vec4((vec3(0.25, 0.8, 0.95) * pow(core, 1.6) * (0.45 + run * 0.7) + vec3(0.95, 1.0, 1.0) * pow(core, 9.0) * 1.4) * amount, 1.0);`, {}), 7);
    beams.push({ mesh, uniforms, target: 0 });
  }
  const upright = new THREE.Vector3(0, 1, 0);
  let flash = 0;

  /* Sparks: small dots that fly, fall and go out. */

  const sparkPlaces = new Float32Array(SPARK_COUNT * 3);
  const sparkColours = new Float32Array(SPARK_COUNT * 3);
  const sparkSizes = new Float32Array(SPARK_COUNT);
  const sparkShape = kit.own(new THREE.BufferGeometry());
  sparkShape.setAttribute("position", new THREE.BufferAttribute(sparkPlaces, 3));
  sparkShape.setAttribute("color", new THREE.BufferAttribute(sparkColours, 3));
  sparkShape.setAttribute("size", new THREE.BufferAttribute(sparkSizes, 1));
  const pointScale = { value: 400 };
  const sparkMaterial = kit.own(new THREE.ShaderMaterial({
    uniforms: { pointScale }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: "attribute float size; attribute vec3 color; uniform float pointScale; varying vec3 tint; void main() { tint = color; vec4 seen = modelViewMatrix * vec4(position, 1.0); gl_PointSize = min(90.0, size * pointScale / max(0.1, -seen.z)); gl_Position = projectionMatrix * seen; }",
    fragmentShader: "varying vec3 tint; void main() { float away = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(tint * pow(max(0.0, 1.0 - away), 1.8), 1.0); }",
  }));
  const sparkPoints = new THREE.Points(sparkShape, sparkMaterial);
  sparkPoints.frustumCulled = false;
  sparkPoints.renderOrder = 7;
  scene.add(sparkPoints);
  const sparks = [];
  for (let index = 0; index < SPARK_COUNT; index += 1) {
    sparks.push({ life: 0, span: 1, speed: [0, 0, 0], colour: new THREE.Color(), size: 0.1 });
  }
  let nextSpark = 0;

  // Sends one spark from `place`. `span` is how long it lasts in seconds.
  function spark(place, speed, colour, span, size) {
    const one = sparks[nextSpark];
    sparkPlaces.set(place, nextSpark * 3);
    one.life = span;
    one.span = span;
    one.speed = speed;
    one.colour.set(colour);
    one.size = size;
    nextSpark = (nextSpark + 1) % SPARK_COUNT;
  }

  function animateSparks(delta) {
    sparks.forEach((one, index) => {
      if (one.life <= 0) {
        sparkSizes[index] = 0;
        return;
      }
      one.life -= delta;
      one.speed[1] -= 1.6 * delta;
      for (let axis = 0; axis < 3; axis += 1) {
        sparkPlaces[index * 3 + axis] += one.speed[axis] * delta;
      }
      const left = Math.max(0, one.life / one.span);
      sparkSizes[index] = one.size * (0.4 + left * 0.6);
      sparkColours.set([one.colour.r * left, one.colour.g * left, one.colour.b * left], index * 3);
    });
    sparkShape.attributes.position.needsUpdate = true;
    sparkShape.attributes.color.needsUpdate = true;
    sparkShape.attributes.size.needsUpdate = true;
  }

  /* Dust that drifts in the light. */

  const dustCount = 190;
  const dustColour = { value: new THREE.Color(0.8, 0.7, 0.6) };
  const dustPlaces = new Float32Array(dustCount * 3);
  for (let index = 0; index < dustCount; index += 1) {
    dustPlaces.set([(random() - 0.5) * 30, random() * 10, (random() - 0.5) * 30], index * 3);
  }
  const dustShape = kit.own(new THREE.BufferGeometry());
  dustShape.setAttribute("position", new THREE.BufferAttribute(dustPlaces, 3));
  const dust = new THREE.Points(dustShape, kit.own(new THREE.ShaderMaterial({
    uniforms: { pointScale, moment: clock, dustColour }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: "uniform float pointScale; uniform float moment; varying float light; void main() { vec3 at = position; at.y += sin(moment * 0.2 + position.x * 3.0) * 0.8; at.x += sin(moment * 0.13 + position.z) * 1.6; light = 0.4 + 0.6 * smoothstep(-0.4, 1.0, sin(moment * 0.5 + position.x * 7.0)); vec4 seen = modelViewMatrix * vec4(at, 1.0); gl_PointSize = min(7.0, 0.06 * pointScale / max(0.1, -seen.z)); gl_Position = projectionMatrix * seen; }",
    fragmentShader: "uniform vec3 dustColour; varying float light; void main() { float away = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(dustColour * light * max(0.0, 1.0 - away) * 0.6, 1.0); }",
  })));
  dust.frustumCulled = false;
  scene.add(dust);

  /* Shots: short bright streaks from a rifle to what it hits. */

  const shotMesh = new THREE.InstancedMesh(kit.own(new THREE.BoxGeometry(0.07, 0.07, 1)), kit.own(new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })), SHOT_COUNT);
  shotMesh.frustumCulled = false;
  scene.add(shotMesh);
  kit.own(shotMesh);
  const shots = [];
  for (let index = 0; index < SHOT_COUNT; index += 1) {
    shots.push({ age: 9, from: new THREE.Vector3(), to: new THREE.Vector3() });
  }
  let nextShot = 0;
  const forward = new THREE.Vector3(0, 0, 1);
  const course = new THREE.Vector3();

  function shoot(from, to) {
    const one = shots[nextShot];
    one.age = 0;
    one.from.set(...from);
    one.to.set(...to);
    nextShot = (nextShot + 1) % SHOT_COUNT;
    spark(from, [0, 0.2, 0], 0xffd9a0, 0.12, 0.7);
    for (let index = 0; index < 7; index += 1) {
      spark(to, [(random() - 0.5) * 5, random() * 3, (random() - 0.5) * 5 + 1], 0xffb070, 0.45, 0.16);
    }
  }

  function animateShots(delta) {
    shots.forEach((one, index) => {
      one.age += delta;
      const share = one.age / 0.16;
      if (share >= 1) {
        matrix.compose(spot.set(0, -50, 0), spin.identity(), stretch.set(0.001, 0.001, 0.001));
      } else {
        course.copy(one.to).sub(one.from);
        const length = course.length();
        spin.setFromUnitVectors(forward, course.normalize());
        spot.copy(one.from).lerp(one.to, share);
        matrix.compose(spot, spin, stretch.set(1, 1, Math.min(4, length * 0.3)));
      }
      shotMesh.setMatrixAt(index, matrix);
    });
    shotMesh.instanceMatrix.needsUpdate = true;
  }

  /* Soft shadows under everybody's feet. */

  const shadowCount = 16;
  const shadowMaterial = kit.own(new THREE.MeshBasicMaterial({ map: kit.textures.dot, color: 0x05030a, transparent: true, opacity: 0.85, depthWrite: false }));
  const shadowMesh = new THREE.InstancedMesh(kit.own(new THREE.PlaneGeometry(1, 1)), shadowMaterial, shadowCount);
  shadowMesh.frustumCulled = false;
  shadowMesh.renderOrder = 2;
  scene.add(shadowMesh);
  kit.own(shadowMesh);
  const flatTurn = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));

  // list: [{ place: [x, y, z], size }]
  function setShadows(list) {
    for (let index = 0; index < shadowCount; index += 1) {
      const one = list[index];
      if (one === undefined) {
        matrix.compose(spot.set(0, -50, 0), flatTurn, stretch.set(0.001, 0.001, 0.001));
      } else {
        matrix.compose(spot.set(one.place[0], one.place[1] + 0.03, one.place[2]), flatTurn, stretch.set(one.size, one.size, 1));
      }
      shadowMesh.setMatrixAt(index, matrix);
    }
    shadowMesh.instanceMatrix.needsUpdate = true;
  }

  /* The glow of a Phalanx that is about to slam. */

  const slamUniforms = { moment: clock, amount: { value: 0 } };
  const slam = addGlow(scene, new THREE.PlaneGeometry(1, 1), kit.glowMaterial(slamUniforms, "uniform float moment; uniform float amount;", `
    float away = length(place - 0.5) * 2.0;
    float fromRim = (away - 0.86) / 0.035; float fromWave = (away - amount * 0.86) / 0.05;
    float ring = exp(-fromRim * fromRim) + exp(-fromWave * fromWave) * 0.8;
    result = vec4((vec3(1.0, 0.45, 0.25) * ring + vec3(0.6, 0.16, 0.08) * smoothstep(0.9, 0.2, away) * 0.35) * step(0.001, amount), 1.0);`, {}), 4);
  slam.rotation.x = -Math.PI / 2;
  slam.scale.setScalar(6.5);
  slam.visible = false;

  const targets = { rift: 0, spread: 1, shield: 0, charge: 0 };
  let spread = 1;

  function animate(seconds, delta) {
    clock.value = seconds;
    riftUniforms.amount.value = ease(riftUniforms.amount.value, targets.rift, 2.2, delta);
    rift.visible = riftUniforms.amount.value > 0.01;
    crackMesh.visible = riftUniforms.amount.value > 0.4;
    spread = ease(spread, targets.spread, 2.2, delta);
    rift.scale.setScalar((0.4 + riftUniforms.amount.value * 0.6) * spread);
    crackMesh.rotation.z = Math.sin(seconds * 0.17) * 0.05;
    spill.visible = rift.visible;
    marker.visible = rift.visible;
    shieldUniforms.amount.value = ease(shieldUniforms.amount.value, targets.shield, 5, delta);
    shieldUniforms.hit.value = Math.max(0, shieldUniforms.hit.value - delta * 1.6);
    shield.visible = shieldUniforms.amount.value > 0.01 || shieldUniforms.hit.value > 0.01;
    // It bursts outwards as it lights up.
    const swell = 1 + shieldUniforms.hit.value * 0.25;
    shield.scale.set(1.25 * swell, 2.75 * swell, 1.25 * swell);
    chargeUniforms.amount.value = ease(chargeUniforms.amount.value, targets.charge, 4, delta);
    charge.visible = chargeUniforms.amount.value > 0.01;
    flash = Math.max(0, flash - delta * 1.1);
    crystals.forEach((crystal, index) => {
      crystal.amount = ease(crystal.amount, crystal.target, 6, delta);
      crystal.mesh.visible = crystal.amount > 0.03;
      crystal.mesh.scale.setScalar(1.85 * crystal.amount);
      crystal.mesh.rotation.y = seconds * 0.6 + index;
      crystal.mesh.position.y = crystal.home[1] + Math.sin(seconds * 1.3 + index * 2) * 0.07;
      columnUniforms[index].amount.value = crystal.amount;
      crystal.column.visible = crystal.mesh.visible;
    });
    for (const beam of beams) {
      beam.uniforms.amount.value = ease(beam.uniforms.amount.value, beam.target, 12, delta) + flash * 0.3;
      beam.mesh.visible = beam.uniforms.amount.value > 0.02;
    }
    animateSparks(delta);
    animateShots(delta);
  }

  return {
    animate,
    spark,
    shoot,
    setShadows,
    pointScale,
    setDustColour(colour) {
      dustColour.value.set(colour);
    },
    // How strong the rift, her shield and her attack are, and how far the rift is spread out, each 0 to 1.
    setPowers(powers) {
      Object.assign(targets, powers);
    },
    // Where she floats: her shield, the rift and her marker go along, and look at the camera.
    follow(place, hands, camera) {
      rift.position.set(place.x, place.y - 0.1, place.z - 2);
      const turn = Math.atan2(camera.position.x - place.x, camera.position.z - place.z);
      rift.rotation.y = turn * 0.85;
      spill.position.set(place.x + 0.75, SPILL_HEIGHT, place.z + 0.55);
      spill.rotation.y = turn;
      for (const { column, home } of crystals) {
        // The light stands a little behind its crystal, which stays a black shape in front of it.
        const facing = Math.atan2(camera.position.x - home[0], camera.position.z - home[2]);
        column.rotation.y = facing;
        column.position.x = home[0] - Math.sin(facing) * 0.75;
        column.position.z = home[2] - Math.cos(facing) * 0.75;
      }
      shield.position.set(place.x, place.y - 0.15, place.z);
      charge.position.copy(hands);
      charge.quaternion.copy(camera.quaternion);
      marker.position.set(place.x + 0.1, place.y - 1.15, place.z + 0.7);
    },
    setCrystal(prism, isThere) {
      crystals[prism].target = 0;
      if (isThere) {
        crystals[prism].target = 1;
      }
    },
    // Draws one beam from a place to another ([x, y, z] each), or takes it away with null.
    setBeam(index, from, to) {
      const beam = beams[index];
      beam.target = 0;
      if (from === null) {
        return;
      }
      beam.target = 1;
      spot.set(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
      const long = spot.length();
      beam.mesh.quaternion.setFromUnitVectors(upright, spot.normalize());
      beam.mesh.position.set((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2);
      beam.mesh.scale.set(0.16, long, 0.16);
    },
    // The triangle has closed: everything flares.
    flare() {
      flash = 1;
      shieldUniforms.hit.value = 1.4;
    },
    // The circle on the floor under a Phalanx: `amount` fills up to 1, when it slams. null hides it.
    setSlam(place, amount) {
      slam.visible = place !== null;
      if (place !== null) {
        slam.position.set(place[0], 0.05, place[2]);
        slamUniforms.amount.value = clamp(amount, 0.01, 1);
      }
    },
  };
}

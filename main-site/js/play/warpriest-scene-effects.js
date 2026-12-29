// Warpriest: everything that glows, moves or breaks and isn't alive (see
// warpriest-scene.js): the plates' rings, the monoliths and the light on their backs, the
// Oculus, the Brand's aura, the Brand Claimer, the dark ball a Blightguard comes out of,
// sparks, shots, shadows underfoot, dust, and the portal at the end.
//
// Every setter only says how things should be; animate() brings them there.

import { makeRandom } from "./warpriest-scene-paint.js";
import { chisel, layerCuts } from "./warpriest-scene-shapes.js";
import { makeBulge, makeMarksMesh, makeMonolith, MONOLITH_HEIGHTS, MONOLITH_TURNS, MONOLITHS, onMonolith, PLATE_TOP, PLATES, PORTAL, SLATE_GLIMMER, SPHERE } from "./warpriest-scene-hall.js";

const SPARK_COUNT = 260;
const SHARD_COUNT = 90;
const SHOT_COUNT = 8;
const BREAK_SECONDS = 1.6;

// Moves a value towards another, faster the further away it is. `speed` is per second.
export function ease(value, target, speed, delta) {
  return value + (target - value) * (1 - Math.exp(-speed * delta));
}

// `clock` is the uniform that holds the seconds; rest() is awaited between the larger pieces; `hall` is what buildHall() gave back.
export async function createEffects(kit, scene, hall, clock, rest) {
  const { THREE } = kit;
  const random = makeRandom(909);

  // Adds a glowing mesh to the room.
  function addGlow(shape, material, order) {
    const mesh = new THREE.Mesh(kit.own(shape), material);
    mesh.renderOrder = order;
    scene.add(mesh);
    return mesh;
  }

  /* The rings in the plates, and the small tongues of light that stand on them. */

  const rings = PLATES.map((plate) => {
    const uniforms = { moment: clock, amount: { value: 0.5 }, alarm: { value: 0 } };
    const names = "uniform float moment; uniform float amount; uniform float alarm;";
    const colourLine = "vec3 gold = mix(mix(vec3(0.8, 0.74, 0.32), vec3(0.86, 0.86, 0.34), amount), vec3(1.0, 0.22, 0.14), alarm);";
    // A thin line that burns almost white, a soft glow either side of it, and light on the stone around.
    const flat = addGlow(new THREE.PlaneGeometry(8, 8), kit.glowMaterial(uniforms, names, `
      ${colourLine}
      vec2 middle = (place - 0.5) * 8.0; float away = length(middle); float angle = atan(middle.y, middle.x);
      float off = abs(away - 2.3);
      float line = exp(-pow(off / 0.045, 2.0)) * 1.6;
      float glow = exp(-pow(off / 0.2, 2.0)) * 0.6 + exp(-off * 2.6) * 0.42;
      float flicker = 0.88 + 0.12 * sin(moment * 2.4 + angle * 3.0) * sin(angle * 11.0 - moment * 1.7);
      float ends = smoothstep(4.0, 3.2, away);
      result = vec4((vec3(1.0, 0.95, 0.74) * line + gold * glow) * flicker * ends * (0.12 + amount * 0.88), 1.0);`, {}), 3);
    flat.rotation.x = -Math.PI / 2;
    flat.position.set(plate[0], plate[1] + PLATE_TOP + 0.02, plate[2]);
    // Low flames that lean and lick up from it, higher in some places than in others.
    const tall = addGlow(new THREE.CylinderGeometry(2.38, 2.3, 0.7, 72, 1, true), kit.glowMaterial(uniforms, names, `
      ${colourLine}
      float angle = place.x * 6.2832 + place.y * 0.09;
      float tongue = 0.10 + 0.3 * pow(max(0.0, sin(angle * 5.0 + moment * 0.8) * sin(angle * 13.0 - moment * 1.9)), 1.4) + 0.16 * pow(max(0.0, sin(angle * 41.0 + moment * 4.0)), 2.0) + 0.1 * sin(angle * 83.0 - moment * 6.0);
      float light = pow(smoothstep(max(0.06, tongue) + 0.26, 0.0, place.y), 1.6);
      result = vec4(gold * light * 0.75 * smoothstep(0.1, 1.0, amount), 1.0);`, {}), 3);
    tall.position.set(plate[0], plate[1] + PLATE_TOP + 0.36, plate[2]);
    return { uniforms, amount: 0.5 };
  });

  /* The monoliths, the light on their backs, and what is left when one breaks. */

  const stones = [];
  for (const [side, base] of MONOLITHS.entries()) {
    await rest();
    const { material, uniforms, skinUniforms } = kit.figureMaterial("slate");
    if (side === 2) {
      // The right one stands with its marks in the dark.
      skinUniforms.fillColour.value.set(SLATE_GLIMMER);
      skinUniforms.rimColour.value.set(0x0c2a22);
    }
    const mesh = new THREE.Mesh(makeMonolith(kit, side), material);
    mesh.position.set(...base);
    mesh.rotation.y = MONOLITH_TURNS[side];
    scene.add(mesh);
    kit.lamps.addStill(mesh);
    const marks = makeMarksMesh(kit, side);
    scene.add(marks);
    const glowUniforms = { moment: clock, amount: { value: 0 }, ghost: { value: 0 }, tall: { value: MONOLITH_HEIGHTS[side] }, turn: { value: MONOLITH_TURNS[side] }, foot: { value: new THREE.Vector3(...base) } };
    const back = addGlow(makeBulge(kit, side, 0.05), kit.glowMaterial(glowUniforms, "uniform float moment; uniform float amount; uniform float ghost; uniform float tall; uniform float turn; uniform vec3 foot;", `
      vec3 own = spot - foot;
      float up = own.y / tall; float behind = -(own.z * cos(turn) + own.x * sin(turn));
      float body = smoothstep(0.24, 0.4, up) * smoothstep(0.82, 0.68, up) * smoothstep(0.7, 1.5, behind);
      float streak = 0.72 + 0.16 * sin(own.y * 5.0 + sin(own.y * 1.7) * 3.0 + own.x * 4.0) + 0.12 * sin(own.y * 13.0 + own.x * 9.0 + sin(own.y * 4.0) * 2.0);
      streak *= 0.45 + 0.75 * pow(abs(dot(normalize(facing), normalize(towards))), 0.8);
      float breath = 0.92 + 0.08 * sin(moment * 1.9);
      vec3 light = vec3(1.0, 0.95, 0.96) * body * streak * 1.35 * breath + vec3(0.42, 0.62, 0.8) * smoothstep(0.0, 0.5, body) * 0.4;
      float rim = max(0.0, 1.0 - abs(dot(normalize(facing), normalize(towards))));
      vec3 outline = vec3(1.0, 0.1, 0.05) * (pow(rim, 1.8) * 0.9 + body * 0.9) * (0.8 + 0.2 * sin(own.y * 9.0 - moment * 2.0));
      result = vec4(mix(light, outline, ghost) * amount, 1.0);`, {}), 4);
    back.position.copy(mesh.position);
    back.rotation.copy(mesh.rotation);
    back.visible = false;
    const halo = new THREE.Sprite(kit.own(new THREE.SpriteMaterial({ map: kit.textures.dot, color: 0xcfe6ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })));
    halo.position.set(...onMonolith(side, 0, MONOLITH_HEIGHTS[side] * 0.54, -2.7));
    halo.scale.set(11, 21, 1);
    halo.visible = false;
    scene.add(halo);
    stones.push({ mesh, marks, uniforms, back, glowUniforms, halo, isSpent: false, brokenFor: BREAK_SECONDS, glow: 0, glowTarget: 0, ghost: 0 });
  }
  await rest();

  const shardBatch = kit.makeBatch(1);
  shardBatch.add(chisel(THREE, layerCuts(makeRandom(12), [-0.42, 0, -0.16], [0.42, 1.3, 0.16], 1.3), { bevel: 0.02, random: makeRandom(13), tile: 1.5 }), { colour: 0x7c9a88, keepsMap: true });
  const shardShape = shardBatch.join();
  const shardMaterial = kit.surface("slate", false, {}).material;
  const shardMesh = new THREE.InstancedMesh(shardShape, shardMaterial, SHARD_COUNT);
  shardMesh.frustumCulled = false;
  shardMesh.visible = false;
  scene.add(shardMesh);
  kit.own(shardMesh);
  let shards = [];
  let shardAge = 0;

  // Throws the pieces of one monolith about.
  function breakStone(side) {
    shards = [];
    shardAge = 0;
    const height = MONOLITH_HEIGHTS[side];
    const floor = PLATES[side][1] + 0.1;
    for (let index = 0; index < SHARD_COUNT; index += 1) {
      const angle = random() * Math.PI * 2;
      const speed = 1 + random() * 3.4;
      const place = onMonolith(side, Math.cos(angle) * 1.6, (0.08 + random() * 0.88) * height, Math.sin(angle) * 1.1);
      shards.push({
        place,
        speed: [Math.cos(angle) * speed, random() * 2, Math.sin(angle) * speed + 1.6],
        turn: [random() * 6, random() * 6, random() * 6],
        spin: [(random() - 0.5) * 6, (random() - 0.5) * 6, (random() - 0.5) * 6],
        size: 0.4 + random() * 1.1,
        floor,
      });
    }
    shardMesh.visible = true;
    for (let index = 0; index < 90; index += 1) {
      spark(onMonolith(side, (random() - 0.5) * 4, random() * height, (random() - 0.5) * 3), [(random() - 0.5) * 4, random() * 2, (random() - 0.5) * 4], 0xfff0d8, 1.5, 0.24);
    }
  }

  const matrix = new THREE.Matrix4();
  const spot = new THREE.Vector3();
  const spin = new THREE.Quaternion();
  const twist = new THREE.Euler();
  const stretch = new THREE.Vector3();

  function animateShards(delta) {
    if (!shardMesh.visible) {
      return;
    }
    shardAge += delta;
    shards.forEach((shard, index) => {
      shard.speed[1] -= 13 * delta;
      for (let axis = 0; axis < 3; axis += 1) {
        shard.place[axis] += shard.speed[axis] * delta;
        shard.turn[axis] += shard.spin[axis] * delta;
      }
      if (shard.place[1] < shard.floor) {
        shard.place[1] = shard.floor;
        shard.speed = [shard.speed[0] * 0.4, Math.abs(shard.speed[1]) * 0.22, shard.speed[2] * 0.4];
        shard.spin = [0, shard.spin[1] * 0.4, 0];
      }
      const size = shard.size * Math.max(0, 1 - Math.max(0, shardAge - 3.2));
      matrix.compose(spot.set(...shard.place), spin.setFromEuler(twist.set(...shard.turn)), stretch.set(size, size, size));
      shardMesh.setMatrixAt(index, matrix);
    });
    shardMesh.instanceMatrix.needsUpdate = true;
    if (shardAge > 4.2) {
      shardMesh.visible = false;
    }
  }

  /* The Oculus: the white light that pours out of the sphere. */

  const flareMaterial = kit.own(new THREE.SpriteMaterial({ map: kit.textures.dot, color: 0xfff2dc, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  const flare = new THREE.Sprite(flareMaterial);
  flare.position.set(SPHERE[0], SPHERE[1] - 1, SPHERE[2] + 6.6);
  scene.add(flare);
  const beamUniforms = { moment: clock, amount: { value: 0 } };
  // The cone's tip is at its own middle, and it opens along -y.
  const beamShape = new THREE.CylinderGeometry(3.4, 24, 52, 48, 1, true);
  beamShape.applyMatrix4(new THREE.Matrix4().setPosition(0, -26, 0));
  const beam = addGlow(beamShape, kit.glowMaterial(beamUniforms, "uniform float moment; uniform float amount;", `
    float streaks = 0.6 + 0.24 * sin(place.x * 88.0 + moment * 0.9) + 0.2 * sin(place.x * 201.0 - moment * 0.7);
    float soft = pow(abs(dot(normalize(facing), normalize(towards))), 1.2);
    result = vec4(vec3(1.0, 0.96, 0.86) * streaks * soft * smoothstep(0.0, 0.9, place.y) * amount, 1.0);`, {}), 6);
  beam.visible = false;
  beam.position.set(SPHERE[0], SPHERE[1], SPHERE[2] + 3);
  beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), new THREE.Vector3(-2, -18, 32).normalize());

  // While somebody hides, the light stands as a sheet right behind their stone, so that it breaks past both sides
  // of it in shafts. `heart` is where the Oculus is seen through the sheet.
  const shaftUniforms = { moment: clock, amount: { value: 0 }, heart: { value: new THREE.Vector2() } };
  const shafts = addGlow(new THREE.PlaneGeometry(90, 60), kit.glowMaterial(shaftUniforms, "uniform float moment; uniform float amount; uniform vec2 heart;", `
    vec2 from = spot.xy - heart; float away = length(from); float angle = atan(from.y, from.x);
    float rays = 0.5 + 0.26 * sin(angle * 11.0 + sin(angle * 5.0 + moment * 0.3) * 2.4) + 0.14 * sin(angle * 31.0 - moment * 0.5) * sin(angle * 3.0 + 1.0) + 0.1 * sin(angle * 71.0);
    float light = exp(-away * 0.075) * (0.72 + 0.5 * rays);
    vec3 colour = mix(vec3(0.91, 0.73, 0.56), vec3(0.99, 0.97, 0.88), smoothstep(0.2, 0.6, light));
    result = vec4(colour * light * light * 1.9 * amount, 1.0);`, {}), 6);
  shafts.visible = false;
  let hidingStone = -1;

  /* The Brand: a yellow-green light that lies on the ground round whoever holds it and climbs the rocks
     near by, with the faintest dome over it. */

  const domeUniforms = { moment: clock, amount: { value: 0 }, beat: { value: 0 } };
  const dome = addGlow(new THREE.SphereGeometry(2.7, 40, 20), kit.glowMaterial(domeUniforms, "uniform float moment; uniform float amount; uniform float beat;", `
    float rim = max(0.0, 1.0 - abs(dot(normalize(facing), normalize(towards))));
    float smoke = 0.5 + 0.5 * sin(place.y * 26.0 - moment * 1.6 + sin(place.x * 25.13 + moment * 0.7) * 2.2) * sin(place.x * 37.7 + place.y * 9.0 + moment * 0.5);
    float light = pow(rim, 5.0) * 0.17 * (0.6 + smoke * 0.4) + 0.006;
    // It fades towards its top, so that it seems to rise off the floor.
    light *= smoothstep(1.0, 0.45, place.y);
    result = vec4(vec3(0.62, 0.76, 0.18) * light * (0.7 + beat * 0.6) * amount, 1.0);`, {}), 5);
  dome.visible = false;
  const pool = addGlow(new THREE.PlaneGeometry(13, 13), kit.glowMaterial(domeUniforms, "uniform float moment; uniform float amount; uniform float beat;", `
    vec2 middle = (place - 0.5) * 13.0; float away = length(middle); float angle = atan(middle.y, middle.x);
    float off = away - 2.66;
    float ring = exp(-off * off / (0.035 * 0.035)) * 1.3 + exp(-off * off / (0.2 * 0.2)) * 0.45;
    float bands = pow(0.5 + 0.5 * sin(away * 8.5 - moment * 1.4 + sin(angle * 3.0) * 0.4), 6.0) * smoothstep(2.7, 1.0, away) * 0.36;
    float rays = pow(0.5 + 0.5 * sin(angle * 23.0 + sin(angle * 7.0 + moment * 0.4) * 3.0), 3.0) * smoothstep(2.4, 3.2, away) * smoothstep(6.0, 2.8, away) * 0.14;
    float wash = smoothstep(6.4, 0.6, away) * 0.3 + smoothstep(3.0, 1.0, away) * 0.12;
    vec3 colour = mix(vec3(0.5, 0.56, 0.08), vec3(1.0, 0.98, 0.56), min(1.0, ring + bands * 0.8));
    result = vec4(colour * (ring + bands + rays + wash) * (0.42 + beat * 0.3) * amount, 1.0);`, {}), 3);
  pool.rotation.x = -Math.PI / 2;
  pool.visible = false;
  const brandLight = new THREE.PointLight(0xb4cc22, 0, 15, 1.35);
  scene.add(brandLight);
  let brandAmount = 0;
  let brandTarget = 0;
  let beatsPerSecond = 1;
  let beatPhase = 0;

  /* The arc light in the Warpriest's cannon, and the thread of lightning over it. */

  const cannonMaterial = kit.own(new THREE.SpriteMaterial({ map: kit.textures.dot, color: 0x3f8dff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  const cannonGlow = new THREE.Sprite(cannonMaterial);
  scene.add(cannonGlow);
  // Its white heart, and the thin flare that runs out of it to both sides.
  const cannonHeartMaterial = kit.own(new THREE.SpriteMaterial({ map: kit.textures.dot, color: 0xe8f6ff, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  const cannonHeart = new THREE.Sprite(cannonHeartMaterial);
  const cannonFlare = new THREE.Sprite(cannonHeartMaterial);
  scene.add(cannonHeart, cannonFlare);
  const boltUniforms = { moment: clock, amount: { value: 1 } };
  const bolt = addGlow(new THREE.PlaneGeometry(1.6, 4.4), kit.glowMaterial(boltUniforms, "uniform float moment; uniform float amount;", `
    float beat = floor(moment * 9.0);
    float bend = (sin(place.y * 9.0 + beat * 2.4) * 0.12 + sin(place.y * 23.0 + beat * 5.1) * 0.05) * sin(place.y * 3.1416);
    float away = abs(place.x - 0.5 + bend);
    float isOn = step(0.45, fract(sin(beat * 12.98) * 43758.5));
    float light = (exp(-away * 90.0) * 1.6 + exp(-away * 16.0) * 0.3) * smoothstep(0.0, 0.1, place.y) * smoothstep(1.0, 0.6, place.y);
    result = vec4(mix(vec3(0.42, 0.4, 1.0), vec3(0.9, 0.95, 1.0), exp(-away * 60.0)) * light * isOn * amount, 1.0);`, {}), 5);

  /* The Brand Claimer: a small dark orb, and the darkness a Blightguard steps out of. */

  // A ball of Taken dark: black inside, with a pale edge that crawls.
  function makeDarkBall(radius) {
    const uniforms = { moment: clock, amount: { value: 1 } };
    const mesh = addGlow(new THREE.SphereGeometry(radius, 26, 16), kit.glowMaterial(uniforms, "uniform float moment; uniform float amount;", `
      float rim = max(0.0, 1.0 - abs(dot(normalize(facing), normalize(towards))));
      float swirl = sin(place.y * 22.0 + sin(place.x * 25.13 + moment * 2.0) * 2.0 - moment * 3.0);
      result = vec4(vec3(0.004, 0.005, 0.012) + vec3(0.72, 0.86, 1.0) * (pow(rim, 3.0) + smoothstep(0.92, 1.0, swirl) * 0.4), amount * (0.97 - rim * 0.15));`, { blending: THREE.NormalBlending }), 5);
    mesh.visible = false;
    return { mesh, uniforms };
  }
  const claimer = makeDarkBall(0.3).mesh;
  const claimerHalo = new THREE.Sprite(kit.own(new THREE.SpriteMaterial({ map: kit.textures.dot, color: 0xa8ccff, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })));
  claimerHalo.scale.set(2.3, 2.3, 1);
  claimerHalo.visible = false;
  scene.add(claimerHalo);
  // What leads the Claimer to the Brand: a pillar of light on its holder, and an arrow that bobs
  // over their head. Both shine through rock, or a holder on another plate would be hard to find.
  const markUniforms = { moment: clock, amount: { value: 0 } };
  const markPillar = addGlow(new THREE.CylinderGeometry(1.05, 1.05, 11, 28, 1, true), kit.glowMaterial(markUniforms, "uniform float moment; uniform float amount;", `
    float rising = pow(0.5 + 0.5 * sin(place.y * 34.0 + moment * 5.0), 4.0) * 0.35;
    float light = (0.3 + rising) * smoothstep(1.0, 0.1, place.y) * smoothstep(0.0, 0.25, place.y);
    result = vec4(vec3(0.66, 0.84, 1.0) * light * amount, 1.0);`, { depthTest: false }), 6);
  const markArrow = new THREE.Mesh(kit.own(new THREE.ConeGeometry(0.42, 0.95, 4)), kit.own(new THREE.MeshBasicMaterial({ color: 0xf4fbff, fog: false, depthTest: false, transparent: true })));
  markArrow.rotation.x = Math.PI;
  markArrow.renderOrder = 7;
  scene.add(markArrow);
  const markPlace = new THREE.Vector3();
  let markTarget = 0;
  let markAmount = 0;
  const blight = makeDarkBall(1);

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

  /* Dust that drifts in the hall. */

  const dustCount = 190;
  const dustPlaces = new Float32Array(dustCount * 3);
  for (let index = 0; index < dustCount; index += 1) {
    dustPlaces.set([(random() - 0.5) * 50, random() * 20, (random() - 0.5) * 44 + 3], index * 3);
  }
  const dustShape = kit.own(new THREE.BufferGeometry());
  dustShape.setAttribute("position", new THREE.BufferAttribute(dustPlaces, 3));
  const dust = new THREE.Points(dustShape, kit.own(new THREE.ShaderMaterial({
    uniforms: { pointScale, moment: clock }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: "uniform float pointScale; uniform float moment; varying float light; void main() { vec3 at = position; at.y += sin(moment * 0.2 + position.x * 3.0) * 0.8; at.x += sin(moment * 0.13 + position.z) * 1.6; light = 0.4 + 0.6 * smoothstep(-0.4, 1.0, sin(moment * 0.5 + position.x * 7.0)); vec4 seen = modelViewMatrix * vec4(at, 1.0); gl_PointSize = min(7.0, 0.06 * pointScale / max(0.1, -seen.z)); gl_Position = projectionMatrix * seen; }",
    fragmentShader: "varying float light; void main() { float away = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vec3(0.55, 0.75, 0.6) * light * max(0.0, 1.0 - away) * 0.6, 1.0); }",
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
  const shadowMaterial = kit.own(new THREE.MeshBasicMaterial({ map: kit.textures.dot, color: 0x020606, transparent: true, opacity: 0.85, depthWrite: false }));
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
        matrix.compose(spot.set(one.place[0], one.place[1] + 0.35, one.place[2]), flatTurn, stretch.set(one.size, one.size, 1));
      }
      shadowMesh.setMatrixAt(index, matrix);
    }
    shadowMesh.instanceMatrix.needsUpdate = true;
  }

  /* The way out: a pear-shaped portal under the tower, once the Warpriest is down. */

  const portalUniforms = { moment: clock, amount: { value: 0 } };
  const portal = addGlow(new THREE.PlaneGeometry(9, 12), kit.glowMaterial(portalUniforms, "uniform float moment; uniform float amount;", `
    vec2 own = vec2(abs(place.x - 0.5) * 9.0, place.y * 12.0 - 1.2);
    float share = clamp(own.y / 9.4, 0.0, 1.0);
    // Widest at a third of its height, drawn in to a flat foot, and round at the shoulders.
    float low = clamp(share / 0.33, 0.0, 1.0);
    float high = clamp((share - 0.33) / 0.67, 0.0, 1.0);
    float reach = 2.5 + 0.8 * sin(low * 1.5708) - 1.45 * pow(high, 1.35);
    reach *= sqrt(max(0.0, 1.0 - 0.62 * pow(clamp((share - 0.84) / 0.16, 0.0, 1.0), 2.4)));
    float inside = min(reach - own.x, min(own.y, 9.4 - own.y));
    vec2 heart = vec2(place.x - 0.5, place.y - 0.4) * vec2(9.0, 12.0);
    float angle = atan(heart.y, heart.x); float away = length(heart);
    // The edge burns ragged on its inner side: short licks that point at the middle.
    float lick = 0.03 * sin(angle * 47.0 + sin(angle * 13.0) * 5.0) + 0.03 * sin(angle * 131.0 + sin(angle * 29.0) * 3.0 + moment * 2.0) + 0.04 * sin(angle * 23.0 - moment);
    float depth = 0.36 + lick;
    float edge = smoothstep(-0.12, 0.02, inside) * (1.0 - smoothstep(depth * 0.45, depth * 1.6, inside)) * 1.5 + exp(-abs(inside) * 1.7) * 0.5;
    float isIn = step(0.0, inside);
    // Sparks that stream out of the light in the middle, in three depths.
    float sparks = 0.0;
    for (int layer = 0; layer < 3; layer += 1) {
      float number = float(layer);
      float lanes = 70.0 + number * 46.0;
      float lane = floor((angle + 3.1416) / 6.2832 * lanes);
      float chance = fract(sin(lane * 12.98 + number * 78.2) * 43758.5);
      float along = fract(away * (0.24 + chance * 0.2) - moment * (0.1 + chance * 0.16) + chance * 7.0);
      float across = abs(fract((angle + 3.1416) / 6.2832 * lanes) - 0.5) * away * 6.2832 / lanes;
      sparks += smoothstep(0.022, 0.004, across) * smoothstep(0.93, 1.0, along) * step(0.35, chance) * smoothstep(0.5, 1.6, away);
    }
    float curl = 0.16 * sin(angle * 5.0 + away * 5.0 - moment * 0.9) + 0.1 * sin(angle * 11.0 - away * 7.0 + moment * 1.3);
    float core = smoothstep(1.3 + curl, 0.7 + curl, away) * (0.85 + 0.25 * sin(away * 14.0 + angle * 4.0 + moment)) * 1.5 + exp(-away * 1.3) * 0.25;
    vec3 light = vec3(0.95, 1.0, 0.86) * min(1.25, edge + (core + sparks * 1.3) * isIn) + vec3(0.12, 0.8, 0.34) * (exp(-abs(inside) * 1.15) * 0.55 + exp(-away * 1.1) * isIn * 0.35);
    // Black inside, so the hall behind it is gone. Outside only its glow covers anything.
    float cover = max(isIn, clamp(max(light.r, light.g), 0.0, 1.0));
    result = vec4(light / max(0.05, cover), cover * amount);`, { blending: THREE.NormalBlending }), 5);
  portal.position.set(PORTAL[0], PORTAL[1] + 6.5, PORTAL[2] + 3);
  portal.scale.setScalar(1);
  portal.visible = false;
  const portalLight = new THREE.PointLight(0xb8ffd0, 0, 40, 1.2);
  portalLight.position.set(PORTAL[0], PORTAL[1] + 4, PORTAL[2] + 4);
  scene.add(portalLight);

  let charge = 0;
  let chargeTarget = 0;
  let blast = 0;
  let isWon = false;
  let portalShare = 0;

  // Brings everything `delta` seconds on. A very large delta jumps straight to the end. Gives back true when a stone
  // has just gone (or is back), because the lamps' light then falls differently.
  function animate(seconds, delta) {
    clock.value = seconds;
    rings.forEach((ring) => {
      ring.uniforms.amount.value = ease(ring.uniforms.amount.value, ring.amount, 9, delta);
      ring.uniforms.alarm.value = Math.max(0, ring.uniforms.alarm.value - delta * 0.9);
    });
    let hasStoneChanged = false;
    for (const stone of stones) {
      const wasThere = stone.mesh.visible;
      if (stone.isSpent) {
        stone.brokenFor = Math.min(BREAK_SECONDS, stone.brokenFor + delta);
      }
      if (stone.isSpent && stone.brokenFor >= BREAK_SECONDS) {
        stone.mesh.visible = false;
      } else {
        stone.mesh.visible = true;
      }
      if (stone.mesh.visible !== wasThere) {
        hasStoneChanged = true;
      }
      stone.marks.visible = !stone.isSpent;
      stone.uniforms.crumble.value = 0;
      if (stone.isSpent) {
        stone.uniforms.crumble.value = Math.min(1, stone.brokenFor / BREAK_SECONDS + 0.02);
      }
      // It comes softly, but goes at once: off the plate you see nothing.
      if (stone.glowTarget === 0) {
        stone.glow = 0;
      } else {
        stone.glow = ease(stone.glow, stone.glowTarget, 6, delta);
      }
      stone.glowUniforms.amount.value = stone.glow;
      stone.glowUniforms.ghost.value = stone.ghost;
      stone.back.visible = stone.glow > 0.01;
      stone.halo.visible = stone.back.visible;
      stone.halo.material.opacity = stone.glow * (0.62 + Math.sin(seconds * 1.9) * 0.04) * (1 - stone.ghost * 0.4);
      stone.halo.material.color.set(0xcfe6ff);
      if (stone.ghost > 0) {
        stone.halo.material.color.set(0xff3a22);
      }
    }
    charge = ease(charge, chargeTarget, 4, delta);
    blast = Math.max(0, blast - delta / 1.5);
    const light = Math.max(charge * 0.5, Math.min(1, blast * 2.2));
    flareMaterial.opacity = Math.min(1, light * 1.2);
    const flareSize = 4 + light * 40 + Math.sin(seconds * 21) * light * 0.8;
    flare.scale.set(flareSize, flareSize, 1);
    beamUniforms.amount.value = light * 0.34;
    beam.visible = light > 0.02;
    hall.blastLight.intensity = light * 620;
    shafts.visible = hidingStone >= 0 && charge > 0.02;
    kit.lamps.uniforms.oculusLight.value.setRGB(0, 0, 0);
    kit.lamps.dimFront(0);
    if (shafts.visible) {
      // The lamp that knows no shadows gives way to the one that does, and the open beam to the shafts.
      hall.blastLight.intensity = 0;
      beam.visible = false;
      flareMaterial.opacity = 0;
      shaftUniforms.amount.value = 0.8 * charge;
      kit.lamps.uniforms.oculusLight.value.setRGB(3.4 * charge, 3.2 * charge, 2.7 * charge);
      kit.lamps.dimFront(charge);
    }
    hall.sphere.charge.value = Math.max(charge, Math.min(1, blast * 2.2) * 1.6);
    brandAmount = ease(brandAmount, brandTarget, 8, delta);
    beatPhase += Math.min(delta, 0.2) * beatsPerSecond;
    const beat = Math.exp(-(beatPhase % 1) * 5);
    domeUniforms.amount.value = brandAmount;
    domeUniforms.beat.value = beat;
    dome.visible = brandAmount > 0.01;
    pool.visible = dome.visible;
    dome.scale.setScalar(0.7 + brandAmount * 0.3 + beat * 0.02);
    brandLight.intensity = brandAmount * (24 + beat * 16);
    claimer.rotation.y = seconds * 1.4;
    markAmount = ease(markAmount, markTarget, 9, delta);
    markUniforms.amount.value = markAmount;
    markPillar.visible = markAmount > 0.01;
    markArrow.visible = markAmount > 0.1;
    markPillar.position.set(markPlace.x, markPlace.y + 5.5, markPlace.z);
    markArrow.position.set(markPlace.x, markPlace.y + 3.5 + Math.sin(seconds * 4.4) * 0.22, markPlace.z);
    markArrow.rotation.y = seconds * 1.6;
    let portalTarget = 0;
    if (isWon) {
      portalTarget = 1;
    }
    portalShare = ease(portalShare, portalTarget, 2.2, delta);
    portalUniforms.amount.value = portalShare;
    hall.sphere.lift(portalShare * 3.6);
    portalLight.intensity = portalShare * 55;
    portal.visible = portalShare > 0.01;
    animateShards(delta);
    animateSparks(delta);
    animateShots(delta);
    return hasStoneChanged;
  }

  return {
    animate,
    spark,
    shoot,
    setShadows,
    pointScale,
    // How bright each ring is: 0 (out) to 1 (stood on).
    setRing(side, amount) {
      rings[side].amount = amount;
    },
    alarmRings() {
      for (const ring of rings) {
        ring.uniforms.alarm.value = 1;
      }
    },
    // Shows a glow on one stone's back, or its outline when the stone itself is gone.
    setGlow(side, isLit) {
      const stone = stones[side];
      stone.glowTarget = 0;
      if (isLit) {
        stone.glowTarget = 1;
      }
      stone.ghost = 0;
      if (stone.isSpent) {
        stone.ghost = 1;
      }
    },
    // Whether a stone still stands. It only falls apart in front of you when `isShown`.
    setSpent(side, isSpent, isShown) {
      const stone = stones[side];
      if (stone.isSpent === isSpent) {
        return;
      }
      stone.isSpent = isSpent;
      stone.brokenFor = BREAK_SECONDS;
      if (isSpent && isShown) {
        stone.brokenFor = 0;
        breakStone(side);
      }
    },
    // How far the Oculus has charged, 0 to 1. `side` is the stone whoever is looking hides behind, or -1.
    setCharge(amount, side) {
      chargeTarget = amount;
      hidingStone = side;
      if (side >= 0) {
        const [x, y, z] = MONOLITHS[side];
        shafts.position.set(x, y + 14, z - 2.6);
        kit.lamps.uniforms.oculusPlace.value.set(...SPHERE);
        kit.lamps.uniforms.oculusStone.value.set(x, PLATES[side][1], z);
        kit.lamps.uniforms.oculusStoneTop.value = y + MONOLITH_HEIGHTS[side] - PLATES[side][1];
      }
    },
    fireOculus() {
      blast = 1;
    },
    // The light of the Warpriest's cannon, at a place in the room. `amount` is its strength, `kick` how
    // hard it has just fired, both 0 to 1.
    setCannon(place, amount, kick, camera) {
      // A little nearer to the camera than the lamp itself, so that it lies over the jaws.
      cannonGlow.position.copy(camera.position).sub(place);
      const away = Math.max(0.1, cannonGlow.position.length());
      const lift = Math.min(2.3, away * 0.4);
      const share = (away - lift) / away;
      cannonGlow.position.multiplyScalar(lift / away).add(place);
      cannonGlow.scale.setScalar((2.9 + kick * 3) * share);
      cannonMaterial.opacity = Math.min(1, amount * (0.75 + kick));
      cannonGlow.visible = amount > 0.01;
      cannonHeartMaterial.opacity = Math.min(1, amount);
      cannonHeart.position.copy(cannonGlow.position);
      cannonHeart.scale.setScalar((1.15 + kick * 1.2) * share);
      cannonHeart.visible = cannonGlow.visible;
      cannonFlare.position.copy(cannonGlow.position);
      cannonFlare.scale.set((2.6 + kick * 2) * share, 0.2 * share, 1);
      cannonFlare.visible = cannonGlow.visible;
      bolt.visible = cannonGlow.visible;
      bolt.position.set(place.x, place.y + 1.9, place.z);
      bolt.rotation.y = Math.atan2(camera.position.x - place.x, camera.position.z - place.z);
      boltUniforms.amount.value = amount;
    },
    // The sphere's halo always looks at the camera, and the shafts of light run out from where it sees the sphere.
    faceCamera(camera) {
      const share = (shafts.position.z - camera.position.z) / (SPHERE[2] - camera.position.z);
      shaftUniforms.heart.value.set(camera.position.x + (SPHERE[0] - camera.position.x) * share, camera.position.y + (SPHERE[1] - camera.position.y) * share);
      hall.sphere.halo.quaternion.copy(camera.quaternion);
    },
    blastLeft() {
      return blast;
    },
    // The Brand's aura round `place`, or null for none. `speed` is its beats per second.
    setBrand(place, speed) {
      if (place === null) {
        brandTarget = 0;
        return;
      }
      brandTarget = 1;
      beatsPerSecond = speed;
      dome.position.set(place[0], place[1] + 1, place[2]);
      pool.position.set(place[0], place[1] + PLATE_TOP + 0.05, place[2]);
      brandLight.position.set(place[0], place[1] + 1.1, place[2]);
    },
    setClaimer(place) {
      claimer.visible = place !== null;
      claimerHalo.visible = claimer.visible;
      if (place !== null) {
        claimer.position.set(...place);
        claimerHalo.position.set(...place);
      }
    },
    // Marks whoever the Brand is about to be taken from, or nobody (null), brighter from far off.
    setClaimMark(place, isFar) {
      markTarget = 0;
      if (place !== null) {
        markTarget = 0.22;
        if (isFar) {
          markTarget = 1;
        }
        markPlace.set(...place);
      }
    },
    setBlight(place, size, amount) {
      blight.mesh.visible = amount > 0.01;
      blight.mesh.position.set(...place);
      blight.mesh.scale.setScalar(Math.max(0.01, size));
      blight.uniforms.amount.value = amount;
    },
    setWon(flag) {
      isWon = flag;
    },
  };
}

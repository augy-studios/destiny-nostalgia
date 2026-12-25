// Shuro Chi: the puzzle room (see shuro-chi-scene.js), after the hall with the nine plates in Last Wish. Tall
// slate walls with old, scratched plaster, fluted violet pillars on heavy square feet, a pale floor lit by
// the moon through a round hole, low curved bronze benches, three great carved frames with a round disc of
// light in each, and a huge orrery of thin dark and glowing rings that hangs over the nine plates.
//
// The middle picture hangs at the back (-z). The left one is on the -x wall, the right one on the +x wall.

import { makeRandom, paintFootprints } from "./shuro-chi-scene-paint.js";
import { bentBar, limb, loft, turned } from "./shuro-chi-scene-shapes.js";
import { makePlates } from "./shuro-chi-scene-plates.js";
import { makeTaken, makeTakenShape } from "./shuro-chi-scene-taken.js";
import { NOISE } from "./shuro-chi-scene-effects.js";
import { paintDisc } from "./last-wish-symbols.js";

const WALL_AWAY = 14.5;
const WALL_HEIGHT = 17;
const PLATE_GAP = 4.7;
export const DISC_HEIGHT = 7.2;
const DISC_RADIUS = 2.55;

// The nine plates, row by row from the middle picture, as the rules number them.
export const PLATE_PLACES = [];
for (let plate = 0; plate < 9; plate += 1) {
  PLATE_PLACES.push([((plate % 3) - 1) * PLATE_GAP, 0, (Math.floor(plate / 3) - 1) * PLATE_GAP]);
}

// Where each picture hangs and which way it looks (a turn about the upright line), left, middle, right.
export const WALLS = [
  { at: [-WALL_AWAY, 0], turn: Math.PI / 2 },
  { at: [0, -WALL_AWAY], turn: 0 },
  { at: [WALL_AWAY, 0], turn: -Math.PI / 2 },
];

const SLATE = 0xaaacb8;
const VIOLET = 0x5a5868;
const BRONZE = 0xe0bd8a;

// Builds the hall. Returns { group, plates, setPictures(view), animate(seconds, delta) }.
export function buildHall(kit, clock) {
  const { THREE } = kit;
  const random = makeRandom(77);
  const group = new THREE.Group();
  const isLow = kit.quality === "low";
  let sides = 72;
  // How many corners the great rings of the orrery have. The toolbox takes fewer on a slow device.
  let ringSides = sides;
  if (isLow) {
    sides = 36;
    ringSides = 110;
  }

  function addStill(batch, name, castsShadow, options = {}) {
    const mesh = new THREE.Mesh(batch.join(), kit.surface(name, true, options));
    mesh.castShadow = castsShadow;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  }

  /* The floor. */

  const floor = kit.makeBatch(3.2);
  floor.add(turned(THREE, [[26, 0], [13, 0], [6, 0], [0.01, 0]], { sides, tile: 3.2 }), { colour: 0xb9ae96, worn: 0.35 });
  addStill(floor, "stone", false);

  /* The walls: each side of the room is a bay between two pillars, and the corners are cut off. */

  const plaster = kit.makeBatch(4.2);
  const violet = kit.makeBatch(2.2);
  const trim = kit.makeBatch(1.4);
  const bronze = kit.makeBatch(1.2);
  const inlay = kit.makeBatch(1.2);

  // Puts things where they belong on a wall whose middle is at `at` and that looks the way of `turn`: x to
  // the right as you face it. `out` is how far it stands out into the room.
  function onWall(at, turn, x, y, out) {
    return [at[0] + Math.cos(turn) * x + Math.sin(turn) * out, y, at[1] - Math.sin(turn) * x + Math.cos(turn) * out];
  }

  // A pillar as wide as a door, in the corner of a bay: a shaft of flutes, a square foot with an arch cut into
  // it, bands round it, all the way up into the dark.
  function pillar(at, turn, x) {
    const foot = onWall(at, turn, x, 0, 0.7);
    for (const [wide, low, high, deep, colour] of [[2.5, 0, 0.5, 2.3, VIOLET], [2.2, 0.5, 0.75, 2, 0x5b5074], [1.95, 0.75, 2.7, 1.75, VIOLET], [2.2, 2.7, 2.95, 2, 0x5b5074], [2.0, 2.95, 3.15, 1.8, VIOLET]]) {
      violet.box(wide, high - low, deep, { at: [foot[0], (low + high) / 2, foot[2]], turn: [0, turn, 0], colour, worn: 0.5, rough: 0.02 });
    }
    // The arch let into the front of the foot.
    const arch = [];
    for (let step = 0; step <= 10; step += 1) {
      const angle = (step / 10) * Math.PI;
      arch.push([-Math.cos(angle) * 0.62, 1.55 + Math.sin(angle) * 0.75]);
    }
    const front = onWall(at, turn, x, 0, 1.62);
    trim.add(bentBar(THREE, [[-0.62, 0.8], ...arch, [0.62, 0.8]], 0.07, 0.12), { at: front, turn: [0, turn, 0], colour: 0x8a7fa6, worn: 0.4 });
    trim.add(bentBar(THREE, [[-0.36, 0.8], [-0.36, 1.5], [0, 1.95], [0.36, 1.5], [0.36, 0.8]], 0.035, 0.1), { at: front, turn: [0, turn, 0], colour: 0x746a90, worn: 0.4 });
    // The shaft: three deep flutes and a raised rib between.
    const wideness = 0.8;
    const outline = [];
    for (let flute = 0; flute <= 24; flute += 1) {
      const share = flute / 24;
      const angle = share * Math.PI * 2;
      outline.push([Math.sin(angle) * wideness * (0.86 + 0.14 * Math.abs(Math.cos(angle * 4))), Math.cos(angle) * wideness * (0.86 + 0.14 * Math.abs(Math.cos(angle * 4)))]);
    }
    const rings = [3.1, 3.4, 9, WALL_HEIGHT].map((y, index) => {
      const scale = [1.12, 1, 0.94, 1][index];
      return outline.slice(0, 24).map(([right, forward]) => {
        return onWall(at, turn, x + right * scale, y, 0.75 + forward * scale);
      }).reverse();
    });
    violet.add(loft(THREE, rings, { isFlat: true }), { colour: VIOLET, worn: 0.5 });
    for (const y of [4.2, 11.8]) {
      const band = onWall(at, turn, x, y, 0.75);
      trim.add(turned(THREE, [[0.84, 0], [0.98, 0.1], [0.98, 0.32], [0.84, 0.42]], { sides: 20, tile: 1 }), { at: band, colour: 0x6f658c, worn: 0.4 });
    }
  }

  const lampPlaces = [];
  // One bay: plaster set back between thin upright ribs, a line of small studs, a skirting and a curved bench.
  function bay(at, turn, wide, hasDisc) {
    const steps = 4;
    for (let part = 0; part < steps; part += 1) {
      const x = ((part + 0.5) / steps - 0.5) * wide;
      let colour = SLATE;
      if (random() > 0.55) {
        colour = 0xbdb5a4;
      }
      plaster.box(wide / steps + 0.02, WALL_HEIGHT, 0.4, { at: onWall(at, turn, x, WALL_HEIGHT / 2, -0.3 - random() * 0.05), turn: [0, turn, 0], colour, worn: 0.45 });
    }
    for (const share of [-0.36, 0.36]) {
      violet.box(0.34, WALL_HEIGHT, 0.5, { at: onWall(at, turn, wide * share, WALL_HEIGHT / 2, 0), turn: [0, turn, 0], colour: 0x52506c, worn: 0.5 });
      violet.box(0.14, WALL_HEIGHT, 0.7, { at: onWall(at, turn, wide * share, WALL_HEIGHT / 2, 0), turn: [0, turn, 0], colour: 0x6b678a, worn: 0.5 });
    }
    trim.box(wide, 0.5, 0.3, { at: onWall(at, turn, 0, 0.25, 0.05), turn: [0, turn, 0], colour: 0x5d5a72, worn: 0.5, strip: "lips" });
    // The studs run at the height of a head, and the bench bows out below them.
    for (const y of [2.55, 2.95]) {
      trim.box(wide, 0.05, 0.12, { at: onWall(at, turn, 0, y, 0.02), turn: [0, turn, 0], colour: 0x8a7c68, worn: 0.3 });
    }
    const studs = Math.round(wide * 2.4);
    for (let stud = 0; stud < studs; stud += 1) {
      bronze.box(0.1, 0.1, 0.08, { at: onWall(at, turn, ((stud + 0.5) / studs - 0.5) * wide, 2.75, 0.02), turn: [0, turn, 0.785], colour: 0xb09a78, worn: 0.3 });
    }
    const bow = [[-0.42, 0.3], [-0.3, 0.9], [-0.12, 1.3], [0.12, 1.3], [0.3, 0.9], [0.42, 0.3]].map(([share, out]) => {
      return [wide * share, out];
    });
    for (const [y, reach, thick, colour] of [[0.62, 0, 0.09, BRONZE], [0.74, 0.12, 0.05, 0x9a7e5e], [1.5, -0.55, 0.05, 0xb0946e], [0.3, -0.2, 0.06, 0x8a745c]]) {
      bronze.add(limb(THREE, bow.map(([x, out]) => {
        return [...onWall(at, turn, x, y, Math.max(0.1, out + reach)), thick];
      }), 6, {}), { colour, worn: 0.4 });
    }
    for (let leg = 0; leg < 5; leg += 1) {
      const share = leg / 4 - 0.5;
      const out = 1.32 - share * share * 3.6;
      bronze.box(0.12, 0.66, 0.5, { at: onWall(at, turn, wide * share * 0.8, 0.33, out - 0.2), turn: [0, turn, 0], colour: 0x7d6a56, worn: 0.5 });
    }
    // Low panels of bronze lean against the wall behind the bench, with two shallow arcs that cross on them.
    const panel = onWall(at, turn, 0, 0.62, 0.5);
    bronze.box(wide * 0.96, 1.24, 0.12, { at: panel, turn: [-0.24, turn, 0, "YXZ"], colour: 0x4a4650, worn: 0.6 });
    for (const [start, end, rise, thick] of [[0.34, 0.34, 0.8, 0.13], [1.12, 1.12, -0.72, 0.07], [0.2, 0.96, 0.28, 0.06], [0.96, 0.2, 0.28, 0.06]]) {
      const arc = [];
      for (let part = 0; part <= 12; part += 1) {
        const share = part / 12;
        arc.push([(share - 0.5) * wide * 0.94, start + (end - start) * share + Math.sin(share * Math.PI) * rise - 0.62]);
      }
      inlay.add(bentBar(THREE, arc, thick, 0.2), { at: onWall(at, turn, 0, 0.62, 0.56), turn: [-0.24, turn, 0, "YXZ"], colour: BRONZE, worn: 0.4 });
    }
    // Small warm lamps at the ends of the bench.
    for (const share of [-0.4, 0.4]) {
      const lamp = onWall(at, turn, wide * share, 0.5, 1.25);
      bronze.ball(0.15, 7, { at: lamp, colour: 0x7d6a56, worn: 0.4 });
      lampPlaces.push([lamp[0], lamp[1] + 0.14, lamp[2]]);
    }
    if (hasDisc) {
      frame(at, turn);
    }
  }

  // The round frame of a picture, carved in rings: petals, a groove, a band of leaves, and studs.
  function frame(at, turn) {
    const place = onWall(at, turn, 0, DISC_HEIGHT, 0.1);
    const options = { at: place, turn: [Math.PI / 2, turn, 0, "YXZ"] };
    violet.add(turned(THREE, [[4.15, -0.3], [4.15, 0.12], [3.95, 0.24], [3.86, 0.1]], { sides, tile: 2 }), { ...options, colour: 0x6f6c8e, worn: 0.5 });
    trim.add(turned(THREE, [[3.86, 0.1], [3.12, 0.02]], { sides, strip: [0.007, 0.243], repeats: 3 }), { ...options, colour: 0x7d7896, worn: 0.5, keepsMap: true });
    trim.add(turned(THREE, [[3.12, 0.02], [3.1, 0.22], [2.98, 0.26], [2.86, 0.16], [2.72, 0.12]], { sides, strip: [0.757, 0.993], repeats: 8 }), { ...options, colour: 0x8a86a6, worn: 0.4, keepsMap: true });
    violet.add(turned(THREE, [[2.72, 0.12], [2.6, -0.12], [0.01, -0.12]], { sides, tile: 2 }), { ...options, colour: 0x1c1c28, worn: 0.5 });
    for (let stud = 0; stud < 24; stud += 1) {
      const angle = (stud / 24) * Math.PI * 2;
      const spot = onWall(at, turn, Math.sin(angle) * 4.02, DISC_HEIGHT + Math.cos(angle) * 4.02, 0.3);
      bronze.ball(0.09, 5, { at: spot, colour: 0x9a93b4, worn: 0.4 });
    }
    // A keystone over it and two brackets under it.
    for (const [x, y, wide, high] of [[0, 4.5, 1.1, 1.1], [-1.6, -4.3, 0.7, 0.9], [1.6, -4.3, 0.7, 0.9]]) {
      violet.box(wide, high, 0.5, { at: onWall(at, turn, x, DISC_HEIGHT + y, 0.15), turn: [0, turn, 0], colour: 0x605b7c, worn: 0.5, rough: 0.02 });
    }
  }

  const bayWide = 13.6;
  for (const { at, turn } of WALLS) {
    bay(at, turn, bayWide, true);
    pillar(at, turn, -bayWide / 2 - 0.2);
    pillar(at, turn, bayWide / 2 + 0.2);
  }
  // The cut corners at the back, and the near ends of the side walls, which run on behind you.
  const corner = WALL_AWAY - 3.6 + 0.4;
  for (const side of [-1, 1]) {
    bay([side * corner, -corner], side * -Math.PI / 4, 9.4, false);
    bay([side * WALL_AWAY, 12.5], side * -Math.PI / 2, 11, false);
    pillar([side * WALL_AWAY, 12.5], side * -Math.PI / 2, side * 5.6);
  }
  addStill(plaster, "plaster", false);
  addStill(violet, "plaster", true);
  addStill(trim, "trim", false);
  // The polished bronze keeps a little warm shine of its own, since nothing here throws a reflection.
  addStill(bronze, "bronze", false, { emissive: new THREE.Color(0x140f0a) });
  addStill(inlay, "bronze", false, { emissive: new THREE.Color(0x4e3c22) });

  // A roof with a round hole in it, which only the moon sees: it keeps the edges of the floor dark.
  const roof = new THREE.Mesh(kit.own(new THREE.RingGeometry(8.4, 40, 40, 1)), kit.own(new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide })));
  roof.rotation.x = -Math.PI / 2;
  roof.position.y = WALL_HEIGHT;
  roof.castShadow = true;
  group.add(roof);
  // Broken bits of roof round the hole, so that the pool of light has no clean edge.
  for (let piece = 0; piece < 11; piece += 1) {
    const angle = piece * 0.571 + random() * 0.3;
    const bite = new THREE.Mesh(kit.own(new THREE.CircleGeometry(1 + random() * 1.7, 11 + Math.floor(random() * 3))), roof.material);
    bite.rotation.set(-Math.PI / 2, 0, random() * 6);
    bite.position.set(Math.sin(angle) * 8.5, WALL_HEIGHT - 0.2, Math.cos(angle) * 8.5);
    bite.castShadow = true;
    group.add(bite);
  }

  /* The nine plates. */

  const rims = kit.makeBatch(1.2);
  const plates = makePlates(kit, group, rims, PLATE_PLACES, { size: 0.94, rim: 0x5c5a62, rimOut: 1.52, glow: 0xb4f4e2, paleness: 0.85, ringHigh: 1.7, pool: 1.25, poolSize: 9 });
  addStill(rims, "trim", false);

  /* The orrery. */

  const heart = [0, 11.9, 0.2];
  const orrery = kit.makeBatch(1.2);
  // Big rings of dark bronze, each made of a few lines side by side, and small planets on them.
  const darkRings = [[6.9, 1.32, 0.12, 3], [6.1, 1.86, 0.5, 2], [5.3, 1.1, -0.45, 3], [4.4, 2.1, 0.2, 2], [7.6, 1.55, -0.2, 2], [3.2, 0.7, 0.9, 2]];
  for (const [radius, tilt, roll, lines] of darkRings) {
    for (let line = 0; line < lines; line += 1) {
      orrery.hoop(radius - line * 0.17, 0.045 - line * 0.008, ringSides, { at: heart, turn: [tilt, roll, 0], colour: 0x54484a, worn: 0.4 });
    }
    const angle = random() * 6;
    const spot = new THREE.Vector3(Math.cos(angle) * radius, Math.sin(angle) * radius, 0).applyEuler(new THREE.Euler(tilt, roll, 0));
    orrery.ball(0.16 + random() * 0.2, 9, { at: [heart[0] + spot.x, heart[1] + spot.y, heart[2] + spot.z], colour: 0x2a2634, worn: 0.4 });
  }
  orrery.add(limb(THREE, [[heart[0], heart[1], heart[2], 0.1], [heart[0], WALL_HEIGHT + 3, heart[2], 0.1]], 6, {}), { colour: 0x4a4044 });
  orrery.ball(0.55, 12, { at: heart, colour: 0x3a3048, worn: 0.4 });
  // Three curved arms that hold the lamps under the rings.
  for (let arm = 0; arm < 3; arm += 1) {
    const angle = arm * 2.1 + 0.5;
    const reach = [Math.sin(angle), Math.cos(angle)];
    orrery.add(limb(THREE, [[heart[0], heart[1], heart[2], 0.07], [heart[0] + reach[0] * 2, heart[1] - 1.6, heart[2] + reach[1] * 2, 0.06], [heart[0] + reach[0] * 4.4, heart[1] - 2.1, heart[2] + reach[1] * 4.4, 0.05], [heart[0] + reach[0] * 5.6, heart[1] - 1.2, heart[2] + reach[1] * 5.6, 0.03]], 6, {}), { colour: 0x5b4c44, worn: 0.4 });
  }
  addStill(orrery, "bronze", true);

  // The thin rings that glow violet-white, with rows of small ticks standing on them. They turn slowly.
  const spinners = [];
  const violetGlow = kit.own(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  for (const [radius, tilt, roll, ticks, speed] of [[6.5, 1.25, 0.35, 90, 0.02], [4.9, 1.75, -0.4, 64, -0.035], [3.6, 0.9, 0.6, 48, 0.06], [2.3, 1.5, 0.2, 36, -0.1], [1.7, 0.5, 0.9, 30, 0.13]]) {
    const ring = kit.makeBatch(1);
    ring.hoop(radius, 0.028, ringSides, { colour: 0x9a78ff, worn: 0 });
    ring.hoop(radius - 0.2, 0.01, ringSides, { colour: 0x6a4ed0, worn: 0 });
    let count = ticks;
    if (isLow) {
      count = Math.round(ticks / 2);
    }
    for (let tick = 0; tick < count; tick += 1) {
      const angle = (tick / count) * Math.PI * 2;
      let long = 0.14;
      if (tick % 6 === 0) {
        long = 0.4;
      }
      ring.box(0.02, long, 0.02, { at: [Math.cos(angle) * (radius - long / 2), Math.sin(angle) * (radius - long / 2), 0], turn: [0, 0, angle - Math.PI / 2], colour: 0x9a78ff, worn: 0 });
    }
    const mesh = new THREE.Mesh(ring.join(), violetGlow);
    mesh.position.set(...heart);
    mesh.rotation.set(tilt, roll, 0);
    group.add(mesh);
    spinners.push({ mesh, speed });
  }

  // The warm lamps along the benches: a bright dot and the light it throws, in one drawing.
  const lampMesh = kit.own(new THREE.InstancedMesh(kit.own(new THREE.PlaneGeometry(1, 1)), kit.own(new THREE.MeshBasicMaterial({ map: kit.textures.dot, color: 0xffb168, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })), lampPlaces.length * 2));
  const lampMatrix = new THREE.Matrix4();
  const lampTurn = new THREE.Quaternion();
  lampPlaces.forEach(([x, y, z], index) => {
    lampTurn.setFromEuler(new THREE.Euler(-0.4, 0, 0));
    lampMatrix.compose(new THREE.Vector3(x, y, z), lampTurn, new THREE.Vector3(0.62, 0.62, 0.62));
    lampMesh.setMatrixAt(index * 2, lampMatrix);
    lampTurn.setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
    lampMatrix.compose(new THREE.Vector3(x, 0.04, z), lampTurn, new THREE.Vector3(3.4, 3.4, 3.4));
    lampMesh.setMatrixAt(index * 2 + 1, lampMatrix);
    lampMesh.setColorAt(index * 2, new THREE.Color(1.6, 1.5, 1.3));
    lampMesh.setColorAt(index * 2 + 1, new THREE.Color(0.32, 0.26, 0.2));
  });
  lampMesh.renderOrder = 5;
  lampMesh.frustumCulled = false;
  group.add(lampMesh);

  // Taken who have wandered in and stand about between the plates and the pillars. They only stand there: the one that
  // matters is the Phalanx. Each kind is one drawing.
  const strays = [];
  const strayPlaces = [["Psion", [[-5.6, -9.8], [7.9, -9.3], [-11.3, 0.4], [10.7, -1.6]]], ["Acolyte", [[-2.2, -11], [10.4, -5.6], [-11.4, -6.4], [2.9, -9.7]]]];
  for (const [name, places] of strayPlaces) {
    const stray = makeTaken(kit, name, makeTakenShape(kit, name));
    let count = places.length;
    if (isLow) {
      count = 2;
    }
    const crowd = kit.own(new THREE.InstancedMesh(stray.figure.mesh.geometry, stray.figure.mesh.material, count));
    for (let index = 0; index < count; index += 1) {
      const [x, z] = places[index];
      const size = stray.figure.mesh.scale.x * (0.95 + random() * 0.12);
      lampTurn.setFromEuler(new THREE.Euler(0, random() * Math.PI * 2, 0));
      lampMatrix.compose(new THREE.Vector3(x, 0, z), lampTurn, new THREE.Vector3(size, size, size));
      crowd.setMatrixAt(index, lampMatrix);
    }
    crowd.frustumCulled = false;
    group.add(crowd);
    strays.push(stray);
  }

  // Footprints and scuffs in the sand, laid over the floor.
  let printSize = 1024;
  if (isLow) {
    printSize = 512;
  }
  const prints = new THREE.Mesh(kit.own(new THREE.PlaneGeometry(27, 27)), kit.own(new THREE.MeshLambertMaterial({ map: kit.makeTexture(paintFootprints(printSize)), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })));
  prints.rotation.x = -Math.PI / 2;
  prints.position.y = 0.012;
  prints.receiveShadow = true;
  group.add(prints);

  // Shafts of moonlight that fall through the hole in the roof.
  const beam = new THREE.Mesh(kit.own(new THREE.CylinderGeometry(6.4, 8, WALL_HEIGHT, 40, 1, true)), kit.glowMaterial({ moment: clock }, "uniform float moment;", `
    float edge = pow(abs(dot(normalize(facing), normalize(towards))), 1.6);
    float streak = 0.55 + 0.45 * sin(place.x * 61.0) * sin(place.x * 23.0 + 1.0);
    result = vec4(vec3(0.62, 0.68, 0.66) * edge * streak * 0.085 * smoothstep(0.0, 0.5, place.y), 1.0);`, {}));
  beam.position.set(0, WALL_HEIGHT / 2, 0);
  beam.renderOrder = 6;
  group.add(beam);

  // Mist that hangs low over the sand: a few tall sheets, one behind the other, each drifting its own way.
  const mist = kit.glowMaterial({ moment: clock }, "uniform float moment;" + NOISE, `
    float cloud = cloudAt(vec2(spot.x * 0.16 + moment * 0.03 + spot.z, spot.y * 0.42 - moment * 0.012));
    float edges = smoothstep(0.0, 0.22, place.x) * smoothstep(1.0, 0.78, place.x) * smoothstep(0.0, 0.12, place.y) * pow(max(1.0 - place.y, 0.0), 1.7);
    result = vec4(vec3(0.3, 0.32, 0.38) * smoothstep(0.24, 0.8, cloud) * edges * 0.85, 1.0);`, {});
  for (const [z, high] of [[-12.4, 9], [-8.2, 6.5], [-2.6, 4], [2.3, 3]]) {
    const sheet = new THREE.Mesh(kit.own(new THREE.PlaneGeometry(29, high)), mist);
    sheet.position.set(0, high / 2, z);
    sheet.renderOrder = 6;
    group.add(sheet);
  }

  /* The three pictures. */

  let discSize = 768;
  if (isLow) {
    discSize = 384;
  }
  const discs = WALLS.map(({ at, turn }, index) => {
    const canvas = document.createElement("canvas");
    canvas.width = discSize;
    canvas.height = discSize;
    const texture = kit.makeTexture(canvas);
    const material = kit.own(new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, fog: false }));
    const mesh = new THREE.Mesh(kit.own(new THREE.CircleGeometry(DISC_RADIUS, 48)), material);
    mesh.position.set(...onWall(at, turn, 0, DISC_HEIGHT, 0.28));
    mesh.rotation.y = turn;
    mesh.renderOrder = 4;
    group.add(mesh);
    const halo = new THREE.Mesh(kit.own(new THREE.PlaneGeometry(13, 13)), kit.own(new THREE.MeshBasicMaterial({ map: kit.textures.dot, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, color: 0x000000 })));
    halo.position.set(...onWall(at, turn, 0, DISC_HEIGHT, 0.5));
    halo.rotation.y = turn;
    halo.renderOrder = 5;
    group.add(halo);
    return { canvas, texture, mesh, halo, key: "", light: 0, target: 0.12, index, flash: 0 };
  });
  const haloColour = new THREE.Color();

  // Paints a disc if what it shows has changed.
  function setDisc(index, picture, key) {
    const disc = discs[index];
    if (disc.key === key) {
      return;
    }
    if (picture !== null && disc.key !== "" && disc.key !== "rest") {
      disc.flash = 1;
    }
    disc.key = key;
    paintDisc(disc.canvas, picture);
    disc.texture.needsUpdate = true;
    disc.target = 0.12;
    if (picture !== null) {
      disc.target = 1;
    }
  }
  // Lights the picture in play. The two others rest.
  function setPictures(puzzle) {
    WALLS.forEach((wall, index) => {
      if (puzzle !== null && puzzle.picture === index) {
        setDisc(index, puzzle, `${puzzle.symbol}:${puzzle.missing.join()}:${puzzle.filled.join()}`);
      } else {
        setDisc(index, null, "rest");
      }
    });
  }
  setPictures(null);

  function animate(seconds, delta) {
    plates.animate(seconds, delta);
    strays.forEach((stray, index) => {
      stray.animate(seconds * 0.6, { walk: 0, offset: index * 5.3, slam: 0 });
    });
    for (const { mesh, speed } of spinners) {
      mesh.rotation.z = seconds * speed;
    }
    for (const disc of discs) {
      disc.light += (disc.target - disc.light) * (1 - Math.exp(-4 * delta));
      disc.flash = Math.max(0, disc.flash - delta * 1.6);
      const breath = 0.95 + 0.05 * Math.sin(seconds * 2.1 + disc.index);
      disc.halo.material.color.copy(haloColour.set(0x49d8cc)).multiplyScalar(disc.light * breath * (0.26 + disc.flash * 0.5));
      disc.mesh.material.color.setScalar(0.92 + disc.flash * 0.6);
    }
  }
  // How brightly each picture shines, for the lamps.
  function discLight(index) {
    return discs[index].light;
  }
  return { group, plates, setPictures, discLight, animate };
}

// What moves in Reestablish Power's town: the Minotaur and the Supplicants (after the overgrown Vex in
// picture 02; there's no closer picture of them), the pool of light (04), the arc in an open node (17),
// the glow round lit nodes (12) and dust in the wind.

import { add, createShaper } from "./reestablish-power-scene-shapes.js";
import { createRandom } from "./reestablish-power-scene-paint.js";
import { VEX } from "./reestablish-power-scene-parts.js";

const DARK = [0.07, 0.075, 0.075];
const BRASS = [0.26, 0.23, 0.17];

// Tufts of moss and hanging roots on a Vex that has stood about for ages.
function moss(shaper, random, at, size, count) {
  shaper.use("steel", [0.07, 0.13, 0.045]);
  for (let index = 0; index < count * Math.min(1, shaper.detail * 2); index += 1) {
    const place = add(at, [(random() - 0.5) * size * 1.8, random() * size * 0.4, (random() - 0.5) * size * 1.4]);
    const lump = size * (0.2 + random() * 0.22);
    shaper.ball(place, [lump, lump * 0.55, lump], { fineness: 5, lump: 0.5, seed: random() * 9 });
  }
  shaper.use("steel", [0.09, 0.15, 0.06]);
  for (let index = 0; index < count / 2; index += 1) {
    shaper.tuft(add(at, [(random() - 0.5) * size * 1.6, size * 0.1, (random() - 0.5) * size]), size * (0.8 + random() * 0.7), random() * 3);
  }
}
function roots(shaper, random, from, to, count, long) {
  shaper.use("steel", [0.12, 0.1, 0.06]);
  // Every other one is enough on small machines.
  let step = 1;
  if (shaper.detail < 0.4) {
    step = 3;
  }
  for (let index = 0; index < count; index += step) {
    const start = add(from, add(to, from, -1), (index + random() * 0.8) / count);
    const reach = long * (0.35 + random() * 0.65);
    shaper.tube([start, add(start, [(random() - 0.5) * 0.06, -reach * 0.5, 0]), add(start, [(random() - 0.5) * 0.14, -reach, (random() - 0.5) * 0.06])], (share) => { return 0.02 * (1.05 - share); }, { sides: 4 });
  }
}

// One arm or leg: joints as [place, thickness], with a plate over every bone.
function limb(shaper, joints, tint) {
  for (let index = 0; index < joints.length - 1; index += 1) {
    const [[from, thick], [to, thin]] = [joints[index], joints[index + 1]];
    const along = add(to, from, -1);
    shaper.use("steel", DARK);
    shaper.ball(from, [thick * 0.6, thick * 0.6, thick * 0.6], { fineness: 6, lump: 0.2, seed: index + thick * 9 });
    shaper.tube([from, add(from, along, 0.5), to], (share) => { return (thick * (1 - share) + thin * share) * 0.52; }, { sides: 8 });
    shaper.use("steel", tint, 0.02);
    // Broad and torn at the upper joint, narrow at the lower one, like a shin guard.
    shaper.tube([0.02, 0.1, 0.24, 0.5, 0.78, 0.9].map((share) => { return add(from, along, share); }), (share) => {
      return (thick * (1 - share) + thin * share) * (0.98 - 0.42 * share + 0.07 * Math.sin(share * 23));
    }, { sides: 7 });
  }
}

// Rounded boxes laid on each other: rows of [height, forward, half width, half depth].
function hull(rows, detail) {
  let sides = 20;
  if (detail < 0.4) {
    sides = 12;
  }
  return rows.map(([y, z, wide, deep]) => {
    return Array.from({ length: sides }, (unused, step) => {
      const angle = (step / sides) * Math.PI * 2;
      const [x, out] = [Math.sin(angle), Math.cos(angle)];
      return [Math.sign(x) * Math.abs(x) ** 0.62 * wide, y, z + Math.sign(out) * Math.abs(out) ** 0.62 * deep];
    });
  });
}

// The Conduit Minotaur, three metres high, facing +z, standing at 0 0 0.
function buildMinotaur(shaper) {
  const random = createRandom(3);
  const green = [VEX[0] * 0.62, VEX[1] * 0.6, VEX[2] * 0.6];
  // Legs, bent back like a bird's, one a step ahead.
  for (const [side, stride] of [[-1, 0.3], [1, -0.16]]) {
    const x = side * 0.42;
    limb(shaper, [[[x, 1.52, 0], 0.27], [[x * 1.18, 0.98, stride + 0.24], 0.2], [[x * 1.22, 0.34, stride - 0.1], 0.15], [[x * 1.22, 0.1, stride + 0.02], 0.12]], green);
    shaper.use("steel", BRASS, 0.05);
    for (const [toe, z] of [[-0.14, 0.24], [0.03, 0.32], [0.16, 0.2], [0, -0.2]]) {
      shaper.tube([[x * 1.22, 0.13, stride], [x * 1.22 + toe * 0.7, 0.13, stride + z * 0.6], [x * 1.22 + toe, 0.02, stride + z]], (share) => { return 0.085 * (1.1 - share * 0.8); }, { sides: 6 });
    }
    moss(shaper, random, [x * 1.3, 1.45, -0.02], 0.22, 4);
    roots(shaper, random, [x * 1.4, 1.3, -0.1], [x, 1.1, 0.25], 6, 0.45);
  }
  // Hips and the thin waist with its machinery.
  shaper.use("steel", green, 0.02);
  shaper.ball([0, 1.52, 0], [0.44, 0.24, 0.3], { fineness: 8, lump: 0.05 });
  shaper.use("steel", DARK);
  shaper.tube([[0, 1.55, 0], [0, 1.8, 0.02], [0, 2.02, 0.03]], (share) => { return 0.17 + 0.06 * Math.sin(share * 9); }, { sides: 10 });
  roots(shaper, random, [-0.4, 1.42, 0.2], [0.4, 1.42, 0.2], 14, 0.5);
  // The broad chest: sloping armour, wider than high, with a plate laid over it and dark grooves.
  shaper.use("steel", green, 0.02);
  shaper.grid(hull([[1.98, 0.02, 0.24, 0.2], [2.08, 0.05, 0.36, 0.3], [2.24, 0.06, 0.52, 0.38], [2.42, 0.03, 0.64, 0.42], [2.56, -0.02, 0.6, 0.4], [2.68, -0.06, 0.42, 0.32], [2.74, -0.08, 0.2, 0.18], [2.75, -0.08, 0.02, 0.02]], shaper.detail), { isRound: true });
  shaper.use("steel", green.map((value) => { return value * 0.72; }), 0.02);
  shaper.grid(hull([[2.3, 0.12, 0.3, 0.36], [2.36, 0.14, 0.42, 0.4], [2.5, 0.13, 0.46, 0.4], [2.62, 0.08, 0.34, 0.36], [2.7, 0.03, 0.2, 0.24]], shaper.detail), { isRound: true });
  shaper.use("steel", [0.05, 0.05, 0.05]);
  for (const x of [-0.3, -0.1, 0.1, 0.3]) {
    shaper.tube([[x * 0.8, 2.12, 0.38], [x, 2.24, 0.45], [x * 1.1, 2.34, 0.52 - Math.abs(x) * 0.25]], 0.022, { sides: 5 });
  }
  shaper.use("steel", BRASS.map((value) => { return value * 0.7; }), 0.02);
  for (const side of [-1, 1]) {
    shaper.tube([[side * 0.12, 2.02, 0.3], [side * 0.38, 2.14, 0.34], [side * 0.6, 2.36, 0.24], [side * 0.62, 2.52, 0.12]], 0.035, { sides: 6 });
  }
  shaper.use("steel", DARK);
  const hoop = [];
  for (let step = 0; step <= 12; step += 1) {
    const angle = (step / 12) * Math.PI;
    hoop.push([Math.cos(angle) * 0.24, 2.7 + Math.sin(angle) * 0.2, -0.18]);
  }
  shaper.tube(hoop, 0.022, { sides: 6 });
  // The head: a low wedge sunk between the shoulders, with one small red eye under its brow.
  shaper.use("steel", green, 0.02);
  shaper.grid(hull([[2.66, 0.3, 0.1, 0.2], [2.72, 0.33, 0.17, 0.26], [2.8, 0.28, 0.15, 0.24], [2.87, 0.18, 0.07, 0.16], [2.88, 0.16, 0.01, 0.02]], shaper.detail), { isRound: true });
  shaper.use("glow", [2.4, 0.22, 0.1]);
  shaper.ball([0, 2.71, 0.585], [0.022, 0.018, 0.02], { fineness: 5 });
  // Shoulders overgrown with moss, long arms that hang forward; the left one ends in its gun.
  for (const side of [-1, 1]) {
    shaper.use("steel", green, 0.02);
    shaper.within({ at: [side * 0.8, 2.26, 0], roll: side * -16 }, () => {
      shaper.grid(hull([[0, 0, 0.2, 0.2], [0.08, 0, 0.27, 0.27], [0.24, 0, 0.31, 0.3], [0.38, 0, 0.25, 0.25], [0.46, 0, 0.12, 0.14], [0.47, 0, 0.01, 0.01]], shaper.detail), { isRound: true });
    });
    moss(shaper, random, [side * 0.84, 2.6, -0.04], 0.34, 7);
    roots(shaper, random, [side * 0.62, 2.28, 0.2], [side * 1.05, 2.28, -0.1], 9, 0.5);
    if (side < 0) {
      limb(shaper, [[[-0.92, 2.4, 0.02], 0.22], [[-1.12, 1.92, 0.22], 0.2], [[-1.06, 1.38, 0.52], 0.12]], green);
      shaper.use("steel", BRASS);
      for (const [x, z] of [[-0.08, 0.06], [0.02, 0.12], [0.1, 0.03]]) {
        shaper.tube([[-1.06, 1.4, 0.5], [-1.06 + x, 1.22, 0.54 + z], [-1.06 + x * 1.3, 1.02, 0.52 + z]], (share) => { return 0.04 * (1.1 - share * 0.8); }, { sides: 5 });
      }
    } else {
      limb(shaper, [[[0.92, 2.4, 0.02], 0.22], [[1.1, 1.98, 0.2], 0.21], [[1, 1.86, 0.72], 0.17]], green);
      shaper.use("steel", DARK);
      shaper.tube([[1, 1.86, 0.6], [0.98, 1.85, 1], [0.97, 1.84, 1.26]], (share) => { return 0.15 - 0.05 * share; }, { sides: 9 });
      shaper.use("steel", BRASS);
      for (const [x, y] of [[-0.12, 0.08], [0.12, 0.08], [0, -0.14]]) {
        shaper.tube([[1 + x, 1.86 + y, 0.62], [0.98 + x * 0.9, 1.85 + y, 1.28]], 0.035, { sides: 6 });
      }
      shaper.use("glow", [1.6, 0.9, 3.2]);
      shaper.ball([0.97, 1.84, 1.25], [0.06, 0.06, 0.03], { fineness: 5 });
    }
  }
  // The glowing white middle that every Minotaur has.
  shaper.use("glow", [2.6, 2.8, 3.8]);
  shaper.ball([0, 1.89, 0.14], [0.1, 0.12, 0.09], { fineness: 7 });
  shaper.use("steel", DARK);
  for (const x of [-0.17, 0.17]) {
    shaper.tube([[x, 1.66, 0.14], [x * 1.1, 1.93, 0.24], [x, 2.14, 0.22]], 0.035, { sides: 6 });
  }
  moss(shaper, random, [0, 2.7, -0.1], 0.3, 4);
}

// A Supplicant: swept plates like petals round a dark middle, dull red inside, with one red eye.
function buildSupplicant(shaper) {
  const random = createRandom(13);
  shaper.use("steel", DARK);
  shaper.ball([0, 0, -0.05], [0.24, 0.22, 0.34], { fineness: 7, lump: 0.12 });
  // Every plate is a bent kite that opens to the front: its long tip points out and forwards,
  // so that from the front it's a star with uneven rays.
  for (const [angle, long, wide] of [[74, 1.1, 0.4], [197, 0.92, 0.36], [316, 1, 0.38], [262, 0.62, 0.16], [138, 0.55, 0.17], [22, 0.66, 0.15]]) {
    const turnBy = (angle * Math.PI) / 180;
    const out = [Math.cos(turnBy), Math.sin(turnBy), 0];
    const side = [-Math.sin(turnBy), Math.cos(turnBy), 0];
    const rows = [];
    for (let row = 0; row <= 8; row += 1) {
      const share = row / 8;
      const z = 0.5 * long - share * 0.95 * long - 0.16 * Math.sin(share * Math.PI);
      const lift = (0.92 - 0.82 * share ** 0.75) * long + 0.05;
      const half = wide * Math.min(0.02 + share * 1.35, 1, (1.12 - share) * 3) * 0.62;
      rows.push([-1, -0.5, 0, 0.5, 1].map((across) => {
        return add(add([0, 0, z], out, lift - Math.abs(across) * half * 0.55), side, across * half);
      }));
    }
    shaper.use("steel", [VEX[0] * 0.55, VEX[1] * 0.46, VEX[2] * 0.6], 0.01);
    shaper.grid(rows);
    shaper.grid(rows, { isTurned: true });
    // The red glow in the hollow of the plate.
    shaper.use("glow", [0.05, 0.004, 0.003]);
    const hollow = rows.slice(5, 9).map((row) => {
      return row.slice(1, 4).map((place) => { return add(place, [0, 0, 1], 0.025); });
    });
    shaper.grid(hollow);
    shaper.grid(hollow, { isTurned: true });
    if (long > 0.8) {
      // Moss, but in the same paint as the rest: five of them can come at once.
      shaper.use("steel", [0.06, 0.12, 0.04]);
      for (let index = 0; index < 4; index += 1) {
        const lump = 0.05 + random() * 0.05;
        shaper.ball(add(add([(random() - 0.5) * 0.12, (random() - 0.5) * 0.12, 0], out, 0.3 + random() * 0.3), [0, 0, 1], 0.05), [lump, lump * 0.6, lump], { fineness: 5, lump: 0.5, seed: random() * 9 });
      }
    }
  }
  // Its one eye, deep in the middle.
  shaper.use("glow", [1.8, 0.14, 0.07]);
  shaper.ball([0, 0.04, 0.27], [0.05, 0.05, 0.03], { fineness: 6 });
  roots(shaper, random, [-0.2, -0.25, -0.1], [0.2, -0.25, -0.1], 9, 0.5);
}

// The same shape out of fewer triangles: points that share a small cube of `cell` metres become one.
// With `isFlat` it's for a shadow, which needs no front or back.
function thinOut(THREE, geometry, cell, isFlat = false) {
  const names = ["position", "normal", "uv", "aTint"];
  const sources = names.map((name) => { return geometry.getAttribute(name); });
  const [positions, normals] = sources;
  const spots = new Map();
  const made = names.map(() => { return []; });
  const places = [];
  for (let point = 0; point < positions.count; point += 1) {
    const cube = [positions.getX(point), positions.getY(point), positions.getZ(point)].map((value) => { return Math.round(value / cell); });
    if (!isFlat) {
      // Two sides of a thin plate stay apart.
      cube.push(normals.getX(point) > 0, normals.getY(point) > 0, normals.getZ(point) > 0);
    }
    const key = cube.join(" ");
    if (!spots.has(key)) {
      spots.set(key, spots.size);
      sources.forEach((source, index) => {
        const first = point * source.itemSize;
        made[index].push(...source.array.subarray(first, first + source.itemSize));
      });
    }
    places.push(spots.get(key));
  }
  const kept = [];
  const seen = new Set();
  const { array } = geometry.index;
  for (let index = 0; index < array.length; index += 3) {
    const corners = [places[array[index]], places[array[index + 1]], places[array[index + 2]]];
    if (new Set(corners).size < 3) {
      continue;
    }
    const key = corners.slice().sort((one, two) => { return one - two; }).join(" ");
    if (!seen.has(key)) {
      seen.add(key);
      kept.push(...corners);
    }
  }
  const thin = new THREE.BufferGeometry();
  names.forEach((name, index) => {
    thin.setAttribute(name, new THREE.BufferAttribute(new Float32Array(made[index]), sources[index].itemSize));
  });
  thin.setIndex(new THREE.BufferAttribute(new Uint32Array(kept), 1));
  return thin;
}

// How coarse a figure is on a machine of this detail, in metres: [Minotaur, Supplicant, their shadows].
function coarseness(detail) {
  if (detail < 0.4) {
    return [0.13, 0.13, 0.3];
  }
  if (detail < 0.6) {
    return [0.075, 0.08, 0.2];
  }
  return [0.03, 0.05, 0.13];
}

// The parts of a figure as [paint, geometry], and the shape of its shadow.
export function buildFigure(THREE, name, detail) {
  const shaper = createShaper(THREE, detail);
  if (name === "minotaur") {
    buildMinotaur(shaper);
  } else {
    buildSupplicant(shaper);
  }
  const [big, small, shade] = coarseness(detail);
  let cell = small;
  if (name === "minotaur") {
    cell = big;
  }
  const whole = shaper.build();
  const parts = whole.map(([paint, geometry]) => {
    if (paint === "glow") {
      return [paint, geometry];
    }
    return [paint, thinOut(THREE, geometry, cell)];
  });
  const [, body] = whole.find(([paint]) => { return paint === "steel"; });
  return { parts, shade: thinOut(THREE, body, shade, true) };
}

/* Light that hangs in the air. */

const CARD_VERTEX = `
  uniform float uSize;
  varying vec2 vSpot;
  void main() {
    vSpot = position.xy * 2.0;
    vec4 middle = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    middle.xy += position.xy * uSize;
    middle.z += uSize * 0.12;
    gl_Position = projectionMatrix * middle;
  }
`;
const FLAT_VERTEX = `
  varying vec2 vSpot;
  void main() {
    vSpot = position.xy * 2.0;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// The ball of arcs in an open node, and the soft blue light round one that has power.
const BALL_FRAGMENT = `
  uniform sampler2D uNoise;
  uniform float uOpen;
  uniform float uPower;
  uniform float uClock;
  varying vec2 vSpot;
  void main() {
    float far = length(vSpot);
    if (far > 1.0) {
      discard;
    }
    float angle = atan(vSpot.y, vSpot.x);
    float halo = pow(max(0.0, 1.0 - far), 2.6);
    vec3 colour = vec3(0.1, 0.34, 0.95) * halo * (0.55 * uPower + 1.1 * uOpen);
    // Bright ribs in the middle and thin arcs that jump out of it.
    float inside = smoothstep(0.42, 0.2, far);
    float ribs = 0.45 + 0.55 * step(0.45, fract((vSpot.x + vSpot.y) * 9.0));
    float cloud = texture2D(uNoise, vSpot * 0.35 + uClock * 0.11).g;
    colour += vec3(0.55, 1.1, 1.6) * inside * uOpen * (ribs * 0.8 + cloud * 1.7);
    float bent = angle + (texture2D(uNoise, vec2(far * 0.4, uClock * 0.23)).g - 0.5) * 2.2;
    float arcs = pow(abs(sin(bent * 3.5 + uClock * 2.0)), 60.0) * smoothstep(1.0, 0.3, far) * smoothstep(0.1, 0.3, far);
    colour += vec3(1.1, 1.7, 2.4) * arcs * uOpen * 1.4;
    gl_FragColor = vec4(colour, 1.0);
  }
`;

// The pool (04): broad rings of blinding white light, broken up like a circuit board, round a violet heart.
const POOL_FRAGMENT = `
  uniform sampler2D uNoise;
  uniform float uClock;
  uniform float uShare;
  varying vec2 vSpot;
  float hash(float value) {
    return fract(sin(value * 91.7) * 47453.5);
  }
  void main() {
    float far = length(vSpot);
    if (far > 1.0) {
      discard;
    }
    float angle = atan(vSpot.y, vSpot.x) / 6.2831853 + 0.5;
    float light = 0.0;
    // Four broad bands, each cut into blocks of its own length and turning at its own pace.
    for (int index = 0; index < 4; index++) {
      float ring = float(index);
      float middle = 0.29 + ring * 0.155;
      float thick = 0.052 - ring * 0.006;
      float pieces = 7.0 + ring * 6.0;
      float turned = angle + uClock * 0.01 * (hash(ring) - 0.5) * 4.0;
      float piece = floor(turned * pieces);
      float isThere = step(0.17, hash(piece + ring * 17.0));
      float wide = thick * (0.7 + 0.45 * hash(piece * 3.1 + ring));
      light += isThere * smoothstep(wide, wide * 0.86, abs(far - middle)) * (0.75 + 0.5 * hash(piece + 9.0));
      // Small steps bitten out of its outer edge, as on a circuit board.
      float bit = floor(turned * pieces * 6.0);
      light += isThere * step(0.45, hash(bit + ring * 5.0)) * step(abs(far - middle - thick * 1.5), thick * 0.3);
    }
    // Two thin rings, the outer one with gaps.
    light += smoothstep(0.012, 0.005, abs(far - 0.215)) * 1.2 + smoothstep(0.01, 0.004, abs(far - 0.9)) * step(0.3, hash(floor(angle * 11.0))) * 0.9;
    vec3 colour = vec3(1.0, 1.05, 1.16) * light * 2.6;
    float cloud = texture2D(uNoise, vSpot * 0.9 + vec2(uClock * 0.03, -uClock * 0.02)).g;
    colour += vec3(0.9, 0.34, 2.6) * smoothstep(0.2, 0.04, far) * (0.3 + 2.4 * cloud * cloud);
    colour += vec3(0.62, 0.66, 0.86) * pow(1.0 - far, 1.4) * 0.16;
    float edge = smoothstep(1.0, 0.86, far);
    gl_FragColor = vec4(colour * edge * uShare, 1.0);
  }
`;

// The ground under it goes dark, so that the rings stand out in the sun too (04).
const POOL_SHADE_FRAGMENT = `
  uniform float uShare;
  varying vec2 vSpot;
  void main() {
    float far = length(vSpot);
    gl_FragColor = vec4(0.02, 0.022, 0.035, smoothstep(1.0, 0.8, far) * 0.86 * uShare);
  }
`;

// Thin white squares and corners that float up out of the pool.
const SPARK_VERTEX = `
  attribute vec4 aSpark;
  uniform float uClock;
  uniform float uShare;
  varying vec2 vSpot;
  varying float vKind;
  varying float vFade;
  void main() {
    float age = fract(aSpark.w + uClock * 0.16);
    vec3 at = vec3(cos(aSpark.x) * aSpark.y, age * 1.5 + 0.05, sin(aSpark.x) * aSpark.y);
    vec4 middle = modelViewMatrix * vec4(at, 1.0);
    middle.xy += position.xy * aSpark.z;
    vSpot = position.xy * 2.0;
    vKind = aSpark.w;
    vFade = sin(age * 3.14159) * uShare;
    gl_Position = projectionMatrix * middle;
  }
`;
const SPARK_FRAGMENT = `
  varying vec2 vSpot;
  varying float vKind;
  varying float vFade;
  void main() {
    vec2 far = abs(vSpot);
    float edge = step(0.82, max(far.x, far.y));
    if (vKind > 0.5) {
      edge *= step(0.0, vSpot.x + vSpot.y);
    }
    if (edge < 0.5) {
      discard;
    }
    gl_FragColor = vec4(vec3(1.0, 1.1, 1.3) * vFade * 1.3, 1.0);
  }
`;

// Dust that drifts past, close to the eye.
const DUST_VERTEX = `
  attribute vec4 aSpark;
  uniform float uClock;
  uniform vec3 uEye;
  varying vec2 vSpot;
  varying float vFade;
  void main() {
    vec3 drift = vec3(uClock * 0.9, sin(uClock * 0.5 + aSpark.w * 6.0) * 0.2, uClock * -0.35);
    vec3 at = mod(aSpark.xyz * 24.0 + drift - uEye + 12.0, 24.0) - 12.0;
    at.y *= 0.45;
    vec4 middle = viewMatrix * vec4(uEye + at, 1.0);
    middle.xy += position.xy * (0.012 + 0.03 * aSpark.w);
    vSpot = position.xy * 2.0;
    vFade = smoothstep(12.0, 6.0, length(at)) * smoothstep(0.8, 2.5, -middle.z);
    gl_Position = projectionMatrix * middle;
  }
`;
const DUST_FRAGMENT = `
  uniform vec3 uColour;
  varying vec2 vSpot;
  varying float vFade;
  void main() {
    float light = smoothstep(1.0, 0.1, length(vSpot)) * vFade;
    gl_FragColor = vec4(uColour * light, 1.0);
  }
`;

// Makes the lights in the air. Returns makers for them, and dispose().
export function createLights(THREE, { noise, clock }) {
  const made = [];
  const card = new THREE.PlaneGeometry(1, 1);
  made.push(card);
  function lightMaterial(vertexShader, fragmentShader, uniforms) {
    const material = new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: { uNoise: { value: noise }, uClock: clock, ...uniforms }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    made.push(material);
    return material;
  }
  // Many cards in one go, each with four numbers of its own.
  function cards(count, fill) {
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setIndex(card.index);
    geometry.setAttribute("position", card.getAttribute("position"));
    const sparks = new Float32Array(count * 4);
    for (let index = 0; index < count; index += 1) {
      sparks.set(fill(index), index * 4);
    }
    geometry.setAttribute("aSpark", new THREE.InstancedBufferAttribute(sparks, 4));
    geometry.instanceCount = count;
    made.push(geometry);
    return geometry;
  }

  return {
    // The light of one node.
    ball(at, size) {
      const uniforms = { uSize: { value: size * 3.4 }, uOpen: { value: 0 }, uPower: { value: 0 } };
      const mesh = new THREE.Mesh(card, lightMaterial(CARD_VERTEX, BALL_FRAGMENT, uniforms));
      mesh.position.set(...at);
      // Only tells how big it is, for leaving it out when it's out of sight.
      mesh.scale.setScalar(size * 3.6);
      mesh.renderOrder = 3;
      mesh.visible = false;
      return {
        mesh,
        setOpen(open, power) {
          uniforms.uOpen.value = open;
          uniforms.uPower.value = power;
          mesh.visible = open + power > 0.01;
        },
      };
    },
    pool() {
      const random = createRandom(37);
      const uniforms = { uShare: { value: 1 } };
      const group = new THREE.Group();
      const flat = new THREE.Mesh(card, lightMaterial(FLAT_VERTEX, POOL_FRAGMENT, uniforms));
      flat.rotation.x = -Math.PI / 2;
      flat.scale.set(7.6, 7.6, 1);
      const shadeMaterial = new THREE.ShaderMaterial({ vertexShader: FLAT_VERTEX, fragmentShader: POOL_SHADE_FRAGMENT, uniforms, transparent: true, depthWrite: false });
      made.push(shadeMaterial);
      const shade = new THREE.Mesh(card, shadeMaterial);
      shade.rotation.x = -Math.PI / 2;
      shade.position.y = -0.02;
      shade.scale.set(7.4, 7.4, 1);
      group.add(shade);
      const sparks = new THREE.Mesh(cards(46, () => { return [random() * 6.283, 1 + random() * 2.7, 0.1 + random() * 0.28, random()]; }), lightMaterial(SPARK_VERTEX, SPARK_FRAGMENT, uniforms));
      sparks.frustumCulled = false;
      shade.renderOrder = 3;
      for (const mesh of [flat, sparks]) {
        mesh.renderOrder = 4;
        group.add(mesh);
      }
      return { group, setShare(share) { uniforms.uShare.value = share; } };
    },
    dust(count) {
      const random = createRandom(43);
      const uniforms = { uEye: { value: new THREE.Vector3() }, uColour: { value: new THREE.Color(0.5, 0.33, 0.18) } };
      const mesh = new THREE.Mesh(cards(count, () => { return [random(), random(), random(), random()]; }), lightMaterial(DUST_VERTEX, DUST_FRAGMENT, uniforms));
      mesh.frustumCulled = false;
      mesh.renderOrder = 5;
      return { mesh, uniforms };
    },
    dispose() {
      for (const thing of made) {
        thing.dispose();
      }
    },
  };
}

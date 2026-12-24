// Who is about in Iatros's cave: Iatros himself, the Minotaurs, the swarm of Imps on top of a climb,
// and the Chronons that lie about. Minotaurs and Imps stay dark, small and a little way off.

import { createBuilder } from "./iatros-scene-build.js";
import { lineGeometry, ribbonGeometry, RING_LOOKS } from "./iatros-scene-light.js";

// Where Minotaurs stand in each area, all within sight of the player, and where Chronons lie.
const MINOTAUR_SPOTS = [
  [[16.6, 7.1, 10.4], [20.6, 7.1, 7.4], [13.2, 7.2, 14.4], [22.4, 7.1, 13]],
  [[3.4, 2.3, -27.4], [14.6, 2.3, -25.4], [8.4, 2.3, -24.6], [19.4, 2.3, -27]],
  [[-26.4, -4.9, 2.6], [-24.6, -4.9, -4.6], [-32, -4.9, -7.6], [-22, -4.9, 0.6]],
];
const DROP_SPOTS = [[14.4, 7.4, 18.4], [8.4, 2.6, -28.6], [-33.6, -4.6, 0.8]];
// Where Iatros stands when he's open, and where he paces while the count runs.
const BOSS_SPOTS = [[19.4, 7.15, 12.4], [5.6, 2.25, -27.6], [-27, -4.85, -1.2]];
const PACE_FROM = [3.4, 2.2, -47];
const PACE_TO = [19.6, 2.2, -49];
const PACE_SECONDS = 19;
// He faces you, but not quite straight on: this far to the side, as an angle.
const BOSS_ASLANT = 0.12;
const BOSS_WALK_MILLISECONDS = 1500;
const WAVE_MILLISECONDS = 900;
const SLAM_WARNING_MILLISECONDS = 1500;
const MOST_IMPS = 14;
const MOST_MINOTAURS = 8;
const WHITE = [1, 1, 1, 0];
const SCUFFED = [0.86, 0.88, 0.93, 0];

function mixed(from, to, share) {
  return from + (to - from) * share;
}
function smooth(share) {
  const held = Math.min(1, Math.max(0, share));
  return held * held * (3 - 2 * held);
}

// A bent shell: `outline` gives its half width for v from 0 (its foot) to 1 (its tip), and it
// curves round its long middle by `bend` metres.
function addShell(builder, { from, to, outline, bend, side = [1, 0, 0], tint = WHITE, thick = 0.07, bow = 0, surface = "armour", steps = 13 }) {
  const way = to.map((value, axis) => { return value - from[axis]; });
  const length = Math.hypot(...way);
  const along = way.map((value) => { return value / length; });
  const out = [side[1] * along[2] - side[2] * along[1], side[2] * along[0] - side[0] * along[2], side[0] * along[1] - side[1] * along[0]];
  for (const layer of [0, 1]) {
    builder.sheet(surface, Math.round(steps * 0.8), steps, (u, v) => {
      const across = u * 2 - 1;
      const wide = outline(v) * (1 - layer * 0.03);
      // The rims are rolled in, so that the plate looks thick.
      const roll = Math.abs(across) ** 6 * 0.5;
      const depth = -bend * across * across - layer * thick * (1 - Math.abs(across) ** 4) - roll * thick + Math.sin(v * Math.PI) * bow;
      return [0, 1, 2].map((axis) => { return from[axis] + way[axis] * v + side[axis] * across * wide + out[axis] * depth; });
    }, { tintAt: () => { return tint; } });
  }
}

// Half the width of a plate at `share` of its length, from corners listed as [share, half].
function widthAt(corners, share) {
  for (let index = 1; index < corners.length; index += 1) {
    const [start, from] = corners[index - 1];
    const [end, to] = corners[index];
    if (share <= end) {
      return mixed(from, to, (share - start) / (end - start));
    }
  }
  return corners[corners.length - 1][1];
}

// A thick armour plate with hard edges. It runs from one point to another and looks towards
// `facing`; `corners` is its outline, `bend` curves it round its long middle and `bow` lengthwise.
function addPlate(builder, { from, to, facing, corners, bend = 0.1, bow = 0, thick = 0.09, tint = WHITE, surface = "armour", steps = 7 }) {
  const way = to.map((value, axis) => { return value - from[axis]; });
  const length = Math.hypot(...way);
  const along = way.map((value) => { return value / length; });
  let side = [along[1] * facing[2] - along[2] * facing[1], along[2] * facing[0] - along[0] * facing[2], along[0] * facing[1] - along[1] * facing[0]];
  const size = Math.hypot(...side);
  side = side.map((value) => { return value / size; });
  const out = [side[1] * along[2] - side[2] * along[1], side[2] * along[0] - side[0] * along[2], side[0] * along[1] - side[1] * along[0]];
  function place(across, share, deep, inset) {
    const wide = Math.max(0.004, widthAt(corners, share) - inset);
    const height = Math.sin(share * Math.PI) * bow - bend * across * across - deep;
    return [0, 1, 2].map((axis) => { return from[axis] + way[axis] * share + side[axis] * across * wide + out[axis] * height; });
  }
  const bevel = Math.min(0.035, thick * 0.4);
  const inner = bevel / length;
  // The face, a little darker at one end, where the plate above it shades it.
  const dim = tint.map((value, index) => { return value * (1 - 0.3 * Number(index < 3)); });
  builder.sheet(surface, 6, steps, (u, v) => { return place(u * 2 - 1, inner + v * (1 - inner * 2), 0, bevel); }, {
    tintAt: (u, v) => { return tint.map((value, index) => { return mixed(dim[index], value, smooth(v * 2.4)); }); },
  });
  // Its rim: a bevel and a wall, round the outline.
  const stations = [];
  corners.forEach(([share], index) => {
    if (index > 0 && share - corners[index - 1][0] > 0.4) {
      stations.push((share + corners[index - 1][0]) / 2);
    }
    stations.push(share);
  });
  const rim = [...stations.map((share) => { return [1, share]; }), ...[...stations].reverse().map((share) => { return [-1, share]; })];
  rim.forEach(([across, share], index) => {
    const [nextAcross, nextShare] = rim[(index + 1) % rim.length];
    const held = Math.min(1 - inner, Math.max(inner, share));
    const nextHeld = Math.min(1 - inner, Math.max(inner, nextShare));
    const rows = [[place(across, held, 0, bevel), place(nextAcross, nextHeld, 0, bevel)], [place(across, share, bevel, 0), place(nextAcross, nextShare, bevel, 0)], [place(across, share, thick, 0), place(nextAcross, nextShare, thick, 0)]];
    const long = Math.hypot(...rows[1][0].map((value, axis) => { return value - rows[1][1][axis]; }));
    builder.quad(surface, [rows[0][0], rows[0][1], rows[1][1], rows[1][0]], [long, bevel], { tint, hasEdge: false });
    builder.quad(surface, [rows[1][0], rows[1][1], rows[2][1], rows[2][0]], [long, thick], { tint: dim, hasEdge: false });
  });
  // The dark back of it.
  builder.sheet("bronze", 4, Math.max(2, Math.round(steps / 2)), (u, v) => { return place(u * 2 - 1, v, thick, 0.01); });
}

/* Iatros: a white Wyvern that leans far forward on two backward-bending legs. A tall pointed
   shield runs back over his low head with horns beside it. On each side hangs a cannon, and about a
   metre behind it a big half-round shield with long blades. Between the white plates shows bronze.
   He looks along +z, with his feet at 0. */

const HIP_HEIGHT = 3.2;
const CANNONS = [-1, 1].map((side) => { return [side * 1.36, 3.86, 1.2]; });

function buildHead(builder) {
  // The neck and the low face, with the jaw under it.
  builder.limb("bronze", [[0, 4, 0.5], [0, 4.1, 1.1], [0, 3.98, 1.6]], (v) => { return 0.4 - v * 0.16; }, { sides: 14, steps: 7, lump: 0.06, lumpSize: 0.2 });
  addPlate(builder, { from: [0, 3.36, 1.36], to: [0, 3.8, 1.74], facing: [0, 0.2, 1], corners: [[0, 0.05], [0.6, 0.15], [1, 0.2]], bend: 0.1 });
  // The tall shield: narrow at the face, broad above, and then a long thin point.
  const hat = [[0, 0.17], [0.16, 0.34], [0.36, 0.55], [0.47, 0.62], [0.52, 0.46], [0.57, 0.3], [0.64, 0.18], [0.78, 0.11], [1, 0.05]];
  addPlate(builder, { from: [0, 4.02, 1.78], to: [0, 7.35, 0.5], facing: [0, 0.4, 1], corners: hat, bend: 0.22, bow: 0.16, thick: 0.12, steps: 16 });
  // The seam down its middle.
  addPlate(builder, { from: [0, 4.2, 1.75], to: [0, 6.9, 0.66], facing: [0, 0.4, 1], corners: [[0, 0.014], [1, 0.012]], bend: 0, bow: 0.2, thick: 0.05, surface: "bronze", steps: 10 });
  for (const side of [-1, 1]) {
    // Two prongs stand in front of the face.
    addPlate(builder, { from: [side * 0.2, 3.72, 1.86], to: [side * 0.4, 4.42, 2.02], facing: [side * 0.5, 0, 1], corners: [[0, 0.06], [0.3, 0.09], [1, 0.03]], bend: 0.03, thick: 0.08 });
    // The collar beside the shield, dark boxes on top of it, and two horns one behind the other.
    addPlate(builder, { from: [side * 0.32, 3.98, 1.62], to: [side * 1.02, 5.36, 0.72], facing: [side * 0.25, 0.3, 1], corners: [[0, 0.12], [0.35, 0.3], [0.85, 0.36], [1, 0.28]], bend: 0.05, tint: SCUFFED });
    addPlate(builder, { from: [side * 0.56, 4.9, 0.72], to: [side * 0.8, 5.52, 0.36], facing: [0, 0.4, 1], corners: [[0, 0.16], [0.8, 0.22], [1, 0.17]], bend: 0.03, thick: 0.3, surface: "bronze", tint: [1.8, 1.4, 1, 0] });
    addPlate(builder, { from: [side * 0.42, 3.86, 1.62], to: [side * 1.42, 5.62, 0.42], facing: [side * 0.5, 0.3, 1], corners: [[0, 0.07], [0.14, 0.17], [0.72, 0.16], [1, 0.035]], bend: 0.03, thick: 0.15 });
    addPlate(builder, { from: [side * 0.54, 3.96, 1.44], to: [side * 1.3, 5.2, 0.56], facing: [side * 0.5, 0.3, 1], corners: [[0, 0.12], [0.8, 0.17], [1, 0.1]], bend: 0, thick: 0.1, surface: "bronze" });
    addPlate(builder, { from: [side * 0.98, 4.6, 0.5], to: [side * 1.86, 5.72, -0.3], facing: [side * 0.4, 0.4, 1], corners: [[0, 0.1], [0.6, 0.1], [1, 0.02]], bend: 0.02, thick: 0.1, tint: SCUFFED });
  }
}

function buildTrunk(builder, random) {
  // Bronze all through: the bent spine, the hips and the ribs.
  builder.limb("bronze", [[0, 3, -0.5], [0, 3.36, -0.2], [0, 3.8, 0.22], [0, 4.05, 0.72]], (v) => { return 0.34 + v * 0.2; }, { sides: 16, steps: 14, squash: 0.8, lump: 0.12, lumpSize: 0.3 });
  builder.limb("bronze", [[-0.6, 3.16, -0.25], [0.6, 3.16, -0.25]], () => { return 0.26; }, { sides: 12, steps: 6, lump: 0.05, lumpSize: 0.2 });
  // The chest, sunk between the shoulders: a small plate in the middle and two beside it.
  addPlate(builder, { from: [0, 2.92, 0.62], to: [0, 3.5, 1.08], facing: [0, -0.2, 1], corners: [[0, 0.14], [0.5, 0.3], [1, 0.2]], bend: 0.09 });
  addPlate(builder, { from: [0, 2.5, 0.16], to: [0, 2.88, 0.46], facing: [0, -0.2, 1], corners: [[0, 0.05], [1, 0.15]], bend: 0.05, tint: SCUFFED });
  // The shell over his back.
  addPlate(builder, { from: [0, 3.24, -0.92], to: [0, 5, -0.2], facing: [0, 0.4, -1], corners: [[0, 0.16], [0.4, 0.42], [0.85, 0.4], [1, 0.24]], bend: 0.24, bow: 0.12, tint: SCUFFED });
  for (const side of [-1, 1]) {
    addPlate(builder, { from: [side * 0.2, 3.24, 1.02], to: [side * 0.56, 3.94, 1.22], facing: [side * 0.5, -0.1, 1], corners: [[0, 0.07], [0.6, 0.2], [1, 0.17]], bend: 0.06 });
    addPlate(builder, { from: [side * 0.52, 3.02, 0.42], to: [side * 0.82, 3.86, 0.86], facing: [side * 0.7, 0, 1], corners: [[0, 0.14], [0.5, 0.34], [1, 0.27]], bend: 0.08, tint: SCUFFED });
    addPlate(builder, { from: [side * 0.7, 3.2, -0.62], to: [side * 0.62, 4.5, -0.2], facing: [side, 0.1, -0.6], corners: [[0, 0.16], [0.5, 0.34], [1, 0.22]], bend: 0.12 });
  }
  for (let index = 0; index < 8; index += 1) {
    const side = Math.sign(random() - 0.5);
    builder.limb("bronze", [[side * random() * 0.3, 2.9 + random() * 0.4, 0.3], [side * (0.3 + random() * 0.3), 3.3 + random() * 0.4, 0.6], [side * random() * 0.5, 3.9 + random() * 0.2, 0.9]], () => { return 0.045; }, { sides: 5, steps: 7 });
  }
}

function buildArm(THREE, builder, side) {
  // The shoulder with its rings, and the bent arm that carries the cannon forward.
  const [cannonX, cannonY, cannonZ] = CANNONS[Number(side > 0)];
  builder.limb("bronze", [[side * 0.4, 4, 0.3], [side * 0.86, 4.1, 0.3], [side * 1.24, 4.06, 0.36]], () => { return 0.24; }, { sides: 12, steps: 8, lump: 0.05, lumpSize: 0.2 });
  builder.limb("bronze", [[side * 1.2, 4.1, 0.24], [side * 1.4, 3.94, 0.6], [cannonX, cannonY, cannonZ - 0.2]], (v) => { return 0.2 + v * 0.06; }, { sides: 12, steps: 8, lump: 0.05, lumpSize: 0.2 });
  for (const lift of [0, 0.2]) {
    const ring = new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(side * (0.78 + lift), 4.08, 0.3);
    builder.lathe("bronze", [[0.2, -0.06], [0.33, -0.05], [0.33, 0.05], [0.2, 0.06]], { sides: 22, place: ring, tint: [1.6, 1.3, 1, 0] });
  }
  // The cannon: a short drum with a round face, and a small drum over and under it.
  const cannon = new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(cannonX, cannonY, cannonZ);
  builder.lathe("bronze", [[0.12, -0.5], [0.3, -0.42], [0.37, -0.2], [0.37, 0.12], [0.33, 0.2], [0.27, 0.2], [0.25, 0.13], [0, 0.12]], { sides: 26, place: cannon });
  for (const lift of [-0.42, 0.42]) {
    const drum = new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(cannonX, cannonY + lift, cannonZ - 0.1);
    builder.lathe("bronze", [[0, -0.2], [0.13, -0.2], [0.13, 0.14], [0.09, 0.17], [0.07, 0.1], [0, 0.1]], { sides: 16, place: drum, tint: [1.2, 1.05, 0.9, 0] });
  }
  addPlate(builder, { from: [cannonX + side * 0.02, cannonY + 0.2, cannonZ - 0.75], to: [cannonX + side * 0.04, cannonY + 0.34, cannonZ - 0.06], facing: [side * 0.5, 1, 0], corners: [[0, 0.1], [0.6, 0.2], [1, 0.14]], bend: 0.06 });

  // The half-round shield, a metre behind the cannon and turned a little outwards: a small inner
  // one, a broad band in three pieces, and an outer rim that shows behind it.
  const turn = new THREE.Euler(Math.PI / 2 - 0.12, 0, 0);
  const shield = new THREE.Matrix4().makeRotationY(side * 0.34).multiply(new THREE.Matrix4().makeRotationFromEuler(turn));
  shield.setPosition(side * 1.62, 4.12, 0.02);
  const middle = (side * Math.PI) / 2;
  function sector(surface, outline, start, end, tint) {
    const first = Math.min(middle + side * start, middle + side * end);
    builder.lathe(surface, outline, { sides: 64, place: shield, arc: Math.abs(end - start), start: first, tint });
  }
  sector("armour", [[0.16, 0.2], [0.5, 0.16], [0.52, 0.1], [0.16, 0.12]], -1.5, 1.5, SCUFFED);
  sector("bronze", [[0.52, 0.06], [0.52, 0.14], [0.64, 0.14], [0.64, 0.04]], -1.3, 1.3, [1.5, 1.2, 0.9, 0]);
  for (const [start, end] of [[-1.42, -0.56], [-0.5, 0.5], [0.56, 1.42]]) {
    sector("armour", [[0.66, 0.02], [0.66, 0.14], [0.9, 0.13], [1.2, 0.02], [1.22, -0.03], [1.18, -0.05], [0.66, 0.02]], start, end, WHITE);
  }
  sector("armour", [[0.9, -0.1], [1.34, -0.12], [1.38, -0.17], [1.32, -0.2], [0.9, -0.16]], -1.3, 1.16, [0.72, 0.74, 0.8, 0]);
  // The bronze bar that runs out over it.
  const bar = new THREE.Vector3(Math.sin(middle) * 0.82, 0.17, 0).applyMatrix4(shield);
  builder.block("bronze", { at: bar.toArray(), size: [0.56, 0.13, 0.08], turn: side * 0.34, tint: [1.7, 1.35, 1, 0] });

  // Its two long blades, up and down, on bronze joints.
  for (const [from, to, half] of [[[1.92, 4.56, 0.2], [3.2, 6.02, -0.34], 0.17], [[1.98, 3.66, 0.24], [3.16, 2.44, -0.1], 0.16]]) {
    const start = [side * from[0], from[1], from[2]];
    const end = [side * to[0], to[1], to[2]];
    addPlate(builder, { from: start, to: end, facing: [side * 0.3, 0, 1], corners: [[0, half * 0.7], [0.08, half], [0.36, half], [0.4, half * 0.72], [0.9, half * 0.5], [1, half * 0.2]], bend: 0.03, thick: 0.15 });
    builder.limb("bronze", [[side * 1.7, mixed(4.12, from[1], 0.5), 0.05], start], () => { return 0.09; }, { sides: 8, steps: 4 });
  }
}

function buildBody(THREE, builder, random) {
  buildTrunk(builder, random);
  buildHead(builder);
  for (const side of [-1, 1]) {
    buildArm(THREE, builder, side);
  }
}

// Where the joints of each leg are, from its hip: the left one is planted in front, the right one
// pushes from behind, as in a deep lunge.
const LEGS = [
  { side: -1, knee: [-0.26, -0.92, 1.02], heel: [-0.34, -1.92, 0.12], foot: [-0.42, -2.92, 0.84] },
  { side: 1, knee: [0.4, -1.1, 0.42], heel: [0.56, -1.86, -0.86], foot: [0.66, -2.92, -0.72] },
];

// One leg. Its hip is at 0, so that it can be lifted from there.
function buildLeg(THREE, builder, { side, knee, heel, foot }) {
  function between(from, to, share, shift = [0, 0, 0]) {
    return [0, 1, 2].map((axis) => { return mixed(from[axis], to[axis], share) + shift[axis]; });
  }
  const hip = [0, 0, 0];
  builder.limb("bronze", [hip, between(hip, knee, 0.5), knee], (v) => { return 0.27 - v * 0.09; }, { sides: 12, steps: 8, lump: 0.06, lumpSize: 0.2 });
  builder.limb("bronze", [knee, heel], (v) => { return 0.17 - v * 0.05; }, { sides: 10, steps: 6, lump: 0.04, lumpSize: 0.15 });
  builder.limb("bronze", [between(knee, heel, 0.1, [0, 0, -0.16]), between(knee, heel, 0.9, [0, 0, -0.1])], () => { return 0.06; }, { sides: 6, steps: 3 });
  builder.limb("bronze", [heel, foot], () => { return 0.13; }, { sides: 10, steps: 6 });
  // Round joints at the knee and the heel.
  for (const [spot, wide] of [[knee, 0.26], [heel, 0.18]]) {
    const drum = new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(...spot);
    builder.lathe("bronze", [[0, -0.24], [wide * 0.7, -0.24], [wide, -0.18], [wide, 0.18], [wide * 0.7, 0.24], [0, 0.24]], { sides: 18, place: drum, tint: [1.5, 1.25, 1, 0] });
  }
  // The thigh's big plate in front, one on its outer side, and a dark window in the front one.
  const front = [side * 0.24, 0.35, 1];
  addPlate(builder, { from: between(hip, knee, -0.34, [0, 0.1, 0.34]), to: between(hip, knee, 0.98, [0, 0.02, 0.24]), facing: front, corners: [[0, 0.3], [0.2, 0.54], [0.6, 0.56], [0.88, 0.42], [1, 0.24]], bend: 0.26, bow: 0.12, thick: 0.12, steps: 9 });
  addPlate(builder, { from: between(hip, knee, 0.06, [side * 0.06, 0.08, 0.53]), to: between(hip, knee, 0.56, [side * 0.08, 0, 0.5]), facing: front, corners: [[0, 0.06], [0.25, 0.17], [0.7, 0.17], [1, 0.08]], bend: 0.05, thick: 0.05, surface: "bronze", tint: [1.9, 1.4, 1, 0], steps: 3 });
  addPlate(builder, { from: between(hip, knee, -0.1, [side * 0.34, 0.1, 0]), to: between(hip, knee, 1, [side * 0.24, 0, -0.02]), facing: [side, 0, -0.1], corners: [[0, 0.28], [0.3, 0.52], [0.8, 0.42], [1, 0.18]], bend: 0.14, tint: SCUFFED });
  // The shin has a guard over the knee and one down its back; between them the bronze shows.
  addPlate(builder, { from: between(knee, heel, -0.16, [0, 0.06, 0.2]), to: between(knee, heel, 0.84, [0, 0, 0.18]), facing: [side * 0.1, -0.3, 1], corners: [[0, 0.3], [0.25, 0.46], [0.7, 0.4], [1, 0.2]], bend: 0.22, bow: 0.07 });
  addPlate(builder, { from: between(knee, heel, 0.3, [side * 0.12, 0, -0.18]), to: between(knee, heel, 1.06, [side * 0.08, 0, -0.16]), facing: [side * 0.6, 0.3, -1], corners: [[0, 0.1], [0.4, 0.2], [1, 0.12]], bend: 0.08, tint: SCUFFED });
  // The foot's long guard, that flares out at the bottom.
  addPlate(builder, { from: between(heel, foot, 0.06, [0, 0.04, 0.27]), to: between(heel, foot, 0.92, [0, 0, 0.3]), facing: [side * 0.1, 0.2, 1], corners: [[0, 0.18], [0.25, 0.25], [0.55, 0.23], [0.62, 0.34], [1, 0.38]], bend: 0.16 });
  addPlate(builder, { from: between(heel, foot, 0.22, [0, 0, -0.14]), to: between(heel, foot, 0.8, [0, 0, -0.16]), facing: [0, 0, -1], corners: [[0, 0.15], [1, 0.27]], bend: 0.08, tint: SCUFFED });
  // Two long toes in front and a spur behind.
  for (const [across, along] of [[-0.3, 0.86], [0.26, 0.9], [0.02, -0.46]]) {
    builder.limb("bronze", [[foot[0], foot[1] + 0.06, foot[2]], [foot[0] + across * 0.7, foot[1] + 0.1, foot[2] + along * 0.55], [foot[0] + across, foot[1] - 0.2, foot[2] + along]], (v) => { return 0.16 - v * 0.11; }, { sides: 8, steps: 7, lump: 0.03, lumpSize: 0.12 });
  }
}

// The way of every ribbon from his back: long smooth bands with two or three soft bends, that never
// fork. They come out in loose bunches and are all of a different length. [angle, reach] by side.
const RIBBON_WAYS = [
  [[82, 3.9], [69, 5], [60, 4.3], [45, 5.7], [37, 5.1], [17, 5.5], [3, 5.6], [-7, 4.9], [-24, 5.4], [-33, 4.6], [-54, 4], [-63, 3.3]],
  [[86, 4.3], [74, 4.9], [66, 5.2], [51, 4.7], [40, 5.8], [21, 4.4], [6, 5.2], [-12, 5.6], [-21, 4.2], [-41, 4.8], [-58, 3.4], [-68, 4.1]],
];
function ribbonsOf(random) {
  const ribbons = [];
  RIBBON_WAYS.forEach((ways, index) => {
    const side = index * 2 - 1;
    for (const [degrees, reach] of ways) {
      const angle = (degrees * Math.PI) / 180;
      const root = [side * (0.55 + random() * 0.4), 4 + Math.sin(angle) * 0.3, -0.55 - random() * 0.2];
      // Bends to one side, back to the other, and a last one near the end.
      const first = (0.13 + random() * 0.16) * Math.sign(random() - 0.4);
      const last = -first * (0.4 + random() * 0.9);
      const points = [[0, 0], [0.2, 0], [0.37, first * 0.25], [0.46, first], [0.66, first * 0.55], [0.74, last * 0.3], [1, last]].map(([share, bend]) => {
        const way = angle + bend;
        const far = share * reach * 1.12;
        return [root[0] + side * Math.cos(way) * far, root[1] + Math.sin(way) * far, root[2] - 0.5 * Math.sin(share * 2.4) - share * share * 0.9];
      });
      ribbons.push({ points, wide: 0.2 + random() * 0.07, seed: 0.02 + random() });
    }
    // The glow at the roots, and only there.
    for (const degrees of [66, 32, 0, -34, -62]) {
      const angle = (degrees * Math.PI) / 180;
      const points = [0, 0.5, 1].map((share) => { return [side * (0.5 + Math.cos(angle) * share * 1.9), 4 + Math.sin(angle) * share * 1.9, -0.75 - share * 0.4]; });
      ribbons.push({ points, wide: 1.5, seed: -0.02 - random() });
    }
  });
  return ribbons;
}

// Thin star-map lines with small crosses that hang in the air round him.
function starLines(random) {
  const lines = [];
  for (let index = 0; index < 60; index += 1) {
    const angle = random() * Math.PI * 2;
    const far = 2.8 + random() * 3.2;
    const spot = [Math.cos(angle) * far, 4 + Math.sin(angle) * far * 0.62, -1.4 - random() * 1.4];
    const reach = 0.03 + random() * 0.05;
    lines.push([[spot[0] - reach, spot[1], spot[2]], [spot[0] + reach, spot[1], spot[2]], 0.016], [[spot[0], spot[1] - reach, spot[2]], [spot[0], spot[1] + reach, spot[2]], 0.016]);
    if (random() < 0.55) {
      const turn = angle + 0.2 + random() * 0.35;
      lines.push([spot, [Math.cos(turn) * far, 4 + Math.sin(turn) * far * 0.62, spot[2]], 0.012]);
    }
  }
  return lines;
}

/* The small ones. */

// A Vex Minotaur: a heavy machine of dark brass that leans forward under a broad collar of plates,
// with one red eye, thin arms and a heavy gun.
function buildMinotaur(builder) {
  // A narrow waist and a broad chest like a wedge.
  builder.limb("soot", [[0, 1.12, -0.14], [0, 1.42, -0.12], [0, 1.72, -0.02], [0, 1.98, 0.08]], (v) => { return 0.2 + v * v * 0.34; }, { sides: 16, steps: 10, squash: 0.68, lump: 0.05, lumpSize: 0.2 });
  builder.limb("soot", [[-0.24, 1.14, -0.1], [0.24, 1.14, -0.1]], () => { return 0.17; }, { sides: 8, steps: 3 });
  // The head: a small dome far forward, with a flat crest behind it that fans out.
  builder.limb("soot", [[0, 2.04, 0.2], [0, 2.1, 0.4], [0, 2.04, 0.56]], (v) => { return 0.18 - v * 0.04; }, { sides: 10, steps: 5 });
  addShell(builder, { from: [0, 2, 0.14], to: [0.02, 2.36, -0.2], outline: (v) => { return 0.17 + v * 0.17 - v ** 6 * 0.16; }, bend: 0.1, thick: 0.05, surface: "soot", steps: 9 });
  for (const side of [-1, 1]) {
    // A plate over the shoulder that points up and out.
    addShell(builder, { from: [side * 0.24, 1.98, 0.02], to: [side * 0.88, 2.02, -0.1], outline: (v) => { return 0.38 - v * 0.2; }, bend: 0.24, bow: 0.16, side: [0, 0, 1], thick: 0.04, surface: "soot", steps: 6 });
    builder.limb("soot", [[side * 0.32, 1.9, 0], [side * 0.66, 1.92, 0]], () => { return 0.2; }, { sides: 8, steps: 3 });
    // Thin arms, bent at the elbow, held forward.
    builder.limb("soot", [[side * 0.6, 1.92, 0], [side * 0.7, 1.66, -0.1], [side * 0.68, 1.46, -0.04]], (v) => { return 0.14 - v * 0.04; }, { sides: 8, steps: 6 });
    builder.limb("soot", [[side * 0.68, 1.47, -0.05], [side * 0.54, 1.38, 0.34]], (v) => { return 0.1 + v * 0.05; }, { sides: 8, steps: 4 });
    // Legs that bend backwards, on two toes.
    builder.limb("soot", [[side * 0.2, 1.16, -0.1], [side * 0.3, 0.92, 0.12], [side * 0.32, 0.74, 0.2]], (v) => { return 0.2 - v * 0.07; }, { sides: 9, steps: 5 });
    builder.limb("soot", [[side * 0.32, 0.76, 0.2], [side * 0.34, 0.4, -0.18]], (v) => { return 0.13 - v * 0.04; }, { sides: 8, steps: 4 });
    builder.limb("soot", [[side * 0.34, 0.42, -0.18], [side * 0.35, 0.05, 0]], (v) => { return 0.08 + v * 0.04; }, { sides: 6, steps: 3 });
    for (const across of [-0.09, 0.09]) {
      builder.limb("soot", [[side * 0.35, 0.07, 0], [side * 0.35 + across, 0.04, 0.28]], (v) => { return 0.08 - v * 0.04; }, { sides: 6, steps: 3 });
    }
  }
  // The gun, held across the front.
  builder.limb("soot", [[0.6, 1.34, 0.2], [0.5, 1.36, 0.62], [0.42, 1.36, 1.08]], (v) => { return 0.17 - v * 0.07; }, { sides: 9, steps: 6 });
  builder.limb("soot", [[0.56, 1.5, 0.3], [0.48, 1.5, 0.74]], () => { return 0.05; }, { sides: 6, steps: 3 });
}

// An Imp: a round shell like a limpet's, on thin legs.
function buildImp(builder) {
  builder.sheet("armour", 16, 9, (u, v) => {
    const angle = u * Math.PI * 2;
    const slant = v * 1.75;
    const wide = Math.sin(slant) * 0.3 * (1 + Math.cos(angle * 7) * 0.05 * v);
    return [Math.cos(angle) * wide, Math.cos(slant) * 0.2, Math.sin(angle) * wide];
  }, { isClosed: true, tintAt: () => { return [0.42, 0.45, 0.54, 0]; } });
  builder.limb("bronze", [[0, -0.02, 0], [0, -0.16, 0.02]], () => { return 0.13; }, { sides: 9, steps: 3 });
  for (let leg = 0; leg < 6; leg += 1) {
    const angle = (leg / 6) * Math.PI * 2 + 0.3;
    const out = [Math.cos(angle), Math.sin(angle)];
    builder.limb("bronze", [[out[0] * 0.1, -0.08, out[1] * 0.1], [out[0] * 0.28, -0.14, out[1] * 0.28], [out[0] * 0.24, -0.42, out[1] * 0.24]], (v) => { return 0.022 - v * 0.012; }, { sides: 4, steps: 5 });
  }
}

// Makes them all. `detail` is how finely they are built. The room calls update() for every picture.
export function createFigures(THREE, { scene, shade, lights, random, detail }) {
  const builder = createBuilder(THREE, random, Math.max(0.36, detail));

  function addPieces(parent, make) {
    make();
    for (const { surface, geometry } of builder.finish()) {
      const mesh = new THREE.Mesh(geometry, shade.get(surface));
      mesh.frustumCulled = false;
      parent.add(mesh);
    }
  }
  function addLight(parent, geometry, colour) {
    const mesh = new THREE.Mesh(geometry, lights.plain(colour));
    mesh.frustumCulled = false;
    mesh.renderOrder = 5;
    parent.add(mesh);
    return mesh;
  }

  /* Iatros. */

  const boss = new THREE.Group();
  const trunk = new THREE.Group();
  boss.add(trunk);
  scene.add(boss);
  addPieces(trunk, () => { buildBody(THREE, builder, random); });
  const legs = LEGS.map((shape) => {
    const leg = new THREE.Group();
    leg.position.set(shape.side * 0.5, HIP_HEIGHT, -0.2);
    addPieces(leg, () => { buildLeg(THREE, builder, shape); });
    boss.add(leg);
    return leg;
  });
  // The turquoise lamps of his face.
  addLight(trunk, lineGeometry(THREE, [[-0.16, 4, 1.86], [0.16, 4, 1.86], [-0.06, 4, 1.9], [0.06, 4, 1.9], [-0.13, 3.89, 1.88], [0.13, 3.89, 1.88], [-0.045, 3.87, 1.9], [0.045, 3.87, 1.9]].map(([x, y, z]) => {
    return [[x - 0.035, y, z], [x + 0.035, y, z], 0.07];
  })), [0.3, 2, 2]);
  // Void light in the round faces of his cannons.
  const voidLight = addLight(trunk, lineGeometry(THREE, CANNONS.flatMap(([x, y, z]) => {
    return [0, 1, 2, 3, 4, 5].map((index) => {
      // Short strokes that point outwards, like the marks of a clock.
      const angle = (index / 6) * Math.PI * 2;
      const out = [Math.cos(angle), Math.sin(angle)];
      return [[x + out[0] * 0.08, y + out[1] * 0.08, z + 0.17], [x + out[0] * 0.19, y + out[1] * 0.19, z + 0.17], 0.06];
    });
  })), [1.2, 0.3, 2.4]);
  const flare = { value: 1 };
  const ribbons = new THREE.Mesh(ribbonGeometry(THREE, ribbonsOf(random), Math.round(14 + detail * 26)), lights.ribbons(flare));
  ribbons.frustumCulled = false;
  ribbons.renderOrder = 4;
  // They grow out of his back, so that is where they get bigger from.
  ribbons.geometry.translate(0, -4, 0.6);
  ribbons.position.set(0, 4, -0.6);
  trunk.add(ribbons);
  const starLight = addLight(trunk, lineGeometry(THREE, starLines(random)), [0.8, 0.95, 1.2]);
  // Light that runs into the foot he lifts.
  const footLight = addLight(boss, new THREE.CircleGeometry(1.7, 40), [0.1, 0.7, 0.8]);
  footLight.rotation.x = -Math.PI / 2;

  // The dark patch he stands on.
  const groundShadow = lights.groundShadow(0.92);
  const bossShadow = new THREE.Mesh(new THREE.CircleGeometry(2.5, 40), groundShadow);
  bossShadow.rotation.x = -Math.PI / 2;
  bossShadow.renderOrder = 3;
  scene.add(bossShadow);

  /* The small ones. */

  const matrix = new THREE.Matrix4();
  const turning = new THREE.Quaternion();
  const upright = new THREE.Vector3(0, 1, 0);
  const place = new THREE.Vector3();
  const size = new THREE.Vector3();
  function addCrowd(most, make, eyeSpots, eyeColour) {
    make();
    const parts = builder.finish().map(({ surface, geometry }) => {
      return new THREE.InstancedMesh(geometry, shade.get(surface), most);
    });
    const eyes = new THREE.InstancedMesh(lineGeometry(THREE, eyeSpots), lights.plain(eyeColour), most);
    eyes.renderOrder = 5;
    parts.push(eyes);
    for (const part of parts) {
      part.frustumCulled = false;
      part.count = 0;
      scene.add(part);
    }
    return {
      put(index, at, turn, scale) {
        turning.setFromAxisAngle(upright, turn);
        matrix.compose(place.set(...at), turning, size.setScalar(scale));
        for (const part of parts) {
          part.setMatrixAt(index, matrix);
        }
      },
      show(count) {
        for (const part of parts) {
          part.count = count;
          part.instanceMatrix.needsUpdate = true;
        }
      },
      dispose() {
        for (const part of parts) {
          part.dispose();
        }
      },
    };
  }
  const minotaurs = addCrowd(MOST_MINOTAURS, () => { buildMinotaur(builder); }, [[[-0.04, 2.06, 0.7], [0.04, 2.06, 0.7], 0.08], [[-0.05, 1.62, 0.2], [0.05, 1.62, 0.2], 0.05]], [2.2, 0.3, 0.9]);
  const imps = addCrowd(MOST_IMPS, () => { buildImp(builder); }, [[[-0.03, -0.06, 0.15], [0.03, -0.06, 0.15], 0.07]], [0.3, 1.9, 1.9]);
  const impWays = Array.from({ length: MOST_IMPS }, () => {
    return { angle: random() * 6.28, far: 0.7 + random() * 1.7, high: random() * 1.9 - 0.3, speed: 0.4 + random() * 0.5, seed: random() * 9 };
  });
  // Chronons: small glowing capsules in the ring's colour.
  const chrononMaterial = lights.plain([1, 1, 1]);
  const chrononGeometry = new THREE.SphereGeometry(0.11, 12, 8);
  chrononGeometry.scale(0.8, 1.35, 0.8);
  const chronons = new THREE.InstancedMesh(chrononGeometry, chrononMaterial, 18);
  chronons.frustumCulled = false;
  chronons.renderOrder = 5;
  scene.add(chronons);

  /* What they do. */

  const state = {
    at: [...PACE_FROM],
    turn: 0,
    from: null,
    walkedAt: -Infinity,
    area: null,
    waveAt: -Infinity,
    slamAt: null,
    down: 0,
    flare: 0,
    // Which spot each Minotaur has, and in which area it stood then.
    minotaurSpots: new Map(),
    minotaurAreas: new Map(),
    swarm: [0, -90, 0],
  };

  function minotaurPlace(minotaur) {
    const spots = MINOTAUR_SPOTS[minotaur.area];
    let spot = state.minotaurSpots.get(minotaur.index);
    if (spot === undefined) {
      spot = minotaur.index % spots.length;
    }
    return spots[spot];
  }

  // Gives every Minotaur a spot of its own that it keeps while it stands.
  function seatMinotaurs(list) {
    const known = new Map();
    for (const minotaur of list) {
      const key = minotaur.index;
      const old = state.minotaurSpots.get(key);
      if (old !== undefined && state.minotaurAreas.get(key) === minotaur.area) {
        known.set(key, old);
      }
    }
    const areas = new Map();
    for (const { index, area } of list) {
      areas.set(index, area);
    }
    for (const { index, area } of list) {
      if (!known.has(index)) {
        const taken = list.filter((other) => { return other.area === area && known.has(other.index); }).map((other) => { return known.get(other.index); });
        const free = [0, 1, 2, 3].filter((spot) => { return !taken.includes(spot); });
        free.push(index % 4);
        known.set(index, free[0]);
      }
    }
    state.minotaurSpots = known;
    state.minotaurAreas = areas;
  }

  function moveBoss(view, { time, seconds, delta, isReduced, setLamp }) {
    let stride = 0;
    let crouch = 0;
    let facing = null;
    const isOpen = view.boss !== null && view.phase === "damage";
    if (isOpen) {
      const target = BOSS_SPOTS[view.boss.area];
      if (state.area !== view.boss.area) {
        state.from = [...state.at];
        state.walkedAt = performance.now();
        state.area = view.boss.area;
      }
      let share = 1;
      if (!isReduced) {
        share = smooth((performance.now() - state.walkedAt) / BOSS_WALK_MILLISECONDS);
      }
      const hop = Math.sin(share * Math.PI) * 5;
      state.at = target.map((value, axis) => { return mixed(state.from[axis], value, share) + hop * Number(axis === 1); });
      if (share < 1) {
        stride = seconds * 9;
      }
      facing = view.area;
      crouch = Math.sin(seconds * 1.7) * 0.04;
    } else if (view.phase !== "done") {
      // Far off in the middle he paces to and fro.
      state.area = null;
      const way = (seconds / PACE_SECONDS) % 2;
      let share = way;
      let ahead = Math.PI / 2;
      if (way > 1) {
        share = 2 - way;
        ahead = -Math.PI / 2;
      }
      state.at = PACE_FROM.map((value, axis) => { return mixed(value, PACE_TO[axis], smooth(share)); });
      state.turn = ahead;
      stride = seconds * 2.6;
    }
    if (facing !== null) {
      const eyes = [[13.2, 21.4], [14.4, -30.4], [-36, 1.2]][facing];
      state.turn = Math.atan2(eyes[0] - state.at[0], eyes[1] - state.at[2]) + BOSS_ASLANT;
    }
    // He drops when he is down.
    let wantedDown = 0;
    if (view.isBossDown) {
      wantedDown = 1;
    }
    state.down += (wantedDown - state.down) * (1 - Math.exp(-delta * 3));
    boss.visible = view.phase !== "done" || view.isBossDown;
    boss.position.set(...state.at);
    let turnShare = 1 - Math.exp(-delta * 6);
    if (isReduced) {
      turnShare = 1;
    }
    let gap = state.turn - boss.rotation.y;
    gap -= Math.round(gap / (Math.PI * 2)) * Math.PI * 2;
    boss.rotation.y += gap * turnShare;
    // It stays on the ground, and gets smaller and thinner while he leaps.
    bossShadow.visible = boss.visible;
    let ground = state.at[1];
    if (isOpen) {
      ground = BOSS_SPOTS[view.boss.area][1];
    }
    const lift = Math.max(0, state.at[1] - ground);
    bossShadow.position.set(state.at[0], ground + 0.34, state.at[2]);
    bossShadow.scale.setScalar(1 / (1 + lift * 0.16));
    groundShadow.uniforms.uStrength.value = 0.92 / (1 + lift * 0.7);
    trunk.position.y = crouch - state.down * 2.3 + Math.abs(Math.sin(stride)) * 0.06 * Number(stride !== 0);
    trunk.rotation.set(state.down * 0.9, 0, state.down * 0.5);
    legs.forEach((leg, index) => {
      leg.rotation.x = Math.sin(stride + index * Math.PI) * 0.34 * Number(stride !== 0) - state.down * 1.1;
      leg.position.y = HIP_HEIGHT - state.down * 2.2;
    });

    // The slam: one foot goes high, light runs into it, and down it comes.
    footLight.visible = false;
    if (isOpen && view.boss.slam !== null) {
      state.slamAt = view.boss.slam.at;
      const share = Math.min(1, Math.max(0, 1 - (view.boss.slam.at - time) / SLAM_WARNING_MILLISECONDS));
      legs[1].rotation.x = -0.95 * smooth(share * 2.4);
      legs[1].position.y = HIP_HEIGHT + 0.55 * smooth(share * 2.4);
      footLight.visible = true;
      footLight.position.set(0.9, 0.2, 0.9);
      footLight.scale.setScalar(0.35 + share * 1.2);
      footLight.material.uniforms.uColour.value.set(0.1, 0.62, 0.72).multiplyScalar(share);
    } else if (state.slamAt !== null) {
      state.slamAt = null;
      state.waveAt = performance.now();
    }

    // Open, his ribbons flare up.
    let wantedFlare = 0.5;
    if (isOpen) {
      wantedFlare = 1.15;
    }
    state.flare += (wantedFlare * (1 - state.down) - state.flare) * (1 - Math.exp(-delta * 3));
    const flicker = state.flare * (1 + Math.sin(seconds * 7) * 0.05);
    flare.value = flicker;
    ribbons.scale.setScalar(0.62 + Math.min(1.1, state.flare) * 0.36);
    starLight.material.uniforms.uColour.value.set(0.8, 0.95, 1.2).multiplyScalar(flicker * 0.8);
    starLight.rotation.z = Math.sin(seconds * 0.13) * 0.12;
    voidLight.visible = state.down < 0.5;
    setLamp(6, [state.at[0] - Math.sin(boss.rotation.y) * 1.6, state.at[1] + 4.6, state.at[2] - Math.cos(boss.rotation.y) * 1.6], [0.5 * flicker, 0.62 * flicker, 0.36 * flicker], 6);
  }

  function showMinotaurs(view, seconds) {
    // One that was shot has no area until the next one comes.
    const standing = view.minotaurs.filter(({ area }) => { return area !== null; });
    seatMinotaurs(standing);
    let count = 0;
    for (const minotaur of standing.slice(0, MOST_MINOTAURS)) {
      const spot = minotaurPlace(minotaur);
      const eyes = [[10, 27.5], [12, -37.4], [-42.5, 1.6]][minotaur.area];
      const sway = Math.sin(seconds * 0.8 + minotaur.index * 2) * 0.16;
      // No two of them stand quite alike.
      const odd = Math.sin(minotaur.index * 12.9 + minotaur.area * 4);
      minotaurs.put(count, [spot[0] + sway, spot[1] + 0.02 + Math.abs(Math.sin(seconds * 1.3 + minotaur.index)) * 0.03, spot[2]], Math.atan2(eyes[0] - spot[0], eyes[1] - spot[2]) + sway + odd * 0.6, 1 + odd * 0.07);
      count += 1;
    }
    minotaurs.show(count);
  }

  function showSwarm(view, seconds, top, setLamp) {
    let count = 0;
    if (view.imps !== null && top !== undefined) {
      count = Math.max(4, Math.round((view.imps.hits / view.imps.mostHits) * MOST_IMPS));
      state.swarm = [top[0], top[1] + 2, top[2]];
      for (let index = 0; index < count; index += 1) {
        const { angle, far, high, speed, seed } = impWays[index];
        const turn = angle + Math.sin(seconds * speed + seed) * 0.7;
        const at = [state.swarm[0] + Math.cos(turn) * far, state.swarm[1] + high + Math.sin(seconds * 1.7 + seed) * 0.16, state.swarm[2] + Math.sin(turn) * far];
        imps.put(index, at, -turn + Math.PI / 2, 0.78);
      }
      setLamp(7, state.swarm, [0.5, 0.9, 1], 5);
    } else if (top !== undefined && view.phase === "climb") {
      setLamp(7, [top[0], top[1] + 1.4, top[2]], [1.2, 1.4, 1.6], 5);
    } else {
      setLamp(7, [0, -900, 0], [0, 0, 0], 1);
    }
    imps.show(count);
  }

  function showChronons(view, seconds) {
    let count = 0;
    view.drops.forEach((drops, area) => {
      const [x, y, z] = DROP_SPOTS[area];
      for (let index = 0; index < Math.min(6, drops); index += 1) {
        const angle = index * 2.4;
        const far = 0.34 * Math.sqrt(index);
        matrix.makeTranslation(x + Math.cos(angle) * far * 1.6, y + Math.sin(seconds * 2 + index) * 0.06, z + Math.sin(angle) * far * 1.6);
        chronons.setMatrixAt(count, matrix);
        count += 1;
      }
    });
    chronons.count = count;
    chronons.instanceMatrix.needsUpdate = true;
    let colour = "red";
    if (view.colour !== null) {
      ({ colour } = view);
    }
    chrononMaterial.uniforms.uColour.value.set(...RING_LOOKS[colour].strip).multiplyScalar(0.6);
  }

  return {
    update(view, options) {
      moveBoss(view, options);
      showMinotaurs(view, options.seconds);
      showSwarm(view, options.seconds, options.top, options.setLamp);
      showChronons(view, options.seconds);
    },
    noteEvent(event) {
      if (event.kind === "slam") {
        state.waveAt = performance.now();
      }
    },
    bossPlace() {
      return state.at;
    },
    // The area he was last open in, or null.
    bossArea() {
      return state.area;
    },
    minotaurPlace,
    dropPlace(area) {
      return DROP_SPOTS[area];
    },
    swarmPlace() {
      return state.swarm;
    },
    // The ring on the ground after a slam: where it is and how far it has got.
    waveNow() {
      return { place: state.at, share: Math.min(1, (performance.now() - state.waveAt) / WAVE_MILLISECONDS) };
    },
    dispose() {
      minotaurs.dispose();
      imps.dispose();
      chronons.dispose();
    },
  };
}

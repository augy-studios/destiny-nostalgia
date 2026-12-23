// Shuro Chi: the Guardians and the Knight (see shuro-chi-scene.js, and shuro-chi-scene-taken.js for everybody
// else):
//   makeKnight      a Hive Knight with a cleaver, painted Taken by the scene
//   makeGuardian    a player: a Hunter, a Warlock or a Titan
//
// Each returns { figure, animate(seconds, options) }. A figure is one drawing whose joints are turned
// here (see makeFigure in shuro-chi-scene-kit.js). Figures look along their own +z, so their left is +x.

import { makeRandom } from "./shuro-chi-scene-paint.js";
import { armour, cloth, limb, loft, mantle, oval } from "./shuro-chi-scene-shapes.js";

// The number of every joint, by name.
export function numberJoints(joints) {
  const numbers = {};
  joints.forEach((joint, index) => {
    numbers[joint.name] = index;
  });
  return numbers;
}

// How many sides or steps something round gets on this device, never fewer than `least`.
export function finely(kit, count, least) {
  if (kit.quality === "high") {
    return count;
  }
  if (kit.quality === "medium") {
    return Math.max(least, Math.round(count * 0.8));
  }
  return Math.max(least, Math.round(count * 0.42));
}

// An outline as it is for the left side (1) or turned over for the right (-1).
export function forSide(outline, side) {
  if (side > 0) {
    return outline;
  }
  return outline.map(([x, y]) => {
    return [-x, y];
  }).reverse();
}

// The rings of a skin for one side: the right side's are turned over, and run the other way round so that they
// still face outwards.
function ringsForSide(rings, side) {
  if (side > 0) {
    return rings;
  }
  return rings.map((ring) => {
    return ring.map(([x, y, z]) => {
      return [-x, y, z];
    }).reverse();
  });
}

// A pointed horn from one place to another by way of a third.
export function horn(kit, from, by, to, radius) {
  return limb(kit.THREE, [[...from, radius], [...by, radius * 0.66], [...to, radius * 0.08]], 5, { isFlat: true, tones: [0.8, 0.8, 1, 1.5, 1.6] });
}

/* ------------------------------------------------------------------ */
/* The Knight                                                           */
/* ------------------------------------------------------------------ */

// The joints of a Knight 2 m tall. He stands wide and heavy.
const KNIGHT_JOINTS = [
  { name: "hips", parent: null, at: [0, 0.98, 0] },
  { name: "chest", parent: "hips", at: [0, 0.16, 0] },
  { name: "head", parent: "chest", at: [0, 0.52, 0.12] },
  { name: "leftArm", parent: "chest", at: [0.42, 0.4, 0] },
  { name: "leftHand", parent: "leftArm", at: [0.02, -0.36, 0] },
  { name: "rightArm", parent: "chest", at: [-0.42, 0.4, 0] },
  { name: "rightHand", parent: "rightArm", at: [-0.02, -0.36, 0] },
  { name: "leftLeg", parent: "hips", at: [0.18, 0, 0] },
  { name: "leftShin", parent: "leftLeg", at: [0, -0.46, 0] },
  { name: "rightLeg", parent: "hips", at: [-0.18, 0, 0] },
  { name: "rightShin", parent: "rightLeg", at: [0, -0.46, 0] },
  { name: "leftShoulder", parent: "chest", at: [0.42, 0.4, 0] },
  { name: "rightShoulder", parent: "chest", at: [-0.42, 0.4, 0] },
  { name: "leftRibbon", parent: "leftShoulder", at: [0.42, 0.27, 0.03] },
  { name: "rightRibbon", parent: "rightShoulder", at: [-0.42, 0.27, 0.03] },
];

// The shoulders follow the arms a little of the way, and what hangs from them hangs straight down however
// he bends. Call it when the arms are where they should be.
const carried = new WeakMap();
function settleShoulders(figure) {
  const { joints } = figure;
  if (!carried.has(figure)) {
    carried.set(figure, joints.hips.quaternion.clone());
  }
  const lean = carried.get(figure);
  for (const side of ["left", "right"]) {
    const arm = joints[side + "Arm"].rotation;
    joints[side + "Shoulder"].rotation.set(arm.x * 0.22, arm.y * 0.3, arm.z * 0.45);
    lean.copy(joints.hips.quaternion).multiply(joints.chest.quaternion).multiply(joints[side + "Shoulder"].quaternion);
    joints[side + "Ribbon"].quaternion.copy(lean).invert();
  }
}

const KNIGHT_LOOK = { bone: 0xa39d78, bone2: 0x7a775b, dark: 0x23271f, flesh: 0x4b3a2a, belly: 0x5e4d3a, sinew: 0x2b231a };

// The outlines of his plates, as seen from their front, for the left side.
const BREAST = [[0.0, -0.02], [0.09, -0.1], [0.15, 0.02], [0.24, -0.07], [0.33, 0.1], [0.36, 0.32], [0.22, 0.46], [0.0, 0.4]];
const THIGH = [[-0.03, -0.44], [0.1, -0.3], [0.16, -0.06], [0.11, 0.13], [-0.02, 0.18], [-0.13, 0.06], [-0.13, -0.2]];
const KNEE = [[-0.09, -0.1], [0, -0.16], [0.09, -0.1], [0.1, 0.05], [0, 0.17], [-0.1, 0.05]];
const SHIN = [[-0.07, -0.44], [0.07, -0.44], [0.12, -0.2], [0.13, -0.02], [0.03, 0.05], [-0.1, 0]];
const SKIRT = [[-0.05, -0.42], [0.08, -0.34], [0.13, -0.05], [0.1, 0.08], [-0.1, 0.08], [-0.13, -0.1]];
const FOREARM = [[-0.05, -0.36], [0.05, -0.36], [0.12, -0.12], [0.15, 0.1], [0.04, 0.16], [-0.1, 0.08], [-0.1, -0.16]];

// A shoulder: a great block of bone that climbs outwards to a point. Its rings run from the neck to the tip.
function shoulderRings(side) {
  const rings = [
    [-0.2, -0.06, 0.12, 0.1], [-0.1, -0.13, 0.2, 0.19], [0.1, -0.15, 0.25, 0.23], [0.28, -0.08, 0.28, 0.2], [0.42, 0.06, 0.3, 0.12], [0.53, 0.2, 0.32, 0.035],
  ].map(([x, low, high, deep]) => {
    const middle = (low + high) / 2;
    return [[x, middle, deep], [x, low, deep * 0.62], [x, low, -deep * 0.62], [x, middle, -deep], [x, high - 0.02, -deep * 0.6], [x + 0.02, high, 0], [x, high - 0.02, deep * 0.6]];
  });
  return ringsForSide(rings, side);
}

// The body all Knights share: chitin over sinew. Every plate is cut to its own outline.
function addHiveBody(kit, batch, joint, look) {
  const { THREE } = kit;
  const round = finely(kit, 9, 5);
  // `turn` and `at` are for the left side; the right one is its mirror image.
  function plate(owner, outline, side, at, turn, shape, colour) {
    const ridge = shape.ridge.slice();
    if (ridge.length > 3) {
      ridge[3] *= side;
    }
    batch.add(armour(THREE, forSide(outline, side), Object.assign({}, shape, { ridge })), { joint: owner, at: [at[0] * side, at[1], at[2]], turn: [turn[0], turn[1] * side, turn[2] * side, "YXZ"], colour, worn: 0.3 });
  }
  function bone(owner, points, sides, colour, options = {}) {
    batch.add(limb(THREE, points, sides, options), { joint: owner, colour, worn: 0.4 });
  }

  // The trunk: sinew from a narrow waist to a barrel of a chest.
  const trunk = [[-0.12, 0.17, 0.14], [0.02, 0.2, 0.16], [0.18, 0.29, 0.21], [0.34, 0.33, 0.23], [0.46, 0.27, 0.2], [0.54, 0.14, 0.13]];
  batch.add(loft(THREE, trunk.map(([y, wide, deep]) => {
    return oval([0, y, 0], wide, deep, finely(kit, 14, 8));
  })), { joint: joint.chest, colour: look.sinew, worn: 0.5 });
  batch.add(loft(THREE, [[-0.14, 0.14, 0.13], [0, 0.21, 0.16], [0.1, 0.19, 0.15]].map(([y, wide, deep]) => {
    return oval([0, y, 0], wide, deep, finely(kit, 12, 8));
  })), { joint: joint.hips, colour: look.flesh, worn: 0.5 });
  plate(joint.hips, [[-0.13, 0.14], [-0.1, -0.12], [0, -0.26], [0.1, -0.12], [0.13, 0.14], [0, 0.2]], 1, [0, 0.03, 0.15], [0.05, 0, 0], { depth: 0.025, ridge: [-0.1, 0.12, 0.06], curve: 3 }, look.belly);

  for (const side of [1, -1]) {
    let name = "left";
    if (side < 0) {
      name = "right";
    }
    const arm = joint[name + "Arm"];
    const hand = joint[name + "Hand"];
    const shoulder = joint[name + "Shoulder"];
    const leg = joint[name + "Leg"];
    const shin = joint[name + "Shin"];
    plate(joint.chest, BREAST, side, [0.005, 0.03, 0.205], [-0.16, 0.12, 0], { depth: 0.03, ridge: [0.08, 0.38, 0.085, 0.17], curve: 1.5 }, look.bone);
    plate(joint.chest, BREAST, side, [0.005, 0.0, -0.2], [0.18, Math.PI - 0.1, 0], { depth: 0.03, ridge: [0.08, 0.38, 0.1, 0.15], curve: 1.3 }, look.bone2);
    // Ribs that run in under the plate, and the slits in it.
    for (let rib = 0; rib < 3; rib += 1) {
      bone(joint.chest, [[side * 0.04, -0.03 - rib * 0.055, 0.19 - rib * 0.012, 0.018], [side * 0.16, 0.0 - rib * 0.05, 0.16, 0.022], [side * 0.23, 0.06 - rib * 0.05, 0.05, 0.014]], 5, look.bone2);
    }
    // Plates that hang from the belt, front, side and back.
    plate(joint.hips, SKIRT, side, [0.17, 0.02, 0.14], [0.2, 0.4, 0.14], { depth: 0.022, ridge: [-0.2, 0.05, 0.06, 0.01], curve: 3 }, look.bone);
    plate(joint.hips, SKIRT, side, [0.25, 0.02, 0.0], [0.1, 1.5, 0.05], { depth: 0.022, ridge: [-0.2, 0.05, 0.06, 0.01], curve: 3 }, look.bone2);
    plate(joint.hips, SKIRT, side, [0.13, 0.02, -0.15], [0.1, 2.8, 0.05], { depth: 0.022, ridge: [-0.2, 0.05, 0.06, 0.01], curve: 3 }, look.bone2);

    // The arm: bare red sinew, then a plate with thorns on the forearm.
    bone(arm, [[0, 0.02, 0, 0.1], [side * 0.03, -0.12, 0.02, 0.105], [side * 0.02, -0.26, 0.0, 0.08], [side * 0.02, -0.36, 0, 0.072]], round, look.flesh);
    bone(hand, [[0, 0, 0, 0.075], [side * 0.01, -0.1, 0, 0.085], [0, -0.24, 0, 0.06], [0, -0.32, 0.01, 0.05]], round, look.flesh);
    plate(hand, FOREARM, side, [0.075, -0.02, 0.01], [0, 1.35, 0.06], { depth: 0.03, ridge: [-0.24, 0.08, 0.075, 0.01], curve: 4 }, look.bone);
    plate(hand, FOREARM, side, [0.0, -0.05, -0.07], [0.05, 2.7, 0], { depth: 0.022, ridge: [-0.24, 0.05, 0.05, 0.01], curve: 4 }, look.bone2);
    for (let thorn = 0; thorn < 3; thorn += 1) {
      batch.add(horn(kit, [side * 0.1, 0.06 - thorn * 0.1, -0.05], [side * 0.15, 0.09 - thorn * 0.1, -0.09], [side * 0.18, 0.14 - thorn * 0.1, -0.13], 0.028), { joint: hand, colour: look.bone2 });
    }
    // A fist of three claws and a thumb, each with a plate over its back.
    bone(hand, [[0, -0.31, 0.01, 0.05], [0, -0.39, 0.02, 0.066], [0, -0.44, 0.03, 0.045]], round, look.sinew);
    for (let finger = 0; finger < 3; finger += 1) {
      const aside = (finger - 1) * 0.045;
      batch.add(limb(THREE, [[aside, -0.4, 0.05, 0.026], [aside, -0.47, 0.085, 0.024], [aside, -0.51, 0.04, 0.02], [aside, -0.5, -0.02, 0.006]], 5, {}), { joint: hand, colour: look.flesh, worn: 0.4 });
      batch.add(armour(THREE, [[-0.026, -0.05], [0.026, -0.05], [0.03, 0.03], [0, 0.05], [-0.03, 0.03]], { depth: 0.012, ridge: [-0.03, 0.03, 0.025] }), { joint: hand, at: [aside, -0.42, 0.085], turn: [-0.4, 0, 0], colour: look.bone2 });
    }

    // The shoulder, with slits in its face, a ring at its tip and spikes along its back.
    batch.add(loft(THREE, shoulderRings(side), { isFlat: true, tones: [0.7, 0.9, 1, 1.05, 1.15, 1.6] }), { joint: shoulder, at: [side * -0.06, 0.03, 0], turn: [0, 0, side * 0.1], colour: look.bone, worn: 0.3 });
    plate(shoulder, [[-0.12, -0.2], [0.06, -0.26], [0.2, -0.12], [0.2, 0.06], [-0.1, 0.06]], side, [0.04, -0.1, 0.06], [0.1, 0.7, 0.2], { depth: 0.025, ridge: [-0.14, 0, 0.07, 0.05], curve: 2.4 }, look.bone2);
    for (let slit = 0; slit < 4; slit += 1) {
      batch.box(0.085 - slit * 0.012, 0.014, 0.02, { joint: shoulder, at: [side * (0.02 + slit * 0.045), 0.1 + slit * 0.05, 0.215 - slit * 0.016], turn: [0, side * 0.2, side * 0.5], colour: 0x080a10, worn: 0 });
    }
    for (const [x, y, z, high] of [[0.02, 0.24, -0.1, 0.2], [0.16, 0.29, -0.09, 0.24], [0.28, 0.32, -0.02, 0.19]]) {
      batch.add(horn(kit, [side * x, y, z], [side * (x + 0.03), y + high * 0.55, z - 0.02], [side * (x + 0.09), y + high, z - 0.05], 0.045), { joint: shoulder, colour: look.bone });
    }

    // The leg: a great smooth thigh plate with thorns on its outer edge, a pointed knee, a long shin.
    bone(leg, [[0, 0.02, 0, 0.13], [side * 0.02, -0.16, 0.01, 0.125], [side * 0.01, -0.34, 0.0, 0.092], [0, -0.46, 0, 0.082]], round, look.sinew);
    plate(leg, THIGH, side, [0.03, -0.03, 0.08], [0.02, 0.35, 0.02], { depth: 0.035, ridge: [-0.3, 0.1, 0.095, 0.01], curve: 4 }, look.bone);
    for (let thorn = 0; thorn < 5; thorn += 1) {
      batch.add(horn(kit, [side * 0.13, 0.04 - thorn * 0.075, 0.02], [side * 0.17, 0.05 - thorn * 0.075, 0.03], [side * 0.21, 0.07 - thorn * 0.075, 0.02], 0.022), { joint: leg, colour: look.bone2 });
    }
    bone(shin, [[0, 0, 0, 0.085], [0, -0.14, -0.03, 0.1], [0, -0.32, -0.01, 0.062], [0, -0.44, 0, 0.058]], round, look.sinew);
    plate(shin, KNEE, side, [0, 0.02, 0.09], [-0.12, 0, 0], { depth: 0.035, ridge: [-0.06, 0.1, 0.085], curve: 4 }, look.bone);
    plate(shin, SHIN, side, [0, -0.03, 0.065], [0.03, 0.1, 0], { depth: 0.03, ridge: [-0.36, -0.02, 0.08, 0.01], curve: 5 }, look.bone);
    plate(shin, SHIN, side, [0.02, -0.03, -0.05], [0, 2.2, 0], { depth: 0.02, ridge: [-0.36, -0.02, 0.05, 0.01], curve: 5 }, look.bone2);
    // A boot like a hoof, cleft at the front.
    batch.add(loft(THREE, [[-0.13, 0.05, 0.07, 0.1], [-0.02, 0.085, 0.16, 0.1], [0.12, 0.1, 0.11, 0.1], [0.24, 0.085, 0.055, 0.1], [0.31, 0.04, 0.02, 0.1]].map(([z, wide, high]) => {
      return [[wide, 0, z], [wide * 0.6, high, z], [-wide * 0.6, high, z], [-wide, 0, z]];
    }), { isFlat: true }), { joint: shin, at: [0, -0.52, 0], turn: [0, side * 0.2, 0], colour: look.bone2, worn: 0.4 });
    for (const claw of [-0.045, 0.045]) {
      batch.add(horn(kit, [claw, -0.48, 0.22], [claw * 1.2, -0.47, 0.32], [claw * 1.2, -0.515, 0.4], 0.034), { joint: shin, colour: look.bone });
    }
  }
}

// The joined shape every Knight shares.
export function makeKnightShape(kit) {
  const { THREE } = kit;
  const random = makeRandom(207);
  const joint = numberJoints(KNIGHT_JOINTS);
  const batch = kit.makeBatch(0.55);
  const look = KNIGHT_LOOK;
  addHiveBody(kit, batch, joint, look);
  // A helmet with a tall split crest and three green eyes.
  batch.add(loft(THREE, [[-0.08, 0.09, 0.1], [0.02, 0.15, 0.17], [0.13, 0.17, 0.19], [0.24, 0.12, 0.14], [0.3, 0.04, 0.05]].map(([y, wide, deep]) => {
    return oval([0, y, 0.02], wide, deep, 8);
  }), { isFlat: true }), { joint: joint.head, colour: look.bone2, worn: 0.4 });
  for (const side of [1, -1]) {
    batch.add(armour(THREE, forSide([[-0.03, -0.08], [0.09, -0.02], [0.17, 0.2], [0.12, 0.42], [0.03, 0.2], [-0.03, 0.08]], side), { depth: 0.022, ridge: [0, 0.3, 0.05, side * 0.06], curve: 2 }), { joint: joint.head, at: [side * 0.03, 0.12, 0.14], turn: [-0.5, side * 0.5, 0, "YXZ"], colour: look.bone, worn: 0.35 });
    batch.add(horn(kit, [side * 0.12, -0.02, 0.12], [side * 0.14, -0.1, 0.19], [side * 0.06, -0.16, 0.24], 0.04), { joint: joint.head, colour: look.bone });
    batch.ball(0.025, 5, { joint: joint.head, at: [side * 0.07, 0.08, 0.185], colour: 0x8dff9a, shine: 2.2, worn: 0 });
  }
  batch.ball(0.025, 5, { joint: joint.head, at: [0, 0.14, 0.2], colour: 0x8dff9a, shine: 2.2, worn: 0 });
  // The cleaver: a long slab of bone with a hooked tip and notches in its back.
  batch.add(limb(THREE, [[0, -0.42, -0.22, 0.03], [0, -0.42, 0.24, 0.034]], 6, {}), { joint: joint.rightHand, colour: 0x2b3029 });
  batch.add(armour(THREE, [[-0.1, 0], [0.07, 0], [0.12, 0.5], [0.16, 0.92], [0.02, 1.24], [-0.05, 1.02], [-0.14, 0.86], [-0.09, 0.62], [-0.15, 0.46], [-0.09, 0.26]], { depth: 0.02, ridge: [0.1, 1, 0.045] }), { joint: joint.rightHand, at: [0, -0.42, 0.22], turn: [Math.PI / 2, 0, Math.PI / 2, "ZXY"], colour: 0xb9b697, worn: 0.4 });
  batch.add(mantle(THREE, { from: Math.PI - 0.9, to: Math.PI + 0.9, top: [0.2, 0.17], foot: [0.28, 0.27], height: 0.75, folds: 3, depth: 0.03, tear: 0.3, columns: finely(kit, 14, 7), rows: 5, random }), { joint: joint.hips, at: [0, 0.06, 0], colour: 0x3a3f35, worn: 0.5, sway: 0.012 });
  return batch.join();
}

// One Knight. animate options: { walk (0 to 1), offset (seconds, so that no two move alike) }.
export function makeKnight(kit, shape) {
  const figure = kit.makeFigure(KNIGHT_JOINTS, shape);
  function animate(seconds, options) {
    const { joints } = figure;
    const moment = seconds + options.offset;
    const stride = Math.sin(moment * 5) * options.walk;
    const breath = Math.sin(moment * 1.6);
    const threat = Math.max(0, Math.sin(moment * 0.9) - 0.5) * 2;
    joints.hips.position.y = 0.96 + breath * 0.012 + Math.abs(stride) * 0.04;
    joints.hips.rotation.set(0.08, stride * 0.14, 0);
    joints.chest.rotation.set(0.14 + breath * 0.025, Math.sin(moment * 0.45) * 0.18, 0);
    joints.head.rotation.set(-0.08, Math.sin(moment * 0.7) * 0.3, 0);
    joints.rightArm.rotation.set(-0.55 - threat * 0.9 + stride * 0.3, 0, -0.25);
    joints.rightHand.rotation.x = -0.55 + threat * 0.25;
    joints.leftArm.rotation.set(-0.2 - stride * 0.4, 0, 0.3 + breath * 0.03);
    joints.leftHand.rotation.x = -0.6;
    joints.leftLeg.rotation.set(stride * 0.7 - 0.2, 0, 0.12);
    joints.rightLeg.rotation.set(-stride * 0.7 + 0.12, 0, -0.12);
    joints.leftShin.rotation.x = 0.26 + Math.max(0, -stride) * 0.9;
    joints.rightShin.rotation.x = 0.16 + Math.max(0, stride) * 0.9;
    settleShoulders(figure);
    figure.settle(seconds);
  }
  return { figure, animate };
}

/* ------------------------------------------------------------------ */
/* Guardians                                                            */
/* ------------------------------------------------------------------ */

const GUARDIAN_KINDS = ["hunter", "warlock", "titan"];
const UPPER_ARM = 0.29;
const FOREARM_LENGTH = 0.27;

const GUARDIAN_JOINTS = [
  { name: "hips", parent: null, at: [0, 1.0, 0] },
  { name: "chest", parent: "hips", at: [0, 0.16, 0] },
  { name: "head", parent: "chest", at: [0, 0.49, 0.01] },
  { name: "leftArm", parent: "chest", at: [0.215, 0.38, 0] },
  { name: "leftHand", parent: "leftArm", at: [0, -UPPER_ARM, 0] },
  { name: "rightArm", parent: "chest", at: [-0.215, 0.38, 0] },
  { name: "rightHand", parent: "rightArm", at: [0, -UPPER_ARM, 0] },
  { name: "leftLeg", parent: "hips", at: [0.105, -0.02, 0] },
  { name: "leftShin", parent: "leftLeg", at: [0, -0.45, 0] },
  { name: "rightLeg", parent: "hips", at: [-0.105, -0.02, 0] },
  { name: "rightShin", parent: "rightLeg", at: [0, -0.45, 0] },
  { name: "gun", parent: "chest", at: [-0.12, 0.3, 0.3] },
];

// A guardian's rifle, along its own +z, with its grip at 0. The left hand holds it at RIFLE_REST.
const RIFLE_REST = [0, -0.045, 0.27];
function addRifle(kit, batch, owner, colour) {
  const { THREE } = kit;
  const steel = 0x39424c;
  const black = 0x14181d;
  // Outlines along the rifle: [z, half width, low, high], with their corners taken off.
  function body(rows, tint) {
    batch.add(loft(THREE, rows.map(([z, wide, low, high]) => {
      const cut = Math.min(wide * 0.5, (high - low) * 0.3);
      return [[wide, low + cut, z], [wide, high - cut, z], [wide - cut, high, z], [cut - wide, high, z], [-wide, high - cut, z], [-wide, low + cut, z], [cut - wide, low, z], [wide - cut, low, z]];
    }), { isFlat: true }), { joint: owner, colour: tint, worn: 0.35 });
  }
  body([[-0.36, 0.022, -0.1, 0.045], [-0.3, 0.026, -0.1, 0.05], [-0.16, 0.022, -0.02, 0.045], [-0.1, 0.03, -0.03, 0.055]], black);
  body([[-0.11, 0.032, -0.03, 0.06], [0.04, 0.036, -0.045, 0.066], [0.15, 0.034, -0.03, 0.06]], steel);
  body([[0.15, 0.034, -0.035, 0.05], [0.2, 0.038, -0.04, 0.055], [0.42, 0.034, -0.03, 0.05], [0.47, 0.024, -0.01, 0.04]], colour);
  body([[0.0, 0.02, 0.066, 0.08], [0.02, 0.022, 0.066, 0.125], [0.13, 0.022, 0.066, 0.125], [0.15, 0.02, 0.066, 0.08]], black);
  batch.add(limb(THREE, [[0, 0.018, 0.44, 0.014], [0, 0.018, 0.66, 0.013], [0, 0.018, 0.67, 0.021], [0, 0.018, 0.74, 0.02]], finely(kit, 8, 5), {}), { joint: owner, colour: black });
  batch.box(0.034, 0.17, 0.06, { joint: owner, at: [0, -0.11, 0.1], turn: [0.2, 0, 0], colour: steel, worn: 0.4 });
  batch.box(0.03, 0.12, 0.045, { joint: owner, at: [0, -0.08, -0.03], turn: [-0.35, 0, 0], colour: black, worn: 0.3 });
  batch.box(0.012, 0.012, 0.02, { joint: owner, at: [0, 0.1, 0.012], colour: 0xff8a50, shine: 1.6, worn: 0 });
}

// A closed glove round a grip, at the end of a forearm.
function addGlove(kit, batch, owner, colour) {
  const { THREE } = kit;
  batch.add(limb(THREE, [[0, -FOREARM_LENGTH + 0.01, 0, 0.032], [0, -FOREARM_LENGTH - 0.045, 0.006, 0.041], [0, -FOREARM_LENGTH - 0.08, 0.012, 0.034]], finely(kit, 8, 5), {}), { joint: owner, colour, worn: 0.3 });
  let fingers = 4;
  if (kit.quality === "low") {
    fingers = 2;
  }
  for (let finger = 0; finger < fingers; finger += 1) {
    const aside = (finger - (fingers - 1) / 2) * (0.07 / fingers);
    batch.add(limb(THREE, [[aside, -FOREARM_LENGTH - 0.07, 0.02, 0.012], [aside, -FOREARM_LENGTH - 0.1, 0.045, 0.012], [aside, -FOREARM_LENGTH - 0.075, 0.07, 0.01]], 5, {}), { joint: owner, colour, worn: 0.3 });
  }
}

// One guardian in `colour`. The first is a Hunter with a cloak and hood, the second a Warlock in a long
// coat, the third a Titan with great shoulders and a mark.
export function makeGuardian(kit, colour, number) {
  const { THREE } = kit;
  const kind = GUARDIAN_KINDS[number % GUARDIAN_KINDS.length];
  const random = makeRandom(4 + number);
  const joint = numberJoints(GUARDIAN_JOINTS);
  const batch = kit.makeBatch(0.5);
  const steel = 0x87929b;
  const dark = 0x20252c;
  const under = 0x343b45;
  const strap = 0x8a5a30;
  const pale = 0xc9bfa4;
  const round = finely(kit, 12, 7);
  const thin = finely(kit, 9, 5);
  let bulk = 1;
  if (kind === "titan") {
    bulk = 1.24;
  }
  // A skin round an upright line: rows of [y, half width, half depth, how far forward].
  function body(owner, rows, tint, options = {}) {
    batch.add(loft(THREE, rows.map(([y, wide, deep, forward = 0]) => {
      return oval([0, y, forward], wide, deep, round);
    }), options), { joint: owner, colour: tint, worn: 0.35 });
  }
  function plate(owner, outline, at, turn, shape, tint) {
    batch.add(armour(THREE, outline, shape), { joint: owner, at, turn: [...turn, "YXZ"], colour: tint, worn: 0.4 });
  }
  function tube(owner, points, tint) {
    batch.add(limb(THREE, points, thin, {}), { joint: owner, colour: tint, worn: 0.35 });
  }

  // The trunk in dark cloth, a chest plate that follows it, and a belt with pouches.
  body(joint.chest, [[-0.1, 0.14 * bulk, 0.108], [0.02, 0.145 * bulk, 0.112], [0.16, 0.175 * bulk, 0.125], [0.3, 0.19 * bulk, 0.13], [0.38, 0.16 * bulk, 0.11], [0.45, 0.07, 0.07]], dark);
  plate(joint.chest, [[-0.14, 0.1], [0, 0.02], [0.14, 0.1], [0.17 * bulk, 0.28], [0.08, 0.38], [-0.08, 0.38], [-0.17 * bulk, 0.28]], [0, 0, 0.13], [-0.06, 0, 0], { depth: 0.02, ridge: [0.12, 0.3, 0.05], curve: 3.2 / bulk }, steel);
  plate(joint.chest, [[-0.05, 0.12], [0.05, 0.12], [0.06, 0.32], [-0.06, 0.32]], [0, 0, 0.172], [-0.06, 0, 0], { depth: 0.012, ridge: [0.16, 0.28, 0.02], curve: 2 }, colour);
  plate(joint.chest, [[-0.13, 0.04], [0.13, 0.04], [0.16 * bulk, 0.28], [0.08, 0.37], [-0.08, 0.37], [-0.16 * bulk, 0.28]], [0, 0, -0.125], [0.05, Math.PI, 0], { depth: 0.018, ridge: [0.1, 0.3, 0.05], curve: 3.2 / bulk }, 0x59636d);
  body(joint.hips, [[-0.1, 0.09, 0.085], [-0.03, 0.155, 0.115], [0.08, 0.145, 0.105]], under);
  body(joint.hips, [[0.03, 0.15, 0.112], [0.035, 0.158, 0.12], [0.075, 0.156, 0.118], [0.08, 0.146, 0.108]], strap);
  for (const angle of [1.1, 1.75, -1.3, 2.7, -2.4]) {
    batch.add(loft(THREE, [[-0.05, 0.026], [-0.042, 0.034], [0.028, 0.036], [0.04, 0.028]].map(([y, half]) => {
      return [[half, y, 0.024], [half, y, -0.02], [-half, y, -0.02], [-half, y, 0.024]];
    }), { isFlat: true }), { joint: joint.hips, at: [Math.sin(angle) * 0.165, 0.03, Math.cos(angle) * 0.128], turn: [0, angle, 0], colour: strap, worn: 0.4 });
  }

  // The helmet: a smooth shell, a visor let into it, and a breather below.
  body(joint.head, [[-0.05, 0.052, 0.055], [0.0, 0.07, 0.085], [0.05, 0.092, 0.112], [0.12, 0.1, 0.122], [0.18, 0.09, 0.11], [0.225, 0.055, 0.07], [0.24, 0.015, 0.02]], steel);
  plate(joint.head, [[-0.078, 0.02], [0, -0.012], [0.078, 0.02], [0.086, 0.075], [-0.086, 0.075]], [0, 0.05, 0.112], [-0.04, 0, 0], { depth: 0.012, ridge: [0.03, 0.055, 0.018], curve: 8 }, 0x101820);
  batch.add(armour(THREE, [[-0.07, 0.0], [0, -0.015], [0.07, 0.0], [0.074, 0.022], [-0.074, 0.022]], { depth: 0.006, ridge: [0.005, 0.015, 0.012], curve: 8 }), { joint: joint.head, at: [0, 0.092, 0.124], colour: 0x8fe6ff, shine: 1.2, worn: 0 });
  plate(joint.head, [[-0.035, -0.04], [0.035, -0.04], [0.05, 0.02], [0, 0.045], [-0.05, 0.02]], [0, 0.02, 0.1], [0.2, 0, 0], { depth: 0.022, ridge: [-0.02, 0.02, 0.045], curve: 4 }, dark);

  const flap = (x, y) => {
    return Math.max(0, 0.1 - y) * 0.05;
  };
  const columns = finely(kit, 30, 14);
  const rows = finely(kit, 9, 5);
  if (kind === "hunter") {
    // The hood stands open round the helmet, and the cloak falls from the shoulders.
    batch.add(loft(THREE, [[-0.24, 0.02, 0.0, 0.03], [-0.17, 0.075, 0.05, 0.1], [-0.06, 0.125, 0.12, 0.14], [0.04, 0.128, 0.11, 0.15], [0.1, 0.112, 0.1, 0.14]].map(([z, wide, middle, high]) => {
      const ring = [];
      for (let index = 0; index < round; index += 1) {
        const angle = (index / round) * Math.PI * 2;
        ring.push([Math.cos(angle) * wide, middle + Math.sin(angle) * high, z]);
      }
      return ring;
    })), { joint: joint.head, colour, worn: 0.4 });
    batch.add(mantle(THREE, { from: Math.PI - 2.4, to: Math.PI + 2.4, top: [0.1, 0.1], foot: [0.27, 0.2], height: 0.19, folds: 7, depth: 0.012, tear: 0.03, columns, rows: 4, random }), { joint: joint.chest, at: [0, 0.48, 0], colour, worn: 0.4 });
    batch.add(mantle(THREE, { from: Math.PI - 1.55, to: Math.PI + 1.55, top: [0.225, 0.155], foot: [0.34, 0.36], height: 1.2, folds: 7, depth: 0.03, tear: 0.16, columns, rows, random }), { joint: joint.chest, at: [0, 0.38, -0.01], colour, worn: 0.4, sway: flap });
  } else if (kind === "warlock") {
    // The coat: tight at the belt, wide at the foot, open at the front, with a paler lining and a band.
    batch.add(mantle(THREE, { from: 0.3, to: Math.PI * 2 - 0.3, top: [0.16, 0.125], foot: [0.34, 0.36], height: 0.93, folds: 11, depth: 0.026, tear: 0.03, columns: finely(kit, 44, 20), rows, random }), { joint: joint.hips, at: [0, 0.05, 0], colour, worn: 0.35, sway: flap });
    batch.add(mantle(THREE, { from: Math.PI - 1.15, to: Math.PI + 1.15, top: [0.17, 0.135], foot: [0.25, 0.26], height: 0.42, folds: 3, depth: 0.012, tear: 0, columns: finely(kit, 16, 8), rows: 5, random }), { joint: joint.hips, at: [0, 0.07, 0], colour: pale, worn: 0.5, sway: flap });
    body(joint.chest, [[0.36, 0.15, 0.11], [0.42, 0.13, 0.115], [0.5, 0.115, 0.115], [0.5, 0.1, 0.1]], colour);
    for (const side of [1, -1]) {
      batch.add(horn(kit, [side * 0.05, 0.2, 0.05], [side * 0.065, 0.27, 0.07], [side * 0.05, 0.34, 0.12], 0.022), { joint: joint.head, colour: 0xe6dcc0 });
    }
  } else {
    batch.add(armour(THREE, [[-0.1, -0.02], [0.09, 0.0], [0.13, 0.05], [0.02, 0.1], [-0.12, 0.05]], { depth: 0.014, ridge: [0.0, 0.06, 0.018] }), { joint: joint.head, at: [0, 0.2, 0.0], turn: [0, Math.PI / 2, 0], colour, worn: 0.4 });
    batch.add(cloth(THREE, { top: 0.17, foot: 0.24, height: 0.78, folds: 2.5, depth: 0.022, bow: 0, tear: 0.08, columns: finely(kit, 12, 6), rows, random }), { joint: joint.hips, at: [0.06, 0.04, 0.135], turn: [0.02, 0.15, 0], colour, worn: 0.4, sway: flap });
    batch.add(cloth(THREE, { top: 0.2, foot: 0.3, height: 0.8, folds: 3, depth: 0.025, bow: 0, tear: 0.08, columns: finely(kit, 12, 6), rows, random }), { joint: joint.hips, at: [0.03, 0.04, -0.135], turn: [0.06, 0, 0], colour, worn: 0.4, sway: flap });
  }

  for (const side of [1, -1]) {
    let name = "left";
    if (side < 0) {
      name = "right";
    }
    const arm = joint[name + "Arm"];
    const hand = joint[name + "Hand"];
    const leg = joint[name + "Leg"];
    const shin = joint[name + "Shin"];
    let sleeve = under;
    if (kind === "warlock") {
      sleeve = colour;
    }
    tube(arm, [[side * -0.03, 0.02, 0, 0.066 * bulk], [0, -0.05, 0, 0.066 * bulk], [0, -0.17, 0, 0.055 * bulk], [0, -UPPER_ARM, 0, 0.047]], sleeve);
    tube(hand, [[0, 0, 0, 0.048], [0, -0.07, 0, 0.056 * bulk], [0, -0.2, 0, 0.041], [0, -FOREARM_LENGTH, 0, 0.034]], sleeve);
    // The bracer and the pad on the elbow.
    tube(hand, [[0, -0.05, 0, 0.061 * bulk], [0, -0.14, 0, 0.056 * bulk], [0, -0.23, 0, 0.046]], strap);
    plate(hand, [[-0.03, -0.2], [0.03, -0.2], [0.045, -0.06], [0, 0.01], [-0.045, -0.06]], [side * 0.03, -0.01, -0.045], [0, Math.PI - side * 0.6, 0], { depth: 0.012, ridge: [-0.16, -0.05, 0.028], curve: 7 }, steel);
    addGlove(kit, batch, hand, strap);
    if (kind === "titan") {
      // Great rounded shoulders in two layers.
      for (const [lift, size, tint] of [[0.045, 1, steel], [-0.045, 0.88, colour]]) {
        batch.add(loft(THREE, [[-0.1, 0.05, 0.08], [-0.04, 0.095, 0.115], [0.04, 0.1, 0.118], [0.1, 0.07, 0.09], [0.125, 0.02, 0.03]].map(([x, half, deep]) => {
          const ring = [];
          for (let index = 0; index < round; index += 1) {
            const angle = (index / round) * Math.PI * -2;
            ring.push([x * side, Math.cos(angle) * half * side, Math.sin(angle) * deep]);
          }
          return ring;
        })), { joint: arm, at: [side * 0.02, lift - 0.01, 0], turn: [0, 0, side * -0.45], size: [size, size, size], colour: tint, worn: 0.4 });
      }
    } else {
      plate(arm, [[-0.07, -0.13], [0, -0.17], [0.07, -0.13], [0.085, 0.01], [0.04, 0.075], [-0.04, 0.075], [-0.085, 0.01]], [side * 0.045, 0.005, 0], [0, side * (Math.PI / 2), 0], { depth: 0.016, ridge: [-0.1, 0.03, 0.042], curve: 7 }, steel);
      if (kind === "warlock") {
        plate(arm, [[-0.03, -0.06], [0.03, -0.06], [0.04, 0.02], [-0.04, 0.02]], [side * 0.09, -0.01, 0], [0, side * (Math.PI / 2), 0], { depth: 0.01, ridge: [-0.04, 0, 0.018], curve: 3 }, 0xd8b46a);
      }
    }

    tube(leg, [[0, 0.0, 0, 0.092], [side * 0.005, -0.12, 0.005, 0.088], [0, -0.3, 0.005, 0.068], [0, -0.45, 0, 0.056]], under);
    plate(leg, [[-0.045, -0.28], [0.045, -0.28], [0.065, -0.1], [0.0, -0.04], [-0.065, -0.1]], [side * 0.05, 0, 0.055], [0.05, side * 0.75, 0], { depth: 0.014, ridge: [-0.24, -0.1, 0.03], curve: 6 }, 0x59636d);
    tube(shin, [[0, 0.0, 0, 0.058], [0, -0.12, -0.012, 0.064], [0, -0.3, -0.004, 0.046], [0, -0.4, 0, 0.044]], dark);
    plate(shin, [[-0.045, -0.06], [0.045, -0.06], [0.055, 0.02], [0, 0.07], [-0.055, 0.02]], [0, 0, 0.05], [0, 0, 0], { depth: 0.018, ridge: [-0.04, 0.03, 0.04], curve: 7 }, steel);
    plate(shin, [[-0.035, -0.38], [0.035, -0.38], [0.058, -0.16], [0.045, -0.07], [-0.045, -0.07], [-0.058, -0.16]], [0, 0, 0.042], [0.02, 0, 0], { depth: 0.014, ridge: [-0.34, -0.1, 0.03], curve: 7 }, steel);
    // The boot: heel, instep and toe in one soft skin on a flat sole.
    batch.add(loft(THREE, [[-0.085, 0.03, 0.05], [-0.06, 0.044, 0.1], [0.02, 0.048, 0.11], [0.1, 0.052, 0.075], [0.16, 0.044, 0.05], [0.19, 0.02, 0.028]].map(([z, wide, high]) => {
      return [[wide, 0.0, z], [wide, high * 0.5, z], [wide * 0.6, high, z], [-wide * 0.6, high, z], [-wide, high * 0.5, z], [-wide, 0.0, z]];
    })), { joint: shin, at: [0, -0.53, 0], turn: [0, side * 0.14, 0], colour: dark, worn: 0.3 });
  }
  addRifle(kit, batch, joint.gun, colour);
  const figure = kit.makeFigure(GUARDIAN_JOINTS, batch.join());

  const down = new THREE.Vector3(0, -1, 0);
  const goal = new THREE.Vector3();
  const course = new THREE.Vector3();
  const elbow = new THREE.Vector3();
  const bend = new THREE.Vector3();
  const forearmTurn = new THREE.Quaternion();

  // Bends an arm so that its hand holds `grip`, a place on the rifle, with the elbow towards `outward`.
  function reachFor(name, grip, outward) {
    const { joints } = figure;
    const arm = joints[name + "Arm"];
    const { gun } = joints;
    goal.set(...grip).applyQuaternion(gun.quaternion).add(gun.position).sub(arm.position);
    const whole = UPPER_ARM + FOREARM_LENGTH + 0.05;
    const distance = Math.min(whole * 0.995, Math.max(0.12, goal.length()));
    course.copy(goal).normalize();
    const lower = FOREARM_LENGTH + 0.05;
    const along = (UPPER_ARM * UPPER_ARM + distance * distance - lower * lower) / (2 * distance);
    const aside = Math.sqrt(Math.max(0, UPPER_ARM * UPPER_ARM - along * along));
    bend.set(...outward);
    bend.addScaledVector(course, -bend.dot(course)).normalize();
    elbow.copy(course).multiplyScalar(along).addScaledVector(bend, aside);
    goal.copy(course).multiplyScalar(distance).sub(elbow).normalize();
    arm.quaternion.setFromUnitVectors(down, elbow.normalize());
    forearmTurn.setFromUnitVectors(down, goal);
    joints[name + "Hand"].quaternion.copy(arm.quaternion).invert().multiply(forearmTurn);
  }

  // options: { run, aim, kick, crouch, fall (all 0 to 1), offset }.
  function animate(seconds, options) {
    const { joints } = figure;
    const moment = seconds + options.offset;
    const stride = Math.sin(moment * 10) * options.run;
    const breath = Math.sin(moment * 1.8);
    const { run, aim, kick, crouch, fall } = options;
    const stance = 1 - Math.max(run, crouch, fall);
    joints.hips.position.y = 0.985 + breath * 0.006 + Math.abs(stride) * 0.06 - crouch * 0.36 - fall * 0.84 - aim * 0.035;
    joints.hips.rotation.set(run * 0.24 - fall * 1.45, stride * 0.12 - aim * 0.35, 0);
    joints.chest.rotation.set(crouch * 0.42 + breath * 0.02 - kick * 0.07 + aim * 0.1, aim * 0.3 + stance * (1 - aim) * 0.1, 0);
    joints.head.rotation.set(-crouch * 0.3 - run * 0.15 + aim * 0.02, aim * 0.06 + Math.sin(moment * 0.6) * 0.25 * (1 - aim), aim * -0.1);
    // The rifle: at the shoulder to fire, across the body otherwise.
    joints.gun.position.set(-0.115 + (1 - aim) * 0.1, 0.33 - (1 - aim) * 0.24 + breath * 0.004, 0.24 + (1 - aim) * 0.03 - kick * 0.05);
    joints.gun.rotation.set(-kick * 0.06 + (1 - aim) * (0.42 + stride * 0.08), (1 - aim) * 0.95, 0, "YXZ");
    reachFor("right", [0, -0.09, -0.03], [-0.75, -0.7, -0.35]);
    reachFor("left", RIFLE_REST, [0.7, -0.9, 0]);
    joints.leftLeg.rotation.set(stride * 0.95 - crouch * 1.15 - aim * 0.3, 0.1, 0.05 + stance * 0.07);
    joints.rightLeg.rotation.set(-stride * 0.95 - crouch * 0.3 + aim * 0.22, -0.15, -0.05 - stance * 0.07);
    joints.leftShin.rotation.set(Math.max(0, -stride) * 1.2 + crouch * 1.5 + aim * 0.2 + 0.05, 0, stance * -0.06);
    joints.rightShin.rotation.set(Math.max(0, stride) * 1.2 + crouch * 1.7 + aim * 0.12 + 0.05, 0, stance * 0.06);
    figure.settle(seconds);
  }
  return { figure, animate };
}

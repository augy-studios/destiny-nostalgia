// Warpriest: the Hive that come for you (see warpriest-scene.js). The Warpriest himself is in warpriest-scene-boss.js, and the players are
// in warpriest-scene-guardians.js.
//   makeKnight      a Hive Knight with a cleaver. Painted Taken, the same shape is the Blightguard
//   makeWizard      a floating Hive Wizard in rags
//
// Each returns { figure, animate(seconds, options) }. A figure is one drawing whose joints are turned
// here (see makeFigure in warpriest-scene-kit.js). Figures look along their own +z, so their left is +x.

import { makeRandom } from "./warpriest-scene-paint.js";
import { armour, cloth, limb, loft, mantle, oval } from "./warpriest-scene-shapes.js";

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
    return Math.max(least, Math.round(count * 0.66));
  }
  return Math.max(least, Math.round(count * 0.5));
}

// An outline as it is for the left side (1) or turned over for the right (-1).
function forSide(outline, side) {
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

// A plate of armour, with fewer faces on the slowest devices.
export function plated(kit, outline, shape) {
  return armour(kit.THREE, outline, Object.assign({ isPlain: kit.quality === "low" }, shape));
}

// A pointed horn from one place to another by way of a third.
export function horn(kit, from, by, to, radius) {
  if (kit.quality === "low") {
    return limb(kit.THREE, [[...from, radius], [...by, radius * 0.66], [...to, radius * 0.08]], 3, { isFlat: true, isOpen: true, tones: [0.8, 1, 1.5] });
  }
  return limb(kit.THREE, [[...from, radius], [...by, radius * 0.66], [...to, radius * 0.08]], 5, { isFlat: true, tones: [0.8, 0.8, 1, 1.5, 1.6] });
}

/* ------------------------------------------------------------------ */
/* Hive Knights                                                         */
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
  { name: "cape", parent: "chest", at: [0, 0.4, -0.04] },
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

// The body all Knights share: chitin over sinew. `isPlain` leaves out the finer faces of its plates. Every plate is cut to its own outline.
function addHiveBody(kit, batch, joint, look, isPlain) {
  const { THREE } = kit;
  const round = finely(kit, 9, 5);
  // `turn` and `at` are for the left side; the right one is its mirror image.
  function plate(owner, outline, side, at, turn, shape, colour) {
    const ridge = shape.ridge.slice();
    if (ridge.length > 3) {
      ridge[3] *= side;
    }
    const settings = { joint: owner, at: [at[0] * side, at[1], at[2]], turn: [turn[0], turn[1] * side, turn[2] * side, "YXZ"], colour, worn: 0.3 };
    const form = plated(kit, forSide(outline, side), Object.assign({ isPlain }, shape, { ridge }));
    batch.add(form, settings);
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
    // Ribs that run in under the plate.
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
      batch.add(plated(kit, [[-0.026, -0.05], [0.026, -0.05], [0.03, 0.03], [0, 0.05], [-0.03, 0.03]], { depth: 0.012, ridge: [-0.03, 0.03, 0.025] }), { joint: hand, at: [aside, -0.42, 0.085], turn: [-0.4, 0, 0], colour: look.bone2 });
    }

    // The shoulder, with slits in its face, a ring at its tip and spikes along its back.
    const shoulderPlace = { joint: shoulder, at: [side * -0.06, 0.03, 0], turn: [0, 0, side * 0.1], colour: look.bone, worn: 0.3 };
    const block = loft(THREE, shoulderRings(side), { isFlat: true, tones: [0.7, 0.9, 1, 1.05, 1.15, 1.6] });
    batch.add(block, shoulderPlace);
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
  addHiveBody(kit, batch, joint, look, kit.quality !== "high");
  // A helmet with a tall split crest and three green eyes.
  batch.add(loft(THREE, [[-0.08, 0.09, 0.1], [0.02, 0.15, 0.17], [0.13, 0.17, 0.19], [0.24, 0.12, 0.14], [0.3, 0.04, 0.05]].map(([y, wide, deep]) => {
    return oval([0, y, 0.02], wide, deep, 8);
  }), { isFlat: true }), { joint: joint.head, colour: look.bone2, worn: 0.4 });
  for (const side of [1, -1]) {
    batch.add(plated(kit, forSide([[-0.03, -0.08], [0.09, -0.02], [0.17, 0.2], [0.12, 0.42], [0.03, 0.2], [-0.03, 0.08]], side), { depth: 0.022, ridge: [0, 0.3, 0.05, side * 0.06], curve: 2 }), { joint: joint.head, at: [side * 0.03, 0.12, 0.14], turn: [-0.5, side * 0.5, 0, "YXZ"], colour: look.bone, worn: 0.35 });
    batch.add(horn(kit, [side * 0.12, -0.02, 0.12], [side * 0.14, -0.1, 0.19], [side * 0.06, -0.16, 0.24], 0.04), { joint: joint.head, colour: look.bone });
    batch.ball(0.025, 5, { joint: joint.head, at: [side * 0.07, 0.08, 0.185], colour: 0x8dff9a, shine: 2.2, worn: 0 });
  }
  batch.ball(0.025, 5, { joint: joint.head, at: [0, 0.14, 0.2], colour: 0x8dff9a, shine: 2.2, worn: 0 });
  // The cleaver: a long slab of bone with a hooked tip and notches in its back.
  batch.add(limb(THREE, [[0, -0.42, -0.22, 0.03], [0, -0.42, 0.24, 0.034]], 6, {}), { joint: joint.rightHand, colour: 0x2b3029 });
  batch.add(plated(kit, [[-0.1, 0], [0.07, 0], [0.12, 0.5], [0.16, 0.92], [0.02, 1.24], [-0.05, 1.02], [-0.14, 0.86], [-0.09, 0.62], [-0.15, 0.46], [-0.09, 0.26]], { depth: 0.02, ridge: [0.1, 1, 0.045] }), { joint: joint.rightHand, at: [0, -0.42, 0.22], turn: [Math.PI / 2, 0, Math.PI / 2, "ZXY"], colour: 0xb9b697, worn: 0.4 });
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
/* Wizards                                                              */
/* ------------------------------------------------------------------ */

const WIZARD_JOINTS = [
  { name: "body", parent: null, at: [0, 1.3, 0] },
  { name: "robe", parent: "body", at: [0, -0.05, 0] },
  { name: "head", parent: "body", at: [0, 0.52, 0.08] },
  { name: "leftArm", parent: "body", at: [0.2, 0.4, 0.02] },
  { name: "leftHand", parent: "leftArm", at: [0.42, -0.1, 0.08] },
  { name: "rightArm", parent: "body", at: [-0.2, 0.4, 0.02] },
  { name: "rightHand", parent: "rightArm", at: [-0.42, -0.1, 0.08] },
];

// The joined shape every Wizard shares: a thin crowned body over long rags that hang in the air.
export function makeWizardShape(kit) {
  const { THREE } = kit;
  const random = makeRandom(99);
  const joint = numberJoints(WIZARD_JOINTS);
  const batch = kit.makeBatch(0.8);
  const bone = 0xb3ac86;
  const ragColour = 0x6a5f4a;
  batch.tube(0.19, 0.12, 0.5, 9, { joint: joint.body, at: [0, 0.2, 0], size: [1.1, 1, 0.75], colour: 0x3a3c33, worn: 0.5 });
  for (let rib = 0; rib < 4; rib += 1) {
    batch.hoop(0.17 + rib * 0.012, 0.018, 12, { joint: joint.body, at: [0, 0.08 + rib * 0.09, 0.01], turn: [Math.PI / 2 + 0.2, 0, 0], size: [1.1, 0.8, 1], colour: bone, worn: 0.3 });
  }
  // Three layers of rags, each torn off at its own length, hung round the body and opening as they fall.
  for (const [wide, long, foot, colour, tear] of [[0.15, 1.75, 0.3, 0x3f3b2e, 0.8], [0.18, 1.3, 0.42, 0x6d5c3e, 0.7], [0.2, 0.72, 0.36, 0x8a7a58, 0.45]]) {
    batch.add(mantle(THREE, { from: 0, to: Math.PI * 2, top: [wide, wide * 0.8], foot: [foot, foot * 0.85], height: long, folds: 9, depth: 0.035, tear, columns: finely(kit, 30, 12), rows: finely(kit, 8, 4), random }), { joint: joint.robe, at: [0, 0.08, 0], colour, worn: 0.5, sway: (x, y) => {
      return Math.max(0, -y) * 0.08;
    } });
  }
  batch.ball(0.13, 9, { joint: joint.head, at: [0, 0.06, 0.02], size: [0.95, 1.25, 1.1], colour: bone, worn: 0.4 });
  batch.ball(0.085, 7, { joint: joint.head, at: [0, 0.0, 0.1], colour: 0x15160f, worn: 0.2 });
  // The crown: tall fins that fan out behind the skull.
  for (let fin = 0; fin < 7; fin += 1) {
    const lean = (fin - 3) * 0.33;
    const tall = 0.62 - Math.abs(lean) * 0.2;
    batch.add(plated(kit, [[-0.03, 0], [0.03, 0], [0.065, tall * 0.55], [0, tall], [-0.065, tall * 0.55]], { depth: 0.012, ridge: [0.03, tall * 0.8, 0.03] }), { joint: joint.head, at: [Math.sin(lean) * 0.09, 0.08, -0.03], turn: [-0.35, 0, -lean], colour: bone, worn: 0.4 });
  }
  for (const side of [-1, 1]) {
    batch.ball(0.028, 5, { joint: joint.head, at: [side * 0.052, 0.07, 0.15], colour: 0x9dff8e, shine: 2.6, worn: 0 });
  }
  for (const [name, outward] of [["left", 1], ["right", -1]]) {
    const arm = joint[name + "Arm"];
    const hand = joint[name + "Hand"];
    batch.rope([[0, 0, 0], [outward * 0.22, 0.03, -0.02], [outward * 0.42, -0.1, 0.08]], 0.042, { joint: arm, colour: 0x5a5644, worn: 0.5 });
    batch.add(plated(kit, [[-0.1, -0.04], [0.1, -0.08], [0.13, 0.12], [0, 0.36], [-0.12, 0.14]], { depth: 0.03, ridge: [0, 0.26, 0.09], curve: 3 }), { joint: arm, at: [outward * 0.02, 0.0, 0.03], turn: [-0.2, outward * 0.5, outward * -0.8], colour: bone, worn: 0.4 });
    batch.rope([[0, 0, 0], [outward * 0.1, 0.13, 0.13], [outward * 0.12, 0.24, 0.28]], 0.034, { joint: hand, colour: 0x5a5644, worn: 0.5 });
    batch.add(cloth(THREE, { top: 0.2, foot: 0.14, height: 0.8, folds: 2, depth: 0.03, bow: 0, tear: 0.35, columns: 7, rows: 5, random }), { joint: hand, at: [0, 0.02, 0], turn: [0, outward * 0.6, 0], colour: ragColour, worn: 0.6, sway: 0.04 });
    for (let claw = 0; claw < 4; claw += 1) {
      batch.rope([[outward * 0.12, 0.24, 0.28], [outward * (0.05 + claw * 0.05), 0.33, 0.34], [outward * (0.02 + claw * 0.075), 0.36, 0.45]], 0.014, { joint: hand, colour: bone });
    }
    batch.ball(0.06, 6, { joint: hand, at: [outward * 0.12, 0.38, 0.42], colour: 0x86ff9a, shine: 1.7, worn: 0 });
  }
  return batch.join();
}

// One Wizard. animate options: { offset }.
export function makeWizard(kit, shape) {
  const figure = kit.makeFigure(WIZARD_JOINTS, shape);
  function animate(seconds, options) {
    const { joints } = figure;
    const moment = seconds + options.offset;
    const cast = Math.max(0, Math.sin(moment * 1.1));
    joints.body.rotation.set(0.14 + Math.sin(moment * 0.9) * 0.06, 0, Math.sin(moment * 0.7) * 0.07);
    joints.robe.rotation.set(0.16 + Math.sin(moment * 1.2) * 0.07, 0, Math.sin(moment * 0.8) * 0.06);
    joints.head.rotation.set(-0.1, Math.sin(moment * 0.6) * 0.3, 0);
    joints.leftArm.rotation.set(-cast * 0.3, -0.35 - cast * 0.3, 0.15 + Math.sin(moment * 1.3) * 0.12 + cast * 0.3);
    joints.rightArm.rotation.set(-cast * 0.3, 0.35 + cast * 0.3, -0.15 - Math.sin(moment * 1.5) * 0.12 - cast * 0.3);
    figure.settle(seconds);
  }
  return { figure, animate };
}

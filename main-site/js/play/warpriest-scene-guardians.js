// Warpriest: the players and their bots (see warpriest-scene.js): a Hunter in a hood and a long cloak, a Warlock in a coat that
// reaches his ankles, and a Titan as broad as a door, with great square shoulders and a mark at his belt.
//
// makeGuardian() returns { figure, animate(seconds, options) }. A figure is one drawing whose joints are turned here (see
// makeFigure in warpriest-scene-kit.js). They look along their own +z, so their left is +x.

import { finely, horn, numberJoints, plated } from "./warpriest-scene-figures.js";
import { makeRandom } from "./warpriest-scene-paint.js";
import { armour, cloth, limb, loft, mantle, oval } from "./warpriest-scene-shapes.js";

const GUARDIAN_KINDS = ["hunter", "warlock", "titan"];
// How each kind is built: how broad the trunk and how thick the limbs are, and the colours of its armour, light and dark, of
// its straps and of the suit under it.
const BUILDS = {
  hunter: { bulk: 1, thick: 1, steel: 0x707a83, dark: 0x3b434a, strap: 0x7a5230, suit: 0x2b3036, trim: 0x9a7b4a },
  warlock: { bulk: 0.98, thick: 0.95, steel: 0x84858f, dark: 0x423f50, strap: 0x54465c, suit: 0x2c2a36, trim: 0xb08f4c },
  titan: { bulk: 1.34, thick: 1.3, steel: 0x8b96a0, dark: 0x48515a, strap: 0x634a30, suit: 0x2d3238, trim: 0x9aa3a8 },
};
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

// One guardian in `colour`: the first is a Hunter, the second a Warlock and the third a Titan.
export function makeGuardian(kit, colour, number) {
  const { THREE } = kit;
  const kind = GUARDIAN_KINDS[number % GUARDIAN_KINDS.length];
  const { bulk, thick, steel, dark, strap, suit, trim } = BUILDS[kind];
  const isPlain = kit.quality === "low";
  const random = makeRandom(4 + number);
  const joint = numberJoints(GUARDIAN_JOINTS);
  const batch = kit.makeBatch(0.5);
  // Cloth is a deeper shade of the guardian's colour than the painted parts of the armour.
  const fabric = new THREE.Color(colour).multiplyScalar(0.42).getHex();
  const round = finely(kit, 14, 8);
  const thin = finely(kit, 9, 5);
  const columns = finely(kit, 34, 16);
  const rows = finely(kit, 10, 5);

  // A skin round an upright line: rows of [y, half width, half depth, how far forward].
  function body(owner, lines, tint, options = {}) {
    batch.add(loft(THREE, lines.map(([y, wide, deep, forward = 0]) => {
      return oval([0, y, forward], wide, deep, round);
    }), options), { joint: owner, colour: tint, worn: 0.35 });
  }
  // A hard piece of armour with cut corners round an upright line: rows of [y, half width, half depth, how far forward].
  // `place` says where it goes and how it is turned.
  function shell(owner, lines, tint, place = {}) {
    batch.add(loft(THREE, lines.map(([y, wide, deep, forward = 0]) => {
      const cut = Math.min(wide, deep) * 0.42;
      return [
        [wide, y, forward + deep - cut], [wide, y, forward - deep + cut], [wide - cut, y, forward - deep], [cut - wide, y, forward - deep],
        [-wide, y, forward - deep + cut], [-wide, y, forward + deep - cut], [cut - wide, y, forward + deep], [wide - cut, y, forward + deep],
      ];
    }), { isFlat: true }), Object.assign({ joint: owner, colour: tint, worn: 0.35 }, place));
  }
  function plate(owner, outline, at, turn, shape, tint) {
    // There are many of them, so only the finest room gets them with swelling faces.
    batch.add(armour(THREE, outline, Object.assign({ isPlain: kit.quality !== "high" }, shape)), { joint: owner, at, turn: [...turn, "YXZ"], colour: tint, worn: 0.4 });
  }
  function tube(owner, points, tint) {
    batch.add(limb(THREE, points, thin, {}), { joint: owner, colour: tint, worn: 0.35 });
  }
  // Cloth stirs a little, most at its foot.
  function flap(x, y) {
    return Math.max(0, 0.1 - y) * 0.05;
  }

  addTrunk();
  addHelmet();
  if (kind === "hunter") {
    addHunter();
  } else if (kind === "warlock") {
    addWarlock();
  } else {
    addTitan();
  }
  for (const side of [1, -1]) {
    let name = "left";
    if (side < 0) {
      name = "right";
    }
    addArm(side, joint[name + "Arm"], joint[name + "Hand"]);
    addLeg(side, joint[name + "Leg"], joint[name + "Shin"]);
  }
  addRifle(kit, batch, joint.gun, colour);

  // The suit, a breast plate in three pieces over it, bands over the belly, a plate on the back with a pack, and a belt.
  function addTrunk() {
    const { chest, hips } = joint;
    body(chest, [[-0.1, 0.135 * bulk, 0.105], [0.02, 0.14 * bulk, 0.11], [0.16, 0.17 * bulk, 0.122], [0.3, 0.19 * bulk, 0.13], [0.38, 0.17 * bulk, 0.115], [0.45, 0.075, 0.075], [0.5, 0.06, 0.06]], suit);
    for (const side of [1, -1]) {
      let outline = [[0.006, 0.13], [0.1 * bulk, 0.1], [0.165 * bulk, 0.2], [0.165 * bulk, 0.33], [0.09 * bulk, 0.385], [0.02, 0.35]];
      if (side < 0) {
        outline = outline.map(([x, y]) => {
          return [-x, y];
        }).reverse();
      }
      plate(chest, outline, [0, 0, 0.142], [-0.08, 0, 0], { depth: 0.022, ridge: [0.2, 0.3, 0.05, side * 0.075 * bulk], curve: 4 / bulk }, steel);
    }
    plate(chest, [[-0.05, 0.03], [0, -0.01], [0.05, 0.03], [0.04, 0.15], [0, 0.2], [-0.04, 0.15]], [0, 0, 0.142], [-0.02, 0, 0], { depth: 0.018, ridge: [0.05, 0.14, 0.036], curve: 3 }, colour);
    if (!isPlain) {
      for (const [y, wide] of [[-0.06, 0.1], [-0.01, 0.112], [0.045, 0.122]]) {
        plate(chest, [[-wide * bulk, y - 0.02], [wide * bulk, y - 0.02], [wide * bulk * 1.06, y + 0.026], [-wide * bulk * 1.06, y + 0.026]], [0, 0, 0.122], [0, 0, 0], { depth: 0.012, ridge: [y - 0.005, y + 0.01, 0.017], curve: 4 / bulk }, dark);
      }
    }
    plate(chest, [[-0.12 * bulk, 0.04], [0.12 * bulk, 0.04], [0.17 * bulk, 0.28], [0.08, 0.38], [-0.08, 0.38], [-0.17 * bulk, 0.28]], [0, 0, -0.125], [0.05, Math.PI, 0], { depth: 0.022, ridge: [0.1, 0.3, 0.05], curve: 3.2 / bulk }, dark);
    if (kind !== "hunter") {
      // The pack on the back, with a small light in it.
      shell(chest, [[0.08, 0.05, 0.03], [0.1, 0.07, 0.042], [0.29, 0.08, 0.046], [0.33, 0.055, 0.03]], steel, { at: [0, 0, -0.185] });
      batch.box(0.05, 0.012, 0.012, { joint: chest, at: [0, 0.235, -0.232], colour: 0x8fe6ff, shine: 1.1, worn: 0 });
    }
    body(hips, [[-0.1, 0.09, 0.085], [-0.03, 0.155 * Math.sqrt(bulk), 0.118], [0.08, 0.145 * Math.sqrt(bulk), 0.105]], suit);
    body(hips, [[0.022, 0.15 * bulk, 0.118], [0.028, 0.162 * bulk, 0.128], [0.078, 0.16 * bulk, 0.126], [0.084, 0.146 * bulk, 0.112]], strap);
    shell(hips, [[-0.03, 0.022, 0.012], [-0.022, 0.03, 0.016], [0.022, 0.03, 0.016], [0.03, 0.022, 0.012]], trim, { at: [0, 0.053, 0.128] });
    for (const angle of [0.85, 1.6, -1.05, -1.75, 2.6, -2.5]) {
      shell(hips, [[-0.05, 0.026, 0.018], [-0.042, 0.034, 0.024], [0.028, 0.036, 0.026], [0.04, 0.028, 0.018]], strap, { at: [Math.sin(angle) * 0.17 * bulk, 0.02, Math.cos(angle) * 0.136], turn: [0, angle, 0] });
    }
  }

  // The helmet: a shell with a brow, cheeks that stand out, a dark visor sunk in between, and a mouthpiece.
  function addHelmet() {
    const { head } = joint;
    body(head, [[-0.05, 0.05, 0.055], [-0.005, 0.07, 0.08], [0.05, 0.088, 0.106], [0.12, 0.099, 0.12, -0.004], [0.18, 0.09, 0.112, -0.008], [0.225, 0.058, 0.076, -0.012], [0.245, 0.016, 0.024, -0.014]], dark);
    // A raised band runs over the crown to the neck, with the back of the head in steel on either side of it.
    body(head, [[0.05, 0.091, 0.108, -0.006], [0.056, 0.098, 0.116, -0.008], [0.125, 0.104, 0.122, -0.012], [0.186, 0.094, 0.113, -0.014], [0.192, 0.086, 0.104, -0.014]], steel);
    // The crown comes down over the brow in a peak.
    plate(head, [[-0.1, 0.0], [0, -0.022], [0.1, 0.0], [0.084, 0.075], [0.035, 0.12], [-0.035, 0.12], [-0.084, 0.075]], [0, 0.128, 0.11], [-0.5, 0, 0], { depth: 0.014, ridge: [0.0, 0.1, 0.03], curve: 6.5 }, steel);
    batch.add(plated(kit, [[-0.086, 0.028], [-0.05, -0.004], [0.05, -0.004], [0.086, 0.028], [0.09, 0.068], [-0.09, 0.068]], { depth: 0.008, ridge: [0.03, 0.05, 0.018], curve: 8.5 }), { joint: head, at: [0, 0.062, 0.108], colour: 0x0c161d, shine: 0.02, worn: 0 });
    batch.add(plated(kit, [[-0.07, 0], [0, -0.007], [0.07, 0], [0.074, 0.009], [0, 0.003], [-0.074, 0.009]], { depth: 0.003, ridge: [0, 0.004, 0.005], curve: 8.5 }), { joint: head, at: [0, 0.106, 0.127], colour: 0x9fe4ff, shine: 1.5, worn: 0 });
    for (const side of [1, -1]) {
      plate(head, [[-0.05, -0.04], [0.02, -0.055], [0.05, 0.0], [0.04, 0.06], [-0.02, 0.05]], [side * 0.082, 0.028, 0.045], [0, side * 1.12, 0], { depth: 0.014, ridge: [-0.02, 0.03, 0.026], curve: 3 }, steel);
      if (!isPlain) {
        shell(head, [[-0.012, 0.018, 0.018], [0, 0.022, 0.022], [0.012, 0.018, 0.018]], trim, { at: [side * 0.102, 0.1, -0.01], turn: [0, 0, Math.PI / 2] });
      }
    }
    plate(head, [[-0.03, -0.045], [0.03, -0.045], [0.046, 0.012], [0.02, 0.032], [-0.02, 0.032], [-0.046, 0.012]], [0, 0.02, 0.098], [0.2, 0, 0], { depth: 0.02, ridge: [-0.02, 0.015, 0.042], curve: 4 }, steel);
  }

  // A deep hood that stands open round the helmet, a collar of cloth, and a cloak down to the calves.
  function addHunter() {
    const { chest, head, hips } = joint;
    batch.add(loft(THREE, [[-0.225, 0.02, 0.03, 0.03, 1], [-0.17, 0.082, 0.05, 0.105, 0.8], [-0.08, 0.126, 0.1, 0.15, 0.85], [0.03, 0.135, 0.105, 0.172, 0.95], [0.1, 0.122, 0.112, 0.176, 1.3], [0.125, 0.112, 0.125, 0.172, 1.3], [0.1, 0.108, 0.112, 0.16, 0.5], [0.02, 0.11, 0.1, 0.15, 0.4]].map(([z, wide, middle, high]) => {
      const ring = [];
      for (let index = 0; index < round; index += 1) {
        const angle = (index / round) * Math.PI * 2;
        // It comes to a soft point over the brow.
        const peak = Math.max(0, Math.sin(angle)) ** 6 * 0.024;
        ring.push([Math.cos(angle) * wide, middle + Math.sin(angle) * high + peak, z + peak * 0.9]);
      }
      return ring;
    }), { tones: [0.8, 0.85, 0.95, 1, 1.25, 1.4, 0.5, 0.35] }), { joint: head, at: [0, -0.012, 0], colour: fabric, worn: 0.4 });
    batch.add(mantle(THREE, { from: Math.PI - 2.75, to: Math.PI + 2.75, top: [0.095, 0.1], foot: [0.255, 0.2], height: 0.17, folds: 7, depth: 0.014, tear: 0.03, columns, rows: 4, random }), { joint: chest, at: [0, 0.485, 0], colour: fabric, worn: 0.4 });
    batch.add(mantle(THREE, { from: Math.PI - 1.35, to: Math.PI + 1.35, top: [0.215, 0.165], foot: [0.36, 0.34], height: 1.22, folds: 6, depth: 0.03, tear: 0.2, columns, rows, random }), { joint: chest, at: [0, 0.38, -0.01], colour: fabric, worn: 0.4, sway: flap });
    // A bright border runs round the cloak's shoulders.
    batch.add(mantle(THREE, { from: Math.PI - 1.38, to: Math.PI + 1.38, top: [0.222, 0.172], foot: [0.232, 0.182], height: 0.045, folds: 0, depth: 0, tear: 0, columns, rows: 1, random }), { joint: chest, at: [0, 0.375, -0.01], colour, worn: 0.3 });
    // A strap across the breast with a knife in it, and a holster on one thigh.
    plate(chest, [[-0.02, -0.18], [0.02, -0.18], [0.02, 0.2], [-0.02, 0.2]], [0, 0.2, 0.185], [-0.05, 0, -0.62], { depth: 0.008, ridge: [-0.1, 0.1, 0.011], curve: 0 }, strap);
    shell(chest, [[-0.085, 0.006, 0.004], [-0.06, 0.015, 0.008], [0.02, 0.016, 0.008], [0.024, 0.026, 0.012], [0.034, 0.026, 0.012], [0.038, 0.011, 0.009], [0.1, 0.012, 0.01]], trim, { at: [0.09, 0.3, 0.2], turn: [0.05, 0, 0.35] });
    shell(hips, [[-0.17, 0.018, 0.024], [-0.15, 0.024, 0.036], [0, 0.026, 0.042], [0.02, 0.018, 0.03]], strap, { at: [0.185, -0.08, 0.0], turn: [0, 0, 0.08] });
  }

  // A long coat, tight at the belt and wide at the foot, open at the front over a pale lining, with two bright borders, a high
  // collar and a glowing band on one arm.
  function addWarlock() {
    const { chest, hips, leftArm } = joint;
    batch.add(mantle(THREE, { from: 0.32, to: Math.PI * 2 - 0.32, top: [0.17, 0.135], foot: [0.37, 0.38], height: 0.95, folds: 10, depth: 0.028, tear: 0.03, columns: finely(kit, 52, 24), rows, random }), { joint: hips, at: [0, 0.05, 0], colour: fabric, worn: 0.35, sway: flap });
    for (const side of [1, -1]) {
      batch.add(cloth(THREE, { top: 0.045, foot: 0.075, height: 0.9, folds: 0.6, depth: 0.012, bow: 0, tear: 0.01, columns: 2, rows, random }), { joint: hips, at: [side * 0.07, 0.05, 0.142], turn: [-0.255, side * 0.3, 0], colour, worn: 0.3, sway: flap });
      // The high collar stands open at the throat.
      plate(chest, [[-0.09, 0], [0.08, -0.03], [0.075, 0.075], [-0.04, 0.13], [-0.1, 0.12]], [side * 0.085, 0.41, -0.005], [0.12, side * 1.25, side * -0.12], { depth: 0.012, ridge: [0.02, 0.08, 0.018], curve: 4 }, fabric);
      batch.add(horn(kit, [side * 0.06, 0.2, 0.02], [side * 0.085, 0.25, -0.02], [side * 0.075, 0.31, -0.08], 0.02), { joint: joint.head, colour: trim });
    }
    batch.add(mantle(THREE, { from: Math.PI - 1.1, to: Math.PI + 1.1, top: [0.19, 0.145], foot: [0.27, 0.27], height: 0.4, folds: 3, depth: 0.012, tear: 0, columns: finely(kit, 16, 8), rows: 5, random }), { joint: hips, at: [0, 0.08, 0], colour: 0x8f8671, worn: 0.5, sway: flap });
    // Short tails of cloth over the breast plate.
    batch.add(mantle(THREE, { from: Math.PI - 2.7, to: Math.PI + 2.7, top: [0.1, 0.1], foot: [0.225, 0.175], height: 0.13, folds: 2, depth: 0.004, tear: 0, columns, rows: 3, random }), { joint: chest, at: [0, 0.47, 0], colour: fabric, worn: 0.35 });
    batch.hoop(0.072, 0.012, 14, { joint: leftArm, at: [0, -0.16, 0], turn: [Math.PI / 2, 0, 0], colour: 0xffd27a, shine: 0.8, worn: 0 });
  }

  // A crest on the helmet, a broad collar of steel, and a mark that hangs from the belt at the front and the back.
  function addTitan() {
    const { chest, head, hips } = joint;
    shell(head, [[-0.13, 0.012, 0.02], [-0.11, 0.018, 0.034], [0.06, 0.018, 0.036], [0.12, 0.01, 0.018]], colour, { at: [0, 0.225, -0.01], turn: [Math.PI / 2 - 0.12, 0, 0] });
    batch.add(loft(THREE, [[0.33, 0.185 * bulk, 0.165], [0.37, 0.19 * bulk, 0.17], [0.455, 0.135, 0.135], [0.46, 0.115, 0.115], [0.4, 0.11, 0.11]].map(([y, wide, deep]) => {
      return oval([0, y, 0.005], wide, deep, round);
    }), { tones: [0.7, 1, 1.35, 0.7, 0.4] }), { joint: chest, colour: steel, worn: 0.4 });
    const wide = finely(kit, 12, 6);
    batch.add(cloth(THREE, { top: 0.2, foot: 0.27, height: 0.72, folds: 2, depth: 0.018, bow: 0, tear: 0.05, columns: wide, rows, random }), { joint: hips, at: [0.09, 0.04, 0.15], turn: [0.02, 0.35, 0], colour: fabric, worn: 0.4, sway: flap });
    batch.add(cloth(THREE, { top: 0.26, foot: 0.36, height: 0.86, folds: 2.4, depth: 0.024, bow: 0, tear: 0.08, columns: wide, rows, random }), { joint: hips, at: [0.02, 0.04, -0.148], turn: [0.07, 0, 0], colour: fabric, worn: 0.4, sway: flap });
    batch.add(cloth(THREE, { top: 0.09, foot: 0.12, height: 0.6, folds: 0.6, depth: 0.01, bow: 0, tear: 0.01, columns: 3, rows, random }), { joint: hips, at: [0.02, 0.04, -0.17], turn: [0.09, 0, 0], colour, worn: 0.3, sway: flap });
    // Plates over the hips.
    for (const side of [1, -1]) {
      plate(hips, [[-0.07, -0.18], [0.07, -0.16], [0.085, 0.02], [-0.085, 0.02]], [side * 0.2, 0.02, 0], [0.05, side * 1.5, 0], { depth: 0.018, ridge: [-0.12, 0, 0.034], curve: 4 }, steel);
    }
  }

  function addArm(side, arm, hand) {
    let sleeve = suit;
    if (kind === "warlock") {
      sleeve = fabric;
    }
    tube(arm, [[side * -0.03, 0.02, 0, 0.064 * thick], [0, -0.05, 0, 0.066 * thick], [0, -0.17, 0, 0.055 * thick], [0, -UPPER_ARM, 0, 0.046 * thick]], sleeve);
    tube(hand, [[0, 0, 0, 0.046 * thick], [0, -0.07, 0, 0.054 * thick], [0, -0.2, 0, 0.041], [0, -FOREARM_LENGTH, 0, 0.034]], sleeve);
    // A gauntlet with a flared cuff, a pad on the elbow, and a plate along the back of it.
    if (kind === "warlock") {
      // A wide sleeve that ends over the glove.
      batch.add(loft(THREE, [[-0.02, 0.058, 0.9], [-0.13, 0.066, 1], [-0.2, 0.076, 1.1], [-0.2, 0.066, 0.4]].map(([y, half]) => {
        return oval([0, y, 0], half, half, thin + 2);
      }).reverse(), { tones: [0.4, 1.1, 1, 0.9] }), { joint: hand, colour: fabric, worn: 0.35 });
      batch.hoop(0.072, 0.007, 12, { joint: hand, at: [0, -0.195, 0], turn: [Math.PI / 2, 0, 0], colour: trim });
    } else {
      shell(hand, [[-0.245, 0.036 * thick, 0.036 * thick], [-0.235, 0.044 * thick, 0.044 * thick], [-0.09, 0.058 * thick, 0.058 * thick], [-0.03, 0.066 * thick, 0.066 * thick], [-0.025, 0.05 * thick, 0.05 * thick]], dark);
    }
    plate(hand, [[-0.034, -0.23], [0.034, -0.23], [0.052, -0.06], [0, 0.03], [-0.052, -0.06]], [side * 0.03 * thick, 0, -0.052 * thick], [0, Math.PI - side * 0.6, 0], { depth: 0.014, ridge: [-0.18, -0.03, 0.03], curve: 6 }, steel);
    addGlove(kit, batch, hand, strap);
    if (kind === "titan") {
      // Great square shoulders: a block that stands out past the arm, a lip along its foot and a second plate under it.
      const place = { at: [side * 0.055, 0.0, 0], turn: [0, 0, side * 0.2] };
      shell(arm, [[-0.09, 0.09, 0.13], [-0.075, 0.108, 0.148], [0.045, 0.105, 0.142], [0.1, 0.075, 0.108], [0.112, 0.05, 0.08]], steel, place);
      shell(arm, [[-0.1, 0.1, 0.14], [-0.094, 0.116, 0.156], [-0.066, 0.116, 0.156], [-0.06, 0.1, 0.14]], colour, place);
      shell(arm, [[-0.19, 0.06, 0.085], [-0.18, 0.074, 0.1], [-0.1, 0.086, 0.115], [-0.09, 0.07, 0.1]], dark, { at: [side * 0.035, 0, 0], turn: [0, 0, side * 0.12] });
    } else if (kind === "hunter") {
      // Light plates that lie over each other down the arm.
      for (const [y, size, tint] of [[-0.12, 0.8, dark], [-0.055, 0.92, steel], [0.015, 1, steel]]) {
        plate(arm, [[-0.07 * size, -0.05], [0, -0.075], [0.07 * size, -0.05], [0.08 * size, 0.02], [0.04, 0.06], [-0.04, 0.06], [-0.08 * size, 0.02]], [side * 0.05, y, 0], [0.12, side * (Math.PI / 2), 0], { depth: 0.014, ridge: [-0.04, 0.03, 0.036], curve: 8 }, tint);
      }
    } else {
      plate(arm, [[-0.075, -0.1], [0, -0.15], [0.075, -0.1], [0.09, 0.02], [0.045, 0.075], [-0.045, 0.075], [-0.09, 0.02]], [side * 0.05, 0.012, 0], [0.1, side * (Math.PI / 2), 0], { depth: 0.016, ridge: [-0.08, 0.03, 0.042], curve: 7 }, steel);
      plate(arm, [[-0.03, -0.055], [0, -0.075], [0.03, -0.055], [0.036, 0.02], [-0.036, 0.02]], [side * 0.094, 0.0, 0], [0.1, side * (Math.PI / 2), 0], { depth: 0.01, ridge: [-0.04, 0, 0.018], curve: 3 }, trim);
    }
  }

  function addLeg(side, leg, shin) {
    tube(leg, [[0, 0.0, 0, 0.092 * thick], [side * 0.005, -0.12, 0.005, 0.088 * thick], [0, -0.3, 0.005, 0.066 * thick], [0, -0.45, 0, 0.055 * thick]], suit);
    // Plates on the front and the outer side of the thigh, with a strap round them.
    plate(leg, [[-0.05, -0.33], [0.05, -0.33], [0.072, -0.12], [0.02, -0.03], [-0.05, -0.05], [-0.07, -0.14]], [side * 0.03, 0, 0.066 * thick], [0.05, side * 0.35, 0], { depth: 0.016, ridge: [-0.28, -0.1, 0.034], curve: 6 }, steel);
    plate(leg, [[-0.045, -0.28], [0.045, -0.28], [0.06, -0.08], [-0.06, -0.08]], [side * 0.076 * thick, 0, -0.005], [0, side * 1.6, 0], { depth: 0.014, ridge: [-0.24, -0.1, 0.028], curve: 6 }, dark);
    tube(leg, [[0, -0.2, 0.004, 0.08 * thick], [0, -0.205, 0.004, 0.09 * thick], [0, -0.228, 0.004, 0.089 * thick], [0, -0.233, 0.004, 0.078 * thick]], strap);
    tube(shin, [[0, 0.0, 0, 0.056 * thick], [0, -0.12, -0.012, 0.064 * thick], [0, -0.3, -0.004, 0.048 * thick], [0, -0.4, 0, 0.046]], suit);
    // The greave goes all the way round, with a plate over the knee and one down the front.
    shell(shin, [[-0.41, 0.05, 0.056], [-0.4, 0.06, 0.068], [-0.2, 0.062 * thick, 0.068 * thick, -0.004], [-0.07, 0.066 * thick, 0.07 * thick, -0.006], [-0.06, 0.052 * thick, 0.055 * thick]], dark);
    plate(shin, [[-0.052, -0.07], [0.052, -0.07], [0.066, 0.02], [0.03, 0.085], [-0.03, 0.085], [-0.066, 0.02]], [0, 0, 0.052 * thick], [-0.1, 0, 0], { depth: 0.02, ridge: [-0.03, 0.04, 0.046], curve: 7 }, steel);
    plate(shin, [[-0.045, -0.39], [0.045, -0.39], [0.066, -0.16], [0.04, -0.075], [-0.04, -0.075], [-0.066, -0.16]], [0, 0, 0.06 * thick], [0.03, 0, 0], { depth: 0.016, ridge: [-0.35, -0.1, 0.034], curve: 6.5 }, steel);
    // The boot: heel, instep and toe on a thick, flat sole, with a cap of steel.
    const turn = [0, side * 0.14, 0];
    batch.add(loft(THREE, [[-0.09, 0.034, 0.06], [-0.065, 0.05, 0.12], [0.02, 0.054, 0.12], [0.1, 0.058, 0.082], [0.165, 0.052, 0.058], [0.2, 0.026, 0.034]].map(([z, wide, high]) => {
      return [[wide, 0.0, z], [wide, high * 0.5, z], [wide * 0.62, high, z], [-wide * 0.62, high, z], [-wide, high * 0.5, z], [-wide, 0.0, z]];
    })), { joint: shin, at: [0, -0.53, 0], turn, size: [thick, 1, 1], colour: dark, worn: 0.3 });
    plate(shin, [[-0.04, -0.03], [0.04, -0.03], [0.052, 0.04], [0.036, 0.09], [-0.036, 0.09], [-0.052, 0.04]], [side * 0.018, -0.468, 0.12], [-1.1, side * 0.14, 0], { depth: 0.012, ridge: [0.0, 0.06, 0.022], curve: 7 }, steel);
  }

  const figure = kit.makeFigure(GUARDIAN_JOINTS, batch.join());
  figure.skinUniforms.wet.value = 0.34;
  figure.skinUniforms.rimColour.value.set(0x173029);
  // A little light of their own, so that their backs, which is most of what one sees, aren't black shapes.
  figure.skinUniforms.fillColour.value.set(0x5e6e68);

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

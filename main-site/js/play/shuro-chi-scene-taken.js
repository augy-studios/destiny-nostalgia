// Shuro Chi: she herself, and the Taken around her (see shuro-chi-scene.js):
//   makeShuro       Shuro Chi: a thin, leaning Techeun, nearly black, in a robe torn to strips whose feet glow
//   makeTaken       "Thrall", "Psion", "Acolyte", "Ogre", "Eye of Riven" (a Captain) or "Phalanx"
//
// Each returns { figure, animate(seconds, options) }. Their skins are the Taken's: near black, with pale
// light that boils along their edges, hands and feet ("ink" in shuro-chi-scene-kit.js; `glow` on a piece
// says how much of that light it holds). Figures look along their own +z, so their left is +x.

import { makeRandom } from "./shuro-chi-scene-paint.js";
import { armour, limb, loft, mantle, oval, streamer } from "./shuro-chi-scene-shapes.js";
import { finely, forSide, horn, numberJoints } from "./shuro-chi-scene-figures.js";

/* ------------------------------------------------------------------ */
/* Shuro Chi                                                            */
/* ------------------------------------------------------------------ */

// How much of her is the Taken's darkness (0 to 1).
const SHURO_INK = 0.86;

const SHURO_JOINTS = [
  { name: "hips", parent: null, at: [0, 0, 0] },
  { name: "chest", parent: "hips", at: [0, 0.12, 0] },
  { name: "head", parent: "chest", at: [0, 0.5, 0.015] },
  { name: "leftArm", parent: "chest", at: [0.15, 0.36, 0] },
  { name: "leftHand", parent: "leftArm", at: [0.03, -0.34, 0] },
  { name: "rightArm", parent: "chest", at: [-0.15, 0.36, 0] },
  { name: "rightHand", parent: "rightArm", at: [-0.03, -0.34, 0] },
  { name: "robe", parent: "hips", at: [0, 0.05, 0] },
  { name: "rags", parent: "chest", at: [0, 0.32, -0.06] },
];

// How far her whole body leans to one side, in radians.
const LEAN = 0.21;

// The strips of her robe, each [angle on the belt, length, width up there, width at the foot, how far the foot stands
// out, how far it's blown to the side, and how far that lifts it]. No two hang alike, and two trail away to her left.
const ROBE_STRIPS = [
  [0.1, 1.22, 0.12, 0.17, 0.12, 0.06, 0], [0.75, 0.84, 0.11, 0.15, 0.24, 0.1, 0], [1.45, 1.3, 0.1, 0.16, 0.3, 0.2, 0.05],
  [2.2, 1.02, 0.12, 0.2, 0.2, 0.12, 0], [3.0, 1.42, 0.13, 0.24, 0.22, 0.05, 0], [3.8, 0.78, 0.12, 0.18, 0.26, -0.08, 0],
  [4.5, 1.16, 0.1, 0.13, 0.34, -0.16, 0.05], [5.2, 0.92, 0.11, 0.19, 0.24, -0.05, 0], [5.8, 1.34, 0.1, 0.12, 0.14, -0.1, 0],
  [0.55, 1.62, 0.08, 0.035, 0.1, 0.62, 0.1], [1.9, 1.5, 0.09, 0.07, 0.2, 0.85, 0.3],
];

// Her. Her hips are at 0, her robe hangs up to 1.6 m below them and the tip of her headdress is 1.2 m above.
export function makeShuro(kit) {
  const { THREE } = kit;
  const random = makeRandom(1802);
  const joint = numberJoints(SHURO_JOINTS);
  const batch = kit.makeBatch(0.5);
  const round = finely(kit, 14, 8);
  const skin = 0x3a4640;
  const dark = 0x100b0d;
  const seam = 0xff3a10;
  function body(owner, rows, colour, options = {}) {
    batch.add(loft(THREE, rows.map(([y, wide, deep, forward = 0]) => {
      return oval([0, y, forward], wide, deep, round);
    }), {}), { joint: owner, colour, worn: 0.5, glow: 0.06, ...options });
  }
  // A narrow body: thin thighs that end inside the robe, small hips, a waist and thin shoulders.
  body(joint.robe, [[-0.62, 0.035, 0.035, 0.02], [-0.4, 0.06, 0.06, 0.01], [-0.12, 0.1, 0.085], [0, 0.11, 0.09]], dark);
  body(joint.hips, [[-0.1, 0.115, 0.095], [0, 0.112, 0.09], [0.12, 0.078, 0.068]], dark);
  body(joint.chest, [[-0.04, 0.076, 0.066], [0.1, 0.092, 0.076], [0.24, 0.125, 0.088], [0.34, 0.135, 0.078], [0.41, 0.075, 0.056], [0.48, 0.036, 0.038]], dark);
  // Her head is bowed. A tall narrow crown of thin blades, no two the same length, hides her face and leans back.
  body(joint.head, [[-0.1, 0.044, 0.046], [-0.04, 0.064, 0.074, 0.012], [0.04, 0.072, 0.094, 0.018], [0.11, 0.064, 0.086, 0.004], [0.17, 0.044, 0.062, -0.014], [0.21, 0.014, 0.02, -0.03]], 0x0c0809);
  for (const [aside, forward, high, back, thick] of [[0, 0.075, 0.44, 0.13, 0.03], [0.034, 0.05, 0.33, 0.12, 0.026], [-0.036, 0.05, 0.5, 0.17, 0.027], [0.055, -0.01, 0.4, 0.2, 0.024], [-0.056, -0.02, 0.27, 0.16, 0.024], [0.014, -0.05, 0.36, 0.25, 0.026], [-0.06, 0.03, 0.18, 0.1, 0.02]]) {
    batch.add(horn(kit, [aside, 0.04, forward], [aside * 1.15, high * 0.42, forward - back * 0.3], [aside * 1.5, high * 0.72, forward - back], thick * 0.7), { joint: joint.head, colour: 0x120c10, glow: 0.05 });
  }
  for (const side of [1, -1]) {
    let name = "left";
    if (side < 0) {
      name = "right";
    }
    const arm = joint[name + "Arm"];
    const hand = joint[name + "Hand"];
    // Torn black cloth over the shoulders, every shred its own length.
    for (let shred = 0; shred < 4; shred += 1) {
      const angle = side * (0.5 + shred * 0.62);
      batch.add(streamer(THREE, { angle, belt: [0.07, 0.05], top: 0.1, foot: 0.06 + random() * 0.05, height: 0.2 + random() * 0.32, spread: 0.06, drift: [side * 0.05, -0.04], lift: 0, folds: 1.5, depth: 0.014, tear: 0.5, columns: 5, rows: 6, random }), { joint: joint.chest, at: [side * 0.09, 0.39, 0], colour: 0x0d090b, worn: 0.6, sway: 0.008, glow: 0.05 });
    }
    // Long thin arms, dark down to the elbow. Below it they're lit from within, and end in a claw.
    batch.add(limb(THREE, [[0, 0.02, 0, 0.038], [side * 0.01, -0.12, 0.004, 0.03], [side * 0.022, -0.26, 0, 0.023], [side * 0.03, -0.34, 0, 0.028]], finely(kit, 9, 6), {}), { joint: arm, colour: dark, worn: 0.6, glow: 0.12 });
    batch.add(limb(THREE, [[0, 0, 0, 0.028], [0, -0.1, 0, 0.032], [0, -0.24, 0, 0.021], [0, -0.34, 0.003, 0.016], [0, -0.38, 0.006, 0.024]], finely(kit, 9, 6), {}), { joint: hand, colour: skin, worn: 0.6, glow: 0.95 });
    for (let finger = 0; finger < 5; finger += 1) {
      const aside = (finger - 2) * 0.015;
      const long = 0.13 - Math.abs(finger - 2) * 0.018;
      batch.add(limb(THREE, [[aside, -0.385, 0.006, 0.009], [aside * 2.1, -0.385 - long * 0.6, 0.032, 0.008], [aside * 2.7, -0.385 - long, 0.024, 0.006], [aside * 2.9, -0.385 - long * 1.35, -0.006, 0.002]], 5, {}), { joint: hand, colour: skin, glow: 1.2 });
    }
    // Rags of a sleeve that hang from the elbow.
    batch.add(streamer(THREE, { angle: side * 0.6, belt: [0.02, 0.02], top: 0.07, foot: 0.05, height: 0.34 + random() * 0.3, spread: 0.03, drift: [side * 0.08, -0.05], lift: 0, folds: 1.5, depth: 0.016, tear: 0.5, columns: 5, rows: 7, random }), { joint: arm, at: [side * 0.02, -0.22, -0.01], colour: dark, worn: 0.6, sway: 0.012, glow: 0.3 });
  }

  // The robe: strips of cloth that lie over each other at the hips and come apart into light at their feet.
  const dissolve = (x, y) => {
    return Math.max(0.03, (-0.74 - y) * 4.6);
  };
  const swing = (x, y) => {
    return Math.max(0, -y - 0.2) * 0.05;
  };
  const rows = finely(kit, 18, 8);
  ROBE_STRIPS.forEach(([angle, height, top, foot, spread, drift, lift], index) => {
    let colour = dark;
    if (index % 4 === 0) {
      // A few are brown, and catch the orange light.
      colour = 0x4a2a18;
    }
    batch.add(streamer(THREE, { angle, belt: [0.108, 0.088], top, foot: foot * 1.25, height, spread: spread * 0.6, drift: [drift * 0.7, -0.06], lift, folds: 1.6, depth: 0.026, tear: 0.36, columns: finely(kit, 11, 6), rows, random }), { joint: joint.robe, at: [0, 0.03 - (index % 3) * 0.02, 0], colour, worn: 0.7, sway: swing, glow: dissolve });
  });
  // Under the strips a long, heavy gown that hides her legs, torn into light at its foot. A short jacket covers her
  // waist, and a cape lies over her shoulders, so that she's one dark shape from the head down.
  const gown = { from: 0, to: Math.PI * 2, tear: 0.34, columns: finely(kit, 40, 20), rows: finely(kit, 16, 8), random };
  batch.add(mantle(THREE, { ...gown, top: [0.125, 0.1], foot: [0.21, 0.18], height: 1.3, folds: 5, depth: 0.02 }), { joint: joint.robe, at: [0, 0.06, 0], colour: 0x2a1712, worn: 0.8, sway: swing, glow: dissolve, shine: 0.1 });
  batch.add(mantle(THREE, { ...gown, top: [0.14, 0.092], foot: [0.128, 0.11], height: 0.56, folds: 4, depth: 0.008, tear: 0.16 }), { joint: joint.chest, at: [0, 0.38, 0], colour: 0x21110e, worn: 0.7, glow: 0.05, shine: 0.1 });
  batch.add(mantle(THREE, { ...gown, top: [0.05, 0.05], foot: [0.2, 0.135], height: 0.27, folds: 4, depth: 0.016, tear: 0.13 }), { joint: joint.chest, at: [0, 0.47, 0], colour: 0x120a0c, worn: 0.7, glow: 0.05 });
  // Two broad panels of brown cloth hang down her front and one down her back. They keep some warm light.
  for (const [angle, wide, height, lean] of [[0.28, 0.13, 1.12, 0.05], [-0.42, 0.11, 0.94, -0.07], [Math.PI - 0.2, 0.17, 1.24, 0.04]]) {
    batch.add(streamer(THREE, { angle, belt: [0.134, 0.108], top: wide * 0.8, foot: wide * 1.35, height, spread: 0.12, drift: [lean, 0], lift: 0, folds: 1.2, depth: 0.014, tear: 0.22, columns: finely(kit, 9, 5), rows, random }), { joint: joint.robe, at: [0, 0.2, 0], colour: 0x6a3318, worn: 0.8, sway: swing, glow: dissolve, shine: 0.3 });
  }
  // Three broken lines of red light where the cloth has split.
  for (const [angle, from, to] of [[0.32, -0.16, -0.46], [5.55, -0.42, -0.7], [2.6, -0.24, -0.6]]) {
    const line = [0, 0.33, 0.66, 1].map((share, index) => {
      const y = from + (to - from) * share;
      const out = 0.03 + y * y * 0.12;
      return [Math.sin(angle) * (0.108 + out) + (index % 2) * 0.012, y, Math.cos(angle) * (0.088 + out), 0.0045 * (1.2 - share)];
    });
    batch.add(limb(THREE, line, 4, {}), { joint: joint.robe, colour: seam, shine: 1.3, worn: 0.6, sway: swing });
  }
  // Wisps of black cloth that stream up and back from her shoulders, as if she hung under water.
  for (let wisp = 0; wisp < 5; wisp += 1) {
    const side = Math.sign(wisp - 2.5);
    batch.add(streamer(THREE, { angle: Math.PI + side * 0.5, belt: [0.05, 0.05], top: 0.05, foot: 0.1 + random() * 0.05, height: 0.45 + random() * 0.55, spread: 0.3 + random() * 0.3, drift: [side * (0.1 + random() * 0.3), -0.2], lift: 0.5 + random() * 0.4, folds: 2, depth: 0.04, tear: 0.5, columns: 5, rows: 9, random }), { joint: joint.rags, colour: 0x080507, worn: 0.5, sway: 0.03, glow: 0.04 });
  }

  const figure = kit.makeFigure(SHURO_JOINTS, batch.join());
  figure.uniforms.ink.value = SHURO_INK;
  figure.uniforms.inkGlow.value.setRGB(0.5, 1.05, 0.86);
  figure.uniforms.rimColour.value.set(0x46279a);
  const palm = new THREE.Vector3();

  // options: { charge (0 to 1: her attack gathers between her hands), pain (0 to 1: hit), free (0 to 1: the Taken's
  // light leaves her at the end) }.
  function animate(seconds, options) {
    const { joints } = figure;
    const { charge, pain, free } = options;
    const slow = Math.sin(seconds * 0.8);
    const lean = LEAN * (1 - free);
    // Her hips swing out to one side, her chest leans over the other, and the robe hangs from that.
    joints.hips.position.x = 0.09 * (1 - free);
    joints.hips.rotation.set(-0.08 + slow * 0.03 - pain * 0.1, Math.sin(seconds * 0.35) * 0.14, lean + Math.sin(seconds * 0.55) * 0.03);
    joints.chest.rotation.set(-0.06 - charge * 0.12 - pain * 0.16 + free * 0.3, 0.16, lean * 0.45 + slow * 0.02);
    joints.head.rotation.set(0.24 - charge * 0.2 + free * 0.2, Math.sin(seconds * 0.5) * 0.2, -lean * 0.8);
    joints.robe.rotation.set(0.05 + Math.sin(seconds * 0.9) * 0.05 + pain * 0.1, 0, -lean * 0.55 + Math.sin(seconds * 0.7) * 0.05);
    joints.rags.rotation.set(Math.sin(seconds * 0.6) * 0.2, Math.sin(seconds * 0.4) * 0.25, 0);
    // One thin arm is held straight up beside her head, the other hangs hooked at her hip. When she gathers her
    // attack that one comes up in front of her, but never as high as the first.
    const calm = 1 - free;
    joints.rightArm.rotation.set((-0.22 - charge * 0.35) * calm, 0, (-2.85 + slow * 0.05 + charge * 0.3) * calm - free * 0.12);
    joints.rightHand.rotation.set(-0.2 - charge * 0.4, 0, (-0.1 + charge * 0.25) * calm);
    joints.leftArm.rotation.set((-0.1 - charge * 0.75) * calm, 0, (0.95 + slow * 0.08 - charge * 0.3) * calm + free * 0.12);
    joints.leftHand.rotation.set((-0.5 - charge * 0.1) * calm, 0, (-1.15 + charge * 0.75) * calm);
    figure.uniforms.ink.value = SHURO_INK * (1 - free);
    figure.settle(seconds);
  }
  // A place between her hands, nearer to the raised one, in the room, once her mesh stands where it should.
  function betweenHands() {
    figure.mesh.updateMatrixWorld();
    const left = palm.set(0, -0.42, 0.02).applyMatrix4(figure.joints.leftHand.matrixWorld).clone();
    const right = palm.set(0, -0.42, 0.02).applyMatrix4(figure.joints.rightHand.matrixWorld);
    return right.lerp(left, 0.14).applyMatrix4(figure.mesh.matrixWorld);
  }
  return { figure, animate, betweenHands };
}

/* ------------------------------------------------------------------ */
/* The Taken                                                            */
/* ------------------------------------------------------------------ */

const TAKEN_JOINTS = [
  { name: "hips", parent: null, at: [0, 0.98, 0] },
  { name: "chest", parent: "hips", at: [0, 0.16, 0] },
  { name: "head", parent: "chest", at: [0, 0.5, 0.05] },
  { name: "leftArm", parent: "chest", at: [0.22, 0.4, 0] },
  { name: "leftHand", parent: "leftArm", at: [0, -0.32, 0] },
  { name: "rightArm", parent: "chest", at: [-0.22, 0.4, 0] },
  { name: "rightHand", parent: "rightArm", at: [0, -0.32, 0] },
  { name: "leftLeg", parent: "hips", at: [0.11, 0, 0] },
  { name: "leftShin", parent: "leftLeg", at: [0, -0.46, 0] },
  { name: "rightLeg", parent: "hips", at: [-0.11, 0, 0] },
  { name: "rightShin", parent: "rightLeg", at: [0, -0.46, 0] },
  { name: "lowLeft", parent: "chest", at: [0.2, 0.18, 0] },
  { name: "lowRight", parent: "chest", at: [-0.2, 0.18, 0] },
];

// How each kind is built, for a body 1.9 m high: how tall it stands in the room, how broad its chest, its
// arms and its legs are, how long its arms are, how far it bends forward, and what it carries.
const KINDS = {
  Thrall: { scale: 0.92, broad: 0.86, arms: 0.9, legs: 0.85, reach: 1.18, bend: 0.62, holds: "claws" },
  Psion: { scale: 0.86, broad: 0.8, arms: 0.8, legs: 0.85, reach: 1, bend: 0.12, holds: "gun" },
  Acolyte: { scale: 1, broad: 0.95, arms: 0.95, legs: 0.95, reach: 1, bend: 0.2, holds: "gun" },
  Ogre: { scale: 1.75, broad: 1.95, arms: 1.9, legs: 1.5, reach: 1.35, bend: 0.55, holds: "claws" },
  "Eye of Riven": { scale: 1.45, broad: 1.3, arms: 1.15, legs: 1.1, reach: 1.05, bend: 0.1, holds: "gun" },
  Phalanx: { scale: 1.3, broad: 1.65, arms: 1.45, legs: 1.8, reach: 1, bend: 0.12, holds: "shield" },
};

// The joined shape of one kind. Make it once and share it.
export function makeTakenShape(kit, name) {
  const { THREE } = kit;
  const kind = KINDS[name];
  const random = makeRandom(name.length * 97);
  const joint = numberJoints(TAKEN_JOINTS);
  const batch = kit.makeBatch(0.6);
  const round = finely(kit, 11, 6);
  const thin = finely(kit, 8, 5);
  const skin = 0x5c646c;
  const plateColour = 0x8a929a;
  const { broad, arms, legs, reach } = kind;
  function body(owner, rows, options = {}) {
    batch.add(loft(THREE, rows.map(([y, wide, deep, forward = 0]) => {
      return oval([0, y, forward], wide, deep, round);
    }), {}), { joint: owner, colour: skin, worn: 0.5, glow: 0.12, ...options });
  }
  function plate(owner, outline, at, turn, ridge, options = {}) {
    batch.add(armour(THREE, outline, { depth: 0.022, ridge, curve: 2 }), { joint: owner, at, turn: [...turn, "YXZ"], colour: plateColour, worn: 0.5, glow: 0.12, ...options });
  }

  body(joint.hips, [[-0.1, 0.1 * broad, 0.09 * broad], [0, 0.14 * broad, 0.11 * broad], [0.14, 0.12 * broad, 0.1 * broad]]);
  body(joint.chest, [[-0.05, 0.12 * broad, 0.1 * broad], [0.12, 0.16 * broad, 0.125 * broad], [0.3, 0.2 * broad, 0.135 * broad], [0.42, 0.15 * broad, 0.11 * broad], [0.5, 0.06 * broad, 0.06 * broad]]);
  plate(joint.chest, [[-0.13 * broad, 0.08], [0, 0], [0.13 * broad, 0.08], [0.18 * broad, 0.3], [0, 0.42], [-0.18 * broad, 0.3]], [0, 0, 0.115 * broad], [-0.08, 0, 0], [0.1, 0.34, 0.07]);

  for (const side of [1, -1]) {
    let word = "left";
    if (side < 0) {
      word = "right";
    }
    const arm = joint[word + "Arm"];
    const hand = joint[word + "Hand"];
    const leg = joint[word + "Leg"];
    const shin = joint[word + "Shin"];
    const out = side * (0.2 * broad - 0.2);
    batch.add(limb(THREE, [[out, 0.02, 0, 0.066 * arms], [out + side * 0.01, -0.14, 0, 0.062 * arms], [out * 0.6, -0.32, 0, 0.046 * arms]], round, {}), { joint: arm, colour: skin, worn: 0.5, glow: 0.4 });
    batch.add(limb(THREE, [[out * 0.6, 0, 0, 0.05 * arms], [out * 0.5, -0.12 * reach, 0, 0.056 * arms], [out * 0.4, -0.32 * reach, 0.01, 0.036 * arms], [out * 0.4, -0.4 * reach, 0.02, 0.046 * arms]], round, {}), { joint: hand, colour: skin, worn: 0.5, glow: 0.95 });
    plate(arm, forSide([[-0.08, -0.12], [0, -0.17], [0.08, -0.12], [0.1, 0.02], [0, 0.11], [-0.1, 0.02]], side), [out + side * 0.05 * arms, 0.02, 0], [0, side * (Math.PI / 2), 0], [-0.08, 0.04, 0.06 * arms]);
    let fingers = 4;
    if (kit.quality === "low") {
      fingers = 3;
    }
    for (let finger = 0; finger < fingers; finger += 1) {
      const aside = (finger - (fingers - 1) / 2) * 0.026 * arms;
      let long = 0.1 * arms;
      if (kind.holds === "claws") {
        long = 0.17 * Math.sqrt(arms);
      }
      const top = -0.4 * reach;
      batch.add(limb(THREE, [[out * 0.4 + aside, top, 0.03, 0.014 * arms], [out * 0.4 + aside * 1.5, top - long * 0.6, 0.06, 0.012 * arms], [out * 0.4 + aside * 1.7, top - long, 0.03, 0.003]], 5, {}), { joint: hand, colour: skin, glow: 1.6 });
    }
    batch.add(limb(THREE, [[0, 0.02, 0, 0.09 * legs], [side * 0.01, -0.16, 0.01, 0.086 * legs], [0, -0.36, 0, 0.06 * legs], [0, -0.46, 0, 0.055 * legs]], round, {}), { joint: leg, colour: skin, worn: 0.5, glow: 0.45 });
    batch.add(limb(THREE, [[0, 0, 0, 0.056 * legs], [0, -0.14, -0.02, 0.064 * legs], [0, -0.34, -0.005, 0.038 * legs], [0, -0.44, 0, 0.042 * legs]], round, {}), { joint: shin, colour: skin, worn: 0.5, glow: 1.2 });
    plate(shin, [[-0.045, -0.3], [0.045, -0.3], [0.065, -0.06], [0, 0.08], [-0.065, -0.06]], [0, 0, 0.045 * legs], [0, 0, 0], [-0.25, 0.03, 0.045]);
    batch.add(loft(THREE, [[-0.09, 0.03, 0.05], [0, 0.055, 0.1], [0.1, 0.055, 0.07], [0.2, 0.03, 0.03]].map(([z, wide, high]) => {
      const across = wide * Math.sqrt(legs);
      return [[across, 0, z], [across * 0.7, high, z], [-across * 0.7, high, z], [-across, 0, z]];
    }), { isFlat: true }), { joint: shin, at: [0, -0.52, 0], turn: [0, side * 0.2, 0], colour: skin, glow: 0.6 });
  }

  addHead(kit, batch, joint, name);

  if (kind.holds === "gun") {
    // A crooked rifle that lies along the right forearm.
    const long = 0.62;
    batch.add(limb(THREE, [[0, -0.36, -0.2, 0.03], [0, -0.38, 0.05, 0.045], [0, -0.36, 0.3, 0.032], [0, -0.35, long, 0.018]], 6, { isFlat: true }), { joint: joint.rightHand, colour: 0x39414a, glow: 0.7 });
    batch.box(0.03, 0.16, 0.07, { joint: joint.rightHand, at: [0, -0.46, 0.12], turn: [0.2, 0, 0], colour: 0x39414a, glow: 0.7 });
    batch.add(horn(kit, [0, -0.33, 0.1], [0, -0.26, 0.16], [0, -0.24, 0.28], 0.02), { joint: joint.rightHand, colour: 0x6a727a });
  }
  if (kind.holds === "shield") {
    // The great dark shield, as high as the Phalanx, bowed, with a ridge and a slot near its top.
    const outline = [[-0.4, -0.72], [0.4, -0.72], [0.52, -0.4], [0.52, 0.44], [0.36, 0.72], [-0.36, 0.72], [-0.52, 0.44], [-0.52, -0.4]];
    // The arm is bent, so the shield leans the other way to stand upright.
    const lean = 0.95;
    const at = [-0.14, -0.37, 0.26];
    function onShield(up, out) {
      return [at[0], at[1] + Math.cos(lean) * up - Math.sin(lean) * out, at[2] + Math.sin(lean) * up + Math.cos(lean) * out];
    }
    batch.add(armour(THREE, outline, { depth: 0.04, ridge: [-0.5, 0.5, 0.12], curve: 0.7, inset: 0.9 }), { joint: joint.leftHand, at, turn: [lean, 0, 0], colour: 0x8a94a0, worn: 0.8, glow: 0.05 });
    for (const [y, wide] of [[0.4, 0.09]]) {
      batch.box(wide * 2, 0.03, 0.05, { joint: joint.leftHand, at: onShield(y, 0.09), turn: [lean, 0, 0], colour: 0x9fe8e0, shine: 0.55, worn: 0.6 });
    }
    // The square pack on its back.
    batch.box(0.42, 0.42, 0.2, { joint: joint.chest, at: [0, 0.28, -0.3], colour: plateColour, worn: 0.5, rough: 0.01 });
  }
  if (name === "Eye of Riven") {
    // A Captain has four arms, a cloak and tall horns of armour.
    for (const [side, low] of [[1, joint.lowLeft], [-1, joint.lowRight]]) {
      batch.add(limb(THREE, [[0, 0, 0, 0.05], [side * 0.12, -0.16, 0.08, 0.045], [side * 0.1, -0.24, 0.26, 0.034], [side * 0.06, -0.22, 0.36, 0.03]], thin, {}), { joint: low, colour: skin, glow: 0.9 });
      for (let finger = 0; finger < 3; finger += 1) {
        batch.add(horn(kit, [side * 0.06, -0.22, 0.36], [side * (0.03 + finger * 0.03), -0.2, 0.42], [side * (0.02 + finger * 0.04), -0.25, 0.48], 0.014), { joint: low, colour: skin, glow: 1.5 });
      }
      batch.add(horn(kit, [side * 0.24, 0.44, 0], [side * 0.36, 0.6, -0.02], [side * 0.36, 0.82, -0.06], 0.07), { joint: joint.chest, colour: plateColour });
    }
    batch.add(mantle(THREE, { from: Math.PI - 1.5, to: Math.PI + 1.5, top: [0.26, 0.18], foot: [0.42, 0.42], height: 1.35, folds: 6, depth: 0.04, tear: 0.4, columns: finely(kit, 26, 12), rows: finely(kit, 9, 5), random }), { joint: joint.chest, at: [0, 0.42, -0.02], colour: 0x39303f, worn: 0.6, sway: 0.02, glow: 0.35 });
  }
  if (name === "Ogre") {
    // A hump of flesh, with tubes that run into its back.
    batch.ball(0.36, 10, { joint: joint.chest, at: [0, 0.38, -0.12], size: [1.15, 0.85, 1], colour: skin, worn: 0.6, glow: 0.4 });
    for (const [x, y] of [[0.2, 0.62], [-0.22, 0.6], [0.04, 0.72]]) {
      batch.add(limb(THREE, [[x, 0.4, -0.3, 0.05], [x * 1.2, y, -0.34, 0.045], [x * 1.1, y + 0.12, -0.2, 0.03]], 6, {}), { joint: joint.chest, colour: 0x39414a, glow: 0.8 });
    }
  }
  if (name === "Thrall" || name === "Acolyte") {
    // Rags round the hips.
    batch.add(mantle(THREE, { from: 0, to: Math.PI * 2, top: [0.13, 0.11], foot: [0.18, 0.17], height: 0.44, folds: 6, depth: 0.02, tear: 0.3, columns: finely(kit, 22, 10), rows: 4, random }), { joint: joint.hips, at: [0, 0.05, 0], colour: 0x3a3d36, worn: 0.6, sway: 0.01, glow: 0.4 });
  }
  return batch.join();
}

// The head of each kind.
function addHead(kit, batch, joint, name) {
  const { THREE } = kit;
  const skin = 0x5c646c;
  const plateColour = 0x8a929a;
  const eye = { joint: joint.head, colour: 0xe8fffb, shine: 2.4, worn: 0 };
  function skull(rows, options = {}) {
    batch.add(loft(THREE, rows.map(([y, wide, deep, forward = 0]) => {
      return oval([0, y, forward], wide, deep, finely(kit, 10, 7));
    }), {}), { joint: joint.head, colour: skin, worn: 0.5, glow: 1.3, ...options });
  }
  if (name === "Thrall") {
    // A bare skull with no eyes, a long jaw and small horns.
    skull([[-0.08, 0.03, 0.05, 0.04], [-0.02, 0.055, 0.085, 0.035], [0.06, 0.075, 0.1, 0.01], [0.14, 0.07, 0.095, -0.01], [0.19, 0.03, 0.05, -0.02]]);
    for (const side of [1, -1]) {
      batch.add(horn(kit, [side * 0.05, 0.14, -0.02], [side * 0.08, 0.2, -0.05], [side * 0.07, 0.27, -0.11], 0.02), { joint: joint.head, colour: plateColour });
    }
  } else if (name === "Psion") {
    // One eye in a tall smooth helmet.
    skull([[-0.06, 0.05, 0.05], [0.02, 0.08, 0.09, 0.01], [0.1, 0.095, 0.11], [0.2, 0.085, 0.1, -0.02], [0.28, 0.05, 0.06, -0.04]], { glow: 0.5 });
    batch.ball(0.034, 7, { ...eye, at: [0, 0.1, 0.105] });
  } else if (name === "Acolyte") {
    // Three eyes under a crest that sweeps back.
    skull([[-0.06, 0.04, 0.06, 0.03], [0.02, 0.075, 0.1, 0.02], [0.1, 0.085, 0.11], [0.18, 0.06, 0.09, -0.02], [0.22, 0.02, 0.04, -0.03]]);
    for (const [x, y] of [[0.035, 0.07], [-0.035, 0.07], [0, 0.115]]) {
      batch.ball(0.014, 5, { ...eye, at: [x, y, 0.108] });
    }
    batch.add(armour(THREE, [[-0.07, 0], [0.07, 0], [0.09, 0.12], [0, 0.26], [-0.09, 0.12]], { depth: 0.014, ridge: [0.02, 0.2, 0.04] }), { joint: joint.head, at: [0, 0.12, 0.05], turn: [-1, 0, 0], colour: plateColour, worn: 0.5, glow: 0.3 });
  } else if (name === "Ogre") {
    // A swollen head that is mostly one great eye.
    skull([[-0.14, 0.1, 0.1, 0.1], [-0.02, 0.2, 0.2, 0.08], [0.12, 0.23, 0.23, 0.03], [0.26, 0.16, 0.18, -0.03], [0.32, 0.06, 0.08, -0.06]], { glow: 0.7 });
    batch.ball(0.1, 10, { ...eye, at: [0, 0.08, 0.22], size: [1.25, 0.8, 0.6], shine: 1.7 });
    for (let tooth = 0; tooth < 6; tooth += 1) {
      const angle = -0.6 + tooth * 0.24;
      batch.add(horn(kit, [Math.sin(angle) * 0.17, -0.06, 0.07 + Math.cos(angle) * 0.17], [Math.sin(angle) * 0.18, -0.11, 0.09 + Math.cos(angle) * 0.18], [Math.sin(angle) * 0.17, -0.17, 0.08 + Math.cos(angle) * 0.17], 0.02), { joint: joint.head, colour: plateColour, glow: 1 });
    }
  } else if (name === "Eye of Riven") {
    // A Captain's helmet: a crest like a crescent moon and four eyes.
    skull([[-0.07, 0.05, 0.07, 0.03], [0.02, 0.08, 0.1, 0.02], [0.1, 0.09, 0.115], [0.18, 0.07, 0.1, -0.01], [0.23, 0.03, 0.05, -0.02]], { glow: 0.6 });
    for (const side of [1, -1]) {
      for (const [x, y] of [[0.028, 0.055], [0.05, 0.095]]) {
        batch.ball(0.015, 5, { ...eye, at: [side * x, y, 0.112] });
      }
      batch.add(horn(kit, [side * 0.05, 0.17, 0.02], [side * 0.17, 0.28, 0], [side * 0.15, 0.46, -0.03], 0.04), { joint: joint.head, colour: plateColour, glow: 0.3 });
    }
  } else {
    // A Phalanx: a squat helmet between its shoulders, with a slit.
    skull([[-0.08, 0.1, 0.11, 0.02], [0, 0.13, 0.14, 0.02], [0.1, 0.13, 0.14, 0.01], [0.17, 0.09, 0.1], [0.2, 0.03, 0.04]], { glow: 0.4 });
    batch.box(0.16, 0.024, 0.04, { ...eye, at: [0, 0.06, 0.145], shine: 1.8 });
    for (const side of [1, -1]) {
      batch.ball(0.13, 7, { joint: joint.chest, at: [side * 0.36, 0.44, 0], size: [1, 0.8, 1], colour: plateColour, worn: 0.5, glow: 0.2 });
    }
  }
}

// One of the Taken. animate options: { walk (0 to 1), offset (seconds, so that no two move alike), slam (0 to 1) }.
export function makeTaken(kit, name, shape) {
  const kind = KINDS[name];
  const figure = kit.makeFigure(TAKEN_JOINTS, shape);
  figure.uniforms.ink.value = 1;
  figure.mesh.scale.setScalar(kind.scale);
  function animate(seconds, options) {
    const { joints } = figure;
    const moment = seconds + options.offset;
    const stride = Math.sin(moment * 7) * options.walk;
    const breath = Math.sin(moment * 1.7);
    // The Taken shudder: a quick twitch now and then.
    const twitch = Math.max(0, Math.sin(moment * 2.3) * Math.sin(moment * 11) - 0.55) * 0.5;
    const { bend } = kind;
    joints.hips.position.y = 0.95 - bend * 0.12 + breath * 0.012 + Math.abs(stride) * 0.04;
    joints.hips.rotation.set(bend * 0.35, stride * 0.15, 0);
    joints.chest.rotation.set(bend * 0.6 + breath * 0.03 + twitch * 0.4, Math.sin(moment * 0.5) * 0.2, twitch * 0.5);
    joints.head.rotation.set(-bend * 0.8 + twitch, Math.sin(moment * 0.8) * 0.35, twitch);
    if (kind.holds === "gun") {
      joints.rightArm.rotation.set(-0.5, 0.1, -0.12);
      joints.rightHand.rotation.set(-1.05, 0.25, 0);
      joints.leftArm.rotation.set(-0.75, 0.25, 0.1);
      joints.leftHand.rotation.set(-0.95, -0.7, 0);
    } else if (kind.holds === "shield") {
      joints.leftArm.rotation.set(-0.55 - options.slam * 0.7, 0, 0);
      joints.leftHand.rotation.set(-0.5, 0, 0);
      joints.rightArm.rotation.set(0.2 - stride * 0.4, 0, -0.35);
      joints.rightHand.rotation.set(-0.7, 0, 0);
    } else {
      const swipe = Math.max(0, Math.sin(moment * 1.3));
      joints.leftArm.rotation.set(-0.35 - swipe * 0.7 - stride * 0.5, 0, 0.35 + breath * 0.05);
      joints.leftHand.rotation.set(-0.65, 0, 0);
      joints.rightArm.rotation.set(-0.25 - (1 - swipe) * 0.45 + stride * 0.5, 0, -0.35 - breath * 0.05);
      joints.rightHand.rotation.set(-0.75, 0, 0);
    }
    joints.lowLeft.rotation.set(breath * 0.1, 0.1, 0);
    joints.lowRight.rotation.set(-breath * 0.1, -0.1, 0);
    joints.leftLeg.rotation.set(stride * 0.75 - bend * 0.55 - 0.08, 0, 0.1);
    joints.rightLeg.rotation.set(-stride * 0.75 - bend * 0.15 + 0.1, 0, -0.1);
    joints.leftShin.rotation.x = 0.15 + bend * 0.75 + Math.max(0, -stride) * 0.9;
    joints.rightShin.rotation.x = 0.1 + bend * 0.5 + Math.max(0, stride) * 0.9;
    figure.settle(seconds);
  }
  return { figure, animate, high: kind.scale * 1.85 };
}

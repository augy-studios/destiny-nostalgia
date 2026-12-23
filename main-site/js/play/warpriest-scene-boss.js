// Warpriest: the Warpriest himself (see warpriest-scene.js), a huge Hive Knight bent under his own armour.
//
// He is built 2 m tall, looks along +z (so his left is +x) and is made of four things, each with a surface of its own:
//   bone     every plate, cut and carved, with edges worn pale
//   gun      the two solid jaws his right arm ends in, dark metal grown over with bone
//   sinew    the bare muscle between the plates
//   rag      the ribbons on his shoulders, the cape and the rags at his belt
// The large pieces were modelled beforehand, in scripts/warpriest-clay/bones.mjs. The small ones are made here, with the tools in
// warpriest-scene-sculpt.js. Which plate shows which carving is in warpriest-scene-armour.js.

import { ARMOUR_CELLS } from "./warpriest-scene-armour.js";
import { addGun } from "./warpriest-scene-gun.js";
import { makeRandom } from "./warpriest-scene-paint.js";
import { sculpt, shield, spike, turnedOver } from "./warpriest-scene-sculpt.js";
import { cloth, limb, mantle, ribbon } from "./warpriest-scene-shapes.js";

const JOINTS = [
  { name: "hips", parent: null, at: [0, 0.9, 0] },
  { name: "chest", parent: "hips", at: [0, 0.16, 0] },
  { name: "head", parent: "chest", at: [0, 0.45, 0.19] },
  { name: "leftArm", parent: "chest", at: [0.4, 0.34, 0] },
  { name: "leftHand", parent: "leftArm", at: [0.02, -0.37, 0] },
  { name: "rightArm", parent: "chest", at: [-0.4, 0.34, 0] },
  { name: "rightHand", parent: "rightArm", at: [-0.02, -0.34, 0] },
  { name: "leftLeg", parent: "hips", at: [0.19, 0, 0] },
  { name: "leftShin", parent: "leftLeg", at: [0, -0.47, 0] },
  { name: "leftFoot", parent: "leftShin", at: [0, -0.44, 0] },
  { name: "rightLeg", parent: "hips", at: [-0.19, 0, 0] },
  { name: "rightShin", parent: "rightLeg", at: [0, -0.47, 0] },
  { name: "rightFoot", parent: "rightShin", at: [0, -0.44, 0] },
  { name: "leftShoulder", parent: "chest", at: [0.44, 0.35, -0.01] },
  { name: "rightShoulder", parent: "chest", at: [-0.44, 0.35, -0.01] },
  { name: "leftRibbon", parent: "leftShoulder", at: [0.16, 0.25, 0.0] },
  { name: "rightRibbon", parent: "rightShoulder", at: [-0.16, 0.25, 0.0] },
  { name: "cape", parent: "chest", at: [0, 0.4, -0.06] },
];
const JOINT = {};
JOINTS.forEach((joint, index) => {
  JOINT[joint.name] = index;
});

const BONE = 0x605f7b;
const DARK_BONE = 0x35334f;
const KNEE_BONE = 0x504f5e;
const BOOT = 0x20202f;
const COLLAR = 0x77748a;
const FLESH = 0xa8321f;
const DARK_FLESH = 0x4a1712;
const BELLY = 0x8a3a26;

// How steeply the horns on his shoulders stand up.
const HORN_LEAN = 1.12;
// How far along his forearm the light in his gun burns.
const GUN_LIGHT = -0.3;
// The parts of his legs, and how high his ankles are over the floor.
const THIGH_LENGTH = 0.47;
const SHIN_LENGTH = 0.44;
const ANKLE = 0.076;
// Where his feet stand: wide apart, his left one forward.
const STANCE = { left: [0.4, 0.2], right: [-0.42, -0.1] };

// The outlines of his smaller plates as seen from their front, for his left side, against the clock.
const BACK = [[0, -0.2], [0.2, -0.1], [0.34, 0.1], [0.36, 0.34], [0.2, 0.44], [0, 0.47], [-0.2, 0.44], [-0.36, 0.34], [-0.34, 0.1], [-0.2, -0.1]];
const THIGH_BACK = [[0.0, -0.4], [0.12, -0.33], [0.19, -0.16], [0.17, 0.02], [0.07, 0.19], [0.0, 0.27], [-0.08, 0.15], [-0.14, -0.06], [-0.11, -0.31]];
const SKIRT = [[-0.02, -0.33], [0.09, -0.22], [0.14, -0.03], [0.1, 0.1], [-0.08, 0.11], [-0.13, -0.02], [-0.1, -0.2]];
const FOREARM_BACK = [[-0.04, -0.33], [0.05, -0.32], [0.13, -0.13], [0.17, 0.08], [0.16, 0.27], [0.05, 0.16], [-0.07, 0.07], [-0.11, -0.1]];

// Makes him, and awaits rest() between his parts. Returns { figure, animate(seconds, options), lightPlace() }.
export async function makeWarpriest(kit, rest) {
  const { THREE, noise, quality } = kit;
  const random = makeRandom(1337);
  const cells = ARMOUR_CELLS;
  const bone = kit.makeBatch(0.55);
  const gun = kit.makeBatch(0.55);
  const sinew = kit.makeBatch(0.34);
  const rag = kit.makeBatch(1);
  const isPlain = quality === "low";
  const isFine = quality === "high";
  // How many extra places go along the sides of a plate, and of a solid.
  let finely = 0;
  let detail = 1;
  let around = 1;
  if (isFine) {
    finely = 1;
    detail = 2;
    around = 2;
  } else if (isPlain) {
    detail = 0;
    around = 0;
  }
  // Plates that lie behind the others need fewer places.
  const behind = Math.max(0, detail - 1);
  let limbSides = 6;
  if (isFine) {
    limbSides = 14;
  } else if (isPlain) {
    limbSides = 4;
  }

  // Adds a shape modelled for his left side (1), or turned over for his right one (-1).
  function put(batch, side, shape, settings) {
    const placed = Object.assign({ at: [0, 0, 0], turn: [0, 0, 0, "YXZ"], worn: 0.22, keepsMap: true }, settings);
    if (side < 0) {
      turnedOver(shape);
      placed.at = [-placed.at[0], placed.at[1], placed.at[2]];
      placed.turn = [placed.turn[0], -placed.turn[1], -placed.turn[2], "YXZ"];
    }
    batch.add(shape, placed);
  }
  function plate(outline, options) {
    return shield(THREE, outline, Object.assign({ finely, detail, noise, cell: cells.plate, wear: 0.7 }, options));
  }
  function solid(rings, options) {
    let along = 1;
    if (isPlain) {
      along = 0;
    }
    return sculpt(THREE, rings, Object.assign({ around, along, noise, cell: cells.bone }, options));
  }
  function thorn(from, by, to, radius, options) {
    let sides = 7;
    let steps = 5;
    if (isPlain) {
      sides = 3;
      steps = 1;
    } else if (!isFine) {
      sides = 5;
      steps = 2;
    }
    return spike(THREE, from, by, to, radius, Object.assign({ sides, steps, cell: cells.bone }, options));
  }
  function muscle(joint, side, points, colour) {
    sinew.add(limb(THREE, points.map(([x, y, z, radius]) => {
      return [x * side, y, z, radius];
    }), limbSides, {}), { joint, colour, worn: 0.5 });
  }

  addHead();
  await rest();
  addTrunk();
  await rest();
  addCollar();
  await rest();
  for (const side of [1, -1]) {
    let name = "left";
    if (side < 0) {
      name = "right";
    }
    addShoulder(side, JOINT[name + "Shoulder"]);
    addArm(side, JOINT[name + "Arm"], JOINT[name + "Hand"]);
    await rest();
    addLeg(side, JOINT[name + "Leg"], JOINT[name + "Shin"], JOINT[name + "Foot"]);
    await rest();
  }
  addGun(THREE, gun, { joint: JOINT.rightHand, isPlain });
  addCloth();
  await rest();

  function addHead() {
    const joint = JOINT.head;
    put(bone, 1, kit.clay("head"), { joint, colour: BONE });
    put(bone, 1, kit.clay("tusks"), { joint, colour: BONE });
    // What is left of his face is dark, raw flesh.
    sinew.ball(0.13, 8, { joint, at: [0, 0.07, 0.07], size: [1.25, 1, 1.2], colour: 0x150506, worn: 0.2 });
  }

  function addTrunk() {
    const { chest, hips } = JOINT;
    // Muscle from the hips to the neck, bent forwards at the top.
    for (const [owner, colour, points] of [
      [chest, DARK_FLESH, [[-0.14, 0.18, 0.15, 0], [0.02, 0.22, 0.17, 0], [0.2, 0.31, 0.21, 0], [0.36, 0.34, 0.21, 0.01], [0.47, 0.26, 0.2, 0.03], [0.56, 0.17, 0.15, 0.06]]],
      [hips, BELLY, [[-0.17, 0.12, 0.12, 0], [-0.06, 0.21, 0.17, 0.01], [0.08, 0.21, 0.185, 0.02], [0.2, 0.19, 0.16, 0]]],
    ]) {
      sinew.add(limbOf(points), { joint: owner, colour, worn: 0.6 });
    }
    // Cords stand out on his belly, over his breast and up his neck, and two bow out from his crotch to his thighs.
    for (const side of [1, -1]) {
      muscle(hips, side, [[0.03, -0.12, 0.14, 0.03], [0.06, 0.02, 0.19, 0.05], [0.05, 0.17, 0.17, 0.04]], 0x9c452f);
      muscle(hips, side, [[0.1, -0.09, 0.1, 0.024], [0.145, 0.04, 0.16, 0.044], [0.135, 0.18, 0.15, 0.036]], 0x7c2f20);
      muscle(hips, side, [[0.02, -0.17, 0.13, 0.024], [0.09, -0.24, 0.12, 0.026], [0.17, -0.23, 0.08, 0.024], [0.22, -0.16, 0.03, 0.02]], 0x6d3a22);
      muscle(chest, side, [[0.04, 0.24, 0.2, 0.05], [0.07, 0.36, 0.22, 0.07], [0.05, 0.52, 0.2, 0.05]], 0x9a4a34);
      muscle(chest, side, [[0.15, 0.3, 0.17, 0.045], [0.16, 0.42, 0.18, 0.06], [0.1, 0.56, 0.14, 0.04]], 0x7c2c1d);
      muscle(chest, side, [[0.25, 0.42, 0.14, 0.04], [0.31, 0.3, 0.15, 0.05], [0.31, 0.16, 0.11, 0.04]], 0x8a3020);
    }
    put(bone, 1, kit.clay("breast"), { joint: chest, at: [0, -0.02, 0], turn: [-0.04, 0, 0, "YXZ"], colour: BONE });
    for (const side of [1, -1]) {
      // Plates hang from his belt and lie over each other.
      put(bone, side, plate(SKIRT, { ridge: [-0.12, 0.03, 0.05, 0.01], curve: 3, cell: cells.plate }), { joint: hips, at: [0.215, 0.05, 0.1], turn: [0.24, 0.8, 0.2, "YXZ"], colour: BONE });
      put(bone, side, plate(SKIRT, { detail: behind, ridge: [-0.12, 0.03, 0.05, 0.01], curve: 3, cell: cells.ribs }), { joint: hips, at: [0.255, 0.05, -0.06], turn: [0.14, 1.75, 0.05, "YXZ"], colour: DARK_BONE });
      put(bone, side, plate(SKIRT, { detail: behind, ridge: [-0.12, 0.03, 0.05, 0.01], curve: 3, cell: cells.bone }), { joint: hips, at: [0.12, 0.04, -0.17], turn: [0.1, 2.8, 0, "YXZ"], colour: DARK_BONE });
    }
    put(bone, 1, plate(BACK, { depth: 0.034, ridge: [-0.05, 0.36, 0.11, 0], curve: 1.3, dome: 0.4, cell: cells.bone }), { joint: chest, at: [0, 0.02, -0.2], turn: [0.16, Math.PI, 0, "YXZ"], colour: DARK_BONE });
    sinew.ball(0.016, 5, { joint: hips, at: [-0.15, 0.1, 0.2], colour: 0x9fdcff, shine: 3, worn: 0 });
  }

  // A trunk of muscle through ovals, each [height, half width, half depth, how far forward].
  function limbOf(points) {
    const rings = points.map(([y, wide, deep, forward]) => {
      return [0, 1, 2, 3, 4, 5, 6, 7].map((index) => {
        const angle = (index / 8) * Math.PI * 2;
        return [Math.cos(angle) * wide, y, Math.sin(angle) * deep + forward];
      });
    });
    const shape = solid(rings, { soft: 1, around: 0, bevel: 0.03, rough: 0.02, wear: 0 });
    delete shape.userData.wear;
    return shape;
  }

  // The bones of his neck: two rows on each side that run from behind his skull down over his breast and meet in a point.
  function addCollar() {
    const joint = JOINT.chest;
    let count = 10;
    if (isFine) {
      count = 14;
    } else if (isPlain) {
      count = 7;
    }
    const first = kit.clay("vertebra");
    for (const side of [1, -1]) {
      for (const [reach, size] of [[0, 1], [0.066, 1.08]]) {
        const line = new THREE.CatmullRomCurve3([[0.14 + reach * 0.3, 0.6, -0.12], [0.255 + reach * 0.9, 0.55, 0.04], [0.275 + reach, 0.44, 0.19], [0.2 + reach, 0.32, 0.265], [0.04 + reach * 0.55, 0.23 - reach * 0.4, 0.3]].map((place) => {
          return new THREE.Vector3(...place);
        }));
        for (let index = 0; index < count; index += 1) {
          const spot = line.getPoint((index + 0.5) / count);
          const along = line.getTangent((index + 0.5) / count);
          const shape = first.clone();
          shape.userData = { tones: first.userData.tones.slice(), wear: first.userData.wear.map((worn) => {
            return worn * 0.72;
          }) };
          const grown = size * (0.94 + random() * 0.14) * (10.5 / count + 0.12);
          // Each lies across the row and leans over the next one.
          const outwards = Math.atan2(spot.x, spot.z + 0.05);
          const lean = Math.atan2(along.y, Math.hypot(along.x, along.z));
          put(bone, side, shape, { joint, at: [spot.x, spot.y, spot.z], turn: [(random() - 0.5) * 0.2 - 0.2, outwards, 1.57 + lean + (random() - 0.5) * 0.16, "YXZ"], size: [1.28, grown, 1.3], colour: COLLAR, worn: 0.3 });
        }
      }
    }
    first.dispose();
  }

  // A shoulder. A claw holds a ring round its horn, and the ribbons are tied to that. Spikes stand along the back of his
  // right one.
  function addShoulder(side, joint) {
    put(bone, side, kit.clay("shoulder"), { joint, colour: BONE });
    // The plate his arm comes out from under.
    put(bone, side, plate([[-0.14, -0.22], [0.06, -0.3], [0.2, -0.16], [0.19, 0.06], [-0.1, 0.08]], { detail: behind, ridge: [-0.14, 0, 0.07, 0.05], curve: 2.2, cell: cells.bone }), { joint, at: [0.05, -0.12, -0.02], turn: [0.1, 0.9, 0.2, "YXZ"], colour: DARK_BONE });
    if (side < 0) {
      for (const [x, z, tall, radius] of [[-0.06, -0.02, 0.2, 0.062], [0.12, -0.01, 0.17, 0.055]]) {
        put(bone, side, thorn([x, 0.17 + x * 0.3, z], [x + 0.01, 0.2 + x * 0.3 + tall * 0.55, z - 0.01], [x - 0.02, 0.2 + x * 0.3 + tall, z - 0.03], radius, { flat: 0.75, steps: 4 }), { joint, colour: BONE });
      }
    }
    let hoopSides = 12;
    if (isPlain) {
      hoopSides = 7;
    }
    for (const [x, y, radius, thick] of [[0.14, 0.265, 0.108, 0.021], [0.18, 0.345, 0.074, 0.016]]) {
      const ring = { joint, at: [x, y, 0], turn: [0, 0, HORN_LEAN, "YXZ"] };
      const hoop = new THREE.TorusGeometry(radius, thick, 6, hoopSides);
      hoop.rotateY(Math.PI / 2);
      bone.add(hoop, { joint, at: [x * side, y, 0], turn: [0, 0, HORN_LEAN * side, "YXZ"], colour: 0x55527c });
      const claws = [[1, 0], [-0.5, 0.87], [-0.5, -0.87]];
      if (isPlain) {
        claws.length = 1;
      }
      for (const [up, ahead] of claws) {
        put(bone, side, thorn([-0.035, up * radius * 0.9, ahead * radius * 0.9], [0.03, up * radius * 1.25, ahead * radius * 1.25], [0.085 + thick, up * radius * 1.12, ahead * radius * 1.12], thick * 1.7, { flat: 0.75, steps: 3 }), Object.assign({ colour: 0x5d5988 }, ring));
      }
    }
  }

  function addArm(side, arm, hand) {
    // Bare red muscle in three bellies, and a dark elbow.
    muscle(arm, side, [[0, 0.04, 0, 0.09], [0.03, -0.09, 0.015, 0.125], [0.03, -0.22, 0.005, 0.105], [0.02, -0.34, 0, 0.074]], FLESH);
    muscle(arm, side, [[-0.02, 0.0, 0.06, 0.04], [0.0, -0.12, 0.105, 0.056], [0.015, -0.27, 0.065, 0.036]], 0xb0422c);
    if (!isPlain) {
      muscle(arm, side, [[0.08, 0.0, 0.03, 0.04], [0.12, -0.12, 0.03, 0.05], [0.07, -0.27, 0.02, 0.034]], 0x8c2619);
    }
    // His right arm ends inside the gun.
    let below = [[0, -0.2, 0, 0.05]];
    if (side > 0) {
      below = [[0, -0.32, 0.01, 0.054]];
    }
    muscle(hand, side, [[0, 0.03, 0, 0.078], [0.01, -0.09, 0, 0.09], [0, -0.17, 0, 0.066]].concat(below), 0x74211a);
    put(bone, side, plate([[-0.07, -0.08], [0.07, -0.08], [0.085, 0.05], [0, 0.11], [-0.085, 0.05]], { detail: behind, ridge: [-0.02, 0.04, 0.05, 0], curve: 4, cell: cells.holes }), { joint: hand, at: [0.02, 0.02, -0.06], turn: [-0.1, Math.PI - 0.3, 0, "YXZ"], colour: DARK_BONE });
    if (side < 0) {
      return;
    }
    put(bone, side, kit.clay("forearm"), { joint: hand, at: [0.03, -0.02, 0.0], turn: [0.05, 0.85, 0.06, "YXZ"], colour: BONE });
    put(bone, side, plate(FOREARM_BACK, { detail: behind, ridge: [-0.2, 0.1, 0.05, 0.02], curve: 3.4, cell: cells.bone }), { joint: hand, at: [0.03, -0.04, -0.07], turn: [0.05, 2.5, 0.05, "YXZ"], size: [0.85, 0.85, 0.85], colour: DARK_BONE });
    // Three thick fingers and a thumb, bent, each under two plates of its own.
    muscle(hand, side, [[0, -0.3, 0.01, 0.056], [0, -0.37, 0.02, 0.074], [0, -0.42, 0.035, 0.05]], 0x7a2016);
    for (const [aside, forward, size] of [[-0.055, 0.045, 0.95], [0, 0.06, 1.05], [0.055, 0.045, 0.95], [-0.075, -0.02, 0.8]]) {
      muscle(hand, side, [[aside * 0.8, -0.36, forward * 0.7, 0.034 * size], [aside, -0.45, forward + 0.035, 0.034 * size], [aside, -0.5, forward - 0.02, 0.028 * size]], FLESH);
      put(bone, side, plate([[-0.03, -0.05], [0.03, -0.05], [0.036, 0.03], [0, 0.055], [-0.036, 0.03]], { depth: 0.014, rim: 0.004, finely: 0, detail: 0, ridge: [-0.02, 0.02, 0.025, 0], curve: 9, wear: 0.45, cell: cells.plate }), { joint: hand, at: [aside, -0.4, forward + 0.045], turn: [-0.5, aside * 5, 0, "YXZ"], colour: BONE });
      put(bone, side, thorn([aside, -0.46, forward + 0.05], [aside, -0.53, forward + 0.035], [aside * 0.9, -0.54, forward - 0.05], 0.03 * size, { flat: 0.8 }), { joint: hand, colour: KNEE_BONE });
    }
  }

  function addLeg(side, leg, shin, foot) {
    muscle(leg, side, [[0, 0.04, 0, 0.12], [0.01, -0.12, 0, 0.142], [0.01, -0.32, 0, 0.105], [0, -0.47, 0, 0.085]], DARK_FLESH);
    // The inside of his thigh is bare.
    muscle(leg, side, [[-0.06, -0.02, 0.05, 0.05], [-0.09, -0.16, 0.05, 0.062], [-0.05, -0.34, 0.03, 0.045]], 0x8c3322);
    muscle(shin, side, [[0, 0.02, 0, 0.088], [0, -0.13, -0.02, 0.09], [0, -0.3, -0.0, 0.07], [0, -0.44, 0, 0.056]], DARK_FLESH);
    put(bone, side, kit.clay("thigh"), { joint: leg, at: [0.045, 0.0, 0.0], turn: [0.02, 0.36, 0.02, "YXZ"], size: [1.1, 1.08, 1.08], colour: BONE });
    put(bone, side, plate(THIGH_BACK, { detail: behind, depth: 0.03, ridge: [-0.24, 0.1, 0.07, 0], curve: 3.6, cell: cells.bone }), { joint: leg, at: [0.05, -0.05, -0.075], turn: [0.02, 2.5, 0, "YXZ"], size: [0.9, 0.86, 0.9], colour: DARK_BONE });
    // Two rows of thorns down its outer side.
    let thornRows = 2;
    if (isPlain) {
      thornRows = 1;
    }
    for (let row = 0; row < thornRows; row += 1) {
      for (let index = 0; index < 4; index += 1) {
        const y = 0.09 - index * 0.075 - row * 0.035;
        const x = 0.2 - row * 0.05 - Math.abs(index - 1.5) * 0.006;
        const z = 0.055 + row * 0.055;
        put(bone, side, thorn([x - 0.02, y, z - 0.02], [x + 0.025, y + 0.004, z + 0.016], [x + 0.05, y + 0.028, z + 0.022], 0.019), { joint: leg, colour: DARK_BONE });
      }
    }
    put(bone, side, kit.clay("knee"), { joint: shin, at: [0, 0.03, 0.05], turn: [-0.16, 0.1, 0, "YXZ"], size: [1.12, 1.12, 1.1], colour: KNEE_BONE });
    put(bone, side, kit.clay("shin"), { joint: shin, at: [0, -0.03, 0], turn: [0, 0.14, 0, "YXZ"], colour: BONE });
    put(bone, side, kit.clay("boot"), { joint: foot, colour: BOOT });
  }

  // Red ribbons knotted to the rings of his shoulders, the wide, torn cape behind his legs, and rags at his belt.
  function addCloth() {
    let rows = 12;
    let columns = 5;
    if (isFine) {
      rows = 20;
      columns = 8;
    } else if (isPlain) {
      rows = 7;
      columns = 3;
    }
    function swing(x, y) {
      return Math.max(0, -y) * 0.07;
    }
    for (const [owner, side] of [[JOINT.leftRibbon, 1], [JOINT.rightRibbon, -1]]) {
      for (const [forward, long, wide, turn, twist, out] of [[0.075, 1.02, 0.12, 0.25, 0.9, 0.12], [-0.05, 1.18, 0.11, -0.4, -1.5, 0.2], [0.0, 0.7, 0.1, 0.9, 1.9, 0.05]]) {
        if (isPlain && long < 0.8) {
          continue;
        }
        rag.add(ribbon(THREE, { height: long, wide, twist, out: out * side, ahead: forward * 0.8, columns, rows, random }), { joint: owner, at: [side * 0.02, -0.05, forward], turn: [0, turn * side, 0], colour: 0xe01c30, worn: 0.18, sway: swing, keepsMap: true });
      }
      // The knot.
      sinew.ball(0.045, 5, { joint: owner, at: [side * 0.01, -0.06, 0.05], size: [0.8, 1, 1.1], colour: 0x9c1020, worn: 0.3 });
    }
    rag.add(mantle(THREE, { from: Math.PI - 1.35, to: Math.PI + 1.35, top: [0.36, 0.2], foot: [0.74, 0.5], height: 1.5, folds: 5, depth: 0.05, tear: 0.22, columns: columns * 6, rows, random }), { joint: JOINT.cape, colour: 0xa01526, worn: 0.35, keepsMap: true, sway: (x, y) => {
      return Math.max(0, 0.1 - y) * 0.045;
    } });
    for (const [aside, forward, turn, long] of [[0.25, -0.02, 1.5, 0.62], [-0.25, -0.02, -1.5, 0.58]]) {
      rag.add(cloth(THREE, { top: 0.15, foot: 0.21, height: long, folds: 2, depth: 0.022, bow: 0, tear: 0.12, columns, rows, random }), { joint: JOINT.hips, at: [aside, 0.02, forward], turn: [0.02, turn, 0], colour: 0x7a1220, worn: 0.4, keepsMap: true, sway: 0.01 });
    }
  }

  const armourShape = bone.join();
  await rest();
  const figure = kit.makeFigure(JOINTS, armourShape, "armour", [
    { shape: gun.join(), surface: "armour" }, { shape: sinew.join(), surface: "sinew" }, { shape: rag.join(), surface: "rag", options: { alphaTest: 0.5 } },
  ]);
  const [gunPart, sinewPart, ragPart] = figure.parts;
  gunPart.skinUniforms.wet.value = 0.07;
  figure.uniforms.wornColour.value.set(0x8c89ab);
  figure.uniforms.wornMost.value = 0.2;
  // The cold light of his own gun on every edge of him.
  for (const [skin, rim, colour, fill] of [[figure.skinUniforms, 0x1f2a50, 0xdcd0f4, 1.5], [gunPart.skinUniforms, 0x182860, 0xd8d6d8, 0.5], [sinewPart.skinUniforms, 0x140a10, 0xffd8d0, 0.6], [ragPart.skinUniforms, 0x240409, 0xffd8d0, 0.42]]) {
    skin.rimColour.value.set(rim);
    skin.fillColour.value.set(colour).multiplyScalar(fill);
  }
  const heart = new THREE.Vector3();
  const lean = new THREE.Quaternion();
  const motes = addMotes();
  const footing = addFooting();

  // Green motes drift up out of the hollow of his neck and past his head. Each one is a soft point that starts again when it
  // has gone out. Their places are worked out on the graphics card.
  function addMotes() {
    let count = 84;
    if (isPlain) {
      count = 40;
    } else if (isFine) {
      count = 100;
    }
    const starts = new Float32Array(count * 3);
    const seeds = new Float32Array(count * 3);
    for (let mote = 0; mote < count; mote += 1) {
      const angle = (random() - 0.5) * 3.6;
      const out = 0.12 + random() * 0.24;
      starts.set([Math.sin(angle) * out, 1.28 + random() * 0.2, 0.42 + Math.cos(angle) * out * 0.8], mote * 3);
      seeds.set([random(), random(), random()], mote * 3);
    }
    const shape = kit.own(new THREE.BufferGeometry());
    shape.setAttribute("position", new THREE.BufferAttribute(starts, 3));
    shape.setAttribute("seed", new THREE.BufferAttribute(seeds, 3));
    const strength = { value: 1 };
    const material = kit.own(new THREE.ShaderMaterial({
      uniforms: { moment: figure.uniforms.moment, strength },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec3 seed; uniform float moment; varying float glow;
        void main() {
          float life = fract(moment * (0.05 + seed.x * 0.07) + seed.y);
          vec3 at = position;
          at.y += life * (0.35 + seed.z * 0.75);
          at.x += sin(moment * 0.7 + seed.x * 40.0) * 0.05 + (seed.z - 0.5) * life * 0.5;
          at.z += cos(moment * 0.6 + seed.y * 40.0) * 0.05 + life * 0.1;
          glow = smoothstep(0.0, 0.12, life) * smoothstep(1.0, 0.5, life) * (0.25 + 0.75 * seed.x * seed.x);
          vec4 seen = modelViewMatrix * vec4(at, 1.0);
          gl_Position = projectionMatrix * seen;
          gl_PointSize = clamp((0.045 + 0.13 * pow(seed.y, 5.0)) * projectionMatrix[1][1] * 420.0 / -seen.z, 1.5, 46.0);
        }`,
      fragmentShader: `uniform float strength; varying float glow;
        void main() {
          float away = length(gl_PointCoord - 0.5) * 2.0;
          float soft = exp(-away * away * 5.0) * 0.55 + smoothstep(0.34, 0.0, away);
          gl_FragColor = vec4(mix(vec3(0.05, 0.75, 0.5), vec3(0.75, 1.0, 0.9), smoothstep(0.4, 0.0, away)) * soft * glow * strength, 1.0);
        }`,
    }));
    const points = new THREE.Points(shape, material);
    points.frustumCulled = false;
    points.renderOrder = 6;
    figure.mesh.add(points);
    return { strength };
  }

  // Dark patches on the floor under his feet, so that he stands on it.
  function addFooting() {
    const batch = kit.makeBatch(1);
    for (const [x, z, wide, long] of [[STANCE.left[0], STANCE.left[1] + 0.06, 0.56, 0.78], [STANCE.right[0], STANCE.right[1] + 0.06, 0.56, 0.78], [0, 0, 1.7, 1.2]]) {
      batch.add(new THREE.PlaneGeometry(wide, long), { at: [x, 0.012 + wide * 0.002, z], turn: [-Math.PI / 2, 0, 0], colour: 0x000000, keepsMap: true });
    }
    const material = kit.own(new THREE.MeshBasicMaterial({ map: kit.textures.dot, color: 0x000000, transparent: true, opacity: 0.85, depthWrite: false }));
    const mesh = new THREE.Mesh(batch.join(), material);
    mesh.renderOrder = 1;
    figure.mesh.add(mesh);
    return material;
  }

  // The shoulders follow the arms a little of the way, and what hangs from them hangs straight down however he bends.
  function settleShoulders() {
    const { joints } = figure;
    for (const [side, tilt] of [["left", -0.24], ["right", 0.24]]) {
      const arm = joints[side + "Arm"].rotation;
      joints[side + "Shoulder"].rotation.set(arm.x * 0.16, arm.y * 0.3, arm.z * 0.05 + tilt);
      lean.copy(joints.hips.quaternion).multiply(joints.chest.quaternion).multiply(joints[side + "Shoulder"].quaternion);
      joints[side + "Ribbon"].quaternion.copy(lean).invert();
    }
  }

  const goal = new THREE.Vector3();
  const pole = new THREE.Vector3();
  const across = new THREE.Vector3();
  const thighAxis = new THREE.Vector3();
  const frame = new THREE.Matrix4();
  const planted = new THREE.Quaternion();
  const undone = new THREE.Quaternion();

  // Bends one leg so that its foot stands at a place on the floor, with the knee pushed forwards and out. `amount` (0 to 1) is
  // how far it does, from the way the joints are turned already.
  function plantFoot(name, x, y, z, amount) {
    const { joints } = figure;
    const hips = joints.hips;
    const leg = joints[name + "Leg"];
    undone.copy(hips.quaternion).invert();
    goal.set(x, y, z).sub(hips.position).applyQuaternion(undone).sub(leg.position);
    const reach = Math.min(goal.length(), THIGH_LENGTH + SHIN_LENGTH - 0.004);
    goal.normalize();
    pole.set(Math.sign(x) * 0.5, 0, 1).applyQuaternion(undone);
    pole.addScaledVector(goal, -pole.dot(goal)).normalize();
    const lift = Math.acos((THIGH_LENGTH ** 2 + reach ** 2 - SHIN_LENGTH ** 2) / (2 * THIGH_LENGTH * reach));
    const bend = Math.PI - Math.acos((THIGH_LENGTH ** 2 + SHIN_LENGTH ** 2 - reach ** 2) / (2 * THIGH_LENGTH * SHIN_LENGTH));
    // Its own axes: down along the thigh, forwards out of the knee, and across.
    thighAxis.copy(goal).multiplyScalar(-Math.cos(lift)).addScaledVector(pole, -Math.sin(lift));
    pole.multiplyScalar(Math.cos(lift)).addScaledVector(goal, -Math.sin(lift));
    across.crossVectors(thighAxis, pole);
    frame.makeBasis(across, thighAxis, pole);
    planted.setFromRotationMatrix(frame);
    leg.quaternion.slerp(planted, amount);
    const shin = joints[name + "Shin"];
    shin.rotation.set(shin.rotation.x * (1 - amount) + bend * amount, 0, shin.rotation.z * (1 - amount));
    // The sole stays flat, the toes turned out a little.
    undone.copy(hips.quaternion).multiply(leg.quaternion).multiply(shin.quaternion).invert();
    planted.set(0, Math.sin(Math.sign(x) * 0.17), 0, Math.cos(0.17));
    joints[name + "Foot"].quaternion.identity().slerp(undone.multiply(planted), amount);
  }

  // options: { walk, aim, rise (0 to 1: arms out, up in the light), fall (0 to 1: beaten), kick (0 to 1: his gun fires),
  // startle (0 to 1: hit) }.
  function animate(seconds, options) {
    const { joints } = figure;
    const { walk, aim, rise, fall, kick, startle } = options;
    const stride = Math.sin(seconds * 3.4) * walk;
    const lifting = Math.cos(seconds * 3.4) * walk;
    const breath = Math.sin(seconds * 1.3);
    // Beaten, he drops to his knees and then falls on his face.
    const kneel = Math.min(1, fall * 2.4);
    const drop = Math.max(0, fall - 0.45) / 0.55;
    // His knees straighten again as he goes down, so that he ends flat on his front.
    const bent = kneel * (1 - drop);
    // On his feet he stands wide, one foot forward, with his shoulders a little ahead of them and his crest over everything.
    const weight = (1 - rise) * (1 - kneel);
    joints.hips.position.y = 0.95 - weight * 0.02 + breath * 0.009 * weight + Math.abs(stride) * 0.02 - kneel * 0.38 - drop * drop * 0.29;
    joints.hips.position.z = drop * drop * 0.5 + weight * 0.02;
    joints.hips.rotation.set(0.05 * weight + drop * drop * 1.4, stride * 0.12 - aim * 0.2 - weight * 0.1, stride * 0.03 + weight * 0.03);
    joints.chest.rotation.set(0.1 * weight + breath * 0.022 - startle * 0.07 - rise * 0.3 + bent * 0.25 + drop * 0.08, aim * 0.36 - weight * (1 - aim) * 0.14, weight * 0.04);
    joints.head.rotation.set(-0.1 * weight + breath * 0.012 - rise * 0.35 + bent * 0.3 - drop * 0.55, Math.sin(seconds * 0.5) * 0.22 * (1 - aim) - aim * 0.12, 0);
    joints.rightArm.rotation.set(-0.1 - aim * (1.42 + kick * 0.16) + stride * 0.3 - rise * 0.5 - drop * 2.9, aim * -0.12, -0.5 + aim * 0.26 - rise * 0.76 - drop * 0.26);
    joints.rightHand.rotation.set(-0.42 + aim * 0.1 + rise * 0.2 + drop * 0.55, 0, 0.12 + 0.24 * weight * (1 - aim));
    joints.leftArm.rotation.set(0.1 - stride * 0.35 - aim * 0.1 - rise * 0.6 - drop * 2.4, 0, 0.62 + drop * 0.24 + rise * 0.64 + breath * 0.02);
    joints.leftHand.rotation.set(-0.62 - aim * 0.2, 0, -0.42 * weight);
    joints.leftLeg.rotation.set(stride * 0.55 + bent * 0.1 + drop * 0.1 - rise * 0.1, 0, 0.24);
    joints.rightLeg.rotation.set(-stride * 0.55, 0, -0.26);
    joints.leftShin.rotation.set(Math.max(0, -stride) * 0.7 + bent * 1.5 + drop * 0.2 + rise * 0.3, 0, 0);
    joints.rightShin.rotation.set(Math.max(0, stride) * 0.7 + bent * 1.5 + drop * 0.5 + rise * 0.5, 0, 0);
    plantFoot("left", STANCE.left[0], ANKLE + Math.max(0, lifting) * 0.09, STANCE.left[1] + stride * 0.2, weight);
    plantFoot("right", STANCE.right[0], ANKLE + Math.max(0, -lifting) * 0.09, STANCE.right[1] - stride * 0.2, weight);
    // The cape hangs behind him while he stands and lies flat on his back when he is down.
    joints.cape.rotation.x = -0.3 * weight;
    joints.cape.scale.z = 1 - 0.8 * drop;
    // The ribbons would hang through the floor, so they gather up as he goes down.
    joints.leftRibbon.scale.y = 1 - 0.85 * drop;
    joints.rightRibbon.scale.y = joints.leftRibbon.scale.y;
    footing.opacity = 0.85 * weight;
    motes.strength.value = 1 - Math.min(1, fall * 1.6);
    settleShoulders();
    figure.settle(seconds);
  }

  // Where the light in his gun is in the room, once his mesh stands where it should.
  function lightPlace() {
    figure.mesh.updateMatrixWorld();
    return heart.set(0, GUN_LIGHT, 0).applyMatrix4(figure.joints.rightHand.matrixWorld).applyMatrix4(figure.mesh.matrixWorld);
  }
  return { figure, animate, lightPlace };
}

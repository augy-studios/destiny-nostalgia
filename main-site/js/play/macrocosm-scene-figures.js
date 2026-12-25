// The figures of Macrocosm's room, modelled by this code after screenshots of the raid:
//   the Centurions   two Cabal in grey plate with jump packs, on the main floor
//   the Lieutenants  one bigger Cabal in white and gold on every triangle
//   the Guardians    the other players of a party, in dark armour and red cloaks
//
// createFigures(THREE, { scene, textures, uniforms, quality }) returns the parts below.
// Figures of one sort are drawn together: every body part is one instanced mesh, and
// a skeleton of empty groups works out where each copy of it goes.

import { mix, smoothStep } from "./macrocosm-scene-paint.js";
import { addHazeTo, lieutenantSpot } from "./macrocosm-scene-room.js";
import { loft, plate, sculpt, taperedTube } from "./macrocosm-scene-shapes.js";

// Where the two Centurions stand: on the main floor, in front of the side plates.
const CENTURION_HOMES = [[-3.5, 0.02, 4.7], [3.7, 0.02, 4.5]];
const GUARDIAN_COUNT = 3;

// How finely the figures are cut, 0 to 1. createFigures sets it before it builds them.
let figureCut = 1;

// How many parts to cut something round into: `count` at full detail, never under `least`.
function cutTo(count, least) {
  return Math.max(least, Math.round(count * figureCut));
}

// Makes `count` copies of a jointed figure. Each part: { name, geometry, parent, at }.
// Returns { figures, commit() }; figures[n].parts[name] is a group to move and turn.
function createRig(THREE, scene, material, parts, count) {
  const meshes = parts.map((part) => {
    const mesh = new THREE.InstancedMesh(part.geometry, material, count);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  });
  const figures = [];
  for (let index = 0; index < count; index += 1) {
    const root = new THREE.Group();
    const groups = {};
    for (const part of parts) {
      const group = new THREE.Group();
      group.position.set(...part.at);
      groups[part.name] = group;
      if (part.parent === null) {
        root.add(group);
      } else {
        groups[part.parent].add(group);
      }
    }
    figures.push({ root, parts: groups });
  }
  return {
    figures,
    // Copies the poses to the draw calls. With nobody on stage nothing is drawn at all.
    commit() {
      const isAnyoneThere = figures.some((figure) => {
        return figure.root.scale.x > 0.01;
      });
      for (const mesh of meshes) {
        mesh.visible = isAnyoneThere;
      }
      if (!isAnyoneThere) {
        return;
      }
      figures.forEach((figure, index) => {
        figure.root.updateMatrixWorld(true);
        parts.forEach((part, partIndex) => {
          meshes[partIndex].setMatrixAt(index, figure.parts[part.name].matrixWorld);
        });
      });
      for (const mesh of meshes) {
        mesh.instanceMatrix.needsUpdate = true;
      }
    },
  };
}

/* The Cabal. */

const PLATE_WHITE = "#b9b4a8";
const PLATE_GREY = "#767e88";
const GOLD = "#d0993c";
const SUIT = "#2b2a30";
const STEEL = "#5d646d";
// How the dark creases between their pieces are worked out: see sculpt().
const CREASES = { cell: 0.07, strength: 0.72 };

// How much longer their legs are than they were first drawn, and how much that lifts the hips.
const LEG_STRETCH = 1.27;
const LEG_ANKLE = -1.2;
const LEG_LIFT = -LEG_ANKLE * (LEG_STRETCH - 1);

// Stretches a leg from the hip to the ankle and leaves the boot as it is.
function lengthenLeg(geometry) {
  const positions = geometry.getAttribute("position");
  for (let index = 0; index < positions.count; index += 1) {
    const height = positions.getY(index);
    if (height < LEG_ANKLE) {
      positions.setY(index, height - LEG_LIFT);
    } else if (height < 0) {
      positions.setY(index, height * LEG_STRETCH);
    }
  }
  return geometry;
}

// One leg of a Cabal, hanging from its hip: padded thigh, knee cap, flared greave and a
// heavy boot with two toes.
function cabalLeg(THREE, side, armour) {
  return lengthenLeg(sculpt(THREE, (add) => {
    const out = side * 0.05;
    add(taperedTube(THREE, [[0, 0.1, 0], [out, -0.32, 0.05], [out, -0.74, 0.04]], { radii: [0.34, 0.34, 0.25], sides: cutTo(16, 5), steps: cutTo(8, 3) }), SUIT);
    // Thigh plate, knee cap and greave.
    add(plate(THREE, (across, along) => {
      const angle = (across - 0.5) * 2.5 + side * 0.35;
      return [out + Math.sin(angle) * 0.34, -0.06 - along * 0.34, 0.04 + Math.cos(angle) * 0.34];
    }, { across: cutTo(9, 4), along: cutTo(3, 2), thick: -0.05 }), armour, { metal: 0.35 });
    add(new THREE.SphereGeometry(0.21, cutTo(16, 5), cutTo(8, 4)), GOLD, { at: [out, -0.7, 0.2], size: [1.15, 0.95, 0.75], metal: 0.8 });
    add(loft(THREE, [[out, -1.24, 0, 0.36, 0.38], [out, -1.02, 0, 0.29, 0.32], [out, -0.8, 0.02, 0.27, 0.29]], { sides: cutTo(18, 6), square: 0.75, smooth: cutTo(2, 1) }), armour, { metal: 0.35 });
    add(new THREE.BoxGeometry(0.11, 0.38, 0.05), GOLD, { at: [out, -1, 0.34], turn: [-0.12, 0, 0], metal: 0.8 });
    add(loft(THREE, [[out, -1.34, -0.36, 0.24, 0.14], [out, -1.3, -0.1, 0.33, 0.21], [out, -1.32, 0.3, 0.34, 0.19]], { axis: "z", sides: cutTo(16, 5), square: 0.6, smooth: cutTo(2, 1) }), STEEL, { metal: 0.5 });
    for (const toe of [-1, 1]) {
      add(loft(THREE, [[out + toe * 0.17, -1.34, 0.2, 0.15, 0.17], [out + toe * 0.19, -1.42, 0.62, 0.11, 0.08]], { axis: "z", sides: cutTo(10, 5), square: 0.55 }), armour, { metal: 0.35 });
    }
  }, CREASES));
}

// The trunk of a Cabal: banded belly, a broad breastplate, a high collar round a low
// helmet, great layered shoulder domes, skirt plates and the jump pack. A Lieutenant is
// white and gold and carries two long square tubes on his back.
function cabalTrunk(THREE, { armour, isLieutenant }) {
  return sculpt(THREE, (add) => {
    add(loft(THREE, [[0, -0.2, 0, 0.44, 0.34], [0, 0.1, 0.04, 0.62, 0.52], [0, 0.5, 0.05, 0.7, 0.58], [0, 0.98, -0.02, 0.72, 0.5], [0, 1.2, -0.02, 0.4, 0.36]], { sides: cutTo(26, 7), smooth: cutTo(3, 1) }), SUIT);
    // Bands over the belly.
    for (let band = 0; band < cutTo(4, 2); band += 1) {
      add(plate(THREE, (across, along) => {
        const angle = (across - 0.5) * (2.3 + band * 0.2);
        const wide = 0.66 + band * 0.035;
        return [Math.sin(angle) * wide, 0.02 + band * 0.15 + along * 0.13, 0.05 + Math.cos(angle) * (0.56 + band * 0.03)];
      }, { across: cutTo(12, 5), along: 2, thick: 0.06 }), armour, { metal: 0.35 });
    }
    // The breastplate in two halves, with a gold seam, seal and lower lip.
    for (const side of [-1, 1]) {
      add(plate(THREE, (across, along) => {
        const angle = side * (0.05 + across * 1.35);
        const bulge = Math.sin(along * 2.6) * 0.08;
        return [Math.sin(angle) * (0.76 + bulge), 0.5 + along * 0.6 - across * 0.1, 0.02 + Math.cos(angle) * (0.62 + bulge) - along * 0.1];
      }, { across: cutTo(10, 5), along: cutTo(6, 3), thick: side * 0.07 }), armour, { metal: 0.35 });
    }
    const lip = [];
    for (let spot = -3; spot <= 3; spot += 1) {
      lip.push([Math.sin(spot * 0.44) * 0.8, 0.5 - Math.abs(spot) * 0.035, 0.05 + Math.cos(spot * 0.44) * 0.68]);
    }
    add(taperedTube(THREE, lip, { radii: [0.035, 0.055, 0.035], sides: cutTo(6, 4), steps: cutTo(16, 6) }), GOLD, { metal: 0.8 });
    add(new THREE.CylinderGeometry(0.13, 0.15, 0.08, cutTo(14, 6)), GOLD, { at: [0, 0.82, 0.7], turn: [Math.PI / 2 - 0.1, 0, 0], metal: 0.8 });
    add(new THREE.SphereGeometry(0.07, cutTo(12, 4), cutTo(6, 4)), "#b3202e", { at: [0, 0.82, 0.75] });
    // Belt and hanging plates, with red cloth between them.
    add(new THREE.TorusGeometry(0.56, 0.08, cutTo(7, 4), cutTo(22, 9)), GOLD, { at: [0, -0.04, 0.03], turn: [Math.PI / 2, 0, 0], size: [1.06, 0.9, 1], metal: 0.7 });
    add(plate(THREE, (across, along) => { return [(across - 0.5) * 0.36, -0.06 - along * 0.68, 0.56 + Math.sin(along * 2.6) * 0.07 + Math.cos(across * 19) * 0.012]; }, { across: cutTo(9, 3), along: cutTo(4, 2), thick: 0.03 }), "#8c1526");
    for (const side of [-1, 1]) {
      for (const [from, to] of [[0.42, 1.2], [1.3, 2.3]]) {
        add(plate(THREE, (across, along) => {
          const angle = side * mix(from, to, across);
          const flare = along * 0.24;
          return [Math.sin(angle) * (0.62 + flare), -0.08 - along * 0.46, Math.cos(angle) * (0.53 + flare)];
        }, { across: cutTo(6, 3), along: 2, thick: side * 0.05 }), armour, { metal: 0.35 });
      }
      // The shoulder: a broad plate with a flattened top, a second one over it, and a gold lip.
      let layers = [[0.72, 0.52, -0.02], [0.58, 0.42, 0.08]];
      if (figureCut < 0.3) {
        layers = [[0.72, 0.52, 0]];
      }
      for (const [grow, reach, lift] of layers) {
        add(plate(THREE, (across, along) => {
          const around = across * Math.PI * 2;
          const down = mix(0.03, reach, along) * Math.PI;
          const wide = Math.sin(down) * 0.5 * grow;
          const first = Math.cos(around) * wide;
          const second = Math.min(0.2, Math.cos(down) * 0.44 * grow) + lift;
          return [side * (0.8 + first * 0.86 + second * 0.5), 0.86 + second * 0.8 - first * 0.52, -Math.sin(around) * wide * 1.1 * side];
        }, { across: cutTo(20, 7), along: cutTo(5, 2), thick: 0.07 }), armour, { metal: 0.35 });
      }
      add(new THREE.TorusGeometry(0.37, 0.035, cutTo(6, 4), cutTo(24, 9)), GOLD, { at: [side * 0.79, 0.83, 0], turn: [Math.PI / 2, side * 0.55, 0], size: [0.94, 1.03, 1], metal: 0.8 });
      // The jump pack: two thrusters with ribbed collars and open nozzles.
      add(new THREE.CylinderGeometry(0.2, 0.24, 0.8, cutTo(18, 6)), STEEL, { at: [side * 0.34, 0.74, -0.72], turn: [0.14, 0, side * 0.07], metal: 0.5 });
      add(new THREE.CylinderGeometry(0.13, 0.2, 0.2, cutTo(18, 6)), armour, { at: [side * 0.37, 1.22, -0.66], turn: [0.14, 0, side * 0.07], metal: 0.4 });
      add(new THREE.CylinderGeometry(0.17, 0.27, 0.24, cutTo(18, 6), 1, true), "#24282d", { at: [side * 0.31, 0.26, -0.79], turn: [0.14, 0, side * 0.07], metal: 0.6 });
      for (let rib = 0; rib < cutTo(4, 1); rib += 1) {
        add(new THREE.TorusGeometry(0.235, 0.025, cutTo(5, 3), cutTo(16, 7)), GOLD, { at: [side * (0.33 + rib * 0.01), 0.5 + rib * 0.22, -0.755 + rib * 0.03], turn: [Math.PI / 2 + 0.14, 0, 0], metal: 0.7 });
      }
    }
    add(new THREE.BoxGeometry(0.4, 0.72, 0.3), SUIT, { at: [0, 0.8, -0.58], metal: 0.3 });
    // The collar stands up behind a helmet that sits low between the shoulders.
    add(plate(THREE, (across, along) => {
      const angle = Math.PI + (across - 0.5) * 3.7;
      return [Math.sin(angle) * (0.4 + along * 0.1), 1.04 + along * (0.34 - Math.abs(across - 0.5) * 0.36), 0.08 + Math.cos(angle) * (0.38 + along * 0.08)];
    }, { across: cutTo(16, 7), along: 2, thick: 0.06 }), armour, { metal: 0.35 });
    cabalHelmet(THREE, add, { armour, isLieutenant });
  }, CREASES);
}

// The helmet: a blunt dome with a ridge, a heavy brow over the eyes, cheek guards and a
// grille. Lieutenants wear a gold crest, and their square tubes stand up behind it.
function cabalHelmet(THREE, add, { armour, isLieutenant }) {
  add(loft(THREE, [[0, 1.04, 0.2, 0.2, 0.22], [0, 1.16, 0.22, 0.27, 0.3], [0, 1.32, 0.2, 0.28, 0.31], [0, 1.46, 0.16, 0.22, 0.24], [0, 1.53, 0.13, 0.1, 0.12]], { sides: cutTo(20, 6), square: 0.85, smooth: cutTo(3, 1) }), armour, { metal: 0.4 });
  add(plate(THREE, (across, along) => {
    const angle = (across - 0.5) * 2.3;
    return [Math.sin(angle) * (0.3 + along * 0.03), 1.42 - along * 0.1, 0.2 + Math.cos(angle) * (0.31 + along * 0.05)];
  }, { across: cutTo(10, 5), along: 2, thick: -0.05 }), GOLD, { metal: 0.8 });
  add(new THREE.BoxGeometry(0.4, 0.09, 0.08), "#0b0c0f", { at: [0, 1.27, 0.5] });
  add(new THREE.BoxGeometry(0.2, 0.16, 0.1), STEEL, { at: [0, 1.12, 0.5], turn: [0.2, 0, 0], metal: 0.6 });
  for (const side of [-1, 1]) {
    add(new THREE.BoxGeometry(0.1, 0.24, 0.2), armour, { at: [side * 0.24, 1.15, 0.4], turn: [0.2, side * 0.4, side * -0.16], metal: 0.4 });
  }
  add(taperedTube(THREE, [[0, 1.4, 0.5], [0, 1.56, 0.26], [0, 1.5, -0.04]], { radii: [0.025, 0.055, 0.03], sides: cutTo(6, 4), steps: cutTo(8, 4) }), GOLD, { metal: 0.8 });
  if (!isLieutenant) {
    return;
  }
  for (let spike = -2; spike <= 2; spike += 1) {
    add(taperedTube(THREE, [[spike * 0.08, 1.42, 0.3], [spike * 0.15, 1.6, 0.26], [spike * 0.25, 1.78 - Math.abs(spike) * 0.06, 0.16]], { radii: [0.05, 0.035, 0.005], sides: cutTo(6, 4), steps: cutTo(6, 3) }), GOLD, { metal: 0.8 });
  }
  for (const side of [-1, 1]) {
    const lean = [-0.12, 0, side * -0.36];
    add(new THREE.BoxGeometry(0.24, 1.05, 0.24), "#7b6a55", { at: [side * 0.62, 1.52, -0.52], turn: lean, metal: 0.5 });
    add(new THREE.BoxGeometry(0.29, 0.1, 0.29), GOLD, { at: [side * 0.8, 1.98, -0.58], turn: lean, metal: 0.8 });
    add(new THREE.BoxGeometry(0.17, 0.04, 0.17), "#0a0b0d", { at: [side * 0.82, 2.04, -0.585], turn: lean });
    add(new THREE.BoxGeometry(0.28, 0.08, 0.28), STEEL, { at: [side * 0.52, 1.24, -0.49], turn: lean, metal: 0.6 });
  }
}

// The lit parts of a Cabal, in a mesh of their own because they glow: eyes and thrusters.
function cabalLights(THREE) {
  return sculpt(THREE, (add) => {
    for (const side of [-1, 1]) {
      add(new THREE.BoxGeometry(0.12, 0.045, 0.03), "#ffffff", { at: [side * 0.1, 1.275, 0.545], turn: [0, side * 0.2, side * 0.2] });
      add(new THREE.SphereGeometry(0.15, cutTo(12, 4), cutTo(6, 4)), "#ffffff", { at: [side * 0.3, 0.2, -0.8], size: [1, 0.7, 1] });
    }
  }, { cell: 0.07, strength: 0 });
}

// Both arms of a Cabal, holding a slug rifle across the body: padded upper arm, a round
// elbow guard, a wide gauntlet and a dark glove with thick fingers.
function cabalArms(THREE, armour) {
  return sculpt(THREE, (add) => {
    const arms = [
      { shoulder: [-0.8, 0, 0], elbow: [-0.98, -0.5, 0.12], hand: [-0.4, -0.58, 0.78] },
      { shoulder: [0.8, 0, 0], elbow: [1, -0.52, 0.16], hand: [0.42, -0.5, 0.92] },
    ];
    for (const { shoulder, elbow, hand } of arms) {
      const share = (amount) => { return elbow.map((value, axis) => { return mix(value, hand[axis], amount); }); };
      add(taperedTube(THREE, [shoulder, elbow], { radii: [0.21, 0.18], sides: cutTo(12, 5), steps: 3 }), SUIT);
      add(new THREE.SphereGeometry(0.22, cutTo(18, 6), cutTo(12, 4)), armour, { at: elbow, size: [1, 0.95, 1], metal: 0.35 });
      add(new THREE.SphereGeometry(0.1, cutTo(12, 4), cutTo(6, 4)), GOLD, { at: [elbow[0] + Math.sign(elbow[0]) * 0.16, elbow[1], elbow[2]], metal: 0.8 });
      add(taperedTube(THREE, [share(0.18), share(0.5), share(0.8)], { radii: [0.17, 0.23, 0.2], sides: cutTo(16, 5), steps: cutTo(6, 3) }), armour, { metal: 0.35 });
      add(taperedTube(THREE, [share(0.74), share(0.82)], { radii: [0.21, 0.21], sides: cutTo(16, 5), steps: 1 }), GOLD, { metal: 0.8 });
      add(new THREE.SphereGeometry(0.16, cutTo(12, 4), cutTo(7, 4)), "#1a1a1e", { at: hand });
      for (let finger = 0; finger < cutTo(4, 0); finger += 1) {
        add(taperedTube(THREE, [[hand[0], hand[1] + 0.12 - finger * 0.1, hand[2] + 0.1], [hand[0] - Math.sign(hand[0]) * 0.16, hand[1] + 0.12 - finger * 0.1, hand[2] + 0.12]], { radii: [0.06, 0.045], sides: 5, steps: 2 }), "#1a1a1e");
      }
    }
    // The slug rifle: a boxy body, a drum under it, a vented shroud and a wide muzzle.
    const slant = [0.05, 1.12, 0.08];
    const along = (amount) => { return [mix(-0.72, 0.98, amount), mix(-0.6, -0.42, amount), mix(0.66, 1.42, amount)]; };
    add(new THREE.BoxGeometry(0.22, 0.34, 0.86), "#33383f", { at: along(0.36), turn: slant, metal: 0.5 });
    add(new THREE.BoxGeometry(0.25, 0.09, 0.62), armour, { at: [along(0.4)[0], along(0.4)[1] + 0.19, along(0.4)[2]], turn: slant, metal: 0.4 });
    add(new THREE.CylinderGeometry(0.15, 0.15, 0.24, cutTo(18, 6)), STEEL, { at: [along(0.42)[0], along(0.42)[1] - 0.24, along(0.42)[2]], turn: [0, 1.12, Math.PI / 2], metal: 0.6 });
    add(new THREE.BoxGeometry(0.15, 0.24, 0.34), "#1d2024", { at: along(0.02), turn: slant, metal: 0.4 });
    add(taperedTube(THREE, [along(0.6), along(0.9)], { radii: [0.1, 0.1], sides: cutTo(12, 5), steps: 2 }), STEEL, { metal: 0.7 });
    add(taperedTube(THREE, [along(0.88), along(1)], { radii: [0.12, 0.15], sides: cutTo(12, 5), steps: 1 }), "#1d2024", { metal: 0.6 });
    for (let vent = 0; vent < cutTo(4, 0); vent += 1) {
      add(taperedTube(THREE, [along(0.65 + vent * 0.07), along(0.68 + vent * 0.07)], { radii: [0.125, 0.125], sides: cutTo(12, 5), steps: 1 }), "#1d2024", { metal: 0.5 });
    }
  }, CREASES);
}

/* The Guardians. */

function guardianBody(THREE) {
  return sculpt(THREE, (addPart) => {
    const add = (geometry, colour, at, turn, size) => {
      addPart(geometry, colour, { at, turn, size });
    };
    for (const side of [-1, 1]) {
      add(new THREE.CylinderGeometry(0.1, 0.12, 0.82, cutTo(8, 5)), "#23262e", [side * 0.14, 0.42, side * 0.05], [side * 0.07, 0, 0]);
      add(new THREE.BoxGeometry(0.17, 0.12, 0.32), "#4a4e58", [side * 0.14, 0.06, side * 0.05 + 0.05]);
      add(new THREE.SphereGeometry(0.16, cutTo(9, 6), cutTo(7, 4)), "#565b66", [side * 0.32, 1.4, 0], [0, 0, 0], [1, 0.85, 1.05]);
      add(taperedTube(THREE, [[side * 0.32, 1.36, 0], [side * 0.38, 1.08, 0.08], [side * 0.14, 1, 0.34]], { radii: [0.09, 0.075], sides: cutTo(6, 4), steps: cutTo(6, 3) }), "#2b2f38");
    }
    add(new THREE.CylinderGeometry(0.28, 0.2, 0.62, cutTo(12, 5)), "#343946", [0, 1.14, 0], [0, 0, 0], [1, 1, 0.72]);
    add(new THREE.BoxGeometry(0.3, 0.2, 0.07), "#9a7a3a", [0, 1.26, 0.19]);
    add(new THREE.SphereGeometry(0.15, cutTo(10, 7), cutTo(8, 5)), "#6d7480", [0, 1.62, 0.02], [0, 0, 0], [0.95, 1.12, 1.05]);
    add(new THREE.BoxGeometry(0.19, 0.07, 0.06), "#0e1a22", [0, 1.63, 0.15]);
    add(new THREE.BoxGeometry(0.07, 0.13, 0.86), "#17191f", [0.06, 1.02, 0.42], [0.1, 0.4, 0]);
    // The cloak: three hanging folds.
    for (const [x, turn, width] of [[-0.17, 0.24, 0.24], [0, 0, 0.26], [0.17, -0.24, 0.24]]) {
      add(new THREE.BoxGeometry(width, 1.12, 0.03), "#a32626", [x, 0.92, -0.24], [0.13, turn, 0]);
    }
  });
}

// Builds everybody and puts them in the scene.
export function createFigures(THREE, { scene, textures, uniforms, quality }) {
  figureCut = 0.74;
  if (quality === "medium") {
    figureCut = 0.44;
  }
  if (quality === "low") {
    figureCut = 0.2;
  }
  // Light on the figures: each metal part shines as much as its corner says, and besides the
  // room's own light they get a warm glow from the front and a cold edge from the water.
  // The cold light only shows on their outline.
  const armour = addHazeTo(new THREE.MeshStandardMaterial({ map: textures.grime, vertexColors: true }), uniforms, (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <map_fragment>", `#include <map_fragment>
        vec3 dirt = texture2D(map, vMapUv * 0.43 + 0.2).rgb;
        diffuseColor.rgb *= mix(vec3(1.0), dirt * dirt * 1.3, 0.85);`)
      .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\n  metalnessFactor = vColor.a * 0.9;\n  roughnessFactor = mix(0.66, 0.3, vColor.a);")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        vec3 warmWay = normalize(mat3(viewMatrix) * vec3(-0.45, 0.55, 0.75));
        vec3 coldWay = normalize(mat3(viewMatrix) * vec3(0.5, 0.5, -0.75));
        float warmLight = pow(max(0.0, dot(normal, warmWay) * 0.7 + 0.3), 2.6);
        float coldLight = pow(max(0.0, dot(normal, coldWay) * 0.6 + 0.4), 2.0);
        coldLight *= 0.25 + 2.2 * pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 2.0);
        float gleam = pow(max(0.0, dot(normal, normalize(warmWay + normalize(vViewPosition)))), 26.0) * vColor.a;
        totalEmissiveRadiance += diffuseColor.rgb * (vec3(0.13, 0.14, 0.15) * warmLight + vec3(0.42, 0.66, 0.76) * coldLight) * (1.0 - vColor.a * 0.35) + diffuseColor.rgb * gleam * 1.6;`);
  }, "figure");
  const lit = new THREE.MeshBasicMaterial({ color: "#ff5a7a", fog: false });

  // The skeleton shared by both sorts of Cabal: hips, trunk, arms and two legs.
  function cabalRig(plating, isLieutenant, count) {
    const body = createRig(THREE, scene, armour, [
      { name: "trunk", geometry: cabalTrunk(THREE, { armour: plating, isLieutenant }), parent: null, at: [0, 1.62 + LEG_LIFT, 0] },
      { name: "arms", geometry: cabalArms(THREE, plating), parent: "trunk", at: [0, 0.92, 0] },
      { name: "leftLeg", geometry: cabalLeg(THREE, -1, plating), parent: null, at: [-0.34, 1.52 + LEG_LIFT, 0] },
      { name: "rightLeg", geometry: cabalLeg(THREE, 1, plating), parent: null, at: [0.34, 1.52 + LEG_LIFT, 0] },
    ], count);
    const lights = createRig(THREE, scene, lit, [{ name: "lights", geometry: cabalLights(THREE), parent: null, at: [0, 1.62 + LEG_LIFT, 0] }], count);
    return { body, lights, figures: body.figures };
  }
  const centurions = cabalRig(PLATE_GREY, false, 2);
  const lieutenants = cabalRig(PLATE_WHITE, true, 4);
  const guardians = createRig(THREE, scene, armour, [
    { name: "body", geometry: guardianBody(THREE), parent: null, at: [0, 0, 0] },
  ], GUARDIAN_COUNT);

  // Poses one Cabal: where it stands, which way it looks, its size, and how hard it was hit.
  function poseCabal(rig, index, { at, turn, size, step, flinch, seconds }) {
    const figure = rig.figures[index];
    figure.root.position.set(...at);
    figure.root.rotation.set(-flinch * 0.24, turn, flinch * 0.08);
    figure.root.scale.setScalar(Math.max(0.0001, size));
    figure.parts.trunk.rotation.set(0.05, step * 0.07, step * 0.03);
    figure.parts.arms.rotation.set(Math.sin(seconds * 1.6 + index) * 0.05 - flinch * 0.3, 0, 0);
    figure.parts.leftLeg.rotation.x = step * 0.26;
    figure.parts.rightLeg.rotation.x = -step * 0.26;
    const glow = rig.lights.figures[index];
    glow.root.position.copy(figure.root.position);
    glow.root.rotation.copy(figure.root.rotation);
    glow.root.scale.copy(figure.root.scale);
    glow.parts.lights.rotation.copy(figure.parts.trunk.rotation);
  }

  // The Centurions pace up and down. `shown` is a list of 0 to 1, one for each.
  function updateCenturions(seconds, shown) {
    shown.forEach((amount, index) => {
      const [x, y, z] = CENTURION_HOMES[index];
      const stroll = seconds * 0.5 + index * 2.6;
      const at = [x + Math.sin(stroll) * 0.6, y, z + Math.sin(stroll * 2) * 0.2];
      poseCabal(centurions, index, { at, turn: Math.sin(stroll * 0.7) * 0.5 - Math.sign(x) * 0.25, size: amount * 0.92, step: Math.sin(seconds * 4 + index), flinch: 0, seconds });
    });
    centurions.body.commit();
    centurions.lights.commit();
  }

  // The Lieutenants shift their weight, look about and flinch when they are hit.
  function updateLieutenants(seconds, shown, flinches) {
    shown.forEach((amount, index) => {
      const [x, y, z] = lieutenantSpot(index);
      const step = Math.sin(seconds * 1.4 + index * 1.7) * 0.4;
      poseCabal(lieutenants, index, { at: [x + step * 0.1, y, z], turn: -Math.sign(x) * 0.45 + Math.sin(seconds * 0.31 + index) * 0.3, size: amount * 1.02, step, flinch: flinches[index], seconds });
    });
    lieutenants.body.commit();
    lieutenants.lights.commit();
  }

  // spots: a list of [x, y, z] or undefined, one for each other player.
  function updateGuardians(seconds, delta, spots, isReduced) {
    guardians.figures.forEach((figure, index) => {
      const spot = spots[index];
      if (spot === undefined) {
        figure.root.scale.setScalar(0.0001);
        return;
      }
      const isNew = figure.root.scale.x < 0.01;
      figure.root.scale.setScalar(1.05);
      let share = 1;
      if (!isNew && !isReduced) {
        share = smoothStep(0, 1, Math.min(1, delta * 5));
      }
      const { position } = figure.root;
      const distance = Math.hypot(spot[0] - position.x, spot[2] - position.z);
      position.set(mix(position.x, spot[0], share), mix(position.y, spot[1], share) + Math.sin(seconds * 9) * Math.min(0.05, distance * 0.03), mix(position.z, spot[2], share));
      figure.root.rotation.y = Math.PI + Math.sin(seconds * 0.4 + index) * 0.4;
    });
    guardians.commit();
  }

  return { updateCenturions, updateLieutenants, updateGuardians, centurionHome(index) { return CENTURION_HOMES[index]; } };
}

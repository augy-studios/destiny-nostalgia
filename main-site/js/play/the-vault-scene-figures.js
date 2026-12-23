// Who and what moves in The Vault: Guardians, the Eye of Riven (a Taken Captain), the Might of
// Riven (Taken Knights with branching antlers, a head of white fire and a burning cleaver),
// the essence, and the fire and smoke of the Taken. All of it is modelled here from shapes.
//
// A figure is one mesh. Every point knows which limb it hangs on, and the shader swings the
// limbs, so a figure walks and strikes without being cut into pieces.

import { LIGHT_CODE } from "./the-vault-scene-light.js";
import { add, bend, createShaper } from "./the-vault-scene-shapes.js";

export const NOISE_CODE = `
  float hashAt(vec3 cell) {
    return fract(sin(dot(cell, vec3(127.1, 311.7, 74.7))) * 43758.5453);
  }
  float noiseAt(vec3 place) {
    vec3 cell = floor(place);
    vec3 part = fract(place);
    part = part * part * (3.0 - 2.0 * part);
    vec2 one = vec2(0.0, 1.0);
    return mix(
      mix(mix(hashAt(cell), hashAt(cell + one.yxx), part.x), mix(hashAt(cell + one.xyx), hashAt(cell + one.yyx), part.x), part.y),
      mix(mix(hashAt(cell + one.xxy), hashAt(cell + one.yxy), part.x), mix(hashAt(cell + one.xyy), hashAt(cell + one.yyy), part.x), part.y), part.z);
  }
  float smokeAt(vec3 place) {
    return noiseAt(place) * 0.55 + noiseAt(place * 2.1 + 3.7) * 0.28 + noiseAt(place * 4.3 + 9.1) * 0.17;
  }
`;

// The limbs a point can hang on.
const BODY = 0;
const LEFT_LEG = 1;
const RIGHT_LEG = 2;
const LEFT_ARM = 3;
const RIGHT_ARM = 4;

/* ---- The sculptor ---- */

// A sculptor for one figure. Everything after limb(number) hangs on that limb. A look's
// `kind` says how much a spot burns when the figure is Taken, from 0 to 1.
function createSculptor(THREE, detail) {
  const shaper = createShaper(THREE, detail);
  const limbs = [];
  let limb = BODY;
  const count = () => { return shaper.pointCount(); };
  const fill = () => {
    while (limbs.length < count()) {
      limbs.push(limb);
    }
  };
  return {
    shaper,
    limb(number) {
      fill();
      limb = number;
    },
    // A limb or horn through some places, with a width at each.
    rod(places, widths, look, { sides = 9, flat = 1, steps = 8 } = {}) {
      const width = (share) => {
        const spot = Math.min(widths.length - 1.001, share * (widths.length - 1));
        const index = Math.floor(spot);
        return widths[index] + (widths[index + 1] - widths[index]) * (spot - index);
      };
      shaper.tube(bend(THREE, places, steps), width, look, { sides, flat });
    },
    // A plate of armour: a bent, pointed shell. `size` is [half width, height, depth].
    plate(at, [wide, tall, deep], [turnX, turnY, turnZ], look) {
      const matrix = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(turnX, turnY, turnZ));
      const rows = Array.from({ length: 6 }, (unused, row) => {
        const share = row / 5;
        const half = wide * Math.sin(0.5 + share * 2.2) ** 0.6 * (1 - share ** 5);
        return Array.from({ length: 7 }, (nothing, column) => {
          const across = column / 3 - 1;
          const point = new THREE.Vector3(across * half, (0.5 - share) * tall, deep * (1 - across * across * 0.8) * (1 - (share - 0.4) ** 2)).applyMatrix4(matrix);
          return [at[0] + point.x, at[1] + point.y, at[2] + point.z];
        });
      });
      shaper.grid(rows, look, { isTurned: true });
    },
    ball(at, size, look, fineness = 2) {
      shaper.ball(at, size, look, fineness);
    },
    build() {
      fill();
      const geometry = shaper.build();
      geometry.setAttribute("aLimb", new THREE.BufferAttribute(new Float32Array(limbs), 1));
      return geometry;
    },
  };
}

/* ---- The figures ---- */

// Colours of a Guardian's armour (they're also what the light falls on when one isn't Taken).
const CLOTH = { colour: [0.10, 0.09, 0.10], kind: 0 };
const SUIT = { colour: [0.06, 0.065, 0.075], kind: 0 };
const ARMOUR = { colour: [0.33, 0.31, 0.27], kind: 0.05 };
const TRIM = { colour: [0.52, 0.38, 0.15], kind: 0.1 };
const VISOR = { colour: [0.12, 0.2, 0.26], kind: 0.1 };

// A Guardian: helmet, shoulder guards, chest plate, a short cape and a rifle on the back.
function guardianShape(THREE, detail) {
  const made = createSculptor(THREE, detail);
  made.rod([[0, 0.92, 0], [0, 1.12, 0.02], [0, 1.38, 0.03], [0, 1.56, 0]], [0.17, 0.155, 0.22, 0.1], SUIT, { sides: 12, flat: 0.72 });
  made.plate([0, 1.35, 0.13], [0.21, 0.36, 0.1], [0.1, 0, 0], ARMOUR);
  made.plate([0, 1.3, -0.12], [0.2, 0.42, 0.08], [0.1, Math.PI, 0], ARMOUR);
  made.rod([[-0.17, 0.98, 0.02], [0, 0.96, 0.15], [0.17, 0.98, 0.02], [0, 0.98, -0.13], [-0.17, 0.98, 0.02]], [0.035, 0.035], TRIM, { sides: 5, steps: 16 });
  // The helmet, its crest and the visor.
  made.ball([0, 1.73, 0.01], [0.115, 0.145, 0.135], ARMOUR);
  made.ball([0, 1.72, 0.075], [0.085, 0.06, 0.08], VISOR, 1);
  made.rod([[0, 1.80, 0.12], [0, 1.88, 0.0], [0, 1.80, -0.14]], [0.012, 0.03, 0.012], TRIM, { sides: 5 });
  made.rod([[0, 1.53, 0], [0, 1.64, 0.0]], [0.075, 0.07], SUIT, { steps: 2 });
  for (const side of [-1, 1]) {
    made.rod([[side * 0.09, 1.68, 0.1], [side * 0.075, 1.63, 0.12]], [0.03, 0.02], TRIM, { sides: 5, steps: 2 });
  }
  // The cape, folded and torn at the hem.
  const rows = Array.from({ length: 11 }, (unused, row) => {
    const share = row / 10;
    return Array.from({ length: 15 }, (nothing, column) => {
      const across = column / 7 - 1;
      const fold = 0.035 * Math.sin(across * 9 + 1) * share;
      const torn = Number(row === 10) * 0.05 * Math.sin(across * 23);
      return [across * (0.17 + share * 0.12), 1.5 - share * 0.78 + torn, -0.15 - share * 0.16 + fold + 0.05 * across * across];
    });
  });
  made.shaper.grid(rows, CLOTH);
  // The rifle across the back.
  made.rod([[-0.36, 1.16, -0.24], [0.28, 1.5, -0.24]], [0.028, 0.034], TRIM, { sides: 6, steps: 3 });
  made.rod([[-0.02, 1.33, -0.25], [0.2, 1.46, -0.25]], [0.055, 0.05], SUIT, { sides: 4, steps: 2 });
  for (const [side, leg, arm] of [[1, LEFT_LEG, LEFT_ARM], [-1, RIGHT_LEG, RIGHT_ARM]]) {
    made.limb(leg);
    made.rod([[side * 0.1, 0.95, 0], [side * 0.12, 0.72, 0.03], [side * 0.12, 0.5, 0.02]], [0.105, 0.095, 0.065], SUIT);
    made.rod([[side * 0.12, 0.52, 0.02], [side * 0.125, 0.32, -0.02], [side * 0.125, 0.09, 0]], [0.065, 0.075, 0.05], SUIT);
    made.plate([side * 0.12, 0.52, 0.085], [0.06, 0.15, 0.05], [0, 0, 0], ARMOUR);
    made.plate([side * 0.125, 0.29, 0.05], [0.07, 0.32, 0.06], [0, 0, 0], ARMOUR);
    made.plate([side * 0.16, 0.76, 0.05], [0.08, 0.3, 0.07], [0, side * 0.7, 0], ARMOUR);
    made.ball([side * 0.125, 0.055, 0.06], [0.055, 0.06, 0.14], ARMOUR, 1);
    made.limb(arm);
    made.rod([[side * 0.22, 1.48, 0], [side * 0.3, 1.3, 0.0], [side * 0.31, 1.2, 0.03]], [0.075, 0.06, 0.05], SUIT);
    made.rod([[side * 0.31, 1.21, 0.03], [side * 0.29, 1.1, 0.17], [side * 0.25, 1.05, 0.3]], [0.052, 0.06, 0.042], ARMOUR);
    made.ball([side * 0.25, 1.05, 0.33], [0.045, 0.05, 0.055], SUIT, 1);
    made.plate([side * 0.27, 1.48, 0], [0.11, 0.23, 0.11], [0, side * 1.45, side * 0.35], ARMOUR);
    made.plate([side * 0.27, 1.42, 0], [0.09, 0.2, 0.09], [0, side * 1.45, side * 0.2], TRIM);
    made.limb(BODY);
  }
  return { geometry: made.build(), hip: 0.95, knee: 0.5, shoulder: 1.47 };
}

const SHELL = { colour: [0.05, 0.05, 0.055], kind: 0.1 };
const HIDE = { colour: [0.03, 0.03, 0.035], kind: 0.0 };
const BURNING = { colour: [0.4, 0.4, 0.4], kind: 0.92 };
const SCORCHED = { colour: [0.2, 0.2, 0.2], kind: 0.45 };

// The Might of Riven: a Knight of the Hive, armoured like a beetle, about 2.7 m tall with
// antlers above that. The sword is held out to its right.
function knightShape(THREE, detail) {
  const made = createSculptor(THREE, detail);
  made.rod([[0, 1.02, -0.02], [0, 1.3, 0.02], [0, 1.72, 0.06], [0, 2.08, 0.0]], [0.27, 0.23, 0.42, 0.2], HIDE, { sides: 14, flat: 0.72, steps: 12 });
  for (let rib = 0; rib < 4; rib += 1) {
    const height = 1.36 + rib * 0.17;
    const wide = 0.27 + rib * 0.055;
    made.rod([[-wide, height + 0.06, -0.02], [-wide * 0.6, height, 0.24 + rib * 0.02], [0, height - 0.05, 0.3 + rib * 0.02], [wide * 0.6, height, 0.24 + rib * 0.02], [wide, height + 0.06, -0.02]], [0.02, 0.045, 0.05, 0.045, 0.02], SHELL, { sides: 6, steps: 14 });
  }
  made.plate([0, 1.9, 0.2], [0.34, 0.46, 0.16], [-0.12, 0, 0], SHELL);
  made.plate([0, 1.75, -0.2], [0.4, 0.9, 0.16], [0.12, Math.PI, 0], SHELL);
  for (let spike = 0; spike < 4; spike += 1) {
    made.rod([[0, 2.05 - spike * 0.2, -0.3], [0, 2.18 - spike * 0.2, -0.5 + spike * 0.03]], [0.05, 0.004], SHELL, { sides: 5, steps: 3 });
  }
  // The head: a burning skull, low between the shoulders, with holes for eyes and a jaw.
  made.ball([0, 2.23, 0.2], [0.15, 0.19, 0.19], BURNING);
  made.rod([[-0.12, 2.3, 0.33], [0, 2.35, 0.4], [0.12, 2.3, 0.33]], [0.02, 0.045, 0.02], SCORCHED, { sides: 5 });
  made.rod([[-0.1, 2.13, 0.3], [0, 2.05, 0.41], [0.1, 2.13, 0.3]], [0.03, 0.045, 0.03], BURNING, { sides: 6 });
  for (const side of [-1, 1]) {
    made.ball([side * 0.06, 2.24, 0.375], [0.032, 0.026, 0.03], HIDE, 1);
    // The antlers: a stem that forks and forks again.
    const antler = [[side * 0.09, 2.36, 0.14], [side * 0.2, 2.62, 0.05], [side * 0.17, 2.9, -0.04], [side * 0.34, 3.18, -0.1], [side * 0.3, 3.44, -0.02]];
    made.rod(antler, [0.075, 0.06, 0.05, 0.035, 0.006], HIDE, { sides: 7, steps: 16 });
    const forks = [
      [[0.19, 2.64, 0.05], [0.38, 2.74, 0.08], [0.45, 2.94, 0.13], [0.6, 3.03, 0.1]], [[0.17, 2.86, -0.03], [0.02, 3.02, 0.05], [0.05, 3.22, 0.08]], [[0.3, 3.1, -0.09], [0.5, 3.2, -0.13], [0.56, 3.38, -0.2]],
      [[0.42, 2.86, 0.11], [0.41, 3.04, 0.22], [0.48, 3.15, 0.28]], [[0.15, 2.52, 0.09], [0.12, 2.66, 0.24], [0.17, 2.8, 0.32]],
    ];
    for (const fork of forks) {
      made.rod(fork.map(([x, y, z]) => { return [x * side, y, z]; }), [0.045, 0.03, 0.005], HIDE, { sides: 6, steps: 8 });
    }
  }
  // Rags and plates round the hips.
  for (let index = 0; index < 9; index += 1) {
    const turn = (index / 9) * Math.PI * 2;
    made.plate([Math.sin(turn) * 0.29, 0.9 - (index % 2) * 0.05, Math.cos(turn) * 0.22], [0.12, 0.5 + (index % 3) * 0.1, 0.05], [0.12, turn, 0], SHELL);
  }
  for (const [side, leg, arm] of [[1, LEFT_LEG, LEFT_ARM], [-1, RIGHT_LEG, RIGHT_ARM]]) {
    made.limb(leg);
    made.rod([[side * 0.17, 1.08, 0], [side * 0.25, 0.86, 0.06], [side * 0.25, 0.6, 0.06]], [0.18, 0.17, 0.1], SCORCHED);
    made.rod([[side * 0.25, 0.63, 0.06], [side * 0.27, 0.38, -0.02], [side * 0.27, 0.1, 0.0]], [0.1, 0.13, 0.075], SCORCHED);
    made.plate([side * 0.26, 0.62, 0.15], [0.12, 0.3, 0.1], [0.1, 0, 0], SHELL);
    made.plate([side * 0.27, 0.32, 0.09], [0.11, 0.46, 0.08], [0, 0, 0], SHELL);
    made.rod([[side * 0.26, 0.68, 0.2], [side * 0.27, 0.86, 0.32]], [0.05, 0.004], SHELL, { sides: 5, steps: 3 });
    made.rod([[side * 0.27, 0.08, -0.1], [side * 0.27, 0.06, 0.14], [side * 0.28, 0.03, 0.34]], [0.08, 0.09, 0.03], SHELL, { sides: 7 });
    made.limb(arm);
    made.ball([side * 0.5, 2.0, 0], [0.24, 0.21, 0.25], SHELL);
    made.plate([side * 0.56, 2.06, 0], [0.3, 0.48, 0.24], [0, side * 1.4, side * 0.5], SHELL);
    for (const [out, high, back] of [[0.98, 2.24, -0.04], [0.88, 2.44, -0.1], [0.72, 2.52, -0.18]]) {
      made.rod([[side * (out - 0.3), high - 0.24, back * 0.4], [side * (out - 0.08), high - 0.1, back * 0.7], [side * out, high + 0.06, back]], [0.075, 0.05, 0.004], SHELL, { sides: 6, steps: 5 });
    }
    made.limb(BODY);
  }
  // The left arm hangs and claws; the right one holds the sword out.
  made.limb(LEFT_ARM);
  made.rod([[0.56, 1.92, 0], [0.7, 1.66, -0.02], [0.72, 1.46, 0.05]], [0.13, 0.11, 0.08], HIDE);
  made.rod([[0.72, 1.48, 0.05], [0.74, 1.28, 0.2], [0.7, 1.12, 0.36]], [0.09, 0.12, 0.07], SHELL);
  for (const finger of [-0.06, 0, 0.06]) {
    made.rod([[0.7 + finger, 1.1, 0.38], [0.69 + finger, 1.0, 0.46], [0.66 + finger, 0.9, 0.44]], [0.035, 0.028, 0.006], SHELL, { sides: 5, steps: 5 });
  }
  made.limb(RIGHT_ARM);
  made.rod([[-0.56, 1.92, 0], [-0.74, 1.72, 0.04], [-0.8, 1.54, 0.14]], [0.13, 0.11, 0.08], HIDE);
  made.rod([[-0.8, 1.56, 0.14], [-0.9, 1.44, 0.32], [-0.96, 1.4, 0.5]], [0.09, 0.12, 0.07], SHELL);
  // The cleaver: a long hilt, a broad ragged blade, all of it on fire.
  made.rod([[-0.8, 1.4, 0.46], [-1.1, 1.4, 0.54]], [0.035, 0.035], SCORCHED, { sides: 6, steps: 2 });
  const edge = [[0, 0.09, -0.09], [0.2, 0.15, -0.12], [0.4, 0.12, -0.1], [0.65, 0.17, -0.12], [0.9, 0.15, -0.16], [1.15, 0.22, -0.15], [1.4, 0.2, -0.22], [1.6, 0.27, -0.16], [1.68, 0.08, 0.0]];
  for (const thick of [-0.022, 0.022]) {
    made.shaper.grid(edge.map(([along, top, bottom]) => {
      return [top, top * 0.4, bottom * 0.4, bottom].map((over, column) => {
        const bulge = Number(column === 1 || column === 2) * thick;
        return [-1.08 - along * 0.97, 1.4 + over, 0.54 + along * 0.26 + bulge];
      });
    }), BURNING, { isTurned: thick > 0 });
  }
  return { geometry: made.build(), hip: 1.08, knee: 0.62, shoulder: 1.94 };
}

const FUR = { colour: [0.12, 0.11, 0.1], kind: 0.14 };

// The Eye of Riven: a Captain of the Fallen, four arms, a great collar, a masked head with
// four eyes and two high crests, and a long rifle in the upper hands.
function captainShape(THREE, detail) {
  const made = createSculptor(THREE, detail);
  made.rod([[0, 1.16, -0.02], [0, 1.44, 0.02], [0, 1.86, 0.08], [0, 2.16, 0.04]], [0.2, 0.17, 0.33, 0.16], HIDE, { sides: 13, flat: 0.75, steps: 12 });
  made.plate([0, 1.9, 0.24], [0.3, 0.55, 0.13], [-0.12, 0, 0], SHELL);
  made.plate([0, 1.5, 0.14], [0.19, 0.4, 0.09], [0.05, 0, 0], SHELL);
  // The collar of fur that stands round the neck.
  for (let tuft = 0; tuft < 22; tuft += 1) {
    const turn = -2.5 + (tuft / 21) * 5;
    const out = 0.27 + (tuft % 3) * 0.03;
    made.rod([[Math.sin(turn) * out * 0.8, 2.08, -Math.cos(turn) * out * 0.6 + 0.02], [Math.sin(turn) * out * 1.25, 2.26 + (tuft % 2) * 0.05, -Math.cos(turn) * out - 0.02], [Math.sin(turn) * out * 1.6, 2.24, -Math.cos(turn) * out * 1.35]], [0.06, 0.05, 0.004], FUR, { sides: 5, steps: 5 });
  }
  // The head: a long mask with a breather, and the crests.
  made.ball([0, 2.4, 0.18], [0.125, 0.17, 0.17], SHELL);
  made.rod([[0, 2.42, 0.32], [0, 2.3, 0.4], [0, 2.2, 0.36]], [0.07, 0.075, 0.04], SCORCHED, { sides: 7 });
  for (const side of [-1, 1]) {
    made.ball([side * 0.055, 2.46, 0.315], [0.034, 0.022, 0.025], BURNING, 1);
    made.ball([side * 0.085, 2.4, 0.3], [0.026, 0.018, 0.025], BURNING, 1);
    made.rod([[side * 0.06, 2.24, 0.36], [side * 0.12, 2.16, 0.42], [side * 0.08, 2.08, 0.46]], [0.03, 0.022, 0.005], SHELL, { sides: 5, steps: 5 });
    made.rod([[side * 0.07, 2.5, 0.12], [side * 0.18, 2.72, 0.0], [side * 0.17, 3.0, -0.14]], [0.06, 0.05, 0.005], SHELL, { sides: 6 });
    made.rod([[side * 0.1, 2.45, 0.08], [side * 0.28, 2.56, -0.04], [side * 0.36, 2.74, -0.14]], [0.045, 0.035, 0.005], SHELL, { sides: 6 });
  }
  // The cloak: two long tails and a torn sheet.
  const rows = Array.from({ length: 13 }, (unused, row) => {
    const share = row / 12;
    return Array.from({ length: 19 }, (nothing, column) => {
      const across = column / 9 - 1;
      const fold = 0.07 * Math.sin(across * 11 + 0.6) * share;
      const torn = Number(row === 12) * 0.13 * Math.sin(across * 17 + 1);
      return [across * (0.36 + share * 0.24), 2.1 - share * 1.55 + torn, -0.2 - share * 0.26 + fold + 0.16 * across * across];
    });
  });
  made.shaper.grid(rows, { colour: [0.05, 0.045, 0.05], kind: 0.12 });
  for (const [side, leg, arm] of [[1, LEFT_LEG, LEFT_ARM], [-1, RIGHT_LEG, RIGHT_ARM]]) {
    made.limb(leg);
    made.rod([[side * 0.13, 1.2, 0], [side * 0.22, 0.95, 0.12], [side * 0.24, 0.72, 0.14]], [0.14, 0.12, 0.08], HIDE);
    made.rod([[side * 0.24, 0.74, 0.14], [side * 0.25, 0.52, 0.0], [side * 0.25, 0.32, -0.12]], [0.08, 0.075, 0.05], SCORCHED);
    made.rod([[side * 0.25, 0.33, -0.12], [side * 0.25, 0.14, -0.02], [side * 0.26, 0.05, 0.16]], [0.055, 0.05, 0.06], SHELL);
    made.plate([side * 0.24, 0.76, 0.22], [0.09, 0.3, 0.08], [0.2, 0, 0], SHELL);
    made.plate([side * 0.2, 1.04, 0.14], [0.13, 0.46, 0.07], [0.1, side * 0.5, 0], SHELL);
    for (const toe of [-0.06, 0.06]) {
      made.rod([[side * 0.26, 0.05, 0.14], [side * 0.26 + toe, 0.05, 0.26], [side * 0.26 + toe * 1.5, 0.02, 0.36]], [0.045, 0.04, 0.008], SHELL, { sides: 5, steps: 4 });
    }
    made.limb(arm);
    made.ball([side * 0.38, 2.08, 0.02], [0.19, 0.15, 0.19], SHELL);
    made.plate([side * 0.42, 2.12, 0.02], [0.22, 0.42, 0.17], [0, side * 1.4, side * 0.5], SHELL);
    made.limb(BODY);
    // The lesser pair of arms, held in under the great ones.
    made.rod([[side * 0.22, 1.7, 0.08], [side * 0.42, 1.52, 0.08], [side * 0.44, 1.42, 0.2]], [0.065, 0.055, 0.04], HIDE);
    made.rod([[side * 0.44, 1.42, 0.2], [side * 0.34, 1.36, 0.42]], [0.05, 0.035], SCORCHED, { steps: 3 });
  }
  // The upper left hand is spread wide; the right one levels the rifle at you.
  made.limb(LEFT_ARM);
  made.rod([[0.42, 2.02, 0.02], [0.7, 1.86, 0.04], [0.86, 1.7, 0.12]], [0.105, 0.09, 0.065], HIDE);
  made.rod([[0.86, 1.7, 0.12], [0.94, 1.6, 0.34], [0.96, 1.62, 0.52]], [0.075, 0.1, 0.045], SCORCHED);
  for (const finger of [-0.05, 0, 0.05]) {
    made.rod([[0.96 + finger, 1.62, 0.52], [0.98 + finger * 1.6, 1.62, 0.64], [0.96 + finger * 1.8, 1.55, 0.72]], [0.03, 0.024, 0.005], SHELL, { sides: 5, steps: 4 });
  }
  made.limb(RIGHT_ARM);
  made.rod([[-0.42, 2.02, 0.02], [-0.66, 1.82, -0.04], [-0.72, 1.62, 0.06]], [0.105, 0.09, 0.065], HIDE);
  made.rod([[-0.72, 1.62, 0.06], [-0.68, 1.54, 0.28], [-0.62, 1.56, 0.42]], [0.075, 0.1, 0.045], SCORCHED);
  made.rod([[-0.64, 1.6, 0.1], [-0.6, 1.66, 0.62], [-0.56, 1.7, 1.3]], [0.06, 0.075, 0.03], SHELL, { sides: 6 });
  made.rod([[-0.61, 1.78, 0.42], [-0.59, 1.8, 0.8]], [0.035, 0.035], BURNING, { sides: 5, steps: 2 });
  made.rod([[-0.64, 1.6, 0.1], [-0.66, 1.5, -0.12]], [0.05, 0.085], SHELL, { sides: 5, steps: 2 });
  made.limb(BODY);
  return { geometry: made.build(), hip: 1.18, knee: 0.74, shoulder: 2.02 };
}

const FIGURE_VERTEX = `
  attribute vec3 aColour;
  attribute float aKind;
  attribute float aLimb;
  uniform float uSeconds;
  uniform float uTaken;
  uniform float uStride;
  uniform float uSwing;
  uniform vec2 uArms;
  uniform float uRoll;
  uniform float uCrouch;
  uniform float uGather;
  uniform vec3 uJoints;
  varying vec3 vPlace;
  varying vec3 vFront;
  varying vec3 vColour;
  varying vec3 vOwn;
  varying float vBurn;
  ${NOISE_CODE}
  void turnRound(inout vec3 place, inout vec3 front, float height, float angle) {
    float near = cos(angle);
    float far = sin(angle);
    place.yz = vec2(height, 0.0) + mat2(near, far, -far, near) * (place.yz - vec2(height, 0.0));
    front.yz = mat2(near, far, -far, near) * front.yz;
  }
  void main() {
    vec3 place = position;
    vec3 front = normal;
    vOwn = position;
    float isLeg = step(0.5, aLimb) * step(aLimb, 2.5);
    float isArm = step(2.5, aLimb);
    float side = mod(aLimb, 2.0) * 2.0 - 1.0;
    float swung = sin(uStride) * side;
    if (isLeg > 0.5) {
      float bent = smoothstep(uJoints.y + 0.08, uJoints.y - 0.08, position.y);
      float fold = (0.12 + max(0.0, cos(uStride) * side)) * uSwing * 1.5 + uCrouch * 1.1;
      turnRound(place, front, uJoints.y, -bent * fold);
      turnRound(place, front, uJoints.x, swung * uSwing + uCrouch * 0.55);
    }
    if (isArm > 0.5) {
      float lift = uArms.x;
      if (aLimb > 3.5) {
        lift = uArms.y;
      }
      if (aLimb > 3.5) {
        // The sword arm can also lift and drop sideways, round the shoulder.
        vec2 pivot = vec2(-0.5, uJoints.z);
        mat2 rolled = mat2(cos(uRoll), sin(uRoll), -sin(uRoll), cos(uRoll));
        place.xy = pivot + rolled * (place.xy - pivot);
        front.xy = rolled * front.xy;
      }
      turnRound(place, front, uJoints.z, lift - swung * uSwing * 0.7 * (1.0 - clamp(abs(lift), 0.0, 1.0)));
    }
    // The body leans into a run, and sways.
    float upper = max(0.0, place.y - uJoints.x) * (1.0 - isLeg);
    place.z += upper * uSwing * 0.28;
    place.y += abs(cos(uStride)) * uSwing * 0.07 - uCrouch * 0.22;
    // Taken: the edges are never still.
    float shake = noiseAt(position * 3.0 + vec3(0.0, -uSeconds * 1.7, 0.0)) - 0.5;
    place += front * shake * uTaken * (0.03 + 0.10 * aKind);
    // Coming and going: the whole figure curls into a point.
    vec3 heart = vec3(0.0, uJoints.z * 0.8, 0.0);
    float curl = uGather * (4.0 + position.y);
    vec3 away = place - heart;
    away.xy = mat2(cos(curl), sin(curl), -sin(curl), cos(curl)) * away.xy;
    place = heart + away * (1.0 - uGather);
    vec4 seen = modelMatrix * vec4(place, 1.0);
    vPlace = seen.xyz;
    vFront = mat3(modelMatrix) * front;
    vColour = aColour;
    vBurn = aKind;
    gl_Position = projectionMatrix * viewMatrix * seen;
  }
`;

const FIGURE_FRAGMENT = `
  varying vec3 vPlace;
  varying vec3 vFront;
  varying vec3 vColour;
  varying vec3 vOwn;
  varying float vBurn;
  uniform float uTaken;
  uniform float uFlash;
  uniform float uFire;
  uniform vec3 uFireColour;
  ${LIGHT_CODE}
  ${NOISE_CODE}
  void main() {
    vec3 front = normalize(vFront + vec3(0.0, 0.00001, 0.0));
    vec3 toEye = normalize(cameraPosition - vPlace);
    if (dot(front, toEye) < 0.0) {
      front = -front;
    }
    vec3 grit = texture2D(uNoise, vOwn.xy * 1.3 + vOwn.z).rgb;
    vec3 living = lit(vColour * (0.55 + 0.8 * grit.g), vPlace, front, 0.5, 0.35, 1.0);
    // The Taken look: black glass with sharp white edges, white cracks and flecks that
    // drift up the body, and parts that burn outright.
    float rim = 1.0 - max(dot(front, toEye), 0.0);
    float crawl = smokeAt(vOwn * 4.2 + vec3(0.0, -uSeconds * 0.9, uSeconds * 0.15));
    float fine = noiseAt(vOwn * 19.0 + vec3(0.0, -uSeconds * 1.6, 0.0));
    float edge = smoothstep(0.66, 0.92, rim) * (0.35 + 1.5 * crawl * crawl);
    float flecks = smoothstep(0.63, 0.68, crawl * 0.5 + fine * 0.52) * (0.03 + smoothstep(1.2, 0.1, vOwn.y)) * 0.6;
    float cracks = pow(1.0 - abs(crawl - 0.5) * 2.0, 14.0) * 0.5 * rim * rim;
    float hot = smoothstep(0.12, 0.95, vBurn);
    float burn = hot * (uFire + 0.35) * smoothstep(0.42, 0.66, crawl * 0.75 + fine * 0.2 + hot * 0.16) * (0.35 + 1.9 * crawl * crawl);
    vec3 cream = mix(vec3(1.0, 0.62, 0.24), uFireColour, smoothstep(0.1, 0.9, burn + edge));
    vec3 taken = vec3(0.004, 0.005, 0.008) + uFireColour * (edge * 0.85 + flecks + cracks) + cream * burn * 1.7;
    vec3 colour = mix(living, taken, uTaken) + uFireColour * uFlash;
    gl_FragColor = vec4(mix(hazed(colour, vPlace), colour, uTaken * 0.75), 1.0);
  }
`;

// Everybody shares these shapes. make(kind) returns a figure { mesh, uniforms }; the uniforms
// are its dials: how Taken it is, its stride, its arms, how far it has curled away and so on.
export function createFigures(THREE, light, detail) {
  const shapes = { guardian: guardianShape(THREE, detail), knight: knightShape(THREE, detail), captain: captainShape(THREE, detail) };
  const fires = { guardian: [0.92, 1.0, 1.08], knight: [1.12, 1.03, 0.82], captain: [0.88, 1.0, 1.12] };
  return {
    make(kind) {
      const { geometry, hip, knee, shoulder } = shapes[kind];
      const uniforms = {
        uTaken: { value: 1 }, uStride: { value: 0 }, uSwing: { value: 0 }, uArms: { value: new THREE.Vector2(0, 0) }, uRoll: { value: 0 }, uCrouch: { value: 0 }, uGather: { value: 0 },
        uFlash: { value: 0 }, uFire: { value: 0.8 }, uFireColour: { value: new THREE.Color(...fires[kind]) }, uJoints: { value: new THREE.Vector3(hip, knee, shoulder) },
      };
      const mesh = new THREE.Mesh(geometry, light.makeMaterial({ vertexShader: FIGURE_VERTEX, fragmentShader: FIGURE_FRAGMENT, side: THREE.DoubleSide, uniforms }));
      mesh.frustumCulled = false;
      mesh.visible = false;
      return { mesh, uniforms };
    },
    dispose() {
      for (const shape of Object.values(shapes)) {
        shape.geometry.dispose();
      }
    },
  };
}

/* ---- Fire, smoke and light ---- */

// A sheet of fire that always faces the camera. It streams off to `lean` (across, up).
export function makeFlames(THREE, light, { wide, tall, colour, lean = [0, 1] }) {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uSeconds: light.uniforms.uSeconds, uShare: { value: 1 }, uSeed: { value: 0 }, uColour: { value: new THREE.Color(...colour) }, uLean: { value: new THREE.Vector2(...lean) } },
    vertexShader: `
      varying vec2 vSpot;
      void main() {
        vSpot = position.xy * 2.0;
        vec4 middle = viewMatrix * modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        gl_Position = projectionMatrix * (middle + vec4(position.x * ${wide.toFixed(2)}, position.y * ${tall.toFixed(2)}, 0.0, 0.0));
      }
    `,
    fragmentShader: `
      uniform float uSeconds;
      uniform float uShare;
      uniform float uSeed;
      uniform vec3 uColour;
      uniform vec2 uLean;
      varying vec2 vSpot;
      ${NOISE_CODE}
      void main() {
        vec2 spot = vSpot;
        vec2 flow = uLean * uSeconds * 1.7;
        vec2 bent = vec2(smokeAt(vec3(spot * 1.7 - flow * 0.6, uSeed)), smokeAt(vec3(spot * 1.7 - flow * 0.6 + 6.0, uSeed))) - 0.5;
        float lick = smokeAt(vec3(spot * 2.4 + bent * 2.6 - flow, uSeed + uSeconds * 0.3));
        float thread = 1.0 - abs(smokeAt(vec3(spot * 4.4 + bent * 4.6 - flow * 1.6, uSeed + 4.0)) - 0.5) * 2.0;
        // Widest where it starts, drawn out along the way it blows.
        float along = dot(spot, uLean);
        float across = length(spot - uLean * along);
        float body = smoothstep(1.0, 0.1, across * (1.25 + along * 0.5) + abs(along - 0.05) * 0.72 + (0.5 - lick) * 1.5);
        float light = body * (0.10 + 1.5 * lick * lick + 1.5 * pow(thread, 6.0)) * smoothstep(1.0, 0.75, length(spot));
        vec3 colour = mix(uColour * vec3(1.0, 0.66, 0.34), uColour, smoothstep(0.1, 0.8, light));
        gl_FragColor = vec4(colour * light * 1.7 * uShare, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  mesh.visible = false;
  return mesh;
}

// Taken essence on the ground: a white ball of light in a dark shell, with its own glow.
export function makeOrb(THREE, light) {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uSeconds: light.uniforms.uSeconds, uShare: { value: 1 } },
    vertexShader: `
      varying vec2 vSpot;
      void main() {
        vSpot = position.xy * 2.0;
        vec4 middle = viewMatrix * modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        gl_Position = projectionMatrix * (middle + vec4(position.xy * 3.4, 0.0, 0.0));
      }
    `,
    fragmentShader: `
      uniform float uSeconds;
      uniform float uShare;
      varying vec2 vSpot;
      ${NOISE_CODE}
      void main() {
        vec2 spot = vSpot * 1.7;
        float far = length(spot);
        float swirl = smokeAt(vec3(spot * 5.0, uSeconds * 0.8));
        float core = smoothstep(0.30, 0.10, far + (swirl - 0.5) * 0.12);
        float shell = smoothstep(0.045, 0.0, abs(far - 0.36 - (swirl - 0.5) * 0.05)) * (0.4 + swirl);
        float turning = atan(spot.y, spot.x);
        float rays = pow(max(0.0, noiseAt(vec3(cos(turning) * 5.0, sin(turning) * 5.0, uSeconds * 0.7))), 3.0);
        float glow = exp(-far * 3.4) * (0.6 + rays * 1.6);
        float dark = smoothstep(0.40, 0.30, far) * (1.0 - core) * 0.85;
        vec3 colour = vec3(0.92, 0.96, 1.15) * (core * 3.6 + shell * 1.5) + vec3(0.62, 0.66, 1.25) * glow * 1.2;
        float cover = max(dark, max(core, shell));
        gl_FragColor = vec4(colour * smoothstep(1.7, 1.0, far) * uShare, cover * uShare);
      }
    `,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 7;
  mesh.visible = false;
  return mesh;
}

// A barrier of the Taken across a doorway: a curtain of slow black smoke with white in it.
export function makeBarrier(THREE, light, { wide, tall }) {
  const material = light.makeMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uShare: { value: 1 }, uSeed: { value: 0 } },
    vertexShader: `
      varying vec3 vPlace;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vPlace = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(vPlace, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uShare;
      uniform float uSeed;
      varying vec3 vPlace;
      varying vec2 vUv;
      ${LIGHT_CODE}
      ${NOISE_CODE}
      void main() {
        vec2 spot = vec2((vUv.x - 0.5) * ${wide.toFixed(1)}, vUv.y * ${tall.toFixed(1)});
        float slow = uSeconds * 0.13;
        vec2 bent = vec2(smokeAt(vec3(spot * 0.45, slow + uSeed)), smokeAt(vec3(spot * 0.45 + 7.0, slow + uSeed))) - 0.5;
        float broad = smokeAt(vec3(spot * vec2(0.55, 0.38) + bent * 3.4 + vec2(0.0, -slow * 2.0), uSeed + slow));
        float fine = smokeAt(vec3(spot * vec2(1.6, 1.1) + bent * 5.6 + vec2(0.0, -slow * 3.4), uSeed + 3.0));
        float threads = pow(1.0 - abs(broad - 0.5) * 2.0, 10.0);
        float wisps = pow(1.0 - abs(fine - 0.5) * 2.0, 7.0) * smoothstep(0.36, 0.7, broad);
        // Torn at the sides and the top, so it never looks like a board.
        float torn = (fine - 0.5) * 0.10;
        float corner = length(max(abs(vec2((vUv.x - 0.5) * 2.0, vUv.y)) - vec2(0.72, 0.68), 0.0) / vec2(0.26, 0.30));
        float edge = smoothstep(1.0, 0.72, corner + torn * 2.0);
        vec3 colour = vec3(0.004, 0.005, 0.008) + vec3(0.95, 0.91, 0.82) * (threads * 0.42 + wisps * 0.22) * (0.35 + 0.9 * fine);
        // It lifts from the floor up, and burns white along the seam as it goes.
        float seam = (1.0 - uShare) * 1.25 - 0.15 + (fine - 0.5) * 0.22;
        float left = smoothstep(seam, seam + 0.05, vUv.y);
        float hot = smoothstep(0.10, 0.0, abs(vUv.y - seam - 0.03)) * step(uShare, 0.995) * step(0.005, uShare);
        colour += vec3(0.9, 1.0, 1.1) * hot * 1.4;
        gl_FragColor = vec4(hazed(colour, vPlace), edge * left * (0.93 + 0.07 * broad));
      }
    `,
  });
  const geometry = new THREE.PlaneGeometry(wide, tall, 1, 1);
  geometry.translate(0, tall / 2, 0);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = 2;
  return mesh;
}

// A plate: a dark blue disc of broken white arcs that turn, one inside another, over thin
// violet lines. `radius` is its size in metres.
export function makePlate(THREE, light, radius) {
  const geometry = new THREE.CircleGeometry(radius, 72);
  geometry.rotateX(-Math.PI / 2);
  const uniforms = {
    uLit: { value: 1 }, uTurn: { value: 0 }, uPale: { value: 0 }, uRed: { value: 0 }, uStood: { value: 0 }, uSeed: { value: 0 }, uWave: { value: 9 },
  };
  const mesh = new THREE.Mesh(geometry, light.makeMaterial({
    uniforms,
    vertexShader: `
      varying vec3 vPlace;
      varying vec2 vSpot;
      void main() {
        vSpot = position.xz / ${radius.toFixed(2)};
        vPlace = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(vPlace, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uLit;
      uniform float uTurn;
      uniform float uPale;
      uniform float uRed;
      uniform float uStood;
      uniform float uSeed;
      varying vec3 vPlace;
      varying vec2 vSpot;
      ${LIGHT_CODE}
      float cell(float number) {
        return fract(sin(number * 91.7 + uSeed * 13.1) * 43758.5);
      }
      void main() {
        float far = length(vSpot);
        float thin = fwidth(far) + 0.0015;
        vec3 grit = texture2D(uNoise, vPlace.xz * 0.5).rgb;
        vec3 ground = mix(vec3(0.007, 0.009, 0.026), vec3(0.018, 0.021, 0.04), grit.g);
        vec3 colour = lit(ground, vPlace, vec3(0.0, 1.0, 0.0), 0.3, 0.1, 1.0);
        float arcs = 0.0;
        for (int index = 0; index < 15; index++) {
          float number = float(index);
          // Every ring has its own middle, so they wind like a spiral.
          float lean = cell(number + 20.0) * 6.283 + uTurn * (0.35 + cell(number) * 0.8) * (mod(number, 2.0) * 2.0 - 1.0);
          vec2 middle = vec2(cos(lean), sin(lean)) * 0.045;
          vec2 spot = vSpot - middle;
          float home = 0.27 + number * 0.048 + cell(number + 5.0) * 0.018;
          float turn = fract(atan(spot.y, spot.x) / 6.2832 + lean * 0.5);
          float wide = (0.0022 + 0.0062 * cell(number + 9.0) * cell(number + 9.5)) * (0.5 + 0.9 * sin(turn * 3.1416));
          float line = 1.0 - smoothstep(wide, wide + thin * 1.3, abs(length(spot) - home));
          float shown = smoothstep(0.0, 0.02, turn) * smoothstep(0.45 + 0.5 * cell(number + 2.0), 0.40 + 0.5 * cell(number + 2.0), turn);
          float dashes = mix(1.0, smoothstep(0.32, 0.42, abs(fract(turn * (70.0 + number * 9.0)) - 0.5) + 0.12), step(0.62, cell(number + 14.0)) * smoothstep(0.012, 0.004, thin));
          float glow = exp(-abs(length(spot) - home) * 52.0) * 0.045;
          arcs = max(arcs, (line * dashes + glow) * shown);
        }
        // The hub: a dark lens with a ring round it.
        float hub = smoothstep(0.25, 0.235, far);
        arcs = max(arcs, (1.0 - smoothstep(0.006, 0.006 + thin * 1.4, abs(far - 0.25))) * 0.9);
        arcs *= 1.0 - hub * step(far, 0.235);
        // Violet lines cut straight across.
        float chords = 0.0;
        for (int index = 0; index < 9; index++) {
          float number = float(index);
          float lean = cell(number + 40.0) * 3.1416 + uTurn * 0.06;
          float home = (cell(number + 50.0) - 0.5) * 1.5;
          chords = max(chords, 1.0 - smoothstep(0.002, 0.002 + thin * 1.2, abs(dot(vSpot, vec2(cos(lean), sin(lean))) - home)));
        }
        float inside = smoothstep(1.0, 0.965, far);
        float breath = 0.88 + 0.12 * sin(uSeconds * 1.3 + uSeed);
        vec3 white = mix(vec3(0.72, 0.86, 1.25), vec3(1.15, 1.08, 0.9), uPale);
        white = mix(white, vec3(1.5, 0.20, 0.12), uRed);
        colour += white * arcs * inside * (1.15 + 0.6 * uStood) * mix(breath, 0.30, uPale) * uLit;
        colour += mix(vec3(0.42, 0.30, 0.60), vec3(1.0, 0.12, 0.08), uRed) * chords * (1.0 - hub) * inside * 0.20 * uLit * (1.0 - uPale * 0.7);
        colour += mix(vec3(0.02, 0.03, 0.09), vec3(0.40, 0.03, 0.02), uRed) * inside * (0.05 + 0.3 * uStood + uRed * 0.2) * (1.0 - uPale) * uLit;
        gl_FragColor = vec4(hazed(colour, vPlace), 1.0);
      }
    `,
  }));
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}

// A ring of light that runs out over the floor: white when a plate is cleansed, black and
// white when the essence was the wrong one.
export function makeWave(THREE) {
  const geometry = new THREE.CircleGeometry(1, 64);
  geometry.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uShare: { value: 1 }, uDark: { value: 0 } },
    vertexShader: `
      varying vec2 vSpot;
      void main() {
        vSpot = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uShare;
      uniform float uDark;
      varying vec2 vSpot;
      ${NOISE_CODE}
      void main() {
        float far = length(vSpot);
        float torn = smokeAt(vec3(vSpot * 6.0, uShare * 2.0));
        float ring = smoothstep(0.16, 0.0, abs(far - 0.94 + torn * 0.14)) * smoothstep(1.0, 0.97, far);
        float fade = (1.0 - uShare) * (1.0 - uShare * 0.4);
        float shade = smoothstep(1.0, 0.2, far + torn * 0.5) * uDark * fade;
        vec3 colour = vec3(1.7, 1.75, 1.9) * ring * fade + vec3(0.7, 0.8, 1.0) * smoothstep(1.0, 0.0, far) * fade * fade * 0.8 * (1.0 - uDark);
        float cover = max(shade, ring * fade);
        gl_FragColor = vec4(colour / max(cover, 0.05), cover);
      }
    `,
  }));
  mesh.renderOrder = 5;
  mesh.visible = false;
  return mesh;
}

// The beam that each won round sends from the globe to the sun disc.
export function makeBeam(THREE, light, from, to) {
  const middle = add(from, add(to, from, -1), 0.5);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array([...from, ...from, ...to, ...to]), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array([-1, 0, 1, 0, -1, 1, 1, 1]), 2));
  geometry.setIndex([0, 1, 2, 1, 3, 2]);
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uSeconds: light.uniforms.uSeconds, uShare: { value: 0 }, uReach: { value: 1 }, uWay: { value: new THREE.Vector3(...add(to, middle, -1)).normalize() } },
    vertexShader: `
      uniform vec3 uWay;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 beside = normalize(cross(uWay, cameraPosition - position));
        gl_Position = projectionMatrix * viewMatrix * vec4(position + beside * uv.x * 1.5, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uSeconds;
      uniform float uShare;
      uniform float uReach;
      varying vec2 vUv;
      ${NOISE_CODE}
      void main() {
        float across = abs(vUv.x);
        float smoke = smokeAt(vec3(vUv.x * 2.0, vUv.y * 14.0 - uSeconds * 3.0, uSeconds * 0.3));
        float light = exp(-across * across * 70.0) * 4.0 + exp(-across * 5.0) * (0.35 + smoke);
        light *= smoothstep(uReach, uReach - 0.03, vUv.y) * smoothstep(1.0, 0.7, across);
        gl_FragColor = vec4(vec3(1.15, 0.92, 0.56) * light * uShare, 1.0);
      }
    `,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 8;
  mesh.visible = false;
  return mesh;
}

// Dust: white specks that drift slowly down through the light, always round the camera. One
// in three is a bigger, brighter flake.
export function makeDust(THREE, light, count) {
  const square = new THREE.PlaneGeometry(1, 1);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", square.getAttribute("position"));
  geometry.setIndex(square.index);
  const random = (index, part) => { return Math.abs(Math.sin(index * 12.9898 + part * 78.233) * 43758.5453) % 1; };
  geometry.setAttribute("aPlace", new THREE.InstancedBufferAttribute(Float32Array.from({ length: count * 4 }, (unused, index) => { return random(Math.floor(index / 4), index % 4); }), 4));
  geometry.instanceCount = count;
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uSeconds: light.uniforms.uSeconds },
    vertexShader: `
      attribute vec4 aPlace;
      uniform float uSeconds;
      varying vec2 vSpot;
      varying float vLight;
      void main() {
        vSpot = position.xy * 2.0;
        vec3 size = vec3(11.0, 6.5, 11.0);
        vec3 drift = vec3(sin(uSeconds * 0.21 + aPlace.w * 40.0) * 0.5, -uSeconds * (0.10 + aPlace.w * 0.16), cos(uSeconds * 0.17 + aPlace.w * 30.0) * 0.5);
        vec3 spot = mod(aPlace.xyz * size + drift - cameraPosition, size) - size * 0.5;
        float far = length(spot);
        vLight = smoothstep(5.4, 2.5, far) * smoothstep(0.9, 1.9, far) * (0.35 + 0.65 * fract(aPlace.w * 17.0));
        float flake = step(0.667, fract(aPlace.w * 23.0));
        vLight *= 1.0 + flake;
        vec4 seen = viewMatrix * vec4(cameraPosition + spot, 1.0);
        vec2 grown = position.xy * (0.017 + 0.022 * aPlace.w * aPlace.w) * (1.0 + flake * 0.4) * vec2(1.0, 1.0 + 0.5 * fract(aPlace.w * 7.0));
        gl_Position = projectionMatrix * (seen + vec4(grown, 0.0, 0.0));
      }
    `,
    fragmentShader: `
      varying vec2 vSpot;
      varying float vLight;
      void main() {
        gl_FragColor = vec4(vec3(1.0, 0.98, 0.90) * smoothstep(1.0, 0.2, length(vSpot)) * vLight * 1.1, 1.0);
      }
    `,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 9;
  return mesh;
}

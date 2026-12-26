// Explore: what the Traveler's light grew in Macrocosm's hall. Broad pale sheets sweep
// nearly level from the upper left into the hall and thin out to points, three or four
// layers of them with plain haze between. Beside the lane a red and orange tongue as
// broad as a car runs up to the left dark post, with orange grass on both sides and a tuft
// of white blades at its end, and a smooth white fin lies beside the left plate. Under the
// floor, where the raid shows nothing, only a few quiet ribbons go on.
import { leafWidth, tornWidth } from "../../play/macrocosm-scene-growths.js";
import { seededRandom } from "../../play/macrocosm-scene-paint.js";

// What a petal is made of, as the shader in macrocosm-scene-growths.js counts. The last one
// is only known here: see macrocosm-look.js.
const [BLADE, FOLD, CORAL, SWEEP, FIN] = [1, 2, 4, 5, 6];

// The great sheets: points from the root to the tip, half width, which way they look, how
// hollow they are, and how far they turn over on the way.
const SHEETS = [
  [[[-68, 47, -34], [-48, 42, -42], [-30, 37, -49], [-12, 34, -54]], 7, [0.1, 0.35, 0.9], 0.3, 0.3],
  [[[-68, 38, -8], [-50, 36, -20], [-34, 31, -30], [-17, 28.6, -37]], 6.4, [0.2, 0.5, 0.85], -0.3, 0.4],
  [[[-68, 30, -46], [-50, 30, -50], [-32, 26, -54], [-13, 24.6, -57]], 5.4, [0.1, 0.5, 0.86], 0.34, -0.3],
  [[[-68, 28, 2], [-54, 27, -12], [-40, 23, -26], [-26, 20.4, -37]], 5, [0.35, 0.5, 0.8], -0.36, 0.5],
  [[[-68, 19, -30], [-52, 20.6, -38], [-36, 17.6, -46], [-19, 16.6, -53]], 4.6, [0.15, 0.6, 0.8], 0.35, 0.4],
  [[[-68, 14, -58], [-52, 15.4, -56], [-36, 13.4, -57], [-20, 13.4, -58]], 3.8, [0.1, 0.55, 0.82], -0.36, -0.4],
  [[[-68, 45, 6], [-56, 41, 14], [-48, 35, 24], [-44, 31.6, 37]], 6.6, [0.85, 0.35, 0.2], 0.3, 0.3],
  [[[-68, 33, -14], [-58, 31, 2], [-51, 26.4, 16], [-47, 24, 30]], 4.8, [0.85, 0.45, 0.15], -0.34, 0.4],
  [[[-30, 8, -40], [-38, 15, -25], [-44, 14, -8], [-46, 9, 10], [-44, 6.8, 23]], 2.6, [0.7, 0.62, 0.3], 0.45, 0.5],
  [[[-68, 9, -20], [-55, 12.4, -22], [-44, 11.6, -27], [-32, 9.4, -36]], 3, [0.3, 0.75, 0.6], -0.4, 0.6],
];
// Combs of thin white spines on the edges of some sheets: root, the way they lean, count.
const COMBS = [[[-20, 27.6, -36], [1, -0.35, -0.3], 7], [[-24, 19.6, -38], [1, -0.3, -0.3], 6], [[-46, 24.4, 27], [0.3, -0.35, 1], 6]];
// The small white blossoms, shaped like stars, near the lit towers of the left wall.
const BLOSSOMS = [[[-58, 23, 6.4], 3.4], [[-59.6, 15, 18.6], 2.6], [[-60, 19, -9], 2.4]];
const RIBBONS = [
  { points: [[-70, -34, 34], [-40, -22, 24], [-14, -19, 12], [12, -21, -6], [44, -36, -20]], wide: 3.6, facing: [0.2, 0.9, 0.4], cup: -0.36 },
  { points: [[-70, -16, -14], [-46, -13, -18], [-24, -18, -34], [-6, -33, -44], [2, -58, -52]], wide: 4, facing: [0.3, 0.7, 0.6], cup: 0.4 },
];

// The great sheets with their combs, the ribbons under the floor and the blossoms.
function addSheets(kit) {
  SHEETS.forEach(([points, wide, facing, cup, twist], index) => {
    const torn = tornWidth(wide, index + 3);
    // Full at the wall, and drawn out to a long point at the other end.
    const width = (share) => { return Math.max(0.03, wide * 0.55 * Math.min(1, share * 6 + 0.75) * Math.pow(Math.max(1 - share, 0), 0.75) + torn(share) * 0.45 * (1 - share * 0.4)); };
    kit.petal({ points, facing, width, cup: () => { return cup; }, thick: 0.05, ruffle: 0.35, twist, material: SWEEP, seed: index + 1 });
  });
  COMBS.forEach(([root, way, count], comb) => {
    for (let spine = 0; spine < count; spine += 1) {
      const start = root.map((value, axis) => { return value + (spine - count / 2) * [0.5, 0.42, 0.5][axis] * (1 - 2 * (comb % 2) * Number(axis === 1)); });
      const long = 5 + ((spine * 3) % 4) * 1.1;
      const bend = start.map((value, axis) => { return value + way[axis] * long * 0.5 + [0, 0.9, 0][axis]; });
      const tip = start.map((value, axis) => { return value + way[axis] * long + [0, -0.5 - spine * 0.12, 0][axis]; });
      kit.petal({ points: [start, bend, tip], facing: [0.2, 0.5, 0.8], width: leafWidth(0.16), cup: () => { return 0.4; }, thick: 0.4, material: BLADE, seed: 90 + spine }, 0.3);
    }
  });
  RIBBONS.forEach(({ points, wide, facing, cup }, index) => {
    kit.petal({ points, facing, width: tornWidth(wide, index + 7), cup: () => { return cup; }, thick: 0.12, ruffle: 0.8, twist: 0.6 - index * 0.3, material: SWEEP, seed: index + 11 }, 0.8);
  });
  // The blossoms: six slim petals each.
  BLOSSOMS.forEach(([[x, y, z], reach], blossom) => {
    for (let petal = 0; petal < 6; petal += 1) {
      const angle = (petal / 6) * Math.PI * 2 + blossom;
      const long = reach * (0.5 + ((petal * 5) % 3) * 0.08);
      const [up, along] = [Math.sin(angle) * long, Math.cos(angle) * long];
      kit.petal({ points: [[x, y, z], [x + 0.6, y + up * 0.5, z + along * 0.5], [x + 0.3, y + up, z + along]], facing: [1, 0, 0], width: leafWidth(reach * 0.13, 0.03), cup: () => { return 0.3; }, thick: 0.06, material: FIN, seed: 33 + petal }, 0.24);
    }
  });
}

// The tongue on the floor by the lane, and what grows round it.
function addTongue(kit) {
  const random = seededRandom(219);
  // It lies over the steps from the floor down to the lane, highest in the middle.
  const folds = [
    { points: [[-15.4, -0.1, -14.4], [-13.4, 1.5, -17], [-11.4, 1.9, -20.6], [-9.7, 1.3, -24], [-7.6, -0.2, -27]], wide: 2.1, cup: -0.5, seed: 61 },
    { points: [[-14.6, -0.1, -18.6], [-13, 1, -21], [-11, 1.2, -24], [-9.4, 0.2, -26.8]], wide: 1.5, cup: -0.55, seed: 64 },
    { points: [[-12.2, -0.1, -14.6], [-10.8, 0.8, -16.8], [-9.5, 0.9, -19.4], [-8.2, -0.5, -22.4]], wide: 1.2, cup: -0.5, seed: 67 },
    { points: [[-16.8, -0.1, -20.6], [-15, 0.6, -22.8], [-13, 0.6, -25.4], [-11.4, -0.1, -28]], wide: 1.1, cup: -0.5, seed: 70 },
  ];
  for (const { points, wide, cup, seed } of folds) {
    kit.petal({ points, facing: [0.1, 1, 0.1], width: leafWidth(wide, 0.05), cup: () => { return cup; }, thick: 0.24, ruffle: 0.5, material: FOLD, seed });
  }
  // White blades at its end, five to six metres tall, pink only at the root.
  const blades = [[6, 2.8, 0.42], [5.6, 1, 0.4], [5.1, 4.2, 0.36], [4.4, -1.6, 0.34], [5.7, -0.5, 0.36], [3.7, 3.7, 0.3], [4.1, -3, 0.28], [2.8, 2.4, 0.24]];
  blades.forEach(([tall, reach, wide], index) => {
    const [x, z] = [-9.4 + (index % 4) * 0.42, -24.4 + (index % 3) * 0.5];
    kit.petal({
      points: [[x, -0.6, z], [x - reach * 0.16, tall * 0.4, z + 0.1], [x + reach * 0.24, tall * 0.82, z + 0.4], [x + reach, tall, z + 0.7]],
      facing: [0.3, -0.25, 1], width: leafWidth(wide), cup: () => { return 0.5; }, thick: 0.16, material: BLADE, seed: 50 + index,
    }, 0.55);
  });
  // Grass on both sides of it, in tufts.
  for (let stalk = 0; stalk < kit.steps(950, 190); stalk += 1) {
    const share = random();
    const side = Math.sign(random() - 0.42);
    const x = -15 + share * 6.4 + side * (1.5 + random() * 1.5);
    const z = -15 - share * 11.4 + side * (0.6 + random());
    kit.stalk([x, groundUnder(x, z), z], { tall: 0.5 + random() * 0.65, lean: (random() - 0.5) * 1.3, wide: 0.032, seed: stalk });
  }
  // Small pink bubbles run up the steps on the left.
  for (let bubble = 0; bubble < kit.steps(46, 14); bubble += 1) {
    const share = random();
    const [x, z] = [-8.6 - share * 4.4 + random() * 1.6, -30.4 - share * 5.4 + random() * 2];
    const y = -0.5 + share * 1.6;
    const size = 0.08 + random() * random() * 0.26;
    kit.petal({ points: [[x - size, y, z], [x, y + size * 1.2, z], [x + size, y, z]], facing: [0, 1, 0.3], width: (along) => { return size * Math.sin(Math.PI * Math.min(0.96, along * 0.9 + 0.06)); }, cup: () => { return -0.4; }, thick: 0.7, material: CORAL, seed: 100 + (bubble % 5) }, 0.2);
  }
  // The smooth white fin beside the left plate.
  kit.petal({ points: [[-21.4, -0.4, -1.6], [-20.2, 1.5, -5], [-19.8, 2, -8.6], [-20.6, 1.2, -12], [-22, -0.4, -14.6]], facing: [0.9, 0.25, 0.1], width: leafWidth(1.05, 0.05), cup: () => { return 0.5; }, thick: 0.12, material: FIN, seed: 77 });
}

// How high the floor is under the tongue: the steps down to the lane begin there.
function groundUnder(x, z) {
  const edge = 9.6 + (Math.abs(z) - 13.5) * 0.04;
  const inwards = Math.min(1, Math.max(0, (edge + x) / 1.6));
  return -0.9 * inwards - 0.04;
}

// Builds all that grew in the hall.
export function buildGrowths(kit) {
  addSheets(kit);
  addTongue(kit);
}

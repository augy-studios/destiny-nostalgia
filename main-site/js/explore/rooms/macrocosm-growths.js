// Explore: the Traveler's growths where the game never looks. The great petals
// on the left come out of the wall by the way in, ribbons with pink ends run
// under the floor and up out of the depth, a second flower opens halfway up, and
// feathers of red and pink have settled on the left platforms.
import { leafWidth, tornWidth } from "../../play/macrocosm-scene-growths.js";

// What a petal is made of, as the shader in macrocosm-scene-growths.js counts.
// The last one is only known here: see macrocosm-look.js.
const [PEARL, BLADE, FOLD, SWEEP, LEAF] = [0, 1, 2, 5, 6];

// Where the game's petals begin, and where they came from.
const ROOTS = [
  [[[-40, 29.4, 7], [-48, 34, 22], [-54, 37.6, 33]], 8.2, [0.75, -0.35, 0.55], 0.4],
  [[[-42.6, 18, 6.4], [-50, 21, 20], [-55, 23, 30]], 6.8, [0.62, 0.35, 0.7], -0.34],
  [[[-43, 9.7, 5], [-50, 11, 16], [-60, 12, 27]], 5.8, [0.5, 0.66, 0.56], 0.36],
  [[[-38, 1.5, 9], [-44, 3, 18], [-50, 2, 30]], 4.8, [0.4, 0.8, 0.4], -0.4],
  [[[-30, 37.6, -3], [-34, 42, 4], [-38, 49, 11]], 5.8, [0.8, -0.2, 0.6], 0.4],
];
const RIBBONS = [
  { points: [[-60, -30, 24], [-34, -17, 17], [-12, -13, 7], [10, -15, -4], [36, -27, -12]], wide: 3.4, facing: [0.2, 0.9, 0.4], cup: -0.36 },
  { points: [[-60, -14, -10], [-38, -10, -12], [-17, -13.5, -21], [-4, -25, -29], [2, -44, -34]], wide: 3.8, facing: [0.3, 0.7, 0.6], cup: 0.4 },
  { points: [[-24, -48, 34], [-17, -26, 24], [-19.5, -9, 17], [-29, 1.5, 15], [-42, 8, 19]], wide: 2.6, facing: [0.7, 0.3, 0.6], cup: -0.45 },
  { points: [[-60, 5, -24], [-44, 5.4, -20], [-31, 2.4, -19], [-20.4, 0.4, -24], [-12, -7, -31]], wide: 3.6, facing: [0.35, 0.85, 0.4], cup: 0.42 },
];
// Single petals in front of the great ones, kept to the side so that the platforms stay
// clear: [root, bend, tip], half width, which way they look, how hollow they are.
const LEAVES = [
  [[[-38, 1, 1], [-32.6, 4.6, -5.4], [-27, 9.6, -12]], 1.6, [0.6, 0.3, 0.75], 0.42],
  [[[-41, 5, 3], [-35, 11, -5], [-30.6, 18.6, -13]], 2, [0.8, 0.1, 0.6], 0.45],
  [[[-42, 13, 2], [-37, 20.6, -5], [-29, 25, -12.4]], 1.8, [0.7, -0.4, 0.6], 0.42],
  [[[-35, 5, -14], [-30, 10, -19.4], [-25.6, 17, -23.6]], 1.4, [0.7, 0.2, 0.7], 0.42],
  [[[-38, 9, -10], [-32.6, 14.4, -16.8], [-23.6, 17, -23]], 1.6, [0.7, -0.1, 0.7], -0.42],
];
const FLOWER = [-29.5, 18.4, 9.5];

export function buildGrowths(kit) {
  ROOTS.forEach(([points, wide, facing, cup], index) => {
    kit.petal({ points, facing, width: () => { return wide; }, cup: () => { return cup; }, thick: 0.1, ruffle: 0.7, twist: 0.1, material: SWEEP, seed: index + 1 }, 0.5);
  });
  RIBBONS.forEach(({ points, wide, facing, cup }, index) => {
    kit.petal({ points, facing, width: tornWidth(wide, index + 7), cup: () => { return cup; }, thick: 0.12, ruffle: 0.8, twist: 0.6 - index * 0.3, material: SWEEP, seed: index + 11 });
  });
  LEAVES.forEach(([[root, bend, tip], wide, facing, cup], index) => {
    // Their roots are pointed as well, as nothing hides them.
    const torn = tornWidth(wide, index + 21);
    const width = (share) => { return torn(share) * Math.min(1, 0.03 + share * 5); };
    kit.petal({ points: [root, root.map((value, axis) => { return value * 0.45 + bend[axis] * 0.55; }), bend, tip], facing, width, cup: () => { return cup; }, thick: 0.08, ruffle: 0.55, twist: 0.5, material: LEAF, seed: index + 40 }, 0.6);
  });
  // The stem of the flower, and its petals in two rings; it looks at the floor.
  kit.petal({ points: [[-58, 12, 20], [-46, 13, 17], [-36, 15.4, 12.6], FLOWER], facing: [0.4, 0.9, 0.2], width: (share) => { return 1.7 - share * 0.9; }, cup: () => { return -0.5; }, thick: 0.4, material: PEARL, seed: 30 }, 0.7);
  for (const [count, reach, wide, open] of [[7, 6.2, 1.9, 1.2], [5, 3.6, 1.2, 2.8]]) {
    for (let petal = 0; petal < count; petal += 1) {
      const angle = (petal / count) * Math.PI * 2 + count;
      const long = reach * (0.84 + ((petal * 5) % 4) * 0.09);
      const [up, along] = [Math.sin(angle) * long, Math.cos(angle) * long];
      const [x, y, z] = FLOWER;
      kit.petal({
        points: [[x, y, z], [x + open * 0.8, y + up * 0.42, z + along * 0.42], [x + open * 1.3, y + up * 0.8, z + along * 0.8], [x + open * 0.9, y + up, z + along]],
        facing: [1, up * -0.08, along * -0.08], width: leafWidth(wide, 0.05), cup: () => { return 0.26; }, thick: 0.04, ruffle: 0.5, material: PEARL, seed: 33 + petal + count,
      }, 0.32);
    }
  }
  // Feathers on the outer corners of the left platforms.
  for (const [rootX, rootY, rootZ, count] of [[-18.4, 0.4, 4.4, 9], [-20.6, 5.2, -12.6, 7], [-28, 2.9, -8.4, 7]]) {
    for (let feather = 0; feather < count; feather += 1) {
      const angle = 2.2 + (feather / count) * 2.6;
      const tall = 1.1 + ((feather * 3) % 5) * 0.42;
      const reach = 1.5 + ((feather * 2) % 3) * 0.7;
      let material = FOLD;
      if (feather % 3 === 0) {
        material = BLADE;
      }
      kit.petal({
        points: [[rootX, rootY - 0.1, rootZ], [rootX + Math.cos(angle) * reach * 0.5, rootY + tall * 0.75, rootZ + Math.sin(angle) * reach * 0.4], [rootX + Math.cos(angle) * reach * 1.3, rootY + tall, rootZ + Math.sin(angle) * reach]],
        facing: [0.5, 0.7, 0.5], width: leafWidth(0.34 + (feather % 3) * 0.1), cup: () => { return 0.4; }, thick: 0.12, ruffle: 0.3, material, seed: 60 + feather,
      }, 0.3);
    }
  }
}

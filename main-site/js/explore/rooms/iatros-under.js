// Explore, The Chambers: the undersides of the three islands. The game only
// ever sees them from above and leaves them smooth and round below. Here you
// can float right under them, so broken blocks of rock hang there, wedged
// into each other and growing smaller the deeper they go.
import { AREAS } from "../../play/iatros-scene-cave.js";
import { buildStone, buildVexBox } from "./iatros-kit.js";

// How far the game's islands hang down, and how much narrower they are there.
const DEPTH = 17;
const NARROWER = 0.72;
// Rings of blocks: how deep (0 to 1), how many, how large, and how far they are
// drawn out downwards.
const RINGS = [
  { deep: 0.2, count: 13, size: 4.1, long: 0.85 },
  { deep: 0.46, count: 11, size: 4.6, long: 1.15 },
  { deep: 0.72, count: 9, size: 4.6, long: 1.3 },
  { deep: 0.96, count: 6, size: 4.2, long: 1.6 },
];
// No block comes nearer to the island's floor than this.
const LEAST_COVER = 1.6;
// Boxes of Vex works that hang under the rims which face the ring: { at, size, turn }.
const WORKS = [
  { at: [5.4, -1.5, -23.6], size: [4.6, 3.2, 4], turn: 0.4 }, { at: [12.6, -2, -21.8], size: [5, 3.8, 4], turn: 0.05 }, { at: [20.4, -1.6, -23], size: [4.4, 3, 4.2], turn: -0.3 },
  { at: [11.6, 4, 10.6], size: [4.4, 3.2, 4], turn: -0.7 }, { at: [27, 4.2, 4.6], size: [4.6, 3, 3.6], turn: 0.1 },
];
// Dark faces of rock that run on from under the islands into the deep, with
// open haze between them: points on their way down, and how thick they are.
const DEEP_ROCKS = [
  { points: [[27, -9, 21], [30, -24, 24], [33, -40, 23], [36, -62, 26]], thick: 7.5 },
  { points: [[15, -13, -41], [19, -27, -45], [16, -42, -47], [20, -62, -50]], thick: 8 },
  { points: [[-32, -18, -4], [-38, -30, -6], [-37, -44, -2], [-42, -62, -4]], thick: 7 },
  { points: [[-13, -2, 34], [-15, -20, 38], [-12, -40, 41], [-16, -62, 44]], thick: 6 },
];
const TINT = [1.05, 1.05, 1.2, 0];

// Hangs the blocks under every island.
export function buildUndersides(kit) {
  const { random } = kit;
  // Phones get fewer blocks, each a little larger.
  let share = 1;
  if (kit.quality === "medium") {
    share = 0.8;
  } else if (kit.quality === "low") {
    share = 0.54;
  }
  for (const { at, radius } of AREAS) {
    RINGS.forEach(({ deep, count: most, size, long }, ring) => {
      const count = Math.round(most * share);
      for (let index = 0; index < count; index += 1) {
        const angle = ((index + (ring % 2) * 0.5 + (random() - 0.5) * 0.5) / count) * Math.PI * 2;
        const own = ((size * (0.75 + random() * 0.5)) / Math.sqrt(share)) * (radius / 15);
        const down = deep + (random() - 0.5) * 0.14;
        // Half of a block sticks out of the old rock.
        const far = radius * (1 - down * down * NARROWER) - own * (0.15 + random() * 0.3);
        const high = long * (0.8 + random() * 0.45);
        const y = Math.min(at[1] - down * DEPTH, at[1] - LEAST_COVER - own * high);
        const light = 0.8 + random() * 0.4;
        buildStone(kit, [at[0] + Math.cos(angle) * far, y, at[2] + Math.sin(angle) * far], own, TINT.map((part) => { return part * light; }), { stretch: [0.9 + random() * 0.35, high, 0.9 + random() * 0.35], cuts: 12 });
      }
    });
    // One more shuts the bottom.
    buildStone(kit, [at[0], at[1] - DEPTH - 1, at[2]], radius * 0.36, TINT, { stretch: [1.1, 1, 1.1], cuts: 14 });
  }
  // Phones get plainer boxes.
  let plates = 30;
  let spirals = 1;
  if (kit.quality === "low") {
    plates = 9;
    spirals = 0;
  }
  for (const { at, size, turn } of WORKS) {
    buildVexBox(kit, { at, size, turn, shade: 1.05, plates, spirals });
  }
  // Thin black rods hang from the middle island's broken rim.
  for (let index = 0; index < 12; index += 1) {
    const x = 1.5 + index * 1.9 + random();
    const long = 2 + random() * 5;
    kit.builder.block("panel", { at: [x, 0.6 - long / 2, -21.6 - Math.abs(x - 12) * 0.22], size: [0.09, long, 0.09], tint: [0.7, 0.72, 0.85, 0] });
  }
  for (const { points, thick } of DEEP_ROCKS) {
    kit.builder.limb("rock", points, (v) => { return thick * (0.8 + v * 0.7); }, { sides: 26, steps: 22, lump: 5, lumpSize: 8, fine: 0.12, leastDetail: 0.3, tintAt() { return [0.7, 0.85, 1.4, 0]; } });
  }
}

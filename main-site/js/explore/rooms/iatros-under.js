// Explore, The Chambers: the undersides of the three islands. The game only
// ever sees them from above and leaves them smooth and round below. Here you
// can float right under them, so broken blocks of rock hang there, wedged
// into each other and growing smaller the deeper they go.
import { AREAS } from "../../play/iatros-scene-cave.js";
import { buildStone } from "./iatros-kit.js";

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
const TINT = [1.05, 1.05, 1.2, 0];

// Hangs the blocks under every island.
export function buildUndersides(kit) {
  const { random } = kit;
  for (const { at, radius } of AREAS) {
    RINGS.forEach(({ deep, count, size, long }, ring) => {
      for (let index = 0; index < count; index += 1) {
        const angle = ((index + (ring % 2) * 0.5 + (random() - 0.5) * 0.5) / count) * Math.PI * 2;
        const own = size * (0.75 + random() * 0.5) * (radius / 15);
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
}

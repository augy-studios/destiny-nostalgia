// Explore: the big worn blocks of stone that the cliffs round Ishtar
// Chronoscopic Analysis are stacked from (pictures 02, 03 and 06): course on
// course, none of them quite in line, with thin slabs lying along the top.
import { noiseAt } from "../../play/reestablish-power-scene-town.js";

// Where the points of a block lie along each of its four sides, from -1 to 1,
// and its rows from foot to top: [height, how far it's drawn in].
const SHAPES = {
  low: { along: [-0.8, 0.8], rows: [[-1, 0.1], [0.8, 0], [1, 0.28], [1, 0.96]] },
  medium: { along: [-0.86, -0.3, 0.32, 0.85], rows: [[-1, 0.14], [-0.8, 0.02], [0.76, 0], [0.97, 0.1], [1.02, 0.9]] },
  high: { along: [-0.88, -0.32, 0.3, 0.87], rows: [[-1, 0.16], [-0.84, 0.02], [-0.1, 0], [0.5, 0], [0.84, 0.02], [0.99, 0.13], [1.03, 0.92]] },
};

// The same number between 0 and 1 for the same three numbers.
function chance(first, second, third) {
  const value = Math.sin(first * 91.7 + second * 247.3 + third * 58.1) * 24634.6345;
  return value - Math.floor(value);
}

// One block with its middle at `at`. `size` is [wide, high, deep], and `yaw`
// says which way its front looks (0 is +z), in radians. Without `hasBack` the
// side that's buried in the rock is left out.
export function addBoulder(surface, quality, { at, size, yaw, seed, tone = 1, hasBack = true }) {
  const { along, rows } = SHAPES[quality];
  const [wide, high, deep] = size.map((value) => { return value / 2; });
  const rough = Math.min(1.5, Math.min(wide, high, deep) / 2.4);
  // No block is square: its sides lean, and its corners are cut unevenly.
  const lean = [chance(seed, 1, 2) - 0.5, chance(seed, 3, 4) - 0.5].map((value) => { return value * 0.24 * high; });
  const taper = (chance(seed, 5, 6) - 0.35) * 0.22;
  const outline = [];
  let sides = [3, 0, 1];
  if (hasBack) {
    sides = [3, 0, 1, 2];
  }
  for (const side of sides) {
    const cut = 0.72 + 0.28 * chance(seed, side, 9);
    for (const share of along) {
      const isEnd = share === along[0] || share === along[along.length - 1];
      let out = 1;
      if (isEnd) {
        out = 0.9 + 0.1 * cut;
      }
      const across = share * (0.86 + 0.14 * cut);
      outline.push([[across, out], [out, -across], [-across, -out], [-out, across]][side]);
    }
  }
  if (hasBack) {
    outline.push(outline[0]);
  }
  const [turnX, turnZ] = [Math.sin(yaw), Math.cos(yaw)];
  surface.addNet(rows.map(([up, inset]) => {
    const wideHere = (1 - inset) * (1 - taper * up);
    return outline.map(([across, front]) => {
      const localX = across * wide * wideHere + lean[0] * up;
      const localZ = front * deep * wideHere + lean[1] * up;
      const x = at[0] + localX * turnZ + localZ * turnX;
      const y = at[1] + up * high;
      const z = at[2] - localX * turnX + localZ * turnZ;
      const worn = ((noiseAt(x * 0.21 + seed, y * 0.21, z * 0.21) - 0.5) * 1.5 + (noiseAt(x * 0.62, y * 0.62 + seed, z * 0.62) - 0.5) * 0.7) * rough;
      const long = Math.max(0.01, Math.hypot(localX, localZ));
      const [outX, outZ] = [(localX * turnZ + localZ * turnX) / long, (-localX * turnX + localZ * turnZ) / long];
      const sunk = (noiseAt(x * 0.4, 7 + seed, z * 0.4) - 0.5) * 0.8 * rough * Math.max(0, up);
      const open = 0.62 + 0.38 * Math.min(1, (up + 1) * 0.7);
      return { place: [x + outX * worn, y + sunk, z + outZ * worn], open, sand: 0.02 + 0.34 * Math.max(0, up - 0.7) * 3, tint: [tone * 1.02, tone, tone * 0.98], spot: [1, open] };
    });
  }), { isRound: hasBack });
}

// Courses of blocks along a line of [x, z], the open air on its left-hand side
// seen from above. They go down from topAt(x, z) to `low`; `out` is how far
// their faces stand before the line, `lean` how much further lower courses do,
// and `hasBacks` is for stacks that stand free.
export function stackBoulders(surface, quality, line, { topAt, low, out = 0, lean = 0.12, seed = 1, size = 1, hasSlabs = true, hasBacks = false }) {
  let count = 0;
  for (let index = 0; index < line.length - 1; index += 1) {
    const [fromX, fromZ] = line[index];
    const [toX, toZ] = line[index + 1];
    const long = Math.hypot(toX - fromX, toZ - fromZ);
    const [wayX, wayZ] = [(toX - fromX) / long, (toZ - fromZ) / long];
    // The way out, as the walls behind have it.
    const [outX, outZ] = [wayZ, -wayX];
    const yaw = Math.atan2(outX, outZ);
    const top = topAt((fromX + toX) / 2 - outX * 3, (fromZ + toZ) / 2 - outZ * 3);
    let y = top;
    let course = 0;
    while (y > low) {
      const isSlab = hasSlabs && course === 0;
      let tall = (4.4 + 4.4 * chance(course, index, seed)) * size;
      if (isSlab) {
        tall = (1.3 + 0.9 * chance(course, index, seed)) * size;
      }
      let along = -2.5 * chance(index, course, seed + 2) * size;
      while (along < long) {
        count += 1;
        const number = (which) => { return chance(count, which, seed); };
        let wide = (5 + 5.5 * number(1)) * size;
        if (isSlab) {
          wide *= 1.25;
        }
        const deep = (8 + 4 * number(2)) * size;
        const middle = along + wide / 2;
        const front = out + (number(3) - 0.42) * 3.4 * size + (top - y) * lean;
        const isLeftOut = number(4) < 0.12 && !isSlab;
        if (!isLeftOut && middle < long + wide * 0.3) {
          const back = front - deep / 2;
          addBoulder(surface, quality, {
            at: [fromX + wayX * middle + outX * back, y - tall / 2 + (number(5) - 0.5) * 0.9 * size, fromZ + wayZ * middle + outZ * back],
            size: [wide * 1.04, tall * 1.1, deep],
            yaw: yaw + (number(6) - 0.5) * 0.36,
            seed: count * 3.1 + seed,
            tone: 0.88 + 0.24 * number(7),
            hasBack: hasBacks || isSlab,
          });
        }
        along += wide * 0.97;
      }
      y -= tall;
      course += 1;
    }
  }
}

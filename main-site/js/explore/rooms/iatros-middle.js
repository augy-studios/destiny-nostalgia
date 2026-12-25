// Explore: the middle of The Chambers as its pictures show it and the game's
// scene doesn't: the whole bridge with its Vex works, the bent rails and the
// red ruins right of the middle island, the lower island's wall, fourth tower
// and floating wedge, and the mossy spur with the Vex wall and the stairs.
import { noiseAt } from "../../play/iatros-scene-build.js";
import { BRIDGE, LANDS, mixed, ramp } from "./iatros-ground.js";
import { FUNGUS, MOSS, PAVING, SMOOTH, SOIL, brokenBlock, buildBall, buildBoulder, buildFern, buildGrass, buildLand, buildStalk, buildStone, buildVexBox, frameAt } from "./iatros-kit.js";

// Where the green balls with holes sit: [x, y, z, size]. The game's own are coarser.
export const BULBS = [[34.6, 12.4, 13.6, 1.25], [37.4, 11.6, 25, 0.95], [35.6, 10.4, 5.4, 1], [37.6, 15.4, 10.6, 0.85]];
// Where they sit now: on the tall stones right of the bridge.
const NEW_BULBS = [[30.6, 11.9, -4.4, 1.2], [38, 11.6, 27, 0.95]];
const WHITE = [1.05, 1.1, 1.15, 0];
const GREEN = [0.85, 0.72, 0.6, 0];

/* The bridge. */

// The whole slab bridge from the high island to the middle one.
function buildBridge(kit) {
  const { THREE, builder, random, detail } = kit;
  const start = new THREE.Vector3(...BRIDGE.from);
  const way = new THREE.Vector3(...BRIDGE.to).sub(start);
  const long = way.length();
  const turn = Math.atan2(way.x, way.z);
  const lean = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.atan2(-way.y, Math.hypot(way.x, way.z)), turn, 0, "YXZ"));
  const point = new THREE.Vector3();
  // A place `along` the bridge, `across` it (left is positive) and over its floor.
  function spot(along, across, lift) {
    point.set(across, lift, along).applyQuaternion(lean).add(start);
    return point.toArray();
  }
  // One block of works, measured along the bridge.
  function box(along, across, lift, size, shade) {
    builder.block("panel", { at: spot(along, across, lift), size, turn: lean, tint: [shade * 1.4, shade * 1.5, shade * 1.65, 0] });
  }
  // The dark body, with works hanging from it.
  box(long / 2, 0, -0.95, [10.4, 1.1, long], 0.8);
  for (let index = 0; index < 14 + detail * 50; index += 1) {
    const deep = 0.4 + random() * random() * 2.6;
    box(2 + random() * (long - 4), (random() - 0.5) * 9.4, -1.4 - deep / 2, [0.5 + random() * 2.4, deep, 0.6 + random() * 3], 0.45 + random() * 0.5);
  }
  for (let index = 0; index < 8; index += 1) {
    const reach = 2 + random() * 3;
    box(3 + index * 3.3, Math.sign(random() - 0.5) * (5 + reach / 2), -1.1 - random(), [reach, 0.1, 0.1], 0.6);
  }
  // White paving, in two halves beside the spine, broken open in the middle.
  const paving = [
    [3.6, 3.35, 4.3, 6.9], [3.4, -3.3, 4.5, 6.6], [8.2, 4.2, 2.6, 3], [7.9, -4.3, 2.1, 3.4], [-0.6, 0, 9.6, 2.4],
    [11.4, -5, 1.1, 4.6], [15.8, -4.9, 1.3, 4.6], [13.6, 5, 0.8, 5],
    [20.6, 3.4, 4, 3.6], [20.2, -2.7, 4.4, 2.6], [23.8, 2.9, 4.6, 3.2], [23.2, -3, 5, 3.6], [27.2, 2.6, 5.2, 3.8], [27, -2.8, 5.4, 4.2],
  ];
  for (const [along, across, wide, deep] of paving) {
    const outline = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => {
      return [(x * wide) / 2 + (random() - 0.5) * 0.16, (z * deep) / 2 + (random() - 0.5) * 0.16];
    });
    builder.slab(PAVING, { at: spot(along, across, 0.12 + random() * 0.06), outline, thickness: 0.75, tilt: lean, tint: [1.25, 1.3, 1.28, 0], bite: 0.1 });
  }
  // The finely cut works where the paving is gone.
  const rows = Math.round(9 + detail * 11);
  const columns = Math.round(8 + detail * 9);
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const along = 6.6 + ((row + random() * 0.6) / rows) * 13.4;
      const across = ((column + random() * 0.6) / columns - 0.5) * 9.6;
      if (Math.abs(across) < 0.9) {
        continue;
      }
      const isLong = random() < 0.5;
      const size = [0.3 + random() * 0.7 + Number(isLong) * 0.9, 0.1 + random() * 0.3, 0.3 + random() * 0.6 + Number(!isLong) * 0.8];
      box(along, across, -0.36 + random() * 0.12, size, 0.65 + random() * random() * 1.5);
    }
  }
  // The raised spine, in long pieces with grooves between them.
  for (let along = 1.2; along < 19; along += 2.3) {
    const shade = 1 + random() * 0.6;
    box(along + 1.1, 0.05, 0.1, [1.5, 0.5, 2.24], shade * 1.5);
    box(along + 1.1, 0.05, 0.36, [0.7, 0.2, 2.1], shade * 3);
    for (const side of [-1, 1]) {
      box(along + 1.1, side * 0.62, 0.32, [0.2, 0.26 + random() * 0.3, 1.2 + random() * 0.9], shade * 2.2);
      box(along + random() * 2, side * 0.95, 0.05, [0.4, 0.5, 0.5 + random()], shade * 1.2);
    }
  }
  // Upright fins on it: two high ones, and lower ones behind each other.
  for (const [along, across, high] of [[12.4, 0.62, 3.3], [13.6, -0.55, 2.7], [11.2, 0.66, 1.9], [14.6, -0.6, 1.7], [10.1, 0.6, 1.2], [15.5, -0.5, 1]]) {
    box(along, across, high * 0.42, [0.42, high * 0.94, 1], 0.55);
    box(along - 0.4, across + 0.05, high * 0.5, [0.3, high, 0.34], 0.8);
    box(along + 0.38, across - 0.06, high * 0.36, [0.5, high * 0.72, 0.4], 0.65);
    box(along, across, high * 0.55, [0.12, high * 1.2, 0.12], 0.7);
    for (let index = 0; index < 5; index += 1) {
      box(along + (random() - 0.5) * 1.1, across + (random() - 0.5) * 0.5, high * random() * 0.8, [0.2 + random() * 0.34, 0.12 + random() * 0.4, 0.2 + random() * 0.3], 1 + random() * 0.5);
    }
  }
  // Rails along the edges, and black spikes that lean out over the drop on the left.
  for (const side of [-1, 1]) {
    for (let along = 8.5; along < 20; along += 1.7) {
      box(along + 0.8, side * (5.25 + random() * 0.2), 0.05 + random() * 0.2, [0.2 + random() * 0.24, 0.3 + random() * 0.5, 1.2 + random() * 1.4], 0.8 + random() * 0.8);
    }
  }
  for (let index = 0; index < 13; index += 1) {
    const along = 5.6 + index * 0.95 + random() * 0.5;
    const high = 1 + random() * 1.7;
    const foot = spot(along, 5.3, -0.7);
    const knee = spot(along + 0.1, 6 + random() * 0.4, 0.1);
    const tip = spot(along + random() * 0.5, 6.1 + random() * 0.6, high);
    builder.limb("panel", [foot, knee, tip], (v) => { return 0.13 * (1.2 - v * 0.75); }, { sides: 5, steps: 6, leastDetail: 0.6, tintAt() { return [0.5, 0.5, 0.6, 0]; } });
  }
  // Broken steps where it meets the middle island.
  for (const [along, across, lift, size] of [[18.6, 4.4, 0.5, [2.6, 1.6, 2.2]], [21, 5.4, 0.3, [2, 1.8, 3]], [19.2, -5.3, 0.7, [1.2, 1.9, 1.7]], [25.5, 5.9, 0, [2.2, 2, 3.4]]]) {
    brokenBlock(kit, "slab", { at: spot(along, across, lift), size, turn: lean, tint: WHITE, bite: 0.3 });
  }
}

/* The middle island. */

// One bright floor of large white plates, laid close round the drum, its rim broken.
function buildFloor({ builder, random }) {
  const [middleX, middleZ] = [12, -38];
  const rings = [[5.6, 8.9], [8.9, 12.6], [12.6, 16.4]];
  rings.forEach(([inner, outer], ring) => {
    const count = 9 + ring * 4;
    const shift = random();
    for (let index = 0; index < count; index += 1) {
      const angle = ((index + shift) / count) * Math.PI * 2;
      const isRim = ring === 2;
      // The rim is gone in places, but not where the bridge and the cave join it.
      if (isRim && Math.abs(Math.sin(angle * 0.5 - 0.2)) < 0.42 && random() < 0.6) {
        continue;
      }
      const half = Math.PI / count - 0.05 / outer;
      const out = outer - 0.05 + Number(isRim) * (random() - 0.5) * 2.2;
      const middle = (inner + out) / 2;
      const corners = [[inner + 0.05, -1], [out, -1], [out, 0], [out, 1], [inner + 0.05, 1], [inner + 0.05, 0]].map(([far, side]) => {
        const turned = angle + side * half;
        return [Math.cos(turned) * far - Math.cos(angle) * middle, Math.sin(turned) * far - Math.sin(angle) * middle];
      });
      const shade = 1.05 + random() * 0.14;
      builder.slab(PAVING, { at: [middleX + Math.cos(angle) * middle, 2.4 + random() * 0.07, middleZ + Math.sin(angle) * middle], outline: corners, thickness: 0.5 + ring * 0.6, tint: [shade, shade * 1.05, shade * 1.04, 0], bite: 0.04 + ring * 0.05 });
    }
  });
  // Thin loose plates on it, and the dark rings the towers stand in.
  for (let index = 0; index < 26; index += 1) {
    const angle = random() * Math.PI * 2;
    const far = 8 + random() * 7;
    builder.block(PAVING, { at: [middleX + Math.cos(angle) * far, 2.5, middleZ + Math.sin(angle) * far], size: [0.8 + random() * 2, 0.12, 0.4 + random()], turn: -angle + Math.round(random() * 2) * 0.78, tint: [1.1, 1.14, 1.14, 0] });
  }
}

/* Right of the middle island. */

// The bent rails along the bridge's sides.
function buildRails({ builder, random }) {
  // A dark bent wall under the island's right rim, with thin rails swinging round it.
  const [middleX, middleZ] = [12, -38];
  builder.sheet("panel", 26, 5, (u, v) => {
    const angle = mixed(-0.55, 0.85, u);
    const far = 17.4 + noiseAt(u * 9, v * 2, 4) * 0.5;
    return [middleX + Math.cos(angle) * far, mixed(-5.5, 1.7, v), middleZ + Math.sin(angle) * far];
  }, { leastDetail: 0.7, tintAt() { return [1.1, 0.95, 0.95, 0]; }, uvAt(place, u, v) { return [u * 5, v * 1.45]; } });
  for (const [from, to, far, high, drop] of [[-0.7, 0.78, 18.6, 3.2, 1.2], [-0.62, 0.86, 19.1, 1.7, 1.7], [-0.58, 0.9, 19.5, 0.1, 2.2], [-0.4, 0.95, 18.9, -1.8, 2.3], [-0.5, 0.7, 19.3, -3.7, 1.6]]) {
    const points = [0, 0.25, 0.5, 0.75, 1].map((share) => {
      const angle = mixed(from, to, share);
      return [middleX + Math.cos(angle) * far, high - share * share * drop, middleZ + Math.sin(angle) * far];
    });
    builder.limb("panel", points, () => { return 0.11; }, { sides: 5, steps: 20, leastDetail: 0.7, tintAt() { return [2, 2.1, 2.2, 0]; } });
  }
  for (const angle of [-0.5, -0.18, 0.12, 0.45, 0.74]) {
    builder.block("panel", { at: [middleX + Math.cos(angle) * 18.8, -0.6, middleZ + Math.sin(angle) * 18.8], size: [0.16, 6.4, 0.2], turn: -angle, tint: [1.2, 1.2, 1.3, 0] });
    const long = 3 + random() * 2;
    builder.block("panel", { at: [middleX + Math.cos(angle) * (19 + long / 2), 1.6 - random() * 4, middleZ + Math.sin(angle) * (19 + long / 2)], size: [long, 0.12, 0.12], turn: -angle + (random() - 0.5) * 0.7, tint: [1.9, 2, 2.1, 0] });
  }
  // The slab and the long rods behind the left tower.
  builder.block("panel", { at: [3.4, 5, -55.6], size: [3.4, 5.6, 0.7], turn: 0.25, tint: [1.5, 1.15, 1.05, 0] });
  builder.block("panel", { at: [4.6, 6.3, -53.4], size: [13, 0.14, 0.14], turn: 0.2, tint: [1.4, 1.4, 1.5, 0] });
  builder.block("panel", { at: [2.4, 9.4, -52.8], size: [0.12, 9, 0.12], turn: 0, tint: [1, 1, 1.1, 0] });
}

// The brown land at the right with its square stacks and trees.
function buildRuins(kit) {
  const { builder, random, detail } = kit;
  buildLand(kit, LANDS.ruins, SOIL, { depth: 10, columns: 40, rows: 9, tintAt() { return [1.2, 0.72, 0.6, 0.1]; } });
  // Square stacks of white stone with a band of Vex works in them.
  const stacks = [
    // The tall stones beside the bridge, that the green balls sit on.
    { at: [31.6, -6], wide: 3.6, turn: 0.35, blocks: [[5, 1], [2, 0], [9.4, 1]], foot: -5.6 },
    { at: [36, -40], wide: 5.4, turn: 0.15, blocks: [[4.4, 1], [1.8, 0], [4.6, 1]], foot: 1.6 },
    { at: [31.6, -33], wide: 4.6, turn: 0.3, blocks: [[3.4, 0], [3.2, 1]], foot: -2 },
    { at: [47.5, -38], wide: 5, turn: -0.2, blocks: [[2.8, 1], [2.2, 0], [3.2, 1]], foot: 2 },
    { at: [44, -25], wide: 5.4, turn: 0.1, blocks: [[3, 1], [1.4, 0], [2, 1]], foot: 1.4 },
    { at: [33.4, -24.8], wide: 5, turn: -0.12, blocks: [[4.4, 1]], foot: -2.4 },
  ];
  for (const { at: [x, z], wide, turn, blocks, foot } of stacks) {
    let low = foot;
    for (const [high, isStone] of blocks) {
      const at = [x + (random() - 0.5) * 0.6, low + high / 2, z + (random() - 0.5) * 0.6];
      if (isStone === 1) {
        brokenBlock(kit, "slab", { at, size: [wide * (0.92 + random() * 0.16), high, wide * (0.88 + random() * 0.16)], turn: turn + (random() - 0.5) * 0.08, bite: 0.55, tint: [0.88, 0.92, 1.02, 0] });
      } else {
        buildVexBox(kit, { at, size: [wide * 0.94, high, wide * 0.94], turn, hasDrips: false, plates: 26, spirals: 1 });
      }
      low += high;
    }
  }
  // Long low walls below it, half sunk in the haze.
  for (const [x, y, z, size, turn] of [[39, -1.4, -23.4, [15, 4.2, 5], 0.1], [36, -4.6, -21.6, [10, 3.4, 4.4], -0.1], [49, -3, -28, [5, 9, 12], 0.05]]) {
    brokenBlock(kit, "slab", { at: [x, y, z], size, turn, bite: 0.7, tint: [0.72, 0.78, 0.92, 0], square: 2 });
  }
  for (let index = 0; index < 10 + detail * 20; index += 1) {
    const x = 41 + (random() - 0.5) * 13;
    const z = -33 + (random() - 0.5) * 13;
    buildGrass(kit, [x, LANDS.ruins.heightAt(x, z), z], 0.4 + random() * 0.5, [1.1, 0.5, 0.3, 0], 4);
  }
}

/* The lower island. */

// What the low island has besides the game's own floor.
function buildLower(kit) {
  const { THREE, builder, random } = kit;
  // Half a ring of dark plates round the disc, broken down in steps.
  for (let index = 0; index < 15; index += 1) {
    const angle = 1.7 + (index / 15) * 2.3;
    const high = 0.55 + random() * 1.1 * Math.sin((index / 15) * Math.PI + 0.2);
    const far = 5 + random() * 0.12;
    builder.block("panel", { at: [-31 + Math.cos(angle) * far, -5 + high / 2, -4 + Math.sin(angle) * far], size: [0.34, high, 0.86], turn: -angle, tint: [0.95, 0.8, 0.95, 0] });
  }
  // The highest tower: a smooth round foot in rings, and a crown of thin works.
  const [towerX, towerZ] = [-20.4, 2.8];
  const place = new THREE.Matrix4().makeTranslation(towerX, -5.1, towerZ);
  builder.lathe("panel", [[3.4, 0.05], [3.36, 0.24], [2.9, 0.26], [2.86, 0.1], [2.5, 0.1]], { sides: 36, place, tint: [0.8, 0.75, 0.95, 0] });
  builder.lathe("slab", [[2.1, 0], [2.12, 0.9], [1.9, 1], [1.92, 1.2], [2.2, 1.3], [2.2, 2.4], [1.96, 2.55], [1.98, 2.7], [2.16, 2.8], [2.1, 3.5], [1.7, 3.8], [0, 3.9]], { sides: 30, place, tint: [1.15, 1, 1.15, 0] });
  buildBoulder(kit, [towerX, -1.2, towerZ], 1.7, [1.3, 1.1, 1.3, 0], [1, 1.1, 1]);
  for (let index = 0; index < 26; index += 1) {
    const angle = random() * Math.PI * 2;
    const far = 0.5 + random() * 1.1;
    const high = 1.6 + random() * 2.6;
    builder.block("panel", { at: [towerX + Math.cos(angle) * far, -1.2 + high / 2, towerZ + Math.sin(angle) * far], size: [0.25 + random() * 0.6, high, 0.25 + random() * 0.6], turn: angle, tint: [1.2, 1.1, 1.4, 0] });
  }
  for (const [x, z, high] of [[0.3, 0.2, 6.6], [-0.5, 0.4, 5.2], [0.1, -0.7, 4.6]]) {
    builder.block("panel", { at: [towerX + x, -1 + high / 2, towerZ + z], size: [0.12, high, 0.12], tint: [0.9, 0.8, 1, 0] });
  }
  // Upright plates at its back, as high as a house.
  for (const [x, z, size, turn] of [[-41.6, -6.5, [3.6, 4.8, 0.5], 1.2], [-21, -10.8, [2.8, 4.4, 0.5], -0.5], [-18.4, -4.5, [0.5, 5.2, 2.6], 0.2]]) {
    builder.block("panel", { at: [x, -5 + size[1] / 2, z], size, turn, tint: [1.2, 0.95, 1.05, 0] });
    builder.block("panel", { at: [x + 0.2, -5 + size[1] * 0.4, z + 0.2], size: [size[0] * 1.1, size[1] * 0.5, size[2] * 1.1], turn, tint: [0.8, 0.7, 0.85, 0] });
  }
  // The white wedge that hangs in the air: cut clean below and on one side, torn above.
  const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.12, 0.95, 0.42));
  brokenBlock(kit, "beam", {
    at: [-37.5, 10.4, 0], size: [16, 7.8, 4.6], turn: tilt, bite: 0.2, tint: [2.1, 2, 2.05, 0], square: 0.8, most: 14,
    form(spot) {
      const share = ramp(-8, 6.6, spot[0]);
      const torn = (noiseAt(spot[0] / 1.5, 2, spot[2] / 1.5) - 0.3) * 2.2 * ramp(0.1, 0.35, share);
      const high = 0.4 + share * 6.6 + torn;
      return [spot[0], -3.9 + ((spot[1] + 3.9) / 7.8) * high, spot[2] * mixed(0.35, 1, share)];
    },
  });
  // Ribs cut into the rock behind it, one in the other.
  for (let rib = 0; rib < 6; rib += 1) {
    const far = 6 + rib * 1.15;
    builder.limb("rock", [0, 0.25, 0.5, 0.75, 1].map((share) => {
      const angle = mixed(-0.25, Math.PI + 0.1, share);
      return [-49.4 - rib * 0.5 + Math.sin(angle) * 1.4, 10 + Math.sin(angle) * far, -21 + Math.cos(angle) * far * 0.62];
    }), () => { return 0.42; }, { sides: 6, steps: 18, tintAt() { return [1.05, 0.85, 1, 0]; } });
  }
}

/* The mossy spur, the Vex wall and the stairs. */

// The spur of works that sticks out over the drop.
function buildSpur(kit) {
  const { THREE, builder, random, detail } = kit;
  const land = LANDS.spur;
  buildLand(kit, land, MOSS, { depth: 6, columns: 64, rows: 18, lip: 0.4, tintAt() { return [1, 1, 1, 0]; }, rockTint: [0.7, 0.85, 0.75, 0.5] });
  // The long white slab that lies across the moss, half sunk, and loose ones beside it.
  brokenBlock(kit, "slab", { at: [-5.6, 5, 24.6], size: [8.6, 0.34, 1.2], turn: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.06, 0.12, 0.17)), bite: 0.16, tint: WHITE, square: 0.9 });
  brokenBlock(kit, "slab", { at: [-4.6, land.heightAt(-4.6, 29.8) + 0.1, 29.8], size: [2.2, 0.4, 1.8], turn: 0.9, bite: 0.3, tint: WHITE });
  brokenBlock(kit, "slab", { at: [7.4, 6.6, 31.4], size: [5, 0.8, 3], turn: 0.3, bite: 0.35, tint: WHITE });
  // Bumpy cushions in a heap at its left side, with lit tops.
  for (let index = 0; index < 17; index += 1) {
    const x = mixed(-13.2, -5.4, random());
    const z = mixed(25.6, 31.4, random()) - (x + 13.2) * 0.12;
    buildBall(kit, MOSS, [x, land.heightAt(x, z) + 0.1, z], 0.6 + random() * 0.6, [1.9, 1.75, 0.95, 0], { squash: 0.7, sides: 16, lump: 0.7 });
  }
  // Shiny balls in heaps, some of them on stalks.
  for (const [x, z, count, size] of [[-12.2, 25, 5, 0.62], [-3.2, 19.6, 7, 0.6], [9.4, 32.2, 6, 0.95], [39.6, 27, 6, 0.9]]) {
    let low = land.heightAt(x, z);
    if (x > 20) {
      low = 7;
    }
    for (let index = 0; index < count; index += 1) {
      const angle = random() * Math.PI * 2;
      const far = Math.sqrt(random()) * size * 1.5;
      const own = size * (0.6 + random() * 0.5);
      buildBall(kit, SMOOTH, [x + Math.cos(angle) * far, low + own * 0.7 + Number(index % 3 === 0) * size * 1.4, z + Math.sin(angle) * far], own, GREEN);
    }
    buildStalk(kit, [x + size, low, z + size * 0.4], 2.4 + random() * 1.4, size * 0.6, GREEN, SMOOTH);
    for (let index = 0; index < 2 + detail * 5; index += 1) {
      buildFern(kit, [x + (random() - 0.5) * 3.6, low, z + (random() - 0.5) * 3], 0.8 + random() * 0.8, [0.75, 0.9, 0.35, 0]);
    }
  }
  // The bright green balls with dark holes in them.
  for (const [x, y, z, size] of NEW_BULBS) {
    for (const [ballX, ballY, ballZ, own] of [[x, y, z, size], [x - size * 0.5, y - size * 1.7, z + size * 1.4, size * 0.8], [x + size * 0.9, y - size * 0.9, z + size * 1.2, size * 0.6]]) {
      buildBall(kit, FUNGUS, [ballX, ballY, ballZ], own, [2.4, 2.9, 1, 0], { sides: 22, lump: 0.2 });
      for (const [turn, up] of [[2.5, 0.3], [3.4, -0.2], [1.7, -0.35], [4.3, 0.45], [1.2, 0.3], [0.6, -0.1]]) {
        const out = [Math.cos(turn) * Math.cos(up), Math.sin(up), Math.sin(turn) * Math.cos(up)];
        buildBall(kit, FUNGUS, [ballX, ballY, ballZ].map((value, axis) => { return value + out[axis] * own * 0.8; }), own * 0.24, [0.12, 0.16, 0.05, 0], { sides: 11 });
      }
    }
  }
  // Large net-veined balls on the rock at the left, as big as a person.
  for (const [x, y, z, size] of [[-13, 5.4, 29.8, 1.4], [-12.4, 5, 27.4, 0.9], [-14.4, 6.7, 28.8, 1], [-10.6, 5.8, 31.8, 1.2]]) {
    buildBall(kit, FUNGUS, [x, y, z], size, [0.8, 1.25, 1, 0]);
  }
  // Dark blue rock behind them, that a green cap grows on.
  for (const [x, y, z, size] of [[-13.6, 5.4, 33, 2.6], [-13.8, 9.6, 33, 2.4]]) {
    buildStone(kit, [x, y, z], size, [0.9, 1.2, 1.7, 0], { cuts: 10 });
  }
  buildBall(kit, FUNGUS, [-12.8, 12.6, 32.4], 1.9, [1, 1.3, 0.55, 0], { sides: 24, lump: 0.3 });
  // The wall of Vex plates: square spirals cut one in the other, lamps, and brown layers on its top.
  buildVexWall(kit, [1.7, 9.2, 18.4], [6.6, 7.8, 3], -0.8);
  buildVexBox(kit, { at: [-2.6, 9.6, 15.6], size: [1.3, 9, 1.5], turn: -0.8, plates: 22, spirals: 0, hasDrips: false });
  buildVexWall(kit, [13.4, 10.4, 32.6], [7.4, 8.4, 2.4], 2.6);
  // Broad white steps beside the second one.
  for (let step = 0; step < 7; step += 1) {
    const placeAt = frameAt([20.6, 7, 31.4], 2.75);
    brokenBlock(kit, "slab", { at: placeAt(0, 0.22 + step * 0.42, -0.4 - step * 0.62), size: [6.4 - step * 0.15, 0.46, 1.5], turn: 2.75, bite: 0.16, tint: WHITE });
  }
  // Cushions of moss over the inner side of the upper island, away from its paving.
  for (let index = 0; index < 5 + detail * 16; index += 1) {
    const angle = random() * Math.PI * 2;
    const far = Math.sqrt(random()) * 4.6;
    const size = 0.7 + random() * 1.4;
    buildBall(kit, MOSS, [18.6 + Math.cos(angle) * far, 7.06, 13.6 + Math.sin(angle) * far * 0.8], size, [1.1, 1.2, 0.8, 0.4], { squash: 0.2 + random() * 0.12, sides: 14, lump: 0.7 });
  }
}

// A wall of Vex works out of many blocks.
function buildVexWall({ builder, random, detail }, at, [wide, high, deep], turn) {
  const placeAt = frameAt(at, turn);
  // One block of the wall, measured from its middle.
  function put(x, y, z, size, shade, isBrown = false) {
    let tint = [shade * 1.25, shade * 1.3, shade * 1.5, 0];
    if (isBrown) {
      tint = [shade * 1.7, shade * 1.2, shade, 0];
    }
    builder.block("panel", { at: placeAt(x, y, z), size, turn, tint });
  }
  put(0, 0, 0, [wide, high, deep], 0.7);
  for (const side of [-1, 1]) {
    // Tall plates that overlap, each with its own frames.
    for (let index = 0; index < 5 + detail * 5; index += 1) {
      const long = 1 + random() * 1.7;
      const tall = 1.2 + random() * 3;
      const x = (random() - 0.5) * (wide - long);
      const y = (random() - 0.5) * (high - tall);
      const thick = 0.14 + random() * 0.3;
      const shade = 0.8 + random() * 0.6;
      const front = side * (deep / 2 + thick / 2);
      put(x, y, front, [long, tall, thick], shade);
      for (let ring = 0; ring < 3; ring += 1) {
        const share = 0.84 - ring * 0.24;
        const bar = 0.09;
        const out = front + side * (thick / 2 + 0.05);
        put(x, y + (tall * share) / 2, out, [long * share, bar, 0.12], shade * 1.2);
        put(x, y - (tall * share) / 2, out, [long * share, bar, 0.12], shade * 1.2);
        put(x - (long * share) / 2, y, out, [bar, tall * share, 0.12], shade * 1.2);
        if (ring < 2) {
          put(x + (long * share) / 2, y, out, [bar, tall * share, 0.12], shade * 1.2);
        }
      }
    }
  }
  // Pipes and open frames up its narrow sides.
  for (const side of [-1, 1]) {
    for (let index = 0; index < 5; index += 1) {
      put(side * (wide / 2 + 0.16 + random() * 0.5), (random() - 0.5) * high * 0.3, (random() - 0.5) * deep, [0.14 + random() * 0.2, high * (0.5 + random() * 0.5), 0.14 + random() * 0.3], 0.7 + random() * 0.5);
      put(side * (wide / 2 + 0.4), (random() - 0.5) * high * 0.8, 0, [0.9, 0.1, deep * 0.8], 1);
    }
  }
  for (let layer = 0; layer < 4; layer += 1) {
    put(0.2, high / 2 + 0.16 + layer * 0.3, 0.1, [wide * (1.02 + (layer % 2) * 0.09), 0.26, deep * (1.1 + layer * 0.07)], 0.8 + (layer % 2) * 0.3, true);
  }
  for (let rod = 0; rod < 5; rod += 1) {
    const long = 1 + random() * 2;
    put((random() - 0.5) * wide * 0.9, high / 2 + 1 + long / 2, 0, [0.16, long, 0.16], 0.8);
  }
}

// Builds it all into the kit's builder. Returns the lights that belong to it:
// { streams, flares }.
export async function buildMiddle(kit, rest) {
  buildBridge(kit);
  await rest();
  buildFloor(kit);
  buildRails(kit);
  buildRuins(kit);
  await rest();
  buildLower(kit);
  buildSpur(kit);
  await rest();
  const dust = [0.5, 0.42, 0.62];
  return {
    streams: [
      { from: [-33.4, 10.4, -3.4], to: [-32.8, -4.9, -4], wide: [0.25, 0.8], colour: dust, flow: 0.2 },
      { from: [-32.4, 11, -4.4], to: [-32, -4.9, -5], wide: [0.2, 0.7], colour: dust, flow: 0.24 },
      // Another curtain of the falling light, straight down behind the drum.
      { from: [15, 60, -52], to: [14, -6, -53.4], wide: [6, 11], colour: [0.34, 0.52, 0.78], flow: 0.05 },
      { from: [12.4, 60, -51], to: [11, -6, -52], wide: [3, 5.5], colour: [0.42, 0.6, 0.84], flow: 0.07 },
      { from: [17, 60, -51], to: [18, -6, -51.4], wide: [2, 4.4], colour: [0.36, 0.54, 0.78], flow: 0.06 },
    ],
    flares: [
      { at: [-0.8, 10.6, 17.9], size: 0.3, colour: [0.35, 1.7, 1.6] }, { at: [1.1, 9.4, 20], size: 0.36, colour: [0.6, 1.7, 1.6] }, { at: [-3.2, 8, 16.7], size: 0.2, colour: [0.5, 1.5, 1.6] },
      { at: [12.2, 9.6, 30.8], size: 0.32, colour: [0.35, 1.7, 1.6] }, { at: [14.8, 12.2, 32], size: 0.28, colour: [0.35, 1.7, 1.6] },
      { at: [45.6, 5.6, -35.4], size: 0.5, colour: [2.6, 0.35, 0.22] }, { at: [38.8, 6.3, -37.6], size: 0.3, colour: [1.8, 1.9, 2.1] }, { at: [-41.2, -2, -5.9], size: 0.4, colour: [2.4, 0.25, 0.25] },
      // The lamp on the lower island's dish, and the one on top of the bridge's spine.
      { at: [-31, -4.4, -4], size: 1.3, colour: [0.5, 0.8, 0.9] },
    ],
  };
}

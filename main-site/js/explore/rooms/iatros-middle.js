// Explore: the middle of The Chambers as its pictures show it and the game's
// scene doesn't: the whole bridge with its wall of Vex works, the tight floor,
// the bent rails, the red ruins and the grass bank of the middle island, the
// plates and the floating wedge of the lower one, and the green balls on stalks.
import { noiseAt } from "../../play/iatros-scene-build.js";
import { BRIDGE, LANDS, mixed, ramp } from "./iatros-ground.js";
import { PAVING, SMOOTH, SOIL, brokenBlock, buildBall, buildGrass, buildLand, buildPlate, buildVexBox } from "./iatros-kit.js";

// Where the green balls with holes sit: [x, y, z, size]. The game's own are coarser.
export const BULBS = [[34.6, 12.4, 13.6, 1.25], [37.4, 11.6, 25, 0.95], [35.6, 10.4, 5.4, 1], [37.6, 15.4, 10.6, 0.85]];
// Where they sit now: on stalks that grow out of the tall stones right of the
// bridge and out of the rock by the way to the tunnel.
const NEW_BULBS = [[30.6, 12.6, -4.4, 1.25], [36.6, 12.2, 1.6, 1.05], [33.4, 9.6, -6.6, 0.8]];
const WHITE = [1.05, 1.1, 1.15, 0];
// The wall of works on the bridge stands this far right of its middle.
const WALL_ACROSS = -2.35;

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
  // White paving: an almost whole wide half at the left of the wall of works and
  // a narrow strip at its right, both broken open past the middle.
  const paving = [
    [-0.6, 0, 9.9, 2.4], [2.5, 2.15, 6.4, 3.7], [6.05, 3.75, 3.2, 3.3], [5.9, 0.45, 3.3, 3], [9.5, 3.9, 2.9, 3.5], [8.9, 0.7, 3.4, 2.8], [2.6, -4.25, 1.9, 3.8], [6.4, -4.2, 1.8, 3.7],
    [12.4, 4.7, 1.3, 2.2], [11.6, -4.6, 1.2, 4.4], [15.9, 4.9, 1, 3.6],
    [20.6, 2.3, 5.6, 3.6], [20.2, -4, 2.2, 2.6], [23.8, 2.6, 5, 2.7], [23.2, -2.9, 5, 3.4], [27.1, 2.7, 5.1, 3.8], [27, -2.7, 5.3, 4.1],
  ];
  for (const [along, across, wide, deep] of paving) {
    const lift = 0.12 + random() * 0.04;
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => {
      const [atX, atY, atZ] = spot(along + (z * deep) / 2 - z * 0.03 + (random() - 0.5) * 0.04, across + (x * wide) / 2 - x * 0.03, lift);
      return [atX, atZ, atY];
    });
    const shade = 1.2 + random() * 0.14;
    buildPlate(kit, PAVING, corners, null, 0.75, [shade, shade * 1.04, shade * 1.02, 0]);
  }
  // The finely cut works where the paving is gone.
  const rows = Math.round(7 + detail * 9);
  const columns = Math.round(8 + detail * 9);
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const along = 10.6 + ((row + random() * 0.6) / rows) * 9;
      const across = ((column + random() * 0.6) / columns - 0.5) * 9.6;
      if (Math.abs(across - WALL_ACROSS) < 0.9) {
        continue;
      }
      const isLong = random() < 0.5;
      const size = [0.3 + random() * 0.7 + Number(isLong) * 0.9, 0.1 + random() * 0.3, 0.3 + random() * 0.6 + Number(!isLong) * 0.8];
      box(along, across, -0.36 + random() * 0.12, size, 0.65 + random() * random() * 1.5);
    }
  }
  // The wall of works: dark long blocks close behind each other, higher than a
  // person's waist, with a pale worn edge, grooves and boxes at its sides.
  for (let along = 0.6; along < 18.6; along += 2.25) {
    const shade = 0.75 + random() * 0.4;
    const high = 1.12 + random() * 0.4;
    box(along + 1.1, WALL_ACROSS, high / 2 - 0.2, [1.1, high + 0.3, 2.2], shade);
    box(along + 1.1, WALL_ACROSS + 0.05, high + 0.02, [0.72, 0.16, 1.9], shade * 2);
    for (const side of [-1, 1]) {
      box(along + 1.1, WALL_ACROSS + side * 0.62, 0.36, [0.24, 0.5 + random() * 0.36, 1.1 + random() * 0.9], shade * 1.5);
      box(along + 0.5 + random() * 1.4, WALL_ACROSS + side * 0.68, high * (0.55 + random() * 0.3), [0.3, 0.12 + random() * 0.12, 0.7 + random() * 0.8], shade * 2.1);
      box(along + random() * 2, WALL_ACROSS + side * 0.86, 0.1, [0.4, 0.4 + random() * 0.4, 0.4 + random() * 0.7], shade * 1.2);
    }
    if (random() < 0.7) {
      box(along + random() * 2, WALL_ACROSS + (random() - 0.5) * 0.5, high + 0.2 + random() * 0.2, [0.2 + random() * 0.3, 0.3 + random() * 0.5, 0.2 + random() * 0.4], shade * 1.3);
    }
  }
  // The tower on it: thin plates that crowd together, the highest in the middle, and rods.
  for (const [along, across, high] of [[10.4, 0.1, 4.1], [11.2, -0.5, 3.4], [9.7, 0.45, 3], [11.9, 0.3, 2.6], [9.2, -0.4, 2.3], [12.6, -0.2, 1.9]]) {
    const middle = WALL_ACROSS + across;
    box(along, middle, high * 0.46, [0.42, high * 0.96, 0.9], 0.65);
    box(along - 0.36, middle + 0.06, high * 0.5, [0.3, high, 0.32], 0.95);
    box(along + 0.36, middle - 0.08, high * 0.37, [0.5, high * 0.74, 0.4], 0.8);
    box(along, middle, high * 0.56, [0.1, high * 1.24, 0.1], 0.8);
    for (let index = 0; index < 5; index += 1) {
      box(along + (random() - 0.5) * 1.1, middle + (random() - 0.5) * 0.7, 0.6 + (high - 0.7) * random(), [0.2 + random() * 0.4, 0.12 + random() * 0.5, 0.2 + random() * 0.4], 1 + random() * 0.6);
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
function buildFloor(kit) {
  const { builder, random } = kit;
  const [middleX, middleZ] = [12, -38];
  const rings = [{ from: 5.6, to: 8.2, count: 17 }, { from: 8.2, to: 11, count: 21 }, { from: 11, to: 13.7, count: 25 }, { from: 13.7, to: 16.6, count: 28 }];
  rings.forEach(({ from, to, count }, ring) => {
    const shift = random();
    for (let index = 0; index < count; index += 1) {
      const angle = ((index + shift) / count) * Math.PI * 2;
      const isRim = ring === rings.length - 1;
      // The rim is gone in places, but not where the bridge and the cave join it.
      if (isRim && Math.abs(Math.sin(angle * 0.5 - 0.2)) < 0.42 && random() < 0.5) {
        continue;
      }
      const half = Math.PI / count;
      const out = to - 0.03 + Number(isRim) * (random() - 0.6) * 2;
      // Some plates are split across, never at the same place.
      let cuts = [from + 0.03, out];
      if (random() < 0.4) {
        const cut = mixed(from, out, 0.35 + random() * 0.3);
        cuts = [from + 0.03, cut - 0.025, cut + 0.025, out];
      }
      for (let part = 0; part < cuts.length; part += 2) {
        const corners = [[cuts[part], -1], [cuts[part + 1], -1], [cuts[part + 1], 1], [cuts[part], 1]].map(([far, side]) => {
          const turned = angle + side * (half - 0.026 / far);
          return [middleX + Math.cos(turned) * far, middleZ + Math.sin(turned) * far];
        });
        const shade = 1.02 + random() * 0.16;
        buildPlate(kit, PAVING, corners, 2.395 + random() * 0.045, 0.5 + Number(isRim) * 1.1, [shade, shade * 1.05, shade * 1.04, 0]);
      }
    }
  });
  // Thin loose plates on it, and the dark rings the towers stand in.
  for (let index = 0; index < 14; index += 1) {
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

// Where the grass bank lies.
const BANK = LANDS.bank;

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
  // A bank of dry olive grass that rises gently behind the back tower, from the plates to the ruins.
  buildLand(kit, BANK, SOIL, { depth: 7, columns: 34, rows: 9, lip: 0.7, tintAt() { return [0.86, 0.95, 0.72, 0.42]; } });
  for (let index = 0; index < 40 + detail * 170; index += 1) {
    const angle = random() * Math.PI * 2;
    const far = Math.sqrt(random()) * BANK.edgeAt(angle) * 0.94;
    const x = BANK.at[0] + Math.cos(angle) * far;
    const z = BANK.at[1] + Math.sin(angle) * far;
    buildGrass(kit, [x, BANK.heightAt(x, z), z], 0.4 + random() * 0.55, [1.05, 1, 0.5, 0], 4);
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

/* The green balls. */

// Smooth green eggs with deep dark hollows, on thick twisted stalks.
function buildBulbs(kit) {
  const { builder, random } = kit;
  for (const [x, y, z, size] of NEW_BULBS) {
    for (const [awayX, awayY, awayZ, own] of [[0, 0, 0, size], [-0.9, -1.7, 1.5, size * 0.72], [1.2, -1, 1.1, size * 0.56]]) {
      const at = [x + awayX * size, y + awayY * size, z + awayZ * size];
      buildBall(kit, SMOOTH, at, own, [2.7, 3, 0.95, 0], { sides: 22, lump: 0.14, squash: 1.12 });
      for (const [turn, up, wide] of [[2.5, 0.3, 0.27], [3.4, -0.2, 0.2], [1.7, -0.35, 0.24], [4.3, 0.45, 0.2], [1.1, 0.35, 0.18], [0.5, -0.1, 0.24]]) {
        const out = [Math.cos(turn) * Math.cos(up), Math.sin(up) * 1.12, Math.sin(turn) * Math.cos(up)];
        buildBall(kit, SMOOTH, at.map((value, axis) => { return value + out[axis] * own * 0.8; }), own * wide, [0.16, 0.2, 0.07, 0], { sides: 11 });
      }
      // The stalk winds down into the stone, and a thinner one curls beside it.
      const low = [x + (random() - 0.5) * 0.6, y - size * 4.4, z + size * 0.8];
      builder.limb("plant", [[at[0], at[1] - own * 0.9, at[2]], [mixed(at[0], low[0], 0.4) + own * 0.5, at[1] - own * 1.8, mixed(at[2], low[2], 0.4) - own * 0.3], [mixed(at[0], low[0], 0.75) - own * 0.4, mixed(at[1], low[1], 0.7), low[2] + own * 0.3], low], (v) => { return own * (0.2 + v * 0.16); }, { sides: 8, steps: 16, lump: 0.1, lumpSize: 0.4, leastDetail: 0.5, tintAt() { return [0.62, 0.86, 0.3, 0.1]; } });
    }
    const curl = Array.from({ length: 9 }, (unused, index) => {
      const share = index / 8;
      const angle = share * 6.5;
      return [x - size * 1.4 - Math.cos(angle) * 0.5 * (1.3 - share), y - size * 2.2 + share * 1.5 + Math.sin(angle) * 0.34, z + size * 0.4 + share * 0.3];
    });
    builder.limb("plant", curl, (v) => { return 0.13 * (1.2 - v * 0.8); }, { sides: 6, steps: 18, leastDetail: 0.6, tintAt() { return [0.8, 1.1, 0.36, 0]; } });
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
  buildBulbs(kit);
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
      { at: [45.6, 5.6, -35.4], size: 0.5, colour: [2.6, 0.35, 0.22] }, { at: [38.8, 6.3, -37.6], size: 0.3, colour: [1.8, 1.9, 2.1] }, { at: [-41.2, -2, -5.9], size: 0.4, colour: [2.4, 0.25, 0.25] },
      // The lamp on the lower island's dish, and the one on top of the bridge's spine.
      { at: [-31, -4.4, -4], size: 1.3, colour: [0.5, 0.8, 0.9] },
    ],
  };
}

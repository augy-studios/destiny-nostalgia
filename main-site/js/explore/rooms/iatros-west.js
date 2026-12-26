// Explore: the open cave in the west of The Chambers, after the picture that
// looks into it: a floor of drifted dust, a white building with a round arch,
// cut blocks that lie about and hang in the air, magenta haze behind them
// with one red lamp, and dark rock that comes down low in front.
import { noiseAt } from "../../play/iatros-scene-build.js";
import { LANDS, hallShare, isInHall, mixed } from "./iatros-ground.js";
import { DUST, brokenBlock, buildArchway, buildBoulder, buildGrass, buildLand, buildStone, buildVexBox, frameAt } from "./iatros-kit.js";

// The hall behind the cave's old wall: its middle and half its size.
export const WEST_HALL = { at: [-35, 9, -72], half: [30, 19, 27] };
// The boxes that hang over the drop beside it, and the signs between them.
const STACK = { at: [-9, -54], turn: 0.2, heights: [5.2, 12.8, 20.4] };
export const SIGNS = [[-9, 9.2, -54], [-9, 16.8, -54], [-9, 24.4, -54]];
const STONE = [1, 1.06, 1.16, 0];

// The dusty floor of the west cave.
function buildFloor(kit) {
  const { builder, random, detail } = kit;
  buildLand(kit, LANDS.west, DUST, { depth: 13, columns: 84, rows: 30, tintAt() { return [1, 1, 1, 0]; } });
  // Thick white slabs with torn sides at the edge towards the drop.
  for (const [x, y, z, wide, deep, thick, turn] of [[-21, 1.5, -36.6, 13, 5, 2.8, 0.12], [-9.6, 1.4, -38.6, 10, 6.4, 3, -0.18], [-33, 1.2, -37.6, 10, 4.6, 3, -0.1], [-6, 1.2, -45, 6, 6, 2.4, 0.3]]) {
    brokenBlock(kit, "slab", { at: [x, y, z], size: [wide, thick, deep], turn, bite: 0.6, tint: STONE, square: 1.2 });
  }
  // Low steps that run down from the arch towards the tower of boxes.
  const placeAt = frameAt([-15, 1.9, -52.6], 0.95);
  for (let step = 0; step < 9; step += 1) {
    builder.block("slab", { at: placeAt((random() - 0.5) * 0.4, 0.26 - step * 0.21, 2.2 + step * 0.52), size: [7 + random() * 0.8, 0.24, 0.9], turn: 0.95 + (random() - 0.5) * 0.02, tint: [0.62, 0.7, 0.85, 0] });
  }
  for (let index = 0; index < 5 + detail * 18; index += 1) {
    const x = -26 + (random() - 0.5) * 34;
    const z = -56 + (random() - 0.5) * 26;
    const size = 0.2 + random() * random() * 0.8;
    brokenBlock(kit, "slab", { at: [x, LANDS.west.heightAt(x, z) + size * 0.2, z], size: [size * 1.6, size, size * 1.2], turn: random() * 3, bite: size * 0.4, tint: STONE, most: 3 });
  }
}

// The tall stone house with the arch.
function buildArchHouse(kit) {
  const { random } = kit;
  const turn = 0.62;
  const placeAt = frameAt([-15, 2, -62], turn);
  // One worn block of the house.
  function block(x, y, z, size, tint = STONE, bite = 0.45) {
    brokenBlock(kit, "slab", { at: placeAt(x, y + size[1] / 2, z - size[2] / 2), size, turn: turn + (random() - 0.5) * 0.02, bite, tint });
  }
  buildArchway(kit, "slab", placeAt, { wide: 8.4, high: 7.6, deep: 7, radius: 2.7, leg: 2, tint: STONE });
  // The thick legs on both sides, and what stands on the arch.
  block(-5.6, -1, 0.5, [3, 8.6, 7.6]);
  block(5.2, -1, 0.3, [2.4, 8.8, 7.4]);
  block(-7.6, -1, 0.1, [1.6, 9.8, 6], [0.8, 0.86, 1, 0]);
  block(-0.6, 7.3, 0.9, [12.4, 1.5, 8.4], STONE, 0.3);
  block(-3.4, 8.6, 0.4, [4.6, 8.2, 7]);
  block(1, 8.6, -0.5, [3.6, 8.8, 6.4], [0.82, 0.88, 1, 0]);
  block(4, 8.6, 0.2, [2.6, 7.4, 7], STONE, 0.6);
  block(-6.6, 8.4, 0.2, [1.8, 4.6, 5.6], [0.9, 0.95, 1.06, 0]);
  // Flat plates that lie on its front.
  block(-5, 4.2, 0.95, [1.1, 5.4, 0.7], STONE, 0.16);
  block(-6.3, 2.2, 0.9, [1.3, 4.6, 0.7], STONE, 0.16);
  block(2.6, 7.8, 1.3, [2.4, 1, 0.8], STONE, 0.12);
  block(-3.2, 0.2, 1, [0.9, 0.6, 1.1], STONE, 0.12);
  block(-3.4, 1.2, 0.9, [0.6, 0.5, 0.9], STONE, 0.12);
}

// The blocks that lie and float in the cave.
function buildBlocks(kit) {
  const { THREE, builder, random } = kit;
  // A slab that lies on the floor.
  function lying(x, z, size, turn, lift = 0) {
    brokenBlock(kit, "slab", { at: [x, LANDS.west.heightAt(x, z) + size[1] / 2 - 0.4 + lift, z], size, turn, bite: 0.4, tint: STONE });
  }
  // The cube with a groove round it, in the middle of the floor.
  lying(-23, -46.6, [3.3, 1.9, 3], 0.42);
  lying(-23, -46.6, [2.9, 2.5, 2.6], 0.42, 0.3);
  lying(-23.1, -46.5, [3.4, 1.4, 3.1], 0.44, 2.25);
  builder.block("panel", { at: [-22.3, 2.7, -45], size: [2, 0.9, 0.6], turn: 0.32, tint: [0.8, 0.8, 1, 0] });
  // The pillar of three stones behind it, and one that fell over.
  lying(-32, -49.6, [3, 3.8, 2.6], 0.12);
  lying(-32.1, -49.6, [2.8, 1.6, 2.7], 0.2, 3.7);
  lying(-31.8, -49.7, [3.1, 1.7, 2.6], 0.08, 5.2);
  lying(-28.4, -50.6, [1.9, 1.7, 1.7], 0.5);
  for (let step = 0; step < 6; step += 1) {
    builder.block("slab", { at: [-26.6, 2.4 + step * 0.24, -51.4 - step * 0.3], size: [3.4, 0.2, 0.7], turn: 0.1, tint: [0.7, 0.72, 0.9, 0] });
  }
  // Long cut stones that lean and hang in the magenta haze.
  for (const [x, y, z, size, lean] of [[-49, 17, -58, [5, 15, 3.6], [0.2, 0.8, -0.36]], [-41, 9.4, -60, [2.6, 6.4, 2.4], [0.1, 0.8, -0.86]]]) {
    const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(...lean));
    brokenBlock(kit, "beam", { at: [x, y, z], size, turn, bite: 0.14, tint: [1.2, 1.1, 1.25, 0] });
    builder.block("beam", { at: [x, y, z], size: [size[0] * 1.01, 0.12, size[2] * 1.01], turn, tint: [0.3, 0.16, 0.2, 0] });
  }
  // The stone that floats at the back: flat below, a torn band of works, and a ragged top.
  brokenBlock(kit, "slab", { at: [-42, 9.7, -69], size: [6.6, 1.9, 5.4], turn: 0.3, bite: 0.3, tint: STONE });
  buildVexBox(kit, { at: [-42, 12.3, -69], size: [5.8, 3.4, 4.6], turn: 0.3, plates: 26, spirals: 1, hasDrips: false });
  brokenBlock(kit, "slab", { at: [-42.2, 15.6, -69], size: [6.2, 4, 5], turn: 0.32, bite: 1, tint: STONE });
  brokenBlock(kit, "slab", { at: [-41.8, 18.8, -69.2], size: [4.4, 3.4, 4], turn: 0.24, bite: 1.1, tint: STONE });
  buildBoulder(kit, [-42, 8.2, -69], 2.2, [0.7, 0.6, 0.85, 0.05], [1.2, 0.5, 1]);
  // The small works on their stone foot at the head of the steps, with a red lamp.
  brokenBlock(kit, "slab", { at: [-9.8, 1.1, -47], size: [4.6, 2.2, 3.6], turn: 0.4, bite: 0.5, tint: STONE });
  buildVexBox(kit, { at: [-9.8, 3.2, -47], size: [2.6, 2.2, 2], turn: 0.4, plates: 20, spirals: 1, hasDrips: false });
  buildVexBox(kit, { at: [-8.4, 3.8, -47.8], size: [1.1, 3.2, 1], turn: 0.4, plates: 12, spirals: 0, hasDrips: false });
  for (let index = 0; index < 8; index += 1) {
    buildGrass(kit, [-32 + random() * 12, 2.4, -60 + random() * 12], 0.3 + random() * 0.4, [0.6, 0.6, 0.8, 0], 4);
  }
}

// The hall's own walls and roof, as one closed shell.
export function buildWestHall({ builder }) {
  const { at, half } = WEST_HALL;
  builder.sheet("rock", 62, 34, (u, v) => {
    const angle = u * Math.PI * 2;
    const slant = v * Math.PI;
    const out = [Math.sin(slant) * Math.cos(angle), Math.cos(slant), Math.sin(slant) * Math.sin(angle)];
    const share = hallShare(WEST_HALL, out);
    return [0, 1, 2].map((axis) => { return at[axis] + out[axis] * half[axis] * share; });
  }, { isClosed: true, leastDetail: 0.5, tintAt(u, v, place) { return [1, 0.92, 1.1, Math.max(0.02, noiseAt(place[0] / 10, place[1] / 10, place[2] / 10) * 0.5 - 0.24)]; } });
}

// The rock over the cave and beside it: broken blocks with flat faces.
function buildRock(kit) {
  // Dark blocks that hang down at the left and in the middle of the way in.
  const dark = [0.85, 0.85, 1.05, 0];
  for (const [x, y, z, size, stretch] of [
    [-20.6, 13.4, -39, 4.2, [1.2, 0.9, 1]], [-24.6, 11.8, -41, 3.6, [1, 0.8, 1]], [-18.4, 17.6, -39.6, 4.4, [1.1, 1, 1]], [-26, 18, -42, 6, [1, 1, 1]],
    [-16.8, 17.6, -50, 4.8, [1.15, 0.9, 1]], [-21.6, 19.4, -48, 5, [1, 0.9, 1]], [-12.4, 20.2, -52.4, 4.6, [1, 0.9, 1]], [-18, 25, -51, 7.4, [1.3, 0.9, 1]], [-11, 28.4, -55, 7, [1.1, 0.9, 1]], [-27, 26, -52, 8, [1.2, 0.9, 1.2]], [-34, 25, -57, 7, [1.2, 0.8, 1]], [-20, 34, -54, 9, [1.4, 1, 1.2]],
    [-42, 2.4, -46, 4.6, [1, 1, 1]], [-46, 8, -48, 5, [1, 1, 1]], [-47, 13.6, -45, 5.4, [1, 1, 1]], [-47, 3, -57, 4.4, [1, 1, 1]],
  ]) {
    buildStone(kit, [x, y, z], size, dark, { stretch });
  }
  // The heap at the left, bright in the light that falls beside it.
  const bright = [1.5, 2.2, 2.4, 0];
  for (const [x, y, z, size] of [[-18.4, 3, -38, 2.7], [-20.2, 3.7, -36.6, 3], [-19, 5.9, -38.6, 1.6], [-17.2, 5, -39.2, 1.35], [-16.7, 2.7, -36.7, 1.8], [-22.8, 3.4, -40.4, 2.6], [-18.6, 1.6, -40.6, 1.6], [-14.9, 13.9, -47.2, 1.9], [-17.4, 14.8, -46.4, 1.6],
    [-16.2, 4.6, -38.2, 1.1], [-15.7, 3.3, -38.4, 1.2], [-17.6, 6.8, -37.6, 1.3], [-18.9, 4.2, -35.4, 1.4], [-16.9, 1.4, -35.4, 1.2], [-18.5, 3, -36.4, 2.3], [-19.1, 4.4, -35.6, 1.6], [-18.3, 1.5, -35.3, 2]]) {
    buildStone(kit, [x, y, z], size, bright, { cuts: 17 });
  }
}

// Boxes of works that hang above each other over the drop, a sign in every gap.
function buildStack(kit) {
  const { builder } = kit;
  const [x, z] = STACK.at;
  STACK.heights.forEach((y, level) => {
    buildVexBox(kit, { at: [x, y, z], size: [6.4, 4, 5.6], turn: STACK.turn, shade: 1.15, plates: 62, spirals: 2 });
    // A rusty rod runs up to the sign over it, and strings hang into the gap.
    builder.block("panel", { at: [x, y + 2.9, z], size: [0.12, 2, 0.12], turn: STACK.turn, tint: [1.5, 1, 0.85, 0] });
    builder.block("panel", { at: [x + 0.6, y + 0.4 + level * 0.3, z + 2.95], size: [3.4, 0.24, 0.16], turn: STACK.turn, tint: [1.7, 1.05, 0.85, 0] });
    builder.block("panel", { at: [x + 0.4, y - 0.4, z + 2.98], size: [0.24, 3.2, 0.16], turn: STACK.turn, tint: [1.7, 1.05, 0.85, 0] });
  });
  brokenBlock(kit, "slab", { at: [x, 28.4, z], size: [6, 4.4, 5.4], turn: STACK.turn, bite: 0.9, tint: STONE });
  buildVexBox(kit, { at: [x, 32.6, z], size: [5.4, 4, 5], turn: STACK.turn, plates: 26, spirals: 1, hasDrips: false });
}

// Builds the whole cave into the kit's builder. Returns its lights: { flares, streams }.
export async function buildWest(kit, rest) {
  buildFloor(kit);
  buildArchHouse(kit);
  await rest();
  buildBlocks(kit);
  buildRock(kit);
  buildStack(kit);
  await rest();
  return {
    flares: [
      { at: [-41.4, 12.4, -65.4], size: 1.5, colour: [3, 0.28, 0.42] },
      { at: [-8.6, 27, -50.8], size: 1.2, colour: [3, 0.3, 0.34] },
      ...[[-11, 5.8], [-7.4, 4.2], [-10.2, 13.6], [-7, 12], [-8.4, 14.2], [-10.8, 20.6]].map(([x, y]) => {
        return { at: [x, y, -50.9], size: 0.14, colour: [0.8, 1.6, 1.8] };
      }),
      { at: [-9.4, 3.4, -45.7], size: 0.45, colour: [2.6, 0.24, 0.3] },
      ...[0, 1, 2].map((level) => {
        return { at: [mixed(-9.8, -8, level / 2), 2.4 + level * 1.1, -45.9], size: 0.18, colour: [0.6, 1.5, 1.7] };
      }),
    ],
    streams: [
      { from: [-46, 24, -78], to: [-43, 3, -76], wide: [3, 8], colour: [0.26, 0.09, 0.22], flow: 0.02 },
      { from: [-38, 22, -82], to: [-37, 3, -79], wide: [2, 6], colour: [0.22, 0.08, 0.2], flow: 0.03 },
    ],
  };
}

// Which of the old cave's wall and roots have to go to open the hall.
export function isInWestHall(x, y, z) {
  return z < -40 && isInHall(WEST_HALL, x, y, z);
}

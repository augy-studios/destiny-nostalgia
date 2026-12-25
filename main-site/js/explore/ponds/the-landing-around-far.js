// Explore: what stands far off round the Landing (see the-landing-around.js):
// the old Tower that hangs over one side, with its wings, masts and struts; the
// top of the cliff at the back of the pond with its pines and great roots; the
// glass cube, the stone cube with the dune, the mountains and the slabs in the
// air on the side of the storm.

import { countFor } from "../../fishing/scene-parts.js";
import { LEAVES } from "./the-landing-around-paint.js";
import { LAGOON, TOWER, WALL, heightAt, onWall } from "./the-landing-around-plan.js";
import { addSail } from "./the-landing-around-garden.js";
import { addBlossom, addBush, addCurtain, addPine, addStump, addTrunk } from "./the-landing-around-plants.js";
import { KIND, addBlock, addBoulder, addGrid, addStem, addTurned, fractalNoise, makeFrame, makeHeap, smoothStep } from "./the-landing-around-shapes.js";

const WALL_LOOK = { colour: [150, 152, 148], kind: KIND.concrete, moss: 0.4 };
const ROCK = { colour: [116, 112, 104], kind: KIND.rock, moss: 0.42 };
const STEEL = { colour: [66, 72, 78], kind: KIND.metal, moss: 0.1 };

// The way from the Tower to the garden, about the upright line.
const TOWER_TURN = Math.atan2(-16 - TOWER.x, -45 - TOWER.z);

/* ------------------------------------------------------------------ */
/* The Tower                                                            */
/* ------------------------------------------------------------------ */

// The bowl of the Tower: a broken round of floors over a root-wrapped rock.
function addBowl(builder, frame) {
  const heap = builder.solid("tower");
  const { radius } = TOWER;
  const rows = [[0, -74], [10, -70], [22, -58], [36, -42], [47, -29], [55, -19], [59, -13], [61, -11], [60, -8], [62, -7.4], [62, -4.4], [59, -4], [59.6, -0.8], [62.6, -0.4], [62.6, 0.8], [56, 1.2], [30, 2.4], [0, 3]];
  addGrid(heap, builder.count(72, 0.8, 0.55), rows.length - 1, (across, along) => {
    const row = Math.round(along * (rows.length - 1));
    const angle = across * Math.PI * 2;
    const [reach, height] = rows[row];
    const wave = fractalNoise(Math.cos(angle) * 3 + 20, Math.sin(angle) * 3 + row * 0.35 + 20, 91, 3) - 0.5;
    let out = reach * (1 + wave * 0.34 * smoothStep(-10, -40, height));
    // Bites are broken out of the rim.
    const bite = smoothStep(0.62, 0.74, fractalNoise(angle * 2.4 + 9, 4, 71, 2)) * smoothStep(-12, -5, height);
    out -= bite * 9 * smoothStep(30, 50, reach);
    const drop = wave * 12 * smoothStep(-12, -34, height) - bite * 3;
    return frame.at(Math.sin(angle) * out, height + drop, Math.cos(angle) * out);
  }, (across, along) => {
    if (along < 0.34) {
      return ROCK;
    }
    if (along > 0.9) {
      // Earth has gathered on its top, and a garden has gone wild there.
      return { colour: [116, 112, 84], kind: KIND.rock, moss: 0.96 };
    }
    return WALL_LOOK;
  });
  // Pillars and beams of the open floor under the rim.
  for (let post = 0; post < 40; post += 1) {
    const angle = (post / 40) * Math.PI * 2;
    if (fractalNoise(angle * 2.4 + 9, 4, 71, 2) > 0.66) {
      continue;
    }
    const inner = frame.inner(Math.sin(angle) * 61.4, 0, Math.cos(angle) * 61.4, angle);
    addBlock(heap, inner, [-0.7, -11.4, -0.8], [0.7, 1.6 + 1.6 * (post % 3), 0.8], WALL_LOOK, { rough: 0.2, chip: 0.2, cell: 12, sides: [0, 1, 2, 3, 4] });
    if (post % 2 === 0) {
      const from = frame.at(Math.sin(angle) * 62.6, 1, Math.cos(angle) * 62.6);
      const to = frame.at(Math.sin(angle + 0.1) * 65, 4 + 3 * builder.random(), Math.cos(angle + 0.1) * 65);
      addStem(heap, [[from[0], from[1], from[2], 0.22], [to[0], to[1], to[2], 0.14]], 4, STEEL, 0.2);
    }
  }
  // Roots that hang out of the rock below.
  for (let root = 0; root < 12; root += 1) {
    const angle = root * 2.4;
    const out = 12 + ((root * 13) % 34);
    const from = frame.at(Math.sin(angle) * out, -38 - (46 - out) * 0.7, Math.cos(angle) * out);
    const long = 16 + ((root * 7) % 20);
    addStem(heap, [[from[0], from[1] + 8, from[2], 2.2], [from[0] + Math.sin(root) * 5, from[1] - long * 0.4, from[2] + Math.cos(root) * 5, 1.2], [from[0] + Math.sin(root * 2) * 9, from[1] - long, from[2] + Math.cos(root * 2) * 9, 0.25]], 6, { colour: [106, 84, 66], kind: KIND.bark, moss: 0.4 }, 0.5);
  }
  return radius;
}

// The Tower itself, seen from below: the bowl, four great posts with struts, two
// green masts, the round tank, the pointed wings, the rock with the fall.
export function addTower(builder) {
  const heap = builder.solid("tower");
  const { random } = builder;
  const frame = makeFrame(TOWER.x, TOWER.rim, TOWER.z, TOWER_TURN);
  addBowl(builder, frame);
  // The posts at the rim that the struts hang on.
  const wall = makeFrame(WALL.x, 0, WALL.z, WALL.turn);
  const feet = [[-33, 8, -28], [-27, 8, -34], [9, 10, -31], [22, 10, -36]];
  [[-0.72, 12], [-0.52, 11], [0.42, 15], [0.62, 16]].forEach(([angle, tall], number) => {
    const post = frame.inner(Math.sin(angle) * 60, 0, Math.cos(angle) * 60, angle);
    addBlock(heap, post, [-2.6, -26, -2.4], [2.6, tall - 3, 2.6], WALL_LOOK, { rough: 0.3, chip: 0.4, cell: 6 });
    addBlock(heap, post, [-3.4, tall - 3.6, -3], [3.4, tall, 3.4], { ...WALL_LOOK, colour: [172, 172, 164] }, { rough: 0.3, chip: 0.4, cell: 4 });
    addBlock(heap, post, [-1.6, tall - 0.4, -1.4], [1.8, tall + 2.6, 1.4], WALL_LOOK, { rough: 0.3, chip: 0.4, cell: 4 });
    const top = post.at(0, tall - 1.6, 2.6);
    const [across, height, out] = feet[number];
    const foot = wall.at(across, height, out);
    for (const side of [-0.55, 0.55]) {
      addStem(heap, [[top[0] + side, top[1], top[2], 0.75], [foot[0] + side, foot[1], foot[2], 0.75]], 6, STEEL, 0.05);
    }
    // Orange flags on them.
    const mast = post.at(1, tall + 2, 0);
    addStem(heap, [[mast[0], mast[1] - 2, mast[2], 0.25], [mast[0], mast[1] + 7, mast[2], 0.16]], 4, STEEL, 0.1);
    addGrid(heap, 4, 3, (shareX, shareY) => {
      return [mast[0] + shareX * 6 * (0.5 + 0.5 * shareY), mast[1] + 1.5 + shareY * 5 - shareX * 1.4, mast[2] + Math.sin(shareX * 5) * 0.8];
    }, (shareX) => { return { colour: [214, 88, 58], kind: KIND.cloth, sway: 0.9 * shareX }; });
  });
  // Two masts wrapped in green.
  for (const [across, out, tall, thick] of [[0, 10, 52, 1.7], [27, -4, 62, 2.4]]) {
    const foot = frame.at(across, 0, out);
    addStem(heap, [[foot[0], foot[1], foot[2], thick * 1.5], [foot[0], foot[1] + tall * 0.6, foot[2], thick], [foot[0], foot[1] + tall, foot[2], thick * 0.4], [foot[0], foot[1] + tall * 1.3, foot[2], 0.15]], 8, WALL_LOOK, 0.2);
    for (let part = 0; part < builder.count(22, 0.8, 0.5); part += 1) {
      const up = Math.pow(random(), 1.3) * tall * 0.96;
      const angle = random() * 6.3;
      const reach = thick * (1.5 - (0.8 * up) / tall);
      const way = [Math.sin(angle), 0, Math.cos(angle)];
      const at = [foot[0] + way[0] * reach, foot[1] + up + 4, foot[2] + way[2] * reach];
      addCurtain(builder, "tower", [at[0] - way[2] * 2, at[1], at[2] + way[0] * 2], [at[0] + way[2] * 2, at[1], at[2] - way[0] * 2], 8, way, { share: 1, wide: 3.4 });
    }
    addBush(builder, "tower", [foot[0], foot[1] + tall * 0.96, foot[2]], 4.2, LEAVES.clump, { cards: 10 });
  }
  const crown = frame.at(27, 61, -4);
  addBlossom(builder, "tower", [crown[0], crown[1], crown[2]], { tall: 12, tone: "pink", wide: 4.6, cards: 30 });
  // The round tank at the left, with its pink-lit ring.
  const tank = frame.inner(-66, 0, 12, 0);
  addTurned(heap, tank, [[0, -34], [13, -33], [14, -30], [14, -8], [13, -7], [13, -2], [17, 0], [17.6, 3.4], [16, 5], [14.6, 3.6], [0, 3.2]], builder.count(28, 0.8, 0.6), WALL_LOOK, { rough: 0.04 });
  // The long pointed wings: thin at their tips, ragged underneath.
  for (const [side, long, deep, lift, turn] of [[-1, 150, 34, -34, 0.16], [1, 172, 40, -30, -0.1], [-1, 112, 26, -14, 0.5], [1, 96, 26, -52, -0.42]]) {
    const wing = frame.inner(side * 40, lift, 0, turn);
    for (const face of [1, -1]) {
      addGrid(heap, builder.count(14, 0.8, 0.6), 6, (across, along) => {
        let share = across;
        if (side * face < 0) {
          share = 1 - across;
        }
        const wide = deep * Math.pow(1 - share, 0.62) * 0.5 + 0.2;
        const out = (along - 0.5) * 2 * wide;
        const thick = face * (1 - Math.abs(along - 0.5) * 2) * (1.4 + 9 * Math.pow(1 - share, 1.6)) * [0.5, 1][Math.round((1 - face) / 2)];
        const bump = (fractalNoise(share * 9 + 5, along * 4 + side * 9 + 20, 61, 2) - 0.5) * 4 * (1 - share);
        return wing.at(side * share * long, thick + bump - 12 * share * share, -out);
      }, WALL_LOOK);
    }
    for (let part = 0; part < 8; part += 1) {
      const share = 0.05 + part * 0.105;
      const wide = deep * Math.pow(1 - share, 0.62) * 0.4;
      addCurtain(builder, "tower", wing.at(side * share * long, -12 * share * share, wide), wing.at(side * (share + 0.1) * long, -12 * share * share, wide), 16 * (1.2 - share), wing.way(0, 0, 1), { share: 0.3, wide: 5 });
    }
  }
  // The rock that hangs at its right, with green on it; the fall comes out of it.
  for (const [across, up, out, wide, tall, deep, seed] of [[72, -14, 6, 24, 17, 20, 5], [94, -20, 0, 19, 16, 17, 6], [84, -36, 2, 15, 18, 14, 7], [112, -24, 4, 14, 11, 12, 8], [-52, -20, -26, 22, 17, 20, 9], [60, -40, -10, 16, 18, 16, 10]]) {
    const at = frame.at(across, up, out);
    addBoulder(heap, at, [wide, tall, deep], builder.count(16, 0.64, 0.42), 520 + seed * 9, { ...ROCK, moss: 0.62 }, seed);
  }
  for (const [across, up, out, tall, tone] of [[-40, 1, 40, 17, "pink"], [-26, 1, 48, 12, "pink"], [70, 1, 16, 14, "green"], [98, -8, 6, 12, "green"], [-74, 3, 14, 13, "pink"], [14, 1, 50, 9, "green"], [-10, 1, 40, 10, "green"], [48, 1, 34, 12, "green"], [-56, -4, -20, 16, "green"], [4, 2, -44, 16, "pink"], [34, 2, -38, 15, "green"]]) {
    const at = frame.at(across, up, out);
    if (tone === "pink") {
      addBlossom(builder, "tower", at, { tall, tone, wide: tall * 0.46, cards: 34 });
    } else {
      addPine(builder, "tower", at, { tall, reach: tall * 0.75, lean: [2, 2], pads: 5, cards: 9 });
    }
  }
  // Broken walls and wild bushes on its top.
  for (let part = 0; part < 9; part += 1) {
    const angle = part * 2.4 + 0.5;
    const out = 16 + ((part * 17) % 30);
    const ruin = frame.inner(Math.sin(angle) * out, 1.6, Math.cos(angle) * out, part * 1.3);
    if (part % 2 === 0) {
      addBlock(heap, ruin, [-3.4 - (part % 3), -2, -0.6], [3, 2.4 + ((part * 1.7) % 3), 0.6], WALL_LOOK, { rough: 0.5, chip: 0.7, cell: 4 });
    }
    addBush(builder, "tower", ruin.at(2.4, -0.4, 1.4), 3.2, [LEAVES.clump, LEAVES.blue, LEAVES.lilac][part % 3], { cards: 7 });
  }
  // Vines from the broken rim.
  for (let part = 0; part < 26; part += 1) {
    const angle = (part / 26) * Math.PI * 2;
    const next = angle + 0.2;
    addCurtain(builder, "tower", frame.at(Math.sin(angle) * 62.8, 1, Math.cos(angle) * 62.8), frame.at(Math.sin(next) * 62.8, 1, Math.cos(next) * 62.8), 13 + ((part * 7) % 15), frame.way(Math.sin(angle), 0, Math.cos(angle)), { share: 0.7, wide: 5 });
  }
}

/* ------------------------------------------------------------------ */
/* The cliff at the back of the pond                                    */
/* ------------------------------------------------------------------ */

// Which heap a tree on the cliff belongs to: the wood on the left stands in view
// from the shore, the one behind it doesn't.
function sideOf(pointX) {
  if (pointX < -38) {
    return "west";
  }
  return "wood";
}

// The pines, stumps, sails and leaves on top of it, and the roots of the giant
// tree that hold it on the left of the cave.
export function addBackWood(builder) {
  const { random } = builder;
  // A place on the ground there.
  function onTop(pointX, pointZ, more = 0) {
    return [pointX, heightAt(pointX, pointZ, true) + more, pointZ];
  }
  let tree = 0;
  for (const [pointX, pointZ, tall, reach, leanX, leanZ, pads] of [[2, 27.6, 7, 5, 0.6, -3, 11], [14, 27, 8.6, 5.4, -1, -3, 12], [23.6, 24, 7.4, 5, -2.4, -2, 10], [30, 15.4, 7, 5, -3, -0.4, 10], [33.6, 5, 8, 5, -3, 0.6, 10], [34.4, -6, 6.4, 4.6, -2.6, 0, 9], [-9.6, 25.4, 8, 5.2, 0, -3, 11], [-20, 20.4, 7, 5, 1, -2.4, 10], [-28, 12, 7.6, 5, 2, -1.6, 9], [-49, -30, 10, 6, 3, 0.6, 11], [-52, -42, 9, 6, 3, 1, 10], [-53, -17, 8, 5.4, 2.4, -1, 9], [-56, -55, 9, 6, 2, 2, 9], [8, 38, 9, 6, 0, 0, 8], [-16, 36, 9, 6, 1, 0, 8], [24, 38, 8, 5.6, -1, 1, 8], [-42, 14, 8, 5.4, 0, 0, 8], [-61, -14, 9, 6, 0, 0, 8]]) {
    // Every third stays away on slow devices.
    tree += 1;
    if (tree % builder.share(99, 99, 3) === 0) {
      continue;
    }
    addPine(builder, sideOf(pointX), onTop(pointX, pointZ, -0.3), { tall, reach, lean: [leanX, leanZ], pads, cards: 15, thick: 0.058 });
  }
  addBlossom(builder, "west", onTop(-46.4, -44.6, -0.2), { tall: 11, tone: "pink", wide: 3.9, cards: 104 });
  addBlossom(builder, "west", onTop(-55, -36, -0.2), { tall: 9, tone: "pink", wide: 3.2, cards: 70 });
  addStump(builder, "wood", onTop(20, 29.6), 6.6, 1.5, [-1.4, 0.4]);
  addStump(builder, "wood", onTop(-15, 27), 5, 1.2, [0.8, -0.6]);
  addStump(builder, "wood", onTop(35.6, 11.6), 5.4, 1.3, [0.4, 1]);
  addSail(builder, "wood", onTop(-23.6, 19.6), 9.4, 0.5);
  addSail(builder, "wood", onTop(-20.4, 22.4), 6.6, 0.9);
  for (let bush = 0; bush < builder.count(52, 0.7, 0.4); bush += 1) {
    const pointX = -56 + random() * 92;
    const pointZ = -50 + random() * 92;
    const height = heightAt(pointX, pointZ, true);
    const [, out] = onWall(pointX, pointZ);
    if (height < 12 || out < 1) {
      continue;
    }
    addBush(builder, sideOf(pointX), [pointX, height - 0.2, pointZ], 1.3 + 1.5 * random(), [LEAVES.clump, LEAVES.lilac, LEAVES.blue, LEAVES.clump][bush % 4], { cards: 12 });
  }
  // The foot of the giant tree: a sheaf of trunks and roots down the cliff.
  for (const [topX, topZ, midX, midZ, footX, footZ, thick] of [[-6, 24.4, -5.6, 21.4, -4.6, 18.6, 1.9], [-9.4, 24, -8.8, 20.6, -8.4, 17, 2.1], [-3, 25.6, -2.6, 22.4, -0.8, 19.6, 1.3], [-12.4, 22, -12, 18.4, -12.6, 14.4, 1.7], [-7.8, 23.6, -6.4, 20.2, -6.6, 16.6, 1.2], [-16, 18.6, -15.4, 15.4, -17, 11.8, 1.3], [-10.6, 23.4, -10.6, 19, -10.8, 15.6, 1.2]]) {
    addTrunk(builder, "wood", [[topX, 29, topZ, thick * 0.8], [topX + 0.4, 20, topZ - 1.6, thick], [midX, 11, midZ - 1.2, thick * 1.1], [footX, 3.2, footZ - 0.6, thick * 1.25], [footX - 0.4, -0.8, footZ - 2.2, thick * 1.1]], 0.62);
  }
  addTrunk(builder, "wood", [[-9, 27, 25, 3], [-9.4, 33, 24.6, 2.5], [-10.6, 38, 23.4, 1.5], [-12, 42, 21.8, 0.6], [-13, 45, 21, 0.1]], 0.4);
  addPine(builder, "wood", [-10.6, 36.5, 23.2], { tall: 11, reach: 9, lean: [-2, -4], pads: 18, cards: 17, thick: 0.08 });
  addPine(builder, "wood", [-9.6, 32, 24.4], { tall: 9, reach: 7, lean: [5, 1], pads: 11, cards: 16, thick: 0.08 });
  // Thinner roots over the rock on the other side.
  for (const [x, z, height] of [[21, 19.4, 24], [27.6, 8.6, 20], [29, -4, 16], [-22, 8.6, 18]]) {
    let sideways = -1;
    if (x < 0) {
      sideways = 1;
    }
    addTrunk(builder, "wood", [[x + sideways * -2.6, height + 1, z + 1, 0.5], [x + sideways * 0.8, height * 0.62, z - 0.6, 0.42], [x + sideways * 1.4, height * 0.3, z - 1.4, 0.36], [x + sideways * 3, 0.4, z - 2.4, 0.2]], 0.7);
  }
  // Ivy over the edge.
  for (const [fromX, fromZ, toX, toZ, height, long] of [[26, 12, 19, 18.8, 23, 6], [18.6, 19.2, 10, 21.4, 25.4, 5.4], [3.6, 21.6, -3, 20.6, 25.8, 6], [28.4, 2, 28.6, -8, 16.6, 5], [-23, 7.4, -30.4, -0.4, 16.4, 5], [30.4, -10, 31.6, -18, 10.6, 3.6], [-44, -13, -47, -23, 19.6, 6], [-46, -26, -43.6, -36, 23.6, 7]]) {
    const span = Math.hypot(toX - fromX, toZ - fromZ);
    let way = [(toZ - fromZ) / span, 0, -(toX - fromX) / span];
    // Out of the rock is toward the pond.
    if (way[0] * (0 - fromX) + way[2] * (-10 - fromZ) < 0) {
      way = way.map((part) => { return -part; });
    }
    addCurtain(builder, sideOf(fromX), [fromX, height, fromZ], [toX, height, toZ], long, way, { share: 0.75, wide: 2.2 });
    addCurtain(builder, sideOf(fromX), [fromX + way[0] * 0.8, height - 2, fromZ + way[2] * 0.8], [toX + way[0] * 0.8, height - 2, toZ + way[2] * 0.8], long * 0.8, way, { share: 0.55, wide: 2, cell: LEAVES.roots });
  }
  // Big fern-like leaves at the foot, by the player's back.
  for (const [pointX, pointZ, size] of [[-8, 11.4, 1.3], [-3.6, 13.6, 1], [-12.4, 6.8, 1.4], [-16.6, 4.4, 1.2], [12, 3.4, 1], [24.4, 5, 1.4], [23.6, -5.4, 1.2]]) {
    const height = heightAt(pointX, pointZ);
    addBush(builder, "pond", [pointX, Math.max(height, -0.3), pointZ], size, LEAVES.broad, { cards: 11 });
    addBush(builder, "pond", [pointX + 1.4, Math.max(height, -0.3), pointZ + 0.8], size * 0.8, LEAVES.blue, { cards: 9 });
  }
}

// The green of the land across the gorge.
export function addEastWood(builder) {
  const { random } = builder;
  let tree = 0;
  for (const [pointX, pointZ, tall, reach] of [[84, -38, 8, 5.4], [90, -12, 7, 5], [82, 8, 8.6, 5.6], [94, 20, 8, 5.4], [80, 24, 6.4, 4.6], [112, -34, 10, 6.4], [116, -8, 11, 7], [118, 14, 10, 6.6], [109, 2, 9, 6]]) {
    // Every third stays away on slow devices.
    tree += 1;
    if (tree % builder.share(99, 99, 3) === 0) {
      continue;
    }
    addPine(builder, "east", [pointX, heightAt(pointX, pointZ) - 0.3, pointZ], { tall, reach, lean: [-2, 0.6], pads: 9, cards: 14 });
  }
  for (let bush = 0; bush < builder.count(46, 0.7, 0.4); bush += 1) {
    const pointX = 76 + random() * 48;
    const pointZ = -50 + random() * 80;
    const height = heightAt(pointX, pointZ);
    if (height < LAGOON + 1) {
      continue;
    }
    addBush(builder, "east", [pointX, height - 0.2, pointZ], 0.9 + 1.2 * random(), [LEAVES.clump, LEAVES.lilac, LEAVES.blue][bush % 3], { cards: 10 });
  }
}

/* ------------------------------------------------------------------ */
/* Toward the storm                                                     */
/* ------------------------------------------------------------------ */

// Where the great cube of glass hangs, and half its size.
const GLASS = { x: 270, y: 74, z: 44, turn: -0.3, reach: 30 };

// The panes of that cube: thin pale sheets that one looks through.
export function makeGlass(THREE) {
  const heap = makeHeap();
  const frame = makeFrame(GLASS.x, GLASS.y, GLASS.z, GLASS.turn);
  const { reach } = GLASS;
  const look = { colour: [255, 255, 255], kind: 0 };
  for (const side of [-reach, reach]) {
    addGrid(heap, 1, 1, (across, along) => { return frame.at(side, (along * 2 - 1) * reach, (across * 2 - 1) * reach); }, look);
    addGrid(heap, 1, 1, (across, along) => { return frame.at((across * 2 - 1) * reach, (along * 2 - 1) * reach, side); }, look);
    addGrid(heap, 1, 1, (across, along) => { return frame.at((across * 2 - 1) * reach, side, (along * 2 - 1) * reach); }, look);
  }
  const material = new THREE.MeshBasicMaterial({ color: "#a8bccb", side: THREE.DoubleSide, transparent: true, opacity: 0.13, depthWrite: false, fog: false });
  const mesh = new THREE.Mesh(heap.finish(THREE), material);
  mesh.name = "around-glass";
  return mesh;
}

// The stone cube with the dune, the slabs in the air and the snowy mountains.
export function addStormLand(builder, quality) {
  const heap = builder.solid("storm");
  const cube = makeFrame(236, 0, 92, -0.42);
  addBlock(heap, cube, [-46, -42.4, -40], [30, 42, 40], { colour: [128, 134, 132], kind: KIND.concrete, moss: 0.5 }, { rough: 0.8, chip: 2.4, cell: 12 });
  addBlock(heap, cube, [22, -42.4, -52], [74, 16, 30], { colour: [120, 126, 126], kind: KIND.concrete, moss: 0.4 }, { rough: 0.8, chip: 2, cell: 12 });
  // A cube of glass that hangs over it: from here only its pale edges show.
  const glass = makeFrame(GLASS.x, GLASS.y, GLASS.z, GLASS.turn);
  const { reach } = GLASS;
  const edge = { colour: [168, 190, 206], kind: KIND.plaster, moss: 0 };
  for (const one of [-reach, reach]) {
    for (const other of [-reach, reach]) {
      addBlock(heap, glass, [one - 0.8, -reach, other - 0.8], [one + 0.8, reach, other + 0.8], edge, { cell: 60 });
      addBlock(heap, glass, [one - 0.8, other - 0.8, -reach], [one + 0.8, other + 0.8, reach], edge, { cell: 60 });
      addBlock(heap, glass, [-reach, one - 0.8, other - 0.8], [reach, one + 0.8, other + 0.8], edge, { cell: 60 });
    }
  }
  // The dune: warm sand heaped against it.
  const dune = makeFrame(248, 0, 128, -0.5);
  addGrid(heap, countFor(quality, 26, 18, 12), countFor(quality, 14, 10, 7), (across, along) => {
    const side = (across - 0.5) * 2;
    const deep = (along - 0.5) * 2;
    const high = 62 * Math.pow(Math.max(0, 1 - side * side), 0.9) * Math.max(0, 1 - Math.pow(Math.abs(deep), 1.5));
    const ridge = 7 * fractalNoise(across * 6 + 3, along * 5 + 3, 19, 2);
    // Its foot runs out in an uneven oval, not along a ruled line.
    const foot = Math.sqrt(1 - side * side * 0.96) * (0.86 + 0.4 * fractalNoise(across * 5 + 11, along + 4, 23, 2));
    return dune.at(side * 92, -42.1 + high + ridge * (1 - Math.abs(side)) * (1 - deep * deep), -deep * 62 * foot);
  }, { colour: [255, 188, 136], kind: KIND.rock, moss: 0 });
  // Thin slabs that hang in the air, one over the other.
  for (let slab = 0; slab < 26; slab += 1) {
    const angle = 0.62 + ((slab * 0.37) % 0.55);
    const away = 250 + ((slab * 47) % 150);
    const frame = makeFrame(Math.cos(angle) * away, -20 + ((slab * 17) % 52), Math.sin(angle) * away, slab * 1.1);
    const wide = 9 + ((slab * 7) % 24);
    addBlock(heap, frame, [-wide, 0, -wide * 0.4], [wide, 1.6 + (slab % 3), wide * 0.4], { colour: [138, 146, 158], kind: KIND.concrete, moss: 0.1 }, { rough: 0.6, chip: 1, cell: 18 });
  }
  // The mountains, snow on their upper halves.
  for (const [angle, away, wide, tall] of [[0.78, 430, 74, 92], [0.95, 460, 90, 118], [1.12, 440, 70, 84], [1.32, 470, 100, 104], [1.55, 450, 80, 78], [0.5, 470, 70, 66], [1.85, 480, 110, 70]]) {
    const frame = makeFrame(Math.cos(angle) * away, -42.4, Math.sin(angle) * away, angle);
    const steps = countFor(quality, 40, 28, 13);
    // In two heaps, so that they are only drawn for whoever looks that way.
    let range = builder.solid("storm-east");
    if (angle > 1.2) {
      range = builder.solid("storm-south");
    }
    addGrid(range, steps, countFor(quality, 12, 9, 5), (across, along) => {
      const turn = across * Math.PI * 2;
      const wave = fractalNoise(Math.cos(turn) * 2.4 + angle * 9 + 9, Math.sin(turn) * 2.4 + along * 2 + 9, 37, 3) - 0.5;
      const reach = wide * Math.pow(1 - along, 0.86) * (1 + wave * 1.1);
      // Ridges run down from a crest that is higher on one side.
      const ridge = 0.62 + 0.46 * Math.abs(Math.sin(turn * 2.5 + angle * 11 + along * 1.3)) + 0.5 * Math.abs(fractalNoise(Math.cos(turn) * 5 + angle * 5 + 30, Math.sin(turn) * 5 + along * 3 + 30, 59, 2) - 0.5);
      const crest = tall * (1 + 0.5 * wave) * Math.pow(along, 0.85);
      return frame.at(Math.sin(turn) * reach * ridge + 0.2 * wide * along, crest, Math.cos(turn) * reach * ridge);
    }, (across, along) => {
      // Bare rock shows on the steep ribs, all the way up.
      const snow = smoothStep(0.44, 0.62, along * 0.8 + 1.1 * (fractalNoise(across * 26 + 3, along * 3 + angle * 7, 29, 2) - 0.36));
      return { colour: [84, 92, 108].map((part) => { return part + (226 - part) * snow; }), kind: KIND.rock, moss: 0 };
    });
  }
}

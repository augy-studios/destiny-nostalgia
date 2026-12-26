// Explore: what stands far off round the Landing (see the-landing-around.js):
// the old Tower that hangs over one side, with its wings, masts and struts; the
// top of the cliff at the back of the pond with its pines and great roots; the
// glass cube, the stone cube with the dune, the mountains and the slabs in the
// air on the side of the storm.

import { countFor } from "../../fishing/scene-parts.js";
import { LEAVES } from "./the-landing-around-paint.js";
import { TOWER, WALL, heightAt, lumpAt, onWall } from "./the-landing-around-plan.js";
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

// The axes of a thing that is built `scale` times as large as its numbers say.
function makeWideFrame(frame, scale) {
  return {
    at(across, up, out) { return frame.at(across * scale, up * scale, out * scale); },
    way(across, up, out) { return frame.way(across, up, out); },
    inner(across, up, out, moreTurn = 0) { return makeWideFrame(frame.inner(across * scale, up * scale, out * scale, moreTurn), scale); },
  };
}

// The bowl of the Tower: a broken round of floors over a root-wrapped rock.
function addBowl(builder, frame) {
  const heap = builder.solid("tower");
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
}

// The Tower itself, seen from below: the bowl, four great posts with struts, two
// green masts, the round tank, the pointed wings, the rock with the fall.
export function addTower(builder) {
  const heap = builder.solid("tower");
  const { random } = builder;
  const frame = makeWideFrame(makeFrame(TOWER.x, TOWER.rim, TOWER.z, TOWER_TURN), TOWER.radius / 62);
  addBowl(builder, frame);
  // The posts at the rim that the struts hang on.
  const wall = makeFrame(WALL.x, 0, WALL.z, WALL.turn);
  const feet = [[-66, 2, -46], [-58, 2, -52], [46, -6, -50], [56, -8, -56]];
  [[-0.98, 12], [-0.76, 11], [0.78, 13], [0.98, 14]].forEach(([angle, tall], number) => {
    const post = frame.inner(Math.sin(angle) * 60, 0, Math.cos(angle) * 60, angle);
    addBlock(heap, post, [-2.6, -26, -2.4], [2.6, tall - 3, 2.6], WALL_LOOK, { rough: 0.3, chip: 0.4, cell: 6 });
    addBlock(heap, post, [-3.4, tall - 3.6, -3], [3.4, tall, 3.4], { ...WALL_LOOK, colour: [172, 172, 164] }, { rough: 0.3, chip: 0.4, cell: 4 });
    addBlock(heap, post, [-1.6, tall - 0.4, -1.4], [1.8, tall + 2.6, 1.4], WALL_LOOK, { rough: 0.3, chip: 0.4, cell: 4 });
    const top = post.at(0, tall - 1.6, 2.6);
    const [across, height, out] = feet[number];
    const foot = wall.at(across, height, out);
    for (const side of [-0.55, 0.55]) {
      addStem(heap, [[top[0] + side, top[1], top[2], 0.9], [foot[0] + side, foot[1], foot[2], 0.9]], 6, STEEL, 0.05);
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
  addBlossom(builder, "tower", [crown[0], crown[1], crown[2]], { tall: 12, tone: "orange", wide: 4.6, cards: 26, tint: [0.62, 0.66, 0.66] });
  // The round tank at the left, with its pink-lit ring.
  const tank = frame.inner(-66, 0, 12, 0);
  addTurned(heap, tank, [[0, -34], [13, -33], [14, -30], [14, -8], [13, -7], [13, -2], [17, 0], [17.6, 3.4], [16, 5], [14.6, 3.6], [0, 3.2]], builder.count(28, 0.8, 0.6), WALL_LOOK, { rough: 0.04 });
  // The long pointed wings: thin at their tips, ragged underneath.
  for (const [side, long, deep, lift, turn] of [[1, 190, 34, -14, -0.06], [1, 104, 24, -40, -0.34], [-1, 62, 24, -30, 0.3]]) {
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
  for (const [across, up, out, tall, tone] of [[-40, 1, 40, 17, "dull"], [-26, 1, 48, 12, "dull"], [70, 1, 16, 14, "green"], [98, -8, 6, 12, "green"], [-74, 3, 14, 13, "dull"], [14, 1, 50, 9, "green"], [-10, 1, 40, 10, "green"], [48, 1, 34, 12, "green"], [-56, -4, -20, 16, "green"], [4, 2, -44, 16, "dull"], [34, 2, -38, 15, "green"]]) {
    const at = frame.at(across, up, out);
    if (tone === "dull") {
      addBlossom(builder, "tower", at, { tall, tone: "orange", wide: tall * 0.46, cards: 28, tint: [0.62, 0.66, 0.66] });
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
  for (const [pointX, pointZ, tall, reach, leanX, leanZ, pads] of [[1, 27.6, 7, 5, 0.6, -3, 11], [14, 27, 8.6, 5.4, -1, -3, 12], [23.6, 24, 7.4, 5, -2.4, -2, 10], [-9.6, 25.4, 8, 5.2, 0, -3, 11], [-20, 20.4, 7, 5, 1, -2.4, 10], [-28, 12, 7.6, 5, 2, -1.6, 9], [-42, -2, 8, 5.4, 2.4, -2, 10], [-52, -9, 9, 6, 3, -1, 10], [-58, -18, 8, 5.4, 1, -2, 9], [40, -31.6, 6.4, 5, -3, 0.4, 10], [38.6, -25.6, 7, 5.4, -3, 1, 10], [43.4, -34.4, 7.4, 5.4, -1, 2, 10], [35.6, -20, 5.4, 4.4, -2, 1, 9], [-42, 14, 8, 5.4, 0, 0, 8], [-12, 33, 9, 6, 1, 0, 8]]) {
    // Every third stays away on slow devices.
    tree += 1;
    if (tree % builder.share(99, 99, 3) === 0) {
      continue;
    }
    addPine(builder, sideOf(pointX), onTop(pointX, pointZ, -0.3), { tall, reach, lean: [leanX, leanZ], pads, cards: 15, thick: 0.058 });
  }
  addStump(builder, "wood", onTop(20, 29.6), 6.6, 1.5, [-1.4, 0.4]);
  addStump(builder, "wood", onTop(-15, 27), 5, 1.2, [0.8, -0.6]);
  addStump(builder, "wood", onTop(34, 15.6), 5.4, 1.3, [0.4, 1]);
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
  addTrunk(builder, "wood", [[-9, 27, 25, 3], [-9.4, 34, 24.6, 2.5], [-10.6, 41, 23.4, 1.5], [-12, 46, 21.8, 0.6], [-13, 49, 21, 0.1]], 0.4);
  addPine(builder, "wood", [-10.6, 40.5, 23.2], { tall: 11, reach: 9, lean: [-2, -4], pads: 18, cards: 17, thick: 0.08 });
  addPine(builder, "wood", [-9.6, 36, 24.4], { tall: 9, reach: 7, lean: [5, 1], pads: 11, cards: 16, thick: 0.08 });
  // Thinner roots over the rock on both sides.
  for (const [x, z, height] of [[25.4, 13.6, 5], [-25, 9, 16]]) {
    let sideways = -1;
    if (x < 0) {
      sideways = 1;
    }
    addTrunk(builder, "wood", [[x + sideways * -2.6, height + 1, z + 1, 0.5], [x + sideways * 0.8, height * 0.62, z - 0.6, 0.42], [x + sideways * 1.4, height * 0.3, z - 1.4, 0.36], [x + sideways * 3, 0.4, z - 2.4, 0.2]], 0.7);
  }
  // Ivy over the edge.
  for (const [fromX, fromZ, toX, toZ, height, long] of [[-24, 8, -33, -1, 22, 8], [-34, -2, -42, -9.6, 14.6, 5], [33, -20, 37, -29.6, 12.6, 5], [-43, -10, -50, -17, 13.4, 5]]) {
    const span = Math.hypot(toX - fromX, toZ - fromZ);
    let way = [(toZ - fromZ) / span, 0, -(toX - fromX) / span];
    // Out of the rock is toward the pond.
    if (way[0] * (0 - fromX) + way[2] * (-10 - fromZ) < 0) {
      way = way.map((part) => { return -part; });
    }
    addCurtain(builder, sideOf(fromX), [fromX, height, fromZ], [toX, height, toZ], long, way, { share: 0.75, wide: 2.2 });
    addCurtain(builder, sideOf(fromX), [fromX + way[0] * 0.8, height - 2, fromZ + way[2] * 0.8], [toX + way[0] * 0.8, height - 2, toZ + way[2] * 0.8], long * 0.8, way, { share: 0.55, wide: 2, cell: LEAVES.roots });
  }
  addNose(builder);
  // Big fern-like leaves at the foot, by the player's back.
  for (const [pointX, pointZ, size] of [[-8, 11.4, 1.3], [-3.6, 13.6, 1], [-12.4, 6.8, 1.4], [-16.6, 4.4, 1.2], [12, 3.4, 1], [24.4, 5, 1.4], [23.6, -5.4, 1.2]]) {
    const height = heightAt(pointX, pointZ);
    addBush(builder, "pond", [pointX, Math.max(height, -0.3), pointZ], size, LEAVES.broad, { cards: 11 });
    addBush(builder, "pond", [pointX + 1.4, Math.max(height, -0.3), pointZ + 0.3], size * 0.8, LEAVES.blue, { cards: 9 });
  }
}

// The front edge of the nose of rock over the end of the pond, from its tip to
// where it grows out of the cliff: [x, z, height of its underside, how far that
// lies back, how deep its top is].
const NOSE = [
  [24.8, 13.2, 14.6, 2.2, 3], [21.6, 13.9, 12.4, 3.4, 5.4], [16.6, 15.5, 8.4, 5, 7.6], [10.4, 17.2, 7, 4.6, 8.4], [2.4, 18, 6, 3.6, 8], [-5, 17.8, 5, 2, 7],
];
const NOSE_TOP = 21.8;
// Round its cut, from the back of its top over the edge and down the front:
// [share of the depth, share of the way the underside lies back, more metres out,
// share of its height].
const NOSE_CUT = [
  [-1, 0, 0, 0], [-0.5, 0, 0, -0.03], [-0.1, 0, 0, -0.02], [0, 0, 0.1, 0.02], [0, 0, 0.9, 0.1], [0, 0, 0.5, 0.2], [0, 0, 0.8, 0.27], [0, -0.1, 0.2, 0.38], [0, -0.26, 0.3, 0.5], [0, -0.5, 0, 0.64], [0, -0.76, 0, 0.8], [0, -1, 0, 1], [-0.5, -1, 0, 0.9], [-1.1, -0.4, 0, 0.5], [-1, 0, 0, 0],
];

// A row of NOSE at a share of the way along it.
function noseAt(share) {
  const place = share * (NOSE.length - 1);
  const index = Math.min(NOSE.length - 2, Math.floor(place));
  return NOSE[index].map((part, number) => { return part + (NOSE[index + 1][number] - part) * (place - index); });
}

// The nose of rock that hangs over the end of the pond before the open sky: brown
// layers over a dark hollow, a fan of shelf mushrooms at its tip, and a torn
// red-brown stump on top.
function addNose(builder) {
  const heap = builder.solid("wood");
  const cuts = NOSE_CUT.length - 1;
  addGrid(heap, cuts, builder.count(34, 0.75, 0.5), (along, across) => {
    const share = Math.pow(across, 1.35);
    const row = noseAt(share);
    const next = noseAt(Math.min(1, share + 0.02));
    const before = noseAt(Math.max(0, share - 0.02));
    const long = Math.max(0.001, Math.hypot(next[0] - before[0], next[1] - before[1]));
    const outX = -(next[1] - before[1]) / long;
    const outZ = (next[0] - before[0]) / long;
    const [deep, back, more, down] = NOSE_CUT[Math.round(along * cuts)];
    const tall = NOSE_TOP - row[2];
    let out = deep * row[4] + back * row[3] + more;
    let height = NOSE_TOP - down * tall;
    // Its tip is round.
    const round = 0.3 + 0.7 * Math.sqrt(Math.max(0, 1 - Math.pow(1 - Math.min(1, share / 0.13), 2)));
    out = -1.4 + (out + 1.4) * round;
    height = NOSE_TOP - 0.42 * tall + (height - NOSE_TOP + 0.42 * tall) * round;
    const lump = lumpAt(row[0] * 0.5, height * 0.9, row[1] * 0.5 + out * 0.3, 93, 3) - 0.5;
    const rib = lumpAt(row[0] * 1.3, height * 0.12, row[1] * 1.3, 97, 2) - 0.5;
    out += (lump * 2.6 + rib * 1.5) * smoothStep(0, 0.1, down);
    return [row[0] + outX * out, height + lump * 1.1, row[1] + outZ * out];
  }, (along, across) => {
    const down = NOSE_CUT[Math.round(along * cuts)][3];
    const dark = smoothStep(0.3, 0.8, down);
    let moss = 0.5 - 0.2 * dark;
    if (down < 0.05) {
      moss = 1;
    }
    return { colour: [140 - 54 * dark, 106 - 10 * dark, 80 + 22 * dark], kind: KIND.rock, moss, shade: (0.86 + 0.3 * lumpAt(across * 30, down * 9, 4, 99, 2)) * (1 - 0.2 * dark) };
  });
  // The mushrooms, one over the other like fingers, away from the cliff.
  const tip = [NOSE[0][0] - 0.6, NOSE[0][1] + 0.3];
  const away = [0.877, -0.48];
  for (let shelf = 0; shelf < 7; shelf += 1) {
    const share = shelf / 6;
    const lift = 0.95 - 1.75 * share;
    const long = 3.5 + 1.1 * Math.sin(share * Math.PI) - 0.5 * (shelf % 2);
    const wide = 1.05 + 0.2 * ((shelf * 0.62) % 1);
    const height = NOSE_TOP - 0.4 - 5.8 * share;
    addGrid(heap, 8, 6, (round, along) => {
      const angle = round * Math.PI * 2;
      // A petal: narrow at its root, broad and round at its end, a little cupped.
      const half = wide * Math.pow(Math.max(0, Math.sin(Math.PI * (0.1 + 0.9 * Math.pow(along, 1.5)))), 0.7);
      const flat = Math.cos(angle) * half;
      const thick = Math.sin(angle) * half * 0.3 + 0.5 * along * along - 0.3 * along;
      const reach = along * long;
      // `thick` stands across the petal's way, `flat` along the cliff and a bit up.
      const onward = Math.cos(lift) * reach - Math.sin(lift) * (thick + flat * 0.45);
      const up = Math.sin(lift) * reach + Math.cos(lift) * (thick + flat * 0.45);
      return [tip[0] + away[0] * onward + away[1] * flat * 0.86, height + up, tip[1] + away[1] * onward - away[0] * flat * 0.86];
    }, (round, along) => {
      return { colour: [62 + 66 * along * along, 56 + 58 * along * along, 54 + 40 * along * along], kind: KIND.bark, moss: 0.12 };
    });
  }
  addStump(builder, "wood", [11.6, NOSE_TOP - 0.3, 19.6], 12.5, 2.5, [-4.4, 2], [132, 66, 50]);
  addPine(builder, "wood", [20.4, NOSE_TOP, 16.6], { tall: 6.4, reach: 6.4, lean: [2.4, -1.6], pads: 13, cards: 15 });
  addPine(builder, "wood", [3.4, NOSE_TOP, 21.4], { tall: 14.5, reach: 6.6, lean: [-3.4, -1.4], pads: 13, cards: 15, thick: 0.05 });
  const vines = [0.04, 0.2, 0.36, 0.52, 0.7, 0.86];
  for (let vine = 1; vine < vines.length; vine += 1) {
    const from = noseAt(vines[vine - 1]);
    const to = noseAt(vines[vine]);
    addCurtain(builder, "wood", [from[0], NOSE_TOP - 0.1, from[1] - 1.1], [to[0], NOSE_TOP - 0.1, to[1] - 1.1], 2.4 + 1.6 * (vine % 2), [0.2, 0, -1], { share: 0.7, wide: 1.6, cell: [LEAVES.roots, LEAVES.ivy][vine % 2] });
    addBush(builder, "wood", [to[0], NOSE_TOP + 0.1, to[1] + 1.4], 1.2 + 0.5 * (vine % 3), [LEAVES.clump, LEAVES.broad][vine % 2], { cards: 9 });
  }
}

/* ------------------------------------------------------------------ */
/* Toward the storm                                                     */
/* ------------------------------------------------------------------ */

// Where the great cube of glass hangs, and half its size.
const GLASS = { x: 252, y: 128, z: 0, turn: -0.3, reach: 26 };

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
  const cube = makeFrame(262, 52, 22, -0.3);
  addBlock(heap, cube, [-30, -20, -30], [30, 52, 30], { colour: [92, 98, 98], kind: KIND.concrete, moss: 0.6 }, { rough: 0.8, chip: 2.4, cell: 12 });
  // The pale flat plateau it stands on, with a cream edge to its top.
  const flat = makeFrame(296, 0, 0, -0.12);
  addGrid(heap, countFor(quality, 60, 40, 26), 7, (across, along) => {
    const angle = across * Math.PI * 2;
    const [share, height] = [[1.12, -42.4], [1.02, -34], [1.03, -10], [0.98, 34], [1, 41], [0.985, 44], [0.6, 45], [0, 45.6]][Math.round(along * 7)];
    const wave = 0.8 + 0.34 * fractalNoise(Math.cos(angle) * 2.4 + 9, Math.sin(angle) * 2.4 + 9, 47, 3) + 0.05 * Math.sin(angle * 23) * smoothStep(12, 0, height);
    return flat.at(Math.sin(angle) * 96 * share * wave, height, Math.cos(angle) * 150 * share * wave);
  }, (across, along) => {
    if (along > 0.6) {
      return { colour: [206, 200, 178], kind: KIND.concrete, moss: 0.2 };
    }
    return { colour: [138, 142, 160], kind: KIND.rock, moss: 0.14 };
  });
  // Mossy square blocks that hang in the air over the fall's side.
  for (const [pointX, pointY, pointZ, size, turn] of [[128, 58, -214, 17, 0.3], [98, 74, -204, 5, 0.9], [156, 80, -222, 6, 0.1], [106, 40, -230, 6.4, 1.2], [160, 48, -206, 4.6, 0.6], [134, 90, -200, 4, 0.4], [84, 56, -222, 3.6, 0.8]]) {
    const block = makeFrame(pointX, pointY, pointZ, turn);
    addBlock(builder.solid("storm-north"), block, [-size, -size * 0.8, -size * 0.9], [size, size * 0.8, size * 0.9], { colour: [120, 130, 124], kind: KIND.concrete, moss: 0.86 }, { rough: 0.7, chip: size * 0.12, cell: 6 });
    addBlock(builder.solid("storm-north"), block, [-size * 0.6, -size * 1.4, -size * 0.5], [size * 0.5, -size * 0.7, size * 0.6], { colour: [104, 110, 106], kind: KIND.rock, moss: 0.7 }, { rough: 0.9, chip: size * 0.14, cell: 6 });
  }
  // A cube of glass that hangs over it: from here only its pale edges show.
  const glass = makeFrame(GLASS.x, GLASS.y, GLASS.z, GLASS.turn);
  const { reach } = GLASS;
  const edge = { colour: [196, 212, 222], kind: KIND.plaster, moss: 0 };
  for (const one of [-reach, reach]) {
    for (const other of [-reach, reach]) {
      addBlock(heap, glass, [one - 0.3, -reach, other - 0.3], [one + 0.3, reach, other + 0.3], edge, { cell: 60 });
      addBlock(heap, glass, [one - 0.3, other - 0.3, -reach], [one + 0.3, other + 0.3, reach], edge, { cell: 60 });
      addBlock(heap, glass, [-reach, one - 0.3, other - 0.3], [reach, one + 0.3, other + 0.3], edge, { cell: 60 });
    }
  }
  // The dune: rosy sand blown up against it, that runs out to the south.
  const dune = makeFrame(256, 82, 66, -0.34);
  addGrid(heap, countFor(quality, 26, 18, 12), countFor(quality, 14, 10, 7), (across, along) => {
    const side = (across - 0.5) * 2;
    const deep = (along - 0.5) * 2;
    let climb = Math.pow(Math.max(0, (deep + 1) / 1.6), 1.5);
    if (deep > 0.6) {
      climb = Math.max(0, 1 - Math.pow((deep - 0.6) / 0.4, 1.4));
    }
    const high = 66 * Math.pow(Math.max(0, 1 - side * side), 0.9) * climb;
    const ridge = 7 * fractalNoise(across * 6 + 3, along * 5 + 3, 19, 2);
    // Its foot runs out in an uneven oval, not along a ruled line.
    const foot = Math.sqrt(1 - side * side * 0.96) * (0.86 + 0.4 * fractalNoise(across * 5 + 11, along + 4, 23, 2));
    return dune.at(side * 50, -42.1 + high + ridge * (1 - Math.abs(side)) * (1 - deep * deep), -deep * 54 * foot);
  }, { colour: [236, 146, 128], kind: KIND.cloth, moss: 0 });
  // Thin slabs that hang in the air, one over the other.
  for (let slab = 0; slab < 26; slab += 1) {
    const angle = 0.62 + ((slab * 0.37) % 0.55);
    const away = 250 + ((slab * 47) % 150);
    const frame = makeFrame(Math.cos(angle) * away, -20 + ((slab * 17) % 52), Math.sin(angle) * away, slab * 1.1);
    const wide = 9 + ((slab * 7) % 24);
    addBlock(heap, frame, [-wide, 0, -wide * 0.4], [wide, 1.6 + (slab % 3), wide * 0.4], { colour: [138, 146, 158], kind: KIND.concrete, moss: 0.1 }, { rough: 0.6, chip: 1, cell: 18 });
  }
  // The mountains, snow on their upper halves.
  for (const [angle, away, wide, tall] of [[-0.14, 480, 130, 190], [0.06, 500, 150, 214], [0.26, 480, 120, 180], [1.0, 430, 100, 150], [1.16, 460, 120, 186], [1.32, 440, 100, 146], [1.5, 470, 130, 168], [1.74, 450, 110, 126], [0.5, 480, 80, 90], [2.0, 480, 120, 110]]) {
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

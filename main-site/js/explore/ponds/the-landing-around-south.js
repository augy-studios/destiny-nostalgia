// Explore: the way round behind the pond of the Landing (see
// the-landing-around.js): out of the low cave onto a meadow with a broken arch,
// over mossy bridges to the round platform that hangs in the gorge, through the
// stone hollow and the sandy canyon into the cave with the pool, and back over
// the grass under a natural arch of rock.
//
// The rock itself is the-landing-around-land.js's; here is what stands in it.

import { LEAVES, TILES } from "./the-landing-around-paint.js";
import { LAGOON, POOLS, RUNS, TREE_DECK, heightAt, rimAt, HOME_RIM, valleyAt } from "./the-landing-around-plan.js";
import { addBunting } from "./the-landing-around-garden.js";
import { addLilies } from "./the-landing-around-house.js";
import { addBlossom, addBush, addCurtain, addPine, addSpriteCard, addStump, addTrunk, addTuft } from "./the-landing-around-plants.js";
import { KIND, addBlock, addBoulder, addGrid, addStem, addTurned, curve, makeFrame } from "./the-landing-around-shapes.js";
import { areaAt } from "./the-landing-around-land.js";

const PALE = { colour: [190, 188, 172], kind: KIND.concrete, moss: 0.3 };
const CONCRETE = { colour: [128, 134, 128], kind: KIND.concrete, moss: 0.5 };
const GREEN_IRON = { colour: [84, 120, 98], kind: KIND.metal, moss: 0.4 };
const MOSS_BEAM = { colour: [88, 98, 70], kind: KIND.rock, moss: 1 };
const DARK_ROCK = { colour: [88, 98, 100], kind: KIND.rock, moss: 0.6 };
const SAND_ROCK = { colour: [180, 152, 106], kind: KIND.rock, moss: 0.22 };
const PLAIN = { colour: [214, 214, 206], kind: 0, moss: 0.3 };
const WHITE = [214, 214, 208];

// A place on the ground.
function onLand(pointX, pointZ, more = 0) {
  return [pointX, heightAt(pointX, pointZ) + more, pointZ];
}

/* ------------------------------------------------------------------ */
/* The tunnel and the meadow                                            */
/* ------------------------------------------------------------------ */

// Roots, ferns and the pale flat slab in the tunnel.
function addTunnel(builder) {
  const heap = builder.solid("tunnel");
  const slab = makeFrame(12.6, heightAt(12.6, 53), 53, 0.4);
  builder.floor("tunnel", () => {
    addBlock(heap, slab, [-1.5, -0.4, -1.1], [1.6, 0.34, 1.2], { colour: [190, 206, 190], kind: KIND.concrete, moss: 0.06 }, { rough: 0.12, chip: 0.24, cell: 0.7 });
  });
  const rows = RUNS[0];
  for (let index = 2; index < 21; index += 2) {
    const row = rows[index];
    const side = ((index / 2) % 2) * 2 - 1;
    addCurtain(builder, "tunnel", [row[0] - 1.4, row[3] + row[4] - 0.1, row[1] - 0.8], [row[0] + 1.4, row[3] + row[4] - 0.1, row[1] + 0.8], 1.1, [0, 0, -1], { share: 0.8, wide: 1.1, cell: LEAVES.roots });
    addTuft(builder, "tunnel", [row[0] + side * (row[2] - 0.7), heightAt(row[0] + side * (row[2] - 0.7), row[1]), row[1]], 0.8, LEAVES.fern, 3);
    addBoulder(heap, [row[0] - side * (row[2] - 0.2), row[3] + 0.2, row[1] + 1], [0.9, 0.7, 1], builder.count(10, 0.8, 0.6), index * 13 + 60, { colour: [74, 82, 70], kind: KIND.rock, moss: 0.7 }, index);
  }
}

// The meadow: giant trunks, the broken concrete arch on its open side, clover and
// low blue bushes, and a shallow water.
function addMeadow(builder) {
  const heap = builder.solid("meadow");
  // The arch: a bow of worn concrete that leans, its underside dark.
  const arch = makeFrame(31.4, 0, 72, Math.PI / 2 + 0.12);
  const count = builder.count(22, 0.8, 0.6);
  builder.floor("meadow", () => {
    addGrid(heap, count, 6, (across, along) => {
      const angle = Math.PI * (0.03 + 0.9 * (1 - across));
      // Its cut from side to side, all the way round.
      const cut = [[0, -1.7], [0, 1.7], [1.5, 1.9], [1.7, 1.2], [1.7, -1.2], [1.5, -1.9], [0, -1.7]][Math.round(along * 6)];
      const reach = 10.4 + cut[0] + 0.3 * Math.sin(across * 17 + cut[1]);
      const lean = 0.16 * Math.sin(angle) * 9;
      return arch.at(Math.cos(angle) * reach, 1.2 + Math.sin(angle) * reach * 0.82, cut[1] + lean);
    }, (across, along) => {
      if (along < 0.2 || along > 0.97) {
        return { ...CONCRETE, colour: [74, 88, 96], moss: 0.3 };
      }
      return CONCRETE;
    });
  }, true);
  for (const side of [-1, 1]) {
    addBlock(heap, arch, [side * 11.2 - 1.8, -3, -2.6], [side * 11.2 + 1.8, 4.4, 2.6], CONCRETE, { rough: 0.12, chip: 0.4, cell: 1.6 });
  }
  addBlock(heap, arch.inner(-6.4, 1.8, 3.6, 0.5), [-2, -1.4, -0.7], [1.8, 1.2, 0.8], CONCRETE, { rough: 0.1, chip: 0.3, cell: 1.2 });
  addCurtain(builder, "meadow", arch.at(-7, 9.6, -1.4), arch.at(7, 9.6, -1.4), 3.4, arch.way(0, 0, -1), { share: 0.8, wide: 1.6 });
  addCurtain(builder, "meadow", arch.at(7, 9.8, 3.2), arch.at(-7, 9.8, 3.2), 3, arch.way(0, 0, 1), { share: 0.7, wide: 1.6 });
  // Giant trunks at its edges.
  for (const [pointX, pointZ, thick, leanX, leanZ] of [[5.6, 70, 1.8, -1, 1], [7.4, 80, 1.5, -1.4, -0.6], [24.4, 63.4, 1.6, 1.4, -1], [12.6, 86.6, 1.3, -0.6, 1]]) {
    const foot = onLand(pointX, pointZ);
    addTrunk(builder, "meadow", [[foot[0] - leanX * 0.6, foot[1] - 1, foot[2], thick * 1.6], [foot[0], foot[1] + 3, foot[2], thick], [foot[0] + leanX, foot[1] + 11, foot[2] + leanZ, thick * 0.86], [foot[0] + leanX * 2.6, foot[1] + 22, foot[2] + leanZ * 2.4, thick * 0.5]], 0.6);
    for (let root = 0; root < 3; root += 1) {
      const angle = root * 2.1 + pointX;
      addTrunk(builder, "meadow", [[foot[0], foot[1] + 2.4, foot[2], thick * 0.5], [foot[0] + Math.cos(angle) * thick * 1.7, foot[1] + 0.8, foot[2] + Math.sin(angle) * thick * 1.7, thick * 0.36], [foot[0] + Math.cos(angle) * thick * 3.2, foot[1] - 0.4, foot[2] + Math.sin(angle) * thick * 3.2, thick * 0.12]], 0.7);
    }
    addPine(builder, "meadow", [foot[0] + leanX * 2, foot[1] + 17, foot[2] + leanZ * 2], { tall: 8, reach: 6.4, lean: [leanX, leanZ], pads: 11, cards: 15 });
  }
  addBlossom(builder, "meadow", onLand(26.4, 83.4), { tall: 7, tone: "orange", cards: 60 });
  for (const [pointX, pointZ, size] of [[10, 66, 1.1], [21, 68, 0.9], [9.4, 75, 1.2], [17.6, 80, 1], [28.4, 66.6, 1], [22.4, 88, 0.8], [13, 73.6, 0.8]]) {
    addBush(builder, "meadow", onLand(pointX, pointZ), size, LEAVES.blue, { cards: 10, squash: 0.55 });
  }
}

/* ------------------------------------------------------------------ */
/* Over the gorge                                                       */
/* ------------------------------------------------------------------ */

// A broad mossy bridge between two places: tile panels between green cross beams,
// thick side beams, and rails here and there with red lanterns under them.
function addMossBridge(builder, from, to, wide) {
  const heap = builder.solid("deck");
  const tiles = builder.tile("deck");
  const long = Math.hypot(to[0] - from[0], to[2] - from[2]);
  const frame = makeFrame(from[0], from[1], from[2], Math.atan2(-(to[2] - from[2]), to[0] - from[0]));
  const rise = (to[1] - from[1]) / long;
  const panels = Math.round(long / 1.9);
  const star = TILES.mosaic;
  builder.floor("deck", () => {
    addGrid(heap, panels, 1, (across, along) => { return frame.at(across * long, across * long * rise, (0.5 - along) * wide); }, CONCRETE);
  }, true);
  addGrid(heap, panels, 1, (across, along) => { return frame.at(across * long, across * long * rise - 0.5, (along - 0.5) * wide); }, CONCRETE);
  for (let panel = 0; panel < panels; panel += 1) {
    const near = (panel / panels) * long;
    const far = ((panel + 1) / panels) * long;
    addGrid(tiles, 1, 1, (across, along) => {
      const place = near + 0.16 + (far - near - 0.32) * across;
      return frame.at(place, place * rise + 0.04, (0.5 - along) * (wide - 0.5));
    }, { ...PLAIN, moss: 0.34 }, [star[0], star[3], star[2], star[1]]);
    addBlock(heap, frame, [near - 0.13, near * rise - 0.5, -wide / 2], [near + 0.13, near * rise + 0.1, wide / 2], GREEN_IRON, { rough: 0.02, chip: 0.03, cell: 1.6 });
  }
  for (const side of [-1, 1]) {
    const beam = [];
    for (let step = 0; step <= 8; step += 1) {
      const place = (step / 8) * (long + 1.6) - 0.8;
      const at = frame.at(place, place * rise - 0.12, side * (wide / 2 + 0.16));
      beam.push([at[0], at[1], at[2], 0.42]);
    }
    addStem(heap, beam, builder.count(9, 0.8, 0.6), MOSS_BEAM, 0.5);
    for (const [start, end] of [[0.02, 0.36], [0.6, 0.97]]) {
      addSquareRail(builder, frame.at(start * long, start * long * rise + 0.24, side * (wide / 2 + 0.1)), frame.at(end * long, end * long * rise + 0.24, side * (wide / 2 + 0.1)));
    }
    addCurtain(builder, "deck", frame.at((0.5 - side * 0.5) * long, -0.3 + (0.5 - side * 0.5) * long * rise, side * (wide / 2 + 0.5)), frame.at((0.5 + side * 0.5) * long, -0.3 + (0.5 + side * 0.5) * long * rise, side * (wide / 2 + 0.5)), 2.8, frame.way(0, 0, side), { share: 0.8, wide: 1.5 });
  }
}

// A low rail: a heavy green beam over square pierced panels, and small round red
// lanterns that hang under its foot.
function addSquareRail(builder, from, to) {
  const heap = builder.solid("deck");
  const long = Math.hypot(to[0] - from[0], to[2] - from[2]);
  const frame = makeFrame(from[0], from[1], from[2], Math.atan2(-(to[2] - from[2]), to[0] - from[0]));
  const rise = (to[1] - from[1]) / long;
  const panels = Math.max(1, Math.round(long / 1.05));
  const cell = TILES.railing;
  for (let panel = 0; panel < panels; panel += 1) {
    const near = (panel / panels) * long;
    const far = ((panel + 1) / panels) * long;
    addGrid(builder.tile("deck"), 1, 1, (across, along) => {
      const place = near + (far - near) * across;
      return frame.at(place, place * rise + 0.02 + along * 0.8, 0);
    }, PLAIN, [cell[0], cell[3], cell[2], cell[1]]);
    addBlock(heap, frame, [near - 0.06, near * rise - 0.2, -0.07], [near + 0.06, near * rise + 0.84, 0.07], GREEN_IRON, { rough: 0.01, chip: 0.02, cell: 2, sides: [0, 1, 2, 3] });
    if (panel % 2 === 0) {
      const lamp = frame.at(near + 0.5, near * rise - 0.86, 0);
      addTurned(heap, makeFrame(lamp[0], lamp[1], lamp[2]), [[0, -0.17], [0.12, -0.13], [0.19, 0], [0.12, 0.13], [0.03, 0.17], [0.012, 0.6]], 8, { colour: [204, 58, 48], kind: KIND.cloth, moss: 0, glow: 0.5 });
    }
  }
  const first = frame.at(-0.1, 0.9, 0);
  const last = frame.at(long + 0.1, long * rise + 0.9, 0);
  addStem(heap, [[first[0], first[1], first[2], 0.13], [last[0], last[1], last[2], 0.13]], 6, { ...GREEN_IRON, moss: 0.7 }, 0.2);
}

// A tall thin tree: a straight bare trunk with dead twigs, and an airy orange
// crown high up.
function addTallTree(builder, sector, place, tall) {
  const heap = builder.solid(sector);
  const bark = { colour: [132, 116, 100], kind: KIND.bark, moss: 0.2 };
  const { random } = builder;
  addStem(heap, curve([[place[0], place[1] - 0.4, place[2], 0.84], [place[0], place[1] + 1, place[2], 0.6], [place[0] + 0.2, place[1] + tall * 0.5, place[2] - 0.1, 0.46], [place[0] - 0.1, place[1] + tall * 0.84, place[2] + 0.2, 0.26], [place[0], place[1] + tall, place[2], 0.06]], 3), builder.count(11, 0.8, 0.6), bark, 0.35);
  for (let twig = 0; twig < 16; twig += 1) {
    const share = 0.36 + (twig / 16) * 0.56;
    const angle = twig * 2.4;
    const long = (1.1 + 2.2 * random()) * (1.2 - 0.4 * share);
    const from = [place[0], place[1] + tall * share, place[2]];
    addStem(heap, [[from[0], from[1], from[2], 0.1], [from[0] + Math.cos(angle) * long * 0.6, from[1] + long * 0.3, from[2] + Math.sin(angle) * long * 0.6, 0.055], [from[0] + Math.cos(angle) * long, from[1] + long * 0.62, from[2] + Math.sin(angle) * long, 0.012]], 4, bark, 0.4);
  }
  const leaves = builder.leaf(sector);
  for (let card = 0; card < builder.count(110, 0.75, 0.5); card += 1) {
    const angle = random() * 6.3;
    const height = random();
    const out = (0.4 + 2.5 * Math.sqrt(random())) * (1.1 - 0.55 * height);
    addSpriteCard(leaves, [place[0] + Math.cos(angle) * out, place[1] + tall * (0.6 + 0.44 * height), place[2] + Math.sin(angle) * out], 1.4, 1.5, random() * 6.3, 0.2 + 0.3 * random(), LEAVES.orange, { colour: WHITE.map((part) => { return part * (0.8 + 0.3 * random()); }), kind: 0, sway: 0.34 }, [Math.cos(angle) * 0.7, 0.6, Math.sin(angle) * 0.7]);
  }
  builder.crown(place[0], place[1] + tall, place[2], 2.4);
}

// The round platform over the gorge with its rings, and the bridges to it.
function addTreeDeck(builder) {
  const heap = builder.solid("deck");
  const { x, z, y, radius } = TREE_DECK;
  const frame = makeFrame(x, y, z, 0);
  const steps = builder.count(48, 0.8, 0.6);
  builder.floor("deck", () => {
    addTurned(heap, frame, [[radius - 1.4, -2.2], [radius - 0.4, -1.3], [radius - 0.04, -1], [radius - 0.1, -0.7], [radius + 0.06, -0.56], [radius + 0.06, 0.16], [radius, 0.24], [radius - 0.5, 0.25], [radius - 0.56, 0.02]], steps, PALE, { rough: 0.015 });
    addTurned(heap, frame, [[radius - 0.54, 0.05], [radius - 2, 0.1], [radius - 3.2, 0.07]], steps, { colour: [74, 98, 40], kind: KIND.rock, moss: 1 }, { rough: 0.02 });
    addTurned(heap, frame, [[radius - 3.16, 0], [radius - 3.18, 0.16], [radius - 3.7, 0.17], [radius - 3.74, 0.02]], steps, PALE, { rough: 0.01 });
    addTurned(heap, frame, [[radius - 3.7, 0.04], [0, 0.05]], steps, CONCRETE);
    addTurned(heap, frame, [[1.5, 0], [1.5, 0.34], [1.42, 0.42], [1.06, 0.42], [1, 0.2], [0, 0.24]], steps, PALE, { rough: 0.02 });
  }, true);
  // Two thin kerbs more: one through the mosaic, one lost in the moss.
  addTurned(heap, frame, [[2.98, 0.04], [2.96, 0.14], [2.7, 0.15], [2.67, 0.04]], steps, PALE, { rough: 0.006 });
  addTurned(heap, frame, [[radius - 1.72, 0.02], [radius - 1.74, 0.17], [radius - 2.02, 0.17], [radius - 2.05, 0.02]], steps, { ...PALE, moss: 0.5 }, { rough: 0.01 });
  addTurned(heap, frame, [[0, -5.8], [1.7, -5.2], [3.6, -3.8], [radius - 1.4, -2.15]], steps, DARK_ROCK, { rough: 0.5 });
  const mosaic = TILES.mosaic;
  const parts = 12;
  for (let part = 0; part < parts; part += 1) {
    addGrid(builder.tile("deck"), 2, 1, (across, along) => {
      const angle = ((part + across) / parts) * Math.PI * 2;
      const reach = 1.56 + (1 - along) * (radius - 5.3);
      return frame.at(Math.sin(angle) * reach, 0.09, Math.cos(angle) * reach);
    }, { ...PLAIN, moss: 0.24 }, [mosaic[0], mosaic[3], mosaic[2], mosaic[1]]);
  }
  addTallTree(builder, "deck", frame.at(0, 0.2, 0), 14.6);
  // Rails along parts of the edge.
  for (const [from, to] of [[0.7, 1.4], [1.7, 2.5], [3.9, 4.6], [4.9, 5.6]]) {
    const count = 3;
    for (let part = 0; part < count; part += 1) {
      const turns = [from + ((to - from) * part) / count, from + ((to - from) * (part + 1)) / count];
      const ends = turns.map((turn) => { return frame.at(Math.sin(turn) * (radius - 0.28), 0.26, Math.cos(turn) * (radius - 0.28)); });
      addSquareRail(builder, ends[0], ends[1]);
    }
  }
  for (let clump = 0; clump < builder.count(26, 0.8, 0.5); clump += 1) {
    const angle = clump * 0.91;
    const reach = radius - 1.2 - ((clump * 0.37) % 1.5);
    addTuft(builder, "deck", frame.at(Math.sin(angle) * reach, 0.05, Math.cos(angle) * reach), 0.4 + 0.3 * ((clump * 0.61) % 1), [LEAVES.grass, LEAVES.grass, LEAVES.fern][clump % 3], 2);
  }
  for (let part = 0; part < 16; part += 1) {
    const angle = (part / 16) * Math.PI * 2;
    const next = angle + 0.4;
    addCurtain(builder, "deck", frame.at(Math.sin(angle) * radius, -0.4, Math.cos(angle) * radius), frame.at(Math.sin(next) * radius, -0.4, Math.cos(next) * radius), 3.4, frame.way(Math.sin(angle), 0, Math.cos(angle)), { share: 0.8, wide: 1.5 });
  }
  // The bridges: down to it from the meadow, up from it to the hollow.
  const near = [22, heightAt(22, 87.4) + 0.12, 87.6];
  const far = [22.4, heightAt(22.6, 128) + 0.1, 128];
  addMossBridge(builder, near, [22, y + 0.12, z - radius + 0.3], 3.8);
  addMossBridge(builder, [22, y + 0.12, z + radius - 0.3], far, 3.8);
  // The boughs that hold it, and the thick one beside the first bridge.
  for (const [fromX, fromY, fromZ, thick] of [[2, -6, 100, 1.5], [1, -12, 114, 1.1], [30, -9, 88, 1], [33, -8, 128, 1.2]]) {
    const midX = (fromX + x) / 2;
    const midZ = (fromZ + z) / 2;
    addTrunk(builder, "deck", [[fromX, fromY, fromZ, thick * 1.5], [fromX + (x - fromX) * 0.3, y - 9.6, fromZ + (z - fromZ) * 0.2, thick * 1.1], [midX, y - 7.6, midZ, thick], [x + (fromX - x) * 0.14, y - 4, z + (fromZ - z) * 0.2, thick * 0.7]], 0.75);
  }
  addTrunk(builder, "deck", [[13.6, 0.6, 85, 1.2], [15, 3.4, 89, 1.05], [15.6, 3.6, 94, 0.9], [13.8, 2.4, 99, 0.7], [9, 2, 104, 0.4], [4, 3, 108, 0.1]], 0.95);
  // Strings of flags across the gorge.
  addBunting(builder, "deck", [8, 13, 88], frame.at(0.3, 9.6, 0), 2.2);
  addBunting(builder, "deck", frame.at(-0.3, 9.6, 0), [32, 14, 131], 2.4);
  addBunting(builder, "deck", [2.6, 9, 106], [30.6, 9, 86.4], 3);
  // The rock that stands alone in the light beyond.
  const stack = makeFrame(66, 0, 116, 0.3);
  addGrid(builder.solid("gorge"), builder.count(34, 0.8, 0.6), builder.count(16, 0.8, 0.6), (across, along) => {
    const angle = across * Math.PI * 2;
    const height = LAGOON - 0.4 + along * 60;
    const wave = 0.8 + 0.4 * Math.abs(Math.sin(angle * 3 + 0.6 * Math.sin(height * 0.12))) + 0.16 * Math.sin(angle * 11 + height * 0.05);
    let reach = (14 - 5 * Math.sin(along * 2.6) + 3 * along) * wave;
    if (along > 0.98) {
      reach = 0;
    }
    return stack.at(Math.sin(angle) * reach, height, Math.cos(angle) * reach);
  }, { colour: [132, 146, 158], kind: KIND.rock, moss: 0.62 });
  addPine(builder, "gorge", [63, 17.4, 113], { tall: 9, reach: 7, lean: [-2, -2], pads: 10, cards: 14 });
  addPine(builder, "gorge", [69, 17.4, 119], { tall: 7, reach: 6, lean: [2, 1], pads: 8, cards: 14 });
}

/* ------------------------------------------------------------------ */
/* The hollow, the canyon and the cave with the pool                    */
/* ------------------------------------------------------------------ */

// Mossy stumps, swept pale rock, and the wall with round holes.
function addHollow(builder) {
  const heap = builder.solid("hollow");
  for (const [pointX, pointZ, tall, thick] of [[16, 128, 5, 1.7], [31, 134, 6.4, 2], [29.6, 144.6, 4, 1.5], [13.4, 137.6, 3.4, 1.3]]) {
    addStump(builder, "hollow", onLand(pointX, pointZ), tall, thick, [0.6, -0.4]);
  }
  for (const [pointX, pointZ, wide, tall, deep, turn] of [[19, 133, 2.6, 0.8, 1.6, 0.4], [27, 130.6, 2, 1, 1.4, 1.2], [18, 144, 3, 1.1, 1.6, -0.3], [12, 146, 1.8, 1.4, 1.4, 0.7]]) {
    builder.floor("hollow", () => {
      addBoulder(heap, onLand(pointX, pointZ, 0.1), [wide, tall, deep], builder.count(16, 0.8, 0.6), Math.round(pointX * 9), { colour: [178, 172, 152], kind: KIND.rock, moss: 0.24 }, turn, 0.2);
    });
  }
  // A pillar of rock where the hollow opens on the gorge.
  addBoulder(heap, [10.8, 6.6, 129], [3.1, 7.4, 3], builder.count(24, 0.75, 0.6), 911, { colour: [118, 122, 114], kind: KIND.rock, moss: 0.7 }, 0.4, 0.5);
  // The pale wall: a slab of concrete with six round holes, sunk into the rock.
  const wall = makeFrame(33.4, heightAt(32, 139) - 0.4, 139.6, -1.35);
  const holes = [[-3.4, 1.8, 0.8], [-0.6, 2.4, 1], [2.4, 1.7, 0.7], [-2.2, 4.7, 0.9], [1.1, 5, 1.1], [3.8, 4.4, 0.7]];
  addBlock(heap, wall, [-5.4, -1, -1], [5.4, 7.4, 0], { colour: [170, 172, 158], kind: KIND.concrete, moss: 0.4 }, { rough: 0.1, chip: 0.4, cell: 1.1 });
  for (const [across, up, radius] of holes) {
    const ring = [];
    for (let step = 0; step <= 14; step += 1) {
      const angle = (step / 14) * Math.PI * 2;
      const at = wall.at(across + Math.cos(angle) * radius, up + Math.sin(angle) * radius, 0.06);
      ring.push([at[0], at[1], at[2], 0.14]);
    }
    addStem(heap, ring, 5, { colour: [158, 160, 146], kind: KIND.concrete, moss: 0.3 }, 0.3);
    addGrid(heap, 12, 1, (share, along) => {
      const angle = share * Math.PI * 2;
      return wall.at(across + Math.cos(angle) * radius * along, up + Math.sin(angle) * radius * along, 0.09);
    }, { colour: [16, 22, 24], kind: KIND.concrete, moss: 0.1 });
  }
  addCurtain(builder, "hollow", wall.at(-5.4, 7.4, 0.2), wall.at(5.4, 7.4, 0.2), 2.4, wall.way(0, 0, 1), { share: 0.8, wide: 1.5 });
}

// Standing stones, thin slabs that lie across, dead trees and dry grass.
function addCanyon(builder) {
  const heap = builder.solid("canyon");
  builder.floor("canyon", () => {
    for (const [pointX, pointZ, wide, tall, deep, turn] of [[1, 142.6, 1.1, 5.4, 0.9, 0.3], [-7, 146, 1.3, 4.6, 1, 1.1], [-15.6, 141.4, 1.2, 5.6, 0.9, -0.4], [-12.6, 134, 1, 3.6, 0.8, 0.8], [-22.6, 131, 1.2, 5, 1, 0.2], [-20, 121, 1.1, 4, 0.9, 1.4]]) {
      addBoulder(heap, onLand(pointX, pointZ, tall * 0.4), [wide, tall * 0.62, deep], builder.count(15, 0.8, 0.6), Math.round(pointX * 7 + 400), SAND_ROCK, turn, 0.66);
    }
    for (const [pointX, pointZ, wide, turn] of [[-3, 141, 2.4, 0.4], [-18, 134.6, 2.8, 1], [-25.6, 124, 2, 0.2], [-9.4, 139.4, 1.8, -0.5]]) {
      for (let layer = 0; layer < 3; layer += 1) {
        addBlock(heap, makeFrame(pointX + layer * 0.3, heightAt(pointX, pointZ) - 0.2 + layer * 0.34, pointZ - layer * 0.2, turn + layer * 0.2), [-wide + layer * 0.4, -0.3, -wide * 0.6], [wide - layer * 0.3, 0.3, wide * 0.6], SAND_ROCK, { rough: 0.14, chip: 0.24, cell: 0.9 });
      }
    }
  });
  // Dead trees.
  const bark = { colour: [150, 132, 112], kind: KIND.bark, moss: 0.06 };
  for (const [pointX, pointZ, tall] of [[-10, 148.6, 6], [-24.6, 134.6, 7], [-28, 117.6, 5]]) {
    const foot = onLand(pointX, pointZ);
    addStem(heap, curve([[foot[0], foot[1] - 0.4, foot[2], 0.36], [foot[0] + 0.3, foot[1] + tall * 0.4, foot[2], 0.24], [foot[0] - 0.3, foot[1] + tall * 0.75, foot[2] + 0.4, 0.13], [foot[0] + 0.4, foot[1] + tall, foot[2] + 0.2, 0.03]], 3), 7, bark, 0.5);
    for (let twig = 0; twig < 6; twig += 1) {
      const angle = twig * 2.3 + pointX;
      const up = tall * (0.4 + twig * 0.08);
      addStem(heap, [[foot[0] + 0.1, foot[1] + up, foot[2], 0.11], [foot[0] + Math.cos(angle) * 1, foot[1] + up + 0.7, foot[2] + Math.sin(angle) * 1, 0.06], [foot[0] + Math.cos(angle) * 1.9, foot[1] + up + 1, foot[2] + Math.sin(angle) * 1.9, 0.01]], 4, bark, 0.5);
    }
  }
}

// The three columns in the pool cave, its lilies and the bubbly arch at the way
// out.
function addGrotto(builder) {
  const heap = builder.solid("grotto");
  const look = { colour: [146, 142, 122], kind: KIND.rock, moss: 0.3 };
  for (const [pointX, pointZ, thick] of [[-34.6, 79.4, 1.7], [-45.2, 94.4, 1.6], [-41.4, 75.4, 1.4]]) {
    const foot = onLand(pointX, pointZ);
    const { roof, floor } = valleyAt(pointX, pointZ);
    const top = floor + roof * 1.02;
    addTrunkOfStone(heap, builder, foot, top, thick, look);
  }
  addLilies(builder, "grotto", POOLS.cave, builder.count(18, 0.8, 0.6));
  // Bubbles of tan rock round the way out.
  const row = RUNS[1][RUNS[1].findIndex((one) => { return one[0] === -47; })];
  for (let ball = 0; ball < 11; ball += 1) {
    const angle = 0.1 + (ball / 10) * 2.94;
    const size = 0.9 + 0.7 * ((ball * 0.37) % 1);
    addBoulder(heap, [row[0] + Math.cos(angle) * (row[2] + 0.2), row[3] + Math.sin(angle) * (row[4] + 0.2), row[1] + 0.8 * Math.sin(ball * 3)], [size, size * 0.9, size], builder.count(12, 0.8, 0.6), ball * 17 + 700, SAND_ROCK, ball, 0.1);
  }
  for (const [pointX, pointZ, size] of [[-31, 92, 1], [-50.4, 74, 1.1], [-34, 80, 0.9], [-44.4, 95, 1]]) {
    addTuft(builder, "grotto", onLand(pointX, pointZ), size, LEAVES.fern, 4);
  }
}

// A column of rock from the ground to the roof, thin in its middle.
function addTrunkOfStone(heap, builder, foot, top, thick, look) {
  const tall = top - foot[1] + 1.4;
  addStem(heap, curve([[foot[0], foot[1] - 0.8, foot[2], thick * 1.7], [foot[0] + 0.2, foot[1] + tall * 0.24, foot[2], thick], [foot[0], foot[1] + tall * 0.6, foot[2] + 0.2, thick * 0.9], [foot[0] - 0.2, foot[1] + tall, foot[2], thick * 2]], 3), builder.count(14, 0.8, 0.6), look, 0.55);
}

// The natural arch of rock over the grass, trees on its sides, and flowers.
function addGrass(builder) {
  const heap = builder.solid("grass");
  const from = [-46.6, 42];
  const to = [-73, 30];
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const frame = makeFrame(from[0], 0, from[1], Math.atan2(-(to[1] - from[1]), to[0] - from[0]));
  const bow = [];
  for (let step = 0; step <= 12; step += 1) {
    const share = step / 12;
    const at = frame.at(share * long, 0, 1.6 * Math.sin(share * 5));
    const height = 3 + 13 * Math.pow(Math.max(0, Math.sin(share * Math.PI)), 0.55);
    bow.push([at[0], height, at[2], 2.1 + 1.6 * Math.abs(share - 0.5)]);
  }
  addStem(heap, bow, builder.count(18, 0.8, 0.6), { colour: [134, 130, 114], kind: KIND.rock, moss: 0.7 }, 0.75);
  for (let step = 2; step < 11; step += 2) {
    addCurtain(builder, "grass", [bow[step][0] - 1.4, bow[step][1] + 0.6, bow[step][2] - 1.8], [bow[step][0] + 1.4, bow[step][1] + 0.6, bow[step][2] - 1.8], 3.6, [0, 0, -1], { share: 0.9, wide: 1.4 });
    addBush(builder, "grass", [bow[step][0], bow[step][1] + bow[step][3] * 0.8, bow[step][2]], 1.5, LEAVES.clump, { cards: 11 });
  }
  addPine(builder, "grass", [bow[4][0], bow[4][1] + 1.6, bow[4][2]], { tall: 6, reach: 4.6, lean: [1, -2], pads: 9, cards: 15 });
  for (const [pointX, pointZ, tall, tone] of [[-66.6, 16.4, 7, "orange"], [-53.6, 24.4, 6, "orange"], [-73, 2, 7, "orange"]]) {
    addBlossom(builder, "grass", onLand(pointX, pointZ), { tall, tone, cards: 60 });
  }
  for (const [pointX, pointZ, size] of [[-60, 28, 1.1], [-55.6, 40, 0.9], [-68, 6, 1.2], [-63, 9, 0.9], [-70.6, 24, 1.2], [-57, 15, 1]]) {
    addBush(builder, "grass", onLand(pointX, pointZ), size, [LEAVES.blue, LEAVES.lilac][Math.round(size * 10) % 2], { cards: 10 });
  }
  for (const [pointX, pointZ, wide, tall] of [[-65.4, 27, 1.8, 1.5], [-59, 6, 1.5, 1.1], [-71.4, 12, 1.7, 1.6]]) {
    addBoulder(heap, onLand(pointX, pointZ, 0.2), [wide, tall, wide * 0.8], builder.count(14, 0.8, 0.6), Math.round(pointX * 5 + 900), { colour: [124, 126, 114], kind: KIND.rock, moss: 0.7 }, pointX);
  }
}

/* ------------------------------------------------------------------ */
/* What grows there                                                     */
/* ------------------------------------------------------------------ */

// Grass, clover and ferns along the valleys, and pines on the rock over them.
// `restAt` gives the top of what is built.
export function strewValleys(builder, restAt) {
  const { random } = builder;
  const kinds = {
    tunnel: null,
    meadow: { grass: LEAVES.grass, tint: [1, 1, 1], share: 1.5, flowers: 0.3 },
    hollow: { grass: LEAVES.grass, tint: [0.84, 0.86, 0.74], share: 0.4, flowers: 0 },
    canyon: { grass: LEAVES.grass, tint: [1.18, 1.06, 0.62], share: 0.8, flowers: 0 },
    grotto: { grass: LEAVES.fern, tint: [0.8, 0.9, 0.8], share: 0.16, flowers: 0 },
    grass: { grass: LEAVES.grass, tint: [1, 1, 1], share: 1.3, flowers: 0.12 },
    pool: { grass: LEAVES.grass, tint: [0.9, 1, 0.94], share: 1, flowers: 0.04 },
  };
  RUNS.forEach((rows, run) => {
    for (let index = 1; index < rows.length; index += 1) {
      const row = rows[index];
      const before = rows[index - 1];
      const area = areaAt(run, index);
      const kind = kinds[area.name];
      if (kind === null) {
        continue;
      }
      const size = Math.hypot(row[0] - before[0], row[1] - before[1]) * row[2] * 2;
      const count = Math.round(size * kind.share * builder.share(0.62, 0.36, 0.13));
      for (let plant = 0; plant < count; plant += 1) {
        const way = random();
        const pointX = before[0] + (row[0] - before[0]) * way + (random() - 0.5) * 2 * row[2];
        const pointZ = before[1] + (row[1] - before[1]) * way + (random() - 0.5) * 2 * row[2];
        const height = heightAt(pointX, pointZ);
        if (valleyAt(pointX, pointZ).out > -0.6 || rimAt(HOME_RIM, pointX, pointZ) < 0.8 || restAt(pointX, pointZ) > height + 0.2 || isWet(pointX, height, pointZ)) {
          continue;
        }
        if (random() < kind.flowers) {
          addSpriteCard(builder.leaf(area.name), [pointX, height + 0.1, pointZ], 1.7, 1.7, random() * 6, 1, LEAVES.daisies, { colour: WHITE, kind: 0 }, [0, 1, 0]);
        } else {
          const cell = [kind.grass, kind.grass, kind.grass, kind.grass, LEAVES.fern][plant % 5];
          addTuftIn(builder, area.name, [pointX, height - 0.05, pointZ], 0.36 + 0.42 * random(), cell, kind.tint);
        }
      }
    }
  });
  // The wood on top.
  const wood = [[-4, 40], [-14, 48], [-8, 60], [-20, 64], [2, 52], [-24, 40], [-30, 26], [-34, 48], [-6, 78], [-18, 86], [-10, 100], [-4, 116], [4, 156], [-20, 152], [-36, 136], [-46, 120], [-58, 96], [-66, 74], [-72, 50], [-82, 24], [-90, 0], [30, 40], [32, 50], [38, 26], [24, 34], [40, 150], [28, 156]];
  wood.forEach(([pointX, pointZ], number) => {
    if (number % builder.share(9, 9, 2) === 1 && builder.share(1, 1, 0) === 0) {
      return;
    }
    let sector = "crest";
    if (pointX < -44) {
      sector = "crest-west";
    }
    const foot = [pointX, heightAt(pointX, pointZ, true) - 0.3, pointZ];
    if (foot[1] < 6) {
      return;
    }
    addPine(builder, sector, foot, { tall: 7 + 3 * random(), reach: 5 + 1.6 * random(), lean: [(random() - 0.5) * 4, (random() - 0.5) * 4], pads: 8, cards: 13 });
    addBush(builder, sector, [pointX + 3, heightAt(pointX + 3, pointZ + 1, true) - 0.2, pointZ + 1], 1.8, [LEAVES.clump, LEAVES.lilac, LEAVES.blue][number % 3], { cards: 10 });
  });
}

// Whether the ground at a place lies under one of the still waters.
function isWet(pointX, height, pointZ) {
  return Object.values(POOLS).some((pool) => {
    return height < pool.height && Math.abs(pointX - pool.x) < pool.wide * 1.3 && Math.abs(pointZ - pool.z) < pool.deep * 1.3;
  });
}

// A tuft whose colours are multiplied with `dye`.
function addTuftIn(builder, sector, place, tall, cell, dye) {
  const { random } = builder;
  const heap = builder.leaf(sector);
  const start = random() * 3;
  for (let card = 0; card < 2; card += 1) {
    const light = 0.84 + 0.32 * random();
    addSpriteCard(heap, [place[0], place[1] + tall * 0.44, place[2]], tall, tall, start + card * 1.57, 0.04, cell, { colour: WHITE.map((part, index) => { return Math.min(255, part * dye[index] * light); }), kind: 0, sway: 0.4 }, [0.1, 0.95, 0.1], 0);
  }
}

// Builds all that stands along the way.
export function addSouth(builder) {
  addTunnel(builder);
  addMeadow(builder);
  addTreeDeck(builder);
  addHollow(builder);
  addCanyon(builder);
  addGrotto(builder);
  addGrass(builder);
}

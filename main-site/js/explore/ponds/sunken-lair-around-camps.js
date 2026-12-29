// Explore: the places of the Fallen in the Sunken Lair (see sunken-lair-around.js):
// the bank with its cannon and its hut, the island with the hut on stilts, and the dock
// with the white dome. The far shores are in sunken-lair-around-camps-far.js.

import { BANK_PAD, DOCK, DOCK_PAD, HUT_DECK, ISLAND, LOW_DECK, PAD_RADIUS, ROUND_DECK, WALK_HUTS, bankAt, noise } from "./sunken-lair-around-plan.js";
import { KIND } from "./sunken-lair-around-look.js";
import { curve, like } from "./sunken-lair-around-shapes.js";
import { RED_LAMP } from "./sunken-lair-around-sphere.js";
import { BLACK, DECK, GREY, IRON, ORANGE_HOSE, POLE, PURPLE, TAN, WHITE, banner, cage, cannon, clutter, crane, deck, eggTank, fence, hut, lamp, mast, netOfMines, pad, planks, rail, sail, stairs, tank } from "./sunken-lair-around-things.js";
import { canopyWalk, hoseMachine, roundDeck, ventDome, walkInHut } from "./sunken-lair-around-huts.js";

const FULL_TURN = Math.PI * 2;

// The places round an oval with a broken edge, [x, z].
function ovalOf(x, z, wide, deep, count, rough, seed) {
  const list = [];
  for (let index = 0; index < count; index += 1) {
    const turn = (index / count) * FULL_TURN;
    const reach = 1 - rough * noise(index * 3.1, seed, 2);
    list.push([x + Math.sin(turn) * wide * reach, z + Math.cos(turn) * deep * reach]);
  }
  return list;
}

/* ------------------------------------------------------------------ */
/* The bank                                                             */
/* ------------------------------------------------------------------ */

// The bank one arrives on: the ring cannon on its pad, the orange hose to the round
// machine it is fed from, the hut under its sails by the wall.
export function buildBankCamp(works) {
  works.into("bank-camp");
  const padAt = [BANK_PAD.x, BANK_PAD.y, BANK_PAD.z];
  pad(works, padAt, BANK_PAD.radius, { railFrom: 1.7, railTo: 5.6 });
  // Seen from the water it stands on a drum of stone and steel.
  works.at([padAt[0], 0, padAt[2]], 0, () => {
    works.lathe([[BANK_PAD.radius - 1.6, -2.5], [BANK_PAD.radius - 1.9, 1.4], [BANK_PAD.radius - 0.5, 3.1]], 30, like(IRON, { a: 0.8, b: 0.5, tint: [0.8, 0.72, 0.7] }));
  });
  cannon(works, [padAt[0] - 2.6, padAt[1] + 0.04, padAt[2] + 1.6], 2.6, { tilt: 0.3, sides: 60, size: 1.2 });
  // The hut one walks through, its deep arches ribbed like a barrel, and the round machine.
  walkInHut(works, WALK_HUTS.bank, "bank-camp", { skin: like(GREY, { a: 0.42, tint: [0.92, 0.87, 0.82] }), face: 2.1, letters: 0.7, bulges: [[2.1, 0.3, 1.5], [0.4, 0.4, 1.4], [5.2, 0.5, 1.6]], seed: 0.9 });
  works.into("bank-camp");
  hoseMachine(works, [-22, bankAt(-22, 6.5) - 0.05, 6.5], 1.35);
  // The hose: thick, orange, ribbed, lying loose in the grass.
  const hose = [[-20.4, 1.3, 6.86], [-18.9, 0.5, 7.1], [-17.2, 0.24, 7.6], [-14.6, 0.24, 7.2], [-11.6, 0.24, 4.6], [-9.6, 0.24, 2.6], [-8.2, 0.24, -0.4], [-9.4, 0.5, -3.4]].map(([x, up, z]) => {
    return [x, bankAt(x, z) + up, z];
  });
  works.tube(curve(hose, [30, 54, 80][works.detail]), 0.26, 9, ORANGE_HOSE);
  // A small orange cabin west of the cannon.
  works.at([-28.6, bankAt(-28.6, -9.4) - 0.1, -9.4], 0.5, () => {
    works.block([2.6, 2.3, 3.2], like(TAN, { a: 0.6, tint: [1.5, 0.66, 0.24] }), { bevel: 0.24, topShare: 0.9 });
    works.at([0, 1.1, 1.5], 0, () => {
      works.block([1.7, 0.75, 0.16], like(BLACK, { tint: [0.4, 0.5, 0.56] }), { bevel: 0.05 });
    });
    works.at([0, 2.28, 0], 0, () => {
      works.block([1.6, 0.3, 2], IRON, { bevel: 0.08 });
    });
  });
  // Sails between the wall and three leaning masts.
  const masts = [[[-27, 1.5], [-26, 12.6, 0.5]], [[-31, -6.5], [-29.6, 13.2, -7]], [[-25, 9], [-24.4, 11.4, 9.4]]].map(([foot, top]) => {
    mast(works, [foot[0], bankAt(foot[0], foot[1]) - 0.4, foot[1]], top, { rope: [foot[0] + 5, bankAt(foot[0] + 5, foot[1]), foot[1] - 1.4], thick: 0.2 });
    return top;
  });
  sail(works, [[-44, 15.6, 8.6], masts[0], masts[1], [-44, 14.4, -6]], 0.5, PURPLE, 2);
  sail(works, [[-40, 13.6, 11], masts[2], masts[0], masts[0]], 1.4, PURPLE, 5);
  sail(works, [masts[1], [-22, 9.2, -5.5], [-24, 9.4, -8], masts[1]], 0.6, PURPLE, 7);
  // What lies about.
  clutter(works, [-24.8, bankAt(-24.8, -1.6) + 0.02, -1.2], 4, 6, 1.8);
  clutter(works, [-28.4, bankAt(-28.4, 11) + 0.02, 11], 9, 4, 1.7);
  planks(works, [-22.6, bankAt(-22.6, 0) + 0.04, 0], 0.7, 3);
  planks(works, [-40.6, bankAt(-40.6, -8) + 0.04, -8], 1.9, 8);
  works.at([-24.6, bankAt(-24.6, 2.8) + 0.02, 2.8], 0.5, () => {
    works.block([1.7, 1.1, 1.3], like(GREY, { a: 0.8, tint: [0.75, 0.5, 0.36] }), { bevel: 0.2 });
    lamp(works, [0.3, 0.75, 0.7], { kind: KIND.glow, a: 0.3, tint: [0.4, 0.9, 1.4] }, 0.25);
  });
}

/* ------------------------------------------------------------------ */
/* The island                                                           */
/* ------------------------------------------------------------------ */

// The hut on stilts, the wide round deck with its cannon out over the lake, the side deck
// between them, and the two ways under torn cloth that join all three.
export function buildIsland(works) {
  works.into("island-camp", 0.8);
  const hutY = HUT_DECK.y;
  const stilts = [];
  for (let index = 0; index < 9; index += 1) {
    const turn = (index / 9) * FULL_TURN + 0.2;
    stilts.push([HUT_DECK.x + Math.sin(turn) * 8.4, HUT_DECK.z + Math.cos(turn) * 8.4, -4]);
  }
  deck(works, ovalOf(HUT_DECK.x, HUT_DECK.z, HUT_DECK.radius, HUT_DECK.radius, 26, 0.06, 4), hutY, like(DECK, { a: 0.5, tint: [1.05, 0.95, 0.86] }), { thick: 0.55, pillars: stilts });
  works.at([HUT_DECK.x, hutY, HUT_DECK.z], 0, () => {
    // A grating that hangs lower round the edge.
    works.lathe([[HUT_DECK.radius - 0.2, -0.9], [HUT_DECK.radius + 1.1, -0.7], [HUT_DECK.radius + 1.1, -0.55], [HUT_DECK.radius - 0.2, -0.5]], 34, like(IRON, { a: 0.8, b: 1 }));
    works.into("near:island-camp", 0.8);
    rail(works, HUT_DECK.radius - 0.6, -1.5, 1.0);
    rail(works, HUT_DECK.radius - 0.6, 1.95, 4.4);
    works.into("island-camp", 0.8);
  });
  walkInHut(works, WALK_HUTS.island, "island-camp", { skin: like(TAN, { a: 0.36, tint: [1.02, 0.95, 0.86] }), face: -0.15, letters: 0.1, bulges: [[0.25, 0.26, 1.6], [-0.45, 0.3, 1.4], [1.9, 0.4, 1.7], [4.2, 0.5, 1.6]], seed: 0.3 });
  works.into("island-camp", 0.8);
  tank(works, [HUT_DECK.x - 8, hutY, HUT_DECK.z + 2.4], 1.1, 4.6, TAN);
  tank(works, [HUT_DECK.x + 6.6, hutY, HUT_DECK.z - 6.4], 1.2, 5, TAN, false);
  // The lookout post with its turning head.
  works.pole([HUT_DECK.x - 5.6, hutY, HUT_DECK.z + 7.2], [HUT_DECK.x - 5.6, hutY + 5.6, HUT_DECK.z + 7.2], 0.13, 0.1, 6, IRON);
  works.at([HUT_DECK.x - 5.6, hutY + 5.7, HUT_DECK.z + 7.2], 0.4, () => {
    works.block([2, 0.6, 1], BLACK, { bevel: 0.18 });
    works.pole([0, 0.6, 0], [0.2, 2, 0], 0.03, 0.02, 4, BLACK);
    lamp(works, [0.9, 0.3, 0.4], RED_LAMP, 0.2);
  });
  banner(works, [HUT_DECK.x + 1.4, hutY - 0.4, HUT_DECK.z + 10.3], 0, 2, 5);
  // The round deck: a wide worn disc on a stem, with the pad one step higher on it.
  const round = [ROUND_DECK.x, ROUND_DECK.y, ROUND_DECK.z];
  roundDeck(works, round, ROUND_DECK.radius, -8, like(DECK, { a: 0.55, b: 1, tint: [1.12, 0.94, 0.8] }));
  works.into("near:island-camp", 0.8);
  works.at(round, 0, () => {
    rail(works, ROUND_DECK.radius - 0.35, -2.5, 1.7);
  });
  works.into("island-camp", 0.8);
  pad(works, [round[0], round[1] + 0.42, round[2]], PAD_RADIUS, { railFrom: 0, railTo: 0, foot: 0.5, tint: [0.92, 0.84, 0.76] });
  cannon(works, [round[0] - 3.4, round[1] + 0.46, round[2] + 0.6], 1.9, { tilt: 0.7, sides: 34 });
  // The side deck.
  const low = [LOW_DECK.x, LOW_DECK.y, LOW_DECK.z];
  roundDeck(works, low, LOW_DECK.radius, -12, like(DECK, { a: 0.7, tint: [1.06, 0.92, 0.82] }));
  // Stairs and a covered way from the round deck to the side deck, and on to the hut.
  const first = joinDecks(ROUND_DECK, LOW_DECK);
  stairs(works, first(8.4, round[1] + 0.02), first(12.1, low[1]), 4);
  canopyWalk(works, first(12.1, low[1] + 0.03), first(17, low[1] + 0.03), 4, "island-camp", { seed: 1 });
  works.into("island-camp", 0.8);
  const second = joinDecks(LOW_DECK, HUT_DECK);
  stairs(works, second(5.2, low[1] + 0.02), second(9.4, hutY), 4);
  canopyWalk(works, second(9.4, hutY + 0.03), second(16.4, hutY + 0.03), 4, "island-camp", { seed: 4 });
  // What stands on the side deck: a pot tank, covered crates, rolls of net.
  works.into("near:island-camp", 0.8);
  works.at(low, 0, () => {
    rail(works, LOW_DECK.radius - 0.3, -0.35, 4.1);
  });
  works.at([low[0] + 3.4, low[1], low[2] - 2], 0.6, () => {
    works.lathe([[1.1, 0], [1.2, 0.3], [1.15, 1.4], [0.8, 1.9], [0.82, 2.2], [0.4, 2.5], [0.02, 2.55]], 18, like(BLACK, { a: 0.5, c: 1, tint: [0.9, 0.8, 0.76] }));
  });
  works.stone([low[0] + 2.4, low[1] + 0.6, low[2] + 2.4], [2.6, 1.9, 2], { kind: KIND.sail, a: 0.1, b: 0.6, tint: [0.5, 0.26, 0.56] }, 67, 3);
  netOfMines(works, [low[0] - 0.4, low[1] + 1.4, low[2] - 4.6], 0.9, 0.7);
  clutter(works, [low[0] + 1, low[1], low[2] - 3.4], 71, 5, 1.8);
  clutter(works, [HUT_DECK.x + 6.4, hutY, HUT_DECK.z + 5.4], 61, 5, 1.4);
  works.into("island-camp", 0.8);
  // Dark cloth over the back of the hut deck.
  mast(works, [HUT_DECK.x + 8.4, hutY, HUT_DECK.z - 3.8], [HUT_DECK.x + 8.8, hutY + 9.4, HUT_DECK.z - 4], {});
  sail(works, [[HUT_DECK.x + 8.8, hutY + 9.4, HUT_DECK.z - 4], [HUT_DECK.x + 1, hutY + 9.8, HUT_DECK.z - 8], [HUT_DECK.x + 5, hutY + 4.4, HUT_DECK.z - 12], [low[0] - 6, low[1] + 6.6, low[2] - 8.4]], 1.4, PURPLE, 33);
  banner(works, [low[0] + 2.4, low[1] - 0.6, low[2] + 6.4], 0.3, 1.9, 4.4);
  // Lamps along the island's foot.
  for (let index = 0; index < 7; index += 1) {
    const turn = -1.3 + index * 0.45;
    lamp(works, [ISLAND.x + Math.sin(turn) * ISLAND.wide * 0.98, 1.7, ISLAND.z + Math.cos(turn) * ISLAND.deep * 0.98], RED_LAMP, 0.24);
  }
}

// The straight line between the middles of two decks. Returns at(metres, height).
function joinDecks(from, to) {
  const long = Math.hypot(to.x - from.x, to.z - from.z);
  return (metres, height) => {
    return [from.x + ((to.x - from.x) * metres) / long, height, from.z + ((to.z - from.z) * metres) / long];
  };
}

/* ------------------------------------------------------------------ */
/* The dock                                                             */
/* ------------------------------------------------------------------ */

// The oval dock right under the cliff with the vines: the white dome at its back, the
// cannon on the side to the open lake, the cranes, the cages and the egg-shaped tank.
export function buildDock(works) {
  works.into("dock", 0.85);
  const { x, y, z, wide, deep } = DOCK;
  // Two tiers, the lower one wider and out over the water, like a flat boat.
  const lower = ovalOf(x, z, wide, deep, 32, 0.05, 6);
  deck(works, lower, y - 0.55, like(DECK, { a: 0.6, tint: [1.1, 0.94, 0.86] }), { thick: 0.3 });
  deck(works, ovalOf(x + 0.6, z + 0.8, wide - 2.6, deep - 2.4, 28, 0.06, 9), y, like(DECK, { a: 0.42, tint: [1.12, 0.96, 0.88] }), { thick: 0.5 });
  works.at([x, 0, z], 0, () => {
    works.lathe([[0.72, -1.6], [0.93, -0.5], [0.985, 0.1], [0.96, 0.3]].map(([reach, height]) => {
      return [reach * wide, height];
    }), 38, like(IRON, { a: 0.85, b: 0.4, tint: [0.7, 0.62, 0.6] }), { squash: [1, deep / wide] });
  });
  works.into("near:dock", 0.85);
  lower.forEach((place, index) => {
    const next = lower[(index + 1) % lower.length];
    const isPad = Math.hypot((place[0] + next[0]) / 2 - DOCK_PAD.x, (place[1] + next[1]) / 2 - DOCK_PAD.z) < PAD_RADIUS + 1;
    if (index % 7 !== 3 && !isPad) {
      fence(works, [place[0], y - 0.55, place[1]], [next[0], y - 0.55, next[1]], { lamps: index % 4 === 0 });
    }
  });
  works.into("dock", 0.85);
  // The cannon's pad, and the grating steps up to it from the west.
  const padAt = [DOCK_PAD.x, DOCK_PAD.y, DOCK_PAD.z];
  pad(works, padAt, PAD_RADIUS, { railFrom: 1.5, railTo: 4.9, foot: 1.4 });
  cannon(works, [padAt[0] + 2.99, padAt[1] + 0.05, padAt[2] + 2.18], -2.2, { tilt: 0.3, sides: 34 });
  for (let step = 0; step < 3; step += 1) {
    works.at([padAt[0] - 7.7 - step * 0.62, y - 0.02 + (2 - step) * 0.13, padAt[2] + 3.2], 0, () => {
      works.block([0.7, 0.1, 3.4], like(IRON, { a: 0.5, b: 1, tint: [1.5, 1.3, 1.1] }), { bevel: 0.03 });
    });
  }
  // Posts that go down into the lake.
  for (const [px, pz, high] of [[5, -66, 3.4], [11.6, -63, 5], [23.4, -61.6, 6.4], [33, -64.6, 4.2], [38, -72, 3], [4, -78, 2.6]]) {
    works.pole([px, -5, pz], [px, high, pz], 0.2, 0.17, 6, POLE);
  }
  // The white dome with its ringed vent, and the small ones against it.
  const pale = like(WHITE, { a: 0.2, tint: [1.2, 1.15, 1.08] });
  ventDome(works, [25.4, y + 0.1, -67], -0.35, 4.5, 6, "dock", { skin: pale, hasRamps: false, hasMast: false });
  works.into("dock", 0.85);
  hut(works, [30.6, y, -68.4], 0.4, 2.3, 2.6, { skin: pale, doors: [], band: false, vents: 2, sides: 24 });
  hut(works, [21, y, -64.6], 0.4, 1.7, 1.9, { skin: pale, doors: [], band: false, vents: 1, sides: 20 });
  works.pole([22.4, y, -70], [22.2, 11.6, -70], 0.05, 0.03, 4, BLACK);
  // The cranes with their pale jibs; mines hang from two of them.
  crane(works, [12.4, y, -71], -2.1, 7.8, 5.4, 0.22, 1);
  crane(works, [17.6, y, -72], -1.72, 9.6, 10.4, 0.5, 2);
  crane(works, [34.4, y, -69.4], -1.9, 8.6, 9, 0.36, 0);
  // The mesh of pale rope that hangs from the first one.
  sail(works, [[12.4, 8.9, -70.6], [17, 9.8, -70], [16.4, 5.4, -69.8], [14, 6.6, -70.2]], 0.6, { kind: KIND.mesh, a: 0.2, b: 0.5, c: 0, tint: [1.3, 1.1, 0.9] }, 41);
  eggTank(works, [15.4, y, -67.4], 1.5);
  const white = [1.7, 1.6, 1.45];
  cage(works, [19.4, y, -63.6], 0.06, 4.2, 2.3, 1.5, white);
  cage(works, [9.4, y, -65.4], 0.9, 4, 2.6, 1.6, white);
  cage(works, [32.6, y, -73.6], 1.2, 3.2, 2.4, 1.5, white);
  works.tube(curve([[8.6, y + 0.5, -76.4], [11.6, y + 0.24, -78.4], [14, y + 0.24, -77.2], [17.4, y + 0.6, -78.4]], 20), 0.24, 7, ORANGE_HOSE);
  hoseMachine(works, [7.4, y - 0.05, -75.6], 1.9, 1.1);
  // Tanks, pipes and boxes packed close together.
  tank(works, [10, y, -70], 1, 3.4, GREY, false);
  tank(works, [21.4, y, -72], 0.9, 3.4, TAN);
  works.pole([8, y + 0.75, -72.6], [11, y + 0.75, -73.6], 0.72, 0.72, 14, like(GREY, { a: 0.4, tint: [1, 0.92, 0.86] }));
  works.into("near:dock", 0.85);
  for (const [px, pz, yaw] of [[6.4, -70.6, 0.4], [14, -75, 1.2], [36, -73.4, 2], [13, -64.6, 0.2]]) {
    clutter(works, [px, y, pz], 84 + px, 5, 1.6);
    planks(works, [px + 1, y + 0.03, pz + 0.6], yaw, px);
  }
  clutter(works, [18, y, -68.4], 82, 7, 1.8);
  works.stone([12.4, y + 0.5, -67], [3, 1.7, 2], { kind: KIND.sail, a: 0.3, b: 0.6, tint: [0.62, 0.3, 0.95] }, 88, 3);
  works.into("dock", 0.85);
  for (const side of [-1, 1]) {
    works.tube(curve([[x - 15, y - 0.2, z + side * 6], [x - 7, y - 0.75, z + side * 10.6], [x + 6, y - 0.7, z + side * 10.8], [x + 15, y - 0.3, z + side * 6.2]], 14), 0.17, 6, IRON);
  }
  // The purple tent behind the dome, tied to the rock.
  const tip = [34.4, 14.6, -66];
  mast(works, [34.6, y, -66.6], tip, { thick: 0.18 });
  sail(works, [tip, [28.6, 9.6, -62.6], [34.6, 9.8, -61], tip], 0.8, PURPLE, 51);
  sail(works, [tip, [34.6, 9.8, -61], [40, 9.2, -65], tip], 0.8, PURPLE, 52);
  sail(works, [tip, [40, 9.2, -65], [34, 9.6, -72], tip], 0.8, PURPLE, 53);
}

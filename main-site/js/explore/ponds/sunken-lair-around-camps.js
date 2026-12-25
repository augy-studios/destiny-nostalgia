// Explore: the places of the Fallen in the Sunken Lair (see sunken-lair-around.js):
// the bank with its cannon and its hut, the two camps on the left, the island with the
// hut on stilts, the dock with the white dome, and the shelves with the pool.

import { BANK_HUT, BANK_PAD, DOCK, HUT_DECK, ISLAND, LOW_DECK, ROUND_DECK, SHELVES, bankAt, noise } from "./sunken-lair-around-plan.js";
import { KIND } from "./sunken-lair-around-look.js";
import { curve, hanging, like } from "./sunken-lair-around-shapes.js";
import { RED_LAMP } from "./sunken-lair-around-sphere.js";
import { BLACK, DARK_SAIL, DECK, GREY, IRON, ORANGE_HOSE, POLE, PURPLE, ROPE, TAN, WHITE, banner, cage, cannon, clutter, crane, deck, eggTank, faceOf, fence, hut, lamp, mast, netOfMines, pad, planks, rail, sail, stairs, tank } from "./sunken-lair-around-things.js";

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
  // The hut and the round machine.
  hut(works, [BANK_HUT.x, BANK_HUT.y, BANK_HUT.z], 1.1, 5.4, 7, { skin: GREY, doors: [0.1], face: 1.5, letters: 0.35, glow: 0.35, sides: 46 });
  hut(works, [BANK_HUT.x + 2.4, BANK_HUT.y, BANK_HUT.z + 5], 1.1, 2.3, 3, { skin: GREY, doors: [], vents: 2, sides: 28 });
  tank(works, [BANK_HUT.x - 0.8, BANK_HUT.y - 0.3, BANK_HUT.z - 5.6], 1.7, 7.6, like(BLACK, { tint: [0.7, 0.6, 0.6] }));
  const ball = [-22, bankAt(-22, 6.5), 6.5];
  works.at([ball[0], ball[1] + 1.3, ball[2]], 1.35, () => {
    faceOf(works, 1.45, TAN, { kind: KIND.glow, a: 0.09, tint: [1.4, 0.4, 0.12] });
    works.lathe([[1.2, -1.5], [1.35, -1.2], [1.1, -0.8]], 16, IRON);
    works.pole([0.5, 1.2, -0.3], [0.9, 2.7, -0.5], 0.035, 0.02, 4, BLACK);
    works.pole([-0.4, 1.2, -0.3], [-0.6, 2.3, -0.2], 0.035, 0.02, 4, BLACK);
  });
  // The hose: thick, orange, ribbed, lying loose in the grass.
  const hose = [[-20.6, 0.9, 6], [-19.4, 0.3, 6.2], [-17.6, 0.24, 7.4], [-14.6, 0.24, 7.2], [-11.6, 0.24, 4.6], [-9.6, 0.24, 2.6], [-8.2, 0.24, -0.4], [-9.4, 0.5, -3.4]].map(([x, up, z]) => {
    return [x, bankAt(x, z) + up, z];
  });
  works.tube(curve(hose, [30, 54, 80][works.detail]), 0.26, 9, ORANGE_HOSE);
  // Sails between the wall and three leaning masts.
  const masts = [[[-27, 1.5], [-26, 12.6, 0.5]], [[-31, -6.5], [-29.6, 13.2, -7]], [[-25, 9], [-24.4, 11.4, 9.4]]].map(([foot, top]) => {
    mast(works, [foot[0], bankAt(foot[0], foot[1]) - 0.4, foot[1]], top, { rope: [foot[0] + 5, bankAt(foot[0] + 5, foot[1]), foot[1] - 1.4], thick: 0.2 });
    return top;
  });
  sail(works, [[-43, 15, 7], masts[0], masts[1], [-44, 14.4, -6]], 2, PURPLE, 2);
  sail(works, [[-40, 13.6, 11], masts[2], masts[0], masts[0]], 1.4, PURPLE, 5);
  sail(works, [masts[1], [-22, 9.2, -5.5], [-24, 9.4, -8], masts[1]], 0.6, PURPLE, 7);
  // What lies about.
  clutter(works, [-29, bankAt(-29, -1.6) + 0.02, -1.6], 4, 6, 2.6);
  clutter(works, [-30.4, bankAt(-30.4, 7) + 0.02, 7.2], 9, 4, 1.7);
  planks(works, [-22.6, bankAt(-22.6, 0) + 0.04, 0], 0.7, 3);
  planks(works, [-40.6, bankAt(-40.6, -4) + 0.04, -4], 1.9, 8);
  works.at([-24.6, bankAt(-24.6, 2.8) + 0.02, 2.8], 0.5, () => {
    works.block([1.7, 1.1, 1.3], like(GREY, { a: 0.8, tint: [0.75, 0.5, 0.36] }), { bevel: 0.2 });
    lamp(works, [0.3, 0.75, 0.7], { kind: KIND.glow, a: 0.3, tint: [0.4, 0.9, 1.4] }, 0.25);
  });
}

/* ------------------------------------------------------------------ */
/* The camps on the left                                                */
/* ------------------------------------------------------------------ */

// The big camp on the front shelf: a plaza of plates, a lit hut, dark sails.
export function buildLeftCamps(works) {
  works.into("left-camp", 0.74);
  const top = SHELVES.camp.top + 0.42;
  const outline = [[-91, -106], [-84, -100.5], [-76, -99], [-69, -96.6], [-58, -96], [-51.5, -94.6], [-43, -95.4], [-34, -94.2], [-25.5, -95.6], [-19, -96.6], [-13.4, -100], [-10.8, -105.4], [-13, -111], [-20, -116], [-30, -119], [-46, -121], [-62, -123.4], [-80, -123], [-91, -118]];
  deck(works, outline, top, like(DECK, { a: 0.6 }), { thick: 0.4 });
  // Rails laid across the plaza, plates that lie on it, and the fence at its edge.
  for (const [from, to] of [[[-70, -99], [-22, -101]], [[-70, -100.6], [-22, -102.6]], [[-52, -97], [-50, -119]], [[-41, -97], [-40, -118]]]) {
    works.tube([[from[0], top + 0.05, from[1]], [to[0], top + 0.05, to[1]]], 0.11, 4, IRON);
  }
  for (let index = 0; index < 9; index += 1) {
    works.at([-76 + index * 6.6, top + 0.02, -102 - 11 * noise(index, 4, 2)], (noise(index, 6, 6) - 0.5) * 0.4, () => {
      works.block([4.2, 0.08, 2.9], like(DECK, { a: 0.2 + 0.7 * noise(index, 2, 2) }), { bevel: 0.03 });
    });
  }
  const edge = outline.slice(1, 13);
  for (let index = 0; index < edge.length - 1; index += 1) {
    if (index === 5) {
      continue;
    }
    fence(works, [edge[index][0], top, edge[index][1] - 0.4], [edge[index + 1][0], top, edge[index + 1][1] - 0.4]);
  }
  // The lit hut and what is built on to it.
  hut(works, [-31, top, -110], 0.15, 4.6, 5.4, { doors: [0], face: 0.75, letters: -0.72, glow: 1, sides: 34 });
  hut(works, [-25.6, top, -112], 0.6, 2.7, 3.2, { doors: [0.1], vents: 2, glow: 1, sides: 22 });
  hut(works, [-36.6, top, -112], -0.4, 2.5, 4.4, { doors: [], vents: 2, sides: 22 });
  tank(works, [-40, top, -112.4], 2.4, 7, TAN);
  tank(works, [-44.6, top, -114.6], 1.8, 9.4, GREY, false);
  // Three pillars of tanks against the wall, with the great striped sail between.
  for (const [x, z, high, wide] of [[-58, -118, 17, 2.8], [-64.6, -117, 13, 2.3]]) {
    tank(works, [x, top - 0.4, z], wide, high, like(TAN, { a: 0.7, tint: [0.46, 0.4, 0.42] }));
  }
  // The ring cannon on the right-hand tip.
  pad(works, [-17.4, top + 0.02, -104.6], 5.2, { railFrom: 0.7, railTo: 4.2, foot: 0.4 });
  cannon(works, [-18.6, top + 0.1, -106.4], 0.5, { tilt: 0.3, sides: 30 });
  // Masts and dark sails.
  const tall = [-33.4, 27, -108];
  mast(works, [-34, top, -104], tall, { thick: 0.24 });
  mast(works, [-22, top, -109.4], [-21.4, 15.2, -108.6], {});
  mast(works, [-46, top, -101], [-46.8, 20.4, -103], { thick: 0.22 });
  mast(works, [-62, top, -100], [-61, 15.4, -101], {});
  mast(works, [-39, top, -98.6], [-39.4, 12.6, -99], {});
  sail(works, [tall, [-33.6, 13.6, -101.4], [-20.8, 14.4, -106], tall], 1.4, DARK_SAIL, 3);
  sail(works, [[-46.8, 20.4, -103], [-46, 9.4, -98.6], [-36.8, 10, -100.4], [-43.4, 12.8, -106]], 1.2, like(DARK_SAIL, { a: 0.2, tint: [0.24, 0.13, 0.34] }), 5);
  sail(works, [[-33, 14.6, -103], [-20, 11.6, -100], [-21.4, 13.4, -110], [-34, 15.4, -113]], 1.4, like(DARK_SAIL, { a: 0.4, tint: [0.7, 0.24, 0.62] }), 8);
  sail(works, [[-61, 21, -108], [-68, 10.6, -98.6], [-50, 10.2, -99.6], [-61, 21, -108]], 1.4, DARK_SAIL, 13);
  // The long rope with red lamps from the mast down to the tip.
  const lights = hanging(tall, [-11.6, 7.2, -104], 1.2, 14);
  works.tube(lights, 0.05, 3, ROPE);
  lights.forEach((place, index) => {
    if (index > 1 && index % 2 === 0) {
      lamp(works, place, RED_LAMP, 0.26);
    }
  });
  netOfMines(works, [-29.4, 14.2, -100.6], 4.4, 1.2);
  netOfMines(works, [-44, 24, -104], 6.5, 1.1);
  clutter(works, [-27, top, -101.6], 21, 8, 4);
  clutter(works, [-46, top, -106], 22, 8, 4.4);
  clutter(works, [-61, top, -106], 23, 7, 4);
  cage(works, [-54, top, -110], 0.4, 3, 2.2, 1.6);
  // Banners down the face of the shelf.
  banner(works, [-34.4, top - 0.2, -93.7], 0, 2.7, 8.6);
  banner(works, [-13, top - 0.2, -99], 0.6, 2.2, 6.4);
  banner(works, [-56, top - 0.2, -95.2], 0, 2.5, 7.4);

  // The second camp, high on the ledge behind it.
  const high = SHELVES.ledge.top + 0.4;
  deck(works, [[-84, -158], [-76, -151.6], [-66, -149.6], [-55, -148.8], [-45, -149.6], [-37, -153], [-34, -160], [-38, -168], [-58, -172], [-82, -170]], high, like(DECK, { a: 0.5 }));
  hut(works, [-46, high, -160], 0.3, 5.2, 4.4, { doors: [0.1], face: 0.75, letters: -0.7, glow: 1, vents: 7 });
  tank(works, [-58, high - 0.4, -165], 4.3, 17, like(GREY, { tint: [0.5, 0.48, 0.5] }));
  tank(works, [-67, high - 0.4, -164], 2.6, 12, like(GREY, { tint: [0.5, 0.48, 0.5] }), false);
  tank(works, [-73, high - 0.4, -162], 2.2, 9, TAN);
  for (const x of [-52.4, -50, -47.6]) {
    tank(works, [x, high, -167.6], 1, 9.6, GREY, false);
  }
  cannon(works, [-40.4, high + 0.05, -154.6], 1.9, { tilt: 0.4, sides: 26 });
  // The striped engine that hangs from a crane.
  crane(works, [-51, high, -153], 0.95, 15, 9.5, 0.25, 0);
  works.at([-42.6, high + 12.4, -148], 1.2, () => {
    works.lathe([[0.7, -4], [1.5, -3.4], [1.9, -2], [1.9, 2.2], [2.3, 2.5], [2.3, 3.4], [1.7, 3.6], [1.5, 2.6], [0.02, 2.5]], 24, WHITE, { looks: (part) => {
      if (part === 1 || part === 3 || part === 5) {
        return like(GREY, { tint: [0.46, 0.34, 0.6] });
      }
      return null;
    } });
    for (let index = 0; index < 8; index += 1) {
      const turn = (index / 8) * FULL_TURN;
      works.at([Math.sin(turn) * 2.2, 2.5, Math.cos(turn) * 2.2], turn, () => {
        works.block([0.5, 1.2, 0.4], BLACK, { bevel: 0.08 });
      });
    }
  }, { pitch: 1.4 });
  for (const share of [-1.6, 1.6]) {
    works.tube([[-42.6 + share, high + 13.6, -148], [-43.4, high + 17.4, -147.6]], 0.05, 3, ROPE);
  }
  mast(works, [-62, high, -152.6], [-61.6, high + 11, -154], {});
  mast(works, [-40, high, -163], [-39.4, high + 8.4, -162], {});
  sail(works, [[-61.6, high + 11, -154], [-72, high + 5, -151], [-74, high + 6.4, -160], [-61.6, high + 11, -154]], 1.4, PURPLE, 21);
  sail(works, [[-55, high + 10, -162], [-61.6, high + 11, -154], [-52, high + 5.4, -150.4], [-46, high + 7, -157]], 1.6, PURPLE, 23);
  sail(works, [[-39.4, high + 8.4, -162], [-36.8, high + 4.6, -152.6], [-44, high + 6, -157], [-39.4, high + 8.4, -162]], 0.8, PURPLE, 27);
  for (const [from, to] of [[[-82, -157], [-68, -150]], [[-66, -149.9], [-46, -150]], [[-45, -150], [-36.6, -154]]]) {
    fence(works, [from[0], high, from[1]], [to[0], high, to[1]]);
  }
  clutter(works, [-56, high, -154.6], 41, 7, 3.6);
  clutter(works, [-70, high, -155], 42, 6, 3);
  banner(works, [-49, high - 0.2, -148.7], 0, 2.6, 8);
  banner(works, [-60, high - 0.2, -148.7], 0, 2.2, 6);
  banner(works, [-37, high - 0.2, -152.4], 0.6, 2, 6);
  // Steps between the camps.
  stairs(works, [-74, top, -121], [-74, high, -140], 3);
  deck(works, [[-79, -138.6], [-69, -138.6], [-68, -154], [-79, -154]], high - 0.06, DECK, { pillars: [[-77.4, -140.6, top - 1], [-70.6, -140.6, top - 1]] });
}

/* ------------------------------------------------------------------ */
/* The island                                                           */
/* ------------------------------------------------------------------ */

// The hut on stilts, the round deck with its cannon, the stairs and the lower deck
// under its dark canopies.
export function buildIsland(works) {
  works.into("island-camp", 0.8);
  const hutY = HUT_DECK.y;
  const stilts = [];
  for (let index = 0; index < 8; index += 1) {
    const turn = (index / 8) * FULL_TURN + 0.2;
    stilts.push([HUT_DECK.x + Math.sin(turn) * 7.2, HUT_DECK.z + Math.cos(turn) * 7.2, -4]);
  }
  deck(works, ovalOf(HUT_DECK.x, HUT_DECK.z, HUT_DECK.radius, HUT_DECK.radius, 22, 0.08, 4), hutY, like(DECK, { a: 0.5 }), { thick: 0.55, pillars: stilts });
  works.at([HUT_DECK.x, hutY, HUT_DECK.z], 0, () => {
    rail(works, HUT_DECK.radius - 0.5, 1.6, 5.4);
    // A grating that hangs lower round the edge.
    works.lathe([[HUT_DECK.radius - 0.2, -0.9], [HUT_DECK.radius + 1.1, -0.7], [HUT_DECK.radius + 1.1, -0.55], [HUT_DECK.radius - 0.2, -0.5]], 34, like(IRON, { a: 0.8, b: 1 }));
  });
  hut(works, [HUT_DECK.x - 0.4, hutY, HUT_DECK.z - 1], 0.12, 5.2, 6.8, { doors: [0, 1.9, -1.9], face: 0.62, letters: -0.75, glow: 0.8, vents: 7, sides: 38 });
  tank(works, [HUT_DECK.x - 5.2, hutY, HUT_DECK.z + 0.4], 1.3, 5.4, TAN);
  tank(works, [HUT_DECK.x - 4.2, hutY, HUT_DECK.z - 3.6], 1.5, 6.4, TAN, false);
  // The lookout post with its turning head.
  works.pole([HUT_DECK.x - 5.6, hutY, HUT_DECK.z + 5], [HUT_DECK.x - 5.6, hutY + 5.6, HUT_DECK.z + 5], 0.13, 0.1, 6, IRON);
  works.at([HUT_DECK.x - 5.6, hutY + 5.7, HUT_DECK.z + 5], 0.4, () => {
    works.block([2, 0.6, 1], BLACK, { bevel: 0.18 });
    works.pole([0, 0.6, 0], [0.2, 2, 0], 0.03, 0.02, 4, BLACK);
    lamp(works, [0.9, 0.3, 0.4], RED_LAMP, 0.2);
  });
  works.at([HUT_DECK.x - 5.2, hutY, HUT_DECK.z + 5.6], 0, () => {
    works.lathe([[1.1, 0], [1.15, 0.2], [0.9, 1.1], [0.5, 1.3], [0.02, 1.35]], 14, GREY);
  });
  clutter(works, [HUT_DECK.x + 4.4, hutY, HUT_DECK.z + 5], 61, 6, 2);
  banner(works, [HUT_DECK.x + 1.4, hutY - 0.4, HUT_DECK.z + 8.9], 0, 2, 5);
  // The round deck.
  const round = [ROUND_DECK.x, ROUND_DECK.y, ROUND_DECK.z];
  pad(works, round, ROUND_DECK.radius, { railFrom: -1.2, railTo: 1.5, tint: [0.86, 0.76, 0.66] });
  works.at([round[0], 0, round[2]], 0, () => {
    works.lathe([[ROUND_DECK.radius * 0.5, -4], [ROUND_DECK.radius * 0.46, 1.6], [ROUND_DECK.radius * 0.92, ROUND_DECK.y - 0.9]], 24, like(IRON, { a: 0.8, b: 0.6, tint: [0.7, 0.66, 0.66] }));
  });
  cannon(works, [round[0] - 2.4, round[1] + 0.05, round[2] + 0.6], 1.9, { tilt: 0.7, sides: 34 });
  stairs(works, [round[0] - 5.4, round[1], round[2] - 5.2], [HUT_DECK.x + 4.8, hutY, HUT_DECK.z + 6.3], 2.8);
  // The lower deck on the right with its canopies of dark cloth and planks.
  const low = [LOW_DECK.x, LOW_DECK.y, LOW_DECK.z];
  deck(works, [[low[0] - 7, low[2] + 3], [low[0] - 2, low[2] + 5.4], [low[0] + 5, low[2] + 4.2], [low[0] + 7.6, low[2] - 1], [low[0] + 5.6, low[2] - 6.6], [low[0] - 4, low[2] - 7.4], [low[0] - 8, low[2] - 3]], low[1], like(DECK, { a: 0.7 }), { pillars: [[low[0] + 5.6, low[2] + 2.2, -4], [low[0] + 5, low[2] - 4.6, -4], [low[0] - 1, low[2] + 3.6, -4], [low[0] - 4.6, low[2] - 5, -4]] });
  fence(works, [low[0] - 2, low[1], low[2] + 5.1], [low[0] + 5, low[1], low[2] + 3.9]);
  fence(works, [low[0] + 5, low[1], low[2] + 3.9], [low[0] + 7.3, low[1], low[2] - 1]);
  for (const [x, z, high] of [[-3.6, 1.6, 5.2], [3.6, 0.4, 4.3]]) {
    works.pole([low[0] + x, low[1], low[2] + z], [low[0] + x, low[1] + high, low[2] + z], 0.2, 0.16, 7, POLE);
    works.at([low[0] + x, low[1] + high, low[2] + z], x, () => {
      // An umbrella of planks and cloth on bent ribs.
      works.lathe([[3.7, -1], [2.4, -0.34], [0.3, 0.1], [0.02, 0.12]], 9, like(DARK_SAIL, { kind: KIND.planks, tint: [0.42, 0.36, 0.42] }));
      works.lathe([[0.02, 0], [0.3, -0.04], [2.4, -0.46], [3.6, -1.1]], 9, like(DARK_SAIL, { kind: KIND.planks, tint: [0.3, 0.26, 0.3] }));
      for (let index = 0; index < 9; index += 1) {
        const turn = (index / 9) * FULL_TURN;
        works.tube([[0, -0.5, 0], [Math.sin(turn) * 2.3, -0.5, Math.cos(turn) * 2.3], [Math.sin(turn) * 4, -1.3, Math.cos(turn) * 4]], 0.05, 4, IRON);
      }
    });
  }
  clutter(works, [low[0] + 1, low[1], low[2] - 2], 71, 8, 3.2);
  stairs(works, [round[0] + 5.6, round[1], round[2] - 4], [low[0] - 5, low[1], low[2] + 1.8], 2.4);
  // The sail between the hut and the lower deck.
  mast(works, [HUT_DECK.x + 7, hutY, HUT_DECK.z - 3], [HUT_DECK.x + 7.4, hutY + 7.4, HUT_DECK.z - 3], {});
  sail(works, [[HUT_DECK.x + 7.4, hutY + 7.4, HUT_DECK.z - 3], [HUT_DECK.x + 3, hutY + 5.2, HUT_DECK.z + 2], [low[0] - 1, low[1] + 5, low[2] + 4], [low[0] + 2, low[1] + 6, low[2] - 3]], 1.6, DARK_SAIL, 31);
  sail(works, [[HUT_DECK.x + 7.4, hutY + 7.4, HUT_DECK.z - 3], [HUT_DECK.x + 1, hutY + 7.4, HUT_DECK.z - 7], [HUT_DECK.x + 4, hutY + 2.4, HUT_DECK.z - 11], [low[0] - 4, low[1] + 4, low[2] - 8]], 1.4, PURPLE, 33);
  banner(works, [low[0] + 2.4, low[1] - 0.1, low[2] + 5.4], 0, 1.9, 4.4);
  // Lamps along the island's foot.
  for (let index = 0; index < 7; index += 1) {
    const turn = -1.3 + index * 0.45;
    lamp(works, [ISLAND.x + Math.sin(turn) * ISLAND.wide * 0.98, 1.7, ISLAND.z + Math.cos(turn) * ISLAND.deep * 0.98], RED_LAMP, 0.24);
  }
}

/* ------------------------------------------------------------------ */
/* The dock                                                             */
/* ------------------------------------------------------------------ */

// The oval dock with the white dome, the cranes, the cages and the egg-shaped tank.
export function buildDock(works) {
  works.into("dock", 0.85);
  works.at([0, 0, DOCK.z + 86], 0, () => {
    layDock(works);
  });
}

// The dock itself, as it was measured for a middle at z -86.
function layDock(works) {
  const { x, y, wide, deep } = DOCK;
  const z = -86;
  // Two tiers, the lower one wider and out over the water, like a flat boat.
  const lower = ovalOf(x, z, wide, deep, 30, 0.05, 6);
  deck(works, lower, y - 0.55, like(DECK, { a: 0.75 }), { thick: 0.3 });
  deck(works, ovalOf(x + 0.8, z - 0.4, wide - 1.9, deep - 1.6, 26, 0.06, 9), y, like(DECK, { a: 0.5 }), { thick: 0.5 });
  works.at([x, 0, z], 0, () => {
    works.lathe([[0.72, -1.6], [0.93, -0.5], [0.985, 0.1], [0.96, 0.3]].map(([reach, height]) => {
      return [reach * wide, height];
    }), 34, like(IRON, { a: 0.85, b: 0.4, tint: [0.7, 0.62, 0.6] }), { squash: [1, deep / wide] });
  });
  lower.forEach((place, index) => {
    const next = lower[(index + 1) % lower.length];
    if (index % 7 !== 3) {
      fence(works, [place[0], y - 0.55, place[1]], [next[0], y - 0.55, next[1]], { lamps: index % 4 === 0 });
    }
  });
  // Posts that go down into the lake.
  for (const [px, pz, high] of [[11, -80, 3.4], [16.6, -78.4, 5], [23.4, -78.6, 6.4], [30, -81, 4.2], [33, -87, 3], [9, -88, 2.6]]) {
    works.pole([px, -5, pz], [px, high, pz], 0.2, 0.17, 6, POLE);
  }
  // The white dome with a flat cap, and the small ones against it.
  hut(works, [25.6, y, -87.4], -0.35, 4.6, 5, { skin: WHITE, doors: [-0.6], band: false, glow: 0.5, vents: 3, sides: 40 });
  hut(works, [30.6, y, -85], 0.4, 2.7, 2.7, { skin: WHITE, doors: [], band: false, vents: 2, sides: 24 });
  hut(works, [29, y, -81.6], 0.4, 1.7, 1.7, { skin: WHITE, doors: [], band: false, vents: 1, sides: 20 });
  works.pole([22.4, y, -85], [22.2, 11.6, -85], 0.05, 0.03, 4, BLACK);
  // The cranes, their jibs up to the left.
  crane(works, [13.3, y, -85.4], -2.3, 7.8, 4.6, 0.22, 1);
  crane(works, [19.2, y, -88.4], -1.72, 9.6, 10.4, 0.5, 2);
  crane(works, [27.4, y, -82.4], -1.75, 8, 8.4, 0.42, 1);
  // The mesh of pale rope that hangs from the first one.
  sail(works, [[13.4, 8.9, -85], [17.8, 9.8, -84.4], [17.2, 5.4, -84.2], [15, 6.6, -84.6]], 0.6, { kind: KIND.mesh, a: 0.2, b: 0.5, c: 0, tint: [1.3, 1.1, 0.9] }, 41);
  cannon(works, [9.6, y - 0.5, -83.6], 2.2, { tilt: 0.3, sides: 24, size: 0.72 });
  eggTank(works, [17.4, y, -82.8], 1.5);
  cage(works, [21.4, y - 0.5, -79.4], 0.06, 4.6, 2.5, 1.6);
  cage(works, [26, y + 0.1, -80], -0.05, 4.4, 2.9, 1.7);
  works.tube(hanging([24, 1.2, -80], [30.8, 1.4, -83.4], 0.3, 7), 0.2, 7, like(ORANGE_HOSE, { tint: [1.2, 0.9, 0.8] }));
  // Tanks, pipes and boxes packed close together, as on the real one.
  tank(works, [15.6, y, -88.6], 1, 3.4, GREY, false);
  tank(works, [22.4, y, -90.4], 1.1, 4.2, TAN);
  tank(works, [20.6, y, -83.6], 0.7, 2.2, GREY);
  for (const [px, pz, yaw] of [[12, -89, 0.4], [24, -81.4, 1.2], [29, -89, 2], [16.4, -80.6, 0.2]]) {
    clutter(works, [px, y, pz], 84 + px, 5, 1.8);
    planks(works, [px + 1, y + 0.03, pz + 0.6], yaw, px);
  }
  for (const side of [-1, 1]) {
    works.tube(curve([[x - 11, y - 0.2, z + side * 3.6], [x - 5, y - 0.75, z + side * 6.4], [x + 5, y - 0.7, z + side * 6.5], [x + 11, y - 0.3, z + side * 3.8]], 14), 0.17, 6, IRON);
  }
  clutter(works, [13, y, -82], 81, 9, 2.8);
  clutter(works, [18.4, y, -85], 82, 8, 2.8);
  clutter(works, [21, y, -83], 83, 5, 1.8);
  banner(works, [18.8, y + 1.2, -79.2], 0.1, 1.6, 2.2, [0.6, 0.26, 0.9]);
  // The purple tent behind the dome, tied to the rock.
  const tip = [31, 14.6, -86];
  mast(works, [31.4, y, -88], tip, { thick: 0.18 });
  sail(works, [tip, [25.6, 9.6, -82.4], [31.6, 9.8, -80.6], tip], 0.8, PURPLE, 51);
  sail(works, [tip, [31.6, 9.8, -80.6], [37.4, 9.2, -85], tip], 0.8, PURPLE, 52);
  sail(works, [tip, [37.4, 9.2, -85], [31, 9.6, -92], tip], 0.8, PURPLE, 53);
  works.tube(hanging([31.6, 9.8, -80.6], [34.6, 3, -76], 0.3, 4), 0.04, 3, ROPE);
}

/* ------------------------------------------------------------------ */
/* The shelves at the back                                              */
/* ------------------------------------------------------------------ */

// The mossy shelf with its dome hut, tanks and cannon by the pool, and the small
// camp on the high ledge.
export function buildShelfCamps(works) {
  works.into("shelf-camp", 0.74);
  const mossy = SHELVES.mossy.top + 0.25;
  hut(works, [49, mossy - 0.2, -168], -0.5, 5.4, 5.8, { skin: WHITE, doors: [0], face: 0.9, letters: -0.7, glow: 0.7, vents: 7 });
  hut(works, [56, mossy - 0.2, -163.4], -0.7, 3.5, 3.8, { skin: TAN, doors: [0.2], vents: 3, glow: 0.7 });
  hut(works, [39, mossy - 0.2, -182.6], 0.1, 2.9, 2.6, { skin: WHITE, doors: [0], vents: 2, glow: 0.9, band: false });
  hut(works, [45, mossy - 0.2, -181], 0.1, 3.1, 2.7, { skin: GREY, doors: [0.2], vents: 2, glow: 0.9, band: false });
  tank(works, [64.4, mossy - 0.4, -165], 3.6, 8.4, like(TAN, { tint: [0.86, 0.76, 0.7] }));
  tank(works, [59.6, mossy - 0.4, -157.4], 1.7, 5, GREY);
  works.at([43.4, mossy + 1.1, -160], 0.2, () => {
    faceOf(works, 1.2, TAN, { kind: KIND.glow, a: 0.09, tint: [1.4, 0.4, 0.12] });
  });
  pad(works, [31, mossy + 0.35, -152.4], 5.6, { railFrom: 1.4, railTo: 4.6 });
  cannon(works, [33.4, mossy + 0.45, -152.6], -1.9, { tilt: 0.4, sides: 32 });
  works.tube(curve([[42.6, mossy + 0.6, -159], [41, mossy + 0.25, -157], [39, mossy + 0.25, -158.4], [37, mossy + 0.25, -155]], 26), 0.2, 7, ORANGE_HOSE);
  mast(works, [43, mossy - 0.4, -164], [42.4, mossy + 9, -163], { rope: [38, mossy, -160] });
  mast(works, [58.6, mossy - 0.4, -157], [59, mossy + 8, -156.4], { rope: [62, mossy, -153] });
  mast(works, [38.4, mossy - 0.4, -168], [36.4, mossy + 10.4, -165.4], { thick: 0.22 });
  sail(works, [[49, mossy + 6.4, -166], [42.4, mossy + 9, -163], [41, mossy + 6.4, -158], [48, mossy + 6, -161]], 1, PURPLE, 61);
  sail(works, [[53, mossy + 5.6, -164], [50, mossy + 5.6, -158.4], [59, mossy + 8, -156.4], [60, mossy + 6, -162]], 1, PURPLE, 62);
  sail(works, [[46, mossy + 6, -170], [36.4, mossy + 10.4, -165.4], [38, mossy + 8, -171], [46, mossy + 5.6, -173]], 0.8, PURPLE, 63);
  clutter(works, [45, mossy, -156.4], 91, 6, 3);
  clutter(works, [53, mossy, -157], 92, 7, 3);
  planks(works, [38, mossy, -151], 0.5, 4);
  // Seats of net by the edge, as on the real shelf.
  for (const x of [46.4, 49.4]) {
    sail(works, [[x, mossy + 0.9, -148], [x + 2, mossy + 0.9, -147.6], [x + 2.1, mossy + 0.1, -146.6], [x, mossy + 0.1, -147]], 0.3, { kind: KIND.mesh, a: 0.2, b: 0.6, c: 0, tint: [1.2, 1, 0.8] }, x);
  }
  // The high ledge.
  const high = SHELVES.high.top + 0.25;
  hut(works, [2, high - 0.2, -190], 0.1, 4, 4.4, { skin: WHITE, doors: [0], face: 0.8, letters: -0.7, glow: 0.8, vents: 5 });
  cannon(works, [-8.4, high, -186], 0.3, { tilt: 0.4, sides: 26, size: 0.9 });
  works.at([-8.4, high, -184.6], 0, () => {
    rail(works, 4.4, -1.4, 1.6);
  });
  mast(works, [9, high - 0.3, -185], [9.6, high + 6.8, -184], {});
  mast(works, [16, high - 0.3, -187], [16.6, high + 4.6, -186], {});
  sail(works, [[4, high + 5, -188], [9.6, high + 6.8, -184], [16.6, high + 4.6, -186], [10, high + 4.4, -190]], 1, PURPLE, 71);
  sail(works, [[9.6, high + 6.8, -184], [6, high + 3.4, -181.8], [1, high + 4.6, -186], [9.6, high + 6.8, -184]], 0.6, PURPLE, 72);
  clutter(works, [11, high, -186], 101, 6, 2.6);
  fence(works, [-3, high, -180.4], [14, high, -181]);
  // The rows of red lamps on strings between the ledges.
  const lights = hanging([16.6, high + 4.6, -186], [36.4, mossy + 10.4, -165.4], 2, 12);
  works.tube(lights, 0.04, 3, ROPE);
  lights.forEach((place, index) => {
    if (index % 2 === 1) {
      lamp(works, place, RED_LAMP, 0.22);
    }
  });
}

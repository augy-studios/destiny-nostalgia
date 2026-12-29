// Explore: the places of the Fallen on the far shores of the Sunken Lair (see
// sunken-lair-around.js): the big camp with its plaza and the mound behind it, the camp
// on the ledge, the half-round platform high on the wall, and the mossy shelf with its
// great dome and the huts in the pool. The bank, the island and the dock are in
// sunken-lair-around-camps.js.

import { CAMP_PAD, GREAT_DOME, HIGH_PAD, LEDGE_PAD, MOSSY_PAD, PAD_RADIUS, POOL, SHELVES, WALK_HUTS, noise, shelfRiseAt } from "./sunken-lair-around-plan.js";
import { KIND } from "./sunken-lair-around-look.js";
import { curve, hanging, like } from "./sunken-lair-around-shapes.js";
import { RED_LAMP } from "./sunken-lair-around-sphere.js";
import { BLACK, DARK_SAIL, DECK, GREY, IRON, ORANGE_HOSE, POLE, PURPLE, ROPE, TAN, WHITE, banner, cage, cannon, clutter, crane, deck, fence, lamp, mast, netOfMines, pad, planks, sail, stairs, tank } from "./sunken-lair-around-things.js";
import { hoseMachine, roundDeck, ventDome, walkInHut } from "./sunken-lair-around-huts.js";

const FULL_TURN = Math.PI * 2;
const PALE_HUT = like(TAN, { a: 0.4, tint: [0.88, 0.83, 0.75] });
const GRATE = { kind: KIND.steel, a: 0.35, b: 1, c: 0, tint: [2, 1.5, 0.95] };
const CASING = like(GREY, { a: 0.6, tint: [0.62, 0.56, 0.54] });

// How high the earth lies on a shelf.
function earthAt(shelf, x, z) {
  return shelf.top + shelfRiseAt(shelf, x, z);
}

// A lane of grating between two raised rails, along x from one end to the other.
function lane(works, from, to, z, y) {
  const parts = Math.max(1, Math.round(Math.abs(to - from) / 3.2));
  for (let part = 0; part < parts; part += 1) {
    works.at([from + ((to - from) * (part + 0.5)) / parts, y, z], 0, () => {
      works.block([(Math.abs(to - from) / parts) * 0.94, 0.07, 1.16], GRATE, { bevel: 0.02 });
    });
  }
  for (const side of [-0.72, 0.72]) {
    works.at([(from + to) / 2, y - 0.02, z + side], 0, () => {
      works.block([Math.abs(to - from), 0.17, 0.2], like(IRON, { a: 0.8, tint: [1.4, 1, 0.75] }), { bevel: 0.03 });
    });
  }
}

/* ------------------------------------------------------------------ */
/* The big camp                                                         */
/* ------------------------------------------------------------------ */

// The big camp on the front shelf: a long plaza of plates with two lanes of grating, a
// hut up a flight of steps at its west end, the cannon at its east end, and behind it a
// mound of earth with a great hut on it.
export function buildBigCamp(works) {
  works.into("left-camp", 0.74);
  const top = SHELVES.camp.top + 0.42;
  const outline = [[-87, -107.4], [-84, -100.5], [-76, -99], [-69, -96.6], [-58, -96], [-51.5, -94.6], [-43, -95.4], [-34, -94.2], [-25.5, -96.4], [-20, -98.6], [-14, -100.4], [-11.6, -105.4], [-13.4, -110.4], [-20, -113], [-29, -111.6], [-39, -110.6], [-47, -111.4], [-57, -110.4], [-66, -112.6], [-78, -113.6]];
  deck(works, outline, top, like(DECK, { a: 0.3, tint: [1.2, 1.16, 0.92] }), { thick: 0.4 });
  lane(works, -65, -28, -99.8, top + 0.01);
  lane(works, -65, -28, -104.2, top + 0.01);
  // Plates that lie on it askew.
  for (let index = 0; index < 8; index += 1) {
    works.at([-62 + index * 4.6, top + 0.02, -102 + 5 * (noise(index, 4, 2) - 0.5) - 4 * (index % 2)], (noise(index, 6, 6) - 0.5) * 0.4, () => {
      works.block([3.4, 0.1 + 0.012 * (index % 3), 2.3], like(DECK, { a: 0.2 + 0.6 * noise(index, 2, 2), tint: [1.26, 1.2, 0.94] }), { bevel: 0.03 });
    });
  }
  const edge = outline.slice(1, 10);
  works.into("near:left-camp", 0.74);
  for (let index = 0; index < edge.length - 1; index += 1) {
    if (index !== 5) {
      fence(works, [edge[index][0], top, edge[index][1] - 0.4], [edge[index + 1][0], top, edge[index + 1][1] - 0.4]);
    }
  }
  // The hut at the west end: its dark arch fills its front, and wide steps lead up to it.
  works.into("left-camp", 0.74);
  const high = top + 2.3;
  works.at([-75, 0, -106], 0, () => {
    works.lathe([[7, top - 1], [6.8, high - 0.3], [6.95, high - 0.25], [6.95, high], [0.02, high]], 34, like(IRON, { a: 0.8, tint: [1.1, 0.92, 0.82] }), { looks: (band) => {
      if (band === 3) {
        return like(DECK, { a: 0.6 });
      }
      return null;
    } });
  });
  walkInHut(works, { x: -75, z: -106, y: high, radius: 5.6, high: 7.6, arches: [Math.PI / 2], deep: 1.7 }, "left-camp", { skin: like(TAN, { a: 0.5, tint: [1.02, 0.86, 0.64] }), bulges: [[0.4, 0.5, 1.5], [2.7, 0.5, 1.4]], seed: 2 });
  works.into("left-camp", 0.74);
  stairs(works, [-64.4, top, -106], [-68.2, high, -106], 7);
  // The round table on legs under cloth, with the lookout post in its middle.
  works.at([-50, top, -107.6], 0.3, () => {
    works.lathe([[2.5, 1.16], [2.86, 1.2], [2.86, 1.36], [2.7, 1.44], [0.02, 1.44]], 28, like(TAN, { a: 0.7, tint: [1.0, 0.78, 0.54] }));
    for (let leg = 0; leg < 5; leg += 1) {
      const turn = (leg / 5) * FULL_TURN;
      works.stone([Math.sin(turn) * 1.75, 0.6, Math.cos(turn) * 1.75], [1.15, 1.7, 1.15], { kind: KIND.sail, a: 0.1, b: 0.6, tint: [0.66, 0.46, 0.4] }, 60 + leg, 2);
    }
    works.lathe([[0.62, 1.44], [0.66, 1.7], [0.6, 2.5], [0.5, 2.62], [0.16, 2.7], [0.15, 5]], 14, like(TAN, { a: 0.5, tint: [1, 0.82, 0.6] }));
    works.at([0, 5, 0], 0.5, () => {
      works.lathe([[0.3, -0.2], [0.62, 0.05], [0.62, 0.55], [0.3, 0.72], [0.12, 1], [0.02, 1.02]], 14, TAN);
      works.pole([-1.5, 0.3, 0], [1.5, 0.3, 0], 0.13, 0.13, 6, IRON);
      works.pole([0, 0.8, 0], [0.1, 2.3, 0], 0.03, 0.02, 4, BLACK);
    });
    works.into("near:left-camp", 0.74);
    // Two seats of plate that fold out, and tools.
    for (const turn of [0.5, 2.4, 4.4]) {
      works.at([Math.sin(turn) * 3.2, 1.05, Math.cos(turn) * 3.2], turn, () => {
        works.block([1.5, 0.09, 1], like(TAN, { a: 0.7 }), { bevel: 0.03 });
      }, { pitch: -0.5 });
    }
  });
  works.into("left-camp", 0.74);
  // Two pillars of tanks against the wall in the west.
  for (const [x, z, tall, wide] of [[-66.4, -118, 15, 2.6], [-72, -117, 18.4, 2.2]]) {
    tank(works, [x, top - 1.4, z], wide, tall, like(TAN, { a: 0.7, tint: [0.62, 0.5, 0.46] }));
  }
  // The great hut on the mound, the machine on its brow and its hose, which runs along
  // the front of the hut and then down to the cannon.
  walkInHut(works, WALK_HUTS.camp, "left-camp", { skin: PALE_HUT, face: -0.45, letters: 1.5, bulges: [[-0.7, 0.42, 1.8], [1.45, 0.5, 1.4], [3.3, 0.5, 1.6]], seed: 1.1 });
  works.into("left-camp", 0.74);
  const camp = SHELVES.camp;
  hoseMachine(works, [-25.4, earthAt(camp, -25.4, -120) + 0.1, -120], -0.9);
  const hose = [[-27, -118.4, 1.4], [-28.4, -116.6, 0.4], [-31.6, -112.2, 0.3], [-36, -111.6, 0.3], [-37, -109.6, 0.72], [-32, -108, 0.75], [-27, -107.4, 0.75], [-24.4, -106.8, 0.9]].map(([x, z, up]) => {
    return [x, earthAt(camp, x, z) + up, z];
  });
  works.tube(curve(hose, [26, 44, 70][works.detail]), 0.27, 8, ORANGE_HOSE);
  // The cannon at the east end, half over the lake.
  const padAt = [CAMP_PAD.x, CAMP_PAD.y, CAMP_PAD.z];
  pad(works, padAt, PAD_RADIUS, { railFrom: 0.3, railTo: 3.4, foot: 0.7 });
  works.at([padAt[0], 0, padAt[2]], 0, () => {
    works.lathe([[4, -2], [3.6, 3], [6.9, 5.4]], 24, like(IRON, { a: 0.8, b: 0.5, tint: [0.8, 0.72, 0.7] }));
  });
  cannon(works, [padAt[0] + 3.3, padAt[1] + 0.05, padAt[2] - 1.68], -1.1, { tilt: 0.3, sides: 30 });
  // Masts and dark sails.
  const tall = [-33.4, 27, -108.6];
  mast(works, [-34, top, -104.8], tall, { thick: 0.24 });
  mast(works, [-46, top, -101.6], [-46.8, 20.4, -103], { thick: 0.22 });
  mast(works, [-62, top, -101.6], [-61, 15.4, -102.4], {});
  mast(works, [-39, top, -97.4], [-39.4, 13.6, -98], {});
  sail(works, [tall, [-33.6, 13.6, -101.4], [-20.8, 16.4, -106], tall], 1.4, DARK_SAIL, 3);
  sail(works, [[-46.8, 20.4, -103], [-46, 10.4, -97.4], [-37.4, 11.6, -99.6], [-43.4, 14.4, -107]], 1.2, like(DARK_SAIL, { a: 0.2, tint: [0.24, 0.13, 0.34] }), 5);
  sail(works, [[-61, 21, -108], [-68, 11.6, -97.6], [-50, 11.2, -98.4], [-61, 21, -108]], 1.4, DARK_SAIL, 13);
  sail(works, [[-66, 17, -112], [-61, 15.4, -102.4], [-48, 14.4, -104.6], [-52, 16, -113]], 1.5, like(DARK_SAIL, { a: 0.4, tint: [0.66, 0.22, 0.5] }), 8);
  // The long rope with red lamps from the mast down to the tip.
  const lights = hanging(tall, [-11.8, 7.4, -101.4], 1.2, 14);
  works.tube(lights, 0.05, 3, ROPE);
  lights.forEach((place, index) => {
    if (index > 1 && index % 2 === 0) {
      lamp(works, place, RED_LAMP, 0.26);
    }
  });
  netOfMines(works, [-41, 17.6, -108], 5.4, 1.5);
  netOfMines(works, [-29.4, 14.2, -100.6], 4.4, 1.2);
  works.into("near:left-camp", 0.74);
  clutter(works, [-31, top, -98.4], 21, 6, 2.6);
  clutter(works, [-55.6, top, -106.4], 22, 9, 3);
  clutter(works, [-61.6, top, -109.4], 23, 6, 2.4);
  clutter(works, [-43, top, -108], 24, 5, 2);
  cage(works, [-58, top, -109], 0.2, 3, 2.2, 1.6);
  planks(works, [-42, top + 0.05, -98], 1.4, 12);
  works.into("left-camp", 0.74);
  // Banners down the face of the shelf.
  banner(works, [-34.4, top - 0.2, -93.7], 0, 2.7, 8.6);
  banner(works, [-24, top - 0.2, -96.2], 0.3, 2.2, 6.4);
  banner(works, [-56, top - 0.2, -95.2], 0, 2.5, 7.4);
}

/* ------------------------------------------------------------------ */
/* The camp on the ledge                                                */
/* ------------------------------------------------------------------ */

// The second camp on the ledge behind: white drums on a stepped round platform in the
// west, a wall of machine casing along the rock, the hut, and the cannon on the tip,
// lower than all of it at the end of a slope.
export function buildLedgeCamp(works) {
  works.into("ledge-camp", 0.74);
  const high = SHELVES.ledge.top + 0.4;
  deck(works, [[-84, -158], [-76, -151.6], [-66, -149.6], [-55, -148.8], [-46.4, -149.6], [-44.6, -153], [-44, -160], [-45, -168], [-58, -174], [-82, -172]], high, like(DECK, { a: 0.5, tint: [1.08, 0.94, 0.8] }));
  walkInHut(works, WALK_HUTS.ledge, "ledge-camp", { skin: PALE_HUT, face: 0.1, letters: -0.5, bulges: [[0.5, 0.36, 1.5], [-0.55, 0.3, 1.2], [3.1, 0.5, 1.6]], seed: 0.7 });
  works.into("ledge-camp", 0.74);
  // The drums.
  works.at([-74.5, high, -164.5], 0, () => {
    works.lathe([[8.2, -0.5], [8, 1.7], [8.25, 1.8], [8.25, 2.1], [0.02, 2.1]], 38, like(BLACK, { a: 0.5, b: 0.6, tint: [0.9, 0.84, 0.86] }), { looks: (band) => {
      if (band === 3) {
        return like(DECK, { a: 0.7 });
      }
      return null;
    } });
    for (const [x, z, tall] of [[-3.6, -2, 9.6], [2.8, -3.4, 11.4], [0.6, 3, 6.4]]) {
      drum(works, [x, 2.1, z], 2.95, tall);
    }
  });
  stairs(works, [-63.4, high, -161.4], [-66.6, high + 2.1, -162.4], 3.4);
  // The tall round tower at the rock on the left, well above the sails.
  works.at([-80.6, 6, -152.4], 0, () => {
    works.lathe([[3.7, -9], [3.4, 26], [3.75, 26.3], [3.75, 27.2], [3.4, 27.5], [3.3, 33], [2.9, 34.4], [1.6, 35], [0.02, 35.1]], 26, like(GREY, { a: 0.6, b: 0.6, tint: [0.66, 0.6, 0.6] }), { looks: (band) => {
      if (band === 2) {
        return like(TAN, { tint: [1.3, 0.8, 0.5] });
      }
      return null;
    } });
    for (const height of [9, 18, 30]) {
      works.lathe([[3.42, height - 0.14], [3.6, height - 0.08], [3.6, height + 0.08], [3.42, height + 0.14]], 26, IRON);
    }
    works.tube([[3.1, 2, 1.8], [3.3, 14, 1.9], [3, 24, 1.8]], 0.16, 6, IRON);
  });
  // The long low wall of machine casing at the rock.
  for (let part = 0; part < 7; part += 1) {
    const x = -65 + part * 3;
    const tall = 2.6 + 1.5 * noise(part * 2.1, 3, 3);
    works.at([x, high - 0.1, -170.6 - 0.5 * noise(part, 1, 1)], 0, () => {
      works.block([2.86, tall, 2.2], CASING, { bevel: 0.16 });
      works.at([0, tall * 0.3, 1.1], 0, () => {
        works.block([2.1, tall * 0.42, 0.18], like(IRON, { a: 0.6, c: 1, tint: [1.2, 1, 0.9] }), { bevel: 0.05 });
      });
    });
  }
  works.tube([[-66, high + 3.2, -169.4], [-56, high + 3.5, -169], [-46, high + 3, -169.4]], 0.24, 7, IRON);
  // The crane with the striped engine over the hut.
  crane(works, [-61, high, -154], 1.35, 14.4, 15, 0.12, 0);
  hangingEngine(works, [-45.6, high + 12.2, -150.4], high + 16.2);
  // Down to the cannon.
  const padAt = [LEDGE_PAD.x, LEDGE_PAD.y, LEDGE_PAD.z];
  stairs(works, [-41.2, padAt[1], -154], [-45, high, -154], 3.4);
  pad(works, padAt, PAD_RADIUS, { railFrom: 0, railTo: 3.2, foot: 0.7 });
  works.at([padAt[0], 0, padAt[2]], 0, () => {
    works.lathe([[2.6, 6], [3.2, 11.4], [6.9, 14.3]], 22, like(IRON, { a: 0.8, b: 0.5, tint: [0.8, 0.72, 0.7] }));
  });
  cannon(works, [padAt[0] - 2.9, padAt[1] + 0.05, padAt[2] - 2.3], 0.9, { tilt: 0.4, sides: 28 });
  const slope = [[-44.4, -151, 0.5], [-42.4, -151.2, 0.4], [-40.4, -152, 0.7], [-37.6, -152.6, 0.95]].map(([x, z, up]) => {
    return [x, earthAt(SHELVES.ledge, x, z) + up, z];
  });
  works.tube(curve(slope, 18), 0.25, 7, ORANGE_HOSE);
  // Sails, one of them dark and hung low on the left.
  mast(works, [-66, high, -152.4], [-65.4, high + 11.6, -154], {});
  mast(works, [-47, high, -166], [-46.4, high + 12, -165], {});
  sail(works, [[-65.4, high + 11.6, -154], [-77, high + 12, -152], [-77.4, high + 0.8, -151.6], [-66.6, high + 1.6, -151]], 1, like(PURPLE, { a: 0.3, tint: [0.42, 0.22, 0.72] }), 21);
  sail(works, [[-65.4, high + 11.6, -154], [-62, high + 6.4, -150], [-72, high + 7.4, -160], [-65.4, high + 11.6, -154]], 1.2, like(DARK_SAIL, { a: 0.3, tint: [0.26, 0.2, 0.6] }), 24);
  sail(works, [[-60, high + 12, -164], [-65.4, high + 11.6, -154], [-58, high + 8.6, -151.6], [-50, high + 12.4, -163]], 1.4, PURPLE, 23);
  works.into("near:ledge-camp", 0.74);
  for (const [from, to] of [[[-82, -157], [-76.4, -152.2]], [[-65, -149.9], [-56, -149.2]], [[-55, -149.2], [-47, -149.9]]]) {
    fence(works, [from[0], high, from[1]], [to[0], high, to[1]]);
  }
  // A path of grip plates from the drums to the hut, and what lies beside it.
  for (let part = 0; part < 3; part += 1) {
    works.at([-65.4 + part * 2.4, high + 0.02, -158.4], 0.04 * (part - 1), () => {
      works.block([2.3, 0.07, 3], like(DECK, { a: 0.3, b: 1, tint: [1.25, 1.02, 0.8] }), { bevel: 0.03 });
    });
  }
  clutter(works, [-61, high, -165.6], 41, 7, 3);
  clutter(works, [-70, high, -154.6], 42, 6, 2.4);
  works.into("ledge-camp", 0.74);
  banner(works, [-50, high - 0.2, -148.7], 0, 2.6, 8);
  banner(works, [-64, high - 0.2, -149.2], 0, 2.4, 7);
  banner(works, [-38.6, padAt[1] - 0.5, -147.9], 0.4, 1.8, 5);
}

// A great white drum with dark bands, a rounded top and pipes that go up its side.
function drum(works, place, radius, tall) {
  works.at(place, noise(place[0], 2, place[2]) * 5, () => {
    works.lathe([[radius * 1.03, 0], [radius * 1.03, 0.7], [radius * 0.98, 0.8], [radius * 0.98, tall * 0.4], [radius * 1.02, tall * 0.42], [radius * 1.02, tall * 0.46], [radius * 0.98, tall * 0.48], [radius * 0.98, tall * 0.84], [radius * 0.8, tall * 0.94], [radius * 0.4, tall], [0.02, tall * 1.01]], 30, like(WHITE, { a: 0.24, b: 0.5 }), { looks: (band) => {
      if (band === 0 || band === 4) {
        return like(BLACK, { a: 0.5, tint: [0.7, 0.62, 0.62] });
      }
      return null;
    } });
    works.lathe([[radius * 1, tall * 0.7], [radius * 1, tall * 0.79]], 30, like(TAN, { a: 0.6, tint: [1.4, 0.56, 0.26] }), { from: 0.3, to: 2.6 });
    for (const turn of [1.1, 1.4]) {
      const way = [Math.sin(turn) * radius, Math.cos(turn) * radius];
      works.tube([[way[0] * 1.05, 0.2, way[1] * 1.05], [way[0] * 1.07, tall * 0.7, way[1] * 1.07], [way[0] * 0.8, tall * 0.97, way[1] * 0.8]], 0.12, 5, IRON);
    }
  });
}

// The striped engine that hangs from the crane over the ledge.
function hangingEngine(works, place, hook) {
  works.at(place, 1.2, () => {
    works.lathe([[0.7, -4], [1.5, -3.4], [1.9, -2], [1.9, 2.2], [2.3, 2.5], [2.3, 3.4], [1.7, 3.6], [1.5, 2.6], [0.02, 2.5]], 26, WHITE, { looks: (part) => {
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
    works.tube([[place[0] + share, place[1] + 1.4, place[2]], [place[0] - 0.8, hook, place[2] + 0.4]], 0.05, 3, ROPE);
  }
}

/* ------------------------------------------------------------------ */
/* The high shelf                                                       */
/* ------------------------------------------------------------------ */

// The half-round platform high on the wall, in violet light: the cannon hangs over its
// edge, behind it lies a raised deck with a tall hut.
export function buildHighShelf(works) {
  works.into("high-camp", 0.74);
  const low = 24.4;
  const outline = [[-14.5, -200]];
  for (let step = 0; step <= 14; step += 1) {
    const turn = -1.75 + (step / 14) * 3.5;
    const reach = 1 - 0.04 * noise(step * 2.7, 4, 1);
    outline.push([2 + Math.sin(turn) * 16.5 * reach, -193 + Math.cos(turn) * 13 * reach]);
  }
  outline.push([18, -200]);
  deck(works, outline, low, like(DECK, { a: 0.6, tint: [0.94, 0.88, 0.92] }), { thick: 0.6 });
  // Struts from under its edge back into the rock.
  const strut = like(IRON, { a: 0.55, c: 0.4, tint: [1.7, 1.55, 1.6] });
  for (const x of [-11, -5, 2, 9, 15]) {
    const out = -193 + 11.4 * Math.sqrt(Math.max(0.1, 1 - Math.pow((x - 2) / 16.5, 2)));
    works.pole([x, low - 0.5, out], [2 + (x - 2) * 0.72, low - 10, -197.5], 0.42, 0.32, 7, strut);
    works.pole([x, low - 0.75, out], [x, low - 0.75, -198], 0.26, 0.26, 4, strut);
  }
  // The raised deck and its short stair.
  const raised = [[-13, -189.4], [1.2, -189.4], [1.6, -184.4], [10, -183.4], [14.6, -187], [16.6, -192], [15.4, -199.6], [-13, -199.6]];
  deck(works, raised, WALK_HUTS.high.y, like(DECK, { a: 0.45, tint: [1, 0.92, 0.94] }), { thick: 1.1 });
  stairs(works, [-4.4, low + 0.02, -186.9], [-4.4, WALK_HUTS.high.y, -189.4], 3);
  works.at([-9.4, WALK_HUTS.high.y - 0.02, -190.6], 0.1, () => {
    works.block([3, 0.1, 4], { kind: KIND.mesh, a: 0.1, b: 0.7, c: 1, tint: [1.4, 1.3, 1.5] }, { bevel: 0.02 });
  });
  walkInHut(works, WALK_HUTS.high, "high-camp", { skin: like(PALE_HUT, { a: 0.5, tint: [0.68, 0.66, 0.7] }), face: 0.42, letters: 1.05, bulges: [[-1.0, 0.4, 1.7], [0.75, 0.24, 1.3], [2.6, 0.4, 1.5]], seed: 0.4 });
  works.into("high-camp", 0.74);
  const padAt = [HIGH_PAD.x, HIGH_PAD.y, HIGH_PAD.z];
  pad(works, padAt, PAD_RADIUS, { railFrom: -1.9, railTo: 1.7, foot: 0.7 });
  works.pole([padAt[0] - 3, padAt[1] - 0.8, padAt[2] + 2], [-5, 14, -196], 0.4, 0.3, 6, IRON);
  works.pole([padAt[0] + 3, padAt[1] - 0.8, padAt[2] + 2], [0, 14, -196], 0.4, 0.3, 6, IRON);
  cannon(works, [padAt[0] + 3.5, padAt[1] + 0.05, padAt[2] + 1.2], -1.9, { tilt: 0.9, sides: 28 });
  // A round machine like a pot with an eye, more pots, and the hose from it.
  works.at([-12, WALK_HUTS.high.y, -192.6], 0.5, () => {
    works.lathe([[1.5, 0], [1.55, 0.3], [1.4, 0.4], [1.4, 1.8], [1.55, 1.9], [1.5, 2.2], [1.05, 2.35], [1.05, 3.6], [0.7, 4.05], [0.02, 4.1]], 24, like(GREY, { a: 0.4, tint: [0.9, 0.86, 0.94] }));
    works.stone([0, 3.1, 0.96], [0.5, 0.5, 0.3], { kind: KIND.glow, a: 0.14, tint: [0.3, 0.8, 1.4] }, 3, 1);
  });
  works.tube(curve([[-10.8, WALK_HUTS.high.y + 0.5, -191.6], [-9.4, WALK_HUTS.high.y + 0.3, -190.4], [-8.4, low + 0.9, -188.4], [-7.6, low + 0.4, -186.6]], 20), 0.25, 7, ORANGE_HOSE);
  for (const [x, z, wide, tall] of [[12.6, -194.6, 1.5, 3], [15, -190.6, 1, 2.2], [-8.6, -196, 1.3, 3.4], [12.8, -185.8, 0.9, 1.7]]) {
    tank(works, [x, WALK_HUTS.high.y, z], wide, tall, like(GREY, { a: 0.6, tint: [0.62, 0.59, 0.63] }), false);
  }
  // Masts that lean this way and that, a sail high over the left side, and the banners.
  mast(works, [-13, low, -190], [-13.6, 38.6, -190.6], { thick: 0.18 });
  mast(works, [0.4, low, -184.6], [-1.6, 37.4, -190.4], { thick: 0.18 });
  mast(works, [13.6, low, -182.6], [18.4, 36, -184], { thick: 0.15, rope: [9, low, -181.4] });
  mast(works, [16.6, low, -187], [15.4, 34.4, -185], { thick: 0.13 });
  works.tube(hanging([-13.6, 38.2, -190.6], [-1.6, 37, -190.4], 0.5, 8), 0.05, 3, ROPE);
  for (const [x, long] of [[-11, 6], [-7.6, 7], [-4.2, 6.2]]) {
    banner(works, [x, 37.1 - 0.35 * Math.cos((x + 7.6) * 0.3), -190.5], 0, 2.2, long);
  }
  sail(works, [[-1.6, 37.4, -190.4], [18.4, 36, -184], [15.6, 31.6, -189], [4, 40.4, -198]], 0.6, PURPLE, 71);
  sail(works, [[18.4, 36, -184], [15.4, 34.4, -185], [12, 28.6, -180.8], [17.4, 29, -181.6]], 0.6, PURPLE, 72);
  // Heaps of fallen rock on the right.
  const rock = { kind: KIND.rock, a: 0, b: 0.1, c: 0, tint: [0.96, 0.9, 0.94] };
  for (let index = 0; index < 7; index += 1) {
    const size = 1.3 + 2 * noise(index * 1.7, 5, 9);
    works.stone([13.4 + 3 * noise(index * 2.3, 1, 1), low + size * 0.2, -181.8 - index * 0.9 - 2 * noise(index, 6, 2)], [size * 1.4, size, size * 1.2], rock, 910 + index, 2);
  }
  works.into("near:high-camp", 0.74);
  clutter(works, [9.4, low, -181.9], 101, 5, 1.8);
  clutter(works, [-10.6, WALK_HUTS.high.y, -196], 102, 6, 1.8);
  planks(works, [6, low + 0.04, -181.6], 1.5, 6);
  for (let step = 8; step < 14; step += 1) {
    fence(works, [outline[step][0], low, outline[step][1]], [outline[step + 1][0], low, outline[step + 1][1]]);
  }
  works.into("high-camp", 0.74);
  banner(works, [6, low - 0.4, -180], 0, 2, 6);
}

/* ------------------------------------------------------------------ */
/* The mossy shelf                                                      */
/* ------------------------------------------------------------------ */

// Worn white plating that shows through the earth: flat pieces with a broken outline.
function buriedPlates(works, y) {
  const pieces = [[42, -157.6, 3], [45.6, -159.4, 2.6], [47, -155, 2.2], [39.6, -161.6, 2], [54, -158, 2.4], [51, -152.6, 1.9], [34.6, -160.6, 1.6]];
  pieces.forEach(([x, z, size], number) => {
    const ring = [];
    const count = 9;
    for (let index = 0; index < count; index += 1) {
      const turn = (index / count) * FULL_TURN;
      const reach = size * (0.62 + 0.62 * noise(index * 3.3, number * 2.1, 4));
      ring.push([x + Math.sin(turn) * reach, y + 0.1 + 0.025 * number, z + Math.cos(turn) * reach * 0.8]);
    }
    works.lid(ring, { kind: KIND.plates, a: 0.75, b: 0.2, c: 0, tint: [1.16, 1.06, 0.98] }, true);
  });
}

// The rack with a row of red-lit pots under a small roof.
function potRack(works, place, yaw) {
  works.at(place, yaw, () => {
    for (const x of [-3, 0, 3]) {
      works.pole([x, -0.4, 0], [x, 3.5, -0.2], 0.13, 0.1, 5, POLE);
    }
    works.at([0, 3.4, 0], 0, () => {
      works.block([7.2, 0.16, 1.5], like(GREY, { a: 0.8, tint: [0.6, 0.52, 0.5] }), { bevel: 0.05 });
    }, { pitch: 0.12 });
    for (let index = 0; index < 7; index += 1) {
      const x = -2.9 + index * 0.97;
      works.at([x, 3.55, 0.1], 0, () => {
        works.lathe([[0.26, 0], [0.42, 0.2], [0.44, 0.5], [0.28, 0.7], [0.3, 0.8], [0.02, 0.8]], 10, like(BLACK, { a: 0.6, tint: [0.8, 0.6, 0.56] }));
        lamp(works, [0, 0.36, 0.42], { kind: KIND.glow, a: 0.3, tint: [1.4, 0.26, 0.12] }, 0.24);
      });
    }
    sail(works, [[-3.4, 3.3, 0.8], [3.4, 3.3, 0.8], [3.1, 2.2, 1.1], [-3.1, 2.2, 1.1]], 0.5, like(DARK_SAIL, { a: 0.2, tint: [0.4, 0.3, 0.3] }), 44);
    works.block([3.2, 0.7, 1.2], like(TAN, { a: 0.6 }), { bevel: 0.2 });
  });
}

// The mossy shelf: the great dome at its near end, the open field with the cannon at
// the lake, the pool with two decks in it and the hut behind.
export function buildMossyShelf(works) {
  const mossy = SHELVES.mossy.top + 0.25;
  works.into("shelf-camp", 0.74);
  ventDome(works, [GREAT_DOME.x, SHELVES.mossy.top + 0.3, GREAT_DOME.z], 0.5, GREAT_DOME.radius, GREAT_DOME.high, "shelf-camp");
  walkInHut(works, WALK_HUTS.mossy, "shelf-camp", { skin: PALE_HUT, face: 0.15, letters: 0.7, bulges: [[-0.1, 0.3, 1.7], [2.5, 0.4, 1.6], [3.8, 0.4, 1.5]], seed: 1.6 });
  works.into("shelf-camp", 0.74);
  tank(works, [66.4, mossy - 0.4, -166], 3.2, 7.6, like(TAN, { tint: [0.86, 0.76, 0.7] }));
  tank(works, [62.6, mossy - 0.4, -171.6], 1.7, 5, GREY);
  // The cannon by the lake and its hose from the round machine.
  const padAt = [MOSSY_PAD.x, MOSSY_PAD.y, MOSSY_PAD.z];
  pad(works, padAt, PAD_RADIUS, { railFrom: -1.6, railTo: 1.3, foot: 0.7 });
  works.at([padAt[0], 0, padAt[2]], 0, () => {
    works.lathe([[3, 7], [3.4, 12], [6.9, 15.2]], 22, like(IRON, { a: 0.8, b: 0.5, tint: [0.8, 0.72, 0.7] }));
  });
  cannon(works, [padAt[0] + 3.5, padAt[1] + 0.05, padAt[2] + 1.2], -1.9, { tilt: 0.4, sides: 30 });
  hoseMachine(works, [56, mossy - 0.1, -155.4], 1.7, 1.3);
  works.tube(curve([[54.6, mossy + 1.1, -155.2], [52.6, mossy + 0.25, -154.6], [48.4, mossy + 0.25, -156.4], [45.6, mossy + 0.25, -152.4], [42.6, mossy + 0.8, -152]], 34), 0.25, 7, ORANGE_HOSE);
  // Two decks that stand in the pool, one with a dome and one under a torn canopy.
  const first = [36.6, POOL.level + 1.1, -180.6];
  const second = [38.6, POOL.level + 0.9, -172.4];
  const worn = { kind: KIND.plates, a: 0.62, b: 0.3, c: 0, tint: [1.1, 0.96, 0.92] };
  roundDeck(works, first, 4.2, -3, worn, { railFrom: -2.6, railTo: -0.9 });
  ventDome(works, first, 0.2, 2.7, 3.6, "shelf-camp", { hasMast: false, hasRamps: false });
  works.into("shelf-camp", 0.74);
  roundDeck(works, second, 3.4, -3, worn, { railFrom: 2.2, railTo: 5 });
  works.at([second[0], second[1], second[2]], 0, () => {
    const cloth = { kind: KIND.sail, a: 0.2, b: 0.9, c: 1, tint: [0.72, 0.62, 0.56] };
    works.skin(12, 8, (column, row) => {
      const across = (column / 12) * 2 - 1;
      const along = (row / 8) * 2 - 1;
      return [across * 3.1, 3.3 - 1.5 * across * across - 0.7 * along * along + 0.1 * Math.abs(Math.sin(row * 1.6)), along * 2.9];
    }, () => {
      return cloth;
    }, { isTurned: true, spotAt: (column, row) => {
      return [column / 12, row / 8];
    } });
    for (const [x, z] of [[-2.6, -2], [2.6, -2], [2.6, 2], [-2.6, 2]]) {
      works.pole([x, 0, z], [x * 1.12, 2.1, z * 1.1], 0.09, 0.07, 5, IRON);
    }
  });
  stairs(works, [first[0] + 0.7, first[1] - 0.2, first[2] + 3.8], [second[0] - 0.5, second[1] + 0.02, second[2] - 3.2], 1.6);
  works.at([41.4, POOL.level + 0.55, -168.9], 0.75, () => {
    works.block([2.2, 0.12, 4.2], like(WHITE, { a: 0.6 }), { bevel: 0.04 });
  }, { pitch: 0.14 });
  // Sails low over the ground.
  const posts = [[[44.6, -165], 6.4], [[59, -160], 5.6], [[40, -166.4], 5.8], [[31.6, -169], 7.4], [[62.4, -165.4], 5.4]].map(([foot, up]) => {
    const head = [foot[0] + 0.5, mossy + up, foot[1] + 0.4];
    mast(works, [foot[0], mossy - 0.5, foot[1]], head, { thick: 0.13 });
    return head;
  });
  sail(works, [posts[2], posts[0], [45.6, mossy + 2.6, -160.6], [38.6, mossy + 2.4, -163]], 0.9, PURPLE, 61);
  sail(works, [posts[0], posts[1], [57, mossy + 2.2, -157.4], [47.4, mossy + 2.8, -162]], 1.2, PURPLE, 62);
  sail(works, [posts[3], posts[2], [38.6, mossy + 2.4, -163], posts[3]], 0.8, PURPLE, 63);
  sail(works, [posts[1], posts[4], [66, mossy + 2.6, -160.4], [60.4, mossy + 1.8, -156.6]], 0.9, PURPLE, 64);
  buriedPlates(works, mossy);
  potRack(works, [47.4, mossy, -177.4], 0.35);
  works.into("near:shelf-camp", 0.74);
  clutter(works, [58.6, mossy, -158], 92, 7, 2.6);
  clutter(works, [41.8, mossy, -167.4], 91, 5, 1.5);
  clutter(works, [31.6, mossy, -164.4], 93, 4, 1.4);
  planks(works, [47, mossy + 0.05, -148.6], 0.5, 4);
  works.into("shelf-camp", 0.74);
  // Rows of red lamps on strings between the shelves.
  const lights = hanging([18.4, 36, -184], [32, mossy + 7.4, -168.6], 2, 12);
  works.tube(lights, 0.04, 3, ROPE);
  lights.forEach((place, index) => {
    if (index % 2 === 1) {
      lamp(works, place, RED_LAMP, 0.22);
    }
  });
}

// All of the far shores.
export function buildFarCamps(works) {
  buildBigCamp(works);
  buildLedgeCamp(works);
  buildHighShelf(works);
  buildMossyShelf(works);
}

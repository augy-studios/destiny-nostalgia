// Explore: the two rigs north of the Stormvogel at the Sinking Docks: the Kemphaan 03
// with its long dark prow, and the Poelruiter 01, whose deck has broken its back.

import { widened } from "./midtown-around-shapes.js";
import { KEMPHAAN_DECK, POELRUITER_DECK, roundedBox } from "./sinking-docks-around-plan.js";
import { BLACK_PAINT, HIGH_SIGNS, LOOKS, LOW_SIGNS, RED_PAINT, WHITE_PAINT, band, canister, clutter, crate, crates, crossPipe, dish, house, hull, ladder, leg, mast, pipeRun, radome, rail, railRound, reel, sign, stairs, strip, tank, terminal, tinted, truss, walkway, wallSign } from "./sinking-docks-around-kit.js";

const YELLOW_PAINT = [0.8, 0.66, 0.06];

/* ------------------------------------------------------------------ */
/* Kemphaan 03                                                          */
/* ------------------------------------------------------------------ */

// The low deck with the prow, and the red block that leans over it.
function buildKemphaanDeck(rig) {
  const { yard, random } = rig;
  const deck = KEMPHAAN_DECK;
  const outline = [[-34, -104], [-14, -112], [58, -112], [58, -74], [-12, -74], [-34, -88]];
  hull(rig, outline, deck, { depth: 7, inset: 4.6, look: LOOKS.dark, belt: 0.8, ports: false, edge: LOOKS.steel });
  const slope = 4.6 / 7;
  sign(rig, [4, -74 - slope * 5.2], [30, -74 - slope * 5.2], deck - 6.4, deck - 2.4, HIGH_SIGNS.kemphaan, WHITE_PAINT, -slope * 4);
  sign(rig, [34, -112 + slope * 5.2], [8, -112 + slope * 5.2], deck - 6.4, deck - 2.4, HIGH_SIGNS.kemphaan, WHITE_PAINT, -slope * 4);
  sign(rig, [58 - slope * 5.2, -80], [58 - slope * 5.2, -104], deck - 6.4, deck - 2.4, HIGH_SIGNS.kemphaan, WHITE_PAINT, -slope * 4);
  railRound(rig, outline, deck, LOOKS.steel, (x, z) => { return x < -14 && z > -94; });
  crates(rig, -18, deck, -84, 8, 5);
  crates(rig, -24, deck, -98, 6, 4);
  reel(rig, -10, deck, -79, 1.2, 0.3);
  canister(rig, -26, deck, -90, 0.55, 2.6, 0.9, LOOKS.yellow);
  pipeRun(rig, [[-30, deck + 0.4, -100], [-12, deck + 0.4, -106], [2, deck + 0.4, -106]], 0.3, LOOKS.steel);

  // The red block: a house on its side, with a passage right through it.
  const block = [[-8, -107], [22, -107], [22, -80], [-8, -80]];
  house(rig, block, deck, deck + 9, 2.2, LOOKS.crimson, {
    holes: [
      { side: "w", from: -98, to: -90, bottom: deck, top: deck + 5.6 }, { side: "e", from: -97, to: -91, bottom: deck, top: deck + 4.6 },
      { side: "s", from: 9, to: 12, bottom: deck, top: deck + 3 },
    ],
    thick: 0.5, floor: LOOKS.floor, roof: tinted(LOOKS.crimson, 0.8, 0.8, 0.8), rim: LOOKS.iron,
  });
  const south = { side: "s", at: -80, foot: deck, top: deck + 9, lean: 2.2 };
  wallSign(rig, south, -5.4, -1.2, deck + 3.6, deck + 7.6, LOW_SIGNS.diamond, YELLOW_PAINT);
  wallSign(rig, south, -5.8, 3.2, deck + 1.5, deck + 3, HIGH_SIGNS.kemphaan, WHITE_PAINT);
  wallSign(rig, south, 14, 20, deck + 2.4, deck + 6.6, LOW_SIGNS.three, WHITE_PAINT);
  for (let x = 4; x < 20; x += 4.4) {
    yard.bar([x, deck + 0.1, -79.9], [x, deck + 9, -82.1], 0.36, 0.3, LOOKS.steel, 0.04);
  }
  for (const z of [-103, -94, -85]) {
    strip(rig, [-2, deck + 8, z], [18, deck + 8, z], tinted(LOOKS.lamp, 1, 0.8, 0.5), 7);
  }
  crates(rig, 2, deck, -103, 7, 3);
  crates(rig, 16, deck, -86, 6, 3);
  terminal(rig, 6, deck, -81.6, -Math.PI / 2, 1.1);
  tank(rig, 17, -103, deck, deck + 6, 1.8, LOOKS.yellow);
  walkway(rig, [-5, deck + 5.2, -104], [19, deck + 5.2, -104], 1.8, true);
  stairs(rig, [4, deck, -101], [12, deck + 5.2, -102.4], 1.3);

  // White silos with dark feet beside it.
  for (const [x, z, tall] of [[-13, -106, 13], [-13, -101.4, 12.4], [-17.4, -104, 11.6]]) {
    tank(rig, x, z, deck, deck + tall, 2, LOOKS.white, { foot: LOOKS.dark, footShare: 0.3, legs: 0.6 });
    ladder(rig, x + 2.2, z, deck, deck + tall + 0.8, [1, 0]);
  }
  walkway(rig, [-13, deck + 9, -98.6], [-13, deck + 9, -108.6], 1.4, true);
  crate(rig, -7 + random(), deck, -76.6, 3, 2.4, 2.6, 0, [0.9, 1, 0.9]);
}

// The upper deck that hangs far out over the lower one, with the red "03" tower, the grey
// silos and the big dish.
function buildKemphaanTop(rig) {
  const { yard } = rig;
  const [low, deck] = [KEMPHAAN_DECK, KEMPHAAN_DECK + 16];
  // What carries it: a wide grey house with an open hall.
  const base = [[25, -110], [56, -110], [56, -76], [25, -76]];
  house(rig, base, low, deck - 4.2, -0.8, LOOKS.dull, {
    holes: [
      { side: "w", from: -98, to: -88, bottom: low, top: low + 7.4 }, { side: "e", from: -100, to: -86, bottom: low, top: low + 7.4 },
      { side: "s", from: 30, to: 48, bottom: low + 3, top: low + 6 }, { side: "n", from: 30, to: 48, bottom: low + 3, top: low + 6 },
    ],
    thick: 0.6, floor: LOOKS.floor, roof: LOOKS.iron,
  });
  for (const z of [-104, -93, -82]) {
    strip(rig, [30, deck - 5, z], [51, deck - 5, z], LOOKS.lamp, 8);
  }
  crates(rig, 34, low, -104, 9, 4);
  crates(rig, 48, low, -80, 6, 3);
  tank(rig, 50, -105, low, low + 8.6, 2.6, LOOKS.teal);
  walkway(rig, [27.6, low + 6.4, -78.4], [53.4, low + 6.4, -78.4], 1.9, true);
  stairs(rig, [36, low, -80.6], [46.6, low + 6.4, -80.4], 1.4);

  const outline = [[-2, -98], [8, -108], [58, -110], [62, -98], [60, -74], [14, -72]];
  hull(rig, outline, deck, { depth: 3.6, inset: 6.5, look: LOOKS.dark, belt: 0.6, ports: false });
  railRound(rig, outline, deck, LOOKS.steel);
  // Struts from the lower deck to its overhang.
  for (const [x, z] of [[9, -101], [15, -78]]) {
    yard.bar([24, low + 9.4, z], [x, deck - 4.2, z], 0.7, 0.7, LOOKS.iron, 0.08);
  }

  // The red tower: half crimson, half white, with a room on top.
  const tower = roundedBox(12, -100, 27, -84, 1.4, rig.level + 1);
  const top = deck + 17;
  house(rig, tower, deck, top, 0.5, LOOKS.crimson, {
    holes: [
      { side: "e", from: -95, to: -91.4, bottom: deck, top: deck + 3.4 }, { side: "w", from: -97, to: -87, bottom: deck + 12.4, top: deck + 14.6 },
      { side: "n", from: 14.6, to: 24.4, bottom: deck + 12.4, top: deck + 14.6 },
    ],
    thick: 0.4, floor: LOOKS.floor, rim: LOOKS.steel,
  });
  const south = { side: "s", at: -84, foot: deck, top, lean: 0.5 };
  wallSign(rig, south, 13.4, 19.4, deck + 9.4, deck + 14.4, LOW_SIGNS.three, WHITE_PAINT);
  wallSign(rig, { side: "w", at: 12, foot: deck, top, lean: 0.5 }, -98, -92, deck + 4.6, deck + 9.6, LOW_SIGNS.three, WHITE_PAINT);
  const white = roundedBox(20.4, -101, 34, -83.2, 1.4, rig.level + 1);
  house(rig, white, deck, top - 1.4, 0.4, LOOKS.white, { rim: LOOKS.steel, holes: [{ side: "s", from: 28, to: 30.6, bottom: deck, top: deck + 3.2 }, { side: "e", from: -96, to: -90, bottom: deck, top: deck + 4 }], thick: 0.4, floor: LOOKS.floor });
  wallSign(rig, { side: "s", at: -83.2, foot: deck, top: top - 1.4, lean: 0.4 }, 23.4, 27.4, deck + 2.6, deck + 7, LOW_SIGNS.letter, RED_PAINT);
  for (const height of [deck + 6, deck + 11]) {
    yard.level(widened(tower, -0.9), height, LOOKS.floor);
    yard.level(widened(tower, -0.9), height - 0.25, LOOKS.under, true);
  }
  strip(rig, [15, deck + 16, -92], [19, deck + 16, -92], LOOKS.coldLamp, 4);
  terminal(rig, 14, deck + 11, -92, 0, 1.1);
  terminal(rig, 14, deck + 11, -95, 0, 1.1);
  strip(rig, [23, deck + 9, -92], [32, deck + 9, -92], LOOKS.lamp, 0);
  crates(rig, 27, deck, -97, 4, 2);
  mast(rig, 15, -97, top, 13, 1.5, 6);
  mast(rig, 24.4, -86.6, top, 9, 1.2, 4);
  clutter(rig, [14, -98, 25, -86], top, 7);
  // The bent duct on its corner.
  pipeRun(rig, [[27.6, deck + 15, -82.4], [27.6, deck + 9, -82.4], [30.4, deck + 7.4, -82.4], [30.4, deck, -82.4]], 0.9, LOOKS.dull);

  // Grey silos in a row and the dish in front of them.
  for (let index = 0; index < 5; index += 1) {
    const x = 38.4 + index * 4.6;
    tank(rig, x, -101 + (index % 2) * 1.6, deck, deck + 13 + (index % 3), 2, LOOKS.dull, { foot: tinted(LOOKS.dull, 0.7, 0.72, 0.7), legs: 1 });
    pipeRun(rig, [[x, deck + 13.6 + (index % 3), -101 + (index % 2) * 1.6], [x, deck + 16.4, -101], [x + 0.8, deck + 16.4, -101]], 0.2, LOOKS.iron);
  }
  walkway(rig, [37, deck + 9.4, -97.6], [59, deck + 9.4, -97.6], 1.6, true);
  house(rig, [[36, -92], [47, -92], [47, -79], [36, -79]], deck, deck + 5, 0.4, LOOKS.crimson, { rim: LOOKS.iron, roof: LOOKS.dark, holes: [{ side: "w", from: -88, to: -85, bottom: deck, top: deck + 3 }, { side: "e", from: -90, to: -82, bottom: deck, top: deck + 3.4 }], thick: 0.4, floor: LOOKS.floor });
  strip(rig, [38, deck + 4.4, -85], [45, deck + 4.4, -85], LOOKS.lamp, 0);
  yard.turned([41.4, -85.4], [[2.4, deck + 5], [2, deck + 7.2], [1.2, deck + 7.6], [1, deck + 9.6]], 16, LOOKS.steel);
  dish(rig, [41, deck + 12, -84.6], 6.4, 2.2, 0.55);
  crates(rig, 53, deck, -84, 6, 3.4);
  crates(rig, 6, deck, -98, 4, 2.4);
  radome(rig, 54, deck, -78, 1.8);
}

/* ------------------------------------------------------------------ */
/* Poelruiter 01                                                        */
/* ------------------------------------------------------------------ */

// The deck of big plates that have come loose, some of them tipped up.
function buildBrokenDeck(rig, deck) {
  const { yard, random, cut } = rig;
  for (let row = 0; row < 7; row += 1) {
    for (let column = 0; column < 11; column += 1) {
      if (random() < 0.24) {
        continue;
      }
      const [wide, deep] = [6 + random() * 0.8, 5.4 + random() * 0.8];
      const [x, z] = [-13 + column * 6.4 + random() * 0.8, -209 + row * 5.9 + random() * 0.6];
      if (x + wide > 52 || (x > -7 && x < 21 && z < -186)) {
        continue;
      }
      const lift = [];
      for (let corner = 0; corner < 4; corner += 1) {
        lift.push(deck + 0.08 + random() * random() * 0.6);
      }
      const places = [[x, lift[0], z + deep], [x + wide, lift[1], z + deep], [x + wide, lift[2], z], [x, lift[3], z]];
      const shade = 0.86 + random() * 0.24;
      yard.face(places, tinted(LOOKS.deck, shade, shade, shade));
      for (let edge = 0; edge < 4; edge += 1) {
        const [from, to] = [places[edge], places[(edge + 1) % 4]];
        yard.face([[from[0], deck - 0.1, from[2]], [to[0], deck - 0.1, to[2]], to, from], LOOKS.iron);
      }
      if (random() < 0.16) {
        const [middleX, middleZ] = [x + wide * 0.5, z + deep * 0.5];
        cut.picture([[middleX - 1, lift[0] + 0.12, middleZ + 0.5], [middleX + 1, lift[1] + 0.12, middleZ + 0.5], [middleX + 1, lift[2] + 0.12, middleZ - 0.5], [middleX - 1, lift[3] + 0.12, middleZ - 0.5]], { sheet: LOW_SIGNS.hazard.sheet, tile: 1, colour: YELLOW_PAINT }, LOW_SIGNS.hazard.box);
      }
    }
  }
}

function buildPoelruiter(rig) {
  const { yard, random } = rig;
  const deck = POELRUITER_DECK;
  const outline = [[-15, -202], [-5, -212], [47, -212], [54, -204], [54, -174], [47, -168], [-9, -168], [-15, -176]];
  hull(rig, outline, deck, { depth: 9, inset: 4.6, look: LOOKS.dark, belt: 1.4, ports: true });
  const slope = 4.6 / 9;
  sign(rig, [-7, -168 - slope * 8.4], [35, -168 - slope * 8.4], deck - 9.2, deck - 3.2, HIGH_SIGNS.poelruiter, WHITE_PAINT, -slope * 6);
  sign(rig, [37, -168 - slope * 8.4], [45, -168 - slope * 8.4], deck - 9.2, deck - 7.6, HIGH_SIGNS.register, WHITE_PAINT, -slope * 1.6);
  sign(rig, [-15 + slope * 8.4, -200], [-15 + slope * 8.4, -178], deck - 9.2, deck - 5, HIGH_SIGNS.poelruiter, WHITE_PAINT, -slope * 4.2);
  sign(rig, [43, -212 + slope * 8.4], [1, -212 + slope * 8.4], deck - 9.2, deck - 3.2, HIGH_SIGNS.poelruiter, WHITE_PAINT, -slope * 6);
  buildBrokenDeck(rig, deck);
  railRound(rig, outline, deck, LOOKS.steel, () => { return random() < 0.4; });
  // The low truss that stands along the rim.
  truss(rig, [-9, deck + 1.1, -168.6], [47, deck + 1.1, -168.6], 1, LOOKS.steel, 1.6);
  truss(rig, [53.4, deck + 1.1, -174], [53.4, deck + 1.1, -204], 1, LOOKS.steel, 1.6);
  // Platforms of mesh that hang from the hull.
  for (const x of [3, 25]) {
    walkway(rig, [x, deck - 7.6, -170], [x + 9, deck - 7.6, -170], 2.6, true);
    for (const end of [x + 0.4, x + 8.6]) {
      yard.bar([end, deck - 7.6, -169], [end, deck - 1.8, -168.2], 0.16, 0.16, LOOKS.steel);
    }
  }

  // The white house, tipped over a little: open underneath, with a tall dark gap and
  // the red A on its front.
  const foot = deck + 3;
  const top = foot + 15.5;
  const box = [[-5, -206], [20, -206], [20, -188], [-5, -188]];
  yard.block(widened(box, -1.6), deck, foot, LOOKS.iron, LOOKS.iron);
  yard.block(widened(box, 0.5), foot - 0.7, foot, LOOKS.steel, LOOKS.floor, true);
  const lean = 3.4;
  house(rig, box, foot, top, lean, LOOKS.white, {
    holes: [
      { side: "s", from: 0.4, to: 4, bottom: foot + 2.6, top: foot + 12 }, { side: "e", from: -201, to: -195, bottom: foot, top: foot + 5 },
      { side: "n", from: 3, to: 12, bottom: foot + 3, top: foot + 6 },
    ],
    thick: 0.5, floor: LOOKS.floor, rim: LOOKS.dark,
  });
  band(rig, box, foot + 0.3, foot + 1.9, foot, top, lean, tinted(LOOKS.redSteel, 1.3, 1, 1), 0.05);
  const south = { side: "s", at: -188, foot, top, lean };
  wallSign(rig, south, 7.4, 14.4, foot + 4.6, foot + 12.4, LOW_SIGNS.letter, RED_PAINT);
  wallSign(rig, south, 6, 18, foot + 2.5, foot + 4.2, HIGH_SIGNS.poelruiter, BLACK_PAINT);
  wallSign(rig, { side: "w", at: -5, foot, top, lean }, -203, -192, foot + 5, foot + 7, HIGH_SIGNS.poelruiter, BLACK_PAINT);
  yard.bar([4.6, foot + 10, -189.6], [9.6, foot + 7.6, -187.4], 0.34, 0.34, LOOKS.iron, 0.03);
  strip(rig, [-1, foot - 0.9, -187.4], [7, foot - 0.9, -187.4], LOOKS.lamp, 6);
  strip(rig, [9, foot - 0.9, -187.4], [17, foot - 0.9, -187.4], LOOKS.lamp, 6);
  strip(rig, [1, top - 1.2, -197], [14, top - 1.2, -197], LOOKS.lamp, 7);
  strip(rig, [1, foot + 6.6, -203], [14, foot + 6.6, -203], LOOKS.coldLamp, 0);
  walkway(rig, [-2, foot + 7, -202.6], [17, foot + 7, -202.6], 2.4, true);
  stairs(rig, [2, foot, -200], [12, foot + 7, -200.6], 1.4);
  terminal(rig, -1, foot, -196, 0, 1.2);
  crates(rig, 13, foot, -191.6, 5, 2.2);
  tank(rig, 16, -203, foot, foot + 5, 1.4, LOOKS.crimson);
  clutter(rig, [1, -200, 14, -194], top, 6);
  radome(rig, 6, top, -196, 2.1);
  radome(rig, 11, top, -197.4, 1.9);
  railRound(rig, widened(box, -lean - 0.2), top, LOOKS.steel);
  rig.lamps.push({ at: [0, top + 2, -193], colour: "#ff3a20", size: 0.8, blink: 1.3 });
  stairs(rig, [25, deck + 0.3, -198], [20.8, foot, -198], 1.6);

  // The striped container and what else lies about.
  crate(rig, 39, deck + 0.3, -178, 9, 4.6, 4.4, -0.35, [0.9, 1, 1]);
  sign(rig, [34.2, -174.2], [42.6, -177.3], deck + 0.8, deck + 4.4, LOW_SIGNS.hazard, [0.8, 0.42, 0.04]);
  crates(rig, -5, deck + 0.3, -178, 7, 4);
  crates(rig, 31, deck + 0.3, -206, 8, 5);
  pipeRun(rig, [[-13.4, deck + 0.9, -184], [-13.2, deck + 0.9, -196], [-11, deck + 0.9, -204]], 0.8, LOOKS.rust);
  house(rig, roundedBox(29, -196, 47, -184, 1.4, rig.level + 1), deck, deck + 9.4, 0.7, LOOKS.white, {
    holes: [{ side: "w", from: -192, to: -188, bottom: deck, top: deck + 4.4 }, { side: "e", from: -193, to: -187, bottom: deck, top: deck + 4.4 }, { side: "s", from: 32, to: 44, bottom: deck + 5.6, top: deck + 7.6 }],
    thick: 0.4, floor: LOOKS.floor, rim: LOOKS.steel,
  });
  strip(rig, [32, deck + 8.6, -190], [44, deck + 8.6, -190], LOOKS.lamp, 7);
  wallSign(rig, { side: "s", at: -184, foot: deck, top: deck + 9.4, lean: 0.7 }, 32, 37, deck + 1.4, deck + 5, LOW_SIGNS.one, BLACK_PAINT);
  terminal(rig, 41, deck, -194.6, Math.PI / 2, 1);
  crates(rig, 37, deck, -192.4, 4, 2);
  clutter(rig, [31, -194, 45, -186], deck + 9.4, 9);
  mast(rig, 43, -192.6, deck + 9.4, 14, 1.6, 6);
  rail(rig, [[-11, deck + 0.2, -186], [-11, deck + 0.2, -178]]);
}

export async function buildNorth(rig, breathe) {
  const { yard } = rig;
  yard.shiftBy(0.13);
  buildKemphaanDeck(rig);
  await breathe();
  yard.shiftBy(0.39);
  buildKemphaanTop(rig);
  const foot = KEMPHAAN_DECK - 8.2;
  const kemphaan = [[-6, -100], [-6, -84], [24, -103], [24, -83], [48, -103], [48, -83]];
  for (const [x, z] of kemphaan) {
    leg(rig, x, z, foot + 0.3, 2.9);
  }
  crossPipe(rig, kemphaan[0], kemphaan[1], 7, 1, false);
  crossPipe(rig, kemphaan[1], kemphaan[3], 7, 1, true);
  crossPipe(rig, kemphaan[0], kemphaan[2], 7, 1, false);
  crossPipe(rig, kemphaan[3], kemphaan[5], 7, 1, true);
  crossPipe(rig, kemphaan[4], kemphaan[5], 7, 1, false);
  for (const [x, z] of [[8, -93], [36, -93]]) {
    strip(rig, [x - 3, foot - 0.7, z], [x + 3, foot - 0.7, z], LOOKS.lamp, 9);
  }
  pipeRun(rig, [[-10, foot - 0.9, -88], [50, foot - 0.9, -88]], 0.6, LOOKS.rust);
  walkway(rig, [-2, foot - 4, -93], [46, foot - 4, -93], 2.2, true);
  for (let x = -1; x <= 45; x += 9.2) {
    yard.bar([x, foot - 4, -94], [x, foot, -94], 0.16, 0.16, LOOKS.steel);
    yard.bar([x, foot - 4, -92], [x, foot, -92], 0.16, 0.16, LOOKS.steel);
  }
  await breathe();

  yard.shiftBy(0.71);
  buildPoelruiter(rig);
  const floor = POELRUITER_DECK - 10.85;
  const poelruiter = [[-3, -200], [-3, -180], [21, -200], [21, -180], [43, -200], [43, -180]];
  for (const [x, z] of poelruiter) {
    leg(rig, x, z, floor + 0.3, 3);
  }
  crossPipe(rig, poelruiter[0], poelruiter[1], 6.6, 1.1, true);
  crossPipe(rig, poelruiter[1], poelruiter[3], 6.6, 1.1, false);
  crossPipe(rig, poelruiter[3], poelruiter[5], 6.6, 1.1, true);
  crossPipe(rig, poelruiter[2], poelruiter[4], 6.6, 1.1, false);
  for (const x of [9, 33]) {
    strip(rig, [x - 3, floor - 0.7, -190], [x + 3, floor - 0.7, -190], LOOKS.lamp, 9);
  }
  await breathe();

  // A mesh bridge from the Stormvogel's block to the Kemphaan, sagging, on ropes.
  const bridge = [[46, 21.6, -31], [44, 20.4, -44], [43, 20.8, -58], [42, 23.6, -73]];
  for (let part = 0; part < 3; part += 1) {
    walkway(rig, bridge[part], bridge[part + 1], 2.4, true);
  }
  for (const side of [-1.6, 1.6]) {
    yard.pipe([[46 + side, 27, -31], [44 + side, 23, -44], [43 + side, 23.2, -58], [42 + side, 28, -73]], 0.09, 6, LOOKS.iron);
  }
  yard.shiftBy(0);
}

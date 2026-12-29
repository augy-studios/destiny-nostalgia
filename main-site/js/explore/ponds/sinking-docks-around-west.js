// Explore: the orange town with the big dish in the north-west of the Sinking Docks, and
// the teal rig with the round tank that stands far off in the haze of the north.

import { widened } from "./midtown-around-shapes.js";
import { ORANGE_DECK, TEAL_DECK, roundedBox } from "./sinking-docks-around-plan.js";
import { HIGH_SIGNS, LOOKS, LOW_SIGNS, WHITE_PAINT, band, clutter, crates, crossPipe, dish, house, hull, ladder, leg, mast, pipeRun, radome, railRound, reel, stairs, strip, tank, terminal, tinted, truss, walkway, wallSign } from "./sinking-docks-around-kit.js";
import { placedRig } from "./sinking-docks-around-frame.js";

const CRIMSON_PAINT = [0.42, 0.05, 0.06];

/* ------------------------------------------------------------------ */
/* The orange town                                                      */
/* ------------------------------------------------------------------ */

// One block of the town: a grey foot with a doorway right through it, and on top an
// orange block that leans in, with a white belt, a teal line and round holes in it.
function buildBlock(rig, box, bottom, middle, top, number, options = {}) {
  const { yard } = rig;
  const [fromX, fromZ, toX, toZ] = box;
  const { hasRoom = true, lean = 1.1 } = options;
  const middleX = (fromX + toX) / 2;
  const middleZ = (fromZ + toZ) / 2;
  const outline = roundedBox(fromX, fromZ, toX, toZ, 0.9, rig.level + 1);
  house(rig, widened(outline, -0.9), bottom, middle, 0, LOOKS.dull, {
    holes: [
      { side: "s", from: middleX - 2.2, to: middleX + 2.2, bottom, top: bottom + 4 }, { side: "n", from: middleX - 2.2, to: middleX + 2.2, bottom, top: bottom + 4 },
      { side: "w", from: middleZ - 1.6, to: middleZ + 1.6, bottom, top: bottom + 3.4 },
    ],
    thick: 0.4, floor: LOOKS.floor, roof: null,
  });
  strip(rig, [middleX - 2, middle - 0.7, middleZ], [middleX + 2, middle - 0.7, middleZ], tinted(LOOKS.lamp, 1, 0.82, 0.5), 6);
  const holes = [];
  // The window stops short of the big number.
  let windowEnd = toX - 2.4;
  if (top - middle > 8) {
    windowEnd = toX - 7.4;
  }
  if (hasRoom) {
    holes.push({ side: "s", from: fromX + 2, to: windowEnd, bottom: middle + 3.4, top: middle + 5.6 }, { side: "n", from: fromX + 2.4, to: toX - 2.4, bottom: middle + 3.4, top: middle + 5.6 }, { side: "w", from: middleZ - 1.4, to: middleZ + 1.4, bottom: middle, top: middle + 2.8 });
  }
  yard.level(widened(outline, 0.3), middle - 0.3, LOOKS.under, true);
  yard.sides(widened(outline, 0.3), middle - 0.3, middle, LOOKS.iron);
  house(rig, outline, middle, top, lean, LOOKS.orange, { holes, thick: 0.4, floor: LOOKS.floor, rim: LOOKS.steel, roof: tinted(LOOKS.dull, 1, 0.96, 0.86) });
  band(rig, outline, middle + 0.05, middle + 2.2, middle, top, lean, LOOKS.white, 0.2);
  band(rig, outline, middle + 2.2, middle + 2.55, middle, top, lean, LOOKS.teal, 0.24);
  band(rig, outline, top - 0.9, top - 0.3, middle, top, lean, LOOKS.dark, 0.2);
  strip(rig, [middleX - 2, top - 0.8, middleZ], [middleX + 2, top - 0.8, middleZ], LOOKS.lamp, 0);
  let area = LOW_SIGNS.one;
  if (number === 2) {
    area = LOW_SIGNS.two;
  }
  if (number === 3) {
    area = LOW_SIGNS.three;
  }
  wallSign(rig, { side: "s", at: toZ + 0.32, foot: middle, top, lean }, fromX + 1.4, fromX + 3.4, middle + 0.4, middle + 1.9, area, CRIMSON_PAINT);
  if (top - middle > 8) {
    wallSign(rig, { side: "s", at: toZ + 0.1, foot: middle, top, lean }, toX - 6.6, toX - 2, top - 5.4, top - 1.8, area, WHITE_PAINT);
    wallSign(rig, { side: "e", at: toX, foot: middle, top, lean }, toZ - 1.6, toZ - 6, top - 5.4, top - 1.8, area, WHITE_PAINT);
  }
  // Portholes: dark plugs with a rim.
  for (let row = 0; row < 2; row += 1) {
    for (let index = 0; index < 4; index += 1) {
      const x = fromX + 3 + index * 1.7;
      const y = top - 2.4 - row * 1.8;
      if (y < middle + 6.4) {
        continue;
      }
      const z = toZ - lean * (y - middle) / (top - middle);
      yard.pipe([[x, y, z - 0.1], [x, y, z + 0.18]], 0.55, 10, LOOKS.iron, true);
    }
  }
  clutter(rig, [fromX + 2, fromZ + 2, toX - 2, toZ - 2], top, Math.round((toX - fromX) * 0.5));
}

function buildOrangeTown(rig) {
  const { yard } = rig;
  const deck = ORANGE_DECK;
  const outline = [[-134, -198], [-62, -198], [-55, -190], [-55, -154], [-62, -146], [-120, -146], [-134, -156]];
  hull(rig, outline, deck, { depth: 6.4, inset: 2, look: LOOKS.dark, belt: 1.2, ports: true });
  railRound(rig, outline, deck, LOOKS.steel, (x, z) => { return z > -148 && x < -84 && x > -92; });
  // West to east; the tallest carries the dish.
  buildBlock(rig, [-131, -194, -112, -178], deck, deck + 6, deck + 19, 1, { lean: 1.6 });
  buildBlock(rig, [-129, -172, -113, -158], deck, deck + 5, deck + 13.4, 2);
  buildBlock(rig, [-107, -190, -92, -174], deck, deck + 7, deck + 17, 3, { lean: 0.8 });
  buildBlock(rig, [-86, -194, -68, -180], deck, deck + 5, deck + 12.6, 2);
  buildBlock(rig, [-70, -172, -57.6, -158], deck, deck + 5.4, deck + 15, 1);
  // Teal pillars between them.
  for (const [x, z, tall] of [[-109.4, -182, 21], [-89.6, -185, 19], [-109.6, -165, 14]]) {
    yard.block(roundedBox(x - 1.8, z - 3, x + 1.8, z + 3, 0.8, 2), deck, deck + tall, LOOKS.teal, LOOKS.dull);
    rig.shade.push({ outline: roundedBox(x - 1.8, z - 3, x + 1.8, z + 3, 0.8, 1), top: deck + tall });
  }
  yard.turned([-121, -186], [[3, deck + 19], [2.6, deck + 21.4], [1.6, deck + 22], [1.3, deck + 24.4]], 16, LOOKS.steel);
  dish(rig, [-120.6, deck + 27.6, -185.4], 7, 1.1, 0.42);
  // A high mesh deck joins the roofs, with stairs down.
  walkway(rig, [-113, deck + 5.6, -176], [-90, deck + 5.6, -172], 2.6, true);
  walkway(rig, [-90, deck + 5.6, -172], [-70, deck + 5.6, -166], 2.6, true);
  stairs(rig, [-84, deck, -164.4], [-93, deck + 5.6, -169.4], 1.6);
  for (const [x, z] of [[-106, -174.8], [-98, -173.4], [-80, -169]]) {
    yard.bar([x, deck, z], [x, deck + 5.4, z], 0.4, 0.4, LOOKS.iron, 0.05);
  }
  strip(rig, [-108, deck + 5.1, -174], [-96, deck + 5.1, -172], LOOKS.lamp, 6);
  strip(rig, [-86, deck + 5.1, -170], [-74, deck + 5.1, -166.4], LOOKS.lamp, 6);
  // The square below it.
  crates(rig, -100, deck, -156, 14, 8);
  crates(rig, -78, deck, -153, 8, 5);
  crates(rig, -103, deck, -170, 5, 3);
  reel(rig, -90, deck, -152, 1.3, 0.6);
  tank(rig, -83, -176, deck, deck + 8.6, 2.2, LOOKS.dark, { legs: 0.8 });
  tank(rig, -78, -176, deck, deck + 8.6, 2.2, LOOKS.dark, { legs: 0.8 });
  tank(rig, -60, -178, deck, deck + 10, 2.4, LOOKS.white, { foot: LOOKS.dark, legs: 0.6 });
  tank(rig, -60, -184, deck, deck + 10, 2.4, LOOKS.white, { foot: LOOKS.dark, legs: 0.6 });
  pipeRun(rig, [[-112, deck + 4, -157], [-104, deck + 4, -157], [-104, deck + 0.5, -157], [-104, deck + 0.5, -149]], 0.55, LOOKS.dull);
  pipeRun(rig, [[-92, deck + 3.6, -190], [-86.6, deck + 3.6, -190]], 0.6, LOOKS.teal);
  terminal(rig, -111, deck, -167, 0, 1.2);
  mast(rig, -96, -186, deck + 17, 16, 1.7, 7);
  mast(rig, -73, -190, deck + 12.6, 13, 1.5, 6);
  mast(rig, -131, -152, deck, 26, 1.9, 7);
  radome(rig, -103, deck + 17, -178, 1.7);
  radome(rig, -99, deck + 17, -178, 1.3);
  radome(rig, -62, deck + 15, -165, 1.9);
  // Red cranes that reach out from the walls.
  truss(rig, [-131, deck + 13, -186], [-141, deck + 15.4, -183], 1, LOOKS.redSteel, 1.4);
  truss(rig, [-100, deck + 11, -174], [-100, deck + 13, -165], 1, LOOKS.redSteel, 1.4);
  for (const [x, z] of [[-131, -186], [-57.6, -166]]) {
    rig.lamps.push({ at: [x, deck + 16, z], colour: "#fff3cf", size: 1.6, blink: 0 });
  }
  const legs = [[-124, -188], [-124, -160], [-96, -188], [-96, -158], [-68, -188], [-68, -158]];
  const foot = deck - 8.05;
  for (const [x, z] of legs) {
    leg(rig, x, z, foot + 0.3, 2.7);
  }
  crossPipe(rig, legs[1], legs[3], 7, 0.9, true);
  crossPipe(rig, legs[3], legs[5], 7, 0.9, false);
  crossPipe(rig, legs[0], legs[1], 7, 0.9, false);
  crossPipe(rig, legs[4], legs[5], 7, 0.9, true);
  for (const x of [-110, -82]) {
    strip(rig, [x - 3, foot - 0.7, -173], [x + 3, foot - 0.7, -173], LOOKS.lamp, 9);
  }
  walkway(rig, [-120, foot - 4, -174], [-72, foot - 4, -174], 2.2, true);
  for (let x = -119; x <= -73; x += 9.2) {
    yard.bar([x, foot - 4, -175], [x, foot, -175], 0.16, 0.16, LOOKS.steel);
    yard.bar([x, foot - 4, -173], [x, foot, -173], 0.16, 0.16, LOOKS.steel);
  }
}

/* ------------------------------------------------------------------ */
/* The teal rig                                                         */
/* ------------------------------------------------------------------ */

// The teal rig: a slab with open bays, a grey house and the round tank.
function buildTealRig(rig) {
  const { yard } = rig;
  const deck = TEAL_DECK;
  const outline = [[-104, -86], [-98, -92], [-56, -92], [-50, -86], [-50, -44], [-56, -38], [-98, -38], [-104, -44]];
  hull(rig, outline, deck, { depth: 5.4, inset: 2.6, look: LOOKS.dull, belt: 1, ports: false });
  railRound(rig, outline, deck, LOOKS.steel);
  const box = [[-98, -82], [-56, -82], [-56, -52], [-98, -52]];
  const top = deck + 11.6;
  house(rig, box, deck, top, 2.4, LOOKS.teal, {
    holes: [
      { side: "s", from: -90, to: -76, bottom: deck + 1.2, top: deck + 5.2 }, { side: "s", from: -90, to: -76, bottom: deck + 6.2, top: deck + 9.6 },
      { side: "s", from: -66, to: -60, bottom: deck, top: deck + 4 }, { side: "e", from: -78, to: -58, bottom: deck + 1.2, top: deck + 6.4 },
      { side: "w", from: -76, to: -66, bottom: deck, top: deck + 6 }, { side: "n", from: -84, to: -70, bottom: deck, top: deck + 6.4 },
    ],
    thick: 0.6, floor: LOOKS.floor, rim: LOOKS.steel, roof: LOOKS.deck,
  });
  band(rig, box, deck + 10.4, deck + 11, deck, top, 2.4, LOOKS.white, 0.06);
  const south = { side: "s", at: -52, foot: deck, top, lean: 2.4 };
  wallSign(rig, south, -97, -91.6, deck + 6, deck + 7, HIGH_SIGNS.cargo, WHITE_PAINT);
  // The bays: an upper floor, beams, crates.
  yard.block([[-95, -72], [-59, -72], [-59, -54.4], [-95, -54.4]], deck + 5.4, deck + 5.8, LOOKS.floor, LOOKS.floor, true);
  for (let x = -90; x <= -62; x += 7) {
    yard.bar([x, deck, -57], [x, top - 0.4, -57], 0.5, 0.5, LOOKS.iron, 0.06);
    yard.bar([x, deck, -70], [x, top - 0.4, -70], 0.5, 0.5, LOOKS.iron, 0.06);
  }
  stairs(rig, [-72, deck, -75], [-84, deck + 5.7, -73.4], 1.6);
  railRound(rig, [[-95, -72], [-59, -72], [-59, -54.4], [-95, -54.4]], deck + 5.8, LOOKS.steel, (x, z) => { return z > -56 || x < -80; });
  crates(rig, -84, deck, -62, 9, 4);
  crates(rig, -66, deck, -66, 7, 4);
  crates(rig, -80, deck + 5.8, -62, 6, 4);
  terminal(rig, -93, deck + 5.8, -64, 0, 1.1);
  terminal(rig, -93, deck + 5.8, -61, 0, 1.1);
  for (const [x, z] of [[-88, -66], [-68, -66]]) {
    strip(rig, [x - 4, deck + 4.9, z], [x + 4, deck + 4.9, z], LOOKS.lamp, 7);
    strip(rig, [x - 4, top - 0.9, z], [x + 4, top - 0.9, z], LOOKS.coldLamp, 0);
  }
  // Lamps that throw cyan light up its walls.
  for (const [x, z] of [[-93, -49.4], [-74, -49.4], [-59, -49.4], [-53.4, -70]]) {
    yard.box([x, deck, z], 0.9, 0.5, 0.6, 0, LOOKS.iron, 0.06);
    yard.box([x, deck + 0.5, z], 0.7, 0.16, 0.4, 0, LOOKS.coldLamp);
    rig.lamps.push({ at: [x, deck + 0.8, z], colour: "#9ff4ff", size: 1.3, blink: 0 });
  }
  // The round tank on its own frame, white above and teal below.
  tank(rig, -76, -68, top, top + 17, 7.4, LOOKS.white, { foot: LOOKS.teal, footShare: 0.42, legs: 2.4 });
  for (const height of [top + 7, top + 12.6]) {
    yard.turned([-76, -68], [[7.4, height - 0.2], [8.5, height - 0.1], [8.5, height + 0.1], [7.4, height + 0.1]], 26, LOOKS.steel);
  }
  ladder(rig, -68.4, -68, top, top + 18, [1, 0]);
  truss(rig, [-92, top + 9, -62], [-84, top + 9, -65], 1.4, LOOKS.steel, 1.6);
  for (const x of [-92, -88]) {
    yard.bar([x, top, -62], [x, top + 9, -62], 0.4, 0.4, LOOKS.steel, 0.05);
  }
  clutter(rig, [-94, -78, -60, -57], top, 18);
  mast(rig, -62, -76, top, 12, 1.4, 5);
  radome(rig, -62, top, -60, 1.6);
  pipeRun(rig, [[-68, top + 1.4, -66], [-60, top + 1.4, -66], [-57.6, top - 0.6, -66], [-54.6, deck, -66]], 0.7, LOOKS.dull);
  // The grey house on its west side.
  house(rig, roundedBox(-103, -80, -98.4, -62, 0.6, 1), deck, deck + 8.4, 0, LOOKS.white, { rim: LOOKS.steel });
  const legs = [[-94, -82], [-94, -48], [-60, -82], [-60, -48]];
  for (const [x, z] of legs) {
    leg(rig, x, z, deck - 6.55, 3.3);
  }
  crossPipe(rig, legs[1], legs[3], 6.2, 1, true);
  crossPipe(rig, legs[0], legs[1], 6.2, 1, false);
  crossPipe(rig, legs[2], legs[3], 6.2, 1, true);
  strip(rig, [-82, deck - 7.4, -65], [-72, deck - 7.4, -65], LOOKS.lamp, 10);
}

export async function buildWest(base, breathe) {
  const { yard, cut } = base;
  yard.within("orange");
  cut.within("orange");
  yard.shiftBy(0.27);
  buildOrangeTown(base);
  await breathe();
  yard.within("north");
  cut.within("north");
  yard.shiftBy(0.09);
  buildTealRig(placedRig(base, { x: 73, z: -221, turn: 0 }));
  yard.shiftBy(0);
  yard.within(null);
  cut.within(null);
  await breathe();
}

// Explore: the rigs in the west of the Sinking Docks: the orange town with the big dish,
// and behind it the row under the Arcology: the orange block with the long A, two slim
// piers with a bridge between them, the teal rig with the round tank, and a small one.

import { widened } from "./midtown-around-shapes.js";
import { ORANGE_DECK, TEAL_DECK, roundedBox } from "./sinking-docks-around-plan.js";
import { HIGH_SIGNS, LOOKS, LOW_SIGNS, WHITE_PAINT, band, clutter, crates, crossPipe, dish, house, hull, ladder, leg, mast, pipeRun, radome, railRound, reel, sign, stairs, strip, tank, terminal, tinted, truss, walkway, wallSign } from "./sinking-docks-around-kit.js";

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
  band(rig, outline, middle + 0.05, middle + 2.2, middle, top, lean, LOOKS.white, 0.05);
  band(rig, outline, middle + 2.2, middle + 2.55, middle, top, lean, LOOKS.teal, 0.06);
  band(rig, outline, top - 0.9, top - 0.3, middle, top, lean, LOOKS.dark, 0.06);
  strip(rig, [middleX - 2, top - 0.8, middleZ], [middleX + 2, top - 0.8, middleZ], LOOKS.lamp, 0);
  let area = LOW_SIGNS.one;
  if (number === 2) {
    area = LOW_SIGNS.two;
  }
  if (number === 3) {
    area = LOW_SIGNS.three;
  }
  wallSign(rig, { side: "s", at: toZ, foot: middle, top, lean }, fromX + 1.4, fromX + 3.4, middle + 0.4, middle + 1.9, area, CRIMSON_PAINT);
  if (top - middle > 8) {
    wallSign(rig, { side: "s", at: toZ, foot: middle, top, lean }, toX - 6.6, toX - 2, top - 5.4, top - 1.8, area, WHITE_PAINT);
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
/* The row under the Arcology                                           */
/* ------------------------------------------------------------------ */

// The orange block with the long white A, lit from its roof's edge.
function buildLongA(rig) {
  const { yard } = rig;
  const deck = TEAL_DECK + 1;
  const outline = [[-222, -138], [-216, -144], [-172, -144], [-166, -138], [-166, -108], [-172, -102], [-216, -102], [-222, -108]];
  hull(rig, outline, deck, { depth: 6.4, inset: 3.6, look: LOOKS.dark, belt: 0.8, ports: true });
  railRound(rig, outline, deck, LOOKS.steel);
  const box = roundedBox(-214, -138, -176, -108, 2, rig.level + 1);
  const top = deck + 17;
  house(rig, box, deck, top, 1.8, LOOKS.orange, {
    holes: [
      { side: "e", from: -128, to: -119, bottom: deck, top: deck + 6 }, { side: "w", from: -128, to: -119, bottom: deck, top: deck + 6 },
      { side: "n", from: -204, to: -186, bottom: deck + 9, top: deck + 11.4 },
    ],
    thick: 0.5, floor: LOOKS.floor, rim: LOOKS.steel,
  });
  band(rig, box, deck + 0.05, deck + 2.4, deck, top, 1.8, LOOKS.white, 0.05);
  band(rig, box, top - 3, top - 2.7, deck, top, 1.8, LOOKS.dark, 0.07);
  band(rig, box, top - 2.2, top - 1.9, deck, top, 1.8, LOOKS.dark, 0.07);
  wallSign(rig, { side: "s", at: -108, foot: deck, top, lean: 1.8 }, -199, -190, deck + 5, deck + 13.6, LOW_SIGNS.letter, WHITE_PAINT);
  wallSign(rig, { side: "e", at: -176, foot: deck, top, lean: 1.8 }, -128.6, -136, deck + 6.6, deck + 13.6, LOW_SIGNS.letter, WHITE_PAINT);
  for (const x of [-210, -201, -188, -180]) {
    yard.box([x, top - 0.5, -105.6], 1.4, 0.4, 0.6, 0, tinted(LOOKS.lamp, 1, 0.75, 0.35));
    rig.lamps.push({ at: [x, top - 0.7, -105.6], colour: "#ffb457", size: 1.5, blink: 0 });
  }
  for (const z of [-131, -123, -115]) {
    strip(rig, [-208, top - 1, z], [-182, top - 1, z], tinted(LOOKS.lamp, 1, 0.8, 0.46), 9);
  }
  walkway(rig, [-211, deck + 7, -112], [-179, deck + 7, -112], 2.2, true);
  walkway(rig, [-211, deck + 7, -135], [-179, deck + 7, -135], 2.2, true);
  stairs(rig, [-200, deck, -114.4], [-188, deck + 7, -114.2], 1.5);
  crates(rig, -196, deck, -130, 13, 6);
  tank(rig, -208, -128, deck, deck + 9, 2.6, LOOKS.white);
  tank(rig, -183, -130, deck, deck + 9, 2.6, LOOKS.teal);
  clutter(rig, [-210, -134, -180, -112], top, 18);
  mast(rig, -205, -130, top, 14, 1.6, 6);
  mast(rig, -183, -116, top, 10, 1.2, 4);
  radome(rig, -194, top, -124, 2.2);
  rig.lamps.push({ at: [-186, top + 3, -110], colour: "#ff3a20", size: 1, blink: 1.5 });
  const legs = [[-210, -134], [-210, -112], [-178, -134], [-178, -112]];
  for (const [x, z] of legs) {
    leg(rig, x, z, deck - 7.35, 3);
  }
  crossPipe(rig, legs[1], legs[3], 6.4, 1, true);
  crossPipe(rig, legs[0], legs[1], 6.4, 1, false);
  crossPipe(rig, legs[2], legs[3], 6.4, 1, false);
  strip(rig, [-198, deck - 8.2, -123], [-190, deck - 8.2, -123], LOOKS.lamp, 10);
}

// Two slim piers: a pale shaft on a dark column each, and a bridge between them.
function buildPiers(rig) {
  const { yard } = rig;
  const deck = TEAL_DECK;
  for (const [x, z] of [[-118, -122], [-140, -112]]) {
    yard.block(roundedBox(x - 2, z - 2, x + 2, z + 2, 0.5, 1), -14, deck - 5, LOOKS.iron, LOOKS.iron);
    yard.block(roundedBox(x - 3, z - 3, x + 3, z + 3, 0.7, 2), deck - 7, deck + 11, LOOKS.white, LOOKS.dull, true);
    yard.block(roundedBox(x - 1.2, z + 3, x + 1.2, z + 4, 0.3, 1), deck - 3, deck + 12.6, LOOKS.dark, LOOKS.dark, true);
    yard.sides(roundedBox(x - 3.15, z - 3.15, x + 3.15, z + 3.15, 0.7, 2), deck + 6, deck + 6.7, LOOKS.iron);
    rig.shade.push({ outline: roundedBox(x - 3, z - 3, x + 3, z + 3, 0.7, 1), top: deck + 11 });
    ladder(rig, x - 3.2, z, deck, deck + 12, [-1, 0]);
    mast(rig, x + 1, z - 1, deck + 11, 8, 1, 3);
    clutter(rig, [x - 2, z - 2, x + 2, z + 2], deck + 11, 4);
    rig.legs.push({ x, z, radius: 2.4 });
  }
  walkway(rig, [-121, deck, -120.4], [-137, deck, -113.4], 2.6, true);
  truss(rig, [-121, deck - 0.4, -120.4], [-137, deck - 0.4, -113.4], 1.4, LOOKS.steel, 2);
  walkway(rig, [-143, deck, -112], [-166, deck + 0.8, -118], 2.4, true);
}

// The teal rig: a slab with open bays, a great "03", a grey house and the round tank.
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
  wallSign(rig, south, -73.4, -67, deck + 4.6, deck + 9.8, LOW_SIGNS.three, WHITE_PAINT);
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
  // A bridge of mesh to the Stormvogel's west rim.
  const bridge = [[-50, deck, -52], [-40, deck - 1.4, -42], [-28, deck - 0.8, -30], [-14.6, 21.8, -18]];
  for (let part = 0; part < 3; part += 1) {
    walkway(rig, bridge[part], bridge[part + 1], 2.4, true);
  }
}

// The small white rig at the end of the row.
function buildCabinRig(rig) {
  const deck = TEAL_DECK - 2;
  const outline = roundedBox(-206, -66, -166, -34, 5, 3);
  hull(rig, outline, deck, { depth: 5, inset: 2.6, look: LOOKS.dark, belt: 0.8, ports: true });
  railRound(rig, outline, deck, LOOKS.steel);
  const box = roundedBox(-198, -60, -174, -42, 2.4, rig.level + 2);
  house(rig, box, deck, deck + 9.6, 0.5, LOOKS.white, {
    holes: [{ side: "e", from: -53.6, to: -50, bottom: deck, top: deck + 3.4 }, { side: "s", from: -193, to: -179, bottom: deck + 5.4, top: deck + 7.2 }, { side: "w", from: -54, to: -49, bottom: deck, top: deck + 4 }],
    thick: 0.4, floor: LOOKS.floor, rim: LOOKS.steel,
  });
  band(rig, box, deck + 0.05, deck + 1.4, deck, deck + 9.6, 0.5, LOOKS.orange, 0.05);
  wallSign(rig, { side: "s", at: -42, foot: deck, top: deck + 9.6, lean: 0.5 }, -194, -189.6, deck + 1.8, deck + 5, LOW_SIGNS.one, CRIMSON_PAINT);
  strip(rig, [-192, deck + 8.8, -51], [-180, deck + 8.8, -51], LOOKS.lamp, 9);
  crates(rig, -186, deck, -55, 6, 3);
  terminal(rig, -190, deck, -43.4, -Math.PI / 2, 1);
  clutter(rig, [-195, -57, -177, -45], deck + 9.6, 10);
  mast(rig, -190, -52, deck + 9.6, 13, 1.5, 6);
  dish(rig, [-180, deck + 13, -50], 2.6, 0.6, 0.5);
  rig.yard.turned([-180.2, -50], [[0.8, deck + 9.6], [0.5, deck + 12.2]], 10, LOOKS.steel);
  tank(rig, -170, -56, deck, deck + 6, 1.8, LOOKS.orange);
  crates(rig, -170, deck, -44, 5, 2.6);
  const legs = [[-198, -58], [-198, -42], [-174, -58], [-174, -42]];
  for (const [x, z] of legs) {
    leg(rig, x, z, deck - 5.95, 2.4);
  }
  crossPipe(rig, legs[1], legs[3], 6, 0.8, false);
  crossPipe(rig, legs[0], legs[1], 6, 0.8, true);
  walkway(rig, [-166, deck, -50], [-104, TEAL_DECK, -60], 2.4, true);
  truss(rig, [-166, deck - 0.3, -50], [-104, TEAL_DECK - 0.3, -60], 1.5, LOOKS.steel, 3);
}

export async function buildWest(rig, breathe) {
  const { yard } = rig;
  yard.shiftBy(0.27);
  buildOrangeTown(rig);
  await breathe();
  yard.shiftBy(0.55);
  buildLongA(rig);
  await breathe();
  buildPiers(rig);
  yard.shiftBy(0.09);
  buildTealRig(rig);
  await breathe();
  yard.shiftBy(0.77);
  buildCabinRig(rig);
  yard.shiftBy(0);
  await breathe();
}

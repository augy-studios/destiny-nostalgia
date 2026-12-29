// Explore: the two dark rigs in the north of the Sinking Docks: the Kemphaan with its long
// prow and the lit airlock in its side, and behind it the Poelruiter, turned a little,
// with its great name, the red block with the triangles and platforms that hang loose.
//
// What lies under the Poelruiter is in sinking-docks-around-underdeck.js.

import { widened } from "./midtown-around-shapes.js";
import { KEMPHAAN_DECK, PIPE_HEIGHT, POELRUITER_DECK, POELRUITER_RIG, plainBox, roundedBox } from "./sinking-docks-around-plan.js";
import { BLACK_PAINT, HIGH_SIGNS, LOOKS, LOW_SIGNS, MORE_SIGNS, RED_PAINT, WHITE_PAINT, band, canister, clutter, crate, crates, crossPipe, dish, house, ladder, leg, mast, pipeRun, radome, rail, railRound, reel, stairs, strip, tank, tinted, truss, walkway, wallSign } from "./sinking-docks-around-kit.js";
import { container, growthHeap, hullSign, loftHull, markedCrate, placedRig, roundDoor } from "./sinking-docks-around-frame.js";
import { UNDER_CEILING, buildUnderDeck } from "./sinking-docks-around-underdeck.js";

const PALE_PAINT = [1.5, 1.62, 1.5];
const HULL = tinted(LOOKS.dark, 0.82, 0.86, 0.84);

/* ------------------------------------------------------------------ */
/* Kemphaan                                                             */
/* ------------------------------------------------------------------ */

const DECK = KEMPHAAN_DECK;
const KEEL = 15.6;
const [NEAR, FAR] = [-112, -149];
// The door in its side: between two x, over a height, under another.
const DOOR = { fromX: 25, toX: 31.6, bottom: DECK - 6.2, top: DECK - 1.6 };

// One station of the straight part of the hull.
function middleStation(x) {
  return { x, deck: DECK, near: NEAR, far: FAR, foot: KEEL, footNear: NEAR - 3.4, footFar: FAR + 3.4 };
}

const KEMPHAAN = [
  { x: -46, deck: DECK + 1.2, near: -126, far: -134, foot: DECK - 0.4, footNear: -127, footFar: -133 },
  { x: -27, deck: DECK, near: NEAR - 1, far: FAR + 1, foot: KEEL, footNear: NEAR - 4, footFar: FAR + 4 },
  middleStation(DOOR.fromX), middleStation(DOOR.toX), middleStation(42),
  { x: 78, deck: DECK + 6.4, near: -122, far: -127, foot: DECK + 5.2, footNear: -123, footFar: -126 },
];

// The airlock: a hole in the hull, a white room behind it with a round door that stands
// half open, black growth all round, embers inside, and a yellow grated flap before it.
function buildAirlock(rig, shape) {
  const { yard } = rig;
  const { fromX, toX, bottom, top } = DOOR;
  // The hull round the hole.
  for (const [low, high] of [[KEEL, bottom], [top, DECK]]) {
    yard.face([[fromX, low, shape.nearAt(fromX, low)], [toX, low, shape.nearAt(toX, low)], [toX, high, shape.nearAt(toX, high)], [fromX, high, shape.nearAt(fromX, high)]], HULL);
  }
  const back = NEAR - 9;
  const walls = tinted(LOOKS.white, 1.1, 1.14, 1.1);
  const [front, frontTop] = [shape.nearAt(fromX, bottom), shape.nearAt(fromX, top)];
  yard.face([[fromX, bottom, front], [fromX, bottom, back], [fromX, top, back], [fromX, top, frontTop]].reverse(), walls);
  yard.face([[toX, bottom, back], [toX, bottom, front], [toX, top, frontTop], [toX, top, back]].reverse(), walls);
  yard.face([[fromX, bottom, back], [toX, bottom, back], [toX, top, back], [fromX, top, back]], walls);
  yard.face([[fromX, bottom, front], [toX, bottom, front], [toX, bottom, back], [fromX, bottom, back]], LOOKS.floor);
  yard.face([[fromX, top, back], [toX, top, back], [toX, top, frontTop], [fromX, top, frontTop]], walls);
  // The frame, with bolts.
  const corners = [[fromX, bottom], [toX, bottom], [toX, top], [fromX, top]].map(([x, y]) => { return [x, y, shape.nearAt(x, y) + 0.06]; });
  corners.forEach((corner, index) => { yard.bar(corner, corners[(index + 1) % 4], 0.4, 0.36, LOOKS.iron, 0.06); });
  // The light in it, and the round door with embers in the gap.
  strip(rig, [fromX + 0.6, top - 0.2, back + 3.4], [toX - 0.6, top - 0.2, back + 3.4], LOOKS.lamp, 0);
  strip(rig, [fromX + 0.6, top - 0.2, back + 5.4], [toX - 0.6, top - 0.2, back + 5.4], LOOKS.lamp, 0);
  for (const x of [fromX + 1.4, (fromX + toX) / 2, toX - 1.4]) {
    rig.lamps.push({ at: [x, top - 0.8, back + 4.4], colour: "#f2fffa", size: 0.55, blink: 0 });
  }
  const [middle, height] = [(fromX + toX) / 2, bottom + 2.1];
  const round = [14, 22, 30][rig.level];
  yard.pipe([[middle, height, back + 0.04], [middle, height, back + 0.12]], 1.86, round, LOOKS.black, true);
  yard.pipe([[middle, height, back + 0.12], [middle, height, back + 0.5]], [2.06, 2.06], round, LOOKS.steel);
  yard.pipe([[middle, height, back + 0.5], [middle, height, back + 0.16]], [2.06, 1.78], round, LOOKS.dull);
  yard.pipe([[middle - 0.2, height - 0.5, back + 0.14], [middle - 0.2, height - 0.5, back + 0.17]], 0.95, 14, LOOKS.ember, true);
  rig.lamps.push({ at: [middle - 0.2, height - 0.4, back + 0.6], colour: "#ff9a30", size: 0.6, blink: 0 });
  roundDoor(rig, [middle + 1.7, height, back + 1.2], Math.PI / 2 + 0.9, 1.7, tinted(LOOKS.dull, 0.8, 0.8, 0.8), false);
  growthHeap(rig, [[fromX + 0.7, bottom, back + 1.4, 1.2], [toX - 0.7, bottom, back + 1.6, 1.3], [fromX + 0.5, bottom + 1.3, back + 0.7, 0.8], [toX - 0.6, bottom + 1.6, back + 0.8, 0.9], [middle, bottom, back + 0.6, 1.4]], [9, 18, 30][rig.level], 0.42);
  // The flap: a yellow frame full of grating, let down on two arms.
  const out = front + 0.3;
  const flap = [[fromX - 0.6, bottom - 0.1, out], [toX + 0.6, bottom - 0.1, out], [toX + 0.6, bottom - 1.2, out + 4.2], [fromX - 0.6, bottom - 1.2, out + 4.2]];
  rig.cut.face([flap[3], flap[2], flap[1], flap[0]], tinted(LOOKS.grip, 1.4, 1, 0.2));
  flap.forEach((corner, index) => { yard.bar(corner, flap[(index + 1) % 4], 0.24, 0.3, LOOKS.yellow, 0.04); });
  for (let bar = 1; bar < 8; bar += 1) {
    const x = fromX - 0.6 + (toX - fromX + 1.2) * bar / 8;
    yard.bar([x, bottom - 0.18, out], [x, bottom - 1.28, out + 4.2], 0.14, 0.2, LOOKS.yellow);
  }
  for (const x of [fromX - 0.6, toX + 0.6]) {
    yard.bar([x, bottom - 1.2, out + 4.2], [x, top + 0.4, shape.nearAt(x, top) + 0.2], 0.16, 0.16, LOOKS.yellow, 0.02);
    yard.pipe([[x, top - 2.4, out + 0.4], [x, top + 0.8, shape.nearAt(x, top) + 0.5]], 0.2, 8, LOOKS.steel, true);
  }
  rig.lamps.push({ at: [fromX - 0.8, bottom - 1, out + 4.2], colour: "#ff3a20", size: 0.5, blink: 1.4 });
  // What leads up to it.
  walkway(rig, [28.4, bottom - 1.6, out + 7], [28.4, PIPE_HEIGHT + 1.6, out + 15], 2.6, true);
}

function buildKemphaan(rig) {
  const { yard } = rig;
  const shape = loftHull(rig, KEMPHAAN, {
    look: HULL,
    isOpen(index, side) {
      return index === 2 && side === "near";
    },
  });
  buildAirlock(rig, shape);
  // The name, the diamond right of it, a white band of grilles along the foot.
  hullSign(rig, shape, "near", -10, 14.6, DECK - 6.2, DECK - 2.4, HIGH_SIGNS.kemphaan, PALE_PAINT);
  hullSign(rig, shape, "near", 17.2, 21.2, DECK - 6, DECK - 2.2, LOW_SIGNS.diamond, PALE_PAINT);
  hullSign(rig, shape, "far", 14, -10, DECK - 6.4, DECK - 2.4, HIGH_SIGNS.kemphaan, PALE_PAINT);
  for (let x = -25; x < 24; x += 4.4) {
    const [low, high] = [KEEL + 0.5, KEEL + 1.4];
    yard.bar([x, low, shape.nearAt(x, low) + 0.1], [x + 3.6, low, shape.nearAt(x, low) + 0.1], 0.24, 0.24, LOOKS.steel, 0.04);
    yard.bar([x, high, shape.nearAt(x, high) + 0.1], [x + 3.6, high, shape.nearAt(x, high) + 0.1], 0.3, 0.5, tinted(LOOKS.steel, 1.4, 1.5, 1.5), 0.05);
  }
  for (const [x, look] of [[1.4, tinted(LOOKS.cyanSteel, 0.6, 1, 0.6)], [2.8, LOOKS.cream]]) {
    const [low, high] = [DECK - 7.6, DECK - 6.9];
    yard.face([[x, low, shape.nearAt(x, low) + 0.12], [x + 0.8, low, shape.nearAt(x, low) + 0.12], [x + 0.8, high, shape.nearAt(x, high) + 0.12], [x, high, shape.nearAt(x, high) + 0.12]], look);
  }
  railRound(rig, widened(shape.outline, -0.4), DECK, LOOKS.steel, (x) => { return x > 42 || x < -27; });

  // The red block with the white stripe that ends round, and the white diamond.
  const [fromX, toX, near, far] = [-22, 16, -119, -139];
  const [top, lean] = [DECK + 9.4, 2.2];
  const block = plainBox(fromX, far, toX, near);
  house(rig, block, DECK, top, lean, LOOKS.crimson, { roof: tinted(LOOKS.crimson, 0.7, 0.7, 0.7), rim: LOOKS.iron });
  for (const [side, way] of [[near, 1], [far, -1]]) {
    // Where the wall stands at a height, a finger in front of it.
    const wallAt = (height) => { return side - way * (lean * (height - DECK) / (top - DECK) - 0.07); };
    const [low, high] = [DECK + 2, DECK + 4.6];
    const round = [];
    const steps = [4, 7, 10][rig.level];
    for (let step = 0; step <= steps; step += 1) {
      const angle = -Math.PI / 2 + Math.PI * step / steps;
      round.push([-12 - Math.cos(angle) * 1.3, (low + high) / 2 + Math.sin(angle) * 1.3]);
    }
    const stripe = [[14, high], ...round.reverse(), [14, low]];
    let places = stripe.map(([x, y]) => { return [x, y, wallAt(y)]; });
    if (way < 0) {
      places = places.reverse();
    }
    yard.face(places, LOOKS.white);
  }
  const south = { side: "s", at: near, foot: DECK, top, lean };
  wallSign(rig, south, -19.6, -15.6, DECK + 4.4, DECK + 8.2, LOW_SIGNS.diamond, WHITE_PAINT);
  wallSign(rig, south, -10, 0, DECK + 5.4, DECK + 7, HIGH_SIGNS.kemphaan, WHITE_PAINT);
  wallSign(rig, { side: "n", at: far, foot: DECK, top, lean }, -15.6, -19.6, DECK + 4.4, DECK + 8.2, LOW_SIGNS.diamond, WHITE_PAINT);
  wallSign(rig, { side: "e", at: toX, foot: DECK, top, lean }, near - 3, near - 12, DECK + 3, DECK + 4.6, MORE_SIGNS.safety, [0.74, 0.62, 0.34]);
  // Ribs, a duct on its roof's edge, small vents.
  for (let x = 2; x < 15; x += 4) {
    yard.bar([x, DECK + 0.1, near + 0.1], [x, top, near - lean + 0.1], 0.34, 0.3, LOOKS.redSteel, 0.04);
  }
  pipeRun(rig, [[-8, top + 0.8, near - 3.4], [8, top + 0.8, near - 3.4]], 0.7, LOOKS.dull);
  pipeRun(rig, [[-8, top + 0.8, far + 3.4], [4, top + 0.8, far + 3.4]], 0.6, LOOKS.dull);
  for (let vent = 0; vent < 6; vent += 1) {
    const x = -15 + vent * 5;
    yard.turned([x, -129], [[0.9, top], [0.9, top + 1], [1.4, top + 1.1], [1.2, top + 1.7], [0.02, top + 1.9]], 10, LOOKS.steel);
  }
  mast(rig, 10, -131, top, 11, 1.3, 6);
  mast(rig, -4, -126, top, 7, 1, 4);
  clutter(rig, [-18, -135, 12, -123], top, 10);
  railRound(rig, widened(block, -lean - 0.1), top, LOOKS.steel);

  // Two pale silos at its west end, with a platform round their heads.
  for (const [x, z, tall] of [[-26, -122.4, 13.4], [-26.6, -132, 12.2]]) {
    tank(rig, x, z, DECK, DECK + tall, 2.1, LOOKS.dull, { legs: 0.8 });
    yard.turned([x, z], [[2.2, DECK + tall - 1.4], [3.3, DECK + tall - 1.3], [3.3, DECK + tall - 1.1], [2.2, DECK + tall - 1]], 18, LOOKS.iron);
    railRound(rig, roundedBox(x - 3.2, z - 3.2, x + 3.2, z + 3.2, 2.6, 2), DECK + tall - 1, LOOKS.steel);
    ladder(rig, x, z + 2.4, DECK, DECK + tall, [0, 1]);
    rig.lamps.push({ at: [x - 3, DECK + tall + 0.4, z], colour: "#ff3a20", size: 0.6, blink: 1.5 });
  }
  // Pale houses on its east deck; one sees only their upper halves from below.
  const pale = roundedBox(20, -141, 40, -123, 1.4, rig.level + 1);
  house(rig, pale, DECK, DECK + 10.6, 0.8, LOOKS.white, { rim: LOOKS.steel });
  band(rig, pale, DECK + 0.1, DECK + 1.4, DECK, DECK + 10.6, 0.8, LOOKS.skirt, 0.05);
  band(rig, pale, DECK + 7, DECK + 8, DECK, DECK + 10.6, 0.8, LOOKS.black, 0.05);
  wallSign(rig, { side: "s", at: -123, foot: DECK, top: DECK + 10.6, lean: 0.8 }, 23, 28, DECK + 2, DECK + 6, LOW_SIGNS.three, BLACK_PAINT);
  clutter(rig, [23, -138, 37, -126], DECK + 10.6, 10);
  radome(rig, 26, DECK + 10.6, -132, 1.8);
  container(rig, 30, DECK, -117, 6.4, 2.8, 2.8, 0.06, tinted(LOOKS.teal, 0.8, 1, 0.9));
  container(rig, 37.4, DECK, -117.6, 5.6, 2.6, 2.6, 0.2, tinted(LOOKS.white, 0.9, 1, 1));
  crates(rig, -8, DECK, -115, 7, 2.2);
  crates(rig, 8, DECK, -115, 6, 2);
  crates(rig, 19, DECK, -115.6, 4, 1.6);
  canister(rig, 2, DECK, -115, 0.5, 2.2, 0.3, LOOKS.yellow);
  reel(rig, -18, DECK, -115, 1, 0.3);

  // Legs, pipes, lamps.
  const legs = [[-14, -120], [-14, -141], [14, -120], [14, -141], [38, -121], [38, -140]];
  for (const [x, z] of legs) {
    leg(rig, x, z, KEEL + 0.3, 2.9);
  }
  crossPipe(rig, legs[0], legs[2], PIPE_HEIGHT, 1.05, true);
  crossPipe(rig, legs[2], legs[4], PIPE_HEIGHT, 1.05, true);
  crossPipe(rig, legs[0], legs[1], PIPE_HEIGHT, 1.05, false);
  crossPipe(rig, legs[2], legs[3], PIPE_HEIGHT, 1.05, true);
  crossPipe(rig, legs[4], legs[5], PIPE_HEIGHT, 1.05, false);
  // One yellow column among the red ones.
  yard.turned([26, -119], [[1.5, -14], [1.5, KEEL]], 14, tinted(LOOKS.yellow, 0.6, 0.62, 0.6));
  for (const x of [0, 26]) {
    rig.lamps.push({ at: [x, KEEL - 0.8, -130], colour: "#ffd890", size: 1.1, blink: 0 });
    rig.pools.push({ x, z: -130, size: 11, light: 0.5 });
  }
  pipeRun(rig, [[-20, KEEL - 0.6, -125], [40, KEEL - 0.6, -125]], 0.5, LOOKS.rust);
}

/* ------------------------------------------------------------------ */
/* Poelruiter                                                           */
/* ------------------------------------------------------------------ */

const HIGH = POELRUITER_DECK;
const SHELL = [
  { x: -43, deck: HIGH + 0.6, near: 4, far: -4, foot: HIGH - 3.4, footNear: 3, footFar: -3 },
  { x: -29, deck: HIGH, near: 16.6, far: -16.6, foot: UNDER_CEILING, footNear: 14.4, footFar: -14.4 },
  { x: 32, deck: HIGH, near: 16.6, far: -16.6, foot: UNDER_CEILING, footNear: 14.4, footFar: -14.4 },
  { x: 41, deck: HIGH + 0.4, near: 9, far: -9, foot: HIGH - 5, footNear: 7, footFar: -7 },
];

// Platforms of mesh that hang from the hull on rods, one of them by a single corner.
function buildHangingDecks(rig, shape) {
  const { yard, cut } = rig;
  const low = HIGH - 8.6;
  for (const [from, to, isLoose] of [[-19, -12, false], [-3, 8, true], [19, 29, false]]) {
    const z = shape.nearAt(0, low) + 1.7;
    walkway(rig, [from, low, z], [to, low, z], 2.6, true);
    for (const x of [from + 0.4, to - 0.4]) {
      yard.bar([x, low, z + 1.2], [x, low + 4, shape.nearAt(x, low + 4) + 0.1], 0.14, 0.14, LOOKS.steel);
      yard.bar([x, low - 0.2, z - 1.5], [x, low - 0.2, z + 1.2], 0.2, 0.3, LOOKS.iron, 0.04);
    }
    if (isLoose) {
      const sheet = [[to + 0.2, low, z - 1.3], [to + 0.4, low - 0.1, z + 1.3], [to + 3.4, low - 3.4, z + 1.8], [to + 3.2, low - 3.2, z - 0.8]];
      cut.face(sheet, LOOKS.grip);
      sheet.forEach((corner, index) => { yard.bar(corner, sheet[(index + 1) % 4], 0.16, 0.2, LOOKS.steel, 0.02); });
    }
  }
}

function buildPoelruiter(rig) {
  const { yard } = rig;
  const shape = loftHull(rig, SHELL, {
    look: HULL,
    underAt(index) {
      if (index === 1) {
        return null;
      }
      return LOOKS.under;
    },
  });
  hullSign(rig, shape, "near", -23, 9, HIGH - 7, HIGH - 1.8, HIGH_SIGNS.poelruiter, PALE_PAINT);
  hullSign(rig, shape, "near", 2.6, 8.8, HIGH - 8.3, HIGH - 7.3, HIGH_SIGNS.register, tinted({ colour: PALE_PAINT }, 0.7, 0.7, 0.7).colour);
  hullSign(rig, shape, "far", 12, -20, HIGH - 7, HIGH - 1.8, HIGH_SIGNS.poelruiter, PALE_PAINT);
  // The round horn beside the name: a mouth of steel in a square plate.
  const [hornX, hornY] = [13.4, HIGH - 5.4];
  const hornZ = shape.nearAt(hornX, hornY);
  yard.box([hornX, hornY - 1.9, hornZ], 3.8, 3.8, 0.3, 0, LOOKS.iron, 0.2);
  yard.pipe([[hornX, hornY, hornZ], [hornX, hornY, hornZ + 0.9]], [1.3, 1.62], [14, 22, 28][rig.level], LOOKS.steel);
  yard.pipe([[hornX, hornY, hornZ + 0.9], [hornX, hornY, hornZ + 0.2]], [1.5, 0.5], [14, 22, 28][rig.level], LOOKS.black, true);
  buildHangingDecks(rig, shape);
  // A dark frame that sticks out of the hull further east, with a lit pane in it.
  yard.box([24, HIGH - 5.8, shape.nearAt(24, HIGH - 4) + 1], 8, 4.4, 2.4, 0, LOOKS.dark, 0.1);
  yard.box([24, HIGH - 4.9, shape.nearAt(24, HIGH - 4) + 2.26], 5.4, 1.2, 0.12, 0, LOOKS.glass);
  strip(rig, [20.4, HIGH - 6, shape.nearAt(24, HIGH - 4) + 2.2], [27.6, HIGH - 6, shape.nearAt(24, HIGH - 4) + 2.2], LOOKS.lamp, 0);
  railRound(rig, widened(shape.outline, -0.4), HIGH, LOOKS.steel, (x) => { return x < -34; });

  // The red block with the triangles on its west end.
  const red = plainBox(-31, -13, -12, 13);
  const [top, lean] = [HIGH + 11, 1.6];
  house(rig, red, HIGH, top, lean, LOOKS.crimson, { rim: LOOKS.iron, roof: LOOKS.dark });
  for (const [side, at, from, to] of [["s", 13, -28, -21.6], ["w", -31, -7, -0.6]]) {
    wallSign(rig, { side, at, foot: HIGH, top, lean }, from, to, HIGH + 2.4, HIGH + 8.6, MORE_SIGNS.triangles, WHITE_PAINT);
  }
  band(rig, red, HIGH + 0.05, HIGH + 1.2, HIGH, top, lean, LOOKS.black, 0.05);
  wallSign(rig, { side: "s", at: 13, foot: HIGH, top, lean }, -20.4, -14, HIGH + 3, HIGH + 4.2, MORE_SIGNS.safety, [0.74, 0.62, 0.34]);
  clutter(rig, [-28, -9, -15, 9], top, 9);
  mast(rig, -25, 4, top, 12, 1.4, 6);
  mast(rig, -16, -6, top, 9, 1.2, 5);
  railRound(rig, widened(red, -lean - 0.1), top, LOOKS.steel);

  // A second white house with a red A, as one sees it far off from the Stormvogel.
  const white = plainBox(-7, -12, 13, 9);
  const roof = HIGH + 15;
  house(rig, white, HIGH, roof, 3, LOOKS.white, { rim: LOOKS.dark });
  band(rig, white, HIGH + 0.3, HIGH + 2, HIGH, roof, 3, tinted(LOOKS.redSteel, 1.1, 1.4, 0.8), 0.05);
  band(rig, white, roof - 1.4, roof - 0.7, HIGH, roof, 3, LOOKS.black, 0.05);
  const front = { side: "s", at: 9, foot: HIGH, top: roof, lean: 3 };
  wallSign(rig, front, 2.6, 8.6, HIGH + 4.6, HIGH + 12, LOW_SIGNS.letter, RED_PAINT);
  wallSign(rig, front, 0.6, 9.8, HIGH + 2.6, HIGH + 4.2, HIGH_SIGNS.poelruiter, BLACK_PAINT);
  wallSign(rig, front, -4, -0.6, HIGH + 5, HIGH + 8.4, LOW_SIGNS.one, BLACK_PAINT);
  radome(rig, 2, roof, -2, 1.7);
  radome(rig, 6, roof, -2.4, 1.7);
  clutter(rig, [-2, -8, 8, 4], roof, 7);
  // White boxes, silos and crates on the east half.
  const low = roundedBox(17, -11, 31, 6, 1.4, rig.level + 1);
  house(rig, low, HIGH, HIGH + 7.6, 0.6, LOOKS.dull, { rim: LOOKS.steel });
  band(rig, low, HIGH + 4.4, HIGH + 5.8, HIGH, HIGH + 7.6, 0.6, LOOKS.black, 0.05);
  clutter(rig, [19, -9, 29, 4], HIGH + 7.6, 9);
  mast(rig, 24, -4, HIGH + 7.6, 12, 1.5, 6);
  dish(rig, [28, HIGH + 11.6, 1], 3, 1.3, 0.5);
  yard.turned([28, 0.6], [[0.9, HIGH + 7.6], [0.6, HIGH + 10.4]], 10, LOOKS.steel);
  tank(rig, 34, -5, HIGH, HIGH + 9, 1.8, LOOKS.white, { legs: 0.6 });
  tank(rig, 34, 0, HIGH, HIGH + 9, 1.8, LOOKS.white, { legs: 0.6 });
  crates(rig, 2, HIGH, 13, 6, 2);
  crates(rig, 22, HIGH, 11.4, 7, 3);
  markedCrate(rig, 12, HIGH, 13, 0.2);
  truss(rig, [-28, HIGH + 1.1, 16.2], [31, HIGH + 1.1, 16.2], 0.9, LOOKS.steel, 1.6);
  crate(rig, 15, HIGH, 12, 2.4, 2, 2, 0.3, [0.8, 0.8, 0.6]);
  stairs(rig, [-10.6, HIGH, 11], [-10.6, HIGH + 4, 5], 1.4);
  rail(rig, [[-11.6, HIGH + 4, 5], [-11.6, HIGH + 4, -6]]);
  yard.block(plainBox(-11.8, -6, -9, 5), HIGH + 3.7, HIGH + 4, LOOKS.iron, LOOKS.grip, true);
}

export async function buildNorth(base, breathe) {
  const { yard, cut } = base;
  yard.within("kemphaan");
  cut.within("kemphaan");
  yard.shiftBy(0.13);
  buildKemphaan(base);
  await breathe();
  yard.within("poelruiter");
  cut.within("poelruiter");
  yard.shiftBy(0.71);
  const rig = placedRig(base, POELRUITER_RIG);
  buildPoelruiter(rig);
  await breathe();
  yard.shiftBy(0.52);
  buildUnderDeck(rig);
  yard.shiftBy(0);
  yard.within(null);
  cut.within(null);
  await breathe();
}

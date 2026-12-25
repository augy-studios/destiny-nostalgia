// Explore: the Stormvogel 02, the rig you arrive on at the Sinking Docks: its deck with
// the netted rim, the control tower with the "02", the big sloped hall, the block with
// the red diamond, the crimson hull with the name on it, and the legs, pipes, galleries
// and stairs under it.

import { HOME_DECK, roundedBox } from "./sinking-docks-around-plan.js";
import { BLACK_PAINT, HIGH_SIGNS, LOOKS, LOW_SIGNS, RED_PAINT, WHITE_PAINT, band, canister, clutter, crate, crates, crossPipe, dish, house, hull, ladder, leg, mast, pipeRun, radome, rail, railRound, reel, sign, stairs, strip, tank, terminal, tinted, truss, walkway, wallSign } from "./sinking-docks-around-kit.js";
import { sidesOf, widened } from "./midtown-around-shapes.js";

const DECK = HOME_DECK;
const OUTLINE = [[-16, -14], [-10, -27], [4, -30], [58, -30], [66, -20], [66, 22], [58, 30], [0, 30], [-12, 22], [-16, 10]];
const LEGS = [[-4, -18], [-4, 16], [24, -20], [24, 20], [52, -20], [52, 20]];
const TOWER = { fromX: 2, toX: 20, fromZ: -28, toZ: -13, top: DECK + 12 };
const HALL = { fromX: 24, toX: 58, fromZ: -4, toZ: 24, top: DECK + 15 };

// The netting that stands out from the deck on brackets, along the west and the south.
function buildRim(rig) {
  const { yard, cut, random } = rig;
  const reach = 2.7;
  for (const side of sidesOf(OUTLINE)) {
    const middle = [(side.from[0] + side.to[0]) / 2, (side.from[1] + side.to[1]) / 2];
    if (middle[0] > 40 || (middle[1] < -20 && middle[0] > 0)) {
      continue;
    }
    const count = Math.max(1, Math.round(side.long / 4));
    for (let index = 0; index < count; index += 1) {
      const [start, end] = [index / count * side.long + 0.12, (index + 1) / count * side.long - 0.12];
      // The place at a length along the side, metres out from it, and a height.
      const at = (along, out, up) => {
        return [side.from[0] + side.along[0] * along + side.out[0] * out, DECK + up, side.from[1] + side.along[1] * along + side.out[1] * out];
      };
      const lift = 0.75 + random() * 0.25;
      const corners = [at(end, 0.1, -0.15), at(start, 0.1, -0.15), at(start, reach, lift), at(end, reach, lift + random() * 0.12)];
      cut.face(corners, tinted(LOOKS.net, 0.8 + random() * 0.4, 0.8 + random() * 0.4, 0.8 + random() * 0.3));
      for (let edge = 0; edge < 4; edge += 1) {
        yard.bar(corners[edge], corners[(edge + 1) % 4], 0.13, 0.13, LOOKS.steel, 0.02);
      }
      yard.bar(at((start + end) / 2, 0.1, -0.15), at((start + end) / 2, reach, lift), 0.1, 0.1, LOOKS.steel);
      yard.bar(at(start + 0.3, 0.1, -1.2), at(start + 0.3, reach * 0.7, lift * 0.6), 0.16, 0.16, LOOKS.iron);
    }
  }
}

// The control tower: a leaning white house with round corners, two dark window bands and
// a dish on its flat roof. Its room can be entered from the deck.
function buildTower(rig) {
  const { yard, random } = rig;
  const { fromX, toX, fromZ, toZ, top } = TOWER;
  const outline = roundedBox(fromX, fromZ, toX, toZ, 2.6, rig.level + 2);
  const lean = 1.1;
  const holes = [
    { side: "s", from: 11.2, to: 13.6, bottom: DECK, top: DECK + 2.9 },
    { side: "w", from: -23.6, to: -17.4, bottom: DECK + 6.9, top: DECK + 8.5 },
    { side: "s", from: 5.4, to: 16.6, bottom: DECK + 6.9, top: DECK + 8.5 },
    { side: "n", from: 6, to: 16, bottom: DECK + 6.9, top: DECK + 8.5 },
    { side: "e", from: -23, to: -18, bottom: DECK + 6.9, top: DECK + 8.5 },
  ];
  house(rig, outline, DECK, top, lean, LOOKS.white, { holes, thick: 0.4, floor: LOOKS.floor, rim: LOOKS.steel });
  band(rig, outline, DECK + 0.02, DECK + 1.15, DECK, top, lean, tinted(LOOKS.dark, 1.5, 1.6, 1.1), 0.045);
  band(rig, outline, DECK + 1.15, DECK + 1.32, DECK, top, lean, tinted(LOOKS.redSteel, 1.4, 1, 1), 0.05);
  band(rig, outline, DECK + 9.3, DECK + 10.1, DECK, top, lean, LOOKS.glass, 0.06);
  for (const height of [DECK + 6.4, DECK + 8.9, DECK + 11]) {
    band(rig, outline, height, height + 0.13, DECK, top, lean, LOOKS.steel, 0.12);
  }
  // Dark panes in the open window band, some of them gone.
  const west = { side: "w", at: fromX, foot: DECK, top, lean };
  const south = { side: "s", at: toZ, foot: DECK, top, lean };
  wallSign(rig, west, -25.2, -20.6, DECK + 2.3, DECK + 5.6, LOW_SIGNS.two, BLACK_PAINT);
  wallSign(rig, west, -25.2, -19.6, DECK + 1.5, DECK + 2.2, HIGH_SIGNS.stormvogel, BLACK_PAINT);
  wallSign(rig, south, 5, 9.8, DECK + 2.4, DECK + 5.6, LOW_SIGNS.two, BLACK_PAINT);
  wallSign(rig, south, 5, 10.4, DECK + 1.5, DECK + 2.2, HIGH_SIGNS.stormvogel, BLACK_PAINT);

  // The ochre door, slid aside, and its light.
  yard.box([15.1, DECK, -12.5], 2.4, 2.8, 0.16, 0, LOOKS.yellow, 0.04);
  strip(rig, [11.3, DECK + 3.25, -12.72], [13.5, DECK + 3.25, -12.72], LOOKS.lamp, 3.4);

  // Inside: a gallery half way up, stairs, screens under the windows.
  yard.block([[3.4, -26.6], [18.6, -26.6], [18.6, -20.4], [3.4, -20.4]], DECK + 5.5, DECK + 5.8, LOOKS.floor, LOOKS.floor, true);
  rail(rig, [[3.4, DECK + 5.8, -20.4], [14.4, DECK + 5.8, -20.4]]);
  stairs(rig, [9, DECK, -15.6], [16.4, DECK + 5.75, -19.6], 1.6);
  for (const x of [5, 8, 11, 14]) {
    terminal(rig, x, DECK + 5.8, -26, Math.PI / 2, 0.9);
  }
  terminal(rig, 4.2, DECK, -17, 0, 1.2);
  terminal(rig, 4.2, DECK, -20, 0, 1.2);
  strip(rig, [6, DECK + 11.3, -20], [16, DECK + 11.3, -20], LOOKS.lamp, 7);
  strip(rig, [5, DECK + 5.3, -24], [17, DECK + 5.3, -24], LOOKS.coldLamp, 5);
  crates(rig, 15.5, DECK, -24, 4, 2.4);
  pipeRun(rig, [[17.8, DECK, -15], [17.8, DECK + 10.8, -15], [10, DECK + 10.8, -15]], 0.22, LOOKS.rust);

  // The roof stands out on a flat truss, with rails, a dish and masts.
  const wide = [[-0.6, -29.4], [21.4, -29.4], [21.4, -10.4], [-0.6, -10.4]];
  const roof = top + 1.2;
  yard.level(wide, roof, LOOKS.deck);
  yard.level(wide, roof - 0.3, LOOKS.under, true);
  yard.sides(wide, roof - 0.3, roof, LOOKS.steel);
  for (const side of sidesOf(widened(wide, -0.15))) {
    truss(rig, [side.from[0], roof - 0.35, side.from[1]], [side.to[0], roof - 0.35, side.to[1]], 1.15, LOOKS.steel, 1.7);
  }
  for (const z of [-24.5, -20, -15.5]) {
    truss(rig, [-0.4, roof - 0.35, z], [21.2, roof - 0.35, z], 1.05, LOOKS.iron, 2.2);
  }
  railRound(rig, wide, roof, LOOKS.steel);
  yard.turned([14.6, -21], [[1.5, roof], [1.3, roof + 1.4], [0.8, roof + 1.6], [0.7, roof + 3.4]], 14, LOOKS.steel);
  dish(rig, [14.2, roof + 4.8, -21.4], 4.4, -2.5, 0.72);
  mast(rig, 3, -26, roof, 11, 1.2, 5);
  mast(rig, 19.4, -13, roof, 7.5, 0.9, 3);
  radome(rig, 5, roof, -13.6, 1.3);
  clutter(rig, [1, -28, 11, -12], roof, 9);
  ladder(rig, 20.3, -23, DECK, roof + 1, [1, 0]);

  // The console by the west wall, with its red screen.
  yard.box([-1.4, DECK, -14.4], 1.5, 1.3, 4.6, 0, LOOKS.iron, 0.12);
  yard.box([-0.4, DECK + 1.2, -14.4], 0.5, 1.9, 4.4, 0, LOOKS.dark, 0.08);
  yard.picture([[-0.78, DECK + 1.5, -16.2], [-0.78, DECK + 1.5, -12.6], [-0.7, DECK + 2.9, -12.6], [-0.7, DECK + 2.9, -16.2]], LOOKS.screen, [0.02, 0.02, 0.98, 0.98]);
  canister(rig, 7, DECK, -5.4, 0.45, 1.8, 0.4, LOOKS.rust);
  crates(rig, 6, DECK, -9.4, 5, 3.4);
  strip(rig, [3, DECK + 0.12 + random() * 0.01, -8.2], [9, DECK + 0.12, -8.2], LOOKS.lamp, 0);
}

// The dark red block between the tower and the hall, open to the south, lit inside.
function buildRedBlock(rig) {
  const { yard } = rig;
  const outline = [[21.2, -21], [30.6, -21], [30.6, -6], [21.2, -6]];
  house(rig, outline, DECK, DECK + 8.4, 0.5, LOOKS.crimson, {
    holes: [{ side: "s", from: 23, to: 28.8, bottom: DECK, top: DECK + 5.4 }, { side: "n", from: 24, to: 27.6, bottom: DECK, top: DECK + 3.6 }],
    thick: 0.5, floor: LOOKS.floor, rim: LOOKS.iron, roof: LOOKS.dark,
  });
  wallSign(rig, { side: "s", at: -6, foot: DECK, top: DECK + 8.4, lean: 0.5 }, 23.2, 28.6, DECK + 6, DECK + 7.2, HIGH_SIGNS.cargo, WHITE_PAINT);
  yard.level([[21.8, -20.4], [30, -20.4], [30, -6.6], [21.8, -6.6]], DECK + 7.7, LOOKS.under, true);
  strip(rig, [23, DECK + 7.2, -18], [23, DECK + 7.2, -8], tinted(LOOKS.lamp, 1, 0.72, 0.36), 5);
  strip(rig, [29, DECK + 7.2, -18], [29, DECK + 7.2, -8], tinted(LOOKS.lamp, 1, 0.72, 0.36), 5);
  crates(rig, 28, DECK, -15, 5, 2);
  tank(rig, 23.6, -18.4, DECK, DECK + 4, 1.1, LOOKS.yellow);
  pipeRun(rig, [[22.4, DECK, -7.4], [22.4, DECK + 6, -7.4], [22.4, DECK + 6, -19.6], [29, DECK + 6, -19.6]], 0.3, LOOKS.steel);
  // The big pipe over its roof and down into the deck.
  pipeRun(rig, [[20.6, DECK + 9.4, -8.6], [32, DECK + 9.4, -8.6], [33.4, DECK + 8.4, -8.6], [33.4, DECK, -8.6]], 0.85, LOOKS.dull);
  pipeRun(rig, [[24, DECK + 8.4, -20], [24, DECK + 10.2, -18.6], [24, DECK + 10.2, -8.8]], 0.4, LOOKS.rust);
  clutter(rig, [25, -19, 30, -11], DECK + 8.4, 6);
}

// The great hall with its sloped white walls and the tall dark opening to the west. Crates
// stand inside, under lamps and a gallery, and its east gate opens to the sea.
function buildHall(rig) {
  const { yard, random } = rig;
  const { fromX, toX, fromZ, toZ, top } = HALL;
  const outline = roundedBox(fromX, fromZ, toX, toZ, 1.6, rig.level + 1);
  const lean = 3.2;
  house(rig, outline, DECK, top, lean, LOOKS.white, {
    holes: [
      { side: "w", from: 8.6, to: 12.2, bottom: DECK, top: DECK + 9.4 },
      { side: "e", from: 5, to: 15, bottom: DECK, top: DECK + 8.2 },
      { side: "s", from: 34, to: 37, bottom: DECK, top: DECK + 3.2 },
      { side: "n", from: 48, to: 52, bottom: DECK, top: DECK + 4.2 },
    ],
    thick: 0.6, floor: LOOKS.floor, rim: LOOKS.steel, roof: LOOKS.dull,
  });
  band(rig, outline, DECK + 0.02, DECK + 0.7, DECK, top, lean, LOOKS.iron, 0.05);
  band(rig, outline, DECK + 11.4, DECK + 11.7, DECK, top, lean, LOOKS.steel, 0.14);
  band(rig, outline, DECK + 12, DECK + 13.4, DECK, top, lean, tinted(LOOKS.teal, 0.8, 0.8, 0.8), 0.04);
  // The walls the signs are on, by the side they look to.
  const wall = (side, at) => { return { side, at, foot: DECK, top, lean }; };
  wallSign(rig, wall("w", fromX), -1.4, 6.6, DECK + 1.6, DECK + 2.9, HIGH_SIGNS.stormvogel, BLACK_PAINT);
  wallSign(rig, wall("w", fromX), -1.4, 5.4, DECK + 3.1, DECK + 7.6, LOW_SIGNS.two, BLACK_PAINT);
  wallSign(rig, wall("s", toZ), 26.6, 33.4, DECK + 3.4, DECK + 8, LOW_SIGNS.two, BLACK_PAINT);
  wallSign(rig, wall("s", toZ), 38.6, 55, DECK + 5, DECK + 7.8, HIGH_SIGNS.stormvogel, BLACK_PAINT);
  wallSign(rig, wall("n", fromZ), 46, 34, DECK + 5, DECK + 7.4, HIGH_SIGNS.stormvogel, BLACK_PAINT);
  wallSign(rig, wall("e", toX), 3.4, -2, DECK + 3, DECK + 6.4, LOW_SIGNS.two, BLACK_PAINT);

  // Ribs on the long sloped walls.
  for (const [from, to, z, out] of [[28, 54, 24.12, -1], [28, 54, -4.12, 1]]) {
    for (let x = from; x <= to; x += 5.2) {
      yard.bar([x, DECK, z], [x, top, z + out * lean], 0.4, 0.34, LOOKS.steel, 0.04);
    }
  }

  // Inside: crates in rows, a gallery along three walls, lamps under the roof.
  for (let row = 0; row < 3; row += 1) {
    for (let place = 0; place < 4; place += 1) {
      if (random() < 0.24 || (row === 1 && place < 3)) {
        continue;
      }
      const wide = 2.8 + random() * 0.8;
      const [x, z] = [30 + place * 5.6 + random() * 0.8, 1.4 + row * 8.2 + random()];
      crate(rig, x, DECK, z, wide, 2.4, 2.4, 0, [0.8 + random() * 0.4, 1, 0.9]);
      if (random() < 0.62) {
        crate(rig, x + 0.2, DECK + 2.4, z, wide * 0.96, 2.2, 2.3, 0.04, [1, 0.8 + random() * 0.3, 0.7]);
      }
    }
  }
  const high = DECK + 6.6;
  walkway(rig, [27.2, high, 21.4], [55, high, 21.4], 2, true);
  walkway(rig, [27.2, high, -1.2], [55, high, -1.2], 2, true);
  walkway(rig, [55.4, high, -1.2], [55.4, high, 21.4], 2, true);
  stairs(rig, [40, DECK, 19.4], [48.6, high, 19.4], 1.4);
  for (const z of [4, 10, 16]) {
    strip(rig, [30, top - 1.4, z], [52, top - 1.4, z], LOOKS.lamp, 6);
    truss(rig, [27, top - 0.4, z], [55, top - 0.4, z], 1, LOOKS.iron, 2.4);
  }
  terminal(rig, 26.4, DECK, 17, 0, 1.3);
  tank(rig, 53.4, 20, DECK, DECK + 5.4, 1.7, LOOKS.orange);
  tank(rig, 53.4, 1.6, DECK, DECK + 5.4, 1.7, LOOKS.teal);
  // A travelling crane.
  yard.bar([44, top - 2, 0.4], [44, top - 2, 19.6], 0.7, 0.9, LOOKS.yellow, 0.06);
  yard.box([44, top - 3.3, 10.5], 1.6, 1.1, 1.4, 0, LOOKS.iron, 0.08);
  yard.bar([44, top - 3.3, 10.5], [44, DECK + 4.2, 10.5], 0.08, 0.08, LOOKS.steel);
  yard.box([44, DECK + 3.7, 10.5], 0.7, 0.5, 0.4, 0, LOOKS.yellow, 0.06);

  // The opening's frame, its lamps, and what stands on the roof.
  strip(rig, [23.7, DECK + 9.9, 8.4], [23.7, DECK + 9.9, 12.4], LOOKS.lamp, 4);
  yard.box([23.2, DECK, 7.6], 0.7, 9, 0.7, 0, LOOKS.iron, 0.08);
  yard.box([23.2, DECK, 13.2], 0.7, 9, 0.7, 0, LOOKS.iron, 0.08);
  strip(rig, [58.6, DECK + 8.8, 6], [58.6, DECK + 8.8, 14], LOOKS.lamp, 5);
  clutter(rig, [30, 2, 52, 18], top, 16);
  radome(rig, 32, top, 5, 2);
  radome(rig, 36.4, top, 4, 1.3);
  dish(rig, [48, top + 3.4, 14], 2.8, 2.6, 0.6);
  yard.turned([48.4, 14], [[0.7, top], [0.5, top + 2.8]], 10, LOOKS.steel);
  mast(rig, 40, 16, top, 13, 1.5, 6);
  railRound(rig, [[29, 1], [53, 1], [53, 19], [29, 19]], top, LOOKS.steel, (x, z) => { return x > 50 && z > 16; });
}

// Black paint that sun and salt have nearly taken off.
const WORN_PAINT = [0.2, 0.24, 0.21];

// The tall white block in the north-east with the red diamond on it, two rooms on top
// of each other, masts and a dish.
function buildBlock(rig) {
  const { yard } = rig;
  const outline = roundedBox(34, -28, 54, -9.4, 1.2, rig.level + 1);
  const [first, top] = [DECK + 8, DECK + 34];
  const middle = first + 13;
  house(rig, outline, DECK, first, 0.4, LOOKS.dull, {
    holes: [{ side: "w", from: -23, to: -17, bottom: DECK, top: DECK + 5 }, { side: "e", from: -22, to: -16, bottom: DECK, top: DECK + 5 }],
    thick: 0.5, floor: LOOKS.floor, roof: LOOKS.floor,
  });
  const upper = roundedBox(33, -29, 55, -8.6, 1.6, rig.level + 1);
  house(rig, upper, first + 0.5, top, 0.8, LOOKS.white, {
    holes: [
      { side: "w", from: -26, to: -13, bottom: first + 1.8, top: first + 4 },
      { side: "n", from: 37, to: 51, bottom: first + 1.8, top: first + 4 },
      { side: "s", from: 47, to: 50.4, bottom: first + 0.5, top: first + 3.4 },
      { side: "e", from: -26, to: -13, bottom: first + 1.8, top: first + 4 },
    ],
    thick: 0.5, floor: LOOKS.floor, rim: LOOKS.steel,
  });
  yard.level(upper, first + 0.5, LOOKS.under, true);
  // A floor half way up, so that the tall block is two halls.
  const loft = widened(upper, -1.1);
  yard.level(loft, middle, LOOKS.floor);
  yard.level(loft, middle - 0.4, LOOKS.under, true);
  strip(rig, [38, middle - 0.7, -18.6], [50, middle - 0.7, -18.6], LOOKS.lamp, 0);
  crates(rig, 46, middle, -19, 5, 5);
  band(rig, upper, first + 0.55, first + 1.1, first + 0.5, top, 0.8, LOOKS.iron, 0.07);
  band(rig, upper, first + 4.6, first + 4.9, first + 0.5, top, 0.8, LOOKS.steel, 0.12);
  band(rig, upper, top - 2.2, top - 1.1, first + 0.5, top, 0.8, LOOKS.glass, 0.06);
  const wall = (side, at) => { return { side, at, foot: first + 0.5, top, lean: 0.8 }; };
  wallSign(rig, wall("w", 33), -26.8, -18.2, top - 17, top - 8.4, LOW_SIGNS.diamond, RED_PAINT);
  wallSign(rig, wall("w", 33), -26.6, -11, top - 7, top - 3.8, HIGH_SIGNS.developer, WORN_PAINT);
  wallSign(rig, wall("s", -8.6), 35.4, 52.6, top - 7, top - 3.6, HIGH_SIGNS.developer, WORN_PAINT);
  wallSign(rig, wall("s", -8.6), 38, 47, top - 17, top - 7.8, LOW_SIGNS.diamond, RED_PAINT);
  wallSign(rig, wall("n", -29), 52.6, 35.4, top - 7, top - 3.6, HIGH_SIGNS.developer, WORN_PAINT);
  // Black air slots at the corners, three above each other.
  for (const height of [top - 9.6, top - 15, first + 8]) {
    for (let slot = 0; slot < 3; slot += 1) {
      const slotHeight = height - slot * 0.8;
      const lean = (0.8 * (slotHeight - first)) / (top - first);
      yard.box([33 + lean, slotHeight, -11], 0.3, 0.34, 3, 0, LOOKS.iron, 0);
      yard.box([53, slotHeight, -8.6 - lean], 3, 0.34, 0.3, 0, LOOKS.iron, 0);
      yard.box([53, slotHeight, -29 + lean], 3, 0.34, 0.3, 0, LOOKS.iron, 0);
    }
  }
  // The balcony and the stairs up to it.
  walkway(rig, [44, first + 0.45, -7.2], [54.6, first + 0.45, -7.2], 2.4, true);
  stairs(rig, [33.6, DECK, -7], [43.8, first + 0.45, -7], 1.5);
  // Inside.
  strip(rig, [38, first - 0.5, -18.6], [50, first - 0.5, -18.6], LOOKS.lamp, 7);
  strip(rig, [37, top - 0.8, -18.6], [51, top - 0.8, -18.6], LOOKS.coldLamp, 0);
  crates(rig, 47, DECK, -24, 5, 2.6);
  tank(rig, 38, -12.8, DECK, DECK + 5, 1.6, LOOKS.dull);
  for (const z of [-25, -21.5, -18, -14.5]) {
    terminal(rig, 34.7, first + 0.55, z, 0, 0.9);
  }
  for (const x of [39, 43, 47]) {
    terminal(rig, x, first + 0.55, -27.4, Math.PI / 2, 0.9);
  }
  crates(rig, 50, first + 0.55, -14, 4, 2);
  // The roof stands out on a flat truss all round.
  const crown = [[31.8, -30.2], [56.2, -30.2], [56.2, -7.4], [31.8, -7.4]];
  yard.level(crown, top + 0.04, LOOKS.deck);
  yard.level(crown, top - 0.3, LOOKS.under, true);
  yard.sides(crown, top - 0.3, top + 0.04, LOOKS.steel);
  for (const side of sidesOf(widened(crown, -0.15))) {
    truss(rig, [side.from[0], top - 0.35, side.from[1]], [side.to[0], top - 0.35, side.to[1]], 1.5, LOOKS.steel, 2);
  }
  clutter(rig, [36, -26, 52, -11], top, 15);
  mast(rig, 38, -24, top, 15, 1.7, 7);
  mast(rig, 51, -12, top, 10, 1.2, 5);
  radome(rig, 47, top, -24, 2.3);
  yard.turned([43, -16], [[1, top], [0.7, top + 2.6]], 10, LOOKS.steel);
  dish(rig, [42.7, top + 3.6, -16.3], 3.2, -2.2, 0.55);
  railRound(rig, crown, top + 0.04, LOOKS.steel);
  // Boxes and pipes on its walls.
  for (const [z, y] of [[-12, 3.4], [-15.4, 6], [-26, 5.4]]) {
    yard.box([33.6, DECK + y, z], 1, 1.4, 1.8, 0, LOOKS.dull, 0.1);
  }
  pipeRun(rig, [[55.4, DECK, -11], [55.4, top - 1, -11], [54, top - 0.6, -11]], 0.35, LOOKS.rust);
  pipeRun(rig, [[55.6, DECK, -12.2], [55.6, first, -12.2]], 0.5, LOOKS.steel);
}

// What stands on the open deck.
function buildDeckThings(rig) {
  const { yard, random } = rig;
  // The crimson end house in the north-east corner.
  house(rig, [[56.4, -26], [64, -18], [64, 2], [57.4, 2], [57.4, -8]], DECK, DECK + 5.8, 0.4, LOOKS.crimson, {
    holes: [{ side: "w", from: -6, to: -3, bottom: DECK, top: DECK + 3 }, { side: "e", from: -12, to: -2, bottom: DECK + 1.6, top: DECK + 3.6 }],
    thick: 0.4, floor: LOOKS.floor, rim: LOOKS.iron, roof: LOOKS.dark,
  });
  wallSign(rig, { side: "e", at: 64, foot: DECK, top: DECK + 5.8, lean: 0.4 }, 0.6, -10.4, DECK + 4, DECK + 5.4, HIGH_SIGNS.stormvogel, WHITE_PAINT);
  strip(rig, [61, DECK + 5.3, -14], [61, DECK + 5.3, -1], tinted(LOOKS.lamp, 1, 0.75, 0.4), 4);
  // Crates and reels along the way.
  crates(rig, 2, DECK, 4, 7, 4);
  crates(rig, 14, DECK, 20, 9, 5);
  crates(rig, 60, DECK, 12, 5, 2.6);
  crates(rig, 9, DECK, -2, 4, 2.4);
  reel(rig, -7, DECK, 13, 1.2, 0.5);
  reel(rig, 17.6, DECK, 6, 0.9, 1.9);
  canister(rig, 3.4, DECK, 14, 0.5, 2.2, 1.1, LOOKS.yellow);
  canister(rig, 4.6, DECK, 13, 0.5, 2.2, 1.2, LOOKS.dull);
  canister(rig, 4, DECK + 0.95, 13.5, 0.5, 2.2, 1.15, LOOKS.rust);
  tank(rig, 15.6, 27, DECK, DECK + 6.4, 1.8, LOOKS.white, { foot: LOOKS.crimson, legs: 0.8 });
  tank(rig, 20.2, 27, DECK, DECK + 6.4, 1.8, LOOKS.white, { foot: LOOKS.crimson, legs: 0.8 });
  pipeRun(rig, [[15.6, DECK + 5.4, 25.3], [15.6, DECK + 5.4, 24], [24, DECK + 5.4, 24]], 0.24, LOOKS.steel);
  // A lamp post at the corner of the rim, where one arrives.
  for (const [x, z] of [[-14, -1], [-13, 12], [-1, 28.4], [21.6, 28.4]]) {
    yard.box([x, DECK, z], 0.6, 0.5, 0.6, 0.4, LOOKS.iron, 0.06);
    yard.pipe([[x, DECK, z], [x, DECK + 4.6, z], [x + 0.9, DECK + 5.2, z]], 0.11, 6, LOOKS.steel);
    yard.box([x + 1, DECK + 5, z], 0.9, 0.18, 0.4, 0, LOOKS.lamp);
    rig.lamps.push({ at: [x + 1, DECK + 4.95, z], colour: "#fff3cf", size: 0.8, blink: 0 });
  }
  // A small crane arm at the west rim.
  yard.turned([-10.6, 4], [[1.1, DECK], [1.1, DECK + 0.6], [0.6, DECK + 0.8], [0.5, DECK + 3.4]], 12, LOOKS.yellow);
  truss(rig, [-10.6, DECK + 3.6, 4], [-18.4, DECK + 7, 7], 0.9, LOOKS.yellow, 1.3);
  yard.box([-10.2, DECK + 2.6, 3.8], 1.6, 1.4, 1.3, -0.4, LOOKS.cream, 0.1);
  yard.bar([-18.4, DECK + 6.4, 7], [-18.4, DECK - 3, 7], 0.06, 0.06, LOOKS.iron);
  yard.bar([-18.4, DECK + 4.2, 7], [-18.4, DECK + 7, 7], 0.36, 0.36, LOOKS.iron);
  yard.box([-18.4, DECK + 3.4, 7], 0.7, 0.8, 0.5, 0, LOOKS.yellow, 0.08);
  // Low steps and plates that lie over the deck.
  yard.box([19.4, DECK - 0.05, 10.4], 7, 0.28, 4.6, 0, LOOKS.deck, 0.05);
  yard.box([-4, DECK - 0.04, -6], 6, 0.16, 5, 0.12 + random() * 0.05, LOOKS.steel, 0.03);
  pipeRun(rig, [[1.4, DECK + 0.35, -25], [1.2, DECK + 0.35, -12.2], [16, DECK + 0.35, -11.9]], 0.2, LOOKS.steel);
  pipeRun(rig, [[0.9, DECK + 0.3, -25], [0.7, DECK + 0.3, -11.6], [16, DECK + 0.3, -11.3]], 0.13, LOOKS.rust);
  railRound(rig, OUTLINE, DECK, LOOKS.steel, (x, z) => { return z > 26 && x > 4 && x < 10; });
}

// Everything under the deck: legs, cross pipes, a hung gallery, stairs, pipes and the
// round white landing at the west.
function buildUnderside(rig) {
  const { yard } = rig;
  const foot = DECK - 9.05;
  for (const [x, z] of LEGS) {
    leg(rig, x, z, foot + 0.3, 3);
  }
  crossPipe(rig, LEGS[0], LEGS[1], 5.6, 1.05, true);
  crossPipe(rig, LEGS[0], LEGS[2], 5.6, 1.05, true);
  crossPipe(rig, LEGS[1], LEGS[3], 5.6, 1.05, true);
  crossPipe(rig, LEGS[2], LEGS[3], 5.6, 1.05, false);
  crossPipe(rig, LEGS[2], LEGS[4], 5.6, 1.05, true);
  crossPipe(rig, LEGS[3], LEGS[5], 5.6, 1.05, true);
  crossPipe(rig, LEGS[4], LEGS[5], 5.6, 1.05, false);
  // The hung gallery: along the middle, across, and out to the west.
  const low = foot - 3.6;
  const paths = [[[2, low, -6], [46, low, -6]], [[2, low, 8], [46, low, 8]], [[10, low, -6], [10, low, 8]], [[38, low, -6], [38, low, 8]], [[2, low, -6], [-13, low, -6]]];
  for (const [from, to] of paths) {
    walkway(rig, from, to, 2.2, true);
    const long = Math.hypot(to[0] - from[0], to[2] - from[2]);
    const count = Math.round(long / 6);
    for (let index = 0; index <= count; index += 1) {
      const share = index / count;
      const [x, z] = [from[0] + (to[0] - from[0]) * share, from[2] + (to[2] - from[2]) * share];
      let side = [0, 1.05];
      if (Math.abs(to[2] - from[2]) > 1) {
        side = [1.05, 0];
      }
      yard.bar([x + side[0], low, z + side[1]], [x + side[0], foot, z + side[1]], 0.12, 0.12, LOOKS.steel);
      yard.bar([x - side[0], low, z - side[1]], [x - side[0], foot, z - side[1]], 0.12, 0.12, LOOKS.steel);
    }
  }
  // A control room hung between them.
  house(rig, [[18, -5], [31, -5], [31, 7], [18, 7]], low - 0.2, foot, -0.3, LOOKS.dull, {
    holes: [
      { side: "w", from: -2, to: 1, bottom: low - 0.2, top: low + 2.6 }, { side: "e", from: 2, to: 5, bottom: low - 0.2, top: low + 2.6 },
      { side: "n", from: 19.4, to: 29.6, bottom: low + 0.9, top: low + 2.7 }, { side: "s", from: 19.4, to: 29.6, bottom: low + 0.9, top: low + 2.7 },
    ],
    thick: 0.3, floor: LOOKS.floor, roof: null,
  });
  yard.level([[18, -5], [31, -5], [31, 7], [18, 7]], low - 0.2, LOOKS.under, true);
  strip(rig, [20, foot - 0.3, 1], [29, foot - 0.3, 1], LOOKS.coldLamp, 6);
  terminal(rig, 22, low - 0.15, 5.6, -Math.PI / 2, 1);
  terminal(rig, 25, low - 0.15, 5.6, -Math.PI / 2, 1);
  crates(rig, 28, low - 0.15, -2.6, 3, 1.4);
  // Lamps and pipes along the flat bottom.
  for (const [x, z] of [[4, 0], [14, 0], [35, 0], [46, 0], [14, -17], [38, -17], [14, 17], [38, 17]]) {
    strip(rig, [x - 1.6, foot - 0.55, z], [x + 1.6, foot - 0.55, z], LOOKS.lamp, 7);
    rig.lamps.push({ at: [x, foot - 0.7, z], colour: "#ffe2a4", size: 0.9, blink: 0 });
  }
  pipeRun(rig, [[-9, foot - 0.9, -12], [55, foot - 0.9, -12]], 0.55, LOOKS.rust);
  pipeRun(rig, [[-9, foot - 0.8, -10.4], [55, foot - 0.8, -10.4]], 0.34, LOOKS.steel);
  pipeRun(rig, [[-9, foot - 1, 13], [55, foot - 1, 13]], 0.7, LOOKS.dull);
  pipeRun(rig, [[34, foot - 0.7, -24], [34, foot - 0.7, 24]], 0.3, LOOKS.yellow);
  for (const [x, z] of [[9, 13], [30, 13], [30, -12], [47, -12]]) {
    pipeRun(rig, [[x, foot - 0.6, z], [x, foot - 4, z], [x, -6, z]], 0.42, LOOKS.iron);
  }
  // The round landing at the west, hung from the deck's edge.
  const landing = [];
  for (let step = 0; step < 18; step += 1) {
    const angle = step / 18 * Math.PI * 2;
    landing.push([-19 + Math.cos(angle) * 6.4, -6 + Math.sin(angle) * 6.4]);
  }
  yard.level(landing, low, LOOKS.deck);
  yard.turned([-19, -6], [[0.8, low - 2.6], [4.4, low - 1.6], [6.3, low - 0.5], [6.55, low - 0.2], [6.55, low + 0.02]], 26, LOOKS.white);
  yard.level(landing.map(([x, z]) => { return [-19 + (x + 19) * 0.13, -6 + (z + 6) * 0.13]; }), low - 2.6, LOOKS.iron, true);
  railRound(rig, landing, low, LOOKS.steel, (x) => { return x > -14.4; });
  crates(rig, -21, low, -8.4, 4, 1.7);
  for (const z of [-10.5, -1.5]) {
    yard.bar([-15.2, low - 0.1, z], [-11.4, foot + 0.4, z], 0.3, 0.3, LOOKS.steel, 0.04);
  }
  yard.pipe([[-24, low, -4], [-24, low + 3.4, -4]], 0.1, 6, LOOKS.steel);
  rig.lamps.push({ at: [-24, low + 3.5, -4], colour: "#ff3a20", size: 0.7, blink: 1.4 });
  // Stairs from the deck's south rim down past the hull, in two flights.
  const south = 32.4;
  yard.block([[4, 30], [10, 30], [10, 34], [4, 34]], DECK - 0.4, DECK, LOOKS.steel, LOOKS.deck, true);
  stairs(rig, [18, DECK - 6, south], [10, DECK, south], 1.8);
  walkway(rig, [18, DECK - 6, south], [22, DECK - 6, south], 3.4, true);
  stairs(rig, [14, low, 35], [21, DECK - 6, 34.4], 1.8);
  walkway(rig, [14, low, 35.4], [14, low, 8], 2.2, true);
  for (const x of [6, 14, 21]) {
    yard.bar([x, DECK - 6.2, 33], [x, DECK - 3, 29], 0.24, 0.24, LOOKS.iron, 0.03);
  }
  rail(rig, [[4, DECK, 30.2], [4, DECK, 33.8], [9.8, DECK, 33.8]]);
}

export async function buildStormvogel(rig, breathe) {
  const { yard } = rig;
  yard.shiftBy(0);
  hull(rig, OUTLINE, DECK, { depth: 6.6, inset: 3.4, look: LOOKS.crimson, belt: 2, ports: true });
  // The names on the hull, leaning out with it.
  sign(rig, [-13.7, -10], [-13.7, 7], DECK - 7, DECK - 3.6, HIGH_SIGNS.stormvogel, WHITE_PAINT, -1.75);
  sign(rig, [8, 27.5], [36, 27.5], DECK - 7.4, DECK - 3.2, HIGH_SIGNS.stormvogel, WHITE_PAINT, -2.16);
  sign(rig, [44, -27.5], [12, -27.5], DECK - 7.4, DECK - 3.2, HIGH_SIGNS.stormvogel, WHITE_PAINT, -2.16);
  sign(rig, [63.5, 14], [63.5, -14], DECK - 7.4, DECK - 3.2, HIGH_SIGNS.stormvogel, WHITE_PAINT, -2.16);
  buildRim(rig);
  await breathe();
  yard.shiftBy(0.21);
  buildTower(rig);
  await breathe();
  yard.shiftBy(0.47);
  buildRedBlock(rig);
  buildHall(rig);
  await breathe();
  yard.shiftBy(0.63);
  buildBlock(rig);
  await breathe();
  yard.shiftBy(0.84);
  buildDeckThings(rig);
  await breathe();
  buildUnderside(rig);
  yard.shiftBy(0);
  await breathe();
}

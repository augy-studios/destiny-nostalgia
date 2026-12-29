// Explore: the Stormvogel 02, the rig in the middle of the Sinking Docks: its deck with
// the netted rim, the white tower, the red walls that join it to the big sloped hall, the
// passage under them to the open back deck, the white drum at the north rim, and the
// crimson hull with its legs and pipes.
//
// The hall and the tower are only known from outside, so they are closed.

import { HOME_DECK, PIPE_HEIGHT, roundedBox } from "./sinking-docks-around-plan.js";
import { BLACK_PAINT, HIGH_SIGNS, LOOKS, LOW_SIGNS, MORE_SIGNS, SAND_PAINT, WHITE_PAINT, band, canister, clutter, crate, crossPipe, dish, house, hull, ladder, leg, mast, pipeRun, radome, rail, railRound, reel, sign, skin, strip, tinted, truss, walkway, wallSign } from "./sinking-docks-around-kit.js";
import { container, hangingNet, markedCrate, paintedWall, ringMark, roundDoor } from "./sinking-docks-around-frame.js";
import { sidesOf, widened } from "./midtown-around-shapes.js";

const DECK = HOME_DECK;
const OUTLINE = [[-16, -14], [-10, -27], [4, -30], [58, -30], [66, -20], [66, 22], [58, 30], [0, 30], [-12, 22], [-16, 10]];
const LEGS = [[-4, -18], [-4, 16], [24, -20], [24, 20], [52, -20], [52, 20]];
const TOWER = { fromX: 2, toX: 20, fromZ: -28, toZ: -13, top: DECK + 12, lean: 0.9 };
const HALL = { fromX: 24, toX: 47, fromZ: -4, toZ: 25, top: DECK + 15 };
// The red house over the passage: how high its floor hangs, and its top.
const BRIDGE = { fromX: 19.4, toX: 28.4, fromZ: -25, toZ: 1.6, floor: DECK + 3.7, top: DECK + 11.8 };

// Its west wall: where it stands at its foot and its head, and between which z.
const WEST = { foot: 23.2, head: 26.2, fromZ: -12.9, toZ: 1.6 };

const GREY_BAND = tinted(LOOKS.skirt, 1.35, 1.2, 1.25);

/* ------------------------------------------------------------------ */
/* The rim                                                              */
/* ------------------------------------------------------------------ */

// The netting that stands out from the deck on brackets, along the west and the south,
// with a strip of grating inside it.
function buildRim(rig) {
  const { yard, cut, random } = rig;
  const reach = 3;
  for (const side of sidesOf(OUTLINE)) {
    const middle = [(side.from[0] + side.to[0]) / 2, (side.from[1] + side.to[1]) / 2];
    if (middle[0] > 40 || (middle[1] < -20 && middle[0] > 10)) {
      continue;
    }
    const count = Math.max(1, Math.round(side.long / 4));
    for (let index = 0; index < count; index += 1) {
      const [start, end] = [index / count * side.long + 0.12, (index + 1) / count * side.long - 0.12];
      // The place at a length along the side, metres out from it, and a height.
      const at = (along, out, up) => {
        return [side.from[0] + side.along[0] * along + side.out[0] * out, DECK + up, side.from[1] + side.along[1] * along + side.out[1] * out];
      };
      const lift = 0.24 + random() * 0.2;
      const corners = [at(end, 0.1, -0.12), at(start, 0.1, -0.12), at(start, reach, lift), at(end, reach, lift + random() * 0.12)];
      cut.face(corners, tinted(LOOKS.net, 0.8 + random() * 0.4, 0.8 + random() * 0.4, 0.8 + random() * 0.3));
      for (let edge = 0; edge < 4; edge += 1) {
        yard.bar(corners[edge], corners[(edge + 1) % 4], 0.13, 0.13, LOOKS.steel, 0.02);
      }
      yard.bar(at((start + end) / 2, 0.1, -0.12), at((start + end) / 2, reach, lift), 0.1, 0.1, LOOKS.steel);
      yard.bar(at(start + 0.3, 0.1, -1.4), at(start + 0.3, reach * 0.8, lift * 0.6 - 0.16), 0.18, 0.18, LOOKS.iron);
      // The grating on the deck's side of it.
      yard.face([at(end, -1.5, 0.07), at(start, -1.5, 0.07), at(start, -0.05, 0.07), at(end, -0.05, 0.07)], tinted(LOOKS.grating, 0.79, 0.86, 0.84));
      yard.bar(at(start, -1.55, 0.05), at(end, -1.55, 0.05), 0.12, 0.12, LOOKS.steel, 0.02);
    }
  }
}

/* ------------------------------------------------------------------ */
/* The tower                                                            */
/* ------------------------------------------------------------------ */

// The tower's walls: a skirt, a thin red line, black slats at two corners, "02" to the
// west and the north, and on the south the red hatch, two bright pipes and a duct.
function buildTower(rig) {
  const { yard } = rig;
  const { fromX, toX, fromZ, toZ, top, lean } = TOWER;
  const outline = roundedBox(fromX, fromZ, toX, toZ, 2.4, rig.level + 2);
  house(rig, outline, DECK, top, lean, LOOKS.white, { rim: LOOKS.steel });
  band(rig, outline, DECK + 0.02, DECK + 1.5, DECK, top, lean, LOOKS.skirt, 0.05);
  band(rig, outline, DECK + 1.5, DECK + 1.72, DECK, top, lean, tinted(LOOKS.redSteel, 1.3, 1, 1), 0.06);
  for (const height of [DECK + 6.4, DECK + 11]) {
    band(rig, outline, height, height + 0.12, DECK, top, lean, LOOKS.steel, 0.12);
  }
  // The place on the tower's skin `along` metres round from a corner.
  const ring = widened(outline, 0.07);
  // Two short black slats, one over the other, bent round a corner of the outline.
  function slats(isMine) {
    for (const height of [DECK + 7.6, DECK + 9]) {
      const back = lean * (height - DECK) / (top - DECK);
      const line = widened(ring, -back);
      sidesOf(line).forEach((side) => {
        const middle = [(side.from[0] + side.to[0]) / 2, (side.from[1] + side.to[1]) / 2];
        if (!isMine(middle)) {
          return;
        }
        let [from, to] = [side.from, side.to];
        if (side.long > 4) {
          // On the flat walls they go on for a little way only.
          const reach = 3.6;
          if (middle[1] > toZ - 2 || middle[1] < fromZ + 2) {
            if (Math.abs(side.from[0] - fromX) < 5 === (isMine([fromX, middle[1]]))) {
              to = [side.from[0] + side.along[0] * reach, side.from[1] + side.along[1] * reach];
            } else {
              from = [side.to[0] - side.along[0] * reach, side.to[1] - side.along[1] * reach];
            }
          } else if (Math.abs(side.from[1] - toZ) < 5 === (isMine([middle[0], toZ]))) {
            to = [side.from[0] + side.along[0] * reach, side.from[1] + side.along[1] * reach];
          } else {
            from = [side.to[0] - side.along[0] * reach, side.to[1] - side.along[1] * reach];
          }
        }
        yard.bar([from[0], height, from[1]], [to[0], height, to[1]], 0.3, 0.5, LOOKS.black, 0.05);
        yard.bar([from[0], height + 0.3, from[1]], [to[0], height + 0.3, to[1]], 0.46, 0.1, LOOKS.steel);
      });
    }
  }
  slats(([x, z]) => { return x < fromX + 9 && z > toZ - 8; });
  slats(([x, z]) => { return x > toX - 9 && z < fromZ + 8; });

  const west = { side: "w", at: fromX, foot: DECK, top, lean };
  const north = { side: "n", at: fromZ, foot: DECK, top, lean };
  wallSign(rig, west, -25, -18.6, DECK + 3.2, DECK + 7.8, LOW_SIGNS.two, BLACK_PAINT);
  wallSign(rig, west, -25.2, -18.2, DECK + 2, DECK + 3, HIGH_SIGNS.stormvogel, BLACK_PAINT);
  wallSign(rig, north, 10.6, 4.4, DECK + 4, DECK + 8.4, LOW_SIGNS.two, BLACK_PAINT);
  wallSign(rig, north, 10.9, 4.1, DECK + 2.7, DECK + 3.7, HIGH_SIGNS.stormvogel, BLACK_PAINT);

  // The south wall. How far back it lies at a height.
  function southAt(height) {
    return toZ - lean * (height - DECK) / (top - DECK);
  }
  // The recess with the round red hatch, and its balcony.
  const hatch = DECK + 5.6;
  const [left, right] = [5.6, 9.4];
  yard.box([(left + right) / 2, hatch - 1.9, southAt(hatch) - 0.02], right - left, 4.3, 0.24, 0, LOOKS.iron, 0.06);
  for (const x of [left, right]) {
    yard.box([x, hatch - 2, southAt(hatch) + 0.16], 0.24, 4.5, 0.5, 0, LOOKS.steel, 0.05);
  }
  yard.box([(left + right) / 2, hatch + 2.35, southAt(hatch) + 0.2], right - left + 0.5, 0.26, 0.7, 0, LOOKS.steel, 0.05);
  roundDoor(rig, [(left + right) / 2, hatch, southAt(hatch) + 0.06], Math.PI / 2, 1.45, tinted(LOOKS.crimson, 1.2, 1, 1));
  const balcony = hatch - 2.05;
  yard.block([[left - 0.7, southAt(balcony) - 0.1], [right + 0.7, southAt(balcony) - 0.1], [right + 0.7, toZ + 1.7], [left - 0.7, toZ + 1.7]], balcony - 0.34, balcony, LOOKS.dark, LOOKS.grip, true);
  rail(rig, [[left - 0.6, balcony, toZ - 0.3], [left - 0.6, balcony, toZ + 1.6], [right + 0.6, balcony, toZ + 1.6], [right + 0.6, balcony, toZ - 0.3]]);
  hangingNet(rig, [left - 0.6, balcony + 1.1, toZ + 1.66], [left + 1.6, balcony + 1, toZ + 1.66], 1);
  for (const x of [left + 0.3, right - 0.3]) {
    yard.bar([x, balcony - 0.2, toZ + 1.2], [x, balcony - 1.5, southAt(balcony - 1.4) + 0.05], 0.2, 0.24, LOOKS.iron, 0.03);
  }
  wallSign(rig, { side: "s", at: toZ, foot: DECK, top, lean }, 5.4, 10, DECK + 2.3, DECK + 3, MORE_SIGNS.smoking, [0.3, 0.09, 0.07]);
  // Two bright pipes down the wall, with cuffs.
  for (const x of [11.6, 12.2]) {
    pipeRun(rig, [[x, DECK + 1.9, southAt(DECK + 1.9) + 0.42], [x, top - 0.8, southAt(top - 0.8) + 0.42]], 0.19, tinted(LOOKS.steel, 1.7, 1.75, 1.7));
  }
  yard.box([11.9, DECK + 1.5, toZ + 0.2], 1.5, 0.5, 0.7, 0, LOOKS.iron, 0.06);
  // Painted corner: white, a bent grey band, then red that runs on into the passage.
  const shell = 0.09;
  paintedWall(rig, (share, up) => {
    const height = DECK + 1.74 + (top - 0.5 - DECK - 1.74) * up;
    return [13.4 + (toX - 2 - 13.4) * share, height, southAt(height) + shell];
  }, [(up) => { return 0.86 - 0.62 * Math.pow(up, 2.2); }, (up) => { return 1 - 0.52 * Math.pow(up, 2); }], [LOOKS.white, GREY_BAND, LOOKS.crimson], [5, 9, 14][rig.level]);
  // The covered duct along the top, over the red wall too.
  yard.bar([3.4, top - 1.05, toZ + 0.1], [20.4, top - 1.05, toZ + 0.1], 1.2, 0.9, LOOKS.dull, 0.18);
  for (let x = 4.6; x < 20; x += 2.6) {
    yard.box([x, top - 1.6, toZ + 0.1], 0.2, 1.1, 1.36, 0, LOOKS.steel, 0.04);
  }
  // Fat pipes and a low girder along the wall's foot.
  pipeRun(rig, [[3.6, DECK + 0.55, toZ + 0.9], [18.6, DECK + 0.55, toZ + 0.9]], 0.32, LOOKS.steel);
  pipeRun(rig, [[3.6, DECK + 1.15, toZ + 0.6], [18.6, DECK + 1.15, toZ + 0.6]], 0.17, LOOKS.rust);

  // The roof: a flat truss with cut corners, far out over the walls, rails, dish, masts.
  const wide = [[-1.6, -26], [2.4, -30.4], [18, -30.4], [22, -26], [22, -14], [18, -9.8], [2.4, -9.8], [-1.6, -14]];
  const roof = top + 1.5;
  yard.level(wide, roof, LOOKS.deck);
  yard.level(wide, roof - 0.3, LOOKS.under, true);
  yard.sides(wide, roof - 0.3, roof, LOOKS.steel);
  rig.shade.push({ outline: wide, top: roof });
  for (const side of sidesOf(widened(wide, -0.15))) {
    truss(rig, [side.from[0], roof - 0.35, side.from[1]], [side.to[0], roof - 0.35, side.to[1]], 1.3, LOOKS.steel, 1.7);
  }
  // Slanted struts from the walls out to its edge.
  for (let x = 4; x <= 18; x += 2.8) {
    for (const [wall, edge] of [[toZ - lean, -10.2], [fromZ + lean, -30]]) {
      yard.bar([x, top - 1, wall], [x, roof - 0.5, edge], 0.2, 0.26, LOOKS.iron, 0.03);
    }
  }
  railRound(rig, wide, roof, LOOKS.steel);
  yard.turned([6.8, -19], [[1.4, roof], [1.2, roof + 0.8], [0.8, roof + 1], [0.7, roof + 2]], 14, LOOKS.steel);
  dish(rig, [6.4, roof + 3, -18.6], 3.9, 2.2, 0.72);
  mast(rig, 3.4, -25.4, roof, 10, 1.2, 5);
  radome(rig, 17, roof, -14, 1.2);
  clutter(rig, [3, -28, 19, -23], roof, 6);
  ladder(rig, 1.4, -21.4, DECK + 1.6, roof + 1, [-1, 0]);
  rig.lamps.push({ at: [-1.4, roof + 1.2, -14], colour: "#ff3a20", size: 0.6, blink: 1.5 });
}

/* ------------------------------------------------------------------ */
/* The red walls and the passage                                        */
/* ------------------------------------------------------------------ */

// The house that joins tower and hall: red walls over a steel floor, and under it the
// passage from the main deck to the back deck, with the round door in its north side.
function buildBridge(rig) {
  const { yard } = rig;
  const { fromX, toX, fromZ, toZ, floor, top } = BRIDGE;
  const rows = [5, 9, 14][rig.level];
  // Its west face, over the passage.
  // It leans like the hall's own wall and runs into that.
  yard.face([[WEST.foot, floor, WEST.fromZ], [WEST.foot, floor, WEST.toZ], [WEST.head, top, WEST.toZ], [WEST.head, top, WEST.fromZ]], LOOKS.crimson);
  yard.face([[fromX, floor, WEST.fromZ], [WEST.foot, floor, WEST.fromZ], [WEST.head, top, WEST.fromZ], [fromX, top, WEST.fromZ]], LOOKS.crimson);
  sign(rig, [WEST.foot, -11.2], [WEST.foot, -5.4], floor + 1.1, floor + 2, MORE_SIGNS.safety, SAND_PAINT, (WEST.head - WEST.foot) * 0.9 / (top - floor) + 0.32);
  yard.bar([WEST.foot - 0.06, floor, -9.4], [WEST.head - 0.06, top, -9.4], 0.2, 0.34, LOOKS.steel, 0.04);
  // Its long east face: red, a bent grey band, then white as far as the tower's corner.
  paintedWall(rig, (share, up) => {
    return [toX, floor + (top - floor) * up, toZ + (fromZ - toZ) * share];
  }, [(up) => { return 0.6 - 0.09 * Math.sin(up * 5.2 + 0.4) - 0.1 * Math.pow(1 - up, 3); }, (up) => { return 0.7 - 0.09 * Math.sin(up * 5.2 + 0.4) - 0.16 * Math.pow(1 - up, 3); }], [LOOKS.crimson, GREY_BAND, LOOKS.white], rows);
  sign(rig, [toX, toZ - 5.6], [toX, toZ - 10.6], floor + 0.9, floor + 1.7, MORE_SIGNS.safety, SAND_PAINT);
  yard.face([[toX, floor, fromZ], [fromX, floor, fromZ], [fromX, top, fromZ], [toX, top, fromZ]], LOOKS.dull);
  sign(rig, [toX, -18.4], [toX, -23.8], floor + 3, floor + 6.6, LOW_SIGNS.two, [0.36, 0.4, 0.34]);
  const plan = [[fromX, fromZ], [toX, fromZ], [toX, toZ], [WEST.foot, toZ], [WEST.foot, WEST.fromZ], [fromX, WEST.fromZ]];
  yard.level([[fromX, fromZ], [toX, fromZ], [toX, toZ], [WEST.head, toZ], [WEST.head, WEST.fromZ], [fromX, WEST.fromZ]], top, LOOKS.dark);
  yard.level(plan, floor, LOOKS.under, true);
  rig.shade.push({ outline: plan, top });
  for (const side of sidesOf(widened(plan, 0.12))) {
    if (side.out[0] > -0.5) {
      yard.bar([side.from[0], top, side.from[1]], [side.to[0], top, side.to[1]], 0.4, 0.4, LOOKS.iron, 0.06);
    }
    if (side.out[1] > -0.5) {
      // The steel sill it ends on, with a strip of grating over it.
      yard.bar([side.from[0], floor - 0.16, side.from[1]], [side.to[0], floor - 0.16, side.to[1]], 0.7, 0.34, LOOKS.steel, 0.05);
    }
  }
  // The girders under its floor, loose cables, one white lamp.
  for (const x of [21.4, 23.6, 25.8]) {
    yard.bar([x, floor - 0.26, -13], [x, floor - 0.26, toZ], 0.26, 0.44, LOOKS.iron, 0.04);
  }
  for (const [from, to, sag] of [[[20, floor - 0.4, -11], [27, floor - 0.5, -6.6], 0.8], [[20.2, floor - 0.4, -8.4], [27.2, floor - 0.4, -9.4], 0.6], [[20, floor - 0.3, -6], [27, floor - 0.4, -5.2], 1]]) {
    const path = [];
    for (let step = 0; step <= 6; step += 1) {
      const share = step / 6;
      path.push([from[0] + (to[0] - from[0]) * share, from[1] - sag * 4 * share * (1 - share), from[2] + (to[2] - from[2]) * share]);
    }
    yard.pipe(path, 0.09, 6, [LOOKS.black, tinted(LOOKS.orange, 0.7, 0.6, 0.6), LOOKS.black][Math.round(sag * 10) % 3]);
  }
  strip(rig, [20.6, floor - 0.5, -12.3], [22.4, floor - 0.5, -12.3], LOOKS.lamp, 7);
  rig.lamps.push({ at: [21.5, floor - 0.6, -12.2], colour: "#fff6e0", size: 0.9, blink: 0 });

  // North of the passage: a wall of concrete with fat pipes and the round door 3E.
  const room = [[18.4, -24.6], [toX - 0.4, -24.6], [toX - 0.4, -13.4], [18.4, -13.4]];
  yard.sides(room, DECK, floor - 0.02, LOOKS.concrete);
  yard.box([(18.4 + toX) / 2, DECK, -13.36], toX - 19, 0.4, 0.34, 0, LOOKS.iron, 0.05);
  const door = [23.4, DECK + 1.72, -13.36];
  roundDoor(rig, door, Math.PI / 2, 1.56, tinted(LOOKS.crimson, 0.9, 0.8, 0.8));
  sign(rig, [23, -12.98], [23.8, -12.98], DECK + 2.4, DECK + 2.8, MORE_SIGNS.door, WHITE_PAINT);
  pipeRun(rig, [[18.8, DECK + 2.4, -13], [21, DECK + 2.4, -13]], 0.2, LOOKS.steel);
  pipeRun(rig, [[18.8, DECK + 1.7, -12.96], [21, DECK + 1.7, -12.96]], 0.26, LOOKS.dull);
  yard.box([26.2, DECK + 1.1, -13.2], 0.6, 0.8, 0.3, 0, LOOKS.yellow, 0.05);
  // White hatching before the door, painted a finger over the plates.
  for (let stripe = 0; stripe < 7; stripe += 1) {
    const x = 21.6 + stripe * 0.6;
    yard.face([[x, DECK + 0.03, -10.9], [x + 0.26, DECK + 0.03, -10.9], [x + 0.9, DECK + 0.03, -12.2], [x + 0.64, DECK + 0.03, -12.2]], LOOKS.cream);
  }
  // The gutter with its grating along the hall's side.
  yard.face([[17.6, DECK + 0.05, -4.9], [28.4, DECK + 0.05, -4.9], [28.4, DECK + 0.05, -6], [17.6, DECK + 0.05, -6]], tinted(LOOKS.grating, 0.79, 0.86, 0.84));
  yard.bar([17.6, DECK + 0.12, -6.06], [28.4, DECK + 0.12, -6.06], 0.16, 0.22, LOOKS.steel, 0.03);
  pipeRun(rig, [[17.6, DECK + 0.35, -4.4], [29.4, DECK + 0.35, -4.4]], 0.3, LOOKS.dull);
  // What was left there: a crate under a net, bottles, a canister.
  crate(rig, 26, DECK, -11.6, 1.7, 1.1, 1.3, 0.3, [0.9, 0.62, 0.4]);
  hangingNet(rig, [25, DECK + 1.5, -10.8], [27, DECK + 1.3, -10.8], 1.3, tinted(LOOKS.net, 0.8, 0.9, 0.5));
  canister(rig, 20, DECK, -8.2, 0.24, 1.4, 0.4, LOOKS.steel);
}

/* ------------------------------------------------------------------ */
/* The hall                                                             */
/* ------------------------------------------------------------------ */

// The hall's walls bend in as they rise: how far at each height over the deck.
const BENDS = [[0, 0], [5, 1.35], [10, 3], [12.6, 4.1], [14.2, 5.2], [15, 7]];

// How far in the hall's skin lies at a height over the deck.
function bendAt(up) {
  for (let index = 1; index < BENDS.length; index += 1) {
    if (up <= BENDS[index][0]) {
      const share = (up - BENDS[index - 1][0]) / (BENDS[index][0] - BENDS[index - 1][0]);
      return BENDS[index - 1][1] + (BENDS[index][1] - BENDS[index - 1][1]) * share;
    }
  }
  return BENDS[BENDS.length - 1][1];
}

function buildHallShell(rig) {
  const { yard } = rig;
  const { fromX, toX, fromZ, toZ, top } = HALL;
  // The north end stands straighter than the other walls, so the plan slides south a
  // little as it shrinks.
  function planAt(bend) {
    const round = 1.5 + bend * 0.25;
    return roundedBox(fromX + bend, fromZ + bend * 0.36, toX - bend, toZ - bend, round, rig.level + 1);
  }
  for (let tier = 0; tier < BENDS.length - 1; tier += 1) {
    const [low, high] = [BENDS[tier], BENDS[tier + 1]];
    skin(rig, planAt(low[1]), planAt(high[1]), DECK + low[0], DECK + high[0], LOOKS.white);
  }
  const last = BENDS[BENDS.length - 1];
  yard.level(planAt(last[1]), top, LOOKS.dull);
  rig.shade.push({ outline: planAt(3), top: top - 1 });
  // The grey-green skirt and the red line over it.
  skin(rig, widened(planAt(0), 0.05), widened(planAt(bendAt(1.5)), 0.05), DECK + 0.02, DECK + 1.5, LOOKS.skirt);
  skin(rig, widened(planAt(bendAt(1.5)), 0.06), widened(planAt(bendAt(1.68)), 0.06), DECK + 1.5, DECK + 1.68, tinted(LOOKS.redSteel, 1.2, 1, 1));
  // A round pipe where the walls turn into the roof, and seams across the long sides.
  for (const side of sidesOf(widened(planAt(4.3), 0.1))) {
    yard.bar([side.from[0], DECK + 13, side.from[1]], [side.to[0], DECK + 13, side.to[1]], 0.22, 0.22, LOOKS.steel, 0.04);
  }
}

// The place on the hall's west wall at a z and a height over the deck, `out` in front.
function westWall(z, up, out) {
  return [HALL.fromX + bendAt(up) - out, DECK + up, z];
}

// Lays a sign on the west wall, in slices so that it bends with it.
function westSign(rig, from, to, low, high, area, tint) {
  const slices = 4;
  const [left, foot, right, head] = area.box;
  for (let slice = 0; slice < slices; slice += 1) {
    const [start, end] = [slice / slices, (slice + 1) / slices];
    const [bottom, top] = [low + (high - low) * start, low + (high - low) * end];
    rig.cut.picture([westWall(from, bottom, 0.1), westWall(to, bottom, 0.1), westWall(to, top, 0.1), westWall(from, top, 0.1)], { sheet: area.sheet, tile: 1, colour: tint }, [left, foot + (head - foot) * start, right, foot + (head - foot) * end]);
  }
}

function buildHall(rig) {
  const { yard } = rig;
  const { fromX, toX, fromZ, toZ, top } = HALL;
  buildHallShell(rig);
  const rows = [6, 10, 16][rig.level];
  // The west wall's north end is red, with a bent grey band before the white begins.
  paintedWall(rig, (share, up) => {
    const height = 0.9 + 12 * up;
    return westWall(fromZ + 1.6 + bendAt(height) * 0.36 + (4.6 - fromZ - 1.6) * share, height, 0.085);
  }, [(up) => { return 0.62 + 0.1 * up - 0.3 * Math.pow(1 - up, 6); }, (up) => { return 0.76 + 0.1 * up + 0.24 * Math.pow(1 - up, 5); }], [LOOKS.crimson, GREY_BAND, LOOKS.white], rows);
  // A bent pipe on the red wall and two paper notices.
  pipeRun(rig, [westWall(-1.2, 0.9, 0.3), westWall(-1.2, 3.4, 0.4), westWall(-0.6, 3.7, 0.4), westWall(1, 3.9, 0.36)], 0.13, LOOKS.steel);
  for (const [z, up, tint] of [[-2.1, 1.9, LOOKS.cream], [-1.7, 1.9, tinted(LOOKS.yellow, 1, 1, 0.8)], [-1.9, 2.4, LOOKS.cream]]) {
    yard.face([westWall(z, up, 0.13), westWall(z + 0.34, up, 0.13), westWall(z + 0.34, up + 0.42, 0.13), westWall(z, up + 0.42, 0.13)], tint);
  }

  // The recess with the oval door, on its own platform.
  const [from, to] = [5.4, 8.6];
  const door = 4;
  for (let step = 0; step < 5; step += 1) {
    const [low, high] = [0.9 + step * 2.04, 0.9 + (step + 1) * 2.04];
    yard.face([westWall(from, low, 0.12), westWall(to, low, 0.12), westWall(to, high, 0.12), westWall(from, high, 0.12)], tinted(LOOKS.dark, 1.2, 1.4, 1.1));
    for (const z of [from, to]) {
      yard.bar(westWall(z, low, 0.3), westWall(z, high, 0.3), 0.34, 0.5, LOOKS.dull, 0.06);
    }
  }
  yard.bar(westWall(from - 0.1, 11.1, 0.34), westWall(to + 0.1, 11.1, 0.34), 0.5, 0.4, LOOKS.steel, 0.06);
  // The oval door: a rounded plate in a frame, with a small pane.
  const sides = [10, 16, 22][rig.level];
  const rim = [];
  for (let step = 0; step < sides; step += 1) {
    const angle = step / sides * Math.PI * 2;
    const [across, up] = [Math.cos(angle), Math.sin(angle)];
    rim.push([7 + Math.sign(across) * Math.pow(Math.abs(across), 0.55) * 0.72, door + 1.35 + Math.sign(up) * Math.pow(Math.abs(up), 0.55) * 1.22]);
  }
  yard.face(rim.map(([z, up]) => { return westWall(z, up, 0.24); }), tinted(LOOKS.crimson, 0.9, 0.9, 0.9));
  rim.forEach((spot, index) => {
    const next = rim[(index + 1) % sides];
    yard.bar(westWall(spot[0], spot[1], 0.26), westWall(next[0], next[1], 0.26), 0.16, 0.16, LOOKS.steel, 0.03);
  });
  yard.box([westWall(7, door + 1.9, 0.3)[0], DECK + door + 1.7, 7], 0.1, 0.44, 0.24, 0, LOOKS.coldLamp);
  const platform = DECK + door - 0.14;
  const wall = HALL.fromX + bendAt(door);
  yard.block([[wall - 3.1, 4.6], [wall, 4.6], [wall, 9.8], [wall - 3.1, 9.8]], platform - 0.24, platform, LOOKS.steel, LOOKS.grip, true);
  rail(rig, [[wall - 3, platform, 4.7], [wall - 3, platform, 6.2]], LOOKS.steel);
  rail(rig, [[wall - 3, platform, 7.4], [wall - 3, platform, 9.7], [wall - 0.5, platform, 9.7]], tinted(LOOKS.orange, 1, 0.9, 0.8));
  ladder(rig, wall - 3.2, 6.8, DECK, platform + 1, [-1, 0]);
  for (const z of [5, 9.4]) {
    yard.bar([wall - 2.8, platform - 0.2, z], [HALL.fromX + bendAt(1.6), DECK + 1.6, z], 0.2, 0.2, LOOKS.iron, 0.03);
  }
  hangingNet(rig, [wall - 3.16, platform + 0.2, 7.6], [wall - 3.16, platform + 0.1, 9.8], 3.4, tinted(LOOKS.net, 1.1, 1.05, 0.7));
  strip(rig, [wall - 3.16, platform - 0.5, 8.4], [wall - 3.16, platform - 0.5, 9.6], LOOKS.lamp, 0);
  rig.lamps.push({ at: [wall - 3.3, platform - 0.4, 9], colour: "#fff0cf", size: 0.45, blink: 0 });
  yard.box([wall - 1, platform, 5.3], 0.9, 0.6, 0.7, 0.2, LOOKS.cream, 0.05);
  // The thick hose that comes down beside it and hangs over to the red wall.
  pipeRun(rig, [westWall(4.2, 12, 0.4), westWall(4.2, 6.2, 0.4), westWall(4.7, 4.6, 0.7)], 0.24, LOOKS.dull);
  yard.pipe([westWall(4.7, 4.6, 0.7), westWall(3.6, 3.5, 1.1), westWall(2.4, 3.6, 0.9), westWall(1, 3.9, 0.36)], 0.15, 8, LOOKS.black);

  // "02" and the name under it, right of the door.
  westSign(rig, 11.2, 19.4, 4.1, 9.1, LOW_SIGNS.two, BLACK_PAINT);
  westSign(rig, 11, 19.8, 2.3, 3.7, HIGH_SIGNS.stormvogel, BLACK_PAINT);
  if (rig.level > 0) {
    // Small covers and handles on the plates.
    for (const [z, up] of [[10, 9.6], [15.6, 10.4], [20.6, 9.8], [20.8, 5], [22, 1]]) {
      yard.bar(westWall(z, up, 0.12), westWall(z + 0.5, up, 0.12), 0.12, 0.34, LOOKS.steel, 0.03);
    }
  }
  yard.box([fromX - 0.1, DECK + 0.5, 21], 0.3, 0.8, 0.6, 0, tinted(LOOKS.redSteel, 1.6, 1, 1), 0.04);

  // The north end: a red face with yellow edge lines over a foot of concrete.
  const [left, right] = [fromX + 1.4, toX - 1.4];
  // The place on the north end at a share across and a height, `out` in front of it.
  function northWall(share, up, out) {
    const bend = bendAt(up);
    const from2 = right - bend - 0.3;
    const to2 = left + bend + 0.3;
    return [from2 + (to2 - from2) * share, DECK + up, fromZ + bend * 0.36 - out];
  }
  const steps = [0, 1, 2, 3, 4, 5, 6];
  const heightOf = (step) => { return 3.4 + 10.4 * step / 6; };
  for (const step of steps.slice(0, 6)) {
    const [low, high] = [heightOf(step), heightOf(step + 1)];
    yard.face([northWall(0, low, 0.1), northWall(1, low, 0.1), northWall(1, high, 0.1), northWall(0, high, 0.1)], LOOKS.crimson);
    for (const share of [0.04, 0.96]) {
      yard.face([northWall(share - 0.006, low, 0.13), northWall(share + 0.006, low, 0.13), northWall(share + 0.006, high, 0.13), northWall(share - 0.006, high, 0.13)], LOOKS.yellow);
    }
    // Black edges.
    for (const share of [0, 1]) {
      yard.bar(northWall(share, low, 0.1), northWall(share, high, 0.1), 0.34, 0.34, LOOKS.black, 0.05);
    }
  }
  yard.face([northWall(0.04, 13.35, 0.13), northWall(0.96, 13.35, 0.13), northWall(0.96, 13.5, 0.13), northWall(0.04, 13.5, 0.13)], LOOKS.yellow);
  for (const [area, low, high, from3, to3] of [[LOW_SIGNS.two, 6.6, 11.6, 0.26, 0.68], [HIGH_SIGNS.stormvogel, 5, 6.2, 0.22, 0.72]]) {
    // Across the wall at the sign's own middle, so that it stays upright.
    const middle = (low + high) / 2;
    const [start, end] = [northWall(from3, middle, 0.16)[0], northWall(to3, middle, 0.16)[0]];
    const [lowZ, highZ] = [northWall(0, low, 0.16)[2], northWall(0, high, 0.16)[2]];
    rig.cut.picture([[start, DECK + low, lowZ], [end, DECK + low, lowZ], [end, DECK + high, highZ], [start, DECK + high, highZ]], { sheet: area.sheet, tile: 1, colour: SAND_PAINT }, area.box);
  }
  // What is under it: concrete in shadow, a long ledge, crates that slid down.
  yard.box([(left + right) / 2, DECK + 0.02, fromZ - 0.14], right - left, 3.2, 0.36, 0, LOOKS.concrete, 0);
  yard.box([(left + right) / 2, DECK + 3.2, fromZ - 0.4], right - left + 1.4, 0.36, 1.2, 0, LOOKS.iron, 0.06);
  for (let x = left + 1; x < right; x += 2.3) {
    yard.bar([x, DECK + 3.2, fromZ - 0.8], [x, DECK + 2, fromZ - 0.3], 0.16, 0.2, LOOKS.iron, 0.02);
  }
  pipeRun(rig, [[left, DECK + 2.4, fromZ - 0.7], [right, DECK + 2.4, fromZ - 0.7]], 0.36, LOOKS.rust);
  strip(rig, [36, DECK + 3, fromZ - 0.9], [39, DECK + 3, fromZ - 0.9], tinted(LOOKS.lamp, 1, 0.9, 0.6), 5);

  // The roof: rails, masts, a ball, and the green net ball where the red walls meet it.
  clutter(rig, [33, 6, 38, 16], top, 7);
  mast(rig, 35.4, 14, top, 13, 1.4, 6);
  mast(rig, 37.6, 2.4, top - 0.6, 11, 1.2, 5);
  railRound(rig, [[32, 1], [39, 1], [39, 17], [32, 17]], top, LOOKS.steel, (x, z) => { return x > 38 && z > 12; });
  const ball = [];
  for (let step = 0; step <= 6; step += 1) {
    const angle = -0.7 + step / 6 * (Math.PI / 2 + 0.7);
    ball.push([Math.max(0.02, Math.cos(angle) * 2.7), DECK + 16 + Math.sin(angle) * 2.7]);
  }
  yard.turned([25.6, -5.8], ball, [8, 9, 10][rig.level], tinted(LOOKS.yellow, 0.42, 0.62, 0.5));
  // The open platform the ball stands on, and the lagged pipe under that.
  yard.block([[21.4, -9.6], [30, -9.6], [30, -2.6], [21.4, -2.6]], DECK + 13.7, DECK + 13.95, LOOKS.iron, LOOKS.grip, true);
  for (const [x, z] of [[22, -9], [29.4, -9], [22, -3.2]]) {
    yard.bar([Math.max(x, 26.6), BRIDGE.top, z], [x, DECK + 13.8, z], 0.24, 0.24, LOOKS.steel, 0.04);
  }
  rail(rig, [[21.5, DECK + 13.95, -2.7], [21.5, DECK + 13.95, -9.5], [29.9, DECK + 13.95, -9.5]]);
  pipeRun(rig, [[24.4, BRIDGE.top + 0.95, 1.6], [24.4, BRIDGE.top + 0.95, -6], [20.6, BRIDGE.top + 0.95, -14]], 0.8, tinted(LOOKS.tarpaulin, 0.8, 0.86, 0.9));
  if (rig.level > 0) {
    for (let z = 2; z < 24; z += 4.4) {
      const bend = bendAt(8);
      yard.bar([toX + 0.05, DECK + 1.7, z], [toX - bend + 0.08, DECK + 8, z], 0.2, 0.16, LOOKS.steel, 0.03);
    }
  }
  yard.box([toX - 0.1, DECK + 0.02, toZ - 5], 0.4, 0.5, 5, 0, LOOKS.iron, 0.05);
}

/* ------------------------------------------------------------------ */
/* The decks                                                            */
/* ------------------------------------------------------------------ */

// A heap under a tarpaulin: lumps in rows with folds between them.
function buildPile(rig, x, y, z, turn) {
  const { yard } = rig;
  const way = [Math.cos(turn), Math.sin(turn)];
  const at = (along, across, up) => { return [x + way[0] * along - way[1] * across, y + up, z + way[1] * along + way[0] * across]; };
  crate(rig, x, y, z, 2.4, 1.5, 1.8, turn, [0.62, 0.66, 0.6]);
  crate(rig, at(-0.4, 0, 0)[0], y + 1.5, at(-0.4, 0, 0)[2], 1.2, 0.5, 1, turn + 0.2, [0.5, 0.56, 0.52]);
  crate(rig, at(-1.8, 1, 0)[0], y, at(-1.8, 1, 0)[2], 1, 1, 0.3, turn + 0.4, [0.7, 0.76, 0.7]);
  // The sheet, half pulled off.
  const cloth = tinted(LOOKS.cream, 0.94, 0.9, 0.86);
  const rows = [[-1.3, 1.2, 0.7], [-1.24, 0.95, 1.6], [-0.4, 0.4, 2.14], [0.6, -0.1, 2.06], [1.24, -0.95, 1.6], [1.4, -1.2, 0.5]];
  for (let row = 0; row < rows.length - 1; row += 1) {
    const [here, next] = [rows[row], rows[row + 1]];
    yard.face([at(here[0], here[1] + 0.5, here[2]), at(next[0], next[1] + 0.8, next[2] - 0.05), at(next[0] + 0.3, next[1] - 0.7, next[2]), at(here[0] + 0.3, here[1] - 0.6, here[2] + 0.06)], cloth);
  }
}

// What stands on the main deck: not much. Two big containers, one with a white and red
// chevron, a round grate in its painted ring, one heap, bottles, reels.
function buildMainDeck(rig) {
  const { yard } = rig;
  container(rig, -3.4, DECK, -4.6, 4.6, 3.9, 4.2, 0.1, tinted(LOOKS.dull, 0.42, 0.72, 0.66));
  container(rig, 4.6, DECK, -5.6, 7.4, 3.8, 3.4, 0.08, tinted(LOOKS.teal, 0.42, 0.8, 0.68), [
    [HIGH_SIGNS.small, [0, 0, 0], 0, 0.01, 0.1, 0.11], [MORE_SIGNS.chevrons, WHITE_PAINT, 0.2, 2.2, 0.36, 3.5],
  ]);
  // S24 beside the chevrons.
  const small = { sheet: HIGH_SIGNS.small.sheet, box: [0.5, 0.11, 0.74, 0.19] };
  sign(rig, [1.4, -4.12], [4, -3.91], DECK + 1.6, DECK + 2.9, small, [0.5, 0.74, 0.68]);
  // An open red one stands on the back side of the tower's foot.
  const open = [15.4, DECK, -9.4];
  yard.block([[13.6, -11.2], [17.4, -11.2], [17.4, -7.8], [13.6, -7.8]], DECK + 0.02, DECK + 0.2, LOOKS.iron, LOOKS.crimson);
  yard.face([[13.6, DECK + 0.1, -7.8], [13.6, DECK + 0.1, -11.2], [13.6, DECK + 2.6, -11.2], [13.6, DECK + 2.6, -7.8]].reverse(), LOOKS.crimson);
  yard.face([[17.4, DECK + 0.1, -11.2], [17.4, DECK + 0.1, -7.8], [17.4, DECK + 2.6, -7.8], [17.4, DECK + 2.6, -11.2]].reverse(), LOOKS.crimson);
  yard.face([[13.6, DECK + 0.1, -11.2], [17.4, DECK + 0.1, -11.2], [17.4, DECK + 2.6, -11.2], [13.6, DECK + 2.6, -11.2]], LOOKS.crimson);
  yard.level([[13.5, -11.3], [17.5, -11.3], [17.5, -7.7], [13.5, -7.7]], DECK + 2.72, LOOKS.crimson);
  yard.level([[13.5, -11.3], [17.5, -11.3], [17.5, -7.7], [13.5, -7.7]], DECK + 2.6, LOOKS.iron, true);
  yard.sides([[13.5, -11.3], [17.5, -11.3], [17.5, -7.7], [13.5, -7.7]], DECK + 2.58, DECK + 2.74, tinted(LOOKS.crimson, 1.3, 1, 1));
  crate(rig, open[0], DECK + 0.2, open[2] - 0.6, 1.5, 1.1, 1.2, 0.2, [0.7, 0.7, 0.6]);

  // The round grate in the plates, with white marks round it.
  const [x, z] = [14.4, 6.2];
  yard.turned([x, z], [[2.75, DECK - 0.02], [2.75, DECK + 0.08], [2.5, DECK + 0.1], [2.5, DECK + 0.05]], [16, 24, 32][rig.level], LOOKS.steel);
  yard.turned([x, z], [[2.52, DECK + 0.05], [0.8, DECK + 0.06]], [16, 24, 32][rig.level], tinted(LOOKS.grating, 0.71, 0.67, 0.73));
  yard.turned([x, z], [[0.8, DECK + 0.02], [0.8, DECK + 0.13], [0.02, DECK + 0.14]], 16, LOOKS.iron);
  for (let spoke = 0; spoke < 6; spoke += 1) {
    const angle = spoke * Math.PI / 3;
    yard.bar([x + Math.cos(angle) * 0.8, DECK + 0.09, z + Math.sin(angle) * 0.8], [x + Math.cos(angle) * 2.6, DECK + 0.09, z + Math.sin(angle) * 2.6], 0.2, 0.08, LOOKS.steel);
  }
  const paint = tinted(LOOKS.cream, 0.8, 0.84, 0.8);
  ringMark(rig, x, z, 3.4, 3.6, DECK + 0.035, paint, 0.2, 2.9);
  ringMark(rig, x, z, 3.4, 3.6, DECK + 0.035, paint, 3.4, 6);
  ringMark(rig, x, z, 4.7, 5, DECK + 0.035, paint, 0.5, 5.6);
  for (let mark = 0; mark < 16; mark += 1) {
    const angle = 0.6 + mark * 0.31;
    ringMark(rig, x, z, 3.7, 4.6, DECK + 0.035, paint, angle, angle + 0.07);
  }
  buildPile(rig, 19.4, DECK, 1.4, 0.5);
  // Gas bottles in a cage beside the red wall.
  for (let bottle = 0; bottle < 6; bottle += 1) {
    const [atX, atZ] = [22.4 + (bottle % 2) * 0.5, 2.2 + Math.floor(bottle / 2) * 0.5];
    yard.turned([atX, atZ], [[0.2, DECK], [0.2, DECK + 1.3], [0.1, DECK + 1.5], [0.08, DECK + 1.66]], 8, tinted(LOOKS.teal, 0.6, 0.9, 0.8));
  }
  rail(rig, [[22, DECK, 1.8], [22, DECK, 3.8]], LOOKS.yellow, 0.9, 0);
  reel(rig, 0.6, DECK, -1.4, 0.55, 0.4);
  reel(rig, 2, DECK, -2.2, 0.7, 1.6);
  canister(rig, 1.5, DECK, -0.2, 0.3, 1.1, 0.9, LOOKS.orange);
  // Hoses along the hall's foot.
  yard.pipe([[22.6, DECK + 0.12, 10], [22.2, DECK + 0.12, 14], [22.8, DECK + 0.12, 18], [22.3, DECK + 0.12, 23]], 0.11, 6, tinted(LOOKS.orange, 1, 0.8, 0.7));
  yard.pipe([[22.2, DECK + 0.1, 10.4], [22.7, DECK + 0.1, 15], [22.2, DECK + 0.1, 20], [22.9, DECK + 0.1, 23.6]], 0.09, 6, LOOKS.black);
  yard.box([21.4, DECK + 0.02, 15.4], 0.5, 0.08, 3.2, 0, LOOKS.steel);
  hangingNet(rig, [17, DECK + 0.6, 4.4], [21.6, DECK + 0.5, 4.8], 0.5, tinted(LOOKS.net, 1.2, 1.1, 0.4));
  markedCrate(rig, -8, DECK, 11, 0.5);
  markedCrate(rig, 16.6, DECK, 23.6, 0.1);
  railRound(rig, OUTLINE, DECK, LOOKS.steel, (placeX, placeZ) => { return placeX < 40 || (placeZ < -24 && placeX < 56); });
}

// The open deck behind the red walls, with wide steps up to the platform at its rim,
// and the white drum that hangs out over the sea there.
function buildBackDeck(rig) {
  const { yard } = rig;
  const rise = DECK + 2.1;
  const platform = [[37, -30.4], [57, -30.4], [57, -24], [37, -24]];
  yard.block(platform, DECK, rise, LOOKS.concrete, LOOKS.deck);
  // Six long steps between two low walls.
  for (let step = 0; step < 6; step += 1) {
    const height = DECK + 0.35 * (step + 1);
    yard.box([47, height - 0.1, -20.7 - step * 0.56], 8.4, 0.1, 0.6, 0, LOOKS.steel, 0.02);
    yard.box([47, height - 0.36, -20.98 - step * 0.56], 8.4, 0.26, 0.05, 0, LOOKS.black);
  }
  for (const x of [42.4, 51.6]) {
    yard.box([x, DECK, -22.4], 0.8, 2.15, 3.4, 0, LOOKS.concrete, 0.08);
    rig.lamps.push({ at: [x, DECK + 0.4, -20.5], colour: "#eaf6ff", size: 0.6, blink: 0 });
  }
  rail(rig, [[37.4, rise, -24.2], [42, rise, -24.2]], LOOKS.steel);
  rail(rig, [[52, rise, -24.2], [56.8, rise, -24.2], [56.8, rise, -30]], LOOKS.steel);
  // Crates on it, one tipped, orange drums, a red lamp on a post.
  crate(rig, 40.6, rise, -27.6, 2.2, 1.6, 1.8, 0.4, [0.62, 0.62, 0.58]);
  crate(rig, 44, rise, -28.6, 1.7, 1.2, 1.4, 1.1, [0.9, 0.66, 0.42]);
  crate(rig, 53.6, rise, -27, 1.8, 1.9, 1.6, 0.2, [0.8, 0.72, 0.42]);
  hangingNet(rig, [52.6, rise + 2.1, -26.1], [54.8, rise + 1.9, -26], 1.8, tinted(LOOKS.net, 1.1, 1, 0.6));
  canister(rig, 46.6, rise, -26.6, 0.42, 1.1, 0.5, LOOKS.orange);
  canister(rig, 39, rise, -25.4, 0.36, 1, 1.4, LOOKS.orange);
  yard.bar([49.6, rise, -29.4], [49.6, rise + 1.3, -29.4], 0.12, 0.12, LOOKS.iron);
  rig.lamps.push({ at: [49.6, rise + 1.4, -29.4], colour: "#ff3a20", size: 0.7, blink: 1.6 });
  // Marks, puddles' edges and litter on the deck itself.
  const paint = tinted(LOOKS.cream, 0.7, 0.74, 0.7);
  for (const [from, to] of [[[38, -18.6], [56, -18.6]], [[38, -18.6], [38, -9]], [[56, -18.6], [56, -9]]]) {
    yard.bar([from[0], DECK + 0.02, from[1]], [to[0], DECK + 0.02, to[1]], 0.22, 0.05, paint);
  }
  for (let bottle = 0; bottle < 5; bottle += 1) {
    yard.turned([38.4 + bottle * 0.5, -23.4], [[0.19, DECK], [0.19, DECK + 1.3], [0.1, DECK + 1.5], [0.08, DECK + 1.66]], 8, tinted(LOOKS.teal, 0.6, 0.9, 0.8));
  }
  crate(rig, 31, DECK, -8.6, 2.6, 2.6, 1.8, 0.5, [1.1, 0.78, 0.4]);
  crate(rig, 33.4, DECK, -7.4, 1.8, 1.4, 1.5, 0.2, [0.5, 0.52, 0.48]);
  canister(rig, 29.6, DECK, -10.6, 0.5, 1.7, 0.5, LOOKS.orange);
  markedCrate(rig, 61, DECK, -14, 1.4, 1.2);
  buildPile(rig, 58.6, DECK, -20, 1.2);
  crate(rig, 60, DECK, 6, 2, 1.4, 1.7, 0.3, [0.7, 0.8, 0.74]);
  reel(rig, 55, DECK, 12, 0.9, 0.7);
  pipeRun(rig, [[50.4, DECK + 0.4, -3], [50.4, DECK + 0.4, 26]], 0.36, LOOKS.dull);

  // The drum: a round white pan under a thin deck of mesh on slanted struts.
  const [x, z, top] = [46, -35, DECK - 0.5];
  const round = [18, 28, 40][rig.level];
  yard.turned([x, z], [[1, top - 8], [4.6, top - 7.7], [6, top - 6.8], [6.6, top - 5.4], [6.6, top - 0.2], [6.75, top - 0.1], [6.75, top + 0.15]], round, LOOKS.drum);
  for (const height of [top - 5.4, top - 2.6]) {
    yard.turned([x, z], [[6.6, height - 0.1], [6.72, height - 0.05], [6.72, height + 0.05], [6.6, height + 0.1]], round, LOOKS.dull);
  }
  const lid = roundedBox(x - 6.7, z - 6.7, x + 6.7, z + 6.7, 6.6, [3, 5, 8][rig.level]);
  yard.level(lid, top + 0.16, LOOKS.floor);
  if (rig.level > 0) {
    // Its plates.
    for (let seam = 0; seam < 16; seam += 1) {
      const angle = seam * Math.PI / 8 + 0.1;
      yard.bar([x + Math.cos(angle) * 6.62, top - 6, z + Math.sin(angle) * 6.62], [x + Math.cos(angle) * 6.62, top - 0.3, z + Math.sin(angle) * 6.62], 0.1, 0.08, LOOKS.dull);
    }
  }
  // Mesh decks round it, on struts that reach down to its wall.
  for (const [from, to, wide] of [[[36, DECK, -33.6], [36, DECK, -39.6], 6.4], [[56.4, DECK, -33], [56.4, DECK, -39], 7], [[38, DECK, -42.8], [54, DECK, -42.8], 3.2]]) {
    walkway(rig, from, to, wide, false);
  }
  rail(rig, [[33, DECK, -39.6], [33, DECK, -33.4]]);
  rail(rig, [[38, DECK, -44.3], [54, DECK, -44.3]]);
  rail(rig, [[59.8, DECK, -33], [59.8, DECK, -39]]);
  for (let strut = 0; strut < 9; strut += 1) {
    const angle = Math.PI * (0.94 + strut * 0.14);
    const way = [Math.cos(angle), Math.sin(angle)];
    yard.bar([x + way[0] * 6.4, top - 3.2, z + way[1] * 6.4], [x + way[0] * 9.6, DECK - 0.2, z + way[1] * 8.6], 0.3, 0.36, LOOKS.iron, 0.04);
  }
}

// Everything under the deck: legs in pairs, cross pipes, one hung gallery, pipes.
function buildUnderside(rig) {
  const { yard } = rig;
  const foot = DECK - 9.05;
  for (const [x, z] of LEGS) {
    leg(rig, x, z, foot + 0.3, 2.9);
  }
  crossPipe(rig, LEGS[0], LEGS[1], PIPE_HEIGHT, 1.05, true);
  crossPipe(rig, LEGS[0], LEGS[2], PIPE_HEIGHT, 1.05, true);
  crossPipe(rig, LEGS[1], LEGS[3], PIPE_HEIGHT, 1.05, true);
  crossPipe(rig, LEGS[2], LEGS[4], PIPE_HEIGHT, 1.05, true);
  crossPipe(rig, LEGS[3], LEGS[5], PIPE_HEIGHT, 1.05, true);
  crossPipe(rig, LEGS[4], LEGS[5], PIPE_HEIGHT, 1.05, false);
  // The hung gallery along the middle.
  const low = foot - 3.2;
  walkway(rig, [2, low, 0], [46, low, 0], 2.2, true);
  for (let x = 2; x <= 46; x += 5.5) {
    for (const side of [-1.05, 1.05]) {
      yard.bar([x, low, side], [x, foot, side], 0.12, 0.12, LOOKS.steel);
    }
  }
  // Red girders and warm lamps along the flat bottom.
  for (const z of [-9, 9]) {
    truss(rig, [-8, foot - 0.1, z], [55, foot - 0.1, z], 1.1, LOOKS.redSteel, 3);
  }
  for (const [x, z] of [[8, -4], [38, -4], [14, 15], [46, 14]]) {
    yard.pipe([[x, foot, z], [x, foot - 0.7, z]], [0.16, 0.42], 8, LOOKS.iron, true);
    rig.lamps.push({ at: [x, foot - 0.9, z], colour: "#ffe2a4", size: 1.1, blink: 0 });
    rig.pools.push({ x, z, size: 8, light: 0.5 });
  }
  pipeRun(rig, [[-9, foot - 0.9, -12], [55, foot - 0.9, -12]], 0.55, LOOKS.rust);
  pipeRun(rig, [[-9, foot - 1, 13], [55, foot - 1, 13]], 0.7, LOOKS.dull);
  for (const [x, z] of [[9, 13], [30, 13], [30, -12]]) {
    pipeRun(rig, [[x, foot - 0.6, z], [x, foot - 4, z], [x, -8, z]], 0.42, LOOKS.iron);
  }
}

export async function buildStormvogel(rig, breathe) {
  const { yard, cut } = rig;
  yard.within("stormvogel");
  cut.within("stormvogel");
  yard.shiftBy(0);
  hull(rig, OUTLINE, DECK, { depth: 6.6, inset: 3.4, look: LOOKS.crimson, belt: 2, ports: true });
  // The names on the hull, leaning out with it.
  sign(rig, [-13.7, -10], [-13.7, 7], DECK - 7, DECK - 3.6, HIGH_SIGNS.stormvogel, WHITE_PAINT, -1.75);
  sign(rig, [8, 27.5], [36, 27.5], DECK - 7.4, DECK - 3.2, HIGH_SIGNS.stormvogel, WHITE_PAINT, -2.16);
  buildRim(rig);
  await breathe();
  yard.shiftBy(0.21);
  buildTower(rig);
  await breathe();
  yard.shiftBy(0.47);
  buildBridge(rig);
  buildHall(rig);
  await breathe();
  yard.shiftBy(0.84);
  buildMainDeck(rig);
  buildBackDeck(rig);
  await breathe();
  buildUnderside(rig);
  yard.shiftBy(0);
  yard.within(null);
  cut.within(null);
  await breathe();
}

// Kept for the mesh bridge from the start deck: where it lands on the rim.
export const BRIDGE_LANDING = [-6.6, DECK, 26.4];

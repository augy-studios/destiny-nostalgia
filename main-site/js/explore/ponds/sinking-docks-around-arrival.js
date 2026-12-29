// Explore: where one arrives at the Sinking Docks: an open deck of loose plates, and
// behind it the white Poelruiter house with the red A, tipped on its foot, over a long
// dark parking hall. A mesh bridge leads on to the Stormvogel.
//
// It is built straight, with the house's front to +z, and turned into its place. What
// carries it all, down to the sea, is seen nowhere: that is a guess in the same style.

import { hangingPath, widened } from "./midtown-around-shapes.js";
import { PARKING_DECK, PIPE_HEIGHT, START_DECK, START_RIG, plainBox, roundedBox } from "./sinking-docks-around-plan.js";
import { HIGH_SIGNS, LOOKS, LOW_SIGNS, MORE_SIGNS, RED_PAINT, band, canister, clutter, crate, crossPipe, house, hull, ladder, leg, pipeRun, radome, rail, railRound, reel, sign, strip, tinted, truss, walkway, wallSign } from "./sinking-docks-around-kit.js";
import { container, hangingNet, markedCrate, placedRig, ringMark } from "./sinking-docks-around-frame.js";
import { BRIDGE_LANDING } from "./sinking-docks-around-stormvogel.js";

const FLOOR = PARKING_DECK;
const CEILING = FLOOR + 4.4;
const HALL = { fromX: -12.6, toX: 12.6, fromZ: -17, toZ: 11.6 };
const FOOT = CEILING + 1.5;
const OPEN = START_DECK;
const NAME_PAINT = [0.2, 0.3, 0.26];

/* ------------------------------------------------------------------ */
/* The tipped house                                                     */
/* ------------------------------------------------------------------ */

function buildTippedHouse(rig) {
  const { yard } = rig;
  const box = roundedBox(-10, -9.4, 10, 9.4, 0.5, rig.level + 1);
  const [foot, top, lean] = [FOOT, FOOT + 14.4, 3.5];
  house(rig, box, foot, top, lean, LOOKS.white, {
    holes: [{ side: "s", from: -5, to: -2.4, bottom: foot + 2.5, top: foot + 11.6 }],
    thick: 0.6, roof: LOOKS.dull, innerLook: tinted(LOOKS.dull, 0.4, 0.46, 0.4),
  });
  yard.level(widened(box, -0.4), foot + 0.1, LOOKS.floor);
  // The broad red stripe along its foot and the black grille under its roof.
  band(rig, box, foot + 0.12, foot + 1.95, foot, top, lean, tinted(LOOKS.redSteel, 1.02, 1.5, 0.7), 0.05);
  band(rig, box, top - 1, top - 0.34, foot, top, lean, LOOKS.black, 0.05);
  const south = { side: "s", at: 9.4, foot, top, lean };
  wallSign(rig, south, 0.2, 6.3, foot + 4.2, foot + 12.3, LOW_SIGNS.letter, RED_PAINT);
  wallSign(rig, south, -1.4, 7.9, foot + 2.5, foot + 3.9, HIGH_SIGNS.poelruiter, NAME_PAINT);
  wallSign(rig, { side: "w", at: -10, foot, top, lean }, -6, 6, foot + 3, foot + 4.8, HIGH_SIGNS.poelruiter, NAME_PAINT);
  // How far back the front lies at a height.
  function frontAt(height) {
    return 9.4 - lean * (height - foot) / (top - foot);
  }
  // Long joints of the plates, standing a little proud, and a row of bolts on each.
  if (rig.level > 0) {
    for (const x of [-7.4, -1, 2, 5.2, 7.6]) {
      const reach = Math.min(top - 1.1, foot + (10 - Math.abs(x)) * (top - foot) / lean - 0.4);
      yard.bar([x, foot + 2, frontAt(foot + 2) + 0.03], [x, reach, frontAt(reach) + 0.03], 0.14, 0.09, LOOKS.dull, 0.02);
    }
  }
  // The frame of the tall door, and the broken platform that hangs aslant from it.
  for (const x of [-5.1, -2.3]) {
    yard.bar([x, foot + 2.4, frontAt(foot + 2.4) + 0.12], [x, foot + 11.7, frontAt(foot + 11.7) + 0.12], 0.24, 0.3, LOOKS.steel, 0.05);
  }
  yard.bar([-5.2, foot + 11.7, frontAt(foot + 11.7) + 0.12], [-2.2, foot + 11.7, frontAt(foot + 11.7) + 0.12], 0.3, 0.24, LOOKS.steel, 0.05);
  yard.face([[-5.4, foot + 2.62, frontAt(foot + 4) - 2.6], [-2.2, foot + 2.62, frontAt(foot + 4) - 2.6], [-2.2, foot + 11.6, frontAt(foot + 4) - 3.4], [-5.4, foot + 11.6, frontAt(foot + 4) - 3.4]], tinted(LOOKS.dark, 0.8, 0.9, 0.8));
  const plate = [[-4.8, foot + 9.2, frontAt(foot + 9.2) + 0.2], [-0.3, foot + 7.5, frontAt(foot + 7.5) + 0.5], [-0.3, foot + 7.3, frontAt(foot + 7.5) + 1.9], [-4.8, foot + 9, frontAt(foot + 9.2) + 1.9]];
  rig.cut.face(plate.slice().reverse(), LOOKS.grip);
  plate.forEach((corner, index) => { yard.bar(corner, plate[(index + 1) % 4], 0.16, 0.22, LOOKS.iron, 0.03); });
  rail(rig, [plate[3], plate[2]], LOOKS.iron, 1, 0.2);
  yard.bar([-0.4, foot + 7.4, frontAt(foot + 7.4) + 0.4], [0.1, foot + 6, frontAt(foot + 6) + 1.4], 0.12, 0.12, LOOKS.iron);
  ladder(rig, -0.9, frontAt(foot + 12) + 0.24, foot + 9.4, foot + 12.8, [0, 1]);
  // Two paper notices right of the door.
  for (const [x, look] of [[-1.7, tinted(LOOKS.cyanSteel, 1.5, 1.2, 1.2)], [-0.8, tinted(LOOKS.cream, 1, 1, 0.86)]]) {
    yard.face([[x, foot + 3.4, frontAt(foot + 3.4) + 0.1], [x + 0.6, foot + 3.4, frontAt(foot + 3.4) + 0.1], [x + 0.6, foot + 4.2, frontAt(foot + 4.2) + 0.1], [x, foot + 4.2, frontAt(foot + 4.2) + 0.1]], look);
  }
  // The roof: a lip, rails with red lamps, two white balls, an aerial on its west corner.
  const head = roundedBox(-10 + lean - 0.25, -9.4 + lean - 0.25, 10 - lean + 0.25, 9.4 - lean + 0.25, 0.4, rig.level + 1);
  yard.block(head, top - 0.2, top + 0.24, LOOKS.steel, LOOKS.dull);
  railRound(rig, widened(head, -0.2), top + 0.24, LOOKS.iron);
  radome(rig, -1.7, top + 0.24, 1.4, 1.35);
  radome(rig, 1.2, top + 0.24, 1.6, 1.35);
  clutter(rig, [-5, -4.4, 5, 0], top + 0.24, 7);
  truss(rig, [-6.6, top + 0.6, 3], [-8.8, top + 1.6, 3.4], 0.7, LOOKS.steel, 0.9);
  yard.bar([-8.8, top - 1.4, 3.4], [-8.8, top + 2.4, 3.4], 0.1, 0.1, LOOKS.steel);
  for (const [x, z] of [[-6.2, 5.6], [0, 5.7], [6.2, 5.6], [6.2, -5.4]]) {
    rig.lamps.push({ at: [x, top + 1.5, z], colour: "#ff3a20", size: 0.5, blink: 1.4 });
  }
  // The ledge it stands on: grilles, and a row of white strip lamps under the edge.
  const ledge = widened(box, 0.7);
  yard.block(ledge, foot - 0.62, foot - 0.02, LOOKS.iron, LOOKS.steel, true);
  for (const height of [foot - 0.16, foot - 0.44]) {
    band(rig, ledge, height - 0.06, height + 0.06, foot - 0.62, foot, 0, LOOKS.steel, 0.1);
  }
  for (const [from, to] of [[-8.4, -5.6], [-3.4, -0.4], [0.6, 3.6], [6, 8.4]]) {
    strip(rig, [from, foot - 0.8, 9.5], [to, foot - 0.8, 9.5], LOOKS.lamp, 0);
  }
  for (const x of [-7, -2, 2, 7]) {
    rig.lamps.push({ at: [x, foot - 0.85, 9.6], colour: "#f2fff6", size: 0.7, blink: 0 });
  }
}

/* ------------------------------------------------------------------ */
/* The parking hall                                                     */
/* ------------------------------------------------------------------ */

// One great round grate, 5 m across, sunk in the floor.
function buildGrate(rig, x, z) {
  const { yard } = rig;
  const round = [16, 26, 36][rig.level];
  yard.turned([x, z], [[2.7, FLOOR - 0.02], [2.7, FLOOR + 0.07], [2.44, FLOOR + 0.09], [2.44, FLOOR + 0.04]], round, LOOKS.steel);
  yard.turned([x, z], [[2.46, FLOOR + 0.045], [0.9, FLOOR + 0.05]], round, tinted(LOOKS.grating, 0.60, 0.58, 0.61));
  yard.turned([x, z], [[0.92, FLOOR + 0.02], [0.92, FLOOR + 0.12], [0.6, FLOOR + 0.13], [0.6, FLOOR + 0.09], [0.02, FLOOR + 0.1]], round, LOOKS.iron);
  for (let spoke = 0; spoke < 6; spoke += 1) {
    const angle = spoke * Math.PI / 3 + 0.2;
    yard.bar([x + Math.cos(angle) * 0.9, FLOOR + 0.08, z + Math.sin(angle) * 0.9], [x + Math.cos(angle) * 2.5, FLOOR + 0.08, z + Math.sin(angle) * 2.5], 0.22, 0.09, LOOKS.steel, 0.02);
  }
}

// A low wall along x or z: red below with X bracing over it, old cream paint above.
function buildWainscot(rig, from, to, height) {
  const { yard } = rig;
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const way = [(to[0] - from[0]) / long, (to[1] - from[1]) / long];
  const turn = Math.atan2(way[1], way[0]);
  const middle = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
  yard.box([middle[0], FLOOR, middle[1]], long, 1.9, 0.46, turn, LOOKS.crimson, 0);
  yard.box([middle[0], FLOOR + 1.9, middle[1]], long, height - 1.9, 0.4, turn, LOOKS.concrete, 0);
  yard.box([middle[0], FLOOR + 1.84, middle[1]], long, 0.16, 0.62, turn, LOOKS.steel, 0.03);
  const bays = Math.max(1, Math.round(long / 2.4));
  for (let bay = 0; bay < bays; bay += 1) {
    for (const side of [-0.32, 0.32]) {
      const at = (along, up) => { return [from[0] + way[0] * along - way[1] * side, FLOOR + up, from[1] + way[1] * along + way[0] * side]; };
      const [left, right] = [long * bay / bays, long * (bay + 1) / bays];
      yard.bar(at(left, 0.1), at(right, 1.8), 0.11, 0.11, LOOKS.redSteel);
      yard.bar(at(right, 0.1), at(left, 1.8), 0.11, 0.11, LOOKS.redSteel);
      yard.bar(at(left, 0), at(left, height), 0.18, 0.2, LOOKS.iron, 0.03);
    }
  }
}

function buildParking(rig) {
  const { yard } = rig;
  const { fromX, toX, fromZ, toZ } = HALL;
  const plan = plainBox(fromX, fromZ, toX, toZ);
  const wide = [[fromX - 3.4, fromZ - 1], [toX + 2, fromZ - 1], [toX + 2, toZ + 3.4], [fromX - 3.4, toZ + 3.4]];
  hull(rig, wide, FLOOR, { depth: 6.4, inset: 2.4, look: LOOKS.dark, belt: 1.2, ports: true, deckLook: tinted(LOOKS.floor, 0.5, 0.56, 0.52) });
  // The roof over it, black below, with girders across and pipes along.
  yard.level(plan, CEILING, tinted(LOOKS.under, 0.8, 0.8, 0.8), true);
  yard.sides(plan, CEILING, CEILING + 0.6, LOOKS.iron);
  yard.level(plan, CEILING + 0.6, LOOKS.deck);
  rig.shade.push({ outline: plan, top: CEILING + 0.6 });
  yard.block(plainBox(-8.6, -8, 8.6, 8), CEILING + 0.6, FOOT - 0.2, LOOKS.black, LOOKS.iron);
  for (let z = fromZ + 2; z < toZ; z += 5) {
    yard.bar([fromX + 0.3, CEILING - 0.3, z], [toX - 0.3, CEILING - 0.3, z], 0.34, 0.58, LOOKS.iron, 0.05);
  }
  for (const [x, look, radius] of [[-7.5, LOOKS.rust, 0.2], [-6.9, LOOKS.steel, 0.14], [-6.4, LOOKS.steel, 0.14]]) {
    pipeRun(rig, [[x, CEILING - 0.86, fromZ + 0.4], [x, CEILING - 0.86, toZ - 0.4]], radius, look);
  }
  // The fat pipe in torn lagging, along the west side.
  pipeRun(rig, [[-10, CEILING - 1.05, toZ - 2], [-10, CEILING - 1.05, fromZ + 5], [-10, CEILING - 1.8, fromZ + 3], [-10, FLOOR, fromZ + 3]], 0.5, LOOKS.tarpaulin);
  // The sea side: fat round columns with a sleeve on top, and lattice between them.
  for (const z of [fromZ + 1.4, -8.6, -0.4, 7.8]) {
    yard.turned([toX - 0.9, z], [[0.62, FLOOR], [0.62, FLOOR + 0.3], [0.44, FLOOR + 0.42], [0.44, CEILING - 1.5], [0.6, CEILING - 1.4], [0.6, CEILING]], [9, 14, 18][rig.level], LOOKS.dull);
  }
  truss(rig, [toX - 0.4, CEILING - 0.1, fromZ], [toX - 0.4, CEILING - 0.1, toZ], 1, LOOKS.steel, 1.5);
  truss(rig, [toX - 2.6, CEILING - 0.6, fromZ], [toX - 2.6, CEILING - 0.6, toZ], 0.8, LOOKS.steel, 1.5);
  rail(rig, [[toX + 1.8, FLOOR, toZ + 3], [toX + 1.8, FLOOR, fromZ - 0.6]], LOOKS.steel);
  for (const [from, to] of [[-15, -9], [-7, -2]]) {
    yard.pipe(hangingPath([toX - 1.6, CEILING - 0.4, from], [toX - 2, CEILING - 0.4, to], 1.1, 7), 0.05, 5, LOOKS.black);
  }
  // Red wainscot along the west with a wide slot over it, and mesh decks beyond that hang
  // out over the water.
  buildWainscot(rig, [fromX + 0.3, toZ - 0.4], [fromX + 0.3, -4.6], 2.5);
  for (const z of [toZ - 0.6, 3.4, -4.6, fromZ + 0.6]) {
    yard.box([fromX + 0.3, FLOOR, z], 0.6, CEILING - FLOOR, 0.6, 0, LOOKS.iron, 0.08);
  }
  walkway(rig, [fromX - 2.2, FLOOR + 0.12, -4], [fromX - 2.2, FLOOR + 0.12, fromZ], 4, false);
  walkway(rig, [fromX - 6.4, FLOOR - 0.3, -5], [fromX - 6.4, FLOOR + 0.05, -14], 4, false);
  for (const z of [-6, -13]) {
    yard.bar([fromX - 8.2, FLOOR - 0.5, z], [fromX - 1.6, FLOOR - 3, z], 0.26, 0.3, LOOKS.iron, 0.04);
  }
  hangingNet(rig, [fromX - 4.3, FLOOR + 0.7, -5], [fromX - 4.4, FLOOR + 0.8, -10], 0.9, tinted(LOOKS.net, 1.3, 1, 0.4));
  pipeRun(rig, [[fromX - 4.3, FLOOR + 0.3, -4.4], [fromX - 4.3, FLOOR + 0.3, -15]], 0.16, LOOKS.steel);
  // The front under the house: a dark gap with red wainscot right of it.
  buildWainscot(rig, [5.4, toZ - 0.4], [toX - 0.4, toZ - 0.4], CEILING - FLOOR);
  buildWainscot(rig, [fromX, toZ - 0.4], [-9.4, toZ - 0.4], CEILING - FLOOR);
  for (const x of [-9.2, -3.2, 5]) {
    yard.box([x, FLOOR, toZ - 0.5], 0.6, CEILING - FLOOR, 0.6, 0, LOOKS.iron, 0.08);
  }
  for (const [x, look] of [[-8.4, LOOKS.dull], [-7.7, LOOKS.redSteel]]) {
    yard.turned([x, toZ + 0.6], [[0.36, FLOOR], [0.36, CEILING + 0.4]], 12, look);
  }
  // The north end: SAFETY FIRST on a block of concrete over a red foot, beside the way out.
  yard.box([6.6, FLOOR, fromZ + 0.7], 9.4, 1.6, 1, 0, LOOKS.crimson, 0);
  yard.box([6.6, FLOOR + 1.6, fromZ + 0.7], 9.4, CEILING - FLOOR - 1.6, 0.94, 0, LOOKS.concrete, 0);
  sign(rig, [2.6, fromZ + 1.18], [10.4, fromZ + 1.18], FLOOR + 2.2, FLOOR + 3.5, MORE_SIGNS.safety, [0.42, 0.09, 0.08]);
  sign(rig, [10.4, fromZ + 0.22], [2.6, fromZ + 0.22], FLOOR + 2.2, FLOOR + 3.5, MORE_SIGNS.safety, [0.42, 0.09, 0.08]);
  hangingNet(rig, [3, FLOOR + 1.5, fromZ + 1.3], [8, FLOOR + 1.4, fromZ + 1.3], 1.2, tinted(LOOKS.net, 1.3, 1, 0.4));

  // The floor: grates, hatches lit from two cold strips, pale parking lines.
  buildGrate(rig, 0.6, 3.4);
  buildGrate(rig, 5, -9.4);
  for (const z of [-0.6, -3.4]) {
    yard.box([-8.4, FLOOR + 0.02, z], 3.6, 0.07, 2.3, 0, LOOKS.steel, 0.02);
    yard.face([[-10, FLOOR + 0.11, z + 1], [-6.8, FLOOR + 0.11, z + 1], [-6.8, FLOOR + 0.11, z - 1], [-10, FLOOR + 0.11, z - 1]], tinted(LOOKS.grating, 0.60, 0.48, 0.54));
    strip(rig, [-9.8, FLOOR + 0.18, z + 1.2], [-7, FLOOR + 0.18, z + 1.2], LOOKS.coldLamp, 4);
  }
  const line = tinted(LOOKS.cream, 0.44, 0.48, 0.42);
  for (const z of [8.4, 4, -4.4, -13]) {
    yard.box([7.4, FLOOR + 0.02, z], 6.4, 0.03, 0.18, 0, line);
  }
  yard.box([4.2, FLOOR + 0.02, -2.4], 0.18, 0.03, 21.6, 0, line);
  rig.cut.picture([[7, FLOOR + 0.07, 0.6], [11, FLOOR + 0.07, 0.6], [11, FLOOR + 0.07, -3], [7, FLOOR + 0.07, -3]], { sheet: MORE_SIGNS.parking.sheet, tile: 1, colour: [0.5, 0.42, 0.1] }, MORE_SIGNS.parking.box);
  ringMark(rig, 0.6, 3.4, 3.1, 3.24, FLOOR + 0.03, line);
  // What is left there.
  markedCrate(rig, 8.6, FLOOR, 9.4, 0.2);
  markedCrate(rig, 10.4, FLOOR, 6.6, 1.3);
  markedCrate(rig, -9.8, FLOOR, 8.4, 1.2);
  canister(rig, 6.2, FLOOR, 9.6, 0.34, 1.2, 0.8, LOOKS.orange);
  reel(rig, -9.6, FLOOR, 4.4, 0.7, 0.5);
  crate(rig, -6.4, FLOOR, 10.2, 1.8, 1.1, 1.2, 0.1, [0.6, 0.9, 0.84]);
  hangingNet(rig, [-7.4, FLOOR + 1.3, 11], [-5.2, FLOOR + 1.2, 11], 1.2, tinted(LOOKS.net, 1.2, 1.1, 0.5));
}

/* ------------------------------------------------------------------ */
/* Between the hall and the open deck, and the open deck itself         */
/* ------------------------------------------------------------------ */

const DECK = [[-34, 27], [-29, 21.6], [12, 21.6], [15, 25], [15, 44], [9, 52], [-3, 56], [-20, 56], [-31, 50], [-34, 42]];

function buildGap(rig) {
  const { yard } = rig;
  // Sheets of mesh and nets over the gap, some of them hanging at one end.
  for (const [from, to, wide] of [[[-24, OPEN - 0.4, 18.4], [-15, OPEN - 0.7, 18.2], 4.4], [[-14.6, FLOOR + 0.8, 18.4], [-6, FLOOR + 1.1, 18.4], 4.8], [[-5.6, FLOOR + 1, 18.2], [1.6, FLOOR + 0.7, 18.6], 4.6], [[6.4, FLOOR + 1.2, 18.4], [12.4, FLOOR + 1.4, 18.4], 5]]) {
    walkway(rig, from, to, wide, false);
  }
  for (const x of [-20, -9, 2, 12]) {
    yard.bar([x, FLOOR - 0.5, 15], [x, OPEN - 0.9, 21.8], 0.3, 0.4, LOOKS.iron, 0.05);
  }
  hangingNet(rig, [-5, FLOOR + 1.3, 16.4], [3, FLOOR + 1.1, 16.8], 1.4, tinted(LOOKS.net, 1.2, 1.1, 0.5));
  // The torn platform that sticks out to the west, its rail bent every way.
  walkway(rig, [-14, FLOOR + 0.6, 12.6], [-22, FLOOR + 1.5, 14], 3.4, false);
  for (const [x, lean] of [[-15, 0.2], [-17, -0.4], [-19, 0.7], [-21, 1]]) {
    yard.bar([x, FLOOR + 0.9, 14.4], [x - lean, FLOOR + 2.3, 14.9], 0.09, 0.09, LOOKS.iron);
    yard.bar([x - lean, FLOOR + 2.3, 14.9], [x - 2.2, FLOOR + 1.9 + lean, 15.2], 0.07, 0.07, LOOKS.iron);
  }
  // The ramp of steel plates down from the open deck into the hall.
  yard.face([[0, FLOOR + 0.12, 11.4], [3.6, FLOOR + 0.12, 11.4], [3.6, OPEN + 0.05, 22], [0, OPEN + 0.05, 22]].reverse(), LOOKS.steel);
  yard.face([[0, FLOOR - 0.04, 11.4], [3.6, FLOOR - 0.04, 11.4], [3.6, OPEN - 0.12, 22], [0, OPEN - 0.12, 22]], LOOKS.iron);
  for (const x of [0, 3.6]) {
    yard.bar([x, FLOOR + 0.12, 11.4], [x, OPEN + 0.08, 22], 0.2, 0.3, LOOKS.steel, 0.03);
  }
}

// Flat grey plates that no longer lie quite level, with dark joints between them.
function buildPlates(rig) {
  const { yard, random } = rig;
  const look = tinted(LOOKS.deck, 1.16, 1.26, 1.3);
  for (let row = 0; row < 7; row += 1) {
    for (let column = 0; column < 9; column += 1) {
      const [x, z] = [-32 + column * 5.1 + (row % 2) * 1.2, 23.4 + row * 4.4];
      const [wide, deep] = [4.96, 4.28];
      if (x + wide > 13.6 || (row > 5 && (x < -27 || x > 1)) || (row < 1 && x < -30) || random() < 0.05) {
        continue;
      }
      const lift = [0, 1, 2, 3].map(() => { return OPEN + 0.06 + random() * random() * 0.12; });
      const places = [[x, lift[0], z + deep], [x + wide, lift[1], z + deep], [x + wide, lift[2], z], [x, lift[3], z]];
      const shade = 0.8 + random() * 0.32;
      yard.face(places, tinted(look, shade, shade, shade));
      for (let edge = 0; edge < 4; edge += 1) {
        const [from, to] = [places[edge], places[(edge + 1) % 4]];
        yard.face([[from[0], OPEN - 0.04, from[2]], [to[0], OPEN - 0.04, to[2]], to, from], LOOKS.iron);
      }
      if (rig.level > 1) {
        // Bolts in the plates' corners.
        for (const [boltX, boltZ] of [[x + 0.3, z + 0.3], [x + wide - 0.3, z + deep - 0.3]]) {
          yard.box([boltX, OPEN + 0.1, boltZ], 0.12, 0.06, 0.12, 0.7, LOOKS.steel);
        }
      }
    }
  }
}

function buildOpenDeck(rig) {
  const { yard } = rig;
  hull(rig, DECK, OPEN, { depth: 6.2, inset: 3.4, look: LOOKS.dark, belt: 1.2, ports: true, deckLook: LOOKS.iron });
  buildPlates(rig);
  // Red line and the low girder that serves as a kerb.
  yard.box([-9.6, OPEN + 0.14, 23.2], 37, 0.05, 0.24, 0, tinted(LOOKS.redSteel, 1.3, 1.2, 1));
  truss(rig, [-29, OPEN + 0.98, 21.9], [0, OPEN + 0.98, 21.9], 0.8, LOOKS.steel, 1.1);
  yard.bar([-29, OPEN + 1.06, 21.9], [0, OPEN + 1.06, 21.9], 0.5, 0.14, LOOKS.steel, 0.03);
  truss(rig, [3.8, OPEN + 0.98, 21.9], [12, OPEN + 0.98, 21.9], 0.8, LOOKS.steel, 1.1);
  yard.bar([3.8, OPEN + 1.06, 21.9], [12, OPEN + 1.06, 21.9], 0.5, 0.14, LOOKS.steel, 0.03);
  // The low rim that bends round the far side.
  for (let index = 2; index < DECK.length; index += 1) {
    const [from, to] = [DECK[index], DECK[(index + 1) % DECK.length]];
    yard.bar([from[0], OPEN + 0.24, from[1]], [to[0], OPEN + 0.24, to[1]], 0.6, 0.5, LOOKS.steel, 0.08);
    pipeRun(rig, [[from[0], OPEN + 0.8, from[1]], [to[0], OPEN + 0.8, to[1]]], 0.07, LOOKS.steel);
  }
  // The grey container with the red triangles in the west, the striped one in the east.
  const grey = tinted(LOOKS.dull, 0.56, 0.72, 0.68);
  container(rig, -24.6, OPEN + 0.12, 38, 8.4, 3.5, 3.5, 1.32, grey, [[MORE_SIGNS.triangles, RED_PAINT, -3.6, -0.2, 0.3, 3.2]]);
  container(rig, 9.4, OPEN + 0.12, 38.4, 8, 3.5, 3.5, 1.5, tinted(LOOKS.dull, 0.42, 0.5, 0.46), [
    [MORE_SIGNS.chevrons, [0.78, 0.32, 0.05], -3.4, -1.2, 0.3, 3.3], [MORE_SIGNS.chevrons, [0.06, 0.07, 0.06], -1.3, 0.9, 0.3, 3.3], [MORE_SIGNS.chevrons, [0.12, 0.46, 0.4], 0.8, 3, 0.3, 3.3],
  ]);
  // The roll of tarpaulin along the kerb, tied with rope.
  const roll = [[-29.6, OPEN + 0.72, 25.4], [-24, OPEN + 0.68, 24.4], [-18.4, OPEN + 0.66, 23.9], [-13.6, OPEN + 0.62, 24]];
  yard.pipe(roll, [0.62, 0.66, 0.6, 0.64], [9, 14, 18][rig.level], LOOKS.tarpaulin, true);
  for (let rope = 0; rope < 7; rope += 1) {
    const share = (rope + 0.5) / 7 * 3;
    const part = Math.min(2, Math.floor(share));
    const at = (along) => { return [0, 1, 2].map((axis) => { return roll[part][axis] + (roll[part + 1][axis] - roll[part][axis]) * (share - part + along); }); };
    yard.pipe([at(-0.012), at(0.012)], 0.7, [9, 14, 18][rig.level], LOOKS.iron);
  }
  // Pale crates, some on top of each other, and a little litter.
  markedCrate(rig, -9.4, OPEN + 0.12, 25.2, 0.06);
  markedCrate(rig, -6.8, OPEN + 0.12, 25.1, -0.1);
  markedCrate(rig, -7.7, OPEN + 1.32, 25.1, 0.02);
  markedCrate(rig, -20.4, OPEN + 0.12, 33.4, 1.1);
  markedCrate(rig, 6, OPEN + 0.12, 32.6, 0.9);
  markedCrate(rig, 5.2, OPEN + 0.12, 47, 1.9);
  crate(rig, -18.8, OPEN + 0.12, 45.8, 1.5, 0.9, 1.1, 0.4, [0.8, 0.76, 0.6]);
  canister(rig, -12, OPEN + 0.12, 49.8, 0.3, 1, 0.7, LOOKS.orange);
  reel(rig, 1.6, OPEN + 0.12, 49.4, 0.6, 1.1);
  for (const [x, z, turn] of [[-13, 31, 0.2], [2.6, 36, 1.7], [-6, 45, 0.8]]) {
    yard.box([x, OPEN + 0.14, z], 0.6, 0.05, 0.16, turn, LOOKS.yellow);
  }
  rig.lamps.push({ at: [-29, OPEN + 1.5, 22.4], colour: "#ff3a20", size: 0.5, blink: 1.5 });
}

// Legs, pipes and lamps under both decks.
function buildFeet(rig) {
  const parking = FLOOR - 8.05;
  const open = OPEN - 7.85;
  const legs = [[-9, -12], [-9, 7], [8, -12], [8, 7], [-24, 32], [-20, 48], [6, 32], [2, 47]];
  legs.forEach(([x, z], index) => {
    let top = parking;
    if (index > 3) {
      top = open;
    }
    leg(rig, x, z, top + 0.3, 2.5);
  });
  crossPipe(rig, legs[0], legs[2], PIPE_HEIGHT, 0.95, true);
  crossPipe(rig, legs[0], legs[1], PIPE_HEIGHT, 0.95, false);
  crossPipe(rig, legs[2], legs[3], PIPE_HEIGHT, 0.95, false);
  crossPipe(rig, legs[1], legs[4], PIPE_HEIGHT, 0.95, true);
  crossPipe(rig, legs[3], legs[6], PIPE_HEIGHT, 0.95, true);
  crossPipe(rig, legs[4], legs[6], PIPE_HEIGHT, 0.95, true);
  crossPipe(rig, legs[5], legs[7], PIPE_HEIGHT, 0.95, false);
  for (const [x, y, z] of [[0, parking, 0], [-9, open, 39]]) {
    rig.lamps.push({ at: [x, y - 0.6, z], colour: "#ffe2a4", size: 1, blink: 0 });
    rig.pools.push({ x, z, size: 9, light: 0.5 });
  }
}

export async function buildArrival(base, breathe) {
  base.yard.within("arrival");
  base.cut.within("arrival");
  base.yard.shiftBy(0.31);
  const rig = placedRig(base, START_RIG);
  buildParking(rig);
  buildGap(rig);
  await breathe();
  buildOpenDeck(rig);
  await breathe();
  buildFeet(rig);
  base.yard.shiftBy(0.62);
  buildTippedHouse(placedRig(base, Object.assign({ tilt: 0.088, pivot: FOOT + 0.2 }, START_RIG)));
  await breathe();
  // The mesh bridge from the hall's west decks down to the Stormvogel's rim.
  const start = rig.move([-19, FLOOR + 0.06, -14]);
  const middle = [0, 1, 2].map((axis) => { return start[axis] + (BRIDGE_LANDING[axis] - start[axis]) * 0.55; });
  middle[1] -= 0.25;
  walkway(base, start, middle, 4.2, true);
  walkway(base, middle, [BRIDGE_LANDING[0], BRIDGE_LANDING[1] + 0.45, BRIDGE_LANDING[2]], 4.2, true);
  base.yard.shiftBy(0);
  base.yard.within(null);
  base.cut.within(null);
}

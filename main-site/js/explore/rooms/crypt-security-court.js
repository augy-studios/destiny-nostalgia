// Explore, Restricted: the court before the porch, after pictures 01 to 05: the
// block with the white console, two decks with yellow tanks and slanted plates
// at their outer sides, mesh cages at their ends, drums, stools, barrels, a pole
// of junk with its wires, and the torn sail. And, against the pale ice wall
// behind you, the round hut and the tower with the red lamp (picture 07).
import { COURT, landAt, MAT } from "./crypt-security-land.js";
import { PORCH } from "./crypt-security-plan.js";
import { between, makeRandom, unitOf } from "./crypt-security-shaper.js";

const STEEL = [0.17, 0.165, 0.17];
const DARK = [0.055, 0.05, 0.055];
const WHITE = [0.74, 0.73, 0.71];
const GREY = [0.23, 0.20, 0.19];
const YELLOW = [0.58, 0.36, 0.02];
const CANVAS = [0.36, 0.30, 0.22];
// The decks: from the porch towards you, their width and how far out they lie.
const DECK = { near: PORCH.front - 0.4, far: -43.6, wide: 2.3, out: 7.1, top: 0 };
const CAGE_LONG = 3.6;
// The ramp: x from and to, where its foot and its head lie, and how high.
export const RAMP = { west: 0.62, east: 2.86, foot: -42.6, head: -33.4, low: COURT - 0.22, high: PORCH.floor + 0.01 };
export const HUT = [-21, 0, -78];
const TOWER = [-26, 0, -86];

// Half a tank that lies along the outside of a deck, from one z to another.
function addTank(shaper, side, detail) {
  const radius = 1.95;
  const x = PORCH.x + side * (DECK.out + DECK.wide / 2 + 0.55);
  const y = -1.95;
  shaper.use("paint", YELLOW);
  const rows = Array.from({ length: 13 }, (unused, row) => {
    const share = row / 12;
    // Its far end is round.
    const z = DECK.near + (DECK.far - CAGE_LONG * 0.7 - DECK.near) * share;
    const narrow = Math.sqrt(1 - Math.max(0, (share - 0.86) / 0.145) ** 2);
    return Array.from({ length: detail + 1 }, (nothing, column) => {
      const angle = (column / detail) * Math.PI * 2;
      return { at: [x + Math.cos(angle) * radius * narrow, y + Math.sin(angle) * radius * narrow, z], sheet: [-z, angle * radius] };
    });
  });
  // Which way is out of the tank at a place.
  function outward([placeX, placeY]) {
    return unitOf([placeX - x, placeY - y, 0]);
  }
  shaper.net(rows, outward, { normalOf: outward });
  shaper.solidBox([x, y - radius, (DECK.near + DECK.far) / 2 - 1], [radius * 1.7, radius * 1.8, DECK.near - DECK.far + 2]);
  // Dark hoops round it.
  shaper.use("metal", DARK);
  for (const share of [0.03, 0.46]) {
    const z = DECK.near + (DECK.far - DECK.near) * share;
    shaper.tube(Array.from({ length: 13 }, (unused, index) => {
      const angle = (index / 12) * Math.PI;
      return [x + Math.cos(angle) * (radius + 0.03), y + Math.sin(angle) * (radius + 0.03), z];
    }), 0.1, 4);
  }
}

// One deck with its trusses, the tank, the slanted plates and the mesh cage.
function addDeck(shaper, random, side, quality) {
  const x = PORCH.x + side * DECK.out;
  const long = DECK.near - DECK.far;
  const middle = (DECK.near + DECK.far) / 2;
  let detail = 14;
  if (quality === "low") {
    detail = 9;
  }
  // Plates that don't lie quite level.
  const plates = 7;
  for (let plate = 0; plate < plates; plate += 1) {
    const z = DECK.near - (long * (plate + 0.5)) / plates;
    shaper.use("deck", [0.12 + random() * 0.05, 0.115 + random() * 0.04, 0.12]);
    shaper.block([x, DECK.top - 0.18 - random() * 0.05, z], [DECK.wide, 0.16, long / plates - 0.04], (random() - 0.5) * 0.02, [1, 1], 1);
  }
  shaper.solidBox([x, DECK.top - 0.4, middle], [DECK.wide, 0.38, long]);
  shaper.use("metal", STEEL);
  for (const aside of [-1, 1]) {
    shaper.tube([[x + (aside * DECK.wide) / 2, DECK.top - 0.28, DECK.near], [x + (aside * DECK.wide) / 2, DECK.top - 0.3, DECK.far]], 0.13, 4);
  }
  // Slanted legs under it.
  shaper.use("metal", DARK);
  for (let leg = 0; leg < 3; leg += 1) {
    const z = DECK.near - 2 - leg * 3.3;
    const edge = x - side * (DECK.wide / 2 - 0.1);
    shaper.tube([[edge, DECK.top - 0.3, z], [edge, COURT - 0.6, z - 1.5]], 0.1, 4);
    shaper.tube([[edge, DECK.top - 0.3, z - 3], [edge, COURT - 0.6, z - 1.5]], 0.1, 4);
  }
  addTank(shaper, side, detail);
  // Big plates that slant away on the outside, one of them slipped.
  const outX = x + side * (DECK.wide / 2 + 2.1);
  for (const [from, to, shift] of [[0.06, 0.5, 0], [0.52, 0.98, 0.35]]) {
    const near = DECK.near - long * from;
    const far = DECK.near - long * to;
    shaper.use("panel", [0.22, 0.215, 0.225]);
    const high = [outX + side * shift, -0.75 - shift, 0];
    const low = [outX + side * (3.1 + shift), -4.7 - shift, 0];
    const corners = [[high[0], high[1], near], [high[0], high[1], far], [low[0], low[1], far], [low[0], low[1], near]];
    shaper.quad(...corners, [near, 0], [side, 0.6, 0], 1.2);
    shaper.quad(...corners.map(([placeX, placeY, z]) => { return [placeX - side * 0.16, placeY - 0.2, z]; }), [near, 0], [-side, -0.6, 0], 3);
    shaper.use("metal", STEEL);
    shaper.tube([...corners, corners[0]], 0.12, 4);
  }
  // Struts from the plates down into the gap.
  shaper.use("metal", DARK);
  for (let strut = 0; strut < 5; strut += 1) {
    const z = DECK.near - 1 - strut * 2.4;
    shaper.tube([[outX + side * 2.6, -4.4, z], [outX + side * (0.4 + random()), -11 - random() * 3, z - 1.4]], 0.13, 4);
  }
  addCage(shaper, [x + side * 0.1, 0, DECK.far - CAGE_LONG / 2], side);
}

// The cage of mesh at the end of a deck, with a snowy lid.
function addCage(shaper, at, side) {
  const wide = 3.2;
  const tall = 2.3;
  const foot = COURT - 0.5;
  shaper.use("mesh", [0.13, 0.105, 0.09]);
  shaper.block([at[0], foot, at[2]], [wide - 0.16, tall, CAGE_LONG - 0.16], 0, [1, 1], 0.9);
  shaper.use("deck", [0.13, 0.125, 0.13]);
  shaper.block([at[0], foot + tall, at[2] + 0.1], [wide + 0.3, 0.14, CAGE_LONG + 0.3], side * 0.01, [1, 1], 0.6);
  shaper.solidBox([at[0], foot, at[2]], [wide, tall + 0.1, CAGE_LONG]);
  shaper.use("metal", STEEL);
  for (const acrossSide of [-1, 1]) {
    for (const deepSide of [-1, 1]) {
      shaper.block([at[0] + (acrossSide * wide) / 2, foot, at[2] + (deepSide * CAGE_LONG) / 2], [0.16, tall, 0.16]);
    }
    const edge = at[0] + acrossSide * (wide / 2 + 0.03);
    shaper.tube([[edge, foot + 0.2, at[2] - CAGE_LONG / 2], [edge, foot + tall - 0.1, at[2]], [edge, foot + 0.2, at[2] + CAGE_LONG / 2]], 0.07, 4);
  }
  const front = at[2] - CAGE_LONG / 2 - 0.03;
  shaper.tube([[at[0] - wide / 2, foot + 0.2, front], [at[0], foot + tall - 0.1, front], [at[0] + wide / 2, foot + 0.2, front]], 0.07, 4);
}

// The blocks before the porch: the middle one with the console, and one with a
// round fan at the foot of each deck.
function addPodium(shaper) {
  const foot = COURT - 0.6;
  const tall = PORCH.floor - foot;
  shaper.use("panel", GREY);
  shaper.block([PORCH.x - 0.2, foot, -35.2], [7.4, tall + 0.05, 5.4], 0, [0.96, 1], 1);
  shaper.solidBox([PORCH.x - 0.2, foot, -35.2], [7.2, tall, 5.3]);
  // A little lower than the porch's own floor and the blocks beside it.
  shaper.block([PORCH.x, foot, -31.6], [15.6, tall - 0.03, 3.4], 0, [1, 1], 1);
  for (const side of [-1, 1]) {
    const x = PORCH.x + side * 6.1;
    shaper.use("panel", [0.20, 0.18, 0.175]);
    shaper.block([x, foot, -33.4], [2.9, tall, 2.4], 0, [1, 1], 1);
    shaper.solidBox([x, foot, -33.2], [2.9, tall, 2.6]);
    addFan(shaper, [x - side * 0.4, -1.1, -34.64], 0.66);
    // The larger fans in the wall at both ends of the bay.
    addFan(shaper, [PORCH.x + side * (PORCH.low + 1.25), 1.75, PORCH.front - 0.1], 1.12);
  }
  // A dark hatch in the middle block, and the white console before it.
  shaper.use("metal", [0.03, 0.028, 0.03]);
  shaper.block([PORCH.x + 1.3, foot + 0.6, -37.95], [1.5, 1.5, 0.16]);
  shaper.use("metal", STEEL);
  shaper.block([PORCH.x + 1.3, foot + 2.1, -37.97], [1.8, 0.14, 0.24]);
  const desk = [PORCH.x - 1.7, foot + 0.4, -38.4];
  shaper.use("panel", WHITE);
  shaper.block(desk, [1.15, 0.35, 1.1], 0, [0.9, 0.9]);
  shaper.block([desk[0] - 0.46, desk[1] + 0.3, desk[2] + 0.1], [0.16, 1.5, 0.8]);
  shaper.block([desk[0] + 0.46, desk[1] + 0.3, desk[2] + 0.1], [0.16, 1.5, 0.8]);
  shaper.block([desk[0], desk[1] + 1.7, desk[2]], [1.3, 0.42, 1.2], 0, [0.8, 0.8]);
  shaper.use("lamp", [1, 0.86, 0.62], 1.1);
  shaper.block([desk[0], desk[1] + 0.5, desk[2] + 0.34], [0.72, 1.1, 0.06]);
}

// The plate that one walks up from the snow to the porch, beside the middle block,
// with a rim on both sides and dark slots across its head.
function addRamp(shaper) {
  const { west, east, foot, head, low, high } = RAMP;
  shaper.use("panel", [0.21, 0.185, 0.18]);
  shaper.quad([west, low, foot], [east, low, foot], [east, high, head], [west, high, head], [0, 0], [0, 1, 0], 0.9);
  shaper.use("metal", DARK);
  for (const x of [west, east]) {
    shaper.quad([x, low - 1, foot], [x, low - 1, head], [x, high, head], [x, low, foot], [foot, 0], [Math.sign(x - west - 0.1), 0, 0], 1.6);
    shaper.tube([[x, low + 0.02, foot], [x, high + 0.02, head]], 0.07, 5);
  }
  for (const share of [0.3, 0.63]) {
    const [y, z] = [low + (high - low) * share, foot + (head - foot) * share];
    shaper.block([(west + east) / 2, y - 0.005, z], [east - west, 0.02, 0.05]);
  }
  for (let slot = 0; slot < 16; slot += 1) {
    shaper.block([west + 0.14 + (slot % 8) * 0.27, high - 0.0, head + 0.22 + Math.floor(slot / 8) * 0.16], [0.19, 0.012, 0.07]);
  }
}

// A round fan behind a grille.
function addFan(shaper, at, radius) {
  const count = 16;
  function ringOf(outer, inner, forward) {
    for (let side = 0; side < count; side += 1) {
      const angles = [(side / count) * Math.PI * 2, ((side + 1) / count) * Math.PI * 2];
      const spots = [[angles[0], inner], [angles[1], inner], [angles[1], outer], [angles[0], outer]].map(([angle, reach]) => {
        return [at[0] + Math.cos(angle) * reach, at[1] + Math.sin(angle) * reach, at[2] - forward];
      });
      shaper.quad(...spots, [side, 0], [0, 0, -1]);
    }
  }
  shaper.use("metal", [0.022, 0.021, 0.022]);
  ringOf(radius * 0.9, 0, 0.02);
  // A rusty rim, and a grille of thin rings with a hub.
  shaper.use("metal", [0.21, 0.10, 0.045]);
  ringOf(radius, radius * 0.88, 0.1);
  shaper.use("metal", [0.12, 0.115, 0.115]);
  for (const share of [0.78, 0.64, 0.5, 0.36]) {
    ringOf(radius * share, radius * (share - 0.06), 0.06);
  }
  ringOf(radius * 0.2, 0, 0.1);
  for (let blade = 0; blade < 12; blade += 1) {
    const angle = blade * 0.5236;
    shaper.tube([[at[0] + Math.cos(angle) * radius * 0.2, at[1] + Math.sin(angle) * radius * 0.2, at[2] - 0.05], [at[0] + Math.cos(angle) * radius * 0.88, at[1] + Math.sin(angle) * radius * 0.88, at[2] - 0.05]], 0.016, 3);
  }
}

// Something under a sheet: a soft heap with its cloth down to the ground.
function addCovered(shaper, random, at, size) {
  const rows = [[1.06, 0], [1, 0.5], [0.94, 0.88], [0.6, 1.02], [0, 1.05]];
  const spokes = 20;
  const dents = Array.from({ length: spokes }, () => { return 0.88 + random() * 0.24; });
  shaper.use("cloth", CANVAS);
  const net = rows.map(([reach, high]) => {
    return Array.from({ length: spokes + 1 }, (unused, spoke) => {
      const angle = ((spoke % spokes) / spokes) * Math.PI * 2;
      // Between round and square, like a crate under a sheet.
      const square = 1 / Math.max(Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle)));
      const wide = reach * dents[spoke % spokes] * (0.5 + 0.5 * square) * 0.5;
      return { at: [at[0] + Math.cos(angle) * wide * size[0], at[1] + high * size[1] * (0.94 + 0.1 * dents[(spoke * 3) % spokes]), at[2] + Math.sin(angle) * wide * size[2]], sheet: [spoke * 0.4, high * 2] };
    });
  });
  // Which way is out of the heap at a place: up, on its top.
  function outward(place) {
    return unitOf([(place[0] - at[0]) / size[0], Math.max(0, (place[1] - at[1]) / size[1] - 0.72) * 2.4 + 0.06, (place[2] - at[2]) / size[2]]);
  }
  shaper.net(net, outward, { normalOf: outward });
  shaper.solidBox(at, [size[0] * 0.9, size[1], size[2] * 0.9]);
}

// A barrel with bulging sides and a lid.
function addBarrel(shaper, at, size, colour) {
  shaper.use("pipe", colour);
  shaper.lathe(at, [[0.36 * size, 0], [0.47 * size, 0.25 * size], [0.48 * size, 0.75 * size], [0.38 * size, 1.05 * size], [0.2 * size, 1.16 * size], [0.2 * size, 1.28 * size], [0, 1.3 * size]], 11);
  shaper.use("metal", DARK);
  for (const high of [0.28, 0.72]) {
    shaper.lathe([at[0], at[1] + high * size, at[2]], [[0.5 * size, 0], [0.5 * size, 0.07 * size]], 11);
  }
  shaper.solidBox(at, [0.8 * size, 1.2 * size, 0.8 * size]);
}

// The white drums with a dark round top, and the stools in the court's mouth.
function addSeats(shaper) {
  for (const [x, z] of [[1.1, -40.6], [-7.3, -39.3]]) {
    const at = [x, COURT - 0.25, z];
    shaper.use("panel", WHITE);
    shaper.lathe(at, [[0.72, 0], [0.72, 1.35], [0.62, 1.5], [0.5, 1.52]], 16);
    shaper.use("metal", [0.10, 0.07, 0.055]);
    shaper.lathe(at, [[0.5, 1.5], [0.3, 1.44], [0, 1.44]], 16);
    shaper.block([at[0] + 0.1, at[1], at[2] - 0.62], [0.7, 0.95, 0.24]);
    shaper.solidBox(at, [1.25, 1.5, 1.25]);
  }
  // They stand on an old round mat, half buried.
  shaper.use("metal", [0.075, 0.055, 0.05]);
  shaper.lathe([MAT[0], COURT, MAT[1]], [[2.7, -0.3], [2.7, 0.0], [2.5, 0.03], [0, 0.03]], 24);
  for (const [x, z, turn] of [[-0.2, -47.2, 0.2], [-2.6, -48.6, -0.1], [-5, -48.3, 0.35]]) {
    const at = [x, landAt(x, z) - 0.15, z];
    shaper.use("panel", [0.62, 0.61, 0.59]);
    shaper.block(at, [0.92, 1.25, 0.92], turn, [0.96, 0.96]);
    shaper.use("metal", [0.10, 0.075, 0.07]);
    shaper.block([at[0] - Math.sin(turn) * 0.44, at[1] + 0.1, at[2] - Math.cos(turn) * 0.44], [0.5, 0.95, 0.1], turn);
    shaper.solidBox(at, [0.92, 1.25, 0.92], turn);
  }
}

// The pole on the west cage: junk tied to a mast, and wires that run from it.
function addPole(shaper, random) {
  const foot = [PORCH.x - DECK.out - 0.7, DECK.top - 0.4, DECK.far - 2.6];
  const top = [foot[0] + 0.08, foot[1] + 5.4, foot[2] + 0.05];
  shaper.use("metal", [0.07, 0.055, 0.05]);
  shaper.tube([foot, between(foot, top, 0.5), top], 0.07, 5, 0.03);
  for (let bar = 0; bar < 11; bar += 1) {
    const share = 0.22 + bar * 0.066;
    const at = between(foot, top, share);
    shaper.block([at[0] + (random() - 0.5) * 0.3, at[1], at[2]], [0.3 + random() * 0.7, 0.05, 0.07], random() * 3);
    if (bar % 3 === 0) {
      shaper.block([at[0] + 0.12, at[1] - 0.16, at[2]], [0.24, 0.3, 0.22], random());
    }
  }
  // Wires to the porch, with bits hanging on them.
  const ends = [[PORCH.x - 2.4, 8, PORCH.front - 0.5], [PORCH.x - PORCH.low - 1.2, 7.4, PORCH.front - 0.6]];
  for (const end of ends) {
    const start = between(foot, top, 0.84);
    const path = Array.from({ length: 9 }, (unused, index) => {
      const share = index / 8;
      const place = between(start, end, share);
      return [place[0], place[1] - Math.sin(share * Math.PI) * 0.8, place[2]];
    });
    shaper.tube(path, 0.03, 4);
    for (const index of [1, 2, 4, 5]) {
      shaper.block([path[index][0], path[index][1] - 0.12, path[index][2]], [0.2, 0.2, 0.16], index);
    }
  }
}

// The torn sail, from the porch's west jamb out over the deck to a wire.
function addSail(shaper) {
  const corners = [[PORCH.x - 0.6, 8, PORCH.front - 0.8], [PORCH.x - PORCH.low - 3.6, 7.6, PORCH.front - 0.9], [PORCH.x - 5.8, 5.3, PORCH.front - 5.6]];
  const count = 10;
  shaper.use("cloth", [0.30, 0.29, 0.30]);
  const rows = Array.from({ length: count + 1 }, (unused, row) => {
    const share = row / count;
    return Array.from({ length: count + 1 }, (nothing, column) => {
      const edge = between(corners[0], corners[1], column / count);
      const place = between(edge, corners[2], share);
      const sag = Math.sin((column / count) * Math.PI) * (1 - share) * 1.5 + Math.sin(share * Math.PI) * 0.35;
      const ruffle = Math.sin(column * 2.1 + row * 0.5) * 0.09 * (1 - share);
      return { at: [place[0], place[1] - sag + ruffle, place[2]], sheet: [(column / count) * 5, share * 4] };
    });
  });
  shaper.net(rows, () => { return [0, 1, -0.3]; });
}

// Crates, barrels and covered heaps, where pictures 02, 03 and 05 show them.
function addThings(shaper, random) {
  const deckTop = DECK.top;
  addCovered(shaper, random, [PORCH.x - 0.4, PORCH.floor + 0.02, -35.6], [1.9, 1, 1.4]);
  addCovered(shaper, random, [-3.2, COURT - 0.05, -40.2], [2.1, 0.95, 1.3]);
  addCovered(shaper, random, [PORCH.x - DECK.out + 0.2, deckTop - 0.36, DECK.far - 1.5], [2.2, 1.35, 1.7]);
  addCovered(shaper, random, [PORCH.x + DECK.out + 0.3, deckTop, -37.4], [1.1, 0.9, 0.9]);
  addBarrel(shaper, [-5, COURT - 0.15, -40.4], 1.05, CANVAS);
  addBarrel(shaper, [PORCH.x - DECK.out + 0.1, deckTop, -40.6], 1.05, [0.30, 0.25, 0.20]);
  addBarrel(shaper, [PORCH.x - 5.4, PORCH.floor, -33.9], 0.9, [0.26, 0.20, 0.16]);
  addBarrel(shaper, [PORCH.x - 6.4, PORCH.floor, -33.7], 0.8, [0.30, 0.22, 0.17]);
  addBarrel(shaper, [PORCH.x - DECK.out - 1.2, deckTop - 0.36, DECK.far - 3], 0.95, [0.40, 0.38, 0.35]);
  // Two bent backrests on the east deck (picture 03).
  shaper.use("metal", [0.05, 0.05, 0.055]);
  for (const z of [-35.6, -38.8]) {
    const x = PORCH.x + DECK.out - DECK.wide / 2 + 0.2;
    shaper.tube([[x, deckTop, z], [x - 0.12, deckTop + 0.8, z], [x + 0.14, deckTop + 1.5, z]], 0.06, 4);
    shaper.tube([[x, deckTop, z - 1], [x - 0.12, deckTop + 0.8, z - 1], [x + 0.14, deckTop + 1.5, z - 1]], 0.06, 4);
    shaper.quad([x - 0.06, deckTop + 0.4, z], [x - 0.06, deckTop + 0.4, z - 1], [x + 0.14, deckTop + 1.5, z - 1], [x + 0.14, deckTop + 1.5, z]);
  }
  // A cable that lies along the west deck, and hoses down from the bay.
  shaper.use("metal", [0.03, 0.028, 0.03]);
  shaper.tube(Array.from({ length: 14 }, (unused, index) => { return [PORCH.x - DECK.out + 0.6 + Math.sin(index * 1.3) * 0.25, deckTop + 0.04, DECK.near - index * 0.85]; }), 0.045, 4);
  shaper.use("cloth", [0.03, 0.028, 0.03]);
  for (let hose = 0; hose < 5; hose += 1) {
    const x = PORCH.x - PORCH.low - 0.7 - hose * 0.5;
    shaper.tube([[x, 0.8, PORCH.front + 0.3], [x - 0.1, -0.6 - random(), PORCH.front - 0.8], [x + 0.4, 0.3, PORCH.front - 1], [x + 0.6, 0.7, PORCH.front + 0.2]], 0.07, 4);
  }
}

// The round hut with its snowy lid, the ribbed tower with the red lamp, a small
// tank with an orange band, and the crane arm with an empty frame.
function addHut(shaper, random, quality) {
  let sides = 26;
  if (quality === "low") {
    sides = 16;
  }
  const at = [HUT[0], landAt(HUT[0], HUT[2]) - 0.6, HUT[2]];
  const green = [0.16, 0.185, 0.15];
  shaper.use("panel", green);
  shaper.lathe(at, [[4.7, 0], [5.1, 1.2], [5.5, 2.9]], sides);
  shaper.use("metal", DARK);
  shaper.lathe(at, [[5.5, 2.9], [6.25, 3], [6.3, 3.25]], sides);
  shaper.use("panel", [0.40, 0.42, 0.46]);
  shaper.lathe(at, [[6.3, 3.25], [5.9, 3.55], [4, 4.7], [3.8, 5.35], [3.6, 5.5]], sides);
  shaper.use("metal", STEEL);
  shaper.lathe(at, [[3.6, 5.5], [3.6, 5.72], [2.9, 5.72], [2.9, 5.6], [0, 5.62]], sides);
  // Round windows in its foot.
  for (let porthole = 0; porthole < 9; porthole += 1) {
    const angle = porthole * 0.698 + 0.2;
    const turned = [Math.sin(angle), Math.cos(angle)];
    shaper.use("metal", [0.06, 0.065, 0.06]);
    shaper.tube([[at[0] + turned[0] * 4.7, at[1] + 1.4, at[2] + turned[1] * 4.7], [at[0] + turned[0] * 5.5, at[1] + 1.4, at[2] + turned[1] * 5.5]], 0.98, 14);
    shaper.use("metal", [0.015, 0.015, 0.018]);
    shaper.tube([[at[0] + turned[0] * 5.4, at[1] + 1.4, at[2] + turned[1] * 5.4], [at[0] + turned[0] * 5.53, at[1] + 1.4, at[2] + turned[1] * 5.53]], 0.68, 12);
  }
  shaper.solidBox(at, [9.4, 4.6, 9.4], 0.4);
  // The tower.
  const tower = [TOWER[0], landAt(TOWER[0], TOWER[2]) * 0.2 - 2, TOWER[2]];
  const tall = 15.5;
  shaper.use("ribbed", [0.19, 0.17, 0.155]);
  shaper.lathe(tower, [[3.1, 0], [3.1, tall - 2.4]], sides);
  shaper.use("panel", green);
  shaper.lathe(tower, [[3.2, tall - 2.5], [3.25, tall - 0.9], [2.9, tall - 0.3], [1.9, tall + 0.4], [0, tall + 0.6]], sides);
  shaper.use("metal", DARK);
  shaper.lathe(tower, [[3.34, tall - 2.7], [3.34, tall - 2.35]], sides);
  const facing = Math.atan2(PORCH.x - tower[0], PORCH.front - tower[2]);
  const front = [tower[0] + Math.sin(facing) * 3.05, tower[1] + tall - 1.9, tower[2] + Math.cos(facing) * 3.05];
  shaper.block(front, [2.6, 1.35, 0.9], facing, [0.95, 0.9]);
  shaper.use("lamp", [1, 0.16, 0.05], 7);
  shaper.block([front[0] + Math.sin(facing) * 0.45, front[1] + 0.25, front[2] + Math.cos(facing) * 0.45], [1.7, 0.2, 0.1], facing);
  shaper.use("lamp", [1, 0.3, 0.1], 1.6);
  shaper.block([front[0] + Math.sin(facing) * 0.45, front[1] + 0.8, front[2] + Math.cos(facing) * 0.45], [1.9, 0.1, 0.08], facing);
  shaper.solidBox(tower, [5.2, tall, 5.2]);
  // The small tank beside it.
  const tank = [HUT[0] - 4.6, at[1], HUT[2] - 5.2];
  shaper.use("pipe", [0.17, 0.17, 0.165]);
  shaper.lathe(tank, [[1.6, 0], [1.6, 5.2], [1.75, 5.3], [1.75, 6], [1.3, 6.8], [0.6, 7.2], [0, 7.3]], 14);
  shaper.use("paint", [0.55, 0.19, 0.03]);
  shaper.lathe(tank, [[1.66, 4.3], [1.66, 4.9]], 14);
  // The crane arm and the frame that hangs from it.
  const hinge = [tower[0] - 0.6, tower[1] + tall + 1.2, tower[2] + 0.6];
  const tip = [hinge[0] - 5.6, hinge[1] - 0.8, hinge[2] + 5];
  shaper.use("metal", [0.13, 0.10, 0.08]);
  shaper.tube([[tower[0], tower[1] + tall, tower[2]], hinge, between(hinge, tip, 0.5), tip], 0.3, 6, 0.16);
  shaper.tube([[tower[0] + 1.6, tower[1] + tall - 0.4, tower[2]], [tower[0] + 1.6, tower[1] + tall + 5.6, tower[2]]], 0.1, 5, 0.03);
  for (const high of [2.2, 3.2, 4.4]) {
    shaper.block([tower[0] + 1.6, tower[1] + tall + high, tower[2]], [0.9 + random() * 0.5, 0.07, 0.07], random());
  }
  const ring = [[-1.5, -1], [1.5, -1], [1.5, 1], [-1.5, 1]].map(([x, z]) => { return [tip[0] + x, tip[1] - 5.6, tip[2] + z]; });
  for (const [index, place] of ring.entries()) {
    shaper.tube([[tip[0], tip[1] - 1.2, tip[2]], place], 0.045, 4);
    shaper.tube([place, ring[(index + 1) % 4]], 0.09, 4);
  }
  shaper.tube([tip, [tip[0], tip[1] - 1.2, tip[2]]], 0.05, 4);
}

// Builds the court and the hut into `shaper`.
export function buildCourt(shaper, quality) {
  const random = makeRandom(77);
  addPodium(shaper);
  addRamp(shaper);
  addDeck(shaper, random, 1, quality);
  addDeck(shaper, random, -1, quality);
  addSeats(shaper);
  addPole(shaper, random);
  addSail(shaper);
  addThings(shaper, random);
  addHut(shaper, random, quality);
}

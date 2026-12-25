// Explore: the city round Midtown: the great pale tower behind the wall with the
// banners, the round-footed white one across the canal, the violet house with the pink
// tree on its roof, stacked blocks, ring behind ring of towers in the haze, the City
// Wall far behind, and the small grey airship.

import * as paint from "./midtown-around-paint.js";
import { BED, FAR_BANK, PICTURE_TURN, STREET, WEST_LAND, inPicture, isCanal, isInside } from "./midtown-around-plan.js";
import { LOOKS, board, look, onSide, roofThings } from "./midtown-around-houses.js";
import { sidesOf, widened } from "./midtown-around-shapes.js";

const PLAIN = look(paint.CONCRETE, "#dcdce8", 9);

// A box's outline: its middle, sizes, and turn.
function plot(x, z, wide, deep, turn) {
  const cosine = Math.cos(turn);
  const sine = Math.sin(turn);
  return [[-wide / 2, -deep / 2], [wide / 2, -deep / 2], [wide / 2, deep / 2], [-wide / 2, deep / 2]].map(([along, across]) => {
    return [x + cosine * along - sine * across, z + sine * along + cosine * across];
  });
}

// One block of a tower with its fronts from a sheet, a ledge at its top and a flat
// roof. `across` and `up` are how many metres one picture covers.
function block(town, outline, bottom, top, front, across = 26, up = 26, isLedged = true) {
  const { yard, random } = town;
  const shift = Math.floor(random() * 8) / 8;
  for (const side of sidesOf(outline)) {
    const place = onSide(side);
    yard.picture([place(0, bottom), place(side.long, bottom), place(side.long, top), place(0, top)], front, [shift, bottom / up, shift + Math.max(0.25, Math.round(side.long / across * 4) / 4), top / up]);
  }
  yard.level(outline, top, LOOKS.roofFloor);
  if (isLedged) {
    const rim = widened(outline, 0.5);
    yard.sides(rim, top - 1.1, top + 0.7, PLAIN);
    yard.level(rim, top + 0.7, LOOKS.roofFloor);
  }
}

// The colour of a far block: mostly pale blue and white, a few warm or dark.
function paleTone(random) {
  const list = ["#dfe4f2", "#cfd6ea", "#e8e6ec", "#c2cbe2", "#d8d4d8", "#b4bcd4", "#e4d8d0", "#9fa9c6", "#8089a8", "#f2f2f6", "#a89ea8"];
  return list[Math.floor(random() * list.length)];
}

// A whole tower: a wide foot, a body, slabs and boxes that stand out of it, a crown.
function tower(town, x, z, wide, deep, high, turn, detail) {
  const { random } = town;
  const base = FAR_BANK - 1;
  const hex = paleTone(random);
  let front = look(paint.FLATS, hex, 1);
  if (random() < 0.45) {
    front = look(paint.LOUVRES, hex, 1);
  }
  const outline = plot(x, z, wide, deep, turn);
  // It goes down to the lower ground outside, so that its foot never hangs.
  block(town, outline, BED - 1, base + high, front, 26, 26, detail > 0);
  if (detail === 0) {
    if (random() < 0.5) {
      block(town, plot(x + (random() - 0.5) * wide * 0.4, z + (random() - 0.5) * deep * 0.4, wide * 0.5, deep * 0.5, turn), base + high, base + high * (1.06 + random() * 0.14), front, 26, 26, false);
    }
    return;
  }
  const other = look([paint.FLATS, paint.LOUVRES, paint.MARKS][Math.floor(random() * 3)], paleTone(random), 1);
  const cosine = Math.cos(turn);
  const sine = Math.sin(turn);
  const count = 1 + Math.floor(random() * 2 + detail);
  for (let piece = 0; piece < count; piece += 1) {
    const along = (random() - 0.5) * wide;
    const across = (0.35 + random() * 0.25) * deep * Math.sign(random() - 0.5);
    const low = random() * high * 0.4;
    const top = low + high * (0.3 + random() * 0.4);
    block(town, plot(x + cosine * along - sine * across, z + sine * along + cosine * across, wide * (0.3 + random() * 0.3), deep * (0.35 + random() * 0.3), turn), base + low, base + top, other, 26, 26, detail > 1);
  }
  const crown = plot(x + cosine * wide * 0.1, z + sine * wide * 0.1, wide * 0.55, deep * 0.5, turn);
  block(town, crown, base + high, base + high + 4 + random() * 6, front, 26, 26, false);
  if (random() < 0.6) {
    town.yard.pipe([[x, base + high, z], [x, base + high + 12 + random() * 10, z]], [0.3, 0.08], 4, LOOKS.metal);
  }
}

// The great pale tower over the banner wall: a corner of close blue louvres, plain bays
// beside it, dark fins at its top, and a lower wing with strips on the right.
function buildGreatTower(town) {
  const { yard } = town;
  const louvres = look(paint.LOUVRES, "#d6d4e2", 1);
  const blue = look(paint.LOUVRES, "#8e9cc6", 1);
  const flats = look(paint.FLATS, "#d8dcea", 1);
  const base = BED;
  // A box's outline in the measures of the picture it was read from.
  function ahead(right, away, wide, deep) {
    const middle = inPicture(right, away);
    return plot(middle[0], middle[1], wide, deep, PICTURE_TURN - 0.1);
  }
  yard.within("great");
  block(town, ahead(-15, 112, 23, 26), base, 75, louvres, 23, 30);
  block(town, ahead(-26, 104, 7, 20), base, 72, blue, 14, 14);
  block(town, ahead(-33, 114, 10, 24), base, 62, flats, 24, 24);
  block(town, ahead(-1, 116, 10, 20), base, 70, PLAIN, 12, 12);
  block(town, ahead(8.5, 107, 11, 18), base, 60, look(paint.MARKS, "#eef0f6", 1), 11, 22);
  block(town, ahead(16, 114, 7, 16), base, 47, flats, 20, 20);
  block(town, ahead(-16, 98, 5, 3), 62, 76.5, PLAIN, 12, 12);
  // Ribs and slabs that give its front some depth.
  for (const [right, away, wide, high, count] of [[-15, 98.6, 22, 75, 5], [8.5, 97.8, 10, 60, 2], [-33, 101.8, 9, 62, 2]]) {
    for (let rib = 0; rib <= count; rib += 1) {
      const at = inPicture(right - wide / 2 + (rib / count) * wide, away);
      yard.bar([at[0], base, at[1]], [at[0], high + 0.4, at[1]], 0.7, 1.1, PLAIN);
    }
    for (let height = 16; height < high; height += 14.6) {
      const from = inPicture(right - wide / 2 - 0.4, away);
      const to = inPicture(right + wide / 2 + 0.4, away);
      yard.bar([from[0], height, from[1]], [to[0], height, to[1]], 1.3, 0.8, PLAIN);
    }
  }
  // The stone foot they all stand on, which rises out of the canal.
  yard.block(ahead(-13, 111, 62, 42), BED, 1.7, look(paint.CONCRETE, "#c4c4d0", 8), LOOKS.stone, 0.5);
  // Dark fins that stand out from both upper corners.
  const fin = look(paint.METAL, "#3f4458", 6);
  for (const [right, away, height, way] of [[-37, 105, 60, -1], [-37, 102, 57.6, -1], [13, 99, 56, 1], [13, 97, 52.6, 1]]) {
    const from = inPicture(right, away);
    const to = inPicture(right + way * 6, away - 1);
    yard.bar([from[0], height, from[1]], [to[0], height + 0.6, to[1]], 1.6, 1.4, fin, 0.3);
  }
  // The white ones to its left, with strips of blue marks.
  block(town, ahead(-78, 136, 15, 20), base, 62, look(paint.MARKS, "#f8f8fb", 1), 15, 26);
  block(town, ahead(-64, 146, 14, 20), base, 57, flats, 22, 22);
  block(town, ahead(-51, 134, 11, 18), base, 54, blue, 22, 22);
  yard.within(null);
}

// The white tower with the round foot across the canal: a drum in rings, a gallery with
// a rail, and a slab above it with hanging rooms.
function buildRoundTower(town) {
  const { yard, level } = town;
  const middle = [84, 60];
  const base = FAR_BANK;
  const glass = look(paint.GLASS, "#7c8cae", 7);
  const ring = look(paint.CONCRETE, "#e6e8f2", 9);
  yard.within("tower");
  const count = 14 + level * 6;
  for (let floor = 0; floor < 5; floor += 1) {
    const low = base + floor * 3.6;
    yard.turned(middle, [[7.6, low], [7.6, low + 2.5]], count, glass);
    yard.turned(middle, [[7.6, low + 2.4], [8.6, low + 2.5], [8.6, low + 3.6], [7.6, low + 3.7]], count, ring);
  }
  const deck = base + 19;
  yard.turned(middle, [[8, deck - 1], [11.4, deck], [11.4, deck + 0.5], [6, deck + 0.6]], count, ring);
  for (const height of [deck + 1, deck + 1.7]) {
    const rail = [];
    for (let step = 0; step <= count; step += 1) {
      const angle = (step / count) * Math.PI * 2;
      rail.push([middle[0] + Math.cos(angle) * 11.2, height, middle[1] + Math.sin(angle) * 11.2]);
    }
    yard.pipe(rail, 0.1, 4, LOOKS.metal);
  }
  const slab = look(paint.CONCRETE, "#e9edf6", 12);
  block(town, plot(87, 58, 9, 13, 0.3), deck, 78, slab, 12, 12);
  block(town, plot(81, 62, 7, 9, 0.3), deck, 70, look(paint.LOUVRES, "#d9e0f0", 1), 14, 30);
  block(town, plot(90, 66, 9, 5, 0.3), deck, 82, slab, 12, 12);
  for (let room = 0; room < 6; room += 1) {
    block(town, plot(79 + (room % 2) * 3, 67.4, 6, 4.6, 0.3), deck + 5 + room * 7, deck + 9.6 + room * 7, look(paint.FLATS, "#cfd8ec", 1), 10, 10);
  }
  // A lattice shaft up its front.
  for (const [off, side] of [[0, 0], [1.6, 0], [0, 1.6], [1.6, 1.6]]) {
    yard.bar([77 + off, deck, 57 + side], [77 + off, 68, 57 + side], 0.22, 0.22, LOOKS.darkMetal);
  }
  for (let height = deck; height < 66; height += 3.2) {
    yard.bar([77, height, 57], [77, height + 3, 58.6], 0.14, 0.14, LOOKS.darkMetal);
    yard.bar([77, height + 3, 57], [77, height, 58.6], 0.14, 0.14, LOOKS.darkMetal);
  }
  yard.within(null);
}

// The violet-blue house with round bays and a garden on its roof, and the blocks beside
// it with their hanging rooms and orange cloths.
function buildAcross(town) {
  const { yard, random } = town;
  const violet = look(paint.PLASTER, "#9298d6", 7);
  const dark = look(paint.GLASS, "#3b4470", 5);
  yard.within("across");
  for (const [x, z, radius, high] of [[85, 24, 3.4, 9.4], [84, 31.4, 3.6, 10.8], [82, 39, 3.4, 9.8], [88, 17, 3.4, 8.4], [82, 46, 3.2, 8.8]]) {
    yard.turned([x, z], [[radius, FAR_BANK], [radius, FAR_BANK + high]], 12, violet);
    for (let floor = 0; floor < 3; floor += 1) {
      const low = FAR_BANK + 1.3 + floor * 3;
      yard.turned([x, z], [[radius + 0.03, low], [radius + 0.05, low + 1.4]], 12, dark, Math.PI * 0.62, Math.PI * 0.76);
      yard.turned([x, z], [[radius, low - 0.4], [radius + 0.4, low - 0.3], [radius + 0.4, low], [radius, low + 0.05]], 12, violet);
    }
    yard.turned([x, z], [[radius + 0.4, FAR_BANK + high], [radius + 0.4, FAR_BANK + high + 0.4], [0.02, FAR_BANK + high + 0.4]], 12, LOOKS.white);
  }
  block(town, plot(90, 32, 11, 32, 0.1), FAR_BANK, FAR_BANK + 9.6, violet, 7, 7);
  town.trees.push({ x: 88, y: FAR_BANK + 10, z: 28, tall: 10.4, kind: "pink" });
  // And one on the ground at the end of the bridge with the banners.
  town.trees.push({ x: 79, y: FAR_BANK, z: -25, tall: 9.6, kind: "pink" });
  for (let bush = 0; bush < 26; bush += 1) {
    town.bushes.push({ x: 86 + random() * 8, y: FAR_BANK + 9.8, z: 18 + random() * 28, size: 2.2 + random() * 1.6 });
  }
  const list = [[122, -2, 13, 15, 30], [118, 18, 11, 14, 36], [112, 60, 15, 17, 62], [106, 78, 13, 12, 36], [90, 84, 10, 10, 22], [134, 78, 17, 14, 48], [70, 130, 15, 15, 24], [112, -56, 14, 16, 12], [122, -30, 18, 16, 21], [136, -84, 15, 13, 19], [54, 138, 14, 14, 34], [36, 152, 16, 14, 28]];
  for (const [x, z, wide, deep, high] of list) {
    tower(town, x, z, wide, deep, high, 0.1 + random() * 0.3, 2);
    const cloth = look(paint.PLASTER, ["#d8623a", "#c8463a", "#4f9a90"][Math.floor(random() * 3)], 4);
    yard.box([x - wide * 0.53, FAR_BANK + high * (0.4 + random() * 0.3), z - deep * 0.3], 0.3, 3.2, 1.3, 0.1, cloth);
  }
  for (const [x, z, wide, deep, high] of [[68, 62, 7, 7, 15], [104, 34, 9, 9, 14], [36, 118, 12, 10, 11], [14, 128, 14, 10, 12], [98, -34, 9, 12, 9], [92, -2, 10, 12, 8]]) {
    block(town, plot(x, z, wide, deep, 0.2), FAR_BANK, FAR_BANK + high, look(paint.RIBBON, "#dfe2ec", 1), 9, 4);
  }
  yard.within(null);
}

// Behind the island's walls: blocks close by, some with ivy and big boards.
function buildBehind(town) {
  const { random } = town;
  const list = [
    [-46, -74, 14, 13, 17], [-58, -66, 13, 15, 24], [-74, -52, 15, 16, 20], [-60, -46, 12, 11, 15], [-82, -34, 16, 14, 28], [-88, -14, 14, 16, 22], [-92, 6, 15, 16, 30], [-96, 26, 14, 14, 21],
    [-104, 44, 16, 15, 26], [-100, 62, 14, 13, 18], [-84, 40, 11, 12, 16], [-72, -72, 13, 13, 30], [-52, -96, 15, 14, 27], [-24, -108, 14, 13, 24],
  ];
  for (const [x, z, wide, deep, high] of list) {
    town.yard.within("behind");
    const turn = (random() - 0.5) * 0.5;
    const outline = plot(x, z, wide, deep, turn);
    const front = look([paint.RIBBON, paint.FLATS][Math.floor(random() * 2)], ["#e2dcd6", "#cdd4dc", "#a9c4c0", "#d8c4b4"][Math.floor(random() * 4)], 1);
    let up = 4;
    let across = 6;
    if (front.sheet === paint.FLATS) {
      up = 22;
      across = 22;
    }
    block(town, outline, STREET - 0.2, STREET + high, front, across, up);
    roofThings(town, outline, STREET + high + 0.7, 2 + town.level * 2);
    town.shade.push({ outline, top: STREET + high });
    if (random() < 0.4) {
      board(town, [x, STREET + high + 0.7, z], 0.3 - random() * 0.6, 8, 5.6, [paint.RIGHT_TOP, paint.LEFT_FOOT][Math.floor(random() * 2)]);
    }
  }
  // The tall one behind the dock with the board of the plant on it, the slab tower at its
  // back, and its round bays.
  town.yard.within("behind");
  const middle = [-25, -68];
  const turn = -0.36;
  const ribbon = look(paint.RIBBON, "#e6e2dc", 1);
  const body = plot(middle[0], middle[1], 15, 13, turn);
  block(town, body, STREET, 33, ribbon, 6, 4);
  block(town, plot(middle[0] + 7.4, middle[1] + 4.6, 5, 5, turn), STREET, 29, look(paint.RIBBON, "#8fbab4", 1), 5, 4);
  block(town, plot(middle[0] - 9, middle[1] - 6, 13, 12, turn), STREET, 58, look(paint.LOUVRES, "#dfe6f2", 1), 26, 30);
  for (let floor = 0; floor < 5; floor += 1) {
    const at = [middle[0] - 5, middle[1] + 7.6];
    town.yard.turned(at, [[0.1, 14 + floor * 4], [2.2, 14.2 + floor * 4], [2.2, 16.4 + floor * 4], [0.1, 16.6 + floor * 4]], 12, LOOKS.white);
  }
  board(town, [middle[0] + 1.8, 33.6, middle[1] + 4.4], 1.2, 9, 13, paint.LEFT_TOP);
  town.shade.push({ outline: body, top: 33 });
  roofThings(town, body, 33.7, 5);
  town.yard.within(null);
}

// The quarter behind the houses, as [x, z] of its corners.
const QUARTER = { west: -252, east: -30, north: -322, south: 62 };

// The streets and blocks behind Midtown, out to where the rings of towers begin: dark
// roads, blocks of all heights, a tall one now and then, and small squares with trees.
// No picture shows it, so it goes on with the blocks that show over the roofs.
function buildQuarter(town) {
  const { yard, random } = town;
  const road = look(paint.ASPHALT, "#b4b2b8", 7);
  const lawn = look(paint.GRASS, "#cfd2ae", 6);
  const hexes = ["#e2dcd6", "#cdd4dc", "#a9c4c0", "#d8c4b4", "#c4c8da", "#e6e2e6"];
  const step = 32;
  // A place on the quarter's bent net of streets.
  function bent(column, row) {
    return [QUARTER.west + column * step + Math.sin(row * 0.8) * 4, QUARTER.north + row * step + Math.sin(column * 0.9 + 1) * 5];
  }
  // Whether a block may stand there: on this side of the canal, clear of the town.
  function isFree(x, z) {
    for (const [offAcross, offAway] of [[13, 13], [-13, 13], [13, -13], [-13, -13]]) {
      if (!isInside(WEST_LAND, x + offAcross, z + offAway)) {
        return false;
      }
    }
    return x < -118 || (z < -124 && x < -44);
  }
  // The wall of the canal goes on beside it.
  yard.within("quarter2");
  for (const [from, to] of [[[-86, 82], [-150, 74]], [[-150, 74], [-262, 66]]]) {
    const pieces = 5;
    for (let piece = 0; piece < pieces; piece += 1) {
      const share = (piece + 0.5) / pieces;
      const long = Math.hypot(to[0] - from[0], to[1] - from[1]) / pieces;
      block(town, plot(from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share, long + 0.1, 1.5, Math.atan2(to[1] - from[1], to[0] - from[0])), BED, STREET + 0.5 + random() * 0.06, look(paint.CONCRETE, "#d2cec8", 1), 9, 9, false);
    }
  }
  const columns = Math.floor((QUARTER.east - QUARTER.west) / step);
  const rows = Math.floor((QUARTER.south - QUARTER.north) / step);
  for (let column = 0; column < columns; column += 1) {
    for (let row = 0; row < rows; row += 1) {
      const [x, z] = bent(column + 0.5, row + 0.5);
      if (!isFree(x, z)) {
        continue;
      }
      yard.within("quarter" + Math.floor(row / 4));
      // The road round the block, a little over the pavement.
      const corners = [bent(column, row), bent(column + 1, row), bent(column + 1, row + 1), bent(column, row + 1)];
      for (let side = 0; side < 2; side += 1) {
        const from = corners[side];
        const to = corners[side + 1];
        if (!isInside(WEST_LAND, from[0], from[1] + 6) || !isInside(WEST_LAND, to[0], to[1] + 6)) {
          continue;
        }
        const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
        const across = [-(to[1] - from[1]) / long * 3.4, (to[0] - from[0]) / long * 3.4];
        const height = STREET - 0.05 + side * 0.02;
        yard.face([[from[0] - across[0], height, from[1] - across[1]], [from[0] + across[0], height, from[1] + across[1]], [to[0] + across[0], height, to[1] + across[1]], [to[0] - across[0], height, to[1] - across[1]]], road);
      }
      if (random() < 0.13) {
        yard.level(plot(x, z, 20, 19, 0.1), STREET + 0.1, lawn);
        for (let bush = 0; bush < 3; bush += 1) {
          town.bushes.push({ x: x + (random() - 0.5) * 15, y: STREET + 1.6 + random(), z: z + (random() - 0.5) * 15, size: 4 + random() * 3 });
        }
        continue;
      }
      buildPlot(town, x, z, look([paint.RIBBON, paint.FLATS, paint.FLATS][Math.floor(random() * 3)], hexes[Math.floor(random() * hexes.length)], 1));
    }
  }
  // Smaller blocks fill the ground left over between these and the town.
  for (let x = -132; x < -34; x += 15) {
    for (let z = -240; z < 58; z += 16) {
      const spot = [x + (random() - 0.5) * 3, z + (random() - 0.5) * 3];
      const reaches = [[0, 0], [8.5, 0], [-8.5, 0], [0, 9], [0, -9], [7, 7], [-7, 7], [7, -7], [-7, -7]];
      const isOpen = (x < -106 || z < -104) && reaches.every(([offAcross, offAway]) => {
        const place = [spot[0] + offAcross, spot[1] + offAway];
        return isInside(WEST_LAND, place[0], place[1]) && !town.shade.some((thing) => { return isInside(thing.outline, place[0], place[1]); });
      });
      if (!isOpen) {
        continue;
      }
      yard.within("quarter1");
      const outline = plot(spot[0], spot[1], 11 + random() * 2, 12 + random() * 2, (random() - 0.5) * 0.2);
      const top = STREET + 8 + random() * 15;
      block(town, outline, STREET - 0.2, top, look(paint.RIBBON, hexes[Math.floor(random() * hexes.length)], 1), 6, 4, town.level > 0);
      town.shade.push({ outline, top });
    }
  }
  yard.within(null);
}

// One plot of the quarter: a block with a lower wing beside it and a room on its roof.
function buildPlot(town, x, z, front) {
  const { random } = town;
  let across = 22;
  let up = 22;
  if (front.sheet === paint.RIBBON) {
    across = 6;
    up = 4;
  }
  const turn = (random() - 0.5) * 0.16;
  let high = 11 + random() * 17;
  if (random() < 0.2) {
    high += 26 + random() * 22;
  }
  const way = Math.sign(random() - 0.5);
  const body = plot(x + way * 3.4, z, 14 + random() * 3, 17 + random() * 4, turn);
  block(town, body, STREET - 0.2, STREET + high, front, across, up);
  town.shade.push({ outline: body, top: STREET + high });
  block(town, plot(x - way * 7, z + (random() - 0.5) * 6, 8, 11 + random() * 5, turn), STREET - 0.2, STREET + high * (0.35 + random() * 0.3), look(paint.RIBBON, "#d9d4d2", 1), 6, 4);
  block(town, plot(x + way * 4, z + (random() - 0.5) * 8, 5, 4, turn), STREET + high, STREET + high + 3.4, PLAIN, 12, 12, false);
}

// Rings of towers out to the haze, lower and plainer the farther they are.
function buildRings(town) {
  const { yard, random, level } = town;
  const middle = [-30, 0];
  const rings = [[190, 30, 1], [270, 36, 1], [370, 40, 0], [500, 46, 0], [690, 50, 0]];
  rings.forEach(([away, count, detail], ring) => {
    const amount = Math.round(count * [0.6, 0.84, 1][level]);
    for (let index = 0; index < amount; index += 1) {
      const angle = ((index + random() * 0.7) / amount) * Math.PI * 2;
      const reach = away * (0.9 + random() * 0.24);
      const x = middle[0] + Math.cos(angle) * reach;
      const z = middle[1] + Math.sin(angle) * reach;
      // The canal goes on ahead, and past the twin bridge, between open banks.
      const isInCanal = [[0, 0], [18, 0], [-18, 0], [0, 18], [0, -18]].some(([offAcross, offAway]) => { return isCanal(x + offAcross, z + offAway); });
      if (isInCanal) {
        continue;
      }
      // There the quarter behind the houses stands, see buildQuarter.
      if (ring < 2 && isInside(WEST_LAND, x, z) && x > QUARTER.west - 14 && z > QUARTER.north - 14) {
        continue;
      }
      // Parts of the ring are drawn only when looked at.
      yard.within("far" + Math.floor((angle / (Math.PI * 2)) * 4));
      let high = 30 + random() * 46 + ring * 9;
      if (random() < 0.24) {
        high *= 1.45;
      }
      if (z < -60 && x > 20 && x < 260 && ring < 3) {
        high = Math.min(50, high * 0.56);
      }
      const wide = 15 + random() * 17 + ring * 4;
      tower(town, x, z, wide, wide * (0.7 + random() * 0.4), high, random() * 0.5, Math.min(detail, level));
    }
  });
  yard.within(null);
}

// The City's wall: a hazy height with straight ledges and deep slots, behind on the
// left, that goes out of sight at both ends.
function buildCityWall(town) {
  const { yard } = town;
  yard.within("wall");
  const face = look(paint.FLATS, "#c8cfdf", 1);
  const plain = look(paint.CONCRETE, "#d4d9e6", 60);
  const places = [];
  for (let step = 0; step <= 12; step += 1) {
    const angle = Math.PI * (0.52 + (step / 12) * 0.62);
    places.push([Math.cos(angle) * 960 - 30, Math.sin(angle) * 960]);
  }
  for (let index = 0; index < places.length - 1; index += 1) {
    const from = places[index];
    const to = places[index + 1];
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const rows = [[0, 120, 0], [120, 210, 14], [210, 292 + 14 * Math.sin(index * 2.2), 32]];
    for (const [low, high, back] of rows) {
      const share = back / 960;
      const [first, second] = [from, to].map((spot) => { return [spot[0] * (1 + share), spot[1] * (1 + share)]; });
      yard.picture([[first[0], low, first[1]], [second[0], low, second[1]], [second[0], high, second[1]], [first[0], high, first[1]]], face, [0, low / 300, long / 300, high / 300]);
      yard.bar([first[0], high, first[1]], [second[0], high, second[1]], 34, 9, plain, 2);
    }
    // Great ribs, and slots between them.
    for (const share of [0.12, 0.5, 0.82]) {
      const spot = [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share];
      yard.bar([spot[0], 0, spot[1]], [spot[0] * 1.02, 300, spot[1] * 1.02], 14, 20, plain, 3);
    }
  }
  yard.within(null);
}

// The airship that hangs over the canal: a long hull, a deck below it, fins.
function buildAirship(town) {
  const { yard } = town;
  const hull = look(paint.METAL, "#b9a8a8", 5);
  yard.within("far0");
  const at = [226, 156, -86];
  const way = [0.32, 0, 0.95];
  const path = [];
  const radii = [];
  for (let step = 0; step <= 9; step += 1) {
    const share = step / 9;
    path.push([at[0] + way[0] * (share - 0.5) * 38, at[1] + Math.sin(share * 3) * 0.8, at[2] + way[2] * (share - 0.5) * 38]);
    radii.push(0.3 + 4.2 * Math.pow(Math.sin(Math.PI * Math.min(0.97, 0.08 + share * 0.86)), 0.6));
  }
  yard.pipe(path, radii, 9, hull, true);
  yard.bar([path[2][0], at[1] - 4.6, path[2][2]], [path[7][0], at[1] - 4.6, path[7][2]], 3.4, 2.4, LOOKS.darkMetal, 0.6);
  for (const [up, side] of [[5, 0], [-4, 0], [0, 5], [0, -5]]) {
    yard.bar([path[8][0], path[8][1], path[8][2]], [path[9][0] + side * way[2], at[1] + up, path[9][2] - side * way[0]], 3, 0.5, hull);
  }
  yard.within(null);
}

// Builds the city.
export async function buildCity(town, breathe) {
  for (const build of [buildGreatTower, buildRoundTower, buildAcross, buildBehind, buildQuarter, buildRings, buildCityWall, buildAirship]) {
    build(town);
    await breathe();
  }
}

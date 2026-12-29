// Explore: the barn at the Farm: a high hall clad in a patchwork of rusty sheet
// iron, half open in front, with the great blue banner and its white badge beside
// the gateway; a lower lean-to on the field side whose front corner is an open deck
// of two floors over a workshop; the rack of missiles, white steel posts, the rusty
// tanks behind it, and the mint green awning on the side of the lake. What is
// inside is in the-farm-around-hangar.js.
//
// Its ridge runs along x; the open gable looks at the farmhouse (+x) and the
// lake is on the low side of z. Heights are above the ground in it.

import { countFor } from "../../fishing/scene-parts.js";
import { fractalNoise } from "../../fishing/scene-terrain.js";
import { addDish } from "./the-farm-around-house.js";
import { addHangar } from "./the-farm-around-hangar.js";
import { BARN, BRICK, CELL, CLOTH, DECK, HALL, PLANK, RUST, SHEET, STEEL, lookOf } from "./the-farm-around-look.js";
import { BLACK, DARK_IRON, GREY, IRON, RED_STEEL, WHITE, addCrate, addDrum, addSheet, addTurned, glowOf } from "./the-farm-around-parts.js";

const LEAN_HIGH = 8.7;
const LEAN_LOW = 6.4;
const TIMBER = lookOf(PLANK, 2.4, [0.62, 0.46, 0.35], 0.15);

// A sheet's colour: most of them orange brown, some grey, some nearly black.
function sheetLook(random, moss) {
  const kind = random();
  const light = 0.62 + random() * 0.6;
  if (kind < 0.08) {
    return lookOf(SHEET, 2.6, [0.72 * light, 0.84 * light, 0.9 * light], moss);
  }
  if (kind < 0.24) {
    return lookOf(SHEET, 2.6, [0.62 * light, 0.46 * light, 0.42 * light], moss);
  }
  return lookOf(SHEET, 2.6, [1.12 * light, 0.86 * light, 0.72 * light], moss);
}

// Clads a wall from [x, z] to [x, z] between two heights with overlapping
// sheets of unequal width. `isOpenAt(along, height)` leaves holes, and
// `topAt(along)` may cut the wall off under a sloping roof.
function addCladding(farm, random, { from, to, bottom, top, isOpenAt, topAt, wide }) {
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const wayX = (to[0] - from[0]) / long;
  const wayZ = (to[1] - from[1]) / long;
  const turn = -Math.atan2(wayZ, wayX);
  let along = 0;
  let column = 0;
  while (along < long - 0.1) {
    const width = Math.min(long - along, wide * (0.65 + random() * 0.7));
    const middle = along + width / 2;
    let height = bottom;
    let tier = 0;
    while (height < top - 0.2) {
      const tall = Math.min(top - height, 1.9 + random() * 1.1);
      let highest = height + tall;
      if (topAt !== undefined) {
        highest = Math.min(highest, topAt(middle));
      }
      if (highest - height > 0.3 && !isOpenAt(middle, height + (highest - height) / 2)) {
        // Neighbours lie at different depths, so that no two faces fall together.
        const out = 0.03 + (column % 2) * 0.03 + (tier % 2) * 0.06;
        farm.box(width + 0.1, highest - height + 0.14, 0.05, from[0] + wayX * middle - wayZ * out, height - 0.04, from[1] + wayZ * middle + wayX * out, sheetLook(random, 0.3), turn, (random() - 0.5) * 0.035);
      }
      tier += 1;
      height += tall;
    }
    column += 1;
    along += width;
  }
}

// One side of a roof in rows of sheets, some lifted, some missing.
function addRoofSide(farm, random, { alongFrom, alongTo, eaveY, eaveZ, ridgeY, ridgeZ, wide, holes }) {
  const rows = 3;
  let along = alongFrom;
  while (along < alongTo - 0.1) {
    const width = Math.min(alongTo - along, wide * (0.7 + random() * 0.6));
    for (let row = 0; row < rows; row += 1) {
      const isGone = random() < holes;
      if (!isGone) {
        const low = row / rows - 0.03;
        const high = (row + 1) / rows;
        const lift = 0.03 + random() * 0.1;
        const corners = [
          [along - 0.05, eaveY + (ridgeY - eaveY) * low + lift, eaveZ + (ridgeZ - eaveZ) * low], [along + width + 0.05, eaveY + (ridgeY - eaveY) * low + lift * random(), eaveZ + (ridgeZ - eaveZ) * low],
          [along + width + 0.05, eaveY + (ridgeY - eaveY) * high + lift, eaveZ + (ridgeZ - eaveZ) * high], [along - 0.05, eaveY + (ridgeY - eaveY) * high + lift, eaveZ + (ridgeZ - eaveZ) * high],
        ];
        if (eaveZ < ridgeZ) {
          corners.reverse();
        }
        const green = fractalNoise(along * 0.16 + 4, row * 0.7 + eaveZ, 88, 2);
        let moss = 0.4;
        if (green > 0.5) {
          moss = 1;
        }
        farm.slab(corners, 0.05, sheetLook(random, moss));
      }
    }
    along += width;
  }
}

// The frame of the hall: rust brown posts, ties and rafters, rails behind the
// sheets, and the braces.
function addFrame(farm, made, random, level) {
  const { halfLong, halfWide, eave, ridge } = HALL;
  const bays = 5;
  for (let bay = 0; bay <= bays; bay += 1) {
    const x = -halfLong + (bay / bays) * halfLong * 2;
    for (const z of [-halfWide, halfWide]) {
      made.box(0.34, eave + 0.8, 0.34, x, -0.8, z * 0.985, RED_STEEL);
      made.box(0.7, 0.36, 0.7, x, -0.2, z * 0.985, lookOf(STEEL, 2, [0.7, 0.7, 0.66]));
    }
    made.beam([x, eave, -halfWide], [x, eave, halfWide], 0.26, RED_STEEL);
    farm.beam([x, eave, -halfWide - 0.4], [x, ridge - 0.16, 0], 0.22, TIMBER);
    farm.beam([x, eave, halfWide + 0.4], [x, ridge - 0.16, 0], 0.22, TIMBER);
    for (const side of [-1, 1]) {
      made.beam([x, eave - 1.8, side * halfWide], [x, eave, side * (halfWide - 1.8)], 0.15, RED_STEEL);
      made.beam([x, eave, side * 4], [x, ridge - 2.5, side * 4], 0.14, RED_STEEL);
      made.beam([x, eave, side * 4], [x, ridge - 0.3, 0], 0.13, RED_STEEL);
    }
  }
  for (const [y, z] of [[eave, -halfWide], [eave, halfWide], [ridge - 0.18, 0], [eave + 2.4, -4.25], [eave + 2.4, 4.25]]) {
    farm.beam([-halfLong, y, z], [halfLong, y, z], 0.24, TIMBER);
  }
  for (const height of [1.6, 3.4, 5.4, 7.3]) {
    farm.beam([-halfLong, height, -halfWide + 0.16], [halfLong, height, -halfWide + 0.16], 0.13, TIMBER);
    farm.beam([-halfLong, height, halfWide - 0.16], [-1, height, halfWide - 0.16], 0.13, TIMBER);
  }
  const studs = 7 + level * 5;
  for (let stud = 0; stud <= studs; stud += 1) {
    farm.box(0.12, eave, 0.12, -halfLong + (stud / studs) * halfLong * 2, 0, -halfWide + 0.06, TIMBER, 0, (random() - 0.5) * 0.02);
  }
}

// The front of the hall: the sheet panel, the gateway, the wall over it with its
// hole, and the frame of posts that the banner hangs from.
function addFront(farm, made, random, level, wide) {
  const { halfLong, halfWide, eave, ridge } = HALL;
  const face = halfLong;
  // A gable's sheets end under the roof.
  function gableTop(along) {
    return ridge - (Math.abs(along - halfWide) / halfWide) * (ridge - eave) - 0.1;
  }
  // Along runs from the field side (0) to the lake side (17).
  addCladding(farm, random, { from: [face, halfWide], to: [face, -halfWide], bottom: 0, top: ridge, wide, topAt: gableTop, isOpenAt(along, height) {
    if (along < 2.7) {
      return height > 6.6 && height < 8.2;
    }
    if (along < 9.2) {
      return height < 7 || (along > 3.4 && along < 7.8 && height > 7.7 && height < 10.2);
    }
    return height < 9.6 || random() < 0.12;
  } });
  // Posts and beams of the gateway.
  for (const z of [6, -0.4]) {
    farm.box(0.34, eave + 1.6, 0.34, face - 0.32, -0.6, z, TIMBER);
  }
  farm.beam([face - 0.32, 6.85, halfWide], [face - 0.32, 6.85, -0.6], 0.36, TIMBER);
  farm.beam([face - 0.32, 7.55, 8.2], [face - 0.32, 7.5, -0.8], 0.26, TIMBER);
  for (const [fromZ, toZ, height] of [[6, 4.4, 5.2], [-0.4, 1.2, 5.3]]) {
    farm.beam([face - 0.32, height, fromZ], [face - 0.32, 6.8, toZ], 0.2, TIMBER);
  }
  // The gangway before the opening in the gable, with its rail.
  farm.box(1.3, 0.12, 9.4, face + 0.72, 7.24, 3.9, lookOf(PLANK, 2.4, [0.66, 0.5, 0.38], 0.5));
  for (let post = 0; post <= 6; post += 1) {
    made.beam([face + 1.3, 7.3, -0.7 + post * 1.55], [face + 1.3, 8.35, -0.7 + post * 1.55], 0.085, IRON);
    if (post < 6) {
      made.beam([face + 1.3, 8.32, -0.7 + post * 1.55], [face + 1.3, 8.32, 0.85 + post * 1.55], 0.085, IRON);
      made.beam([face + 1.3, 7.85, -0.7 + post * 1.55], [face + 1.3, 7.85, 0.85 + post * 1.55], 0.082, IRON, 0.05);
      farm.beam([face - 0.2, 6.5, 0.1 + post * 1.55], [face + 1.25, 7.2, 0.1 + post * 1.55], 0.12, TIMBER);
    }
  }
  // Window frames behind the banner, as one sees them from inside.
  for (let post = 0; post < 5; post += 1) {
    made.box(0.14, 9.4, 0.14, face - 0.34, 0.1, -8.1 + post * 1.86, DARK_IRON);
  }
  for (const height of [2.4, 4.8, 7.2, 9.5]) {
    made.beam([face - 0.36, height, -8.4], [face - 0.36, height, -0.5], 0.13, DARK_IRON);
  }
}

// The banner in its folds, pulled aside at the gateway, and the badge on it.
function addBanner(THREE, made, cards, random, level) {
  const face = HALL.halfLong + 0.42;
  const cloth = lookOf(CLOTH, 3.4, [0.29, 0.4, 0.82]);
  // Where a place of the cloth hangs: across from the lake's side to the gateway.
  function hang(across, down) {
    const pull = Math.max(0, across - 0.68) / 0.32;
    const wave = 0.13 * Math.sin(across * 19 + down * 2.2) * down * (0.25 + pull) + 0.36 * pull * down * (0.4 + 0.6 * Math.sin(across * 46));
    const foot = 1.5 + 0.5 * across;
    const top = 9.35 - 0.5 * Math.sin(across * Math.PI) * 0.4;
    let z = -8.2 + across * 7.8 + 0.4 * pull * Math.sin(down * 3);
    z += 0.5 * down * across * (1 - across);
    return [face + 0.18 + wave + 0.3 * down * (1 - down), top - down * (top - foot), z];
  }
  addSheet(THREE, made, 10 + level * 12, 6 + level * 3, 7.8, 7.8, cloth, function placeAt(across, down) {
    return hang(1 - across, down);
  });
  // The badge follows the cloth a hand's breadth before it.
  const parts = 6;
  const wide = 0.66;
  for (let row = 0; row < parts; row += 1) {
    for (let column = 0; column < parts; column += 1) {
      const corners = [[column, row + 1], [column + 1, row + 1], [column + 1, row], [column, row]].map(function place([over, below]) {
        const spot = hang(0.81 - (over / parts) * wide, 0.1 + (below / parts) * wide);
        return [BARN.x + spot[0] + 0.045, made.standing + spot[1], BARN.z + spot[2]];
      });
      const cut = CELL.emblem;
      const stepX = (cut[2] - cut[0]) / parts;
      const stepY = (cut[3] - cut[1]) / parts;
      cards.addCard(corners, [cut[0] + column * stepX, cut[3] - (row + 1) * stepY, cut[0] + (column + 1) * stepX, cut[3] - row * stepY], [1.05, 1.05, 1.05], [1, 0.25, 0]);
    }
  }
  // The rope it hangs by, with its eyes.
  made.beam([face + 0.1, 9.42, -8.6], [face + 0.1, 9.42, 0.2], 0.13, WHITE);
  for (let eye = 0; eye < 5 + level * 3; eye += 1) {
    made.box(0.09, 0.26, 0.09, face + 0.12, 9.22, -8 + (eye / (4 + level * 3)) * 7.5, WHITE);
  }
}

// One missile lying along z: body with bands, a pointed nose and four fins.
function addMissile(THREE, made, level, x, y, z, radius, long, look) {
  const sides = 7 + level * 3;
  const line = [[radius * 0.62, 0], [radius * 0.7, 0.34], [radius, 0.5], [radius, long - 0.9], [radius * 0.78, long - 0.42], [radius * 0.36, long - 0.1], [0.02, long]];
  made.moveTo(BARN.x + x, made.standing + y, BARN.z + z, 0, Math.PI / 2);
  addTurned(THREE, made, line, sides, 0, 0, look);
  made.round(radius * 0.6, radius * 0.6, 0.06, sides, 0, 0.02, 0, BLACK);
  if (level > 0) {
    for (const share of [0.2, 0.55, 0.78]) {
      made.round(radius * 1.05, radius * 1.05, 0.1, sides, 0, long * share, 0, lookOf(STEEL, 1.4, [0.5, 0.48, 0.46]));
    }
    for (const turn of [0.785, 2.356]) {
      made.box(radius * 3.3, 0.5, 0.05, 0, 0.12, 0, lookOf(STEEL, 1.4, [0.8, 0.78, 0.74]), turn);
    }
  }
}

// The rack before the banner: a trailer with three white frames and four shelves,
// red, orange and yellow missiles on them.
function addRack(THREE, made, level) {
  const middleX = HALL.halfLong + 2.5;
  const paints = [lookOf(STEEL, 2.4, [0.95, 0.4, 0.24]), lookOf(STEEL, 2, [0.6, 0.27, 0.21]), lookOf(STEEL, 2, [0.95, 0.72, 0.28]), lookOf(STEEL, 2, [0.62, 0.64, 0.64])];
  const steel = lookOf(STEEL, 2, [0.98, 0.98, 0.94]);
  made.box(1.7, 0.2, 7, middleX, 0.62, -3.6, DARK_IRON);
  for (const z of [-6, -1.4]) {
    for (const side of [-0.95, 0.95]) {
      const wheel = made.makeRound(0.42, 0.42, 0.26, 10 + level * 4);
      wheel.rotateZ(Math.PI / 2);
      wheel.translate(middleX + side, 0.42, z);
      made.add(wheel, BLACK);
    }
  }
  made.beam([middleX, 0.7, -0.1], [middleX, 0.4, 1.7], 0.16, DARK_IRON);
  for (const z of [-6.2, -3.6, -1]) {
    for (const side of [-0.78, 0.78]) {
      made.box(0.13, 3.5, 0.13, middleX + side, 0.8, z, steel);
    }
    for (let shelf = 0; shelf < 4; shelf += 1) {
      made.beam([middleX - 0.95, 1.02 + shelf * 0.86, z], [middleX + 0.95, 1.02 + shelf * 0.86, z], 0.13, steel, 0.1);
    }
  }
  made.beam([middleX + 0.78, 0.9, -6.2], [middleX + 0.78, 4.2, -3.6], 0.09, steel);
  made.beam([middleX + 0.78, 0.9, -1], [middleX + 0.78, 4.2, -3.6], 0.09, steel);
  for (let shelf = 0; shelf < 4; shelf += 1) {
    const radius = 0.21 + shelf * 0.03;
    for (let column = 0; column < 3; column += 1) {
      const look = paints[[3, 2, 1, 0][shelf]];
      addMissile(THREE, made, level, middleX - 0.62 + column * 0.62, 1.1 + shelf * 0.86 + radius, -6.9 + (column % 2) * 0.5 + shelf * 0.12, radius, 5.7 + shelf * 0.35, look);
    }
  }
  made.moveTo(BARN.x, made.standing, BARN.z);
}

// The lean-to: its roof, the closed ivied wall behind, and the open deck of two
// floors at the front with its rails.
function addLeanTo(farm, made, random, level, wide) {
  const { fromX, toX, nearZ, farZ, first, second } = DECK;
  const { halfLong } = HALL;
  addRoofSide(farm, random, { alongFrom: -halfLong - 0.5, alongTo: toX + 0.7, eaveY: LEAN_LOW - 0.1, eaveZ: farZ + 0.8, ridgeY: LEAN_HIGH + 0.1, ridgeZ: nearZ - 0.1, wide, holes: 0.05 });
  addCladding(farm, random, { from: [-halfLong, farZ], to: [fromX, farZ], bottom: 0, top: LEAN_LOW, wide, isOpenAt() {
    return random() < 0.03;
  } });
  addCladding(farm, random, { from: [-halfLong, nearZ], to: [-halfLong, farZ], bottom: 0, top: LEAN_HIGH, wide, topAt(along) {
    return LEAN_HIGH - (along / 7) * (LEAN_HIGH - LEAN_LOW) - 0.1;
  }, isOpenAt() {
    return random() < 0.06;
  } });
  for (const x of [-12.4, -7.2, -1.8, fromX, 8, toX - 0.2]) {
    made.box(0.26, LEAN_LOW + 0.8, 0.26, x, -0.8, farZ - 0.14, RED_STEEL);
    made.box(0.62, 0.34, 0.62, x, -0.14, farZ - 0.14, lookOf(STEEL, 2, [0.72, 0.72, 0.68]));
    farm.beam([x, LEAN_LOW - 0.1, farZ + 0.3], [x, LEAN_HIGH - 0.1, nearZ], 0.2, TIMBER);
  }
  farm.beam([-12.5, LEAN_LOW - 0.12, farZ - 0.14], [toX, LEAN_LOW - 0.12, farZ - 0.14], 0.22, TIMBER);
  // The middle posts under the deck, and its beams.
  for (const x of [fromX, 8, toX - 0.2]) {
    made.box(0.26, second + 0.8, 0.26, x, -0.8, nearZ + 3.4, RED_STEEL);
    for (const height of [first, second]) {
      farm.beam([x, height - 0.24, nearZ], [x, height - 0.24, farZ], 0.22, TIMBER);
    }
  }
  for (const [height, deep, name] of [[first, farZ - nearZ + 1, 0], [second, 3.6, 1]]) {
    const boards = 10 + level * 9;
    const far = nearZ + deep;
    for (let board = 0; board < boards; board += 1) {
      const light = 0.74 + random() * 0.5;
      farm.box((toX - fromX + 0.5) / boards - 0.02, 0.1, deep - random() * 0.35 * (1 - name), fromX + ((board + 0.5) / boards) * (toX - fromX + 0.5), height - 0.1 + random() * 0.014, nearZ + deep / 2 - 0.08, lookOf(PLANK, 2.4, [0.62 * light, 0.52 * light, 0.38 * light], 0.6, true));
    }
    farm.beam([fromX, height - 0.2, far - 0.2], [toX + 0.5, height - 0.2, far - 0.2], 0.24, TIMBER);
    farm.beam([toX + 0.4, height - 0.2, nearZ], [toX + 0.4, height - 0.2, far], 0.24, TIMBER);
    // Rails toward the field and the yard.
    const places = [[fromX, far - 0.16], [fromX + 2.4, far - 0.16], [fromX + 4.8, far - 0.16], [fromX + 7.2, far - 0.16], [toX + 0.36, far - 0.16], [toX + 0.36, (nearZ + far) / 2], [toX + 0.36, nearZ + 0.1]];
    places.forEach(function addPost(place, index) {
      made.beam([place[0], height, place[1]], [place[0], height + 1.08, place[1]], 0.09, IRON);
      if (index > 0) {
        const before = places[index - 1];
        made.beam([before[0], height + 1.06, before[1]], [place[0], height + 1.06, place[1]], 0.085, IRON);
        made.beam([before[0], height + 0.56, before[1]], [place[0], height + 0.56, place[1]], 0.082, IRON, 0.05);
      }
    });
  }
  // Brackets under the edge that stands out.
  for (const x of [fromX + 0.4, 8, toX - 0.2]) {
    farm.beam([x, first - 1.3, farZ - 0.1], [x, first - 0.24, farZ + 0.8], 0.16, TIMBER);
  }
  // On the deck: crates, a bench, drums, lamps.
  for (const [x, z, turn, kind] of [[11.4, 14.6, 0, 0], [9.6, 14.9, 0.2, 1], [4.6, 14.6, 0.1, 2], [11.6, 10.2, 1.5, 3]]) {
    addCrate(made, level, BARN.x + x, made.standing + first, BARN.z + z, turn, 1.3, 0.66, 0.74, kind);
  }
  addDrum(made, level, BARN.x + 7.4, made.standing + first, BARN.z + 15.2, 0.3, 0.9, IRON);
  addDrum(made, level, BARN.x + 6.7, made.standing + first, BARN.z + 15.3, 0.3, 0.9, WHITE);
  // The falcon's perch: a T of dark wood on a foot.
  farm.moveTo(BARN.x + 11.8, made.standing + first, BARN.z + 12.6, 0.4);
  farm.box(0.7, 0.08, 0.7, 0, 0, 0, TIMBER);
  farm.box(0.1, 1.5, 0.1, 0, 0.05, 0, TIMBER);
  farm.beam([-0.5, 1.5, 0], [0.5, 1.5, 0], 0.11, TIMBER);
  farm.moveTo(BARN.x, made.standing, BARN.z);
  made.moveTo(BARN.x, made.standing, BARN.z);
}

// Slim white robot bodies without anybody in them, hanging from a rail in the workshop close
// together and turned half aside, one apart and then a row: a small head, two chest plates
// with a red mark, a thin dark waist, hips, and arms and legs down to the feet.
function addRobotBodies(made, level, first) {
  const { x: barnX, z: barnZ } = BARN;
  const white = lookOf(STEEL, 1.2, [1.02, 1.03, 1.02]);
  const red = lookOf(STEEL, 1, [0.66, 0.13, 0.12]);
  const railZ = 12.2;
  made.beam([4.4, first - 0.42, railZ], [12, first - 0.42, railZ], 0.09, GREY);
  const spots = [6.3];
  for (let body = 0; body < 5 + level; body += 1) {
    spots.push(7.5 + body * 0.5);
  }
  const top = first - 0.62;
  spots.forEach(function hang(x, index) {
    made.moveTo(barnX + x, made.standing + top, barnZ + railZ, -0.75 + (index % 3) * 0.1);
    made.beam([0, 0.2, 0], [0, -0.1, 0], 0.082, BLACK);
    // Neck and head, bowed a little.
    made.round(0.045, 0.085, 0.1, 6 + level * 2, 0, -0.03, 0.04, white);
    made.round(0.085, 0.06, 0.13, 6 + level * 2, 0, -0.16, 0.04, white);
    made.box(0.11, 0.05, 0.06, 0, -0.085, 0.1, BLACK);
    made.beam([0, -0.14, 0], [0, -0.3, 0], 0.085, BLACK);
    // The chest: a plate on each side of a dark gap, narrower at the waist.
    for (const side of [-1, 1]) {
      const plate = [[side * 0.02, -0.24, 0.12], [side * 0.2, -0.25, 0.09], [side * 0.18, -0.46, 0.1], [side * 0.05, -0.56, 0.11]];
      if (side > 0) {
        plate.reverse();
      }
      made.slab(plate, 0.2, white);
      made.box(0.09, 0.12, 0.03, side * 0.11, -0.43, 0.105, red);
      // Shoulder, upper arm, forearm and hand.
      made.box(0.13, 0.14, 0.16, side * 0.26, -0.37, 0, white);
      made.beam([side * 0.27, -0.36, 0], [side * 0.29, -0.62, 0.01], 0.081, GREY, 0.07);
      made.beam([side * 0.29, -0.62, 0.01], [side * 0.27, -0.88, 0.07], 0.09, white, 0.1);
      made.box(0.06, 0.13, 0.09, side * 0.27, -1.01, 0.08, BLACK);
      // Hip, thigh, knee, shin and foot.
      made.beam([side * 0.09, -0.78, 0], [side * 0.12, -1.12, 0.03], 0.085, white, 0.12);
      made.box(0.09, 0.09, 0.11, side * 0.11, -1.19, 0.03, BLACK);
      made.beam([side * 0.11, -1.18, 0.03], [side * 0.1, -1.53, -0.03], 0.09, white, 0.11);
      made.beam([side * 0.1, -1.5, -0.03], [side * 0.1, -1.62, -0.01], 0.082, GREY, 0.06);
      made.box(0.09, 0.06, 0.2, side * 0.1, -1.68, 0.03, white);
    }
    made.box(0.16, 0.22, 0.12, 0, -0.52, -0.02, GREY);
    made.box(0.09, 0.2, 0.09, 0, -0.7, 0, BLACK);
    made.box(0.2, 0.1, 0.15, 0, -0.81, 0, white);
  });
  made.moveTo(barnX, made.standing, barnZ);
}

// The open workshop under the deck: a long bench, a rail with white robot bodies
// hanging from it, tube lamps, shelves on the wall behind.
function addWorkshop(farm, made, random, level) {
  const { fromX, toX, nearZ, first } = DECK;
  farm.box(7, 0.1, 1, 8, 0.86, 13.6, lookOf(PLANK, 2.2, [0.8, 0.62, 0.45], 0.1));
  for (const x of [4.8, 8, 11.2]) {
    farm.box(0.12, 0.86, 0.9, x, 0, 13.6, TIMBER);
  }
  farm.box(6.6, 0.06, 0.8, 8, 0.3, 13.6, TIMBER);
  for (let thing = 0; thing < 7 + level * 8; thing += 1) {
    const light = 0.5 + random() * 0.8;
    made.box(0.16 + random() * 0.4, 0.1 + random() * 0.24, 0.16 + random() * 0.3, 4.8 + random() * 6.4, 0.965, 13.35 + random() * 0.5, lookOf(STEEL, 1, [[0.62, 0.3, 0.18][thing % 3] * light + 0.1, 0.4 * light, 0.42 * light]), random());
  }
  // The back wall of the workshop, with shelves.
  farm.box(toX - fromX - 0.6, first - 0.4, 0.1, (fromX + toX) / 2 - 0.1, 0, nearZ + 0.35, lookOf(SHEET, 2.4, [0.5, 0.42, 0.38]));
  for (const height of [0.9, 1.7, 2.5]) {
    farm.box(4.4, 0.06, 0.5, 6.4, height, nearZ + 0.68, TIMBER);
    for (let thing = 0; thing < 3 + level * 3; thing += 1) {
      made.box(0.3 + random() * 0.3, 0.2 + random() * 0.3, 0.3, 4.6 + random() * 3.6, height + 0.065, nearZ + 0.68, lookOf(STEEL, 1, [0.3 + random() * 0.4, 0.3 + random() * 0.2, 0.3]), 0);
    }
  }
  addRobotBodies(made, level, first);
  for (const [x, z] of [[6.4, 13], [10, 13], [8.2, 10.4]]) {
    made.box(1.4, 0.07, 0.09, x, first - 0.46, z, glowOf([1.5, 1.7, 1.75]));
    made.box(1.5, 0.05, 0.16, x, first - 0.385, z, GREY);
  }
}

// The tanks in their frames behind the long wall, one alone and then a pair.
function addTanks(THREE, made, level, heightAt) {
  for (const x of [-83, -77, -74.5]) {
    const z = 54;
    made.moveTo(x, heightAt(x, z), z);
    made.setFootShade(0.2);
    const skin = lookOf(RUST, 3, [1.5, 1.02, 0.74], 0.15);
    addTurned(THREE, made, [[0.3, 0.8], [0.98, 1.2], [1, 1.3], [1, 6.2], [0.94, 6.5], [0.5, 6.8], [0.02, 6.86]], 12 + level * 7, 0, 0, skin);
    for (const height of [1.5, 3.1, 4.7, 6.1]) {
      made.round(1.06, 1.06, 0.1, 12 + level * 7, 0, height, 0, IRON);
    }
    for (const sideX of [-1, 1]) {
      for (const sideZ of [-1, 1]) {
        made.box(0.17, 5, 0.17, sideX * 1.02, -0.5, sideZ * 1.02, RED_STEEL);
      }
      made.beam([sideX * 1.02, 0.2, -1.02], [sideX * 1.02, 3.9, 1.02], 0.1, RED_STEEL);
      made.beam([-1.02, 3.95, sideX * 1.02], [1.02, 3.95, sideX * 1.02], 0.15, RED_STEEL);
      made.beam([-1.02, 0.9, sideX * 1.02], [1.02, 0.9, sideX * 1.02], 0.15, RED_STEEL);
      made.beam([sideX * 1.02, 0.9, -1.02], [sideX * 1.02, 0.9, 1.02], 0.13, RED_STEEL);
    }
    made.beam([0.5, 0.9, 0], [0.5, 0, 0.9], 0.13, GREY);
  }
  made.moveTo(BARN.x, made.standing, BARN.z);
  made.setFootShade(0.25);
}

// Ivy over the long wall, the deck's roof edge, posts and the front corner.
function addBarnIvy(cards, random, level, ground) {
  const outZ = BARN.z + DECK.farZ + 0.1;
  let size = 1.4;
  if (level === 0) {
    size = 2.2;
  }
  const tone = [1, 1.06, 0.86];
  cards.addIvy(random, { from: [BARN.x - HALL.halfLong, outZ], to: [BARN.x + DECK.fromX, outZ], bottom: ground, top: ground + LEAN_LOW + 0.3, size, tone, isLeafy(along, height) {
    const cover = fractalNoise(along * 0.24 + 3, height * 0.2 + 7, 51, 2);
    return cover + 0.22 * ((height - ground) / LEAN_LOW - 0.5) > 0.42;
  } });
  // Vines that hang from the roof's edges over the deck and from the gable's edge.
  const step = 0.42 + (size - 1.4) * 0.5;
  const frontX = BARN.x + DECK.toX + 0.72;
  const lowZ = BARN.z + DECK.farZ + 0.8;
  cards.addFringe(random, { from: [BARN.x + DECK.fromX, ground + LEAN_LOW, lowZ], to: [frontX, ground + LEAN_LOW, lowZ], out: [0, 1], step, long: 1.9, tone });
  cards.addFringe(random, { from: [frontX, ground + LEAN_LOW, lowZ], to: [frontX, ground + LEAN_HIGH, BARN.z + DECK.nearZ], out: [1, 0], step, long: 2.8, tone });
  cards.addFringe(random, { from: [BARN.x + HALL.halfLong + 0.75, ground + HALL.eave + 0.1, BARN.z + HALL.halfWide + 0.4], to: [BARN.x + HALL.halfLong + 0.75, ground + HALL.ridge - 1.8, BARN.z + 2.6], out: [1, 0], step, long: 2.2, tone });
  cards.addFringe(random, { from: [BARN.x + HALL.halfLong + 1.45, ground + 7, BARN.z + 9], to: [BARN.x + HALL.halfLong + 1.45, ground + 7, BARN.z + 3], out: [1, 0], step: step * 1.6, long: 1.8, tone });
  cards.addIvy(random, { from: [frontX - 0.5, BARN.z + 8.8], to: [frontX - 0.5, BARN.z + 6], bottom: ground + 3, top: ground + 9, size: size * 0.6, tone, isLeafy(along, height) {
    return fractalNoise(along * 0.9 + 5, height * 0.25, 12, 2) > 0.58;
  } });
  // On the deck's railing.
  cards.addIvy(random, { from: [BARN.x + DECK.fromX, outZ + 1], to: [BARN.x + DECK.toX + 0.6, outZ + 1], bottom: ground + 2.9, top: ground + 4.6, size: size * 0.7, tone, isLeafy(along) {
    return fractalNoise(along * 0.5, 8, 19, 2) > 0.54;
  } });
}

// White steel at the corner toward the lake: the tall post, its braces, pipes, the
// camouflage net that runs out to the pines, and the mast with a dish.
function addWhiteSteel(made, cards, level) {
  const { halfLong, halfWide, ridge } = HALL;
  const steel = lookOf(STEEL, 3.6, [1.36, 1.34, 1.28]);
  made.box(0.62, 11.4, 0.62, halfLong + 0.7, -0.6, -halfWide - 0.2, steel);
  made.box(1, 0.4, 1, halfLong + 0.7, -0.2, -halfWide - 0.2, steel);
  if (level > 0) {
    for (let bolt = 0; bolt < 9; bolt += 1) {
      made.box(0.09, 0.09, 0.66, halfLong + 0.56 + (bolt % 2) * 0.28, 0.8 + bolt * 1.15, -halfWide - 0.2, GREY);
    }
  }
  made.box(0.42, 11.6, 0.42, halfLong - 4.6, -0.6, -halfWide - 1.3, steel);
  made.beam([halfLong + 0.7, 10.4, -halfWide - 0.2], [halfLong + 0.6, 10.7, 1.4], 0.26, steel);
  made.beam([halfLong + 0.75, 7.4, -halfWide], [halfLong + 0.7, 10.5, -halfWide + 5.4], 0.2, steel);
  made.beam([halfLong + 0.7, 10.5, -halfWide - 0.2], [halfLong - 4.6, 10.6, -halfWide - 1.3], 0.26, steel);
  made.beam([halfLong + 0.7, 7, -halfWide - 0.3], [halfLong - 4.6, 10.4, -halfWide - 1.3], 0.16, steel);
  // Fat pipes that bend over the gateway's top corner.
  for (const aside of [0, 0.5, 1]) {
    made.beam([halfLong + 0.62, 7.4, 0.1 + aside], [halfLong + 0.62, 10, 0.1 + aside], 0.34, GREY);
    made.beam([halfLong + 0.62, 9.9, 0.1 + aside], [halfLong - 1.6, 11.2, 0.1 + aside], 0.34, GREY);
  }
  made.beam([-halfLong + 2, 7.9, -halfWide - 0.7], [halfLong - 0.6, 8, -halfWide - 0.7], 0.3, lookOf(STEEL, 2, [0.92, 0.92, 0.9]));
  // The little tower with the dish on the ridge, and the aerial mast.
  for (const [x, z] of [[-0.8, -1], [0.8, -1], [-0.8, 0.8], [0.8, 0.8]]) {
    made.beam([x + 1, ridge - 0.7, z], [x * 0.6 + 1, ridge + 2.6, z * 0.6], 0.12, steel);
  }
  made.box(1.9, 0.12, 1.9, 1, ridge + 2.5, 0, steel);
  addDish(made, 1, ridge + 4, 0, 1.7, 1.1);
  made.beam([halfLong - 4.6, 11, -halfWide - 1.3], [halfLong - 4.6, 17.4, -halfWide - 1.3], 0.18, steel);
  for (let arm = 0; arm < 4; arm += 1) {
    made.beam([halfLong - 5.3 + arm * 0.12, 14 + arm * 0.9, -halfWide - 1.3], [halfLong - 3.9 - arm * 0.12, 14 + arm * 0.9, -halfWide - 1.3], 0.085, steel);
  }
  // The net: from the corner out to the pines by the headland.
  const base = made.standing;
  const from = [[BARN.x + halfLong + 0.6, base + 8.6, BARN.z - halfWide - 0.6], [BARN.x + halfLong - 4.8, base + 7.6, BARN.z - halfWide - 1.6]];
  const to = [[-55.4, base + 7.4, 15.4], [-61.6, base + 6.2, 14.4]];
  let columns = 7;
  if (level === 0) {
    columns = 4;
  }
  cards.addNet(2, columns, CELL.camouflage, [0.9, 1, 0.9], function placeAt(across, down) {
    const start = from[0].map(function mix(value, axis) {
      return value + (from[1][axis] - value) * across;
    });
    const end = to[0].map(function mix(value, axis) {
      return value + (to[1][axis] - value) * across;
    });
    const sag = 2.4 * 4 * down * (1 - down) * 0.6 + 0.5 * Math.sin(across * Math.PI);
    return [start[0] + (end[0] - start[0]) * down, start[1] + (end[1] - start[1]) * down - sag, start[2] + (end[2] - start[2]) * down];
  });
  made.moveTo(0, 0, 0);
  for (const [x, z, top] of [[-55.4, 15.4, 7.5], [-61.6, 14.4, 6.3]]) {
    made.beam([x, base - 0.6, z], [x, base + top, z], 0.2, lookOf(STEEL, 2, [0.72, 0.7, 0.66]));
  }
  made.moveTo(BARN.x, base, BARN.z);
}

// The mint green cloth: it hangs from the long wall to two poles on the lake side
// and sags between them.
function addAwning(THREE, made, quality) {
  const back = -HALL.halfWide;
  addSheet(THREE, made, countFor(quality, 12, 8, 4), countFor(quality, 8, 5, 3), 15, 7.4, lookOf(CLOTH, 5, [0.34, 0.74, 0.55]), function placeAt(across, down) {
    const pinched = 1 - 0.16 * Math.sin(across * Math.PI) * Math.sin(down * Math.PI);
    const sag = 1.5 * Math.sin(across * Math.PI) + 0.7 * Math.sin(down * Math.PI);
    return [5 - across * 15, 7.4 - 0.9 * across - 0.9 * down - sag + 0.16 * Math.sin(across * 16 + down * 5), back - 0.35 - down * 7.2 * pinched];
  });
  for (const [x, top] of [[-10, 5.8], [-2.5, 5.2], [5, 6.6]]) {
    made.beam([x, -0.8, back - 7.5], [x, top, back - 7.5], 0.15, WHITE);
  }
}

// Builds the barn. `heightAt(x, z)` is the ground.
export function addBarn(THREE, { farm, made, cards, random, quality, heightAt }) {
  const level = countFor(quality, 2, 1, 0);
  const wide = countFor(quality, 1.25, 1.7, 3);
  const { halfLong, halfWide, eave, ridge } = HALL;
  const ground = heightAt(BARN.x, BARN.z);
  made.standing = ground;
  farm.moveTo(BARN.x, ground, BARN.z);
  made.moveTo(BARN.x, ground, BARN.z);
  farm.setFootShade(0.4);
  made.setFootShade(0.25);
  addFrame(farm, made, random, level);
  addFront(farm, made, random, level, wide);
  addBanner(THREE, made, cards, random, level);
  addRack(THREE, made, level);
  // The two long walls: whole on the field side, with gaps toward the lake.
  addCladding(farm, random, { from: [-halfLong, halfWide], to: [halfLong, halfWide], bottom: LEAN_HIGH - 0.4, top: eave, wide, isOpenAt() {
    return false;
  } });
  addCladding(farm, random, { from: [halfLong, -halfWide], to: [-halfLong, -halfWide], bottom: 0, top: eave, wide, isOpenAt(along, height) {
    return (along > 9 && along < 14 && height < 4) || random() < 0.2;
  } });
  // The gable at the back is sheet above and framed panes below (hangar).
  addCladding(farm, random, { from: [-halfLong, -halfWide], to: [-halfLong, halfWide], bottom: 7.6, top: ridge, wide, topAt(along) {
    return ridge - (Math.abs(along - halfWide) / halfWide) * (ridge - eave) - 0.1;
  }, isOpenAt() {
    return random() < 0.1;
  } });
  // The roof, torn along the ridge and in a few places more.
  for (const side of [-1, 1]) {
    addRoofSide(farm, random, { alongFrom: -halfLong - 0.7, alongTo: halfLong + 0.9, eaveY: eave - 0.3, eaveZ: side * (halfWide + 0.8), ridgeY: ridge, ridgeZ: 0, wide: wide * 1.1, holes: 0.13 });
    // The raised roof along the back half of the ridge.
    addCladding(farm, random, { from: [side * -9, side * 2.4], to: [side * 9, side * 2.4], bottom: ridge - 1.5, top: ridge + 0.5, wide, isOpenAt() {
      return random() < 0.12;
    } });
    addRoofSide(farm, random, { alongFrom: -9.6, alongTo: 9.6, eaveY: ridge + 0.35, eaveZ: side * 3.1, ridgeY: ridge + 1.75, ridgeZ: 0, wide: wide * 1.1, holes: 0.04 });
  }
  for (const side of [-1, 1]) {
    addCladding(farm, random, { from: [side * 9, side * 2.4], to: [side * 9, side * -2.4], bottom: ridge - 1.2, top: ridge + 1.6, wide, isOpenAt() {
      return false;
    }, topAt(along) {
      return ridge + 1.65 - Math.abs(along - 2.4) * 0.52;
    } });
  }
  addLeanTo(farm, made, random, level, wide);
  addWorkshop(farm, made, random, level);
  addWhiteSteel(made, cards, level);
  addAwning(THREE, made, quality);
  addTanks(THREE, made, level, heightAt);
  addBarnIvy(cards, random, level, ground);
  // Brick footings that show along the front and the lake side.
  made.box(0.5, 1, 2.6, halfLong + 0.02, -0.4, 7.2, lookOf(BRICK, 2.2, [1, 0.9, 0.86], 0.3));
  made.box(4.2, 1.3, 0.5, 9.2, -0.4, -halfWide - 0.1, lookOf(BRICK, 2.2, [1, 0.9, 0.86], 0.3));
  // Crates in a row before the sheet panel, and red cases.
  [[0.9, 10, 0], [1.1, 8.3, 1], [1, 6.7, 2], [2.4, 8.9, 0], [2.6, 11.2, 3]].forEach(function put([out, z, kind], index) {
    addCrate(made, level, BARN.x + halfLong + 0.8 + out, ground, BARN.z + z, 1.5 + (random() - 0.5) * 0.3, 1.5, 0.7 + (index % 2) * 0.12, 0.85, kind);
  });
  made.moveTo(BARN.x, ground, BARN.z);
  made.box(1, 0.5, 0.6, halfLong + 2, 0.72, 10, lookOf(STEEL, 1.4, [0.72, 0.16, 0.13]), 1.5);
  made.box(1.1, 0.55, 0.7, halfLong + 3.2, 0, 7.2, lookOf(STEEL, 1.4, [0.72, 0.16, 0.13]), 1.3);
  // Sheets that lean on the lake side.
  for (let sheet = 0; sheet < 3 + level * 3; sheet += 1) {
    farm.moveTo(BARN.x + 7 - sheet * 1.7, ground, BARN.z - halfWide - 0.65, (random() - 0.5) * 0.3, 0.24);
    farm.box(1 + random() * 0.6, 2.4 + random() * 1, 0.05, 0, -0.1, 0, sheetLook(random, 0.2));
  }
  farm.moveTo(BARN.x, ground, BARN.z);
  addHangar(THREE, { farm, made, random, level, heightAt, ground });
}

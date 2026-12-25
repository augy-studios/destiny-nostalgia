// Explore: the barn at the Farm: a tall shed clad in a patchwork of rusty sheet
// iron, open in front and along one side, moss on its roof, with the white steel
// gantry, its stairs and dish, and the mint green awning on the side of the lake.
//
// Its ridge runs along x; the open gable looks at the farmhouse (+x) and the
// lake is on the low side of z.

import { countFor } from "../../fishing/scene-parts.js";
import { fractalNoise } from "../../fishing/scene-terrain.js";
import { addDish } from "./the-farm-around-house.js";
import { BRICK, PLANK, SHEET, STEEL, lookOf } from "./the-farm-around-look.js";

export const BARN = { x: -72, z: 38 };

const EAVE = 8.3;
const RIDGE = 12.4;
const HALF_LONG = 11;
const HALF_WIDE = 7.6;
const TIMBER = lookOf(PLANK, 2.4, [0.6, 0.48, 0.38], 0.15);
const DARK = lookOf(PLANK, 2.4, [0.11, 0.09, 0.075]);
const WHITE = lookOf(STEEL, 3.6, [1.3, 1.28, 1.22]);
const BLUE = lookOf(STEEL, 1.4, [0.17, 0.21, 0.29]);

// A sheet's colour: most of them orange brown, some grey, some nearly black.
function sheetLook(random, moss) {
  const kind = random();
  const light = 0.62 + random() * 0.66;
  if (kind < 0.16) {
    return lookOf(SHEET, 2.6, [0.78 * light, 0.92 * light, 1.0 * light], moss);
  }
  if (kind < 0.3) {
    return lookOf(SHEET, 2.6, [0.6 * light, 0.5 * light, 0.46 * light], moss);
  }
  return lookOf(SHEET, 2.6, [1.02 * light, 0.92 * light, 0.8 * light], moss);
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
  while (along < long - 0.1) {
    const width = Math.min(long - along, wide * (0.65 + random() * 0.7));
    const middle = along + width / 2;
    let height = bottom;
    while (height < top - 0.2) {
      const tall = Math.min(top - height, 1.9 + random() * 1.1);
      let highest = height + tall;
      if (topAt !== undefined) {
        highest = Math.min(highest, topAt(middle));
      }
      if (highest - height > 0.3 && !isOpenAt(middle, height + (highest - height) / 2)) {
        const out = 0.02 + random() * 0.09;
        farm.box(width + 0.1, highest - height + 0.14, 0.05, from[0] + wayX * middle - wayZ * out, height - 0.04, from[1] + wayZ * middle + wayX * out, sheetLook(random, 0.35), turn, (random() - 0.5) * 0.035);
      }
      height += tall;
    }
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
      const isGone = random() < holes && row < 2;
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

// The timber frame: posts, plates, rafters and the loft.
function addFrame(farm, random, level) {
  const bays = 4;
  for (let bay = 0; bay <= bays; bay += 1) {
    const x = -HALF_LONG + (bay / bays) * HALF_LONG * 2;
    for (const z of [-HALF_WIDE, -2.6, 2.6, HALF_WIDE]) {
      let top = EAVE;
      if (Math.abs(z) < 3) {
        top = RIDGE - 1.7;
      }
      farm.box(0.32, top + 0.8, 0.32, x, -0.8, z, TIMBER);
    }
    farm.beam([x, EAVE, -HALF_WIDE], [x, EAVE, HALF_WIDE], 0.28, TIMBER);
    farm.beam([x, EAVE, -HALF_WIDE - 0.4], [x, RIDGE - 0.1, 0], 0.22, TIMBER);
    farm.beam([x, EAVE, HALF_WIDE + 0.4], [x, RIDGE - 0.1, 0], 0.22, TIMBER);
    if (level > 0) {
      farm.beam([x, EAVE - 2, -HALF_WIDE], [x, EAVE, -HALF_WIDE + 2], 0.17, TIMBER);
      farm.beam([x, EAVE - 2, HALF_WIDE], [x, EAVE, HALF_WIDE - 2], 0.17, TIMBER);
    }
  }
  for (const [y, z] of [[EAVE, -HALF_WIDE], [EAVE, HALF_WIDE], [RIDGE - 0.12, 0], [4.3, -HALF_WIDE], [4.3, HALF_WIDE], [4.3, -2.6], [4.3, 2.6]]) {
    farm.beam([-HALF_LONG, y, z], [HALF_LONG, y, z], 0.26, TIMBER);
  }
  // Studs and rails behind the sheets, bare where those are gone.
  const studs = 8 + level * 5;
  for (let stud = 0; stud <= studs; stud += 1) {
    const share = stud / studs;
    const light = 0.7 + random() * 0.6;
    const look = lookOf(PLANK, 2.2, [0.62 * light, 0.42 * light, 0.3 * light]);
    farm.box(0.12, EAVE + 0.3, 0.16, -HALF_LONG + share * HALF_LONG * 2, 0, -HALF_WIDE + 0.06, look, 0, (random() - 0.5) * 0.02);
    // None stands in the gateway.
    const aside = -HALF_WIDE + share * HALF_WIDE * 2;
    let foot = 0;
    if (aside > -3.9 && aside < 4.3) {
      foot = 7.5;
    }
    farm.box(0.16, EAVE + (0.5 - Math.abs(share - 0.5)) * 2 * (RIDGE - EAVE) - 0.2 - foot, 0.12, HALF_LONG - 0.08, foot, aside, look);
  }
  for (const height of [1.4, 2.9, 5.8, 7.1]) {
    farm.beam([-HALF_LONG, height, -HALF_WIDE + 0.12], [HALF_LONG, height, -HALF_WIDE + 0.12], 0.12, TIMBER);
    farm.beam([HALF_LONG - 0.14, height, -HALF_WIDE], [HALF_LONG - 0.14, height, -4], 0.12, TIMBER);
    farm.beam([HALF_LONG - 0.14, height, 4.4], [HALF_LONG - 0.14, height, HALF_WIDE], 0.12, TIMBER);
  }
  // Heavy beams of a broken upper floor that stick out over the gateway, and the
  // balcony under them.
  for (const [z, out, height] of [[-3.2, 1.9, 7.5], [-1.4, 2.5, 7.4], [0.6, 1.5, 7.55], [2.4, 2.2, 7.3]]) {
    farm.beam([4, height + 0.1, z], [HALF_LONG + out, height - 0.12, z + (random() - 0.5) * 0.5], 0.36, lookOf(PLANK, 2.2, [0.86, 0.56, 0.38], 1));
  }
  farm.beam([HALF_LONG + 1.4, 7.66, -4], [HALF_LONG + 1.3, 7.6, 3], 0.4, lookOf(PLANK, 2.2, [0.86, 0.56, 0.38], 1));
  farm.box(2.6, 0.14, 7.4, HALF_LONG + 1.1, 4.34, -0.4, lookOf(PLANK, 2.6, [0.86, 0.54, 0.36], 0.6));
  farm.beam([HALF_LONG + 2.3, 4.2, -4], [HALF_LONG + 2.3, 4.2, 3.2], 0.24, TIMBER);
  for (let post = 0; post < 5; post += 1) {
    farm.box(0.1, 1.05, 0.1, HALF_LONG + 2.3, 4.48, -4 + post * 1.8, TIMBER, 0, (random() - 0.5) * 0.1);
  }
  farm.beam([HALF_LONG + 2.3, 5.46, -4], [HALF_LONG + 2.3, 5.36, 3.2], 0.09, TIMBER);
  for (const z of [-3.8, 3]) {
    farm.beam([HALF_LONG, 2.7, z], [HALF_LONG + 2.2, 4.2, z], 0.2, TIMBER);
  }
  // The floor, and the loft with its broken edge.
  farm.box(HALF_LONG * 2, 0.9, HALF_WIDE * 2, 0, -0.82, 0, lookOf(PLANK, 3, [0.46, 0.38, 0.3]));
  for (let board = 0; board < 9 + level * 6; board += 1) {
    const share = board / (9 + level * 6);
    farm.box(15.5 - 3.4 * random() * random(), 0.12, (HALF_WIDE * 2) / (9 + level * 6) + 0.02, -3.2 - random() * 0.6, 4.36, -HALF_WIDE + 0.5 + share * HALF_WIDE * 2, lookOf(PLANK, 2.6, [0.6, 0.5, 0.4]));
  }
  for (let post = 0; post < 6; post += 1) {
    const z = -6 + post * 2.4;
    farm.box(0.1, 1, 0.1, 3.6, 4.46, z, TIMBER);
    if (post > 0) {
      farm.beam([3.6, 5.42, z - 2.4], [3.6, 5.38, z], 0.1, TIMBER);
    }
  }
}

// What is kept in and before the barn: crates, tyres, a workbench, loose sheets.
function addClutter(farm, made, random, level) {
  for (let crate = 0; crate < 6 + level * 9; crate += 1) {
    const size = 0.5 + random() * 0.6;
    made.box(size * 1.6, size, size, -8 + random() * 15, 0.08, -6 + random() * 11.5, BLUE, random() * 3);
  }
  for (let sheet = 0; sheet < 7 + level * 7; sheet += 1) {
    const z = -7 + random() * 14;
    // Leaning against the front.
    if (Math.abs(z) > 2.8) {
      farm.moveTo(BARN.x + HALF_LONG + 0.5 + random() * 0.5, farm.floor, BARN.z + z, Math.PI / 2 + (random() - 0.5) * 0.3, -0.24 - random() * 0.16);
      farm.box(0.9 + random() * 0.8, 2.4 + random() * 1.6, 0.05, 0, -0.1, 0, sheetLook(random, 0.2));
    }
  }
}

// The lean-to on the field side: two open floors with railings, boxed in with
// odd sheets.
function addLeanTo(farm, random, level) {
  const near = HALF_WIDE;
  const far = HALF_WIDE + 4.6;
  for (const x of [-7, -1, 5, 10.4]) {
    farm.box(0.26, 7, 0.26, x, -0.8, far, TIMBER);
    farm.beam([x, 6.2, far], [x, 7.7, near], 0.2, TIMBER);
    farm.beam([x, 3.2, near], [x, 3.2, far], 0.2, TIMBER);
  }
  farm.beam([-7, 3.2, far], [10.4, 3.2, far], 0.2, TIMBER);
  farm.beam([-7, 6.2, far], [10.4, 6.2, far], 0.2, TIMBER);
  farm.box(17.6, 0.12, 4.6, 1.7, 3.3, near + 2.3, lookOf(PLANK, 2.6, [0.62, 0.52, 0.42]));
  addRoofSide(farm, random, { alongFrom: -7.6, alongTo: 11.2, eaveY: 6.1, eaveZ: far + 0.7, ridgeY: 7.9, ridgeZ: near - 0.1, wide: 1.5, holes: 0.12 });
  addCladding(farm, random, { from: [-7, far], to: [10.4, far], bottom: 0, top: 6, wide: 1.3, isOpenAt(along, height) {
    return along > 7.4 || (height > 3.4 && height < 5 && along > 2) || random() < 0.16;
  } });
  if (level > 0) {
    for (let post = 0; post < 8; post += 1) {
      farm.box(0.09, 1, 0.09, 1.4 + post * 1.28, 3.42, far + 0.02, TIMBER);
    }
    farm.beam([1.4, 4.4, far], [10.4, 4.36, far], 0.09, TIMBER);
    farm.beam([1.4, 3.95, far], [10.4, 3.92, far], 0.07, TIMBER);
  }
  // Stairs up to the first floor on the side of the yard.
  for (let tread = 0; tread < 6 + level * 3; tread += 1) {
    const share = tread / (6 + level * 3);
    farm.box(0.34, 0.08, 1.1, 14.2 - share * 3.2, 0.1 + share * 3.2, near + 3.4, TIMBER);
  }
  farm.beam([14.4, 0, near + 2.86], [11, 3.3, near + 2.86], 0.16, TIMBER);
  farm.beam([14.4, 0, near + 3.94], [11, 3.3, near + 3.94], 0.16, TIMBER);
}

// The white gantry at the corner toward the lake: four thick legs, a trussed
// deck with stairs and tanks, the dish on its little tower, the mast.
function addGantry(made, random, level) {
  const left = 2.6;
  const right = 12.6;
  const near = -HALF_WIDE - 0.7;
  const far = -HALF_WIDE - 7;
  const deck = 9.4;
  for (const x of [left, right]) {
    for (const z of [near, far]) {
      made.box(0.46, deck + 1.1, 0.46, x, -0.9, z, WHITE);
      made.box(0.8, 0.3, 0.8, x, -0.3, z, WHITE);
    }
    made.beam([x, 5.4, far], [x, deck - 0.1, near], 0.2, WHITE);
    made.beam([x, deck, far], [x, deck, near], 0.36, WHITE);
    made.beam([x, 6.9, far], [x, 6.9, near], 0.2, WHITE);
  }
  for (const z of [near, far]) {
    made.beam([left, deck, z], [right, deck, z], 0.36, WHITE);
    made.beam([left, deck - 1.5, z], [right, deck - 1.5, z], 0.22, WHITE);
    const braces = 6;
    for (let brace = 0; brace < braces; brace += 1) {
      const from = left + (brace / braces) * (right - left);
      const to = left + ((brace + 1) / braces) * (right - left);
      const isRising = brace % 2 === 0;
      let start = deck - 1.4;
      let end = deck - 0.1;
      if (!isRising) {
        start = deck - 0.1;
        end = deck - 1.4;
      }
      made.beam([from, start, z], [to, end, z], 0.13, WHITE);
    }
    made.beam([right, 5.6, z], [right - 3.4, deck - 1.5, z], 0.18, WHITE);
  }
  // The deck is a grid of slats, so light falls through it.
  const slats = 10 + level * 8;
  for (let slat = 0; slat < slats; slat += 1) {
    made.box(right - left, 0.07, (near - far) / slats * 0.72, (left + right) / 2, deck + 0.16, far + ((slat + 0.5) / slats) * (near - far), lookOf(STEEL, 3, [1.05, 1.05, 1.03]));
  }
  const rail = [[left, far], [left + 3.3, far], [left + 6.6, far], [right, far], [right, (near + far) / 2], [right, near]];
  rail.forEach(function addPost(place, index) {
    made.beam([place[0], deck + 0.2, place[1]], [place[0], deck + 1.25, place[1]], 0.07, WHITE);
    if (index > 0) {
      made.beam([rail[index - 1][0], deck + 1.22, rail[index - 1][1]], [place[0], deck + 1.22, place[1]], 0.06, WHITE);
      made.beam([rail[index - 1][0], deck + 0.74, rail[index - 1][1]], [place[0], deck + 0.74, place[1]], 0.045, WHITE);
    }
  });
  // Stairs from the deck up to the barn's roof.
  for (let tread = 0; tread < 6 + level * 3; tread += 1) {
    const share = tread / (6 + level * 3);
    made.box(1.4, 0.08, 0.36, 5.4, deck + 0.3 + share * 2.3, near - 1.4 + share * 3.4, WHITE);
  }
  for (const side of [4.65, 6.15]) {
    made.beam([side, deck + 0.2, near - 1.6], [side, deck + 2.6, near + 2], 0.14, WHITE);
  }
  for (const [x, z] of [[11.4, near - 1], [10.5, near - 1], [11, near - 1.9]]) {
    made.round(0.4, 0.4, 1.15, 7 + level * 3, x, deck + 0.22, z, lookOf(STEEL, 2, [1, 1, 0.97]));
  }
  // Pipes that hang under the deck.
  made.beam([left, deck - 2, near - 1.6], [right, deck - 2.1, near - 1.6], 0.34, lookOf(STEEL, 2, [0.92, 0.92, 0.9]));
  made.beam([6, deck - 2, near - 1.6], [6, 4.4, near - 1.6], 0.3, lookOf(STEEL, 2, [0.92, 0.92, 0.9]));
  // The little tower with the dish on the ridge, and the mast at the corner.
  for (const [x, z] of [[-0.8, -1], [0.8, -1], [-0.8, 0.8], [0.8, 0.8]]) {
    made.beam([x + 1, RIDGE - 0.9, z], [x * 0.6 + 1, RIDGE + 2.6, z * 0.6], 0.12, WHITE);
  }
  made.box(1.9, 0.12, 1.9, 1, RIDGE + 2.5, 0, WHITE);
  addDish(made, 1, RIDGE + 4, 0, 1.7, 1.1);
  made.beam([right, deck, near], [right, deck + 6.2, near], 0.28, WHITE);
  made.box(0.6, 0.9, 0.5, right, deck + 3, near, lookOf(STEEL, 2, [0.6, 0.6, 0.6]));
  made.beam([right, deck + 6, near], [right, deck + 8.6, near], 0.07, WHITE);
}

// The mint green cloth: it hangs from the gantry to two poles on the lake side
// and sags between them.
function addAwning(THREE, made, quality) {
  const across = countFor(quality, 12, 8, 4);
  const down = countFor(quality, 8, 5, 3);
  const positions = [];
  const uvs = [];
  const indices = [];
  for (let row = 0; row <= down; row += 1) {
    for (let column = 0; column <= across; column += 1) {
      const share = column / across;
      const out = row / down;
      const pinched = 1 - 0.16 * Math.sin(share * Math.PI) * Math.sin(out * Math.PI);
      const x = 6 - share * 15;
      const z = -HALF_WIDE - 0.3 - out * 7.4 * pinched;
      const sag = 1.5 * Math.sin(share * Math.PI) + 0.7 * Math.sin(out * Math.PI);
      positions.push(x, 7.4 - 0.9 * share - 0.9 * out - sag + 0.16 * Math.sin(share * 16 + out * 5), z);
      uvs.push(share * 11, out * 7);
      if (row > 0 && column > 0) {
        const corner = row * (across + 1) + column;
        const above = corner - across - 1;
        indices.push(above - 1, above, corner, above - 1, corner, corner - 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  made.add(geometry, lookOf(STEEL, 9, [0.72, 1.2, 0.92]), true);
  for (const [x, top] of [[-9, 5.8], [-2, 6]]) {
    made.beam([x, -0.8, -HALF_WIDE - 7.5], [x, top, -HALF_WIDE - 7.5], 0.15, WHITE);
  }
}

// Builds the barn on ground of this height.
export function addBarn(THREE, { farm, made, random, quality, ground }) {
  const level = countFor(quality, 2, 1, 0);
  const wide = countFor(quality, 1.15, 1.7, 3.2);
  // Goes back to the barn's own frame.
  function stand() {
    farm.moveTo(BARN.x, ground, BARN.z);
    made.moveTo(BARN.x, ground, BARN.z);
  }
  stand();
  farm.setFootShade(0.4);
  made.setFootShade(0.25);
  addFrame(farm, random, level);
  // A gable's sheets end under the roof.
  function gableTop(along) {
    return RIDGE - (Math.abs(along - HALF_WIDE) / HALF_WIDE) * (RIDGE - EAVE) - 0.1;
  }
  addCladding(farm, random, { from: [HALF_LONG, HALF_WIDE], to: [HALF_LONG, -HALF_WIDE], bottom: 0, top: RIDGE, wide, topAt: gableTop, isOpenAt(along, height) {
    // The wide gateway, the loft's opening above it and a few lost sheets.
    return (along > 3.4 && along < 11.4 && height < 4.4) || (along > 2.6 && along < 10 && height > 4.6 && height < 7.6) || (height < EAVE && random() < 0.36);
  } });
  addCladding(farm, random, { from: [-HALF_LONG, -HALF_WIDE], to: [-HALF_LONG, HALF_WIDE], bottom: 0, top: RIDGE, wide, topAt: gableTop, isOpenAt(along, height) {
    return (along > 5.6 && along < 9 && height < 3.4) || random() < 0.16;
  } });
  addCladding(farm, random, { from: [-HALF_LONG, HALF_WIDE], to: [HALF_LONG, HALF_WIDE], bottom: 0, top: EAVE, wide, isOpenAt(along, height) {
    return (along > 13 && along < 20 && height < 3.6) || random() < 0.2;
  } });
  addCladding(farm, random, { from: [HALF_LONG, -HALF_WIDE], to: [-HALF_LONG, -HALF_WIDE], bottom: 0, top: EAVE, wide, isOpenAt(along, height) {
    return (along > 8 && along < 14 && height < 4) || random() < 0.42;
  } });
  // Dark behind the openings, so that nobody looks through from side to side.
  farm.box(0.2, EAVE, HALF_WIDE * 1.94, -HALF_LONG + 0.5, 0, 0, DARK);
  farm.box(HALF_LONG * 1.5, EAVE - 0.3, 0.2, -2, 0.1, 3.4, DARK);
  addRoofSide(farm, random, { alongFrom: -HALF_LONG - 0.7, alongTo: HALF_LONG + 0.8, eaveY: EAVE - 0.3, eaveZ: HALF_WIDE + 0.8, ridgeY: RIDGE, ridgeZ: 0, wide: wide * 1.1, holes: 0.05 });
  addRoofSide(farm, random, { alongFrom: -HALF_LONG - 0.7, alongTo: HALF_LONG + 0.8, eaveY: EAVE - 0.3, eaveZ: -HALF_WIDE - 0.8, ridgeY: RIDGE, ridgeZ: 0, wide: wide * 1.1, holes: 0.05 });
  // The raised roof along the back half of the ridge.
  for (const side of [-1, 1]) {
    addCladding(farm, random, { from: [-9, side * 2.4], to: [3, side * 2.4], bottom: RIDGE - 1.5, top: RIDGE + 0.5, wide, isOpenAt() {
      return random() < 0.12;
    } });
    addRoofSide(farm, random, { alongFrom: -9.6, alongTo: 3.6, eaveY: RIDGE + 0.35, eaveZ: side * 3.1, ridgeY: RIDGE + 1.75, ridgeZ: 0, wide: wide * 1.1, holes: 0 });
  }
  addCladding(farm, random, { from: [3, 2.4], to: [3, -2.4], bottom: RIDGE - 1.2, top: RIDGE + 1.6, wide, isOpenAt() {
    return false;
  }, topAt(along) {
    return RIDGE + 1.65 - Math.abs(along - 2.4) * 0.52;
  } });
  addCladding(farm, random, { from: [-9, -2.4], to: [-9, 2.4], bottom: RIDGE - 1.2, top: RIDGE + 1.6, wide, isOpenAt() {
    return false;
  }, topAt(along) {
    return RIDGE + 1.65 - Math.abs(along - 2.4) * 0.52;
  } });
  addLeanTo(farm, random, level);
  addGantry(made, random, level);
  addAwning(THREE, made, quality);
  // Two strips of the green cloth hang by the gateway and the long side.
  const cloth = lookOf(STEEL, 6, [0.24, 0.82, 0.62]);
  made.slab([[HALF_LONG + 2.36, 1.9, 2.1], [HALF_LONG + 2.3, 4.2, 1.8], [HALF_LONG + 2.3, 4.2, 3], [HALF_LONG + 2.4, 1.2, 2.8]], 0.03, cloth);
  made.slab([[1, 2.2, -HALF_WIDE - 0.3], [0.6, 6.2, -HALF_WIDE - 0.3], [2, 6.3, -HALF_WIDE - 0.3], [2.2, 3, -HALF_WIDE - 0.3]], 0.03, cloth);
  // Brick footings that show where sheets are gone.
  made.box(3.2, 1.5, 0.5, 9.2, -0.4, -HALF_WIDE - 0.1, lookOf(BRICK, 2.2, [1, 0.9, 0.86], 0.3));
  made.box(0.5, 1.2, 3.4, HALF_LONG + 0.1, -0.4, -5.6, lookOf(BRICK, 2.2, [1, 0.9, 0.86], 0.3));
  farm.floor = ground;
  addClutter(farm, made, random, level);
}

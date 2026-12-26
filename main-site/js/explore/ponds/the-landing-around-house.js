// Explore: what lies beside and behind the house of the Landing (see
// the-landing-around.js): the house itself on its concrete stilts, with the
// mosaic balcony over the garden; the court between it and the great wall with
// its row of carved doors; the giant tree at the corner; the road bridge over the
// creek; and the round pool with the great fall.

import { LEAVES, TILES } from "./the-landing-around-paint.js";
import { COURT, GREAT_FALL, HOUSE, POOLS, WALL, heightAt, lumpAt } from "./the-landing-around-plan.js";
import { addPlanter, addWoodRail } from "./the-landing-around-garden.js";
import { addBlossom, addBush, addCurtain, addPine, addSpriteCard, addTrunk, addTuft, addWallIvy } from "./the-landing-around-plants.js";
import { KIND, addArch, addBlock, addBoulder, addGrid, addStem, addTurned, addUprightSheet, makeFrame, smoothStep } from "./the-landing-around-shapes.js";
import { addPicture } from "./the-landing-around-terrace.js";

const CONCRETE = { colour: [168, 174, 166], kind: KIND.concrete, moss: 0.26 };
const GREY = { colour: [122, 128, 122], kind: KIND.concrete, moss: 0.5 };
const TEAL = { colour: [42, 92, 100], kind: KIND.plaster, moss: 0.42 };
const DEEP_TEAL = { colour: [24, 66, 78], kind: KIND.plaster, moss: 0.14 };
const CREAM = { colour: [148, 140, 112], kind: KIND.plaster, moss: 0.12 };
const RED = { colour: [92, 36, 30], kind: KIND.wood, moss: 0.08 };
const WOOD = { colour: [104, 74, 54], kind: KIND.wood, moss: 0.08 };
const BOARDS = { colour: [104, 82, 64], kind: KIND.wood, moss: 0.03 };
const RUST = { colour: [134, 82, 56], kind: KIND.metal, moss: 0.2 };
const PLAIN = { colour: [206, 206, 206], kind: 0, moss: 0.2 };
const CLEAN = { colour: [210, 210, 206], kind: 0, moss: 0 };

// Three arched windows side by side between red shutters. `face` has the wall at
// its z 0; `low` is the height of their sill.
function addWindows(builder, face, across, low, tall) {
  const heap = builder.solid("house-trim");
  const glass = TILES.window;
  const wide = 0.86;
  for (let window = -1; window <= 1; window += 1) {
    const middle = across + window * wide * 1.16;
    const steps = 6;
    addGrid(builder.tile("house"), steps, 1, (shareX, shareY) => {
      const side = shareX * 2 - 1;
      const top = tall - wide * 0.5 + Math.sqrt(Math.max(0, 1 - side * side)) * wide * 0.5;
      return face.at(middle + side * wide * 0.5, low + shareY * top, 0.05);
    }, CLEAN, [glass[0], glass[3], glass[2], glass[1]]);
    const frame = [[-1, 0], [-1, 0.5], [-1, 1]];
    const bends = builder.count(6, 0.8, 0.66);
    for (let step = 1; step < bends; step += 1) {
      const angle = Math.PI * (1 - step / bends);
      frame.push([Math.cos(angle), 1 + Math.sin(angle)]);
    }
    frame.push([1, 1], [1, 0.5], [1, 0]);
    addStem(heap, frame.map(([side, up]) => {
      let height = up * (tall - wide * 0.5);
      if (up > 1) {
        height = tall - wide * 0.5 + (up - 1) * wide * 0.5;
      }
      const at = face.at(middle + side * wide * 0.52, low + height, 0.07);
      return [at[0], at[1], at[2], 0.075];
    }), builder.count(4, 1, 0.75), CREAM, 0);
  }
  addBlock(heap, face, [across - wide * 1.9, low - 0.2, 0], [across + wide * 1.9, low - 0.03, 0.26], CREAM, { rough: 0.01, chip: 0.03, cell: 3, sides: [0, 2, 3, 4, 5] });
  for (const side of [-1, 1]) {
    // A shutter with slats, one of them a little open.
    const leaf = face.inner(across + side * wide * 1.78, low, 0.05, -side * 0.2);
    const slats = builder.count(7, 0.8, 0.45);
    for (let slat = 0; slat < slats; slat += 1) {
      const from = Math.min(0, side * 0.66);
      addBlock(heap, leaf, [from, (slat * tall * 0.91) / slats + 0.02, 0], [from + 0.66, ((slat + 0.86) * tall * 0.91) / slats, 0.05 + 0.02 * (slat % 2)], RED, { rough: 0.005, chip: 0.01, cell: 3, sides: [0, 2, 3, 4, 5] });
    }
  }
}

// The house: open stilts below, two storeys in teal with cream bands above.
function addBody(builder, frame) {
  const heap = builder.solid("house");
  const { floor, half, back, front } = HOUSE;
  // The stilts: thick, square, cut slanting at their feet.
  for (const along of [-half + 1, 0, half - 1]) {
    for (const out of [back + 1.2, front - 1.2]) {
      const at = frame.at(along, 0, out);
      const foot = heightAt(at[0], at[2]) - 1.2;
      addBlock(heap, frame, [along - 0.86, foot, out - 0.86], [along + 0.86, floor - 0.6, out + 0.86], GREY, { rough: 0.02, chip: 0.06, cell: 1.6, sides: [0, 1, 2, 3] });
      addBlock(heap, frame, [along - 1.12, foot, out - 1.12], [along + 1.12, foot + 2.1, out + 1.12], { ...GREY, moss: 0.75 }, { rough: 0.03, chip: 0.16, cell: 1.2, taper: 0.24 });
      if (out > 0 || Math.abs(along) > 1) {
        addCurtain(builder, "house", frame.at(along - 1.2, floor - 0.7, out + 0.92), frame.at(along + 1.2, floor - 0.7, out + 0.92), 4.6, frame.way(0, 0, 1), { share: 0.8, wide: 0.9 });
      }
    }
  }
  // Beams and the slab under the first floor.
  addBlock(heap, frame, [-half - 0.3, floor - 0.62, back - 0.3], [half + 0.3, floor - 0.04, front + 0.2], GREY, { rough: 0.02, chip: 0.06, cell: 2 });
  for (const along of [-half + 1, -2.4, 0, 2.4, half - 1]) {
    addBlock(heap, frame, [along - 0.18, floor - 0.98, back + 0.2], [along + 0.18, floor - 0.6, front - 0.1], GREY, { rough: 0.02, chip: 0.04, cell: 2.6, sides: [0, 1, 2, 3, 5] });
  }
  // Two storeys: a lower part in teal, a deep band, cream walls, teal above.
  const rows = [[floor - 0.05, floor + 0.8, CREAM, 0.05], [floor + 0.8, floor + 1.2, DEEP_TEAL, 0], [floor + 1.2, floor + 3.7, TEAL, 0], [floor + 3.7, floor + 4.1, CREAM, 0.1], [floor + 4.1, floor + 7.6, TEAL, 0], [floor + 7.6, floor + 8.1, CREAM, 0.12]];
  for (const [low, high, look, more] of rows) {
    addBlock(heap, frame, [-half - more, low, back - more], [half + more, high, front + more], look, { rough: 0.015, chip: 0.03, cell: 3 });
  }
  builder.floor("house", () => {
    addBlock(heap, frame, [-half - 0.6, floor + 8.1, back - 0.6], [half + 0.6, floor + 8.44, front + 0.6], { colour: [142, 84, 64], kind: KIND.plaster, moss: 0.5 }, { rough: 0.04, chip: 0.06, cell: 2 });
  });
  addBlock(heap, frame, [-half + 1, floor + 8.4, back + 1], [half - 1, floor + 9.2, front - 1], { ...CREAM, moss: 0.5 }, { rough: 0.05, chip: 0.1, cell: 2 });
  // A painted band runs all round between the storeys.
  const faces = [[frame.inner(0, 0, front + 0.12), half, front], [frame.inner(0, 0, back - 0.12, Math.PI), half, 0], [frame.inner(half + 0.12, 0, (front + back) / 2, Math.PI / 2), (front - back) / 2, 0], [frame.inner(-half - 0.12, 0, (front + back) / 2, -Math.PI / 2), (front - back) / 2, 0]];
  faces.forEach(([face, reach], number) => {
    addUprightSheet(builder.tile("house"), face.at(-reach, 0, 0.02), face.at(reach, 0, 0.02), floor + 3.74, floor + 4.06, TILES.band, 1.2, PLAIN);
    const wall = face.inner(0, 0, -0.12);
    for (const low of [floor + 1.35, floor + 4.9]) {
      if (reach > 5) {
        addWindows(builder, wall, -reach * 0.5, low, 1.9);
        addWindows(builder, wall, reach * 0.5, low, 1.9);
      } else {
        addWindows(builder, wall, 0, low, 1.9);
      }
    }
    addWallIvy(builder, "house", wall, [-reach, floor + 4], [reach, floor + 8], 0.02, [0.75, 0.85, 0.6, 0.8][number], 0.95);
    addCurtain(builder, "house", face.at(-reach, floor + 8.3, 0.5), face.at(reach, floor + 8.3, 0.5), 3.4, face.way(0, 0, 1), { share: 0.6, wide: 1.6 });
    if (number !== 0) {
      addCurtain(builder, "house", face.at(-reach, floor + 0.2, 0.3), face.at(reach, floor + 0.2, 0.3), 2.6, face.way(0, 0, 1), { share: 0.6, wide: 1.5 });
    }
  });
}

// The balcony toward the garden: mosaic along the house, a wooden walk outside it
// with a rail, and under it posts, a lattice and hanging green.
function addBalcony(builder, frame) {
  const heap = builder.solid("house");
  const tiles = builder.tile("house");
  const { floor, half, front, deck } = HOUSE;
  const from = -half - 1.6;
  const to = half + 1.8;
  const walk = deck - 1.9;
  builder.floor("house", () => {
    addBlock(heap, frame, [from, floor - 0.4, front], [to, floor, walk - 0.3], GREY, { rough: 0.01, chip: 0.03, cell: 3 });
    addBlock(heap, frame, [from, floor - 0.44, walk - 0.32], [to, floor + 0.1, walk], CREAM, { rough: 0.015, chip: 0.04, cell: 1.6 });
    for (let board = 0; board < 7; board += 1) {
      const out = walk + 0.02 + board * 0.272;
      addBlock(heap, frame, [from, floor - 0.14, out], [to, floor - 0.02 + 0.014 * (board % 2), out + 0.255], { ...BOARDS, colour: [104 + ((board * 17) % 24), 78 + ((board * 11) % 16), 58] }, { rough: 0.008, chip: 0.01, cell: 2.6, sides: [0, 4, 5] });
    }
    // The way round the north end, and the steps down to the court.
    addBlock(heap, frame, [half + 0.1, floor - 0.32, -5.4], [to, floor - 0.03, front], BOARDS, { rough: 0.01, chip: 0.03, cell: 2 });
    const steps = 15;
    const low = COURT.height;
    for (let step = 0; step < steps; step += 1) {
      const top = floor - 0.03 - ((step + 1) * (floor - low)) / (steps + 1);
      const out = -5.4 - step * 0.38;
      addBlock(heap, frame, [half + 0.16, top - 0.14, out - 0.42], [to - 0.06, top, out + 0.02], { colour: [150, 156, 150], kind: KIND.concrete, moss: 0.3 }, { rough: 0.01, chip: 0.03, cell: 2 });
    }
  });
  for (const along of [half + 0.1, to]) {
    const top = frame.at(along, floor - 0.3, -5.2);
    const foot = frame.at(along, COURT.height - 0.2, -11.2);
    addStem(heap, [[top[0], top[1], top[2], 0.13], [foot[0], foot[1], foot[2], 0.13]], 4, WOOD, 0.05);
  }
  const mosaic = TILES.star;
  const size = (walk - 0.3 - front) / 1;
  const pieces = Math.round((to - from) / size);
  for (let piece = 0; piece < pieces; piece += 1) {
    addGrid(tiles, 1, 1, (across, along) => {
      return frame.at(from + ((piece + across) / pieces) * (to - from), floor + 0.03, walk - 0.34 - along * (size - 0.06));
    }, { colour: [226, 232, 226], kind: 0, moss: 0.16 }, [mosaic[0], mosaic[3], mosaic[2], mosaic[1]]);
  }
  addWoodRail(builder, "house", frame.at(from, floor, deck - 0.1), frame.at(to, floor, deck - 0.1), 1.2);
  addWoodRail(builder, "house", frame.at(from, floor, walk + 0.1), frame.at(from, floor, deck - 0.1), 1.2);
  addWoodRail(builder, "house", frame.at(to - 0.08, floor, deck - 0.1), frame.at(to - 0.08, floor, -5.2), 1.2);
  addWoodRail(builder, "house", frame.at(to - 0.08, floor, -5.4), frame.at(to - 0.08, COURT.height + 0.2, -11), 1.1);
  // What carries it.
  for (let post = 0; post < 5; post += 1) {
    const along = from + 0.3 + (post / 4) * (to - from - 0.6);
    const at = frame.at(along, 0, deck - 0.5);
    addBlock(heap, frame, [along - 0.16, heightAt(at[0], at[2]) - 0.6, deck - 0.66], [along + 0.16, floor - 0.42, deck - 0.34], WOOD, { rough: 0.02, chip: 0.03, cell: 2 });
    addBlock(heap, frame, [along - 0.12, floor - 0.62, front], [along + 0.12, floor - 0.4, deck], WOOD, { rough: 0.02, chip: 0.03, cell: 2 });
  }
  addUprightSheet(tiles, frame.at(from, 0, deck - 0.36), frame.at(to, 0, deck - 0.36), floor - 5.4, floor - 0.44, TILES.lattice, 2.2, { colour: [176, 160, 150], kind: 0, moss: 0.3 });
  addCurtain(builder, "house", frame.at(from, floor - 0.1, deck + 0.06), frame.at(to, floor - 0.1, deck + 0.06), 5, frame.way(0, 0, 1), { share: 0.95, wide: 1.8 });
  addCurtain(builder, "house", frame.at(from, floor - 0.1, deck + 0.02), frame.at(to, floor - 0.1, deck + 0.02), 1.5, frame.way(0, 0, 1), { share: 0.6, wide: 1.3 });
  // Leaves have blown over the tiles.
  for (let leaf = 0; leaf < 9; leaf += 1) {
    addSpriteCard(builder.leaf("house"), frame.at(from + 1 + ((leaf * 3.7) % 13), floor + 0.12, front + 0.5 + ((leaf * 1.3) % 2)), 1, 1, leaf, 1, LEAVES.ivy, { colour: [214, 214, 208], kind: 0 }, [0, 1, 0]);
  }
  addPlanter(builder, "house", frame.at(half - 0.6, floor, front + 0.7), [2.4, 0.7, 0.8], frame.turn, LEAVES.fern, { bushes: 3 });
}

// The giant tree at the garden's end of the house, and the mossy root that arches
// away from it over the grass.
function addCornerTree(builder, frame) {
  const { floor, half } = HOUSE;
  const top = frame.at(-half - 3.2, 0, 6);
  const ground = heightAt(top[0], top[2]);
  addTrunk(builder, "house", [[top[0] + 1.4, ground - 1, top[2] + 1.2, 2.3], [top[0] + 0.5, ground + 3, top[2] + 0.4, 1.75], [top[0], floor + 1, top[2], 1.5], [top[0] - 0.6, floor + 6, top[2] - 0.2, 1.3], [top[0] - 0.4, floor + 11, top[2] - 1, 1], [top[0] + 0.6, floor + 15, top[2] - 1.6, 0.4]], 0.55);
  for (const [footX, footZ, thick] of [[4.6, 0.4, 0.8], [2.4, 4.4, 0.9], [-1.4, 4.6, 0.7]]) {
    addTrunk(builder, "house", [[top[0] + footX * 0.1, ground + 3.6, top[2] + footZ * 0.1, thick], [top[0] + footX * 0.6, ground + 1.4, top[2] + footZ * 0.6, thick * 0.8], [top[0] + footX, ground - 0.8, top[2] + footZ, thick * 0.4]], 0.6);
  }
  addPine(builder, "house", [top[0], floor + 8, top[2] - 0.6], { tall: 10, reach: 7, lean: [2, -1], pads: 15, cards: 15, thick: 0.05 });
  // The root: up from the trunk, over, and down on a boulder in the west.
  const from = [top[0] - 0.4, floor - 0.6, top[2]];
  const to = [top[0] - 15.4, 0, top[2] - 1.6];
  to[1] = heightAt(to[0], to[2]) + 0.6;
  addTrunk(builder, "house", [[from[0], from[1], from[2], 1.3], [from[0] - 3.4, from[1] + 1.2, from[2] - 0.6, 1.25], [from[0] - 7.4, from[1] + 0.9, from[2] - 1.4, 1.2], [from[0] - 11.4, from[1] - 1.2, from[2] - 1.8, 1.1], [to[0], to[1], to[2], 1.2], [to[0] - 2.4, to[1] - 2, to[2] + 0.4, 0.8]], 0.95);
  for (let part = 0; part < 7; part += 1) {
    const share = part / 7;
    addBush(builder, "house", [from[0] - 1.6 - share * 11, from[1] + 1.9 + 1.6 * share * (1 - share) * 2 - share * share * 1.6, from[2] - 0.3 - share * 1.6], 0.7, [LEAVES.fern, LEAVES.clump][part % 2], { cards: 7 });
  }
  addCurtain(builder, "house", [from[0] - 1, from[1] + 0.3, from[2] + 0.5], [from[0] - 11, from[1] - 0.8, from[2] - 0.8], 3, [0, 0, 1], { share: 0.7, wide: 1.4, cell: LEAVES.roots });
  addCurtain(builder, "house", [from[0] - 11, from[1] - 0.8, from[2] - 2.8], [from[0] - 1, from[1] + 0.3, from[2] - 1.4], 2.6, [0, 0, -1], { share: 0.8, wide: 1.4 });
  addBoulder(builder.solid("house"), [to[0] - 0.6, to[1] - 0.4, to[2]], [2.4, 1.6, 2], builder.count(14, 0.8, 0.6), 771, { colour: [112, 118, 108], kind: KIND.rock, moss: 0.8 }, 0.4);
}

// The court: mosaic underfoot, a wooden rail and steps on the garden side, and on
// the far side a row of tall carved doors under small lamps.
function addCourt(builder, wall) {
  const heap = builder.solid("house-trim");
  const tiles = builder.tile("house");
  const low = COURT.height;
  const mosaic = TILES.star;
  for (let row = 0; row < 3; row += 1) {
    for (let column = 0; column < 5; column += 1) {
      if ((row * 5 + column) % 7 === 3) {
        continue;
      }
      const across = COURT.to - 1.6 - column * 2.7;
      const out = 6 + row * 2.7;
      addGrid(tiles, 1, 1, (shareX, shareY) => { return wall.at(across + (shareX - 0.5) * 2.66, low + 0.13, out + (0.5 - shareY) * 2.66); }, { colour: [214, 222, 214], kind: 0, moss: 0.36 }, [mosaic[0], mosaic[3], mosaic[2], mosaic[1]]);
    }
  }
  builder.floor("house-trim", () => {
    // A stone edge toward the garden, then the grey steps down.
    addBlock(heap, wall, [COURT.to - 0.1, low - 3.4, 4.8], [COURT.to + 0.3, low + 0.16, 15], GREY, { rough: 0.04, chip: 0.1, cell: 1.3 });
    addBlock(heap, wall, [COURT.to + 0.3, low - 0.24, 4.9], [COURT.to + 2.3, low + 0.1, 6.2], BOARDS, { rough: 0.01, chip: 0.03, cell: 2 });
    const steps = 14;
    for (let step = 0; step < steps; step += 1) {
      const top = low + 0.08 - ((step + 1) * (low - 1.4)) / (steps + 1);
      addBlock(heap, wall, [COURT.to + 0.4, top - 0.13, 6.18 + step * 0.52], [COURT.to + 2.2, top, 6.76 + step * 0.52], { colour: [156, 162, 156], kind: KIND.concrete, moss: 0.24 }, { rough: 0.01, chip: 0.03, cell: 2 });
    }
  });
  for (const across of [COURT.to + 0.36, COURT.to + 2.24]) {
    const top = wall.at(across, low - 0.14, 6);
    const foot = wall.at(across, 1.1, 13.6);
    addStem(heap, [[top[0], top[1], top[2], 0.13], [foot[0], foot[1], foot[2], 0.13]], 4, WOOD, 0.05);
  }
  addWoodRail(builder, "house", wall.at(COURT.to + 2.3, low + 0.1, 5), wall.at(COURT.to + 2.3, low + 0.1, 6.1), 1.1);
  addWoodRail(builder, "house", wall.at(COURT.to, low + 0.12, 6.6), wall.at(COURT.to, low + 0.12, 14.6), 1.1);
  // The doors, each in an arch of dark wood.
  const row = wall.inner(COURT.from, low, 0, Math.PI / 2);
  for (let door = 0; door < 4; door += 1) {
    const across = -2.4 - door * 2.6;
    addArch(heap, row.inner(across, -0.6, 0), { half: 0.95, spring: 2.9, wide: 1.3, tall: 4.7, deep: 0.5, steps: builder.count(10, 0.8, 0.6), look: WOOD, rimLook: { ...WOOD, colour: [150, 96, 60] }, rough: 0.01 });
    for (const face of [0, Math.PI]) {
      const side = row.inner(across, 0, 0, face);
      addPicture(tiles, side, 0, 0, 0.02, 1.9, 3.3, TILES.door, { colour: [220, 200, 184], kind: 0, moss: 0.08 });
      const lamp = side.at(0.4 - 0.8 * (door % 2), 3.86, 0.42);
      const lights = [[232, 176, 84], [206, 62, 52]];
      addTurned(heap, makeFrame(lamp[0], lamp[1], lamp[2]), [[0, -0.16], [0.13, -0.1], [0.16, 0.02], [0.1, 0.14], [0, 0.18]], 8, { colour: lights[door % 2], kind: KIND.plaster, moss: 0, glow: 0.7 });
    }
    addBlock(heap, row, [across - 1.34, 4, -0.34], [across + 1.34, 4.3, 0.34], WOOD, { rough: 0.02, chip: 0.03, cell: 1.4 });
  }
  addCurtain(builder, "house", row.at(-11.6, 4.3, 0.36), row.at(-1, 4.3, 0.36), 1.5, row.way(0, 0, 1), { share: 0.7, wide: 1.3 });
  addCurtain(builder, "house", row.at(-1, 4.3, -0.36), row.at(-11.6, 4.3, -0.36), 1.5, row.way(0, 0, -1), { share: 0.7, wide: 1.3 });
  for (const [across, out, size, cell] of [[-27, 5, 1, LEAVES.clump], [-12, 5.2, 0.9, LEAVES.fern], [-25, 14, 1.1, LEAVES.lilac], [-21, 15.6, 1.2, LEAVES.fern], [-9.4, 14.6, 0.8, LEAVES.blue]]) {
    const at = wall.at(across, 0, out);
    addBush(builder, "house", [at[0], heightAt(at[0], at[2]), at[2]], size, cell, { cards: 12 });
  }
}

// The old concrete road that crosses the creek, and the rusty frame under its
// fallen end.
function addRoadBridge(builder) {
  const heap = builder.solid("pool");
  const from = [-67.4, 0, -51.6];
  const to = [-53.8, 0, -25.6];
  const long = Math.hypot(to[0] - from[0], to[2] - from[2]);
  const frame = makeFrame((from[0] + to[0]) / 2, 7.6, (from[2] + to[2]) / 2, Math.atan2(-(to[2] - from[2]), to[0] - from[0]));
  const half = long / 2;
  builder.floor("pool", () => {
    addBlock(heap, frame, [-half, -0.9, -2.5], [half, 0, 2.5], { ...CONCRETE, moss: 0.5 }, { rough: 0.05, chip: 0.12, cell: 1.8 });
    for (const side of [-1, 1]) {
      addBlock(heap, frame, [-half + 0.4, -0.2, side * 2.36 - 0.18], [half - 6.4 + side * 1.6, 0.62, side * 2.36 + 0.18], { ...CONCRETE, moss: 0.4 }, { rough: 0.04, chip: 0.14, cell: 1.2 });
    }
  }, true);
  for (const across of [-half * 0.42, half * 0.42]) {
    addBlock(heap, frame, [across - 0.7, -7.4, -1.7], [across + 0.7, -0.88, 1.7], GREY, { rough: 0.05, chip: 0.14, cell: 1.3, sides: [0, 1, 2, 3] });
    addBlock(heap, frame, [across - 1, -1.7, -2.3], [across + 1, -0.86, 2.3], GREY, { rough: 0.04, chip: 0.1, cell: 1.3 });
  }
  // Beams of rusty steel, some of them bent down.
  for (const out of [-1.9, -0.6, 0.7, 1.9]) {
    const first = frame.at(-half + 1, -1.1, out);
    const last = frame.at(half - 1, -1.1, out);
    addStem(heap, [[first[0], first[1], first[2], 0.16], [last[0], last[1], last[2], 0.16]], 4, RUST, 0.05);
  }
  for (let rod = 0; rod < 9; rod += 1) {
    const top = frame.at(half * 0.55 + rod * 0.5, -0.9, 2.3 - (rod % 3) * 1.1);
    addStem(heap, [[top[0], top[1], top[2], 0.05], [top[0] + 0.4, top[1] - 1.4, top[2] - 0.5, 0.05], [top[0] + 0.3 * rod, top[1] - 2.8 - 0.2 * (rod % 4), top[2] - 1.4, 0.03]], 4, RUST, 0.1);
  }
  const slab = frame.inner(half * 0.62, -4.4, 4, 0.5);
  addGrid(heap, 3, 3, (across, along) => { return slab.at((across - 0.5) * 4, (along - 0.5) * 3.4 + 0.3 * Math.sin(across * 5), (along - 0.5) * -3); }, { ...CONCRETE, moss: 0.6 });
  for (const side of [-1, 1]) {
    addCurtain(builder, "pool", frame.at(-half * side, 0.1, side * 2.6), frame.at(half * side, 0.1, side * 2.6), 2.8, frame.way(0, 0, side), { share: 0.66, wide: 1.6 });
  }
}

// Where one stands, going from a place on a way, once the land is higher than
// `level`. With `isInside` it is the inside of a cave that counts.
export function edgeFrom(pointX, pointZ, wayX, wayZ, level, isInside = false) {
  let gone = 0;
  while (gone < 60 && heightAt(pointX + wayX * gone, pointZ + wayZ * gone, !isInside) < level) {
    gone += 0.4;
  }
  return [pointX + wayX * gone, pointZ + wayZ * gone];
}

// The rock the great fall runs over, from the bed of its stream over the lip and
// down to the pool: [how far out of the lip, height over the lip], the last two
// rows measured from the pool instead.
const CHUTE = [
  [-9, 0.5], [-6, -0.3], [-3, -0.22], [-0.9, -0.04], [0.1, -0.1], [0.75, -0.6], [1, -1.7], [0.8, -4], [1.15, -6.1], [2, -6.7], [2, -7.6], [1.7, -9.6], [1.6, -12], [2.5, -13.6], [2.7, -14.8], [2.8, -16.6],
];

// A place by the great fall: metres to its side, up, and out of the rock.
export function byFall(aside, height, out) {
  return [GREAT_FALL.x + GREAT_FALL.wayX * out - GREAT_FALL.wayZ * aside, height, GREAT_FALL.z + GREAT_FALL.wayZ * out + GREAT_FALL.wayX * aside];
}

// The lip of the great fall and the rock under and beside it: a worn channel
// between two mossy shoulders, with two ledges that the water jumps clear of.
function addFallRock(builder) {
  const heap = builder.solid("pool");
  const { lip, foot, wide } = GREAT_FALL;
  const rows = CHUTE.map((row) => { return [row[0], lip + row[1]]; }).concat([[3.8, foot + 0.3], [4.8, foot - 2.6]]);
  builder.floor("pool", () => {
    addGrid(heap, builder.count(30, 0.7, 0.46), rows.length - 1, (across, along) => {
      const row = rows[Math.round(along * (rows.length - 1))];
      const aside = (across - 0.5) * 18;
      const side = Math.abs(aside);
      const shoulder = smoothStep(wide / 2 - 0.5, wide / 2 + 1.9, side);
      const high = smoothStep(lip - 7, lip - 0.5, row[1]);
      let out = row[0];
      if (row[0] > -2) {
        // The shoulders stand out beside the water, then turn back into the hill.
        out += 1.3 * shoulder * (1 - 0.6 * high) - 6 * smoothStep(6.2, 9, side);
      }
      const height = row[1] + 2.3 * shoulder * high - 1.6 * smoothStep(7.4, 9, side) * high;
      const place = byFall(aside, height, out);
      const bulge = (lumpAt(place[0] * 0.55, place[1] * 0.55, place[2] * 0.55, 87, 3) - 0.5) * (0.5 + 3 * shoulder);
      return byFall(aside + 0.4 * bulge, height + 0.35 * bulge * shoulder, out + bulge);
    }, (across, along) => {
      const shoulder = smoothStep(wide / 2 - 0.9, wide / 2 + 1, Math.abs(across - 0.5) * 18);
      return { colour: [92 + 28 * shoulder, 104 + 18 * shoulder, 108 + 4 * shoulder], kind: KIND.rock, moss: 0.12 + 0.74 * shoulder, shade: 0.8 + 0.3 * shoulder };
    });
    // Blocks that lie on the lip and at the foot, and split the water there.
    for (const [aside, height, out, size] of [[-4.9, lip + 0.7, 0.2, 1.3], [4.8, lip + 0.5, 0.4, 1.5], [-5.4, foot + 0.4, 5.4, 1.7], [5.6, foot + 0.2, 5, 1.5], [3.4, foot - 0.1, 6.6, 0.8]]) {
      addBoulder(heap, byFall(aside, height, out), [size * 1.1, size * 0.8, size], builder.count(14, 0.8, 0.6), Math.round(aside * 31 + 1200), { colour: [104, 110, 106], kind: KIND.rock, moss: 0.7 }, aside, 0.3);
    }
  });
  for (const side of [-1, 1]) {
    addCurtain(builder, "pool", byFall(side * 4.6, lip + 1.5, 1.5), byFall(side * 7.4, lip + 1.4, 0.8), 6, [GREAT_FALL.wayX, 0, GREAT_FALL.wayZ], { share: 0.8, wide: 1.8 });
    addBush(builder, "pool", byFall(side * 5.8, lip + 1.9, -1.2), 1.4, LEAVES.fern, { cards: 10 });
    addBush(builder, "pool", byFall(side * 5.2, lip + 0.9, -6.4), 1.5, LEAVES.clump, { cards: 10 });
  }
}

// The round pool: roots down the cliffs, red lilies, trees on the rim, and the
// white balconies that the rock has swallowed.
function addFallPool(builder) {
  const { x, z, height } = POOLS.fall;
  const heap = builder.solid("pool");
  const { random } = builder;
  for (let root = 0; root < builder.count(15, 0.8, 0.6); root += 1) {
    const angle = 2.2 + root * 0.29;
    const way = [Math.cos(angle), Math.sin(angle)];
    const edge = edgeFrom(x, z, way[0], way[1], 9);
    // Not where the fall is, nor through the gaps the ring goes on by.
    if (Math.hypot(way[0] + GREAT_FALL.wayX, way[1] + GREAT_FALL.wayZ) < 0.56 || Math.hypot(edge[0] - x, edge[1] - z) > 24) {
      continue;
    }
    const top = heightAt(edge[0] + way[0] * 3, edge[1] + way[1] * 3, true);
    addTrunk(builder, "pool", [[edge[0] + way[0] * 3, top + 0.6, edge[1] + way[1] * 3, 0.8], [edge[0] - way[0] * 0.8, top - 1, edge[1] - way[1] * 0.8, 0.75], [edge[0] - way[0] * 1.6 + way[1], top * 0.55, edge[1] - way[1] * 1.6 - way[0], 0.6], [edge[0] - way[0] * 3.4, height - 0.6, edge[1] - way[1] * 3.4, 0.4]], 0.6);
    if (root % 3 === 0) {
      addPine(builder, "pool", [edge[0] + way[0] * 4, heightAt(edge[0] + way[0] * 4, edge[1] + way[1] * 4, true) - 0.3, edge[1] + way[1] * 4], { tall: 7 + 2 * random(), reach: 5, lean: [-way[0] * 3, -way[1] * 3], pads: 9, cards: 14 });
    }
    addCurtain(builder, "pool", [edge[0] - way[1] * 2, top + 0.2, edge[1] + way[0] * 2], [edge[0] + way[1] * 2, top + 0.2, edge[1] - way[0] * 2], 5, [-way[0], 0, -way[1]], { share: 0.8, wide: 1.8 });
  }
  addLilies(builder, "pool", POOLS.fall, builder.count(26, 0.8, 0.6));
  addFallRock(builder);
  addBalconies(builder, heap);
}

// Red lilies and pads on a still water.
export function addLilies(builder, sector, pool, count) {
  const heap = builder.solid(sector);
  const { random } = builder;
  for (let lily = 0; lily < count; lily += 1) {
    const angle = Math.floor(lily / 4) * 2.4 + random() * 0.5;
    const out = 0.45 + 0.3 * random();
    const at = [pool.x + Math.cos(angle) * out * pool.wide, pool.height + 0.02 + 0.004 * lily, pool.z + Math.sin(angle) * out * pool.deep];
    if (heightAt(at[0], at[2]) > pool.height - 0.1) {
      continue;
    }
    const size = 0.34 + 0.26 * random();
    addTurned(heap, makeFrame(at[0], at[1], at[2], random() * 6), [[size, 0.03], [size * 0.9, 0], [0, 0.01]], 9, { colour: [58 + 30 * random(), 112, 74], kind: KIND.cloth, moss: 0 }, { from: 0.24, to: 6.04 });
    if (lily % 3 === 0) {
      for (let ring = 0; ring < 2; ring += 1) {
        addTurned(heap, makeFrame(at[0], at[1] + 0.05, at[2], ring * 0.4), [[0.04, 0], [0.15 + 0.08 * (1 - ring), 0.1 + 0.08 * ring], [0.13 + 0.1 * (1 - ring), 0.2 + 0.1 * ring]], 7, { colour: [206, 48, 62], kind: KIND.cloth, moss: 0 }, { folds: 0.3 });
      }
    }
  }
}

// Round white balconies in the rock beside the fall, with a red tree over them.
function addBalconies(builder, heap) {
  const { x, z } = POOLS.fall;
  const white = { colour: [198, 198, 188], kind: KIND.plaster, moss: 0.45 };
  const glass = TILES.window;
  const steps = builder.count(24, 0.8, 0.6);
  const way = [-0.5, -0.866];
  const edge = edgeFrom(x, z, way[0], way[1], 8);
  const radius = 4.6;
  const base = 4.4;
  const frame = makeFrame(edge[0] + way[0] * 1.4, base, edge[1] + way[1] * 1.4, Math.atan2(-way[0], -way[1]));
  addTurned(heap, frame, [[radius - 1, -4], [radius - 1, 13.4], [0, 13.8]], steps, white, { from: -1.9, to: 1.9 });
  for (let floor = 0; floor < 4; floor += 1) {
    const up = floor * 3.2;
    const reach = radius + 0.3 * Math.sin(floor * 2);
    addTurned(heap, frame, [[reach - 1.2, up - 0.36], [reach, up - 0.3], [reach + 0.05, up + 0.9], [reach - 0.12, up + 0.98], [reach - 0.2, up + 0.06], [radius - 1.1, up + 0.05]], steps, white, { from: -1.8, to: 1.8 });
    for (let pane = -3; pane <= 3; pane += 1) {
      addGrid(builder.tile("pool"), 2, 1, (across, along) => {
        const angle = pane * 0.42 + (across - 0.5) * 0.36;
        return frame.at(Math.sin(angle) * (radius - 0.94), up + 0.2 + along * 2.3, Math.cos(angle) * (radius - 0.94));
      }, CLEAN, [glass[0], glass[3], glass[2], glass[1]]);
    }
    for (let part = 0; part < 7; part += 1) {
      const angle = -1.6 + part * 0.46;
      addCurtain(builder, "pool", frame.at(Math.sin(angle) * (reach + 0.1), up + 1, Math.cos(angle) * (reach + 0.1)), frame.at(Math.sin(angle + 0.4) * (reach + 0.1), up + 1, Math.cos(angle + 0.4) * (reach + 0.1)), 1.9, frame.way(Math.sin(angle), 0, Math.cos(angle)), { share: 0.7, wide: 1.4 });
    }
  }
  // Rock and earth that lie over them again.
  for (const [across, up, out, size] of [[-5, 4, -1, 3.4], [5, 6, -1.4, 3.6], [0.6, 14.4, -2, 4.4]]) {
    addBoulder(heap, frame.at(across, up, out), [size * 1.1, size * 0.72, size], builder.count(14, 0.75, 0.6), Math.round(across * 11 + 900), { colour: [104, 112, 104], kind: KIND.rock, moss: 0.85 });
  }
  const tree = frame.at(1, 0, -5);
  addBlossom(builder, "pool", [tree[0], Math.max(17, heightAt(tree[0], tree[2], true)), tree[2]], { tall: 9, tone: "pink", cards: 80, tint: [0.98, 0.5, 0.52] });
}

// Builds all of it.
export function addHouseSide(builder) {
  const frame = makeFrame(HOUSE.x, 0, HOUSE.z, HOUSE.turn);
  const wall = makeFrame(WALL.x, 0, WALL.z, WALL.turn);
  addBody(builder, frame);
  addBalcony(builder, frame);
  addCornerTree(builder, frame);
  addCourt(builder, wall);
  addRoadBridge(builder);
  addFallPool(builder);
  for (const [pointX, pointZ, size] of [[-52, -41, 1.1], [-56, -47.6, 0.9], [-49, -49, 1], [-61, -40, 0.9], [-47, -37.6, 1.2]]) {
    addTuft(builder, "pool", [pointX, heightAt(pointX, pointZ), pointZ], size, LEAVES.fern, 4);
  }
}

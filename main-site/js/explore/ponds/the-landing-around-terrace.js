// Explore: the great wall of the Landing (see the-landing-around.js): the porch
// with its mosaic pillars, the niches with the busts, the terrace and its stairs,
// and the upper town on top. The house beside it is in the-landing-around-house.js.

import { LEAVES, TILES } from "./the-landing-around-paint.js";
import { HOUSE, WALL, WALL_FALL, heightAt } from "./the-landing-around-plan.js";
import { addBall, addBunting, addPlanter, addRailing } from "./the-landing-around-garden.js";
import { addBlossom, addBush, addCurtain, addPine, addStump, addTuft, addWallIvy } from "./the-landing-around-plants.js";
import { KIND, addArch, addBlock, addGrid, addStem, addTurned, addUprightSheet, makeFrame } from "./the-landing-around-shapes.js";

const STONE = { colour: [156, 164, 160], kind: KIND.concrete, moss: 0.42 };
const PALE = { colour: [170, 171, 158], kind: KIND.concrete, moss: 0.35 };
const WHITE = { colour: [206, 202, 188], kind: KIND.plaster, moss: 0.3 };
const TEAL = { colour: [92, 148, 144], kind: KIND.plaster, moss: 0.35 };
const PINK = { colour: [198, 128, 120], kind: KIND.plaster, moss: 0.3 };
const ROOF = { colour: [92, 142, 122], kind: KIND.metal, moss: 0.55 };
const DOME = { colour: [158, 188, 158], kind: KIND.metal, moss: 0.3 };
const WOOD = { colour: [122, 86, 58], kind: KIND.wood, moss: 0.25 };
const CARVED = { colour: [142, 146, 126], kind: KIND.concrete, moss: 0.36 };
const PANEL = { colour: [96, 116, 140], kind: KIND.concrete, moss: 0.03 };
const TEAL_METAL = { colour: [70, 126, 142], kind: KIND.metal, moss: 0.1 };
const PLAIN = { colour: [206, 206, 206], kind: 0, moss: 0.3 };

// A picture upright on a wall: `middle` and size in a frame's own axes.
export function addPicture(heap, frame, across, up, out, wide, tall, cell, look = PLAIN) {
  addGrid(heap, 1, 1, (shareX, shareY) => { return frame.at(across + (shareX - 0.5) * wide, up + tall * shareY, out); }, look, [cell[0], cell[3], cell[2], cell[1]]);
}

/* ------------------------------------------------------------------ */
/* The great wall                                                       */
/* ------------------------------------------------------------------ */

// One square pillar with a tall panel of mosaic on the three sides one sees.
function addMosaicPillar(builder, frame, across, half = 0.7) {
  const heap = builder.solid("terrace-trim");
  const base = WALL.floor;
  const column = frame.inner(across, base, 0.55);
  const tall = WALL.top - base - 0.9;
  addBlock(heap, column, [-half - 0.16, -0.4, -half - 0.16], [half + 0.16, 0.62, half + 0.16], CARVED, { chip: 0.05, cell: 1, sides: [0, 2, 3, 4] });
  addBlock(heap, column, [-half - 0.08, 0.6, -half - 0.08], [half + 0.08, 0.84, half + 0.08], PALE, { chip: 0.03, cell: 1, sides: [0, 2, 3, 4] });
  addBlock(heap, column, [-half, 0.8, -half], [half, tall, half], CARVED, { rough: 0.015, chip: 0.05, cell: 2.6, sides: [0, 2, 3] });
  addBlock(heap, column, [-half - 0.2, tall - 0.1, -half - 0.2], [half + 0.2, tall + 0.5, half + 0.2], PALE, { chip: 0.05, cell: 1, sides: [0, 2, 3, 5] });
  const cell = TILES.zigzag;
  const pieces = Math.round((tall - 1.6) / 1.5);
  for (const turn of [0, Math.PI / 2, -Math.PI / 2]) {
    const face = column.inner(0, 0, 0, turn);
    for (let piece = 0; piece < pieces; piece += 1) {
      const low = 1.1 + (piece * (tall - 1.6)) / pieces;
      addPicture(builder.tile("terrace"), face, 0, low, half + 0.045, half * 1.42, (tall - 1.6) / pieces, cell, { colour: [236, 226, 214], kind: 0, moss: 0.12 });
    }
    // The raised frame round the mosaic.
    for (const side of [-1, 1]) {
      addBlock(heap, face, [side * half * 0.86 - half * 0.12, 0.95, half - 0.02], [side * half * 0.86 + half * 0.12, tall - 0.3, half + 0.09], PALE, { rough: 0.01, chip: 0.02, cell: 4, sides: [0, 2, 3] });
    }
  }
}

// A bust in a round niche: on a foot, with shoulders, arms, a neck and a mask.
function addBust(builder, frame, middle, steps) {
  const heap = builder.solid("terrace-trim");
  const bust = frame.inner(middle, WALL.floor, -0.35);
  const grey = { colour: [150, 160, 158], kind: KIND.concrete, moss: 0.34 };
  addBlock(heap, bust, [-1.15, 0, -0.4], [1.15, 1.2, 0.45], CARVED, { chip: 0.05, cell: 1, sides: [0, 2, 3, 4] });
  addTurned(heap, bust, [[1.0, 1.15], [0.94, 1.5], [0.7, 1.95], [0.74, 2.3], [1.0, 2.75], [1.06, 3.05], [0.72, 3.3], [0.3, 3.42], [0.27, 3.62], [0.4, 3.8], [0.46, 4.1], [0.42, 4.4], [0.28, 4.62], [0, 4.7]], steps + 4, grey, { squash: 0.55, rough: 0.12 });
  for (const side of [-1, 1]) {
    const line = [[side * 0.98, 2.9, 0.1, 0.27], [side * 1.12, 2.2, 0.2, 0.22], [side * 0.86, 1.62, 0.44, 0.19], [side * 0.2, 1.5, 0.62, 0.15]];
    addStem(heap, line.map(([across, up, out, radius]) => {
      const at = bust.at(across, up, out);
      return [at[0], at[1], at[2], radius];
    }), 7, grey, 0.15);
  }
  // Brow and nose of the mask.
  addBlock(heap, bust, [-0.3, 4.16, 0.14], [0.3, 4.28, 0.32], grey, { rough: 0, chip: 0.03, cell: 1, sides: [0, 2, 3, 4, 5] });
  addBlock(heap, bust, [-0.055, 3.86, 0.14], [0.055, 4.18, 0.33], grey, { rough: 0, chip: 0.02, cell: 1, sides: [0, 2, 3, 5] });
}

// The niches with the stone busts, the pillars and the body of the wall.
function addWallFront(builder, frame) {
  const heap = builder.solid("terrace");
  const steps = builder.count(10, 0.8, 0.6);
  const base = WALL.floor;
  const high = WALL.top - base;
  const fallLeft = WALL_FALL.along - WALL_FALL.halfWide;
  builder.floor("terrace", () => {
    addBlock(heap, frame, [WALL.left, 0, -3.4], [-3.9, WALL.top, -1.3], STONE, { rough: 0.04, chip: 0.1, cell: 4 });
    addBlock(heap, frame, [3.9, -1, -3.4], [fallLeft - 0.4, WALL.top, -1.3], STONE, { rough: 0.04, chip: 0.1, cell: 4 });
    addBlock(heap, frame, [fallLeft + WALL_FALL.halfWide * 2 + 0.4, -1, -3.4], [WALL.right + 0.6, WALL.top - 0.3, 0.2], STONE, { rough: 0.05, chip: 0.12, cell: 2.4 });
    addBlock(heap, frame, [fallLeft - 0.5, -1, -3.4], [fallLeft + WALL_FALL.halfWide * 2 + 0.5, WALL.top - 0.55, -1.4], STONE, { rough: 0.08, chip: 0.1, cell: 1.4 });
  });
  for (const middle of [-32.2, -25.4, -18.6, -11.8, 10.75]) {
    const half = 2;
    const spring = 2.8;
    let wide = 3.4;
    if (middle > 0) {
      wide = 2.4;
    }
    addArch(heap, frame.inner(middle, base, -0.4), { half, spring, wide, tall: high, deep: 1.3, steps, look: STONE, rimLook: CARVED, rough: 0.04 });
    // Two rings of worn stones round the arch, the outer one broad.
    for (const [reach, out, thick] of [[half + 0.16, 0.3, 0.2], [half + 0.86, 0.32, 0.24]]) {
      if (middle > 0 && reach > 2.5) {
        continue;
      }
      const ring = [];
      for (let step = 0; step <= 12; step += 1) {
        const angle = Math.PI * (1 - step / 12);
        const at = frame.at(middle + Math.cos(angle) * reach, base + spring + Math.sin(angle) * reach, out);
        ring.push([at[0], at[1], at[2], thick]);
      }
      addStem(heap, ring, 6, PALE, 0.3);
    }
    addBlock(heap, frame, [middle - half - 0.1, base - 0.2, -1.32], [middle + half + 0.1, base + spring + half + 0.2, -1.22], { colour: [40, 52, 58], kind: KIND.concrete, moss: 0.2 }, { cell: 5, sides: [0] });
    addBust(builder, frame, middle, steps);
  }
  // Columns of white and lilac climbers between the busts.
  for (const across of [-35.6, -28.8, -22, -15.2]) {
    for (let clump = 0; clump < 8; clump += 1) {
      addBush(builder, "terrace", frame.at(across + (builder.random() - 0.5) * 0.7, base + 0.4 + clump * 1.02, 0.4), 0.95, [LEAVES.lilac, LEAVES.clump][clump % 2], { cards: 7, squash: 0.9 });
    }
  }
  for (const across of [-7.1, -4.75, 4.75, 7.1, 13.5, 15.6]) {
    addMosaicPillar(builder, frame, across);
  }
  // The ledge along the top.
  addBlock(heap, frame, [WALL.left, WALL.top - 0.42, -1.4], [fallLeft - 0.3, WALL.top + 0.04, 0.72], PALE, { rough: 0.05, chip: 0.1, cell: 2.6 });
  addBlock(heap, frame, [-8.2, WALL.top - 0.95, -0.9], [8.2, WALL.top + 0.02, 1.6], PALE, { rough: 0.05, chip: 0.1, cell: 2 });
  addUprightSheet(builder.tile("terrace"), frame.at(-8.2, 0, 1.68), frame.at(8.2, 0, 1.68), WALL.top - 0.82, WALL.top - 0.16, TILES.band, 1.6, PLAIN);
}

// The porch in the middle of the wall: a teal frame, blue panelled piers with
// pierced metal on both sides, and a red wall far back in the dark.
function addPorch(builder, frame) {
  const heap = builder.solid("terrace");
  const tiles = builder.tile("terrace");
  const base = WALL.floor;
  const tall = 8.6;
  const back = -8.4;
  // The wall over the opening, and the ceiling.
  addBlock(heap, frame, [-3.95, base + tall, -3.4], [3.95, WALL.top, -0.5], STONE, { rough: 0.03, chip: 0.06, cell: 3 });
  addBlock(heap, frame, [-4.6, base + tall, back - 0.6], [4.6, base + tall + 0.6, -3.3], PANEL, { cell: 6, sides: [5] });
  const dim = { ...PANEL, shade: 0.62 };
  for (const side of [-1, 1]) {
    // The way in: carved stone, then the teal frame.
    addBlock(heap, frame, [side * 3.5 - 0.5, base - 0.3, -1.6], [side * 3.5 + 0.5, base + tall, 0.7], CARVED, { rough: 0.015, chip: 0.04, cell: 2.4, sides: [0, 1, 2, 3] });
    const carved = TILES.band;
    for (let piece = 0; piece < 5; piece += 1) {
      addGrid(tiles, 1, 1, (across, along) => {
        return frame.at(side * 3.5 + (0.5 - along) * 0.6, base + 0.5 + (piece + across) * 1.58, 0.73);
      }, { colour: [150, 160, 142], kind: 0, moss: 0.3 }, [carved[0], carved[3], carved[2], carved[1]]);
    }
    addBlock(heap, frame, [side * 2.86 - 0.16, base - 0.2, -1.2], [side * 2.86 + 0.16, base + tall, -0.5], TEAL_METAL, { rough: 0.01, chip: 0.02, cell: 3 });
    const pierced = TILES.pierced;
    for (let piece = 0; piece < 6; piece += 1) {
      addGrid(tiles, 1, 1, (across, along) => {
        return frame.at(side * 2.68, base + 0.1 + (piece + along) * 1.4, -0.55 - (0.5 - side * (0.5 - across)) * 0.62);
      }, { colour: [150, 190, 186], kind: 0, moss: 0.05 }, [pierced[0], pierced[3], pierced[2], pierced[1]]);
    }
    // The room: piers and panels in turn.
    const wall = frame.inner(side * 3.6, base, 0, (-side * Math.PI) / 2);
    const from = Math.min(side * -1.5, side * back);
    const to = Math.max(side * -1.5, side * back);
    addBlock(heap, wall, [from, -0.4, -0.5], [to, tall, -0.1], dim, { rough: 0.01, chip: 0.02, cell: 3, sides: [0] });
    for (let pier = 0; pier < 3; pier += 1) {
      const place = side * (-2.3 - pier * 2.6);
      addBlock(heap, wall, [place - 0.62, -0.3, -0.2], [place + 0.62, tall, 0.34], dim, { rough: 0.01, chip: 0.03, cell: 3, sides: [0, 2, 3] });
      addBlock(heap, wall, [place - 0.8, -0.3, -0.2], [place + 0.8, 1.3, 0.5], dim, { rough: 0.01, chip: 0.04, cell: 2, sides: [0, 2, 3, 4] });
      addBlock(heap, wall, [place - 0.9, 1.3, -0.2], [place + 0.9, 1.56, 0.6], { ...PANEL, colour: [128, 144, 162], shade: 0.7 }, { rough: 0.01, chip: 0.03, cell: 2, sides: [0, 2, 3, 4, 5] });
      for (let piece = 0; piece < 3; piece += 1) {
        addPicture(tiles, wall, place, 2 + piece * 1.9, 0.37, 0.78, 1.86, pierced, { colour: [96, 140, 122], kind: 0, moss: 0 });
      }
    }
    // Carved wooden posts between them.
    for (let post = 0; post < 2; post += 1) {
      const place = side * (-3.6 - post * 2.6);
      addBlock(heap, wall, [place - 0.42, -0.3, -0.2], [place + 0.42, tall, 0.1], { colour: [96, 66, 44], kind: KIND.wood, moss: 0.05, shade: 0.7 }, { rough: 0.01, chip: 0.02, cell: 3, sides: [0, 2, 3] });
    }
  }
  // The red wall at the back, with a dark door frame before it.
  addBlock(heap, frame, [-3.7, base - 0.3, back - 0.4], [3.7, base + tall, back], { colour: [128, 34, 30], kind: KIND.concrete, moss: 0.03, shade: 0.8 }, { rough: 0.02, chip: 0.02, cell: 3, sides: [0] });
  addBlock(heap, frame, [-1.9, base - 0.3, back - 0.05], [-1.55, base + 6.4, back + 0.25], { ...PANEL, shade: 0.5 }, { cell: 4, sides: [0, 2, 3] });
  addBlock(heap, frame, [1.55, base - 0.3, back - 0.05], [1.9, base + 6.4, back + 0.25], { ...PANEL, shade: 0.5 }, { cell: 4, sides: [0, 2, 3] });
  // Wild grass all over its floor, thick at the walls.
  for (let tuft = 0; tuft < builder.count(80, 0.7, 0.4); tuft += 1) {
    const side = builder.random() * 2 - 1;
    const across = Math.sign(side) * Math.pow(Math.abs(side), 0.6) * 2.8;
    addTuft(builder, "terrace", frame.at(across, base - 0.03, 0.6 - 8 * builder.random()), 0.4 + 0.5 * Math.abs(side), [LEAVES.grass, LEAVES.grass, LEAVES.grass, LEAVES.fern][tuft % 4], 3, 0.9);
  }
}

// Courses of moulded stone along an edge of the terrace, one over the other, with
// a band of small triangles. `edge` is a frame whose z looks out of the edge.
function addMouldedRim(builder, edge, from, to) {
  const heap = builder.solid("terrace");
  const top = WALL.floor;
  for (const [low, high, out, look] of [[-1.9, -1.45, 0.1, CARVED], [-1.46, -1.2, 0.26, PALE], [-1.22, -0.8, 0.14, CARVED], [-0.82, -0.58, 0.34, PALE], [-0.6, -0.2, 0.24, CARVED], [-0.22, 0.12, 0.5, PALE]]) {
    addBlock(heap, edge, [from, top + low, -0.5], [to, top + high, out], look, { rough: 0.02, chip: 0.05, cell: 2.4, sides: [0, 2, 3, 4, 5] });
  }
  addUprightSheet(builder.tile("terrace"), edge.at(from, 0, 0.29), edge.at(to, 0, 0.29), top - 0.55, top - 0.24, TILES.band, 1.1, { colour: [170, 176, 158], kind: 0, moss: 0.4 });
}

// The terrace before the porch, laid with worn mosaic, and the mossy bank that
// the wall stands on over the court.
function addTerraceFloor(builder, frame) {
  const heap = builder.solid("terrace");
  builder.floor("terrace", () => {
    addBlock(heap, frame, [-8, -1, -1.4], [15.8, WALL.floor, 4.4], STONE, { rough: 0.02, chip: 0.03, cell: 3 });
  });
  addMouldedRim(builder, frame.inner(0, 0, 4.4), -8.2, -5.1);
  addMouldedRim(builder, frame.inner(0, 0, 4.4), 5.1, 15.9);
  addMouldedRim(builder, frame.inner(-8, 0, 0, -Math.PI / 2), -1, 4.6);
  const mosaic = TILES.mosaic;
  for (let column = 0; column < 8; column += 1) {
    const across = -6.4 + column * 3;
    addGrid(builder.tile("terrace"), 1, 1, (shareX, shareY) => { return frame.at(across + (shareX - 0.5) * 2.96, WALL.floor + 0.06, 2.65 + (0.5 - shareY) * 2.8); }, { colour: [226, 230, 226], kind: 0, moss: 0.34 }, [mosaic[0], mosaic[3], mosaic[2], mosaic[1]]);
  }
  // Blocks of stone with a clipped hedge on them, along the foot of the wall.
  builder.floor("terrace", () => {
    for (let block = 0; block < 11; block += 1) {
      const from = -8.2 - (block + 1) * 2.9;
      const high = WALL.floor - 0.25 - 0.3 * ((block * 0.37) % 1);
      addBlock(heap, frame, [from, 2, -1.4], [from + 2.9, high, 1.6 + 0.5 * ((block * 0.61) % 1)], { ...CARVED, moss: 0.95 }, { rough: 0.16, chip: 0.2, cell: 1.2 });
    }
  });
  for (let hedge = 0; hedge < builder.count(26, 0.8, 0.6); hedge += 1) {
    const across = -8.8 - (hedge / builder.count(26, 0.8, 0.6)) * 30;
    addBush(builder, "terrace", frame.at(across, WALL.floor - 0.35, 1.35), 0.95, LEAVES.clump, { cards: 8, squash: 0.8 });
  }
  addCurtain(builder, "terrace", frame.at(-39, WALL.floor - 0.2, 2), frame.at(-9, WALL.floor - 0.2, 2), 1.6, frame.way(0, 0, 1), { share: 0.7, wide: 1.6 });
}

// The stairs down to the garden between broad sloped flanks of stone, each with a
// fluted green channel in it.
function addStairs(builder, frame) {
  const heap = builder.solid("terrace");
  const count = 23;
  const low = 1.35;
  const start = 4.3;
  const deep = 11;
  const half = 3.35;
  builder.floor("terrace", () => {
    for (let step = 0; step < count; step += 1) {
      const top = WALL.floor - ((step + 1) * (WALL.floor - low)) / (count + 1);
      const from = start + (step * deep) / count;
      addBlock(heap, frame, [-half, top - 0.9, from], [half, top, from + deep / count + 0.05], { colour: [150, 166, 162], kind: KIND.concrete, moss: 0.3 }, { rough: 0.015, chip: 0.05, cell: 2.6, sides: [4] });
      addBlock(heap, frame, [-half, top - 0.9, from], [half, top, from + deep / count + 0.05], { colour: [84, 100, 102], kind: KIND.concrete, moss: 0.4 }, { rough: 0.015, chip: 0.05, cell: 2.6, sides: [0] });
      // A rounded nose on each step.
      const ends = [-half, 0, half].map((across) => { return frame.at(across, top - 0.05, from + deep / count + 0.05); });
      addStem(heap, ends.map((end) => { return [end[0], end[1], end[2], 0.055]; }), 5, PALE, 0.1);
    }
    for (const side of [-1, 1]) {
      // The flank's cut from side to side: [across, how far over the steps].
      const cut = [[0, -1.2], [0, 0.42], [0.42, 0.42], [0.46, 0.24], [0.62, 0.24], [0.66, 0.34], [0.82, 0.34], [0.86, 0.24], [1.02, 0.24], [1.06, 0.34], [1.22, 0.34], [1.26, 0.24], [1.42, 0.24], [1.46, 0.42], [1.86, 0.42], [1.86, -3.6]];
      // Which point of the cut a share of the way across is, so that both flanks
      // show their outside.
      const pointAt = (across) => {
        if (side === 1) {
          return cut[Math.round((1 - across) * (cut.length - 1))];
        }
        return cut[Math.round(across * (cut.length - 1))];
      };
      addGrid(heap, cut.length - 1, 6, (across, along) => {
        const [place, up] = pointAt(across);
        const drop = (WALL.floor - low) * along;
        return frame.at(side * (half + place), Math.max(0.4, WALL.floor - drop + up), start - 0.3 + (deep + 0.6) * along);
      }, (across) => {
        const [place] = pointAt(across);
        if (place > 0.44 && place < 1.44) {
          return { colour: [66, 112, 74], kind: KIND.concrete, moss: 0.6 };
        }
        return PALE;
      });
      addBlock(heap, frame, [side * (half + 0.93) - 1.1, 0.4, start + deep], [side * (half + 0.93) + 1.1, low + 1, start + deep + 2], CARVED, { chip: 0.06, cell: 1.2 });
      addBlock(heap, frame, [side * (half + 0.93) - 1.2, low + 0.98, start + deep - 0.1], [side * (half + 0.93) + 1.2, low + 1.2, start + deep + 2.1], PALE, { chip: 0.05, cell: 1.2 });
    }
  });
  for (const side of [-1, 1]) {
    for (const [off, out, cell] of [[-0.4, 0.7, LEAVES.lilac], [0.5, 1.2, LEAVES.lilac], [0, 1, LEAVES.clump]]) {
      addBush(builder, "terrace", frame.at(side * (half + 0.93) + off, low + 1.05, start + deep + out), 1, cell, { cards: 12 });
    }
  }
  // What grows over the terrace's edge.
  for (const [from, to] of [[-8, -5.4], [5.4, 15.4]]) {
    addCurtain(builder, "terrace", frame.at(from, WALL.floor + 0.14, 4.95), frame.at(to, WALL.floor + 0.14, 4.95), 2.6, frame.way(0, 0, 1), { share: 0.66, wide: 1.5 });
    for (let across = from + 0.8; across < to; across += 1.7) {
      addBush(builder, "terrace", frame.at(across, WALL.floor + 0.02, 4.55), 0.5 + 0.3 * builder.random(), [LEAVES.fern, LEAVES.blue, LEAVES.clump][Math.round(across + 20) % 3], { cards: 7 });
    }
    addWallIvy(builder, "terrace", frame, [from, 1], [to, WALL.floor - 1.8], 4.46, 0.7, 0.8);
  }
  // A strip of grass with white flowers at the fall's end.
  for (const [across, out] of [[12.4, 2.2], [13.8, 3.2], [14.6, 1.6], [11.4, 3.4], [15, 3]]) {
    addTuft(builder, "terrace", frame.at(across, WALL.floor + 0.04, out), 0.55, LEAVES.grass, 3);
  }
}

// The ivy on the great wall, the rail on its top and what hangs over it.
function addWallGreen(builder, frame) {
  const right = WALL_FALL.along - WALL_FALL.halfWide - 0.5;
  addCurtain(builder, "terrace", frame.at(WALL.left, WALL.top + 0.1, 0.75), frame.at(-8.4, WALL.top + 0.1, 0.75), 6, frame.way(0, 0, 1), { share: 0.72, wide: 2.1 });
  addCurtain(builder, "terrace", frame.at(8.4, WALL.top + 0.1, 0.75), frame.at(right, WALL.top + 0.1, 0.75), 6, frame.way(0, 0, 1), { share: 0.72, wide: 2.1 });
  addCurtain(builder, "terrace", frame.at(-8.2, WALL.top, 1.76), frame.at(8.2, WALL.top, 1.76), 3.2, frame.way(0, 0, 1), { share: 0.5, wide: 1.7 });
  addWallIvy(builder, "terrace", frame, [WALL.left, WALL.floor + 4.6], [-8.2, WALL.top], 0.34, 0.95, 0.85);
  addWallIvy(builder, "terrace", frame, [8, WALL.floor + 4.6], [13, WALL.top], 0.34, 0.8, 0.85);
  addWallIvy(builder, "terrace", frame, [WALL_FALL.along + 2, 1.5], [WALL.right + 0.4, WALL.top], 0.3, 0.7, 0.9);
  addRailing(builder, "terrace", frame.at(WALL.left, WALL.top + 0.02, 0.5), frame.at(-0.2, WALL.top + 0.02, 0.5), 1.25);
  addRailing(builder, "terrace", frame.at(0.2, WALL.top + 0.02, 0.5), frame.at(right, WALL.top + 0.02, 0.5), 1.25);
}

/* ------------------------------------------------------------------ */
/* The upper town                                                       */
/* ------------------------------------------------------------------ */

// A house with a wide roof, windows on all sides and beams under the eaves.
// `options`: { wall (its look), roof, floors, ivy }.
function addHouse(builder, frame, wide, tall, deep, options) {
  const { wall, floors, ivy, pitch = 1.7 } = options;
  const heap = builder.solid("terrace");
  const tiles = builder.tile("terrace");
  builder.floor("terrace", () => {
    addBlock(heap, frame, [-wide / 2, -1.2, -deep / 2], [wide / 2, tall, deep / 2], wall, { rough: 0.05, chip: 0.06, cell: 2.6 });
    // The roof: four slopes that stick out far, with a thick edge.
    const over = 1.15;
    addBlock(heap, frame, [-wide / 2 - over, tall - 0.12, -deep / 2 - over], [wide / 2 + over, tall + 0.14, deep / 2 + over], WOOD, { rough: 0.05, chip: 0.04, cell: 2 });
    addBlock(heap, frame, [-wide / 2 - over, tall + 0.1, -deep / 2 - over], [wide / 2 + over, tall + pitch, deep / 2 + over], ROOF, { rough: 0.08, chip: 0.02, cell: 1.8, taper: 0.62, sides: [0, 1, 2, 3, 4] });
  });
  const floorTall = tall / floors;
  const sides = [frame.inner(0, 0, deep / 2), frame.inner(0, 0, -deep / 2, Math.PI), frame.inner(wide / 2, 0, 0, Math.PI / 2), frame.inner(-wide / 2, 0, 0, -Math.PI / 2)];
  sides.forEach((side, number) => {
    let long = wide;
    if (number > 1) {
      long = deep;
    }
    const count = Math.max(1, Math.round(long / 2.6));
    for (let floor = 0; floor < floors; floor += 1) {
      for (let window = 0; window < count; window += 1) {
        const across = ((window + 0.5) / count - 0.5) * long;
        let cell = TILES.window;
        if (floor === 0 && window % 2 === 0) {
          cell = TILES.arched;
        }
        addPicture(tiles, side, across, floor * floorTall + 0.75, 0.05, 1.35, floorTall * 0.6, cell);
        addBlock(heap, side, [across - 0.85, floor * floorTall + 0.55, 0], [across + 0.85, floor * floorTall + 0.74, 0.3], PALE, { rough: 0.01, chip: 0.03, cell: 2, sides: [0, 4] });
      }
      if (floor > 0) {
        addBlock(heap, side, [-long / 2 - 0.05, floor * floorTall - 0.06, -0.04], [long / 2 + 0.05, floor * floorTall + 0.14, 0.13], WOOD, { rough: 0.03, chip: 0.03, cell: 2.4, sides: [0, 4, 5] });
      }
    }
    for (let beam = 0; beam <= count; beam += 1) {
      const across = (beam / count - 0.5) * long * 0.96;
      addBlock(heap, side, [across - 0.08, tall - 0.75, 0], [across + 0.08, tall - 0.1, 0.85], WOOD, { rough: 0.02, chip: 0.02, cell: 2, sides: [0, 5] });
    }
    addWallIvy(builder, "terrace", side, [-long / 2, 0], [long / 2, tall], 0.06, ivy, 0.95);
    addCurtain(builder, "terrace", side.at(-long / 2 - 0.9, tall + 0.15, 1.1), side.at(long / 2 + 0.9, tall + 0.15, 1.1), 1.7, side.way(0, 0, 1), { share: ivy, wide: 1.4 });
  });
  for (let bush = 0; bush < 3; bush += 1) {
    addBush(builder, "terrace", frame.at((builder.random() - 0.5) * wide, tall + pitch * 0.55, (builder.random() - 0.5) * deep), 1.2, LEAVES.blue, { cards: 9, squash: 0.5 });
  }
}

// A round tower or a hall with a dome and a spire on it.
function addDome(builder, frame, radius, tall, look, glassRing) {
  const heap = builder.solid("terrace-trim");
  const steps = builder.count(24, 0.8, 0.6);
  builder.floor("terrace-trim", () => {
    addTurned(heap, frame, [[radius, -1], [radius, tall * 0.96], [radius + 0.3, tall], [radius + 0.34, tall + 0.4], [radius - 0.1, tall + 0.46]], steps, look, { rough: 0.02 });
    const rows = [];
    for (let row = 0; row <= 8; row += 1) {
      const angle = (row / 8) * Math.PI * 0.5;
      rows.push([Math.cos(angle) * radius * 1.0 + 0.04, tall + 0.4 + Math.sin(angle) * radius * 0.86]);
    }
    addTurned(heap, frame, rows, steps, DOME, { rough: 0.02 });
  });
  const top = tall + 0.4 + radius * 0.86;
  addTurned(heap, frame, [[radius * 0.14, top - 0.1], [radius * 0.2, top + 0.3], [radius * 0.12, top + 0.7], [radius * 0.05, top + 1.1], [0.05, top + 2.6], [0, top + 2.7]], 8, { colour: [96, 92, 84], kind: KIND.metal, moss: 0.1 });
  // Ribs over the dome.
  for (let rib = 0; rib < 10; rib += 1) {
    const angle = (rib / 10) * Math.PI * 2;
    const line = [];
    for (let row = 0; row <= 5; row += 1) {
      const lift = (row / 5) * Math.PI * 0.48;
      const at = frame.at(Math.sin(angle) * (Math.cos(lift) * radius + 0.05), tall + 0.42 + Math.sin(lift) * radius * 0.86, Math.cos(angle) * (Math.cos(lift) * radius + 0.05));
      line.push([at[0], at[1], at[2], 0.09]);
    }
    addStem(heap, line, 4, DOME, 0.1);
  }
  const cell = TILES.window;
  const panes = Math.round(radius * 3);
  for (let pane = 0; pane < panes; pane += 1) {
    addGrid(builder.tile("terrace"), 2, 1, (across, along) => {
      const angle = ((pane + 0.08 + across * 0.84) / panes) * Math.PI * 2;
      return frame.at(Math.sin(angle) * (radius + 0.06), glassRing[0] + along * (glassRing[1] - glassRing[0]), Math.cos(angle) * (radius + 0.06));
    }, { colour: [186, 214, 236], kind: 0, moss: 0.1 }, [cell[0], cell[3], cell[2], cell[1]]);
  }
  for (let part = 0; part < 9; part += 1) {
    const angle = (part / 9) * Math.PI * 2;
    const next = angle + 0.5;
    addCurtain(builder, "terrace", frame.at(Math.sin(angle) * (radius + 0.4), tall + 0.3, Math.cos(angle) * (radius + 0.4)), frame.at(Math.sin(next) * (radius + 0.4), tall + 0.3, Math.cos(next) * (radius + 0.4)), 2.2, frame.way(Math.sin(angle), 0, Math.cos(angle)), { share: 0.6, wide: 1.4 });
  }
}

// A row of round arches with a roof walk, as they stand behind the houses.
function addArcade(builder, frame, count, width, tall) {
  const heap = builder.solid("terrace-trim");
  for (let part = 0; part < count; part += 1) {
    const across = (part + 0.5 - count / 2) * width;
    addArch(heap, frame.inner(across, 0, 0), { half: width * 0.33, spring: tall * 0.42, wide: width / 2, tall, deep: 0.9, steps: 8, look: WHITE, rimLook: PALE, rough: 0.03 });
  }
  addBlock(heap, frame, [(-count * width) / 2 - 0.2, tall - 0.05, -0.7], [(count * width) / 2 + 0.2, tall + 0.35, 0.7], PALE, { rough: 0.04, chip: 0.06, cell: 2 });
  addRailing(builder, "terrace", frame.at((-count * width) / 2, tall + 0.35, 0.5), frame.at((count * width) / 2, tall + 0.35, 0.5), 1);
  addCurtain(builder, "terrace", frame.at((-count * width) / 2, tall + 0.3, 0.75), frame.at((count * width) / 2, tall + 0.3, 0.75), 1.9, frame.way(0, 0, 1), { share: 0.55, wide: 1.5 });
}

// The dark thorny posts that stand here and there.
function addThorn(builder, place, tall, turn) {
  const heap = builder.solid("terrace-trim");
  const look = { colour: [52, 54, 60], kind: KIND.metal, moss: 0.05 };
  const frame = makeFrame(place[0], place[1], place[2], turn);
  // One bent horn of it.
  function horn(points) {
    addStem(heap, points.map(([across, up, out, radius]) => {
      const at = frame.at(across * tall, up * tall, out * tall);
      return [at[0], at[1], at[2], radius * tall];
    }), 6, look, 0.2);
  }
  horn([[0, -0.1, 0, 0.05], [0, 0.5, 0, 0.045], [0.02, 0.78, 0, 0.085], [0, 1, 0, 0.005]]);
  for (const side of [-1, 1]) {
    horn([[side * 0.03, 0.42, 0, 0.03], [side * 0.14, 0.62, 0.02, 0.05], [side * 0.33, 0.78, 0, 0.035], [side * 0.46, 0.72, 0, 0.004]]);
  }
}

// Everything on top of the great wall, after the view from the pillars.
function addUpperTown(builder, frame) {
  const top = WALL.top - 0.1;
  const heap = builder.solid("terrace");
  // The corner house with the neon ring, and a teal one on the left.
  addHouse(builder, frame.inner(9.6, top, -5.6, -0.08), 6.4, 6.6, 6.2, { wall: WHITE, floors: 2, ivy: 0.42 });
  addHouse(builder, frame.inner(-13.4, top, -5.4, 0.06), 7, 6.4, 6, { wall: TEAL, floors: 2, ivy: 0.52 });
  addHouse(builder, frame.inner(-3.6, top, -19.6, 0.1), 7, 5, 6, { wall: TEAL, floors: 2, ivy: 0.35 });
  addHouse(builder, frame.inner(-17, top, -16.4, 0.3), 5.6, 7.4, 5.6, { wall: WHITE, floors: 2, ivy: 0.5 });
  // The pink house on the rock beyond the fall.
  addHouse(builder, frame.inner(WALL.right + 5, top - 2, -8.6, 0.14), 7.4, 4.2, 6, { wall: PINK, floors: 1, ivy: 0.42, pitch: 1.1 });
  addArcade(builder, frame.inner(0.4, top, -10.4), 6, 2.9, 4.4);
  addArcade(builder, frame.inner(18.4, top, -11.4, 0.04), 3, 2.9, 4.4);
  addDome(builder, frame.inner(2, top, -17.4), 3.8, 11, WHITE, [7, 10]);
  addDome(builder, frame.inner(21.4, top, -13.6), 4.2, 6.4, WHITE, [2, 5.4]);
  addDome(builder, frame.inner(-8.6, top, -15.4), 2.1, 4.6, TEAL, [1.6, 3.8]);
  // The neon ring on its bracket at the corner.
  const sign = frame.inner(13.5, top + 2, -1.7);
  addBlock(heap, sign, [-0.16, -2, -0.12], [0.16, 3.2, 0.12], { colour: [70, 58, 56], kind: KIND.metal, moss: 0.05 }, { cell: 2 });
  for (const face of [1, -1]) {
    const neon = TILES.neon;
    addGrid(builder.tile("terrace"), 1, 1, (across, along) => { return sign.at((across - 0.5) * 1.5 * face, 0.5 + along * 2.5, face * 0.2); }, { colour: [230, 230, 230], kind: 0, glow: 1 }, [neon[0], neon[3], neon[2], neon[1]]);
  }
  // Copper balls, planters and blossom trees along the rail.
  for (const [across, out, radius] of [[0.6, -3.4, 0.85], [2.6, -2.6, 0.6], [-1.8, -5, 0.7]]) {
    addBall(builder, "terrace", frame.at(across, top, out), radius, 0);
  }
  for (const [across, out, tall, tone, wide] of [[-19.4, -6.4, 11.6, "pink", 3.6], [15.6, -4, 12.4, "pink", 3.9], [-7, -2.8, 6.8, "pink", 1.9], [4.6, -2.8, 4.4, "orange", 1.5], [-9.2, -2.4, 3.8, "orange", 1.3], [4.4, -8, 6.6, "pink", 2], [24.6, -4.4, 4, "orange", 1.4], [-24, -11, 10.6, "pink", 3.1], [12, -14, 11, "pink", 3.2]]) {
    let foot = top;
    if (across > WALL.right) {
      foot = top - 2.8;
    } else if (across < WALL.left) {
      foot = heightAt(frame.at(across, 0, out)[0], frame.at(across, 0, out)[2]);
    }
    addPlanter(builder, "terrace", frame.at(across, foot, out), [1.5, 0.8, 1.5], WALL.turn, LEAVES.blue, { bushes: 2 });
    addBlossom(builder, "terrace", frame.at(across, foot + 0.6, out), { tall, tone, wide, cards: Math.round(38 + tall * 5) });
  }
  addBunting(builder, "terrace", frame.at(-10, top + 6.2, -3), frame.at(6.6, top + 6.4, -3.4), 1.5);
  addBunting(builder, "terrace", frame.at(12.6, top + 5.2, -3), frame.at(21, top + 5, -12), 1);
  addBunting(builder, "terrace", frame.at(-17, top + 6, -3), [HOUSE.x + 2, HOUSE.floor + 13.6, HOUSE.z - 4], 1.4);
  addThorn(builder, frame.at(25.6, top - 1.6, -5.4), 5, WALL.turn + 0.2);
  addThorn(builder, frame.at(-0.6, top + 9.4, -14.6), 4.4, WALL.turn - 0.3);
}

// The rock with the torn stumps at the right end of the wall.
function addStumpRock(builder, frame) {
  const right = WALL.right;
  for (const [across, height, out, tall, thick, leanX, leanZ] of [[right + 4.6, 14.6, 0.4, 7.4, 1.5, 1.6, 0.4], [right + 11.6, 12, -2.6, 6.6, 1.6, 0.8, 1.4], [right + 9, 8.4, 1.6, 4.6, 1.2, -0.6, 1.2]]) {
    addStump(builder, "terrace", frame.at(across, height, out), tall, thick, [leanX, leanZ]);
  }
  addPine(builder, "terrace", frame.at(right + 13, 12.6, -7), { tall: 8.4, reach: 5, lean: [2, 1], pads: 11, cards: 16 });
  addPine(builder, "terrace", frame.at(right + 17, 11.4, -9), { tall: 7, reach: 4.4, lean: [2, -1], pads: 8 });
  // The flat pine at the end of the terrace.
  addPine(builder, "terrace", frame.at(14.4, WALL.floor, 3.3), { tall: 6.4, reach: 3.4, lean: [1.6, 1], pads: 9, cards: 15 });
  for (const [across, height, out] of [[right + 2.4, 15.4, 0.6], [right + 7.6, 14.2, -2], [right + 13, 12, -4]]) {
    addBush(builder, "terrace", frame.at(across, height, out), 1.8, LEAVES.clump, { cards: 14 });
  }
}

// Builds the wall and the town.
export function addTerrace(builder) {
  const frame = makeFrame(WALL.x, 0, WALL.z, WALL.turn);
  addWallFront(builder, frame);
  addPorch(builder, frame);
  addTerraceFloor(builder, frame);
  addStairs(builder, frame);
  addWallGreen(builder, frame);
  addUpperTown(builder, frame);
  addStumpRock(builder, frame);
}

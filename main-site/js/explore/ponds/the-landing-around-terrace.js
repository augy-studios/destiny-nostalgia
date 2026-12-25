// Explore: the houses of the Landing (see the-landing-around.js): the great wall
// with the red door, its niches and its stairs, the upper town on top of it, and
// the tall house that has grown into the cliff on the left.

import { LEAVES, TILES } from "./the-landing-around-paint.js";
import { HOUSE, WALL, WALL_FALL, heightAt } from "./the-landing-around-plan.js";
import { addBall, addBunting, addIronBridge, addPlanter, addRailing } from "./the-landing-around-garden.js";
import { addBlossom, addBush, addCurtain, addPine, addStump, addTrunk, addWallIvy } from "./the-landing-around-plants.js";
import { KIND, addArch, addBlock, addGrid, addStem, addTurned, addUprightSheet, makeFrame } from "./the-landing-around-shapes.js";

const STONE = { colour: [156, 164, 160], kind: KIND.concrete, moss: 0.42 };
const PALE = { colour: [170, 171, 158], kind: KIND.concrete, moss: 0.35 };
const WHITE = { colour: [206, 202, 188], kind: KIND.plaster, moss: 0.3 };
const TEAL = { colour: [92, 148, 144], kind: KIND.plaster, moss: 0.35 };
const PINK = { colour: [198, 128, 120], kind: KIND.plaster, moss: 0.3 };
const ROOF = { colour: [92, 142, 122], kind: KIND.metal, moss: 0.55 };
const DOME = { colour: [158, 188, 158], kind: KIND.metal, moss: 0.3 };
const WOOD = { colour: [122, 86, 58], kind: KIND.wood, moss: 0.25 };
const DARK = { colour: [74, 66, 62], kind: KIND.wood, moss: 0.1 };
const PLAIN = { colour: [206, 206, 206], kind: 0, moss: 0.3 };

// A picture upright on a wall: `middle` and size in a frame's own axes.
function addPicture(heap, frame, across, up, out, wide, tall, cell, look = PLAIN) {
  addGrid(heap, 1, 1, (shareX, shareY) => { return frame.at(across + (shareX - 0.5) * wide, up + tall * shareY, out); }, look, [cell[0], cell[3], cell[2], cell[1]]);
}

/* ------------------------------------------------------------------ */
/* The great wall                                                       */
/* ------------------------------------------------------------------ */

// The niches with the stone busts, the door and the pillars between them.
function addWallFront(builder, frame) {
  const heap = builder.solid("terrace");
  const tiles = builder.tile("terrace");
  const steps = builder.count(10, 0.8, 0.6);
  // The body of the wall, set back, and the terrace before it.
  builder.floor("terrace", () => {
    addBlock(heap, frame, [WALL.left, -1, -3.4], [WALL_FALL.along - WALL_FALL.halfWide - 0.4, WALL.top, -0.9], STONE, { rough: 0.04, chip: 0.1, cell: 3 });
    addBlock(heap, frame, [WALL_FALL.along + WALL_FALL.halfWide + 0.4, -1, -3.4], [WALL.right + 0.6, WALL.top - 0.3, 0.2], STONE, { rough: 0.05, chip: 0.12, cell: 2.4 });
    addBlock(heap, frame, [WALL_FALL.along - WALL_FALL.halfWide - 0.5, -1, -3.4], [WALL_FALL.along + WALL_FALL.halfWide + 0.5, WALL.top - 0.55, -1.4], STONE, { rough: 0.08, chip: 0.1, cell: 1.4 });
  });
  builder.floor("terrace", () => {
    addBlock(heap, frame, [WALL.left, -1, -1], [15.6, WALL.floor, 4.4], STONE, { rough: 0.05, chip: 0.08, cell: 2.6 });
  });
  const base = WALL.floor;
  const high = WALL.top - base;
  // [middle, half the opening, half the bay, how high it springs, what is in it]
  const bays = [[-17.4, 2.1, 3.4, 3.6, "bust"], [-10.6, 2.1, 3.4, 3.6, "bust"], [0, 2.2, 7.2, 5, "door"], [10.6, 2.1, 3.4, 3.6, "bust"], [15.2, 0.9, 1.2, 4, "dark"]];
  for (const [middle, half, wide, spring, kind] of bays) {
    addArch(heap, frame.inner(middle, base, -0.4), { half, spring, wide, tall: high, deep: 1.3, steps, look: STONE, rimLook: PALE, rough: 0.04 });
    // The ring of worn stones round the arch.
    const ring = [];
    for (let step = 0; step <= 12; step += 1) {
      const angle = Math.PI * (1 - step / 12);
      const at = frame.at(middle + Math.cos(angle) * (half + 0.16), base + spring + Math.sin(angle) * (half + 0.16), 0.3);
      ring.push([at[0], at[1], at[2], 0.2]);
    }
    addStem(heap, ring, 6, PALE, 0.3);
    if (kind === "door") {
      addPicture(tiles, frame, 0, base, -0.86, half * 2.1, 6.7, TILES.door, { ...PLAIN, moss: 0 });
      addPicture(tiles, frame, 0, base + 6.65, -0.84, half * 2.1, 0.9, TILES.band);
    } else {
      addPicture(tiles, frame, middle, base, -0.86, half * 2.1, spring + half + 0.2, TILES.bust);
      if (kind === "bust") {
        // The bust itself, round enough to fly past.
        const bust = frame.inner(middle, base, -0.35);
        const grey = { colour: [138, 150, 152], kind: KIND.concrete, moss: 0.4 };
        addBlock(heap, bust, [-0.7, 0, -0.45], [0.7, 2.1, 0.45], PALE, { chip: 0.06, cell: 1 });
        addTurned(heap, bust, [[1.05, 2.05], [1.08, 2.4], [0.8, 2.75], [0.34, 2.95], [0.3, 3.15], [0.42, 3.4], [0.46, 3.75], [0.34, 4.05], [0, 4.14]], steps + 4, grey, { squash: 0.55, rough: 0.2 });
      }
    }
  }
  // Pillars with patterned tiles beside the door, and stone ones between.
  for (const side of [-1, 1]) {
    for (const across of [3, 4.9]) {
      const column = frame.inner(side * across, base, 0.85);
      addBlock(heap, column, [-0.62, 0, -0.62], [0.62, 0.5, 0.62], PALE, { chip: 0.06, cell: 1 });
      addTurned(heap, column, [[0.42, 0.45], [0.4, 9.2], [0.62, 9.6], [0.66, 10]], builder.count(12, 0.8, 0.7), STONE);
      addBlock(heap, column, [-0.7, 9.9, -0.7], [0.7, 10.5, 0.7], PALE, { chip: 0.07, cell: 1 });
      const cell = TILES.lattice;
      for (let part = 0; part < 6; part += 1) {
        addGrid(tiles, 6, 1, (shareX, shareY) => {
          const angle = (shareX - 0.5) * Math.PI * 1.4;
          return column.at(Math.sin(angle) * 0.47, 0.6 + part * 1.45 + shareY * 1.42, Math.cos(angle) * 0.47);
        }, { colour: [250, 236, 214], kind: 0, moss: 0.1 }, [cell[0], cell[3], cell[2], cell[1]]);
      }
    }
  }
  addBlock(heap, frame, [-7.2, WALL.top - 0.75, -0.9], [7.2, WALL.top - 0.05, 1.7], PALE, { rough: 0.05, chip: 0.1, cell: 1.8 });
  // The ledge along the top.
  addBlock(heap, frame, [WALL.left, WALL.top - 0.42, -1], [WALL_FALL.along - WALL_FALL.halfWide - 0.3, WALL.top + 0.04, 0.72], PALE, { rough: 0.05, chip: 0.1, cell: 2.2 });
  addUprightSheet(tiles, frame.at(-7.2, 0, 1.74), frame.at(7.2, 0, 1.74), WALL.top - 0.66, WALL.top - 0.14, TILES.band, 1.6, PLAIN);
  // Thin struts of old iron that stand before the wall.
  for (const across of [-20.4, -14, -7.4, 7.4, 13.6]) {
    const low = frame.at(across, base, 0.5);
    const top = frame.at(across, WALL.top, 0.62);
    addStem(heap, [[low[0], low[1], low[2], 0.16], [top[0], top[1], top[2], 0.14]], 6, { colour: [118, 124, 122], kind: KIND.metal, moss: 0.5 }, 0.1);
  }
}

// The stairs down to the garden, with a stone rail on both sides, and the lower
// wall of the terrace.
function addStairs(builder, frame) {
  const heap = builder.solid("terrace");
  const count = 16;
  const low = 2.4;
  const deep = 9.6;
  builder.floor("terrace", () => {
    for (let step = 0; step < count; step += 1) {
      const top = WALL.floor - ((step + 1) * (WALL.floor - low)) / (count + 1);
      const from = 4.2 + (step * deep) / count;
      addBlock(heap, frame, [-2.5, top - 1.4, from], [2.5, top, from + deep / count + 0.06], PALE, { rough: 0.02, chip: 0.04, cell: 2.6, sides: [0, 4] });
    }
    for (const side of [-1, 1]) {
      // The rail beside them is a slope of worn stone.
      addGrid(heap, 1, 8, (across, along) => {
        return frame.at(side * 2.5 + (across - 0.5) * 0.9, WALL.floor + 0.85 - (WALL.floor - low) * (1 - along) - 0.14 * Math.sin(along * 20) * 0.2, 4.2 + deep * (1 - along));
      }, PALE);
      for (const face of [-1, 1]) {
        addGrid(heap, 6, 1, (across, along) => {
          let share = across;
          if (face > 0) {
            share = 1 - across;
          }
          return frame.at(side * 2.5 + face * 0.45, 0.4 + along * (WALL.floor + 0.45 - (WALL.floor - low) * share), 4.2 + deep * share);
        }, STONE);
      }
      addBlock(heap, frame, [side * 2.5 - 0.7, 0.6, 4.2 + deep - 0.2], [side * 2.5 + 0.7, low + 1.5, 4.2 + deep + 1.2], STONE, { chip: 0.08, cell: 1 });
    }
  });
  for (const side of [-1, 1]) {
    addBush(builder, "terrace", frame.at(side * 2.5, low + 1.45, 4.7 + deep), 0.8, LEAVES.clump, { cards: 12 });
    addCurtain(builder, "terrace", frame.at(side * 3, WALL.floor + 0.6, 5), frame.at(side * 3, low + 0.7, 4.2 + deep), 1.5, frame.way(side, 0, 0), { share: 0.6, wide: 1.1 });
  }
  // The terrace's edge: a rail, urns and ivy.
  for (const [from, to] of [[WALL.left + 0.4, -3.4], [3.4, 15.2]]) {
    addBlock(heap, frame, [from, WALL.floor, 4], [to, WALL.floor + 0.5, 4.5], PALE, { rough: 0.04, chip: 0.08, cell: 1.8 });
    addCurtain(builder, "terrace", frame.at(from, WALL.floor + 0.5, 4.5), frame.at(to, WALL.floor + 0.5, 4.5), 2.8, frame.way(0, 0, 1), { share: 0.75, wide: 1.6 });
    for (let across = from + 1.4; across < to; across += 2.8) {
      addBush(builder, "terrace", frame.at(across, WALL.floor + 0.45, 4.1), 0.7 + 0.4 * builder.random(), LEAVES.blue, { cards: 9 });
    }
    addWallIvy(builder, "terrace", frame, [from, 1.2], [to, WALL.floor], 4.42, 0.55, 0.9);
  }
}

// The ivy on the great wall, the rail on its top and what hangs over it.
function addWallGreen(builder, frame) {
  const right = WALL_FALL.along - WALL_FALL.halfWide - 0.5;
  addCurtain(builder, "terrace", frame.at(WALL.left, WALL.top + 0.1, 0.75), frame.at(-2.6, WALL.top + 0.1, 0.75), 5.2, frame.way(0, 0, 1), { share: 0.72, wide: 2.1 });
  addCurtain(builder, "terrace", frame.at(2.6, WALL.top + 0.1, 0.75), frame.at(right, WALL.top + 0.1, 0.75), 5.4, frame.way(0, 0, 1), { share: 0.72, wide: 2.1 });
  addCurtain(builder, "terrace", frame.at(-7.2, WALL.top, 1.76), frame.at(7.2, WALL.top, 1.76), 2.6, frame.way(0, 0, 1), { share: 0.5, wide: 1.7 });
  addWallIvy(builder, "terrace", frame, [WALL.left, WALL.floor], [-7.6, WALL.top], 0.28, 0.62, 0.85);
  addWallIvy(builder, "terrace", frame, [7.6, WALL.floor], [right, WALL.top], 0.28, 0.6, 0.85);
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
  const heap = builder.solid("terrace");
  const steps = builder.count(24, 0.8, 0.6);
  builder.floor("terrace", () => {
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
  const heap = builder.solid("terrace");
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
  const heap = builder.solid("terrace");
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
  addHouse(builder, frame.inner(WALL.right + 5, 15.3, -8.6, 0.14), 7.4, 4.2, 6, { wall: PINK, floors: 1, ivy: 0.42, pitch: 1.1 });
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
      foot = 14.5;
    } else if (across < WALL.left) {
      foot = heightAt(frame.at(across, 0, out)[0], frame.at(across, 0, out)[2]);
    }
    addPlanter(builder, "terrace", frame.at(across, foot, out), [1.5, 0.8, 1.5], WALL.turn, LEAVES.blue, { bushes: 2 });
    addBlossom(builder, "terrace", frame.at(across, foot + 0.6, out), { tall, tone, wide, cards: Math.round(38 + tall * 5) });
  }
  addBunting(builder, "terrace", frame.at(-10, top + 6.2, -3), frame.at(6.6, top + 6.4, -3.4), 1.5);
  addBunting(builder, "terrace", frame.at(12.6, top + 5.2, -3), frame.at(21, top + 5, -12), 1);
  addBunting(builder, "terrace", frame.at(-17, top + 6, -3), [HOUSE.x + 2, 20, HOUSE.z - 4], 1.4);
  addThorn(builder, frame.at(25.6, 15.7, -5.4), 5, WALL.turn + 0.2);
  addThorn(builder, frame.at(-0.6, top + 9.4, -14.6), 4.4, WALL.turn - 0.3);
}

// The rock with the torn stumps at the right end of the wall.
function addStumpRock(builder, frame) {
  for (const [across, height, out, tall, thick, leanX, leanZ] of [[WALL.right + 4.6, 11.8, 0.4, 7.4, 1.5, 1.6, 0.4], [WALL.right + 11.6, 9.4, -2.6, 6.6, 1.6, 0.8, 1.4], [WALL.right + 9, 6.6, 1.6, 4.6, 1.2, -0.6, 1.2]]) {
    addStump(builder, "terrace", frame.at(across, height, out), tall, thick, [leanX, leanZ]);
  }
  addPine(builder, "terrace", frame.at(WALL.right + 13, 11, -7), { tall: 8.4, reach: 5, lean: [2, 1], pads: 11, cards: 16 });
  addPine(builder, "terrace", frame.at(WALL.right + 17, 10.4, -9), { tall: 7, reach: 4.4, lean: [2, -1], pads: 8 });
  addPine(builder, "terrace", frame.at(WALL.right - 3.4, 2, 7), { tall: 4.4, reach: 2.8, lean: [1, 1], pads: 6 });
  for (const [across, height, out] of [[WALL.right + 2.4, 13, 0.6], [WALL.right + 7.6, 11.8, -2], [WALL.right + 13, 10.4, -4]]) {
    addBush(builder, "terrace", frame.at(across, height, out), 1.8, LEAVES.clump, { cards: 14 });
  }
}

/* ------------------------------------------------------------------ */
/* The house in the cliff                                               */
/* ------------------------------------------------------------------ */

// Four floors of teal and white plaster between two great trunks, with
// balconies, wooden screens and solar panels.
function addCliffHouse(builder) {
  const heap = builder.solid("house");
  const tiles = builder.tile("house");
  const base = heightAt(HOUSE.x + 5, HOUSE.z + 4);
  const frame = makeFrame(HOUSE.x, base, HOUSE.z, HOUSE.turn);
  const floorTall = 4.3;
  const half = 5.4;
  const looks = [STONE, TEAL, WHITE, TEAL];
  builder.floor("house", () => {
    looks.forEach((look, floor) => {
      // Each floor sits a little askew on the one below.
      const shift = [0, 0.35, -0.3, 0.2][floor];
      addBlock(heap, frame, [-half + shift, floor * floorTall - 1.2, -4.6], [half + shift, (floor + 1) * floorTall, 4 + shift * 0.6], look, { rough: 0.07, chip: 0.08, cell: 2 });
    });
    addBlock(heap, frame, [-half - 0.7, 4 * floorTall - 0.1, -5.2], [half + 0.8, 4 * floorTall + 0.4, 5], WOOD, { rough: 0.08, chip: 0.08, cell: 2 });
    addBlock(heap, frame, [-half - 0.5, 4 * floorTall + 0.36, -5], [half + 0.6, 4 * floorTall + 1.1, 4.8], ROOF, { rough: 0.1, chip: 0.05, cell: 2, taper: 0.2 });
  });
  for (let floor = 0; floor < 4; floor += 1) {
    const low = floor * floorTall;
    const front = [4, 4.21, 3.82, 4.12][floor];
    for (let window = 0; window < 4; window += 1) {
      const across = -4 + window * 2.65;
      let cell = TILES.window;
      if (floor === 0 || (floor === 2 && window === 1)) {
        cell = TILES.arched;
      }
      if (floor === 1 && window === 3) {
        cell = TILES.lattice;
      }
      addPicture(tiles, frame, across, low + 0.9, front + 0.06, 1.7, 2.6, cell);
      addBlock(heap, frame, [across - 1, low + 0.66, front - 0.1], [across + 1, low + 0.88, front + 0.34], PALE, { rough: 0.02, chip: 0.04, cell: 2 });
    }
    for (const [side, turn] of [[1, Math.PI / 2], [-1, -Math.PI / 2]]) {
      const wall = frame.inner(side * (half + side * [0, 0.35, -0.3, 0.2][floor]), low, 0, turn);
      for (const across of [-2.4, 1.2]) {
        addPicture(tiles, wall, across, 0.9, 0.06, 1.7, 2.6, TILES.window);
        addBlock(heap, wall, [across - 1, 0.66, -0.1], [across + 1, 0.88, 0.34], PALE, { rough: 0.02, chip: 0.04, cell: 2 });
      }
    }
    // Balconies with iron rails; the lowest is a wooden porch with screens.
    if (floor > 0) {
      const wide = [0, 4.6, 5.2, 4.2][floor];
      const across = [0, 1, -0.6, 0.8][floor];
      builder.floor("house", () => {
        addBlock(heap, frame, [across - wide, low - 0.22, front - 0.2], [across + wide, low + 0.04, front + 1.7], WOOD, { rough: 0.04, chip: 0.04, cell: 1.6 });
      });
      addRailing(builder, "house", frame.at(across - wide, low, front + 1.62), frame.at(across + wide, low, front + 1.62), 1.05);
      addRailing(builder, "house", frame.at(across + wide, low, front + 1.62), frame.at(across + wide, low, front), 1.05);
      addRailing(builder, "house", frame.at(across - wide, low, front), frame.at(across - wide, low, front + 1.62), 1.05);
      addCurtain(builder, "house", frame.at(across - wide, low + 0.1, front + 1.75), frame.at(across + wide, low + 0.1, front + 1.75), 2.6, frame.way(0, 0, 1), { share: 0.62, wide: 1.5 });
      for (const post of [-1, 1]) {
        const foot = frame.at(across + post * (wide - 0.4), low - 0.1, front + 1.5);
        const wall = frame.at(across + post * (wide - 0.4), low - 1.7, front);
        addStem(heap, [[foot[0], foot[1], foot[2], 0.09], [wall[0], wall[1], wall[2], 0.09]], 5, WOOD, 0.1);
      }
    }
    addWallIvy(builder, "house", frame, [-half, low], [half, low + floorTall], front + 0.05, 0.34, 0.9);
    for (const [side, turn] of [[1, Math.PI / 2], [-1, -Math.PI / 2]]) {
      addWallIvy(builder, "house", frame.inner(side * (half + 0.25), low, 0, turn), [-4, 0], [4.4, floorTall], 0.05, 0.62, 0.9);
    }
  }
  // Wooden screens round the foot, toward the garden.
  const corner = frame.inner(half + 1.4, 0, 2.4, 0.3);
  for (const [from, to] of [[[-2.6, 2.6], [2.4, 2.6]], [[2.4, 2.6], [2.4, -2.6]]]) {
    addUprightSheet(tiles, corner.at(from[0], 0, from[1]), corner.at(to[0], 0, to[1]), -0.4, 5.2, TILES.lattice, 2.6, PLAIN);
    addCurtain(builder, "house", corner.at(from[0], 5.3, from[1] + 0.1), corner.at(to[0], 5.3, to[1]), 3.2, corner.way(0.5, 0, 0.7), { share: 0.8, wide: 1.5 });
  }
  builder.floor("house", () => {
    addBlock(heap, corner, [-2.7, 5.1, -2.7], [2.6, 5.42, 2.75], WOOD, { rough: 0.04, chip: 0.04, cell: 1.6 });
  });
  for (const [across, out] of [[2.4, 2.6], [2.4, -2.5], [-2.5, 2.6]]) {
    addBlock(heap, corner, [across - 0.13, -0.8, out - 0.13], [across + 0.13, 5.2, out + 0.13], WOOD, { rough: 0.02, chip: 0.03, cell: 2 });
  }
  addRailing(builder, "house", corner.at(-2.6, 5.4, 2.6), corner.at(2.4, 5.4, 2.6), 1.05);
  addRailing(builder, "house", corner.at(2.4, 5.4, 2.6), corner.at(2.4, 5.4, -2.6), 1.05);
  // Solar panels, askew on the roof, and a small hut.
  for (const [across, out, turn] of [[-3.6, 1.8, 0.1], [-1.4, 2.2, -0.05], [0.9, 1.8, 0.16], [3.2, 2.1, -0.1]]) {
    const panel = frame.inner(across, 4 * floorTall + 1.1, out, turn);
    const cell = TILES.panel;
    addGrid(tiles, 1, 1, (shareX, shareY) => { return panel.at((shareX - 0.5) * 1.9, 0.35 + shareY * 1.5, 0.9 - shareY * 1.3); }, { colour: [226, 226, 226], kind: 0 }, [cell[0], cell[3], cell[2], cell[1]]);
    addBlock(heap, panel, [-0.8, -0.2, -0.5], [0.8, 0.3, 0.7], DARK, { rough: 0.02, chip: 0.03, cell: 2 });
  }
  addBlock(heap, frame, [-4.4, 4 * floorTall + 0.8, -3.8], [-0.6, 4 * floorTall + 3.4, -0.8], WHITE, { rough: 0.05, chip: 0.06, cell: 1.6 });
  addBlock(heap, frame, [-4.8, 4 * floorTall + 3.3, -4.2], [-0.2, 4 * floorTall + 3.7, -0.4], ROOF, { rough: 0.05, chip: 0.04, cell: 1.6 });
  addCurtain(builder, "house", frame.at(-half - 0.6, 4 * floorTall + 0.4, 5.1), frame.at(half + 0.8, 4 * floorTall + 0.4, 5.1), 3, frame.way(0, 0, 1), { share: 0.72, wide: 1.7 });
  for (let bush = 0; bush < 6; bush += 1) {
    addBush(builder, "house", frame.at(-5 + bush * 2, 4 * floorTall + 0.9, 3.4 - (bush % 3) * 2.4), 1.2 + 0.4 * builder.random(), [LEAVES.clump, LEAVES.blue][bush % 2], { cards: 11, squash: 0.6 });
  }
  // The great trunks: one before the corner toward the garden, two behind.
  function own(across, up, out, radius) {
    const at = frame.at(across, up, out);
    return [at[0], at[1], at[2], radius];
  }
  addTrunk(builder, "house", [own(4.4, -2, 8.6, 2.1), own(4.2, 3, 7.4, 1.5), own(5, 9, 6.4, 1.25), own(6.2, 14, 6.2, 1.15), own(7.4, 18, 6.4, 0.8), own(8.8, 20.4, 7.2, 0.42), own(9.6, 22, 7.8, 0.1)]);
  addTrunk(builder, "house", [own(-7.4, -2, 5, 2), own(-7, 5, 4.4, 1.5), own(-7.8, 12, 3.8, 1.3), own(-8.6, 18, 4.4, 1), own(-9.8, 21.6, 4.8, 0.6), own(-10.8, 25, 5.4, 0.1)]);
  addTrunk(builder, "house", [own(6.4, 6, 6.4, 0.7), own(4, 9, 5.6, 0.5), own(1.4, 13, 5.4, 0.42), own(-1.6, 17.6, 5.2, 0.3)]);
  for (let root = 0; root < 5; root += 1) {
    const angle = root * 0.9 - 0.7;
    addTrunk(builder, "house", [own(4.4, 0.6, 8.4, 0.9), own(4.4 + Math.sin(angle) * 2.6, -0.3, 8.6 + Math.cos(angle) * 2.4, 0.55), own(4.4 + Math.sin(angle) * 5, -1.8, 8.8 + Math.cos(angle) * 4.6, 0.25)]);
  }
  addPine(builder, "house", frame.at(7.9, 18.6, 6.7), { tall: 5.4, reach: 5, lean: [3, 1.6], pads: 14, cards: 17, thick: 0.075 });
  addPine(builder, "house", frame.at(-9.2, 20, 4.6), { tall: 7, reach: 5.4, lean: [-1, 3], pads: 14, cards: 16, thick: 0.075 });
  // The planter before the house with its orange tree, and one higher up.
  const box = makeFrame(-27.4, 0, -43, 0.6);
  const ground = heightAt(-27.4, -43);
  addPlanter(builder, "house", box.at(0, ground, 0), [4.2, 3.4, 3.4], 0.6, LEAVES.clump, { bushes: 6 });
  addPlanter(builder, "house", box.at(-0.6, ground + 3, -0.4), [2.4, 1.3, 2.2], 0.6, LEAVES.lilac, { bushes: 3 });
  addBlossom(builder, "house", box.at(-0.6, ground + 4, -0.4), { tall: 6.6, tone: "orange", wide: 2.3, cards: 90 });
  addBlossom(builder, "house", frame.at(-6.8, 13.6, 6.4), { tall: 6, tone: "orange", wide: 2.2, cards: 76 });
  addTrunk(builder, "house", [own(-7.6, 10, 4.6, 0.5), own(-7.2, 12.4, 5.8, 0.36), own(-6.8, 13.9, 6.4, 0.22)]);
  // The iron footbridge from the roof to the terrace.
  const wall = makeFrame(WALL.x, 0, WALL.z, WALL.turn);
  addIronBridge(builder, "house", frame.at(-2.6, 4 * floorTall + 0.6, -5), wall.at(WALL.left + 3, WALL.top + 0.1, -2.2), 1.7, 0.4);
}

// Builds the wall, the town and the house in the cliff.
export function addTerrace(builder) {
  const frame = makeFrame(WALL.x, 0, WALL.z, WALL.turn);
  addWallFront(builder, frame);
  addStairs(builder, frame);
  addWallGreen(builder, frame);
  addUpperTown(builder, frame);
  addStumpRock(builder, frame);
  addCliffHouse(builder);
}

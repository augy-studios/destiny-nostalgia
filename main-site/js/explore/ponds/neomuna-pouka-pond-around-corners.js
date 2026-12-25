// Explore: the two corners behind the ring in the Hall of Heroes (see
// neomuna-pouka-pond-around.js): the round nook under its domed lip, with the glowing
// ring lamp, the desk of tilted screens and the white couch; and the warm lounge with
// its pale columns, shelves, small lamps and the blue and yellow banner.

import { HALL, LOUNGE, NOOK } from "./neomuna-pouka-pond-around-plan.js";
import { HALL_LOOKS } from "./neomuna-pouka-pond-around-hall.js";
import { KIND, ZONE, fillOutline, frameRound, lookLike, planeOf, roundedOutline, shade } from "./neomuna-pouka-pond-around-shapes.js";

const { HALL_PAINT, WALL_FOOT, GROOVE, TEAL, TEAL_DARK, STONE, STONE_DARK, LAMP_WARM, MAZE } = HALL_LOOKS;
const FULL_TURN = Math.PI * 2;
const SCREEN = { colour: [120, 190, 222], kind: KIND.grain, tile: 2, zone: ZONE.glowing };
const ORANGE_LAMP = { colour: [255, 178, 92], kind: KIND.grain, tile: 6, zone: ZONE.glowing };
const SHELL = lookLike(HALL_PAINT, { colour: [196, 186, 176] });

/* ------------------------------------------------------------------ */
/* The nook                                                             */
/* ------------------------------------------------------------------ */

// One tilted screen on a stand: a slab with a lit face toward the ring.
function addScreen(works, x, z, turn, wide, up) {
  const out = [Math.cos(turn), 0, Math.sin(turn)];
  const across = [-out[2], 0, out[0]];
  const lean = 0.5;
  const plane = planeOf([x, up, z], across, [-out[0] * lean, 0.86, -out[2] * lean], [out[0] * 0.86, lean, out[2] * 0.86]);
  const half = wide / 2;
  const frame = roundedOutline(half, 0.34, 0.06, works.pick(2, 2, 1));
  frameRound(works, plane, frame, [[0.03, -0.05, STONE_DARK], [0.03, 0.02, STONE_DARK], [-0.02, 0.025, STONE_DARK], [-0.02, 0.01, undefined]]);
  fillOutline(works, plane, frame, 0.01, SCREEN);
  fillOutline(works, plane, frame, -0.05, STONE_DARK);
  // Lines of text and a picture on it.
  for (let line = 0; line < works.pick(5, 4, 0); line += 1) {
    const long = half * (0.3 + works.random() * 0.6);
    const high = 0.2 - line * 0.09;
    works.flat([plane.at(-half * 0.8, high, 0.015), plane.at(-half * 0.8 + long, high, 0.015), plane.at(-half * 0.8 + long, high + 0.03, 0.015), plane.at(-half * 0.8, high + 0.03, 0.015)], lookLike(SCREEN, { colour: [226, 248, 255] }));
  }
  works.bar([[x - out[0] * 0.05, up - 0.05, z - out[2] * 0.05], [x - out[0] * 0.2, up - 0.35, z - out[2] * 0.2], [x - out[0] * 0.15, up - 0.72, z - out[2] * 0.15]], 0.05, 0.07, works.pick(4, 3, 1), works.pick(6, 5, 3), STONE_DARK);
}

// A shallow stone bowl or a round cushion, as they stand between the nook and the ring.
function addBowl(works, x, z, radius) {
  works.pot([x, 0.04, z], [
    [radius * 0.55, 0, STONE], [radius * 0.62, 0.06, STONE], [radius, 0.26, STONE], [radius, 0.32, STONE], [radius * 0.93, 0.33, STONE], [radius * 0.7, 0.2, lookLike(STONE, { colour: [120, 112, 122] })], [0.02, 0.18, undefined],
  ], works.pick(22, 11, 7));
}

// The nook: a curved wall in the corner, a dome with a deep lip over it, and what is in it.
function addNook(works) {
  works.use("corners");
  const middle = [NOOK.x, 0, NOOK.z];
  const sides = works.pick(48, 24, 11);
  // The side toward the ring is open: the wall goes round from one side to the other.
  const arc = [-0.36, 3.72];
  const inside = lookLike(HALL_PAINT, { colour: [116, 104, 96] });
  const insideDark = lookLike(HALL_PAINT, { colour: [62, 56, 56] });
  works.pot(middle, [
    [6.72, 0, WALL_FOOT], [6.72, 0.5, WALL_FOOT], [6.8, 0.56, inside], [6.8, 2.5, insideDark], [6.76, 2.6, insideDark], [6.76, 2.72, inside], [6.8, 2.8, inside], [6.8, 4.6, TEAL_DARK], [6.6, 4.8, TEAL_DARK], [6.6, 5.2, undefined],
  ], sides, arc, true);
  // Upright ribs on the wall, and panels between them.
  for (let rib = 0; rib < 9; rib += 1) {
    const turn = arc[0] + ((rib + 0.5) / 9) * (arc[1] - arc[0]);
    const out = [Math.cos(turn), Math.sin(turn)];
    const plane = planeOf([NOOK.x + out[0] * 6.78, 0, NOOK.z + out[1] * 6.78], [-out[1], 0, out[0]], [0, 1, 0], [-out[0], 0, -out[1]]);
    works.bar([plane.at(0, 0.4, 0), plane.at(0, 2.5, 0.05), plane.at(0, 4.9, 0.3)], 0.09, 0.07, works.pick(3, 3, 1), works.pick(6, 5, 3), STONE_DARK);
    if (rib % 2 === 0 && rib !== 4) {
      const outline = roundedOutline(0.72, 0.62, 0.14, 2).map((place) => { return [place[0] + 1.1, 3.6 + place[1]]; });
      frameRound(works, plane, outline, [[0.06, 0, STONE_DARK], [0.05, 0.06, STONE_DARK], [0, 0.05, undefined]]);
      fillOutline(works, plane, outline, 0.03, insideDark);
    }
  }
  // The dome: dark underneath, with a thick teal lip toward the hall.
  works.pot(middle, [
    [0.02, 6.9, inside], [2.4, 6.72, insideDark], [2.5, 6.6, inside], [4.6, 6.1, insideDark], [4.7, 5.98, inside], [6.7, 5.2, TEAL_DARK], [7.1, 5.12, TEAL_DARK], [7.35, 5.3, TEAL], [7.4, 5.75, TEAL], [7.3, 5.95, TEAL_DARK], [7.0, 6.05, WALL_FOOT], [6.6, 7.4, WALL_FOOT], [5.0, 8.6, WALL_FOOT], [3.4, 9.98, undefined],
  ], works.pick(48, 28, 15));
  // A stout post closes each end of the wall.
  for (const turn of arc) {
    works.pot([NOOK.x + Math.cos(turn) * 6.75, 0, NOOK.z + Math.sin(turn) * 6.75], [[0.42, 0, WALL_FOOT], [0.42, 0.5, TEAL_DARK], [0.3, 0.62, TEAL_DARK], [0.3, 4.9, TEAL], [0.44, 5.3, undefined]], works.pick(18, 11, 6));
  }
  // The glowing ring lamp on three wires.
  const lamp = [NOOK.x, 4.15, NOOK.z + 0.2];
  works.pot(lamp, [[1.1, -0.05, ORANGE_LAMP], [1.16, 0, ORANGE_LAMP], [1.1, 0.05, ORANGE_LAMP], [1.02, 0.05, ORANGE_LAMP], [0.97, 0, ORANGE_LAMP], [1.02, -0.05, ORANGE_LAMP], [1.1, -0.05, undefined]], works.pick(40, 24, 14));
  for (let wire = 0; wire < 3; wire += 1) {
    const turn = (wire / 3) * FULL_TURN + 0.5;
    works.bar([[lamp[0] + Math.cos(turn) * 1.06, lamp[1], lamp[2] + Math.sin(turn) * 1.06], [lamp[0] + Math.cos(turn) * 0.5, 5.6, lamp[2] + Math.sin(turn) * 0.5], [lamp[0], 6.85, lamp[2]]], 0.012, 0.012, 2, 3, GROOVE);
  }
  // The panel at the back with a diamond in it, like an X of bright lines.
  const behind = planeOf([NOOK.x, 0, NOOK.z + 6.62], [-1, 0, 0], [0, 1, 0], [0, 0, -1]);
  works.box([NOOK.x - 2.1, 0.5, NOOK.z + 6.6], [NOOK.x + 2.1, 4.7, NOOK.z + 6.8], insideDark, 0.05);
  const pale = lookLike(HALL_PAINT, { colour: [214, 176, 132] });
  for (const [reach, wide] of [[1.55, 0.05], [1.1, 0.035]]) {
    const diamond = [[-reach * 1.2, 2.7], [0, 2.7 - reach], [reach * 1.2, 2.7], [0, 2.7 + reach]];
    frameRound(works, behind, diamond, [[wide, 0.02, pale], [wide * 0.7, 0.07, pale], [-wide, 0.07, pale], [-wide, 0.02, undefined]]);
  }
  for (const [fromX, fromY, toX, toY] of [[-2.0, 4.4, -1.0, 3.55], [2.0, 4.4, 1.0, 3.55], [-2.0, 1.0, -1.0, 1.85], [2.0, 1.0, 1.0, 1.85]]) {
    works.bar([behind.at(fromX, fromY, 0.05), behind.at((fromX + toX) / 2, (fromY + toY) / 2, 0.06), behind.at(toX, toY, 0.05)], 0.035, 0.035, 2, 4, pale);
  }
  // A floor of its own, one step up, with a pale edge.
  works.pot(middle, [[6.75, 0.02, STONE], [6.75, 0.17, STONE], [6.68, 0.2, STONE], [6.4, 0.2, lookLike(HALL_PAINT, { colour: [92, 82, 84] })], [3.4, 0.2, GROOVE], [3.34, 0.2, MAZE], [0.02, 0.2, undefined]], sides);
  // The curved desk, with screens on it.
  const desk = lookLike(HALL_PAINT, { colour: [92, 84, 88] });
  const deskArc = [3.5, 5.75];
  works.pot([NOOK.x, 0.2, NOOK.z - 0.3], [
    [2.9, 0, desk], [2.84, 0.14, desk], [2.84, 0.86, STONE], [2.98, 0.94, STONE], [2.98, 1.0, STONE], [2.0, 1.0, STONE], [2.0, 0.9, desk], [2.16, 0.84, desk], [2.16, 0, undefined],
  ], works.pick(26, 18, 11), deskArc);
  for (const turn of deskArc) {
    const out = [Math.cos(turn), Math.sin(turn)];
    works.flat([[NOOK.x + out[0] * 2.1, 0.2, NOOK.z - 0.3 + out[1] * 2.1], [NOOK.x + out[0] * 2.88, 0.2, NOOK.z - 0.3 + out[1] * 2.88], [NOOK.x + out[0] * 2.95, 1.2, NOOK.z - 0.3 + out[1] * 2.95], [NOOK.x + out[0] * 2.03, 1.2, NOOK.z - 0.3 + out[1] * 2.03]], desk);
  }
  for (const [turn, wide] of [[4.05, 0.95], [4.5, 1.1], [4.95, 0.9], [5.35, 0.7]]) {
    addScreen(works, NOOK.x + Math.cos(turn) * 2.45, NOOK.z - 0.3 + Math.sin(turn) * 2.45, turn, wide, 1.82);
  }
  // The white couch along the wall, in three parts, with a leaning back.
  const cloth = lookLike(HALL_PAINT, { colour: [214, 206, 204], tile: 0.9 });
  const couchArcs = [[0.35, 0.95], [1.0, 1.32], [1.95, 2.75]];
  for (const arcPart of couchArcs) {
    works.pot([NOOK.x, 0.2, NOOK.z], [
      [4.9, 0.05, STONE_DARK], [4.9, 0.14, cloth], [4.86, 0.42, cloth], [4.98, 0.52, cloth], [5.7, 0.5, cloth], [5.8, 0.56, cloth], [6.02, 1.14, cloth], [6.16, 1.18, cloth], [6.26, 1.1, cloth], [6.3, 0.05, undefined],
    ], works.pick(14, 9, 5), arcPart);
    for (const turn of arcPart) {
      const out = [Math.cos(turn), Math.sin(turn)];
      const places = [[4.9, 0.05], [4.86, 0.42], [4.98, 0.52], [5.7, 0.5], [6.02, 1.14], [6.16, 1.18], [6.3, 0.05]].map((place) => { return [NOOK.x + out[0] * place[0], 0.2 + place[1], NOOK.z + out[1] * place[0]]; });
      works.flat(places, cloth);
    }
  }
  // Boxes and jars that people left here.
  for (const [x, z, wide, high, turn] of [[5.4, 24.2, 0.7, 0.55, 0.3], [4.9, 25.0, 0.5, 0.4, 1], [5.5, 24.3, 0.4, 0.95, 0.5], [12.6, 23.2, 0.6, 0.5, 0.2]]) {
    works.box([x - wide / 2, 0.18, z - wide / 2], [x + wide / 2, 0.2 + high, z + wide / 2], lookLike(SHELL, { colour: shade([150, 134, 122], 0.7 + works.random() * 0.5) }), 0.04, turn);
  }
  // Bowls and round cushions that lead over to the ring.
  for (const [x, z, radius] of [[12.6, 15.6, 0.95], [14.2, 13.9, 0.62], [13.9, 18.3, 0.8], [11.6, 18.6, 0.6], [14.7, 21.2, 0.72], [10.2, 19.9, 0.5]]) {
    addBowl(works, x, z, radius);
  }
}

/* ------------------------------------------------------------------ */
/* The lounge                                                           */
/* ------------------------------------------------------------------ */

// A tall open shelf with things on its boards, against the back wall.
function addShelf(works, fromX, toX, high) {
  const back = HALL.backZ - 0.05;
  const frame = lookLike(HALL_PAINT, { colour: [112, 100, 82] });
  const deep = 0.62;
  works.box([fromX, 0.05, back - 0.05], [toX, high, back], lookLike(HALL_PAINT, { colour: [70, 62, 52] }));
  for (const x of [fromX, (fromX + toX) / 2, toX]) {
    works.box([x - 0.05, 0.05, back - deep], [x + 0.05, high, back], frame, 0.012);
  }
  const boards = Math.round(high / works.pick(0.6, 0.95, 1.7));
  for (let board = 0; board <= boards; board += 1) {
    const up = 0.12 + (board / boards) * (high - 0.18);
    works.box([fromX, up - 0.03, back - deep], [toX, up + 0.03, back], frame, 0.012);
    if (board === boards || works.detail === 0) {
      continue;
    }
    let x = fromX + 0.16;
    while (x < toX - 0.3) {
      const wide = 0.08 + works.random() * 0.24;
      const tall = 0.12 + works.random() * 0.42;
      const kind = works.random();
      const colour = [[190, 170, 128], [120, 98, 84], [86, 110, 118], [206, 192, 160], [150, 74, 62]][Math.floor(works.random() * 5)];
      const z = back - 0.18 - works.random() * 0.24;
      if (kind < 0.55) {
        works.box([x, up + 0.03, z - 0.1], [x + wide, up + 0.03 + tall, z + 0.12], lookLike(HALL_PAINT, { colour }), 0.01, (works.random() - 0.5) * 0.3);
      } else if (kind < 0.86) {
        const round = wide * 0.5;
        works.pot([x + round, up + 0.03, z], [[round * 0.7, 0, lookLike(HALL_PAINT, { colour })], [round, tall * 0.4, lookLike(HALL_PAINT, { colour })], [round * 0.4, tall * 0.8, lookLike(HALL_PAINT, { colour })], [round * 0.5, tall, undefined]], 7);
      } else {
        works.box([x, up + 0.05, z - 0.05], [x + 0.12, up + 0.2, z + 0.05], LAMP_WARM);
      }
      x += wide + 0.05 + works.random() * works.pick(0.2, 0.36, 0.7);
    }
  }
}

// A pale square column with a recessed face and a lamp behind its edge.
function addPaleColumn(works, x, z, half) {
  const pale = lookLike(HALL_PAINT, { colour: [206, 196, 166] });
  works.box([x - half - 0.1, 0.03, z - half - 0.1], [x + half + 0.1, 0.5, z + half + 0.1], STONE_DARK, 0.05);
  works.box([x - half, 0.5, z - half], [x + half, 9.98, z + half], pale, 0.09);
  if (works.detail === 0) {
    return;
  }
  for (const [out, across] of [[[0, -1], [1, 0]], [[1, 0], [0, 1]], [[-1, 0], [0, 1]]]) {
    const plane = planeOf([x + out[0] * half, 0, z + out[1] * half], [across[0], 0, across[1]], [0, 1, 0], [out[0], 0, out[1]]);
    const outline = roundedOutline(half * 0.62, 3.5, 0.12, 2).map((place) => { return [place[0], 4.6 + place[1]]; });
    frameRound(works, plane, outline, [[0.05, 0.0, STONE_DARK], [0.03, 0.03, pale], [0, 0.035, undefined]]);
    fillOutline(works, plane, outline, 0.02, lookLike(pale, { colour: [180, 170, 142] }));
  }
}

// The hanging banner, dark blue over yellow with worn signs on it. `folds` bend it.
function addBanner(works, x, z, wide, top, foot) {
  const cloth = { colour: [52, 66, 104], kind: KIND.mat, tile: 0.6, zone: ZONE.hall };
  // The colour of the cloth so far across and down.
  function lookAt(columnShare, rowShare) {
    const down = 1 - rowShare;
    const isSign = down > 0.12 && down < 0.42 && Math.abs(columnShare - 0.5) < 0.24 && (Math.floor(down * 40) % 3 !== 0);
    if (down > 0.56 && down < 0.9) {
      return lookLike(cloth, { colour: [232, 178, 66] });
    }
    if (isSign) {
      return lookLike(cloth, { colour: [196, 190, 160] });
    }
    return cloth;
  }
  for (const side of [-1, 1]) {
    works.sheet(works.pick(14, 6, 3), works.pick(30, 14, 8), (columnShare, rowShare) => {
      const fold = Math.sin(columnShare * 14) * 0.035 * (1.3 - rowShare) + Math.sin(columnShare * 5 + 1) * 0.03;
      let ragged = 0;
      if (rowShare === 0) {
        ragged = Math.sin(columnShare * 23) * 0.05 + Math.sin(columnShare * 61) * 0.03;
      }
      return [x + (columnShare - 0.5) * wide, foot + (top - foot) * rowShare + ragged, z + fold + side * 0.006];
    }, (columnShare) => { return [-Math.cos(columnShare * 14) * 0.3 * side, 0, side * 0.95]; }, lookAt);
  }
  works.bar([[x - wide * 0.56, top, z], [x, top + 0.01, z], [x + wide * 0.56, top, z]], 0.035, 0.035, 2, 6, STONE_DARK);
  for (const side of [-1, 1]) {
    works.bar([[x + side * wide * 0.5, top, z], [x + side * wide * 0.5, (top + 9.4) / 2, z], [x + side * wide * 0.5, 9.4, z]], 0.012, 0.012, 1, 4, GROOVE);
  }
}

// A small standing lamp: a stem, and a shade that glows.
function addSmallLamp(works, x, z, high) {
  works.pot([x, 0.05, z], [[0.16, 0, STONE_DARK], [0.14, 0.06, STONE_DARK], [0.03, 0.09, STONE_DARK], [0.025, high, undefined]], 8);
  works.pot([x, 0.05 + high, z], [[0.13, 0, LAMP_WARM], [0.17, 0.12, LAMP_WARM], [0.1, 0.34, LAMP_WARM], [0.01, 0.36, undefined]], works.pick(12, 9, 6));
}

// The lounge: a warm corner with its columns, shelves, seats and lamps.
function addLounge(works) {
  works.use("corners");
  const { x, z } = LOUNGE;
  addPaleColumn(works, -4.7, 27.4, 0.62);
  addPaleColumn(works, -13.4, 23.4, 0.7);
  addPaleColumn(works, -4.4, 32.4, 0.5);
  // A lower ceiling between the columns, with a lamp strip along its edge.
  const canopy = lookLike(HALL_PAINT, { colour: [150, 138, 106] });
  works.box([-HALL.sideX, 7.5, 27.0], [-4.1, 7.95, HALL.backZ], canopy, 0.08);
  works.box([-HALL.sideX + 0.1, 7.42, 26.94], [-4.3, 7.5, 27.06], LAMP_WARM);
  works.box([-HALL.sideX, 7.2, 23.0], [-HALL.sideX + 0.12, 7.32, HALL.backZ], LAMP_WARM);
  // A pale wall panel to the side, which takes the yellow light.
  works.box([-HALL.sideX, 0.55, 24.4], [-HALL.sideX + 0.14, 7.0, 33.6], lookLike(HALL_PAINT, { colour: [196, 184, 140] }), 0.05);
  for (const at of [26.6, 28.9, 31.2]) {
    works.box([-HALL.sideX + 0.1, 0.55, at - 0.03], [-HALL.sideX + 0.16, 7.0, at + 0.03], STONE_DARK);
  }
  addShelf(works, -15.2, -10.6, 4.3);
  addShelf(works, -9.8, -5.6, 3.5);
  addBanner(works, -7.2, 26.6, 1.7, 7.2, 2.0);
  addBanner(works, -10.9, 33.1, 1.3, 7.1, 4.5);
  // Low seats round a table, on a mat with the maze.
  works.box([x - 3.4, 0.02, z - 0.6], [x + 3.2, 0.075, z + 3.6], MAZE, 0.01);
  const seat = lookLike(HALL_PAINT, { colour: [176, 146, 104], tile: 0.8 });
  const cushions = [[180, 84, 76], [92, 140, 130], [122, 112, 138]];
  for (const [fromX, toX, fromZ, toZ, backSide] of [[-13.3, -12.3, 28.0, 31.2, -1], [-6.4, -5.5, 28.4, 31.0, 1]]) {
    works.box([fromX, 0.08, fromZ], [toX, 0.44, toZ], STONE_DARK, 0.04);
    works.box([fromX - 0.04, 0.42, fromZ - 0.04], [toX + 0.04, 0.62, toZ + 0.04], seat, 0.07);
    const edge = [fromX, toX][(backSide + 1) / 2];
    works.box([edge - 0.12, 0.6, fromZ], [edge + 0.12, 1.16, toZ], seat, 0.08);
    for (let cushion = 0; cushion < 3; cushion += 1) {
      const place = fromZ + 0.5 + cushion * 1.0;
      works.box([(fromX + toX) / 2 - 0.28 + backSide * 0.1, 0.62, place - 0.27], [(fromX + toX) / 2 + 0.28 + backSide * 0.1, 0.82, place + 0.27], lookLike(seat, { colour: cushions[cushion] }), 0.09, works.random() * 0.6);
    }
  }
  works.pot([x, 0.05, z + 1.4], [[0.5, 0, STONE_DARK], [0.4, 0.08, STONE_DARK], [0.22, 0.2, STONE_DARK], [0.26, 0.4, STONE], [0.92, 0.46, STONE], [0.94, 0.53, STONE], [0.02, 0.54, undefined]], works.pick(26, 18, 11));
  for (const [ax, az, high] of [[0.3, 0.1, 0.24], [-0.3, 0.3, 0.16], [-0.1, -0.4, 0.2]]) {
    works.pot([x + ax, 0.58, z + 1.4 + az], [[0.07, 0, seat], [0.11, high * 0.4, seat], [0.05, high, undefined]], 8);
  }
  // Small lamps and jars on the floor, and boxes against the column.
  for (const [ax, az, high] of [[-14.9, 32.6, 1.5], [-5.2, 26.2, 0.5], [-11.6, 25.6, 0.42], [-10.6, 25.2, 0.3], [-14.6, 26.4, 1.2], [-5.1, 33.2, 1.4]].slice(0, works.pick(6, 6, 4))) {
    addSmallLamp(works, ax, az, high);
  }
  for (const [ax, az, wide, high, turn] of [[-5.9, 26.0, 0.6, 0.6, 0.4], [-6.5, 25.6, 0.44, 0.4, 1.1], [-5.9, 26.05, 0.4, 1.0, 0.6], [-12.2, 25.0, 0.7, 0.5, 0.3]]) {
    works.box([ax - wide / 2, 0.05, az - wide / 2], [ax + wide / 2, 0.05 + high, az + wide / 2], lookLike(SHELL, { colour: shade([150, 122, 84], 0.7 + works.random() * 0.5) }), 0.04, turn);
  }
}

// Builds both corners.
export async function addCorners(works, breathe) {
  addNook(works);
  await breathe();
  addLounge(works);
  await breathe();
}

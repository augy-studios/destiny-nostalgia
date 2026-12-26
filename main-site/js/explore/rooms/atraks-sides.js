// Explore: the two great rooms beside the hall of Clarity Control. They have one
// shape, the yellow one in the west being the mirror image of the red one in the
// east: a sunk floor with a white deck round it; on the outer side a shining
// coloured wall that bends over and sweeps round the south end in half a circle,
// with one thick column in it; on the inner side a white hood that bulges out over
// a dark gallery with windows; and a white ceiling with a deep well full of lamps.
// What stands in them is in atraks-yellow.js and atraks-red.js.
import { arc } from "./atraks-builder.js";
import { curvedMark, holeSides, wallWithHoles } from "./atraks-heaps.js";
import { PAINTS, mixPaints, paintOf } from "./atraks-paints.js";
import { GATE, LAB_GATE, LAB_WINDOW, LAB_WINDOWS, SIDE, SIDE_DOOR, SLOT, SUNK } from "./atraks-plan.js";
import { INK, floorMark, softShadow, stairs, stripLamp, wallMark } from "./atraks-things.js";

const PIT = SIDE.pit;
const WALL = SIDE.outer;
// The coloured wall: how far out it is at which height.
const BULGE = [[0, 0], [0.42, 0.7], [0.72, 1.6], [0.82, 2.5], [0.7, 3.3], [0.3, 4.1], [-0.4, 4.9], [-1.35, 5.6], [-2.5, 6.15], [-3.5, 6.4]];
const NICHE_ROW = 4;
export const NICHES = [[-9.6, -4.8], [3.2, 8], [16, 20.8]];
// Where the coloured wall ends in the south-west, and the gallery begins.
const TURN_END = Math.PI - 0.3155;
const WALL_END = 29.6;
// The hood over the gallery: how far from the wall to the hall, how high.
const HOOD = [[0, 3.25], [2.7, 3.25], [2.95, 3.17], [3.3, 3.3], [3.62, 3.5], [3.8, 3.63], [4.65, 4.25], [4.9, 4.47], [5.5, 5.02], [6.2, 5.8], [6.7, 6.5], [7, SIDE.ceiling]];
const HOOD_LINE = 4;
// The well in the ceiling.
export const WELL = { west: 20.6, east: 31, north: -13.6, south: 16.4, corner: 1.5, top: 8.7 };

const COLUMN = paintOf("#b5a9ae", { gloss: 0.45 });
const COLUMN_DARK = paintOf("#3a3536", { gloss: 0.4 });
const CIRCUIT_RED = paintOf("#b8a09c", { gloss: 0.5, kind: "screen", glow: 0.1 });
const FLOOR_GRATE = paintOf("#8b8a86", { gloss: 0.4, kind: "grate", metal: 0.2 });
const SEAM = paintOf("#23211a", { gloss: 0.3 });
const TWO_WAYS = [1, -1];

// The line of the coloured wall, from the gallery round the south end and north.
function turnLine(solid) {
  const { x, z, radius } = SIDE.round;
  return arc(x, z, radius, TURN_END, 0, solid.pieces(40, 18));
}

// One white niche in the coloured wall: cheeks that lean together, a back full of
// machinery and two bright strips.
function buildNiche(set, look, north, south) {
  const { solid } = set;
  const high = BULGE[NICHE_ROW][1];
  const deep = WALL + 2.3;
  for (const [edge, inner, isSouth] of [[south, south - 0.9, true], [north, north + 0.9, false]]) {
    const low = BULGE.slice(0, NICHE_ROW + 1);
    for (let row = 0; row < NICHE_ROW; row += 1) {
      const corners = [[WALL + low[row][0], low[row][1], edge], [deep, low[row][1], inner], [deep, low[row + 1][1], inner], [WALL + low[row + 1][0], low[row + 1][1], edge]];
      if (isSouth) {
        corners.reverse();
      }
      solid.plate(corners, look.cheek, { shades: [1, 0.55, 0.55, 1] });
    }
    // The raised coloured rim beside it, and over its corner a dark slanted slit.
    solid.pipe(low.map(([out, height]) => { return [WALL + out - 0.03, height, edge]; }), 0.07, 8, look.wall);
    const slit = [4, 5, 6].map((row, index) => { return [WALL + BULGE[row][0] - 0.05, BULGE[row][1], edge - 0.25 + index * 0.02]; });
    solid.bar(slit[0], slit[1], 0.14, PAINTS.black);
    solid.bar(slit[1], slit[2], 0.14, PAINTS.black);
  }
  solid.plate([[deep, 0, north + 0.9], [deep, 0, south - 0.9], [deep, high, south - 0.9], [deep, high, north + 0.9]].reverse(), PAINTS.dark);
  solid.plate([[WALL + 0.7, high, north], [deep, high, north + 0.9], [deep, high, south - 0.9], [WALL + 0.7, high, south]], look.cheek);
  solid.plate([[WALL, 0.004, south], [deep, 0.004, south - 0.9], [deep, 0.004, north + 0.9], [WALL, 0.004, north]], look.deck);
  const middle = (north + south) / 2;
  solid.block([deep - 0.24, 0.1, middle - 1.25], [deep, 2.4, middle + 1.25], PAINTS.black, { edge: 0.24, skip: "X" });
  solid.block([deep - 0.34, 0.26, middle - 1.05], [deep - 0.2, 2.24, middle + 1.05], PAINTS.machine, { edge: 0.18, skip: "X" });
  for (const height of [2.62, 2.86]) {
    solid.block([deep - 0.3 - (height - 2.62), height, north + 1], [deep - 0.18 - (height - 2.62), height + 0.05, south - 1], look.lit);
  }
  for (const side of TWO_WAYS) {
    solid.block([deep - 0.16, 0.3, middle + side * 1.5 - 0.08], [deep - 0.02, 2.2, middle + side * 1.5 + 0.08], PAINTS.steel, { edge: 0.03 });
  }
}

// The coloured wall with its three niches and the round south end.
function buildColouredWall(set, look) {
  const { solid } = set;
  const whole = BULGE.map(([out, height], row) => { return [out, height, look.wall, 0.6 + 0.4 * Math.min(row / 3, 1)]; });
  const upper = whole.slice(NICHE_ROW);
  // Round the south the paint gets darker, as it does in the shadow of the column.
  const turn = turnLine(solid);
  solid.sweep(whole, turn, { isRound: true, paintAt(paint, share) { return mixPaints(look.shadowWall, look.wall, (share - 0.5) * 2.1); } });
  let from = SIDE.round.z;
  for (const [north, south] of [...NICHES].reverse()) {
    solid.sweep(whole, [[WALL, from], [WALL, south]], { isRound: true });
    solid.sweep(upper, [[WALL, south], [WALL, north]], { isRound: true });
    from = north;
    buildNiche(set, look, north, south);
  }
  solid.sweep(whole, [[WALL, from], [WALL, SIDE.north]], { isRound: true });
  // Fine joints in the wall.
  const { x, z, radius } = SIDE.round;
  for (const along of [-13.4, -1, 12.2, 23.8]) {
    solid.pipe(BULGE.slice(0, 9).map(([out, height]) => { return [WALL + out - 0.004, height, along]; }), 0.014, 4, SEAM);
  }
  for (const angle of [0.5, 1.15, 1.8, 2.4]) {
    solid.pipe(BULGE.slice(0, 9).map(([out, height]) => { return [x + Math.cos(angle) * (radius + out), height, z + Math.sin(angle) * (radius + out)]; }), 0.014, 4, SEAM);
  }
  // The white rim over the wall, with a slit of light in it, up to the ceiling.
  const top = BULGE[BULGE.length - 1][0];
  const rim = [[top, 6.4, look.rimPaint], [top - 0.24, 6.42, look.rimPaint], [top - 0.3, 6.56, look.rimPaint], [top - 0.3, 6.92, look.lit], [top - 0.26, 6.97, look.rimPaint], [top - 0.26, SIDE.ceiling, null]];
  solid.sweep(rim, [...turn, [WALL, SIDE.north]], { isRound: false });
}

// The floors, the deck's front and the stairs down.
function buildFloors(set, look, hasUnder) {
  const { solid } = set;
  const { inner, north, round } = SIDE;
  const { west, east, foot, x, z, radius, stairHalf, under } = SUNK;
  const steps = solid.pieces(22, 12);
  solid.floor([[inner, north], [WALL, north], [WALL, SUNK.north], [inner, SUNK.north]], 0, look.deck);
  solid.floor([[east, SUNK.north], [WALL, SUNK.north], [WALL, z], [east, z]], 0, look.deck);
  const turn = turnLine(solid);
  // Where the round edge of the sunk floor starts, seen from the inner side.
  let start = Math.PI;
  let edge = [[21, SUNK.north], [west, SUNK.north]];
  let sunk = [[west, SUNK.north], [east, SUNK.north]];
  if (hasUnder) {
    start = Math.PI - Math.asin((under.south - z) / radius);
    edge = [[21, SUNK.north], [west, SUNK.north], [west, under.north], [inner, under.north]];
    const south = [[inner, under.south], ...arc(x, z, radius, start, 0, steps), [east, SUNK.north], [27.5, SUNK.north]];
    solid.floor([[inner, SUNK.north], [west, SUNK.north], [west, under.north], [inner, under.north]], 0, look.deck);
    solid.floor([[inner, under.south], ...arc(x, z, radius, start, 0, steps), [WALL, z], ...[...turn].reverse(), [inner, WALL_END]], 0, look.deck);
    sunk = [...sunk, ...arc(x, z, radius, 0, start, steps), [inner, under.south], [inner, under.north], [west, under.north]];
    solid.sweep(frontOf(look), south, { isRound: false });
    solid.sweep(footLine(look), south);
  } else {
    edge = [...edge, ...arc(x, z, radius, Math.PI, 0, steps), [east, SUNK.north], [27.5, SUNK.north]];
    solid.floor([[inner, SUNK.north], [west, SUNK.north], [west, z], [inner, z]], 0, look.deck);
    solid.floor([[inner, z], ...arc(x, z, radius, Math.PI, 0, steps), [WALL, z], ...[...turn].reverse(), [inner, WALL_END]], 0, look.deck);
    sunk = [...sunk, ...arc(x, z, radius, 0, Math.PI, steps)];
  }
  solid.floor(sunk, PIT, look.floor);
  solid.sweep(frontOf(look), edge, { isRound: false });
  solid.sweep(footLine(look), edge);
  // Hatches with coloured rims in the outer side of the pit.
  for (const [fromZ, toZ] of [[-6.8, -1.6], [-0.4, 5.2], [6.4, 11.8]]) {
    const face = east - 0.08;
    solid.block([face - 0.1, PIT + 0.34, fromZ], [face + 0.2, -0.76, toZ], look.rim, { edge: 0.09, skip: "X" });
    solid.block([face - 0.13, PIT + 0.5, fromZ + 0.17], [face + 0.2, -0.92, toZ - 0.17], PAINTS.machine, { edge: 0.04, skip: "X" });
    wallMark(set, "dial", [face - 0.2, -1.4, toZ + 0.6], 0.6, 0.6, INK.white, -Math.PI / 2);
  }
  stairs(set, { x, half: stairHalf, fromZ: foot, toZ: SUNK.north, fromY: PIT, toY: 0, steps: 12, paint: look.deck });
  // Long grooves in the outer deck, and seams round the column.
  for (const at of [32.4, 34.4]) {
    solid.block([at - 0.02, 0, north + 0.4], [at + 0.02, 0.012, round.z], PAINTS.darkPlain, { skip: "yzZ" });
  }
  const { column } = SIDE;
  for (const far of [4.4, 7.2]) {
    solid.lathe(column.x, column.z, [[far + 0.03, 0.012, PAINTS.darkPlain], [far - 0.03, 0.012, null]], 56);
  }
  for (let index = 0; index < 3; index += 1) {
    const angle = 0.75 + (index / 3) * Math.PI * 2;
    for (const side of TWO_WAYS) {
      const corners = [[4.75, side * 0.08], [6.9, side * 0.07], [6.7, side * 0.36]].map(([far, aside]) => {
        return [column.x + Math.cos(angle + aside) * far, column.z + Math.sin(angle + aside) * far];
      });
      if (corners.every(([, along]) => { return along < SIDE.south - 1 && along > SUNK.z + SUNK.radius + 0.6; })) {
        solid.floor(corners, 0.014, FLOOR_GRATE);
      }
    }
    const [holeX, holeZ] = [column.x + Math.cos(angle + 0.52) * 3.9, column.z + Math.sin(angle + 0.52) * 3.9];
    floorMark(set, "holes", holeX, holeZ, 1.5, 0.34, 0, INK.black, -angle - 0.52 + Math.PI / 2);
  }
}

// The front of the deck: dark, with a line of light under a thick white lip.
function frontOf(look) {
  return [[-0.5, PIT, look.front, 0.5], [-0.06, PIT + 0.3, look.front, 0.8], [0.06, -0.7, look.underLip], [0.06, -0.65, PAINTS.dark], [0.06, -0.46, PAINTS.whitePlain], [-0.16, -0.36, PAINTS.whitePlain], [-0.16, -0.08, PAINTS.whitePlain], [-0.06, 0, PAINTS.whitePlain], [0.004, 0, null]];
}

// The coloured line along the foot of that front.
function footLine(look) {
  return [[-0.62, PIT + 0.02, look.rim], [-0.6, PIT + 0.13, look.rim], [-0.44, PIT + 0.14, null]];
}

// The wall to the hall, the laboratory and the control room, with all openings, and
// the hood over it.
function buildInnerSide(set, look, hasUnder) {
  const { solid } = set;
  const { inner, north } = SIDE;
  const head = HOOD[0][1];
  const holes = [
    { north: GATE.north, south: GATE.south, foot: 0, head: GATE.height },
    ...LAB_WINDOWS.slice(0, 3).map(([from, to]) => { return { north: from, south: to, foot: LAB_WINDOW.foot, head: LAB_WINDOW.head }; }),
    { north: LAB_GATE.north, south: LAB_GATE.south, foot: 0, head: LAB_GATE.height },
    { north: LAB_WINDOWS[3][0], south: LAB_WINDOWS[3][1], foot: LAB_WINDOW.foot, head: LAB_WINDOW.head },
    { north: SLOT.north, south: SLOT.south, foot: SLOT.foot, head: SLOT.head },
    { north: SIDE_DOOR.north, south: SIDE_DOOR.south, foot: 0, head: SIDE_DOOR.height },
  ];
  wallWithHoles(solid, { x: inner, side: 1, north, south: WALL_END, foot: 0, head, holes, paint: look.gallery });
  for (const [from, to] of LAB_WINDOWS) {
    holeSides(solid, { west: 12, east: inner, north: from, south: to, foot: LAB_WINDOW.foot, head: LAB_WINDOW.head }, PAINTS.dark, PAINTS.whitePlain);
    // Two bent bars before the glass, and a frame.
    for (const share of [0.3, 0.72]) {
      const z = from + (to - from) * share;
      solid.pipe([[inner - 0.1, LAB_WINDOW.foot, z], [inner - 0.1, 1.3, z], [inner + 0.04, 1.45, z + 0.06], [inner + 0.04, 1.9, z + 0.06], [inner - 0.1, 2.05, z], [inner - 0.1, LAB_WINDOW.head, z]], 0.03, 5, PAINTS.darkPlain);
    }
    solid.block([inner, LAB_WINDOW.foot - 0.14, from - 0.1], [inner + 0.1, LAB_WINDOW.foot, to + 0.1], PAINTS.greyPlain, { edge: 0.03, skip: "x" });
  }
  // A wide gate, and square pillars with round edges along the gallery.
  holeSides(solid, { west: 12, east: inner, north: LAB_GATE.north, south: LAB_GATE.south, foot: 0.002, head: LAB_GATE.height }, PAINTS.dark, PAINTS.filth);
  for (const z of [LAB_GATE.north - 0.6, LAB_GATE.south + 0.5, GATE.north - 0.9, GATE.south + 0.9, SLOT.north - 1]) {
    solid.block([inner, 0, z - 0.3], [inner + 1.1, head + 0.06, z + 0.3], look.pillar, { edge: 0.14, skip: "yYx" });
    solid.block([inner, 0, z - 0.38], [inner + 1.2, 0.3, z + 0.38], PAINTS.dark, { edge: 0.08, skip: "yx" });
    softShadow(set, inner + 0.1, z - 0.4, inner + 1.2, z + 0.4, 0, 0.8);
  }
  holeSides(solid, { west: 8.95, east: inner, north: SLOT.north, south: SLOT.south, foot: SLOT.foot, head: SLOT.head }, PAINTS.greyPlain, PAINTS.whitePlain);
  holeSides(solid, { west: 8.95, east: inner, north: SIDE_DOOR.north, south: SIDE_DOOR.south, foot: 0.002, head: SIDE_DOOR.height }, PAINTS.greyPlain, PAINTS.whiteFloor);
  for (const [low, high] of [[SLOT.foot - 0.12, SLOT.foot], [SLOT.head, SLOT.head + 0.12]]) {
    solid.block([inner, low, SLOT.north - 0.12], [inner + 0.14, high, SLOT.south + 0.12], PAINTS.greyPlain, { edge: 0.03, skip: "x" });
  }
  for (const z of [SIDE_DOOR.north - 0.24, SIDE_DOOR.south]) {
    solid.block([inner, 0, z], [inner + 0.14, SIDE_DOOR.height + 0.2, z + 0.24], PAINTS.whitePlain, { edge: 0.05, skip: "xy" });
  }
  solid.block([inner, 0, GATE.north - 0.3], [inner + 0.16, GATE.height + 0.2, GATE.north], PAINTS.whitePlain, { edge: 0.06 });
  solid.block([inner, 0, GATE.south], [inner + 0.16, GATE.height + 0.2, GATE.south + 0.3], PAINTS.whitePlain, { edge: 0.06 });
  if (hasUnder) {
    // Under the deck the wall is dark and stands open to the undercroft.
    const opening = { north: SUNK.under.open, south: SUNK.under.south, foot: PIT, head: -0.42 };
    wallWithHoles(solid, { x: inner, side: 1, north: SUNK.under.north, south: SUNK.under.south, foot: PIT, head: 0, holes: [opening], paint: PAINTS.dark });
  }
  // The hood, with a coloured line near its foot.
  const profile = HOOD.map(([out, height], row) => {
    let paint = look.hood;
    if (row === 0) {
      paint = PAINTS.darkPlain;
    } else if (row === HOOD_LINE) {
      paint = look.stripe;
    } else if (look.hasTwoStripes && row === HOOD_LINE + 2) {
      paint = look.stripe;
    }
    return [out, height, paint, Math.min(1, 0.55 + row * 0.07)];
  });
  solid.sweep(profile, [[inner, WALL_END - 0.3], [inner, north]], { isFlipped: true, isRound: true });
  for (const z of [-12.4, -4, 4.2, 12, 20.4]) {
    solid.pipe(HOOD.slice(2).map(([out, height]) => { return [inner + out + 0.004, height - 0.004, z]; }), 0.014, 4, SEAM);
  }
  // Its south end, and the foot of the wall under it.
  const end = [...HOOD.map(([out, height]) => { return [inner + out, height]; }), [inner, SIDE.ceiling]];
  solid.prism(end, WALL_END - 0.4, WALL_END - 0.02, look.hood);
  solid.block([inner - 0.3, 0, WALL_END - 0.4], [inner + 1.5, HOOD[0][1] + 0.06, WALL_END + 0.2], look.pillar, { edge: 0.1, skip: "yY" });
}

// A line round the well with round corners, against the clock as seen from above.
function wellLine(solid) {
  const { west, east, north, south, corner } = WELL;
  const steps = solid.pieces(6, 3);
  const quarter = Math.PI / 2;
  return [
    ...arc(east - corner, south - corner, corner, quarter, 0, steps), ...arc(east - corner, north + corner, corner, 0, -quarter, steps),
    ...arc(west + corner, north + corner, corner, -quarter, -2 * quarter, steps), ...arc(west + corner, south - corner, corner, 2 * quarter, quarter, steps),
  ];
}

// The white ceiling with its well.
function buildCeiling(set, look) {
  const { solid } = set;
  const { ceiling, north, south } = SIDE;
  const { west, east, top } = WELL;
  const line = wellLine(solid);
  const middle = (west + east) / 2;
  const half = line.length / 2;
  // Two halves, so that neither has a hole in it. The line starts in the south-east.
  const eastern = [[middle, WELL.south], ...line.slice(0, half), [middle, WELL.north]];
  const western = [[middle, WELL.north], ...line.slice(half), [middle, WELL.south]];
  solid.floor([...eastern, [middle, north], [WALL, north], [WALL, south], [middle, south]], ceiling, look.ceiling, { isCeiling: true });
  solid.floor([...western, [middle, south], [19, south], [19, north], [middle, north]], ceiling, look.ceiling, { isCeiling: true });
  // South of the gallery the ceiling goes on to the wall behind it.
  solid.floor([[SIDE.inner, WALL_END - 0.1], [19, WALL_END - 0.1], [19, south], [SIDE.inner, south]], ceiling, look.ceiling, { isCeiling: true });
  solid.sweep([[0, ceiling, look.rimPaint], [0, ceiling + 0.26, look.rimPaint], [0.3, ceiling + 0.3, PAINTS.dark], [0.3, top, null]], line, { isClosed: true });
  solid.floor([[west - 0.4, WELL.north - 0.4], [east + 0.4, WELL.north - 0.4], [east + 0.4, WELL.south + 0.4], [west - 0.4, WELL.south + 0.4]], top, look.wellPaint, { isCeiling: true });
  // The slats of its rim.
  const gap = 0.9;
  for (let z = WELL.north + 1.6; z < WELL.south - 1.4; z += gap) {
    for (const x of [west - 0.28, east + 0.04]) {
      solid.block([x, ceiling + 0.28, z], [x + 0.24, top - 0.2, z + 0.13], look.rimPaint, { skip: "yY" });
    }
  }
  for (const x of [west - 0.12, east + 0.12]) {
    solid.block([x - 0.1, top - 0.36, WELL.north + 1], [x + 0.1, top - 0.2, WELL.south - 1], look.rimPaint, { skip: "zZ" });
  }
}

// The thick column in the round end, flaring into the ceiling.
function buildColumn(set, look) {
  const { solid } = set;
  const { x, z, radius } = SIDE.column;
  const shell = look.column;
  softShadow(set, x - 3.2, z - 3.2, x + 3.2, z + 3.2, 0, 0.75, 1);
  solid.lathe(x, z, [[3.24, 0, PAINTS.black], [3.24, 0.08, look.ring], [3.36, 0.14, look.ring], [3.36, 0.36, look.ring], [3.22, 0.44, look.ring], [2.84, 0.46, PAINTS.dark], [2.74, 0.52, PAINTS.dark], [2.66, 0.62, null]], 52);
  // Over the foot the shell is open to one side, where the case of cables is.
  let [from, to] = [0, Math.PI * 2];
  if (look.hasCables) {
    from = -0.7;
    to = Math.PI * 2 - 2.1;
  }
  solid.lathe(x, z, [[radius, 0.5, shell], [radius, 4.7, null]], 48, { from, to });
  solid.lathe(x, z, [
    [radius, 4.7, shell], [radius, 4.86, COLUMN_DARK], [radius + 0.05, 4.88, COLUMN_DARK], [radius + 0.05, 5.26, PAINTS.greyPlain], [radius + 0.02, 5.3, look.ceiling],
    [radius + 0.2, 5.5, look.ceiling], [radius + 0.8, 5.95, look.ceiling], [radius + 1.7, 6.5, look.ceiling], [radius + 2.7, 6.96, look.ceiling], [radius + 3.7, SIDE.ceiling - 0.02, null],
  ], 48, { isRound: false });
  for (let slot = 0; slot < 14; slot += 1) {
    const angle = (slot / 14) * Math.PI * 2 + 0.1;
    solid.push({ at: [x + Math.cos(angle) * (radius + 0.04), 4.98, z + Math.sin(angle) * (radius + 0.04)], turn: Math.PI / 2 - angle });
    solid.block([-0.36, 0, 0], [0.36, 0.2, 0.03], PAINTS.black, { skip: "z" });
    solid.pop();
  }
  // Joints, vent holes and small hatches.
  for (const angle of [0.55, 1.7, 2.9, 3.9]) {
    solid.block([x + Math.cos(angle) * radius - 0.016, 0.55, z + Math.sin(angle) * radius - 0.016], [x + Math.cos(angle) * radius + 0.016, 4.84, z + Math.sin(angle) * radius + 0.016], PAINTS.greyPlain, { skip: "yY" });
  }
  for (const [angle, foot, wide] of [[0.1, 1.02, 1.6], [1.15, 1.02, 1.6], [2.3, 1.02, 1.6], [3.4, 1.02, 1.6], [0.1, 4.2, 1.1], [2.3, 4.2, 1.1], [3.4, 4.2, 1.1]]) {
    curvedMark(set.marks, { x, z, radius: radius + 0.014, angle, wide, foot, tall: 0.38, paint: INK.black, name: "holes" });
  }
  for (const [angle, height] of [[0.7, 1.7], [0.75, 3.6], [1.85, 2.2], [2.75, 1.7], [2.8, 3.9], [3.75, 2.3]]) {
    solid.push({ at: [x + Math.cos(angle) * radius, height, z + Math.sin(angle) * radius], turn: Math.PI / 2 - angle });
    solid.block([-0.13, -0.09, 0], [0.13, 0.09, 0.05], COLUMN_DARK, { edge: 0.03, skip: "z" });
    solid.pop();
  }
  if (look.hasCables) {
    buildCableCase(set, x, z, radius);
  }
}

// The open case in the column's flank: circuits behind glass, red cables that run up
// from a row of plugs, and a white sign.
function buildCableCase(set, x, z, radius) {
  const { solid, marks } = set;
  const [from, to] = [-2.1, -0.7];
  const low = 0.95;
  const high = 4.7;
  function at(angle, far, height) {
    return [x + Math.cos(angle) * far, height, z + Math.sin(angle) * far];
  }
  const deep = radius - 0.62;
  solid.lathe(x, z, [[deep, low, PAINTS.dark, 0.8], [deep, high, null]], 30, { from, to });
  solid.lathe(x, z, [[radius + 0.02, 0.5, COLUMN], [radius + 0.02, low, COLUMN], [radius - 0.05, low + 0.02, COLUMN_DARK], [deep, low + 0.3, null]], 30, { from, to });
  for (const [angle, isLast] of [[from, false], [to, true]]) {
    const corners = [at(angle, deep, low), at(angle, radius, low), at(angle, radius, high), at(angle, deep, high)];
    if (isLast) {
      corners.reverse();
    }
    solid.plate(corners, COLUMN);
    solid.pipe([at(angle, radius, 0.5), at(angle, radius, high)], 0.06, 6, COLUMN);
  }
  for (const angle of [-1.86, -1.4, -0.94]) {
    curvedMark(solid, { x, z, radius: deep + 0.012, angle, wide: 0.84, foot: 2, tall: 2.6, paint: CIRCUIT_RED, name: "circuits" });
  }
  // The plugs, and from each a cable that joins its bundle.
  const count = solid.pieces(30, 16);
  for (let index = 0; index < count; index += 1) {
    const share = (index + 0.5) / count;
    const angle = from + 0.1 + (to - from - 0.2) * share;
    const bundle = from + 0.1 + (to - from - 0.2) * ((Math.floor(share * 3) + 0.5) / 3);
    const near = bundle + (angle - bundle) * 0.24;
    const end = 3 + ((index * 7) % 5) * 0.24;
    solid.pipe([at(angle, radius - 0.16, low + 0.02), at(angle, radius - 0.18, low + 0.5), at(near, radius - 0.3, 1.9), at(near, radius - 0.36, 2.4), at(bundle + (angle - bundle) * 0.6, deep + 0.05, end)], 0.021, 4, PAINTS.redCable);
  }
  solid.lathe(x, z, [[radius - 0.08, low, PAINTS.black], [radius - 0.08, low + 0.2, PAINTS.black], [radius - 0.3, low + 0.24, null]], 30, { from, to });
  const middle = -1.62;
  solid.push({ at: at(middle, radius + 0.05, low + 0.42), turn: Math.PI / 2 - middle });
  solid.block([-0.17, -0.17, -0.03], [0.17, 0.17, 0.03], PAINTS.whitePlain, { edge: 0.03 });
  wallMark({ solid, marks: solid }, "dial", [0, 0, 0.036], 0.2, 0.2, INK.black);
  solid.pop();
  marks.lathe(x, z, [[radius - 0.01, low + 0.1, PAINTS.glass], [radius - 0.01, high, null]], 24, { from, to });
}

// The north wall with its mural, a dark door and a screen or a bright window.
function buildNorthWall(set, look) {
  const { solid } = set;
  const { inner, north, ceiling } = SIDE;
  solid.plate([[inner, 0, north], [WALL + 1, 0, north], [WALL + 1, ceiling, north], [inner, ceiling, north]], look.northWall);
  const { x, y, wide, tall } = look.muralAt;
  wallMark(set, look.mural, [x, y, north + 0.02], wide, tall, look.muralInk);
  solid.block([13.6, 0, north - 0.05], [17, 2.9, north + 0.2], PAINTS.dark, { edge: 0.1, skip: "yz" });
  solid.block([13.9, 0, north], [16.7, 2.7, north + 0.26], PAINTS.machine, { edge: 0.06, skip: "yz" });
}

// The whole room without what stands in it.
export function buildSideShell(set, look, { hasUnder = false } = {}) {
  buildFloors(set, look, hasUnder);
  buildColouredWall(set, look);
  buildInnerSide(set, look, hasUnder);
  buildCeiling(set, look);
  buildColumn(set, look);
  buildNorthWall(set, look);
}

// Pairs of long lamp panels in the well, seen from below as white grids.
export function lampPanels(set, x, places, light) {
  const { solid } = set;
  const { top } = WELL;
  for (const [north, south] of places) {
    for (const side of TWO_WAYS) {
      const middle = x + side * 0.62;
      stripLamp(set, [middle, top - 0.42, north], [middle, top - 0.42, south], 0.86, light, PAINTS.dark);
      for (let z = north + 0.8; z < south; z += 0.8) {
        solid.block([middle - 0.43, top - 0.46, z - 0.02], [middle + 0.43, top - 0.43, z + 0.02], PAINTS.greyPlain, { skip: "Y" });
      }
    }
  }
}

export const SHELL_COLUMN = COLUMN;

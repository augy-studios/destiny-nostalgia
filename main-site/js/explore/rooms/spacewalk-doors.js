// Explore: the wide wheel doors on the Morning Star, and shapes that several of its
// rooms share: long mouldings, flat triangles and the leaning walls of lit slits.
import { KINDS, chanceAt } from "./spacewalk-welder.js";
import { DARK, FRAME, lampLook } from "./spacewalk-hull.js";
import { BLACK, buildDoorway, upright } from "./spacewalk-parts.js";

export const GLOSS_WHITE = { colour: [0.84, 0.85, 0.88], kind: KINDS.gloss, open: 1 };
export const GLOSS_GREY = { colour: [0.52, 0.53, 0.56], kind: KINDS.gloss, open: 1 };
export const GLOSS_ORANGE = { colour: [0.95, 0.47, 0.05], kind: KINDS.gloss, open: 1 };
export const GLOSS_BLACK = { colour: [0.09, 0.09, 0.11], kind: KINDS.gloss, open: 1 };
const DOOR = { colour: [0.42, 0.42, 0.44], kind: KINDS.gloss, open: 1 };
const WHEEL = { colour: [0.56, 0.56, 0.58], kind: KINDS.gloss, open: 1 };

// An outline [x, y] drawn out along z. `turn` says how the sheet lies: with the
// plates across it when it is a floor or a wall one looks along.
export function drawOut(welder, outline, from, to, look, options = {}) {
  welder.skin([from, to].map((z) => {
    return outline.map(([x, y]) => {
      return [x, y, z];
    });
  }), look, { sharp: 0.8, ...options });
}

// Closes the end of such an outline, flat, from a place inside it.
export function closeEnd(welder, outline, [x, y], z, look) {
  welder.skin([outline, outline.map(() => {
    return [x, y];
  })].map((line) => {
    return line.map(([placeX, placeY]) => {
      return [placeX, placeY, z];
    });
  }), look, { isRound: true, sheetAt: upright });
}

// A flat triangle.
export function triangle(welder, one, two, three, look) {
  const half = [0, 1, 2].map((axis) => {
    return (one[axis] + three[axis]) / 2;
  });
  welder.quad(one, two, three, half, look);
}

// Half a flat ring that stands out of a door, from one angle to another.
function buildArc(welder, [x, y, z], sign, [inner, outer], [from, to], deep, look) {
  const pieces = 3 + welder.detail * 4;
  const rows = [];
  for (let piece = 0; piece <= pieces; piece += 1) {
    const angle = from + ((to - from) * piece) / pieces;
    rows.push([[inner, 0], [inner, deep], [outer, deep], [outer, 0]].map(([far, out]) => {
      return [x + sign * Math.cos(angle) * far, y + Math.sin(angle) * far, z + out];
    }));
  }
  welder.skin(rows, look, { sharp: 0.9 });
}

// A wide door in a wall across z, standing open: a rounded frame, and at each side a
// leaf with half of the wheel, drawn back so that `gap` metres stay free each way.
// `half` is half its width, `box` the wall round it [left, right, floor, roof].
export function buildWheelDoor(welder, { x = 0, floor, z, half, high, gap, wall, frame = DOOR, box, lamp = null, isShut = false }) {
  const middle = [x, floor + high / 2];
  buildDoorway(welder, { middle, half: [half, high / 2], round: 0.5, z, deep: 0.7, frame, wall, box });
  let free = gap;
  if (isShut) {
    free = 0.02;
  }
  for (const side of [0.16, -0.16]) {
    for (const sign of [-1, 1]) {
      const from = x + sign * free;
      const to = x + sign * (half + 0.05);
      const face = z + side;
      welder.quad([from, floor, face], [to, floor, face], [to, floor + high, face], [from, floor + high, face], DOOR, [[0, 0], [1.6, 0], [1.6, high], [0, high]]);
      // The wheel stands out to the side one looks from.
      const out = Math.sign(side);
      const radius = Math.min(high * 0.42, half - free);
      const at = [from, middle[1], face];
      buildArc(welder, at, sign, [radius * 0.72, radius * 0.98], [0.12, 1.5], out * 0.06, WHEEL);
      buildArc(welder, at, sign, [radius * 0.72, radius * 0.98], [-1.5, -0.12], out * 0.06, WHEEL);
      buildArc(welder, at, sign, [radius * 0.3, radius * 0.66], [-1.5, 1.5], out * 0.04, WHEEL);
      buildArc(welder, at, sign, [0.02, radius * 0.24], [-1.57, 1.57], out * 0.1, FRAME);
      for (const angle of [0.6, -0.6]) {
        welder.box([at[0] + sign * Math.cos(angle) * radius * 0.85, at[1] + Math.sin(angle) * radius * 0.85, face + out * 0.07], [0.1, 0.26, 0.05], BLACK);
      }
      welder.box([to - sign * 0.3, floor + high * 0.86, face + out * 0.03], [0.24, 0.05, 0.03], lampLook([1, 0.5, 0.1], 0.8));
    }
  }
  if (free > 0.1) {
    for (const sign of [-1, 1]) {
      welder.quad([x + sign * free, floor, z - 0.16], [x + sign * free, floor, z + 0.16], [x + sign * free, floor + high, z + 0.16], [x + sign * free, floor + high, z - 0.16], BLACK);
    }
  }
  if (lamp !== null) {
    for (const side of [0.42, -0.42]) {
      welder.box([x, floor + high + 0.62, z + side], [half * 1.7, 0.12, 0.12], lamp);
      welder.box([x, floor + high + 0.62, z + side * 0.8], [half * 1.9, 0.3, 0.1], DARK);
    }
  }
}

// A leaning wall of lit slits along z in panels, between a lower and an upper edge
// [x, y]; now and then a panel is a dark red one instead.
export function buildSlatWall(welder, low, top, from, to, slats) {
  const long = Math.abs(to - from);
  const count = Math.max(1, Math.round(long / 3.1));
  const step = (to - from) / count;
  const high = Math.hypot(top[0] - low[0], top[1] - low[1]);
  const red = { colour: [0.42, 0.06, 0.1], kind: KINDS.boards, open: 1 };
  const inward = Math.sign(-low[0]);
  // Behind the panels all is dark, so that nothing shows between them, nor over the
  // edge of the floor they stand on.
  welder.quad([low[0] - inward * 0.08, low[1] - 0.16, from], [low[0] - inward * 0.08, low[1] - 0.16, to], [top[0] - inward * 0.08, top[1] + 0.12, to], [top[0] - inward * 0.08, top[1] + 0.12, from], DARK);
  for (let index = 0; index < count; index += 1) {
    const start = from + step * index + Math.sign(step) * 0.07;
    const end = from + step * (index + 1) - Math.sign(step) * 0.07;
    let split = end;
    if (chanceAt(index, Math.round(from), 21) > 0.62) {
      split = end - Math.sign(step) * 0.8;
      welder.quad([low[0], low[1], split], [low[0], low[1], end], [top[0], top[1], end], [top[0], top[1], split], red, [[0, 0], [0.8, 0], [0.8, high], [0, high]]);
    }
    const part = Math.abs(split - start);
    welder.quad([low[0], low[1], start], [low[0], low[1], split], [top[0], top[1], split], [top[0], top[1], start], slats, [[0, 0], [part * 1.7, 0], [part * 1.7, high * 1.7], [0, high * 1.7]]);
    welder.bar([low[0] + inward * 0.02, low[1], end], [top[0] + inward * 0.02, top[1], end], 0.1, 0.16, DARK, { up: [0, 0, 1] });
    if (welder.detail > 0) {
      welder.box([low[0] + (top[0] - low[0]) * 0.3 + inward * 0.05, low[1] + (top[1] - low[1]) * 0.3, start + step * 0.24], [0.05, 0.05, 0.05], lampLook([1, 0.12, 0.1], 0.9));
    }
  }
}

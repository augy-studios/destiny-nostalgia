// Explore: what the Annex of the Tower of Destiny 2 looks like from outside: the front of
// its big hall with the one huge opening, its flat roof, and in the north a block on the
// great wall that holds the way down, the road, the tiled hall and Ada-1's room.
import { ANNEX, HIGHS, NORTH_LEG, OPENING, WEST_LEG, YELLOW } from "./tower-two-annex-plan.js";
import { BAZAAR, LEVELS } from "./tower-two-plan.js";
import { PAINTS, barrel, crate, holed, look, lump, pane, patch, pipes, plane } from "./tower-two-parts.js";

const TOP = LEVELS.wall;
// The block in the north: its outline, how far down its face goes, and where the slope
// below it meets the great wall. The back of the wall is left out down to `low`.
export const NORTH_BLOCK = { left: -186.4, right: -107.2, back: -67.4, low: -27.4, foot: -74 };
// Where the flat top of the wall is left out for the big hall.
export const HALL_GAP = { left: ANNEX.left - 0.7, right: ANNEX.right + 0.7, back: BAZAAR.end + 0.32 };

// The big hall, from outside.
function buildFront(w) {
  const { left, right, back } = HALL_GAP;
  const front = 30.2;
  const roof = ANNEX.top + 0.7;
  flatRoof(w, left, right, back, front, roof, PAINTS.shade());
  for (const x of [left, right]) {
    w.quad([x, TOP, back], [x, TOP, front], [x, roof, front], [x, roof, back], PAINTS.concrete());
  }
  const south = plane([right, 0, front], [-1, 0]);
  holed(w, south, [0, right - left, HIGHS.pit, roof], [[right - OPENING.right, right - OPENING.left, OPENING.low, OPENING.high]], PAINTS.concrete());
  for (const u of [0.3, 38.6]) {
    lump(w, south, [u, u + 1.4, HIGHS.pit, roof + 0.4], 0, 0.6, PAINTS.cast());
  }
  lump(w, south, [1.7, 38.6, OPENING.high + 0.4, OPENING.high + 1], 0, 0.5, PAINTS.redSteel());
  for (let index = 0; index < 6; index += 1) {
    const x = left + 4 + index * 6.6;
    // In short pieces: very long thin faces that reach behind the eye shine through walls.
    for (let piece = 0; piece < 4; piece += 1) {
      const from = 9 + piece * 5.3;
      w.bar([x, roof + 0.1, from], [x, roof + 0.1, from + 5.1], 0.5, 0.3, PAINTS.dark(), { hasEnds: true });
    }
    if (index % 2 === 0) {
      crate(w, [x + 3, roof, 13], [2.6, 0.7, 2], PAINTS.white(), 0);
    } else {
      barrel(w, [x + 3, roof, 19], 0.9, 0.7, PAINTS.steel());
    }
  }
  pipes(w, [[left + 1, roof + 0.4, back + 1], [left + 1, roof + 0.4, front]], 3, 0.2, PAINTS.steel(), [0.6, 0, 0]);
}

// A flat roof whose stones follow its place in the Tower.
function flatRoof(w, left, right, back, front, y, paint) {
  w.quad([left, y, front], [right, y, front], [right, y, back], [left, y, back], paint, [[left, front], [right, front], [right, back], [left, back]]);
}

// The block on the north side of the wall, with the roofs of the way down on top of it.
function buildNorthBlock(w) {
  const { left, right, back, low, foot } = NORTH_BLOCK;
  const roof = TOP + 0.34;
  const stone = PAINTS.concrete();
  const shade = PAINTS.shade();
  const cast = PAINTS.cast();
  const inner = -40;
  const north = plane([right, 0, back], [-1, 0]);
  const wide = right - left;
  patch(w, north, [0, wide, low, roof], stone);
  // Below it a slope leads back to the great wall.
  const meet = -46.6;
  w.quad([right, foot, meet], [left, foot, meet], [left, low, back], [right, low, back], shade, [[0, 0], [wide, 0], [wide, 50], [0, 50]]);
  for (const x of [left, right]) {
    w.quad([x, low, back], [x, low, inner], [x, roof, inner], [x, roof, back], stone, [[back, low], [inner, low], [inner, roof], [back, roof]]);
    w.quad([x, foot, meet], [x, low, inner], [x, low, back], [x, foot, meet], stone, [[meet, foot], [inner, low], [back, low], [meet, foot]]);
  }
  const count = 11;
  for (let index = 0; index <= count; index += 1) {
    const u = Math.min(Math.max((wide * index) / count, 0.7), wide - 0.7);
    lump(w, north, [u - 0.7, u + 0.7, low - 1, roof + 0.5], 0, 1, cast);
    if (index < count) {
      for (const level of [-14.6, -20.6]) {
        pane(w, north, [u + 2, u + 4.6, level, level + 1.8]);
      }
    }
  }
  lump(w, north, [0, wide, -17.4, -16.6], 0, 0.6, PAINTS.redSteel());
  // Its roof, left open where the way down goes through it.
  const holes = [YELLOW.left - 0.8, NORTH_LEG.right + 0.8];
  flatRoof(w, left, holes[0], back, inner, roof, shade);
  flatRoof(w, holes[0], NORTH_LEG.left - 0.8, -46, inner, roof, shade);
  flatRoof(w, WEST_LEG.left - 0.4, NORTH_LEG.left - 0.8, WEST_LEG.front + 0.6, -46, roof, shade);
  flatRoof(w, holes[1], right, back, inner, roof, shade);
  // Three boxes on top: over the north leg, the west leg and the yellow room.
  const boxes = [
    { left: NORTH_LEG.left - 0.8, right: NORTH_LEG.right + 0.8, back: back + 0.3, front: NORTH_LEG.front - 0.02, top: NORTH_LEG.top + 0.7, west: WEST_LEG.top + 0.7 },
    { left: WEST_LEG.left - 0.4, right: NORTH_LEG.left - 0.8, back: back + 0.3, front: WEST_LEG.front + 0.6, top: WEST_LEG.top + 0.7, west: YELLOW.top + 0.7, isJoined: true },
    { left: YELLOW.left - 0.8, right: WEST_LEG.left - 0.4, back: back + 0.32, front: -46, top: YELLOW.top + 0.7, isJoined: true },
  ];
  for (const box of boxes) {
    flatRoof(w, box.left, box.right, box.back, box.front, box.top, shade);
    const { west = roof - 0.3, isJoined = false } = box;
    const sides = [[plane([box.right, 0, box.back], [-1, 0]), box.right - box.left, roof - 0.3], [plane([box.left, 0, box.back], [0, 1]), box.front - box.back, west]];
    if (!isJoined) {
      sides.push([plane([box.right, 0, box.front], [0, -1]), box.front - box.back, roof - 0.3]);
    }
    // Where a box joins a lower one, its wall begins at the roof of that.
    for (const [on, long, foot] of sides) {
      patch(w, on, [0, long, foot - 0.02, box.top], stone);
      lump(w, on, [0, long, box.top - 0.4, box.top + 0.16], 0, 0.2, cast);
    }
    if (box !== boxes[0]) {
      // The first ends at the steel door, whose wall belongs to the side yard.
      patch(w, plane([box.left, 0, box.front], [1, 0]), [0, box.right - box.left, roof - 0.3, box.top], stone);
    }
  }
  for (const [x, z] of [[-178, -58], [-164, -50], [-124, -52]]) {
    w.box([x, roof + 1.2, z], [5, 2.4, 4], PAINTS.white(), "bottom");
    w.turned([x + 6, roof, z], [0, 1, 0], [[0, 1], [2.4, 1], [2.6, 1.3], [3, 0.1]], [8, 12, 18][w.detail], PAINTS.steel());
  }
  pipes(w, [[left + 2, roof + 0.4, -44], [-152, roof + 0.4, -44], [-152, roof + 0.4, back + 1]], 3, 0.22, PAINTS.steel(), [0, 0, 0.7]);
  w.box([-160, roof + 0.6, -60], [10, 1.2, 6], look("concrete", [0.46, 0.46, 0.47]), "bottom");
}

export function buildAnnexShell(w) {
  buildFront(w);
  buildNorthBlock(w);
  return [];
}

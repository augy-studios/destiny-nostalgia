// Explore: the measures of Macrocosm's hall that its parts share, and where you
// can stand in it. Metres: x to the right, y up, z towards the way in, with the
// front plate near (0, 0, 0). The floor is as large as the real one: the lamps
// on the walkway, the plates, the triangles and the gate were measured in the
// raid, the walls and the outer platforms are only estimates.
import { WIDE_LAYOUT } from "../../play/macrocosm-scene-wide.js";

export const { triangles: TRIANGLES, corners: CORNERS, plates: PLATES, curtain: CURTAIN, tower: TOWER } = WIDE_LAYOUT;

// The inside of the hall, as [least, most].
export const HALL = { right: 64, left: -66, back: -96, front: 128, top: 74, bottom: -64 };
// The gate: from and to along the walkway, and how far one bay is from the next.
export const GATE = [68, 113];
export const GATE_BAY = 9;
export const WALKWAY = { from: 6, to: 130, half: 5.9 };
// The lit doorway at the walkway's start.
export const DOORWAY = { z: 126, foot: 5.9, shoulder: 4.8, shoulderHeight: 9.5, height: 13.4 };
// The great rectangular platforms on both sides, and the low decks by the walkway's end.
export const PLATFORM = { fromX: 35, toX: 61, fromZ: -32, toZ: -6, y: 6 };
export const DECK_HEIGHT = -0.9;
// The lane between the plates and the dark wall, the wall itself, and the terrace on top.
export const LANE_HEIGHT = -0.9;
export const TERRACE = { height: 4.8, front: -41, back: -57, half: 10, backHalf: 13.5 };
// What the door tower stands on, behind a gap at the back of the terrace.
export const SILL = { fromX: -13, toX: 11.5, front: -59, back: -76, height: TOWER.at[1] };
const CORRIDOR = { half: 2.4, floor: TOWER.at[1] + 0.2, back: TOWER.at[2] - TOWER.length + 0.2 };

// The outlines below are those of the right side, as [x, z]; the left is its mirror image.
// The edge of the lane at the height of the floor, and at its foot four steps down.
export const LANE_EDGE = [[0, -6.6], [5.4, -6.6], [9.6, -13.5], [10, -24], [10.8, -35]];
export const LANE_FOOT = [[0, -8.1], [4.3, -8.1], [8, -14.5], [8.4, -24], [9, -35]];
// The smooth floor round the plates, and the rippled one that runs on outside it to a point.
export const SMOOTH_EDGE = [[6, 6], [10, 4.5], [17, 1], [20, -4], [21, -12]];
export const SMOOTH_BACK = [[19.5, -18.5], [9.9, -20.5]];
export const RIPPLED_EDGE = [[21, -12], [23.5, -20], [27, -38], [24, -49], [20.6, -58]];
// The low deck beside the walkway's end.
export const DECK_EDGE = [[18.6, 4.6], [17, 10], [11.6, 17.5], [6, 23]];
// The steps beside the dark wall, from the terrace's edge down to the lane: the first and the
// last line of them. Each starts at the wall, turns by the posts and runs along the outside.
export const STAIR_TOP = [[10, -41], [10.3, -41.05], [12, -41.4], [13.5, -57]];
export const STAIR_FOOT = [[3.3, -41], [8.8, -30.2], [17, -31.6], [21.6, -57]];
export const STAIR_STEPS = 14;

// Mirrors an outline to a side (-1 or 1).
export function mirrored(outline, side) {
  return outline.map(([x, z]) => { return [x * side, z]; });
}

// Lines between two of the same number of points, the first and the last included.
export function linesBetween(first, last, steps) {
  const lines = [];
  for (let step = 0; step <= steps; step += 1) {
    const share = step / steps;
    lines.push(first.map(([x, z], index) => { return [x + (last[index][0] - x) * share, z + (last[index][1] - z) * share]; }));
  }
  return lines;
}

// Whether a place is inside an outline.
function isWithin(outline, x, z) {
  let isInside = false;
  outline.forEach(([firstX, firstZ], index) => {
    const [secondX, secondZ] = outline[(index + 1) % outline.length];
    if ((firstZ > z) !== (secondZ > z) && x < ((secondX - firstX) * (z - firstZ)) / (secondZ - firstZ) + firstX) {
      isInside = !isInside;
    }
  });
  return isInside;
}

const SMOOTH_FLOOR = [[0, 6], ...SMOOTH_EDGE, ...SMOOTH_BACK, [9.6, -13.5], [5.4, -6.6], [0, -6.6]];
const RIPPLED_FLOOR = [...RIPPLED_EDGE, [10, -58], [10.8, -35], [10, -24], ...SMOOTH_BACK.slice().reverse()];
const LANE_FLOOR = [...LANE_FOOT, [4, -41], [0, -41]];
const DECK_FLOOR = [[6, 6], [10, 4.5], [17, 1], ...DECK_EDGE];
const TERRACE_TOP = [[0, TERRACE.front], ...STAIR_TOP, [0, TERRACE.back]];
// Flat places by outline and height; the right side stands for both.
const FLOORS = [[SMOOTH_FLOOR, 0], [RIPPLED_FLOOR, 0], [LANE_FLOOR, LANE_HEIGHT], [DECK_FLOOR, DECK_HEIGHT], [TERRACE_TOP, TERRACE.height]];
const STAIR_LINES = linesBetween(STAIR_TOP, STAIR_FOOT, STAIR_STEPS);
const LANE_LINES = linesBetween(LANE_EDGE, LANE_FOOT, 4);

// The outline between two neighbouring lines.
function stripBetween(first, second) {
  return [...first, ...second.slice().reverse()];
}

// Every step of the flights, as [outline, height].
const STEPS = [
  ...STAIR_LINES.slice(1).map((line, index) => {
    return [stripBetween(STAIR_LINES[index], line), TERRACE.height + ((LANE_HEIGHT - TERRACE.height) * (index + 1)) / STAIR_STEPS];
  }),
  ...LANE_LINES.slice(1).map((line, index) => { return [stripBetween(LANE_LINES[index], line), (LANE_HEIGHT * (index + 1)) / 4]; }),
];

// How far the triangles reach from their planets' corners.
export const TRIANGLE_GROW = 1.32;
const TRIANGLE_OUTLINE = CORNERS.map(([across, along]) => { return [across * TRIANGLE_GROW, along * TRIANGLE_GROW]; });
// The floor may be this much above the eye and still count, and this far below.
const STEP_UP = 0.6;
const DEEPEST_LOOK = 30;

// The height of the floor under a place, or null over the drop.
export function floorAt(x, z, nearY) {
  let best = null;
  const take = (height) => {
    if (height < nearY + STEP_UP && height > nearY - DEEPEST_LOOK && (best === null || height > best)) {
      best = height;
    }
  };
  const aside = Math.abs(x);
  if (aside < WALKWAY.half && z > WALKWAY.from && z < WALKWAY.to) {
    take(0.02);
  }
  for (const [outline, height] of [...FLOORS, ...STEPS]) {
    if (isWithin(outline, aside, z)) {
      take(height);
    }
  }
  if (aside > PLATFORM.fromX && aside < PLATFORM.toX && z > PLATFORM.fromZ && z < PLATFORM.toZ) {
    take(PLATFORM.y);
  }
  for (const [middleX, height, middleZ] of TRIANGLES) {
    if (isWithin(TRIANGLE_OUTLINE, (x - middleX) * -Math.sign(middleX), z - middleZ)) {
      take(height);
    }
  }
  if (x > SILL.fromX && x < SILL.toX && z > SILL.back && z < SILL.front) {
    take(SILL.height);
  }
  if (isInCorridor(x, SILL.height + 1, z)) {
    take(CORRIDOR.floor);
  }
  return best;
}

// Whether a place is in the door tower or in the corridor behind it.
function isInCorridor(x, y, z) {
  return Math.abs(x - TOWER.at[0]) < CORRIDOR.half && y > SILL.height && y < SILL.height + 9 && z > CORRIDOR.back && z < TOWER.at[2] + 0.5;
}

// The curtain opens for somebody this close to it, in metres before or behind it and beside
// its middle, and between these heights.
const CURTAIN_NEAR = { front: 13, behind: 7, aside: 13, bottom: 2, top: 24 };

// Whether the curtain should be open for an eye at a place.
export function isAtCurtain(x, y, z) {
  const { front, behind, aside, bottom, top } = CURTAIN_NEAR;
  const before = z - CURTAIN.z;
  return before < front && before > -behind && Math.abs(x - CURTAIN.middle) < aside && y > bottom && y < top;
}

// How far outside the hall a place is, in metres; 0 inside.
export function awayFromHall(x, y, z) {
  const awayX = Math.max(0, x - HALL.right, HALL.left - x);
  const awayY = Math.max(0, y - HALL.top, HALL.bottom - y);
  const awayZ = Math.max(0, z - HALL.front, HALL.back - z);
  return Math.hypot(awayX, awayY, awayZ);
}

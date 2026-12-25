// Explore: the measures of Macrocosm's hall that its parts share, and where you
// can stand in it. Metres, as in js/play/macrocosm-scene-room.js: x to the
// right, y up, z towards the way in.
import { PLATE_CENTRES, TRIANGLE_CENTRES } from "../../play/macrocosm-scene-room.js";

// The inside of the hall, as [least, most]. On the left it is wider, for that is
// where the Traveler's growths came through.
export const HALL = { right: 34, left: -58, leftFront: -34, bend: 27, back: -36, front: 98, top: 46, bottom: -46 };
// The gate: from and to along the walkway.
export const GATE = [38, 57];
// The lit doorway at the walkway's start.
export const DOORWAY = { z: 97, foot: 5.6, shoulder: 4.6, shoulderHeight: 9.5, height: 13.4 };
// The platforms on both sides between the near and the far triangle.
export const LEDGE = { x: 25, y: 2.9, z: -6.4, wide: 8.4, deep: 7 };
// The middle and height of the terrace, and the step in front of the water.
const TERRACE = { height: 3.9, half: 12.5, from: -24.6, to: -15.4 };

// Flat places to stand on: x from and to, z from and to, height.
const FLOORS = [
  [-5.6, 5.6, 7.5, 100, 0.02],
  [-8.7, 8.7, -15.4, 7.5, 0],
  [-6.9, 6.9, -7.7, 2.9, 0.31],
  [-TERRACE.half, TERRACE.half, TERRACE.from, TERRACE.to, TERRACE.height + 0.06],
  [-19, 19, -27.8, -23.2, 3.5],
  [-12.6, -8.7, -7.8, -1.4, 0], [8.7, 12.6, -7.8, -1.4, 0],
  [-12, -5.6, 7.5, 12.4, -0.34], [5.6, 12, 7.5, 12.4, -0.34],
  [LEDGE.x - LEDGE.wide / 2, LEDGE.x + LEDGE.wide / 2, LEDGE.z - LEDGE.deep / 2, LEDGE.z + LEDGE.deep / 2, LEDGE.y],
  [-LEDGE.x - LEDGE.wide / 2, -LEDGE.x + LEDGE.wide / 2, LEDGE.z - LEDGE.deep / 2, LEDGE.z + LEDGE.deep / 2, LEDGE.y],
];
// The steps on both sides of the pale wall.
const STEPS = { from: 4.6, to: 11.6, foot: -10.6 };
// How far from its middle a triangle still carries you, and a plate.
const TRIANGLE_REACH = 4.4;
const PLATE_REACH = 1.9;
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
  for (const [fromX, toX, fromZ, toZ, height] of FLOORS) {
    if (x > fromX && x < toX && z > fromZ && z < toZ) {
      take(height);
    }
  }
  for (const [middleX, height, middleZ] of TRIANGLE_CENTRES) {
    if (Math.hypot(x - middleX, z - middleZ) < TRIANGLE_REACH) {
      take(height + 0.05);
    }
  }
  for (const [middleX, height, middleZ] of PLATE_CENTRES) {
    if (Math.hypot(x - middleX, z - middleZ) < PLATE_REACH) {
      take(height + 0.05);
    }
  }
  const aside = Math.abs(x);
  if (aside > STEPS.from && aside < STEPS.to && z > TERRACE.to && z < STEPS.foot) {
    take(TERRACE.height * (1 - (z - TERRACE.to) / (STEPS.foot - TERRACE.to)));
  }
  return best;
}

// How far outside the hall a place is, in metres; 0 inside.
export function awayFromHall(x, y, z) {
  // By the way in the hall is narrower, which leaves a corner on the left.
  let intoCorner = 0;
  if (z > HALL.bend && x < HALL.leftFront) {
    intoCorner = Math.min(z - HALL.bend, HALL.leftFront - x);
  }
  const awayX = Math.max(intoCorner, x - HALL.right, HALL.left - x);
  const awayY = Math.max(0, y - HALL.top, HALL.bottom - y);
  const awayZ = Math.max(0, z - HALL.front, HALL.back - z);
  return Math.hypot(awayX, awayY, awayZ);
}

// Explore: where the ruin of the old Tower stands on the wall of the Last City, seen
// from the Tower of Destiny 2, and how big it is. In the game it leans over the wall to
// the east: from Zavala's balcony it is to the left of the City. The wall's own bend
// gives the rest of the place; how far off it is, is our reading of the pictures.
//
// The ruin has its own metres: x grows to the east, y up along its leaning middle and z
// to the south, where the City is.
import { LEVELS, unit } from "./tower-two-plan.js";

const UP = unit([-0.035, 1, -0.23]);
const EAST = unit([1, 0.035, 0]);
const SOUTH = [
  EAST[1] * UP[2] - EAST[2] * UP[1],
  EAST[2] * UP[0] - EAST[0] * UP[2],
  EAST[0] * UP[1] - EAST[1] * UP[0],
];
const FOOT = [285, LEVELS.wall, 15];

export const OLD_TOWER = {
  foot: FOOT, east: EAST, up: UP, south: SOUTH,
  // How far its walls are from its middle at each height: [y, east and west, south, north].
  walls: [[-16, 35.5, 43, 35.5], [0, 34, 40, 34.6], [57, 30.4, 31.4, 31.6], [70, 30.6, 31.2, 32], [120, 26.6, 23.6, 28.6]],
  // The lower and the upper edge of the red band, where the upper half begins, and where
  // the wall ends and the remains of the plaza begin.
  band: [58, 69], ledge: 120, crown: 141,
  // The tip of the spire that still stands.
  tip: 172,
};

// From the ruin's metres to those of the Tower.
export function fromOld([x, y, z]) {
  const { foot, east, up, south } = OLD_TOWER;
  return [0, 1, 2].map((axis) => {
    return foot[axis] + east[axis] * x + up[axis] * y + south[axis] * z;
  });
}

// From the metres of the Tower to those of the ruin.
export function intoOld(place) {
  const { foot, east, up, south } = OLD_TOWER;
  return [east, up, south].map((way) => {
    return (place[0] - foot[0]) * way[0] + (place[1] - foot[1]) * way[1] + (place[2] - foot[2]) * way[2];
  });
}

// How far the walls are from the middle at a height: [east and west, south, north].
export function wallsAt(y) {
  const { walls } = OLD_TOWER;
  let index = 0;
  while (index < walls.length - 2 && y > walls[index + 1][0]) {
    index += 1;
  }
  const [low, high] = [walls[index], walls[index + 1]];
  const share = Math.max(0, Math.min(1, (y - low[0]) / (high[0] - low[0])));
  return [1, 2, 3].map((column) => {
    return low[column] + (high[column] - low[column]) * share;
  });
}

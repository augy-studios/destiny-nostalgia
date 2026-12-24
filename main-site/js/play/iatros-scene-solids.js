// What stands in the camera's way in Iatros's cave: a coarse map of cubes a metre wide that tells
// where there is rock, a machine or a slab. The room fills it once with everything that stands still.

const CELL_METRES = 1;
// The map covers this many metres to each side of its middle, and this many upwards.
const HALF_WIDTH = 80;
const LOWEST = -40;
const HEIGHT = 110;
const MIDDLE = [0, -10];
// How far the camera stays off things, how near it may come, and how fine the way is searched.
const STAND_OFF = 0.9;
const NEAREST_SHARE = 0.32;
const STEP_METRES = 0.4;

export function createSolids() {
  const wide = Math.ceil((HALF_WIDTH * 2) / CELL_METRES);
  const high = Math.ceil(HEIGHT / CELL_METRES);
  const cells = new Uint8Array(wide * wide * high);

  // The number of the cube a place is in, or -1 outside the map.
  function cellAt(x, y, z) {
    const column = Math.floor((x - MIDDLE[0] + HALF_WIDTH) / CELL_METRES);
    const row = Math.floor((z - MIDDLE[1] + HALF_WIDTH) / CELL_METRES);
    const floor = Math.floor((y - LOWEST) / CELL_METRES);
    if (column < 0 || row < 0 || floor < 0 || column >= wide || row >= wide || floor >= high) {
      return -1;
    }
    return (floor * wide + row) * wide + column;
  }
  function isSolid(x, y, z) {
    const cell = cellAt(x, y, z);
    return cell >= 0 && cells[cell] === 1;
  }

  return {
    // Marks every cube that a triangle passes through. `corners` is x, y, z for each corner in turn.
    add(corners) {
      for (let first = 0; first < corners.length; first += 9) {
        const from = [corners[first], corners[first + 1], corners[first + 2]];
        const sideA = [0, 1, 2].map((axis) => { return corners[first + 3 + axis] - from[axis]; });
        const sideB = [0, 1, 2].map((axis) => { return corners[first + 6 + axis] - from[axis]; });
        const steps = Math.max(1, Math.ceil(Math.max(Math.hypot(...sideA), Math.hypot(...sideB)) / (CELL_METRES * 0.8)));
        for (let a = 0; a <= steps; a += 1) {
          for (let b = 0; b <= steps - a; b += 1) {
            const cell = cellAt(from[0] + (sideA[0] * a + sideB[0] * b) / steps, from[1] + (sideA[1] * a + sideB[1] * b) / steps, from[2] + (sideA[2] * a + sideB[2] * b) / steps);
            if (cell >= 0) {
              cells[cell] = 1;
            }
          }
        }
      }
    },
    isSolid,
    // How much of the way from one place to another is free, as a share of it.
    freeShare(from, to) {
      const way = to.map((value, axis) => { return value - from[axis]; });
      const length = Math.hypot(...way);
      const steps = Math.ceil(length / STEP_METRES);
      for (let step = 1; step <= steps; step += 1) {
        const share = step / steps;
        const [x, y, z] = from.map((value, axis) => { return value + way[axis] * share; });
        if (isSolid(x, y, z) || isSolid(x, y - STAND_OFF * 0.6, z)) {
          return Math.max(NEAREST_SHARE, share - STAND_OFF / length);
        }
      }
      return 1;
    },
  };
}

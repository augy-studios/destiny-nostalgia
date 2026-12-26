// Explore, The Chambers: what you see when you fly out through the cave's wall
// but are still inside the white island. The cave hangs there as one great lump
// of rock in a hollow of dark rock, and not as a blue bubble in the dark. No
// picture shows this place: it is a guess in the style of the cave.
import { lumpsAt } from "../../play/iatros-scene-build.js";
import { PIT, rimAt } from "./iatros-ground.js";

const FULL_TURN = Math.PI * 2;
// The hollow: its floor and its roof. It reaches as far as anyone can fly
// without coming out of the island, whose own skin is hidden meanwhile.
const FLOOR = -222;
const ROOF = 82;
// The cave is measured from here, in this many directions round and down.
const MIDDLE = [0, 6, -8];
const TURNS = 72;
const HEIGHTS = 36;
// The wall is rough: so far before its farthest bit in a direction (and a
// little behind it) only a closer look tells which side of it the eye is on.
const ROUGH_WALL = 16;
const BEHIND_WALL = 1;
// Large triangles are measured in this many steps for each cell they may cover.
const STEPS_PER_CELL = 2;
// The way from the cave's middle to the hole in its roof, and how wide that is:
// the cosine of the angle from its middle to just past its rim.
const HOLE_WAY = [0.2006, 0.7738, -0.6018];
const HOLE_WIDTH = 0.965;

// Builds the hollow's wall into `group`, of the cave's own rock.
export function buildHollow(kit, group) {
  const middle = (FLOOR + ROOF) / 2;
  const half = (ROOF - FLOOR) / 2;
  kit.builder.sheet("rock", 110, 54, (u, v) => {
    const angle = u * FULL_TURN;
    const slant = v * Math.PI;
    // Straight walls and rounded corners: an oval drawn towards a box.
    const wide = Math.max(0, Math.sin(slant)) ** 0.35;
    const high = Math.sign(Math.cos(slant)) * Math.abs(Math.cos(slant)) ** 0.4;
    const far = rimAt(angle) * wide;
    const place = [PIT.x + Math.sin(angle) * far, middle + high * half, PIT.z + Math.cos(angle) * far];
    const bulge = (lumpsAt(place, 34, 0.12) * 17 + lumpsAt(place, 13, 0.1) * 5) / Math.max(40, Math.hypot(place[0] - PIT.x, place[1] - middle, place[2] - PIT.z));
    return [place[0] + (place[0] - PIT.x) * bulge, place[1] + (place[1] - middle) * bulge, place[2] + (place[2] - PIT.z) * bulge];
  }, { isClosed: true, tintAt() { return [0.9, 0.8, 0.85, 0]; } });
  kit.addPieces(group);
}

// The number of the direction a place lies in, seen from the cave's middle,
// and how far away it is.
function lookUp(x, y, z) {
  const wayX = x - MIDDLE[0];
  const wayY = y - MIDDLE[1];
  const wayZ = z - MIDDLE[2];
  const far = Math.max(0.001, Math.hypot(wayX, wayY, wayZ));
  const turn = Math.floor((Math.atan2(wayX, wayZ) / FULL_TURN + 1) * TURNS) % TURNS;
  const height = Math.min(HEIGHTS - 1, Math.floor((Math.acos(Math.min(1, Math.max(-1, wayY / far))) / Math.PI) * HEIGHTS));
  return { far, cell: height * TURNS + turn };
}

// Whether a cell looks out through the hole in the roof.
function isInHole(cell) {
  const slant = ((Math.floor(cell / TURNS) + 0.5) / HEIGHTS) * Math.PI;
  const angle = (((cell % TURNS) + 0.5) / TURNS) * FULL_TURN;
  const wide = Math.sin(slant);
  return Math.sin(angle) * wide * HOLE_WAY[0] + Math.cos(slant) * HOLE_WAY[1] + Math.cos(angle) * wide * HOLE_WAY[2] > HOLE_WIDTH;
}

// Cells no rock was found in take the farthest of their neighbours, again and
// again until all are filled. Only the hole in the roof stays open.
function fillGaps(farthest) {
  let isChanged = true;
  while (isChanged) {
    isChanged = false;
    const before = farthest.slice();
    for (let cell = 0; cell < before.length; cell += 1) {
      if (before[cell] === 0 && !isInHole(cell)) {
        const turn = cell % TURNS;
        const row = cell - turn;
        const neighbours = [row + ((turn + 1) % TURNS), row + ((turn + TURNS - 1) % TURNS), cell - TURNS, cell + TURNS];
        for (const neighbour of neighbours) {
          if (neighbour >= 0 && neighbour < before.length && before[neighbour] > farthest[cell]) {
            farthest[cell] = before[neighbour];
            isChanged = true;
          }
        }
      }
    }
  }
}

// Calls visit(cell, far) for places all over a triangle, close enough together
// that no cell it covers is left out. `array` holds its corners from `first` on.
function walkTriangle(array, first, visit) {
  const [one, two, three] = [0, 3, 6].map((corner) => { return [array[first + corner], array[first + corner + 1], array[first + corner + 2]]; });
  const longest = Math.max(Math.hypot(one[0] - two[0], one[1] - two[1], one[2] - two[2]), Math.hypot(two[0] - three[0], two[1] - three[1], two[2] - three[2]), Math.hypot(three[0] - one[0], three[1] - one[1], three[2] - one[2]));
  const away = Math.max(8, lookUp(...one).far);
  const steps = Math.max(1, Math.min(24, Math.ceil((longest / away / (Math.PI / HEIGHTS)) * STEPS_PER_CELL)));
  for (let right = 0; right <= steps; right += 1) {
    for (let up = 0; up <= steps - right; up += 1) {
      const shareTwo = right / steps;
      const shareThree = up / steps;
      const shareOne = 1 - shareTwo - shareThree;
      const { far, cell } = lookUp(...one.map((value, axis) => { return value * shareOne + two[axis] * shareTwo + three[axis] * shareThree; }));
      visit(cell, far);
    }
  }
}

// Whether a line from `eye` straight away from the cave's middle meets a triangle.
function isBeforeEye(array, first, eye) {
  const way = [eye[0] - MIDDLE[0], eye[1] - MIDDLE[1], eye[2] - MIDDLE[2]];
  const sideA = [0, 1, 2].map((axis) => { return array[first + 3 + axis] - array[first + axis]; });
  const sideB = [0, 1, 2].map((axis) => { return array[first + 6 + axis] - array[first + axis]; });
  const crossed = [way[1] * sideB[2] - way[2] * sideB[1], way[2] * sideB[0] - way[0] * sideB[2], way[0] * sideB[1] - way[1] * sideB[0]];
  const size = sideA[0] * crossed[0] + sideA[1] * crossed[1] + sideA[2] * crossed[2];
  if (Math.abs(size) < 0.000001) {
    return false;
  }
  const gap = [0, 1, 2].map((axis) => { return eye[axis] - array[first + axis]; });
  const shareA = (gap[0] * crossed[0] + gap[1] * crossed[1] + gap[2] * crossed[2]) / size;
  const turned = [gap[1] * sideA[2] - gap[2] * sideA[1], gap[2] * sideA[0] - gap[0] * sideA[2], gap[0] * sideA[1] - gap[1] * sideA[0]];
  const shareB = (way[0] * turned[0] + way[1] * turned[1] + way[2] * turned[2]) / size;
  const along = (sideB[0] * turned[0] + sideB[1] * turned[1] + sideB[2] * turned[2]) / size;
  return shareA >= 0 && shareB >= 0 && shareA + shareB <= 1 && along > 0;
}

// Notes how far the rock of `meshes` goes in every direction. Returns
// isOutside({ x, y, z }): whether a place lies behind all of it.
export function measureShell(meshes) {
  const farthest = new Float32Array(TURNS * HEIGHTS);
  const lists = meshes.map((mesh) => { return mesh.geometry.getAttribute("position").array; });
  for (const array of lists) {
    for (let first = 0; first < array.length; first += 9) {
      walkTriangle(array, first, (cell, far) => {
        farthest[cell] = Math.max(farthest[cell], far);
      });
    }
  }
  fillGaps(farthest);
  // The triangles of the wall in every cell, as [number of the list, first number in it].
  const walls = Array.from(farthest, () => { return []; });
  lists.forEach((array, list) => {
    for (let first = 0; first < array.length; first += 9) {
      let last = -1;
      walkTriangle(array, first, (cell, far) => {
        if (cell !== last && far > farthest[cell] - ROUGH_WALL) {
          walls[cell].push([list, first]);
          last = cell;
        }
      });
    }
  });
  // Whether any rock lies farther out than a place, in its cell or one beside it.
  function hasRockBehind(place, cell) {
    const turn = cell % TURNS;
    const height = (cell - turn) / TURNS;
    for (let up = Math.max(0, height - 1); up <= Math.min(HEIGHTS - 1, height + 1); up += 1) {
      for (let side = -1; side <= 1; side += 1) {
        for (const [list, first] of walls[up * TURNS + ((turn + side + TURNS) % TURNS)]) {
          if (isBeforeEye(lists[list], first, place)) {
            return true;
          }
        }
      }
    }
    return false;
  }
  return function isOutside({ x, y, z }) {
    const { far, cell } = lookUp(x, y, z);
    // Nothing at all that way is the hole in the roof.
    if (farthest[cell] === 0 || far < farthest[cell] - ROUGH_WALL) {
      return false;
    }
    if (far > farthest[cell] + BEHIND_WALL) {
      return true;
    }
    return !hasRockBehind([x, y, z], cell);
  };
}

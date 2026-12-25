// Explore: what holds an orb up in the Well of Infinitude (see
// well-of-infinitude-around.js). The upper sides of everything one can stand on are
// drawn into a map of squares, fine from the prow to the canyon and coarse on the
// hill outside, with several heights to a square, as there are blocks over the
// floor and a roof over it all.

import { LAKE_LEVEL, insideBy } from "./well-of-infinitude-around-plan.js";
import { KIND } from "./well-of-infinitude-around-look.js";

const LEVELS = 5;
const NOTHING = -999;
// The cavern with the canyon, and the hill round it: [least x, least z, squares across, squares back,
// size of a square].
const FINE = { x: -96, z: -146, across: 348, back: 648, size: 0.55 };
const COARSE = { x: -330, z: -360, across: 132, back: 132, size: 5 };
// Rock is solid: whoever comes at it from the side rises over it, from this far
// below its top. Everything else is thin.
const SOLID_ROOM = 6.8;
const ROOM = 1.3;
const STANDING = [KIND.rock, KIND.ice, KIND.panel, KIND.frozen, KIND.floor, KIND.bronze, KIND.pipe, KIND.seam, KIND.bank];

// An empty map of squares.
function makeSheet(shape) {
  const heights = new Float32Array(shape.across * shape.back * LEVELS).fill(NOTHING);
  const solid = new Uint8Array(shape.across * shape.back * LEVELS);
  // Puts a height into a square, the highest first.
  function put(square, height, isSolid) {
    const start = square * LEVELS;
    let level = 0;
    while (level < LEVELS) {
      const old = heights[start + level];
      if (Math.abs(old - height) < 0.5) {
        if (height > old) {
          heights[start + level] = height;
        }
        solid[start + level] = Math.max(solid[start + level], isSolid);
        return;
      }
      if (height > old) {
        break;
      }
      level += 1;
    }
    if (level === LEVELS) {
      return;
    }
    for (let last = LEVELS - 1; last > level; last -= 1) {
      heights[start + last] = heights[start + last - 1];
      solid[start + last] = solid[start + last - 1];
    }
    heights[start + level] = height;
    solid[start + level] = isSolid;
  }
  // Draws one triangle, seen from above.
  function draw(corners, isSolid) {
    const [one, two, three] = corners;
    const area = (two[0] - one[0]) * (three[2] - one[2]) - (three[0] - one[0]) * (two[2] - one[2]);
    if (Math.abs(area) < 1e-6) {
      return;
    }
    const left = Math.max(0, Math.ceil((Math.min(one[0], two[0], three[0]) - shape.x) / shape.size - 0.5));
    const right = Math.min(shape.across - 1, Math.floor((Math.max(one[0], two[0], three[0]) - shape.x) / shape.size - 0.5));
    const near = Math.max(0, Math.ceil((Math.min(one[2], two[2], three[2]) - shape.z) / shape.size - 0.5));
    const far = Math.min(shape.back - 1, Math.floor((Math.max(one[2], two[2], three[2]) - shape.z) / shape.size - 0.5));
    for (let row = near; row <= far; row += 1) {
      const z = shape.z + (row + 0.5) * shape.size;
      for (let column = left; column <= right; column += 1) {
        const x = shape.x + (column + 0.5) * shape.size;
        const second = ((x - one[0]) * (three[2] - one[2]) - (three[0] - one[0]) * (z - one[2])) / area;
        const third = ((two[0] - one[0]) * (z - one[2]) - (x - one[0]) * (two[2] - one[2])) / area;
        if (second < 0 || third < 0 || second + third > 1) {
          continue;
        }
        put(row * shape.across + column, one[1] + (two[1] - one[1]) * second + (three[1] - one[1]) * third, isSolid);
      }
    }
  }
  // The height that holds something at `nearY` in one square, or NOTHING.
  function under(column, row, nearY) {
    if (column < 0 || row < 0 || column >= shape.across || row >= shape.back) {
      return NOTHING;
    }
    const start = (row * shape.across + column) * LEVELS;
    for (let level = 0; level < LEVELS; level += 1) {
      const height = heights[start + level];
      if (height === NOTHING) {
        return NOTHING;
      }
      let room = ROOM;
      if (solid[start + level] === 1) {
        room = SOLID_ROOM;
      }
      if (height < nearY + room) {
        return height;
      }
    }
    return NOTHING;
  }
  // The same between the squares' middles.
  function heightAt(x, z, nearY) {
    const column = (x - shape.x) / shape.size - 0.5;
    const row = (z - shape.z) / shape.size - 0.5;
    const left = Math.floor(column);
    const near = Math.floor(row);
    const own = under(Math.round(column), Math.round(row), nearY);
    if (own === NOTHING) {
      return NOTHING;
    }
    let total = 0;
    for (let step = 0; step < 4; step += 1) {
      const right = step & 1;
      const back = step >> 1;
      const weight = Math.abs(1 - right - (column - left)) * Math.abs(1 - back - (row - near));
      let height = under(left + right, near + back, nearY);
      // A step up or down is no slope.
      if (Math.abs(height - own) > shape.size * 2.2) {
        height = own;
      }
      total += height * weight;
    }
    return total;
  }
  return { draw, heightAt };
}

// Makes groundAt(x, z, nearY) out of all that `works` holds.
export function makeGroundAt(works) {
  const fine = makeSheet(FINE);
  const coarse = makeSheet(COARSE);
  works.eachTriangle((kind, corners) => {
    if (!STANDING.includes(kind)) {
      return;
    }
    const [one, two, three] = corners;
    const up = (two[2] - one[2]) * (three[0] - one[0]) - (two[0] - one[0]) * (three[2] - one[2]);
    const area = Math.hypot(up, (two[1] - one[1]) * (three[2] - one[2]) - (two[2] - one[2]) * (three[1] - one[1]), (two[0] - one[0]) * (three[1] - one[1]) - (two[1] - one[1]) * (three[0] - one[0]));
    if (up < area * 0.42 || Math.max(one[1], two[1], three[1]) < LAKE_LEVEL) {
      return;
    }
    let isSolid = 0;
    if (kind === KIND.floor || kind === KIND.bank) {
      isSolid = 1;
    }
    fine.draw(corners, isSolid);
    coarse.draw(corners, isSolid);
  });
  const answer = { kind: "none", height: 0, still: undefined };
  return function groundAt(x, z, nearY) {
    let eye = 400;
    if (Number.isFinite(nearY)) {
      eye = nearY;
    }
    let height = fine.heightAt(x, z, eye);
    const isOver = x > FINE.x + 2 && z > FINE.z + 2 && x < FINE.x + FINE.across * FINE.size - 2 && z < FINE.z + FINE.back * FINE.size - 2;
    if (!isOver) {
      height = coarse.heightAt(x, z, eye);
    }
    answer.kind = "land";
    answer.height = height;
    if (height < LAKE_LEVEL + 0.08) {
      answer.kind = "none";
      if (insideBy(x, z) > -1) {
        answer.kind = "water";
        answer.height = LAKE_LEVEL;
      }
    }
    return answer;
  };
}

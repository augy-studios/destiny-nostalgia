// Explore: what an orb rests on in the Hall of Heroes round the Pouka Pond (see
// neomuna-pouka-pond-around.js): floors, steps, the pond's rim and bowls, tables and
// roofs, each with its height, and the water of the pond and of the two far pools.

import { BOWLS, BOWL_RADIUS } from "../../fishing/ponds/neomuna-pouka-pond-rim.js";
import { WATER_LEVEL } from "../../fishing/scene-terrain.js";
import { BEDS, COLUMNS, LEVELS, PLAZA, POOLS, TERRACE_X } from "./neomuna-pouka-pond-around-beyond.js";
import { DECK, ROOF } from "./neomuna-pouka-pond-around-outside.js";
import { ENTRANCE, HALL, MEMORIAL, NOOK, PASSAGE, RING, SKYLIGHT } from "./neomuna-pouka-pond-around-plan.js";

// An orb gets up on what is at most this much higher than it is.
const CLIMB = 1.1;
const RIM_TOP = 0.13;
// The seat at the pond, as [half its size, its height] from the outside in.
const SEAT = { x: -7.4, z: -8.1, steps: [[2.6, 0.25], [2.2, 0.41], [1.86, 0.57], [1.6, 0.42]] };

// Whether a place is inside a closed line of { x, z }.
function isInside(line, x, z) {
  let inside = false;
  for (let index = 0; index < line.length; index += 1) {
    const here = line[index];
    const next = line[(index + 1) % line.length];
    if ((here.z > z) !== (next.z > z) && x < ((next.x - here.x) * (z - here.z)) / (next.z - here.z) + here.x) {
      inside = !inside;
    }
  }
  return inside;
}

// The heights at which something can be stood on in the hall, the lowest first.
function hallTops(x, z, tops) {
  tops.push(0.05);
  const away = Math.hypot(x - RING.x, z - RING.z);
  if (away < 1.77) {
    tops.push(3.28);
  } else if (away < 3.3) {
    tops.push(0.66);
  } else if (away < 5.42) {
    tops.push(0.41);
  } else if (away < 11) {
    tops.push(0.14);
  }
  const inNook = Math.hypot(x - NOOK.x, z - NOOK.z);
  if (inNook < 6.7) {
    tops.push(0.2);
    if (inNook > 2 && inNook < 3 && z < NOOK.z - 1) {
      tops.push(1.2);
    }
    if (inNook > 4.9 && inNook < 6 && z > NOOK.z + 1.6) {
      tops.push(0.72);
    }
  }
  // The rock heaps, about half way up, and the lounge's seats.
  for (const [heapX, heapZ, reach, high] of [[12.9, 2.1, 1.0, 0.7], [14.6, 15.4, 0.75, 0.55], [-13.9, 1.8, 0.7, 0.5]]) {
    if (Math.hypot(x - heapX, z - heapZ) < reach) {
      tops.push(high);
    }
  }
  if (z > 28 && z < 31.2 && ((x > -13.3 && x < -12.3) || (x > -6.4 && x < -5.5))) {
    tops.push(0.62);
  }
  if (Math.hypot(x + 9, z - 29.4) < 0.94) {
    tops.push(0.58);
  }
  if (x > HALL.sideX - 0.2 && Math.abs(z - MEMORIAL.z) < 3.3) {
    tops.push(0.24);
  }
}

// Those of the memorial room.
function memorialTops(x, z, tops) {
  const across = z - MEMORIAL.z;
  tops.push(LEVELS.floor);
  if (Math.hypot(x - PLAZA.x, across) < PLAZA.radius) {
    tops.push(LEVELS.plaza);
  }
  if (x > PLAZA.x && x < TERRACE_X + 0.4 && Math.abs(across) < POOLS.near) {
    tops.push(LEVELS.plaza + 0.07);
    if (x > 33.4 && x < 47.6 && Math.abs(across) < 1.1) {
      tops.push(LEVELS.plaza + 0.62);
    }
  }
  if (x > TERRACE_X) {
    tops.push(LEVELS.floor + Math.min(1, (x - TERRACE_X) / 2.5) * (LEVELS.terrace - LEVELS.floor));
  }
  for (const [bedX, bedZ, halfLong, halfWide] of BEDS) {
    if (Math.abs(x - bedX) < halfLong && Math.abs(z - bedZ) < halfWide) {
      tops.push(LEVELS.floor + 0.62);
    }
  }
  for (const [columnX, columnZ] of COLUMNS) {
    const away = Math.hypot(x - columnX, z - columnZ);
    if (away < 2.5) {
      tops.push(1.8);
    } else if (away < 3.6) {
      tops.push(0.71);
    }
  }
  if (Math.abs(across) > MEMORIAL.halfWide - 2.2) {
    tops.push(4.1);
  }
}

// Makes groundAt(x, z, nearY) for the whole map. `edge` is the line of the water's edge.
export function makeHallGround(edge) {
  const found = { height: 0, kind: "none", still: WATER_LEVEL };
  const tops = [];
  const box = { fromX: Infinity, toX: -Infinity, fromZ: Infinity, toZ: -Infinity };
  for (const step of edge) {
    box.fromX = Math.min(box.fromX, step.x);
    box.toX = Math.max(box.toX, step.x);
    box.fromZ = Math.min(box.fromZ, step.z);
    box.toZ = Math.max(box.toZ, step.z);
  }

  // How high the pond's rim, seat and bowls are, or null over its open water.
  function pondTop(x, z) {
    for (const [bowlX, bowlZ] of BOWLS) {
      if (Math.hypot(x - bowlX, z - bowlZ) < BOWL_RADIUS) {
        return WATER_LEVEL + 0.56;
      }
    }
    const fromSeat = Math.max(Math.abs(x - SEAT.x), Math.abs(z - SEAT.z));
    let top = null;
    for (const [half, height] of SEAT.steps) {
      if (fromSeat < half) {
        top = height;
      }
    }
    if (top !== null) {
      return top;
    }
    if (x > box.fromX && x < box.toX && z > box.fromZ && z < box.toZ && isInside(edge, x, z)) {
      return null;
    }
    return RIM_TOP;
  }

  // The highest of the tops that an orb at this height can rest on.
  function restOn(nearY) {
    let best = null;
    for (const top of tops) {
      if (top <= nearY + CLIMB && (best === null || top > best)) {
        best = top;
      }
    }
    if (best === null) {
      found.kind = "none";
      return found;
    }
    found.kind = "land";
    found.height = best;
    return found;
  }

  return function groundAt(x, z, nearY) {
    tops.length = 0;
    const isInHall = Math.abs(x) < HALL.sideX + 0.9 && z > HALL.pondBackZ - 0.9 && z < HALL.backZ + 0.9;
    const isInMemorial = x >= MEMORIAL.fromX - 0.5 && x < MEMORIAL.toX + 1 && Math.abs(z - MEMORIAL.z) < MEMORIAL.halfWide + 1;
    if (isInHall) {
      const isAtSkylight = x > SKYLIGHT.fromX && x < SKYLIGHT.toX && z > SKYLIGHT.fromZ && z < SKYLIGHT.toZ;
      if (isAtSkylight) {
        tops.push(ROOF.skylight + 1.5 * (1 - Math.abs(x) / SKYLIGHT.toX));
      } else {
        tops.push(ROOF.hall + 0.04);
      }
      if (z < -4.4) {
        const top = pondTop(x, z);
        if (top !== null) {
          tops.push(top);
        } else if (nearY < ROOF.hall - CLIMB) {
          found.kind = "water";
          return found;
        }
      } else {
        hallTops(x, z, tops);
      }
      return restOn(nearY);
    }
    if (isInMemorial) {
      const across = Math.abs(z - MEMORIAL.z);
      if (Math.hypot(x - 47, z - MEMORIAL.z) > 12.6) {
        tops.push(ROOF.memorial + 0.04);
      } else {
        tops.push(ROOF.memorial + 0.85 + 2.4 * (1 - Math.hypot(x - 47, z - MEMORIAL.z) / 12.6));
      }
      if (x > POOLS.fromX && x < POOLS.toX && across > POOLS.near && across < POOLS.far && Math.hypot(x - PLAZA.x, across) > PLAZA.radius) {
        tops.push(LEVELS.water);
      } else {
        memorialTops(x, z, tops);
      }
      return restOn(nearY);
    }
    if (x > HALL.sideX && x < MEMORIAL.fromX && Math.abs(z - MEMORIAL.z) < 4) {
      tops.push(0.24, ROOF.hall - 0.04);
      return restOn(nearY);
    }
    if (x > PASSAGE.fromX - 0.4 && x < -HALL.sideX && Math.abs(z - ENTRANCE.z) < PASSAGE.halfWide + 0.4) {
      tops.push(0.03, ROOF.passage + 0.04);
      return restOn(nearY);
    }
    if (x > DECK[0] && x < DECK[1] && z > DECK[2] && z < DECK[3]) {
      tops.push(0.04);
      return restOn(nearY);
    }
    found.kind = "none";
    return found;
  };
}

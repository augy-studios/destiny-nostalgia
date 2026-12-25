// Explore: measures of Clarity Control and the Morning Star, in metres, and what
// is under a place in them. North is -z.
//
// There are two halves that never show at once: Clarity Control, deep under the
// ice of Europa (area 0), and the Morning Star, the station above it (area 1).
// The four pods in the north wall of the hall go up; those in the station's south
// wall go down again.
import { arc } from "./atraks-builder.js";

export const CRYPT = 0;
export const STATION = 1;

/* ---- Clarity Control ---- */

export const HALL = { west: -12, east: 12, north: -14, south: 5, ceiling: 9, ledge: 0.9, ledgeSouth: -10.6 };
export const PODS = [-6.9, -2.3, 2.3, 6.9];
export const POD = { half: 1.42, spring: 2.5, depth: 1.9 };
// The openings in the hall's side walls.
export const GATE = { north: -8.6, south: 0.8, height: 3 };
// The side rooms, as the red one in the east lies; the yellow one is its mirror
// image. `inner` is the wall to the hall, `outer` the coloured one.
export const SIDE = { inner: 12.6, outer: 37, north: -26, south: 9, ceiling: 8.6, pit: -2.4 };
export const LAB = { west: -12, east: 12, north: 5, south: 21, floor: -2.4, ceiling: 7.6 };
export const EXO = { x: 0, z: 13 };
export const CONTROL = { west: -9, east: 9, north: 21, south: 32, ceiling: 5.2 };
// The way on from the control room, and the deck before the statue.
export const PASSAGE = { west: -2, east: 2, north: 32, south: 39, ceiling: 3.6 };
export const DECK = { west: -17, east: 17, north: 39, south: 43.5 };
export const STATUE = { x: 0, y: -3.6, z: 57, plate: 5.4 };
export const CAVE = { x: 0, y: 1, z: 57, across: 22, up: 13.5, along: 19 };
export const SHAFT = { west: 27, east: 41, north: 40, south: 54, floor: -5, top: 30, lift: 5.4 };
export const LINK = { north: 44.6, south: 48.4, height: 3.6 };
// The snow above it all, and the pit in the ice the rooms stand in.
export const SURFACE = 13;
export const PIT = { x: 0, z: 25, across: 50, along: 62, floor: -8 };

/* ---- The Morning Star ---- */

export const STAGE = { radius: 10.5, height: 5, stem: 2.3 };
export const FLOOR = { half: 17, north: -21, south: 19 };
export const UPPER = 5;
export const LEDGE_SOUTH = 24;
export const WINDOW = { z: -29, half: 13, foot: 5.4, head: 14 };
// The rooms on both sides of the upper floor, as the eastern one lies.
export const WING = { inner: 17, outer: 30, north: -20, south: 13, ceiling: 5.2 };
export const AIRLOCK = { from: 13, to: 21, middle: 23.5, half: 2.6, height: 3.4 };
export const LOWER_LOCK = { from: 17, to: 27, z: -7, half: 3.4, height: 3.9 };
export const ROOF = 15.6;

// The edge of the ledge before the pods: a shallow bow.
const LEDGE_REACH = 23;
export const LEDGE_EDGE = arc(0, 34, LEDGE_REACH, -Math.PI / 2 - 0.83, -Math.PI / 2 + 0.83, 22);

// How far the pit's edge is from its middle in a direction, with an uneven line.
export function pitShareAt(x, z) {
  const angle = Math.atan2(z - PIT.z, x - PIT.x);
  const uneven = 1 + 0.05 * Math.sin(angle * 5 + 1) + 0.035 * Math.sin(angle * 11 + 2.4) + 0.02 * Math.sin(angle * 23);
  const across = Math.abs((x - PIT.x) / PIT.across);
  const along = Math.abs((z - PIT.z) / PIT.along);
  return ((across ** 4 + along ** 4) ** 0.25) / uneven;
}

// The snow outside the pit.
export function snowAt(x, z) {
  const far = Math.hypot(x, z - 25);
  const waves = Math.sin(x * 0.021 + 0.6) * Math.cos(z * 0.017 - 0.4) * 5 + Math.sin(x * 0.047 + z * 0.039) * 1.8 + Math.sin(x * 0.13 - z * 0.11) * 0.35;
  const rise = Math.max(0, far - 110) / 240;
  const hills = Math.min(rise, 1) * (24 + 26 * Math.sin(Math.atan2(z - 25, x) * 3 + 1.2) + 13 * Math.sin(Math.atan2(z - 25, x) * 8 + far * 0.012));
  return SURFACE + waves * Math.min(1, Math.max(0, far - 62) / 60) + Math.max(hills, -4);
}

// Whether the sunk floor of a side room is here; `x` counts from the hall out.
export function isInSunk(x, z) {
  if (x < 18 || x > 30.5 || z < -20) {
    return false;
  }
  if (z <= 0) {
    return true;
  }
  return Math.hypot(x - 24.25, z) < 6.25;
}

function isWithin(x, z, { west, east, north, south }) {
  return x >= west && x <= east && z >= north && z <= south;
}

// The floor of Clarity Control at a place, or null where there is none.
export function cryptFloorAt(x, z, nearY) {
  if (isWithin(x, z, { ...HALL, north: HALL.north - POD.depth })) {
    if (z < HALL.ledgeSouth) {
      return HALL.ledge;
    }
    if (Math.abs(x) < 3.6 && z < HALL.ledgeSouth + 1.8) {
      return HALL.ledge * (1 - (z - HALL.ledgeSouth) / 1.8);
    }
    return 0;
  }
  const out = Math.abs(x);
  if (out > HALL.east && out < SIDE.outer && z > SIDE.north && z < SIDE.south) {
    if (!isInSunk(out, z)) {
      return 0;
    }
    if (z < -14.4 && out > 21 && out < 27.5) {
      return SIDE.pit * (1 - Math.min(1, (-14.4 - z) / 5.6));
    }
    if (x < 0 && nearY > -0.6 && z > -8 && z < -5.4) {
      return 0.05;
    }
    return SIDE.pit;
  }
  if (isWithin(x, z, LAB)) {
    if (Math.hypot(x - EXO.x, z - EXO.z) < 4.6) {
      return LAB.floor + 0.5;
    }
    return LAB.floor;
  }
  if (isWithin(x, z, CONTROL) || isWithin(x, z, PASSAGE)) {
    return 0;
  }
  if (isWithin(x, z, DECK) && nearY > -1.6) {
    return 0;
  }
  if (Math.hypot(x - STATUE.x, z - STATUE.z) < STATUE.plate) {
    return STATUE.y;
  }
  if (isWithin(x, z, SHAFT)) {
    if (nearY > SHAFT.lift - 1.5 && Math.hypot(x - 34, z - 47) < 4.8) {
      return SHAFT.lift;
    }
    return SHAFT.floor;
  }
  if (x > 17 && x < SHAFT.west && z > LINK.north && z < LINK.south) {
    return -4.2;
  }
  if (Math.hypot((x - CAVE.x) / CAVE.across, (z - CAVE.z) / CAVE.along) < 1) {
    return caveFloorAt(x, z);
  }
  return null;
}

// The lumpy ice at the foot of the cave.
export function caveFloorAt(x, z) {
  const share = Math.hypot((x - CAVE.x) / CAVE.across, (z - CAVE.z) / CAVE.along);
  const lumps = Math.sin(x * 0.9 + 1) * Math.cos(z * 0.8) * 0.35 + Math.sin(x * 2.1 + z * 1.7) * 0.18;
  const nearPlate = Math.min(1, Math.max(0, Math.hypot(x - STATUE.x, z - STATUE.z) - STATUE.plate) / 5);
  return -4.7 + lumps * nearPlate + 3.4 * Math.max(0, share - 0.55) ** 2 * 4;
}

// The same for the station. The upper floor counts for whoever is up there.
export function stationFloorAt(x, z, nearY) {
  const out = Math.abs(x);
  const isUp = nearY > UPPER - 1.4;
  if (isUp) {
    if (Math.hypot(x, z) < STAGE.radius) {
      return STAGE.height;
    }
    if (out >= WING.inner && out < WING.outer && z > WING.north && z < WING.south) {
      return UPPER;
    }
    if (Math.abs(out - AIRLOCK.middle) < AIRLOCK.half && z >= WING.south && z < AIRLOCK.to) {
      return UPPER;
    }
    if (out < 17 && z < LEDGE_SOUTH + 1.9 && Math.hypot(x, z - 34) < LEDGE_REACH) {
      return UPPER;
    }
    if (out < WING.inner && z < FLOOR.north && z > WINDOW.z) {
      return UPPER;
    }
  }
  if (out < FLOOR.half && z > FLOOR.north && z < FLOOR.south) {
    return 0;
  }
  if (out >= LOWER_LOCK.from && out < LOWER_LOCK.to && Math.abs(z - LOWER_LOCK.z) < LOWER_LOCK.half) {
    return 0;
  }
  return null;
}

/* ---- The pods ---- */

// The pod an orb at `place` has flown into, as the place it comes out at, or null.
export function podAt(area, place) {
  for (const x of PODS) {
    if (Math.abs(place.x - x) > POD.half + 0.2) {
      continue;
    }
    if (area === CRYPT) {
      const height = place.y - HALL.ledge;
      if (place.z < HALL.north - 0.5 && place.z > HALL.north - POD.depth - 0.4 && height > -0.5 && height < POD.spring + POD.half) {
        return { area: STATION, at: [x, UPPER + 1.6, LEDGE_SOUTH - 2.6], yaw: 0, pitch: 0 };
      }
    } else {
      const height = place.y - UPPER;
      if (place.z > LEDGE_SOUTH + 0.5 && place.z < LEDGE_SOUTH + POD.depth + 0.4 && height > -0.5 && height < POD.spring + POD.half) {
        return { area: CRYPT, at: [x, HALL.ledge + 1.6, HALL.north + 2.6], yaw: Math.PI, pitch: 0 };
      }
    }
  }
  return null;
}

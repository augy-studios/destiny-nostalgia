// Explore, Restricted: the way in from the porch to the hall, after a video of
// the raid that shows all of it without a cut. In the building's frame (see
// crypt-security-plan.js): x goes along the building, z into it, y up from the
// porch's floor. From the porch a dark storage room, then the white entry hall,
// where one turns right; from there straight on: up a slatted ramp to a ledge,
// through the long specimen hall and a second teal hall, down one flight of stairs
// and through a small violet airlock into the hall's north east corner.
import { HALL_AT, toBuilding, toHall } from "./crypt-security-plan.js";
import { DOOR_HALF } from "./crypt-security-stairs-plan.js";

// The straight part runs west along this line.
export const AXIS = 2.6;
export const HIGH = 2.45;
export const LOW = -1.25;

// The gates that stand ajar: the middle of the gap, and half of it.
export const GATE = { x: -0.5, half: 0.95, top: 5.6 };
export const STORAGE = { west: -7.6, east: 6.6, north: -23.9, south: -12.4, top: 4.2 };
export const ENTRY = { west: -28.2, east: 9.6, north: -11.8, south: 13.6, top: 8.4 };
// The slatted ramp up to the ledge.
export const RAMP = { foot: -7.6, head: -13.6, half: 1.65 };
export const SPECIMEN = { east: -28.8, west: -74.2, half: 6, top: 5 };
export const SECOND = { east: -74.8, west: -93.2, half: 6, top: 4.6 };
export const CABINETS = { east: -93.8, west: -104.9, half: 4.5, top: 5.2 };
export const FLIGHT = { head: -95.7, foot: -102, half: 1.45, steps: 20 };
export const LOCK = { east: -105.4, west: -111.2, half: 2.3, top: 3.4 };

const DOOR_UP = 1.44;

// The doors that slide apart: where in the building, how wide each half goes, and
// from how far off they open and shut. The last one is that of the hall's corner.
function doorAt(x, floor, open) {
  const { x: hallX, z: hallZ } = toHall(x, AXIS);
  return { spot: [x, floor + DOOR_UP, AXIS], at: [hallX, floor + DOOR_UP - HALL_AT.y, hallZ], slide: 1.12, open, shut: open + 1.2 };
}
export const WAY_DOORS = {
  entry: doorAt(-28.5, HIGH, 5.4),
  specimen: doorAt(-74.5, HIGH, 5.4),
  second: doorAt(-93.5, HIGH, 5.2),
  lock: doorAt(-105.15, LOW, 4.6),
  corner: doorAt(HALL_AT.x + 31.58, LOW, 4.6),
};

// Slow at both ends, for a share that may lie outside 0 to 1.
export function smoothShare(share) {
  const within = Math.min(1, Math.max(0, share));
  return within * within * (3 - 2 * within);
}

// The rooms, each with the sides it ends at and its heights. `from` is its lowest
// floor and `top` how high one can be in it.
const ROOMS = {
  storage: { ...STORAGE, from: 0 },
  entry: { ...ENTRY, from: 0 },
  specimen: { ...SPECIMEN, north: AXIS - SPECIMEN.half, south: AXIS + SPECIMEN.half, from: HIGH, top: HIGH + SPECIMEN.top },
  second: { ...SECOND, north: AXIS - SECOND.half, south: AXIS + SECOND.half, from: HIGH, top: HIGH + SECOND.top },
  cabinets: { ...CABINETS, north: AXIS - CABINETS.half, south: AXIS + CABINETS.half, from: LOW, top: HIGH + CABINETS.top },
  lock: { ...LOCK, north: AXIS - LOCK.half, south: AXIS + LOCK.half, from: LOW, top: LOW + LOCK.top },
};
// What lies between two rooms, wall and door: x or z from and to, and its two rooms.
const REACH = 0.62;

// Which room a place of the building's frame is in, or null.
export function wayRoomAt(x, y, z) {
  for (const [name, room] of Object.entries(ROOMS)) {
    if (x > room.west - REACH && x < room.east && z > room.north - REACH && z < room.south && y > room.from - 0.5 && y < room.top) {
      // Only the doorways lead through the walls.
      const isInWall = x < room.west || z < room.north;
      const isAtDoor = (x < room.west && Math.abs(z - AXIS) < DOOR_HALF) || (z < room.north && Math.abs(x - GATE.x) < GATE.half + 0.3);
      if (!isInWall || isAtDoor) {
        return name;
      }
    }
  }
  return null;
}

// The room nearest to a place of the building's frame that is in none of them.
export function wayRoomNear(x, y, z) {
  let nearest = null;
  let least = Infinity;
  for (const [name, room] of Object.entries(ROOMS)) {
    const across = Math.max(room.west - x, x - room.east, 0);
    const up = Math.max(room.from - y, y - room.top, 0);
    const deep = Math.max(room.north - z, z - room.south, 0);
    const away = Math.hypot(across, up, deep);
    if (away < least) {
      least = away;
      nearest = name;
    }
  }
  return nearest;
}

// The sides of a room: its lowest and its highest corner.
export function wayRoomSides(name) {
  const { west, east, north, south, from, top } = ROOMS[name];
  return { low: [west, from, north], high: [east, top, south] };
}

// The same as wayRoomAt() for a place in the hall's frame, as the eye's is.
export function wayRoomOf({ x, y, z }) {
  const spot = toBuilding(x, z);
  return wayRoomAt(spot.x, y + HALL_AT.y, spot.z);
}

// The stairs' own floor at an x.
function flightHeightAt(x) {
  const share = Math.min(1, Math.max(0, (FLIGHT.head - x) / (FLIGHT.head - FLIGHT.foot)));
  return HIGH + (LOW - HIGH) * share;
}

// The bank under the edge of the entry hall's ledge: its height at an x.
export function bankHeightAt(x) {
  return HIGH * smoothShare((-10.4 - x) / 3.6);
}

// The teal floors turn up into slopes along the walls.
export function slopeHeightAt(aside, from, to, height) {
  return height * smoothShare((aside - from) / (to - from));
}

// The ground of the way in, and the ceiling over it, in the building's frame, for
// something at a height; null where there is none of it.
export function wayGroundAt(x, z, nearY) {
  const name = wayRoomAt(x, Math.max(nearY, LOW), z);
  if (name === null) {
    return null;
  }
  const aside = AXIS - z;
  if (name === "storage") {
    return { height: 0, ceiling: STORAGE.top - 0.5 };
  }
  if (name === "entry") {
    let height = bankHeightAt(x);
    if (Math.abs(aside) < RAMP.half) {
      height = HIGH * Math.min(1, Math.max(0, (RAMP.foot - x) / (RAMP.foot - RAMP.head)));
    }
    let ceiling = ENTRY.top - 0.5;
    if (x < -20.4) {
      ceiling = HIGH + 3.1;
    }
    return { height, ceiling };
  }
  if (name === "specimen") {
    return { height: HIGH + slopeHeightAt(aside, 2.6, 5.4, 1.5), ceiling: HIGH + SPECIMEN.top - 0.5 };
  }
  if (name === "second") {
    return { height: HIGH + slopeHeightAt(Math.abs(aside), 2.7, 5, 1.35), ceiling: HIGH + SECOND.top - 0.6 };
  }
  if (name === "cabinets") {
    const isLow = nearY < HIGH - 0.3 && x < FLIGHT.foot;
    if (Math.abs(aside) < FLIGHT.half || isLow) {
      let ceiling = HIGH + CABINETS.top - 0.5;
      if (isLow) {
        ceiling = HIGH - 0.75;
      }
      return { height: flightHeightAt(x), ceiling };
    }
    return { height: HIGH, ceiling: HIGH + CABINETS.top - 0.5 };
  }
  return { height: LOW, ceiling: LOW + LOCK.top - 0.4 };
}

// Whether a door of the way in should stand open for an eye of the hall's frame.
export function isWayDoorWanted(name, eye, isOpenNow) {
  const door = WAY_DOORS[name];
  let reach = door.open;
  if (isOpenNow) {
    reach = door.shut;
  }
  return Math.hypot(eye.x - door.at[0], (eye.y - door.at[1]) * 1.4, eye.z - door.at[2]) < reach;
}

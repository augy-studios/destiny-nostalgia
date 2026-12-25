// Explore: the measures of the way down under the hatch of Ishtar
// Chronoscopic Analysis, and where its floor is. The door in the street opens
// on a square collar; from its sill a long, steep shaft leads down towards the
// Spire, to a landing and the hall with the locked door. Pure sums, no drawing.
import { HATCH_HALF, HATCH_MIDDLE } from "../../play/reestablish-power-scene-town.js";

// The collar under the door: its walls, and the sill all round at its foot.
export const COLLAR = { half: HATCH_HALF, near: HATCH_MIDDLE - HATCH_HALF, far: HATCH_MIDDLE + HATCH_HALF, sill: -4.6 };
// The shaft: half as wide as this on each side, where its floor starts, how
// steeply it falls (metres down for each metre on), and how high it is,
// measured square to the floor.
export const SHAFT = { half: 4.5, startZ: COLLAR.far - 1, startY: COLLAR.sill, steepness: 1.15, footZ: -18.4, high: 6.4 };
const SLANT = Math.hypot(1, SHAFT.steepness);
// One metre down the slope, as [y, z], and the height of the shaft straight up.
export const DOWNWARDS = [-SHAFT.steepness / SLANT, -1 / SLANT];
export const UPRIGHT_HIGH = SHAFT.high * SLANT;
export const SHAFT_LONG = (SHAFT.startZ - SHAFT.footZ) * SLANT;
// The floor of the landing and the hall.
export const LOW_FLOOR = SHAFT.startY - (SHAFT.startZ - SHAFT.footZ) * SHAFT.steepness;
export const LANDING = { half: 5.2, high: 8.2, start: 0, end: -26 };
// Where the slanting ceiling meets the level one.
LANDING.start = SHAFT.footZ - (UPRIGHT_HIGH - LANDING.high) / SHAFT.steepness;
export const HALL = { half: 15, high: 16, near: LANDING.end, far: -45 };
// The opening to the vents in the left wall of the hall, and how far one can fly into it.
export const VENT = { from: -38.4, to: -37.2, low: 9.2, high: 11.8, deep: 4.5 };
// Past this the cliff may be nearer than the hall's end. Coming from the open
// air one sees only the cliff here; the hall shows to those already in it.
const CLIFF_NEAR = -38;

// How high the slope lies at a place along it.
function slopeAt(z) {
  return SHAFT.startY - (SHAFT.startZ - z) * SHAFT.steepness;
}

// The floor and the ceiling over a place, [low, high], or null outside.
export function roomAt(x, z) {
  const across = Math.abs(x);
  if (z <= COLLAR.far && z >= COLLAR.near && across <= COLLAR.half) {
    if (across > SHAFT.half || z > SHAFT.startZ) {
      return [COLLAR.sill, 0];
    }
    return [slopeAt(z), 0];
  }
  if (z < COLLAR.near && z >= LANDING.start && across <= SHAFT.half) {
    return [Math.max(slopeAt(z), LOW_FLOOR), slopeAt(z) + UPRIGHT_HIGH];
  }
  if (z < LANDING.start && z >= LANDING.end && across <= LANDING.half) {
    return [LOW_FLOOR, LOW_FLOOR + LANDING.high];
  }
  if (z < HALL.near && z >= HALL.far && across <= HALL.half) {
    return [LOW_FLOOR, LOW_FLOOR + HALL.high];
  }
  if (x < -HALL.half && x > -HALL.half - VENT.deep && z > VENT.from && z < VENT.to) {
    return [LOW_FLOOR + VENT.low, LOW_FLOOR + VENT.high];
  }
  return null;
}

// Whether a place is inside, below the street.
export function isInShaft({ x, y, z }) {
  const room = roomAt(x, z);
  return room !== null && y > room[0] && y < Math.min(room[1], -0.2);
}

// Whether a place inside may lie in front of the cliff.
export function isPastCliff(z) {
  return z < CLIFF_NEAR;
}

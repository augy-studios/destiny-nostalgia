// Explore, Restricted: the way down to the basement, in metres, after pictures
// of the raid. x goes east, z south and y up, as in the lab's own plan. Behind
// the round doors of both halves lies ONE red passage. In the middle of its
// north wall, which leans, is a third door; behind that a dark flight of stairs
// goes down to a tunnel, and a fourth door opens to the middle of the basement.
// No picture shows the stairs themselves: their length and steps are a guess.
import { BASEMENT_CEILING, BASEMENT_FLOOR, DOOR_BLOCK, WAY_DOWN } from "../../play/crypt-security-scene-plan.js";

const QUARTER = Math.PI / 2;

// The passage: how far its end walls stand from the middle, the feet of its long
// walls, how far these lean out, its ceiling and its floor.
export const PASSAGE = { inner: 3, north: 17.3, south: 21.45, northLean: 0.37, southLean: 0.17, top: 3.95, floor: 0.03 };
// All four doors are alike: half as wide as high, and round the corner.
export const DOOR_HALF = 1.34;
export const DOOR_TALL = 2.72;
export const DOOR_BEND = 0.3;

// The stairs.
export const STAIR_HALF = WAY_DOWN.hallOpening.half;
export const HEAD = WAY_DOWN.hallOpening.south;
export const STEP_COUNT = 28;
export const STEP_HEIGHT = -BASEMENT_FLOOR / STEP_COUNT;
export const STEP_DEPTH = 0.22;
const SLOPE = STEP_HEIGHT / STEP_DEPTH;
export const FOOT = HEAD - STEP_COUNT * STEP_DEPTH;

// The space over the stairs: high behind the door, then low where it dips under
// the hall's floor, then along with the steps.
export const HIGH_CEILING = 3.05;
export const DIP = { south: 15, north: WAY_DOWN.hallOpening.north, y: -0.13 };

// The tunnel at the foot. Its walls reach back past the last steps.
export const TUNNEL = { half: 2.65, north: 6.6, south: 12.9, ceiling: BASEMENT_CEILING - 0.25 };
export const MOUTH = DIP.north - (DIP.y - TUNNEL.ceiling) / SLOPE;
// The wall with the fourth door, as the basement's middle room sees it.
export const MIDDLE_WALL = 6.2;

// A place on a wall that is turned and leans: across, up and out of it.
export function onWall({ x, y, z, turn, lean }, [across, up, out]) {
  const height = up * Math.cos(lean) - out * Math.sin(lean);
  const forward = up * Math.sin(lean) + out * Math.cos(lean);
  return [x + across * Math.cos(turn) + forward * Math.sin(turn), y + height, z - across * Math.sin(turn) + forward * Math.cos(turn)];
}

// The walls that doors hang in, for onWall() and the modeller's at().
export const NORTH_WALL = { x: 0, y: 0, z: PASSAGE.north, turn: 0, lean: -PASSAGE.northLean };
export const SOUTH_WALL = { x: 0, y: 0, z: PASSAGE.south, turn: Math.PI, lean: -PASSAGE.southLean };

// The doors: the middle of each, how it is turned, how near an eye makes it open
// and from how far it shuts again (closer from inside the passage, so that both
// round doors stay shut for somebody in its middle).
export const DOORS = {
  west: { at: [-DOOR_BLOCK.right + 0.35, 1.62, 19.7], turn: -QUARTER, lean: 0, slide: 1.1, open: 4.8, shut: 5.8, openInside: 2.3, shutInside: 3.1 },
  east: { at: [DOOR_BLOCK.right - 0.35, 1.62, 19.7], turn: QUARTER, lean: 0, slide: 1.1, open: 4.8, shut: 5.8, openInside: 2.3, shutInside: 3.1 },
  stairs: { at: onWall(NORTH_WALL, [0, 1.62, -0.3]), turn: 0, lean: -PASSAGE.northLean, slide: 1.12, open: 3.3, shut: 4.2, openInside: 3.3, shutInside: 4.2 },
  basement: { at: [0, BASEMENT_FLOOR + 1.44, 6.4], turn: 0, lean: 0, slide: 1.12, open: 4.6, shut: 5.6, openInside: 4.6, shutInside: 5.6 },
};

// The height of the slope over the edges of the steps at a z.
export function slopeAt(z) {
  return Math.min(0, Math.max(BASEMENT_FLOOR, (z - HEAD) * SLOPE));
}

// How far north the leaning wall of the passage stands at a height.
function northWallAt(y) {
  return PASSAGE.north - y * Math.tan(PASSAGE.northLean);
}

// The height of the ceiling over the stairs and the tunnel at a z.
export function ceilingAt(z) {
  if (z >= DIP.south) {
    return Math.max(0, Math.min(HIGH_CEILING, (PASSAGE.north - z) / Math.tan(PASSAGE.northLean)));
  }
  if (z >= DIP.north) {
    return DIP.y + ((z - DIP.north) / (DIP.south - DIP.north)) * (HIGH_CEILING - DIP.y);
  }
  return Math.max(TUNNEL.ceiling, DIP.y - (DIP.north - z) * SLOPE);
}

// A low sill over which the ground rises gently on both sides: how high it is
// `gap` metres from its middle.
function sillAt(gap, height) {
  return height * Math.min(1, Math.max(0, (0.75 - gap) / 0.35));
}

// The ground of the way down for something at a height, or null where there is
// none: the sills of the doors, the steps, or the tunnel's floor.
export function stairGroundAt(x, z, nearY) {
  const out = Math.abs(x);
  if (nearY > -0.6 && nearY < 3) {
    if (Math.abs(z - DOORS.east.at[2]) < DOOR_HALF && Math.abs(out - DOORS.east.at[0]) < 0.75) {
      return sillAt(Math.abs(out - DOORS.east.at[0]), 0.26);
    }
    if (out < STAIR_HALF && z >= HEAD && z < HEAD + 1.1) {
      return sillAt(Math.abs(z - HEAD - 0.35), 0.26) * Math.min(1, (z - HEAD) / 0.3);
    }
  }
  if (out < STAIR_HALF && z >= FOOT && z < HEAD) {
    const height = slopeAt(z);
    if (nearY > height - 0.8 && nearY < Math.max(ceilingAt(z), height + 2) + 0.2) {
      return height;
    }
  }
  return null;
}

// How high an orb's middle may fly over the steps, or null beside them. It is a
// little lower than the real ceiling, so that somebody who flies in level slides
// down along the steps and never into the hall's floor above them.
export function stairCeilingAt(x, z, nearY) {
  if (Math.abs(x) < STAIR_HALF && z > FOOT && z < HEAD && nearY > slopeAt(z) - 0.8 && nearY < ceilingAt(z)) {
    return slopeAt(z) + 1.7;
  }
  return null;
}

// Which part of the way down an eye is in: "passage", "stairs", "tunnel", or
// null for none of them.
export function partAt({ x, y, z }) {
  const out = Math.abs(x);
  if (y > -0.1 && y < PASSAGE.top && out < DOOR_BLOCK.right - 0.3 && z > northWallAt(y) && z < PASSAGE.south + y * Math.tan(PASSAGE.southLean)) {
    if (out < PASSAGE.inner || Math.abs(z - DOORS.east.at[2]) < DOOR_HALF) {
      return "passage";
    }
  }
  if (out < TUNNEL.half && z > DOORS.basement.at[2] && z < TUNNEL.south && y > BASEMENT_FLOOR - 0.2 && y < TUNNEL.ceiling) {
    return "tunnel";
  }
  if (out < STAIR_HALF && z > MOUTH && z < HEAD + 0.4 && y > slopeAt(z) - 0.3 && y < ceilingAt(z)) {
    return "stairs";
  }
  return null;
}

// Slow at both ends, for a share that may lie outside 0 to 1.
function smoothShare(share) {
  const within = Math.min(1, Math.max(0, share));
  return within * within * (3 - 2 * within);
}

// How far down an eye is: 0 at the top and 1 under the basement's ceiling.
export function depthShareAt(y) {
  return smoothShare((0.85 - y) / (0.85 - BASEMENT_CEILING));
}

// How much of the way's own dark red air there is round an eye: none in the
// round doors and the fourth one, all of it between them.
export function ownAirAt({ x, z }) {
  return Math.min(smoothShare((DOORS.east.at[0] - Math.abs(x)) / 1.1), smoothShare((z - DOORS.basement.at[2]) / 2.4));
}

// Whether a door should stand open for an eye.
export function isDoorWanted(name, eye, isOpenNow) {
  const door = DOORS[name];
  const isInside = partAt(eye) !== null;
  // The round doors stay as they are for somebody on the stairs or below.
  if ((name === "west" || name === "east") && eye.y < -0.6) {
    return false;
  }
  // The third door only opens for the passage and the stairs, the fourth only for the tunnel
  // and the basement: not for somebody in the hall over them.
  if (name === "stairs" && !isInside) {
    return false;
  }
  if (name === "basement" && eye.y > BASEMENT_CEILING) {
    return false;
  }
  let reach = door.open;
  if (isInside && isOpenNow) {
    reach = door.shutInside;
  } else if (isInside) {
    reach = door.openInside;
  } else if (isOpenNow) {
    reach = door.shut;
  }
  return Math.hypot(eye.x - door.at[0], eye.y - door.at[1], eye.z - door.at[2]) < reach;
}

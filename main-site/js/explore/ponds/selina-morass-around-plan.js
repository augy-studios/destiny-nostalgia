// Explore: where everything stands in the Selina Morass (see
// selina-morass-around.js). Metres; -z is north, the way you look at the start,
// and +x is east. The places were measured in a film of somebody playing the
// Dwelling and in Bungie's two pictures of it; what none of them shows (the far
// forest, the land behind the walls) goes on quietly in the same way.

import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";

export const WATER = -0.2;
// The middle of the land and how far it goes; past that it lies under the mist.
export const LAND = { x: 0, z: -30, radius: 122 };
// The way to the brightest part of the sky.
export const SKY_WAY = [-0.36, 0.9, 0.24];

/* ------------------------------------------------------------------ */
/* The hut                                                              */
/* ------------------------------------------------------------------ */

// Angles go from south (0) round to east (a quarter turn).
export const HUT = {
  x: -9.5, z: -28.5, floor: 0.5, radius: 8.3, top: 15.2,
  windowTurn: 0.14, doorTurn: 1.02, windowFoot: 7.4,
  // The room inside.
  roomRadius: 6.4, roomTop: 5.7,
};
// Where the great trunk leaves the roof, and how far up it goes.
export const TRUNK = { x: -11.6, z: -31, foot: 12.8, topX: -15.6, topZ: -35.5, top: 38 };

// How wide the hut is at a height above its floor.
export function hutRadiusAt(above) {
  const share = Math.min(1, Math.max(0, above / HUT.top));
  return HUT.radius * Math.pow(Math.max(0, 1 - Math.pow(share, 2.5)), 0.5);
}

// A place out from the hut's middle: `turn` round it, `away` from it.
export function besideHut(turn, away) {
  return [HUT.x + Math.sin(turn) * away, HUT.z + Math.cos(turn) * away];
}

// The two small round hulls under the root trees: on the right bank, and the pod
// in the west. `turn` is the way the window looks.
export const HULL = { x: 16.6, z: -21.5, turn: -0.36, radius: 3.7, tall: 4, floor: 0.3 };
export const POD = { x: -28.6, z: 6.4, turn: 1.42, radius: 2.9, tall: 3.9, floor: 0.35 };

// How wide a small hull is at a height above its floor.
export function smallHullRadiusAt(hull, above) {
  const share = Math.min(1, Math.max(0, above) / (hull.tall + 0.02));
  return hull.radius * Math.sqrt(Math.max(0.0001, 1 - Math.pow(share, 2.4)));
}

// A place on a small hull: `turn` round it from its window, `above` its floor and
// `before` its skin.
export function besideSmallHull(hull, turn, above, before) {
  const away = smallHullRadiusAt(hull, above) + before;
  return [hull.x + Math.sin(hull.turn + turn) * away, hull.floor + above, hull.z + Math.cos(hull.turn + turn) * away];
}

// The low mossy dome at the hut's left foot, with its row of small lamps.
export const DOME = { x: -19.6, z: -24.6, turn: 0.45 };

// The flat building behind the hut. `turn` is the way its lit door looks; places
// on it go `beside` (to the right of who stands before it and looks at it),
// `above` its floor and `before` its wall.
export const MODULE = { x: -3, z: -50, floor: 1.62, turn: 1.92, left: 4.4, right: 9.8, deep: 9 };
// The lit room in it, in the module's own places: from where to where it goes
// beside the door, how far back, and how high its ceiling is over the floor.
export const MODULE_ROOM = { left: -3.7, right: 5, back: -7.2, top: 3.5 };
// The ledge over the door: how far it hangs out, and how high its underside is.
const MODULE_EAVE = { out: 1.5, high: 5.3, lip: 4.1 };

// Turns a place given beside, above and before the module's door into one in the
// world.
export function moduleAt(beside, above, before) {
  return [
    MODULE.x + Math.cos(MODULE.turn) * beside + Math.sin(MODULE.turn) * before,
    MODULE.floor + above,
    MODULE.z - Math.sin(MODULE.turn) * beside + Math.cos(MODULE.turn) * before,
  ];
}

// Fills in where a place is seen from the module's door: `beside` it and `before`
// its wall.
export function placeByModule(pointX, pointZ, answer) {
  const offX = pointX - MODULE.x;
  const offZ = pointZ - MODULE.z;
  answer.beside = offX * Math.cos(MODULE.turn) - offZ * Math.sin(MODULE.turn);
  answer.before = offX * Math.sin(MODULE.turn) + offZ * Math.cos(MODULE.turn);
}

const byModule = { beside: 0, before: 0 };

// Whether an eye is in the module's lit room, under its roof.
export function isInModule(pointX, pointZ, eyeHeight) {
  if (eyeHeight > MODULE.floor + MODULE_ROOM.top + 0.9) {
    return false;
  }
  placeByModule(pointX, pointZ, byModule);
  return byModule.beside > MODULE_ROOM.left && byModule.beside < MODULE_ROOM.right && byModule.before > -MODULE.deep - 0.3 && byModule.before < 0.05;
}

// Whether an eye is just outside the module's front, under the ledge.
export function isUnderEave(pointX, pointZ, eyeHeight) {
  if (eyeHeight > MODULE.floor + MODULE_EAVE.high) {
    return false;
  }
  placeByModule(pointX, pointZ, byModule);
  return byModule.beside > -MODULE.left - 1.7 && byModule.beside < MODULE.right + 1.9 && byModule.before >= 0.05 && byModule.before < MODULE_EAVE.out + 1;
}
// How high an orb's middle may be under that ledge.
export const EAVE_CEILING = MODULE.floor + MODULE_EAVE.lip - 0.3;

// The rounded wall with the yellow sign, between hut and module.
export const DRUM = { x: -6.5, z: -41.2, radius: 5.1, signTurn: 1.95 };

// The meadow of short grass south of the marsh, on which the light falls.
export const MEADOW = { x: 1.4, z: 20.5, wide: 9.6, deep: 10.5 };

// The lights: place, colour, and how far each one reaches.
const doorPlace = besideHut(HUT.doorTurn, HUT.radius + 2.2);
const lampPlace = besideHut(HUT.windowTurn - 0.13, HUT.radius + 0.7);
export const LAMP = { x: lampPlace[0], y: HUT.floor + 9.35, z: lampPlace[1] };
export const LIGHTS = [
  { at: [doorPlace[0], 1.9, doorPlace[1]], colour: [1, 0.46, 0.17], strength: 7.5 },
  { at: [lampPlace[0], LAMP.y, lampPlace[1]], colour: [1, 0.78, 0.52], strength: 5 },
  // Red under the hull in the east and the pod in the west.
  { at: [HULL.x - 0.46, 0.66, HULL.z + 4.5], colour: [1, 0.17, 0.1], strength: 3.4 },
  { at: [POD.x + 3.7, 0.95, POD.z + 0.7], colour: [1, 0.24, 0.13], strength: 3 },
  // The small lamps of the low dome.
  { at: [DOME.x + 1.1, 1.3, DOME.z + 2.4], colour: [0.86, 1, 0.52], strength: 1 },
  { at: moduleAt(0.6, 3.1, -3.4), colour: [1, 0.44, 0.2], strength: 11 },
  // The room in the hut comes last: it shines on nothing outdoors.
  { at: [HUT.x, 3.9, HUT.z], colour: [1, 0.60, 0.32], strength: 17 },
];

/* ------------------------------------------------------------------ */
/* The water                                                            */
/* ------------------------------------------------------------------ */

// Lines the water follows: x, z, half its width, how deep. The marsh winds from
// under the bent root in the west, past the hut's porch, to the way out in the
// east.
const MARSH = [[4.4, -17.4, 3.2, 0.8], [1.6, -11.4, 6.2, 0.85], [-1.2, -5, 7.6, 0.9], [1.2, 2.2, 8.2, 0.95], [8, 4.4, 7.4, 0.9], [15, 5.2, 5, 0.9], [22.5, 5.2, 3.5, 0.85], [31, 5.6, 2.9, 0.8], [40, 3, 2.2, 0.6]];
const WEST_ARM = [[-1, -5, 4.4, 0.85], [-8.5, -6.4, 4, 0.8], [-17, -8.4, 3.2, 0.8], [-25.5, -9, 3.2, 0.75]];
// Its arm along the foot of the root tree in the east.
const EAST_ARM = [[4, -13.6, 2.4, 0.85], [9.6, -13.8, 2, 0.8], [14.4, -14.4, 1.7, 0.8]];
// A little more of it south of the meadow.
const SOUTH_ARM = [[-14, 43, 2, 0.7], [-4, 38.6, 2.5, 0.8], [3.4, 40.4, 2.2, 0.8], [3, 50, 2.4, 0.8], [-3, 62, 2.8, 0.8]];
// Pools: x, z, radius.
const POOLS = [[0.6, 30.2, 1.9], [-46, -84, 9], [38, -108, 8], [-60, -34, 7]];
// Low banks of grass in the marsh: x, z, half long, half wide, how it is turned,
// how high.
export const ISLETS = [[8.2, -1.6, 3.6, 2, 0.35, 0.62], [-5.6, -10.6, 3.4, 1.7, -0.3, 0.5], [-3.4, 3.4, 2.6, 1.5, 0.5, 0.46], [4.2, 8.2, 2.5, 1.3, -0.2, 0.42], [-0.6, -16.2, 3, 1.4, 0.2, 0.55]];

// How deep a line of water is at a place, 0 beside it. Its banks wander.
function lineDepth(line, pointX, pointZ, wander) {
  let deepest = 0;
  for (let index = 1; index < line.length; index += 1) {
    const from = line[index - 1];
    const to = line[index];
    const wayX = to[0] - from[0];
    const wayZ = to[1] - from[1];
    const along = Math.min(1, Math.max(0, ((pointX - from[0]) * wayX + (pointZ - from[1]) * wayZ) / (wayX * wayX + wayZ * wayZ)));
    const away = Math.hypot(pointX - from[0] - wayX * along, pointZ - from[1] - wayZ * along);
    const half = from[2] + (to[2] - from[2]) * along + wander;
    const depth = from[3] + (to[3] - from[3]) * along;
    deepest = Math.max(deepest, depth * smoothStep(half * 1.45, half * 0.55, away));
  }
  return deepest;
}

// How much of a grass bank stands at a place in the marsh, 0 to 1, times its
// height.
function isletAt(pointX, pointZ, wander) {
  let highest = 0;
  for (const [middleX, middleZ, long, wide, turn, high] of ISLETS) {
    const offX = pointX - middleX;
    const offZ = pointZ - middleZ;
    const along = (offX * Math.cos(turn) + offZ * Math.sin(turn)) / long;
    const across = (offZ * Math.cos(turn) - offX * Math.sin(turn)) / wide;
    const away = Math.hypot(along, across) + wander * 0.14;
    highest = Math.max(highest, smoothStep(1.25, 0.55, away) * high);
  }
  return highest;
}

// How much is dug out of the ground for water at a place, in metres.
function dugAt(pointX, pointZ, wander) {
  let depth = Math.max(lineDepth(MARSH, pointX, pointZ, wander), lineDepth(WEST_ARM, pointX, pointZ, wander * 0.7), lineDepth(EAST_ARM, pointX, pointZ, wander * 0.6), lineDepth(SOUTH_ARM, pointX, pointZ, wander * 0.6));
  for (const pool of POOLS) {
    const away = Math.hypot(pointX - pool[0], (pointZ - pool[1]) * 1.2) + wander * 0.6;
    depth = Math.max(depth, smoothStep(pool[2] * 1.3, pool[2] * 0.6, away) * 0.9);
  }
  return depth;
}

/* ------------------------------------------------------------------ */
/* The walls of rock                                                    */
/* ------------------------------------------------------------------ */

// The foot of each wall, as seen from above with north up and the open side on
// the right of whoever walks along it: x, z, how high its edge stands, and how
// far it hangs over (0 to 1). Their far ends run out low into the mist.
//
// LEDGE: the dark cliff east of the lane, whose flat end stands by the way out.
// BLUFF: the dark rock on the other side of the way out. WEST: the overhanging
// ledge in the south-west, and on into the mossy cliff.
export const LEDGE = [[31, -78, 3, 0.3], [25, -66, 7, 0.7], [17, -55, 9.4, 1], [10.6, -47, 9.8, 1], [12.6, -39.5, 10.2, 1], [19, -34, 10.4, 1], [25.5, -27.5, 10.2, 1], [26.6, -18, 9.4, 1], [22.6, -10, 7.8, 1], [20.6, -4.4, 7, 1], [24.6, -0.9, 6.9, 1], [33, -0.4, 6.6, 0.8], [45, -4, 5, 0.5], [60, -10, 2, 0]];
export const BLUFF = [[62, 17, 2, 0], [47, 12.6, 5, 0.5], [34, 11.6, 6.8, 0.9], [25, 10.8, 7.4, 1], [17.4, 11.6, 7.8, 1], [12.4, 15.6, 9.2, 1], [11.6, 22.6, 10.6, 1], [13.8, 29.6, 10.4, 0.9], [20, 36, 8.4, 0.6], [31, 42, 5, 0.3], [44, 50, 2, 0]];
export const WEST = [[-20, 74, 2, 0], [-15, 60, 5, 0.3], [-11.6, 49, 8, 0.6], [-9.6, 40, 9.8, 1], [-11.4, 31.6, 10.6, 1], [-17.6, 25.4, 10.8, 1], [-26, 21.4, 11.2, 0.9], [-34, 16.6, 13, 0.4], [-37.4, 8, 15.4, 0], [-36.4, -4, 16.6, 0], [-35.6, -17, 16.2, 0], [-40, -28, 14.6, 0], [-46, -40, 11, 0], [-54, -52, 6, 0], [-62, -62, 2, 0]];

export const WALLS = [LEDGE, BLUFF, WEST];

// Fills in how far behind the nearest wall a place is (below 0: before it) and
// how high that wall is there.
export function wallAt(pointX, pointZ, answer) {
  let nearest = Infinity;
  answer.behind = -99;
  answer.height = 0;
  for (const wall of WALLS) {
    for (let index = 1; index < wall.length; index += 1) {
      const from = wall[index - 1];
      const to = wall[index];
      const wayX = to[0] - from[0];
      const wayZ = to[1] - from[1];
      const long = Math.hypot(wayX, wayZ);
      const raw = ((pointX - from[0]) * wayX + (pointZ - from[1]) * wayZ) / (long * long);
      const along = Math.min(1, Math.max(0, raw));
      const offX = pointX - from[0] - wayX * along;
      const offZ = pointZ - from[1] - wayZ * along;
      const away = Math.hypot(offX, offZ);
      if (away < nearest - 0.0001) {
        nearest = away;
        const side = Math.sign(wayZ * offX - wayX * offZ);
        answer.behind = away * side;
        answer.height = from[2] + (to[2] - from[2]) * along;
      }
    }
  }
}

const wallHere = { behind: 0, height: 0 };

/* ------------------------------------------------------------------ */
/* The ground                                                           */
/* ------------------------------------------------------------------ */

// How the land goes under the mist at its rim, whose outline is uneven.
function rimAt(pointX, pointZ) {
  const away = Math.hypot(pointX - LAND.x, pointZ - LAND.z);
  const turn = Math.atan2(pointX - LAND.x, pointZ - LAND.z);
  const uneven = (fractalNoise(Math.sin(turn) * 3 + 20, Math.cos(turn) * 3 + 20, 823, 2) - 0.5) * 26;
  return smoothStep(LAND.radius + uneven, LAND.radius + uneven - 24, away);
}

// How high the hill north of the hut stands over the rest, in metres.
function hillAt(pointX, pointZ) {
  const up = smoothStep(-37, -84, pointZ) * 4.6;
  // It is widest on the east side and falls away towards the cabin.
  return up * (0.35 + 0.65 * smoothStep(-30, -8, pointX));
}

// How high the ground stands, also under the water.
export function heightAt(pointX, pointZ) {
  const broad = fractalNoise(pointX * 0.045 + 40, pointZ * 0.045 + 40, 821, 3) - 0.5;
  const small = fractalNoise(pointX * 0.34 + 40, pointZ * 0.34 + 40, 827, 2) - 0.5;
  const wander = (fractalNoise(pointX * 0.21 + 60, pointZ * 0.21 + 60, 811, 2) - 0.5) * 2.4;
  let height = 0.4 + broad * 1.1 + small * 0.42;
  // Higher ground further out.
  const out = Math.hypot(pointX + 4, pointZ + 14);
  height += smoothStep(40, 95, out) * 2 * (0.4 + broad);
  height = Math.max(0.02, height) + hillAt(pointX, pointZ);
  // The hut's own mound.
  const fromHut = Math.hypot(pointX - HUT.x, pointZ - HUT.z);
  const mound = smoothStep(HUT.radius + 5, HUT.radius - 0.5, fromHut);
  height += (HUT.floor - height) * mound;
  // Level ground under the module and before its door.
  placeByModule(pointX, pointZ, byModule);
  const { beside, before } = byModule;
  const level = smoothStep(MODULE.left + 3.5, MODULE.left - 0.5, beside) * smoothStep(-MODULE.right - 3.5, -MODULE.right + 0.5, beside) * smoothStep(-MODULE.deep - 4, -MODULE.deep, before) * smoothStep(4.6, 0.6, before);
  height += (MODULE.floor - 0.12 - height) * level;
  wallAt(pointX, pointZ, wallHere);
  // Far enough behind the face that the land never comes through it.
  const raised = smoothStep(3, 5.4, wallHere.behind);
  if (raised > 0) {
    // On top it is level at first, then falls away to the rim.
    const back = smoothStep(10, 52, wallHere.behind);
    const top = wallHere.height * (1 - 0.72 * back) + broad * 5 * smoothStep(3, 14, wallHere.behind) + small * 0.6;
    height += (Math.max(height, top - 0.3) - height) * raised;
  }
  // Rubble slopes up a little to the foot of a wall.
  height += 0.55 * smoothStep(-4, 0, wallHere.behind) * (1 - raised);
  const dry = smoothStep(HUT.radius + 0.6, HUT.radius + 2.4, fromHut) * (1 - raised);
  height -= dugAt(pointX, pointZ, wander) * dry * (height + 0.75);
  const islet = isletAt(pointX, pointZ, wander);
  if (islet > 0) {
    height = Math.max(height, -0.75 + (0.75 + islet) * Math.min(1, islet * 2.6));
  }
  const rim = rimAt(pointX, pointZ);
  return -3.2 + (height + 3.2) * rim;
}

// How wet a place is by the water beside it, 0 to 1.
export function wetAt(height) {
  return smoothStep(0.55, -0.1, height);
}

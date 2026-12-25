// Explore: where everything stands in the Selina Morass (see
// selina-morass-around.js). Metres; -z is north, the way you look at the start,
// and +x is east. The places were measured in Bungie's two pictures of the
// Dwelling and in the scene of the story that begins above it; what no picture
// shows (the south side, and all beyond the first trees) is made up to fit.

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
export const TRUNK = { x: -11.4, z: -31.4, foot: 12.8, topX: -15.6, topZ: -35.5, top: 38, radius: 3.1 };

// How wide the hut is at a height above its floor.
export function hutRadiusAt(above) {
  const share = Math.min(1, Math.max(0, above / HUT.top));
  return HUT.radius * Math.pow(Math.max(0, 1 - Math.pow(share, 2.5)), 0.5);
}

// A place out from the hut's middle: `turn` round it, `away` from it.
export function besideHut(turn, away) {
  return [HUT.x + Math.sin(turn) * away, HUT.z + Math.cos(turn) * away];
}

// The hull under the root tree on the right bank.
export const HULL = { x: 16.6, z: -21.5 };

// The warm lights: place, colour, and how far each one reaches.
const doorPlace = besideHut(HUT.doorTurn, HUT.radius + 2.2);
const lampPlace = besideHut(HUT.windowTurn - 0.13, HUT.radius + 0.7);
export const LAMP = { x: lampPlace[0], y: HUT.floor + 9.35, z: lampPlace[1] };
export const LIGHTS = [
  { at: [doorPlace[0], 1.9, doorPlace[1]], colour: [1, 0.46, 0.17], strength: 7.5 },
  { at: [lampPlace[0], LAMP.y, lampPlace[1]], colour: [1, 0.66, 0.36], strength: 4.2 },
  { at: [HULL.x - 1.2, 1.3, HULL.z + 1.3], colour: [1, 0.5, 0.2], strength: 5 },
  { at: [-19.4, 1.5, -25.4], colour: [1, 0.44, 0.18], strength: 5 },
  { at: [HUT.x, 3.9, HUT.z], colour: [1, 0.60, 0.32], strength: 17 },
];

/* ------------------------------------------------------------------ */
/* The water                                                            */
/* ------------------------------------------------------------------ */

// Lines the water follows: x, z, half its width, how deep.
const CHANNEL = [[-8, -112, 6, 0.9], [2, -92, 4.6, 0.9], [7, -72, 4.2, 0.9], [6.5, -56, 3.6, 1], [4.6, -42, 3.2, 1], [3.8, -30, 3.3, 1], [3.2, -20, 3.5, 1], [1.4, -10.5, 4.7, 1.05], [-3.2, -4.6, 2.9, 0.95], [-10, -3.8, 2.6, 0.9], [-18, -6.2, 2.8, 0.9], [-25.5, -8, 3.8, 1]];
const STREAM = [[4, -8, 2.2, 0.8], [6.6, 0, 1.7, 0.6], [8.4, 9, 1.5, 0.5], [7, 19, 1.7, 0.5], [3.4, 28, 2, 0.55], [1.4, 37.5, 3.6, 0.85], [1.6, 40.8, 2.7, 0.85]];
// Pools out in the forest: x, z, radius.
const POOLS = [[-22, -66, 8], [28, -84, 7], [-46, -84, 9], [38, -108, 8], [-20, -98, 7], [-60, -34, 7]];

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

// How much is dug out of the ground for water at a place, in metres.
function dugAt(pointX, pointZ) {
  const wander = (fractalNoise(pointX * 0.21 + 60, pointZ * 0.21 + 60, 811, 2) - 0.5) * 2.4;
  let depth = Math.max(lineDepth(CHANNEL, pointX, pointZ, wander), lineDepth(STREAM, pointX, pointZ, wander * 0.5));
  for (const pool of POOLS) {
    const away = Math.hypot(pointX - pool[0], (pointZ - pool[1]) * 1.2) + wander * 1.6;
    depth = Math.max(depth, smoothStep(pool[2] * 1.3, pool[2] * 0.6, away) * 0.9);
  }
  return depth;
}

/* ------------------------------------------------------------------ */
/* The walls of rock                                                    */
/* ------------------------------------------------------------------ */

// The foot of each wall with the open side on the left of the way it runs, as
// seen from above with north up: x, z, how high its edge stands.
//
// East: the dark ledge with the flat top. South: the wall with the fall.
// West: the mossy cliff.
export const LEDGE = [[31, -78, 3], [25, -66, 7], [17, -55, 9.4], [10.6, -47, 9.8], [12.6, -39.5, 10.2], [19, -34, 10.4], [25.5, -27.5, 10.6], [26.5, -18, 10.8], [22, -8.5, 10.6], [18.4, 0, 10.2], [18, 9, 10.6], [21.5, 19, 11.4], [22, 29, 12.6]];
export const SOUTH = [[22, 29, 12.6], [18.5, 37, 14], [10, 42.6, 15], [4.6, 45.2, 14.6], [-1.4, 45, 14.4], [-8, 41.6, 15.4], [-17, 40.4, 14.6], [-26, 35.5, 14]];
export const WEST = [[-26, 35.5, 14], [-32.4, 27, 14.6], [-36, 16, 15.6], [-34.4, 5, 16.4], [-33, -6, 16.8], [-35.4, -17, 16.2], [-40, -28, 14.6], [-46, -40, 11], [-54, -52, 6], [-62, -62, 2]];
// Where the water comes over the south wall, and lands.
export const FALL = { x: 1.8, z: 44.2, top: 14.2, footX: 1.7, footZ: 41.4, halfWide: 0.85 };

const WALLS = [LEDGE, SOUTH, WEST];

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

// How high the ground stands, also under the water.
export function heightAt(pointX, pointZ) {
  const broad = fractalNoise(pointX * 0.045 + 40, pointZ * 0.045 + 40, 821, 3) - 0.5;
  const small = fractalNoise(pointX * 0.34 + 40, pointZ * 0.34 + 40, 827, 2) - 0.5;
  let height = 0.42 + broad * 1.5 + small * 0.42;
  // Higher ground further out, but low in the north where the channel goes.
  const out = Math.hypot(pointX + 4, pointZ + 14);
  height += smoothStep(34, 95, out) * 2.6 * (0.4 + broad);
  height = Math.max(0.02, height);
  // The bank between the start and the hut, and the hut's own mound.
  height += 0.75 * Math.exp(-(Math.pow((pointX + 8.5) / 6.5, 2) + Math.pow((pointZ + 13) / 3.6, 2)));
  const fromHut = Math.hypot(pointX - HUT.x, pointZ - HUT.z);
  const mound = smoothStep(HUT.radius + 5, HUT.radius - 0.5, fromHut);
  height += (HUT.floor - height) * mound;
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
  height -= dugAt(pointX, pointZ) * (1 - raised) * smoothStep(HUT.radius + 0.6, HUT.radius + 2.4, fromHut) * (height + 0.75);
  const rim = rimAt(pointX, pointZ);
  return -3.2 + (height + 3.2) * rim;
}

// How wet a place is by the water beside it, 0 to 1.
export function wetAt(height) {
  return smoothStep(0.55, -0.1, height);
}

// Explore: the way of the pods between Clarity Control and the Morning Star, as
// sums only. Times, lights and what passes the window follow a recording of the
// real ride: the hall drops away, a brown shaft, darkness, the mouth of the shaft
// with white sky behind its scaffold, black space with Europa sinking under the
// window, the lamps of the dock, darkness, and the hall of the station.
//
// The way is told in seconds: 0 is down in the crypt, FLIGHT_SECONDS up in the
// station. Going down runs the same way backwards. The pod itself never moves in the
// scene: everything outside is moved past it, straight down or up. In the two dark
// moments nothing outside can be seen, so there one part of the way takes over from
// the last, and the pod changes from one hall to the other.
import { CABIN } from "./atraks-pods.js";
import { CRYPT, HALL, LEDGE, LEDGE_SOUTH, PODS } from "./atraks-plan.js";

export const FLIGHT_SECONDS = 6.6;
// Shutting: the door stays up for a moment, slides down, rests, and is pressed into
// its frame. Opening: the same the other way.
export const SHUT_SECONDS = 4;
export const OPEN_SECONDS = 2.8;
// With reduced motion the ride is a row of still views, each this long, and the
// waiting is shorter.
export const CALM_WAYS = [2.3, 3, 3.7];
export const CALM_SECONDS = 1.5;
export const CALM_WAIT = 0.4;

// The middles of the two dark moments.
const FIRST_DARK = 1.7;
const SECOND_DARK = 5.7;
// How a pod sets off, and comes to rest: this fast (metres a second, twice), then
// at an even speed.
const PUSH = 34;
const PUSH_SECONDS = 0.45;
// When the eye is level with the mouth of the shaft and with the lamps of the dock,
// and how fast these pass.
const MOUTH_AT = 2.2;
const MOUTH_SPEED = 14;
const DOCK_AT = 4.98;
const DOCK_SPEED = 18;
// How far under the level look the horizon is, at some seconds of the way.
const HORIZON = [[2.2, 4], [2.75, 2], [3, -8.8], [3.5, -12.5], [4, -17], [4.5, -21.7], [5.2, -27]];

// From 0 at `from` to 1 at `to`, slow at both ends.
export function smooth(from, to, value) {
  const share = Math.min(Math.max((value - from) / (to - from), 0), 1);
  return share * share * (3 - 2 * share);
}

// Where a pod stands in a half: `at` is the middle of its floor at the foot of the
// wall, `turn` how it is turned. Its door is at the south of its own room.
export function berthOf(half, pod) {
  if (half === CRYPT) {
    return { at: [PODS[pod], HALL.ledge, HALL.north - CABIN.out], turn: 0 };
  }
  return { at: [PODS[pod], LEDGE, LEDGE_SOUTH + CABIN.out], turn: Math.PI };
}

// The floor of a pod, for an orb near this height on the map: the berths of both
// halves are far apart, so the height tells which one it is in.
export function podFloorAt(nearY) {
  if (nearY > (HALL.ledge + LEDGE) / 2 + 1) {
    return LEDGE + CABIN.floor;
  }
  return HALL.ledge + CABIN.floor;
}

// A place of the map as a place in a pod, and back.
export function intoPod({ at, turn }, place) {
  const flip = Math.cos(turn);
  return { x: (place.x - at[0]) * flip, y: place.y - at[1], z: (place.z - at[2]) * flip };
}

export function outOfPod({ at, turn }, place) {
  const flip = Math.cos(turn);
  return { x: at[0] + place.x * flip, y: at[1] + place.y, z: at[2] + place.z * flip };
}

// How far a pod has come some seconds after it set off.
export function climbed(seconds) {
  const pushed = Math.min(Math.max(seconds, 0), PUSH_SECONDS);
  return (PUSH / 2) * pushed * pushed + PUSH * PUSH_SECONDS * Math.max(seconds - PUSH_SECONDS, 0);
}

// Which part of the way this is: "crypt", "sky" or "station".
export function partAt(way) {
  if (way < FIRST_DARK) {
    return "crypt";
  }
  if (way < SECOND_DARK) {
    return "sky";
  }
  return "station";
}

// How high the pod is over its place in the hall of this part. In the sky that is
// how high its floor is over the mouth of the shaft, and over the middle of the dock.
export function heightAt(way) {
  if (way < FIRST_DARK) {
    return climbed(way);
  }
  if (way < SECOND_DARK) {
    return (way - MOUTH_AT) * MOUTH_SPEED - 1.7;
  }
  return -climbed(FLIGHT_SECONDS - way);
}

export function dockHeightAt(way) {
  return (way - DOCK_AT) * DOCK_SPEED - 1.7;
}

// How dark it is outside and in the pod, from 0 to 1.
export function darkAt(way) {
  const first = smooth(0.85, 1.45, way) * (1 - smooth(1.95, 2.1, way));
  const second = smooth(5.12, 5.3, way) * (1 - smooth(6.05, 6.3, way));
  return Math.max(first, second);
}

// The sky outside: where the horizon is (radians over the level look), how much of
// the pale day over the snow is left, how much of its glare, and how wide the blue
// haze over the horizon is.
export function skyAt(way) {
  let horizon = HORIZON[HORIZON.length - 1][1];
  if (way <= HORIZON[0][0]) {
    horizon = HORIZON[0][1];
  }
  for (let index = 0; index < HORIZON.length - 1; index += 1) {
    const [from, first] = HORIZON[index];
    const [to, second] = HORIZON[index + 1];
    if (way > from && way <= to) {
      horizon = first + ((second - first) * (way - from)) / (to - from);
    }
  }
  return {
    horizon: (horizon * Math.PI) / 180,
    day: 1 - smooth(2.66, 2.98, way),
    glare: smooth(2.3, 2.62, way) * (1 - smooth(2.68, 2.88, way)),
    haze: 0.055 + 0.3 * (1 - smooth(2.7, 3.12, way)),
  };
}

// The light that falls into the pod: red and dim in the crypt and in its shaft, grey
// over the snow and in space, violet from the station.
const LIGHTS = [
  [0, [0.6, 0.42, 0.44]], [0.45, [0.58, 0.4, 0.41]], [0.95, [0.27, 0.16, 0.15]], [2.05, [0.2, 0.21, 0.21]], [2.6, [0.46, 0.49, 0.5]],
  [3.2, [0.4, 0.43, 0.42]], [5, [0.4, 0.43, 0.42]], [6.3, [0.3, 0.26, 0.38]], [6.6, [0.58, 0.47, 0.62]],
];

export function lightAt(way) {
  let light = LIGHTS[LIGHTS.length - 1][1];
  if (way <= 0) {
    [, light] = LIGHTS[0];
  }
  for (let index = 0; index < LIGHTS.length - 1; index += 1) {
    const [from, first] = LIGHTS[index];
    const [to, second] = LIGHTS[index + 1];
    if (way > from && way <= to) {
      light = first.map((value, axis) => { return value + ((second[axis] - value) * (way - from)) / (to - from); });
    }
  }
  const left = 1 - darkAt(way);
  return light.map((value) => { return value * left; });
}

// How hard the pod shakes, from 0 to 1: most of all out in the open, and once when
// it comes to rest.
export function shakeAt(way, isUp) {
  let travelled = way;
  if (!isUp) {
    travelled = FLIGHT_SECONDS - way;
  }
  const start = smooth(0, 0.15, travelled) * (1 - smooth(1.4, 2, travelled)) * 0.7;
  const open = smooth(1.9, 2.3, way) * (1 - smooth(4.6, 5.4, way));
  const end = smooth(FLIGHT_SECONDS - 0.5, FLIGHT_SECONDS - 0.3, travelled) * (1 - smooth(FLIGHT_SECONDS - 0.12, FLIGHT_SECONDS, travelled)) * 0.6;
  return Math.max(start, open, end);
}

// Where the door is while it shuts, `seconds` after somebody came in: how far up,
// and how far out of its frame, both from 0 to 1. Opening, count from the end.
export function doorAt(seconds) {
  return { up: 1 - smooth(1.35, 2.05, seconds), out: 1 - smooth(2.75, 2.95, seconds) };
}

export function doorOpeningAt(seconds) {
  return { up: smooth(2.2, 2.8, seconds), out: smooth(1.95, 2.12, seconds) };
}

// Holds an orb inside a pod: changes `place` (in the pod's own measures) so that
// neither its eye nor its light goes through a wall. Returns whether it did.
export function keepInPod(place) {
  const mostSide = CABIN.half - 0.34;
  const x = Math.min(Math.max(place.x, -mostSide), mostSide);
  const y = Math.min(Math.max(place.y, CABIN.floor + 0.5), CABIN.ceiling - 0.75);
  const z = Math.min(Math.max(place.z, CABIN.back + 0.3), CABIN.front - 0.36);
  const isHeld = x !== place.x || y !== place.y || z !== place.z;
  place.x = x;
  place.y = y;
  place.z = z;
  return isHeld;
}

// Explore: where everything stands round the Simulant Past, and the shape of the
// land under it. Plain sums, so that the ground, the walls, the plants and what
// holds up an orb all agree.
//
// The low sun is the compass, for no map of the real place was found: it stands at
// -z, a touch to the left, with the Traveler to the right of it. Metres; the
// water of every pond stands at -0.2.

import { seededRandom } from "../../fishing/fish-models.js";
import { smoothStep } from "../../fishing/scene-terrain.js";

export const WATER = -0.2;
// The shining white fluid in the Vex channel, which holds an orb up.
export const FLUID = -4.4;
// How far the ground goes.
export const LAND_REACH = 2600;
// The part of it whose painted map (simulant-past-around-land.js) is known, round here.
export const MAP_MIDDLE = [30, -10];
export const MAP_HALF = 250;

/* ------------------------------------------------------------------ */
/* Noise                                                                */
/* ------------------------------------------------------------------ */

const GRID = 256;

// The random numbers at the corners of the noise, always the same.
function makeNumbers() {
  const random = seededRandom(7741);
  const numbers = new Float32Array(GRID * GRID);
  for (let index = 0; index < numbers.length; index += 1) {
    numbers[index] = random();
  }
  return numbers;
}
const NUMBERS = makeNumbers();

// Soft noise from 0 to 1, about one hill for every unit.
export function noiseAt(across, along) {
  const column = Math.floor(across);
  const row = Math.floor(along);
  let right = across - column;
  let down = along - row;
  right = right * right * (3 - 2 * right);
  down = down * down * (3 - 2 * down);
  const left = column & 255;
  const next = (column + 1) & 255;
  const near = (row & 255) * GRID;
  const far = ((row + 1) & 255) * GRID;
  const top = NUMBERS[near + left] + (NUMBERS[near + next] - NUMBERS[near + left]) * right;
  const bottom = NUMBERS[far + left] + (NUMBERS[far + next] - NUMBERS[far + left]) * right;
  return top + (bottom - top) * down;
}

// Several sizes of the noise on top of each other, 0 to 1.
export function roughAt(across, along, layers) {
  let total = 0;
  let weight = 0;
  let share = 1;
  let place = across;
  let side = along;
  for (let layer = 0; layer < layers; layer += 1) {
    total += noiseAt(place + layer * 17.3, side + layer * 9.1) * share;
    weight += share;
    share *= 0.5;
    const turned = place * 1.62 + side * 1.18;
    side = side * 1.62 - place * 1.18;
    place = turned;
  }
  return total / weight;
}

/* ------------------------------------------------------------------ */
/* Places                                                               */
/* ------------------------------------------------------------------ */

// The ponds. `x, z` the middle, `wide, deep` the half sizes, `turn` in radians,
// `depth` of the bed, `rim` how high the bare earth round it stands, `soft` how
// many metres that takes, `ragged` how uneven the shore is.
export const PONDS = [
  // The lake in front of the start (pictures 02 and 04).
  { x: -16, z: -30, wide: 47, deep: 24, turn: 0.06, depth: 2.4, rim: 0.2, soft: 7, ragged: 0.16 },
  { x: 17, z: -30, wide: 20, deep: 11, turn: -0.3, depth: 1.8, rim: 0.2, soft: 6, ragged: 0.2 },
  // It fills the corner between those two, so that no spit of land is left.
  { x: 11, z: -22, wide: 12, deep: 7, turn: -0.2, depth: 1.8, rim: 0.2, soft: 6, ragged: 0.12 },
  // The three in raised rims of earth (picture 01).
  { x: 1.5, z: -86, wide: 5.6, deep: 3.8, turn: 0.1, depth: 1.2, rim: 0.9, soft: 3, ragged: 0.1 },
  { x: -4, z: -71, wide: 8.6, deep: 4.4, turn: -0.1, depth: 1.3, rim: 1.1, soft: 3.4, ragged: 0.12 },
  { x: 36, z: -82, wide: 11.5, deep: 6.2, turn: -0.12, depth: 1.5, rim: 1.5, soft: 4, ragged: 0.14 },
  // The long one at the foot of the fat tree's knoll (pictures 06 and 07).
  { x: 44, z: 49, wide: 21, deep: 5.4, turn: 0.32, depth: 1.5, rim: 0.4, soft: 5, ragged: 0.22 },
  // The winding one with black rocks and red reeds (picture 03).
  { x: 12, z: 107, wide: 6.4, deep: 9.4, turn: 0.45, depth: 1.4, rim: 0.4, soft: 4, ragged: 0.24 },
  { x: 7, z: 91, wide: 7.6, deep: 11, turn: -0.35, depth: 1.5, rim: 0.4, soft: 4, ragged: 0.22 },
  // The water under the floating ledges (picture 13).
  { x: 172, z: -118, wide: 46, deep: 32, turn: 0.2, depth: 3, rim: 0.3, soft: 8, ragged: 0.16 },
  // A small one out in the meadow behind (a guess).
  { x: -92, z: 74, wide: 9, deep: 5.6, turn: 0.7, depth: 1.3, rim: 0.7, soft: 4, ragged: 0.18 },
];

// Single hills: { x, z, reach, tall, rough }. `rough` above 0 is bare, wrinkled earth.
export const HILLS = [
  // The dune one looks over the ponds from, and the worn heap before it (picture 01).
  { x: 12, z: -51, reach: 15, tall: 4.6, rough: 0.2 },
  { x: 21, z: -77, reach: 9.5, tall: 3.6, rough: 0.5 },
  { x: 47, z: -74, reach: 12, tall: 2.6, rough: 0.4 },
  // The rocky knoll of the fat tree (pictures 06 and 07).
  { x: 59, z: 26, reach: 21, tall: 5, rough: 0.6 },
  { x: 78, z: 10, reach: 18, tall: 4.4, rough: 0.6 },
  // Dark low hills toward the sun (picture 03).
  { x: -50, z: -330, reach: 110, tall: 17, rough: 0.8 },
  { x: 66, z: -350, reach: 74, tall: 27, rough: 1 },
  { x: 190, z: -330, reach: 150, tall: 25, rough: 0.8 },
  { x: 330, z: -250, reach: 130, tall: 21, rough: 0.7 },
  { x: 128, z: -205, reach: 60, tall: 8, rough: 0.4 },
  // The brown ridge at the far left (picture 05), and hills behind (guesses).
  { x: -178, z: 96, reach: 62, tall: 17, rough: 1 },
  { x: -226, z: 142, reach: 72, tall: 20, rough: 1 },
  { x: -120, z: 190, reach: 80, tall: 11, rough: 0.7 },
  { x: 20, z: 268, reach: 100, tall: 17, rough: 0.8 },
  { x: 130, z: 290, reach: 90, tall: 15, rough: 0.8 },
  { x: -60, z: 330, reach: 110, tall: 24, rough: 1 },
  { x: 360, z: 60, reach: 130, tall: 17, rough: 0.7 },
  { x: 330, z: 230, reach: 130, tall: 23, rough: 0.8 },
];

// The long bare ridge on the left (picture 04): its crest as [x, z, tall].
export const RIDGE = [[-120, -300, 14], [-168, -258, 40], [-214, -214, 32], [-262, -150, 46], [-310, -84, 38], [-352, 4, 42], [-400, 90, 24]];
const RIDGE_HALF = 74;

// The channel cut through the dunes (pictures 09 and 11): [x, z].
export const CHANNEL = [[-900, 700], [-250, 330], [-30, 236], [40, 214], [112, 188], [168, 152], [202, 104], [220, 50], [231, -20], [246, -120], [272, -260], [322, -520], [410, -960], [560, -1700]];
export const CHANNEL_HALF = 11;
// From here on the channel stands on the plain instead of in it.
const CHANNEL_CUT = 235;

// The great cylinder and what floats and stands with it (pictures 01 and 09).
export const GREAT = { x: -58, z: -138, radius: 24, bottom: 12, top: 118 };
// The smaller ones: `bottom` over the ground there.
export const CYLINDERS = [
  { x: -4, z: -103, radius: 3.7, bottom: 1.4, tall: 14.5, isNear: true },
  { x: -121, z: -108, radius: 8.5, bottom: 3, tall: 31, isNear: true },
  { x: 118, z: -66, radius: 8, bottom: 13, tall: 34, isNear: true, hasBeam: true },
  { x: -36, z: -430, radius: 23, bottom: 17, tall: 112 },
  { x: -262, z: -520, radius: 22, bottom: 8, tall: 88 },
  { x: 66, z: -930, radius: 22, bottom: 4, tall: 74 },
  { x: 236, z: -900, radius: 26, bottom: 5, tall: 104 },
  { x: -470, z: -210, radius: 24, bottom: 14, tall: 84 },
  { x: -610, z: -480, radius: 27, bottom: 10, tall: 98 },
];
// The pale towers on the horizon (pictures 11 and 12).
export const FAR_TOWERS = [[-1500, -1250, 34, 210], [1650, -1150, 30, 190], [-1120, 1500, 30, 150]];

// Floating stones: { at, size [wide, tall, deep], turn, tilt }.
export const FLOATING = [
  // Round the great cylinder (picture 01).
  { at: [-27, 32, -112], size: [19, 4.6, 11], turn: 0.35, tilt: 0.02 },
  { at: [-5, 35, -115], size: [12, 9.5, 12], turn: 0.6, tilt: 0 },
  { at: [3, 23, -134], size: [10, 6.4, 9], turn: 0.2, tilt: 0 },
  { at: [-12, 56, -124], size: [8, 3.6, 6], turn: 0.7, tilt: 0.05 },
  { at: [-27, 43, -126], size: [5.4, 1.5, 3.4], turn: 0.4, tilt: 0.2 },
  { at: [-24, 41.4, -124], size: [1.6, 1.8, 1.4], turn: 0.9, tilt: 0.1 },
  { at: [-86, 30, -104], size: [7, 3.4, 5], turn: -0.3, tilt: 0 },
  { at: [-96, 52, -130], size: [9, 7, 8], turn: 0.2, tilt: 0.03 },
  { at: [-92, 74, -152], size: [6, 3, 5], turn: 1, tilt: 0.1 },
  { at: [-20, 78, -150], size: [5, 4, 5], turn: 0.4, tilt: 0.06 },
  { at: [-34, 12, -168], size: [12, 3.4, 7], turn: -0.2, tilt: 0 },
  { at: [-112, 22, -112], size: [6.4, 8, 6.4], turn: 0.1, tilt: 0 },
  // By the cylinder with the beam (pictures 06 and 07).
  { at: [134, 17, -46], size: [7, 4.4, 5], turn: 0.4, tilt: 0 },
  { at: [100, 24, -84], size: [5, 2.4, 4], turn: 1.1, tilt: 0.05 },
];

// The ledges over the water, with grass on top (picture 13): `top` is where one lands.
export const LEDGES = [
  { x: 150, z: -104, wide: 26, deep: 17, bottom: 3.4, top: 10.6, turn: 0.16 },
  { x: 178, z: -128, wide: 24, deep: 16, bottom: 1.8, top: 9, turn: -0.24 },
  { x: 199, z: -106, wide: 19, deep: 18, bottom: 4.8, top: 13.4, turn: 0.3 },
  { x: 178, z: -96, wide: 11, deep: 9, bottom: -2.4, top: 5, turn: 0.5 },
  { x: 214, z: -140, wide: 20, deep: 20, bottom: 3, top: 16, turn: 0.1 },
];

// The stepped stone terraces on the right (pictures 08 and 17). Each is a round-cornered
// field of land, `top` high; the later one stands on the one before.
export const TERRACES = [
  { x: 166, z: 14, wide: 33, deep: 46, top: 4.2, turn: 0.08, round: 5 },
  { x: 174, z: 6, wide: 24, deep: 33, top: 7.6, turn: 0.08, round: 4.4 },
  { x: 181, z: -4, wide: 14, deep: 19, top: 11.4, turn: 0.08, round: 4 },
];

/* ------------------------------------------------------------------ */
/* How far from what                                                    */
/* ------------------------------------------------------------------ */

// How far outside a pond's shore a place is, about, in metres; below 0 in the water.
export function outOfPond(pond, pointX, pointZ) {
  const sideX = pointX - pond.x;
  const sideZ = pointZ - pond.z;
  const most = Math.max(pond.wide, pond.deep) * 1.4 + 16;
  if (Math.abs(sideX) > most || Math.abs(sideZ) > most) {
    return 99;
  }
  const cosine = Math.cos(pond.turn);
  const sine = Math.sin(pond.turn);
  const across = (sideX * cosine - sideZ * sine) / pond.wide;
  const along = (sideX * sine + sideZ * cosine) / pond.deep;
  const out = Math.hypot(across, along);
  const wander = 1 + pond.ragged * 2 * (roughAt(pointX * 0.075 + pond.x, pointZ * 0.075 + pond.z, 3) - 0.5);
  const slack = Math.min(pond.deep, pond.wide) * 0.55 + Math.max(pond.deep, pond.wide) * 0.1;
  return (out - wander) * Math.max(slack, Math.min(pond.deep, pond.wide) * 0.8);
}

// The nearest shore, in metres: below 0 in the water.
export function shoreDistance(pointX, pointZ) {
  let nearest = 99;
  for (const pond of PONDS) {
    nearest = Math.min(nearest, outOfPond(pond, pointX, pointZ));
  }
  return nearest;
}

// The nearest place on a line of [x, z, ...] corners: { out, side, along, part }. `side`
// is out with a sign, `along` metres from its start.
const NEAREST = { out: 0, side: 0, along: 0, part: 0, share: 0 };
function nearestOnLine(line, pointX, pointZ) {
  let best = Infinity;
  let walked = 0;
  for (let part = 0; part < line.length - 1; part += 1) {
    const from = line[part];
    const wayX = line[part + 1][0] - from[0];
    const wayZ = line[part + 1][1] - from[1];
    const length = Math.hypot(wayX, wayZ);
    let share = ((pointX - from[0]) * wayX + (pointZ - from[1]) * wayZ) / (length * length);
    share = Math.min(1, Math.max(0, share));
    const offX = pointX - from[0] - wayX * share;
    const offZ = pointZ - from[1] - wayZ * share;
    const out = Math.hypot(offX, offZ);
    if (out < best) {
      best = out;
      NEAREST.out = out;
      NEAREST.side = out;
      if (wayX * offZ - wayZ * offX < 0) {
        NEAREST.side = -out;
      }
      NEAREST.along = walked + share * length;
      NEAREST.part = part;
      NEAREST.share = share;
    }
    walked += length;
  }
  return NEAREST;
}

// How far a place is from the middle of the channel, in metres.
export function awayFromChannel(pointX, pointZ) {
  return nearestOnLine(CHANNEL, pointX, pointZ).out;
}

// Whether the channel is cut into the ground at a place, 1, or stands on it, 0.
export function channelCutAt(pointX, pointZ) {
  return smoothStep(CHANNEL_CUT, CHANNEL_CUT - 45, Math.max(Math.abs(pointX - 60), Math.abs(pointZ)));
}

// How far inside a terrace's edge a place is, in metres; below 0 outside.
export function insideTerrace(terrace, pointX, pointZ) {
  const sideX = pointX - terrace.x;
  const sideZ = pointZ - terrace.z;
  const cosine = Math.cos(terrace.turn);
  const sine = Math.sin(terrace.turn);
  const across = Math.abs(sideX * cosine - sideZ * sine) - terrace.wide + terrace.round;
  const along = Math.abs(sideX * sine + sideZ * cosine) - terrace.deep + terrace.round;
  const outside = Math.hypot(Math.max(0, across), Math.max(0, along)) + Math.min(0, Math.max(across, along));
  return terrace.round - outside;
}

/* ------------------------------------------------------------------ */
/* The land                                                             */
/* ------------------------------------------------------------------ */

// Shallow round craters in the dunes (picture 11): { x, z, reach, deep }.
function makeCraters() {
  const random = seededRandom(5120);
  const craters = [{ x: 172, z: 76, reach: 13, deep: 2.4 }, { x: 157, z: 88, reach: 7, deep: 1.8 }];
  for (let attempt = 0; attempt < 400 && craters.length < 34; attempt += 1) {
    const pointX = -330 + random() * 760;
    const pointZ = -330 + random() * 700;
    const reach = 5 + random() * random() * 16;
    const isClear = shoreDistance(pointX, pointZ) > reach + 8 && awayFromChannel(pointX, pointZ) > 26 + reach
      && Math.hypot(pointX, pointZ) > 45 && Math.hypot(pointX - GREAT.x, pointZ - GREAT.z) > 60 && insideTerrace(TERRACES[0], pointX, pointZ) < -8 - reach;
    if (isClear) {
      craters.push({ x: pointX, z: pointZ, reach, deep: reach * (0.12 + random() * 0.1) });
    }
  }
  return craters;
}
export const CRATERS = makeCraters();

// The long ridge's height at a place, wrinkled by old rain.
function ridgeAt(pointX, pointZ) {
  if (pointX > -20 || pointZ > 180 || pointZ < -400) {
    return 0;
  }
  const place = nearestOnLine(RIDGE, pointX, pointZ);
  if (place.out > RIDGE_HALF * 1.5) {
    return 0;
  }
  const from = RIDGE[place.part];
  const tall = from[2] + (RIDGE[place.part + 1][2] - from[2]) * place.share;
  const half = RIDGE_HALF * (0.8 + 0.6 * noiseAt(place.along * 0.018 + 4, place.side * 0.01));
  const up = Math.max(0, 1 - place.out / half);
  const gully = Math.abs(noiseAt(place.along * 0.075 + 40, place.out * 0.016 + Math.sign(place.side) * 9) - 0.5) * 2;
  const crest = 0.72 + 0.56 * roughAt(place.along * 0.022 + 9, 3, 3);
  const profile = Math.pow(up, 1.35) * (0.66 + 0.34 * smoothStep(0, 0.42, gully) + 0.2 * up * noiseAt(place.along * 0.05, 71));
  return tall * crest * profile;
}

// One hill's height at a place: a soft heap, or wrinkled with ribs that run down it.
function hillAt(hill, pointX, pointZ) {
  const sideX = pointX - hill.x;
  const sideZ = pointZ - hill.z;
  const wander = 0.75 + 0.5 * noiseAt(pointX * 1.6 / hill.reach + hill.x, pointZ * 1.6 / hill.reach + hill.z);
  const out = Math.hypot(sideX, sideZ) / (hill.reach * wander);
  if (out >= 1) {
    return 0;
  }
  let profile = 0.5 + 0.5 * Math.cos(out * Math.PI);
  if (hill.rough > 0) {
    const around = Math.atan2(sideZ, sideX);
    const rib = Math.abs(noiseAt(Math.cos(around) * 4.6 + hill.x, Math.sin(around) * 4.6 + out * 1.4 + hill.z) - 0.5) * 2;
    const peaked = Math.pow(1 - out, 1.25) * 1.12;
    profile += (peaked * (0.7 + 0.42 * smoothStep(0, 0.5, rib)) - profile) * hill.rough;
  }
  return hill.tall * profile;
}

// The land without its ponds, terraces and channel.
function openLandAt(pointX, pointZ) {
  const away = Math.hypot(pointX - 20, pointZ + 10);
  const broad = roughAt(pointX * 0.012 + 11, pointZ * 0.012 + 31, 3) - 0.5;
  const dunes = roughAt(pointX * 0.043 + 5, pointZ * 0.036 + 61, 2) - 0.5;
  let height = 1.5 + broad * (5.5 + 11 * smoothStep(140, 700, away)) + dunes * 2.3;
  // Never quite down to the water, but where a pond is.
  height = 0.62 + Math.max(0, height - 0.62) + 0.16 * Math.min(0, height - 0.62);
  height = Math.max(0.3, height);
  for (const hill of HILLS) {
    if (Math.abs(pointX - hill.x) < hill.reach * 1.3 && Math.abs(pointZ - hill.z) < hill.reach * 1.3) {
      height += hillAt(hill, pointX, pointZ);
    }
  }
  height += ridgeAt(pointX, pointZ);
  for (const crater of CRATERS) {
    const out = Math.hypot(pointX - crater.x, pointZ - crater.z) / crater.reach;
    if (out < 1.7) {
      height += crater.deep * (0.42 * Math.exp(-Math.pow((out - 1.05) / 0.24, 2)) - smoothStep(1, 0.45, out));
    }
  }
  // Level under the great cylinder, and flat earth where one starts.
  height += (0.9 - height) * smoothStep(48, 34, Math.hypot(pointX - GREAT.x, pointZ - GREAT.z));
  height += (0.72 + 0.25 * dunes - height) * 0.8 * smoothStep(17, 7, Math.hypot(pointX * 0.7, pointZ - 3));
  return height;
}

// The height of the land at a place, ponds, terraces and channel and all, before the
// ground's own squares round it off.
export function landAt(pointX, pointZ) {
  let height = openLandAt(pointX, pointZ);
  for (const pond of PONDS) {
    const out = outOfPond(pond, pointX, pointZ);
    if (out > pond.soft * 1.9) {
      continue;
    }
    const bumps = 0.5 + noiseAt(pointX * 0.16 + 3, pointZ * 0.16 + 8);
    const rim = pond.rim * bumps * smoothStep(0, pond.soft * 0.7, out) * smoothStep(pond.soft * 1.9, pond.soft * 0.7, out);
    const shore = WATER - pond.depth * smoothStep(0.2, -Math.min(8, pond.deep * 0.8), out) + Math.max(0, out) * 0.1;
    const next = shore + (height + rim - shore) * smoothStep(0, pond.soft, out);
    // Where another pond has dug already, this one never fills it up again.
    const isDug = smoothStep(WATER, WATER - 0.6, height);
    height = next + (Math.min(height, next) - next) * isDug;
  }
  for (const terrace of TERRACES) {
    const inside = insideTerrace(terrace, pointX, pointZ);
    // The wall's stones cover the step, which the ground's squares make ragged.
    if (inside > 1.4) {
      height = Math.max(height * 0.1, 0) + terrace.top + 0.5 * (noiseAt(pointX * 0.11, pointZ * 0.11 + 40) - 0.5) - 0.12;
    }
  }
  if (Math.abs(pointX) < 700 || pointZ < -200) {
    const channel = nearestOnLine(CHANNEL, pointX, pointZ);
    const cut = channelCutAt(pointX, pointZ);
    if (channel.out < 60) {
      if (cut > 0.5) {
        height += (1.7 - height) * smoothStep(38, 17, channel.out);
        if (channel.out < CHANNEL_HALF + 5.2) {
          height = FLUID - 2.6;
        }
      } else {
        height += (0.4 - height) * smoothStep(60, 30, channel.out);
      }
    }
  }
  // Under the mist at the rim of the world.
  const away = Math.hypot(pointX, pointZ);
  return height + (-24 - height) * smoothStep(LAND_REACH * 0.86, LAND_REACH, away);
}

/* ------------------------------------------------------------------ */
/* What grows where                                                     */
/* ------------------------------------------------------------------ */

// How much bare, dark earth there is at a place, 0 to 1. `height` is the land's there and
// `steep` its slope (1 is 45 degrees).
export function earthAt(pointX, pointZ, height, steep) {
  const patch = roughAt(pointX * 0.06 + 70, pointZ * 0.06 + 20, 4);
  let earth = 0.8 * smoothStep(0.62, 0.78, patch);
  for (const pond of PONDS) {
    const out = outOfPond(pond, pointX, pointZ);
    if (out < pond.soft * 2) {
      const reach = pond.soft * (0.1 + 1.1 * patch) * (0.38 + 0.62 * Math.min(1, pond.rim));
      earth = Math.max(earth, smoothStep(reach + 1.6, reach - 0.6, out));
    }
  }
  earth = Math.max(earth, smoothStep(0.44, 0.7, steep + (patch - 0.5) * 0.7));
  earth = Math.max(earth, smoothStep(11, 27, height + (patch - 0.5) * 16));
  // The trodden earth with roots one starts on, and the path from it (pictures 02 and 11).
  const start = Math.hypot((pointX + 1) / 8.5, (pointZ + 0.5) / 7.2) + (patch - 0.5) * 0.9;
  earth = Math.max(earth, smoothStep(1.05, 0.8, start));
  const path = Math.abs(pointX - 5 - 9 * Math.sin(pointZ * 0.045) - pointZ * 0.12) + (patch - 0.5) * 4;
  earth = Math.max(earth, 0.9 * smoothStep(1.5, 0.5, path) * smoothStep(2, 8, pointZ) * smoothStep(44, 30, pointZ));
  // Bare rock on the knolls.
  earth = Math.max(earth, smoothStep(17, 8, Math.hypot(pointX - 60, pointZ - 26) + (patch - 0.5) * 16));
  earth = Math.max(earth, smoothStep(15, 7, Math.hypot(pointX - 79, pointZ - 9) + (patch - 0.5) * 14));
  return earth;
}

// How much of the ground is under pink flowers at a place, 0 to 1.
export function flowersAt(pointX, pointZ) {
  const drift = roughAt(pointX * 0.031 + 130, pointZ * 0.045 + 90, 3);
  return smoothStep(0.56, 0.68, drift);
}

// How much of the ground is open sand at a place, 0 to 1.
export function sandAt(pointX, pointZ) {
  const drift = roughAt(pointX * 0.022 + 210, pointZ * 0.022 + 140, 3);
  // Picture 01 looks over dunes of open sand.
  const ponds = smoothStep(46, 20, Math.hypot((pointX - 14) * 0.6, pointZ + 92));
  // Not in the gold meadows of pictures 08 and 13.
  const meadow = Math.max(smoothStep(44, 26, Math.hypot(pointX - 100, pointZ - 56)), smoothStep(36, 20, Math.hypot(pointX - 142, pointZ + 40)));
  return Math.max(smoothStep(0.585, 0.7, drift) * (1 - meadow), ponds * smoothStep(0.36, 0.52, drift));
}

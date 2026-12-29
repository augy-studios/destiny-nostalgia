// Explore: where everything stands round the Mothyards (see mothyards-around.js),
// after the owner's walk through the real place: the road that comes in from the
// south and climbs the station hill, the car tracks, the launch platform's long
// edge, the hill with its yard, its hut and its cave. Only numbers and small sums
// here, so that the land, the buildings and the plants all agree.
//
// x grows to the north of the real place, z to the east; the lake lies west (-z).

import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";

/* ------------------------------------------------------------------ */
/* Ways                                                                 */
/* ------------------------------------------------------------------ */

// Makes a smooth way through corners [x, z] or [x, z, height]. Returns { places
// (a corner about every `stride` metres, each { x, z, height, along, wayX, wayZ }),
// long, near(x, z) (the closest place on it: { away, side, along, height }) }.
function makeWay(corners, stride) {
  const places = [];
  for (let index = 0; index < corners.length - 1; index += 1) {
    const before = corners[Math.max(0, index - 1)];
    const from = corners[index];
    const to = corners[index + 1];
    const after = corners[Math.min(corners.length - 1, index + 2)];
    const count = Math.max(1, Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / stride));
    for (let step = 0; step < count; step += 1) {
      places.push(curveAt(before, from, to, after, step / count));
    }
  }
  const last = corners[corners.length - 1];
  places.push({ x: last[0], z: last[1], height: heightOf(last), along: 0, wayX: 0, wayZ: 1 });
  let long = 0;
  places.forEach(function measure(place, index) {
    const next = places[Math.min(places.length - 1, index + 1)];
    const back = places[Math.max(0, index - 1)];
    const reach = Math.hypot(next.x - back.x, next.z - back.z);
    place.wayX = (next.x - back.x) / reach;
    place.wayZ = (next.z - back.z) / reach;
    if (index > 0) {
      long += Math.hypot(place.x - back.x, place.z - back.z);
    }
    place.along = long;
  });

  // The closest place on the way; `side` is above 0 on its right.
  function near(pointX, pointZ) {
    let best = Infinity;
    let found = null;
    for (let index = 0; index < places.length - 1; index += 1) {
      const from = places[index];
      const to = places[index + 1];
      const wayX = to.x - from.x;
      const wayZ = to.z - from.z;
      const share = Math.min(1, Math.max(0, ((pointX - from.x) * wayX + (pointZ - from.z) * wayZ) / (wayX * wayX + wayZ * wayZ)));
      const offX = pointX - from.x - wayX * share;
      const offZ = pointZ - from.z - wayZ * share;
      const square = offX * offX + offZ * offZ;
      if (square < best) {
        best = square;
        found = [from, to, share, offX * wayZ - offZ * wayX];
      }
    }
    const [from, to, share, side] = found;
    return { away: Math.sqrt(best), side: -side, along: from.along + (to.along - from.along) * share, height: from.height + (to.height - from.height) * share };
  }
  return { places, long, near };
}

// The third number of a corner, or 0.
function heightOf(corner) {
  if (corner.length > 2) {
    return corner[2];
  }
  return 0;
}

// A place on the smooth curve between two corners.
function curveAt(before, from, to, after, share) {
  const square = share * share;
  const cube = square * share;
  function blend(one, two, three, four) {
    return 0.5 * (2 * two + (three - one) * share + (2 * one - 5 * two + 4 * three - four) * square + (3 * two - one - 3 * three + four) * cube);
  }
  return {
    x: blend(before[0], from[0], to[0], after[0]),
    z: blend(before[1], from[1], to[1], after[1]),
    height: blend(heightOf(before), heightOf(from), heightOf(to), heightOf(after)),
  };
}

// How far (metres) a place is from the edge of an area, above 0 inside it, and how
// far along that edge its closest point lies: { inside, along }.
function measureArea(area, pointX, pointZ) {
  let nearest = Infinity;
  let isInside = false;
  let along = 0;
  let walked = 0;
  for (let index = 0; index < area.length; index += 1) {
    const from = area[index];
    const to = area[(index + 1) % area.length];
    const wayX = to[0] - from[0];
    const wayZ = to[1] - from[1];
    const square = wayX * wayX + wayZ * wayZ;
    const long = Math.sqrt(square);
    const share = Math.min(1, Math.max(0, ((pointX - from[0]) * wayX + (pointZ - from[1]) * wayZ) / square));
    const offX = pointX - from[0] - wayX * share;
    const offZ = pointZ - from[1] - wayZ * share;
    const away = offX * offX + offZ * offZ;
    if (away < nearest) {
      nearest = away;
      along = walked + long * share;
    }
    walked += long;
    if ((from[1] > pointZ) !== (to[1] > pointZ) && pointX < (to[0] - from[0]) * (pointZ - from[1]) / (to[1] - from[1]) + from[0]) {
      isInside = !isInside;
    }
  }
  let inside = -Math.sqrt(nearest);
  if (isInside) {
    inside = Math.sqrt(nearest);
  }
  return { inside, along };
}

// Only how far a place is inside an area, below 0 outside it.
export function insideOf(area, pointX, pointZ) {
  return measureArea(area, pointX, pointZ).inside;
}

/* ------------------------------------------------------------------ */
/* The road and the tracks                                              */
/* ------------------------------------------------------------------ */

// Half the road's width in metres: room for two cars.
export const ROAD_HALF = 3.7;
// The road's middle: [x, z, height]. In from the south over a rise between rocks,
// across the field, and up the station hill to its yard.
const ROAD_CORNERS = [
  [-275, 122, 13.2], [-240, 113, 14.6], [-206, 111, 15.8], [-174, 121, 13.6], [-138, 139, 12.4], [-100, 150, 11.7], [-62, 155, 10.4], [-25, 151, 9.2],
  [12, 147, 10.2], [48, 153, 11.4], [82, 167, 13.4], [114, 184, 16.4], [146, 203, 21.4], [173, 227, 27.6], [189, 254, 34], [190, 279, 38.9], [177, 298, 40.2], [154, 305, 40.2], [131, 299, 40.2],
];
export const ROAD = makeWay(ROAD_CORNERS, 3);

// Where cars have worn two ruts into the dirt.
const TRACK_CORNERS = [
  [[-14, 10], [-16, 34], [-10, 58], [-16, 92], [-34, 120], [-42, 150]],
  [[-42, 158], [-64, 176], [-104, 178], [-150, 164], [-178, 142], [-190, 122]],
  [[-34, 120], [-66, 104], [-88, 80], [-84, 44], [-60, 34], [-52, 4], [-58, -30], [-44, -66]],
  [[-104, 178], [-60, 190], [-24, 206], [2, 214], [30, 200], [52, 160]],
  [[82, 160], [92, 138], [80, 112], [62, 100], [52, 60]],
];
const TRACKS = TRACK_CORNERS.map(function toWay(corners) {
  return makeWay(corners, 6);
});

// How far a place is from the road's middle.
export function awayFromRoad(pointX, pointZ) {
  return ROAD.near(pointX, pointZ).away;
}

// How far a place is from the closest pair of ruts.
export function awayFromTracks(pointX, pointZ) {
  let away = Infinity;
  for (const track of TRACKS) {
    away = Math.min(away, track.near(pointX, pointZ).away);
  }
  return away;
}

/* ------------------------------------------------------------------ */
/* The launch platform                                                  */
/* ------------------------------------------------------------------ */

// The platform's outer edge, seen from the field, from its southern corner to
// where it runs into the station hill.
export const PLATFORM_EDGE = [[-318, 262], [-282, 208], [-222, 180], [-52, 236], [4, 268], [12, 330]];
// All of it, with the ship's pad.
const PLATFORM_AREA = PLATFORM_EDGE.concat([[0, 480], [-330, 480]]);
// How high its top lies.
export const PLATFORM_TOP = 20;
// Where the ship stands, and which way it looks.
export const SHIP = { x: -152, z: 352, turn: -1.04, size: 1.34 };
// The rust shed by the platform, and the wing that lies beside it.
export const SHED = { x: -142, z: 191, turn: -0.32 };

// How far a place is inside the platform's edge, below 0 before it.
export function insidePlatform(pointX, pointZ) {
  return insideOf(PLATFORM_AREA, pointX, pointZ);
}

/* ------------------------------------------------------------------ */
/* The station hill                                                     */
/* ------------------------------------------------------------------ */

// How high its flat top lies.
export const HILL_TOP = 40;
// The edge of that top.
export const HILL_EDGE = [
  [22, 326], [46, 311], [70, 300], [94, 288], [116, 276], [140, 260], [168, 254], [196, 262], [208, 288], [214, 322], [198, 352], [170, 388], [124, 424], [70, 430], [28, 400], [10, 360],
];
// The station's frame: its front looks over the field, and its yard lies there.
export const STATION = { x: 100, z: 356, turn: 0.5 };
// The hut on stilts, behind its concrete wall beside the road.
export const HILL_HUT = { x: 156, z: 278, turn: 0.93 };
// The way through the cave, from the hollow beside the road to the yard (see CROWN).
export const CAVE = makeWay([[203, 313], [196, 327], [181, 335], [165, 331], [152, 321]], 3.4);

// Where a place of the station's own frame lies: [x, z].
export function fromStation(across, deep) {
  const sine = Math.sin(STATION.turn);
  const cosine = Math.cos(STATION.turn);
  return [STATION.x + across * cosine + deep * sine, STATION.z - across * sine + deep * cosine];
}

// Where a place lies in the station's own frame: [across, deep].
export function toStation(pointX, pointZ) {
  const sine = Math.sin(STATION.turn);
  const cosine = Math.cos(STATION.turn);
  const offX = pointX - STATION.x;
  const offZ = pointZ - STATION.z;
  return [offX * cosine - offZ * sine, offX * sine + offZ * cosine];
}

// The station yard's paving in that frame.
export const YARD = { left: -50, right: 40, front: -52, back: -14 };

// Whether a place lies on the yard's slabs or in the station.
export function isOnStation(pointX, pointZ, room) {
  const [across, deep] = toStation(pointX, pointZ);
  return across > -56 - room && across < 52 + room && deep > -54 - room && deep < 38 + room;
}

// The steps the hill falls in, `along` metres round its edge: [metres out from the
// edge, how much of the height is left there]. Two tall steep faces with a broad
// ledge between them, and under them a slope of soil. All of them change slowly on
// the way round, so that the ledges climb and fall.
export function hillFallsAt(along) {
  const rise = 0.6 * Math.sin(along / 23 + 1) + 0.4 * Math.sin(along / 9.7 + 4);
  const sink = 0.6 * Math.sin(along / 31 + 5) + 0.4 * Math.sin(along / 13 + 2);
  const ledge = 10 + 3.5 * Math.sin(along / 19 + 3);
  const first = 0.66 + 0.09 * rise;
  const second = 0.31 + 0.11 * sink;
  return [
    [0, 1], [2.5, first], [2.5 + ledge, first - 0.06], [5 + ledge, second],
    [11 + ledge, second * 0.62], [18 + ledge, second * 0.2], [24 + ledge, 0],
  ];
}

// Whether a place is taken by the lower blocks of the station, which go down the rock.
export function isOnLowerBlocks(pointX, pointZ, room) {
  const [across, deep] = toStation(pointX, pointZ);
  return across > -26 - room && across < 38 + room && deep > -93 - room && deep < -60 + room;
}

// How much of the hill's height is left `out` metres from its edge.
function hillShareAt(out, along) {
  if (out <= 0) {
    return 1;
  }
  const falls = hillFallsAt(along);
  for (let index = 1; index < falls.length; index += 1) {
    const from = falls[index - 1];
    const to = falls[index];
    if (out < to[0]) {
      return from[1] + (to[1] - from[1]) * (out - from[0]) / (to[0] - from[0]);
    }
  }
  return 0;
}

/* ------------------------------------------------------------------ */
/* The hill's crown                                                     */
/* ------------------------------------------------------------------ */

// The highest part of the hill, behind the hollow where the road ends: a knoll of
// rock that the cave goes through. Its foot, corner by corner; the cave's mouths open
// between the corners CROWN_MOUTHS names.
export const CROWN = [
  [211, 317], [209, 327], [203, 339], [194, 351], [183, 362], [172, 372], [165, 366], [160, 353], [153, 341], [146.5, 328.1],
  [157.5, 313.9], [166, 318], [176, 320.5], [187, 318], [195, 309],
];
export const CROWN_MOUTHS = [[14, 0], [9, 10]];
// The place all its corners can be seen from.
const CROWN_MIDDLE = [181, 338];

// How far it is from the crown's middle to its foot, in the direction (wayX, wayZ).
function crownReach(wayX, wayZ) {
  for (let index = 0; index < CROWN.length; index += 1) {
    const fromX = CROWN[index][0] - CROWN_MIDDLE[0];
    const fromZ = CROWN[index][1] - CROWN_MIDDLE[1];
    const next = CROWN[(index + 1) % CROWN.length];
    const edgeX = next[0] - CROWN_MIDDLE[0] - fromX;
    const edgeZ = next[1] - CROWN_MIDDLE[1] - fromZ;
    const cross = wayX * edgeZ - wayZ * edgeX;
    if (Math.abs(cross) < 0.000001) {
      continue;
    }
    const out = (fromX * edgeZ - fromZ * edgeX) / cross;
    const share = (fromX * wayZ - fromZ * wayX) / cross;
    if (out > 0 && share >= 0 && share <= 1) {
      return out;
    }
  }
  return 1;
}

// The place `share` of the way (1 at the foot) from the crown's middle to a place on
// its foot: [x, height of its top, z].
export function crownPlace(footX, footZ, share) {
  const pointX = CROWN_MIDDLE[0] + (footX - CROWN_MIDDLE[0]) * share;
  const pointZ = CROWN_MIDDLE[1] + (footZ - CROWN_MIDDLE[1]) * share;
  return [pointX, crownHeight(pointX, pointZ, share), pointZ];
}

// The height of the crown's top at a place `share` of the way out.
function crownHeight(pointX, pointZ, share) {
  const swell = fractalNoise(pointX * 0.075 + 9, pointZ * 0.075 + 4, 411, 3) - 0.5;
  const steps = fractalNoise(pointX * 0.045 + 2, pointZ * 0.045 + 8, 412, 2) * 5;
  const step = (Math.floor(steps) + smoothStep(0.6, 0.95, steps - Math.floor(steps))) / 5;
  return HILL_TOP + 8.8 + swell * 5 + (step - 0.4) * 3.4 + 5.4 * (1 - share * share);
}

// The height of the crown's top at a place, or null beside it.
export function crownTopAt(pointX, pointZ) {
  const offX = pointX - CROWN_MIDDLE[0];
  const offZ = pointZ - CROWN_MIDDLE[1];
  const away = Math.hypot(offX, offZ);
  if (away > 48) {
    return null;
  }
  if (away < 0.01) {
    return crownHeight(pointX, pointZ, 0);
  }
  const share = away / crownReach(offX / away, offZ / away);
  if (share > 1) {
    return null;
  }
  return crownHeight(pointX, pointZ, share);
}

// Shapes the land for all of this: takes the natural height of a place and gives
// back the one it has. `wobble` (about -1 to 1) lets the hill's faces wander.
export function shapeLand(pointX, pointZ, natural, wobble) {
  let height = natural;
  if (pointZ > 90) {
    // Flat before and under the platform.
    const inside = insidePlatform(pointX, pointZ);
    if (inside > -24) {
      height += (12 + wobble * 0.5 - height) * smoothStep(-24, -8, inside);
      height += (PLATFORM_TOP - 0.7 + wobble * 0.35 - height) * smoothStep(9, 14, inside);
    }
    const found = measureArea(HILL_EDGE, pointX, pointZ);
    const top = found.inside;
    if (top > -48) {
      const share = hillShareAt(-top + wobble * 1.6 * smoothStep(1.5, 7, Math.abs(top)), found.along);
      height += (HILL_TOP + wobble * 0.7 * smoothStep(0, 9, top) - height) * share;
      const [across, deep] = toStation(pointX, pointZ);
      const aside = Math.max(YARD.left - across, across - 52, -56 - deep, deep - 40, 0);
      height += (HILL_TOP - 0.25 - height) * (1 - smoothStep(1, 7, aside)) * smoothStep(-0.5, 2, top);
    }
    const cave = CAVE.near(pointX, pointZ).away;
    if (cave < 12) {
      height += (HILL_TOP - 0.3 - height) * (1 - smoothStep(7, 12, cave));
    }
    const hut = Math.hypot(pointX - HILL_HUT.x, pointZ - HILL_HUT.z);
    if (hut < 15) {
      height += (HILL_TOP - 0.4 - height) * (1 - smoothStep(9, 15, hut)) * smoothStep(-1, 1, top);
    }
    const shed = Math.hypot(pointX - SHED.x, pointZ - SHED.z);
    if (shed < 20) {
      height += (12 - height) * (1 - smoothStep(11, 20, shed));
    }
  }
  if (pointZ > 80 && pointZ < 330) {
    const road = ROAD.near(pointX, pointZ);
    const reach = 7 + Math.abs(road.height - height) * 1.15;
    if (road.away < ROAD_HALF + reach) {
      height += (road.height - 0.3 - height) * (1 - smoothStep(ROAD_HALF + 0.6, ROAD_HALF + reach, road.away));
    }
  }
  return height;
}

// The banks of soil with broken rock on top on both sides of the road where it comes
// in: { way: [[x, z], ...] along their crest, side (1: the road lies to the left of
// the way as one walks it), high }.
export const ROAD_BANKS = [
  { way: [[-290, 100], [-268, 97], [-246, 93], [-224, 92], [-204, 93], [-186, 99], [-172, 108]], side: 1, high: 7.6 },
  { way: [[-246, 141], [-230, 135], [-214, 134], [-200, 138], [-188, 146]], side: -1, high: 8.4 },
];

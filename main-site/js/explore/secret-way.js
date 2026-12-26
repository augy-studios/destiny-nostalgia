// The hidden way in Explore: close to the broken Shard that hangs high over the
// Outskirts, the light takes an orb to the Galaxy Pools, and from there the
// middle of the pool or the beam over it takes it home. Pure sums; screen.js
// moves the orb, whitens the view and changes the place.
//
// Nobody goes by accident: every start and spot is far from it, the light needs
// a moment to gather and goes again when one flies on, and it only wakes once the
// orb has been well away from it since it came to the place.

import { BEAM, POOL_MIDDLE, WATER_HEIGHT } from "./rooms/galaxy-pools-plan.js";

export const SECRET_MAP_ID = "galaxy-pools";
const HOME_MAP_ID = "edz";

// How long the light gathers, and how fast it goes again.
export const GATHER_SECONDS = 1.3;
const LET_GO_SECONDS = 0.6;
// The orb is drawn at most this fast, in metres a second.
const PULL_SPEED = 6;

// Where the Shard hangs, in the words of js/fishing/ponds/edz-backdrop.js: a
// picture that runs across from its ragged tip (0) to the hill (1) and up from
// the eye (0) to its crest (1), so many metres away.
const SHARD = { left: -0.75, right: 0.035, top: 0.31, away: 430, eyeHeight: 1.7 };
// Its body as rows of [across, lowest, highest], and how much nearer than its
// picture its parts bulge. The dim body behind the shell lies further off.
const SHARD_ROWS = [
  [0.04, 0.55, 0.88], [0.12, 0.45, 0.96], [0.2, 0.35, 0.98], [0.28, 0.3, 0.97], [0.36, 0.28, 0.95], [0.44, 0.28, 0.93],
  [0.52, 0.28, 0.88], [0.6, 0.28, 0.83], [0.68, 0.26, 0.77], [0.76, 0.24, 0.68], [0.84, 0.22, 0.58], [0.9, 0.2, 0.44],
];
const SHARD_BULGES = [-40, 0, 40, 80];
const SHARD_ROW_STEP = 0.14;
// This close to any part of it, in metres, the light begins to gather.
export const SHARD_DISTANCE = 45;
// And this far away it wakes.
const SHARD_CLEAR = 100;

// Places all over the Shard's body and its broken underside, as [x, y, z].
function makeShardPlaces() {
  const places = [];
  for (const [across, lowest, highest] of SHARD_ROWS) {
    for (const bulge of SHARD_BULGES) {
      // The torn tip on the left is thin; only the shell bulges.
      if (across < 0.3 && bulge > 40) {
        continue;
      }
      const away = SHARD.away - bulge;
      for (let up = lowest; up <= highest + 0.001; up += SHARD_ROW_STEP) {
        places.push([(SHARD.left + (SHARD.right - SHARD.left) * across) * away, SHARD.eyeHeight + up * SHARD.top * away, 0.2 - away]);
      }
    }
  }
  return places;
}
export const SHARD_PLACES = makeShardPlaces();

// The way to the nearest part of the Shard: { x, y, z, distance }.
function toShard(place, result) {
  result.distance = Infinity;
  for (const [x, y, z] of SHARD_PLACES) {
    const distance = Math.hypot(x - place.x, y - place.y, z - place.z);
    if (distance < result.distance) {
      result.x = x;
      result.y = y;
      result.z = z;
      result.distance = distance;
    }
  }
}

// The way to the middle of the pool or into the beam over it. The distance is 0
// inside of either.
function toWayHome(place, result) {
  const aside = Math.hypot(place.x, place.z);
  result.x = 0;
  result.z = 0;
  if (place.y > (WATER_HEIGHT + BEAM.bottom) / 2) {
    result.y = Math.min(Math.max(place.y, BEAM.bottom), BEAM.top);
    result.distance = Math.max(0, aside - BEAM.radius, Math.abs(place.y - result.y));
    return;
  }
  result.y = WATER_HEIGHT;
  result.distance = Math.max(0, aside - POOL_MIDDLE, Math.abs(place.y - WATER_HEIGHT) - 0.5);
}

const WAYS = {
  [HOME_MAP_ID]: { to: SECRET_MAP_ID, measure: toShard, close: SHARD_DISTANCE, clear: SHARD_CLEAR, stop: 9 },
  [SECRET_MAP_ID]: { to: HOME_MAP_ID, measure: toWayHome, close: 0, clear: 1.5, stop: Infinity },
};

// Whether a map has the button to the secret place: only the Outskirts, where the
// way there is, and only for somebody who has found it.
export function hasSecretButton(mapId, hasFoundSecret) {
  return mapId === HOME_MAP_ID && hasFoundSecret;
}

// A light that gathers round an orb near something and then lets it through. `way` is
// { measure(place, result), close, clear, stop }: how to find the nearest part of that
// thing, from how near the light gathers, how far off it wakes, and how near the orb is
// drawn at most. feel(place, seconds, isReduced) is called once a frame with where the
// orb is; it returns { share, moveX, moveY, moveZ, isThrough }: how much the light has
// gathered (0 to 1), how far to draw the orb now, and whether it goes through, which it
// says once. sleep() makes it wait until the orb has been well away again.
export function createGathering(way) {
  const nearest = { x: 0, y: 0, z: 0, distance: Infinity };
  const feeling = { share: 0, moveX: 0, moveY: 0, moveZ: 0, isThrough: false };
  let isAwake = false;
  let isGone = false;
  return {
    sleep() {
      isAwake = false;
    },
    feel(place, seconds, isReduced) {
      feeling.isThrough = false;
      feeling.moveX = 0;
      feeling.moveY = 0;
      feeling.moveZ = 0;
      if (isGone) {
        return feeling;
      }
      way.measure(place, nearest);
      if (nearest.distance > way.clear) {
        isAwake = true;
      }
      // Once it gathers, it holds on a little further out.
      let reach = way.close;
      if (feeling.share > 0) {
        reach = way.close * 1.3;
      }
      if (!isAwake || nearest.distance > reach) {
        feeling.share = Math.max(0, feeling.share - seconds / LET_GO_SECONDS);
        return feeling;
      }
      feeling.share = Math.min(1, feeling.share + seconds / GATHER_SECONDS);
      if (!isReduced && nearest.distance > way.stop) {
        const step = (Math.min(PULL_SPEED * feeling.share, nearest.distance) * seconds) / nearest.distance;
        feeling.moveX = (nearest.x - place.x) * step;
        feeling.moveY = (nearest.y - place.y) * step;
        feeling.moveZ = (nearest.z - place.z) * step;
      }
      if (feeling.share >= 1) {
        isGone = true;
        feeling.isThrough = true;
      }
      return feeling;
    },
  };
}

// The hidden way of a map, or null when it has none: a gathering light, and the map
// `to` which it leads.
export function createSecretWay(mapId) {
  if (!Object.hasOwn(WAYS, mapId)) {
    return null;
  }
  const { feel } = createGathering(WAYS[mapId]);
  return { to: WAYS[mapId].to, feel };
}

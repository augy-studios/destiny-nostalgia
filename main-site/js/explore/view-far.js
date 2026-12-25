// What the camera needs to know about how far away the map is: how near and
// far it sees, how thin the air gets and how large the sky has to be. Pure
// sums, the same for ponds and rooms.
import { FIELD_OF_VIEW, FIELD_OF_VIEW_UPRIGHT, MIST_RADIUS, NEAR_LEAST, NEAR_MOST, SKY_RADIUS, gapTo } from "./limits.js";

// The near plane moves out by this share of the gap.
const NEAR_SHARE = 0.04;
// The sky ball's radius as a share of the far plane.
const SKY_SHARE = 0.8;
const FAR_LEAST = 3600;

// The answer for an eye at { x, y, z } and a map of places.js:
//   gap        metres outside the ball the map fits in, 0 inside
//   airShare   the thickness of fog and haze is multiplied by it: from far off
//              the map looks as clear as from its edge
//   near, far  the camera's planes
//   skyScale   how much larger the sky ball (radius SKY_RADIUS) has to be
//   isOutside  whether there is a gap at all
// `nearestOrb` is the distance to the nearest orb that is drawn (Infinity
// without one). `result` may be handed in again every frame, so that nothing
// new is made.
export function farView(eye, map, nearestOrb = Infinity, result = {}) {
  const gap = gapTo(map, eye.x, eye.y, eye.z);
  const wholeReach = Math.max(map.reach, map.backdropReach);
  const nearLimit = Math.max(NEAR_LEAST, nearestOrb / 2);
  result.gap = gap;
  result.airShare = map.reach / (map.reach + gap);
  result.near = Math.min(Math.max(gap * NEAR_SHARE, NEAR_LEAST), NEAR_MOST, nearLimit);
  // The 1.3 keeps the sky ball behind the map and the mist's rim from any
  // distance.
  result.far = 1.3 * (gap + 2.2 * wholeReach) + FAR_LEAST;
  result.skyScale = (result.far * SKY_SHARE) / SKY_RADIUS;
  result.isOutside = gap > 0;
  return result;
}

// The furthest thing of a pond from the middle of its map: the scenery or the
// rim of the sea of mist.
export function furthestScenery(map) {
  return Math.max(MIST_RADIUS, map.reach, map.backdropReach);
}

// The camera's field of view in degrees for a picture this wide for its
// height: wider on an upright phone, as in Fishing.
export function fieldOfViewFor(aspect) {
  if (aspect >= 1) {
    return FIELD_OF_VIEW;
  }
  const share = Math.min(Math.max((aspect - 0.45) / 0.55, 0), 1);
  return FIELD_OF_VIEW_UPRIGHT + (FIELD_OF_VIEW - FIELD_OF_VIEW_UPRIGHT) * share;
}

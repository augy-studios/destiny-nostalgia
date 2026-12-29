// The way from the Tower of Destiny 2 to the one of the first Destiny, in Explore: close
// to the ruin on the wall the light gathers round the orb and takes it to the old Tower.
// Unlike the hidden way (../secret-way.js), whose light it borrows, it is no secret: one
// is told about it on the way there. Pure sums; ../screen.js changes the place.
//
// Only somebody who flies there by hand goes through. A glide to a spot of the list or to
// a friend, or a jump, never does it: after one of those the orb has to fly away first.
import { createGathering } from "../secret-way.js";
import { OLD_TOWER, fromOld, intoOld, wallsAt } from "./tower-two-old-plan.js";

const HOME_MAP_ID = "tower-two";
export const OLD_TOWER_MAP_ID = "tower-one";
export const OLD_TOWER_HINT = "That's the old Tower. Fly closer to step inside.";
// This close to the ruin, in metres, one is told about it: not yet inside the Hangar.
export const HINT_DISTANCE = 84;
// This close to it the light begins to gather, and this far away it wakes.
export const OLD_TOWER_DISTANCE = 24;
const CLEAR_DISTANCE = 40;
// A step longer than this from one frame to the next is no flying.
const JUMP_DISTANCE = 20;

// The way to the nearest part of the ruin: { x, y, z, distance }, 0 inside of it. Its
// walls lean, so this is done in its own metres.
export function toOldTower(place, result) {
  const [x, y, z] = intoOld([place.x, place.y, place.z]);
  const nearY = Math.min(Math.max(y, 0), OLD_TOWER.tip);
  const [wide, south, north] = wallsAt(nearY);
  const [nearX, nearZ] = [Math.min(Math.max(x, -wide), wide), Math.min(Math.max(z, -north), south)];
  result.distance = Math.hypot(x - nearX, y - nearY, z - nearZ);
  [result.x, result.y, result.z] = fromOld([nearX, nearY, nearZ]);
}

// The way through the ruin, or null on every other map. feel(place, seconds, { isReduced,
// isGliding, isShut }) is called once a frame. It returns what a gathering light does
// (../secret-way.js) and `isNear`, which is true once when one comes near by hand.
// While it `isShut`, for guests of a party, the light stays away.
export function createOldTowerWay(mapId) {
  if (mapId !== HOME_MAP_ID) {
    return null;
  }
  const light = createGathering({ measure: toOldTower, close: OLD_TOWER_DISTANCE, clear: CLEAR_DISTANCE, stop: 6 });
  const nearest = { x: 0, y: 0, z: 0, distance: Infinity };
  const before = { x: 0, y: 0, z: 0 };
  const farOff = { x: 0, y: -100000, z: 0 };
  let hasBefore = false;
  let hasToldNear = false;
  return {
    to: OLD_TOWER_MAP_ID,
    hint: OLD_TOWER_HINT,
    // Whoever could not go through has to come again.
    sleep: light.sleep,
    feel(place, seconds, { isReduced, isGliding, isShut }) {
      const isJump = hasBefore && Math.hypot(place.x - before.x, place.y - before.y, place.z - before.z) > JUMP_DISTANCE;
      hasBefore = true;
      before.x = place.x;
      before.y = place.y;
      before.z = place.z;
      const isByHand = !isGliding && !isJump;
      let feeling = null;
      if (isByHand && !isShut) {
        feeling = light.feel(place, seconds, isReduced);
      } else {
        // The light goes, as if one were far away, and sleeps.
        feeling = light.feel(farOff, seconds, isReduced);
        light.sleep();
      }
      feeling.isNear = false;
      if (isByHand && !hasToldNear) {
        toOldTower(place, nearest);
        if (nearest.distance < HINT_DISTANCE) {
          hasToldNear = true;
          feeling.isNear = true;
        }
      }
      return feeling;
    },
  };
}

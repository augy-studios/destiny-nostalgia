// Increased activity: at any moment exactly one pond is livelier than the
// others, as it was in Destiny 2 (the Fishing Tackle said where). Fish bite
// sooner there and rarer ones turn up more often (the numbers are in
// rules.js). It moves on to the next pond at every daily reset. Everything here is
// worked out from the time alone, so every player sees the same pond, with
// no server and no saved state.

import { PONDS } from "./fish-data.js";

const DAY_MILLISECONDS = 24 * 60 * 60 * 1000;
// The daily reset, 17:00 UTC (the same as Destiny's and the site's daily games).
const RESET_MILLISECONDS = 17 * 60 * 60 * 1000;

// Which day of the rotation a time falls in: a whole number that goes up by one at each reset.
function rotationDay(time) {
  return Math.floor((time - RESET_MILLISECONDS) / DAY_MILLISECONDS);
}

// The id of the pond with increased activity at `time` (milliseconds since 1970).
export function activePondId(time) {
  const count = PONDS.length;
  // The extra "+ count" keeps the place in the list from going below 0 for times before 1970.
  const place = ((rotationDay(time) % count) + count) % count;
  return PONDS[place].id;
}

// When the increased activity next moves on (milliseconds since 1970).
export function nextActivityChange(time) {
  return (rotationDay(time) + 1) * DAY_MILLISECONDS + RESET_MILLISECONDS;
}

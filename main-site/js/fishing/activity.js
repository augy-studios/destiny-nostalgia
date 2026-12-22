// Increased activity: at any moment exactly two ponds are livelier than the
// others, as it was in Destiny 2 (the Fishing Tackle said where). Fish bite
// sooner there and rarer ones turn up more often (the numbers are in
// rules.js). It moves on at every daily reset. Everything here is
// worked out from the time alone, so every player sees the same ponds, with
// no server and no saved state.

import { PONDS } from "./fish-data.js";

const DAY_MILLISECONDS = 24 * 60 * 60 * 1000;
// The daily reset, 17:00 UTC (the same as Destiny's and the site's daily games).
const RESET_MILLISECONDS = 17 * 60 * 60 * 1000;

// Which day of the rotation a time falls in: a whole number that goes up by one at each reset.
function rotationDay(time) {
  return Math.floor((time - RESET_MILLISECONDS) / DAY_MILLISECONDS);
}

// The ids of the two ponds with increased activity at `time` (milliseconds
// since 1970). One goes down the list a pond a day. The other goes down it too,
// some way further on: how far changes each time round, so the pairs do. Never
// 1 or -1 apart, so no pond is busy two days running.
export function activePondIds(time) {
  const count = PONDS.length;
  const day = rotationDay(time);
  const round = Math.floor(day / count);
  const choices = count - 3;
  // The extra "+ count" and "+ choices" keep these from going below 0 for times before 1970.
  const first = ((day % count) + count) % count;
  const apart = 2 + ((round % choices) + choices) % choices;
  return [PONDS[first].id, PONDS[(first + apart) % count].id];
}

// True when `pondId` has increased activity at `time`.
export function isActivePond(pondId, time) {
  return activePondIds(time).includes(pondId);
}

// When the increased activity next moves on (milliseconds since 1970).
export function nextActivityChange(time) {
  return (rotationDay(time) + 1) * DAY_MILLISECONDS + RESET_MILLISECONDS;
}

// Increased activity: at any moment three of the open ponds are livelier than the
// others, as it was in Destiny 2 (the Fishing Tackle said where). Fish bite
// sooner there and rarer ones turn up more often (the numbers are in
// rules.js). It moves on at every daily reset. Everything here is
// worked out from the time alone, so every player sees the same ponds, with
// no server and no saved state.

import { openPonds } from "./fish-data.js";

const DAY_MILLISECONDS = 24 * 60 * 60 * 1000;
// The daily reset, 17:00 UTC (the same as Destiny's and the site's daily games).
const RESET_MILLISECONDS = 17 * 60 * 60 * 1000;

// Which day of the rotation a time falls in: a whole number that goes up by one at each reset.
function rotationDay(time) {
  return Math.floor((time - RESET_MILLISECONDS) / DAY_MILLISECONDS);
}

// The ids of the three ponds with increased activity at `time` (milliseconds
// since 1970). One goes down the list a pond a day. The other two go down it as
// well, further on: a third of the list from each other, and as far from the first
// as changes each time round, so the threes do. No two are ever next to each other
// on the list, so no pond is busy two days running. (With some ponds closed it can happen
// now and then, on the day the spacing starts over.) That takes six ponds; when
// fewer are open, the next three on the list are busy, or all there are.
export function activePondIds(time) {
  const ponds = openPonds();
  const count = ponds.length;
  const day = rotationDay(time);
  // The extra "+ count" and "+ choices" keep these from going below 0 for times before 1970.
  const first = ((day % count) + count) % count;
  if (count < 6) {
    return [...ponds.slice(first), ...ponds.slice(0, first)].slice(0, 3).map((pond) => {
      return pond.id;
    });
  }
  const round = Math.floor(day / count);
  const third = Math.floor(count / 3);
  const choices = count - third - 3;
  const apart = 2 + ((round % choices) + choices) % choices;
  return [first, first + apart, first + apart + third].map((place) => {
    return ponds[place % count].id;
  });
}

// True when `pondId` has increased activity at `time`.
export function isActivePond(pondId, time) {
  return activePondIds(time).includes(pondId);
}

// When the increased activity next moves on (milliseconds since 1970).
export function nextActivityChange(time) {
  return (rotationDay(time) + 1) * DAY_MILLISECONDS + RESET_MILLISECONDS;
}
